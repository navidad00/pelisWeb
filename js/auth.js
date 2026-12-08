/* =========================================================
   BUTACA · cuentas de usuario y guardado de votos
   - Con SUPABASE_URL y SUPABASE_KEY en config.js: cuentas reales
     y votos compartidos por todo el mundo.
   - Sin ellos: MODO PRUEBA. Las cuentas y los votos se guardan
     solo en este navegador, para probar la web.
   ========================================================= */
window.Cuenta = (() => {
  const {CFG, ls, esc} = window.B;
  const URL_SB = String(CFG.SUPABASE_URL || "").trim(), KEY_SB = String(CFG.SUPABASE_KEY || "").trim();
  const listeners = [];
  let modo = URL_SB && KEY_SB ? "supabase" : "prueba", sb = null, usuario = null;

  /* identificador anónimo para el duelo (no necesita cuenta) */
  let votante = ls.get("butaca-votante", null);
  if (!votante) { votante = "v-" + Math.random().toString(36).slice(2) + Date.now().toString(36); ls.set("butaca-votante", votante) }

  const avisar = () => { pintarCabecera(); listeners.forEach(fn => { try { fn(usuario) } catch (e) {} }) };

  async function hash(txt) {
    try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("") }
    catch (e) { let h = 0; for (const c of txt) h = (h * 31 + c.charCodeAt(0)) | 0; return "h" + h }
  }
  const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  /* ---------------- MODO PRUEBA ---------------- */
  const P = {
    async iniciar() { usuario = ls.get("butaca-sesion", null) },
    async registrar(nombre, email, pass) {
      const c = ls.get("butaca-cuentas", {});
      if (c[email]) throw new Error("Ya existe una cuenta con ese correo. Entra con tu contraseña.");
      c[email] = {id: "u-" + Math.random().toString(36).slice(2), nombre, hash: await hash(email + "|" + pass)};
      ls.set("butaca-cuentas", c);
      usuario = {id: c[email].id, email, nombre}; ls.set("butaca-sesion", usuario); return {ok: true};
    },
    async entrar(email, pass) {
      const c = ls.get("butaca-cuentas", {})[email];
      if (!c || c.hash !== await hash(email + "|" + pass)) throw new Error("Correo o contraseña incorrectos.");
      usuario = {id: c.id, email, nombre: c.nombre}; ls.set("butaca-sesion", usuario);
    },
    async salir() { usuario = null; try { localStorage.removeItem("butaca-sesion") } catch (e) {} },
    async todas() { return ls.get("butaca-valoraciones", []) },
    async mias() { const r = {}; for (const v of ls.get("butaca-valoraciones", [])) if (usuario && v.u === usuario.id) r[v.f] = {s: v.s, at: v.at}; return r },
    async votar(f, s) {
      const L = ls.get("butaca-valoraciones", []).filter(v => !(v.u === usuario.id && v.f === f));
      L.push({u: usuario.id, f, s, at: new Date().toISOString()}); ls.set("butaca-valoraciones", L);
    },
    async quitar(f) { ls.set("butaca-valoraciones", ls.get("butaca-valoraciones", []).filter(v => !(v.u === usuario.id && v.f === f))) },
    async duelo(dia) { const d = (ls.get("butaca-duelo", {})[dia]) || {}; const r = {}; for (const k in d) r[d[k]] = (r[d[k]] || 0) + 1; return r },
    async votarDuelo(dia, f) { const all = ls.get("butaca-duelo", {}); all[dia] = Object.assign({}, all[dia], {[votante]: f}); ls.set("butaca-duelo", all) }
  };

  /* ---------------- SUPABASE ---------------- */
  const toUser = u => u ? {id: u.id, email: u.email, nombre: (u.user_metadata && u.user_metadata.nombre) || String(u.email || "").split("@")[0]} : null;
  const S = {
    async iniciar() {
      await new Promise((ok, ko) => {
        if (window.supabase) return ok();
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";
        s.onload = ok; s.onerror = () => ko(new Error("No se pudo cargar Supabase")); document.head.appendChild(s);
      });
      sb = window.supabase.createClient(URL_SB, KEY_SB);
      const {data} = await sb.auth.getSession(); usuario = toUser(data.session && data.session.user);
      sb.auth.onAuthStateChange((_e, ses) => { const n = toUser(ses && ses.user); if ((n && n.id) !== (usuario && usuario.id)) { usuario = n; avisar() } });
    },
    async registrar(nombre, email, pass) {
      const {data, error} = await sb.auth.signUp({email, password: pass, options: {data: {nombre}}});
      if (error) throw new Error(traducir(error.message));
      if (!data.session) return {ok: true, confirmar: true};
      usuario = toUser(data.user); return {ok: true};
    },
    async entrar(email, pass) {
      const {data, error} = await sb.auth.signInWithPassword({email, password: pass});
      if (error) throw new Error(traducir(error.message)); usuario = toUser(data.user);
    },
    async salir() { await sb.auth.signOut(); usuario = null },
    async todas() { const {data, error} = await sb.from("valoraciones").select("user_id,film_id,estrellas"); if (error) throw error; return (data || []).map(r => ({u: r.user_id, f: r.film_id, s: r.estrellas})) },
    async mias() { const {data, error} = await sb.from("valoraciones").select("film_id,estrellas,actualizado").eq("user_id", usuario.id); if (error) throw error; const r = {}; (data || []).forEach(x => r[x.film_id] = {s: x.estrellas, at: x.actualizado}); return r },
    async votar(f, s) { const {error} = await sb.from("valoraciones").upsert({user_id: usuario.id, film_id: f, estrellas: s, actualizado: new Date().toISOString()}, {onConflict: "user_id,film_id"}); if (error) throw error },
    async quitar(f) { const {error} = await sb.from("valoraciones").delete().eq("user_id", usuario.id).eq("film_id", f); if (error) throw error },
    async duelo(dia) { const {data, error} = await sb.from("duelo").select("film_id").eq("dia", dia); if (error) throw error; const r = {}; (data || []).forEach(x => r[x.film_id] = (r[x.film_id] || 0) + 1); return r },
    async votarDuelo(dia, f) { const {error} = await sb.from("duelo").upsert({dia, votante, film_id: f}, {onConflict: "dia,votante"}); if (error) throw error }
  };
  function traducir(m) {
    m = String(m || "");
    if (/invalid login/i.test(m)) return "Correo o contraseña incorrectos.";
    if (/already registered/i.test(m)) return "Ya existe una cuenta con ese correo.";
    if (/not confirmed/i.test(m)) return "Tienes que confirmar tu correo antes de entrar.";
    if (/password/i.test(m)) return "La contraseña debe tener al menos 6 caracteres.";
    return "No se pudo completar. Inténtalo de nuevo.";
  }

  let api = modo === "supabase" ? S : P;
  const ready = (async () => {
    try { await api.iniciar() }
    catch (e) { console.warn(e); modo = "prueba"; api = P; await P.iniciar() }
    pintarCabecera();
  })();

  /* ---------------- cabecera ---------------- */
  function pintarCabecera() {
    const el = document.getElementById("cuenta"); if (!el) return;
    el.innerHTML = usuario
      ? `<a class="cta-user" href="mis-peliculas.html" title="Mis películas"><span class="avatar" aria-hidden="true">${esc((usuario.nombre || "?").charAt(0).toUpperCase())}</span><span class="uname">${esc(usuario.nombre)}</span></a><button type="button" class="btn-ghost sm" data-salir>Salir</button>`
      : `<button type="button" class="btn-gold sm" data-entrar>Entrar</button>`;
  }
  document.addEventListener("click", async e => {
    if (e.target.closest("[data-entrar]")) { e.preventDefault(); abrirLogin() }
    if (e.target.closest("[data-salir]")) { await api.salir(); avisar() }
  });

  /* ---------------- ventana de entrar / crear cuenta ---------------- */
  let dlg = null, tab = "entrar", resolver = null;
  function construir() {
    dlg = document.createElement("dialog"); dlg.className = "login"; dlg.setAttribute("aria-labelledby", "lgTitle");
    dlg.innerHTML = `<div class="lg"><button class="x" type="button" data-cerrar aria-label="Cerrar">×</button>
      <h3 id="lgTitle">Tu butaca te espera</h3><p class="lg-why" id="lgWhy"></p>
      <div class="tabs" role="tablist"><button type="button" role="tab" data-tab="entrar">Entrar</button><button type="button" role="tab" data-tab="crear">Crear cuenta</button></div>
      <form id="lgForm" novalidate>
        <label class="fld" id="fNombre"><span>Nombre</span><input name="nombre" autocomplete="nickname" maxlength="30"></label>
        <label class="fld"><span>Correo electrónico</span><input name="email" type="email" autocomplete="email" required></label>
        <label class="fld"><span>Contraseña</span><input name="pass" type="password" autocomplete="current-password" minlength="6" required></label>
        <p class="lg-err" id="lgErr" role="alert"></p>
        <button class="btn-gold wide" type="submit" id="lgGo">Entrar</button>
      </form>
      <p class="note lg-modo">${modo === "prueba" ? "Modo prueba: las cuentas se guardan solo en este navegador. Cuando conectes Supabase serán cuentas reales." : "Tus votos se guardan en tu cuenta y puedes verlos desde cualquier dispositivo."}</p></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-cerrar]")) dlg.close(); const t = e.target.closest("[data-tab]"); if (t) setTab(t.dataset.tab) });
    dlg.addEventListener("close", () => { if (resolver) { resolver(usuario); resolver = null } });
    dlg.querySelector("#lgForm").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.target), nombre = String(fd.get("nombre") || "").trim(), email = String(fd.get("email") || "").trim().toLowerCase(), pass = String(fd.get("pass") || "");
      const err = dlg.querySelector("#lgErr"), go = dlg.querySelector("#lgGo"); err.textContent = "";
      if (tab === "crear" && nombre.length < 2) return err.textContent = "Escribe un nombre de al menos 2 letras.";
      if (!validEmail(email)) return err.textContent = "Escribe un correo válido.";
      if (pass.length < 6) return err.textContent = "La contraseña debe tener al menos 6 caracteres.";
      go.disabled = true;
      try {
        if (tab === "crear") { const r = await api.registrar(nombre, email, pass); if (r && r.confirmar) { err.textContent = "Te hemos enviado un correo para confirmar la cuenta. Confírmalo y luego entra."; setTab("entrar"); return } }
        else await api.entrar(email, pass);
        e.target.reset(); dlg.close(); avisar();
      } catch (x) { err.textContent = x.message || "No se pudo completar." }
      finally { go.disabled = false }
    });
  }
  function setTab(t) {
    tab = t;
    dlg.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
    dlg.querySelector("#fNombre").hidden = t !== "crear";
    dlg.querySelector("#lgGo").textContent = t === "crear" ? "Crear cuenta" : "Entrar";
    dlg.querySelector("[name=pass]").setAttribute("autocomplete", t === "crear" ? "new-password" : "current-password");
  }
  function abrirLogin(motivo, pestana) {
    if (!dlg) construir();
    dlg.querySelector("#lgWhy").textContent = motivo || "Entra para votar películas y guardar tu lista.";
    dlg.querySelector("#lgErr").textContent = "";
    setTab(pestana || "entrar");
    try { dlg.showModal() } catch (e) { dlg.setAttribute("open", "") }
    setTimeout(() => { const i = dlg.querySelector(tab === "crear" ? "[name=nombre]" : "[name=email]"); i && i.focus() }, 30);
    return new Promise(r => resolver = r);
  }

  return {
    ready, modo: () => modo, user: () => usuario, onChange: fn => listeners.push(fn), abrirLogin,
    todas: () => api.todas(), mias: () => usuario ? api.mias() : Promise.resolve({}),
    votar: (f, s) => api.votar(f, s), quitar: f => api.quitar(f),
    duelo: d => api.duelo(d), votarDuelo: (d, f) => api.votarDuelo(d, f)
  };
})();
