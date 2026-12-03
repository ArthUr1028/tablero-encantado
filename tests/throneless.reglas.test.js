// 2.430 · The Throneless Queen: reglas del motor del Tablero (sin motor externo).
// Comprueba, en partidas al azar: (1) mientras está oculta, la Proscrita es un peón en todo (las jugadas son las del ajedrez normal con la marca quitada,
// salvo que ella solo corona dama) más una jugada «revelar»; (2) el estado oculto siempre apunta a un peón propio; (3) revelar deja una dama en el sitio
// y gasta el turno; (4) el FEN con «tq:» se lee y se escribe igual; (5) nunca hay captura de rey.
// Uso: node tests/throneless.reglas.test.js [partidas=300] [semilla=1] [plies=120]
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").split("\n");
const find = re => { const i = src.findIndex(l => re.test(l)); if(i < 0) throw new Error("No encontré " + re); return i; };
const a = find(/^const FILES = /), z = find(/Sonidos \(V218\)/);
const code = "var game=null,liveGame=null,currentMode='play',darkReveal=false,branch=null,vsMachine=false,machineHumanColor='w';\n" +
  src.slice(a, z).join("\n") + "\nthis.__api = { parseFEN, toFEN, legalMoves, applyMove, outcome, inCheck, variantOf, toSAN, cloneState, TQ_START, sqName };";
const ctx = vm.createContext({ document: {}, window: {}, console, Math });
vm.runInContext(code, ctx);
const A = ctx.__api;
let seed = +(process.argv[3] || 1); const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const N = +(process.argv[2] || 300), PLIES = +(process.argv[4] || 120);
let fails = 0, plies = 0, reveals = 0, hiddenPromos = 0, hiddenDeaths = 0, unveils = 0;
const fail = (m, fen) => { if(fails++ < 8) console.log("  FALLA " + m + "\n    " + fen); };
const key = m => A.sqName(m.from || [0, 0]) + A.sqName(m.to) + (m.promo || "");
const pawnsOf = (s, col) => { const o = []; s.board.forEach((row, r) => row.forEach((p, c) => { if(p === col + "p") o.push([r, c]); })); return o; };

// El FEN inicial se lee, se reconoce y se escribe igual
{
  const s = A.parseFEN(A.TQ_START);
  if(A.variantOf(s.board) !== "throneless") fail("variantOf", A.TQ_START);
  if(A.toFEN(s) !== A.TQ_START) fail("ida y vuelta del FEN inicial: " + A.toFEN(s), A.TQ_START);
  const m = A.legalMoves(s).length;
  if(m !== 21) fail("sin damas el inicio tiene 21 jugadas (las 20 de siempre y Rey a d1), salió " + m, A.TQ_START);
}
// Coronación: la Proscrita oculta corona solo dama; un peón común elige; revelada o no, el rival no ve diferencia en la jugada «e8=Q»
{
  const fen = "6k1/P3P3/8/8/8/8/8/4K3 w - - 0 1 tq:a7.-";
  const s = A.parseFEN(fen), mv = A.legalMoves(s).filter(m => m.promo);
  const forA = mv.filter(m => m.from[1] === 0).map(m => m.promo).sort().join(""), forE = mv.filter(m => m.from[1] === 4).map(m => m.promo).sort().join("");
  if(forA !== "q") fail("la Proscrita en la 7.ª solo debe coronar dama, ofrece «" + forA + "»", fen);
  if(forE !== "bnqr") fail("el peón común corona a todo, ofrece «" + forE + "»", fen);
  const n = A.applyMove(s, mv.find(m => m.from[1] === 0));
  if(n.board.tq.w !== null || n.board[0][0] !== "wq") fail("tras coronar la Proscrita debe ser dama y no estar oculta", fen);
  hiddenPromos++;
}

for(let g = 0; g < N; g++){
  let s = A.parseFEN(A.TQ_START);
  for(const col of ["w", "b"]){ const ps = pawnsOf(s, col); s.board.tq[col] = ps[Math.floor(rnd() * ps.length)]; }
  for(let ply = 0; ply < PLIES; ply++){
    const oc = A.outcome(s);
    if(["checkmate", "stalemate", "draw50", "draw3", "material", "nokings"].includes(oc)) break;
    const legal = A.legalMoves(s), fen = A.toFEN(s);
    if(!legal.length) break;
    plies++;
    // invariantes del estado oculto
    for(const col of ["w", "b"]){
      const h = s.board.tq[col];
      if(h && s.board[h[0]][h[1]] !== col + "p") fail("la Proscrita oculta de " + col + " no está sobre un peón propio", fen);
    }
    // FEN ida y vuelta
    const back = A.toFEN(A.parseFEN(fen));
    if(back !== fen) fail("FEN no idempotente: " + back, fen);
    // misma lista que el ajedrez normal con la marca quitada
    const plain = A.cloneState(s); delete plain.board.tq;
    const h = s.board.tq[s.turn];
    const ref = A.legalMoves(plain).filter(m => !(h && m.promo && m.promo !== "q" && m.from[0] === h[0] && m.from[1] === h[1])).map(key).sort();
    const ours = [...new Set(legal.filter(m => !m.reveal && !(m.unveil && legal.some(x => x !== m && !x.unveil && key(x) === key(m)))).map(m => key(m) + (m.unveil && (m.to[0] === 0 || m.to[0] === 7) ? "q" : "")))].sort();
    for(const m of legal.filter(x => x.unveil)){ const n = A.applyMove(s, m); if(!m.capture || !h || n.board[m.to[0]][m.to[1]] !== s.turn + "q" || n.board.tq[s.turn] !== null) fail("desvelo tras capturar", fen); unveils++; }
    if(ref.join() !== ours.join()) fail("jugadas distintas a las del ajedrez normal", fen);
    const rev = legal.filter(m => m.reveal);
    if(rev.length > 1 || (rev.length === 1 && !h)) fail("jugada de revelar mal generada", fen);
    if(h && !A.inCheck(s, s.turn) && !rev.length) fail("fuera de jaque siempre se puede revelar", fen);
    if(h && A.inCheck(s, s.turn) && rev.length) fail("revelar no puede resolver un jaque", fen);
    for(const m of legal){ if(m.capture && m.capture[1] === "k") fail("captura de rey", fen); }
    // elegir jugada (con sesgo a revelar, para ejercitarlo)
    let mv = legal[Math.floor(rnd() * legal.length)];
    if(rev.length && rnd() < .08) mv = rev[0];
    const turn = s.turn, hBefore = s.board.tq[turn], oppBefore = s.board.tq[turn === "w" ? "b" : "w"];
    const san = A.toSAN(s, mv, legal);
    const n = A.applyMove(s, mv);
    if(mv.reveal){
      reveals++;
      if(n.board[mv.to[0]][mv.to[1]] !== turn + "q") fail("revelar no dejó una dama", fen);
      if(n.board.tq[turn] !== null) fail("tras revelar sigue marcada como oculta", fen);
      if(n.turn === s.turn) fail("revelar no gastó el turno", fen);
      if(san !== "Q*" + A.sqName(mv.to)) fail("SAN de revelar: " + san, fen);
    } else {
      if(hBefore && mv.from[0] === hBefore[0] && mv.from[1] === hBefore[1]){
        if(mv.unveil){ if(n.board.tq[turn] !== null) fail("desvelada y sigue oculta", fen); }
        else if(mv.promo){ hiddenPromos++; if(mv.promo !== "q" || n.board.tq[turn] !== null) fail("coronación de la Proscrita", fen); }
        else if(!n.board.tq[turn] || n.board.tq[turn][0] !== mv.to[0] || n.board.tq[turn][1] !== mv.to[1]) fail("la Proscrita no siguió a su peón", fen);
      }
      if(oppBefore && mv.capture){
        const cr = mv.ep ? mv.from[0] : mv.to[0];
        if(oppBefore[0] === cr && oppBefore[1] === mv.to[1]){ hiddenDeaths++; if(n.board.tq[turn === "w" ? "b" : "w"] !== null) fail("capturada y sigue oculta", fen); }
      }
    }
    s = n;
  }
}
console.log(`partidas ${N} · jugadas ${plies} · revelaciones ${reveals} · coronaciones de la Proscrita ${hiddenPromos} · Proscritas capturadas ${hiddenDeaths} · desvelos al capturar ofrecidos ${unveils} · fallas ${fails}`);
process.exit(fails ? 1 : 0);
