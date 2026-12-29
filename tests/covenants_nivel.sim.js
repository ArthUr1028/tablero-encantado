// 2.608 · Simulador de niveles de claudIA en Covenants. Uso: node tests/covenants_nivel.sim.js <A> <B> <partidas> [tope=160]
// A y B: nivel (0,5,10…), «v0»/«v5» = los de 2.607, o «novato» (come lo más valioso sin mirar la respuesta; si no, mueve al azar).
// Gana quien captura al rey; al llegar al tope decide el material (diferencia >= 3 cazadores).
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8").split("\n");
const grab = name => { const a = src.findIndex(l => new RegExp("^function " + name + "\\b").test(l)); let z = a; while(!/^}/.test(src[z])) z++; return src.slice(a, z + 1).join("\n"); };
const ctx = vm.createContext({ console, Math, Date }); vm.runInContext(grab("cvCore") + "\n" + grab("cvCfg") + "\nthis.api = { cvCore, cvCfg };", ctx);
const { cvCore, cvCfg } = ctx.api;
const OLD = { v0: { depth:1, ms:400, noise:160 }, v5: { depth:2, ms:900, noise:80 } };
const VAL = [0, 100, 0, 850, 450, 520, 500, 520];
function start(){ const b = new Int8Array(80), back = [7,6,5,4,3,2,4,5,6,7];
  for(let c = 0; c < 10; c++){ b[c] = -back[c]; b[10 + c] = -1; b[60 + c] = 1; b[70 + c] = back[c]; } return b; }
function play(A, B, colA, cap){
  const E = cvCore(); let b = start(), side = 1; const hist = [];
  for(let ply = 0; ply < cap; ply++){
    const pos = { w:10, b:Int8Array.from(b), side }, who = side === colA ? A : B; E.load(pos);
    let m;
    if(who === "novato"){ const l = E.gen(); const val = x => x.caps.reduce((t, s) => t + (VAL[b[s] * -side] || 1e5), 0);
      const best = Math.max(...l.map(val)); const c = l.filter(x => val(x) === best && !x.s); const p = c.length ? c : l; m = p[Math.random() * p.length | 0]; }
    else m = E.search(OLD[who] || cvCfg(+who), hist.slice(-40)).move;
    if(!m) return { w:0, ply };
    const king = m.caps.some(s => b[s] === -side * 2);
    E.load(pos); E.make(m); hist.push(pos);
    for(const s of m.caps) b[s] = 0; if(m.s) b[m.f] = 0; else { const p = b[m.f]; b[m.f] = 0; b[m.t] = p; }
    if(king) return { w:side, ply };
    side = -side;
  }
  const d = b.reduce((t, p) => t + Math.sign(p) * VAL[Math.abs(p)], 0);
  return { w:Math.abs(d) >= 300 ? Math.sign(d) : 0, ply:cap, mat:true };
}
const [A, B, n, cap] = process.argv.slice(2); let g = 0, t = 0, p = 0, plies = 0, king = 0;
for(let i = 0; i < +n; i++){ const colA = i % 2 ? -1 : 1, r = play(A, B, colA, +cap || 160); plies += r.ply; if(r.w && !r.mat) king++; if(r.w === colA) g++; else if(r.w) p++; else t++; }
console.log(`${A} vs ${B}: gana ${g}, tablas ${t}, pierde ${p} (${king} por captura de rey, ${Math.round(plies / n)} medias jugadas)`);
