# Chat-Oberfläche – Spezifikation für Bewertung 3

> KI-Entwurf zur fachlichen Prüfung. Der Auftrag verlangt eine selbst verfasste Spezifikation.

## Technik

Ich wähle HTML für die Struktur, CSS für die Gestaltung und JavaScript für die Bedienung, weil sich jeder Schritt direkt im Browser nachvollziehen lässt. Mit fetch und EventSource kann der Browser die vorhandenen HTTP- und SSE-Schnittstellen ohne Framework nutzen. Nginx liefert die Dateien aus web-ui/ aus und leitet Anfragen im Docker-Netz weiter, sodass zum Start nur Docker nötig ist.

## 1. Einstieg

```text
┌────────────────────────────────────────┐
│            Klassenchat                 │
│ Dein Name   [ Liam                   ] │
│ Raum        [ Allgemein            ▾ ] │
│             [ Chat öffnen            ] │
│ Hinweis bei ungültigem Namen           │
└────────────────────────────────────────┘
```

Der Name gilt für dieses Fenster. Nach Entfernen äusserer Leerzeichen sind 1 bis 255 Zeichen erlaubt. Sonst bleibt die Person im Formular und sieht den Grund. Enter und die Schaltfläche öffnen den gewählten Raum. Jedes Fenster erzeugt einmal mit crypto.randomUUID() seine eigene senderId. Die ID bleibt beim Raumwechsel gleich. Zwei Personen dürfen denselben Anzeigenamen haben.

Die Auswahlliste enthält Allgemein (11111111-1111-1111-1111-111111111111, mit Demodaten) und Projekte (22222222-2222-2222-2222-222222222222, anfangs leer). Der vorhandene Nachrichtenvertrag erlaubt freie Raum-UUIDs. Es braucht keine neuen Backend-Endpunkte, kein Login und keine Raumverwaltung.

## 2. Chat

```text
┌───────────────┬─────────────────────────────────────┐
│ Klassenchat   │ # Allgemein              ● Verbunden│
│ RÄUME         ├─────────────────────────────────────┤
│ ▸ Allgemein   │ Mia · 09:15                         │
│   Projekte    │ Hallo zusammen!                     │
│               │                          Du · 09:16 │
│               │                            Hallo Mia│
│               │ Fehler oder Verbindungsstatus       │
│ Liam          │ [ Nachricht schreiben … ] [Senden]  │
└───────────────┴─────────────────────────────────────┘
```

Dunkler Hintergrund, helle Schrift, aktive Raumzeile farbig markiert. Fremde Nachrichten stehen links, eigene rechts mit Akzentfarbe und der Kennzeichnung „Du“ neben dem Namen. Die senderId entscheidet über die Zuordnung. Die lokale Uhrzeit erscheint als HH:mm. In schmalen Fenstern ersetzt eine Auswahlliste die Seitenleiste. Der Verlauf scrollt unabhängig vom Eingabefeld. Er zeigt beim Einstieg die neuesten 50 Nachrichten, älteste oben. Bei leerem Raum steht „Noch keine Nachrichten“. Neue Einträge scrollen nur dann automatisch mit, wenn man bereits unten ist oder selbst sendet.

## 3. Browser und Gateway

Nur gateway veröffentlicht 8080:80. Alle Anfragen verwenden relative Pfade auf http://localhost:8080. Damit stimmen Protokoll, Host und Port für Seite und API überein. Der Browser braucht keine CORS-Freigabe. Nginx leitet /api/ und /stream mit unverändertem Pfad, Parametern und Last-Event-ID an chat-service:8080 im chat-net weiter. Für SSE gelten HTTP/1.1, kein Proxy-Buffering, kein Cache, keine Kompression und ein Lese-Timeout von 60 Sekunden. So werden kleine Ereignisse unmittelbar weitergegeben. Die Heartbeats des Dienstes halten die Verbindung im Leerlauf aktiv.

| Aufruf | Eingabe | Erfolgsantwort | Fehlerreaktion |
|---|---|---|---|
| GET /, /styles.css, /app.js und ggf. weitere lokale Module | kein Body | 200 HTML, CSS bzw. JavaScript | fehlende Datei 404, Startproblem im README prüfen |
| GET /api/messages?roomId=<UUID>&limit=50 | Raum und Anzahl, kein Body | 200 JSON-Liste von Nachrichten, neueste zuerst, ggf. [] | 400 bei falschen Parametern, bei Ausfall Hinweis und erneuter Abruf |
| POST /api/messages | Content-Type application/json, Beispiel unten | 202 mit vollständiger Nachricht, Speicherung erfolgt asynchron | 400 bei ungültigen Feldern, bei Netzwerkfehler oder 5xx Entwurf behalten |
| GET /stream?roomId=<UUID> | Accept text/event-stream, bei automatischer Wiederverbindung ggf. Last-Event-ID | 200 text/event-stream, je Ereignis ID und JSON | 400 bei ungültiger UUID, 409 bei fehlendem oder fremdem Anker, 503 bei zu vielen Clients, bei Ausfall erneut verbinden |

Beispiel für den POST-Body

```json
{"roomId":"11111111-1111-1111-1111-111111111111","senderId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","senderName":"Mia","content":"Hallo"}
```

Die Datenzeile des folgenden Ereignisses enthält genau das JSON der POST-Antwort. Ein Verlauf enthält ein Array solcher Objekte. Der Server ergänzt id und sentAt. Eine Leerzeile beendet das Ereignis. Kommentare wie „: heartbeat“ erscheinen nie im Chat.

```text
id: bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb
data: {"id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","roomId":"11111111-1111-1111-1111-111111111111","senderId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","senderName":"Mia","content":"Hallo","sentAt":"2026-12-18T08:15:00Z"}

```

## 4. Verhalten bei gleichzeitigen Ereignissen und Fehlern

- Beim Raumwechsel den alten EventSource schliessen, Wiederholungen stoppen und ausstehende Verlaufsabfragen abbrechen. Jede Öffnung bekommt eine fortlaufende Nummer. Nur Rückmeldungen der aktuellen Nummer und des aktuellen Raums dürfen die Anzeige verändern. So stört auch ein schneller Wechsel A–B–A den aktuellen Raum nicht.
- Zuerst den Stream öffnen, bei erfolgreicher Verbindung den Verlauf abrufen. Während der Abfrage eintreffende Live-Nachrichten sofort aufnehmen. Verlauf, POST-Antwort und Stream in einer gemeinsamen Map nach Nachrichten-ID zusammenführen. Nach sentAt aufsteigend anzeigen, bei gleicher Zeit die vorhandene Reihenfolge beibehalten. Ein später Verlauf darf bereits sichtbare Einträge nicht löschen.
- Bei Unterbrechung steht „Verbindung verloren – verbinde erneut“ im Kopf. EventSource versucht die Verbindung mit der letzten Ereignis-ID erneut. Nach einem Neustart kann der Dienst seinen lokalen Puffer verloren haben. Da EventSource den HTTP-Status im Fehlerereignis nicht offenlegt, bei endgültig geschlossener Quelle nach zwei Sekunden eine neue ohne Cursor öffnen. Nur eine Quelle und ein Wiederholungstimer pro Fenster. Nach jedem Öffnen Verlauf sofort sowie nach einer und drei Sekunden erneut abgleichen, um verzögert gespeicherte Nachrichten zu erfassen. Fehlgeschlagene Abfragen mit Abstand erneut versuchen. Bei erfolgreichem Öffnen „Verbunden“ anzeigen. Die Abfrage der letzten 50 deckt S5 ab. Bei längeren Ausfällen mit mehr als 50 verpassten oder stark verzögert gespeicherten Nachrichten ist vollständiges Nachholen damit nicht garantiert.
- Enter oder Senden übermittelt genau einmal. Leere oder reine Leerzeichen bleiben gesperrt. Während der Anfrage doppeltes Absenden verhindern. Erst bei 202 den gesendeten Entwurf löschen. Bei Fehler „Senden fehlgeschlagen. Bitte erneut versuchen.“ anzeigen und den Text erhalten. Bei einem Raumwechsel Rückmeldungen dem ursprünglichen Entwurf zuordnen. Kein automatisches erneutes Senden, weil ein zweiter POST eine neue ID erzeugen würde.
- Name und Inhalt ausschliesslich als Text mit textContent einsetzen. Damit führt der Browser fremdes HTML nicht aus. Lange Wörter mit overflow-wrap: anywhere umbrechen und die Breite der Nachrichten begrenzen.

## 5. Extras

Keine Extras. Der Nachrichtenvertrag und der Speicherweg bleiben unverändert.

## 6. Abnahme in Chrome

| Nr. | Handgriff | Bestanden, wenn |
|---|---|---|
| S1 | Frischer Klon, .env aus .env.example kopieren, docker compose up -d --build, docker compose ps prüfen, localhost:8080 öffnen | Einstieg erscheint mit Docker allein, nur gateway veröffentlicht Port 8080 |
| S2 | Liam eingeben, Allgemein öffnen | Demoverlauf mit Absender und lokaler Uhrzeit, älteste Nachricht oben |
| S3 | Zwei Fenster mit Liam und Mia in Allgemein, abwechselnd je drei nummerierte Texte senden | Alle sechs je Fenster genau einmal, im Gegenfenster jeweils spätestens nach 2 s ohne Neuladen, eigene optisch erkennbar |
| S4 | Drittes Fenster in Projekte, in Allgemein senden, drittes Fenster nach Allgemein wechseln, nochmals senden | Zuerst kein fremder Text, dann passender Verlauf und neue Live-Nachricht ohne Neuladen |
| S5 | docker compose restart chat-service ausführen, im anderen Fenster sofort nach Verfügbarkeit zwei eindeutige Texte senden | Ausfall sichtbar, automatische Wiederverbindung, beide Texte in beiden Fenstern je einmal |
| S6 | Als Nachricht `<img src=x onerror=alert(1)>`, dann 2000 x ohne Leerzeichen, dann nur Leerzeichen testen | Erster Text wörtlich sichtbar ohne Alarm oder Bildelement, zweiter bricht ohne horizontales Scrollen um, dritter löst keinen POST aus |
| S7 | docker compose stop chat-service, Text eingeben und senden, docker compose start chat-service, nach Bereitschaft erneut senden | Verständliche Fehlermeldung, Entwurf bleibt erhalten und lässt sich danach erfolgreich abschicken |
| S8 | Quellen, README und git ls-files prüfen | Deutsche Kommentare über allen Funktionen und Komponenten, englische sprechende Namen, Start- und Testanleitung, keine .env oder node_modules versioniert |
