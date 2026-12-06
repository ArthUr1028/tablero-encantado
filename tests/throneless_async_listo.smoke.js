// 2.472: en una asíncrona turn_started_at ya viene puesto al aceptar el reto; «listo» debe depender de los DOS sobres, no del reloj.
// Uso: node tests/throneless_async_listo.smoke.js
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
  let sobres = [{ color: "w", square: "d2" }];   // solo yo (blancas) he sellado
  await page.exposeFunction("srvSobres", (f, a) => f === "throneless_elegir" ? { data: { turn_started_at: null } } : { data: sobres });
  await page.evaluate(() => {
    accountProfile = { id: "w", display_name: "w" };
    sb.rpc = (f, a) => srvSobres(f, a);
    vsMachine = false; currentMode = "play"; newGame(tqInicio({ w: "d2", b: null }), { white: "w", black: "b", result: "", resultNote: "" }); matchStarted = true; matchPaused = false;
    liveGame = { id: "g", myColor: "w", variant: "throneless", whiteId: "w", blackId: "b", opponentName: "Fernando", plyCount: 0, timeInitialSec: null, tq: { w: "d2", b: null, ready: false } };
    render();
  });
  // 1) EN VIVO (sin asyncDays): turn_started_at puesto pero un solo sobre -> no está listo, no se mueve.
  await page.evaluate(() => applyGameRow({ id: "g", turn_started_at: new Date().toISOString(), status: "en_curso" }));
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => tqSinSobres()), "en vivo, un solo sobre: NO está listo");
  ok(await page.evaluate(() => { tryMove([6, 4], [4, 4]); return game.sans.length === 0; }), "en vivo no deja mover");
  // 2) ASÍNCRONA: las blancas con su sobre sellado mueven sin esperar a Fernando.
  await page.evaluate(() => { liveGame.asyncDays = 3; render(); });
  ok(await page.evaluate(() => !tqSinSobres() && !tqPickPending()), "asíncrona: blancas ya selladas, sin espera");
  ok(await page.evaluate(() => { tryMove([6, 4], [4, 4]); return game.sans.length === 1; }), "asíncrona: las blancas mueven");
  // 3) Las negras (asíncrona) sellan DESPUÉS de la primera jugada blanca.
  await page.evaluate(() => {
    accountProfile = { id: "b", display_name: "b" };
    newGame(tqInicio({ w: null, b: null }), { white: "w", black: "b", result: "", resultNote: "" }); matchStarted = true; matchPaused = false;
    liveGame = { id: "g", myColor: "b", variant: "throneless", whiteId: "w", blackId: "b", opponentName: "Arthur", plyCount: 1, timeInitialSec: null, asyncDays: 3, tq: { w: null, b: null, ready: false } };
    applySanList(tqInicio({ w: null, b: null }), ["e4"], { white: "w", black: "b", result: "", resultNote: "" });
    matchStarted = true; matchPaused = false; flipped = true; render();
  });
  ok(await page.evaluate(() => game.sans.length === 1 && tqPickPending()), "negras: tras e4 aún pueden elegir Proscrita");
  ok(await page.evaluate(() => { tryMove([1, 4], [3, 4]); return game.sans.length === 1; }), "negras no mueven sin sellar");
  await page.evaluate(() => tqPickAt(1, 3)); await page.waitForTimeout(300);
  ok(await page.evaluate(() => liveGame.tq.b === "d7" && !tqPickPending()), "negras selladas tras e4");
  ok(await page.evaluate(() => { tryMove([1, 4], [3, 4]); return game.sans.length === 2; }), "negras mueven tras sellar");
  ok(errores.length === 0, "sin errores de página" + (errores.length ? ": " + errores[0] : ""));
  await browser.close(); srv.close();
  console.log(fallos ? "\n" + fallos + " fallo(s)" : "\ntodo bien");
  process.exit(fallos ? 1 : 0);
})();
