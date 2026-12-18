const form = document.querySelector("#compose");
const input = document.querySelector("#draft");
const button = form.querySelector("button");
const error = document.querySelector("#sendError");
const drafts = new Map();
let current;

// Ein Raum behält seinen Entwurf, auch während ein anderer Raum angezeigt wird.
export function setupComposer(view, user, display) {
    if (!drafts.has(view.id)) {
        drafts.set(view.id, { text: "", busy: false, error: "" });
    }
    current = { view, user, display, draft: drafts.get(view.id) };
    refresh();
    input.focus();
}

// Während der Anfrage weder doppelt senden noch den gesendeten Text überschreiben.
function refresh() {
    const draft = current.draft;
    input.value = draft.text;
    input.readOnly = draft.busy;
    button.disabled = draft.busy || !draft.text.trim();
    error.textContent = draft.error;
}

// Nur echte Eingaben dürfen abgeschickt werden.
function edit() {
    current.draft.text = input.value;
    current.draft.error = "";
    refresh();
}

// Die Antwort gehört zum ursprünglichen Raum, selbst wenn inzwischen gewechselt wurde.
async function send(event) {
    event.preventDefault();
    const { view, user, draft, display } = current;
    if (draft.busy || !draft.text.trim()) return;
    draft.busy = true;
    draft.error = "";
    refresh();
    try {
        const response = await fetch("/api/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...user, roomId: view.id, content: draft.text }),
            signal: AbortSignal.timeout(10000)
        });
        if (response.status !== 202) throw new Error("Senden fehlgeschlagen");
        const message = await response.json();
        draft.text = "";
        if (current.view.id === view.id) display(current.view, [message]);
    } catch {
        draft.error = "Senden fehlgeschlagen. Bitte erneut versuchen.";
    } finally {
        draft.busy = false;
        if (current.draft === draft) {
            refresh();
            input.focus();
        }
    }
}

input.addEventListener("input", edit);
form.addEventListener("submit", send);
