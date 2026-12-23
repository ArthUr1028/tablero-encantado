// 2.548 · Al repasar: ▶, «Reproducir» y la flecha animan igual; en Atomic la pieza se carga (con sonido) antes de moverse. Además, lemas en inglés.
// Uso: node tests/repaso_adelante.smoke.js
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
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const { page, errores } = await abrir(browser, false);
  await page.evaluate(() => {
    const P = AudioContext.prototype, crear = P.createBufferSource; window.__log = [];
    P.createBufferSource = function(){ const s = crear.call(this), ini = s.start;
      s.start = function(...a){ if(s.buffer && Math.abs(s.buffer.duration - 1.6) < .06) __log.push("energia"); return ini.apply(s, a); }; return s; };
    window.__partida = variante => {
      document.getElementById("mode-play").click(); switchVariant(variante); vsMachine = false; matchStarted = true; matchPaused = false; render();
    };
  });
  await page.mouse.click(5, 5); await page.waitForTimeout(600);
  const juega = async (desde, hasta) => { for(const [r, c] of [desde, hasta]){ await page.locator(`#board .cell[data-r="${r}"][data-c="${c}"]`).click(); await page.waitForTimeout(200); } };
  const est = () => page.evaluate(() => ({ cur: L().cursor, carga: !!document.querySelector("#board .atom-sel"), log: __log.slice() }));
  const prepara = async v => { await page.evaluate(v => __partida(v), v); await juega([6,4],[4,4]); await juega([1,4],[3,4]); await juega([7,6],[5,5]);
    await page.evaluate(() => { L().cursor = 0; selected = null; render(); __log.length = 0; window.__anim = 0;
      if(!window.__obs){ window.__obs = 1; const f = window.render; window.render = function(){ if(animFrom) __anim++; return f.apply(this, arguments); }; } }); await page.waitForTimeout(400); };
  await prepara("clasico");
  await page.locator("#nav-next").evaluate(b => b.click()); await page.waitForTimeout(100);
  let e = await est(); ok(e.cur === 1 && await page.evaluate(() => __anim) === 1, "clásico: ▶ avanza y anima " + JSON.stringify(e));
  await prepara("atomic");
  await page.locator("#nav-next").evaluate(b => b.click()); await page.waitForTimeout(300);
  e = await est(); ok(e.cur === 0 && e.carga && e.log.length === 1, "atomic: ▶ carga y suena antes de mover " + JSON.stringify(e));
  await page.waitForTimeout(1800);
  e = await est(); ok(e.cur === 1 && !e.carga, "atomic: tras la carga, la pieza se mueve " + JSON.stringify(e));
  await page.locator("#nav-next").evaluate(b => b.click()); await page.waitForTimeout(150);
  await page.locator("#nav-next").evaluate(b => b.click()); await page.waitForTimeout(100);
  e = await est(); ok(e.cur === 2 && !e.carga, "atomic: un segundo toque completa sin esperar " + JSON.stringify(e));
  await page.locator("#nav-next").evaluate(b => b.click()); await page.waitForTimeout(200);
  await page.locator("#nav-prev").evaluate(b => b.click()); await page.waitForTimeout(2200);
  e = await est(); ok(e.cur === 1 && !e.carga, "atomic: retroceder cancela la carga " + JSON.stringify(e));
  await page.evaluate(() => { L().cursor = 0; render(); __log.length = 0; document.getElementById("op-play").click(); });
  await page.waitForTimeout(10000);
  e = await est(); ok(e.cur === 3 && e.log.length === 3, "atomic: «Reproducir» carga las tres jugadas " + JSON.stringify(e));
  // Throneless: el humo de cada bando vuelve antes de su primera jugada
  await page.evaluate(() => { __partida("throneless"); tqInject("w", "e2"); tqInject("b", "d7"); render(); });
  await juega([6,4],[4,4]); await juega([1,4],[3,4]);
  await page.evaluate(() => { L().cursor = 0; selected = null; tqForja = tqRival = null; render(); });
  const humo = () => page.evaluate(() => ({ cur: L().cursor, b: document.querySelectorAll("#board .piece.w.tq-forjando").length, n: document.querySelectorAll("#board .piece.b.tq-forjando").length }));
  await page.locator("#nav-next").evaluate(b => b.click()); await page.waitForTimeout(500);
  let h = await humo(); ok(h.cur === 0 && h.b === 8 && h.n === 0, "throneless: humo de las blancas antes de mover " + JSON.stringify(h));
  await page.waitForTimeout(4200);
  h = await humo(); ok(h.cur === 1 && h.b + h.n === 0, "throneless: tras el humo, mueven " + JSON.stringify(h));
  await page.locator("#nav-next").evaluate(b => b.click()); await page.waitForTimeout(500);
  h = await humo(); ok(h.cur === 1 && h.n === 8 && h.b === 0, "throneless: humo de las negras " + JSON.stringify(h));
  await page.locator("#nav-prev").evaluate(b => b.click()); await page.waitForTimeout(4500);
  h = await humo(); ok(h.cur === 0 && h.b + h.n === 0, "throneless: retroceder lo cancela " + JSON.stringify(h));
  const en = await page.evaluate(() => { setLang("en"); const r = ["La piedra que no es de nadie", "Cruza la bruma de Avalon",
      "Para esta batalla, he elegido el campo de Avalon, donde cada pieza que cruza la bruma cambia de mundo. Tienes la ventaja de las blancas. Pero te advierto que no será una contienda sencilla. ¡Adelante, ataca!",
      "El Oraculum todavía no conoce a la Gárgola.", "Las blancas no tienen jugadas: la Gárgola les da la victoria"]
      .concat(VARIANT_INFO.alicia.rules, HOF.masters.find(m => m.id === "avalon").secciones.map(s => s.txt)).filter(s => window.tx(s) === s); return r; });
  ok(en.length === 0, "textos en inglés; faltan: " + JSON.stringify(en));
  ok(errores.length === 0, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS: " + fallos : "TODO OK"); process.exit(fallos ? 1 : 0);
})();
