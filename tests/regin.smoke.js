// Regin (9×9, runas) dentro del Tablero: reglas, ida y vuelta FEN/UCI y que el 8×8 quede igual.  Uso: node tests/regin.smoke.js
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => { const f = path.join(RAIZ, q.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errores = [];
  page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0");
  await page.waitForTimeout(2000);
  await page.evaluate(() => { const i = document.getElementById("intro"); if (i) i.remove(); currentMode = "play"; switchVariant("regin"); matchStarted = true; render(); });
  ok(await page.evaluate(() => variantOf(liveState().board) === "regin" && boardEl.querySelectorAll(".cell").length === 81 && legalMoves(liveState()).length === 22), "9×9 con 22 jugadas de apertura");
  const malas = await page.evaluate(() => { let x = 7, malas = 0; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
    for (let p = 0; p < 30; p++) { let s = parseFEN(REGIN_START.replace(" rg:0.", " rg:" + (p + 1) + "."));
      for (let i = 0; i < 150 && !END_OC.includes(outcome(s)); i++) {
        const t = rgTirada(s), ms = legalMoves(s).filter(m => !RG.pierde(rgSt(s), rgMot(m))), mv = ms[Math.floor(rnd() * ms.length)], pagos = []; let d;
        while ((d = RG.deuda(rgSt(s), rgMot(mv), pagos)) && d.opciones.length) pagos.push(d.opciones[0]);
        mv.pagos = pagos; mv.piedra = RG.ofrendas(rgSt(s), t, rgMot(mv), pagos)[0];
        const u = moveUci(mv, s.board), n = moveWithSAN(s, mv).n, m2 = matchUci(s, u);
        if (!m2 || toFEN(applyMove(s, m2)) !== toFEN(n) || toFEN(parseFEN(toFEN(n))) !== toFEN(n)) malas++;
        s = n; } }
    return malas; });
  ok(malas === 0, "30 partidas al azar: UCI y FEN reproducen cada posición");
  ok(await page.evaluate(() => { switchVariant("clasico"); render(); return boardEl.querySelectorAll(".cell").length === 64 && ranksEl.textContent === "87654321" && document.getElementById("rg-bar").hidden; }), "volver al clásico lo deja como siempre");
  const rep = await page.evaluate(() => { let x = 11, malas = 0, largo = 0, extras = 0, finales = {}; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
    for (let p = 0; p < 40; p++) { let s = parseFEN(REGIN_START.replace(" rg:0.", " rg:" + (p + 101) + ".")); const ini = toFEN(s), sans = [];
      for (let i = 0; i < 160 && !END_OC.includes(outcome(s)); i++) {
        const t = rgTirada(s), ms = legalMoves(s).filter(m => !RG.pierde(rgSt(s), rgMot(m))), mv = ms[Math.floor(rnd() * ms.length)], pagos = []; let d;
        if (!mv) break;
        while ((d = RG.deuda(rgSt(s), rgMot(mv), pagos)) && d.opciones.length) pagos.push(d.opciones[0]);
        mv.pagos = pagos; mv.piedra = RG.ofrendas(rgSt(s), t, rgMot(mv), pagos)[0]; mv.rgListo = true;
        const r = moveWithSAN(s, mv); sans.push(r.san); if (/[†◊]/.test(r.san)) extras++; largo = Math.max(largo, r.san.length); s = r.n; }
      finales[outcome(s)] = (finales[outcome(s)] || 0) + 1;
      game = { startFEN: ini }; const rp = retoReplay("regin", [ini.match(/rg:\d+\.0/)[0]].concat(sans));
      let u = parseFEN(rp.start); for (const san of rp.sans) { const mv = sanMove(u, san); if (!mv) break; u = moveWithSAN(u, mv).n; }
      if (toFEN(u) !== toFEN(s)) malas++; }
    return { malas, largo, extras, finales }; });
  console.log("       ", JSON.stringify(rep));
  ok(rep.malas === 0 && rep.extras > 0 && rep.largo <= 48, "40 partidas guardadas por su notación se repiten idénticas");
  const pgn = await page.evaluate(jugadas => { importPGN('[FEN "rbngkqbnr/ppppppppp/9/9/9/9/9/PPPPPPPPP/RNBQKGNBR w KQkq - 0 1 rg:1554861178.0"]\n\n' + jugadas); return [game.sans.length, outcome(game.states[game.states.length - 1])]; }, '1. f4 d6 2. c4 f6 3. Ðf3 c6 4. i3 Bg4 5. Ðf2 d5 6. Ri2 Ng7 7. Ðf3 Nh5 8. Nh3 ◊e1 Bxh3 9. Qb3 Nxf4 ◊i8 10. Ri1 Bc5 11. a4 Nxg2 ◊e9+ 12. Bxg2 Bxg2 ◊d9 13. Na3 Nb7 14. cxd5 Na5 ◊a5 15. Qb4 Bxb4 16. Kd1 cxd5 ◊e9 17. Nc2 ◊c2 Rc9 ◊f9 18. Rg1 Rxc2 19. Kxc2 ◊c2 Nc4 20. e3 Bxd2 ◊e9 21. Rxg2 Bxe3 ◊d9 22. Bxe3 Nxe3 ◊i9+ 23. Kd3 ◊a4 Nxg2 24. Ra3 Qf7 25. Ðg4 Qg6 ◊g6 26. Ði4 Nf4+ 27. Kd4 Ne2+ 28. Ke3 ◊a3 Qg2 ◊g2 29. a5 Nc1 30. Ði6 f5 ◊d9 31. Kd4 Qe4+ 32. Kc3 d4 ◊e9+ 33. Kb4 d3 ◊i9+ 34. Kb5 d2 35. Ka6 d1=Q ◊a8 36. Rh3 Rf9 37. Rxh8 Qc6#');
  ok(pgn[0] === 74 && pgn[1] === "checkmate", "una partida de Regin exportada se importa entera (" + pgn + ")");
  /* el mate de Regin parte al rey aunque queden jugadas (el jaque no obliga) */
  const rey = await page.evaluate(async () => { const s = game.states[game.states.length - 1]; game.cursor = game.states.length - 1; render(); await new Promise(r => setTimeout(r, 300));
    return [legalMoves(s).length, reyAcorralado(s), !!document.querySelector(".rey-roto")]; });
  ok(rey[0] > 0 && rey[1] === true && rey[2], "en el mate de Regin el rey se fractura (" + rey + ")");
  ok(await page.evaluate(() => { let x = 5; const azar = () => (x = (x * 48271) % 2147483647) / 2147483647, s = RG.inicial(); s.n = 2;
    s.b[6][5] = s.b[7][5]; s.b[7][5] = ""; let oroG = 0, rojaG = 0;
    for (let i = 0; i < 4000; i++) { const t = RG.tirar(s, azar); if (t.oro.includes("g")) oroG++; if (t.rojo === "g") rojaG++; }
    return oroG > 0 && rojaG === 0; }), "la Gyðja sale en oro, nunca en rojo");
  ok(!errores.length, "sin errores de página " + errores.slice(0, 3).join(" | "));
  await browser.close(); srv.close();
  console.log(fallos ? fallos + " fallos" : "Todo bien"); process.exit(fallos ? 1 : 0);
})();
