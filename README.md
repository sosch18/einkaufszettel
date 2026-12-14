# Einkaufsliste

Eine kleine Progressive Web App: Artikel eingeben, Laden wählen, in Laufreihenfolge einkaufen.

- Eine Liste je Laden (Hit, Aldi, dm, Sonstiges und eigene), sortiert nach Abteilungen
- „Egal“-Artikel stehen bei Hit und Aldi, bis sie einmal abgehakt sind
- Verschobene Artikel merken sich Abteilung und Position für den jeweiligen Laden
- Gekaufte Artikel für Troisdorf landen auf der Liste „Mitnehmen“
- Funktioniert offline, Backup als Datei

Kein Framework, kein Build, kein Server. Alle Daten liegen im Browser des Geräts (`localStorage`).

## Veröffentlichen

In GitHub unter **Settings → Pages** als Quelle **Deploy from a branch**, Branch `main`, Ordner `/ (root)` wählen.
Danach die angezeigte Adresse in Chrome auf dem Handy öffnen und im Menü **App installieren** wählen.

## Ändern

| Datei | Inhalt |
|---|---|
| `data.js` | Läden, Abteilungen und Wörterbuch für die automatische Zuordnung |
| `app.js` | Logik und Ansichten |
| `style.css` | Aussehen |
| `papier.webp`, `graphit.png`, `kugel.webp`, `riss-*.svg` | Knitterpapier und Risskanten des Einkaufszettels |
| `patrick-hand.woff2` | Handschrift „Patrick Hand“ von Patrick Wagesreiter, SIL Open Font License |
| `sw.js` | Offline-Modus |

Nach jeder Änderung `VERSION` in `sw.js` erhöhen, sonst bleibt auf dem Handy der alte Stand.
Geänderte Startreihenfolgen in `data.js` gelten nur für neue Installationen; bestehende ändert man in der App.

Lokal testen: `python -m http.server 8123` und `http://localhost:8123` öffnen.
