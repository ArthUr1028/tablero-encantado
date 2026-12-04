// 2.451: en una asíncrona, al abrirla con tu turno se ve la jugada del rival (Supabase simulado).
const http = require("http"), fs = require("fs"), path = require("path");
let chromium;
try { ({ chromium } = require("playwright-core")); } catch (e) { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }
const RAIZ = path.resolve(__dirname, "..");
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
let fallos = 0; const ok = (c, m) => { console.log((c ? "  ok   " : "  FALLA ") + m); if (!c) fallos++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1000, height: 1200 } });
  const errores = []; page.on("pageerror", e => errores.push(String(e)));
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.addInitScript(() => { window.__noBattleIntro = true; });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    const espera = ms => new Promise(r => setTimeout(r, ms));
    accountProfile = { id: "ME", display_name: "Yo" };
    loadClubChallenges = async () => {}; loadClubActiveGames = async () => {}; clubNote = () => {};
    const abrir = async (sans, dias) => {
      const fila = { id: "G" + sans.length + dias, variant: "clasico", status: "en_curso", white_id: "ME", black_id: "OTRO", async_days: dias };
      sb.from = t => { const q = { select: () => q, eq: () => q, update: () => q, delete: () => q, insert: async () => ({}), upsert: async () => ({}), lt: () => q, gt: () => q,
        order: () => q, limit: () => q, maybeSingle: async () => ({ data: t === "games" ? fila : { display_name: "Rival" } }), then: f => f({ data: t === "game_moves" ? sans.map((san, i) => ({ ply: i + 1, san })) : [], error: null }) }; return q; };
      const ch = { on: () => ch, subscribe: () => ch, send: () => {}, track: () => {} }; sb.channel = () => ch; sb.removeChannel = () => {};
      await enterLiveGame(fila);
    };
    const foto = () => ({ cur: game.cursor, n: game.sans.length, e5: liveState().board[3][4], e7: liveState().board[1][4] });
    const out = {};
    await abrir(["e4", "e5"], 3); out.antes = foto(); await espera(1250); out.despues = foto(); out.vuelo = !!document.querySelector("#board .fly, .fly-layer .piece, #board .piece.fly");
    const G = "00000000-0000-4000-8000-000000000001";
    liveGame.id = G; await pushOpenGame(G); out.aviso = foto(); await espera(1250); out.avisoFin = foto();
    exitLiveGame({ keepFrozen: true }); await abrir(["e4"], 3); out.miJugada = foto();
    exitLiveGame({ keepFrozen: true }); await abrir(["e4", "e5"], null); out.enVivo = foto();
    return out;
  });
  ok(r.antes.cur === 1 && r.antes.e7 === "bp" && !r.antes.e5, "al abrir, el tablero arranca antes de la jugada del rival");
  ok(r.despues.cur === 2 && r.despues.e5 === "bp", "luego la jugada se hace a la vista");
  ok(r.vuelo, "la pieza vuela");
  ok(r.aviso.cur === 1 && r.avisoFin.cur === 2, "tocar el aviso con la partida ya abierta repite la jugada");
  await page.evaluate(() => sessionStorage.clear());
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?partida=00000000-0000-4000-8000-000000000001", { waitUntil: "load" });
  ok(await page.evaluate(() => !document.documentElement.classList.contains("intro-abierta")), "desde el aviso no sale la portada");
  ok(r.miJugada.cur === 1, "si la última jugada es tuya, no se repite nada");
  ok(r.enVivo.cur === 2, "en una partida con reloj no se retrocede");
  ok(errores.length === 0, "sin errores" + (errores.length ? ": " + errores[0] : ""));
  console.log(fallos ? fallos + " fallo(s)" : "Todo bien"); await browser.close(); srv.close(); process.exit(fallos ? 1 : 0);
})();
