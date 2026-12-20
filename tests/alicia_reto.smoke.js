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
// Ghosts of Avalon en el Reto de CLAUDIA (2.534). Uso: node tests/alicia_reto.smoke.js
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const { page, errores } = await abrir(browser);
  ok(await page.evaluate(() => !!RETO_TABLE.alicia && RETO_TABLE.alicia.label === "Ghosts of Avalon" && !!RETO_FIELD.alicia && retoLevelFor("alicia", "w") === 10), "la modalidad está en la tabla del Reto (nivel 10)");
  for (const color of ["w", "b"]) {
    await page.evaluate(color => { document.getElementById("mode-play").click();
      retoActive = { variant: "alicia", level: retoLevelFor("alicia", color), color, ended: false };
      switchVariant("alicia"); retoApplyRuntime(retoActive); resetClock(); flipped = color === "b"; matchStarted = true; matchPaused = false; render(); }, color);
    // Juega 3 jugadas tuyas; CLAUDIA debe contestar cada una (el reloj corre y el motor de Avalon responde)
    for (let i = 0; i < 3; i++) {
      await page.waitForFunction(c => game.states[game.sans.length].turn === c && !game.result, color, { timeout: 30000 }).catch(() => {});
      await page.evaluate(() => { const m = legalMoves(liveState())[0]; commitMove(m); });
    }
    await page.waitForFunction(n => game.sans.length >= n, color === "w" ? 6 : 6, { timeout: 30000 }).catch(() => {});
    const a = await page.evaluate(() => { retoSave(); const n = game.sans.length, fen = toFEN(game.states[n]);
      retoActive = null; retoRestore(); const restaurado = !!retoActive && retoActive.variant === "alicia";
      const sans = retoSans("alicia"), rp = retoReplay("alicia", sans);
      applySanList(rp.start, rp.sans, { white: "a", black: "b", result: "", resultNote: "" });
      return { n, restaurado, sans: sans.slice(0, 8), largo: Math.max(...sans.map(s => s.length)), igual: game.sans.length === n && toFEN(game.states[n]) === fen }; });
    ok(a.n >= 5, color + ": CLAUDIA responde en Avalon durante el Reto (" + a.n + " medias jugadas)");
    ok(a.restaurado, color + ": el reto se reanuda tras recargar");
    ok(a.igual && a.largo <= 16, color + ": la partida guardada se reproduce y cada jugada cabe en 16 caracteres " + JSON.stringify(a.sans));
    await page.evaluate(() => { retoActive = null; try{ localStorage.removeItem(RETO_KEY); }catch(e){} restoreMachinePrefs && restoreMachinePrefs(); });
  }
  // 2.535: frases propias de Avalon en el desenlace del Reto (sin «jaque», sin «a tiro»)
  const v = await page.evaluate(async () => {
    const oyo = []; const orig = showGlobalToast; window.showGlobalToast = function (t, o) { if (o && o.voice) oyo.push(String(t)); return orig.apply(this, arguments); };
    const r = { lost: [], won: [] };
    for (let i = 0; i < 6; i++) for (const k of ["lost", "won"]) {
      document.getElementById("mode-play").click(); retoActive = { variant: "alicia", level: 10, color: "w", ended: false };
      switchVariant("alicia"); retoApplyRuntime(retoActive); resetClock(); matchStarted = true; matchPaused = false; render(); rvReset();
      oyo.length = 0; retoFinish(k); await new Promise(x => setTimeout(x, 250)); r[k].push(oyo.slice());
    }
    window.showGlobalToast = orig;
    const d = JSON.parse(document.getElementById("i18n-en-src").textContent).d; const todas = RV_LINES.lostA.concat(RV_LINES.aliciaV);
    return { lost: r.lost, won: r.won, propias: r.lost.every(a => a.filter(t => RV_LINES.lostA.includes(t)).length === 1), sinJaque: !RV_LINES.lostA.some(t => /jaque/i.test(t)) && !todas.some(t => /a tiro/i.test(t)), enEn: todas.every(t => !!d[t]) };
  });
    ok(v.propias, "derrota: exactamente una frase, tomada de las propias de Avalon");
  ok(v.sinJaque, "las frases de Avalon no hablan de jaque ni de «a tiro»");
  ok(v.enEn, "todas las frases propias de Avalon tienen traducción al inglés");
  ok(v.won.every(a => a.length === 1 && /bruma/.test(a[0])), "victoria: una sola frase, propia de Avalon");
  ok(!errores.length, "sin errores " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "FALLOS " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
