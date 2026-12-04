// 2.453: capturar tocando (no arrastrando) en The Throneless Queen. Pantalla táctil emulada.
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
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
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
let fallos2=0; const bien=(c,m)=>{console.log((c?"  ok   ":"  FALLA ")+m); if(!c)fallos2++;};
(async()=>{ await new Promise(r=>srv.listen(0,r)); const b=await chromium.launch(); const {page,errores}=await abrir(b);
await page.evaluate(()=>{window.__noFogFx=true;document.getElementById("mode-play").click();switchVariant("throneless");machineLevel=0;tqPickAt(6,4);document.getElementById("match-start").click();
 maybeMachineMove=()=>{}; const s=game.states[0]; s.board[5][3]="bp"; render(); document.querySelector('#board').scrollIntoView({block:"center"});});
await page.waitForTimeout(500);
const toca=async(r,c)=>{const q=await page.locator(`#board .cell[data-r="${r}"][data-c="${c}"]`).boundingBox(); await page.touchscreen.tap(q.x+q.width/2,q.y+q.height/2); await page.waitForTimeout(400);};
const est=()=>page.evaluate(()=>({sel:selected, dlg:!document.getElementById("promo").hidden, n:game.sans.length, tg:legalMoves(liveState()).filter(m=>m.from&&m.from[0]===6&&m.from[1]===4&&m.to[0]===5&&m.to[1]===3).map(m=>[!!m.unveil,m.capture])}));
await page.evaluate(()=>{window.__ev=[];for(const t of ["pointerdown","pointerup","pointercancel","click"])document.addEventListener(t,e=>__ev.push(t+":"+(e.target.className||e.target.id)),true);});
await toca(6,4); await toca(5,3);
bien((await est()).dlg, "al capturar con toques, el diálogo se queda abierto");
const q=await page.locator('#promo button[data-tq="no"]').boundingBox(); await page.touchscreen.tap(q.x+q.width/2,q.y+q.height/2); await page.waitForTimeout(500);
const f=await est(); bien(!f.dlg && f.n===1, "tocar «Seguir oculta» hace la jugada");
bien(!errores.length, "sin errores "+errores.join("|"));
await b.close();srv.close(); process.exit(fallos2?1:0);})();
