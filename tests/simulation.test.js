import { calculateSimulation, bringPlanUpToDate } from '../core/simulation.js';

function assert(condition, message) {
    if (!condition) {
        throw new Error(`Assertion failed: ${message}`);
    }
}

function assertEquals(actual, expected, tolerance, message) {
    if (Math.abs(actual - expected) > tolerance) {
        throw new Error(`Assertion failed: ${message} (Expected ${expected}, got ${actual})`);
    }
}

const tests = {
    testCompoundInterestOnly: () => {
        const data = {
            currentAge: 35,
            retirementAge: 40,
            endAge: 40,
            inflationRate: 0,
            pots: [{
                name: 'Test Pot',
                value: 100000,
                interestRate: 5.0,
                interestRateRetirement: 5.0,
                savingsPhases: []
            }],
            pensions: [],
            retirementPhases: []
        };

        const results = calculateSimulation(data);
        // Year 0: 100,000 * 1.05 = 105,000
        // Year 1: 105,000 * 1.05 = 110,250
        // ... (5 years total: 35, 36, 37, 38, 39, 40)
        // results indices: 0 (age 35), 1 (age 36), ..., 5 (age 40)

        const expectedWealth35 = 105000;
        const expectedWealth40 = 100000 * Math.pow(1.05, 6); // 35 inclusive to 40 inclusive is 6 years of interest

        assertEquals(results[0].totalWealth, expectedWealth35, 1, 'Wealth at age 35');
        assertEquals(results[5].totalWealth, expectedWealth40, 1, 'Wealth at age 40');
    },

    testInflationEffectOnExpenses: () => {
        const data = {
            currentAge: 35,
            retirementAge: 35, // Already retired
            endAge: 45,
            inflationRate: 2.0,
            pots: [{ value: 1000000, interestRate: 0, interestRateRetirement: 0 }],
            retirementPhases: [{ fromAge: 35, monthlyAmount: 1000 }], // 12,000 annual
            pensions: []
        };

        const results = calculateSimulation(data);
        // Age 35 (Index 0): factor = 1.0 (pow(1.02, 0)) -> Expenses = 12,000
        // Age 36 (Index 1): factor = 1.02 -> Expenses = 12,240
        // Age 45 (Index 10): factor = 1.02^10 = 1.2189 -> Expenses = 14627.9

        assertEquals(results[0].expenses, 12000, 1, 'Expenses at age 35');
        assertEquals(results[10].expenses, 12000 * Math.pow(1.02, 10), 1, 'Expenses at age 45');
    },

    testWithdrawalsAndGap: () => {
        const data = {
            currentAge: 65,
            retirementAge: 65,
            endAge: 66,
            inflationRate: 0,
            retirementPhases: [{ fromAge: 65, monthlyAmount: 2000 }], // 24,000 annual
            pots: [{ value: 100000, interestRate: 0, interestRateRetirement: 0 }],
            pensions: [{ amount: 1000, growth: 0, startAge: 65 }], // 12,000 annual
            withdrawalTaxRate: 0
        };

        const results = calculateSimulation(data);
        // Annual Gap = 24,000 - 12,000 = 12,000
        // Index 0 (Age 65): Wealth = 100,000 - 12,000 = 88,000
        // Index 1 (Age 66): Wealth = 88,000 - 12,000 = 76,000

        assertEquals(results[0].gap, 12000, 1, 'Gap at age 65');
        assertEquals(results[0].totalWealth, 88000, 1, 'Wealth at age 65');
        assertEquals(results[1].totalWealth, 76000, 1, 'Wealth at age 66');
    },

    testTaxEffectOnWithdrawal: () => {
        const data = {
            currentAge: 65,
            retirementAge: 65,
            endAge: 65,
            inflationRate: 0,
            retirementPhases: [{ fromAge: 65, monthlyAmount: 2000 }], // 24,000 annual
            pots: [{ value: 100000, interestRate: 0, interestRateRetirement: 0 }],
            pensions: [], // Gap = 24,000
            withdrawalTaxRate: 20.0 // 20% Tax
        };

        const results = calculateSimulation(data);
        // Net needed = 24,000
        // Gross withdrawal = 24,000 / (1 - 0.20) = 24,000 / 0.8 = 30,000

        assertEquals(results[0].withdrawal, 30000, 1, 'Gross withdrawal with 20% tax');
        assertEquals(results[0].totalWealth, 70000, 1, 'Wealth after 30k withdrawal');
    },

    testRetirementInterestRate: () => {
        // Sparphase 6 %, Ruhestand 3 %: Ab dem Rentenbeginn muss der niedrigere Zins gelten
        const data = {
            currentAge: 64,
            retirementAge: 65,
            endAge: 66,
            inflationRate: 0,
            pots: [{ value: 100000, interestRate: 6, interestRateRetirement: 3 }],
            pensions: [],
            retirementPhases: []
        };

        const results = calculateSimulation(data);
        assertEquals(results[0].totalWealth, 106000, 0.01, 'Alter 64: 6 % Sparphase');
        assertEquals(results[1].totalWealth, 109180, 0.01, 'Alter 65: 3 % Ruhestand');
        assertEquals(results[2].totalWealth, 112455.4, 0.01, 'Alter 66: 3 % Ruhestand');
        // Die Detailtabelle muss aufgehen: Anfang + Zins = Ende
        results.forEach(r => assertEquals(r.wealthChange.start + r.wealthChange.interest, r.wealthChange.end, 0.01, `Detailtabelle Alter ${r.age}`));
    },

    testSavingsPhases: () => {
        const data = {
            currentAge: 60,
            retirementAge: 63,
            endAge: 63,
            inflationRate: 0,
            pots: [{ value: 0, interestRate: 0, interestRateRetirement: 0, savingsPhases: [{ fromAge: 60, amount: 100 }, { fromAge: 62, amount: 200 }] }],
            pensions: [],
            retirementPhases: []
        };

        const results = calculateSimulation(data);
        // 2 Jahre x 1.200 + 1 Jahr x 2.400, im Ruhestand keine Einzahlung mehr
        assertEquals(results[3].totalWealth, 4800, 0.01, 'Sparphasen');
    },

    // „Bis“-Alter je Sparphase: ab diesem Alter wird nicht mehr eingezahlt, wie beim Rentenbeginn
    testSavingsPhaseEnd: () => {
        const run = (...pots) => calculateSimulation({
            currentAge: 58, retirementAge: 65, endAge: 65, inflationRate: 0, pensions: [], retirementPhases: [],
            pots: pots.map(savingsPhases => ({ value: 0, interestRate: 0, savingsPhases }))
        });
        const savings = (results) => results.map(r => r.savings / 12).join();
        const equal = (actual, expected, msg) => { if (actual !== expected) throw new Error(`${msg}: ${actual} statt ${expected}`); };

        // Zwei Töpfe: 100 € bis 60, 200 € bis 63, Rente mit 65
        const results = run([{ fromAge: 58, toAge: 60, amount: 100 }], [{ fromAge: 58, toAge: 63, amount: 200 }]);
        equal(savings(results), '300,300,200,200,200,0,0,0', 'zwei Töpfe');
        assertEquals(results.at(-1).pots[0].value, 2400, 0, 'Topf 1: 2 Jahre x 1.200');
        assertEquals(results.at(-1).pots[1].value, 12000, 0, 'Topf 2: 5 Jahre x 2.400');

        equal(savings(run([{ fromAge: 58, toAge: 60, amount: 100 }, { fromAge: 60, toAge: 65, amount: 200 }])), '100,100,200,200,200,200,200,0', 'nahtlose Phasen');
        equal(savings(run([{ fromAge: 58, toAge: 60, amount: 100 }, { fromAge: 62, toAge: 65, amount: 200 }])), '100,100,0,0,200,200,200,0', 'Sparpause');
        equal(savings(run([{ fromAge: 58, toAge: 65, amount: 100 }, { fromAge: 60, toAge: 62, amount: 200 }])), '100,100,200,200,100,100,100,0', 'überlappende Phasen');
        equal(savings(run([{ fromAge: 58, amount: 100 }])), '100,100,100,100,100,100,100,0', 'alter Plan ohne Bis-Alter');
    },

    // Plan: 54 Jahre, 100.000 €, 5 % Rendite, 100 € im Monat
    testYearChange: () => {
        const plan = (extra) => ({
            currentAge: 54, retirementAge: 67, endAge: 90, inflationRate: 0, retirementPhases: [], pensions: [],
            pots: [{ value: 100000, interestRate: 5, savingsPhases: [{ fromAge: 54, amount: 100 }] }], ...extra
        });
        const check = (d, age, value, msg) => {
            assertEquals(d.currentAge, age, 0, msg + ': Alter');
            assertEquals(d.pots[0].value, value, 0, msg + ': Startkapital');
        };
        const abschluss = { realHistory: [{ age: 54, year: 2026, pots: [120000] }], planYear: 2026 };

        let d = plan(abschluss);
        assertEquals(bringPlanUpToDate(d, 2026) === null, true, 0, 'gleiches Jahr');
        check(d, 54, 100000, 'gleiches Jahr');
        assertEquals(calculateSimulation(d, 2026)[0].totalWealth, 120000, 0, 'Abschluss wirkt in 2026');

        assertEquals(bringPlanUpToDate(d, 2027).isReal, true, 0, 'echter Abschluss');
        check(d, 55, 120000, 'ein Jahr später');
        assertEquals(calculateSimulation(d, 2027)[0].totalWealth, 127200, 0.01, 'Ende 2027: 120.000 × 1,05 + 1.200');
        d.pots[0].value = 130000;
        assertEquals(bringPlanUpToDate(d, 2027) === null, true, 0, 'nur einmal übernehmen');
        check(d, 55, 130000, 'spätere Eingabe bleibt');

        d = plan(abschluss);
        assertEquals(bringPlanUpToDate(d, 2028).isReal, false, 0, 'hochgerechnet');
        check(d, 56, 127200, 'zwei Jahre später');

        d = plan({ realHistory: { 54: [120000] } }); // erste Versionen, ohne planYear
        bringPlanUpToDate(d, 2027);
        check(d, 55, 120000, 'altes Format');

        d = plan({ realHistory: [], planYear: 2026 });
        assertEquals(bringPlanUpToDate(d, 2027) === null, true, 0, 'ohne Abschluss');
        check(d, 54, 100000, 'ohne Abschluss unverändert');

        // Stimmt der Abschluss mit der Rechnung überein, darf der Jahreswechsel das Ergebnis nicht verändern
        d = plan({
            planYear: 2026, inflationRate: 2, realHistory: [{ age: 54, year: 2026, pots: [106200] }], // 100.000 × 1,05 + 1.200
            retirementPhases: [{ fromAge: 67, monthlyAmount: 1000 }], oneTimeExpenses: [{ age: 70, amount: 5000 }]
        });
        const before = calculateSimulation(d, 2026).at(-1).totalWealth;
        bringPlanUpToDate(d, 2027);
        assertEquals(d.retirementPhases[0].monthlyAmount, 1020, 0, 'Bedarf 1.000 € + 2 %');
        assertEquals(d.oneTimeExpenses[0].amount, 5100, 0, 'Sonderausgabe 5.000 € + 2 %');
        assertEquals(calculateSimulation(d, 2027).at(-1).totalWealth, before, 0.01, 'Endvermögen vor und nach dem Jahreswechsel');
    }
};

console.log('--- Starting Simulation Engine Tests ---');
let passed = 0;
let total = 0;

for (const [name, test] of Object.entries(tests)) {
    total++;
    try {
        test();
        console.log(`✅ ${name} PASSED`);
        passed++;
    } catch (e) {
        console.error(`❌ ${name} FAILED: ${e.message}`);
    }
}

console.log('-----------------------------------------');
console.log(`Summary: ${passed}/${total} tests passed.`);

if (passed === total) {
    console.log('✅ ALL TESTS PASSED. Logic is stable.');
} else {
    console.error('⚠️ SOME TESTS FAILED. Check logic before refactoring!');
    process.exit(1);
}
