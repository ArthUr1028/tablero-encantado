// 2.475 · La senda de CLAUDIA: antes / durante / después, contra CLAUDIA en ajedrez clásico.
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } });
  const errores = []; page.on("pageerror", e => errores.push(String(e)));
  page.on("dialog", d => d.accept());
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; window.__senda = true; });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const i = document.getElementById("intro"); if (i) i.remove(); document.documentElement.classList.remove("intro-abierta"); });
  await page.waitForTimeout(600);
  const vista = () => page.evaluate(() => document.body.classList.contains("senda") ? document.getElementById("senda").dataset.vista : "fuera");
  const visibles = () => page.evaluate(() => [...document.querySelectorAll("#side-panels > .panel")].filter(p => p.offsetParent).map(p => p.id));
  const toca = async t => { await page.locator("#senda button", { hasText: t }).first().click(); await page.waitForTimeout(600); };
  const foto = async n => { await page.waitForTimeout(1200); await page.screenshot({ path: "/tmp/senda-" + n + ".png" }); };
  ok(await vista() === "inicio" && (await visibles()).length === 0, "abre preguntando, sin paneles");
  ok(await page.evaluate(() => currentMode === "free"), "sigue abriendo en tablero libre");
  await foto("1");
  await toca("A mí"); ok(await vista() === "preparar", "preparar");
  const sel = async (n, v) => { await page.selectOption('#senda select[aria-label="' + n + '"]', v); await page.waitForTimeout(500); };
  await sel("Reloj", "5+0"); ok(await page.evaluate(() => clockEnabled && clockBaseMin === 5), "reloj 5|0 elegido");
  await sel("Reloj", ""); await sel("Piezas", "clasico"); await foto("2");
  await toca("Entrar a la batalla"); await page.waitForTimeout(900);
  ok(await vista() === "batalla" && await page.evaluate(() => matchStarted && vsMachine && currentMode === "play"), "la batalla empieza contra CLAUDIA");
  await page.click('#board .cell >> nth=52'); await page.click('#board .cell >> nth=36'); await page.waitForFunction(() => game.sans.length >= 2, null, { timeout: 20000 }).catch(() => {});
  ok(await page.evaluate(() => game.sans.length >= 2), "jugué y CLAUDIA respondió");
  await foto("3");
  await toca("Menú de la batalla"); await toca("Ver las jugadas"); ok((await visibles()).join() === "panel-partida", "solo las jugadas"); await foto("4");
  await toca("Rendirme"); await page.waitForTimeout(800);
  ok(await vista() === "fin" && (await visibles()).length === 0, "fin: ofrece qué hacer"); await foto("5");
  await toca("Guardar"); await page.waitForTimeout(900); ok(await page.evaluate(() => document.querySelectorAll("#saved-list > *").length > 0), "guardada");
  await toca("Revisar mis errores"); await page.waitForTimeout(2500); ok((await visibles()).join() === "panel-analysis", "abre El Judicium"); await foto("6");
  await toca("Revancha"); await page.waitForTimeout(900); ok(await vista() === "batalla" && await page.evaluate(() => game.sans.length === 0), "revancha");
  await toca("Menú de la batalla"); await toca("Abandonar sin guardar"); ok(await vista() === "inicio", "vuelve al inicio");
  for (const v of ["capablanca", "maharaja", "amazonas", "shatranj", "seirawan", "crazyhouse", "atomic", "dark", "throneless", "clasico"]) {
    await toca("A mí"); await sel("Piezas", v);
    await page.waitForTimeout(1300); await page.screenshot({ path: "/tmp/pre-" + v + ".png" });
    ok(await page.evaluate(() => document.body.classList.contains("sd-campo-on") && document.getElementById("fondo-campo").style.backgroundImage.startsWith("url")), v + ": su ilustración al fondo");
    await toca("Entrar a la batalla"); await page.waitForTimeout(900);
    const r = await page.evaluate(() => ({ v: variantOf(liveState().board), m: vsMachine, s: matchStarted }));
    if (v === "throneless") await page.evaluate(() => 0);
    await page.waitForTimeout(1300); await page.screenshot({ path: "/tmp/var-" + v + ".png" });
    ok(r.v === v && r.m && r.s && await vista() === "batalla" && (await visibles()).length === 0, v + ": batalla contra CLAUDIA " + JSON.stringify(r));
    await toca("Menú de la batalla"); await toca("Rendirme"); await page.waitForTimeout(700);
    ok(await vista() === "fin" && await page.evaluate(v => !!document.querySelector("#senda h2") , v), v + ": llega al final");
    await toca("Nueva batalla");
  }
  await toca("Ver el Tablero completo"); ok(await vista() === "fuera" && (await visibles()).length > 4, "tablero completo disponible");
  await page.click("#sd-volver"); await page.waitForTimeout(600); ok(await vista() === "inicio", "regresa a la senda");
  await page.evaluate(() => setLang("en")); await page.waitForTimeout(500); ok((await page.textContent("#senda h2")) === "Whom do you face?", "inglés");
  ok(errores.length === 0, "sin errores " + errores.slice(0, 3).join(" | "));
  await browser.close(); srv.close(); process.exit(fallos ? 1 : 0);
})();
