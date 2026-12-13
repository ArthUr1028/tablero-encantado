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
// The Throneless Queen (2.430): selector, elección secreta, capucha solo del dueño, Desvelo, CLAUDIA responde, idioma.
// Uso: node tests/throneless.smoke.js   (SHOTS=carpeta guarda capturas)
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const { page, errores } = await abrir(browser);
  await page.evaluate(() => { document.getElementById("mode-play").click(); });
  await page.evaluate(() => document.getElementById("variant-throneless").click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => variantOf(liveState().board) === "throneless"), "el selector deja la posición Throneless");
  ok(await page.evaluate(() => vsMachine === true), "Throneless activa a CLAUDIA como rival");
  ok(await page.evaluate(() => !document.getElementById("tq-bar").hidden && /Elige tu Proscrita/.test(document.getElementById("tq-msg").textContent)), "la barra pide elegir la Proscrita");
  ok(await page.evaluate(() => document.getElementById("var-pick-name").textContent === "The Throneless Queen" && document.getElementById("var-pick-tag").textContent === "La Corona Oculta"), "encabezado: nombre y lema");
  ok(await page.evaluate(() => liveState().board[7][3] === "" && liveState().board[0][3] === ""), "sin damas en d1/d8");
  // elegir el peón de e2 (fila 6, col 4)
  await page.evaluate(() => { machineLevel = 0; });
  await page.dispatchEvent('#board .cell[data-r="6"][data-c="4"]', "pointerdown", { bubbles: true, pointerType: "mouse", pointerId: 1 });
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => { const t = game.states[0].board.tq; return { w: t.w, b: t.b, fen: game.startFEN }; });
  ok(st.w && st.w[0] === 6 && st.w[1] === 4, "tu Proscrita quedó en e2");
  ok(st.b === null && / tq:e2\.-$/.test(st.fen), "2.477: CLAUDIA aún no elige; lo hace en su turno: " + st.fen);
  ok(await page.evaluate(() => document.querySelectorAll("#board .piece.tq-oculta").length === 1), "una sola capucha en el tablero");
  ok(await page.evaluate(() => !!document.querySelector('#board .cell[data-r="6"][data-c="4"] .piece.tq-oculta')), "la capucha está sobre tu peón de e2");
  ok(await page.evaluate(() => !document.querySelector("#board .piece.b .tq-capucha")), "ningún peón de CLAUDIA lleva capucha visible");
  ok(await page.evaluate(() => document.getElementById("tq-reveal").hidden), "el botón Revelar aún no aparece (la partida no ha iniciado)");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "tq1_capucha.png") });
  // iniciar y jugar
  await page.evaluate(() => { matchStarted = true; matchPaused = false; render(); });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => !document.getElementById("tq-reveal").hidden), "con la partida iniciada y tu turno aparece «Desvelar a la Proscrita»");
  await page.evaluate(() => tryMove([6, 3], [4, 3]));   // d4
  await page.waitForFunction(() => game.sans.length >= 2, null, { timeout: 25000 }).catch(() => {});
  const resp = await page.evaluate(() => ({ n: game.sans.length, sans: game.sans.slice() }));
  ok(resp.n >= 2, "CLAUDIA respondió con el motor: " + resp.sans.join(" "));
  ok(await page.evaluate(() => / tq:e2\.[a-h]7$/.test(game.startFEN)), "2.477: al jugar, el FEN de la partida guarda los dos secretos: " + await page.evaluate(() => game.startFEN));
  // desvelar
  await page.waitForFunction(() => liveState().turn === "w" && !machineThinking, null, { timeout: 10000 }).catch(() => {});
  await page.evaluate(() => document.getElementById("tq-reveal").click());
  await page.waitForTimeout(450);
  // 2.492: el Desvelo sacude fuerte el tablero y deja huella en el marco
  ok(await page.waitForFunction(() => document.getElementById("board").classList.contains("quake-heavy"), null, { timeout: 1500 }).then(() => true).catch(() => false), "el Desvelo sacude el tablero con fuerza");
  ok(await page.evaluate(() => document.querySelectorAll("#marco-batalla path").length > 0), "el Desvelo deja daño en el marco");
  ok(await page.evaluate(() => liveState().board[6][4] === "wq" && liveState().board.tq.w === null), "El Desvelo deja una dama blanca en e2 y la marca desaparece");
  ok(await page.evaluate(() => game.sans[game.sans.length - 1] === "Q*e2"), "la jugada se anota «Q*e2»");
  ok(await page.evaluate(() => !!document.querySelector("#board .piece.tq-desvelo .tq-old")), "la animación del Desvelo está en el tablero");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "tq2_desvelo_a.png") });
  await page.waitForTimeout(500);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "tq3_desvelo_b.png") });
  await page.waitForTimeout(1500);
  ok(await page.evaluate(() => document.getElementById("tq-reveal").hidden), "tras desvelar ya no hay botón");
  // idioma
  await page.evaluate(() => window.setLang("en")); await page.waitForTimeout(500);
  ok(await page.evaluate(() => document.getElementById("var-pick-tag").textContent === "The Hidden Crown"), "EN: el lema se traduce");
  ok(await page.evaluate(() => document.getElementById("var-pick-name").textContent === "The Throneless Queen"), "EN: el nombre de la variante no se traduce");
  await page.evaluate(() => window.setLang("es")); await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.getElementById("var-pick-tag").textContent === "La Corona Oculta"), "ES: el lema vuelve");
  ok(errores.length === 0, "sin errores de JavaScript" + (errores.length ? ": " + errores.slice(0, 3).join(" | ") : ""));
  await browser.close(); srv.close();
  console.log(fallos ? "\n" + fallos + " fallas" : "\ntodo bien");
  process.exit(fallos ? 1 : 0);
})();
