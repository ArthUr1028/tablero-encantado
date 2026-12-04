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
// The Throneless Queen (2.444): tras retroceder y jugar otra cosa (rama), la Proscrita se puede desvelar. Uso: node tests/throneless_rama.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const { page, errores } = await abrir(browser);
  await page.evaluate(() => { document.getElementById("mode-play").click(); switchVariant("throneless"); machineLevel = 0; tqPickAt(6, 4); matchStarted = true; matchPaused = false; render(); });
  const listo = n => page.waitForFunction(n => L().cursor >= n && liveState().turn === "w" && !machineThinking, n, { timeout: 30000 });
  await page.evaluate(() => tryMove([6, 3], [4, 3])); await listo(2);
  await page.evaluate(() => tryMove([6, 0], [5, 0])); await listo(4);
  const boton = () => page.evaluate(() => !document.getElementById("tq-reveal").hidden);
  await page.evaluate(() => { L().cursor = 2; selected = null; render(); });
  ok(await boton(), "al retroceder (en tu turno) el botón sigue disponible");
  await page.evaluate(() => tryMove([6, 7], [5, 7])); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!branch), "jugar otra cosa abre una variante");
  await page.waitForFunction(() => liveState().turn === "w" && !machineThinking, null, { timeout: 30000 });
  ok(await boton(), "dentro de la variante aparece «Desvelar»");
  await page.evaluate(() => document.getElementById("tq-reveal").click()); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !!branch && branch.sans.some(x => x.startsWith("Q*"))), "y desvela dentro de la variante");
  ok(!errores.length, "sin errores " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
