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
// Covenants en línea (2.602): las dos casas ven siempre la misma posición (capturas múltiples y sacrificios incluidos), la partida se rehace
// desde la lista de jugadas y el final da el resultado correcto. Servidor simulado. Uso: node tests/covenants_clan.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--autoplay-policy=no-user-gesture-required"] });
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
        liveGame = { id: "g", myColor: c, variant: "covenants", whiteId: "w", blackId: "b", opponentName: "Rival", plyCount: 0, timeInitialSec: null }; flipped = c === "b"; render(); };
      __nueva(VARIANT_START.covenants);
    }, c);
  }
  const a = A.page, b = B.page;
  const t = await a.evaluate(() => ({ reto: [...document.querySelectorAll("#club-compose-variant option")].map(o => o.value), conv: [...document.querySelectorAll("#conv-variant option")].map(o => o.value), nb: NB_VARIANTS.includes("covenants"),
    etiqueta: VARIANT_LABEL.covenants, inicio: VARIANT_START.covenants }));
  ok(t.reto.includes("covenants") && t.conv.includes("covenants") && t.nb && t.etiqueta === "Covenants", "Covenants se puede elegir al retar, convocar y en el cuaderno");
  ok(/ cv$/.test(t.inicio) && require("fs").readFileSync(path.join(RAIZ, "44_covenants_clan.sql"), "utf8").includes("'" + t.inicio + "'"), "la posición inicial del cliente es idéntica a la del servidor");
  // 1) Partida larga al azar entre las dos casas: cada jugada que sube una llega igual a la otra (misma posición, mismos planos)
  const jugar = async (plies) => {
    subido.length = 0; await a.evaluate(() => __nueva(VARIANT_START.covenants)); await b.evaluate(() => __nueva(VARIANT_START.covenants));
    let n = 0, malas = [], largo = 0, cruces = 0;
    while (n < plies) {
      const turno = await a.evaluate(() => liveState().turn); const P = turno === "w" ? a : b, O = turno === "w" ? b : a;
      const fin = await P.evaluate(() => outcome(liveState())); if (fin !== "normal") break;
      const antes = subido.length;
      await P.evaluate(() => { const ms = legalMoves(liveState()); const cap = ms.filter(m => m.capture), sac = ms.filter(m => m.suicide); const pool = sac.length && Math.random() < .15 ? sac : cap.length && Math.random() < .5 ? cap : ms; commitMove(pool[Math.floor(Math.random() * pool.length)]); });
      for (let i = 0; i < 40 && subido.length === antes; i++) await P.waitForTimeout(25);
      if (subido.length === antes) { malas.push("no subió la jugada " + (n + 1)); break; }
      const fila = subido[subido.length - 1]; n++; largo = Math.max(largo, fila.san.length);
      await O.evaluate(([san, ply]) => handleRemoteMove({ new: { game_id: "g", ply, san } }), [fila.san, n]);
      await O.waitForFunction(k => game.sans.length === k, n, { timeout: 9000 }).catch(() => {});
      const [fp, fo] = [await P.evaluate(() => toFEN(liveState())), await O.evaluate(() => toFEN(liveState()))];
      if (fp !== fo || fp !== fila.fen_after) { malas.push("jugada " + n + " (" + fila.san + "): propia=" + fp + " rival=" + fo + " subida=" + fila.fen_after); break; }
      if (/†|x[a-j][1-8],/.test(fila.san)) cruces++;
    }
    return { n, malas, largo, cruces, sans: subido.map(r => r.san), fen: subido.length ? subido[subido.length - 1].fen_after : null };
  };
  let especiales = 0, totalPlies = 0, todasIguales = true, largoMax = 0, rehacen = true, detalle = [];
  for (let i = 0; i < 4; i++) {
    const r = await jugar(60); totalPlies += r.n; especiales += r.cruces; largoMax = Math.max(largoMax, r.largo);
    if (r.malas.length) { todasIguales = false; detalle.push(r.malas[0]); }
    // 2) Reabrir la partida (así entra quien abre una asíncrona): se rehace desde la lista de jugadas y debe dar la misma posición
    const re = await a.evaluate(([sans]) => { liveGame = null; applySanList(VARIANT_START.covenants, sans, { white: "w", black: "b", result: "", resultNote: "" }); return { n: game.sans.length, fen: toFEN(game.states[game.sans.length]) }; }, [r.sans]);
    if (re.n !== r.n || re.fen !== r.fen) { rehacen = false; detalle.push("reabrir " + i + ": " + re.n + "/" + r.n + " " + re.fen + " ≠ " + r.fen); }
  }
  ok(todasIguales, "4 partidas al azar (" + totalPlies + " medias jugadas, " + especiales + " sacrificios o capturas múltiples): las dos casas ven siempre lo mismo " + (detalle[0] || ""));
  ok(rehacen, "reabrir la partida desde la lista de jugadas da la misma posición (como al abrir una asíncrona)");
  ok(largoMax <= 48, "ninguna jugada pasa de 48 caracteres (máximo " + largoMax + ")");

  // 3) El turno se lee bien del FEN
  const turnos = await a.evaluate(() => { newGame(VARIANT_START.covenants, { white: "w", black: "b", result: "", resultNote: "" });
    const f0 = toFEN(game.states[0]), f1 = toFEN(applyMove(game.states[0], legalMoves(game.states[0])[0]));
    return [rowTurnPlayerId({ current_fen: f0, ply_count: 0, white_id: "W", black_id: "B" }), rowTurnPlayerId({ current_fen: f1, ply_count: 1, white_id: "W", black_id: "B" })]; });
  ok(turnos[0] === "W" && turnos[1] === "B", "el turno sale bien " + JSON.stringify(turnos));
  // 4) Cierre: capturar al rey da la victoria a quien movió; dejar al rival sin ninguna jugada y sin amenaza es tablas
  const cierre = async (fen, pick) => { parches.length = 0; await a.evaluate(f => __nueva(f), fen);
    const hay = await a.evaluate(src => { const mv = legalMoves(liveState()).find(new Function("m", "s", "return " + src).bind(null) && (m => new Function("m", "s", "return " + src)(m, liveState()))); if (mv) commitMove(mv); return !!mv; }, pick);
    await a.waitForTimeout(600); return Object.assign({ hay }, parches.find(p => p.result) || {}); };
  let p = await cierre("10/10/10/10/10/10/4k5/4K5 w - - 0 1 cv", "cvTakesKing(m)");
  ok(p.result === "1-0" && p.winner_id === "w" && p.status === "finalizada", "capturar al rey: gana quien lo captura " + JSON.stringify([p.hay, p.result, p.winner_id]));
  p = await cierre("1k8/1Q8/10/10/10/10/2K7/9P w - - 0 1 cv", "outcome(applyMove(s, m), s) === 'stalemate'");
  ok(p.result === "1/2-1/2" && !p.winner_id, "rival sin jugadas y sin amenaza: tablas " + JSON.stringify([p.hay, p.result, p.winner_id]));
  ok(A.errores.length + B.errores.length === 0, "sin errores " + A.errores.concat(B.errores).join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLAS: " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
