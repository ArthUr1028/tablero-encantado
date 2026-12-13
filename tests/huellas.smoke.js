// 2.406 · Huellas de batalla (clásico): restos bajo las piezas, deterministas con el historial, apagables y ausentes en modo ligero y otras variantes.
// Uso: node tests/huellas.smoke.js
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "application/javascript" : "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 700, height: 1000 } })).newPage();
  const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try { localStorage.clear(); } catch (e) {} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    document.documentElement.classList.remove("intro-abierta"); document.getElementById("mode-play").click();
    const juega = (uci) => { const sq = s => [8 - +s[1], s.charCodeAt(0) - 97], a = sq(uci.slice(0, 2)), z = sq(uci.slice(2));
      commitMove(legalMoves(liveState()).find(m => m.from[0] === a[0] && m.from[1] === a[1] && m.to[0] === z[0] && m.to[1] === z[1])); };
    const empieza = (v) => { if (v) switchVariant(v); else newGame("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", { white: "Yo", black: "Rival", result: "", resultNote: "" }); vsMachine = false; matchStarted = true; matchPaused = false; render(); };
    const n = () => document.querySelectorAll("#board .rubble").length;
    const foto = () => [...document.querySelectorAll("#board .rubble")].map(x => x.parentNode.dataset.r + x.parentNode.dataset.c + x.innerHTML).join("|");
    const out = {};
    const ids = () => [...document.querySelectorAll("#board .rubble .rb")].map(x => x.dataset.k);
    const cuenta = () => { const l = ids(); return { s: l.filter(k => k === "s").length, m: l.filter(k => k === "m").length, x: l.filter(k => k === "x").length }; };
    empieza(); out.inicio = n(); out.casillas = document.querySelectorAll("#board .cell[data-r][data-c]").length;
    ["e2e4", "d7d5", "e4d5"].forEach(juega); out.tras = cuenta();
    out.vuelan = document.querySelectorAll("#crumble-layer .huella .rb").length;
    out.enEspera = document.querySelectorAll("#board .rb.rb-vuela-aun").length;
    out.sinViejo = document.querySelectorAll("#crumble-layer .crumb").length;
    out.z = [...new Set([...document.querySelectorAll("#board .rubble")].map(x => getComputedStyle(x).zIndex))];
    out.zPieza = getComputedStyle(document.querySelector("#board .cell > .piece")).zIndex;
    out.sinPiece = document.querySelectorAll("#board .rubble .piece").length;
    out.centro = rubbleState().nuevos.filter(f => f.k !== "s" && Math.hypot(f.u - .5, f.v - .5) < .25).length;
    const f1 = foto(); const limpia = h => h.replace(/ rb-vuela-aun| rb-marchita|--rb-(d|g0|l0):[^;"]*;?/g, "").replace(/ +(?=[;"])/g, "");
    render(); out.estable = limpia(f1) === limpia(foto()); out.sinDuplicar = document.querySelectorAll("#crumble-layer .huella").length;
    L().cursor--; render(); out.atras = n(); L().cursor++; render(); out.adelante = limpia(f1) === limpia(foto());
    flipped = true; render(); out.girado = ids().length; flipped = false; render();
    ["g8f6", "b1c3", "a7a6", "g1f3"].forEach(juega); out.g4 = getComputedStyle(document.querySelector("#board .rb")).getPropertyValue("--rb-g").trim();
    ["a6a5", "d2d4", "a5a4", "a2a3", "h7h6", "h2h3", "g7g6", "g2g3"].forEach(juega);
    out.tras12 = cuenta();
    for(let k = 0; k < 5; k++) ["f6g8", "f3g1", "g8f6", "g1f3"].forEach(juega);
    out.tras32 = cuenta();
    out.maxCasilla = Math.max(...[...document.querySelectorAll("#board .rubble")].map(x => x.children.length));
    document.getElementById("huellas-toggle").click(); out.apagado = n();
    document.getElementById("huellas-toggle").click(); out.encendido = n();
    LITE.toggle(); render(); out.lite = n(); LITE.toggle(); render();
    // 2.410 · todas las variantes: se juega solo (captura si puede) y se mira que dejen restos y marcas
    out.variantes = {};
    for(const v of ["capablanca", "maharaja", "amazonas", "shatranj", "seirawan", "crazyhouse"]){
      empieza(v); let caps = 0; const formas = new Set(), tipos = new Set(); let fallo = "";
      try{
        for(let k = 0; k < 140 && caps < 14; k++){
          const l = legalMoves(liveState()); if(!l.length || (outcome(liveState()) && outcome(liveState()) !== "normal")) break;
          const cap = l.filter(m => m.capture); const mv = cap.length ? cap[k % cap.length] : l[(k * 7 + 3) % l.length];
          commitMove(mv); if(mv.capture){ caps++; rubbleState(null).marcas.forEach(a => a.forEach(x => formas.add(x.by))); }
        }
      }catch(e){ fallo = String(e); }
      out.variantes[v] = { caps, restos: n(), marcas: document.querySelectorAll("#board .scar").length, formas: [...formas].sort().join(""), fallo, cols: liveState().board[0].length, celdas: document.querySelectorAll("#board .cell").length };
    }
    out.formas = ["p","n","b","r","q","k","a","c","m","H","E","l","f","s","?","X"].map(by => { const s = scarShapes(by, { from: [5,2], to: [4,3] }, 7); return by + (s.length && s.every(q => q.pts.every(pt => pt.every(Number.isFinite))) ? "" : "!"); }).join("");
    const mU = { from: [1,3], to: [4,3], capture: "wp" }, mV = { from: [4,7], to: [4,3], capture: "wp" }, caer = m => rubbleFrags(m, 3, 8).map(f => [f.r, f.c, f.u.toFixed(2), f.v.toFixed(2)].join()).join(";");
    out.azar = caer({ ...mU, azar: true }) === caer({ ...mV, azar: true }); out.dirigido = caer(mU) !== caer(mV);
    // 2.409 · Atomic: vuelan los trozos de todo lo destruido, cráter en el centro y tizne alrededor
    empieza("atomic"); ["b1c3", "a7a6", "c3d5", "a6a5"].forEach(juega); document.querySelectorAll("#crumble-layer .crumb").forEach(x => x.remove()); juega("d5c7");
    const rA = rubbleState(null);
    out.atCaidas = [...new Set(rA.nuevos.map(f => f.r0 + "," + f.c0 + f.color + f.type))].sort();
    out.atPorPieza = [...new Set(out.atCaidas.map(k => rA.nuevos.filter(f => f.r0 + "," + f.c0 + f.color + f.type === k).length))];
    out.atReliquias = rA.nuevos.filter(f => f.vida === Infinity).length;
    out.atEsperas = [...new Set(rA.nuevos.map(f => f.espera > 0))].length;
    out.atEnteras = document.querySelectorAll("#crumble-layer .rb-entera").length;
    out.atViejo = document.querySelectorAll("#crumble-layer .crumb").length;
    const sc = [...document.querySelectorAll("#board .scar")];
    out.atCrater = sc.filter(x => x.dataset.by === "X").map(x => x.parentNode.dataset.r + x.parentNode.dataset.c);
    out.atTizne = sc.filter(x => x.dataset.by === "h").length;
    // 2.409 · Dark: solo en casillas a tu alcance, y sin delatar al atacante que no viste
    const darkMira = () => { const L_ = liveState(), oc = outcome(L_), v = fogViewer(L_, oc), vis = fogVisible(L_, v);
      const fuera = [...document.querySelectorAll("#board .rubble, #board .scar")].filter(x => !vis.has(x.parentNode.dataset.r + "," + x.parentNode.dataset.c)).length;
      const vuelo = [...document.querySelectorAll("#crumble-layer .huella .rb")].length;
      return { v, fuera, vuelo, estado: rubbleState(v) }; };
    empieza("dark"); out.dkFuera = 0;
    ["e2e4", "d7d5", "e4d5", "d8d5"].forEach(u => { juega(u); out.dkFuera += darkMira().fuera; });
    const dk = darkMira(); out.dkVisor = dk.v;
    out.dkBy = [...dk.estado.marcas.values()].flat().map(x => x.by);
    out.dkOculta = scarBy({ from: [3,3], to: [3,3], capture: "wp", hidden: true }, 3, null);
    // la dama captura donde las blancas no ven: mella sin forma
    empieza("dark"); ["a2a3", "e7e5", "a3a4", "d8g5", "a4a5", "g5d2"].forEach(juega);
    const v6 = darkMira(); out.dkLejos = [...v6.estado.marcas.values()].flat().map(x => x.by); out.dkFuera += v6.fuera;
    const velo = +getComputedStyle(document.querySelector("#board .fog-haze")).zIndex, sd = [...document.querySelectorAll("#board .scar")];
    out.dkSobreVelo = sd.length > 0 && sd.every(x => +getComputedStyle(x).zIndex >= velo);
    { const hs = [...document.querySelectorAll("#crumble-layer .huella")]; out.dkMascara = hs.length + ":" + hs.every(g => (g.style.maskImage || g.style.webkitMaskImage || "").indexOf("svg") > 0); }   // 2.487: los trozos en vuelo solo se ven sobre casillas a tu alcance
    // 2.408 · cicatrices: según la pieza atacante, permanentes, bajo trozos y piezas, máximo 2 por casilla
    const marcas = () => [...document.querySelectorAll("#board .scar")].map(x => x.dataset.by + "@" + x.parentNode.dataset.r + x.parentNode.dataset.c);
    empieza(); out.sinMarcas = marcas().length;
    ["e2e4", "d7d5", "e4d5"].forEach(juega); out.m1 = marcas();
    const forma = () => [...document.querySelectorAll("#board .scar")].map(x => x.innerHTML).join("|");
    const s1 = forma(); render(); out.mEstable = s1 === forma(); L().cursor--; render(); out.mAtras = marcas().length; L().cursor++; render();
    ["d8d5", "b1c3"].forEach(juega); out.m2 = marcas();
    ["d5e5", "f1e2", "g8f6", "g1f3", "e5a5", "e1g1", "a5d5", "c3d5"].forEach(juega); out.m3 = marcas();
    for(let k = 0; k < 6; k++) ["b8c6", "d5c3", "c6b8", "c3d5"].forEach(juega);
    out.m4 = marcas(); out.mOp = getComputedStyle(document.querySelector("#board .scar")).opacity;
    const celM = document.querySelector("#board .scar").parentNode;
    out.mOrden = [...celM.children].map(x => x.getAttribute("class").split(" ")[0]);
    LITE.toggle(); render(); out.mLite = marcas().length; LITE.toggle(); render();
    document.getElementById("huellas-toggle").click(); out.mOff = marcas().length; document.getElementById("huellas-toggle").click();
    // captura al paso: los restos van donde cayó el peón
    newGame("rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3", { white: "Yo", black: "Rival", result: "", resultNote: "" }); matchStarted = true; render(); juega("e5d6");
    out.paso = [...new Set(rubbleState().nuevos.map(f => f.r0 + "," + f.c0))];
    return out;
  });
  ok(r.casillas === 64, "las casillas conservan sus coordenadas");
  ok(r.inicio === 0, "sin capturas no hay restos");
  ok(r.tras.s === 5 && r.tras.m === 2 && r.tras.x === 1, "el peón caído deja 5 esquirlas, 2 medianos y 1 reliquia " + JSON.stringify(r.tras));
  ok(r.vuelan === 8 && r.enEspera === 8 && r.sinViejo === 0, "los mismos 8 trozos vuelan; los de reposo esperan a que aterricen " + [r.vuelan, r.enEspera, r.sinViejo]);
  ok(r.z.every(z => +z < +r.zPieza) && r.sinPiece === 0, "en reposo van bajo las piezas y no cuentan como piezas");
  ok(r.centro === 0, "ningún trozo grande descansa en el centro de una casilla");
  ok(r.estable && r.sinDuplicar === 1 && r.atras === 0 && r.adelante && r.girado === 8, "mismos trozos al redibujar, retroceder, avanzar y girar " + [r.estable, r.sinDuplicar, r.atras, r.adelante, r.girado]);
  ok(r.g4 === "1", "a las 4 medias jugadas ya no tienen color (" + r.g4 + ")");
  ok(r.tras12.s === 5 && r.tras12.m === 2 && r.tras12.x === 1, "tras 12 medias jugadas siguen todos los trozos " + JSON.stringify(r.tras12));
  ok(r.tras32.s < 5 && r.tras32.m === 2 && r.tras32.x === 1, "partida larga sin capturas: las esquirlas empiezan a irse; medianos y reliquia siguen " + JSON.stringify(r.tras32));
  ok(r.maxCasilla <= 7, "tope por casilla");
  ok(r.apagado === 0 && r.encendido >= 1, "el interruptor de La Armería los apaga y enciende");
  ok(r.lite === 0, "modo ligero: sin restos");
  for(const [v, x] of Object.entries(r.variantes)) ok(!x.fallo && x.caps > 0 && x.restos > 0 && x.marcas > 0 && !x.formas.includes("!"), v + ": restos y marcas " + JSON.stringify(x));
  ok(!r.formas.includes("!"), "todas las marcas se dibujan " + r.formas);
  ok(r.azar && r.dirigido, "Dark: si no viste la captura, los trozos no dependen de dónde vino el golpe");
  ok(r.atReliquias === 2, "Atomic: 2 reliquias por explosión (" + r.atReliquias + ")");
  ok(r.atCaidas.length === 5 && r.atPorPieza.join() === "5" && r.atEsperas === 2, "Atomic: trozos de todo lo destruido, las vecinas cuando llega la onda " + JSON.stringify(r.atCaidas) + r.atPorPieza);
  ok(r.atEnteras >= 1 && r.atViejo === 0, "Atomic: las vecinas siguen en pie hasta la onda y no hay doble desmoronamiento " + [r.atEnteras, r.atViejo]);
  ok(JSON.stringify(r.atCrater) === '["12"]' && r.atTizne === 8, "Atomic: un cráter y tizne en las 8 vecinas " + [r.atCrater, r.atTizne]);
  ok(r.dkFuera === 0, "Dark: ni trozos ni marcas fuera de tu alcance (" + r.dkFuera + ")");
  ok(r.dkSobreVelo, "Dark: las marcas a tu alcance se perciben a través del velo");
  ok(/^[1-9]\d*:true$/.test(r.dkMascara), "Dark: los trozos en vuelo llevan máscara de casillas a tu alcance (" + r.dkMascara + ")");
  ok(r.dkOculta === "?", "Dark en línea: la jugada oculta no delata atacante");
  console.log("  info Dark", r.dkVisor, r.dkBy, r.dkLejos);
  ok(JSON.stringify(r.paso) === '["3,3"]', "al paso: restos donde estaba el peón " + JSON.stringify(r.paso));
  ok(r.sinMarcas === 0 && JSON.stringify(r.m1) === '["p@33"]', "el peón deja su tajo en la casilla " + JSON.stringify(r.m1));
  ok(r.mEstable && r.mAtras === 0, "la marca no cambia al redibujar y desaparece al retroceder");
  ok(JSON.stringify(r.m2) === '["p@33","q@33"]', "la dama suma la suya " + JSON.stringify(r.m2));
  ok(JSON.stringify(r.m3) === '["q@33","n@33"]', "máximo dos por casilla: sale la más vieja " + JSON.stringify(r.m3));
  ok(JSON.stringify(r.m4) === JSON.stringify(r.m3) && r.mOp === "0.66", "tras muchas jugadas permanecen, atenuadas (" + r.mOp + ")");
  ok(r.mOrden.filter(x => x !== "mugre")[0] === "scar" && r.mOrden.lastIndexOf("mugre") <= 0, "las marcas van debajo de trozos y piezas " + JSON.stringify(r.mOrden));
  ok(r.mLite === 0 && r.mOff === 0, "ni en modo ligero ni con las huellas apagadas");
  ok(errores.length === 0, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close();
  console.log(fallos ? "\n" + fallos + " fallo(s)" : "\nTodo en orden"); process.exit(fallos ? 1 : 0);
})();
