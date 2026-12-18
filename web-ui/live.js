import { display } from "./app.js";

// Der aktive Raum erhält seine Ereignisse über eine eigene Verbindung.
export function connect(view, loadHistory) {
    const stream = new EventSource("/stream?roomId=" + view.id);

    // Nach dem Öffnen auch den Verlauf aus der Zeit vor dem Stream berücksichtigen.
    function opened() {
        document.querySelector("#status").textContent = "● Verbunden";
        document.querySelector("#status").className = "online";
        loadHistory(view);
    }

    // Die Nachricht wird wie der Verlauf anhand der ID geprüft.
    function receive(event) {
        display(view, [JSON.parse(event.data)]);
    }

    // Beim Verlassen des Raumes darf kein alter Stream weiterlaufen.
    function close() {
        stream.close();
        clearTimeout(view.retry);
    }

    stream.onopen = opened;
    stream.onmessage = receive;
    view.signal.addEventListener("abort", close, { once: true });
}
