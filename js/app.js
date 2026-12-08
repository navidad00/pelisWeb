/* =========================================================
   BUTACA · portada (juego, duelo, cartelera y fichas)
   ========================================================= */
{
const {F, by, N, esc, norm, ls, TODAY, DI, NAME, poster, loadTMDB, stars, num, trailerUrl} = window.B;
const C = window.Cuenta, $ = s => document.querySelector(s);
$("#count").textContent = `${N} ${N === 1 ? "película" : "películas"} en cartelera`;

/* ---------- votos con estrellas (necesitan cuenta) ---------- */
let TODAS = [], MIAS = {};
function avg(id) { let s = 0, n = 0; for (const v of TODAS) if (v.f === id && v.s >= 1 && v.s <= 5) { s += v.s; n++ } return {a: n ? s / n : 0, n} }
async function cargarVotos() {
  try { TODAS = (await C.todas()).filter(v => by[v.f] && Number.isInteger(v.s)); MIAS = await C.mias(); $("#conn").textContent = C.modo() === "supabase" ? "Votos compartidos con la comunidad" : "Modo prueba: datos guardados en este navegador" }
  catch (e) { $("#conn").textContent = "No se pudieron cargar los votos" }
  renderGrid(); renderDlg();
}

/* ---------- juego de las 7 pistas (sin cuenta) ---------- */
let G;
const newGame = (mode, id) => ({mode, id, shown: 1, tried: [], done: false, won: false});
const randomId = () => F[Math.floor(Math.random() * N)].id;
function loadDaily() { const s = ls.get("butaca-game", null); G = (s && s.day === TODAY && s.g && by[s.g.id]) ? s.g : newGame("daily", F[(DI * 7 + 2) % N].id) }
function save() { if (G.mode === "daily") ls.set("butaca-game", {day: TODAY, g: G}) }
function renderGame(fresh) {
  const f = by[G.id];
  $("#clues").innerHTML = f.p.map((c, i) => i < G.shown || G.done ? `<li class="${i === G.shown - 1 && fresh ? "new" : ""}">${esc(c)}</li>` : `<li class="lock">Pista ${i + 1} apagada</li>`).join("");
  $("#score").innerHTML = Array.from({length: 7}, (_, i) => { let c = ""; if (i < G.tried.length) c = "bad"; else if (G.won && i === G.tried.length) c = "win"; else if (i < G.shown) c = "used"; return `<i class="${c}"></i>` }).join("");
  $("#pts").textContent = G.done ? (G.won ? `Acertada con ${G.shown} ${G.shown === 1 ? "pista" : "pistas"}: ${8 - G.shown} puntos` : "Sin puntos esta vez") : `Pistas encendidas: ${G.shown} de 7 · ahora valdría ${8 - G.shown} puntos`;
  $("#tried").innerHTML = G.tried.map(id => `<span>${esc(by[id].t)}</span>`).join("");
  ["#guess", "#skip", "#give", "#gform .go"].forEach(s => $(s).disabled = G.done);
  $("#gend").innerHTML = G.done ? `<div class="reveal">${poster(f)}<div><div style="font-weight:700;font-size:18px">${G.won ? "¡Era" : "Era"} ${esc(f.t)} (${f.y})</div><div class="row" style="margin-top:12px"><button type="button" class="btn-gold" data-open="${f.id}">Ver ficha y votar</button>${G.mode === "daily" ? '<button type="button" class="btn-ghost" id="share">Compartir</button>' : '<button type="button" class="btn-ghost" id="again">Otra partida</button>'}</div></div></div><textarea class="sharebox" id="sbox" rows="3" readonly hidden></textarea>` : "";
}
const shareText = () => { const sq = Array.from({length: 7}, (_, i) => i < G.tried.length ? "🟥" : (G.won && i === G.tried.length ? "🟩" : "⬜")).join(""); return `${NAME} · Peli del día ${TODAY}\n${sq} ${G.won ? G.shown + "/7" : "X/7"}\n¿La adivinas tú?` };
const msg = t => $("#gmsg").textContent = t;
function next() { G.shown++; if (G.shown > 7) { G.shown = 7; G.done = true; msg("Se acabaron las pistas.") } save(); renderGame(true) }
function guess(id) {
  if (G.done) return;
  if (!id) { msg("Esa no está en la cartelera: elige una de las sugerencias."); return }
  if (G.tried.includes(id)) { msg("Esa ya la has probado."); return }
  if (id === G.id) { G.won = G.done = true; msg(G.shown === 1 ? "¡A la primera! Butaca de primera fila." : "¡Correcto!"); save(); renderGame(); return }
  G.tried.push(id); msg(`No es ${by[id].t}. Se enciende otra pista.`); next();
}
const findFilm = txt => { const n = norm(txt); if (!n) return null; const f = F.find(f => norm(f.t) === n || (f.alt || []).some(a => norm(a) === n)); return f ? f.id : null };
let sel = -1, opts = [];
function suggest() {
  const n = norm($("#guess").value), ul = $("#sug"); sel = -1;
  opts = n ? F.filter(f => norm(f.t + " " + (f.alt || []).join(" ")).includes(n) && !G.tried.includes(f.id)).slice(0, 6) : [];
  ul.hidden = !opts.length; ul.innerHTML = opts.map(f => `<li><button type="button" data-g="${f.id}">${esc(f.t)} <small>(${f.y})</small></button></li>`).join("");
}
$("#guess").addEventListener("input", suggest);
$("#guess").addEventListener("keydown", e => { if ($("#sug").hidden) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length; [...$("#sug").querySelectorAll("button")].forEach((b, i) => b.classList.toggle("on", i === sel)) } else if (e.key === "Escape") $("#sug").hidden = true });
$("#sug").addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (b) { $("#guess").value = ""; $("#sug").hidden = true; guess(b.dataset.g); $("#guess").focus() } });
$("#gform").addEventListener("submit", e => { e.preventDefault(); const v = $("#guess").value; const id = sel >= 0 && opts[sel] ? opts[sel].id : (findFilm(v) || (opts.length === 1 ? opts[0].id : null)); if (!id && !v.trim()) return; $("#guess").value = ""; $("#sug").hidden = true; guess(id) });
$("#skip").addEventListener("click", () => { if (G.shown < 7) { msg("Ahí va otra pista."); next() } });
$("#give").addEventListener("click", () => { G.done = true; G.won = false; msg("La próxima seguro que sí."); save(); renderGame() });
$("#gend").addEventListener("click", e => {
  if (e.target.id === "again") { G = newGame("free", randomId()); msg(""); renderGame() }
  if (e.target.id === "share") { const t = shareText(), box = $("#sbox"); box.value = t; box.hidden = false;
    try { navigator.clipboard.writeText(t).then(() => msg("Resultado copiado. ¡Pégalo en WhatsApp!"), () => msg("Copia el texto de abajo para compartirlo.")) } catch (_) { msg("Copia el texto de abajo para compartirlo.") } }
  const o = e.target.closest("[data-open]"); if (o) openFilm(o.dataset.open);
});
function setMode(m) { $("#mDaily").setAttribute("aria-pressed", m === "daily"); $("#mFree").setAttribute("aria-pressed", m === "free"); msg(""); if (m === "daily") loadDaily(); else G = newGame("free", randomId()); renderGame() }
$("#mDaily").addEventListener("click", () => setMode("daily")); $("#mFree").addEventListener("click", () => setMode("free"));
document.addEventListener("click", e => { if (!e.target.closest(".gform")) $("#sug").hidden = true });

/* ---------- duelo del día (sin cuenta) ---------- */
const dA = F[(DI * 3) % N]; let dB = F[(DI * 3 + 5 + DI % 4) % N]; if (dB.id === dA.id) dB = F[(DI * 3 + 1) % N];
let DC = {}, miDuelo = (ls.get("butaca-mi-duelo", {}) || {})[TODAY] || null;
function renderDuel() {
  const ca = DC[dA.id] || 0, cb = DC[dB.id] || 0, tot = ca + cb;
  $("#duel").innerHTML = [[dA, ca, "Entrada A"], null, [dB, cb, "Entrada B"]].map(x => { if (!x) return '<div class="vs" aria-hidden="true">VS</div>'; const [f, c, k] = x, p = tot ? Math.round(c * 100 / tot) : 0;
    return `<button class="ticket ${miDuelo === f.id ? "mine" : ""}" data-v="${f.id}" aria-pressed="${miDuelo === f.id}">${poster(f)}<span class="perf" aria-hidden="true"></span><div class="info"><div class="kicker">${k} · ${f.y}</div><h3>${esc(f.t)}</h3><div class="meta">${esc(f.d)}</div>${miDuelo ? `<div class="bar"><b style="width:${p}%"></b></div><div class="pct">${p}% · ${c} ${c === 1 ? "voto" : "votos"}</div>` : '<div class="vote">Votar por esta</div>'}</div></button>` }).join("");
  $("#dnote").textContent = miDuelo ? `Has votado por ${by[miDuelo].t}. Total: ${tot} ${tot === 1 ? "voto" : "votos"}. No hace falta cuenta.` : "Vota para ver el resultado. No hace falta cuenta.";
}
async function cargarDuelo() { try { DC = await C.duelo(TODAY) } catch (e) {} renderDuel() }
$("#duel").addEventListener("click", async e => { const b = e.target.closest("[data-v]"); if (!b) return; const f = b.dataset.v; if (f === miDuelo) return;
  if (miDuelo) DC[miDuelo] = Math.max(0, (DC[miDuelo] || 1) - 1); DC[f] = (DC[f] || 0) + 1; miDuelo = f;
  const all = ls.get("butaca-mi-duelo", {}); ls.set("butaca-mi-duelo", {[TODAY]: f, ...Object.fromEntries(Object.entries(all).filter(([k]) => k !== TODAY).slice(-30))});
  renderDuel();
  try { await C.votarDuelo(TODAY, f); DC = await C.duelo(TODAY); renderDuel() } catch (err) { $("#dnote").textContent = "No se pudo guardar tu voto. Inténtalo de nuevo." } });

/* ---------- cartelera ---------- */
function renderGrid() {
  const q = norm($("#q").value), s = $("#sort").value;
  const L = F.filter(f => !q || norm([f.t, (f.alt || []).join(" "), f.d, f.c, f.g].join(" ")).includes(q));
  L.sort((x, y) => s === "new" ? y.y - x.y : s === "old" ? x.y - y.y : s === "az" ? x.t.localeCompare(y.t, "es") : (avg(y.id).a - avg(x.id).a) || (avg(y.id).n - avg(x.id).n) || x.t.localeCompare(y.t, "es"));
  $("#grid").innerHTML = L.length ? L.map(f => { const v = avg(f.id), me = MIAS[f.id]; return `<button class="card" data-open="${f.id}">${poster(f)}${me ? `<span class="mybadge">Tu nota ${me.s}★</span>` : ""}<span class="t">${esc(f.t)}</span><span class="m">${f.y} · ${v.n ? `<span class="stars">${stars(v.a)}</span> ${num(v.a)} (${v.n})` : "Sin votos aún"}</span></button>` }).join("") : '<div class="empty">No hay ninguna película que coincida con tu búsqueda.</div>';
}
$("#q").addEventListener("input", renderGrid); $("#sort").addEventListener("change", renderGrid);
$("#grid").addEventListener("click", e => { const b = e.target.closest("[data-open]"); if (b) openFilm(b.dataset.open) });

/* ---------- ficha de película ---------- */
let cur = null;
function renderDlg() {
  const f = by[cur]; if (!f) return; const v = avg(f.id), u = C.user(), me = (MIAS[f.id] || {}).s || 0;
  const voto = u
    ? `<div style="font-weight:700">Tu voto</div><div class="rate" role="group" aria-label="Tu voto">${[1, 2, 3, 4, 5].map(n => `<button data-r="${n}" class="${n <= me ? "on" : ""}" aria-label="${n} ${n === 1 ? "estrella" : "estrellas"}" aria-pressed="${n === me}">★</button>`).join("")}</div>
       <div class="note" id="rnote">${me ? `Le has dado ${me} ${me === 1 ? "estrella" : "estrellas"}. Está en <a href="mis-peliculas.html">Mis películas</a>.` : "Toca una estrella para votar."}</div>`
    : `<div class="needlogin"><div><b>¿Qué nota le das?</b><br><span class="note">Para votar películas necesitas una cuenta. Así tus votos quedan guardados en Mis películas.</span></div><button type="button" class="btn-gold" data-login>Entrar para votar</button></div>`;
  $("#dbody").innerHTML = `${poster(f)}<div><h3 id="dTitle">${esc(f.t)}</h3><div class="sub">${f.y} · ${esc(f.g)}</div>
  <dl><dt>Dirección</dt><dd>${esc(f.d)}</dd><dt>Reparto</dt><dd>${esc(f.c)}</dd><dt>Comunidad</dt><dd>${v.n ? `<span class="stars">${stars(v.a)}</span> ${num(v.a)} de 5 · ${v.n} ${v.n === 1 ? "voto" : "votos"}` : "Todavía nadie ha votado"}</dd></dl>
  <p class="sum">${esc(f.s)}</p>${voto}
  <a class="yt" href="${esc(trailerUrl(f))}" target="_blank" rel="noopener">▶ Ver tráiler</a></div>`;
}
function openFilm(id) { if (!by[id]) return; cur = id; renderDlg(); const d = $("#dlg"); if (!d.open) { try { d.showModal() } catch (_) { d.setAttribute("open", "") } } if (location.hash !== "#peli-" + id) history.replaceState(null, "", "#peli-" + id) }
$("#dx").addEventListener("click", () => $("#dlg").close());
$("#dlg").addEventListener("click", e => { if (e.target === $("#dlg")) $("#dlg").close() });
$("#dlg").addEventListener("close", () => { cur = null; if (location.hash.startsWith("#peli-")) history.replaceState(null, "", "#peliculas") });
$("#dbody").addEventListener("click", async e => {
  if (e.target.closest("[data-login]")) { const keep = cur; $("#dlg").close(); const u = await C.abrirLogin("Para votar películas necesitas una cuenta. El juego y el duelo son libres."); if (u && keep) openFilm(keep); return }
  const b = e.target.closest("[data-r]"); if (!b || !cur || !C.user()) return;
  const n = Number(b.dataset.r), f = cur, old = MIAS[f];
  MIAS[f] = {s: n, at: new Date().toISOString()};
  TODAS = TODAS.filter(v => !(v.u === C.user().id && v.f === f)).concat({u: C.user().id, f, s: n});
  renderDlg(); renderGrid();
  try { await C.votar(f, n) } catch (err) { if (old) MIAS[f] = old; else delete MIAS[f]; renderDlg(); renderGrid(); const r = $("#rnote"); if (r) r.textContent = "No se pudo guardar tu voto. Inténtalo de nuevo." }
});
window.addEventListener("hashchange", () => { const m = location.hash.match(/^#peli-([a-z0-9]+)$/); if (m) openFilm(m[1]) });

/* ---------- arranque ---------- */
function renderAll() { renderGame(); renderDuel(); renderGrid(); if (cur) renderDlg() }
if (!N) document.body.insertAdjacentHTML("afterbegin", '<p style="padding:20px;background:#a10f26;color:#fff">No hay películas: revisa js/peliculas.js</p>');
else {
  loadDaily(); renderAll();
  { const m = location.hash.match(/^#peli-([a-z0-9]+)$/); if (m) openFilm(m[1]) }
  loadTMDB(() => { renderAll(); $("#postnote").textContent = "Carteles e información de películas: TMDB. Resúmenes y pistas de elaboración propia." });
  C.ready.then(() => { cargarVotos(); cargarDuelo() });
  C.onChange(() => cargarVotos());
}
}
