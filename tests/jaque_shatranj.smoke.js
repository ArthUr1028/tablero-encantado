// Voz del jaque en Shatranj (2.511): habla del shah, con el tono del Tablero; en «sobrio» dice «shah» y no «rey»; el resto de variantes no cambia.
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
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
  const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try { localStorage.clear(); } catch (e) {} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    const out = {}; const avisos = []; const f = window.showGlobalToast; window.showGlobalToast = (t) => { avisos.push(String(t)); };
    const poner = (v, fen) => { switchVariant(v); currentMode = "play"; newGame(fen, { white: "Yo", black: "R", result: "", resultNote: "" }); vsMachine = false; matchStarted = true; matchPaused = false; render(); };
    // Shatranj: Ta2-a8 da jaque al shah negro (turno negro).
    toastVoiceMode = "grandes";
    for (let i = 0; i < 3; i++) { poner("shatranj", "4s3/7p/8/8/8/8/R7/4S3 w - - 0 1"); const m = legalMoves(liveState()).find(x => x.from[0] === 6 && x.from[1] === 0 && x.to[0] === 0 && x.to[1] === 0); commitMove(m); }
    out.neutro = avisos.splice(0);
    toastVoiceMode = "grandes"; announceCheckOrMate("check", "b"); announceCheckOrMate("check", "b"); announceCheckOrMate("check", "b"); out.personal = avisos.splice(0);
    toastVoiceMode = "sobrio"; announceCheckOrMate("check", null); out.sobrio = avisos.splice(0);
    // Clásico: nada cambia
    toastVoiceMode = "grandes"; poner("clasico", "4k3/8/8/8/8/8/R7/4K3 w - - 0 1");
    commitMove(legalMoves(liveState()).find(x => x.from[0] === 6 && x.from[1] === 0 && x.to[0] === 0 && x.to[1] === 0)); out.clasico = avisos.splice(0);
    announceCheckOrMate("check", "b"); out.clasicoPersonal = avisos.splice(0);
    window.showGlobalToast = f; return out;
  });
  console.log(JSON.stringify(r, null, 1));
  ok(r.neutro.length === 3 && r.neutro.every(t => /^Jaque\. /.test(t) && /shah negro/.test(t)) && new Set(r.neutro).size === 3, "Shatranj sin «tú»: 3 frases distintas que nombran al shah negro");
  ok(r.personal.length === 3 && r.personal.every(t => /shah/.test(t) && /^Jaque\./.test(t)) && new Set(r.personal).size === 3, "Shatranj personal: 3 frases que le hablan a quien está en jaque");
  ok(r.sobrio.length === 1 && /shah/.test(r.sobrio[0]) && !/rey/.test(r.sobrio[0]), "modo sobrio: «Jaque al shah …»");
  ok(r.clasico.length === 1 && r.clasico[0] === "Jaque al rey negro.", "clásico sigue igual (sin cambios)");
  ok(r.clasicoPersonal[0] === "Tu rey está en jaque. Defiéndelo.", "clásico personal sigue igual");
  ok(errores.length === 0, "sin errores de JavaScript" + (errores.length ? ": " + errores[0] : ""));
  console.log(fallos ? fallos + " fallo(s)" : "Todo bien"); await browser.close(); srv.close(); process.exit(fallos ? 1 : 0);
})();
