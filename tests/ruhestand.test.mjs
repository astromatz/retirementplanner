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

    // 3. Alter Plan: Rente mit 63, Bedarf erst ab 67. Warnung in beiden Tabs, kein „Sicher“, nach der Korrektur weg
    page = await beispiel();
    const warnung = () => page.locator('.js-phase-warning .warning-box').locator('visible=true');
    const status = () => page.locator('#security-label').textContent();
    ok(await warnung().count() === 0 && /Sicher/.test(await status()), 'vollständiger Plan: keine Warnung');
    await page.evaluate(() => { app.state.data.retirementAge = 63; app.updateDashboard(false, true); });
    ok(/Alter 63 bis 66/.test(await warnung().textContent()), 'Tab Ergebnis: Warnung nennt Alter 63 bis 66');
    ok(/Nicht aussagekräftig/.test(await status()), 'Sicherheitscheck zeigt nicht „Sicher“');
    await tab(page, 'Ruhestand');
    ok(await warnung().count() === 1, 'Tab Ruhestand: Warnung sichtbar');
    await page.locator('.card-expenses .pill-row').first().click();
    for (let i = 4; i > 0; i--) {
        await page.locator('.card-expenses input[oninput*="fromAge"]').first().locator('xpath=preceding-sibling::button').click();
        await page.waitForTimeout(700);
        if (i === 2) ok(/Für Alter 63 bis 64|Für Alter 63 fehlt/.test(await warnung().textContent()), 'Warnung folgt der Eingabe');
    }
    ok(await warnung().count() === 0, 'Phase auf 63 gestellt: Warnung weg');
    await page.evaluate(() => { app.state.data.retirementPhases = []; app.updateDashboard(false, true); });
    ok(/Alter 63 bis 90.*Leg unter/s.test(await warnung().textContent()), 'ganz ohne Bedarfsphase: Warnung bis zum Planungsende');

    // 4. Jahresabschluss (🎯): Dialog öffnet, Ist-Wert wirkt und übersteht das Neuladen, auch wenn später ein Topf dazukommt
    page = await beispiel();
    const dialog = page.locator('#realityCheckModal');
    const zeigeTabelle = async () => { await tab(page, 'Ergebnis'); await page.locator('#btn-details-text').click(); await page.waitForTimeout(400); };
    await zeigeTabelle();
    await page.locator('.btn-rc').first().click();
    ok(await dialog.isVisible(), 'Jahresabschluss: Dialog öffnet');
    await page.locator('.rc-pot-input').click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('80000');
    await page.locator('#btn-save-rc').click();
    await page.waitForTimeout(700);
    const ersteZeile = () => page.locator('#mobile-details-table tr.is-real');
    ok(!await dialog.isVisible() && /80\.000/.test(await ersteZeile().textContent()), 'Jahresabschluss: Ist-Wert 80.000 € steht in der Tabelle');
    await page.reload();
    await page.waitForTimeout(1000);
    await page.evaluate(() => app.addNewPot());
    await page.waitForTimeout(700);
    await zeigeTabelle();
    await page.locator('.btn-rc').first().click();
    ok(await dialog.isVisible() && (await page.locator('.rc-pot-input').evaluateAll(f => f.map(x => x.value))).join() === '80000,0', 'Jahresabschluss: öffnet auch mit später angelegtem Topf');

    // 5. Plan aus den ersten Versionen: Datei mit Ist-Werten als Objekt laden, Dialog öffnet und speichert
    for (const [alt, erwartet] of [[{}, '59000'], [{ 35: [70000] }, '70000']]) {
        page = await beispiel();
        const datei = await page.evaluate(async alt => {
            const { encryptData } = await import('./utils/storage.js?v=2');
            return Array.from(await encryptData({ ...app.state.data, realHistory: alt }, 'geheim'));
        }, alt);
        await page.locator('input[type=file]').first().setInputFiles({ name: 'alt.encrypted', mimeType: 'application/octet-stream', buffer: Buffer.from(datei) });
        await page.locator('#passwordInput').fill('geheim');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1200);
        const dlg = page.locator('#realityCheckModal');
        await tab(page, 'Ergebnis');
        await page.locator('#btn-details-text').click();
        await page.locator('.btn-rc').first().click();
        ok(await dlg.isVisible() && await page.locator('.rc-pot-input').inputValue() === erwartet, `alter Plan ${JSON.stringify(alt)}: Dialog öffnet mit ${erwartet}`);
        await page.locator('.rc-pot-input').click();
        await page.keyboard.press('Control+A');
        await page.keyboard.type('80000');
        await page.locator('#btn-save-rc').click();
        await page.waitForTimeout(700);
        ok(/80\.000/.test(await page.locator('#mobile-details-table tr.is-real').textContent()), `alter Plan ${JSON.stringify(alt)}: Ist-Wert gespeichert`);
    }

    // 6. Jahreswechsel: Abschluss 2026 speichern, 2027 neu öffnen
    page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    page.on('pageerror', e => ok(false, 'JavaScript-Fehler: ' + e.message));
    await page.clock.setFixedTime(new Date('2026-12-28T12:00:00'));
    await page.goto('http://localhost:8765/index.html');
    await page.locator('.selection-card', { hasText: 'Beispiel' }).first().click();
    await page.waitForTimeout(1000);
    await page.evaluate(() => app.addNewPot());
    await page.waitForTimeout(700);
    const oeffne = async () => { await tab(page, 'Ergebnis'); await page.locator('#btn-details-text').click(); await page.locator('.btn-rc').first().click(); };
    await oeffne();
    ok(/Ende 2026 \(Alter 35\)/.test(await page.locator('#rcModalDescription').textContent()), 'Dialog nennt das Jahr');
    await page.locator('.rc-pot-input').nth(0).fill('80000');
    await page.evaluate(() => document.querySelectorAll('.rc-pot-input').forEach((f, i) => { f.value = [80000, 5000][i]; }));
    await page.locator('#btn-save-rc').click();
    await page.waitForTimeout(700);
    const hinweis = () => page.locator('.js-year-notice').locator('visible=true');
    ok(await hinweis().count() === 0, '2026: kein Hinweis zum Jahreswechsel');
    await page.clock.setFixedTime(new Date('2027-01-02T12:00:00'));
    await page.reload();
    await page.waitForTimeout(1000);
    const stand = () => page.evaluate(() => { const d = app.state.data; return [d.currentAge, ...d.pots.map(p => p.value), app.simulationResults[0].year, app.simulationResults[0].isReal].join(); });
    ok(await stand() === '36,80000,5000,2027,false', '2027: Alter 36, Startkapital 80.000 € und 5.000 €: ' + await stand());
    ok(/Jahresabschluss 2026 ist jetzt dein Startkapital.*Alter steht auf 36/.test(await hinweis().textContent()), '2027: Hinweis erscheint');
    await page.evaluate(() => { app.state.data.pots[0].value = 90000; app.updateDashboard(false, true); });
    ok(await stand() === '36,90000,5000,2027,false', '2027: eigene Änderung am Startkapital bleibt');

    // 7. Topf löschen: Ist-Werte bleiben beim richtigen Topf
    page.on('dialog', d => d.accept());
    await page.evaluate(() => app.deletePot(0));
    await page.waitForTimeout(700);
    ok(await page.evaluate(() => JSON.stringify(app.state.data.realHistory[0].pots)) === '[5000]', 'gelöschter Topf: Ist-Wert des anderen Topfs bleibt richtig');

    // 8. Versionsnummer: sichtbar auf der Startseite und im Menü, gleich mit index.html und README
    page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await page.goto('http://localhost:8765/index.html');
    await page.waitForTimeout(500);
    const version = await page.locator('.landing-footer .js-app-version').textContent();
    const nr = version.match(/^Version (\d+) · \d{2}\.\d{2}\.\d{4} · aktuell$/)?.[1];
    ok(nr && await page.locator('.landing-footer .js-app-version').isVisible(), `Startseite zeigt „${version}“`);
    ok((await page.content()).includes(`app.js?v=${nr}"`), 'index.html lädt dieselbe Nummer');
    ok((await (await page.request.get('http://localhost:8765/README.md')).text()).includes(`Version-${nr}-`), 'README nennt dieselbe Nummer');
    await page.locator('.selection-card', { hasText: 'Beispiel' }).first().click();
    await page.locator('#menu-trigger').click();
    ok(await page.locator('#header-menu .js-app-version').isVisible() && await page.locator('#header-menu .js-app-version').textContent() === version, 'Menü zeigt dieselbe Version');
    const meldung = () => page.locator('.js-update-notice').locator('visible=true');
    ok(await meldung().count() === 0, 'gleiche Version: keine Meldung');

    // 9. Auf dem Server liegt eine neuere Version: Meldung, Neuladen behält den Plan; offline bleibt es still
    let server = 'neu';
    await page.route('**/index.html', async route => {
        if (route.request().resourceType() === 'document') return route.continue();
        if (server === 'offline') return route.abort();
        const antwort = await route.fetch();
        await route.fulfill({ response: antwort, body: (await antwort.text()).replace(/app\.js\?v=\d+/, `app.js?v=${+nr + 1}`) });
    });
    await page.reload();
    await page.waitForTimeout(1000);
    ok(await meldung().count() === 1 && /Neue Version verfügbar/.test(await meldung().textContent()), 'neuere Version: Meldung erscheint');
    await page.evaluate(() => { app.state.data.pots[0].value = 77777; }); // noch nicht automatisch gesichert
    server = 'offline';
    await meldung().locator('button').click();
    await page.waitForTimeout(1500);
    ok(await page.evaluate(() => app.state.data.pots[0].value) === 77777, 'Neuladen über die Meldung behält den offenen Plan');
    ok(await meldung().count() === 0 && !/aktuell|veraltet/.test(await page.locator('#header-menu .js-app-version').textContent()), 'offline: keine Meldung, keine Aussage zur Aktualität');

    // 10. Zwei Töpfe mit unterschiedlichem Ende der Sparphase: jeder Topf spart nur bis zu seinem eigenen „Bis“-Alter
    page = await beispiel();
    await page.evaluate(() => {
        const d = app.state.data;
        d.pots[0].savingsPhases = [{ fromAge: 35, toAge: 67, amount: 100 }];
        d.pots.push({ ...structuredClone(d.pots[0]), name: 'Topf 2', savingsPhases: [{ fromAge: 35, toAge: 63, amount: 200 }] });
        app.updateDashboard(false, true);
    });
    await tab(page, 'Vermögen');
    await page.locator('.pill-row:visible', { hasText: 'Phase 1' }).first().click();
    await page.locator('input[oninput*="toAge"]:visible').click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('60');
    await page.waitForTimeout(1000);
    const raten = await page.evaluate(() => [59, 60, 62, 63].map(a => app.simulationResults.find(r => r.age === a).savings / 12).join());
    ok(raten === '300,200,200,0', 'Topf 1 bis 60, Topf 2 bis 63: Sparrate mit 59/60/62/63 = ' + raten);

    // 11. Rentenbeginn über das Ende einer anderen Sparphase hinweg ändern: nur Phasen „bis zur Rente“ wandern mit
    page = await beispiel();
    await page.evaluate(() => {
        const d = app.state.data;
        d.pots[0].savingsPhases = [{ fromAge: 35, toAge: 64, amount: 100 }, { fromAge: 64, toAge: 67, amount: 200 }];
        app.updateDashboard(false, true);
    });
    await tab(page, 'Vermögen');
    const klickRente = async (richtung, mal) => {
        for (let i = 0; i < mal; i++) {
            await feld(page, 'Renten-Beginn').locator(`xpath=${richtung}-sibling::button`).click();
            await page.waitForTimeout(500);
        }
    };
    const enden = () => page.evaluate(() => [app.state.data.retirementAge, ...app.state.data.pots[0].savingsPhases.map(p => p.toAge)].join());
    await klickRente('preceding', 4);
    ok(await enden() === '63,64,63', 'Rente 67 → 63: „bis 64“ bleibt, „bis zur Rente“ geht mit: ' + await enden());
    await klickRente('following', 5);
    ok(await enden() === '68,64,68', 'Rente 63 → 68: „bis 64“ bleibt, „bis zur Rente“ geht mit: ' + await enden());
    await page.reload();
    await page.waitForTimeout(1000);
    ok(await enden() === '68,64,68' && await page.evaluate(() => app.state.data.pensions.every(p => p.startAge === 68)), 'nach dem Neuladen passen Sparphasen und Renten zum Rentenbeginn: ' + await enden());
    await tab(page, 'Vermögen');
    await klickRente('preceding', 4); // Rente 64, „bis 64“ bleibt eigenständig
    await page.evaluate(() => app.updateSavingsPhaseDirect(0, 0, 'toAge', '64')); // bewusst auf den Rentenbeginn gesetzt
    await klickRente('following', 1);
    ok(await enden() === '65,65,65', 'von Hand auf den Rentenbeginn gesetzt: geht wieder mit: ' + await enden());
} finally { await browser.close(); }
console.log(fails ? `${fails} Prüfung(en) fehlgeschlagen` : 'Alles in Ordnung');
process.exit(fails ? 1 : 0);
