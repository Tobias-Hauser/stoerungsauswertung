# Störungsauswertung

Störungen mit Beginn, Ende und Ursache erfassen und automatisch auswerten: Wo steht die Anlage am längsten, was passiert immer wieder, wie verfügbar ist die Linie?

**Live:** https://mechatronik-dev.de/stoerung/ (Teil von [MechatronikerDev](https://mechatronik-dev.de))

## Was es kann

- **MTBF, MTTR und Verfügbarkeit** je Anlage, Begriffe nach DIN EN 13306
- **Betriebszeit aus dem Schichtmodell**, z. B. 16 h an 5 Tagen pro Woche
- **Pareto-Diagramme** nach Ursache (Stillstandszeit) und nach Anlage (Anzahl), mit 80-%-Linie
- **Wiederholfehler** werden erkannt, z. B. dreimal derselbe verschmutzte Sensor
- **Laufende Störungen** oben als Hinweis, mit „Störung beheben“
- **OEE-Rechner** (Verfügbarkeit × Leistung × Qualität), Stillstand lässt sich aus den erfassten Störungen übernehmen
- **CSV-Export** für Excel
- **Demo** mit Beispieldaten ohne Anmeldung

## Rechnung

- MTTR = Stillstandszeit / Anzahl Ausfälle
- MTBF = (Betriebszeit − Stillstandszeit) / Anzahl Ausfälle
- Verfügbarkeit = MTBF / (MTBF + MTTR)

Der Server prüft, dass Anlage, Beschreibung und Beginn vorhanden sind und das Ende nicht vor dem Beginn liegt. Die Diagramme sind selbst gezeichnetes SVG ohne Bibliothek.

## Aufbau

Reines HTML, CSS und JavaScript, keine Frameworks.

```
index.html              Seite
app.js                  Oberfläche und Fachlogik
gemeinsam/werkzeug.js   Gemeinsame Grundlage aller Werkzeuge: Konto, Demo-Modus, Speichern
gemeinsam/werkzeug.css  Gemeinsames Design
```

Auf der Website liegt `gemeinsam/` einmal für alle Werkzeuge unter `/gemeinsam/`. Das Backend (Python, SQLite) liegt im Repo [wartungsplaner](https://github.com/Tobias-Hauser/wartungsplaner) unter `server/server.py` (Endpunkte `/m/stoerung`). Alle Werkzeuge teilen sich Konto, Team und Rechte.

---

Entwickelt von **Tobias Hauser**, Mechatroniker (IHK) und Elektrofachkraft aus Freiburg, mit KI-Unterstützung.
Hilfsmittel ohne Gewähr.
