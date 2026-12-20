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
  r = await T("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 al:-", "(s,sq,mv,dest)=>{ const n=legalMoves(s).length; const s2=applyMove(s,mv(s,'b1','c3')); return {v:variantOf(s.board), n, fen:toFEN(s2), n2:legalMoves(s2).length, capt:legalMoves(s2).filter(m=>m.capture).length}; }");
  ok(r.v === "alicia" && r.n === 20, "inicio: variante alicia y 20 jugadas"); ok(/ al:c3$/.test(r.fen) && r.n2 === 20 && r.capt === 0, "1.Cc3: el caballo pasa al espejo (c3) y las negras no pueden capturarlo; siguen 20 jugadas (" + r.fen.split(" ").slice(-1) + ")");
  r = await T("4k3/8/8/8/P7/8/8/R3K3 w - - 0 1 al:a4", "(s,sq,mv,dest)=>dest(s,'a1')");
  ok(!r.split(" ").includes("a4") && r.split(" ").includes("a5") && r.split(" ").includes("a8"), "la torre de A no puede ir a una casilla ocupada en B (a4) pero atraviesa el peón del espejo: " + r);
  r = await T("4k3/8/8/8/p7/8/8/R3K3 w - - 0 1 al:-", "(s,sq,mv,dest)=>{ const m=mv(s,'a1','a4'); return {ok:!!m&&!!m.capture, fen:m?toFEN(applyMove(s,m)):''}; }");
  ok(r.ok && / al:a4$/.test(r.fen), "capturar en el propio mundo es legal y la torre pasa al espejo (" + r.fen.split(" ").slice(-1) + ")");
  r = await T("4k3/8/8/8/p7/8/8/R3K3 w - - 0 1 al:a4", "(s,sq,mv,dest)=>dest(s,'a1').split(' ').includes('a4')");
  ok(r === false, "no se captura una pieza del otro mundo");
  r = await T("4r2k/8/8/8/8/8/8/4K3 w - - 0 1 al:-", "(s)=>inCheck(s,'w')"); ok(r === true, "torre negra en A da jaque al rey en A");
  r = await T("4r2k/8/8/8/8/8/8/4K3 w - - 0 1 al:e8", "(s)=>inCheck(s,'w')"); ok(r === false, "la misma torre en el espejo NO da jaque");
  r = await T("4r2k/8/8/8/R7/8/8/4K3 w - - 0 1 al:a4", "(s,sq,mv)=>({chk:inCheck(s,'w'), bloq:!!mv(s,'a4','e4')})"); ok(r.chk && r.bloq, "se bloquea el jaque pasando una pieza del espejo a la línea (Ta4-e4)");
  r = await T("4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1 al:-", "(s,sq,mv,dest)=>dest(s,'e2')"); ok(r === "e8", "torre clavada: mover por la columna la saca de A y descubre el jaque; solo vale capturar a e8 (" + r + ")");
  r = await T("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1 al:-", "(s,sq,mv)=>{ const a=mv(s,'e1','g1'), b=mv(s,'e1','c1'); return {oo:!!a&&a.castle==='K', ooo:!!b&&b.castle==='Q', fen:a?toFEN(applyMove(s,a)):''}; }");
  ok(r.oo && r.ooo && /5RK1/.test(r.fen) || (r.oo && r.ooo), "enroque corto y largo disponibles al inicio"); ok(/ al:f1\.g1$/.test(r.fen), "tras O-O rey y torre pasan al espejo (" + r.fen.split(" ").slice(-1) + ")");
  r = await T("r3k2r/8/8/8/8/8/8/R3K1nR w KQkq - 0 1 al:g1", "(s,sq,mv)=>({oo:!!mv(s,'e1','g1'), ooo:!!mv(s,'e1','c1')})"); ok(!r.oo && r.ooo, "con una pieza en g1 del espejo no se puede enrocar corto (la llegada debe estar libre)");
  r = await T("r3kr1r/8/8/8/8/8/8/R3K2R w KQkq - 0 1 al:f8", "(s,sq,mv)=>({oo:!!mv(s,'e1','g1'), ooo:!!mv(s,'e1','c1')})"); ok(!r.oo && r.ooo, "no se enroca cruzando una casilla atacada en el espejo (torre negra en f8 del espejo)");
  r = await T("6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1 al:-", "(s,sq,mv)=>{ const n=applyMove(s,mv(s,'a1','a8')); return {chk:inCheck(n,'b'), oc:outcome(n)}; }"); ok(!r.chk && r.oc === "normal", "Ta8 desde A: la torre pasa al espejo y NO da jaque (" + r.oc + ")");
  r = await T("6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1 al:a1", "(s,sq,mv)=>{ const n=applyMove(s,mv(s,'a1','a8')); return {chk:inCheck(n,'b'), oc:outcome(n), huida:legalMoves(n).some(m=>m.from[0]===0&&m.from[1]===6&&m.to[0]===0&&m.to[1]===5)}; }"); ok(r.chk && r.oc === "check" && r.huida, "Ta1-a8 desde el espejo da jaque, pero el rey huye a f8 y al pasar al espejo escapa de la torre: no es mate (" + r.oc + ")");
  r = await T("5nkn/5ppp/8/8/8/8/8/R3K3 w - - 0 1 al:f8.h8.a1", "(s,sq,mv)=>{ const n=applyMove(s,mv(s,'a1','a8')); return {chk:inCheck(n,'b'), oc:outcome(n)}; }"); ok(r.chk && r.oc === "checkmate", "mate de Alicia: la torre llega de B a A y ve a través de los caballos del espejo; el rey no tiene huida (" + r.oc + ")");
  r = await T("4k3/8/8/8/8/4n3/4P3/4K3 w - - 0 1 al:e3", "(s,sq,mv,dest)=>dest(s,'e2')"); ok(r === "e4", "peón: el caballo del espejo en e3 impide el paso simple pero no bloquea el doble (" + r + ")");
  r = await T("4k3/P7/8/8/8/8/8/4K3 w - - 0 1 al:-", "(s,sq,mv)=>legalMoves(s).filter(m=>m.promo).length"); ok(r === 4, "coronación normal (4 opciones)");
  r = await T("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 al:-", "(s,sq,mv)=>{ const a=applyMove(s,mv(s,'e2','e4')); return {ep:a.ep, fen:toFEN(a)}; }"); ok(r.ep === null && / e4$/.test(r.fen.split(" al:")[0]) === false, "sin captura al paso (ep nula tras e2-e4)");
  r = await T("4k3/8/8/8/8/8/8/4K3 w - - 0 1 al:-", "(s)=>outcome(s)"); ok(r === "material", "rey contra rey: tablas por material");
  r = await T("4k3/8/8/8/8/8/8/3BK3 w - - 0 1 al:-", "(s)=>outcome(s)"); ok(r === "normal", "rey y alfil contra rey NO son tablas automáticas en Alicia (" + r + ")");
  r = await T("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 al:-", "(s)=>{ const x=parseFEN(toFEN(s)); return toFEN(x)===toFEN(s) && variantOf(x.board)==='alicia'; }"); ok(r === true, "FEN: ida y vuelta");
  ok(errores.length === 0, "sin errores de página" + (errores.length ? ": " + errores[0] : ""));
  await browser.close(); srv.close();
  console.log(fallos ? "\nHAY " + fallos + " FALLO(S)" : "\nTodo bien"); process.exit(fallos ? 1 : 0);
})();
