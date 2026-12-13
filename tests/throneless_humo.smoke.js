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
  let page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await page.waitForTimeout(300);
  const firma = el => [...el.children].map(c => c.className).join("|").replace(/ tq-h\d/g, "").replace(/\s+/g, " ");
  // lee el humo de una fila de peones: fila 6 = blancas, fila 1 = negras (con la vista de las blancas)
  const leer = (fila, col) => page.evaluate(([fila, col]) => {
    const firma = el => [...el.children].map(c => c.className).join("|").replace(/ tq-h\d/g, "").replace(/\s+/g, " ");
    const ps = [...document.querySelectorAll("#board .cell")].filter(c => +c.dataset.r === fila).map(c => ({ c: +c.dataset.c, p: c.querySelector(".piece") })).filter(x => x.p);
    return { humo: ps.filter(x => x.p.classList.contains("tq-forjando")).length,
      especial: ps.filter(x => x.p.querySelector(".tq-f-estrella, .tq-f-peon, .tq-capucha")).map(x => x.c),
      firmas: [...new Set(ps.filter(x => x.c !== col).map(x => firma(x.p).replace(/^[^|]*\|/, "")))].length,
      volutas: [...new Set(ps.map(x => x.p.querySelectorAll(".tq-f-humo").length))] };
  }, [fila, col]);
  // ===== A) yo con blancas: elijo (humo en mis 8 peones) -> muevo -> humo en los 8 negros -> CLAUDIA mueve =====
  await page.evaluate(() => { document.getElementById("mode-play").click(); switchVariant("throneless"); machineLevel = 0; matchStarted = true; matchPaused = false; tqPickAt(6, 4); });
  await page.waitForTimeout(700);
  let m = await leer(6, 4), n = await leer(1, -1);
  ok(m.humo === 8, "A: el humo envuelve mis 8 peones (" + m.humo + ")");
  ok(m.especial.join() === "4", "A: solo mi peón elegido (e2) lleva copia del peón, estrella y capucha: " + m.especial);
  ok(m.firmas === 1 && m.volutas.join() === "8", "A: los 7 peones no elegidos llevan el mismo humo");
  ok(n.humo === 0, "A: los negros NO se envuelven todavía (CLAUDIA elige en su turno) (" + n.humo + ")");
  ok(await page.evaluate(() => / tq:e2\.-$/.test(game.startFEN) && game.sans.length === 0), "A: aún no hay secreto de CLAUDIA ni jugadas");
  await page.evaluate(() => tryMove([6, 3], [4, 3]));   // yo juego d4
  await page.waitForFunction(() => document.querySelectorAll("#board .piece.b.tq-forjando").length === 8, null, { timeout: 20000 }).catch(() => {});
  m = await leer(6, -1); n = await leer(1, -1);
  ok(n.humo === 8, "A: antes de su jugada, el humo envuelve los 8 peones de CLAUDIA (" + n.humo + ")");
  ok(n.especial.length === 0 && n.firmas === 1 && n.volutas.join() === "8", "A: idénticos en las 8 casillas, sin capucha, estrella ni copia de peón (firmas " + n.firmas + ")");
  ok(await page.evaluate(() => game.sans.length === 1 && / tq:e2\.[a-h]7$/.test(game.startFEN)), "A: CLAUDIA ya sellada, y todavía no mueve");
  ok(m.humo === 0, "A: mi humo ya terminó (no se pisan) (" + m.humo + ")");
  await page.waitForFunction(() => game.sans.length >= 2, null, { timeout: 25000 }).catch(() => {});
  ok(await page.evaluate(() => game.sans.length >= 2), "A: y después CLAUDIA hace su jugada: " + await page.evaluate(() => game.sans.join(" ")));
  await page.waitForTimeout(500); await page.evaluate(() => render());
  ok(await page.evaluate(() => document.querySelectorAll("#board .piece.tq-forjando").length === 0 && document.querySelectorAll("#board .piece.b .tq-capucha, #board .piece.b .tq-f").length === 0), "A: sin humo ni rastro en los negros al terminar");
  // ===== B) yo con negras: CLAUDIA (blancas) nombra a la suya con humo y mueve -> luego elijo yo (humo en mis 8) =====
  await page.close();
  const page2 = await ctx.newPage(); page2.on("pageerror", e => errores.push(String(e)));
  await page2.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page2.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page2.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page2.waitForTimeout(1500);
  await page2.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await page2.waitForTimeout(300);
  page = page2;
  await page.evaluate(() => { document.getElementById("mode-play").click(); switchVariant("throneless"); machineHumanColor = "b"; machineLevel = 0; matchStarted = true; matchPaused = false; render(); });
  await page.waitForFunction(() => document.querySelectorAll("#board .piece.w.tq-forjando").length === 8, null, { timeout: 20000 }).catch(() => {});
  let bl = await leer(6, -1), ng = await leer(1, -1);
  ok(bl.humo === 8 && ng.humo === 0, "B: primero el humo de CLAUDIA en sus 8 peones blancos; los míos aún no (" + bl.humo + "/" + ng.humo + ")");
  ok(bl.especial.length === 0 && bl.firmas === 1, "B: su humo es idéntico en las 8 casillas (no delata cuál es)");
  ok(await page.evaluate(() => game.sans.length === 0 && / tq:[a-h]2\.-$/.test(game.startFEN)), "B: sellada, y todavía no mueve");
  await page.waitForFunction(() => game.sans.length === 1 && tqPickPending(), null, { timeout: 25000 }).catch(() => {});
  ok(await page.evaluate(() => game.sans.length === 1 && tqPickPending()), "B: tras su primera jugada se me pide elegir mi Proscrita");
  await page.evaluate(() => { tqPickAt(1, 4); });
  await page.waitForTimeout(700);
  bl = await leer(6, -1); ng = await leer(1, 4);
  ok(ng.humo === 8 && ng.especial.join() === "4", "B: mi humo envuelve mis 8 peones y la capucha queda en e7 (" + ng.humo + ", " + ng.especial + ")");
  ok(bl.humo === 0, "B: ahora los de CLAUDIA ya no (" + bl.humo + ")");
  ok(await page.evaluate(() => / tq:[a-h]2\.e7$/.test(game.startFEN) && !tqPickPending()), "B: mi Proscrita sellada en e7 tras su jugada: " + await page.evaluate(() => game.startFEN));
  await page.evaluate(() => { const m = legalMoves(liveState()).find(x => !x.reveal); commitMove(m); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => game.sans.length >= 2), "B: y ya puedo mover");
  ok(await page.evaluate(() => { const n = game.sans.length, fen = toFEN(game.states[n]), sans = game.sans.slice(), st = game.startFEN; applySanList(st, sans, { white: "a", black: "b", result: "", resultNote: "" }); return game.sans.length === n && toFEN(game.states[n]) === fen; }), "B: elegir tras la 1ª jugada blanca se reconstruye igual desde el startFEN (recargar no pierde los secretos)");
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
