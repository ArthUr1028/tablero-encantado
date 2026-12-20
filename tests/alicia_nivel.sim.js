// 2.520 · SIMULACIÓN de fuerza de claudIA en Alicia (no es un test de CI: tarda). Cada nivel contra el anterior (y el nivel 0 contra el azar), alternando colores,
// con 4 jugadas iniciales al azar para variar las partidas. Usa el motor propio en el hilo de la página con el mismo alCfg del juego (tiempo recortado para ir rápido).
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("/opt/node-tools/node_modules/playwright-core");
const RAIZ = path.join(__dirname, "..");
const N = +process.argv[2] || 12, MS = +process.argv[3] || 250;
const srv = http.createServer((req, res) => { const f = path.join(RAIZ, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]); if(!fs.existsSync(f)){ res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/javascript" }); fs.createReadStream(f).pipe(res); });
(async () => {
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch(), page = await (await b.newContext()).newPage(); page.setDefaultTimeout(0);
  await page.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.abort());
  await page.goto("http://127.0.0.1:" + srv.address().port + "/index.html?intro=0"); await page.waitForTimeout(1500);
  const duelos = [[0, "azar"], [5, 0], [10, 5], [15, 10], [20, 15], [25, 20]];
  for(const [A, B] of duelos){
    const r = await page.evaluate(({ A, B, N, MS }) => {
      const E = alCore(); let seed = 777 + A; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      const cfg = l => Object.assign({}, alCfg(l), { ms: Math.min(alCfg(l).ms, MS) });
      const P = { 2: "n", 3: "b", 4: "r", 5: "q" };
      const elegir = (s, lvl) => {
        const ms = alMoves(s); if(lvl === "azar") return ms[Math.floor(rnd() * ms.length)];
        E.load(alSerialize(s)); const x = E.search(cfg(lvl)), d = E.decode(x.move);
        return ms.find(m => m.from[0] === d.fr && m.from[1] === d.fc && m.to[0] === d.tr && m.to[1] === d.tc && (m.promo || null) === (d.promo ? P[d.promo] : null) && (m.castle || null) === (d.castle === 1 ? "K" : d.castle === 2 ? "Q" : null)) || ms[0];
      };
      let a = 0, bb = 0, t = 0;
      for(let g = 0; g < N; g++){
        const aBlancas = g % 2 === 0; let s = parseFEN(ALICIA_START); let fin = null;
        for(let i = 0; i < 4; i++){ const ms = alMoves(s); s = alApply(s, ms[Math.floor(rnd() * ms.length)]); }
        for(let i = 0; i < 220 && !fin; i++){
          const oc = outcome(s); if(oc !== "normal"){ fin = oc; break; }
          const lvl = ((s.turn === "w") === aBlancas) ? A : B; const m = elegir(s, lvl); s = alApply(s, m);
        }
        const oc = fin || "normal";
        if(oc === "checkmate"){ const pierde = s.turn === "w"; ((pierde && !aBlancas) || (!pierde && aBlancas)) ? a++ : bb++; }
        else if(oc === "nokings"){ t++; } else t++;
      }
      return { a, bb, t };
    }, { A, B, N, MS });
    console.log("nivel " + A + " vs " + B + ": " + r.a + " - " + r.bb + " (tablas/sin final: " + r.t + ")");
  }
  await b.close(); srv.close();
})();
