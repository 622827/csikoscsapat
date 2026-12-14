() => {
  const W = innerWidth, out = { doc: document.documentElement.scrollWidth - W, wide: [], overlap: [], clip: [] };
  const vis = e => { const s = getComputedStyle(e); if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const inScroller = e => { for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return true; } return false; };
  const sel = e => { let s = e.tagName.toLowerCase(); if (e.id) s += "#" + e.id; else if (e.className && typeof e.className === "string" && e.className.trim()) s += "." + e.className.trim().split(/\s+/).slice(0, 2).join("."); const t = (e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40); return s + (t ? ' "' + t + '"' : ""); };
  const all = [...document.querySelectorAll("body *")].filter(e => !e.closest("script,style,svg,canvas,#csk-lock,.toast,[hidden],noscript") && vis(e));
  const seen = new Set();
  all.forEach(e => { const r = e.getBoundingClientRect(); if (r.right > W + 2 && r.left < W - 1 && !inScroller(e)) { if (e.parentElement && seen.has(e.parentElement)) { seen.add(e); return; } seen.add(e); out.wide.push(sel(e) + " -> +" + Math.round(r.right - W) + "px"); } });
  const leaves = all.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).slice(0, 800);
  const R = leaves.map(e => { const rg = document.createRange(); rg.selectNodeContents(e); return { e, rs: [...rg.getClientRects()].filter(x => x.width > 1 && x.height > 1) }; });
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    let hit = false;
    for (const x of a.rs) { for (const y of b.rs) { const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 3 && h > 3) { hit = true; break; } } if (hit) break; }
    if (hit && out.overlap.length < 12) out.overlap.push(sel(a.e) + "  X  " + sel(b.e));
  }
  leaves.forEach(e => { const s = getComputedStyle(e); if (e.scrollWidth > e.clientWidth + 3 && /(hidden|clip)/.test(s.overflowX) && s.textOverflow !== "ellipsis" && out.clip.length < 8) out.clip.push(sel(e)); });
  out.wide = out.wide.slice(0, 12);
  return out;
}
