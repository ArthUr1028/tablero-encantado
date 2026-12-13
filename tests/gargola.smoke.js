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
// La Vigilia de la Gárgola (2.496). Uso: node tests/gargola.smoke.js   (SHOTS=carpeta guarda capturas)
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const { page, errores } = await abrir(browser);
  const toca = async (r, c) => { await page.dispatchEvent('#board .cell[data-r="' + r + '"][data-c="' + c + '"]', "pointerdown", { bubbles: true, pointerType: "mouse", pointerId: 1 }); await page.waitForTimeout(120); };
  const shot = async n => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, n) }); };
  await page.evaluate(() => { document.getElementById("mode-play").click(); });
  await page.evaluate(() => document.getElementById("variant-gargola").click()); await page.waitForTimeout(400);
  ok(await page.evaluate(() => variantOf(liveState().board) === "gargola" && / gg:-$/.test(toFEN(liveState()))), "el selector deja la posición de la Gárgola");
  ok(await page.evaluate(() => { const g = document.querySelector(".gargola.perchada").getBoundingClientRect(), b = boardEl.getBoundingClientRect(); return Math.abs(g.x + g.width / 2 - b.x - b.width / 2) < 3 && Math.abs(g.y + g.height / 2 - b.y - b.height / 2) < 3; }), "empieza en el centro del tablero");
  await shot("gg1_marco.png");
  await page.evaluate(() => { machineLevel = 3; vsMachine = true; machineHumanColor = "w"; matchStarted = true; matchPaused = false; render(); });
  await page.evaluate(() => tryMove([6, 4], [4, 4]));
  ok(await page.evaluate(() => game.sans.length === 0 && document.querySelectorAll("#board .cell.gg-libre").length === 32 && /gárgola/.test(statusEl.textContent)), "tras mover pide colocar la gárgola en una de 32 casillas");
  await shot("gg2_elige.png");
  await page.evaluate(() => { showLegalMoves = false; render(); });
  ok(await page.evaluate(() => !!ggPend && !document.querySelector(".gg-aro")), "sin «Mostrar jugadas legales» no hay aros");
  await page.evaluate(() => { showLegalMoves = true; render(); });
  ok(await page.evaluate(() => document.querySelectorAll(".gg-aro").length === 32), "con el botón activado vuelven los aros");
  await toca(4, 4);
  ok(await page.evaluate(() => game.sans.length === 0 && !document.querySelector(".cell.gg-libre") && liveState().board[6][4] === "wp"), "tocar tu pieza deshace");
  await page.evaluate(() => tryMove([6, 4], [4, 4])); await toca(2, 4);
  ok(await page.evaluate(() => game.sans[0] === "e4^e6" && game.ucis[0] === "e2e4^e6"), "jugada anotada e4^e6");
  await page.waitForFunction(() => game.sans.length >= 2, null, { timeout: 25000 }).catch(() => {});
  const r = await page.evaluate(() => ({ sans: game.sans.slice(), g: liveState().board.gg, fen: toFEN(liveState()), n: document.querySelectorAll("#board .gargola:not(.gg-volando)").length }));
  ok(r.sans.length === 2 && /\^/.test(r.sans[1]), "CLAUDIA mueve y coloca la gárgola: " + r.sans.join(" "));
  ok(r.g.by === "b" && r.n === 1, "la gárgola es ahora de negras (ojos) y está en el tablero: " + r.fen);
  await page.waitForTimeout(900); await shot("gg3_respuesta.png");
  // reglas
  const reg = await page.evaluate(() => {
    const m = (f, u) => legalMoves(parseFEN(f)).some(x => uciOf(x) === u);
    const dama = "4k3/8/8/8/8/8/8/Q3K3 w - - 0 1 gg:a4b";
    return {
      tapa: m(dama, "a1a3") && !m(dama, "a1a4") && !m(dama, "a1a5"),
      salta: m("4k3/8/8/8/8/8/8/1N2K3 w - - 0 1 gg:b2b", "b1c3"),
      noOcupa: !m("4k3/8/8/8/8/8/8/1N2K3 w - - 0 1 gg:c3b", "b1c3"),
      sinJaque: m("4r1k1/8/8/8/8/8/8/4K3 w - - 0 1 gg:a5b", "e1e2"),
      reyCae: outcome(parseFEN("4Q1k1/8/8/8/8/8/8/4K3 w - - 0 1 gg:a5b")) === "normal" && outcome(applyMove(parseFEN("6k1/8/8/8/8/8/6Q1/4K3 w - - 0 1 gg:a5b"), legalMoves(parseFEN("6k1/8/8/8/8/8/6Q1/4K3 w - - 0 1 gg:a5b")).find(x => uciOf(x) === "g2g8"))) === "checkmate",
      vigilia: outcome(parseFEN("4k3/8/8/8/8/p7/P7/8 w - - 0 1 gg:a5b")),
    };
  });
  ok(reg.tapa, "la gárgola corta las líneas"); ok(reg.salta, "el caballo la salta"); ok(reg.noOcupa, "nadie puede posarse en ella");
  ok(reg.sinJaque, "no hay jaque: el rey puede quedar atacado"); ok(reg.reyCae, "capturar al rey termina la partida");
  // guardar y recargar
  const antes = await page.evaluate(() => { persist(); return toFEN(liveState()); });
  const despues = await page.evaluate(() => { restoreLocalGame(); return toFEN(liveState()); });
  ok(antes === despues, "se guarda y se recupera igual");
  ok(await page.evaluate(() => { const n = applySanList(game.startFEN, game.sans, {}); return true; }), "la lista de jugadas se vuelve a leer");
  // animación: un repintado no corta el vuelo y al terminar no quedan restos
  await page.evaluate(() => { vsMachine = false; matchStarted = true; matchPaused = false; render(); });
  const vuela = await page.evaluate(() => { const L0 = legalMoves(liveState()), m = L0.find(x => !x.capture), b = applyMove(liveState(), m).board, g = liveState().board.gg.sq;
    let c; for(let r = 2; r < 6 && !c; r++) for(let k = 0; k < 8; k++) if(!b[r][k] && !(g && g[0] === r && g[1] === k)){ c = [r, k]; break; }
    commitMove(Object.assign({}, m, { gg:c })); render(); return { n: document.querySelectorAll("#board .gg-volando").length, oculta: document.querySelector("#board .gargola:not(.gg-volando)").style.visibility }; });
  ok(vuela.n === 1 && vuela.oculta === "hidden", "un repintado no corta el vuelo " + JSON.stringify(vuela));
  await page.waitForTimeout(5200);
  ok(await page.evaluate(() => !document.querySelector(".gg-volando, .gg-polvo, .gg-sombra") && document.querySelector("#board .gargola").style.visibility === ""), "al terminar queda la piedra quieta, sin restos");
  ok(await page.evaluate(async () => { const b = window.SFX_AUDIO.gg_despertar; if(!b) return false; const bin = atob(b), u = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const d = await new AudioContext().decodeAudioData(u.buffer); return d.duration > 1.2 && d.duration < 1.6; }), "el rugido del despertar está incrustado y se decodifica");
  ok(await page.evaluate(() => !!window.SFX_AUDIO.gg_vuelo), "el aleteo está incrustado");
  ok(await page.evaluate(() => { const m = legalMoves(liveState()).find(x => !x.capture), b = applyMove(liveState(), m).board, g = liveState().board.gg.sq; let c; for(let r = 2; r < 6 && !c; r++) for(let k = 0; k < 8; k++) if(!b[r][k] && !(g && g[0] === r && g[1] === k)){ c = [r, k]; break; }
    commitMove(Object.assign({}, m, { gg:c })); ggCancela(); return !document.querySelector(".gg-volando, .gg-polvo") && document.querySelector("#board .gargola").style.visibility === ""; }), "saltar el vuelo lo limpia todo");
  ok(errores.length === 0, "sin errores de página " + errores.slice(0, 2).join(" | "));
  await browser.close(); srv.close();
  console.log(fallos ? "FALLAS: " + fallos : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
