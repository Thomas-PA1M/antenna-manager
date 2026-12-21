// Verbinding met de FlexRadio (SmartSDR API, TCP 4992).
// Volgt de slices live ("sub slice all") en stuurt "slice set"-opdrachten.
// Er wordt NOOIT gezonden of getuned vanuit de plugin: alleen instellingen
// van een slice (TX-slice kiezen, mute, actief, diversity, mode).

import { Socket } from "node:net";

export const STANDAARD_FLEX = "192.168.178.210";

const SLICEVELD = ["RF_frequency", "mode", "tx", "active", "audio_mute", "diversity", "in_use", "rxant", "txant",
    "nb", "nr", "anf", "apf", "wnb", "squelch", "agc_mode", "rit_on", "rit_freq", "xit_on", "xit_freq", "lock"];

function kv(tekst, doel) {
    String(tekst).split(" ").forEach(x => { const i = x.indexOf("="); if (i > 0) doel[x.slice(0, i)] = x.slice(i + 1); });
}

// aan/uit-functies per slice: functie -> [statusveld, tekst]
const SLICEAAN = { nb: ["nb", "NB"], nr: ["nr", "NR"], anf: ["anf", "ANF"], apf: ["apf", "APF"],
    wnb: ["wnb", "WNB"], squelch: ["squelch", "SQL"], rit: ["rit_on", "RIT"], xit: ["xit_on", "XIT"] };
// aan/uit-functies van het zenddeel: functie -> [statusveld, opdracht, tekst]
const TXAAN = { mon: ["sb_monitor", "transmit set mon=", "MON"], proc: ["speech_processor_enable", "transmit set speech_processor_enable=", "PROC"],
    vox: ["vox_enable", "transmit set vox_enable=", "VOX"], breakin: ["break_in", "cw break_in ", "Break-in"] };
export const RADIOFUNCTIE = Object.keys(TXAAN).concat(["pgxl", "profiel"]);

export class Flex {
    constructor(log, opWijziging) {
        this.log = log;
        this.opWijziging = opWijziging;
        this.host = STANDAARD_FLEX;
        this.sock = null;
        this.verbonden = false;
        this.wil = false;
        this.buf = "";
        this.seq = 1;
        this.slices = {};       // index -> { letter, RF_frequency, mode, tx, active, audio_mute, diversity, in_use, nb, nr, ... }
        this.tx = {};           // transmit: sb_monitor, speech_processor_enable, vox_enable, break_in
        this.amp = null;        // PGXL: { handle, model, operate, state }
        this.profielen = { global: { list: [], current: "" }, tx: { list: [], current: "" }, mic: { list: [], current: "" } };
        this.timer = null;
    }

    zetAdres(a) {
        a = String(a || "").trim().replace(/^https?:\/\//i, "").replace(/[:/].*$/, "") || STANDAARD_FLEX;
        if (a === this.host) return;
        this.host = a;
        this.stop();
        if (this.wil) this.start();
    }

    nodig(ja) {
        this.wil = ja;
        if (ja && !this.sock) this.start();
        if (!ja) this.stop();
    }

    start() {
        clearTimeout(this.timer);
        const sock = new Socket();
        this.sock = sock;
        sock.setEncoding("utf8");
        sock.setTimeout(15000);
        sock.on("connect", () => {
            this.verbonden = true; this.buf = ""; this.slices = {}; this.tx = {}; this.amp = null;
            this.log("Flex verbonden", this.host);
            ["sub slice all", "sub tx all", "sub amplifier all", "sub radio all",
             "profile global info", "profile tx info", "profile mic info"].forEach(c => this.stuur(c));
            this.opWijziging();
        });
        sock.on("data", d => {
            this.buf += d;
            let i;
            while ((i = this.buf.indexOf("\n")) >= 0) { this.regel(this.buf.slice(0, i)); this.buf = this.buf.slice(i + 1); }
        });
        sock.on("timeout", () => { if (!this.verbonden) sock.destroy(); });
        sock.on("error", e => this.log("Flex fout:", e.message));
        sock.on("close", () => {
            if (this.sock !== sock) return;
            this.sock = null; this.verbonden = false; this.slices = {}; this.tx = {}; this.amp = null;
            this.opWijziging();
            if (this.wil) this.timer = setTimeout(() => this.start(), 5000);
        });
        sock.connect(4992, this.host);
    }

    stop() {
        clearTimeout(this.timer);
        const s = this.sock;
        this.sock = null; this.verbonden = false; this.slices = {};
        if (s) s.destroy();
    }

    stuur(cmd) {
        if (!this.sock || !this.verbonden) return false;
        this.sock.write("C" + (this.seq++) + "|" + cmd + "\n");
        return true;
    }

    regel(line) {
        line = line.replace(/\r$/, "");
        if (line[0] === "R") {
            const m = /^R(\d+)\|([0-9A-Fa-f]+)\|?(.*)$/.exec(line);
            if (m && parseInt(m[2], 16) !== 0) this.log("Flex weigert opdracht", m[1], m[2], m[3]);
            return;
        }
        if (line[0] !== "S") return;
        const s = line.slice(line.indexOf("|") + 1);
        // profielen: "profile global list=Default^AM^..." of "profile tx current=Contest" (waarden met spaties)
        const pr = /^profile\s+(global|tx|mic)\s+(list|current)=(.*)$/.exec(s);
        if (pr) {
            const p = this.profielen[pr[1]];
            if (pr[2] === "list") p.list = pr[3].split("^").map(x => x.trim()).filter(Boolean);
            else p.current = pr[3].trim();
            this.opWijziging();
            return;
        }
        const tr = /^transmit\s+(.*)$/.exec(s);
        if (tr) { kv(tr[1], this.tx); this.opWijziging(); return; }
        const am = /^amplifier\s+(\S+)\s*(.*)$/.exec(s);
        if (am) {
            if (/\bremoved\b/.test(am[2])) { if (this.amp && this.amp.handle === am[1]) this.amp = null; this.opWijziging(); return; }
            const d = {}; kv(am[2], d);
            if (d.model === "TunerGeniusXL") return;                       // alleen de eindtrap
            if (!this.amp || this.amp.handle !== am[1]) { if (!d.model && this.amp) return; this.amp = { handle: am[1] }; }
            Object.assign(this.amp, d);
            this.opWijziging();
            return;
        }
        const r = /^slice\s+(\d+)\s+(.*)$/.exec(s);
        if (!r) return;
        const sl = this.slices[r[1]] = this.slices[r[1]] || { letter: "ABCDEFGH".charAt(Number(r[1])) };
        r[2].split(" ").forEach(kv => {
            const i = kv.indexOf("=");
            if (i <= 0) return;
            const k = kv.slice(0, i), v = kv.slice(i + 1);
            if (k === "index_letter") sl.letter = v;
            else if (SLICEVELD.indexOf(k) !== -1) sl[k] = v;
        });
        if (sl.in_use === "0") delete this.slices[r[1]];
        this.opWijziging();
    }

    // slice zoeken op letter (A, B, ...)
    slice(letter) {
        letter = String(letter || "A").toUpperCase();
        for (const i of Object.keys(this.slices)) {
            if (this.slices[i].letter === letter) return { i, sl: this.slices[i] };
        }
        return null;
    }
}

// ---------------------------------------------------------------------
// Wat een Flex-knop toont: { t: tekst, s: stand }
// instellingen: functie (freq|tx|actief|mute|diversity|mode|afstemmen), slice (A/B), mode (CW, USB, ...)
//               afstemmen: khz (frequentie in kHz), mode (leeg = mode laten staan), naam (tekst op de knop)
// ---------------------------------------------------------------------
const NAAM = { freq: "", tx: "TX", actief: "Actief", mute: "Mute", diversity: "DIV", mode: "" };

export function flexTekst(flex, inst) {
    const f = inst.functie || "freq";
    const L = String(inst.slice || "A").toUpperCase();
    if (!flex.verbonden) return { t: (RADIOFUNCTIE.indexOf(f) !== -1 ? "Flex" : "Slice " + L) + "\ngeen\nFlex", s: "fout" };
    if (TXAAN[f]) {
        const [veld, , naam] = TXAAN[f];
        return { t: "TX\n" + naam, s: flex.tx[veld] === "1" ? "aan" : flex.tx[veld] === undefined ? "nvt" : "uit" };
    }
    if (f === "pgxl") {
        const a = flex.amp;
        if (!a) return { t: "PGXL\nniet\ngevonden", s: "nvt" };
        const st = String(a.state || "").toUpperCase();
        const fout = /FAULT|ERROR|PROTECT/.test(st);
        const woord = a.operate === "1" ? "OPERATE" : "STANDBY";
        return { t: "PGXL\n" + woord + (st && st !== woord ? "\n" + st.replace("TRANSMIT_", "TX ") : ""),
                 s: fout ? "bezet" : a.operate === "1" ? "aan" : "uit" };
    }
    if (f === "profiel") {
        const type = inst.ptype || "global";
        const p = flex.profielen[type] || { list: [], current: "" };
        const naam = String(inst.profiel || "");
        if (!naam) return { t: "Profiel\nnaam?", s: "fout" };
        const bestaat = !p.list.length || p.list.indexOf(naam) !== -1;
        return { t: (type === "global" ? "" : type.toUpperCase() + "\n") + naam, s: !bestaat ? "nvt" : p.current === naam ? "aan" : "uit" };
    }
    const x = flex.slice(L);
    if (!x) return { t: "Slice " + L + "\nniet open", s: "nvt" };
    const sl = x.sl;
    switch (f) {
        case "freq": {
            const mhz = Number(sl.RF_frequency || 0);
            const txt = mhz ? mhz.toFixed(3) : "—";
            return { t: "Slice " + L + (sl.tx === "1" ? " TX" : "") + "\n" + txt + "\n" + (sl.mode || ""),
                     s: sl.active === "1" ? "focus" : "info" };
        }
        case "tx":        return { t: "Slice " + L + "\nTX", s: sl.tx === "1" ? "aan" : "uit" };
        case "actief":    return { t: "Slice " + L + "\nActief", s: sl.active === "1" ? "aan" : "uit" };
        case "mute":      return { t: "Slice " + L + "\nMute", s: sl.audio_mute === "1" ? "bezet" : "uit" };
        case "diversity": return { t: "Slice " + L + "\nDIV", s: sl.diversity === "1" ? "aan" : "uit" };
        case "mode": {
            const m = String(inst.mode || "CW").toUpperCase();
            return { t: "Slice " + L + "\n" + m, s: String(sl.mode || "").toUpperCase() === m ? "aan" : "uit" };
        }
        case "agc": {
            const m = String(inst.agc || "fast").toLowerCase();
            return { t: "Slice " + L + "\nAGC " + m.toUpperCase(), s: String(sl.agc_mode || "").toLowerCase() === m ? "aan" : "uit" };
        }
        case "lock":    return { t: "Slice " + L + "\nLock", s: sl.lock === "1" ? "bezet" : "uit" };
        case "ritwis":  return { t: "Slice " + L + "\nRIT/XIT\nwissen", s: (sl.rit_on === "1" || sl.xit_on === "1" || Number(sl.rit_freq || 0) || Number(sl.xit_freq || 0)) ? "aan" : "uit" };
        case "afstemmen": {
            const khz = Number(String(inst.khz || "").replace(",", "."));
            if (!khz) return { t: "Slice " + L + "\nkHz?", s: "fout" };
            const nu = Number(sl.RF_frequency || 0) * 1000;
            const aan = Math.abs(nu - khz) < 0.5;
            const kop = inst.naam ? String(inst.naam) : "Slice " + L;
            return { t: kop + "\n" + fmtKhz(khz) + (inst.mode ? "\n" + String(inst.mode).toUpperCase() : ""), s: aan ? "aan" : "uit" };
        }
    }
    if (SLICEAAN[f]) return { t: "Slice " + L + "\n" + SLICEAAN[f][1], s: sl[SLICEAAN[f][0]] === "1" ? "aan" : "uit" };
    return { t: "functie?\n" + f, s: "fout" };
}

// Drukken: de bijbehorende opdracht sturen. Geeft false als het niet kan.
export function flexDruk(flex, inst) {
    const f = inst.functie || "freq";
    if (!flex.verbonden) return false;
    if (TXAAN[f]) { const [veld, cmd] = TXAAN[f]; return flex.stuur(cmd + (flex.tx[veld] === "1" ? 0 : 1)); }
    if (f === "pgxl") return !!flex.amp && flex.stuur("amplifier set " + flex.amp.handle + " operate=" + (flex.amp.operate === "1" ? 0 : 1));
    if (f === "profiel") {
        const naam = String(inst.profiel || "").replace(/"/g, "");
        return !!naam && flex.stuur("profile " + (inst.ptype || "global") + " load \"" + naam + "\"");
    }
    const x = flex.slice(inst.slice || "A");
    if (!flex.verbonden || !x) return false;
    const i = x.i, sl = x.sl;
    switch (f) {
        case "freq":
        case "actief":    return flex.stuur("slice set " + i + " active=1");
        case "tx":        return flex.stuur("slice set " + i + " tx=1");
        case "mute":      return flex.stuur("slice set " + i + " audio_mute=" + (sl.audio_mute === "1" ? 0 : 1));
        case "diversity": return flex.stuur("slice set " + i + " diversity=" + (sl.diversity === "1" ? 0 : 1));
        case "mode":      return flex.stuur("slice set " + i + " mode=" + String(inst.mode || "CW").toUpperCase());
        case "agc":       return flex.stuur("slice set " + i + " agc_mode=" + String(inst.agc || "fast").toLowerCase());
        case "lock":      return flex.stuur("slice " + (sl.lock === "1" ? "unlock " : "lock ") + i);
        case "ritwis":    return flex.stuur("slice set " + i + " rit_on=0 rit_freq=0 xit_on=0 xit_freq=0");
        case "afstemmen": {
            const khz = Number(String(inst.khz || "").replace(",", "."));
            if (!(khz >= 30 && khz <= 54000)) return false;           // bereik van de Flex: 30 kHz - 54 MHz
            const ok = flex.stuur("slice tune " + i + " " + (khz / 1000).toFixed(6));
            if (ok && inst.mode) flex.stuur("slice set " + i + " mode=" + String(inst.mode).toUpperCase());
            return ok;
        }
    }
    if (SLICEAAN[f]) { const veld = SLICEAAN[f][0]; return flex.stuur("slice set " + i + " " + veld + "=" + (sl[veld] === "1" ? 0 : 1)); }
    return false;
}

// 1008 -> "1008 kHz", 14025.5 -> "14025.5 kHz"
function fmtKhz(k) { return (Math.round(k * 10) / 10).toString() + " kHz"; }

export { NAAM };
