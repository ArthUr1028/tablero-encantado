const http = require("http"), fs = require("fs"), path = require("path");
let chromium; try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((q, s) => { const f = path.join(RAIZ, q.url.split("?")[0] === "/" ? "index.html" : q.url.split("?")[0]); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); });
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
// 2.489: el marco del tablero guarda el daño de la batalla (parte de «Huellas de batalla»).
(async () => {
  await new Promise(r => srv.listen(0, r)); const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" }); await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  const jug = async (f, t) => { await page.evaluate(([f, t]) => { const mv = legalMoves(liveState()).find(m => m.from && m.from[0] === f[0] && m.from[1] === f[1] && m.to[0] === t[0] && m.to[1] === t[1]); if(mv) commitMove(mv); }, [f, t]); await page.waitForTimeout(250); };
  const cuenta = () => page.evaluate(() => ({ grab: [...document.querySelectorAll("#board .cell .grab")].map(g => g.parentElement.dataset.r + g.parentElement.dataset.c), mugre: [...document.querySelectorAll("#board .cell .mugre")].map(g => g.parentElement.dataset.r + g.parentElement.dataset.c) }));
  const cuentaFila = () => page.evaluate(() => { const o = {}; document.querySelectorAll("#board .cell .grab").forEach(g => { const r = g.parentElement.dataset.r; o[r] = (o[r] || 0) + 1; }); return o; });
  const G = "e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7 b3b8 d7b8 d1d8".split(" ");
  const sq = a => [8 - +a[1], a.charCodeAt(0) - 97];
  const marco = () => page.evaluate(() => { const s = document.getElementById("marco-batalla"); return s ? [...s.querySelectorAll("g")].map(g => g.dataset.k).sort() : null; });
  await page.evaluate(() => { currentMode = "play"; render(); });
  ok(await marco() === null, "al empezar el marco está entero");
  // 2.490: nada de lo roto se borra ni cambia de forma al seguir jugando
  const trazos = () => page.evaluate(() => [...document.querySelectorAll("#marco-batalla g:not([data-k=mate]) path")].map(p => p.getAttribute("d")));
  let previos = [], perdidos = 0;
  for (const u of G) { await jug(sq(u.slice(0, 2)), sq(u.slice(2, 4))); const t = await trazos(), s = new Set(t); perdidos += previos.filter(x => !s.has(x)).length; previos = t; }
  ok(perdidos === 0 && previos.length > 0, "jugada a jugada el daño solo crece: " + previos.length + " trazos, " + perdidos + " perdidos");
  const fin = await marco();
  ok(fin && fin.includes("f0") && fin.includes("f1") && fin.includes("mate"), "tras la partida de la Ópera hay esquirlas, fracturas y la herida del mate " + JSON.stringify(fin));
  ok(await page.evaluate(() => { const s = document.getElementById("marco-batalla"), z = getComputedStyle(s).zIndex; return z === "-1" && s.parentElement.id === "board-frame"; }), "la capa queda bajo bandejas, coordenadas y tablero");
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => !!document.getElementById("mate-fx")), "la escena de mate sigue apareciendo");
  await page.evaluate(() => { const e = document.getElementById("mate-fx"); if(e) e.remove(); });
  await page.evaluate(() => { while(L().cursor > 0) stepBack(); }); await page.waitForTimeout(300);
  ok(await marco() === null, "al retroceder al inicio el marco vuelve a estar entero");
  await page.evaluate(() => { while(!atLive()) stepForward(); }); await page.waitForTimeout(300);
  ok(JSON.stringify(await marco()) === JSON.stringify(fin), "al volver al final reaparece igual");
  await page.click("#huellas-toggle", { force: true }).catch(() => page.evaluate(() => document.getElementById("huellas-toggle").click()));
  await page.waitForTimeout(300);
  ok(await marco() === null, "con «Huellas de batalla» apagadas no hay daño");
  await page.evaluate(() => document.getElementById("huellas-toggle").click()); await page.waitForTimeout(300);
  ok((await marco() || []).length === fin.length, "y al encenderlas vuelve");
  await page.evaluate(() => { document.body.classList.remove("tablero3d"); render(); });
  ok((await marco() || []).length === fin.length, "no depende de «Textura del tablero»");
  for (const v of ["capablanca", "dark", "atomic", "shatranj"]) {
    await page.evaluate(v => { switchVariant(v); currentMode = "play"; render(); }, v); await page.waitForTimeout(500);
    ok(await marco() === null, v + ": partida nueva, marco entero");
  }
  // 2.491: coronar sacude y deja su golpe en el canto, también sin captura
  await page.evaluate(() => { switchVariant("clasico"); newGame("8/P6k/8/8/8/8/7K/8 w - - 0 1", { white: "Yo", black: "Rival", result: "", resultNote: "" }); matchStarted = true; currentMode = "play"; render(); });
  ok(await marco() === null, "antes de coronar, marco entero");
  await page.evaluate(() => { const mv = legalMoves(liveState()).find(m => m.promo); commitMove(mv); }); await page.waitForTimeout(400);
  const cor = await marco();
  ok(cor && cor.includes("e0c"), "la coronación daña el marco " + JSON.stringify(cor));
  // 2.492: el rey vencido se agrieta (solo en mate) y el Desvelo daña el marco
  const rey = () => page.evaluate(() => document.querySelectorAll("#board .piece.rey-roto > svg").length);
  await page.evaluate(() => { document.getElementById("mate-fx")?.remove(); switchVariant("clasico"); newGame("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", { white: "Yo", black: "Rival", result: "", resultNote: "" }); matchStarted = true; currentMode = "play"; document.body.classList.add("tablero3d"); render(); });
  ok(await rey() === 0, "antes del mate el rey está entero");
  await jug([7, 0], [0, 0]); await page.waitForTimeout(700);
  ok(await page.evaluate(() => !document.querySelector("#board .cell.mate-king").classList.contains("check")), "el rey agrietado queda sin brillo rojo");
  ok(await rey() === 2 && await page.evaluate(() => !!document.querySelector("#board .cell.mate-king .piece.rey-roto")), "con el mate el rey vencido queda agrietado");
  await page.screenshot({ path: "/home/claude/bocetos/rey.png" });
  await page.evaluate(() => { document.getElementById("mate-fx")?.remove(); render(); }); await page.waitForTimeout(500);
  await page.locator('#board .cell[data-r="0"][data-c="6"]').screenshot({ path: "/home/claude/bocetos/rey-celda.png" });
  await page.evaluate(() => stepBack()); ok(await rey() === 0, "al retroceder vuelve a estar entero");
  await page.evaluate(() => { switchVariant("throneless"); currentMode = "play"; render(); }); await page.waitForTimeout(600);
  const desvelo = await page.evaluate(() => { const st = liveState(); const q = legalMoves(st).find(m => m.unveil || m.reveal); return q ? true : false; });
  console.log("  info desvelo disponible al inicio: " + desvelo);
  // 2.493: el rey solo se agrieta si no tiene escapatoria; no si lo capturan (Dark) ni si estalla (Atomic)
  const caso = async (nombre, fen, de, a, roto) => {
    await page.evaluate(f => { document.getElementById("mate-fx")?.remove(); switchVariant("clasico"); newGame(f, { white: "Yo", black: "Rival", result: "", resultNote: "" }); matchStarted = true; currentMode = "play"; render(); }, fen);
    await jug(de, a); await page.waitForTimeout(700);
    const r = await page.evaluate(() => ({ oc: outcome(liveState()), roto: !!document.querySelector("#board .piece.rey-roto") }));
    ok(r.oc === "checkmate" && r.roto === roto, nombre + " " + JSON.stringify(r));
  };
  await caso("Dark: rey capturado, sin grieta", "6k1/8/8/8/8/8/8/6RK w - - 0 1 dark", [7, 6], [0, 6], false);
  await caso("Atomic: rey que estalla, sin grieta", "6k1/5ppp/8/8/8/8/8/5QK1 w - - 0 1 atomic", [7, 5], [1, 5], false);
  await caso("Atomic: mate sin escapatoria, con grieta", "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1 atomic", [7, 0], [0, 0], true);
  ok(errores.length === 0, "sin errores de página " + errores.join(" | "));
  await browser.close(); srv.close(); console.log(fallos ? fallos + " fallos" : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
