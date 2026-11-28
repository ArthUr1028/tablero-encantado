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
    empieza("atomic"); ["e2e4", "d7d5", "e4d5"].forEach(juega); out.atomic = n();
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
  ok(r.tras12.s === 0 && r.tras12.x === 1, "tras 12 medias jugadas no quedan esquirlas y sigue la reliquia " + JSON.stringify(r.tras12));
  ok(r.tras32.s === 0 && r.tras32.m === 0 && r.tras32.x === 1, "partida larga sin capturas: queda la reliquia " + JSON.stringify(r.tras32));
  ok(r.maxCasilla <= 7, "tope por casilla");
  ok(r.apagado === 0 && r.encendido >= 1, "el interruptor de La Armería los apaga y enciende");
  ok(r.lite === 0, "modo ligero: sin restos");
  ok(r.atomic === 0, "Atomic todavía sin restos (etapa 3)");
  ok(JSON.stringify(r.paso) === '["3,3"]', "al paso: restos donde estaba el peón " + JSON.stringify(r.paso));
  ok(errores.length === 0, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close();
  console.log(fallos ? "\n" + fallos + " fallo(s)" : "\nTodo en orden"); process.exit(fallos ? 1 : 0);
})();
