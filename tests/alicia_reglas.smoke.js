// 2.513 · Alicia (Alice Chess): reglas del motor (movimientos, capturas, jaque por mundo, bloqueo por tránsito, clavadas, enroque, mate).
// Uso: node tests/alicia_reglas.smoke.js   (necesita playwright-core y un Chromium; busca /opt/node-tools)
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  const t = f.endsWith(".js") ? "application/javascript" : f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream";
  res.writeHead(200, { "Content-Type": t }); fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 700, height: 1000 } })).newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try { localStorage.clear(); } catch (e) {} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" }); await page.waitForTimeout(1500);
  const T = (fen, f) => page.evaluate(([fen, f]) => { const s = parseFEN(fen); const sq = n => [8 - (+n[1]), "abcdefgh".indexOf(n[0])]; const mv = (st, a, b) => legalMoves(st).find(m => m.from[0] === sq(a)[0] && m.from[1] === sq(a)[1] && m.to[0] === sq(b)[0] && m.to[1] === sq(b)[1]);
    const dest = (st, a) => legalMoves(st).filter(m => m.from[0] === sq(a)[0] && m.from[1] === sq(a)[1]).map(m => "abcdefgh"[m.to[1]] + (8 - m.to[0])).sort().join(" "); return eval(f)(s, sq, mv, dest); }, [fen, f]);
  let r;
  const INI = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 al:-";
  r = await T(INI, "(s,sq,mv,dest)=>{ const n=legalMoves(s).length; const s2=applyMove(s,mv(s,'b1','c3')); return {v:variantOf(s.board), n, fen:toFEN(s2), n2:legalMoves(s2).length, capt:legalMoves(s2).filter(m=>m.capture).length}; }");
  ok(r.v === "alicia" && r.n === 20, "inicio: variante alicia y 20 jugadas"); ok(/ al:c3$/.test(r.fen) && r.n2 === 20 && r.capt === 0, "1.Cc3: el caballo pasa al espejo (c3) y las negras no pueden capturarlo (" + r.fen.split(" ").slice(-1) + ")");
  r = await T("4k3/8/8/8/P7/8/8/R3K3 w - - 0 1 al:a4", "(s,sq,mv,dest)=>dest(s,'a1')");
  ok(!r.split(" ").includes("a4") && r.split(" ").includes("a5") && r.split(" ").includes("a8"), "la torre de A no va a una casilla ocupada en B (a4) pero atraviesa el peón del espejo: " + r);
  r = await T("4k3/8/8/8/p7/8/8/R3K3 w - - 0 1 al:-", "(s,sq,mv,dest)=>{ const m=mv(s,'a1','a4'); return {ok:!!m&&!!m.capture, fen:m?toFEN(applyMove(s,m)):''}; }");
  ok(r.ok && / al:a4$/.test(r.fen), "capturar en el propio mundo es legal y la torre pasa al espejo (" + r.fen.split(" ").slice(-1) + ")");
  r = await T("4k3/8/8/8/p7/8/8/R3K3 w - - 0 1 al:a4", "(s,sq,mv,dest)=>dest(s,'a1').split(' ').includes('a4')"); ok(r === false, "no se captura una pieza del otro mundo");
  r = await T("4r2k/8/8/8/8/8/8/4K3 b - - 0 1 al:-", "(s,sq,mv)=>{ const m=mv(s,'e8','e1'); return {cap:!!m&&m.capture==='wk', oc:m?outcome(applyMove(s,m)):'', chk:inCheck(s,'w')}; }");
  ok(r.cap && r.oc === "checkmate" && r.chk === false, "se gana capturando al rey: la torre de A lo captura y pierde quien tenía el turno (" + r.oc + "); no hay jaque");
  r = await T("4r2k/8/8/8/8/8/8/4K3 b - - 0 1 al:e8", "(s,sq,mv)=>!!mv(s,'e8','e1')"); ok(r === false, "la misma torre en el espejo no ve al rey de A");
  r = await T("4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1 al:-", "(s,sq,mv,dest)=>dest(s,'e2')"); ok(r.split(' ').length > 3, "sin clavadas: la torre puede dejar la columna aunque deje al rey a tiro (" + r + ")");
  r = await T("R4nkn/5ppp/8/8/8/8/8/4K3 b - - 0 1 al:f8.h8", "(s)=>({oc:outcome(s), chk:inCheck(s,'b')})"); ok(r.oc === "checkmate" && r.chk === false, "mate declarado: el rey está a tiro, no puede cruzar (casillas ocupadas en el espejo) ni hay bloqueo (" + r.oc + ")");
  r = await T("R5k1/5ppp/8/8/8/8/8/4K3 b - - 0 1 al:-", "(s,sq,mv)=>({oc:outcome(s), huida:!!mv(s,'g8','f8')})"); ok(r.oc === "normal" && r.huida, "el rey a tiro escapa cruzando al espejo: no es mate (" + r.oc + ")");
  r = await T("R5k1/5ppp/8/8/8/8/8/4K3 b - - 0 1 al:-", "(s,sq,mv)=>{ const n=applyMove(s,mv(s,'h7','h6')); return {oc:outcome(n), cap:!!legalMoves(n).find(m=>m.capture==='bk')}; }"); ok(r.cap, "si ignoras el jaque y mueves otra cosa, el rival captura tu rey (la partida sigue hasta entonces: " + r.oc + ")");
  r = await T("4k3/8/8/8/8/8/8/4K3 w - - 0 1 al:-", "(s)=>outcome(s)"); ok(r === "normal", "reyes lejanos: partida normal");
  r = await T("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1 al:-", "(s,sq,mv)=>{ const a=mv(s,'e1','g1'), b=mv(s,'e1','c1'); return {oo:!!a&&a.castle==='K', ooo:!!b&&b.castle==='Q', fen:a?toFEN(applyMove(s,a)):'', fen2:b?toFEN(applyMove(s,b)):''}; }");
  ok(r.oo && r.ooo, "enroque corto y largo disponibles al inicio"); ok(/^r3k2r\/8\/8\/8\/8\/8\/8\/R4RK1 /.test(r.fen) && / al:g1$/.test(r.fen), "tras O-O el rey pasa al espejo (g1) y la torre se queda en A (f1): " + r.fen.split(" ").slice(-1));
  r = await T("r3kr1r/8/8/8/8/8/8/R3K2R w KQkq - 0 1 al:f8", "(s,sq,mv)=>({oo:!!mv(s,'e1','g1'), ooo:!!mv(s,'e1','c1')})"); ok(r.oo && r.ooo, "una torre enemiga que vigila f1 desde el espejo no impide enrocar");
  r = await T("r3k2r/8/8/8/8/8/8/R3K1nR w KQkq - 0 1 al:g1", "(s,sq,mv)=>({oo:!!mv(s,'e1','g1'), ooo:!!mv(s,'e1','c1')})"); ok(!r.oo && r.ooo, "con una pieza en g1 del espejo el rey no puede llegar allí: sin enroque corto");
  r = await T("r3k2r/8/8/8/8/8/8/R3Kn1R w KQkq - 0 1 al:f1", "(s,sq,mv)=>({oo:!!mv(s,'e1','g1')})"); ok(r.oo === false, "una pieza en f1 del espejo estorba: la torre no puede caer encima (y nunca se borra una pieza)");
  r = await T("r3k2r/8/8/8/8/8/8/Rn2K2R w KQkq - 0 1 al:b1", "(s,sq,mv)=>({ooo:!!mv(s,'e1','c1')})"); ok(r.ooo === true, "una pieza en b1 del espejo no estorba: ni el rey ni la torre llegan allí");
  r = await T("r3k2r/8/8/8/8/8/8/R2nK2R w KQkq - 0 1 al:d1", "(s,sq,mv)=>({ooo:!!mv(s,'e1','c1')})"); ok(r.ooo === false, "una pieza en d1 del espejo estorba el enroque largo (la torre aterriza ahí)");
  r = await T("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1 al:-", "(s,sq,mv)=>{ let t=0; const f=(s,d)=>{ if(!d) return; for(const m of legalMoves(s)){ const n=applyMove(s,m); const c=n.board.flat().filter(Boolean).length, c0=s.board.flat().filter(Boolean).length; if(c<c0 && !m.capture) t++; f(n,d-1); } }; f(s,2); return {perdidas:t}; }"); ok(r.perdidas === 0, "ninguna jugada hace desaparecer una pieza sin capturarla");
  r = await T("r3k2r/8/8/8/8/8/8/R3KnbR w KQkq - 0 1 al:f1.g1", "(s,sq,mv)=>({oo:!!mv(s,'e1','g1')})"); ok(r.oo === false, "g1 ocupada en el espejo: el rey no puede cruzar");
  r = await T("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1 al:-", "(s,sq,mv)=>{ const a=mv(s,'e1','g1'); const n=applyMove(s,a); return {oo:!!a, f1:n.board[7][5], g1:n.board[7][6], alF:!!n.board.al['7,5'], alG:!!n.board.al['7,6']}; }"); ok(r.f1 === "wr" && r.g1 === "wk" && !r.alF && r.alG, "O-O: rey en g1 (espejo) y torre en f1 (A)");
  r = await T("7k/8/8/8/8/8/pp6/Kp6 w - - 0 1 al:a2.b2.b1", "(s)=>({n:legalMoves(s).length, oc:outcome(s)})"); ok(r.n === 0 && r.oc === "checkmate", "rey sin jugadas (casillas ocupadas en el espejo): pierde quien tiene el turno (" + r.oc + ")");
  r = await T("4k3/8/8/8/8/4n3/4P3/4K3 w - - 0 1 al:e3", "(s,sq,mv,dest)=>dest(s,'e2')"); ok(r === "e4", "peón: el caballo del espejo en e3 impide el paso simple pero no bloquea el doble (" + r + ")");
  r = await T("4k3/P7/8/8/8/8/8/4K3 w - - 0 1 al:-", "(s,sq,mv)=>legalMoves(s).filter(m=>m.promo).length"); ok(r === 4, "coronación normal (4 opciones)");
  r = await T(INI, "(s,sq,mv)=>{ const a=applyMove(s,mv(s,'e2','e4')); return a.ep; }"); ok(r === null, "sin captura al paso (ep nula tras e2-e4)");
  r = await T("4k3/8/8/8/8/8/8/4K3 w - - 0 1 al:-", "(s)=>outcome(s)"); ok(r === "normal", "rey contra rey no son tablas automáticas (pueden capturarse)");
  r = await T(INI, "(s)=>{ const x=parseFEN(toFEN(s)); return toFEN(x)===toFEN(s) && variantOf(x.board)==='alicia'; }"); ok(r === true, "FEN: ida y vuelta");
  ok(errores.length === 0, "sin errores de página" + (errores.length ? ": " + errores[0] : ""));
  await browser.close(); srv.close();
  console.log(fallos ? "\nHAY " + fallos + " FALLO(S)" : "\nTodo bien"); process.exit(fallos ? 1 : 0);
})();
