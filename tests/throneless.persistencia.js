const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
// Throneless Queen: recargar la página conserva los secretos (se reconstruyen desde startFEN + jugadas) y reiniciar vuelve a pedir la elección.
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try { if (!sessionStorage.getItem("tqlimpio")) { localStorage.clear(); sessionStorage.setItem("tqlimpio", "1"); } } catch (e) {} });
  const url = "http://127.0.0.1:" + srv.address().port + "/index.html?intro=0";
  const abrir = async () => { await page.goto(url, { waitUntil: "load" }); await page.waitForTimeout(1500);
    await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); }); await page.waitForTimeout(300); };
  await abrir();
  await page.evaluate(() => document.getElementById("mode-play").click());
  await page.evaluate(() => document.getElementById("variant-throneless").click()); await page.waitForTimeout(300);
  await page.evaluate(() => { machineLevel = 0; });
  await page.dispatchEvent('#board .cell[data-r="6"][data-c="4"]', "pointerdown", { bubbles: true, pointerType: "mouse", pointerId: 1 });
  await page.waitForTimeout(300);
  await page.evaluate(() => { matchStarted = true; matchPaused = false; render(); });
  await page.evaluate(() => tryMove([6, 3], [4, 3]));
  await page.waitForFunction(() => game.sans.length >= 2, null, { timeout: 25000 }).catch(() => {});
  await page.waitForFunction(() => liveState().turn === "w" && !machineThinking, null, { timeout: 10000 }).catch(() => {});
  await page.evaluate(() => document.getElementById("tq-reveal").click()); await page.waitForTimeout(600);
  const antes = await page.evaluate(() => ({ fen: toFEN(liveState()), sans: game.sans.slice(), start: game.startFEN }));
  ok(/Q\*e2/.test(antes.sans.join(" ")), "se jugó el Desvelo: " + antes.sans.join(" "));
  await abrir();
  const desp = await page.evaluate(() => ({ v: variantOf(liveState().board), fen: toFEN(liveState()), sans: game.sans.slice(), start: game.startFEN, q: liveState().board[6][4] }));
  ok(desp.v === "throneless", "tras recargar sigue la variante");
  ok(desp.start === antes.start, "startFEN (con secretos) se conserva");
  ok(desp.sans.join(" ") === antes.sans.join(" "), "las jugadas, incluido el Desvelo, se conservan");
  ok(desp.fen === antes.fen, "la posición idéntica tras recargar");
  ok(desp.q === "wq", "e2 sigue siendo dama blanca");
  // reiniciar (sin recargar): partida empezada, el botón Reiniciar vuelve a pedir la elección y no ofrece menú por FEN
  await page.evaluate(() => document.getElementById("mode-play").click()); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById("variant-clasica").click()); await page.waitForTimeout(300); await page.evaluate(() => document.getElementById("variant-throneless").click()); await page.waitForTimeout(300);
  await page.evaluate(() => { machineLevel = 0; });
  await page.dispatchEvent('#board .cell[data-r="6"][data-c="3"]', "pointerdown", { bubbles: true, pointerType: "mouse", pointerId: 1 });
  await page.waitForTimeout(300);
  await page.evaluate(() => { matchStarted = true; matchPaused = false; render(); });
  await page.evaluate(() => tryMove([6, 4], [4, 4]));
  await page.waitForFunction(() => game.sans.length >= 2, null, { timeout: 25000 }).catch(() => {});
  await page.waitForFunction(() => liveState().turn === "w" && !machineThinking, null, { timeout: 10000 }).catch(() => {});
  ok(await page.evaluate(() => game.sans.length >= 2 && /tq:d2\./.test(game.startFEN)), "partida en curso con secreto en d2 " + await page.evaluate(() => game.sans.join(" ") + " | " + game.startFEN));
  await page.evaluate(() => { window.confirm = () => true; document.getElementById("match-start").click(); }); await page.waitForTimeout(800);
  const rei = await page.evaluate(() => ({ pick: tqPickPending(), start: game.startFEN, n: game.sans.length, menu: !!document.querySelector(".restart-choice, #restart-choice") }));
  ok(rei.n === 0 && rei.pick === true && /tq:-\.-$/.test(rei.start), "reiniciar deja la partida limpia y pide elegir Proscrita " + JSON.stringify(rei));
  ok(!rei.menu, "sin menú de reinicio por FEN");
  ok(errores.length === 0, "sin errores de JavaScript" + (errores.length ? ": " + errores[0] : ""));
  await browser.close(); srv.close();
  console.log(fallos ? "\nFALLAS: " + fallos : "\ntodo bien"); process.exit(fallos ? 1 : 0);
})();
