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
// The Throneless Queen (2.445; solo en el Reto desde 2.451): la voz de CLAUDIA. Uso: node tests/throneless_voz.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const { page, errores } = await abrir(browser);
  await page.evaluate(() => { window.__dicho = []; window.showGlobalToast = (t, o) => { if(o && o.voice) __dicho.push(t); };
    document.getElementById("mode-play").click(); switchVariant("throneless"); machineLevel = 0; retoActive = { variant: "throneless", color: "w", level: 0, duelo: false }; tqPickAt(6, 4); matchStarted = true; matchPaused = false; render(); });
  await page.waitForTimeout(4700);
  ok(await page.evaluate(() => TQ_VOZ.pick.includes(__dicho[0])), "comenta tu elección");
  await page.evaluate(() => commitMove(legalMoves(liveState()).find(m => m.reveal)));
  await page.waitForTimeout(2600);
  ok(await page.evaluate(() => __dicho.some(t => TQ_VOZ.yourReveal.includes(t))), "comenta tu desvelo");
  const r = await page.evaluate(() => {
    const pos = liveState(), peon = { from: [1, 0], to: [3, 0], capture: "wp" };
    const rival = { ...pos, turn: machineHumanColor === "w" ? "b" : "w" };
    tqVozUlt = -99; return tqVoz(rival, peon, "normal");
  });
  ok(r, "habla cuando captura un peón");
  ok(await page.evaluate(() => { retoActive = null; tqVozUlt = -99; const pos = liveState();
    return !tqVoz({ ...pos, turn: machineHumanColor === "w" ? "b" : "w" }, { from: [1, 0], to: [3, 0], capture: "wp" }, "normal"); }), "fuera del Reto no habla");
  ok(!errores.length, "sin errores " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
