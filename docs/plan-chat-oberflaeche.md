# Umsetzungsplan – Chat-Oberfläche

Grundlage ist docs/spec-chat-oberflaeche.md. Vor Beginn der Implementierung diesen Plan auf main pushen. Änderungen danach als datierten Nachtrag mit Grund und betroffenen Schritten ergänzen. Den ursprünglichen Plan erhalten. Pro Schritt ein deutscher Commit nach Test und Besprechung. Unter „Geprüft und korrigiert“ später Ergebnis, Korrekturen und Stichworte aus den Verständnisfragen festhalten.

## 1. Gateway und Startseite · S1

**Ziel und Reihenfolge.** Erst den gemeinsamen Einstieg für Dateien, API und Stream prüfen. Alle weiteren Schritte verwenden diese Adresse.

**Auftrag an die KI im Wortlaut**

> Erstelle gateway/ mit Nginx und eine minimale Startseite in web-ui/. Kopiere die statischen Dateien beim Docker-Build ins Image. Ergänze Compose um den einzigen veröffentlichten Port 8080 am gateway. Leite /api/ und /stream ohne Pfadverlust weiter, deaktiviere SSE-Pufferung und dokumentiere den Start. Prüfe auch, dass lokale Zugangsdaten nicht ins Image kommen.

**Test.** Stack mit docker compose up -d --build starten. In docker compose ps nur eine Portfreigabe prüfen. Im Browser die Seite, den JSON-Verlauf für Allgemein und den ersten SSE-Kommentar über das Gateway prüfen.

**Commit** – Gateway und Startseite für den Chat bereitstellen

**Geprüft und korrigiert** – 18.12.2026: Docker-Build erfolgreich. Java belegt lokal 8080, deshalb Test mit temporärer Portfreigabe 18080. Startseite, Verlauf und Stream antworten mit 200, erster Kommentar „verbunden“. Verständnis: Nur das Gateway ist von aussen erreichbar, der Rest bleibt intern. Ohne Pufferung leitet Nginx sofort weiter. Test auf 8080 noch offen.

## 2. Einstieg und Verlauf · S2

**Ziel und Reihenfolge.** Raum und Identität festlegen, bevor Nachrichten gesendet werden.

**Auftrag an die KI im Wortlaut**

> Baue die beiden Ansichten der Spezifikation mit HTML, CSS und JavaScript. Prüfe den Namen und erzeuge eine eigene ID je Fenster. Lade den Raumverlauf, sortiere ihn chronologisch und zeige Namen, Uhrzeit sowie eigene und fremde Nachrichten unterscheidbar an. Behandle leere Räume und Ladefehler. Verwende deutsche Kommentare über jeder Funktion und englische Namen.

**Test.** Leeren Namen ablehnen. Allgemein mit den drei Demotexten chronologisch anzeigen. Projekte mit leerem Verlauf prüfen. Zwei Fenster mit gleichem Namen verwenden und unterschiedliche IDs prüfen.

**Commit** – Raumwahl und chronologischen Verlauf anzeigen

**Geprüft und korrigiert** – Chrome zeigt den Verlauf und die beiden Räume. Die ID unterscheidet gleichnamige Teilnehmer, reverse bringt die neuesten Nachrichten nach unten. Keine Änderung am Backend.

## 3. Senden und sichere Darstellung · S6 und S7

**Ziel und Reihenfolge.** Die Darstellung und Sendeantwort müssen verlässlich funktionieren, bevor zusätzliche Live-Ereignisse eintreffen.

**Auftrag an die KI im Wortlaut**

> Implementiere POST per Enter und Schaltfläche mit Schutz vor doppeltem Absenden. Erhalte Entwürfe bei Fehlern. Führe Nachrichten nach ID zusammen, setze fremde Inhalte mit textContent ein und begrenze die Breite langer Wörter. Richte einen im Docker-Container ausführbaren Browsertest mit Playwright für S6 ein. Beschreibe den Testbefehl im README.

**Test.** In Chrome HTML-Beispiel, 2000 Zeichen und Leerzeichen prüfen. Im automatischen Test sichtbaren Originaltext und fehlendes img-Element prüfen. Bei gestopptem chat-service senden, Fehler und unveränderten Entwurf prüfen, nach Start erneut senden.

**Commit** – Nachrichten sicher anzeigen und Entwürfe bei Sendefehlern erhalten

**Geprüft und korrigiert** – Chrome: HTML blieb Text, 2000 Zeichen brachen um, Leerzeichen waren gesperrt. Beim gestoppten Dienst blieb der Entwurf stehen und liess sich danach senden. Verständnis: textContent zeigt Text an, 202 bestätigt die Annahme. Gemeinsamer Browserlauf mit Live-Schritten, Testdatei folgt mit der Wiederverbindung.

## 4. Live-Stream und Raumwechsel · S3 und S4

**Ziel und Reihenfolge.** Den normalen Live-Weg absichern, bevor Ausfälle simuliert werden.

**Auftrag an die KI im Wortlaut**

> Öffne pro aktivem Raum einen EventSource über das Gateway. Führe Live-, POST- und Verlaufsdaten über dieselbe Nachrichten-ID zusammen. Schliesse beim Wechsel den alten Stream und verhindere verspätete Aktualisierungen aus früheren Ansichten. Prüfe das Verhalten mit drei Browserfenstern.

**Test.** Je drei nummerierte Nachrichten aus zwei Fenstern senden, IDs, Anzahl und Zwei-Sekunden-Grenze prüfen. Drittes Fenster in Projekte beobachten, nach Allgemein wechseln und neue Nachricht empfangen. Schnell hin und zurück wechseln und alte Verbindungen prüfen.

**Commit** – Live-Nachrichten je Raum genau einmal anzeigen

**Geprüft und korrigiert** – Chrome mit drei Fenstern: sechs Nachrichten innerhalb von zwei Sekunden, kein Übertritt nach Projekte, nach Wechsel Verlauf und neue Nachricht. Verständnis: Alten Stream schliessen, nur den neuen Raum empfangen. Bereits bekannte IDs unterdrücken doppelte Einträge.

## 5. Wiederverbindung · S5

**Ziel und Reihenfolge.** Den funktionierenden Stream um einen kontrollierten Wiederanlauf ergänzen.

**Auftrag an die KI im Wortlaut**

> Zeige den Verbindungszustand an. Berücksichtige Last-Event-ID und einen verlorenen Serverpuffer. Öffne nach endgültigem Abbruch einen frischen Stream und gleiche den Verlauf gemäss Spezifikation ab. Ergänze einen automatisierten Browsertest, der eine Unterbrechung und überlappende IDs aus Stream und Verlauf auslöst und genau eine sichtbare Nachricht je ID prüft.

**Test.** docker compose restart chat-service mit zwei Fenstern. Zwei Nachrichten unmittelbar nach Wiederverfügbarkeit senden. Ausfallanzeige, automatische Rückkehr und beide Nachrichten je einmal prüfen. S5- und S6-Tests gemeinsam laufen lassen.

**Commit** – Verbindung wiederherstellen und doppelte Nachrichten verhindern

**Geprüft und korrigiert** – Chrome und Docker-Browserlauf erfolgreich. Verpasste Nachrichten per Verlauf abgleichen, weil der Neustart den Live-Puffer leert. Offline-Ereignis explizit behandeln, da Chrome den Stream noch als offen meldete. Unter dem internen Docker-Namen war randomUUID nicht verfügbar, deshalb vier zufällige 32-Bit-Zahlen als senderId. Die ID ist im Vertrag eine Zeichenkette. S6-Test mit dem gemeinsamen S5-Lauf versioniert.

## 6. Gesamtabnahme und Anleitung · S1 bis S8

**Ziel und Reihenfolge.** Erst den vollständigen Stand aus einem frischen Klon prüfen, dann die Abgabe markieren.

**Auftrag an die KI im Wortlaut**

> Aktualisiere README samt Stand-Tabelle, Start, Raumwahl, Browserprüfung und einem gemeinsamen Testbefehl. Prüfe .env.example, Git-Ausschlüsse, Kommentare und Namen. Führe S1 bis S8 gegen den vollständigen Stand aus und dokumentiere nur beobachtete Ergebnisse sowie offene Grenzen.

**Test.** Frischen Klon mit .env aus der Vorlage starten. Alle acht Zeilen der Abnahmetabelle in Chrome durchgehen. Gemeinsamen Testlauf und ausschliessliche Freigabe von 8080 prüfen. Keine Zugangsdaten oder node_modules im Git-Bestand.

**Commit** – Startanleitung und Gesamtabnahme der Chat-Oberfläche dokumentieren

**Geprüft und korrigiert** – 18.12.2026: Frischer Klon f262215, nur .env.example als Vorlage, alle fünf Dienste erfolgreich gebaut und gestartet. Die unveränderte Compose-Konfiguration veröffentlicht ausschliesslich gateway:8080. Jetty belegt auf diesem Rechner 8080. Deshalb separates Netz und Testport 18081 im Klon, 18080 im Arbeitsprojekt. S1 auf dem geforderten Host-Port nicht praktisch bestätigt. Chrome prüfte S2–S7 mit drei Fenstern, Offline-Modus und tatsächlichem Stop/Start des Chat-Service. Docker-Browserlauf ebenfalls grün. S8: Kommentare, Anleitung und Git-Dateiliste geprüft. Erkenntnisse: Frischer Klon deckt versteckte lokale Abhängigkeiten auf, zwei Treffer für eine ID wären eine Dublette. Abweichung: Browserprüfungen liefen gemeinsam, die Oberfläche wurde vor der Aufteilung auf die einzelnen Commits integriert getestet. Die Ansicht selbst dient statt einer laufenden Nummer als eindeutige Kennung beim Raumwechsel.

## Abschluss

Nach erfolgreicher Abnahme main pushen, den Tag bewertung-3 auf den geprüften Stand setzen und vor dem 18.12.2026 um 23:59 Uhr pushen. Ziel des Tags im Fork kontrollieren. Das Review bezieht sich auf diesen Stand.

## Nachträge

Noch keine.
