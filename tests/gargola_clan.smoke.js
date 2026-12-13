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
// La Gárgola en línea (2.504): las dos casas ven la misma piedra, el toque en dos pasos envía la jugada completa, la captura del rey y la
// Vigilia dan la victoria a quien corresponde (también en el Reto). Servidor simulado. Uso: node tests/gargola_clan.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const A = await abrir(browser, true), B = await abrir(browser, true);
  const subido = [], parches = [];
  for (const [P, c] of [[A, "w"], [B, "b"]]) {
    await P.page.exposeFunction("srvMove", row => { subido.push(row); });
    await P.page.exposeFunction("srvPatch", p => { parches.push(p); });
    await P.page.evaluate(c => {
      accountProfile = { id: c, display_name: c };
      const q = { select: () => q, eq: () => q, order: async () => ({ data: [] }), maybeSingle: async () => ({ data: null }), then: f => f({ data: [] }),
        update: p => { srvPatch(p); return { eq: () => ({ select: async () => ({ data: [Object.assign({ id: "g" }, p)] }) }) }; }, insert: async r => { await srvMove(r); return { error: null }; }, upsert: async () => ({ error: null }) };
      sb.rpc = async () => ({ data: [] }); sb.from = () => q;
      window.__nueva = fen => { liveGame = null; vsMachine = false; currentMode = "play"; newGame(fen, { white: "w", black: "b", result: "", resultNote: "" }); matchStarted = true; matchPaused = false;
        liveGame = { id: "g", myColor: c, variant: "gargola", whiteId: "w", blackId: "b", opponentName: "Rival", plyCount: 0, timeInitialSec: null }; flipped = c === "b"; render(); };
      __nueva(VARIANT_START.gargola);
    }, c);
  }
  const a = A.page, b = B.page;
  const t = await a.evaluate(() => ({ reto: [...document.querySelectorAll("#club-compose-variant option")].map(o => o.value), conv: [...document.querySelectorAll("#conv-variant option")].map(o => o.value), nb: NB_VARIANTS.includes("gargola") }));
  ok(t.reto.includes("gargola") && t.conv.includes("gargola") && t.nb, "la Gárgola se puede elegir al retar, convocar y en el cuaderno");
  let ply = 0;
  const llega = async (otro, san) => { await otro.evaluate(([san, ply]) => handleRemoteMove({ new: { game_id: "g", ply, san } }), [san, ply]); await otro.waitForFunction(n => game.sans.length === n, ply, { timeout: 9000 }).catch(() => {}); };
  // blancas: con los dedos (mover y luego tocar la casilla de la piedra)
  await a.evaluate(() => tryMove([6, 4], [4, 4]));
  ok(subido.length === 0, "mientras falta la piedra no se envía nada");
  await a.dispatchEvent('#board .cell[data-r="2"][data-c="4"]', "pointerdown", { bubbles: true, pointerType: "mouse", pointerId: 1 });
  await a.dispatchEvent('#board .cell[data-r="2"][data-c="4"]', "pointerup", { bubbles: true, pointerType: "mouse", pointerId: 1 });
  await a.waitForTimeout(400);
  ok(subido.length === 1 && subido[0].san === "e4^e6" && / gg:e6w$/.test(subido[0].fen_after), "sube la jugada entera: " + JSON.stringify(subido[0] && [subido[0].san, subido[0].fen_after]));
  ply = 1; await llega(b, "e4^e6");
  ok(await b.evaluate(() => toFEN(liveState())) === subido[0].fen_after, "negras ven la misma posición y la piedra");
  await b.evaluate(() => { const mv = legalMoves(liveState()).find(m => m.from[0] === 1 && m.from[1] === 3 && m.to[0] === 3); commitMove(Object.assign({}, mv, { gg: ggSq("e5") })); });
  await b.waitForTimeout(400); ply = 2; await llega(a, subido[1].san);
  ok(await a.evaluate(() => toFEN(liveState())) === subido[1].fen_after, "la respuesta de negras llega igual a blancas (" + subido[1].san + ")");
  // Captura del rey en línea
  const cierre = async (fen, from, to, gg) => { parches.length = 0; await a.evaluate(f => __nueva(f), fen);
    await a.evaluate(([from, to, gg]) => { const mv = legalMoves(liveState()).find(m => String(m.from) === from && String(m.to) === to); commitMove(gg ? Object.assign({}, mv, { gg: ggSq(gg) }) : mv); }, [String(from), String(to), gg]);
    await a.waitForTimeout(500); return parches.find(p => p.result) || {}; };
  let p = await cierre("4k3/8/8/8/8/8/8/4R1K1 w - - 0 1 gg:a3", [7, 4], [0, 4], null);
  ok(p.result === "1-0" && p.winner_id === "w" && p.status === "finalizada", "capturar al rey: ganan quienes lo capturan " + JSON.stringify([p.result, p.winner_id]));
  p = await cierre("kb6/p1p5/P1P5/8/8/8/8/7K w - - 0 1 gg:h8", [7, 7], [7, 6], "b7");
  ok(p.result === "0-1" && p.winner_id === "b" && p.status === "finalizada", "la Vigilia: gana quien se queda sin jugadas " + JSON.stringify([p.result, p.winner_id]));
  // Reto de claudIA: la Vigilia cuenta para quien no puede mover
  const reto = await a.evaluate(() => { const out = [];
    for (const color of ["b", "w"]) { liveGame = null; newGame("kb6/p1p5/P1P5/8/8/8/8/6K1 b - - 0 1 gg:b7w", { white: "w", black: "b", result: "", resultNote: "" });
      retoActive = { variant: "gargola", level: 15, color, ended: false }; let k = null; const f = retoFinish; retoFinish = x => { k = x; }; retoCheckEnd(); retoFinish = f; retoActive = null;
      out.push([color, outcome(liveState()), k]); }
    return { out, nivel: RETO_TABLE.gargola.level, campo: !!RETO_FIELD.gargola }; });
  ok(reto.out[0][2] === "won" && reto.out[1][2] === "lost" && reto.nivel === 15 && reto.campo, "Reto: la Vigilia no cuenta como tablas " + JSON.stringify(reto.out));
  ok(A.errores.length + B.errores.length === 0, "sin errores " + A.errores.concat(B.errores).join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLAS: " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
