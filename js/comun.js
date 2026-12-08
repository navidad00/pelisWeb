/* =========================================================
   BUTACA · utilidades comunes a todas las páginas
   ========================================================= */
window.B = (() => {
  const CFG = window.CONFIG || {};
  const F = (window.PELICULAS || []).filter(f => f && f.id && Array.isArray(f.p) && f.p.length === 7);
  const by = Object.fromEntries(F.map(f => [f.id, f]));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch (e) { return d } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} }
  };
  const now = new Date();
  const TODAY = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  const [sy, sm, sd] = String(CFG.FECHA_INICIO || "2026-01-01").split("-").map(Number);
  const DI = Math.max(0, Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(sy, (sm || 1) - 1, sd || 1)) / 864e5));
  const NAME = CFG.NOMBRE || "Butaca";

  /* carteles provisionales y reales */
  const motifs = [
    '<svg viewBox="0 0 100 150" aria-hidden="true"><circle cx="50" cy="55" r="34" fill="none" stroke="#fff" stroke-width="2"/><circle cx="50" cy="55" r="20" fill="#fff" opacity=".35"/></svg>',
    '<svg viewBox="0 0 100 150" aria-hidden="true">' + Array.from({length: 7}, (_, i) => `<rect x="0" y="${18 + i * 12}" width="100" height="5" fill="#fff" opacity="${(.5 - i * .06).toFixed(2)}"/>`).join("") + '</svg>',
    '<svg viewBox="0 0 100 150" aria-hidden="true">' + Array.from({length: 12}, (_, i) => `<line x1="50" y1="40" x2="${(50 + 90 * Math.cos(i * Math.PI / 6)).toFixed(1)}" y2="${(40 + 90 * Math.sin(i * Math.PI / 6)).toFixed(1)}" stroke="#fff" stroke-width="2.5" opacity=".5"/>`).join("") + '</svg>',
    '<svg viewBox="0 0 100 150" aria-hidden="true"><path d="M-10 110 L60 -10 L80 -10 L10 110Z" fill="#fff" opacity=".3"/><path d="M30 160 L110 20 L120 40 L50 160Z" fill="#000" opacity=".25"/></svg>'
  ];
  let TM = ls.get("butaca-tmdb", {});
  const broken = new Set();
  const imgOf = f => { const t = TM[f.id]; if (t && !broken.has(t)) return t; if (f.img && !broken.has(f.img)) return f.img; return "" };
  const col = c => /^#[0-9a-f]{3,8}$/i.test(c || "") ? c : "#444";
  const poster = f => { const src = imgOf(f); return `<div class="poster" style="--a:${col(f.a)};--b:${col(f.b)}">${motifs[(f.m | 0) % 4]}<span class="py">${f.y}</span><span class="pt">${esc(f.t)}</span>${src ? `<img src="${esc(src)}" alt="Cartel de ${esc(f.t)}" loading="lazy">` : ""}</div>` };
  document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.closest(".poster")) { broken.add(t.getAttribute("src")); t.remove() } }, true);

  async function loadTMDB(onDone) {
    const key = String(CFG.TMDB_API_KEY || "").trim(); if (!key) return;
    let changed = false;
    for (const f of F) {
      if (TM[f.id]) continue;
      try {
        const r = await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(key)}&language=es-ES&query=${encodeURIComponent(f.o || f.t)}&year=${f.y}`);
        if (!r.ok) break;
        const j = await r.json(); const hit = (j.results || []).find(x => x.poster_path);
        if (hit && /^\/[\w.-]+$/.test(hit.poster_path)) { TM[f.id] = "https://image.tmdb.org/t/p/w500" + hit.poster_path; changed = true }
      } catch (e) { break }
    }
    if (changed) { ls.set("butaca-tmdb", TM); onDone && onDone() }
  }

  const stars = a => "★★★★★".slice(0, Math.round(a)) + "☆☆☆☆☆".slice(0, 5 - Math.round(a));
  const num = a => a.toFixed(1).replace(".", ",");
  const trailerUrl = f => /^https:\/\//.test(f.trailer || "") ? f.trailer : "https://www.youtube.com/results?search_query=" + encodeURIComponent(f.t + " " + f.y + " tráiler español");
  const fecha = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("es-ES", {day: "numeric", month: "short", year: "numeric"}) };

  document.querySelectorAll(".site-name").forEach(e => e.textContent = NAME);
  return {CFG, F, by, N: F.length, esc, norm, ls, TODAY, DI, NAME, poster, loadTMDB, stars, num, trailerUrl, fecha, hasTMDB: () => Object.keys(TM).length > 0};
})();
