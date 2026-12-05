// 2.461: en el celular, tocar el aviso de turno (también el aviso local de la página) lleva al tablero y se ve la jugada del rival.
const http = require("http"), fs = require("fs"), path = require("path"), vm = require("vm");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
const G = "00000000-0000-4000-8000-000000000001";
// Pulsa un aviso en el service worker real (sw.js) y devuelve el enlace que pediría abrir.
async function pulsar(notif) {
  const oyentes = {}; let pedido = null, espera;
  const self = { addEventListener: (t, f) => { oyentes[t] = f; }, registration: { scope: "https://x.test/" }, location: { origin: "https://x.test" },
    clients: { matchAll: async () => [], openWindow: async u => { pedido = u; } } };
  vm.runInNewContext(fs.readFileSync(path.join(RAIZ, "sw.js"), "utf8"), { self, URL, Request: class {} });
  oyentes.notificationclick({ notification: Object.assign({ close() {} }, notif), waitUntil: p => { espera = p; } });
  await espera; return pedido;
}
(async () => {
  ok((await pulsar({ tag: "turno-" + G })) === "https://x.test/?partida=" + G, "aviso sin enlace: se deduce la partida de la etiqueta");
  ok(/data: \{ url: "\/\?partida=" \+ lg\.id \}/.test(fs.readFileSync(path.join(RAIZ, "index.html"), "utf8")), "el aviso local lleva el enlace");
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 412, height: 800 }, isMobile: true, hasTouch: true });
  const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; });
  const base = "http://127.0.0.1:" + srv.address().port + "/index.html";
  const simular = () => page.evaluate((G) => {
    loadClubChallenges = async () => {}; loadClubActiveGames = async () => {}; clubNote = () => {};
    const fila = { id: G, variant: "clasico", status: "en_curso", white_id: "ME", black_id: "OTRO", async_days: 3 };
    window.__sans = window.__sans || ["e4", "e5"];
    sb.from = t => { const q = { select: () => q, eq: () => q, update: () => q, delete: () => q, insert: async () => ({}), upsert: async () => ({}), lt: () => q, gt: () => q,
      order: () => q, limit: () => q, maybeSingle: async () => ({ data: t === "games" ? Object.assign({ ply_count: window.__sans.length }, fila) : { display_name: "Rival" } }),
      then: f => f({ data: t === "game_moves" ? window.__sans.map((san, i) => ({ ply: i + 1, san })) : [], error: null }) }; return q; };
    const ch = { on: () => ch, subscribe: () => ch, send: () => {}, track: () => {} }; sb.channel = () => ch; sb.removeChannel = () => {};
    accountProfile = { id: "ME", display_name: "Yo" };
  }, G);
  // Muestrea si el tablero está a la vista en el instante en que se hace la jugada del rival.
  const vigilar = () => page.evaluate(() => new Promise(res => {
    let antes = false; const t0 = performance.now();
    const t = setInterval(() => {
      const n = game.sans.length;
      if (liveGame && n && game.cursor === n - 1) antes = true;
      const hecho = antes && game.cursor === n;
      if (hecho || performance.now() - t0 > 6000) {
        clearInterval(t); const r = document.querySelector(".board-frame, #board").getBoundingClientRect();
        res({ hecho, arriba: Math.round(r.top), abajo: Math.round(r.bottom), alto: innerHeight });
      }
    }, 30);
  }));
  const visible = r => r.hecho && r.arriba >= -4 && r.abajo <= r.alto + 4;
  // 1) en frío, desde el aviso
  await page.goto(base + "?partida=" + G, { waitUntil: "load" });
  await simular();
  let r = await vigilar(); ok(visible(r), "en frío: la jugada se ve con el tablero en pantalla " + JSON.stringify(r));
  // 2) ya abierta, la vista abajo en «La Batalla», y se toca el aviso
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollTo(0, document.getElementById("panel-partida").getBoundingClientRect().top + scrollY));
  await page.waitForTimeout(300);
  const espia = vigilar();
  await page.evaluate((G) => pushHandleLink("/?partida=" + G), G);
  r = await espia; ok(visible(r), "ya abierta: vuelve al tablero y repite la jugada " + JSON.stringify(r));
  ok(errores.length === 0, "sin errores" + (errores.length ? ": " + errores[0] : ""));
  console.log(fallos ? fallos + " fallo(s)" : "Todo bien"); await browser.close(); srv.close(); process.exit(fallos ? 1 : 0);
})();
