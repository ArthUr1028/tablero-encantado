// 2.520 · claudIA juega Alicia: el motor propio (alCore) debe generar EXACTAMENTE las jugadas del motor de referencia de la página (alMoves/alApply),
// jugar legal, ver mates en uno, respetar el tiempo, y claudIA debe contestar en la página sin errores.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("/opt/node-tools/node_modules/playwright-core");
const RAIZ = path.join(__dirname, "..");
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if(!c) fallos++; };
const srv = http.createServer((req, res) => { const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]); if(!fs.existsSync(f)){ res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/javascript" }); fs.createReadStream(f).pipe(res); });
(async () => {
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage();
  const errs = []; page.on("pageerror", e => errs.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0"); await page.waitForTimeout(1500);

  // 1) Conteo de jugadas (perft) contra la referencia
  let r = await page.evaluate(() => {
    const E = alCore(), out = [];
    const refPerft = (s, d) => { const ms = alMoves(s); if(d === 1) return ms.length; let t = 0; for(const m of ms) t += refPerft(alApply(s, m), d - 1); return t; };
    const fens = [
      [ALICIA_START, 3],
      ["r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1 al:-", 3],
      ["r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1 al:-", 3],
      ["r3k2r/p6P/8/8/8/8/p6P/R3K2R w KQkq - 0 1 al:a7.h7", 3],
      ["r3kr1r/8/8/8/8/8/8/R3K2R w KQkq - 0 1 al:f8", 3],
      ["r3k2r/8/8/8/8/8/8/R3Kn1R w KQkq - 0 1 al:f1", 3],
      ["r3k2r/8/8/8/8/8/8/Rn2K2R w KQkq - 0 1 al:b1", 3],
      ["4k3/P7/8/8/8/8/7p/4K3 w - - 0 1 al:-", 3],
      ["4k3/P7/8/8/8/8/7p/4K3 b - - 0 1 al:-", 3],
      ["rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2 al:e5.e4.f3", 3],
      ["r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/8/PPPP1PPP/RNBQK1NR b KQkq - 3 3 al:c6.b5.e5", 3],
      ["8/8/8/3k4/4K3/8/8/8 w - - 0 1 al:d5", 4],
    ];
    for(const [f, d] of fens){ const s = parseFEN(f); E.load(alSerialize(s)); const a = E.perft(d), c = refPerft(s, d); out.push({ f: f.slice(0, 50), d, a, c }); }
    return out;
  });
  for(const x of r) ok(x.a === x.c, "perft " + x.d + " igual a la referencia (" + x.a + ") · " + x.f);

  // 2) Partidas al azar: mismas jugadas, mismo tablero, mismo hash en cada jugada
  r = await page.evaluate(() => {
    const E = alCore(); let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const P = { n: 2, b: 3, r: 4, q: 5 }; let plies = 0, bad = null, promos = 0, castles = 0;
    const enc = m => E.encode(m.from[0], m.from[1], m.to[0], m.to[1], m.promo ? P[m.promo] : 0, m.castle === "K" ? 1 : m.castle === "Q" ? 2 : 0);
    for(let g = 0; g < 250 && !bad; g++){
      let s = parseFEN(ALICIA_START); E.load(alSerialize(s));
      for(let i = 0; i < 90; i++){
        const ms = alMoves(s); if(!ms.length) break;
        const A = new Set(ms.map(enc)), B = new Set(E.list());
        if(A.size !== B.size || [...A].some(x => !B.has(x))){ bad = "jugadas distintas (partida " + g + ", jugada " + i + ") " + toFEN(s); break; }
        const m = ms[Math.floor(rnd() * ms.length)]; if(m.promo) promos++; if(m.castle) castles++;
        E.play(enc(m)); s = alApply(s, m); plies++;
        const d = E.dump(), q = alSerialize(s);
        for(let k = 0; k < 64; k++) if(d.pc[k] !== q.pc[k] || (q.pc[k] && d.wd[k] !== q.wd[k])){ bad = "tablero distinto en " + k + " (partida " + g + ", jugada " + i + ") " + toFEN(s); break; }
        if(bad) break;
        if(d.castle !== q.castle || d.side !== q.side || d.half !== q.half){ bad = "banderas distintas: " + d.castle + "/" + q.castle + " lado " + d.side + "/" + q.side + " mitad " + d.half + "/" + q.half + " " + toFEN(s); break; }
        if(!E.checkHash()){ bad = "hash incremental distinto del completo " + toFEN(s); break; }
        if(s.board.flat().filter(p => p && p[1] === "k").length < 2) break;
      }
    }
    return { plies, bad, promos, castles };
  });
  ok(!r.bad, "250 partidas al azar (" + r.plies + " jugadas, " + r.promos + " coronaciones, " + r.castles + " enroques): mismas jugadas, mismo tablero, banderas y hash" + (r.bad ? " · " + r.bad : ""));
  ok(r.castles >= 5 && r.promos >= 5, "el azar probó enroques y coronaciones");

  // 3) Búsqueda
  r = await page.evaluate(() => {
    const E = alCore(), out = {};
    const run = (fen, cfg) => { const s = parseFEN(fen); E.load(alSerialize(s)); const t0 = performance.now(); const x = E.search(cfg); x.dt = Math.round(performance.now() - t0); x.d = x.move ? E.decode(x.move) : null; x.legal = !x.move || alMoves(s).some(m => { const d = x.d; return m.from[0] === d.fr && m.from[1] === d.fc && m.to[0] === d.tr && m.to[1] === d.tc && (m.promo || null) === (d.promo ? ({2:"n",3:"b",4:"r",5:"q"})[d.promo] : null) && (m.castle || null) === (d.castle === 1 ? "K" : d.castle === 2 ? "Q" : null); }); return x; };
    out.inicio = run(ALICIA_START, { depth: 4, ms: 1500 });
    out.mate1 = run("4k3/8/8/8/8/8/4R3/4K3 w - - 0 1 al:-", { depth: 3, ms: 1000 });   // la torre captura al rey en e8: ¿ve la captura?
    out.mate1b = run("r3k3/8/8/8/8/8/8/R3K3 w - - 0 1 al:-", { depth: 3, ms: 1000 });
    out.dama = run("rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3 al:e5.e4.f3.h4", { depth: 4, ms: 1500 });
    out.unica = run("7k/8/8/8/8/8/8/K7 w - - 0 1 al:-", { depth: 3, ms: 500 });   // rey blanco en a1 con 3 jugadas
    out.tiempo = run(ALICIA_START, { depth: 30, ms: 300 });
    E.load(alSerialize(parseFEN(ALICIA_START))); const t = performance.now(); const q = E.search({ depth: 5, ms: 4000 }); out.nps = Math.round(q.nodes / ((performance.now() - t) / 1000)); out.prof5 = q.depth; out.hashOk = E.checkHash();
    return out;
  });
  ok(r.inicio.legal && r.inicio.depth >= 3, "desde el inicio juega legal y llega a profundidad " + r.inicio.depth + " (" + r.inicio.nodes + " nodos)");
  ok(r.mate1.d && r.mate1.d.fr === 6 && r.mate1.d.tr === 0, "ve la captura del rey (puntaje " + r.mate1.score + ")"); ok(r.mate1.score > 29000, "y la puntúa como victoria");
  ok(r.dama.legal, "con la dama rival en h4 juega legal"); ok(r.unica.legal, "con pocas jugadas juega legal");
  ok(r.tiempo.dt < 600, "respeta el tiempo (300 ms pedidos, " + r.tiempo.dt + " ms) y llegó a profundidad " + r.tiempo.depth);
  ok(r.hashOk, "el hash sigue íntegro tras buscar"); console.log("  info  ≈ " + r.nps + " nodos/s en el hilo de la página (profundidad " + r.prof5 + ")");

  // 4) En la página: claudIA contesta (Worker real) y no hay errores
  r = await page.evaluate(async () => {
    switchVariant("alicia"); currentMode = "play"; vsMachine = true; machineHumanColor = "w"; machineLevel = 10; matchStarted = true; matchPaused = false; render(); persistMachinePrefs && 0;
    const sq = n => [8 - (+n[1]), "abcdefgh".indexOf(n[0])];
    const jug = (a, b) => legalMoves(liveState()).find(m => m.from[0] === sq(a)[0] && m.from[1] === sq(a)[1] && m.to[0] === sq(b)[0] && m.to[1] === sq(b)[1]);
    const out = { tras: [] };
    for(const [a, b] of [["e2", "e4"], ["g1", "f3"], ["f1", "c4"]]){
      const n0 = game.states.length; commitMove(jug(a, b));
      for(let i = 0; i < 120 && !(game.states.length >= n0 + 2); i++) await new Promise(r => setTimeout(r, 100));
      out.tras.push(game.states.length - n0);
    }
    out.fen = toFEN(liveState()); out.variant = variantOf(liveState().board); out.vs = vsMachine; out.pensando = machineThinking;
    return out;
  });
  ok(r.vs && r.variant === "alicia", "Alicia ya no apaga a claudIA");
  ok(r.tras.every(x => x === 2), "claudIA contestó las 3 jugadas (tras cada una, " + r.tras.join(",") + " jugadas nuevas) · " + r.fen);
  ok(!r.pensando, "y ya no está pensando");
  ok(errs.length === 0, "sin errores de página" + (errs.length ? ": " + errs.slice(0, 2).join(" | ") : ""));
  await b.close(); srv.close();
  console.log(fallos ? "\nFALLÓ (" + fallos + ")" : "\nTodo bien"); process.exit(fallos ? 1 : 0);
})();
