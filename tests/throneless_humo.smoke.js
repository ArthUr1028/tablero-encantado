const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
// The Throneless Queen (2.476): el humo de la investidura envuelve los 8 peones de cada bando; solo en MI peón elegido queda capucha y estrella,
// y el humo del rival es idéntico en las 8 casillas (no delata cuál es). Uso: node tests/throneless_humo.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await page.waitForTimeout(300);
  // 1) contra claudIA: elijo e2 (fila 6, columna 4)
  await page.evaluate(() => { document.getElementById("mode-play").click(); switchVariant("throneless"); machineLevel = 0; tqPickAt(6, 4); matchStarted = true; matchPaused = false; render(); });
  await page.waitForTimeout(700);
  const r = await page.evaluate(() => {
    const firma = el => [...el.children].map(c => c.className).join("|").replace(/ tq-h\d/g, "").replace(/\s+/g, " ");
    const celdas = [...document.querySelectorAll("#board .cell")].map(c => ({ r: +c.dataset.r, c: +c.dataset.c, p: c.querySelector(".piece") })).filter(x => x.p);
    const mias = celdas.filter(x => x.r === 6), rival = celdas.filter(x => x.r === 1);
    const f = x => x.p.classList.contains("tq-forjando");
    return {
      miasHumo: mias.filter(f).length, rivalHumo: rival.filter(f).length,
      miasEstrella: mias.filter(x => x.p.querySelector(".tq-f-estrella")).map(x => x.c),
      miasPeon: mias.filter(x => x.p.querySelector(".tq-f-peon")).map(x => x.c),
      miasCapucha: mias.filter(x => x.p.querySelector(".tq-capucha")).map(x => x.c),
      rivalEstrella: rival.filter(x => x.p.querySelector(".tq-f-estrella, .tq-f-peon, .tq-capucha")).length,
      firmasRival: [...new Set(rival.map(x => firma(x.p).replace(/^[^|]*\|/, "")))].length,
      firmasMiasNoElegidas: [...new Set(mias.filter(x => x.c !== 4).map(x => firma(x.p).replace(/^[^|]*\|/, "")))].length,
      volutasPorPeon: [...new Set(rival.map(x => x.p.querySelectorAll(".tq-f-humo").length))],
      vars: !!document.getElementById("tq-humo-css") && (document.getElementById("tq-humo-css").textContent.match(/data:image/g) || []).length === 3,
      htmlKB: Math.round(document.getElementById("board").outerHTML.length / 1024)
    };
  });
  ok(r.miasHumo === 8, "el humo envuelve mis 8 peones (" + r.miasHumo + ")");
  ok(r.rivalHumo === 8, "el humo envuelve los 8 peones de claudIA (" + r.rivalHumo + ")");
  ok(r.miasEstrella.join() === "4" && r.miasPeon.join() === "4", "solo en mi peón elegido (e2) están la copia del peón y la estrella");
  ok(r.miasCapucha.join() === "4", "la capucha solo está en mi peón elegido");
  ok(r.rivalEstrella === 0, "el rival no tiene capucha, estrella ni copia de peón en ninguno");
  ok(r.firmasRival === 1 && r.firmasMiasNoElegidas === 1, "los 8 peones del rival tienen exactamente el mismo humo (" + r.firmasRival + " firma)");
  ok(r.volutasPorPeon.length === 1 && r.volutasPorPeon[0] === 8, "8 volutas por peón: " + r.volutasPorPeon);
  ok(r.vars, "las 3 texturas del humo se declaran una sola vez en una hoja de estilos");
  console.log("  (tablero: " + r.htmlKB + " KB de HTML durante el humo)");
  // 2) el efecto termina y deja solo la capucha
  await page.waitForTimeout(4600);
  await page.evaluate(() => render());
  const fin = await page.evaluate(() => ({ humo: document.querySelectorAll("#board .piece.tq-forjando").length, capuchas: document.querySelectorAll("#board .piece .tq-capucha").length, rival: document.querySelectorAll("#board .piece.b .tq-capucha, #board .piece.b .tq-f").length }));
  ok(fin.humo === 0, "al terminar no queda humo en ningún peón");
  ok(fin.capuchas === 1 && fin.rival === 0, "queda solo mi capucha; el rival no deja rastro");
  // 3) el rival en línea: se muestra una sola vez por partida y dispositivo, sin dibujar nada distinto en ninguna casilla
  const on = await page.evaluate(() => {
    const prev = liveGame;
    liveGame = Object.assign({}, prev || {}, { id: "prueba-humo", myColor: "w", tq: { w: null, b: null, sel: { w: true, b: true } }, asyncDays: null });
    let a, b;
    try{ a = tqHumoRival(liveGame, "b"); const d = [...document.querySelectorAll("#board .piece.b.tq-forjando")].length; b = tqHumoRival(liveGame, "b"); return { a, b, d, visto: tqVisto("prueba-humo", "b"), noOtro: !tqVisto("prueba-humo", "w") }; }
    catch(e){ return { err: String(e) }; }
    finally{ liveGame = prev; tqRival = null; }
  });
  ok(!on.err, "tqHumoRival corre sin errores " + (on.err || ""));
  ok(on.a === true && on.d === 8, "el rival en línea nombra a la suya: sus 8 peones se envuelven (" + on.d + ")");
  ok(on.b === false && on.visto && on.noOtro, "no se repite en la misma partida y solo marca el color visto");
  ok(!errores.length, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
