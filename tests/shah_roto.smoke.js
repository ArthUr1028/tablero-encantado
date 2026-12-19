// 2.509 · Shatranj: al mate la ficha ENTERA del shah se parte en dos mitades que se separan (también cuando el dibujo está volteado hacia el centro).
// Uso: node tests/shah_roto.smoke.js   (necesita playwright-core y un Chromium; busca /opt/node-tools)
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  const t = f.endsWith(".js") ? "application/javascript" : f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream";
  res.writeHead(200, { "Content-Type": t }); fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 700, height: 1000 } })).newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try { localStorage.clear(); } catch (e) {} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" }); await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  // mate en a8 (mitad izquierda) y en h8 (mitad derecha): [fen, desde, hasta]
  const casos = [["s7/8/1R6/8/8/8/8/2R1S3 w - - 0 1", [7, 2], [7, 0], "a8"], ["7s/8/6R1/8/8/8/8/4SR2 w - - 0 1", [7, 5], [7, 7], "h8"],
    ["s7/2S5/8/8/8/4L2p/7P/8 w - - 0 1", [5, 4], [3, 2], "a8 (rey ahogado: en Shatranj también pierde)"]];
  for (const [fen, de, a, nombre] of casos) {
    const r = await page.evaluate(async ([fen, de, a]) => {
      document.getElementById("mate-fx")?.remove(); switchVariant("shatranj");
      newGame(fen, { white: "Yo", black: "Rival", result: "", resultNote: "" }); matchStarted = true; currentMode = "play"; render();
      const antes = document.querySelectorAll("#board .piece.rey-roto").length;
      const mv = legalMoves(liveState()).find(m => m.from[0] === de[0] && m.from[1] === de[1] && m.to[0] === a[0] && m.to[1] === a[1]);
      if (!mv) return { sinJugada: true };
      commitMove(mv); await new Promise(r => setTimeout(r, 1300));
      const p = document.querySelector("#board .cell.mate-king .piece.rey-roto"); if (!p) return { antes, roto: false };
      const A = p.querySelector(":scope > .rr-a"), B = p.querySelector(":scope > .rr-b"), cs = e => getComputedStyle(e), tx = e => parseFloat(cs(e).translate) || 0;
      // x de cada mitad en pantalla: el centro del trozo visible = centro de la caja + desplazamiento de su mitad (a izquierda o derecha de la grieta, mirando el dibujo volteado o no)
      const volteado = p.classList.contains("n-face-r");
      const izq = volteado ? B : A, der = volteado ? A : B;   // con el volteo la mitad «a» queda a la derecha
      return { antes, roto: true, oc: outcome(liveState()), volteado, desplIzq: tx(izq), desplDer: tx(der), mitades: p.querySelectorAll(":scope > svg").length };
    }, [fen, de, a]);
    ok(!r.sinJugada && r.antes === 0 && r.roto && r.oc === "checkmate", "Shatranj " + nombre + ": antes del mate el shah está entero y tras el mate queda partido");
    ok(r.mitades === 2, "  la ficha se parte en dos mitades (cada una con su arcilla): " + r.mitades);
    ok(r.desplIzq < 0 && r.desplDer > 0, "  cada mitad se separa hacia su lado visible, no hacia la otra (izq " + r.desplIzq + "px, der " + r.desplDer + "px, volteado " + r.volteado + ")");
  }
  // el rey del ajedrez de siempre no cambia
  const rc = await page.evaluate(async () => {
    document.getElementById("mate-fx")?.remove(); switchVariant("clasico");
    newGame("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", { white: "Yo", black: "Rival", result: "", resultNote: "" }); matchStarted = true; currentMode = "play"; render();
    commitMove(legalMoves(liveState()).find(m => m.from[0] === 7 && m.from[1] === 0 && m.to[0] === 0 && m.to[1] === 0)); await new Promise(r => setTimeout(r, 1300));
    const p = document.querySelector("#board .cell.mate-king .piece.rey-roto"); if (!p) return null;
    return { a: parseFloat(getComputedStyle(p.querySelector(":scope > .rr-a")).translate), b: parseFloat(getComputedStyle(p.querySelector(":scope > .rr-b")).translate), volteado: p.classList.contains("n-face-r") };
  });
  ok(rc && !rc.volteado && rc.a < 0 && rc.b > 0, "ajedrez clásico: el rey se parte como antes (" + JSON.stringify(rc) + ")");
  // el ahogado del ajedrez de siempre son tablas: nada se parte
  const ah = await page.evaluate(async () => {
    document.getElementById("mate-fx")?.remove(); switchVariant("clasico");
    newGame("7k/8/6K1/8/8/8/8/5Q2 w - - 0 1", { white: "Yo", black: "Rival", result: "", resultNote: "" }); matchStarted = true; currentMode = "play"; render();
    commitMove(legalMoves(liveState()).find(m => m.from[0] === 7 && m.from[1] === 5 && m.to[0] === 1 && m.to[1] === 5)); await new Promise(r => setTimeout(r, 1300));
    return { oc: outcome(liveState()), roto: !!document.querySelector("#board .piece.rey-roto") };
  });
  ok(ah.oc === "stalemate" && !ah.roto, "ajedrez clásico: el rey ahogado (tablas) no se parte " + JSON.stringify(ah));
  ok(errores.length === 0, "sin errores de la página " + errores.slice(0, 2));
  await browser.close(); srv.close();
  console.log(fallos ? "\nHAY " + fallos + " FALLO(S)" : "\nTodo bien"); process.exit(fallos ? 1 : 0);
})();
