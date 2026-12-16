/* Browser-Test zum Datenschutz: Beim Öffnen und in der Beispielansicht geht keine Anfrage an fremde Server.
   Start im Repo-Ordner:  python3 -m http.server 8765   und dann:  node tests/fremde-server.test.mjs */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = 'http://localhost:8765/';
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK     ' : 'FEHLER ') + msg); if (!c) fails++; };

const browser = await chromium.launch();
try {
    for (const path of ['index.html', 'desktop/src/index.html']) {
        const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
        const fremd = [], kaputt = [];
        page.on('request', r => { if (/^(https?|wss?):/.test(r.url()) && !r.url().startsWith(BASE)) fremd.push(r.url()); });
        page.on('response', r => { if (r.status() >= 400 && /\/(lib|fonts)\//.test(r.url())) kaputt.push(r.url()); });
        await page.goto(BASE + path);
        await page.waitForTimeout(1500);
        await page.locator('.selection-card', { hasText: 'Beispiel' }).first().click();
        await page.waitForTimeout(2000);
        ok(!fremd.length, path + ': keine Anfrage an fremde Server ' + fremd.join(' '));
        ok(!kaputt.length, path + ': Schrift und Bibliotheken gefunden ' + kaputt.join(' '));
        ok(await page.evaluate(() => [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Outfit' && f.status === 'loaded')), path + ': Schrift Outfit geladen');
        ok(await page.evaluate(() => typeof Chart === 'function' && Object.keys(Chart.instances).length > 0), path + ': Diagramm gezeichnet');
        await page.close();
    }
} finally { await browser.close(); }
console.log(fails ? `${fails} Prüfung(en) fehlgeschlagen` : 'Alles in Ordnung');
process.exit(fails ? 1 : 0);
