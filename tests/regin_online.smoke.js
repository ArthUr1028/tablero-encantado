const http=require("http"),fs=require("fs"),path=require("path");const {chromium}=require("/opt/node-tools/node_modules/playwright-core");
const R=path.join(__dirname,"..");
const srv=http.createServer((q,r)=>{const f=path.join(R,q.url.split("?")[0]);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}r.writeHead(200,{"Content-Type":f.endsWith(".js")?"text/javascript":"text/html"});fs.createReadStream(f).pipe(r);});
const row={id:"g1",variant:"regin",status:"en_curso",white_id:"W",black_id:"B",result:null,ply_count:0};const moves=[],seeds={};let azar=7;
function server(uid,op,a){
  if(op==="rpc"){ if(a.n!=="regin_semillas") return {data:null}; const n=moves.length; if(n>=2&&!(n in seeds)) seeds[n]=(azar=(azar*48271)%2147483647); return {data:Object.keys(seeds).map(k=>({n:+k,semilla:seeds[k]}))}; }
  const {t,ins,upd,single}=a;
  if(t==="game_moves"){ if(ins){if(!moves.some(m=>m.ply===ins.ply))moves.push(ins);return {data:[ins]};} return {data:single?moves[moves.length-1]||null:moves}; }
  if(t==="games"){ if(upd){Object.assign(row,upd);return {data:[{id:"g1"}]};} return {data:single?row:[row]}; }
  if(t==="profiles") return {data:single?{username:uid==="W"?"Negro":"Blanco"}:[]};
  return {data:single?null:[]};
}
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),err=[];
const abre=async uid=>{const p=await b.newPage({viewport:{width:390,height:844}});p.on("pageerror",e=>err.push(uid+" "+e));await p.route(/^(?!http:\/\/127\.0\.0\.1).*/,r=>r.abort());
  await p.exposeFunction("__srv",(op,a)=>server(uid,op,a));
  await p.goto("http://127.0.0.1:"+srv.address().port+"/index.html?intro=0");await p.waitForTimeout(2500);
  await p.evaluate(async([uid,row])=>{["intro","umbral"].forEach(i=>{const e=document.getElementById(i);if(e)e.remove();});accountProfile={id:uid,display_name:uid==="W"?"Blanco":"Negro"};
    sb.from=t=>{const a={t};const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,in:()=>q,neq:()=>q,or:()=>q,gt:()=>q,is:()=>q,insert:v=>(a.ins=v,q),update:v=>(a.upd=v,q),upsert:()=>q,delete:()=>q,maybeSingle:()=>(a.single=1,q),single:()=>(a.single=1,q),then:(f,g)=>window.__srv("from",a).then(r=>({data:r.data,error:null})).then(f,g)};return q;};
    sb.rpc=(n,x)=>window.__srv("rpc",{n,x}).then(r=>({data:r.data,error:null}));const ch={on:()=>ch,subscribe:()=>ch,send:()=>{},track:()=>{}};sb.channel=()=>ch;sb.removeChannel=()=>{};
    await enterLiveGame(row);},[uid,row]);
  await p.waitForTimeout(9000);return p;};
const W=await abre("W"),B=await abre("B");
const ver=p=>p.evaluate(()=>{const s=liveState(),t=rgTirada(s);return {fen:toFEN(s).replace(/rg:\d+/,"rg:"),t:JSON.stringify([t.oro,t.rojo,!!t.espera]),n:game.sans.length,res:game.result||""};});
let mal=0,pagadas=0;
for(let i=0;i<24;i++){
  const yo=i%2?B:W,otro=i%2?W:B;
  const hecho=await yo.evaluate(i=>{const s=liveState(),t=rgTirada(s);if(t.espera)return null;const st=rgSt(s);const ms=rgMoves(s).filter(m=>{const x=rgMot(m);return !RG.capturaRey(st,x)&&!RG.deuda(st,x)&&!m.promo;});
    let sel=ms.filter(m=>RG.obedece(st,t,rgMot(m)));if(!sel.length||i%5===4){const d=ms.filter(m=>!RG.obedece(st,t,rgMot(m))&&RG.ofrendas(st,t,rgMot(m),[]).length);if(d.length)sel=d;}
    const m=sel[(i*7)%sel.length];const of=RG.obedece(st,t,rgMot(m))?[]:RG.ofrendas(st,t,rgMot(m),[]);commitMove(Object.assign(m,{pagos:[],piedra:of[0],rgListo:true}));return {san:game.sans[game.sans.length-1],piedra:!!of.length};},i);
  if(!hecho){console.log("sin runas en",i,moves.length,Object.keys(seeds),await ver(yo));mal++;break;} if(hecho.piedra)pagadas++;
  await yo.waitForTimeout(1500);
  await otro.evaluate(m=>handleRemoteMove({new:{game_id:"g1",ply:m.ply,san:m.san}}),moves[moves.length-1]);
  await otro.waitForTimeout(1500);if(moves.length>=2) await otro.waitForFunction(()=>!!rgCer,null,{timeout:20000}).catch(()=>{});   // el ritual espera a que termine la escena de piedra
  const a=await ver(yo),c=await ver(otro);
  /* las piedras solo se lanzan en el aparato de quien tiene el turno (aquí, «otro») */
  const rito=await Promise.all([yo,otro].map(p=>p.evaluate(()=>!!rgCer)));
  if(i>=1&&(rito[0]||!rito[1])){mal++;console.log("lanzamiento mal en jugada",i+1,"quien movió:",rito[0],"a quien le toca:",rito[1]);break;}
  if(a.fen!==c.fen||a.t!==c.t||c.n!==i+1){mal++;console.log("difieren",i,hecho.san,a,c);break;}
  if(i===2||i===11)console.log("jugada",i+1,hecho.san,a.t);
}
console.log("jugadas",moves.length,"con piedra",pagadas,"fallos",mal);
process.exitCode=0;
const antes=await ver(W);await W.evaluate(()=>reloadLiveGame());await W.waitForTimeout(2500);const des=await ver(W);console.log("releer igual",antes.fen===des.fen&&antes.t===des.t);
console.log("errores",err.slice(0,5));if(mal||err.length)process.exitCode=1;await b.close();srv.close();})();
