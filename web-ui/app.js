import { setupComposer } from "./send.js";
import { connect } from "./live.js";

const room = document.querySelector("#room");
const mobile = document.querySelector("#mobile");
const nameField = document.querySelector("#name");
const messages = document.querySelector("#messages");
const historyError = document.querySelector("#historyError");
// Auch unter dem internen Docker-Hostnamen sind sichere Zufallswerte verfügbar.
const user = { senderId: crypto.getRandomValues(new Uint32Array(4)).join("-") };
let active;

// Ein Fenster behält seine eigene Identität über alle Raumwechsel.
function join(event) {
    event.preventDefault();
    user.senderName = nameField.value.trim();
    if (!user.senderName) {
        nameField.setCustomValidity("Bitte gib einen Namen ein.");
        nameField.reportValidity();
        return;
    }
    document.querySelector("#identity").textContent = user.senderName;
    document.querySelector("#entry").hidden = true;
    document.querySelector("#chat").hidden = false;
    openRoom(room.value);
}

// Ein neuer Eingabeversuch darf die Namensprüfung wiederholen.
function resetValidation() {
    nameField.setCustomValidity("");
}

// Dieselben Räume stehen in der Seitenleiste und auf kleinen Bildschirmen bereit.
function setupRooms() {
    for (const option of room.options) {
        mobile.add(option.cloneNode(true));
        const button = document.createElement("button");
        button.textContent = "#  " + option.text;
        button.value = option.value;
        button.addEventListener("click", selectRoom);
        document.querySelector("nav").append(button);
    }
    mobile.addEventListener("change", selectRoom);
}

// Auch bei schnellem Wechsel wird nur der neu gewählte Raum geöffnet.
function selectRoom(event) {
    if (event.currentTarget.value !== active.id) {
        openRoom(event.currentTarget.value);
    }
}

// Jede Ansicht besitzt ihre eigenen Anfragen. Abbrechen beendet auch ihre Timer.
function openRoom(id) {
    active?.controller.abort();
    const controller = new AbortController();
    active = { id, controller, signal: controller.signal, entries: new Map() };
    room.value = id;
    mobile.value = id;
    document.querySelector("#title").textContent = "# " + room.selectedOptions[0].text;
    for (const button of document.querySelectorAll("nav button")) {
        button.setAttribute("aria-current", String(button.value === id));
    }
    historyError.textContent = "";
    messages.textContent = "Verlauf wird geladen …";
    setupComposer(active, user, display);
    connect(active, loadHistory);
    loadHistory(active);
}

// Fehlgeschlagene Abfragen wiederholen, solange dieser Raum noch offen ist.
async function loadHistory(view) {
    if (view.signal.aborted || view.loading) return;
    view.loading = true;
    clearTimeout(view.retry);
    try {
        const response = await fetch("/api/messages?roomId=" + view.id + "&limit=50", {
            signal: view.signal, cache: "no-store"
        });
        if (!response.ok) throw new Error("Verlauf nicht verfügbar");
        const history = await response.json();
        if (view.signal.aborted) return;
        historyError.textContent = "";
        display(view, history.reverse());
    } catch {
        if (view.signal.aborted) return;
        historyError.textContent = "Verlauf nicht verfügbar. Neuer Versuch folgt.";
        view.retry = setTimeout(loadHistory, 3000, view);
    } finally {
        view.loading = false;
    }
}

// Textknoten verhindern, dass Namen oder Inhalte als HTML ausgeführt werden.
function bubble(message) {
    const row = document.createElement("article");
    row.dataset.id = message.id;
    const label = document.createElement("small");
    const time = new Date(message.sentAt).toLocaleTimeString("de-CH", {
        hour: "2-digit", minute: "2-digit"
    });
    let author = message.senderName;
    if (message.senderId === user.senderId) {
        row.className = "mine";
        author = "Du · " + author;
    }
    label.textContent = author + " · " + time;
    const content = document.createElement("div");
    content.textContent = message.content;
    row.append(label, content);
    return row;
}

// Nur neue IDs einfügen. Auch ein später geladener Verlauf bleibt zeitlich sortiert.
export function display(view, incoming) {
    if (view !== active) return;
    let follow = messages.scrollHeight - messages.clientHeight - messages.scrollTop < 40;
    if (!view.entries.size) messages.replaceChildren();
    for (const message of incoming) {
        if (message.roomId !== view.id || view.entries.has(message.id)) continue;
        const row = bubble(message);
        const timestamp = Date.parse(message.sentAt);
        let next = null;
        let previous = messages.lastElementChild;
        while (previous && view.entries.get(previous.dataset.id) > timestamp) {
            next = previous;
            previous = previous.previousElementSibling;
        }
        messages.insertBefore(row, next);
        view.entries.set(message.id, timestamp);
        if (message.senderId === user.senderId) follow = true;
    }
    if (!view.entries.size) messages.textContent = "Noch keine Nachrichten";
    if (follow) messages.scrollTop = messages.scrollHeight;
}

setupRooms();
nameField.addEventListener("input", resetValidation);
document.querySelector("#join").addEventListener("submit", join);
