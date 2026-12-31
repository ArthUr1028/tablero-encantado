// Reglas del prototipo 9x9 (runas9.html). node tests/runas9.test.js
const fs=require("fs"), path=require("path"), assert=require("assert");
const html=fs.readFileSync(path.join(__dirname,"..","runas9.html"),"utf8");
const mod={exports:{}};
new Function("module", html.match(/<script id="motor">([\s\S]*?)<\/script>/)[1])(mod);
const R=mod.exports, K=R.key;
const sq=a=>[9-+a[1], "abcdefghi".indexOf(a[0])];
const vacio=(piezas,turno="w")=>{ const s=R.inicial(); s.b=s.b.map(f=>f.map(()=>"")); s.turno=turno; s.n=2; s.enroque={K:false,Q:false,k:false,q:false};
  for(const [a,p] of Object.entries(piezas)){ const [r,c]=sq(a); s.b[r][c]=p; } return s; };
const en=(s,a)=>{ const [r,c]=sq(a); return s.b[r][c]; };
const k=a=>K(...sq(a));
const jug=(s,de,a)=>R.legales(s).find(m=>K(...m.de)===k(de)&&K(...m.a)===k(a));
let n=0; const prueba=(nombre,f)=>{ f(); n++; console.log("ok -",nombre); };

prueba("salida 9x9: rey en e, Gyðja en f, 22 jugadas",()=>{
  const s=R.inicial(); assert.strictEqual(en(s,"e1"),"wk"); assert.strictEqual(en(s,"f1"),"wg"); assert.strictEqual(en(s,"d9"),"bq");
  assert.strictEqual(R.legales(s).length,22);
});
prueba("la Gyðja mueve hasta dos, no mata, no salta, no da jaque y puede tocar al rey rival",()=>{
  const s=vacio({"a1":"wk","e3":"wg","e4":"bp","i9":"bk"});
  assert(!jug(s,"e3","e4") && !jug(s,"e3","e5")); assert(jug(s,"e3","c5")); assert(!jug(s,"e3","b6"));
  const j=vacio({"a1":"wk","e8":"wg","e9":"bk"},"b"); assert(!R.enJaque(j,"b")); assert(jug(j,"e9","d8"));
});
prueba("el Vé mata a quien se detiene, deja cruzar y el rey no lo pisa",()=>{
  const s=vacio({"e4":"wk","e1":"wr","a9":"bk"});
  assert(!jug(s,"e4","e5"));
  const t=vacio({"a1":"wk","e1":"wr","i9":"bk"});
  assert(jug(t,"e1","e8"));
  const d=R.cerrar(t,jug(t,"e1","e5"),null); assert.strictEqual(en(d,"e5"),"");
});
prueba("último golpe: mate desde el Vé gana y la pieza queda",()=>{
  // dama en e5 da mate al rey de e9 entre sus peones, con la torre cubriendo e8
  const s=vacio({"a1":"wk","e2":"wq","d1":"wr","f1":"wr","e9":"bk","e7":"bn"});
  s.b[sq("e7")[0]][sq("e7")[1]]="";
  const m=jug(s,"e2","e5"), d=R.cerrar(s,m,null);
  assert.strictEqual(en(d,"e5"),"wq"); assert(R.final(d).startsWith("Jaque mate"));
});
prueba("matar a la Gyðja cuesta un vasallo; sin vasallo se pierde",()=>{
  const s=vacio({"a1":"wk","c1":"wr","c4":"bg","h1":"wn","i9":"bk"});
  const m=jug(s,"c1","c4"), d=R.deuda(s,m,[]);
  assert.strictEqual(d.tipo,"pecado"); assert.deepStrictEqual(d.opciones.sort(),[k("c4"),k("h1")].sort());
  assert.strictEqual(R.deuda(s,m,[k("h1")]),null);
  const p=vacio({"a1":"wk","b3":"wp","c4":"bg","i9":"bk"});
  assert(R.pierde(p,jug(p,"b3","c4")));
});
prueba("Gyðja en el Vé: entra libre, quedarse cuesta, salir no desobedece",()=>{
  let s=vacio({"a1":"wk","e3":"wg","h1":"wn","a2":"wp","i9":"bk"});
  const entra=jug(s,"e3","e5"); assert.strictEqual(R.deuda(s,entra,[]),null);
  s=R.cerrar(s,entra,null); s=R.cerrar(s,jug(s,"i9","i8"),null);
  const d=R.deuda(s,jug(s,"a2","a3"),[]); assert.strictEqual(d.tipo,"renta"); assert.deepStrictEqual(d.opciones,[k("h1")]);
  assert(R.obedece(s,{oro:["p","p"],movian:[]},jug(s,"e5","e4")));
});
prueba("sin qué entregar debe salir; si no puede, los dioses se la llevan",()=>{
  const s=vacio({"a1":"wk","e5":"wg","a2":"wp","i9":"bk"});
  assert(R.legales(s).every(m=>K(...m.de)===k("e5")));
  s.piedra[k("e5")]=2;
  const d=R.cerrar(s,jug(s,"a2","a3"),null); assert.strictEqual(en(d,"e5"),"");
});
prueba("desobedecer: se elige cuál del tipo rojo, entre las que podían moverse",()=>{
  const s=R.inicial(); s.n=2; const t=R.tirar(s,()=>0); t.oro=["n","n"]; t.rojo="p";
  const m=jug(s,"a2","a3"), o=R.ofrendas(s,t,m);
  assert.strictEqual(o.length,9); assert(o.includes(k("a3")) && !o.includes(k("b1")));
  t.rojo="n"; t.oro=["p","p"]; assert.deepStrictEqual(R.ofrendas(s,t,m),[]);
  t.oro=["b","b"]; assert.deepStrictEqual(R.ofrendas(s,t,m).sort(),[k("b1"),k("h1")].sort());
  t.rojo="r"; assert.strictEqual(R.ofrendas(s,t,m).length,2);
});
prueba("la runa roja nunca pide un tipo que no pueda moverse",()=>{
  const s=R.inicial(); s.n=2;
  for(let i=0;i<50;i++){ const t=R.tirar(s,()=>i/50); assert(["p","n"].includes(t.rojo), t.rojo); }
});
prueba("furia: matar a la Gyðja desobedeciendo exige muerte y piedra juntas",()=>{
  const s=vacio({"a1":"wk","c1":"wr","c4":"bg","h1":"wn","b1":"wn","a2":"wp","i9":"bk"});
  const m=jug(s,"c1","c4"), movian=[k("h1"),k("b1"),k("c1"),k("a2"),k("a1")];
  const f=R.furia(s,{oro:["p","p"],rojo:"n",movian},m);
  assert.deepStrictEqual(f.muertes.sort(),[k("c4"),k("h1"),k("b1")].sort());
  assert.strictEqual(f.muerte,null); assert.strictEqual(f.piedra,null);
  assert.strictEqual(R.furia(s,{oro:["p","p"],rojo:"p",movian},m).piedra,k("a2"));
  assert.strictEqual(R.furia(s,{oro:["r","r"],rojo:"p",movian},m),null);
});
prueba("400 partidas al azar sin romperse",()=>{
  let semilla=11; const azar=()=>(semilla=(semilla*48271)%2147483647)/2147483647;
  const c={mate:0,otro:0,larga:0,golpe:0,pecado:0,caidas:0};
  for(let p=0;p<400;p++){
    let s=R.inicial(), i=0, fin=null;
    while(!(fin=R.final(s)) && i<300){
      const t=R.tirar(s,azar), ms=R.salidas(s), m=ms[Math.floor(azar()*ms.length)];
      const tras=R.aplicar(s,m); if(tras.golpe) c.golpe++; if(tras.caida) c.caidas++;
      const pagos=[]; let d;
      while((d=R.deuda(s,m,pagos)) && d.opciones.length){ if(d.tipo==="pecado") c.pecado++; pagos.push(d.opciones[Math.floor(azar()*d.opciones.length)]); }
      const o=R.ofrendas(s,t,m,pagos), sac=o[Math.floor(azar()*o.length)], yo=s.turno;
      s=R.cerrar(s,m,sac,pagos); i++;
      assert.strictEqual(s.b.flat().filter(x=>x==="wk"||x==="bk").length,2);
      assert(!R.enJaque(s,yo), "el que movió quedó en jaque");
      for(const x of Object.keys(s.piedra)){ const [r,col]=x.split(",").map(Number); assert(s.b[r][col], "piedra en casilla vacía"); }
    }
    fin ? (fin.startsWith("Jaque")?c.mate++:c.otro++) : c.larga++;
  }
  console.log(c);
});
console.log(n+" pruebas bien");
