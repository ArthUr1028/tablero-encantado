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
// Covenants en el Reto de claudIA (2.601). Uso: node tests/covenants_reto.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const { page, errores } = await abrir(browser);
  ok(await page.evaluate(() => !!RETO_TABLE.covenants && !!RETO_FIELD.covenants && retoLevelFor("covenants", "w") === 10), "Covenants está en la tabla del Reto (nivel 10)");
  const preparar = color => page.evaluate(color => { document.getElementById("mode-play").click();
    retoActive = { variant: "covenants", level: retoLevelFor("covenants", color), color, ended: false };
    switchVariant("covenants"); retoApplyRuntime(retoActive); resetClock(); flipped = color === "b"; matchStarted = true; matchPaused = false; render(); rvReset(); }, color);
  for (const color of ["w", "b"]) {
    await preparar(color);
    for (let i = 0; i < 3; i++) {
      await page.waitForFunction(c => game.states[game.sans.length].turn === c && !game.result, color, { timeout: 30000 }).catch(() => {});
      await page.evaluate(() => { const m = legalMoves(liveState()).find(x => !x.suicide); commitMove(m); });
    }
    await page.waitForFunction(() => game.sans.length >= 6, null, { timeout: 30000 }).catch(() => {});
    const a = await page.evaluate(() => { retoSave(); const n = game.sans.length, fen = toFEN(game.states[n]);
      retoActive = null; retoRestore(); const restaurado = !!retoActive && retoActive.variant === "covenants";
      const sans = retoSans("covenants"), rp = retoReplay("covenants", sans);
      applySanList(rp.start, rp.sans, { white: "a", black: "b", result: "", resultNote: "" });
      return { n, restaurado, sans, largo: Math.max(...sans.map(s => s.length)), igual: game.sans.length === n && toFEN(game.states[n]) === fen }; });
    ok(a.n >= 6, color + ": claudIA responde durante el Reto (" + a.n + " medias jugadas)");
    ok(a.restaurado, color + ": el reto se reanuda tras recargar");
    ok(a.igual && a.largo <= 48, color + ": la partida guardada se reproduce " + JSON.stringify(a.sans));
    await page.evaluate(() => { retoActive = null; try{ localStorage.removeItem(RETO_KEY); }catch(e){} restoreMachinePrefs && restoreMachinePrefs(); });
  }
  // muchas partidas al azar: toda partida con capturas múltiples se reproduce y cabe en el límite del servidor
  const z = await page.evaluate(() => { let max = 0, malas = 0, mult = 0;
    for (let g = 0; g < 60; g++) { let s = parseFEN(VARIANT_START.covenants); const sans = []; const states = [s];
      for (let i = 0; i < 90; i++) { const l = legalMoves(s); if (!l.length) break; const c = l.filter(m => m.caps && m.caps.length); const m = c.length && Math.random() < .6 ? c.sort((a, b) => b.caps.length - a.caps.length)[0] : l[Math.random() * l.length | 0];
        if (m.caps && m.caps.length > 1) mult++; sans.push(cvSAN(s, m, l)); s = applyMove(s, m); states.push(s); if (!kingPos(s.board, s.turn)) break; }
      sans.forEach(x => max = Math.max(max, x.length));
      applySanList(VARIANT_START.covenants, sans, { white: "a", black: "b", result: "", resultNote: "" });
      if (game.sans.length !== sans.length) malas++; }
    return { max, malas, mult }; });
  ok(z.malas === 0 && z.max + 1 <= 48, "60 partidas al azar se reproducen (capturas múltiples " + z.mult + ", jugada más larga " + z.max + ")");
  // desenlaces: frases propias, en los dos idiomas
  const v = await page.evaluate(async () => {
    const oyo = []; const orig = showGlobalToast; window.showGlobalToast = function (t, o) { if (o && o.voice) oyo.push(String(t)); return orig.apply(this, arguments); };
    const r = { lost: [], won: [] };
    for (const k of ["lost", "won"]) { document.getElementById("mode-play").click(); retoActive = { variant: "covenants", level: 10, color: "w", ended: false };
      switchVariant("covenants"); retoApplyRuntime(retoActive); resetClock(); matchStarted = true; matchPaused = false; render(); rvReset();
      oyo.length = 0; retoFinish(k); await new Promise(x => setTimeout(x, 250)); r[k] = oyo.filter(t => !/^Has vuelto/.test(t)); }
    window.showGlobalToast = orig;
    const d = JSON.parse(document.getElementById("i18n-en-src").textContent).d;
    const todas = RV_LINES.cvV.concat(RV_LINES.lostC, JAQUE_VOZ.covenants.w, JAQUE_VOZ.covenants.b, JAQUE_VOZ.covenants.tw);
    return Object.assign(r, { propia: RV_LINES.lostC.includes(r.lost[0]), flav: rvFlavor({ variant: "covenants" }), sinEn: todas.filter(t => !d[t]) });
  });
  ok(v.propia && v.lost.length === 1, "derrota: una frase propia " + JSON.stringify(v.lost) + " " + v.propia);
  ok(v.won.length === 1 && /pacto/.test(v.won[0]), "victoria: una frase propia");
  ok(v.flav === "cvV" && !v.sinEn.length, "frases de ambiente y jaque, todas con inglés " + JSON.stringify(v.sinEn));
  ok(!errores.length, "sin errores " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
