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
    empieza(); out.inicio = n();
    ["e2e4", "d7d5", "e4d5"].forEach(juega); out.tras = n();
    const cel = document.querySelector('#board .cell[data-r="3"][data-c="3"]');
    out.casilla = !!cel.querySelector(":scope > .rubble"); out.trozos = cel.querySelectorAll(".rb").length;
    out.z = [getComputedStyle(cel.querySelector(".rubble")).zIndex, getComputedStyle(cel.querySelector(":scope > .piece")).zIndex];
    out.sinPiece = document.querySelectorAll("#board .rubble .piece").length;
    const f1 = foto(); render(); out.estable = f1 === foto();
    L().cursor--; render(); out.atras = n(); L().cursor++; render(); out.adelante = f1 === foto();
    ["g8f6", "b1c3", "a7a6", "g1f3", "a6a5", "d2d4", "a5a4", "a2a3", "h7h6", "h2h3", "g7g6", "g2g3"].forEach(juega);
    out.gastados = document.querySelectorAll("#board .rb").length;
    document.getElementById("huellas-toggle").click(); out.apagado = n();
    document.getElementById("huellas-toggle").click(); out.encendido = n();
    LITE.toggle(); render(); out.lite = n(); LITE.toggle(); render();
    empieza("atomic"); ["e2e4", "d7d5", "e4d5"].forEach(juega); out.atomic = n();
    // captura al paso: los restos van donde cayó el peón
    newGame("rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3", { white: "Yo", black: "Rival", result: "", resultNote: "" }); matchStarted = true; render(); juega("e5d6");
    out.paso = [...document.querySelectorAll("#board .rubble")].map(x => x.parentNode.dataset.r + "," + x.parentNode.dataset.c);
    return out;
  });
  ok(r.inicio === 0, "sin capturas no hay restos");
  ok(r.tras === 1 && r.casilla && r.trozos === 3, "el peón caído deja 3 trozos en su casilla (" + r.trozos + ")");
  ok(+r.z[0] < +r.z[1] && r.sinPiece === 0, "los restos van bajo la pieza y no cuentan como piezas");
  ok(r.estable && r.atras === 0 && r.adelante, "misma forma al redibujar, retroceder y avanzar");
  ok(r.gastados === 2, "tras 12 jugadas quedan 2 piedritas (" + r.gastados + ")");
  ok(r.apagado === 0 && r.encendido === 1, "el interruptor de La Armería los apaga y enciende");
  ok(r.lite === 0, "modo ligero: sin restos");
  ok(r.atomic === 0, "Atomic todavía sin restos (etapa 3)");
  ok(JSON.stringify(r.paso) === '["3,3"]', "al paso: restos donde estaba el peón " + JSON.stringify(r.paso));
  ok(errores.length === 0, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close();
  console.log(fallos ? "\n" + fallos + " fallo(s)" : "\nTodo en orden"); process.exit(fallos ? 1 : 0);
})();
