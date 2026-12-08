/* =========================================================
   BUTACA · página "Mis películas"
   ========================================================= */
{
const {F, by, N, esc, poster, loadTMDB, num, fecha} = window.B;
const C = window.Cuenta, $ = s => document.querySelector(s);
let MIAS = {}, orden = "recientes";

async function cargar() {
  const u = C.user();
  $("#conn").textContent = C.modo() === "supabase" ? "Tu lista se guarda en tu cuenta" : "Modo prueba: datos guardados en este navegador";
  if (!u) { MIAS = {}; render(); return }
  try { MIAS = await C.mias() } catch (e) { $("#perfil").innerHTML = '<div class="empty">No se pudo cargar tu lista. Recarga la página.</div>'; return }
  render();
}

function render() {
  const u = C.user();
  if (!u) {
    $("#saludo").textContent = "Tu lista personal de películas votadas.";
    $("#perfil").innerHTML = `<div class="gate"><div class="gate-seat" aria-hidden="true"><svg viewBox="0 0 120 90"><rect x="16" y="10" width="88" height="52" rx="12" fill="#a10f26"/><rect x="6" y="36" width="20" height="44" rx="6" fill="#7d0b1e"/><rect x="94" y="36" width="20" height="44" rx="6" fill="#7d0b1e"/><rect x="22" y="52" width="76" height="22" rx="7" fill="#c4193a"/><text x="60" y="42" text-anchor="middle" font-family="Bebas Neue, Impact" font-size="22" textLength="74" lengthAdjust="spacingAndGlyphs" fill="#ffcf5a">RESERVADA</text></svg></div>
      <div><h2>Tu butaca está reservada</h2><p class="lead">Entra o crea una cuenta gratis para votar películas y verlas todas aquí. El juego y el duelo diario los puedes seguir usando sin cuenta.</p>
      <div class="row" style="margin-top:24px"><button class="btn-gold" type="button" data-go="entrar">Entrar</button><button class="btn-ghost" type="button" data-go="crear">Crear cuenta</button></div></div></div>`;
    $("#pendientes").hidden = true; return;
  }
  $("#saludo").textContent = `Hola, ${u.nombre}. Estas son las películas que has votado.`;
  const ids = Object.keys(MIAS).filter(id => by[id]);
  const n = ids.length, media = n ? ids.reduce((s, id) => s + MIAS[id].s, 0) / n : 0;
  const fav = ids.slice().sort((a, b) => MIAS[b].s - MIAS[a].s || String(MIAS[b].at).localeCompare(String(MIAS[a].at)))[0];
  ids.sort((a, b) => orden === "mejor" ? MIAS[b].s - MIAS[a].s || by[a].t.localeCompare(by[b].t, "es")
    : orden === "peor" ? MIAS[a].s - MIAS[b].s || by[a].t.localeCompare(by[b].t, "es")
    : orden === "anio" ? by[b].y - by[a].y
    : String(MIAS[b].at || "").localeCompare(String(MIAS[a].at || "")));
  $("#perfil").innerHTML = `
    <div class="stats">
      <div class="stat"><b>${n}</b><span>de ${N} películas votadas</span><div class="bar"><b style="width:${N ? Math.round(n * 100 / N) : 0}%"></b></div></div>
      <div class="stat"><b>${n ? num(media) : "–"}</b><span>tu nota media</span></div>
      <div class="stat"><b class="fav">${fav ? esc(by[fav].t) : "–"}</b><span>${fav ? `tu favorita · ${MIAS[fav].s}★` : "tu favorita"}</span></div>
    </div>
    ${n ? `<div class="tools"><label class="note" for="orden" style="align-self:center">Ordenar por</label><select id="orden"><option value="recientes">Votadas hace menos</option><option value="mejor">Mejor puntuadas</option><option value="peor">Peor puntuadas</option><option value="anio">Año de estreno</option></select></div>
    <div class="mylist">${ids.map(id => { const f = by[id], m = MIAS[id]; return `<article class="myitem">
      <a href="index.html#peli-${f.id}" class="mi-post" aria-label="Abrir ficha de ${esc(f.t)}">${poster(f)}</a>
      <div class="mi-body"><h3>${esc(f.t)}</h3><div class="note">${f.y} · ${esc(f.d)}</div>
        <div class="rate" role="group" aria-label="Tu nota para ${esc(f.t)}">${[1, 2, 3, 4, 5].map(k => `<button data-f="${f.id}" data-r="${k}" class="${k <= m.s ? "on" : ""}" aria-label="${k} ${k === 1 ? "estrella" : "estrellas"}" aria-pressed="${k === m.s}">★</button>`).join("")}</div>
        <div class="note">${m.at ? "Votada el " + esc(fecha(m.at)) : ""}</div>
        <div class="row" style="margin-top:12px"><a class="btn-link" href="index.html#peli-${f.id}">Ver ficha</a><button type="button" class="btn-ghost sm" data-quitar="${f.id}">Quitar voto</button></div>
      </div></article>` }).join("")}</div>`
    : `<div class="empty big">Todavía no has votado ninguna película.<br><a class="btn-gold as-link" href="index.html#peliculas">Ir a la cartelera</a></div>`}`;
  const sel = $("#orden"); if (sel) sel.value = orden;
  const faltan = F.filter(f => !MIAS[f.id]);
  $("#pendientes").hidden = !faltan.length;
  $("#faltan").innerHTML = faltan.map(f => `<a class="mini" href="index.html#peli-${f.id}">${poster(f)}<span>${esc(f.t)}</span></a>`).join("");
}

document.addEventListener("change", e => { if (e.target.id === "orden") { orden = e.target.value; render() } });
document.addEventListener("click", async e => {
  const g = e.target.closest("[data-go]"); if (g) { C.abrirLogin("Entra para ver y guardar tus películas votadas.", g.dataset.go); return }
  const r = e.target.closest("[data-r][data-f]");
  if (r && C.user()) { const f = r.dataset.f, n = Number(r.dataset.r), old = MIAS[f]; MIAS[f] = {s: n, at: new Date().toISOString()}; render();
    try { await C.votar(f, n) } catch (err) { MIAS[f] = old; render() } return }
  const q = e.target.closest("[data-quitar]");
  if (q && C.user()) { const f = q.dataset.quitar, old = MIAS[f]; delete MIAS[f]; render();
    try { await C.quitar(f) } catch (err) { MIAS[f] = old; render() } }
});

C.ready.then(cargar);
C.onChange(cargar);
loadTMDB(render);
}
