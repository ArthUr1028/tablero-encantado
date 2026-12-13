const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" }); fs.createReadStream(f).pipe(res)
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
const SHOTS = process.env.SHOTS;
async function abrir(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await page.waitForTimeout(300);
  return { page, errores };
}
// The Throneless Queen en el Reto de CLAUDIA (2.442). Uso: node tests/throneless_reto.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  for (const color of ["w", "b"]) {
    const { page, errores } = await abrir(browser);
    const a = await page.evaluate(async color => {
      document.getElementById("mode-play").click(); const antes = vsMachine;
      retoActive = { variant: "throneless", level: retoLevelFor("throneless", color), color, ended: false };
      switchVariant("throneless"); retoApplyRuntime(retoActive); resetClock(); flipped = color === "b"; matchStarted = true; matchPaused = false; render();
      const t0 = clockMs.w + clockMs.b; await new Promise(r => setTimeout(r, 1500));
      return { antes, pick: tqPickPending(), quieto: clockMs.w + clockMs.b === t0, jugadas: game.sans.length };
    }, color);
    if (color === "w") ok(a.pick && a.quieto && a.jugadas === 0, color + ": pide elegir y ni el reloj ni claudIA avanzan " + JSON.stringify(a));
    else {   // 2.477: con negras, CLAUDIA (blancas) nombra a la suya y mueve primero; tú eliges tras su primera jugada
      ok(!a.pick, color + ": al empezar no se pide elegir (CLAUDIA abre) " + JSON.stringify(a));
      await page.waitForFunction(() => game.sans.length >= 1 && tqPickPending(), null, { timeout: 25000 }).catch(() => {});
      const c2 = await page.evaluate(async () => { const t0 = clockMs.w + clockMs.b; await new Promise(r => setTimeout(r, 1200)); return { pick: tqPickPending(), quieto: clockMs.w + clockMs.b === t0, jugadas: game.sans.length, ella: tqSellado("w") }; });
      ok(c2.pick && c2.quieto && c2.jugadas === 1 && c2.ella, color + ": tras su primera jugada pides elegir, el reloj espera y su Proscrita ya está sellada " + JSON.stringify(c2));
    }
    await page.evaluate(c => { tqPickAt(c === "w" ? 6 : 1, 4); retoSave(); }, color);
    if (color === "b") await page.evaluate(() => { const m = legalMoves(liveState()).find(x => !x.reveal); if (m) commitMove(m); });
    else await page.evaluate(() => commitMove(legalMoves(liveState()).find(m => m.reveal)));
    const b = await page.evaluate(() => {
      retoSave(); const guardado = retoActive; retoActive = null; retoRestore(); const restaurado = !!retoActive;
      const sans = retoSans("throneless"), rp = retoReplay("throneless", sans), n = game.sans.length, fen = toFEN(game.states[n]);
      applySanList(rp.start, rp.sans, { white: "a", black: "b", result: "", resultNote: "" });
      return { restaurado, sans, igual: game.sans.length === n && toFEN(game.states[n]) === fen };
    });
    ok(b.restaurado, color + ": el reto se reanuda tras recargar");
    ok(b.igual && /^tq:/.test(b.sans[0]) && b.sans[0].length <= 16, color + ": la partida guardada se reproduce " + JSON.stringify(b.sans));
    ok(!errores.length, "sin errores " + errores.join("|"));
    await page.context().close();
  }
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
