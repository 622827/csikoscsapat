/* Különbözetszámoló – motor
   Az OVB vezetői jutaléklistából (xlsx) épít számolható modellt, és a táblázat SAJÁT képleteivel számol
   (HyperFormula), így minden termék pontosan úgy számol, mint az Excelben.
   A függőségeket (SheetJS, HyperFormula, sha512, AES-CBC) a hívó adja át, így böngészőben és Node-ban is fut. */

const td = new TextDecoder();
const LIST_SHEET = "Jutaléklista";

/* ---------- 1. Jelszóval védett Office-fájl visszafejtése (ECMA-376 „agile” titkosítás) ---------- */
export function isEncrypted(u8) {
  return u8.length > 8 && u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0;
}
export function decryptOffice(u8, password, { CFB, sha512, cbc }) {
  const cfb = CFB.read(u8, { type: "array" });
  const get = n => { const e = CFB.find(cfb, n); if (!e) throw new Error("Ez nem jelszóval védett Office-fájl."); return new Uint8Array(e.content); };
  const info = get("EncryptionInfo"), pkg = get("EncryptedPackage");
  const vMaj = info[0] | (info[1] << 8), vMin = info[2] | (info[3] << 8);
  if (!(vMaj === 4 && vMin === 4)) throw new Error("Ezt a titkosítási módot nem ismerem (" + vMaj + "." + vMin + "). Mentsd el az Excelt jelszó nélkül, és azt töltsd fel.");
  const xml = td.decode(info.subarray(8));
  const attr = (tag, a) => { const m = new RegExp("<(?:\\w+:)?" + tag + "\\b[^>]*\\b" + a + "=\"([^\"]*)\"").exec(xml); return m ? m[1] : null; };
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const kdSalt = b64(attr("keyData", "saltValue")), blockSize = +attr("keyData", "blockSize"), keyBits = +attr("keyData", "keyBits");
  const ekSalt = b64(attr("encryptedKey", "saltValue")), spin = +attr("encryptedKey", "spinCount"), ekBits = +attr("encryptedKey", "keyBits");
  const ekVal = b64(attr("encryptedKey", "encryptedKeyValue"));
  if (!/SHA512/i.test(attr("encryptedKey", "hashAlgorithm") || "")) throw new Error("Nem támogatott titkosítás (nem SHA-512).");
  const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
  const le32 = i => new Uint8Array([i & 255, (i >>> 8) & 255, (i >>> 16) & 255, (i >>> 24) & 255]);
  const pw = new Uint8Array(password.length * 2); for (let i = 0; i < password.length; i++) { const c = password.charCodeAt(i); pw[2 * i] = c & 255; pw[2 * i + 1] = c >> 8; }
  let h = sha512(cat(ekSalt, pw));
  const buf = new Uint8Array(4 + 64);
  for (let i = 0; i < spin; i++) { buf.set(le32(i), 0); buf.set(h, 4); h = sha512(buf); }
  const fit = (x, n) => { if (x.length >= n) return x.slice(0, n); const o = new Uint8Array(n).fill(0x36); o.set(x); return o; };
  const blk = new Uint8Array([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6]);
  const kek = fit(sha512(cat(h, blk)), ekBits / 8);
  const secret = cbc(kek, fit(ekSalt, 16), { disablePadding: true }).decrypt(ekVal).slice(0, keyBits / 8);
  const size = Number(new DataView(pkg.buffer, pkg.byteOffset, 8).getBigUint64(0, true));
  const out = new Uint8Array(Math.ceil((pkg.length - 8) / 16) * 16);
  for (let off = 8, seg = 0; off < pkg.length; off += 4096, seg++) {
    let part = pkg.subarray(off, Math.min(off + 4096, pkg.length));
    if (part.length % 16) { const p = new Uint8Array(Math.ceil(part.length / 16) * 16); p.set(part); part = p; }
    const iv = fit(sha512(cat(kdSalt, le32(seg))), blockSize);
    out.set(cbc(secret, iv, { disablePadding: true }).decrypt(part), off - 8);
  }
  const res = out.slice(0, size);
  if (!(res[0] === 0x50 && res[1] === 0x4b)) throw new Error("Hibás jelszó.");
  return res;
}

/* ---------- 2. Modell építése az xlsx-ből ---------- */
// Excel-képlet → HyperFormula: TRUE/FALSE függvényként, magyar tizedes szöveg ("0,00") számként
function fixF(f) {
  return f.split(/("(?:[^"]|"")*")/).map((p, i) => {
    if (i % 2) return /^"-?\d+(,\d+)?"$/.test(p) ? p.slice(1, -1).replace(",", ".") : p;
    return p.replace(/(^|[^A-Za-z0-9_.!$'])(TRUE|FALSE)(?![A-Za-z0-9_(])/g, "$1$2()");
  }).join("");
}
const colNum = s => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
const colStr = n => { let s = ""; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; };
const addr = (r, c) => colStr(c) + (r + 1);
function parseRef(ref) {   // "Munka1!$A$2:$A$14" → {sheet, r1,c1,r2,c2}
  const m = /^(?:'?((?:[^'!]|'')+)'?!)?\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/i.exec(ref.trim());
  if (!m) return null;
  const r1 = +m[3] - 1, c1 = colNum(m[2]);
  return { sheet: m[1] ? m[1].replace(/''/g, "'") : null, r1, c1, r2: m[5] ? +m[5] - 1 : r1, c2: m[4] ? colNum(m[4]) : c1 };
}
function expandSqref(sq) {   // "A81:A82 A84:B84" → ["A81","A82","A84","B84"]
  const out = [];
  for (const part of sq.trim().split(/\s+/)) { const p = parseRef(part); if (!p) continue;
    for (let r = p.r1; r <= p.r2; r++) for (let c = p.c1; c <= p.c2; c++) out.push(addr(r, c)); }
  return out;
}

export function buildModel(u8, { XLSX }) {
  const wb = XLSX.read(u8, { type: "array", cellFormula: true, cellStyles: true, bookFiles: true });
  if (!wb.Sheets[LIST_SHEET]) throw new Error("Nem találom a „" + LIST_SHEET + "” lapot – biztosan a vezetői jutaléklistát töltötted fel?");
  // a) lapok HyperFormula-bemenetként (érték vagy képlet)
  const sheets = {};
  for (const n of wb.SheetNames) {
    const s = wb.Sheets[n], a = [];
    for (const k in s) { if (k[0] === "!") continue; const cell = s[k]; let v;
      if (cell.f) v = "=" + fixF(cell.f); else if (cell.t === "e" || cell.t === "z") continue; else v = cell.v;
      if (v === undefined || v === null || v === "") continue;
      const c = XLSX.utils.decode_cell(k); (a[c.r] || (a[c.r] = []))[c.c] = v instanceof Date ? v.toISOString().slice(0, 10) : v; }
    for (let i = 0; i < a.length; i++) if (!a[i]) a[i] = [];
    sheets[n] = a;
  }
  const names = (wb.Workbook && wb.Workbook.Names || []).filter(x => !/^_xlnm/.test(x.Name) && !/#REF/.test(x.Ref)).map(x => ({ name: x.Name, ref: x.Ref, scope: x.Sheet == null ? null : wb.SheetNames[x.Sheet] }));
  // b) lenyíló listák (sima és x14 kiterjesztésű érvényesítések) a Jutaléklista lapon
  const ws = wb.Sheets[LIST_SHEET];
  const idx = wb.SheetNames.indexOf(LIST_SHEET);
  const path = (wb.Directory && wb.Directory.sheets && wb.Directory.sheets[idx] || "/xl/worksheets/sheet" + (idx + 1) + ".xml").replace(/^\//, "");
  const fe = wb.files && (wb.files[path] || wb.files["/" + path]);
  const xml = fe ? (typeof fe.content === "string" ? fe.content : td.decode(new Uint8Array(fe.content))) : "";
  const lists = {};
  const valOf = (sh, r, c) => { const s = wb.Sheets[sh]; const x = s && s[addr(r, c)]; return x ? (x.w != null && x.t !== "n" ? x.w : x.v) : null; };
  const resolveList = f => {
    f = String(f || "").trim().replace(/^=/, "");
    if (/^".*"$/.test(f)) return f.slice(1, -1).split(",").map(s => s.trim()).filter(Boolean);
    const nm = names.find(n => n.name.toLowerCase() === f.toLowerCase());
    const p = parseRef(nm ? nm.ref : f); if (!p) return [];
    const sh = p.sheet || LIST_SHEET, out = [];
    for (let r = p.r1; r <= p.r2; r++) for (let c = p.c1; c <= p.c2; c++) { const v = valOf(sh, r, c); if (v != null && String(v).trim() !== "") out.push(v); }
    return out;
  };
  const dec = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  for (const m of xml.matchAll(/<dataValidation\b([^>]*)>([\s\S]*?)<\/dataValidation>/g)) {
    if (!/type="list"/.test(m[1])) continue; const sq = /sqref="([^"]*)"/.exec(m[1]); const f = /<formula1>([\s\S]*?)<\/formula1>/.exec(m[2]);
    if (sq && f) { const opts = resolveList(dec(f[1])); for (const a of expandSqref(sq[1])) lists[a] = opts; }
  }
  for (const m of xml.matchAll(/<x14:dataValidation\b([^>]*)>([\s\S]*?)<\/x14:dataValidation>/g)) {
    if (/type="(?!list)/.test(m[1])) continue; const f = /<xm:f>([\s\S]*?)<\/xm:f>/.exec(m[2]); const sq = /<xm:sqref>([\s\S]*?)<\/xm:sqref>/.exec(m[2]);
    if (sq && f) { const opts = resolveList(dec(f[1])); for (const a of expandSqref(sq[1])) lists[a] = opts; }
  }
  // c) szintek
  const levels = { munkatars: (lists.I6 || []).map(String), vezeto: (lists.I7 || []).map(String),
                   defMunkatars: String(valOf(LIST_SHEET, 5, 8) || ""), defVezeto: String(valOf(LIST_SHEET, 6, 8) || "") };
  if (!levels.munkatars.length || !levels.vezeto.length) throw new Error("Nem találom a munkatársi / vezetői szint listáját (I6, I7).");
  // d) terméklista
  const R = XLSX.utils.decode_range(ws["!ref"]);
  const txt = (r, c) => { const x = ws[addr(r, c)]; return x && x.v != null ? String(x.v).trim() : ""; };
  const isF = (r, c) => { const x = ws[addr(r, c)]; return !!(x && x.f); };
  const C = { A: 0, B: 1, C: 2, D: 3, E: 4, I: 8, K: 10, L: 11, M: 12, N: 13, P: 15, S: 18, T: 19 };
  const isPartner = r => {
    const x = ws[addr(r, 0)]; if (!x || x.t !== "s" || isF(r, C.S) || txt(r, C.C)) return false;
    const s = x.s; if (!s || s.patternType !== "solid") return false;
    const rgb = String(s.fgColor && s.fgColor.rgb || "").toUpperCase();
    if (/FFFF99$|FFC000$/.test(rgb)) return false;
    const t = txt(r, 0); return !/^Kód|TERMÉKCSOPORT/i.test(t);
  };
  const products = []; let partner = "", lastProd = null;
  const stopA = t => !t || /^Kód|TERMÉKCSOPORT/i.test(t);
  const lbl = (r, c) => { const x = ws[addr(r, c)]; return x && !x.f && x.t === "s" && /[a-záéíóöőúüű]/i.test(x.v) ? String(x.v).trim() : ""; };
  for (let r = 7; r <= R.e.r; r++) {
    if (isPartner(r)) { const t = txt(r, 0).replace(/\s+/g, " "); if (!/BANKI TERMÉKEK|PARTNEREINK/i.test(t)) partner = t; lastProd = null; continue; }
    if (!isF(r, C.S)) continue;
    const code = txt(r, C.C);
    if (!code) {   // a fenti termék 2., 3. éves sora
      if (lastProd && r - lastProd.lines[lastProd.lines.length - 1].row <= 3) {
        const l = lbl(r - 1, C.S) || lbl(r - 1, C.P) || lbl(r - 1, C.E) || lbl(r, C.A) || "További jutalék";
        lastProd.lines.push({ row: r, label: l.replace(/szerzési jutalék/i, "").trim() || l });
      }
      continue;
    }
    let a = txt(r, 0); const inputA = !!lists[addr(r, 0)];
    let name = a;
    const qual = /^(Tartam|Min|Minin|Minimál|\d)/i.test(a);
    if (!a || inputA || qual) {   // a név a fenti címsorban van
      let top = null, topRow = -1;
      for (let k = r - 1; k >= Math.max(7, r - 6); k--) { const t = txt(k, 0); if (stopA(t) || txt(k, C.C) || isPartner(k)) break; if (!lists[addr(k, 0)]) { top = t; topRow = k; } }
      // ha a „cím” csak a lenyíló lista felirata (pl. „Hitelkeret nagysága”), vagy nincs cím: a legközelebbi kód nélküli fejléc
      if (inputA && (!top || topRow === r - 1 && r - 2 >= 0 && txt(r - 2, C.C))) {
        if (top && lastProd && lastProd.row === r - 2) top = lastProd.base;   // közvetlenül egy másik termék alatt: annak a változata
        else { top = null; for (let k = r - 1; k >= Math.max(7, r - 8); k--) { const t = txt(k, 0); if (isPartner(k) || /TERMÉKCSOPORT/i.test(t)) break; if (t && !txt(k, C.C) && !lists[addr(k, 0)] && !/^Kód/i.test(t)) { top = t; break; } } }
        if (!top && lastProd) top = lastProd.base;
      }
      if (top) name = top;
    }
    const base = name;
    name = (name || code).replace(/\s+/g, " ").trim();
    const lbl1 = txt(r - 1, C.S);
    const p = { id: code + "@" + (r + 1), code, row: r, partner: partner || "Egyéb", name, base,
                lines: [{ row: r, label: /éves/i.test(lbl1) ? lbl1.replace(/szerzési jutalék/i, "").trim() : "" }],
                storno: txt(r, C.K) === "ü" };
    products.push(p); lastProd = p;
  }
  // e) bemenetek a képletek visszakövetésével (csak ahol a táblázat tényleg kéri)
  const fOf = (r, c) => { const x = ws[addr(r, c)]; return x && x.f ? x.f : null; };
  const refsIn = f => {
    const out = [];
    for (const m of f.replace(/"(?:[^"]|"")*"/g, "").matchAll(/((?:'[^']+'|[A-Za-zÀ-ž0-9_]+)!)?\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?/g)) {
      const sh = m[1] ? m[1].slice(0, -1).replace(/^'|'$/g, "") : null;
      if (sh && sh !== LIST_SHEET) continue;
      if (m[4]) continue;   // tartományok (keresőtáblák) nem bemenetek
      out.push([+m[3] - 1, colNum(m[2])]);
    }
    return out;
  };
  for (const p of products) {
    const seen = new Set(), inputs = [], stack = [];
    for (const ln of p.lines) for (const c of [C.M, C.N, C.P, C.S, C.T]) if (fOf(ln.row, c)) stack.push([ln.row, c]);
    while (stack.length) {
      const [r, c] = stack.pop(), k = addr(r, c); if (seen.has(k)) continue; seen.add(k);
      if (k === "I6" || k === "I7") continue;
      const f = fOf(r, c);
      if (f) { for (const x of refsIn(f)) stack.push(x); continue; }
      if (lists[k]) { const cur = ws[k] ? ws[k].v : null; inputs.push({ cell: k, type: "list", options: lists[k], def: cur != null && lists[k].some(o => String(o) === String(cur)) ? cur : lists[k][0] }); }
      else if (c === C.I) inputs.push({ cell: k, type: "num" });
    }
    const dijs = inputs.filter(i => i.type === "num").sort((a, b) => (a.cell === addr(p.row, C.I) ? -1 : b.cell === addr(p.row, C.I) ? 1 : a.cell.localeCompare(b.cell))), chs = inputs.filter(i => i.type === "list");
    const pct = /E\d+%/.test(fOf(p.row, C.N) || "") || /E\d+%/.test(fOf(p.row, C.P) || "");
    p.dijs = dijs.map((d, i) => { const rw = +/\d+/.exec(d.cell)[0] - 1; return { cell: d.cell, label: i === 0 ? (pct ? "Éves díj (Ft)" : "Alap (darab / összeg)") : (lbl(rw, C.A) || "További alap") }; });
    // segítő szöveg: a termék fölötti I oszlopos megjegyzés (pl. „Minimáldíj: 180.000 Ft/év”)
    for (let k = p.row - 1; k >= Math.max(8, p.row - 3); k--) { const t = txt(k, C.I); if (t && isNaN(+t) && !lists[addr(k, C.I)]) { p.hint = t; break; } if (txt(k, C.C)) break; }
    p.choices = chs.map(i => {
      const [, col, rw] = /([A-Z]+)(\d+)/.exec(i.cell); const above = txt(+rw - 2, colNum(col)); const os = i.options.map(o => String(o).trim());
      const yearish = os.some(o => /^(19|20)\d\d\+?$|^\d{4}-ig$/.test(o)), tartam = os.every(o => /^\d+(\s*-\s*\d+|\+)?$/.test(o));
      const label = yearish ? "Építés éve" : above && above.length <= 30 && isNaN(+above) && !/^Info/i.test(above) ? above.replace(/:$/, "") : tartam ? "Tartam (év)" : "Változat";
      return { cell: i.cell, label, options: i.options, def: i.def };
    });
  }
  for (const p of products) if (p.hint && p.choices.some(c => c.cell === addr(p.row, 0))) p.name += " – " + p.hint.replace(/:$/, "");
  // f) azonos nevek megkülönböztetése a kóddal
  const cnt = {}; for (const p of products) { const k = p.partner + "|" + p.name; cnt[k] = (cnt[k] || 0) + 1; }
  for (const p of products) if (cnt[p.partner + "|" + p.name] > 1) p.name += " (" + p.code + ")";
  const head = txt(0, 0); const ver = (/^(\d{4}\/\d{2})[^\n]*?(érvényes[^\s]*\s+[\d.]+-tól|érvényes\s+[\d.]+-től)?/.exec(head) || []);
  return { v: 1, meta: { title: head.split(/\s{2,}/)[0] || "Jutaléklista", ver: ver[1] || "", built: new Date().toISOString() },
           sheets, names, levels, products: products.map(({ row, base, ...p }) => ({ ...p, lines: p.lines.map(l => ({ row: l.row, label: l.label })) })) };
}

/* ---------- 3. Számolás a táblázat képleteivel ---------- */
export function createCalc(model, HyperFormula) {
  const hf = HyperFormula.buildFromSheets(model.sheets, { licenseKey: "gpl-v3", useArrayArithmetic: false, smartRounding: false });
  for (const n of model.names) {
    try { hf.addNamedExpression(n.name, "=" + n.ref, n.scope != null ? hf.getSheetId(n.scope) : undefined); } catch (e) { /* érvénytelen / nem használt név */ }
  }
  const sid = hf.getSheetId(LIST_SHEET);
  const at = a => { const m = /([A-Z]+)(\d+)/.exec(a); return { sheet: sid, row: +m[2] - 1, col: colNum(m[1]) }; };
  const num = v => (typeof v === "number" && isFinite(v) ? v : 0);
  const get = (r, c) => num(hf.getCellValue({ sheet: sid, row: r, col: c }));
  const set = (a, v) => hf.setCellContents(at(a), [[v]]);
  const byId = Object.fromEntries(model.products.map(p => [p.id, p]));
  /* items: [{ id, dijs: [szám, …], choices: {cell: value} }], szintek: { munkatars, vezeto }, storno: 0 | 10 | 15 (%) */
  function calc(items, szintek, storno) {
    const st = Math.max(0, Math.min(100, +storno || 0)) / 100;
    set("I6", szintek.munkatars); set("I7", szintek.vezeto);
    const rows = [];
    for (const it of items) {
      const p = byId[it.id]; if (!p) continue;
      hf.batch(() => {
        for (const ch of p.choices) { const want = it.choices && it.choices[ch.cell]; const o = ch.options.find(x => String(x) === String(want)); set(ch.cell, o != null ? o : ch.def); }
        p.dijs.forEach((d, i) => set(d.cell, +((it.dijs || [])[i]) || 0));
      });
      const lines = p.lines.map(l => ({ label: l.label, egyseg: get(l.row, 12), jutalek: get(l.row, 15), kulonbozet: get(l.row, 18), teljes: get(l.row, 19),
                                        szorzoM: get(l.row, 14), szorzoV: get(l.row, 16) }));
      const k = p.storno ? 1 - st : 1;
      rows.push({ id: p.id, p, lines, egyseg: lines[0].egyseg, jutalek: lines.reduce((s, l) => s + l.jutalek, 0), kulonbozet: lines.reduce((s, l) => s + l.kulonbozet, 0),
                  jutalekKifiz: lines.reduce((s, l) => s + l.jutalek, 0) * k, kulonbozetKifiz: lines.reduce((s, l) => s + l.kulonbozet, 0) * k, stornoPct: p.storno ? st * 100 : 0 });
      hf.batch(() => { for (const d of p.dijs) set(d.cell, 0); for (const ch of p.choices) set(ch.cell, ch.def); });
    }
    return rows;
  }
  return { products: model.products, levels: model.levels, meta: model.meta, calc };
}

/* ---------- 4. Titkosítás (AES-GCM, PBKDF2) és tömörítés ---------- */
const subtle = () => globalThis.crypto.subtle;
const b64e = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function gz(u8, de) { const cs = de ? new DecompressionStream("gzip") : new CompressionStream("gzip"); return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer()); }
export async function deriveKey(password, saltB64) {
  const base = await subtle().importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "PBKDF2", salt: b64d(saltB64), iterations: 250000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}
export const exportKey = async k => b64e(new Uint8Array(await subtle().exportKey("raw", k)));
export const importKey = async s => subtle().importKey("raw", b64d(s), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
export async function seal(obj, key) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const data = await gz(new TextEncoder().encode(JSON.stringify(obj)));
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key, data));
  return { iv: b64e(iv), ct: b64e(ct) };
}
export async function open(box, key) {
  const pt = new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: b64d(box.iv) }, key, b64d(box.ct)));
  return JSON.parse(new TextDecoder().decode(await gz(pt, true)));
}
export const newSalt = () => b64e(globalThis.crypto.getRandomValues(new Uint8Array(16)));
