const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(res)
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
const FRAMES = process.env.FRAMES;
async function abrir(browser, reducir) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DSF || 1), reducedMotion: reducir ? "reduce" : "no-preference" });
  const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await page.waitForTimeout(300);
  return { page, errores };
}
// 2.462: CLAUDIA espera la investidura de la Proscrita; en Atomic la pieza rival se carga antes de moverse.
// Uso: node tests/magia_completa.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const { page, errores } = await abrir(browser, false);
  await page.mouse.click(5, 5);
  // Throneless con negras: CLAUDIA abre solo cuando termina la investidura
  await page.evaluate(() => { document.getElementById("mode-play").click(); switchVariant("throneless"); machineHumanColor = "b"; machineLevel = 0; matchStarted = true; matchPaused = false; render(); });
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => game.sans.length === 0), "antes de elegir, CLAUDIA no mueve");
  await page.evaluate(() => { window.__t = performance.now(); tqPickAt(1, 4); });
  await page.waitForTimeout(5000);
  ok(await page.evaluate(() => game.sans.length === 0), "a los 5 s (investidura y audio) aún no mueve");
  await page.waitForFunction(() => game.sans.length === 1, null, { timeout: 20000 }).catch(() => {});
  ok(await page.evaluate(() => game.sans.length === 1 && performance.now() - __t > 5500), "después sí abre " + await page.evaluate(() => ((performance.now() - __t) / 1000).toFixed(1) + " s"));
  // 2.464: tras tu Desvelo, CLAUDIA espera
  await page.waitForFunction(() => liveState().turn === "b" && !machineThinking);
  await page.evaluate(() => tryMove([1, 3], [3, 3]));
  await page.waitForFunction(() => game.sans.length === 3 && !machineThinking, null, { timeout: 20000 });
  await page.evaluate(() => { window.__t = performance.now(); document.getElementById("tq-reveal").click(); });
  await page.waitForTimeout(4500);
  ok(await page.evaluate(() => game.sans.length === 4), "Desvelo: a los 4,5 s aún no responde");
  await page.waitForFunction(() => game.sans.length === 5, null, { timeout: 20000 }).catch(() => {});
  ok(await page.evaluate(() => game.sans.length === 5), "Desvelo: después sí responde");
  // Atomic contra CLAUDIA
  await page.evaluate(() => { switchVariant("atomic"); vsMachine = true; machineHumanColor = "b"; matchStarted = false; render(); });
  const jugada = () => page.evaluate(() => legalMoves(liveState()).find(m => m.from[0] === 7 && m.from[1] === 6));
  await page.evaluate(() => { matchStarted = true; matchPaused = false; machineThinking = true; render(); commitMove(legalMoves(liveState()).find(m => m.from[0] === 7 && m.from[1] === 6)); machineThinking = false; });
  await page.waitForTimeout(700);
  let e = await page.evaluate(() => ({ n: game.sans.length, sel: !!document.querySelector('#board .cell[data-r="7"][data-c="6"].sel .atom-sel'), rayo: !!document.querySelector('#board .cell[data-r="7"][data-c="6"] .atom-carga') }));
  ok(e.n === 0 && e.sel && e.rayo, "CLAUDIA: la pieza se carga (chispas y rayos) antes de moverse " + JSON.stringify(e));
  await page.waitForTimeout(1300);
  ok(await page.evaluate(() => game.sans.length === 1 && !ATOM_RIVAL && !document.querySelector("#board .atom-sel")), "luego mueve y la carga se apaga");
  // en vivo (rival del Clan), partida simulada
  await page.evaluate(() => { vsMachine = false; newGame(VARIANT_START.atomic, { white: "Rival", black: "Yo", result: "", resultNote: "" }); matchStarted = true; matchPaused = false;
    liveGame = { id: "x", myColor: "b", plyCount: 0, asyncDays: 3, opponentName: "Rival" }; render(); handleRemoteMove({ new: { game_id: "x", ply: 1, san: "Nf3" } }); handleRemoteMove({ new: { game_id: "x", ply: 1, san: "Nf3" } }); });
  await page.waitForTimeout(600);
  ok(await page.evaluate(() => game.sans.length === 0 && !!document.querySelector("#board .cell.sel .atom-sel")), "Clan en vivo: se carga antes de mover");
  await page.waitForTimeout(1500);
  ok(await page.evaluate(() => game.sans.join() === "Nf3"), "Clan en vivo: se aplica una sola vez");
  // al abrir una asíncrona se repite la jugada, también con carga
  await page.evaluate(() => liveReplayRival()); await page.waitForTimeout(1700);
  ok(await page.evaluate(() => game.cursor === 0 && !!document.querySelector("#board .cell.sel .atom-sel")), "asíncrona: la repetición también carga");
  await page.waitForTimeout(1600);
  ok(await page.evaluate(() => game.cursor === 1), "asíncrona: termina en la posición actual");
  ok(errores.length === 0, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS: " + fallos : "TODO OK"); process.exit(fallos ? 1 : 0);
})();
