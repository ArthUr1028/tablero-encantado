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
const vivo=p=>p.evaluate(()=>!!document.querySelector(".fly-layer"));
const vistas={b:0,r:0};
const foto=p=>p.evaluate(()=>({lienzos:boardEl.querySelectorAll(":scope > .cell canvas").length,ocultas:rgOcultas.size,jugadas:game.sans.length}));
let piedras=0;
for(let i=0;i<30&&piedras<3;i++){
  const yo=i%2?B:W,otro=i%2?W:B;
  await yo.waitForTimeout(9500);
  const h=await yo.evaluate(i=>{const s=liveState(),t=rgTirada(s),st=rgSt(s);const ms=rgMoves(s).filter(m=>{const x=rgMot(m);return !m.capture&&!m.promo&&!RG.capturaRey(st,x)&&!RG.deuda(st,x);});
    const obed=m=>RG.obedece(st,t,rgMot(m)),des=ms.filter(m=>!obed(m)&&RG.ofrendas(st,t,rgMot(m),[]).length);
    const m=i>2&&des.length?des[i%des.length]:ms.filter(obed)[i%ms.filter(obed).length]||ms[0];const of=obed(m)?[]:RG.ofrendas(st,t,rgMot(m),[]);commitMove(Object.assign(m,{pagos:[],piedra:of[0],rgListo:true}));return {piedra:of[0]||null,misma:of[0]===m.to.join()};},i);
  await yo.waitForTimeout(1800);const a=await foto(yo);
  await otro.evaluate(m=>handleRemoteMove({new:{game_id:"g1",ply:m.ply,san:m.san}}),moves[moves.length-1]);
  await otro.waitForTimeout(1800);const c=await foto(otro);
  if(h.piedra){piedras++;console.log("piedra en jugada",i+1,"misma pieza",h.misma,"| quien mueve",JSON.stringify(a),"| quien recibe",JSON.stringify(c));if(!a.lienzos||!c.lienzos)mal++;}
}
console.log("jugadas",moves.length,"con piedra",pagadas,"fallos",mal);
process.exitCode=0;
console.log("errores",err.slice(0,5));if(mal||err.length)process.exitCode=1;await b.close();srv.close();})();
