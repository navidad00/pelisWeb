/* =========================================================
   BUTACA · lógica de la web
   No hace falta tocar este archivo para añadir películas:
   se añaden en js/peliculas.js
   ========================================================= */
{
const CFG=window.CONFIG||{},F=(window.PELICULAS||[]).filter(f=>f&&f.id&&Array.isArray(f.p)&&f.p.length===7);
const by=Object.fromEntries(F.map(f=>[f.id,f])),N=F.length,$=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const now=new Date(),TODAY=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
const [sy,sm,sd]=String(CFG.FECHA_INICIO||"2026-01-01").split("-").map(Number);
const DI=Math.max(0,Math.round((new Date(now.getFullYear(),now.getMonth(),now.getDate())-new Date(sy,(sm||1)-1,sd||1))/864e5));
const NAME=CFG.NOMBRE||"Butaca";
document.querySelectorAll(".site-name").forEach(e=>e.textContent=NAME);
$("#count").textContent=`${N} ${N===1?"película":"películas"} en cartelera`;

/* ---------- carteles ---------- */
const motifs=[
'<svg viewBox="0 0 100 150" aria-hidden="true"><circle cx="50" cy="55" r="34" fill="none" stroke="#fff" stroke-width="2"/><circle cx="50" cy="55" r="20" fill="#fff" opacity=".35"/></svg>',
'<svg viewBox="0 0 100 150" aria-hidden="true">'+Array.from({length:7},(_,i)=>`<rect x="0" y="${18+i*12}" width="100" height="5" fill="#fff" opacity="${(.5-i*.06).toFixed(2)}"/>`).join("")+'</svg>',
'<svg viewBox="0 0 100 150" aria-hidden="true">'+Array.from({length:12},(_,i)=>`<line x1="50" y1="40" x2="${(50+90*Math.cos(i*Math.PI/6)).toFixed(1)}" y2="${(40+90*Math.sin(i*Math.PI/6)).toFixed(1)}" stroke="#fff" stroke-width="2.5" opacity=".5"/>`).join("")+'</svg>',
'<svg viewBox="0 0 100 150" aria-hidden="true"><path d="M-10 110 L60 -10 L80 -10 L10 110Z" fill="#fff" opacity=".3"/><path d="M30 160 L110 20 L120 40 L50 160Z" fill="#000" opacity=".25"/></svg>'];
let TM=ls.get("butaca-tmdb",{});const broken=new Set();
const imgOf=f=>{const t=TM[f.id];if(t&&!broken.has(t))return t;if(f.img&&!broken.has(f.img))return f.img;return""};
const safeCol=c=>/^#[0-9a-f]{3,8}$/i.test(c||"")?c:"#444";
const poster=f=>{const src=imgOf(f);return`<div class="poster" style="--a:${safeCol(f.a)};--b:${safeCol(f.b)}">${motifs[(f.m|0)%4]}<span class="py">${f.y}</span><span class="pt">${esc(f.t)}</span>${src?`<img src="${esc(src)}" alt="Cartel de ${esc(f.t)}" loading="lazy">`:""}</div>`};
/* si una imagen no existe, se quita y se ve el cartel provisional */
document.addEventListener("error",e=>{const t=e.target;if(t&&t.tagName==="IMG"&&t.closest(".poster")){broken.add(t.getAttribute("src"));t.remove()}},true);
async function loadTMDB(){
  const key=String(CFG.TMDB_API_KEY||"").trim();if(!key)return;
  let changed=false;
  for(const f of F){
    if(TM[f.id])continue;
    try{
      const r=await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(key)}&language=es-ES&query=${encodeURIComponent(f.o||f.t)}&year=${f.y}`);
      if(!r.ok)break;const j=await r.json();const hit=(j.results||[]).find(x=>x.poster_path);
      if(hit&&/^\/[\w.-]+$/.test(hit.poster_path)){TM[f.id]="https://image.tmdb.org/t/p/w500"+hit.poster_path;changed=true}
    }catch(e){break}
  }
  if(changed){ls.set("butaca-tmdb",TM);renderAll();$("#postnote").textContent="Carteles e información de películas: TMDB. Resúmenes y pistas de elaboración propia."}
}

/* ---------- votos: base de datos compartida o, si no hay, este navegador ---------- */
let db=null,uid=null,R={},D={};
R.local=ls.get("butaca-ratings",{});D.local=ls.get("butaca-duels",{});
const myR=()=>R[uid||"local"]||{};
function avg(id){let s=0,n=0;for(const k in R){const v=Number(R[k]&&R[k][id]);if(v>=1&&v<=5){s+=v;n++}}return{a:n?s/n:0,n}}
const starTxt=a=>"★★★★★".slice(0,Math.round(a))+"☆☆☆☆☆".slice(0,5-Math.round(a));
const num=a=>a.toFixed(1).replace(".",",");

/* ---------- juego de las 7 pistas ---------- */
let G;
const newGame=(mode,id)=>({mode,id,shown:1,tried:[],done:false,won:false});
const randomId=()=>F[Math.floor(Math.random()*N)].id;
function loadDaily(){const s=ls.get("butaca-game",null);G=(s&&s.day===TODAY&&s.g&&by[s.g.id])?s.g:newGame("daily",F[(DI*7+2)%N].id)}
function save(){if(G.mode==="daily")ls.set("butaca-game",{day:TODAY,g:G})}
function renderGame(fresh){
  const f=by[G.id];
  $("#clues").innerHTML=f.p.map((c,i)=>i<G.shown||G.done?`<li class="${i===G.shown-1&&fresh?"new":""}">${esc(c)}</li>`:`<li class="lock">Pista ${i+1} apagada</li>`).join("");
  $("#score").innerHTML=Array.from({length:7},(_,i)=>{let c="";if(i<G.tried.length)c="bad";else if(G.won&&i===G.tried.length)c="win";else if(i<G.shown)c="used";return`<i class="${c}"></i>`}).join("");
  $("#pts").textContent=G.done?(G.won?`Acertada con ${G.shown} ${G.shown===1?"pista":"pistas"}: ${8-G.shown} puntos`:"Sin puntos esta vez"):`Pistas encendidas: ${G.shown} de 7 · ahora valdría ${8-G.shown} puntos`;
  $("#tried").innerHTML=G.tried.map(id=>`<span>${esc(by[id].t)}</span>`).join("");
  ["#guess","#skip","#give","#gform .go"].forEach(s=>$(s).disabled=G.done);
  $("#gend").innerHTML=G.done?`<div class="reveal">${poster(f)}<div><div style="font-weight:700;font-size:18px">${G.won?"¡Era":"Era"} ${esc(f.t)} (${f.y})</div><div class="row" style="margin-top:12px"><button type="button" class="btn-gold" data-open="${f.id}">Ver ficha y votar</button>${G.mode==="daily"?'<button type="button" class="btn-ghost" id="share">Compartir</button>':'<button type="button" class="btn-ghost" id="again">Otra partida</button>'}</div></div></div><textarea class="sharebox" id="sbox" rows="3" readonly hidden></textarea>`:"";
}
const shareText=()=>{const sq=Array.from({length:7},(_,i)=>i<G.tried.length?"🟥":(G.won&&i===G.tried.length?"🟩":"⬜")).join("");return`${NAME} · Peli del día ${TODAY}\n${sq} ${G.won?G.shown+"/7":"X/7"}\n¿La adivinas tú?`};
const msg=t=>$("#gmsg").textContent=t;
function next(){G.shown++;if(G.shown>7){G.shown=7;G.done=true;msg("Se acabaron las pistas.")}save();renderGame(true)}
function guess(id){
  if(G.done)return;
  if(!id){msg("Esa no está en la cartelera: elige una de las sugerencias.");return}
  if(G.tried.includes(id)){msg("Esa ya la has probado.");return}
  if(id===G.id){G.won=G.done=true;msg(G.shown===1?"¡A la primera! Butaca de primera fila.":"¡Correcto!");save();renderGame();return}
  G.tried.push(id);msg(`No es ${by[id].t}. Se enciende otra pista.`);next();
}
const findFilm=txt=>{const n=norm(txt);if(!n)return null;const f=F.find(f=>norm(f.t)===n||(f.alt||[]).some(a=>norm(a)===n));return f?f.id:null};
let sel=-1,opts=[];
function suggest(){
  const n=norm($("#guess").value),ul=$("#sug");sel=-1;
  opts=n?F.filter(f=>norm(f.t+" "+(f.alt||[]).join(" ")).includes(n)&&!G.tried.includes(f.id)).slice(0,6):[];
  ul.hidden=!opts.length;ul.innerHTML=opts.map(f=>`<li><button type="button" data-g="${f.id}">${esc(f.t)} <small>(${f.y})</small></button></li>`).join("");
}
$("#guess").addEventListener("input",suggest);
$("#guess").addEventListener("keydown",e=>{if($("#sug").hidden)return;if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();sel=(sel+(e.key==="ArrowDown"?1:-1)+opts.length)%opts.length;[...$("#sug").querySelectorAll("button")].forEach((b,i)=>b.classList.toggle("on",i===sel))}else if(e.key==="Escape")$("#sug").hidden=true});
$("#sug").addEventListener("click",e=>{const b=e.target.closest("[data-g]");if(b){$("#guess").value="";$("#sug").hidden=true;guess(b.dataset.g);$("#guess").focus()}});
$("#gform").addEventListener("submit",e=>{e.preventDefault();const v=$("#guess").value;const id=sel>=0&&opts[sel]?opts[sel].id:(findFilm(v)||(opts.length===1?opts[0].id:null));if(!id&&!v.trim())return;$("#guess").value="";$("#sug").hidden=true;guess(id)});
$("#skip").addEventListener("click",()=>{if(G.shown<7){msg("Ahí va otra pista.");next()}});
$("#give").addEventListener("click",()=>{G.done=true;G.won=false;msg("La próxima seguro que sí.");save();renderGame()});
$("#gend").addEventListener("click",e=>{
  if(e.target.id==="again"){G=newGame("free",randomId());msg("");renderGame()}
  if(e.target.id==="share"){const t=shareText(),box=$("#sbox");box.value=t;box.hidden=false;
    try{navigator.clipboard.writeText(t).then(()=>msg("Resultado copiado. ¡Pégalo en WhatsApp!"),()=>msg("Copia el texto de abajo para compartirlo."))}catch(_){msg("Copia el texto de abajo para compartirlo.")}}
  const o=e.target.closest("[data-open]");if(o)openFilm(o.dataset.open);
});
function setMode(m){$("#mDaily").setAttribute("aria-pressed",m==="daily");$("#mFree").setAttribute("aria-pressed",m==="free");msg("");if(m==="daily")loadDaily();else G=newGame("free",randomId());renderGame()}
$("#mDaily").addEventListener("click",()=>setMode("daily"));$("#mFree").addEventListener("click",()=>setMode("free"));
document.addEventListener("click",e=>{if(!e.target.closest(".gform"))$("#sug").hidden=true});

/* ---------- duelo del día ---------- */
const dA=F[(DI*3)%N];let dB=F[(DI*3+5+DI%4)%N];if(dB.id===dA.id)dB=F[(DI*3+1)%N];
function renderDuel(){
  const mine=(D[uid||"local"]||{})[TODAY];let ca=0,cb=0;
  for(const k in D){const v=D[k]&&D[k][TODAY];if(v===dA.id)ca++;else if(v===dB.id)cb++}
  const tot=ca+cb;
  $("#duel").innerHTML=[[dA,ca,"Entrada A"],null,[dB,cb,"Entrada B"]].map(x=>{if(!x)return'<div class="vs" aria-hidden="true">VS</div>';const[f,c,k]=x,p=tot?Math.round(c*100/tot):0;
    return`<button class="ticket ${mine===f.id?"mine":""}" data-v="${f.id}" aria-pressed="${mine===f.id}">${poster(f)}<span class="perf" aria-hidden="true"></span><div class="info"><div class="kicker">${k} · ${f.y}</div><h3>${esc(f.t)}</h3><div class="meta">${esc(f.d)}</div>${mine?`<div class="bar"><b style="width:${p}%"></b></div><div class="pct">${p}% · ${c} ${c===1?"voto":"votos"}</div>`:'<div class="vote">Votar por esta</div>'}</div></button>`}).join("");
  $("#dnote").textContent=mine?`Has votado por ${by[mine].t}. Total: ${tot} ${tot===1?"voto":"votos"}.`:"Vota para ver el resultado.";
}
$("#duel").addEventListener("click",async e=>{const b=e.target.closest("[data-v]");if(!b)return;const k=uid||"local";D[k]=Object.assign({},D[k],{[TODAY]:b.dataset.v});renderDuel();
  if(db&&uid){try{await db.doc("duels/"+uid).set({v:D[k]})}catch(err){$("#dnote").textContent="No se pudo guardar tu voto. Inténtalo de nuevo."}}else ls.set("butaca-duels",D.local)});

/* ---------- cartelera ---------- */
function renderGrid(){
  const q=norm($("#q").value),s=$("#sort").value;
  const L=F.filter(f=>!q||norm([f.t,(f.alt||[]).join(" "),f.d,f.c,f.g].join(" ")).includes(q));
  L.sort((x,y)=>s==="new"?y.y-x.y:s==="old"?x.y-y.y:s==="az"?x.t.localeCompare(y.t,"es"):(avg(y.id).a-avg(x.id).a)||(avg(y.id).n-avg(x.id).n)||x.t.localeCompare(y.t,"es"));
  $("#grid").innerHTML=L.length?L.map(f=>{const v=avg(f.id);return`<button class="card" data-open="${f.id}">${poster(f)}<span class="t">${esc(f.t)}</span><span class="m">${f.y} · ${v.n?`<span class="stars">${starTxt(v.a)}</span> ${num(v.a)} (${v.n})`:"Sin votos aún"}</span></button>`}).join(""):'<div class="empty">No hay ninguna película que coincida con tu búsqueda.</div>';
}
$("#q").addEventListener("input",renderGrid);$("#sort").addEventListener("change",renderGrid);
$("#grid").addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openFilm(b.dataset.open)});

/* ---------- ficha de película ---------- */
let cur=null;
const trailerUrl=f=>/^https:\/\//.test(f.trailer||"")?f.trailer:"https://www.youtube.com/results?search_query="+encodeURIComponent(f.t+" "+f.y+" tráiler español");
function renderDlg(){
  const f=by[cur];if(!f)return;const v=avg(f.id),me=myR()[f.id]||0;
  $("#dbody").innerHTML=`${poster(f)}<div><h3 id="dTitle">${esc(f.t)}</h3><div class="sub">${f.y} · ${esc(f.g)}</div>
  <dl><dt>Dirección</dt><dd>${esc(f.d)}</dd><dt>Reparto</dt><dd>${esc(f.c)}</dd><dt>Comunidad</dt><dd>${v.n?`<span class="stars">${starTxt(v.a)}</span> ${num(v.a)} de 5 · ${v.n} ${v.n===1?"voto":"votos"}`:"Todavía nadie ha votado"}</dd></dl>
  <p class="sum">${esc(f.s)}</p>
  <div style="font-weight:700">Tu voto</div><div class="rate" role="group" aria-label="Tu voto">${[1,2,3,4,5].map(n=>`<button data-r="${n}" class="${n<=me?"on":""}" aria-label="${n} ${n===1?"estrella":"estrellas"}" aria-pressed="${n===me}">★</button>`).join("")}</div>
  <div class="note" id="rnote">${me?`Le has dado ${me} ${me===1?"estrella":"estrellas"}. Puedes cambiarlo cuando quieras.`:"Toca una estrella para votar."}</div>
  <a class="yt" href="${esc(trailerUrl(f))}" target="_blank" rel="noopener">▶ Ver tráiler</a></div>`;
}
function openFilm(id){if(!by[id])return;cur=id;renderDlg();const d=$("#dlg");if(!d.open){try{d.showModal()}catch(_){d.setAttribute("open","")}}if(location.hash!=="#peli-"+id)history.replaceState(null,"","#peli-"+id)}
$("#dx").addEventListener("click",()=>$("#dlg").close());
$("#dlg").addEventListener("click",e=>{if(e.target===$("#dlg"))$("#dlg").close()});
$("#dlg").addEventListener("close",()=>{cur=null;if(location.hash.startsWith("#peli-"))history.replaceState(null,"","#peliculas")});
$("#dbody").addEventListener("click",async e=>{const b=e.target.closest("[data-r]");if(!b||!cur)return;const n=Number(b.dataset.r),k=uid||"local";
  R[k]=Object.assign({},R[k],{[cur]:n});renderDlg();renderGrid();
  if(db&&uid){try{await db.doc("ratings/"+uid).set({r:R[k]})}catch(err){$("#rnote").textContent="No se pudo guardar tu voto. Inténtalo de nuevo."}}else ls.set("butaca-ratings",R.local)});
window.addEventListener("hashchange",()=>{const m=location.hash.match(/^#peli-([a-z0-9]+)$/);if(m)openFilm(m[1])});

/* ---------- arranque ---------- */
function renderAll(){renderGame();renderDuel();renderGrid();if(cur)renderDlg()}
if(!N){document.body.insertAdjacentHTML("afterbegin",'<p style="padding:20px;background:#a10f26;color:#fff">No hay películas: revisa js/peliculas.js</p>');}
else{
  loadDaily();renderAll();
  {const m=location.hash.match(/^#peli-([a-z0-9]+)$/);if(m)openFilm(m[1])}
  loadTMDB();
  const clean=(o,ok)=>{const r={};if(o&&typeof o==="object")for(const k in o)if(ok(k,o[k]))r[k]=o[k];return r};
  const local=()=>{$("#conn").textContent="Votos guardados en este navegador"};
  (async()=>{
    if(!window.claude||typeof window.claude.use!=="function"){local();return}
    const t=setTimeout(()=>{if(!db)local()},10000);
    try{
      const [d,u]=await Promise.all([claude.use("db"),claude.use("user")]);
      if(!d||!u){clearTimeout(t);local();return}
      uid=await u.id();if(!uid){clearTimeout(t);local();return}
      db=d;delete R.local;delete D.local;
      db.collection("ratings").onSnapshot(s=>{clearTimeout(t);const n={};s.docs.forEach(x=>{n[x.id]=clean((x.data()||{}).r,(k,v)=>by[k]&&Number.isInteger(v)&&v>=1&&v<=5)});R=n;$("#conn").textContent="Votos compartidos con la comunidad";renderGrid();renderDlg()},()=>{$("#conn").textContent="No se pudieron cargar los votos"});
      db.collection("duels").onSnapshot(s=>{const n={};s.docs.forEach(x=>{n[x.id]=clean((x.data()||{}).v,(k,v)=>/^\d{4}-\d\d-\d\d$/.test(k)&&by[v])});D=n;renderDuel()},()=>{});
    }catch(err){clearTimeout(t);local()}
  })();
}
}
