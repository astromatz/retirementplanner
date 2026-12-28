# Ruhestandsplaner

## Bei jedem Update die Versionsnummer hochzählen

Der Nutzer erkennt daran, ob er die neueste Fassung vor sich hat. Die Nummer steht an drei Stellen und muss überall gleich sein:

1. `app.js`: `APP_VERSION` (Nummer und Datum, z. B. `Version 10 · 28.12.2026`)
2. `index.html`: `app.js?v=10`
3. `README.md`: Abzeichen `Version-10-green`

Sichtbar ist sie unten auf der Startseite und im Menü ⋮. `tests/ruhestand.test.mjs` prüft die Übereinstimmung.
Die App liest beim Öffnen die Nummer aus der `index.html` auf dem Server (`initUpdateCheck` in `app.js`) und meldet „Neue Version verfügbar“, wenn sie höher ist. Ohne Hochzählen erscheint diese Meldung nicht.
Andere geänderte Dateien brauchen zusätzlich einen höheren `?v=`-Zähler an der Stelle, an der sie geladen werden.
Im Abschlussbericht die neue Versionsnummer nennen.

## Tests

`python3 -m http.server 8765`, dann `node tests/ruhestand.test.mjs`, `node tests/fremde-server.test.mjs` und `node tests/simulation.test.js`.
