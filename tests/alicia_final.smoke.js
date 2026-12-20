// 2.532 · Ghosts of Avalon: al recibir mate (declarado, sin jaque en el motor) el rey se parte como en las demás variantes. Uso: node tests/alicia_final.smoke.js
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
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try { localStorage.clear(); } catch (e) {} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  const ve = fen => page.evaluate(fen => { liveGame = null; vsMachine = false; currentMode = "play"; newGame(fen, { white: "w", black: "b", result: "", resultNote: "" }); render();
    const rey = document.querySelector("#board .cell.mate-king .piece"); return { oc: outcome(liveState()), rey: rey ? rey.className : "", svgs: rey ? rey.querySelectorAll(":scope > svg").length : 0 }; }, fen);
  // La partida de Arthur (20-dic-2026): mate declarado a las negras, rey en f7 (mundo A)
  let r = await ve("2b2Q2/1p3k2/5R2/p2p4/2Q2B2/3P4/1P4r1/1N5K b - - 1 39 al:f8.f6.a5.d5.f4.d3.g2");
  ok(r.oc === "checkmate", "la posición de la partida es mate (" + r.oc + ")");
  ok(/rey-roto/.test(r.rey) && r.svgs === 2, "el rey se parte en dos mitades (" + r.rey + ", svg=" + r.svgs + ")");
  // Sin mate: nada se parte
  r = await ve("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 al:-");
  ok(r.oc === "normal" && !/rey-roto/.test(r.rey), "inicio: sin mate no se parte nada");
  // Rey capturado: no queda ficha que partir
  r = await page.evaluate(() => { const s = parseFEN("4r2k/8/8/8/8/8/8/4K3 b - - 0 1 al:-"); liveGame = null; vsMachine = false; currentMode = "play"; newGame("4r2k/8/8/8/8/8/8/4K3 b - - 0 1 al:-", { white: "w", black: "b", result: "", resultNote: "" }); render();
    const m = legalMoves(liveState()).find(m => m.capture === "wk"); commitMove(m); render(); return { oc: outcome(liveState()), rotos: document.querySelectorAll("#board .rey-roto").length }; });
  ok(r.oc === "checkmate" && r.rotos === 0, "rey capturado: escena sin rey partido (" + r.oc + ", rotos=" + r.rotos + ")");
  // 2.533 · La voz de claudIA en el final de Avalon (mate declarado y rey capturado), contra claudIA
  const escena = (fen, de, a, humano) => page.evaluate(([fen, de, a, humano]) => { liveGame = null; vsMachine = false; currentMode = "play"; newGame(fen, { white: "w", black: "b", result: "", resultNote: "" }); render();
    vsMachine = true; machineHumanColor = humano; const mv = legalMoves(liveState()).find(m => String(m.from) === de && String(m.to) === a); commitMove(mv); return !!mv; }, [fen, de, a, humano]);
  const lee = () => page.evaluate(() => { const fx = document.getElementById("mate-fx"); return fx ? { t: fx.querySelector("strong").textContent, v: (fx.querySelector(".mfx-voz p") || {}).textContent || "", rey: !!document.querySelector("#board .rey-roto") } : null; });
  await page.evaluate(() => { const fx = document.getElementById("mate-fx"); if (fx) fx.remove(); });
  await escena("5nkn/5ppp/8/8/8/8/8/R3K3 w - - 0 1 al:a1.f8.h8", "7,0", "0,0", "b"); await page.waitForTimeout(6000);
  let e = await lee();
  ok(e && e.t === "Jaque mate" && /Cruzó la bruma|Tu rey no tuvo mundo|Los espectros no mienten/.test(e.v) && e.rey, "mate de claudIA: escena con su voz de Avalon y rey partido " + JSON.stringify(e));
  await page.evaluate(() => { const fx = document.getElementById("mate-fx"); if (fx) fx.remove(); });
  await escena("4r2k/8/8/8/8/8/8/4K3 b - - 0 1 al:-", "0,4", "7,4", "w"); await page.waitForTimeout(4500);
  e = await lee();
  ok(e && e.t === "Rey capturado" && /Tu rey se quedó|Caíste donde creías|Sin jaque ni aviso/.test(e.v) && !e.rey, "rey capturado por claudIA: escena «Rey capturado», frase de Avalon, sin rey partido " + JSON.stringify(e));
  ok(errores.length === 0, "sin errores de página" + (errores.length ? ": " + errores[0] : ""));
  await browser.close(); srv.close();
  console.log(fallos ? "FALLAS: " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
