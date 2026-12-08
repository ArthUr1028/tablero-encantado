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
  const vista = () => page.evaluate(() => document.body.classList.contains("senda") ? (document.getElementById("senda").dataset.vista || "otra") : "fuera");
  const visibles = () => page.evaluate(() => [...document.querySelectorAll("#side-panels > .panel")].filter(p => p.offsetParent).map(p => p.id));
  const tablero = () => page.evaluate(() => !!document.getElementById("board").offsetParent);
  const toca = async t => { await page.locator("#senda button", { hasText: t }).first().click(); await page.waitForTimeout(600); };
  const barra = async s => { await page.click('#sd-barra button[data-s="' + s + '"]'); await page.waitForTimeout(900); };
  const sel = async (n, v) => { await page.selectOption('#senda select[aria-label="' + n + '"]', v); await page.waitForTimeout(400); };
  const foto = async n => { await page.waitForTimeout(1200); await page.screenshot({ path: "/tmp/senda-" + n + ".png" }); };
  const elegido = () => page.evaluate(() => document.querySelector("#senda h2").textContent);
  const hasta = async v => { for (let i = 0; i < 12; i++) { if (await page.evaluate(v => localStorage.getItem("tablero-encantado.senda.campo") === v, v)) return; await page.click('#senda button[aria-label="Variante siguiente"]'); await page.waitForTimeout(450); } };

  ok(await vista() === "jugar" && !(await tablero()) && (await visibles()).length === 0, "abre en la ilustración, sin tablero ni paneles");
  await foto("1");
  await sel("Reloj", "5+0"); ok(await page.evaluate(() => clockEnabled && clockBaseMin === 5), "reloj 5|0");
  await sel("Reloj", ""); await sel("Color", "b"); ok(await page.evaluate(() => machineHumanColor === "b"), "color negras"); await sel("Color", "w");
  await page.evaluate(() => { const c = document.getElementById("sd-carrusel"); c.scrollLeft = 3 * c.clientWidth; }); await page.waitForTimeout(700);
  ok(await elegido() === "Amazonas", "deslizar cambia de variante: " + await elegido());
  await hasta("clasico");
  await toca("Entrar a la batalla"); await page.waitForTimeout(900);
  ok(await vista() === "batalla" && await tablero() && await page.evaluate(() => matchStarted && vsMachine), "un toque: batalla contra CLAUDIA");
  ok(!(await page.locator("#sd-barra").isVisible()), "sin barra durante la batalla");
  await page.click('#board .cell >> nth=52'); await page.click('#board .cell >> nth=36'); await page.waitForFunction(() => game.sans.length >= 2, null, { timeout: 20000 }).catch(() => {});
  ok(await page.evaluate(() => game.sans.length >= 2), "jugué y CLAUDIA respondió");
  await foto("2");
  await toca("Menú de la batalla"); await toca("Ver las jugadas"); ok((await visibles()).join() === "panel-partida", "solo las jugadas");
  await toca("Rendirme"); await page.waitForTimeout(800);
  ok(await vista() === "fin" && await page.locator("#sd-barra").isVisible(), "fin con barra"); await foto("3");
  await toca("Guardar"); await page.waitForTimeout(900); ok(await page.evaluate(() => document.querySelectorAll("#saved-list > *").length > 0), "guardada");
  await toca("Revisar mis errores"); await page.waitForTimeout(2500); ok((await visibles()).join() === "panel-analysis", "abre El Judicium");
  await toca("Revancha"); await page.waitForTimeout(900); ok(await vista() === "batalla" && await page.evaluate(() => game.sans.length === 0), "revancha");
  await toca("Menú de la batalla"); await toca("Abandonar sin guardar"); await page.waitForTimeout(600); ok(await vista() === "jugar", "vuelve a la ilustración");
  for (const v of ["capablanca", "maharaja", "amazonas", "shatranj", "seirawan", "crazyhouse", "atomic", "dark", "throneless", "clasico"]) {
    await hasta(v); await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/pre-" + v + ".png" });
    await toca("Entrar a la batalla"); await page.waitForTimeout(900);
    const r = await page.evaluate(() => variantOf(liveState().board));
    ok(r === v && await vista() === "batalla" && await tablero(), v + ": un toque y a la batalla (" + r + ")");
    await toca("Menú de la batalla"); await toca("Rendirme"); await page.waitForTimeout(600);
    ok(await vista() === "fin", v + ": llega al final");
    await barra("jugar");
  }
  await barra("reto"); ok((await visibles()).join() === "panel-reto" && !(await tablero()), "Reto a un toque"); await foto("4");
  await barra("clan"); ok((await visibles()).join() === "panel-ajustes", "Clan sin cuenta: La Armería " + await visibles()); await foto("5");
  await barra("mas"); ok(await tablero() && (await visibles()).length > 5 && await page.evaluate(() => currentMode === "free"), "Más: tablero libre y paneles"); await foto("6");
  await barra("jugar"); ok(await vista() === "jugar", "regresa a jugar");
  await barra("reto"); await page.evaluate(() => { accountProfile = { id: "x", display_name: "Prueba" }; clubIsMember = true; sb.from = () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: [{ profile_id: "x" }] }) }) }) }); retoUpdateUI(); }); await page.click("#reto-start"); await page.waitForTimeout(5000);
  const rr = await page.evaluate(() => ({ r: !!retoActive, t: !!document.getElementById("board").offsetParent }));
  ok(rr.r && rr.t, "el Reto arranca y muestra el tablero " + JSON.stringify(rr)); await foto("7"); ok((await visibles()).join() === "panel-partida", "durante el Reto, solo La Batalla " + await visibles());
  await page.evaluate(() => setLang("en")); await page.waitForTimeout(500);
  ok((await page.textContent('#sd-barra button[data-s="mas"]')) === "More", "inglés");
  ok(errores.length === 0, "sin errores " + errores.slice(0, 3).join(" | "));
  await browser.close(); srv.close(); process.exit(fallos ? 1 : 0);
})();
