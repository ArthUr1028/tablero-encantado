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
// 2.505 · Final de la Gárgola: en la Vigilia se parte el rey de quien encerró (pierde), aparece la escena «La Vigilia» y claudIA habla;
// al capturar al rey hay escena sin rey partido y sin frases de niebla. Uso: node tests/gargola_final.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  for (const reducir of [false, true]) {
    const { page, errores } = await abrir(browser, reducir);
    const juega = async (fen, from, to, gg, contraClaudia) => page.evaluate(([fen, from, to, gg, cc]) => {
      liveGame = null; vsMachine = false; currentMode = "play"; newGame(fen, { white: "w", black: "b", result: "", resultNote: "" }); render();
      if(cc){ vsMachine = true; machineHumanColor = cc; }
      const mv = legalMoves(liveState()).find(m => String(m.from) === from && String(m.to) === to);
      commitMove(gg ? Object.assign({}, mv, { gg: ggSq(gg) }) : mv);
    }, [fen, String(from), String(to), gg, contraClaudia || null]);
    const lee = () => page.evaluate(() => { const fx = document.getElementById("mate-fx"), rey = document.querySelector("#board .cell.mate-king .piece");
      return fx ? { titulo: fx.querySelector("strong").textContent, sub: fx.querySelector("em").textContent, regla: (fx.querySelector(".mfx-regla") || {}).textContent, voz: (fx.querySelector(".mfx-voz p") || {}).textContent || "", rey: rey ? rey.className : "" } : { rey: rey ? rey.className : "" }; });
    await juega("kb6/p1p5/P1P5/8/8/8/8/7K w - - 0 1 gg:h8", [7, 7], [7, 6], "b7", "b");   // claudIA (blancas) encierra a la persona (negras)
    await page.waitForTimeout(reducir ? 2500 : 6000);
    const v = await lee();
    ok(v.titulo === "La Vigilia" && v.sub === "La victoria es tuya" && v.regla === "Quien no puede moverse, gana", "Vigilia: escena para quien se quedó sin jugadas " + JSON.stringify(v));
    ok(/rey-roto/.test(v.rey) && /\bw\b/.test(v.rey), "Vigilia: se parte el rey blanco, el que encerró (" + v.rey + ")");
    ok(/coron|paso|puertas/.test(v.voz), "Vigilia: claudIA dice su frase");
    if (process.env.SHOTS && !reducir) await page.screenshot({ path: process.env.SHOTS + "/vigilia.png" });
    await page.evaluate(() => { const fx = document.getElementById("mate-fx"); if(fx) fx.remove(); });
    await juega("4k3/8/8/8/8/8/8/4R1K1 w - - 0 1 gg:a3", [7, 4], [0, 4], null);
    await page.waitForTimeout(2500);
    const c = await lee();
    ok(c.titulo === "Rey capturado" && !/rey-roto/.test(c.rey) && !/niebla|sombra|oscuridad|oculto/i.test(c.voz), "captura: escena sin rey partido ni frases de niebla " + JSON.stringify(c));
    ok(errores.length === 0, "sin errores de página" + (errores.length ? ": " + errores[0] : ""));
    await page.context().close();
  }
  await browser.close(); srv.close();
  console.log(fallos ? "FALLAS: " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
