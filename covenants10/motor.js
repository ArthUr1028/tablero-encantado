// Motor de Covenants para tableros de ancho variable (prototipo 10x8). Mismas reglas que cvPseudo/cvOutcome de index.html.
(function(raiz){
  const H = 8, DIRS = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  const LETRA = { k:"K", q:"H", r:"A", b:"L", n:"D", a:"S", p:"C" };
  const INICIO = "anbrqkrbna/pppppppppp/10/10/10/10/PPPPPPPPPP/ANBRQKRBNA w";
  const ancho = s => s.board[0].length;
  const dentro = (b, r, c) => r >= 0 && r < H && c >= 0 && c < b[0].length;
  function leer(fen){
    const [t, turno] = fen.split(" ");
    const board = t.split("/").map(f => { const fila = []; (f.match(/\d+|[a-z]/gi) || []).forEach(x => {
      if(/\d/.test(x)) for(let i = 0; i < +x; i++) fila.push("");
      else fila.push((x === x.toUpperCase() ? "w" : "b") + x.toLowerCase()); }); return fila; });
    return { board, turn: turno || "w", half: 0 };
  }
  const junto = (b, r, c, pz) => DIRS.some(([dr, dc]) => dentro(b, r+dr, c+dc) && b[r+dr][c+dc] === pz);
  function paralizada(b, r, c){
    const p = b[r][c]; if(!p) return false;
    const o = p[0] === "w" ? "b" : "w";
    return junto(b, r, c, o + "q") || (p[1] === "q" && junto(b, r, c, o + "b"));
  }
  // opciones.mitad: el Rey solo activa al Senescal que está en la misma mitad del tablero que su casilla de destino
  function deCasilla(s, R, C, op){
    const b = s.board, p = b[R][C]; if(!p) return [];
    const me = p[0], opp = me === "w" ? "b" : "w", t = p[1], out = [], W = ancho(s), in_ = (r, c) => dentro(b, r, c);
    if(paralizada(b, R, C)){
      if(t !== "k") out.push({ from:[R,C], to:[R,C], caps:[], suicide:true, pieza:p });
      return out;
    }
    const reyes = [];
    for(let r = 0; r < H; r++) for(let c = 0; c < W; c++) if(b[r][c] === me + "k") reyes.push([r, c]);
    const king = reyes[0];
    const add = (tr, tc, dr, dc, jumped) => {
      const caps = [], seen = new Set();
      const cap = (r, c) => { const k = r*W + c; if(!seen.has(k)){ seen.add(k); caps.push([r, c, b[r][c]]); } };
      const mine = (r, c) => in_(r, c) && !(r === R && c === C) && b[r][c] && b[r][c][0] === me;
      const rival = (r, c) => in_(r, c) && b[r][c] && b[r][c][0] === opp && !(r === R && c === C);
      for(const [r, c] of jumped) cap(r, c);
      if(t === "k"){
        if(b[tr][tc]) cap(tr, tc);
        for(let ar = 0; ar < H; ar++) for(let ac = 0; ac < W; ac++){
          if(b[ar][ac] !== me + "a" || paralizada(b, ar, ac)) continue;
          if(op && op.mitad && (ac < W/2) !== (tc < W/2)) continue;
          for(const [r, c] of [[tr, ac], [ar, tc]]) if((r !== tr || c !== tc) && rival(r, c)) cap(r, c);
        }
      }
      if(t === "b" && b[tr][tc]) cap(tr, tc);
      if((t === "p" || t === "b") && (!dr || !dc))
        for(const [er, ec] of DIRS.slice(0, 4)){
          const r = tr+er, c = tc+ec;
          if(in_(r, c) && b[r][c] && b[r][c][0] === opp && (t === "p" || b[r][c][1] === "p") && mine(r+er, c+ec)) cap(r, c);
        }
      if(t === "r" || t === "b"){
        const r = R-dr, c = C-dc;
        if(in_(r, c) && b[r][c] && b[r][c][0] === opp && (t === "r" || b[r][c][1] === "r")) cap(r, c);
      }
      if((t === "a" || t === "b") && king)
        for(const [r, c] of [[tr, king[1]], [king[0], tc]])
          if((r !== tr || c !== tc) && in_(r, c) && b[r][c] && b[r][c][0] === opp && (t === "a" || b[r][c][1] === "a")) cap(r, c);
      out.push({ from:[R,C], to:[tr,tc], caps });
    };
    if(t === "k"){
      for(const [dr, dc] of DIRS){ const r = R+dr, c = C+dc; if(in_(r, c) && (!b[r][c] || b[r][c][0] === opp)) add(r, c, dr, dc, []); }
      return out;
    }
    for(const [dr, dc] of (t === "p" ? DIRS.slice(0, 4) : DIRS)){
      let r = R+dr, c = C+dc, jumped = [], steps = 1;
      while(in_(r, c)){
        const q = b[r][c];
        if(!q) add(r, c, dr, dc, jumped.slice());
        else {
          if(t === "b" && steps === 1 && q === opp + "k") add(r, c, dr, dc, []);
          const salta = q[0] === opp && (t === "n" || (t === "b" && q[1] === "n"));
          if(!salta || !in_(r+dr, c+dc) || b[r+dr][c+dc]) break;
          jumped.push([r, c]);
        }
        r += dr; c += dc; steps++;
      }
    }
    return out;
  }
  function jugadas(s, op){
    const out = [];
    for(let r = 0; r < H; r++) for(let c = 0; c < ancho(s); c++){ const p = s.board[r][c]; if(p && p[0] === s.turn) out.push(...deCasilla(s, r, c, op)); }
    return out;
  }
  function aplicar(s, mv){
    const board = s.board.map(f => f.slice()), [fr, fc] = mv.from, [tr, tc] = mv.to, p = board[fr][fc];
    if(mv.suicide) board[fr][fc] = "";
    else { for(const [r, c] of mv.caps) board[r][c] = ""; board[fr][fc] = ""; board[tr][tc] = p; }
    return { board, turn: s.turn === "w" ? "b" : "w", half: (mv.caps.length || mv.suicide) ? 0 : s.half + 1 };
  }
  const tomaRey = m => m.caps.some(x => x[2][1] === "k");
  const amenaza = (s, por, op) => jugadas({ board:s.board, turn:por, half:s.half }, op).some(tomaRey);
  const hayRey = (b, c) => b.some(f => f.includes(c + "k"));
  function resultado(s, op){
    const o = s.turn === "w" ? "b" : "w";
    if(!hayRey(s.board, s.turn)) return "mate";
    if(!hayRey(s.board, o)) return "sinreyes";
    if(s.board.every(f => f.every(p => !p || p[1] === "k"))) return "material";
    const mias = jugadas(s, op);
    if(!mias.length) return amenaza(s, o, op) ? "mate" : "ahogado";
    if(mias.some(tomaRey)) return "normal";
    const jaque = amenaza(s, o, op);
    if(jaque && mias.every(m => amenaza(aplicar(s, m), o, op))) return "mate";
    if(s.half >= 100) return "tablas50";
    return jaque ? "jaque" : "normal";
  }
  const casilla = ([r, c]) => "abcdefghij"[c] + (H - r);
  function san(s, mv, legales){
    const p = s.board[mv.from[0]][mv.from[1]], t = p[1];
    if(mv.suicide) return LETRA[t] + casilla(mv.from) + "†";
    let str = LETRA[t];
    const amb = legales.filter(m => !m.suicide && (m.from[0] !== mv.from[0] || m.from[1] !== mv.from[1]) && m.to[0] === mv.to[0] && m.to[1] === mv.to[1] && s.board[m.from[0]][m.from[1]] === p);
    if(amb.length) str += !amb.some(m => m.from[1] === mv.from[1]) ? "abcdefghij"[mv.from[1]] : !amb.some(m => m.from[0] === mv.from[0]) ? String(H - mv.from[0]) : casilla(mv.from);
    str += casilla(mv.to);
    if(mv.caps.length) str += "x" + mv.caps.map(x => casilla([x[0], x[1]])).join(",");
    return str;
  }
  raiz.CV10 = { INICIO, LETRA, leer, paralizada, deCasilla, jugadas, aplicar, resultado, san, casilla };
  if(typeof module !== "undefined") module.exports = raiz.CV10;
})(typeof window !== "undefined" ? window : globalThis);
