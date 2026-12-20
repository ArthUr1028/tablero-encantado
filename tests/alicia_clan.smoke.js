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
// Ghosts of Avalon en línea (2.536): las dos casas ven siempre la misma posición (planos incluidos), la partida se rehace igual desde la lista de jugadas
// (así se reabre una asíncrona), el turno se lee bien del FEN y el mate / la captura del rey dan la victoria a quien corresponde. Servidor simulado.
// Uso: node tests/alicia_clan.smoke.js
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
        liveGame = { id: "g", myColor: c, variant: "alicia", whiteId: "w", blackId: "b", opponentName: "Rival", plyCount: 0, timeInitialSec: null }; flipped = c === "b"; render(); };
      __nueva(VARIANT_START.alicia);
    }, c);
  }
  const a = A.page, b = B.page;
  const t = await a.evaluate(() => ({ reto: [...document.querySelectorAll("#club-compose-variant option")].map(o => o.value), conv: [...document.querySelectorAll("#conv-variant option")].map(o => o.value), nb: NB_VARIANTS.includes("alicia"),
    etiqueta: VARIANT_LABEL.alicia, inicio: VARIANT_START.alicia }));
  ok(t.reto.includes("alicia") && t.conv.includes("alicia") && t.nb && t.etiqueta === "Ghosts of Avalon", "Avalon se puede elegir al retar, convocar y en el cuaderno");
  ok(/ al:-$/.test(t.inicio), "la posición inicial del cliente termina en al:- (igual que la del servidor, 42_alicia_clan.sql)");

  // 1) Partida larga al azar entre las dos casas: cada jugada que sube una llega igual a la otra (misma posición, mismos planos)
  const jugar = async (plies) => {
    subido.length = 0; await a.evaluate(() => __nueva(VARIANT_START.alicia)); await b.evaluate(() => __nueva(VARIANT_START.alicia));
    let n = 0, malas = [], largo = 0, cruces = 0;
    while (n < plies) {
      const turno = await a.evaluate(() => liveState().turn); const P = turno === "w" ? a : b, O = turno === "w" ? b : a;
      const fin = await P.evaluate(() => outcome(liveState())); if (fin !== "normal") break;
      const antes = subido.length;
      await P.evaluate(() => { const ms = legalMoves(liveState()); const cap = ms.filter(m => m.capture); const pool = cap.length && Math.random() < .5 ? cap : ms; commitMove(pool[Math.floor(Math.random() * pool.length)]); });
      for (let i = 0; i < 40 && subido.length === antes; i++) await P.waitForTimeout(25);
      if (subido.length === antes) { malas.push("no subió la jugada " + (n + 1)); break; }
      const fila = subido[subido.length - 1]; n++; largo = Math.max(largo, fila.san.length);
      await O.evaluate(([san, ply]) => handleRemoteMove({ new: { game_id: "g", ply, san } }), [fila.san, n]);
      await O.waitForFunction(k => game.sans.length === k, n, { timeout: 9000 }).catch(() => {});
      const [fp, fo] = [await P.evaluate(() => toFEN(liveState())), await O.evaluate(() => toFEN(liveState()))];
      if (fp !== fo || fp !== fila.fen_after) { malas.push("jugada " + n + " (" + fila.san + "): propia=" + fp + " rival=" + fo + " subida=" + fila.fen_after); break; }
      if (/al:.*[a-h][1-8]/.test(fila.fen_after)) cruces++;
    }
    return { n, malas, largo, cruces, sans: subido.map(r => r.san), fen: subido.length ? subido[subido.length - 1].fen_after : null };
  };
  let totalPlies = 0, todasIguales = true, largoMax = 0, rehacen = true, detalle = [];
  for (let i = 0; i < 4; i++) {
    const r = await jugar(60); totalPlies += r.n; largoMax = Math.max(largoMax, r.largo);
    if (r.malas.length) { todasIguales = false; detalle.push(r.malas[0]); }
    // 2) Reabrir la partida (así entra quien abre una asíncrona): se rehace desde la lista de jugadas y debe dar la misma posición
    const re = await a.evaluate(([sans]) => { liveGame = null; applySanList(VARIANT_START.alicia, sans, { white: "w", black: "b", result: "", resultNote: "" }); return { n: game.sans.length, fen: toFEN(game.states[game.sans.length]) }; }, [r.sans]);
    if (re.n !== r.n || re.fen !== r.fen) { rehacen = false; detalle.push("reabrir " + i + ": " + re.n + "/" + r.n + " " + re.fen + " ≠ " + r.fen); }
  }
  ok(todasIguales, "4 partidas al azar (" + totalPlies + " medias jugadas): las dos casas ven siempre lo mismo, planos incluidos " + (detalle[0] || ""));
  ok(rehacen, "reabrir la partida desde la lista de jugadas da la misma posición (como al abrir una asíncrona)");
  ok(largoMax <= 16, "ninguna jugada pasa de 16 caracteres (máximo " + largoMax + ")");

  // 3) El turno y el plazo se leen bien del FEN aunque las piezas hayan cruzado planos
  const turnos = await a.evaluate(() => { const out = [];
    newGame(VARIANT_START.alicia, { white: "w", black: "b", result: "", resultNote: "" });
    const f0 = toFEN(game.states[0]); out.push(rowTurnPlayerId({ current_fen: f0, ply_count: 0, white_id: "W", black_id: "B" }));
    const m = legalMoves(game.states[0])[0]; const n = applyMove(game.states[0], m); const f1 = toFEN(n);
    out.push(rowTurnPlayerId({ current_fen: f1, ply_count: 1, white_id: "W", black_id: "B" }), /al:/.test(f1)); return out; });
  ok(turnos[0] === "W" && turnos[1] === "B" && turnos[2] === true, "el turno sale bien del FEN de Avalon " + JSON.stringify(turnos));

  // 4) Cierre: capturar al rey y mate declarado dan la victoria a quien movió
  const cierre = async (fen, from, to) => { parches.length = 0; await a.evaluate(f => __nueva(f), fen);
    await a.evaluate(([from, to]) => { const mv = legalMoves(liveState()).find(m => String(m.from) === from && String(m.to) === to); commitMove(mv); }, [String(from), String(to)]);
    await a.waitForTimeout(500); return parches.find(p => p.result) || {}; };
  let p = await cierre("4k3/8/8/8/8/8/8/4R1K1 w - - 0 1 al:-", [7, 4], [0, 4]);
  ok(p.result === "1-0" && p.winner_id === "w" && p.status === "finalizada", "capturar al rey: gana quien lo captura " + JSON.stringify([p.result, p.winner_id]));
  p = await cierre("5nkn/5ppp/8/8/8/8/8/R3K3 w - - 0 1 al:a1.f8.h8", [7, 0], [0, 0]);
  ok(p.result === "1-0" && p.winner_id === "w" && p.status === "finalizada", "mate declarado: gana quien lo da " + JSON.stringify([p.result, p.winner_id]));
  ok(A.errores.length + B.errores.length === 0, "sin errores " + A.errores.concat(B.errores).join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLAS: " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
