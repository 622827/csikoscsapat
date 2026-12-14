/* Mentsd meg a Mikulást! – karácsonyi társasjáték (mikulas.html = kivetítő/néző, mikulas-admin.html = vezérlő).
   Állapot: Firestore config/mikulas { json, at } – csak admin írja, bárki olvassa (a config szabályai szerint).
   A tábla állása a dobásnaplóból (log) számolódik újra (replay), így a visszavonás mindig pontos.
   Próba internet nélkül: ?demo=1 (a böngészőben tárolja, a két oldal egymás közt szinkronizál). */
(function () {
  "use strict";
  const ADMIN = !!window.MK_ADMIN;
  const DEMO = /[?&]demo=1\b/.test(location.search);
  const GOAL = 50, KEY = 25, COLS = 9, BOOST_GAP = 12, BOOST = 2;
  const V = "https://www.gstatic.com/firebasejs/10.14.1/";

  /* ---------- A pálya (mindkét csapatnál ugyanaz, hogy igazságos legyen) ---------- */
  // k: c = szaloncukor (who: dobo | csapat | mind), up/down = ugrás (to), again = ráadás dobás, trap = a másik csapat visszalép (n), key, goal
  const FIELDS = [];
  const C1 = n => ({ k: "c", who: "dobo", n, ic: "🍬", t: n === 1 ? "Szaloncukor a hóban!" : n === 2 ? "Két szaloncukor!" : "Teli zsák!", d: "A dobó kap " + n + " szaloncukrot." });
  const CC = { k: "c", who: "csapat", n: 1, ic: "🎁", t: "Ajándékcsomag!", d: "Az egész csapat kap 1-1 szaloncukrot." };
  const CM = { k: "c", who: "mind", n: 1, ic: "✨", t: "Karácsonyi csoda!", d: "MINDENKI kap 1 szaloncukrot – mindkét csapat." };
  const AG = { k: "again", ic: "🎲", t: "Ráadás!", d: "Még egy dobás jár, időpont nélkül." };
  const UP = to => ({ k: "up", to, ic: "🦌", t: "Rénszarvas-fuvar!", d: "Előre a " + to + ". mezőre." });
  const DN = (to, big) => ({ k: "down", to, ic: big ? "🌪️" : "🌨️", t: big ? "Nagy hóvihar!" : "Hóvihar!", d: "Vissza a " + to + ". mezőre." });
  const TR = n => ({ k: "trap", n, ic: "🪤", t: n > 2 ? "Nagy csapda!" : "Csapdát állítottatok!", d: "A másik csapat " + n + " mezőt visszacsúszik." });
  for (let i = 0; i <= GOAL; i++) FIELDS[i] = { k: "", ic: "" };
  FIELDS[0] = { k: "start", ic: "💥", t: "Start" };
  Object.assign(FIELDS, {
    1: C1(1), 3: UP(8), 4: CC, 6: AG, 7: C1(2), 9: DN(5), 10: CM, 11: TR(2), 13: C1(1), 14: UP(19), 15: C1(3), 16: DN(12),
    17: AG, 18: CC, 20: TR(2), 21: C1(2), 22: DN(17), 23: CM,
    26: C1(1), 27: UP(33), 28: CC, 30: AG, 31: DN(26), 32: C1(2), 34: TR(2), 35: CM, 36: DN(29), 37: C1(1), 38: UP(43), 39: AG,
    40: CC, 41: C1(3), 42: TR(3), 44: DN(35, 1), 45: C1(2), 46: AG, 47: CM, 48: DN(40, 1), 49: TR(3)
  });
  FIELDS[KEY] = { k: "key", ic: "⭐", t: "", d: "" };
  FIELDS[GOAL] = { k: "goal", ic: "🛷", t: "Cél" };

  const TEAM = [
    { cls: "m", tok: "🎅", keyIc: "🪽", keyT: "Megvan a szán szárnya!", keyS: "Szárny", goalT: "A Mikulás hazarepült!", goalD: "Megmenekült a karácsony! 🎄", def: "Mikulás csapat" },
    { cls: "g", tok: "😈", keyIc: "🗝️", keyT: "Megvan a szán kulcsa!", keyS: "Kulcs", goalT: "A Grinch-csapat ellopta a szánt!", goalD: "Idén a Grinch nyert… 💚", def: "Grinch csapat" }
  ];
  const fieldOf = (i, t) => {
    const f = FIELDS[i];
    if (f.k === "key") return Object.assign({}, f, { ic: TEAM[t].keyIc, t: TEAM[t].keyT, d: "Kötelező megálló. Az egész csapat kap 1-1 szaloncukrot!", who: "csapat", n: 1 });
    return f;
  };

  /* ---------- Játékmotor ---------- */
  function fresh() {
    return { v: 1, phase: "lobby", names: [TEAM[0].def, TEAM[1].def], timer: { dur: 3600000, start: 0, paused: 0, pausedTotal: 0 }, log: [], seq: 0 };
  }
  function blank() { return { pos: [0, 0], key: [false, false], win: -1 }; }
  // Egy dobás végrehajtása: st-t módosítja, és visszaadja, mi történt (az animációhoz és a statisztikához)
  function step(st, e) {
    const t = e.t, o = 1 - t, from = st.pos[t];
    const res = { id: e.id, t, r: e.r, n: e.n || "", b: !!e.b, real: !!e.real, from, path: [], stop: false, land: from, f: null, jump: null, trap: null, candy: null, again: false, win: false, keyNew: false, skip: false };
    if (st.win >= 0) { res.skip = true; return res; }
    const boost = st.pos[o] - from >= BOOST_GAP ? BOOST : 0; res.boost = boost;
    let to = from + e.r + boost;
    if (!st.key[t] && from < KEY && to > KEY) { to = KEY; res.stop = true; }
    if (to > GOAL) to = GOAL;
    for (let i = from + 1; i <= to; i++) res.path.push(i);
    res.land = to; st.pos[t] = to;
    const f = fieldOf(to, t); res.f = to;
    if (f.k === "c") res.candy = { who: f.who, n: f.n };
    else if (f.k === "key") { if (!st.key[t]) { st.key[t] = true; res.keyNew = true; res.candy = { who: "csapat", n: 1 }; } }
    else if (f.k === "up" || f.k === "down") { res.jump = f.to; st.pos[t] = f.to; }
    else if (f.k === "again") res.again = true;
    else if (f.k === "trap") { const p = st.pos[o], np = Math.max(0, p - f.n); res.trap = { t: o, from: p, to: np }; st.pos[o] = np; }
    else if (f.k === "goal") { st.win = t; res.win = true; }
    return res;
  }
  function replay(log, upto) {
    const st = blank(), out = [];
    (log || []).slice(0, upto == null ? undefined : upto).forEach(e => out.push(step(st, e)));
    return { st, res: out };
  }
  function timeLeft(s, now) {
    const T = s.timer || {}; if (!T.start) return T.dur || 0;
    const el = (T.paused || now) - T.start - (T.pausedTotal || 0);
    return Math.max(0, (T.dur || 0) - el);
  }
  function outcome(s, st, now) {
    if (st.win >= 0) return { done: true, w: st.win, why: "goal" };
    const tl = timeLeft(s, now);
    if (s.phase === "end" || (s.timer && s.timer.start && tl <= 0)) {
      const a = st.pos[0], b = st.pos[1];
      return { done: true, w: a === b ? -1 : (a > b ? 0 : 1), why: "time" };
    }
    return { done: false };
  }
  function stats(res) {
    const P = {}; let dobo = 0, csapat = [0, 0], mind = 0;
    res.forEach(r => {
      if (r.skip) return;
      const k = (r.n || "").trim() || "(névtelen)", key = r.t + "|" + k;
      const p = P[key] || (P[key] = { n: k, t: r.t, idop: 0, cukor: 0 });
      if (!r.b) p.idop++;
      if (r.candy) { if (r.candy.who === "dobo") { p.cukor += r.candy.n; dobo += r.candy.n; } else if (r.candy.who === "csapat") csapat[r.t] += r.candy.n; else mind += r.candy.n; }
    });
    const list = Object.keys(P).map(k => P[k]).sort((a, b) => b.idop - a.idop || b.cukor - a.cukor || a.n.localeCompare(b.n, "hu"));
    const idop = [0, 0]; res.forEach(r => { if (!r.skip && !r.b) idop[r.t]++; });
    return { list, dobo, csapat, mind, idop };
  }
  window.MK_ENGINE = { FIELDS, GOAL, KEY, fresh, step, replay, timeLeft, outcome, stats };

  /* ---------- Segédek ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmt = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return String(m).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
  const rnd6 = () => { try { const a = new Uint32Array(1); let x; do { crypto.getRandomValues(a); x = a[0]; } while (x >= 4294967292); return (x % 6) + 1; } catch (e) { return 1 + Math.floor(Math.random() * 6); } };

  /* ---------- Hangok (WebAudio, fájl nélkül) ---------- */
  const SND = {
    on: false, ctx: null,
    init() { try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === "suspended") this.ctx.resume(); } catch (e) {} },
    tone(f, d, type, vol, at) {
      if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime + (at || 0);
      const o = c.createOscillator(), g = c.createGain(); o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.05);
    },
    noise(d, at, vol) {
      if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime + (at || 0), n = Math.floor(c.sampleRate * d);
      const b = c.createBuffer(1, n, c.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.value = 2200; s.buffer = b; g.gain.value = vol || 0.25;
      s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(t);
    },
    rattle() { for (let i = 0; i < 9; i++) this.noise(0.05, i * 0.12 + Math.random() * 0.05, 0.3); },
    tick() { this.tone(1046, 0.07, "triangle", 0.12); },
    jingle() { const E = 659, G = 784, C = 523, D = 587; [[E, 0], [E, .18], [E, .36], [E, .66], [E, .84], [E, 1.02], [E, 1.32], [G, 1.5], [C, 1.68], [D, 1.86], [E, 2.04]].forEach(([f, a]) => this.tone(f, .22, "triangle", .16, a)); },
    bell() { [1318, 1568, 2093].forEach((f, i) => this.tone(f, .5, "sine", .12, i * .09)); },
    up() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .16, "square", .06, i * .08)); },
    down() { [392, 349, 311, 262].forEach((f, i) => this.tone(f, .28, "sawtooth", .07, i * .16)); },
    key() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, .35, "triangle", .14, i * .12)); },
    fanfare() { [[523, 0], [659, .15], [784, .3], [1046, .45], [784, .7], [1046, .85]].forEach(([f, a]) => this.tone(f, a > .8 ? .9 : .2, "square", .08, a)); }
  };


  /* ---------- Háttérzene: 8-bites karácsonyi egyveleg (közkincs dallamok, a böngésző szintetizálja) ---------- */
  const MUS = (() => {
    const N = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, B: 10 };
    const hz = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return 440 * Math.pow(2, (N[m[1]] + 12 * (+m[2] + 1) - 69) / 12); };
    const seq = str => str.trim().split(/\s+/).map(x => { const [n, d] = x.split(":"); return [n === "-" ? null : hz(n), +d]; });
    // dallam (hang:ütem) és basszus (hang:ütem)
    const SONGS = [
      { // Jingle Bells (1857)
        mel: seq(`E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
          E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1 F5:1 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4`),
        bass: "C C C C F C D G C C C C F C G C", beats: 4 },
      { // We Wish You a Merry Christmas (hagyományos)
        mel: seq(`D5:1 G5:1 G5:.5 A5:.5 G5:.5 F#5:.5 E5:1 E5:1 E5:1 A5:1 A5:.5 B5:.5 A5:.5 G5:.5 F#5:1 D5:1 D5:1 B5:1 B5:.5 C6:.5 B5:.5 A5:.5 G5:1 E5:1 D5:.5 D5:.5 E5:1 A5:1 F#5:1 G5:2`),
        bass: "G C A D E C D G", beats: 3, pick: 1 },
      { // Deck the Halls (hagyományos)
        mel: seq(`G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2
          G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2`),
        bass: "C C G C C C G C", beats: 4 }
    ];
    const BR = { C: "C3", D: "D3", E: "E3", F: "F3", G: "G2", A: "A2", B: "B2" };
    let ctx = null, out = null, timer = null, on = false, song = 0, ni = 0, nextT = 0, bi = 0, bassT = 0, beatT = 0, songStart = 0;
    let tempoFn = () => 1;
    function voice(f, t, d, type, vol) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.setValueAtTime(vol, t + Math.max(0.02, d * 0.7)); g.gain.exponentialRampToValueAtTime(0.0001, t + d * 0.95);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + d);
    }
    function bell(t) { // csilingelő ütem
      const n = Math.floor(ctx.sampleRate * 0.06), b = ctx.createBuffer(1, n, ctx.sampleRate), c = b.getChannelData(0);
      for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "highpass"; f.frequency.value = 6000; g.gain.value = 0.5;
      s.buffer = b; s.connect(f); f.connect(g); g.connect(out); s.start(t);
    }
    function startSong(t) { const S = SONGS[song]; ni = 0; bi = 0; nextT = t; songStart = t; bassT = t + (S.pick || 0) * beatLen(); beatT = t; }
    const beatLen = () => 60 / (138 * tempoFn());
    function pump() {
      if (!on) return;
      const ahead = ctx.currentTime + 0.25, S = SONGS[song], bl = beatLen(), bars = S.bass.split(" ");
      while (nextT < ahead) {
        if (ni >= S.mel.length) { song = (song + 1) % SONGS.length; startSong(nextT + bl); return pump(); }
        const [f, d] = S.mel[ni++], dur = d * bl;
        if (f) { voice(f, nextT, dur, "square", 0.05); voice(f * 2, nextT, Math.min(dur, bl * .5), "triangle", 0.02); }
        nextT += dur;
      }
      while (bassT < ahead && bi < bars.length * S.beats) {
        const root = hz(BR[bars[Math.floor(bi / S.beats)]]), up = bi % 2 ? 2 : 1;
        voice(root * up, bassT, bl * 0.9, "triangle", 0.09);
        bassT += bl; bi++;
      }
      while (beatT < ahead && beatT < nextT) { bell(beatT); beatT += bl; }
    }
    return {
      get on() { return on; },
      setTempo(fn) { tempoFn = fn; },
      start() {
        try {
          SND.init(); ctx = SND.ctx; if (!ctx) return;
          if (!out) { out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination); }
          out.gain.setTargetAtTime(0.55, ctx.currentTime, 0.1);
          on = true; startSong(ctx.currentTime + 0.1); clearInterval(timer); timer = setInterval(pump, 90); pump();
        } catch (e) { console.warn(e); }
      },
      stop() { on = false; clearInterval(timer); if (out && ctx) out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); setTimeout(() => { if (!on && out) { out.disconnect(); out = null; } }, 300); },
      duck(v) { if (out && ctx && on) out.gain.setTargetAtTime(v ? 0.2 : 0.55, ctx.currentTime, 0.08); }
    };
  })();

  /* ---------- Stílus ---------- */
  const CSS = `
  :root{--night:#061428;--night2:#0b2345;--ink:#eaf2ff;--mut:#9fb6d6;--red:#d6243f;--red2:#ff6b81;--green:#1fa356;--green2:#6be39a;--gold:#f7c948;--snow:#f4f8ff;--card:rgba(13,35,70,.82);--line:rgba(255,255,255,.12)}
  *{box-sizing:border-box}
  html,body{margin:0;height:100%;background:radial-gradient(ellipse at 50% -10%,#173c72 0%,var(--night2) 40%,var(--night) 100%);color:var(--ink);font-family:"Instrument Sans",system-ui,-apple-system,Segoe UI,sans-serif;overflow-x:hidden}
  body.tv{overflow:hidden}
  #mk-snow{position:fixed;inset:0;pointer-events:none;z-index:0}
  #mk-fx{position:fixed;inset:0;pointer-events:none;z-index:60}
  .mk{position:relative;display:flex;flex-direction:column;min-height:100vh}
  body.tv .mk{height:100vh}
  .mk-head{display:flex;align-items:center;gap:14px;padding:10px 18px;flex-wrap:wrap;position:relative;z-index:45}
  .mk-title{font-family:"Mountains of Christmas","Instrument Sans",cursive;font-weight:700;font-size:clamp(26px,3.4vw,54px);line-height:1;letter-spacing:.5px;text-shadow:0 3px 0 rgba(0,0,0,.35);margin:0;white-space:nowrap}
  .mk-title b{color:var(--gold)}
  .mk-sp{flex:1}
  .mk-timer{font-variant-numeric:tabular-nums;font-weight:700;font-size:clamp(24px,3vw,48px);padding:4px 16px;border-radius:14px;background:var(--card);border:1px solid var(--line);min-width:3.6em;text-align:center}
  .mk-timer.warn{color:var(--gold)} .mk-timer.crit{color:#ff8fa0;animation:mkpulse 1s infinite}
  .mk-timer small{display:block;font-size:.32em;font-weight:600;color:var(--mut);letter-spacing:1px;text-transform:uppercase;margin-top:-2px}
  .mk-ib{font:inherit;font-weight:700;cursor:pointer;border-radius:999px;padding:8px 14px;border:1px solid var(--line);background:var(--card);color:var(--ink)}
  .mk-ib:hover{border-color:var(--gold)}
  .mk-live{font-size:13px;color:var(--mut);display:flex;align-items:center;gap:6px}
  .mk-live i{width:9px;height:9px;border-radius:50%;background:#f0b429;display:inline-block}
  .mk-live.ok i{background:#3ddc84;box-shadow:0 0 8px #3ddc84} .mk-live.bad i{background:#ff5c6c}
  .mk-main{flex:1;display:grid;grid-template-columns:minmax(0,1fr) clamp(300px,25vw,440px);gap:14px;padding:0 18px 14px;min-height:0}
  .mk-board{position:relative;background:var(--card);border:2px solid var(--line);border-radius:22px;padding:6px 10px 4px;display:flex;flex-direction:column;min-height:0;transition:border-color .3s,box-shadow .3s}
  .mk-board.act0{box-shadow:0 0 0 3px var(--red),0 0 40px rgba(214,36,63,.45)} .mk-board.act1{box-shadow:0 0 0 3px var(--green),0 0 40px rgba(31,163,86,.45)}
  .mk-bh{display:flex;align-items:center;justify-content:center;gap:18px;font-weight:700;font-size:clamp(15px,1.5vw,26px);flex-wrap:wrap;padding:4px 0}
  .mk-bh .tm{display:flex;align-items:center;gap:10px;padding:4px 14px;border-radius:999px;background:rgba(255,255,255,.05)}
  .mk-bh .vs{color:var(--mut);font-size:.8em}
  .mk-bh .dot{width:14px;height:14px;border-radius:50%} .m .dot{background:var(--red)} .g .dot{background:var(--green)}
  .mk-bh .pos{font-variant-numeric:tabular-nums;color:var(--mut);font-weight:600}
  .mk-bh .pos b{color:var(--ink)}
  .mk-bh .kb{font-size:.8em;padding:2px 10px;border-radius:999px;border:1px dashed var(--gold);color:var(--gold);opacity:.45}
  .mk-bh .kb.on{opacity:1;border-style:solid;background:rgba(247,201,72,.15)}
  .mk-board svg{flex:1;width:100%;min-height:0;display:block}
  .mk-side{display:flex;flex-direction:column;gap:12px;min-height:0}
  .mk-card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:12px 14px}
  .mk-card h3{margin:0 0 8px;font-size:13px;letter-spacing:1.2px;text-transform:uppercase;color:var(--mut);font-weight:700}
  .mk-last{display:flex;align-items:center;gap:14px;min-height:92px}
  .mk-last .big{font-size:56px;line-height:1}
  .mk-last .txt{font-size:clamp(14px,1.1vw,18px);line-height:1.35}
  .mk-last .txt b{display:block;font-size:1.15em}
  .mk-score{display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center}
  .mk-score div{border-radius:12px;padding:8px 4px;background:rgba(255,255,255,.05)}
  .mk-score b{display:block;font-size:clamp(22px,2vw,34px);font-variant-numeric:tabular-nums}
  .mk-score .m b{color:var(--red2)} .mk-score .g b{color:var(--green2)}
  .mk-score small{color:var(--mut);font-size:12px}
  .mk-top{flex:1;min-height:0;overflow:auto}
  .mk-top table{width:100%;border-collapse:collapse;font-size:clamp(13px,1vw,16px)}
  .mk-top td{padding:5px 4px;border-bottom:1px solid var(--line)} .mk-top td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .mk-top tr.m td:first-child{border-left:4px solid var(--red);padding-left:8px} .mk-top tr.g td:first-child{border-left:4px solid var(--green);padding-left:8px}
  .mk-top .md{width:1.6em}
  .mk-log{max-height:24vh;overflow:auto;font-size:13px;color:var(--mut)} .mk-log div{padding:3px 0;border-bottom:1px solid var(--line)} .mk-log b{color:var(--ink)}
  .mk-empty{color:var(--mut);font-size:14px}
  /* dobókocka */
  #mk-dice{position:fixed;inset:0;z-index:50;overflow:hidden;display:none;place-items:center;background:rgba(3,10,22,.55);backdrop-filter:blur(3px)}
  #mk-dice.on{display:grid}
  .mk-dwrap{text-align:center}
  .mk-dwho{font-size:clamp(20px,2.4vw,40px);font-weight:700;margin-bottom:28px;text-shadow:0 2px 8px #000}
  .mk-dwho span{padding:4px 14px;border-radius:999px}
  .mk-dwho .m{background:var(--red)} .mk-dwho .g{background:var(--green)}
  .mk-scene{width:var(--ds);height:var(--ds);perspective:1600px;margin:0 auto;--ds:clamp(140px,18vw,260px)}
  .mk-cube{width:100%;height:100%;position:relative;transform-style:preserve-3d}
  .mk-throw{position:relative;will-change:transform}
  .mk-shadow{width:calc(var(--ds)*.9);height:calc(var(--ds)*.16);margin:calc(var(--ds)*.12) auto 0;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.6),rgba(0,0,0,0));will-change:transform,opacity}
  .mk-dres.on{animation:mkres .55s cubic-bezier(.2,1.6,.4,1)}
  @keyframes mkres{0%{transform:scale(.3);opacity:0}100%{transform:scale(1);opacity:1}}
  .mk-shadow.land{animation:mkland .35s ease-out}
  @keyframes mkland{0%{transform:scale(1.08,.9)}60%{transform:scale(.97,1.04)}100%{transform:none}}
  .mk-face{position:absolute;inset:0;background:linear-gradient(145deg,#fff,#e6ecf5);border-radius:9%;backface-visibility:hidden;-webkit-backface-visibility:hidden;outline:1px solid transparent;box-shadow:inset 0 0 calc(var(--ds)*.08) rgba(0,0,0,.18);display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);padding:14%}
  .mk-face i{width:68%;height:68%;margin:auto;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ff5f74,#b3122b);visibility:hidden}
  .mk-face i.v{visibility:visible}
  .mk-face.f1{transform:translateZ(calc(var(--ds)/2 - .5px)) scale(1.012)} .mk-face.f6{transform:rotateY(180deg) translateZ(calc(var(--ds)/2 - .5px)) scale(1.012)}
  .mk-face.f3{transform:rotateY(90deg) translateZ(calc(var(--ds)/2 - .5px)) scale(1.012)} .mk-face.f4{transform:rotateY(-90deg) translateZ(calc(var(--ds)/2 - .5px)) scale(1.012)}
  .mk-face.f2{transform:rotateX(90deg) translateZ(calc(var(--ds)/2 - .5px)) scale(1.012)} .mk-face.f5{transform:rotateX(-90deg) translateZ(calc(var(--ds)/2 - .5px)) scale(1.012)}
  .mk-dres{margin-top:26px;font-size:clamp(26px,3vw,52px);font-weight:800;opacity:0;transform:scale(.6);transition:all .35s}
  .mk-dres.on{opacity:1;transform:none}
  .mk-dres small{display:block;font-size:.4em;color:var(--gold);font-weight:700}
  /* esemény-kártya */
  #mk-pop{position:fixed;left:50%;top:50%;z-index:55;transform:translate(-50%,-50%) scale(.7);opacity:0;pointer-events:none;transition:all .35s cubic-bezier(.2,1.4,.4,1);background:linear-gradient(160deg,#123a72,#0a2148);border:3px solid var(--gold);border-radius:28px;padding:28px 40px;text-align:center;min-width:min(560px,90vw);max-width:92vw;box-shadow:0 20px 80px rgba(0,0,0,.6)}
  #mk-pop.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
  #mk-pop.m{border-color:var(--red2)} #mk-pop.g{border-color:var(--green2)}
  #mk-pop .ic{font-size:clamp(64px,8vw,120px);line-height:1.1}
  #mk-pop h2{margin:8px 0 6px;font-size:clamp(26px,3vw,50px)}
  #mk-pop p{margin:0;font-size:clamp(17px,1.7vw,28px);color:#d7e5fb}
  #mk-pop .who{margin-top:14px;font-size:clamp(18px,1.8vw,30px);font-weight:800;color:var(--gold)}
  /* bevezető és vég */
  .mk-ov{position:fixed;inset:0;z-index:40;display:none;place-items:center;background:rgba(3,10,22,.72);backdrop-filter:blur(4px);padding:20px}
  .mk-ov.on{display:grid}
  @media (max-width:700px){.mk-ov{place-items:start center;overflow:auto;padding-top:var(--mk-hh,130px)}}
  .mk-ovc{max-width:min(980px,94vw);background:linear-gradient(160deg,#123a72,#0a2148);border:2px solid var(--gold);border-radius:28px;padding:clamp(18px,3vw,40px);text-align:center;box-shadow:0 20px 80px rgba(0,0,0,.6);max-height:92vh;overflow:auto}
  .mk-ovc h2{font-family:"Mountains of Christmas","Instrument Sans",cursive;font-size:clamp(34px,5vw,76px);margin:0 0 10px;color:var(--gold);line-height:1.05}
  .mk-ovc p{font-size:clamp(16px,1.6vw,26px);line-height:1.45;margin:0 auto 12px;max-width:52em;color:#dce8fb}
  .mk-rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:16px;text-align:left}
  .mk-rules div{background:rgba(255,255,255,.06);border-radius:14px;padding:10px 14px;font-size:clamp(14px,1.15vw,19px);line-height:1.35}
  .mk-rules b{font-size:1.4em;margin-right:6px}
  .mk-wait{margin-top:18px;color:var(--mut);font-size:clamp(14px,1.2vw,20px)}
  .mk-podium{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:14px}
  .mk-podium div{background:rgba(255,255,255,.07);border-radius:16px;padding:10px 18px;font-size:clamp(15px,1.4vw,22px)}
  @keyframes mkpulse{50%{opacity:.45}}
  @keyframes mkglow{50%{opacity:.35}}
  .mk-keyring{animation:mkglow 1.6s ease-in-out infinite}
  /* admin */
  .mk-ctrl{position:relative;z-index:2;display:grid;grid-template-columns:1fr 1fr minmax(260px,.9fr);gap:12px;padding:0 18px 12px;align-items:start}
  .mk-tc{background:var(--card);border:2px solid var(--line);border-radius:18px;padding:12px 14px}
  .mk-tc.m{border-color:rgba(214,36,63,.6)} .mk-tc.g{border-color:rgba(31,163,86,.6)}
  .mk-tc h4{margin:0 0 8px;font-size:18px;display:flex;align-items:center;gap:8px}
  .mk-tc input[type=text]{width:100%;font:inherit;font-size:16px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:rgba(0,0,0,.25);color:var(--ink)}
  .mk-roll{width:100%;margin-top:8px;font:inherit;font-size:22px;font-weight:800;padding:14px;border-radius:14px;border:0;cursor:pointer;color:#fff;transition:transform .1s,filter .2s}
  .mk-roll:active{transform:scale(.98)} .mk-roll:disabled{filter:grayscale(1) brightness(.6);cursor:not-allowed}
  .m .mk-roll{background:linear-gradient(180deg,#e8405a,#b5172f)} .g .mk-roll{background:linear-gradient(180deg,#2cc26a,#16803f)}
  .mk-real{display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap;font-size:13px;color:var(--mut)}
  .mk-real button{font:inherit;font-weight:800;font-size:16px;width:38px;height:38px;border-radius:10px;border:1px solid var(--line);background:rgba(255,255,255,.08);color:var(--ink);cursor:pointer}
  .mk-real button:hover:not(:disabled){border-color:var(--gold)} .mk-real button:disabled{opacity:.4;cursor:not-allowed}
  .mk-bonus{margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(247,201,72,.15);color:var(--gold);font-weight:700;font-size:14px;display:none}
  .mk-bonus.on{display:block}
  .mk-adm{display:flex;flex-direction:column;gap:8px}
  .mk-adm .row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  .mk-adm button{font:inherit;font-weight:700;padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(255,255,255,.08);color:var(--ink);cursor:pointer}
  .mk-adm button.pri{background:var(--gold);color:#1b1400;border-color:var(--gold)}
  .mk-adm button.dan{border-color:#ff5c6c;color:#ff9aa6} .mk-adm button.dan.sure{background:#c8102e;color:#fff}
  .mk-adm button:disabled{opacity:.45;cursor:not-allowed}
  .mk-adm input[type=number]{width:70px;font:inherit;padding:7px 8px;border-radius:10px;border:1px solid var(--line);background:rgba(0,0,0,.25);color:var(--ink)}
  .mk-adm .hint{font-size:12px;color:var(--mut);line-height:1.35}
  .mk-adm a{color:var(--gold)}
  #mk-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:70;background:#c8102e;color:#fff;padding:12px 18px;border-radius:12px;font-weight:700;display:none;max-width:90vw}
  #mk-toast.ok{background:#16803f}
  #mk-gate{position:fixed;inset:0;z-index:80;display:none;place-items:center;background:var(--night)}
  #mk-gate.on{display:grid}
  #mk-gate .mk-ovc button{font:inherit;font-weight:800;font-size:18px;padding:12px 22px;border-radius:999px;border:0;background:var(--gold);color:#1b1400;cursor:pointer;margin-top:10px}
  @media (max-width:1000px){
    body.tv{overflow:auto} body.tv .mk{height:auto}
    .mk-main{grid-template-columns:1fr} .mk-board svg{height:auto}
    .mk-ctrl{grid-template-columns:1fr}
    .mk-log{max-height:none}
  }`;

  /* ---------- Tábla (SVG) ---------- */
  function tokXY(i, t) { const p = nodeXY(i); return { x: p.x + (t ? 17 : -17), y: p.y + (t ? 6 : -6) }; }
  function nodeXY(i) { const r = Math.floor(i / COLS), c = i % COLS, col = r % 2 ? COLS - 1 - c : c; return { x: 58 + col * 98, y: 56 + r * 106 }; }
  function boardSVG() {
    let d = "", p0 = nodeXY(0); d = "M" + p0.x + " " + p0.y;
    for (let i = 1; i <= GOAL; i++) {
      const a = nodeXY(i - 1), b = nodeXY(i);
      if (a.y === b.y) d += " L" + b.x + " " + b.y;
      else { const right = Math.floor((i - 1) / COLS) % 2 === 0, dx = right ? 70 : -70; d += " C" + (a.x + dx) + " " + a.y + " " + (b.x + dx) + " " + b.y + " " + b.x + " " + b.y; }
    }
    let arcs = "";
    FIELDS.forEach((f, i) => {
      if (f.k !== "up" && f.k !== "down") return;
      const a = nodeXY(i), b = nodeXY(f.to), up = f.k === "up";
      const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - (a.y === b.y ? 46 : 10), col = up ? "#6be39a" : "#8fd3ff";
      arcs += `<path d="M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}" fill="none" stroke="${col}" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round" opacity=".85" marker-end="url(#ar${up ? "u" : "d"})"/>`;
    });
    let nodes = "";
    for (let i = 0; i <= GOAL; i++) {
      const p = nodeXY(i), f = FIELDS[i];
      const r = i === GOAL ? 42 : i === KEY ? 38 : 33;
      let fill = "#16345f", stroke = "rgba(255,255,255,.35)";
      if (f.k === "c") { fill = "#5b1a3a"; stroke = "#ff9ab0"; }
      if (f.k === "up") { fill = "#14502f"; stroke = "#6be39a"; }
      if (f.k === "down") { fill = "#123e63"; stroke = "#8fd3ff"; }
      if (f.k === "again") { fill = "#3d2a6b"; stroke = "#c3a6ff"; }
      if (f.k === "trap") { fill = "#5a3410"; stroke = "#ffb35c"; }
      if (f.k === "key" || f.k === "goal") { fill = "#5a4507"; stroke = "#f7c948"; }
      if (f.k === "start") { fill = "#2a2a3a"; stroke = "#aaa"; }
      nodes += `<g class="nd" data-i="${i}">`;
      if (i === KEY) nodes += `<circle class="mk-keyring" cx="${p.x}" cy="${p.y}" r="${r + 9}" fill="none" stroke="#f7c948" stroke-width="3" stroke-dasharray="6 6"/>`;
      nodes += `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`;
      if (i === KEY) nodes += `<text x="${p.x - 15}" y="${p.y + 9}" text-anchor="middle" font-size="24">${TEAM[0].keyIc}</text><text x="${p.x + 15}" y="${p.y + 9}" text-anchor="middle" font-size="24">${TEAM[1].keyIc}</text>`;
      else if (f.ic) nodes += `<text x="${p.x}" y="${p.y + (i === GOAL ? 13 : 11)}" text-anchor="middle" font-size="${i === GOAL ? 38 : 30}">${f.ic}</text>`;
      if (i > 0) nodes += `<text x="${p.x - r + 4}" y="${p.y - r + 12}" font-size="15" font-weight="800" fill="#fff" stroke="#061428" stroke-width="4" paint-order="stroke">${i}</text>`;
      nodes += `</g>`;
    }
    const tok = t => { const p = tokXY(0, t); return `<g class="tok tok${t}" transform="translate(${p.x} ${p.y})" filter="url(#sh)">
        <circle r="25" fill="${t ? "#1fa356" : "#d6243f"}" stroke="#fff" stroke-width="4"/>
        <text y="10" text-anchor="middle" font-size="29">${TEAM[t].tok}</text></g>`; };
    const r = Math.floor(GOAL / COLS) + 1, H = 56 * 2 + (r - 1) * 106;
    return `<svg viewBox="0 0 ${58 * 2 + (COLS - 1) * 98} ${H}" preserveAspectRatio="xMidYMid meet" aria-label="Játéktábla">
      <defs>
        <marker id="aru" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#6be39a"/></marker>
        <marker id="ard" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#8fd3ff"/></marker>
        <filter id="sh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity=".55"/></filter>
      </defs>
      <path d="${d}" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/>
      ${arcs}${nodes}${tok(1)}${tok(0)}
    </svg>`;
  }

  /* ---------- Felület ---------- */
  let S = null;                 // utolsó kapott állapot
  let shown = [];               // a megjelenített (már lejátszott) bejegyzések azonosítói
  let disp = blank();           // a megjelenített tábla-állás
  const queue = []; let busy = false;
  const tokPos = [0, 0];

  function build() {
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    if (!ADMIN) document.body.classList.add("tv");
    document.body.insertAdjacentHTML("afterbegin", `
    <canvas id="mk-snow"></canvas><canvas id="mk-fx"></canvas>
    <div class="mk">
      <header class="mk-head">
        <h1 class="mk-title">Mentsd meg a <b>Mikulást!</b></h1>
        <span class="mk-sp"></span>
        <span class="mk-live" id="mk-live"><i></i><span>kapcsolódás…</span></span>
        <div class="mk-timer" id="mk-timer">60:00<small>hátralévő idő</small></div>
        <button class="mk-ib" id="mk-mus" type="button" title="Karácsonyi zene be/ki">🎵 Zene</button>
        <button class="mk-ib" id="mk-snd" type="button" title="Hanghatások be/ki">🔇 Hang</button>
        <button class="mk-ib" id="mk-fs" type="button" title="Teljes képernyő (TV)">⛶</button>
      </header>
      ${ADMIN ? `<section class="mk-ctrl" id="mk-ctrl"></section>` : ""}
      <main class="mk-main">
        <section class="mk-board" id="mk-board">
          <div class="mk-bh">${[0, 1].map(t => `<span class="tm ${TEAM[t].cls}"><span class="dot"></span><span class="nm" id="mk-n${t}">${esc(TEAM[t].def)}</span>
              <span class="kb" id="mk-k${t}">${TEAM[t].keyIc} ${TEAM[t].keyS}</span>
              <span class="pos"><b id="mk-p${t}">0</b>/${GOAL}</span></span>`).join('<span class="vs">vs</span>')}</div>
          ${boardSVG()}
        </section>
        <aside class="mk-side">
          <div class="mk-card"><h3>Utolsó dobás</h3><div class="mk-last" id="mk-last"><span class="mk-empty">Még nem dobott senki.</span></div></div>
          <div class="mk-card"><h3>Lekötött időpontok</h3><div class="mk-score" id="mk-score"></div></div>
          <div class="mk-card mk-top"><h3>Toplista – időpontok · 🍬</h3><div id="mk-top"></div></div>
          <div class="mk-card"><h3>Napló</h3><div class="mk-log" id="mk-log"></div></div>
        </aside>
      </main>
    </div>
    <div id="mk-dice"><div class="mk-dwrap"><div class="mk-dwho" id="mk-dwho"></div>
      <div class="mk-throw" id="mk-throw"><div class="mk-scene" id="mk-scene"><div class="mk-cube" id="mk-cube">${[1, 2, 3, 4, 5, 6].map(v => `<div class="mk-face f${v}">${pips(v)}</div>`).join("")}</div></div></div>
      <div class="mk-shadow" id="mk-shadow"></div>
      <div class="mk-dres" id="mk-dres"></div></div></div>
    <div id="mk-pop"></div>
    <div class="mk-ov" id="mk-intro"><div class="mk-ovc">
      <h2>Mentsd meg a Mikulást!</h2>
      <p>Az ajándékosztás után a Mikulás hazafelé repült, amikor a <b>Grinch hógolyóágyúval</b> lelőtte a szánját. A szán lezuhant, leszakadt a <b>szárnya</b>, a rénszarvasok szétszéledtek.</p>
      <p>A <b style="color:#ff8fa0">Mikulás-csapatnak</b> egy óra alatt meg kell találnia a szárnyat, és vissza kell jutnia a szánhoz. A <b style="color:#6be39a">Grinch-csapat</b> közben a szán kulcsát keresi, hogy előbb érjen oda, és ellopja.</p>
      <div class="mk-rules">
        <div><b>📞</b>Minden lekötött időpont = egy dobás a csapatodnak. Közös pályán versenyeztek.</div>
        <div><b>⭐</b>A ${KEY}. mező kötelező megálló: ott van a szárny, illetve a kulcs. Nélküle nincs továbbjutás.</div>
        <div><b>🛷</b>Aki előbb ér az ${GOAL}. mezőre, nyer. Ha lejár az idő, az nyer, aki előrébb jár.</div>
        <div><b>🍬</b>Szaloncukor-mezők: néha a dobó kap, néha az egész csapat, néha mindenki.</div>
        <div><b>🦌</b>Rénszarvas = előreugrás, <b>🌨️</b> hóvihar = visszacsúszás.</div>
        <div><b>🪤</b>Csapda: a másik csapat csúszik vissza. <b>🎲</b> Ráadás: még egy dobás.</div>
        <div><b>💨</b>Hátszél: aki legalább ${BOOST_GAP} mezővel le van maradva, minden dobásához +${BOOST} mezőt kap.</div>
      </div>
      <div class="mk-wait" id="mk-wait">A játék hamarosan indul…</div>
    </div></div>
    <div class="mk-ov" id="mk-end"><div class="mk-ovc" id="mk-endc"></div></div>
    <div id="mk-toast"></div>`);
    $("#mk-snd").onclick = () => { SND.on = !SND.on; SND.init(); try { localStorage.setItem("mk_snd", SND.on ? "1" : "0"); } catch (e) {} sndBtn(); if (SND.on) SND.bell(); wake(); };
    $("#mk-mus").onclick = () => { if (MUS.on) MUS.stop(); else { MUS.start(); wake(); } try { localStorage.setItem("mk_mus", MUS.on ? "1" : "0"); } catch (e) {} musBtn(); };
    MUS.setTempo(() => { if (!S || !S.timer || !S.timer.start || S.timer.paused) return 1; const tl = timeLeft(S, Date.now()); return tl <= 120000 ? 1.45 : tl <= 300000 ? 1.2 : 1; });
    try { if (localStorage.getItem("mk_mus") === "1" && !ADMIN) document.addEventListener("pointerdown", () => { if (!MUS.on) { MUS.start(); musBtn(); } }, { once: true }); } catch (e) {}
    musBtn();
    $("#mk-fs").onclick = () => { const d = document; if (!d.fullscreenElement) (d.documentElement.requestFullscreen || function () {}).call(d.documentElement); else d.exitFullscreen(); SND.init(); wake(); };
    try { if (localStorage.getItem("mk_snd") === "1" && !ADMIN) { SND.on = true; document.addEventListener("pointerdown", () => SND.init(), { once: true }); } } catch (e) {}
    sndBtn();
    snow();
    setInterval(tickTimer, 500);
  }
  function musBtn() { const b = $("#mk-mus"); b.textContent = MUS.on ? "🎵 Zene: be" : "🎵 Zene"; b.style.borderColor = MUS.on ? "var(--gold)" : ""; }
  function sndBtn() { $("#mk-snd").textContent = SND.on ? "🔊 Hang" : "🔇 Hang"; }
  let wl = null; function wake() { try { if (!wl && navigator.wakeLock) navigator.wakeLock.request("screen").then(w => { wl = w; w.addEventListener("release", () => { wl = null; }); }).catch(() => {}); } catch (e) {} }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && (SND.on || document.fullscreenElement)) wake(); });
  function pips(v) {
    const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v];
    let h = ""; for (let i = 0; i < 9; i++) h += `<i class="${on.indexOf(i) > -1 ? "v" : ""}"></i>`; return h;
  }
  function toast(t, ok) { const d = $("#mk-toast"); d.textContent = t; d.className = ok ? "ok" : ""; d.style.display = "block"; clearTimeout(toast.h); toast.h = setTimeout(() => { d.style.display = "none"; }, 5000); }

  function setTok(t, i) { tokPos[t] = i; const p = tokXY(i, t); $(".tok" + t).setAttribute("transform", `translate(${p.x} ${p.y})`); }
  function hop(t, to, dur, h) {
    return new Promise(res => {
      const a = tokXY(tokPos[t], t), b = tokXY(to, t), g = $(".tok" + t), t0 = performance.now();
      g.parentNode.appendChild(g);
      let done = false; const fin = () => { if (done) return; done = true; tokPos[t] = to; g.setAttribute("transform", `translate(${b.x} ${b.y})`); res(); };
      if (document.hidden) return fin();
      setTimeout(fin, dur + 400);
      (function fr(now) {
        const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e - Math.sin(Math.PI * k) * (h || 26);
        g.setAttribute("transform", `translate(${x} ${y})`);
        if (done) return;
        if (k < 1) requestAnimationFrame(fr); else fin();
      })(t0);
    });
  }
  function showPos(st) {
    [0, 1].forEach(t => { $("#mk-p" + t).textContent = st.pos[t]; $("#mk-k" + t).classList.toggle("on", !!st.key[t]); });
  }

  async function rollDice(r, who, t, real) {
    const box = $("#mk-dice"), cube = $("#mk-cube"), dr = $("#mk-dres"), thr = $("#mk-throw"), sh = $("#mk-shadow"), sc = $("#mk-scene");
    $("#mk-dwho").innerHTML = `<span class="${TEAM[t].cls}">${esc(who || "Dobás")}</span> · ${esc((S && S.names[t]) || TEAM[t].def)}`;
    dr.classList.remove("on"); dr.innerHTML = "&nbsp;"; sh.classList.remove("land");
    box.classList.add("on");
    const D = 1900, dir = Math.random() < .5 ? -1 : 1;           // balról vagy jobbról dobjuk
    const face = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] }[r];
    const spin = () => 360 * (2 + Math.floor(Math.random() * 2));
    const fx = face[0] + spin() * (Math.random() < .5 ? 1 : -1), fy = face[1] + spin() * (Math.random() < .5 ? 1 : -1), fz = 360 * (Math.random() < .5 ? 1 : -1);
    const rot = k => `rotateX(${fx * k}deg) rotateY(${fy * k}deg) rotateZ(${fz * k}deg)`;
    // repülés: ív + három, egyre kisebb pattanás (x vw, y vh, méret)
    const P = [[60, 12, .55, 0], [38, -32, .85, .22], [16, 0, 1, .45], [8, -12, 1, .62], [3, 0, 1, .78], [1, -4, 1, .88], [0, 0, 1, 1]];
    thr.animate(P.map(([x, y, s2, o]) => ({ transform: `translate(${x * dir}vw,${y}vh) scale(${s2})`, offset: o })), { duration: D, easing: "linear", fill: "forwards" });
    sh.animate(P.map(([x, y, s2, o]) => ({ transform: `translateX(${x * dir}vw) scale(${(1 + y / 60) * s2})`, opacity: .25 + .75 * (1 + y / 40), offset: o })), { duration: D, easing: "linear", fill: "forwards" });
    cube.animate([{ transform: "rotateX(0deg) rotateY(0deg) rotateZ(0deg)" }, { transform: rot(.55), offset: .45 }, { transform: rot(.85), offset: .78 }, { transform: rot(1) }],
      { duration: D, easing: "cubic-bezier(.25,.6,.35,1)", fill: "forwards" });
    [.45, .78, .97].forEach((o, i) => setTimeout(() => { SND.noise(.07, 0, .35 - i * .08); SND.tone(140 - i * 20, .12, "sine", .25 - i * .06); }, D * o));
    setTimeout(() => SND.rattle(), 60);
    await sleep(D);
    sh.classList.add("land");
    dr.innerHTML = r + (real ? "<small>igazi kockával</small>" : ""); dr.classList.add("on");
    await sleep(1100);
    box.classList.remove("on");
  }
  function pop(ic, title, text, who, cls, ms) {
    const p = $("#mk-pop");
    const id = (pop.n = (pop.n || 0) + 1);
    p.className = cls || ""; p.innerHTML = `<div class="ic">${ic}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${who ? `<div class="who">${esc(who)}</div>` : ""}`;
    void p.offsetWidth; p.classList.add("on"); MUS.duck(true);
    return sleep(ms || 2800).then(() => { if (pop.n === id) { p.classList.remove("on"); MUS.duck(false); } return sleep(300); });
  }

  async function animate(e) {
    const res = step(disp, e); if (res.skip) return;
    if (document.hidden) { setTok(0, disp.pos[0]); setTok(1, disp.pos[1]); showPos(disp); return; }
    const t = res.t, cls = TEAM[t].cls, nm = res.n || "A dobó";
    $("#mk-board").classList.toggle("act0", t === 0); $("#mk-board").classList.toggle("act1", t === 1);
    await rollDice(res.r, res.n || (res.b ? "Ráadás dobás" : "Dobás"), t, res.real);
    if (res.boost) { SND.up(); await pop("💨", "Hátszél! +" + res.boost + " mező", "Aki legalább " + BOOST_GAP + " mezővel le van maradva, minden dobásához +" + res.boost + " mezőt kap.", res.r + " + " + res.boost + " = " + (res.r + res.boost) + " lépés", cls, 1900); }
    for (const i of res.path) { SND.tick(); await hop(t, i, 300, 26); }
    if (res.stop) await pop("✋", "Állj! Kötelező megálló", TEAM[t].keyT, "", cls, 1700);
    const f = fieldOf(res.f, t);
    if (res.keyNew) { SND.key(); burst(t); }
    if (res.jump != null) {
      const up = res.jump > res.f;
      up ? SND.up() : SND.down();
      const pp = pop(f.ic, f.t, f.d, "", cls, 1900);
      await sleep(500); await hop(t, res.jump, 900, up ? 90 : 30); await pp;
    } else if (res.trap) {
      SND.down();
      const pp = pop(f.ic, f.t, f.d, ((S && S.names[res.trap.t]) || TEAM[res.trap.t].def) + ": " + res.trap.from + " → " + res.trap.to, cls, 2600);
      await sleep(700); for (let i = res.trap.from - 1; i >= res.trap.to; i--) await hop(res.trap.t, i, 220, 12); await pp;
    } else if (res.candy) {
      SND.bell(); if (res.candy.who !== "dobo") SND.jingle();
      const who = res.candy.who === "dobo" ? `🍬 ${nm}: ${res.candy.n} db` : res.candy.who === "csapat" ? `🍬 ${(S && S.names[t]) || TEAM[t].def}: mindenkinek ${res.candy.n} db` : `🍬 Mindkét csapat: mindenkinek ${res.candy.n} db`;
      if (res.candy.who !== "dobo") confetti(160);
      await pop(f.ic, f.t, f.d, who, cls, res.candy.who === "dobo" ? 2600 : 3400);
    } else if (res.again) { SND.up(); await pop(f.ic, f.t, f.d, nm + " dobhat még egyet!", cls, 2400); }
    else if (res.win) { SND.fanfare(); confetti(400); }
    setTok(0, disp.pos[0]); setTok(1, disp.pos[1]); showPos(disp);
  }

  async function pump() {
    if (busy) return; busy = true;
    try {
      while (queue.length) {
        const e = queue.shift();
        await animate(e);
        shown.push(e.id);
        renderPanels();
      }
    } catch (err) { console.warn(err); }
    busy = false;
    $("#mk-board").classList.remove("act0", "act1");
    $("#mk-pop").classList.remove("on"); $("#mk-dice").classList.remove("on");
    renderPanels(); renderOverlays();
  }

  function onState(s, meta) {
    S = s;
    const live = $("#mk-live"); if (live) { live.className = "mk-live " + (meta && meta.cache ? "bad" : "ok"); live.lastChild.textContent = DEMO ? "próba (demo)" : (meta && meta.cache ? "nincs kapcsolat" : "élő"); }
    [0, 1].forEach(t => { $("#mk-n" + t).textContent = s.names[t] || TEAM[t].def; });
    const ids = s.log.map(e => e.id);
    const queued = queue.map(e => e.id), known = shown.concat(queued);
    const prefix = known.every((id, i) => ids[i] === id);
    if (!prefix || first) {
      // első betöltés vagy visszavonás/újrakezdés: azonnal az aktuális állásra ugrunk, animáció nélkül
      queue.length = 0; shown = ids.slice(); disp = replay(s.log).st;
      setTok(0, disp.pos[0]); setTok(1, disp.pos[1]); showPos(disp);
      first = false;
    } else {
      s.log.slice(known.length).forEach(e => queue.push(e));
    }
    renderPanels(); renderOverlays(); if (ADMIN) renderCtrl();
    pump();
  }
  let first = true;

  function renderPanels() {
    if (!S) return;
    const idx = shown.length, R = replay(S.log, idx), res = R.res, st = R.st, s = stats(res);
    const last = res.filter(r => !r.skip).slice(-1)[0];
    if (last) {
      const f = fieldOf(last.f, last.t), quiet = f.k === "key" && !last.keyNew;
      $("#mk-last").innerHTML = `<span class="big">${f.ic || "🎲"}</span><div class="txt"><b style="color:${last.t ? "var(--green2)" : "var(--red2)"}">${esc(last.n || "Névtelen")} · ${last.r}${last.boost ? " +" + last.boost + " hátszél" : ""}${last.real ? " (igazi kocka)" : ""}</b>${esc(S.names[last.t])}: ${last.from} → ${last.jump != null ? last.jump : last.land}${f.t && f.k !== "start" && !quiet ? "<br>" + esc(f.t) : ""}</div>`;
    } else $("#mk-last").innerHTML = `<span class="mk-empty">Még nem dobott senki.</span>`;
    $("#mk-score").innerHTML = [0, 1].map(t => `<div class="${TEAM[t].cls}"><b>${s.idop[t]}</b><small>${esc(S.names[t])}</small></div>`).join("");
    $("#mk-top").innerHTML = s.list.length ? `<table>${s.list.slice(0, 15).map((p, i) => `<tr class="${TEAM[p.t].cls}"><td class="md">${["🥇", "🥈", "🥉"][i] || (i + 1) + "."}</td><td>${esc(p.n)}</td><td class="n">${p.idop} 📞</td><td class="n">${p.cukor} 🍬</td></tr>`).join("")}</table>` : `<span class="mk-empty">Az első lekötött időpont után itt jelennek meg a nevek.</span>`;
    $("#mk-log").innerHTML = res.slice().reverse().filter(r => !r.skip).map(r => {
      const f = fieldOf(r.f, r.t), end = r.jump != null ? r.jump : r.land;
      return `<div><b style="color:${r.t ? "var(--green2)" : "var(--red2)"}">${esc(r.n || "Névtelen")}</b>${r.b ? " (ráadás)" : ""}: 🎲${r.r}${r.real ? "*" : ""}${r.boost ? "+" + r.boost + "💨" : ""} · ${r.from}→${end}${f.t && f.k !== "start" ? " · " + esc(f.t) : ""}</div>`;
    }).join("") || `<span class="mk-empty">–</span>`;
  }

  function renderOverlays() {
    if (!S) return;
    $("#mk-intro").classList.toggle("on", S.phase === "lobby" && !ADMIN);
    const st = replay(S.log, shown.length).st, o = outcome(S, st, Date.now());
    const endOn = o.done && !busy && !queue.length && S.phase !== "lobby";
    const ov = $("#mk-end");
    if (endOn) {
      const s = stats(replay(S.log).res);
      const key = o.w + "|" + o.why + "|" + S.log.length;
      if (ov.dataset.k !== key) {
        ov.dataset.k = key;
        let h = "";
        if (o.w === -1) h = `<h2>Döntetlen!</h2><p>Lejárt az idő, a két csapat fej-fej mellett áll (${st.pos[0]} – ${st.pos[1]}).</p>`;
        else if (o.why === "goal") h = `<h2>${TEAM[o.w].goalT}</h2><p>${TEAM[o.w].goalD}</p>`;
        else h = `<h2>Lejárt az idő!</h2><p><b>${esc(S.names[o.w])}</b> járt előrébb (${st.pos[0]} – ${st.pos[1]}), így ${o.w === 0 ? "a Mikulás hazajutott! 🎄" : "a Grinch-csapat elvitte a szánt! 💚"}</p>`;
        h += `<p>Lekötött időpontok: <b style="color:#ff8fa0">${esc(S.names[0])} ${s.idop[0]}</b> · <b style="color:#6be39a">${esc(S.names[1])} ${s.idop[1]}</b> · összesen <b>${s.idop[0] + s.idop[1]}</b></p>`;
        if (s.list.length) h += `<div class="mk-podium">${s.list.slice(0, 3).map((p, i) => `<div>${["🥇", "🥈", "🥉"][i]} <b>${esc(p.n)}</b> · ${p.idop} 📞</div>`).join("")}</div>`;
        if (ADMIN) h += `<p style="margin-top:18px;font-size:15px;color:var(--mut)">(Ez a kép a kivetítőn is látszik. Bezárás: kattints ide.)</p>`;
        $("#mk-endc").innerHTML = h;
        if (!ov.classList.contains("on")) { ov.classList.add("on"); SND.fanfare(); confetti(500); }
      }
    } else { ov.classList.remove("on"); ov.dataset.k = ""; }
    if (ADMIN) ov.onclick = () => ov.classList.remove("on");
  }

  function tickTimer() {
    if (!S) return;
    const now = Date.now(), tl = timeLeft(S, now), el = $("#mk-timer");
    el.firstChild.nodeValue = fmt(tl);
    el.classList.toggle("warn", tl <= 600000 && tl > 120000); el.classList.toggle("crit", tl <= 120000 && !!S.timer.start);
    el.lastChild.textContent = !S.timer.start ? "még nem indult" : S.timer.paused ? "szünet" : "hátralévő idő";
    if (S.timer.start && tl <= 0 && !tickTimer.over) { tickTimer.over = true; renderOverlays(); if (ADMIN) renderCtrl(); }
    if (tl > 0) tickTimer.over = false;
  }

  /* ---------- Hó és konfetti ---------- */
  function snow() {
    const c = $("#mk-snow"), x = c.getContext("2d"); let W, H, fl = [];
    const rs = () => { W = c.width = innerWidth; H = c.height = innerHeight; fl = Array.from({ length: Math.min(160, Math.floor(W * H / 14000)) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2.4 + .6, s: Math.random() * .6 + .25, w: Math.random() * 6.28 })); };
    rs(); addEventListener("resize", rs);
    (function fr() {
      x.clearRect(0, 0, W, H); x.fillStyle = "rgba(255,255,255,.75)";
      fl.forEach(f => { f.y += f.s; f.w += .01; f.x += Math.sin(f.w) * .3; if (f.y > H) { f.y = -4; f.x = Math.random() * W; } x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.28); x.fill(); });
      requestAnimationFrame(fr);
    })();
  }
  const FX = { parts: [], run: false };
  function confetti(n, ox, oy) {
    const c = $("#mk-fx"); c.width = innerWidth; c.height = innerHeight;
    const cols = ["#f7c948", "#d6243f", "#1fa356", "#ffffff", "#8fd3ff", "#ff9ab0"];
    for (let i = 0; i < n; i++) FX.parts.push({ x: ox != null ? ox : Math.random() * c.width, y: oy != null ? oy : -20 - Math.random() * 200, vx: (Math.random() - .5) * (ox != null ? 14 : 4), vy: ox != null ? -Math.random() * 12 - 4 : Math.random() * 3 + 2, r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, s: Math.random() * 6 + 5, c: cols[i % cols.length], l: 0 });
    if (FX.run) return; FX.run = true;
    const x = c.getContext("2d");
    (function fr() {
      x.clearRect(0, 0, c.width, c.height);
      FX.parts = FX.parts.filter(p => p.y < c.height + 30 && p.l < 600);
      FX.parts.forEach(p => { p.l++; p.vy += .12; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      if (FX.parts.length) requestAnimationFrame(fr); else { FX.run = false; x.clearRect(0, 0, c.width, c.height); }
    })();
  }
  function burst(t) { const b = $(".tok" + t).getBoundingClientRect(); confetti(140, b.left + b.width / 2, b.top + b.height / 2); }

  /* ---------- Tárolás: Firestore vagy helyi próba ---------- */
  const store = { ref: null, Fs: null, db: null };
  async function connect() {
    if (DEMO) {
      const bc = ("BroadcastChannel" in window) ? new BroadcastChannel("mk_demo") : null;
      const read = () => { try { return JSON.parse(localStorage.getItem("mk_demo") || "null") || fresh(); } catch (e) { return fresh(); } };
      store.mutate = async fn => { const s = read(); fn(s); s.seq = (s.seq || 0) + 1; localStorage.setItem("mk_demo", JSON.stringify(s)); if (bc) bc.postMessage(1); onState(s, {}); };
      if (bc) bc.onmessage = () => onState(read(), {});
      addEventListener("storage", ev => { if (ev.key === "mk_demo") onState(read(), {}); });
      onState(read(), {});
      return;
    }
    let Fs, db;
    if (ADMIN) { const C = await window.CSK.ready; Fs = C.Fs; db = C.db; }
    else {
      const [A, F] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-firestore.js")]);
      const cfg = await fetch("firebase-config.json").then(r => r.json());
      const app = A.getApps().length ? A.getApp() : A.initializeApp(cfg);
      Fs = F; db = F.getFirestore(app);
    }
    store.Fs = Fs; store.db = db; store.ref = Fs.doc(db, "config", "mikulas");
    const parse = snap => { try { return snap.exists() && snap.data().json ? JSON.parse(snap.data().json) : fresh(); } catch (e) { return fresh(); } };
    Fs.onSnapshot(store.ref, { includeMetadataChanges: true }, snap => onState(parse(snap), { cache: snap.metadata.fromCache }), err => {
      console.warn(err); const l = $("#mk-live"); if (l) { l.className = "mk-live bad"; l.lastChild.textContent = "hiba: " + (err.code || err); }
    });
    store.mutate = async fn => Fs.runTransaction(db, async tx => {
      const snap = await tx.get(store.ref), s = parse(snap); fn(s); s.seq = (s.seq || 0) + 1;
      tx.set(store.ref, { json: JSON.stringify(s), at: Fs.serverTimestamp() });
    });
  }
  async function mutate(fn, okMsg) {
    try { await store.mutate(fn); if (okMsg) toast(okMsg, true); }
    catch (e) { console.warn(e); toast("Nem sikerült menteni: " + (e && (e.code || e.message) || e) + ". Van internet? Admin vagy belépve?"); }
  }

  /* ---------- Admin vezérlő ---------- */
  let ctrlBuilt = false, rolling = false;
  function buildCtrl() {
    const c = $("#mk-ctrl");
    c.innerHTML = [0, 1].map(t => `<div class="mk-tc ${TEAM[t].cls}">
        <h4>${TEAM[t].tok} <span id="mk-cn${t}">${esc(TEAM[t].def)}</span></h4>
        <input type="text" id="mk-who${t}" list="mk-names" placeholder="Ki kötötte le az időpontot?" autocomplete="off">
        <div class="mk-bonus" id="mk-bon${t}">🎲 Ráadás dobás jár – ez nem számít időpontnak.</div>
        <button class="mk-roll" id="mk-roll${t}" type="button">🎲 Virtuális dobás</button>
        <div class="mk-real">Igazi kockával dobtunk: ${[1, 2, 3, 4, 5, 6].map(v => `<button type="button" data-t="${t}" data-v="${v}">${v}</button>`).join("")}</div>
      </div>`).join("") + `<div class="mk-tc mk-adm">
        <div class="row"><button class="pri" id="mk-start" type="button">▶ Játék indítása</button><button id="mk-pause" type="button">⏸ Szünet</button></div>
        <div class="row">Idő: <input type="number" id="mk-min" min="1" max="600" value="60"> perc <button id="mk-setmin" type="button">Beállít</button><button id="mk-plus" type="button">+5 perc</button><button id="mk-endnow" type="button">🏁 Vége most</button></div>
        <div class="row"><button id="mk-undo" type="button">↶ Utolsó dobás visszavonása</button></div>
        <div class="row">Csapatnevek: <input type="text" id="mk-tn0" style="width:130px;font:inherit;padding:6px 8px;border-radius:10px;border:1px solid var(--line);background:rgba(0,0,0,.25);color:var(--ink)"><input type="text" id="mk-tn1" style="width:130px;font:inherit;padding:6px 8px;border-radius:10px;border:1px solid var(--line);background:rgba(0,0,0,.25);color:var(--ink)"></div>
        <div class="row"><button class="dan" id="mk-reset" type="button">⟲ Új játék</button><a href="mikulas.html${DEMO ? "?demo=1" : ""}" target="_blank" rel="noopener">Kivetítő oldal megnyitása ↗</a><button id="mk-copy" type="button">Link másolása</button></div>
        <div class="hint" id="mk-hint"></div>
      </div><datalist id="mk-names"></datalist>`;
    [0, 1].forEach(t => {
      $("#mk-roll" + t).onclick = () => doRoll(t, rnd6(), false);
      $("#mk-who" + t).addEventListener("keydown", ev => { if (ev.key === "Enter") doRoll(t, rnd6(), false); });
      $("#mk-tn" + t).addEventListener("change", ev => { const v = ev.target.value.trim().slice(0, 40) || TEAM[t].def; mutate(s => { s.names[t] = v; }); });
    });
    c.querySelectorAll(".mk-real button").forEach(b => b.onclick = () => doRoll(+b.dataset.t, +b.dataset.v, true));
    $("#mk-start").onclick = () => mutate(s => { if (s.phase === "lobby") s.phase = "play"; if (!s.timer.start) s.timer.start = Date.now(); }, "Indul a játék! 🎄");
    $("#mk-pause").onclick = () => mutate(s => { const T = s.timer; if (!T.start) return; if (T.paused) { T.pausedTotal = (T.pausedTotal || 0) + (Date.now() - T.paused); T.paused = 0; } else T.paused = Date.now(); });
    $("#mk-setmin").onclick = () => { const m = Math.max(1, Math.min(600, +$("#mk-min").value || 60)); mutate(s => { s.timer.dur = m * 60000; if (s.phase === "end") s.phase = "play"; }, "Játékidő: " + m + " perc"); };
    $("#mk-plus").onclick = () => mutate(s => { s.timer.dur += 300000; if (s.phase === "end") s.phase = "play"; }, "+5 perc");
    $("#mk-endnow").onclick = () => armed("#mk-endnow", "Biztos? Kattints újra", () => mutate(s => { s.phase = "end"; }));
    $("#mk-undo").onclick = () => { if (!S || !S.log.length) return; const e = S.log[S.log.length - 1]; armed("#mk-undo", `Visszavonod? (${e.n || "névtelen"}: ${e.r})`, () => mutate(s => { s.log.pop(); if (s.phase === "end") s.phase = "play"; }, "Visszavonva")); };
    $("#mk-reset").onclick = () => armed("#mk-reset", "Minden törlődik! Kattints újra", () => mutate(s => { const n = fresh(); n.names = s.names; n.timer.dur = s.timer.dur; Object.keys(s).forEach(k => delete s[k]); Object.assign(s, n); }, "Új játék előkészítve"));
    $("#mk-copy").onclick = () => { const u = new URL("mikulas.html", location.href).href; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast("Link a vágólapon: " + u, true)).catch(() => toast(u, true)); };
    ctrlBuilt = true;
  }
  function armed(sel, txt, fn) {
    const b = $(sel); if (b.classList.contains("sure")) { b.classList.remove("sure"); b.textContent = b.dataset.o; clearTimeout(b._h); fn(); return; }
    b.dataset.o = b.textContent; b.textContent = txt; b.classList.add("sure", "dan");
    b._h = setTimeout(() => { b.classList.remove("sure"); if (b.id !== "mk-reset") b.classList.remove("dan"); b.textContent = b.dataset.o; }, 4000);
  }
  function bonusFor(s) {
    // ráadás jár, ha a csapat utolsó dobása ráadás-mezőre érkezett, és azóta az a csapat nem dobott
    const R = replay(s.log).res.filter(r => !r.skip), out = [false, false];
    [0, 1].forEach(t => { for (let i = R.length - 1; i >= 0; i--) if (R[i].t === t) { out[t] = R[i].again; break; } });
    return out;
  }
  async function doRoll(t, v, real) {
    if (!S || rolling) return;
    const st = replay(S.log).st, o = outcome(S, st, Date.now());
    if (S.phase === "lobby") { toast("Előbb indítsd el a játékot (▶ Játék indítása)."); return; }
    if (o.done) { toast("A játék véget ért. Hosszabbíthatsz (+5 perc), vagy indíthatsz új játékot."); return; }
    const inp = $("#mk-who" + t), name = inp.value.trim().slice(0, 40), b = bonusFor(S)[t];
    if (!name && !b) { inp.focus(); toast("Írd be, ki kötötte le az időpontot (a toplistához)."); return; }
    rolling = true;
    const e = { id: uid(), t, r: v, n: name || (b ? "Ráadás" : ""), at: Date.now() };
    if (b) e.b = 1; if (real) e.real = 1;
    await mutate(s => { s.log.push(e); if (s.phase === "lobby") s.phase = "play"; if (!s.timer.start) s.timer.start = Date.now(); });
    if (!b) inp.value = "";
    rolling = false;
  }
  function renderCtrl() {
    if (!ctrlBuilt) buildCtrl();
    const st = replay(S.log).st, o = outcome(S, st, Date.now()), bon = bonusFor(S), T = S.timer;
    [0, 1].forEach(t => {
      $("#mk-cn" + t).textContent = S.names[t];
      const tn = $("#mk-tn" + t); if (document.activeElement !== tn) tn.value = S.names[t];
      $("#mk-bon" + t).classList.toggle("on", bon[t]);
      $("#mk-roll" + t).textContent = bon[t] ? "🎲 Ráadás dobás" : "🎲 Virtuális dobás";
      const dis = S.phase === "lobby" || o.done; $("#mk-roll" + t).disabled = dis;
      document.querySelectorAll(`.mk-real button[data-t="${t}"]`).forEach(b => b.disabled = dis);
    });
    $("#mk-start").disabled = S.phase !== "lobby";
    $("#mk-pause").disabled = !T.start || o.done; $("#mk-pause").textContent = T.paused ? "▶ Folytatás" : "⏸ Szünet";
    $("#mk-undo").disabled = !S.log.length;
    const mi = $("#mk-min"); if (document.activeElement !== mi) mi.value = Math.round(T.dur / 60000);
    const names = {}; S.log.forEach(e => { if (e.n && !e.b) names[e.n] = 1; });
    $("#mk-names").innerHTML = Object.keys(names).sort((a, b) => a.localeCompare(b, "hu")).map(n => `<option value="${esc(n)}">`).join("");
    $("#mk-hint").innerHTML = S.phase === "lobby" ? "A kivetítőn most a történet és a szabályok látszanak. Indításkor elindul az óra." :
      o.done ? "Vége a játéknak. A „+5 perc” vagy a visszavonás folytatja, az „Új játék” mindent töröl." :
      "Minden lekötött időpont után: név → <b>Virtuális dobás</b> (vagy Enter), illetve igazi kockánál a dobott szám. Elírás esetén: visszavonás.";
  }

  /* ---------- Indulás ---------- */
  function fonts() {
    const l = document.createElement("link"); l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600;700;800&family=Mountains+of+Christmas:wght@700&display=swap";
    document.head.appendChild(l);
  }
  async function start() {
    fonts(); build();
    if (ADMIN && !DEMO) {
      const gate = document.createElement("div"); gate.id = "mk-gate"; gate.className = "on";
      gate.innerHTML = `<div class="mk-ovc"><h2>Mikulás – vezérlő</h2><p id="mk-gt">Bejelentkezés ellenőrzése…</p></div>`;
      document.body.appendChild(gate);
      await new Promise(r => { (function w() { if (window.CSK && window.CSK.ready) r(); else setTimeout(w, 100); })(); });
      const C = await window.CSK.ready;
      if (!C || !C.isAdmin) {
        $("#mk-gt").textContent = C && C.user ? "Ehhez a vezérlőhöz admin jogosultság kell." : "Lépj be az admin Google-fiókoddal.";
        if (!(C && C.user)) { const b = document.createElement("button"); b.textContent = "Belépés Google-fiókkal"; b.onclick = () => C.signIn().then(() => location.reload()).catch(e => toast("A belépés nem sikerült: " + (e.code || e))); gate.querySelector(".mk-ovc").appendChild(b); }
        return;
      }
      gate.remove();
    }
    try { await connect(); } catch (e) { console.warn(e); toast("Nem sikerült csatlakozni: " + (e.message || e)); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

/* Telefonon a történet-ablak a fejléc alatt kezdődjön (ne takarja az időzítőt és a gombokat) */
(function () {
  function hh() { var h = document.querySelector(".mk-head"); if (h) document.documentElement.style.setProperty("--mk-hh", Math.round(h.getBoundingClientRect().bottom + 12) + "px"); }
  window.addEventListener("resize", hh); setTimeout(hh, 300); setTimeout(hh, 1500);
})();
