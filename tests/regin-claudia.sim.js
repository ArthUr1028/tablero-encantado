// claudIA contra claudIA en Regin.  Uso: node tests/regin-claudia.sim.js <nivelA> <nivelB> <partidas> [semilla]
const fs = require("fs"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const i = html.indexOf("const RG = (function(){"), j = html.indexOf("const REGIN_START", i);
const RG = new Function(html.slice(i, j) + "\nreturn RG;")();
const claudia = require("../regin-claudia.js")(RG);
if (process.env.NIVELES) Object.assign(claudia.NIVELES, JSON.parse(process.env.NIVELES));   // para probar ajustes
const [A, B, N, S] = [process.argv[2], process.argv[3], process.argv[4] || 10, process.argv[5] || 1].map(Number);
let semilla = S * 2654435761 >>> 0;
const azar = () => { semilla = (semilla + 0x6D2B79F5) >>> 0; let t = semilla; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const r = { A: 0, B: 0, tablas: 0, blancas: 0, negras: 0, jugadas: 0, porMate: 0, ms: { A: 0, B: 0 }, turnos: { A: 0, B: 0 }, ve: 0, gydja: 0, piedras: 0, asc: 0, rey: 0, maldito: 0 };
for (let g = 0; g < N; g++) {
  let s = RG.inicial(); const colorA = g % 2 ? "b" : "w"; let fin = null, gana = null;
  for (let ply = 0; ply < 160; ply++) {
    fin = RG.final(s);
    if (fin) { if (!fin.startsWith("Tablas")) { gana = s.turno === "w" ? "b" : "w"; r.porMate++; } break; }
    const t = RG.tirar(s, azar), esA = s.turno === colorA, t0 = Date.now();
    const m = claudia.piensa(s, t, esA ? A : B, azar);
    r.ms[esA ? "A" : "B"] += Date.now() - t0; r.turnos[esA ? "A" : "B"]++;
    const antes = RG.aplicar(s, m);
    if (RG.capturaRey(s, m)) r.rey++;
    if (antes.golpe) { r.asc++; gana = s.turno; r.porMate++; break; }
    if (antes.caida) r.ve++; if (s.b[m.a[0]][m.a[1]] && s.b[m.a[0]][m.a[1]][1] === "g") r.gydja++; if (m.piedra) r.piedras++;
    if (RG.maldito(s, t, m)) r.maldito++;
    s = RG.cerrar(s, m, m.piedra, m.pagos, RG.maldito(s, t, m)); r.jugadas++;
  }
  if (!gana && !fin) { const v = claudia.valora(s, "w"); if (Math.abs(v) > 450) gana = v > 0 ? "w" : "b"; }   // partida larga: se adjudica por ventaja clara
  if (!gana) r.tablas++; else { if (gana === colorA) r.A++; else r.B++; if (gana === "w") r.blancas++; else r.negras++; }
}
console.log(JSON.stringify({ A, B, N, ...r }));
