// 2.309 · La Senda del Caballero de principio a fin: los 4 niveles en orden con la regla real (sin atajos), la transición con niebla y CLAUDIA, el fallo y el inglés.
// Uso: node tests/senda_completa.smoke.js   (necesita playwright-core y un Chromium; busca /opt/node-tools)
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
let fallos = 0;
const ok = (c, msg) => { console.log((c ? "  ok   " : "  FALLA ") + msg); if (!c) fallos++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html", { waitUntil: "load" }); await page.waitForTimeout(1000);
  await page.evaluate(() => { for (const id of ["intro", "battle-intro"]) { const e = document.getElementById(id); if (e) e.remove(); } localStorage.removeItem("tablero.knBest");
    document.getElementById("kn-open").click(); document.querySelector('.kn-card[data-reto="kessel"]').click(); });
  await page.waitForTimeout(1200);
  const S = () => page.evaluate(() => { const s = window.__knInfo().s; return { nivel: s.nivel, g: s.guardias.length, am: Object.keys(s.amiga).length, def: !!s.def, ro: s.roca.filter(Boolean).length - Object.keys(s.amiga).length, par: s.par, fin: s.fin, ruta: s.ruta }; });
  let lento = true;
  const jugar = async ruta => { for (let i = 1; i < ruta.length; i++) { await page.evaluate(q => document.querySelector('#kn-board .kn-sq[data-i="' + q + '"]').click(), ruta[i]); if (lento) await page.waitForTimeout(450); } };
  const nueva = async () => { await page.waitForFunction(() => { const s = window.__knInfo().s; return !s.fin && s.path.length === 1 && !s.espera; }, null, { timeout: 25000 }); };

  // ----- vuelta completa en tiempo real: la primera subida de nivel con su niebla
  // ----- la introducción de CLAUDIA: ojos tras el texto, sus líneas, y un toque la salta
  await page.waitForSelector(".kn-mist .oj", { timeout: 8000 }); await page.waitForTimeout(800);
  const intro = await page.evaluate(() => ({ tt: document.querySelector(".kn-mist .tt").textContent, ln: document.querySelector(".kn-mist .ln").textContent, ojos: !!document.querySelector(".kn-mist .oj img"), esp: window.__knInfo().s.espera }));
  ok(/La Senda del Caballero/i.test(intro.tt) && /sendero que no figura/.test(intro.ln) && intro.ojos && intro.esp, "introducción: título, primera línea de CLAUDIA, ojos detrás del texto y tablero en espera");
  await page.waitForTimeout(6600);
  const ln2 = await page.evaluate(() => document.querySelector(".kn-mist .ln").textContent);
  ok(/Ruinas que callan/.test(ln2), "la segunda línea sustituye a la primera");
  await page.evaluate(() => document.querySelector(".kn-mist").click()); await page.waitForTimeout(1200);
  const tras = await page.evaluate(() => ({ mist: !!document.querySelector(".kn-mist"), esp: window.__knInfo().s.espera, toast: (document.getElementById("global-toast") || {}).textContent || "" }));
  ok(!tras.mist && !tras.esp, "un toque salta la introducción y se puede jugar");
  ok(/Captura/.test(tras.toast), "al terminar sale el aviso de la pieza a capturar normal: «" + tras.toast.trim() + "»");
  let s = await S();
  ok(s.nivel === 1 && s.g === 0 && !s.def && s.ro === 2, "empieza en el nivel 1: sin guardias, sin presa armada y con 2 ruinas (" + JSON.stringify({ n: s.nivel, g: s.g, ro: s.ro }) + ")");
  await jugar(s.ruta); await nueva();
  s = await S(); ok(s.nivel === 1, "una travesía ganada no basta para subir: sigue el nivel 1");
  await jugar(s.ruta);
  await page.waitForSelector(".kn-mist", { timeout: 20000 }); await page.waitForTimeout(6500);
  const m = await page.evaluate(() => ({ tt: document.querySelector(".kn-mist .tt").textContent, vz: (document.querySelector(".kn-mist .vz") || {}).textContent || "", toast: (document.getElementById("global-toast") || {}).textContent || "", runas: document.querySelectorAll(".kn-mist .rn path").length }));
  ok(/Nivel 2/i.test(m.tt) && /Los Centinelas/.test(m.tt) && m.runas > 10, "la niebla anuncia «Nivel 2 · Los Centinelas» con su círculo de runas (" + m.tt + ")");
  ok(/CLAUDIA/.test(m.vz) && /centinelas callan/.test(m.vz) && /ayuda/.test(m.vz), "CLAUDIA habla dentro del círculo: «" + m.vz.trim() + "»");
  ok(!/centinelas callan/.test(m.toast), "su voz no sale además como aviso aparte");
  const bloq = await page.evaluate(() => { const s = window.__knInfo().s; const j = [...document.querySelectorAll("#kn-board .kn-sq")].find(e => e.classList.contains("cur")); return { esp: s.espera, g: s.guardias.length, path: s.path.length }; });
  ok(bloq.esp && bloq.path === 1, "mientras dura la niebla no se puede jugar");
  await page.waitForTimeout(8000);
  const fin = await page.evaluate(() => ({ mist: !!document.querySelector(".kn-mist"), esp: window.__knInfo().s.espera }));
  ok(!fin.mist && !fin.esp, "la niebla se disipa y el tablero queda libre");
  await page.screenshot({ path: "/tmp/senda_nivel2.png" });

  // ----- el resto en modo rápido: niveles 2, 3 y 4 con las reglas reales
  await page.evaluate(() => { window.__knRapido = true; }); lento = false;
  const vistos = [];
  for (let n = 0; n < 8; n++) { s = await S(); vistos.push([s.nivel, s.g, s.def ? 1 : 0, s.am].join("/")); await jugar(s.ruta); await page.waitForTimeout(80); }
  console.log("   niveles vistos (nivel/guardias/presa/amigas): " + vistos.join("  "));
  const nv = vistos.map(v => +v.split("/")[0]);
  ok(nv.slice(0, 2).every(x => x === 2) && nv.slice(2, 4).every(x => x === 3) && nv.slice(4, 6).every(x => x === 4) && nv[6] === 4, "cada nivel pide 2 travesías y el 4 se repite (" + nv.join(",") + ")");
  const v = vistos.map(x => x.split("/").map(Number));
  ok(v.slice(0, 2).every(a => a[1] === 2 && !a[2]) && v.slice(2, 4).every(a => a[1] === 2 && a[2]) && v.slice(4).every(a => a[1] === 3 && a[2]), "nivel 2: 2 guardias; nivel 3: presa armada; nivel 4: 3 guardias y presa armada");

  // ----- corazones y barra de calor
  const cor = () => page.evaluate(() => ({ v: +document.getElementById("kn-cor").getAttribute("aria-label").match(/(\d)\/3/)[1], b: parseFloat(document.getElementById("kn-barra-i").style.width) || 0 }));
  const vecino = a => page.evaluate(() => { const s = window.__knInfo().s, K = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]], x = s.a % 8, y = (s.a / 8) | 0;
    for (const [dx, dy] of K) { const p = x + dx, q = y + dy, i = q * 8 + p; if (p >= 0 && p < 8 && q >= 0 && q < 8 && !s.roca[i] && i !== s.b && !(s.atkO && s.atkO[i]) && !s.guardias.some(g => g.i === i)) return i; } return -1; });
  const camino = async (rodeos) => { s = await S(); if (rodeos) { const n1 = await vecino(); if (n1 < 0) console.log("   sin vecino libre", JSON.stringify(await page.evaluate(() => { const s = window.__knInfo().s; return { a: s.a, b: s.b, roca: s.roca.map((v, i) => v ? i : -1).filter(i => i >= 0), nivel: s.nivel, fin: s.fin, path: s.path }; }))); for (let r = 0; r < rodeos; r++) await page.evaluate(([n, a]) => { const c = i => document.querySelector('#kn-board .kn-sq[data-i="' + i + '"]').click(); c(n); c(a); }, [n1, s.ruta[0]]); } await jugar(s.ruta); };
  await page.evaluate(() => { window.__knNivel = 1; document.getElementById("kn-reset").click(); });
  let c = await cor(); ok(c.v === 3 && c.b === 0, "al empezar: tres corazones y la barra vacía (" + JSON.stringify(c) + ")");
  s = await S(); await jugar(s.ruta); c = await cor(); ok(c.b === 25, "el mínimo exacto llena un cuarto de la barra (" + c.b + "%)");
  await page.waitForTimeout(100); await camino(1); c = await cor(); ok(c.b === 37.5 && c.v === 3, "2 saltos de más: sigue la partida y la barra sube un octavo (" + JSON.stringify(c) + ")");
  await page.waitForTimeout(100); await camino(2); c = await cor(); ok(c.v === 2 && c.b === 37.5, "4 saltos de más: pierdes un corazón y la barra no cambia (" + JSON.stringify(c) + ")");
  await page.waitForTimeout(100);
  for (let k = 0; k < 3; k++) { await camino(0); await page.waitForTimeout(100); }   // 3 mínimos exactos: 37.5 + 75 = 112.5 %
  c = await cor(); ok(c.v === 3 && c.b === 12.5, "la barra llena devuelve un corazón y el sobrante se conserva (" + JSON.stringify(c) + ")");
  const msgBarra = await page.evaluate(() => document.getElementById("kn-msg").textContent);
  await page.waitForTimeout(100);

  // ----- 2.552: la presa no atraviesa a sus centinelas (la dama de d8 no pasa por su alfil de d6 hasta d4)
  const cortaLinea = await page.evaluate(() => { const probar = (guardias) => { document.getElementById("kn-reset").click(); const s = window.__knInfo().s;
      Object.assign(s, { a: 45, b: 3, roca: Array(64).fill(false), amiga: {}, guardias, def: true, objetivo: "q", path: [45], par: 3, ruta: [45] });   // caballo en f3, dama en d8
      document.querySelector('#kn-board .kn-sq[data-i="35"]').click(); return s.fin; };   // salta a d4
    return { tapada: probar([{ i: 19, t: "b" }]), libre: probar([]) }; });
  ok(cortaLinea.tapada === false && cortaLinea.libre === true, "la presa no atraviesa a su centinela; sin él, sí captura (" + JSON.stringify(cortaLinea) + ")");

  // ----- que capture el caballo: un corazón menos; con tres, se acaba el juego y CLAUDIA habla
  await page.evaluate(() => { window.__knNivel = 3; document.getElementById("kn-reset").click(); });
  const pisar = () => page.evaluate(() => { const s = window.__knInfo().s, K = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]], x = s.a % 8, y = (s.a / 8) | 0;
    for (const [dx, dy] of K) { const p = x + dx, q = y + dy, i = q * 8 + p; if (p >= 0 && p < 8 && q >= 0 && q < 8 && !s.roca[i] && i !== s.b && !s.guardias.some(g => g.i === i)) { const f = (i / 8) | 0, c = [0, 7, 3, 4].find(c => Math.abs(c - p) > 1 && f * 8 + c !== s.a);
        s.roca = Array(64).fill(false); s.amiga = {}; s.guardias = []; s.def = true; s.objetivo = "r"; s.b = f * 8 + c; document.querySelector('#kn-board .kn-sq[data-i="' + i + '"]').click(); return true; } } return false; });   // la presa pasa a defender esa casilla
  const caidas = [];
  for (let k = 0; k < 3; k++) { const hecho = await pisar(); caidas.push((await cor()).v); await page.waitForTimeout(150); }
  ok(caidas.join(",") === "2,1,0", "cada captura del caballo cuesta un corazón (" + caidas.join(",") + ")");
  ok(await page.evaluate(() => document.querySelectorAll("#kn-board .kn-rel").length === 0), "al perder un corazón no se dibuja la ruta correcta");
  const go = await page.evaluate(() => { const s = window.__knInfo().s; return { fin: s.fin, go: !!s.gameOver, msg: document.getElementById("kn-msg").textContent }; });
  ok(go.fin && go.go && /Fin del juego/.test(go.msg) && /Nueva travesía/.test(go.msg), "sin corazones se acaba el juego y no hay otra travesía sola (" + go.msg.slice(0, 80) + ")");
  await page.waitForTimeout(3600);
  const voz = await page.evaluate(() => ({ toast: (document.getElementById("global-toast") || {}).textContent || "", sigue: window.__knInfo().s.gameOver === true }));
  ok(/La presa armada perdona poco/.test(voz.toast) && voz.sigue, "CLAUDIA cierra el juego con su voz: «" + voz.toast.trim() + "»");
  await page.evaluate(() => { window.__knNivel = 0; document.getElementById("kn-reset").click(); });
  c = await cor(); s = await S(); ok(c.v === 3 && c.b === 0 && s.nivel === 1 && !s.fin, "«Nueva travesía» empieza de cero: tres corazones, barra vacía y nivel 1");
  await page.evaluate(() => { document.getElementById("kn-back").click(); document.querySelector('.kn-card[data-reto="guarini"]').click(); });
  ok(await page.evaluate(() => document.getElementById("kn-vidas").hidden), "los corazones solo se ven en La Senda");

  // ----- inglés
  const en = await page.evaluate(() => { setLang("en"); const L = ["El Sendero", "Los Centinelas", "La Presa Armada", "El Último Umbral", "Nivel 2. Los centinelas callan hasta que pisas su terreno. +1 ayuda.", "Nivel 3. También ella defiende. Rodéala, no la apresures. +1 ayuda.",
    "Nivel 4. Aquí se decide. Piensa antes de saltar. +1 ayuda.", "Pisaste terreno vigilado. Piensa qué casillas callaban y regresa.", "Los centinelas no perdonan un paso en falso. El camino correcto lo descubres tú.", "El sendero cobra su precio. Búscale otro rumbo: yo no lo revelo.", "Busca tú el camino: yo no lo revelo.", "Pierdes un corazón.", "Te quedan 2 corazones.", "La barra se llena un cuarto.", "¡Barra completa! Recuperas un corazón.", "Fin del juego.", "Demasiados saltos: llegaste en 9 saltos y el mínimo era 5.", "Llegaste al nivel 3 con 640 puntos.", "La presa armada perdona poco. Estuviste cerca. Inténtalo de nuevo.", "Llegaste al último umbral. Pocos lo logran; menos lo cruzan. Vuelve cuando estés listo.", "Se podía en 5 saltos. Estudia la ruta: ahí está la lección.", "Nivel 2. Cruza las ruinas. Cada salto cuenta. +1 ayuda."];
    return L.filter(x => !/[a-z]/.test(window.tx(x).replace(/\b(Level|The|Path|Sentinels|Armed|Prey|Last|Threshold)\b/g, "")) ? false : window.tx(x) === x || /[áéíóúñ¿¡]/.test(window.tx(x))).map(x => x + " → " + window.tx(x)); });
  ok(!en.length, "todas las frases de CLAUDIA y los nombres de nivel están en inglés" + (en.length ? ": " + en.join(" | ") : ""));
  ok(!errores.length, "sin errores de JavaScript" + (errores.length ? ": " + errores[0] : ""));
  await browser.close(); srv.close();
  console.log(fallos ? "\n" + fallos + " fallo(s)" : "\nTodo bien"); process.exit(fallos ? 1 : 0);
})();
