const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(res)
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
// 2.465: Throneless en línea, dos clientes y un servidor falso con las reglas del sobre sellado.
// Uso: node tests/throneless_clan.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const A = await abrir(browser, false), B = await abrir(browser, false);
  const S = { w: null, b: null, abierto: {}, fin: false, subido: [] };
  for (const [P, c] of [[A, "w"], [B, "b"]]) {
    await P.page.exposeFunction("srvRpc", (fn, a) => {
      if (fn === "throneless_elegir") { S[c] = a.p_square; return { data: { turn_started_at: S.w && S.b ? new Date().toISOString() : null } }; }
      return { data: ["w", "b"].filter(k => S[k]).map(k => ({ color: k, square: (k === c || S.abierto[k] || S.fin) ? S[k] : null })) };
    });
    await P.page.exposeFunction("srvMove", row => { S.subido.push(row.san + " " + row.fen_after); if (row.san.includes("*")) S.abierto[c] = true; });
    await P.page.evaluate(c => {
      accountProfile = { id: c, display_name: c };
      const q = { select: () => q, eq: () => q, order: async () => ({ data: [] }), maybeSingle: async () => ({ data: null }), then: f => f({ data: [] }), update: () => ({ eq: () => ({ select: async () => ({ data: [1] }) }) }), insert: async r => { await srvMove(r); return {}; } };
      sb.rpc = (f, a) => srvRpc(f, a); sb.from = () => q;
      vsMachine = false; currentMode = "play"; newGame(tqInicio(null), { white: "w", black: "b", result: "", resultNote: "" }); matchStarted = true; matchPaused = false;
      liveGame = { id: "g", myColor: c, variant: "throneless", whiteId: "w", blackId: "b", opponentName: "Rival", plyCount: 0, timeInitialSec: null, tq: { w: null, b: null, ready: false } };
      flipped = c === "b"; render();
    }, c);
  }
  const a = A.page, b = B.page;
  await a.evaluate(() => tryMove([6, 4], [4, 4]));
  ok(await a.evaluate(() => game.sans.length === 0 && tqPickPending()), "sin elegir no se mueve");
  await a.evaluate(() => tqPickAt(6, 3)); await a.waitForTimeout(300);   // blancas: d2
  ok(await a.evaluate(() => tqSinSobres() && document.querySelectorAll("#board .tq-oculta").length === 1), "blancas: sellada, esperando");
  ok(await b.evaluate(() => tqPickPending()), "negras también puede elegir en turno de blancas");
  await b.evaluate(() => tqPickAt(1, 3)); await b.waitForTimeout(300);   // negras: d7
  ok(await b.evaluate(() => !tqSinSobres() && liveGame.tq.w === null), "negras no conoce el sobre blanco");
  await a.evaluate(() => { liveGame.tq.ready = true; render(); });
  let ply = 0;
  const juega = async (de, otro, buscar) => {
    const san = await de.evaluate(async src => { const L = legalMoves(liveState()); const mv = L.find(eval(src)); commitMove(mv); await new Promise(r => setTimeout(r, 150)); return game.sans[game.sans.length - 1]; }, buscar);
    ply++;
    await otro.evaluate(([san, ply]) => handleRemoteMove({ new: { game_id: "g", ply, san } }), [san, ply]);
    if (ply <= 2) {   // 2.478: la primera jugada de cada bando llega precedida del humo del rival sobre sus 8 peones (sin mover aún)
      const h = await otro.evaluate(([ply]) => { const c = ply === 1 ? "w" : "b"; return { humo: document.querySelectorAll("#board .piece." + c + ".tq-forjando").length, sans: game.sans.length, capuchas: document.querySelectorAll("#board .piece." + c + " .tq-capucha, #board .piece." + c + " .tq-f-estrella, #board .piece." + c + " .tq-f-peon").length }; }, [ply]);
      ok(h.humo === 8 && h.sans === ply - 1 && h.capuchas === 0, "antes de la jugada " + ply + " del rival: humo en sus 8 peones, sin rastro de cuál es, y aún no mueve " + JSON.stringify(h));
    }
    await otro.waitForFunction(n => game.sans.length === n, ply, { timeout: 9000 }).catch(() => {});
    ok(await otro.evaluate(n => game.sans.length === n, ply), "llega al rival " + san);
    return san;
  };
  const m = (f, t) => "m => !m.reveal && !m.unveil && m.from[0]===" + f[0] + " && m.from[1]===" + f[1] + " && m.to[0]===" + t[0] + " && m.to[1]===" + t[1];
  await juega(a, b, m([6, 4], [4, 4]));
  await juega(b, a, m([1, 3], [3, 3]));      // la Proscrita negra avanza a d5, oculta
  await juega(a, b, m([4, 4], [3, 3]));      // exd5: captura a la Proscrita sin saberlo
  ok(await a.evaluate(() => !document.getElementById("movelist") && !tqCapturoOculta(2)), "durante la partida no se dice nada");
  await juega(b, a, m([0, 1], [2, 2]));
  const q = await juega(a, b, "m => m.reveal");
  ok(q.startsWith("Q*"), "revelación " + q);
  ok(await b.evaluate(() => liveState().board.flat().filter(p => p === "wq").length === 1 && liveGame.tq.w === "d2"), "negras abre el sobre y ve la dama");
  ok(S.subido.every(x => x.includes("tq:-.-")), "ningún FEN subido lleva el secreto");
  S.fin = true;
  for (const p of [a, b]) await p.evaluate(() => { game.result = "1-0"; render(); });
  await a.waitForTimeout(1500);
  for (const [p, n] of [[a, "blancas"], [b, "negras"]]) {
    const pgn = await p.evaluate(() => toPGN());
    ok(pgn.includes("exd5 {(*)}"), n + ": (*) tras terminar");
  }
  // ahogado dudoso: blancas no conoce el sobre negro y no declara tablas; negras (que sí) solo si de verdad no puede
  const FEN = "k7/p7/P7/1Q6/8/8/8/7K b - - 0 1 tq:-.";
  const dud = await a.evaluate(f => { game.result = ""; liveGame.tq.b = null; return outcome(parseFEN(f + "-")); }, FEN);
  ok(dud === "normal", "blancas no declara el ahogado del rival " + dud);
  const conRevelar = await b.evaluate(f => { game.result = ""; return outcome(parseFEN(f + "a7")); }, FEN);
  ok(conRevelar === "normal", "negras con Proscrita puede revelar " + conRevelar);
  const sin = await b.evaluate(f => outcome(parseFEN(f + "-")), FEN);
  ok(sin === "stalemate", "negras sin Proscrita: ahogado de verdad " + sin);
  ok(A.errores.length + B.errores.length === 0, "sin errores " + A.errores.concat(B.errores).join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS: " + fallos : "TODO OK"); process.exit(fallos ? 1 : 0);
})();
