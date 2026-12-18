const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const base = process.env.CHAT_URL || "http://gateway";
const run = "Test-" + Date.now();

// Jedes Fenster meldet sich separat an und wartet auf den Live-Stream.
async function join(browser, name, room) {
    const page = await browser.newPage({ viewport: { width: name === "Mia" ? 1000 : 620, height: 760 } });
    page.setDefaultTimeout(15000);
    await page.goto(base);
    await page.fill("#name", name);
    await page.selectOption("#room", { label: room });
    await page.click("#join button");
    await page.waitForSelector("#status.online");
    return page;
}

// Die sichtbare Nachricht muss exakt einmal im Verlauf stehen.
async function once(page, text) {
    const match = page.getByText(text, { exact: true });
    await match.first().waitFor({ timeout: 2000 });
    assert.equal(await match.count(), 1);
}

// Zeitmessung ab Tastendruck bis zur Anzeige beim Gegenüber.
async function send(sender, receiver, text) {
    await sender.fill("#draft", text);
    const start = Date.now();
    await sender.press("#draft", "Enter");
    await once(receiver, text);
    assert.ok(Date.now() - start <= 2000);
    await once(sender, text);
    await sender.waitForFunction(() => document.querySelector("#draft").value === "");
}

// Die echte Oberfläche und der laufende Stack werden gemeinsam getestet.
async function check(browser) {
    const a = await join(browser, "Liam", "Allgemein");
    const b = await join(browser, "Mia", "Allgemein");
    const c = await join(browser, "Liam", "Projekte");
    await a.waitForSelector("article");
    assert.match(await a.locator("article small").first().innerText(), /\d\d:\d\d/);
    console.log("S2 – Verlauf sichtbar");
    for (let i = 1; i <= 3; i++) {
        await send(a, b, run + " A" + i);
        await send(b, a, run + " B" + i);
    }
    assert.equal(await a.locator("article.mine").filter({hasText: run}).count(), 3);
    assert.equal(await c.locator("article").filter({hasText: run}).count(), 0);
    await c.selectOption("#mobile", { label: "Allgemein" });
    await c.waitForSelector("#status.online");
    await send(a, c, run + " Wechsel");
    await c.getByText(run + " B3", {exact:true}).waitFor();
    assert.equal(await c.locator("article.mine").filter({hasText: run}).count(), 0);
    console.log("S3/S4 – sechs Nachrichten, Raumfilter und Wechsel OK");

    const html = "<img src=x onerror=alert(1)>" + run;
    await send(a, b, html);
    assert.equal(await b.locator("article img").count(), 0);
    await send(a, b, run.padEnd(2000, "x"));
    assert.ok(await b.locator("#messages").evaluate(el => el.scrollWidth <= el.clientWidth));
    await a.fill("#draft", "   ");
    assert.ok(await a.isDisabled("#compose button"));
    console.log("S6 – Text, Umbruch und leere Eingabe OK");

    // Offline trennt den echten Stream, der andere Browser sendet weiter.
    await b.context().setOffline(true);
    await b.waitForSelector("#status.online", { state: "hidden" });
    await b.fill("#draft", run + " Entwurf");
    await b.click("#compose button");
    await b.waitForSelector("#sendError:not(:empty)");
    assert.equal(await b.inputValue("#draft"), run + " Entwurf");
    await send(a, c, run + " Offline");
    await b.context().setOffline(false);
    await b.waitForSelector("#status.online");
    await once(b, run + " Offline");
    await b.click("#compose button");
    await once(a, run + " Entwurf");
    await b.waitForTimeout(3500);
    await once(b, run + " Offline");
    await once(b, run + " Entwurf");
    console.log("S5/S7 – Wiederverbindung, ID-Abgleich und Entwurf OK");
    if (process.env.RESTART_CHAT === "yes") await restart(a, b);
}

// Nur im gezielt aktivierten lokalen Test wird der eigene Chat-Dienst gestoppt.
async function restart(a, b) {
    try {
        execFileSync("docker", ["compose", "stop", "chat-service"]);
        await b.waitForSelector("#status.online", {state:"hidden"});
        await b.fill("#draft", run + " Ausfall");
        await b.click("#compose button");
        await b.waitForSelector("#sendError:not(:empty)");
        assert.equal(await b.inputValue("#draft"), run + " Ausfall");
    } finally {
        execFileSync("docker", ["compose", "start", "chat-service"]);
    }
    await a.waitForSelector("#status.online", {timeout:60000});
    await a.fill("#draft", run + " Neustart 1");
    await a.press("#draft", "Enter");
    await once(a, run + " Neustart 1");
    await a.waitForFunction(() => !document.querySelector("#draft").readOnly);
    await a.fill("#draft", run + " Neustart 2");
    await a.press("#draft", "Enter");
    await b.waitForSelector("#status.online", {timeout:60000});
    await b.click("#compose button");
    await once(a, run + " Ausfall");
    await b.waitForTimeout(3500);
    await once(b, run + " Neustart 1");
    await once(b, run + " Neustart 2");
    console.log("S5/S7 – echter Stop und Start OK");
}

// Bei einem Fehler schliesst der Browser trotzdem alle offenen Verbindungen.
async function main() {
    const browser = await chromium.launch({ channel: process.env.CHAT_BROWSER });
    try {
        await check(browser);
    } finally {
        await browser.close();
    }
}
main();
