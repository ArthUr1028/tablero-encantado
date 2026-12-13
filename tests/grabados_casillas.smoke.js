const http = require("http"), fs = require("fs"), path = require("path");
let chromium; try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((q, s) => { const f = path.join(RAIZ, q.url.split("?")[0] === "/" ? "index.html" : q.url.split("?")[0]); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); });
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
// 2.482: estandartes grabados en las casillas iniciales vacías de las piezas mayores (Throneless por ahora) y suciedad en la casilla de salida, aun en el primer movimiento.
(async () => {
  await new Promise(r => srv.listen(0, r)); const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; try{ localStorage.clear(); }catch(e){} });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0", { waitUntil: "load" }); await page.waitForTimeout(1500);
  await page.evaluate(() => { document.documentElement.classList.remove("intro-abierta"); document.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  const jug = async (f, t) => { await page.evaluate(([f, t]) => { const mv = legalMoves(liveState()).find(m => m.from && m.from[0] === f[0] && m.from[1] === f[1] && m.to[0] === t[0] && m.to[1] === t[1]); if(mv) commitMove(mv); }, [f, t]); await page.waitForTimeout(250); };
  const cuenta = () => page.evaluate(() => ({ grab: [...document.querySelectorAll("#board .cell .grab")].map(g => g.parentElement.dataset.r + g.parentElement.dataset.c), mugre: [...document.querySelectorAll("#board .cell .mugre")].map(g => g.parentElement.dataset.r + g.parentElement.dataset.c) }));
  const cuentaFila = () => page.evaluate(() => { const o = {}; document.querySelectorAll("#board .cell .grab").forEach(g => { const r = g.parentElement.dataset.r; o[r] = (o[r] || 0) + 1; }); return o; });
  // clásico: los 16 estandartes desde el inicio, con las piezas encima; y no desaparecen al salir ni al llegar otra pieza
  await page.evaluate(() => { document.body.classList.add("tablero3d"); currentMode = "play"; render(); });
  let f = await cuentaFila(); ok(f[0] === 8 && f[7] === 8, "clásico: 8 estandartes por fila desde el inicio, con las piezas encima " + JSON.stringify(f));
  ok(await page.evaluate(() => { const g = document.querySelector('#board .cell[data-r="7"][data-c="3"] .grab'); return !!g && getComputedStyle(g.querySelector(".g-surco")).webkitMaskImage !== "none"; }), "la dama blanca tiene su estandarte (reina)");
  await jug([6, 4], [4, 4]);
  let k = await cuenta(); ok(k.mugre.includes("64"), "el peón que sale de e2 deja su casilla pisada en el primer movimiento " + JSON.stringify(k.mugre));
  await jug([7, 6], [5, 5]); await jug([1, 4], [3, 4]); await jug([5, 5], [3, 4]); await jug([0, 6], [2, 5]);
  f = await cuentaFila(); ok(f[0] === 8 && f[7] === 8, "al salir los caballos y llegar otras piezas los estandartes siguen " + JSON.stringify(f));
  // Throneless: los 16; en d1/d8 el estandarte de la reina sustituye al trono
  await page.evaluate(() => { switchVariant("throneless"); currentMode = "play"; render(); }); await page.waitForTimeout(800);
  f = await cuentaFila(); ok(f[0] === 8 && f[7] === 8, "Throneless: 8 por fila, con el estandarte de la reina en d1/d8 " + JSON.stringify(f));
  ok(await page.evaluate(() => document.querySelectorAll("#board .trono").length === 0 && !!document.querySelector('#board .cell[data-r="7"][data-c="3"] .grab.gm-reina-73') && !!document.querySelector('#board .cell[data-r="0"][data-c="3"] .grab.gm-reina-03')), "ya no hay trono: d1 y d8 llevan el estandarte de la reina");
  await jug([7, 1], [5, 2]); await jug([0, 1], [2, 2]);
  k = await cuenta(); ok(k.mugre.includes("71") && k.mugre.includes("01"), "las casillas de salida quedan sucias");
  // las demás variantes
  for (const [v, n0, n7] of [["capablanca", 10, 10], ["amazonas", 8, 8], ["shatranj", 0, 0], ["seirawan", 8, 8], ["crazyhouse", 8, 8], ["atomic", 8, 8], ["maharaja", 8, 1]]) {
    await page.evaluate(v => { switchVariant(v); currentMode = "play"; render(); }, v); await page.waitForTimeout(500);
    f = await cuentaFila(); ok((f[0] || 0) === n0 && (f[7] || 0) === n7, v + ": estandartes " + JSON.stringify(f));
  }
  // 2.488: Arzobispo y Canciller con estandarte propio
  await page.evaluate(() => { switchVariant("capablanca"); currentMode = "play"; render(); }); await page.waitForTimeout(500);
  const propios = await page.evaluate(() => [0, 7].flatMap(r => [...document.querySelectorAll(`#board .cell[data-r="${r}"] .grab`)].map(g => (g.className.match(/gm-(arzobispo|canciller)-/) || [])[1]).filter(Boolean)));
  ok(propios.filter(t => t === "arzobispo").length === 2 && propios.filter(t => t === "canciller").length === 2, "Capablanca: estandartes propios de Arzobispo y Canciller en ambos bandos " + JSON.stringify(propios));
  // Dark: solo donde llega tu vista (lo tuyo, ocupado o no); la fila rival no se ve
  await page.evaluate(() => { switchVariant("dark"); currentMode = "play"; render(); }); await page.waitForTimeout(800);
  f = await cuentaFila(); ok(!f[0] && f[7] === 8, "Dark: se ven los de mi fila (a mi alcance) y ninguno de la del rival " + JSON.stringify(f));
  // modo libre: mover piezas reconstruye la partida, pero los estandartes (suelo) se quedan
  await page.evaluate(() => { switchVariant("clasico"); currentMode = "free"; render(); });
  f = await cuentaFila(); ok(f[0] === 8 && f[7] === 8, "modo libre: estandartes al entrar " + JSON.stringify(f));
  await page.evaluate(() => { freeMove([6, 4], [4, 4]); freeMove([7, 1], [5, 2]); freeMove([0, 3], [4, 3]); });
  f = await cuentaFila(); ok(f[0] === 8 && f[7] === 8, "modo libre: tras mover varias piezas siguen los 16 " + JSON.stringify(f));
  // «Textura del tablero» apagada: sin estandartes
  await page.evaluate(() => { document.body.classList.remove("tablero3d"); });
  ok(await page.evaluate(() => [...document.querySelectorAll("#board .grab")].every(g => getComputedStyle(g).display === "none")), "con «Textura del tablero» apagada no se ve ninguno");
  await page.evaluate(() => { document.body.classList.add("tablero3d"); });
  ok(await page.evaluate(() => [...document.querySelectorAll("#board .grab")].every(g => getComputedStyle(g).display !== "none")), "y al encenderla vuelven");
  const ms = await page.evaluate(() => { const t = performance.now(); for(let i = 0; i < 5; i++) render(); return (performance.now() - t) / 5; }); ok(ms < 120, "render con estandartes: " + ms.toFixed(0) + " ms");
  ok(errores.length === 0, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "HAY FALLOS" : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
