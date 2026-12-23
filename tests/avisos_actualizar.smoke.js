// 2.551 · Actualizar no da de baja el service worker (se perdían las notificaciones) y la suscripción perdida se rehace sola.
// Uso: node tests/avisos_actualizar.smoke.js
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(res)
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
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext(); const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  let nueva = false;
  await ctx.route(/version\.json/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ build: nueva ? "99.1" : fs.readFileSync(path.join(RAIZ, "version.json"), "utf8").match(/"build":"([\d.]+)"/)[1] }) }));
  await page.addInitScript(() => { window.__noBattleIntro = true;
    const u = ServiceWorkerRegistration.prototype.unregister; ServiceWorkerRegistration.prototype.unregister = function(){ sessionStorage.setItem("baja", "1"); return u.call(this); }; });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await page.waitForTimeout(2000);
  nueva = true; await page.reload({ waitUntil: "load" }); await page.waitForTimeout(8000);
  const r = await page.evaluate(async () => ({ baja: sessionStorage.getItem("baja"), upd: sessionStorage.getItem("te-upd"), sw: (await navigator.serviceWorker.getRegistrations()).length }));
  ok(!!r.upd && !r.baja && r.sw === 1, "actualiza sin dar de baja el service worker " + JSON.stringify(r));
  nueva = false; await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500);
  const s = await page.evaluate(async () => {
    const log = []; let sub = null;
    Object.defineProperty(Notification, "permission", { configurable: true, get: () => "granted" });
    const nuevo = () => ({ endpoint: "https://x/1", toJSON: () => ({ endpoint: "https://x/1", keys: { p256dh: "a", auth: "b" } }) });
    PushManager.prototype.getSubscription = async () => sub;
    PushManager.prototype.subscribe = async () => { log.push("subscribe"); return (sub = nuevo()); };
    window.pushRefreshUI = () => {};
    sb.rpc = async n => { log.push(n); return { error: null }; };
    accountProfile = { id: "u" };
    pushMarca(false); await pushAfterLogin(); const sin = log.filter(x => x === "subscribe").length;
    pushMarca(true); await pushAfterLogin();
    return { sin, con: log.filter(x => x === "subscribe").length, reg: log.includes("push_register") };
  });
  ok(s.sin === 0 && s.con === 1 && s.reg, "solo se vuelve a suscribir si estaban activadas " + JSON.stringify(s));
  ok(errores.length === 0, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS: " + fallos : "TODO OK"); process.exit(fallos ? 1 : 0);
})();
