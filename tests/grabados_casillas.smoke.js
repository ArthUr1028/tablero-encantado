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
  // clásico: sin estandartes; pero la casilla de salida del primer movimiento queda sucia
  await page.evaluate(() => { currentMode = "play"; render(); });
  await jug([6, 4], [4, 4]);
  let k = await cuenta(); ok(k.grab.length === 0, "clásico: aún sin estandartes (solo Throneless por ahora)"); ok(k.mugre.includes("64"), "el peón que sale de e2 deja su casilla pisada en el primer movimiento " + JSON.stringify(k.mugre));
  // Throneless: estandarte solo con la casilla vacía
  await page.evaluate(() => { switchVariant("throneless"); currentMode = "play"; render(); }); await page.waitForTimeout(800);
  k = await cuenta(); ok(k.grab.length === 0, "Throneless al empezar: todas ocupadas, sin estandartes visibles");
  await jug([7, 1], [5, 2]); await jug([0, 1], [2, 2]);
  k = await cuenta(); ok(k.grab.includes("71") && k.grab.includes("01") && k.grab.length === 2, "al salir los caballos aparecen sus estandartes " + JSON.stringify(k.grab));
  ok(k.mugre.includes("71") && k.mugre.includes("01"), "y sus casillas de salida quedan sucias");
  const nodos = await page.evaluate(() => document.querySelectorAll("#board .cell .grab i").length); ok(nodos === 4, "cada estandarte lleva filo y surco");
  const ms = await page.evaluate(() => { const t = performance.now(); for(let i = 0; i < 5; i++) render(); return (performance.now() - t) / 5; }); ok(ms < 120, "render con estandartes: " + ms.toFixed(0) + " ms");
  ok(errores.length === 0, "sin errores de página " + errores.join("|"));
  await browser.close(); srv.close(); console.log(fallos ? "HAY FALLOS" : "Todo en orden"); process.exit(fallos ? 1 : 0);
})();
