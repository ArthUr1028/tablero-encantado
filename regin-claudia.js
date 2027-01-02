/* Regin · el juicio de claudIA. Motor propio (ningún motor de ajedrez conoce estas reglas). Usa las reglas puras del Tablero (RG).
   NO mira la semilla: las tiradas futuras son para ella tan inciertas como para cualquiera; las pesa por probabilidad.
   Funciona como worker (recibe el código de las reglas) y en node (tests/regin-claudia.sim.js). */
function crearClaudiaRegin(RG){
  const VALOR = { p:100, n:300, b:320, r:480, q:880, g:280, k:0 };
  const GANA = 100000, VE = 4;
  /* seis niveles (los mismos valores que el selector del Tablero) */
  const NIVELES = {
    0:  { fondo:1, ruido:260, azar:.45, docil:120 },
    5:  { fondo:1, ruido:90,  azar:.10, docil:110 },
    10: { fondo:2, ruido:210, azar:.35, sano:true, runas:false, docil:90 },
    15: { fondo:2, ruido:230, capturas:true, runas:false, docil:80 },
    20: { fondo:2, ruido:10,  runas:true, capturas:true, docil:60 },
    25: { fondo:3, ruido:0,   runas:true, capturas:true, docil:60, ancho:7, muestra:5 }
  };
  const otro = x => x === "w" ? "b" : "w";
  const tipoDe = (s, m) => s.b[m.de[0]][m.de[1]][1];

  /* valoración desde el punto de vista de «yo» */
  function valora(s, yo){
    let v = 0;
    const reyes = {};
    for(let r = 0; r < 9; r++) for(let c = 0; c < 9; c++) if(s.b[r][c] && s.b[r][c][1] === "k") reyes[s.b[r][c][0]] = [r, c];
    for(let r = 0; r < 9; r++) for(let c = 0; c < 9; c++){
      const p = s.b[r][c]; if(!p) continue;
      const color = p[0], t = p[1], signo = color === yo ? 1 : -1, piedra = s.piedra[r + "," + c];
      let x = VALOR[t] * (piedra ? .78 : 1);
      const centro = 4 - Math.max(Math.abs(r - VE), Math.abs(c - VE));
      if(t === "p"){ const avance = color === "w" ? 7 - r : r - 1; x += avance * avance * 3 + (c > 2 && c < 6 ? avance * 4 : 0); }
      else if(t === "n" || t === "b") x += centro * 9 - (r === (color === "w" ? 8 : 0) ? 18 : 0);
      else if(t === "g") x += centro * 4;
      else if(t === "q" || t === "r") x += centro * 2;
      else if(t === "k"){ const casa = color === "w" ? r - 5 : 3 - r; x += casa * 10; }
      const rk = reyes[otro(color)];
      if(rk && t !== "p" && t !== "k" && !piedra) x += Math.max(0, 5 - Math.max(Math.abs(r - rk[0]), Math.abs(c - rk[1]))) * (t === "g" ? 2 : 6);
      if(t === "k") for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++){ const y = r + a, z = c + b; if((a || b) && y >= 0 && y < 9 && z >= 0 && z < 9 && s.b[y][z] && s.b[y][z][0] === color) x += 7; }
      v += signo * x;
    }
    return v;
  }
  /* lo que cuesta, en valor, que una pieza del tipo «t» de «color» quede de piedra */
  function precioPiedra(s, color, t){
    let hay = 0;
    for(let r = 0; r < 9; r++) for(let c = 0; c < 9; c++) if(s.b[r][c] === color + t && !s.piedra[r + "," + c]) hay++;
    if(!hay) return 0;
    return t === "k" ? 130 : (VALOR[t] * .22 + 14) / Math.min(hay, 3) * (t === "p" ? 1 : 1.4);
  }
  /* completa una jugada con sus sacrificios: el tributo más barato y la piedra que menos duela */
  function completa(s, t, m){
    const pagos = [];
    let d;
    while((d = RG.deuda(s, m, pagos)) && d.opciones.length){
      let mejor = null, costo = 1e9;
      for(const k of d.opciones){ const [r, c] = k.split(",").map(Number), q = RG.aplicar(s, m).b[r][c], x = q ? VALOR[q[1]] - (s.piedra[k] ? 60 : 0) : 0; if(x < costo){ costo = x; mejor = k; } }
      pagos.push(mejor);
    }
    let piedra;
    const o = t ? RG.ofrendas(s, t, m, pagos) : [];
    if(o.length){
      let mejor = -1e18;
      for(const k of o){ const n = RG.cerrar(s, m, k, pagos), x = valora(n, s.turno); if(x > mejor){ mejor = x; piedra = k; } }
    }
    return { pagos, piedra };
  }
  /* jugadas de quien mueve en s, con la posición resultante; las que ganan en el acto van marcadas */
  function hijos(s, soloCapturas){
    const out = [], yo = s.turno;
    for(const m of RG.salidas(s)){
      const captura = !!s.b[m.a[0]][m.a[1]] || m.ep || !!m.promo;
      if(soloCapturas && !captura) continue;
      const n0 = RG.aplicar(s, m), rey = RG.capturaRey(s, m);
      let pagos = [], d, guarda = 0;
      while(!n0.golpe && (d = RG.deuda(s, m, pagos)) && d.opciones.length && guarda++ < 3){
        let mejor = null, costo = 1e9;
        for(const k of d.opciones){ const [r, c] = k.split(",").map(Number), q = n0.b[r][c], x = q ? VALOR[q[1]] : 0; if(x < costo){ costo = x; mejor = k; } }
        pagos.push(mejor);
      }
      out.push({ m, pagos, n:RG.cerrar(s, m, null, pagos), tipo:tipoDe(s, m), captura, rey, golpe:!!n0.golpe || rey, caida:!!n0.caida, yo });
    }
    return out;
  }
  /* reparto de tiradas posibles entre los tipos que pueden moverse: [oro1, oro2, roja, peso] */
  function tiradas(tipos){
    const out = [], n = tipos.length;
    for(const a of tipos) for(const b of tipos){
      const resto = tipos.filter(x => x !== "g" && x !== a && x !== b);
      if(!resto.length) out.push([a, b, null, 1 / (n * n)]);
      else for(const r of resto) out.push([a, b, r, 1 / (n * n * resto.length)]);
    }
    return out;
  }
  /* valor esperado para quien mueve en s, teniendo en cuenta que aún no sabe qué le pedirán */
  function esperado(s, jugadas, valores, conRunas){
    if(!conRunas || s.n < 2){ let m = -1e18; for(const v of valores) if(v > m) m = v; return m; }
    const mejor = {};
    jugadas.forEach((h, i) => { if(mejor[h.tipo] === undefined || valores[i] > mejor[h.tipo]) mejor[h.tipo] = valores[i]; });
    const tipos = Object.keys(mejor), precio = {};
    /* matar al rey desobedeciendo solo da tablas (0), y sin castigo que pagar */
    let total = -1e18, tablas = -1e18;
    jugadas.forEach((h, i) => { if(h.rey) tablas = 0; else if(valores[i] > total) total = valores[i]; });
    for(const t of tipos) precio[t] = precioPiedra(s, s.turno, t);
    let suma = 0;
    for(const [a, b, r, w] of tiradas(tipos)){
      const obediente = Math.max(mejor[a], mejor[b]);
      suma += w * Math.max(obediente, tablas, total - (r ? precio[r] : total - obediente));
    }
    return suma;
  }
  /* cuánto vale s para quien mueve; «fondo» = medias jugadas que faltan por mirar */
  function busca(s, fondo, cfg, alfa){
    const yo = s.turno;
    if(fondo <= 0){
      let base = valora(s, yo);
      if(cfg.capturas){
        const js = hijos(s, true);
        for(const h of js){ const v = h.golpe ? GANA : -valora(h.n, h.n.turno); if(v > base) base = v; }
      }
      return base;
    }
    const js = hijos(s);
    if(!js.length) return RG.enJaque(s, yo) || RG.legales(s).length ? -GANA : 0;
    if(js.some(h => h.rey) && (!cfg.runas || s.n < 2)) return GANA;
    const valores = [];
    let mejor = -1e18;
    for(const h of js){
      const v = h.golpe ? GANA : -busca(h.n, fondo - 1, cfg);
      valores.push(v);
      if(v > mejor) mejor = v;
    }
    return esperado(s, js, valores, cfg.runas);
  }
  function piensa(s, t, nivel, azar){
    azar = azar || Math.random;
    const cfg = NIVELES[nivel] || NIVELES[5];
    const maldita = t && RG.legales(s).find(m => RG.maldito(s, t, m));   // regicidio: tablas seguras
    const vale = m => !t || !RG.maldito(s, t, m);
    const legales = RG.salidas(s).filter(vale);
    const jugadas = (legales.length ? legales : RG.legales(s).filter(vale)).map(m => {
      const { pagos, piedra } = completa(s, t, m), n0 = RG.aplicar(s, m);
      const n = RG.cerrar(s, m, piedra, pagos);
      return { m, pagos, piedra, n, golpe:!!n0.golpe || RG.capturaRey(s, m), obedece:!t || RG.obedece(s, t, m), expuesto:RG.enJaque(n, s.turno) };
    });
    const tablas = maldita && { de:maldita.de, a:maldita.a, pagos:[] };
    if(!jugadas.length) return tablas || null;
    /* si va claramente perdiendo y puede arrastrar al otro rey, acepta las tablas */
    const sale = j => tablas && !j.mate && (j.v !== undefined ? j.v : -valora(j.n, j.n.turno)) < -250 ? tablas
      : { de:j.m.de, a:j.m.a, promo:j.m.promo, pagos:j.pagos, piedra:j.piedra };
    /* mate en el acto: hasta un principiante lo ve casi siempre */
    for(const j of jugadas){
      j.mate = j.golpe || RG.mate(j.n);
      if(j.mate && (nivel > 0 || RG.capturaRey(s, j.m) || azar() < .7)) return sale(j);
    }
    if(cfg.azar && azar() < cfg.azar){
      const a = jugadas.filter(j => !j.expuesto), c = a.length ? a : jugadas, o = c.filter(j => j.obedece);
      let l = o.length ? o : c;
      if(cfg.sano){   // su descuido puede ser una jugada floja, nunca un regalo
        const v = l.map(j => -busca(j.n, 1, { capturas:true, runas:false })), tope = Math.max(...v);
        l = l.filter((j, i) => v[i] >= tope - 120);
      }
      return sale(l[Math.floor(azar() * l.length)]);
    }
    for(const j of jugadas){
      j.v = j.mate ? GANA : -valora(j.n, j.n.turno);
      if(cfg.fondo >= 2) j.v = j.mate ? GANA : -busca(j.n, 1, cfg);
      else if(j.expuesto && !j.mate) j.v -= 900;   // dejar al rey a tiro
    }
    jugadas.sort((a, b) => b.v - a.v);
    if(cfg.fondo >= 3){
      for(const j of jugadas) if(!j.obedece) j.v -= cfg.docil || 0;
      jugadas.sort((a, b) => b.v - a.v);
      const finalistas = jugadas.slice(0, cfg.ancho);
      for(const j of finalistas) if(!j.mate) j.v = -profundo(j.n, cfg);
      for(const j of finalistas) if(!j.obedece) j.v -= cfg.docil || 0;
      finalistas.sort((a, b) => b.v - a.v);
      return sale(finalistas[0]);
    }
    /* los niveles bajos respetan más a los dioses: desobedecer sin motivo se ve torpe */
    for(const j of jugadas) j.v += (azar() - .5) * 2 * cfg.ruido - (j.obedece ? 0 : cfg.docil || 0);
    jugadas.sort((a, b) => b.v - a.v);
    return sale(jugadas[0]);
  }
  /* tercera media jugada: solo las respuestas más peligrosas del rival, y mi mejor réplica a cada una */
  function profundo(s, cfg){
    const js = hijos(s);
    if(!js.length) return RG.enJaque(s, s.turno) || RG.legales(s).length ? -GANA : 0;
    const rapido = js.map(h => h.golpe ? GANA : -valora(h.n, h.n.turno));
    const orden = js.map((h, i) => i).sort((a, b) => rapido[b] - rapido[a]);
    const elegidos = new Set(orden.slice(0, cfg.muestra));
    /* además, la mejor de cada tipo: las runas pueden obligarle a mover eso */
    const visto = new Set();
    for(const i of orden) if(!visto.has(js[i].tipo)){ visto.add(js[i].tipo); elegidos.add(i); }
    const lista = [...elegidos], jugadas = lista.map(i => js[i]);
    const valores = jugadas.map(h => h.golpe ? GANA : -busca(h.n, 1, { capturas:true, runas:false }));
    return esperado(s, jugadas, valores, cfg.runas);
  }
  return { piensa, valora, NIVELES };
}
if(typeof module !== "undefined") module.exports = crearClaudiaRegin;
else if(typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope){
  let claudia = null;
  self.onmessage = e => {
    const d = e.data;
    try{
      if(d.reglas){ claudia = crearClaudiaRegin(new Function(d.reglas + "\nreturn RG;")()); return; }
      self.postMessage({ id:d.id, jugada:claudia.piensa(d.s, d.t, d.nivel) });
    }catch(err){ self.postMessage({ id:d.id, error:String(err && err.stack || err) }); }
  };
}
