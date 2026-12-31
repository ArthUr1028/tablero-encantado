// Reglas del prototipo de Runas (runas.html). node tests/runas.test.js
const fs=require("fs"), path=require("path"), assert=require("assert");
const html=fs.readFileSync(path.join(__dirname,"..","runas.html"),"utf8");
const mod={exports:{}};
new Function("module", html.match(/<script id="motor">([\s\S]*?)<\/script>/)[1])(mod);
const R=mod.exports, K=R.key;
const vacio=(piezas,turno="w")=>{ const s=R.inicial(); s.b=s.b.map(f=>f.map(()=>"")); s.turno=turno; s.enroque={K:false,Q:false,k:false,q:false};
  for(const [k,p] of Object.entries(piezas)){ const [r,c]=k.split(",").map(Number); s.b[r][c]=p; } return s; };
let n=0; const prueba=(nombre,f)=>{ f(); n++; console.log("ok -",nombre); };

prueba("salida: 20 jugadas; el primer turno de cada bando no tiene runas",()=>{
  let s=R.inicial(); assert.strictEqual(R.legales(s).length,20);
  for(let i=0;i<2;i++){ const t=R.tirar(s,Math.random); assert.strictEqual(t.oro,null); assert.strictEqual(t.rojo,null);
    for(const m of R.legales(s)) assert(R.obedece(s,t,m)); s=R.cerrar(s,R.legales(s)[0],null); }
  const t=R.tirar(s,Math.random); assert(t.oro && t.rojo);
});
prueba("sacrificio: solo piezas que podían moverse",()=>{
  const s=R.inicial(); s.n=2; const t=R.tirar(s,()=>0); t.oro=["p","p"]; t.rojo="r";
  const m=R.legales(s).find(m=>s.b[m.de[0]][m.de[1]]==="wn");
  assert.deepStrictEqual(R.ofrendas(s,t,m).sort(),[K(7,0),K(7,7)].sort());   // ninguna podía: cualquiera
  t.rojo="n"; t.oro=["n","n"];
  const m2=R.legales(s).find(m=>s.b[m.de[0]][m.de[1]]==="wp");
  assert.strictEqual(R.ofrendas(s,t,m2).length,2);
});
prueba("el castigo cae solo, sobre una pieza válida, y no cambia al deshacer",()=>{
  const s=R.inicial(); s.n=2; const t=R.tirar(s,()=>0.99); t.oro=["q","q"]; t.rojo="n";
  const m=R.legales(s).find(m=>s.b[m.de[0]][m.de[1]]==="wp");
  const k=R.castigo(s,t,m); assert(R.ofrendas(s,t,m).includes(k)); assert.strictEqual(R.castigo(s,t,m),k);
  t.oro=["p","p"]; assert.strictEqual(R.castigo(s,t,m),null);
});
prueba("la piedra dura dos turnos propios",()=>{
  let s=R.inicial(); const paso=(de,a,sac)=>{ s=R.cerrar(s,{de,a},sac); };
  paso([6,0],[5,0],K(7,6)); assert.strictEqual(s.piedra[K(7,6)],2);
  paso([1,0],[2,0]); assert.strictEqual(s.piedra[K(7,6)],2);
  assert(!R.legales(s).some(m=>m.de[0]===7&&m.de[1]===6));
  paso([6,1],[5,1]); paso([1,1],[2,1]); assert.strictEqual(s.piedra[K(7,6)],1);
  assert(!R.legales(s).some(m=>m.de[0]===7&&m.de[1]===6));
  paso([6,2],[5,2]); assert(!s.piedra[K(7,6)]);
});
prueba("la piedra estorba pero no ataca ni da jaque",()=>{
  const s=vacio({"7,4":"wk","0,4":"br","0,0":"bk"}); assert(R.enJaque(s,"w"));
  s.piedra[K(0,4)]=2; assert(!R.enJaque(s,"w"));
  const s2=vacio({"7,4":"wk","5,4":"wn","0,4":"br","0,0":"bk"}); s2.piedra[K(5,4)]=2; assert(!R.enJaque(s2,"w"));
});
prueba("rey de piedra en jaque sin auxilio es mate; la piedra se puede capturar",()=>{
  const s=vacio({"7,7":"wk","0,7":"br","0,0":"bk"}); s.piedra[K(7,7)]=2;
  assert.strictEqual(R.final(s),"Jaque mate. Ganan las negras.");
  const s2=vacio({"7,4":"wk","4,0":"wr","4,5":"bn","0,0":"bk"}); s2.piedra[K(4,5)]=2;
  assert(R.legales(s2).some(m=>m.a[0]===4&&m.a[1]===5));
});
prueba("los reyes nunca quedan juntos, ni con uno de piedra",()=>{
  const s=vacio({"4,4":"wk","2,4":"bk"},"b"); s.piedra[K(4,4)]=2;
  assert(!R.legales(s).some(m=>m.a[0]===3));
});
prueba("castigo al rey que desobedece: queda de piedra donde cae",()=>{
  const s=vacio({"7,4":"wk","6,0":"wp","0,0":"bk"}); s.n=2; const t=R.tirar(s,()=>0); t.oro=["p","p"]; t.rojo="k";
  const m=R.legales(s).find(m=>s.b[m.de[0]][m.de[1]]==="wk");
  assert.deepStrictEqual(R.ofrendas(s,t,m),[K(m.a[0],m.a[1])]);
});
prueba("300 partidas al azar sin romperse",()=>{
  let semilla=7; const azar=()=>(semilla=(semilla*48271)%2147483647)/2147483647;
  const cuenta={mate:0,otro:0,larga:0};
  for(let p=0;p<300;p++){
    let s=R.inicial(), i=0, fin=null;
    while(!(fin=R.final(s)) && i<300){
      const t=R.tirar(s,azar), ms=R.legales(s), m=ms[Math.floor(azar()*ms.length)];
      const sac=R.castigo(s,t,m);
      s=R.cerrar(s,m,sac); i++;
      assert.strictEqual(s.b.flat().filter(x=>x==="wk"||x==="bk").length,2);
      assert(!R.enJaque(s, s.turno==="w"?"b":"w"), "el que movió quedó en jaque");
      for(const k of Object.keys(s.piedra)){ const [r,c]=k.split(",").map(Number); assert(s.b[r][c], "piedra en casilla vacía"); }
    }
    fin ? (fin.startsWith("Jaque")?cuenta.mate++:cuenta.otro++) : cuenta.larga++;
  }
  console.log(cuenta);
});
console.log(n+" pruebas bien");
