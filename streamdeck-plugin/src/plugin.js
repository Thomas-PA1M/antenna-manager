// PA1M Station - Stream Deck-plugin voor de Antenna Manager (Node-RED)
//
// Eén actie: "Antenna Manager-knop". Per knop stel je een pad in (bv. /R1/3).
// De plugin vraagt elke halve seconde in één keer de tekst en de stand van
// alle zichtbare knoppen op bij Node-RED (/am/json?p=...) en tekent de knoppen
// zelf, met een kleur per stand. Drukken = GET /am/<pad>?go.

import WebSocket from "ws";
import { appendFileSync } from "node:fs";
import { join } from "node:path";

const ACTION = "com.pa1m.station.knop";
const FLEXACTION = "com.pa1m.station.flex";
import { Flex, flexTekst, flexDruk, RADIOFUNCTIE } from "./flex.js";
const STANDAARD_ADRES = "http://192.168.178.234:1880";
const INTERVAL = 500;            // ms tussen twee vragen aan Node-RED
const TIMEOUT = 2000;            // ms voor een vraag mislukt heet

// ---------------------------------------------------------------- opstarten
const arg = {};
for (let i = 2; i < process.argv.length - 1; i++) {
    if (process.argv[i].startsWith("-")) arg[process.argv[i].slice(1)] = process.argv[i + 1];
}
const LOG = join(process.cwd(), "pa1m-station.log");
function log(...m) {
    try { appendFileSync(LOG, new Date().toISOString() + " " + m.join(" ") + "\n"); } catch (e) { /* niets */ }
}

let adres = STANDAARD_ADRES;
const flexKnoppen = new Map();   // context -> { s: instellingen, laatste }
const flex = new Flex(log, () => tekenFlex());
const knoppen = new Map();       // context -> { pad, laatste }
let laatsteAntwoord = 0;
let bezig = false;

const ws = new WebSocket("ws://127.0.0.1:" + arg.port);
const send = o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };

ws.on("open", () => {
    send({ event: arg.registerEvent, uuid: arg.pluginUUID });
    send({ event: "getGlobalSettings", context: arg.pluginUUID });
    log("verbonden met Stream Deck");
});
ws.on("close", () => process.exit(0));

ws.on("message", data => {
    let m;
    try { m = JSON.parse(data); } catch (e) { return; }
    const ctx = m.context;
    const settings = (m.payload && m.payload.settings) || {};

    switch (m.event) {
        case "didReceiveGlobalSettings":
            adres = schoonAdres(settings.adres) || STANDAARD_ADRES;
            flex.zetAdres(settings.flex);
            break;
        case "willAppear":
            if (m.action === FLEXACTION) {
                flexKnoppen.set(ctx, { s: settings, laatste: "" });
                flex.nodig(flexKnoppen.size > 0);
                tekenFlex();
                break;
            }
            knoppen.set(ctx, { pad: schoonPad(settings.pad), laatste: "" });
            teken(ctx, { t: "…", s: "nvt" });
            vraag();
            break;
        case "willDisappear":
            knoppen.delete(ctx);
            if (flexKnoppen.delete(ctx)) flex.nodig(flexKnoppen.size > 0);
            break;
        case "didReceiveSettings": {
            const fk = flexKnoppen.get(ctx);
            if (fk) { fk.s = settings; fk.laatste = ""; tekenFlex(); break; }
            const k = knoppen.get(ctx);
            if (k) { k.pad = schoonPad(settings.pad); k.laatste = ""; }
            vraag();
            break;
        }
        case "sendToPlugin":
            if (m.payload && typeof m.payload.flex === "string") flex.zetAdres(m.payload.flex);
            if (m.payload && typeof m.payload.adres === "string") {
                adres = schoonAdres(m.payload.adres) || STANDAARD_ADRES;
                vraag();
            }
            break;
        case "propertyInspectorDidAppear":
            if (flexKnoppen.has(ctx)) {
                const pl = {};
                for (const t of Object.keys(flex.profielen)) pl[t] = flex.profielen[t].list;
                send({ event: "sendToPropertyInspector", action: FLEXACTION, context: ctx, payload: { profielen: pl } });
            }
            break;
        case "keyDown":
            if (flexKnoppen.has(ctx)) {
                if (!flexDruk(flex, flexKnoppen.get(ctx).s)) send({ event: "showAlert", context: ctx });
                break;
            }
            druk(ctx);
            break;
    }
});

function schoonPad(p) {
    p = String(p || "").trim();
    if (!p) return "";
    return p.startsWith("/") ? p : "/" + p;
}
function schoonAdres(a) {
    a = String(a || "").trim().replace(/\/+$/, "");
    if (!a) return "";
    return /^https?:\/\//i.test(a) ? a : "http://" + a;
}

// ---------------------------------------------------------------- Node-RED
async function haal(url) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), TIMEOUT);
    try {
        const r = await fetch(url, { signal: ac.signal, cache: "no-store" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        return await r.text();
    } finally {
        clearTimeout(t);
    }
}

async function vraag() {
    if (bezig) return;
    const paden = [...new Set([...knoppen.values()].map(k => k.pad).filter(Boolean))];
    if (!paden.length) {
        for (const [ctx, k] of knoppen) if (!k.pad) teken(ctx, { t: "pad\ninstellen", s: "fout" });
        return;
    }
    bezig = true;
    try {
        const txt = await haal(adres + "/am/json?p=" + encodeURIComponent(paden.join(",")));
        const data = JSON.parse(txt);
        laatsteAntwoord = Date.now();
        for (const [ctx, k] of knoppen) {
            teken(ctx, k.pad ? (data[k.pad] || { t: "onbekend\n" + k.pad, s: "fout" })
                             : { t: "pad\ninstellen", s: "fout" });
        }
    } catch (e) {
        if (Date.now() - laatsteAntwoord > 3000) {            // pas na 3 s zonder antwoord melden
            for (const [ctx] of knoppen) teken(ctx, { t: "geen\nNode-RED", s: "fout" });
        }
        log("vraag mislukt:", e.message);
    } finally {
        bezig = false;
    }
}

async function druk(ctx) {
    const k = knoppen.get(ctx);
    if (!k || !k.pad) { send({ event: "showAlert", context: ctx }); return; }
    try {
        await haal(adres + "/am" + k.pad + "?go");
        setTimeout(vraag, 150);
    } catch (e) {
        send({ event: "showAlert", context: ctx });
        log("druk mislukt:", k.pad, e.message);
    }
}

setInterval(vraag, INTERVAL);

// ---------------------------------------------------------------- tekenen
// Basiskleur per groep (zoals in het profiel) en wat elke stand daarvan maakt.
const GROEP = {
    r1:   { uit: "#1c3d6e", info: "#2f6fc4" },
    r2:   { uit: "#16504a", info: "#1f8f7f" },
    rx:   { uit: "#4b2a6e" },
    prof: { uit: "#7a4310" },
    auto: { uit: "#3a3a3a" },
};
const AAN = "#2e9d4a", BEZET = "#9b2226", NVT = "#151515", FOUT = "#5a1010";

function groep(pad) {
    const p = pad.toLowerCase();
    if (p.startsWith("/profiel/")) return "prof";
    if (/^\/r[12]\/(rx|8|9)$/.test(p) || p === "/punt") return "rx";
    if (/^\/r[12]\/0$/.test(p) || p === "/auto") return "auto";
    if (p.startsWith("/r2/")) return "r2";
    return "r1";
}

function kleur(pad, s) {
    const g = GROEP[groep(pad || "")];
    switch (s) {
        case "aan":   return { bg: AAN, fg: "#ffffff" };
        case "bezet": return { bg: BEZET, fg: "#ffffff" };
        case "nvt":   return { bg: NVT, fg: "#777777" };
        case "fout":  return { bg: FOUT, fg: "#ffd0d0" };
        case "focus": return { bg: g.info || g.uit, fg: "#ffffff", rand: "#ffffff" };
        case "info":  return { bg: g.info || g.uit, fg: "#ffffff" };
        default:      return { bg: g.uit, fg: "#ffffff" };
    }
}

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function svg(pad, d) {
    const c = kleur(pad, d.s);
    const regels = String(d.t || "").split("\n").slice(0, 5);
    const n = regels.length;
    const fs = n <= 2 ? 30 : n === 3 ? 26 : n === 4 ? 22 : 19;
    const lh = fs * 1.15;
    const y0 = 72 - (lh * (n - 1)) / 2 + fs * 0.35;
    // lange regels kleiner, zodat ze binnen de knop passen (ca. 0,6 x lettergrootte per teken)
    const maat = (r, i) => Math.min(i === 0 && n > 1 ? Math.round(fs * 0.85) : fs, Math.floor(132 / (Math.max(1, [...r].length) * 0.6)));
    const tekst = regels.map((r, i) =>
        `<text x="72" y="${(y0 + i * lh).toFixed(1)}" font-size="${maat(r, i)}"` +
        ` font-weight="${i === 0 && n > 1 ? 400 : 700}">${esc(r)}</text>`).join("");
    const rand = c.rand ? `<rect x="5" y="5" width="134" height="134" rx="14" fill="none" stroke="${c.rand}" stroke-width="6"/>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">` +
        `<rect width="144" height="144" fill="${c.bg}"/>${rand}` +
        `<g fill="${c.fg}" font-family="Segoe UI, Arial, sans-serif" text-anchor="middle">${tekst}</g></svg>`;
}

function teken(ctx, d) {
    const k = knoppen.get(ctx);
    if (!k) return;
    const beeld = svg(k.pad, d);
    if (beeld === k.laatste) return;                       // niets veranderd: niet opnieuw sturen
    k.laatste = beeld;
    send({ event: "setImage", context: ctx,
           payload: { image: "data:image/svg+xml;charset=utf8," + encodeURIComponent(beeld), target: 0 } });
}

// Flex-knoppen: groep = slice (A blauw zoals R1, B groen zoals R2)
function tekenFlex() {
    for (const [ctx, k] of flexKnoppen) {
        const d = flexTekst(flex, k.s);
        const f = k.s.functie || "freq";
        const pad = f === "profiel" ? "/profiel/x" : RADIOFUNCTIE.indexOf(f) !== -1 ? "/auto"
                  : String(k.s.slice || "A").toUpperCase() === "B" ? "/r2/x" : "/r1/x";
        const beeld = svg(pad, d);
        if (beeld === k.laatste) continue;
        k.laatste = beeld;
        send({ event: "setImage", context: ctx,
               payload: { image: "data:image/svg+xml;charset=utf8," + encodeURIComponent(beeld), target: 0 } });
    }
}

// exporteren voor de test
export { svg, kleur, groep };
