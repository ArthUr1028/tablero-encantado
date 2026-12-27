// Covenants (2.557): reglas y prueba en pantalla. Uso: node tests/covenants.smoke.js   (SHOTS=carpeta guarda capturas)
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
const SHOTS = process.env.SHOTS;
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.getElementById("mode-play").click(); });

  // reglas: piezas sueltas en un tablero vacío
  const R = await page.evaluate(() => {
    const st = (pzs, turn = "w") => {
      const b = Array.from({ length: 8 }, () => Array(8).fill("")); b.cv = true;
      for (const [sq, p] of pzs) b[8 - +sq[1]]["abcdefgh".indexOf(sq[0])] = p;
      return { board: b, turn, castle: {}, ep: null, half: 0, full: 1 };
    };
    const K = [["a1", "wk"], ["h8", "bk"]];
    const find = (s, a, z) => legalMoves(s).find(m => sqName(m.from) === a && sqName(m.to) === z);
    const caps = (s, a, z) => { const m = find(s, a, z); return m ? (m.caps || []).map(x => sqName([x[0], x[1]])).sort().join(",") : "NO"; };
    const out = {};
    out.pinza = caps(st(K.concat([["c1", "wp"], ["d4", "bp"], ["e4", "wp"]])), "c1", "c4");
    out.entreDos = caps(st(K.concat([["c1", "wp"], ["b4", "bp"], ["d4", "bp"]])), "c1", "c4");
    out.assassin = caps(st(K.concat([["d4", "wr"], ["c3", "bn"]])), "d4", "f6");
    out.assassinOtra = caps(st(K.concat([["d4", "wr"], ["c3", "bn"]])), "d4", "d6");
    out.dragon = caps(st(K.concat([["a4", "wn"], ["c4", "bp"], ["e4", "br"]])), "a4", "f4");
    out.dragonJuntas = caps(st(K.concat([["a4", "wn"], ["c4", "bp"], ["d4", "br"]])), "a4", "e4");
    out.senescal = caps(st([["b2", "wk"], ["h8", "bk"], ["g4", "wa"], ["b7", "bp"], ["g2", "br"]]), "g4", "g7");
    out.reyActiva = caps(st([["a2", "wk"], ["h8", "bk"], ["e5", "wa"], ["b5", "bp"]]), "a2", "b2");
    out.reySenescalPar = caps(st([["a2", "wk"], ["h8", "bk"], ["e5", "wa"], ["f6", "bq"], ["b5", "bp"]]), "a2", "b2");
    out.paralisis = legalMoves(st(K.concat([["d4", "wp"], ["e5", "bq"]]))).filter(m => sqName(m.from) === "d4").map(m => m.suicide ? "sac" : "mov").join();
    out.reyParalizado = legalMoves(st([["a1", "wk"], ["b2", "bq"], ["h8", "bk"]])).length;
    out.arlequinDragon = caps(st(K.concat([["a4", "wb"], ["c4", "bn"]])), "a4", "d4");
    out.arlequinPeon = caps(st(K.concat([["a4", "wb"], ["c4", "bp"]])), "a4", "b4");
    out.arlequinArlequin = caps(st(K.concat([["a4", "wb"], ["c4", "bb"]])), "a4", "d4");
    out.arlequinRey = caps(st([["a1", "wk"], ["c4", "wb"], ["d5", "bk"]]), "c4", "d5");
    out.arlequinPinza = caps(st(K.concat([["c1", "wb"], ["d4", "bp"], ["e4", "wp"]])), "c1", "c4");
    out.arlHech = legalMoves(st(K.concat([["d4", "wb"], ["e5", "bq"]]))).filter(m => sqName(m.from) === "d4").every(m => m.suicide) && cvFrozen(st(K.concat([["d4", "wb"], ["e5", "bq"]])).board, 3, 4);
    // mate: el Dragón salta al rey arrinconado y ninguna jugada lo salva
    out.mate = outcome(st([["c2", "wk"], ["b8", "bk"], ["h8", "wn"], ["b7", "wq"]], "b"));   // paralizado y el Dragón puede saltarlo
    out.ahogado = outcome(st([["c2", "wk"], ["b8", "bk"], ["b7", "wq"]], "b"));
    out.ini = legalMoves(parseFEN(COVENANTS_START)).length;
    const f = toFEN(parseFEN(COVENANTS_START)); out.fen = f === COVENANTS_START && variantOf(parseFEN(f).board) === "covenants";
    // 10×8: posición inicial y la batería del Rey con sus dos Senescales
    const ini = parseFEN(COVENANTS_START), fila = ini.board[7].map(p => p[1]).join("");
    out.diez = ini.board[0].length === 10 && fila === "anbrqkrbna" && ini.board.flat().filter(Boolean).length === 40;
    const bat = parseFEN("5k4/1ppp3ppp/4r4A/10/b8n/4K5/A3p5/10 w - - 0 1 cv");
    const golpe = legalMoves(bat).find(m => sqName(m.from) === "e3" && sqName(m.to) === "e4");
    out.bateria = golpe.caps.map(x => sqName([x[0], x[1]])).sort().join(",");
    // partidas al azar: nada truena y el número de piezas solo baja
    let mal = 0;
    for (let g = 0; g < 40; g++) {
      let s = parseFEN(COVENANTS_START);
      for (let i = 0; i < 120; i++) {
        const oc = cvOutcome(s, null, () => 1); if (oc !== "normal" && oc !== "check") break;
        const ms = legalMoves(s), mate = ms.find(cvTakesKing), m = mate || ms[Math.floor(Math.random() * ms.length)];
        const antes = s.board.flat().filter(Boolean).length, n = applyMove(s, m), des = n.board.flat().filter(Boolean).length;
        if (antes - des !== (m.suicide ? 1 : (m.caps || []).length)) mal++;
        toSAN(s, m, ms); s = n;
      }
    }
    out.azar = mal;
    return out;
  });
  const esp = { diez: true, bateria: "a4,e2,e6,j4", pinza: "d4", entreDos: "", assassin: "c3", assassinOtra: "", dragon: "c4,e4", dragonJuntas: "NO", senescal: "b7,g2", reyActiva: "b5", reySenescalPar: "", paralisis: "sac", reyParalizado: 0, arlequinDragon: "c4", arlequinPeon: "", arlequinArlequin: "NO", arlequinRey: "d5", arlequinPinza: "d4", arlHech: true, mate: "checkmate", ahogado: "stalemate", fen: true, azar: 0 };
  for (const k in esp) ok(R[k] === esp[k], k + ": " + JSON.stringify(R[k]));
  console.log("  jugadas en la posición inicial: " + R.ini);

  // en pantalla
  await page.evaluate(() => { machineLevel = 10; vsMachine = true; machineHumanColor = "w"; render(); document.getElementById("variant-covenants").click(); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => variantOf(liveState().board) === "covenants" && vsMachine && !document.getElementById("rival-maquina").disabled && document.querySelectorAll("#board .cv-tag").length === 0), "selector: Covenants, con claudIA disponible, sin iniciales");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "cv1.png") });
  await page.evaluate(() => { matchStarted = true; matchPaused = false; render(); tryMove([6, 4], [5, 4]); maybeMachineMove(); });
  await page.waitForFunction(() => game.sans.length >= 2, null, { timeout: 30000 }).catch(() => {});
  ok(await page.evaluate(() => game.sans.length === 2 && liveState().turn === "w"), "claudIA contesta: " + await page.evaluate(() => game.sans.join(" ")));
  await page.evaluate(() => { vsMachine = false; game.states.length = 1; game.sans.length = game.moves.length = game.ucis.length = 0; game.cursor = 0; render(); });
  await page.evaluate(() => { matchStarted = true; matchPaused = false; game.states[0] = parseFEN("7k/8/8/4q3/P2p1p2/8/8/N6K w - - 0 1 cv"); render(); tryMove([7, 0], [1, 0]); });
  await page.evaluate(() => { game.states.length = 1; game.sans.length = game.moves.length = game.ucis.length = 0; game.cursor = 0; game.states[0] = parseFEN("7k/8/8/8/N1p1r2P/3q4/3P4/7K w - - 0 1 cv"); render(); });
  await page.evaluate(() => tryMove([4, 0], [4, 5]));
  ok(await page.evaluate(() => !!document.querySelector("#board .cv-fx") && !!document.querySelector("#board .cv-lienzo") && !!document.querySelector("#crumble-layer .huella")), "la captura anima y rompe las piezas");
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => game.sans[0] === "Df4xc4,e4" && !liveState().board[4][2] && !liveState().board[4][4] && capturedByColor().b.length === 2), "el Dragón captura dos y van al cementerio: " + await page.evaluate(() => game.sans.join(" ")));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "cv2.png") });
  await page.evaluate(() => { game.states.length = 1; game.sans.length = game.moves.length = game.ucis.length = 0; game.cursor = 0; game.states[0] = parseFEN("7k/8/8/4q3/3P4/8/8/7K w - - 0 1 cv"); selected = [4, 3]; render(); });
  ok(await page.evaluate(() => !document.getElementById("cv-sacrificio").hidden && document.querySelectorAll("#board .cv-frozen").length === 1), "pieza paralizada: marcada y con botón de sacrificio");
  await page.waitForTimeout(900); if (SHOTS) { await page.screenshot({ path: path.join(SHOTS, "cv3.png") }); }
  await page.evaluate(() => document.getElementById("cv-sacrificio").click());
  ok(await page.evaluate(() => !liveState().board[4][3] && liveState().turn === "b" && /†/.test(game.sans[0])), "sacrificio gasta el turno: " + await page.evaluate(() => game.sans.join(" ")));
  await page.evaluate(() => document.getElementById("variant-clasica").click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => variantOf(liveState().board) === "clasico" && !document.querySelector("#board .cv-tag") && legalMoves(liveState()).length === 20 && !document.getElementById("rival-maquina").disabled), "volver al clásico lo deja como siempre");
  await page.evaluate(() => { document.getElementById("variant-covenants").click(); });
  await page.evaluate(() => { matchStarted = true; matchPaused = false; showLegalMoves = true; game.states[0] = parseFEN("7k/8/8/3p4/8/8/6A1/3K2p1 w - - 0 1 cv"); selected = [6, 6]; render(); });
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => ({ k: document.querySelectorAll("#board .cv-kill").length, v: document.querySelectorAll("#board .cv-victim").length, n: (document.querySelector('#board .cell[data-r="3"][data-c="6"] .cv-num') || {}).textContent }));
  ok(m.k >= 1 && m.v >= 2 && m.n === "2", "marcas de captura del Senescal: " + JSON.stringify(m));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "cv4.png") });
  ok(!errores.length, "sin errores de página " + errores.join(" | "));
  await browser.close(); srv.close(); process.exit(fallos ? 1 : 0);
})();
