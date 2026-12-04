const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" }); fs.createReadStream(f).pipe(res)
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
const SHOTS = process.env.SHOTS;
async function abrir(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await page.waitForTimeout(300);
  return { page, errores };
}
// Simulador de niveles de CLAUDIA en The Throneless Queen (motor y decisión reales del Tablero, en Chromium).
// Uso: node tests/throneless_nivel.sim.js <nivelA> <nivelB> <partidas> [tope=140]. Colores alternos; al tope se juzga por material (>= 3).
(async () => {
  const [A, B, N, CAP] = process.argv.slice(2).map(Number);
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const { page } = await abrir(browser);
  await page.evaluate(() => {
    window.__s = null; window.__done = null;
    liveState = () => window.__s; atLive = () => true; updateMachineUI = () => {}; machineHumanPause = () => 0;
    commitMove = mv => window.__done(mv);
  });
  const res = [];
  for (let g = 0; g < N; g++) {
    const r = await page.evaluate(async ({ A, B, colA, cap }) => {
      let s = parseFEN(TQ_START);
      s.board.tq = { w: [6, Math.floor(Math.random() * 8)], b: [1, Math.floor(Math.random() * 8)] };
      const seen = {}, val = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      let reveals = 0;
      for (let ply = 0; ply < (cap || 140); ply++) {
        const legal = legalMoves(s), oc = outcome(s);
        if (!legal.length || oc === "checkmate") return { w: oc === "checkmate" ? (s.turn === "w" ? "b" : "w") : "-", end: oc, ply, reveals };
        const key = toFEN(s).split(" ").slice(0, 4).join(" ") + JSON.stringify(s.board.tq);
        if ((seen[key] = (seen[key] || 0) + 1) >= 3) return { w: "-", end: "repeticion", ply, reveals };
        const mv = await new Promise(ok => {
          window.__s = s; window.__done = ok; vsMachine = true; game.result = "";
          const fen = toFEN(s); machineForFEN = fen; machineThinking = true;
          tqMachineStart(s, fen, s.turn === colA ? A : B);
          setTimeout(() => ok(null), 30000);
        });
        if (!mv) return { w: "-", end: "sin respuesta", ply, reveals };
        if (mv.reveal || mv.unveil) reveals++;
        s = applyMove(s, mv);
      }
      let d = 0; for (const row of s.board) for (const p of row) if (p) d += (p[0] === "w" ? 1 : -1) * val[p[1]];
      return { w: Math.abs(d) >= 3 ? (d > 0 ? "w" : "b") : "-", end: "tope", ply: cap || 140, reveals };
    }, { A, B, colA: g % 2 ? "b" : "w", cap: CAP });
    r.a = r.w === "-" ? "tablas" : r.w === (g % 2 ? "b" : "w") ? "gana" : "pierde";
    res.push(r); console.log(A + " vs " + B + " #" + (g + 1) + " " + JSON.stringify(r));
  }
  const n = k => res.filter(r => r.a === k).length;
  console.log("TOTAL " + A + " vs " + B + ": gana " + n("gana") + " tablas " + n("tablas") + " pierde " + n("pierde"));
  await browser.close(); srv.close();
})();
