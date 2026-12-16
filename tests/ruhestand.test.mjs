/* Browser-Test: Rendite im Ruhestand und Rentenbeginn wirken in der Oberfläche.
   Start im Repo-Ordner:  python3 -m http.server 8765   und dann:  node tests/ruhestand.test.mjs */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK     ' : 'FEHLER ') + msg); if (!c) fails++; };
const browser = await chromium.launch();

async function beispiel() {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    page.on('pageerror', e => ok(false, 'JavaScript-Fehler: ' + e.message));
    await page.goto('http://localhost:8765/index.html');
    await page.locator('.selection-card', { hasText: 'Beispiel' }).first().click();
    await page.waitForTimeout(1000);
    return page;
}
const tab = async (page, name) => { await page.locator(`text=/^${name}$/i`).locator('visible=true').last().click(); await page.waitForTimeout(500); };
const feld = (page, label) => page.locator('.form-group:visible', { has: page.locator('label', { hasText: label }) }).locator('input').first();
const ergebnis = page => page.evaluate(() => ({
    ende: Math.round(app.simulationResults.at(-1).totalWealth),
    ausgaben: app.simulationResults.filter(r => r.age >= app.state.data.retirementAge).every(r => r.expenses > 0),
    alter: app.state.data.retirementAge
}));

try {
    // 1. Rendite im Ruhestand: Feld ist sichtbar, wirkt, und die Voreinstellung setzt sie mit
    let page = await beispiel();
    const vorher = await ergebnis(page);
    await tab(page, 'Vermögen');
    ok(await feld(page, 'Rendite Ruhestand').inputValue() === '4.5', 'Feld „Rendite Ruhestand“ zeigt 4,5 %');
    await feld(page, 'Rendite Ruhestand').click();
    await page.keyboard.press('Control+A'); // wie von Hand: Inhalt markieren und überschreiben
    await page.keyboard.type('2');
    await page.waitForTimeout(1000);
    ok(await feld(page, 'Rendite Ruhestand').inputValue() === '2' && (await ergebnis(page)).ende < vorher.ende, 'niedrigere Rendite im Ruhestand senkt das Endvermögen');
    await page.evaluate(() => app._applyPotPreset(0, 'tagesgeld'));
    await page.waitForTimeout(500);
    ok(await feld(page, 'Rendite Ruhestand').inputValue() === '2' && await feld(page, 'Rendite Sparphase').inputValue() === '2.5', 'Voreinstellung Tagesgeld setzt beide Renditen');

    // 2. Rentenbeginn 63: beide Tabs liefern dasselbe Ergebnis, ohne Jahre mit 0 € Ausgaben
    const r = {};
    for (const name of ['Vermögen', 'Ruhestand']) {
        page = await beispiel();
        await tab(page, name);
        for (let i = 0; i < 4; i++) {
            await feld(page, 'Renten-Beginn').locator('xpath=preceding-sibling::button').click();
            await page.waitForTimeout(700);
        }
        r[name] = await ergebnis(page);
        ok(r[name].alter === 63 && r[name].ausgaben, `Tab ${name}: Rentenbeginn 63, Ausgaben in jedem Rentenjahr`);
    }
    ok(r['Vermögen'].ende === r['Ruhestand'].ende, `beide Tabs gleich: ${r['Vermögen'].ende} / ${r['Ruhestand'].ende}`);
} finally { await browser.close(); }
console.log(fails ? `${fails} Prüfung(en) fehlgeschlagen` : 'Alles in Ordnung');
process.exit(fails ? 1 : 0);
