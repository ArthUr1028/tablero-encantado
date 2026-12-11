// 2.475: en una asíncrona de Throneless, tras desvelar (o perder) a la Proscrita, el juego NO debe volver a pedir «Elige tu Proscrita».
// Antes, tqPickPending() en asíncronas miraba si el tablero aún tenía Proscrita oculta (board.tq[me]); al desvelarla queda en null y se trababa.
// Uso: node tests/throneless_async_desvelo.smoke.js
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await page.exposeFunction("srvSobres", (f, a) => ({ data: [] }));
  const abrir = (yo, sans, sobres) => page.evaluate(([yo, sans, sobres]) => {
    accountProfile = { id: yo, display_name: yo };
    sb.rpc = (f, a) => srvSobres(f, a);
    vsMachine = false; currentMode = "play";
    const meta = { white: "w", black: "b", result: "", resultNote: "" };
    liveGame = null;   // newGame/applySanList no hacen nada con una partida en vivo abierta
    applySanList(tqInicio(sobres), sans, meta);
    liveGame = { id: "g", myColor: yo, variant: "throneless", whiteId: "w", blackId: "b", opponentName: "rival", plyCount: sans.length, timeInitialSec: null, asyncDays: 3, tq: { w: sobres.w, b: sobres.b, ready: !!(sobres.w && sobres.b) } };
    matchStarted = true; matchPaused = false; flipped = yo === "b"; render();
  }, [yo, sans, sobres]);
  const sanDesvelo = await (async () => {
    await abrir("w", ["e4", "e5"], { w: "d2", b: null });
    return page.evaluate(() => { const mv = legalMoves(liveState()).find(m => m.reveal); return mv ? toSAN(liveState(), mv, legalMoves(liveState())) : null; }).catch(() => null);
  })();
  const SAN = sanDesvelo || "Q*d2";
  // 1) Blancas desvelan en d2 y las negras contestan: le toca a blancas, NO debe pedir Proscrita y debe dejar mover.
  await abrir("w", ["e4", "e5", SAN, "Nc6"], { w: "d2", b: null });
  ok(await page.evaluate(() => game.sans.length === 4 && liveState().board[6][3] === "wq"), "la dama desvelada está en d2 (" + SAN + ")");
  ok(await page.evaluate(() => !tqPickPending()), "tras desvelar ya no pide «Elige tu Proscrita»");
  ok(await page.evaluate(() => document.getElementById("tq-msg").textContent !== "Elige tu Proscrita"), "la franja no dice «Elige tu Proscrita»");
  ok(await page.evaluate(() => { tryMove([7, 6], [5, 5]); return game.sans.length === 5; }), "las blancas pueden seguir moviendo tras el Desvelo");
  // 2) Negras con su Proscrita capturada (oculta): tampoco se traban.
  await abrir("b", ["e4", "d5", "exd5", "Nf6"], { w: null, b: "d7" });
  ok(await page.evaluate(() => liveState().board.tq.b === null && liveState().turn === "w"), "la Proscrita negra (d7→d5) fue capturada");
  await abrir("b", ["e4", "d5", "exd5", "Nf6", "Nf3"], { w: null, b: "d7" });
  ok(await page.evaluate(() => !tqPickPending()), "negras sin Proscrita (capturada) no vuelven a elegir");
  ok(await page.evaluate(() => { tryMove([1, 4], [3, 4]); return game.sans.length === 6; }), "las negras pueden mover");
  // 3) Lo de la 2.472 sigue: las negras aún sin sobre, tras e4, sí eligen.
  await abrir("b", ["e4"], { w: null, b: null });
  ok(await page.evaluate(() => tqPickPending()), "negras sin sobre tras e4: sí pide elegir");
  ok(errores.length === 0, "sin errores de página" + (errores.length ? ": " + errores[0] : ""));
  await browser.close(); srv.close();
  console.log(fallos ? "\n" + fallos + " fallo(s)" : "\ntodo bien");
  process.exit(fallos ? 1 : 0);
})();
