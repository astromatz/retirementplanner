# 🌱 Ruhestandsplaner v1.0

Ein modernes, privatsphäre-fokussiertes Tool zur bankunabhängigen Ruhestandsplanung. Berechnen Sie Ihre Rentenlücke, simulieren Sie verschiedene Sparszenarien und behalten Sie Ihre Vermögensentwicklung im Blick.

![Lizenz](https://img.shields.io/badge/Lizenz-Privat-blue)
![Version](https://img.shields.io/badge/Version-10-green)
![Datenschutz](https://img.shields.io/badge/Datenschutz-Lokal--First-success)

## 📸 Impressionen

| Landing Page | Dashboard & Chart |
|:---:|:---:|
| ![Landing Page](docs/images/landing_page.png) | ![Dashboard](docs/images/dashboard_overview.png) |

| Editor (Anpassung) | Data Details & Reality Check |
|:---:|:---:|
| ![Editor](docs/images/editor_detail.png) | ![Table & Reality Check](docs/images/table_details.png) |

## ✨ Features

- **Multi-Asset-Simulation:** Verwalten Sie verschiedene Töpfe (ETF-Depots, Sparkonten, etc.) mit individuellen Zinssätzen für Spar- und Rentenphase.
- **Dynamische Phasen:** Definieren Sie unterschiedliche Sparraten und Entnahmebedarfe für verschiedene Lebensabschnitte.
- **Realitätscheck (🎯):** Hinterlegen Sie zum Jahresende die echten Kontostände (Jahresabschluss). Im neuen Jahr werden sie automatisch zum Startkapital, das Alter rückt mit und der Bedarf steigt um die Inflation.
- **Inflations-Rechner:** Schalten Sie per Klick zwischen Nominalwerten und realer Kaufkraft um.
- **Sicherheits-Check:** Integrierte KPI zur Erfolgswahrscheinlichkeit Ihrer Strategie (basierend auf der Safe Withdrawal Rate).
- **Daten-Export:** 
    - 📊 **CSV-Export** für die Weiterverarbeitung in Excel.
    - 🖨️ **Druck-Optimierung** für ein sauberes PDF- oder Papier-Handout.
- **Desktop-App:** Kann als eigenständige Windows-Anwendung (`.exe`) installiert werden.

## 🔒 Datenschutz & Sicherheit

Dieses Tool verfolgt einen **"Local-First"** Ansatz:
- **Keine Cloud:** Ihre Finanzdaten werden niemals an einen Server gesendet.
- **Keine fremden Server:** Beim Öffnen verbindet sich die Web-Version nur mit GitHub, wo sie gehostet ist. GitHub sieht dabei wie jeder Hoster die IP-Adresse. Schrift und Diagramm-Bibliotheken liegen im Repo und werden nicht von Google oder einem CDN geladen. Beim Öffnen fragt die App dort auch nach, ob es eine neuere Version gibt.
- **Lokale Verarbeitung:** Alle Berechnungen finden direkt in Ihrem Browser (oder der Desktop-App) statt.
- **Dateibasierter Speicher:** Sie können Ihren Plan verschlüsselt als Datei speichern und lokal archivieren.

## 🚀 Installation & Nutzung

### Web-Version (Lokal)
1. Repository klonen oder ZIP herunterladen.
2. `index.html` in einem modernen Browser öffnen (oder per `npx http-server` 

### 📱 iPhone / iPad – Als App auf dem Homescreen ablegen

Die Web-Version lässt sich auf dem iPhone oder iPad ganz einfach wie eine richtige App nutzen:

1. Die Seite https://astromatz.github.io/retirementplanner/ in **Safari** öffnen.
2. Unten auf das **Teilen-Symbol** tippen (das Viereck mit dem Pfeil nach oben ↑).
3. Im Menü nach unten scrollen und **„Zum Home-Bildschirm"** antippen.
4. Einen Namen vergeben und auf **„Hinzufügen"** tippen.

Die App erscheint danach wie jede andere App auf dem Homescreen und lässt sich direkt darüber starten – ganz ohne Browser-Adressleiste.

> **Hinweis:** Alle Daten bleiben lokal im Gerät. Zum Öffnen braucht die Web-Version eine Internetverbindung.

### Desktop-Version bauen
Das Projekt nutzt **Electron** und **Electron Forge**:
```bash
cd retirement_planner_desktop
npm install
npm run make
```
Die fertige `setup.exe` findest du anschließend im Ordner `out/make/`.

## 🛠 Technologien

- **Frontend:** Vanilla JS (ES6 modules), HTML5, CSS3 (Glassmorphism Design)
- **Charts:** [Chart.js](https://www.chartjs.org/)
- **Desktop-Wrapper:** [Electron](https://www.electronjs.org/)

### Tests

Rechenkern (Zins je Phase, Inflation, Entnahme, Steuer, Sparphasen):

```bash
node tests/simulation.test.js
node tests/test_simulation.js
```

Browsertests (Playwright):

```bash
python3 -m http.server 8765
node tests/ruhestand.test.mjs       # Rendite im Ruhestand, Rentenbeginn in beiden Tabs
node tests/fremde-server.test.mjs   # schlägt an, wenn die App beim Öffnen einen fremden Server anspricht
```

### Mitgelieferte Schrift und Bibliotheken

| Bestandteil | Ordner | Lizenz |
|---|---|---|
| Chart.js 4.6.3 | `lib/` | MIT (`lib/LICENSE-chart.js.txt`) |
| chartjs-plugin-annotation 3.1.0 | `lib/` | MIT (`lib/LICENSE-chartjs-plugin-annotation.txt`) |
| Schrift Outfit | `fonts/` | SIL Open Font License 1.1 (`fonts/LICENSE-Outfit.txt`) |

Die Desktop-Version hat eigene Kopien unter `desktop/src/`.

---

### Rechtlicher Hinweis
© 2026 Mathias Böhme. 
Alle Berechnungen dieses Tools dienen der Orientierung und sind ohne Gewähr. Dies stellt keine Anlageberatung oder steuerliche Beratung dar.
