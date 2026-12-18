import { display } from "./app.js";

const status = document.querySelector("#status");

// Beim Raumwechsel beendet dieselbe Abbruchmeldung Stream und alle Wiederholungen.
export function connect(view, loadHistory) {
    let stream;
    let reconnect;
    let firstCheck;
    let secondCheck;

    // Erst nach erfolgreichem Öffnen auf live schalten und Speicherverzögerungen abfangen.
    function opened() {
        if (view.signal.aborted) return;
        status.textContent = "● Verbunden";
        status.className = "online";
        clearTimeout(firstCheck);
        clearTimeout(secondCheck);
        loadHistory(view);
        firstCheck = setTimeout(loadHistory, 1000, view);
        secondCheck = setTimeout(loadHistory, 3000, view);
    }

    // Die native Wiederverbindung nutzt die letzte ID. Bei endgültigem Fehler neu beginnen.
    function disconnected() {
        if (view.signal.aborted) return;
        status.textContent = "Verbindung verloren – verbinde erneut";
        status.className = "";
        if (navigator.onLine && stream.readyState === EventSource.CLOSED) {
            clearTimeout(reconnect);
            reconnect = setTimeout(open, 2000);
        }
    }

    // Der gemeinsame ID-Abgleich erfasst auch die eigene POST-Antwort.
    function receive(event) {
        display(view, [JSON.parse(event.data)]);
    }

    // Eine frische Quelle besitzt nach einem Serverneustart keinen veralteten Cursor.
    function open() {
        if (view.signal.aborted) return;
        clearTimeout(reconnect);
        stream?.close();
        stream = new EventSource("/stream?roomId=" + view.id);
        stream.onopen = opened;
        stream.onmessage = receive;
        stream.onerror = disconnected;
    }

    // Ein Browser kann den Netzverlust vor der offenen HTTP-Verbindung melden.
    function offline() {
        clearTimeout(reconnect);
        stream.close();
        disconnected();
    }

    // Alte Timer dürfen keinen verlassenen Raum wieder öffnen.
    function close() {
        stream.close();
        clearTimeout(view.retry);
        clearTimeout(reconnect);
        clearTimeout(firstCheck);
        clearTimeout(secondCheck);
    }

    status.textContent = "Verbinde …";
    status.className = "";
    view.signal.addEventListener("abort", close, { once: true });
    window.addEventListener("offline", offline, { signal: view.signal });
    window.addEventListener("online", open, { signal: view.signal });
    open();
}
