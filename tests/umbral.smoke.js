/* 2.421 · Umbral: lo ve quien llega por primera vez (o con ?umbral=1); dos caminos; no se encima la guía; el tablero cabe completo. */
const http=require("http"),fs=require("fs"),path=require("path");
let chromium;try{({chromium}=require("playwright-core"))}catch(e){({chromium}=require("/opt/node-tools/node_modules/playwright-core"))}
const RAIZ=path.join(__dirname,"..");
const srv=http.createServer((req,res)=>{const u=req.url.split("?")[0];const f=path.join(RAIZ,u==="/"?"index.html":u);if(!fs.existsSync(f)){res.writeHead(404);return res.end()}
const t=f.endsWith(".js")?"application/javascript":f.endsWith(".wasm")?"application/wasm":f.endsWith(".html")?"text/html; charset=utf-8":"application/octet-stream";res.writeHead(200,{"Content-Type":t});fs.createReadStream(f).pipe(res)});
let fallos=0;const ok=(c,m)=>{console.log((c?"  ok   ":"  FALLA ")+m);if(!c)fallos++};
const SHOTS=process.env.UMBRAL_SHOTS||"";
(async()=>{await new Promise(r=>srv.listen(0,r));const base="http://127.0.0.1:"+srv.address().port+"/index.html";
const b=await chromium.launch();
async function abrir(vp,query,previo){const ctx=await b.newContext({viewport:vp,hasTouch:vp.width<500,isMobile:vp.width<500});
 if(previo) await ctx.addInitScript(previo);
 const page=await ctx.newPage();const errs=[];page.on("pageerror",e=>errs.push(String(e)));page.on("dialog",d=>d.accept());
 await page.route(/^(?!http:\/\/127\.0\.0\.1).*/,r=>r.abort());
 await page.goto(base+(query||""),{waitUntil:"load"});await page.waitForTimeout(1500);return {page,errs,ctx};}
async function entrar(p){await p.mouse.click(30,200);await p.waitForTimeout(800);await p.mouse.click(30,200);
 await p.waitForSelector("#intro-entrar",{state:"visible",timeout:20000});await p.waitForTimeout(500);await p.click("#intro-entrar",{force:true});await p.waitForTimeout(2200);}
const info=p=>p.evaluate(()=>{const r=document.getElementById("board").getBoundingClientRect(),u=document.getElementById("umbral");
 return {umbral:document.body.classList.contains("umbral"),caja:!!u,texto:u?u.querySelector(".um-texto").textContent:"",
 board:{t:Math.round(r.top),b:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right)},ubot:u?Math.round(u.getBoundingClientRect().bottom):0,uright:u?Math.round(u.getBoundingClientRect().right):0,
 vw:innerWidth,vh:innerHeight,sw:document.documentElement.scrollWidth,sy:scrollY,paneles:getComputedStyle(document.getElementById("side-panels")).display,
 abiertos:[...document.querySelectorAll("#side-panels .panel:not(.collapsed)")].filter(e=>!e.hidden).map(e=>e.id),
 guia:!document.getElementById("tuto").hidden,humo:!!document.getElementById("battle-intro"),jug:game.sans.length,modo:currentMode,iniciada:matchStarted,maq:vsMachine}});

for(const [n,vp] of [["celular",{width:412,height:800}],["celular_chico",{width:360,height:640}],["laptop",{width:1366,height:657}],["escritorio",{width:1440,height:900}],["acostado",{width:870,height:380}]]){
 console.log("— "+n);
 const {page,errs,ctx}=await abrir(vp,"?umbral=1");await entrar(page);await page.waitForTimeout(2500);
 let s=await info(page);
 ok(s.umbral&&s.caja&&s.paneles==="none","umbral abierto, sin paneles");
 ok(s.board.t>=0&&s.board.b<=s.vh&&s.board.l>=0&&s.board.r<=s.vw,"tablero completo a la vista "+JSON.stringify(s.board)+" en "+s.vw+"x"+s.vh);
 ok(s.ubot<=s.vh&&s.uright<=s.vw&&s.sw<=s.vw,"voz y caminos a la vista (abajo "+s.ubot+", der "+s.uright+")");
 ok(!s.guia,"la guía de inicio no se encima");
 if(SHOTS) await page.screenshot({path:SHOTS+"/"+n+"_1.png"});
 const t0=s.board;
 await page.click("#um-jugar");await page.waitForTimeout(900);s=await info(page);
 ok(s.modo==="play"&&s.iniciada&&s.maq&&!s.humo,"partida contra CLAUDIA iniciada de inmediato, sin segundo humo");
 const sq=await page.evaluate(()=>{const c=[...document.getElementById("board").children];const r=i=>{const x=c[i].getBoundingClientRect();return[x.x+x.width/2,x.y+x.height/2]};return[r(52),r(36)]});
 for(const [x,y] of sq){await page.mouse.click(x,y);await page.waitForTimeout(350);}
 await page.waitForFunction(()=>game.sans.length>=2,null,{timeout:30000}).catch(()=>{});await page.waitForTimeout(1300);s=await info(page);
 ok(s.jug>=2,"primera jugada y respuesta de CLAUDIA ("+s.jug+")");
 ok(s.umbral&&s.board.t>=0&&s.board.b<=s.vh,"el tablero sigue completo tras mover "+JSON.stringify(s.board));
 ok(/leyenda/.test(s.texto),"CLAUDIA habla tras la respuesta: "+s.texto);
 ok(Math.abs(s.board.t-t0.t)<=3&&Math.abs((s.board.r-s.board.l)-(t0.r-t0.l))<=3,"el tablero no salta al empezar: "+JSON.stringify(t0)+" → "+JSON.stringify(s.board));
 const lado=s.board.r-s.board.l,meta=Math.min(s.vw,s.vh)*.6;ok(lado>=meta,"tablero grande: "+lado+" px (mínimo "+Math.round(meta)+")");
 const av=await page.evaluate(()=>{const a=[...document.querySelectorAll(".board-area .nameplate .av")].map(e=>e.getBoundingClientRect());return a.map(r=>({t:Math.round(r.top),b:Math.round(r.bottom)}))});
 ok(av.every(r=>r.t>=0&&r.b<=vp.height),"avatares sin recorte "+JSON.stringify(av));
 if(SHOTS) await page.screenshot({path:SHOTS+"/"+n+"_2.png"});
 await page.click("#um-explorar");await page.waitForTimeout(2500);s=await info(page);
 ok(!s.umbral&&!s.caja&&s.paneles!=="none"&&s.jug>=2&&s.iniciada,"las puertas abren los paneles sin perder la partida");
 ok(!s.guia,"sin guía encima después");
 ok(!errs.length,"sin errores "+errs.slice(0,2));await ctx.close();}

console.log("— explorar y recurrentes");
{const {page,errs,ctx}=await abrir({width:412,height:800},"?umbral=1");await entrar(page);await page.click("#um-explorar");await page.waitForTimeout(2800);const s=await info(page);
 ok(!s.umbral&&s.sy>100,"explorar baja a las puertas (scroll "+s.sy+")");ok(!s.abiertos.includes("panel-ajustes"),"sin el formulario de La Armería abierto: "+s.abiertos);
 if(SHOTS) await page.screenshot({path:SHOTS+"/explorar.png"});ok(!errs.length,"sin errores");await ctx.close();}
/* navigator.webdriver se oculta para probar la detección real de primera visita */
const humano='Object.defineProperty(Navigator.prototype,"webdriver",{get:()=>false});';
{const {page,ctx}=await abrir({width:412,height:800},"",humano);await entrar(page);await page.waitForTimeout(2500);let s=await info(page);
 ok(s.umbral,"primera visita real: ve el umbral");ok(!s.guia,"y la guía no se abre");
 await page.reload();await page.waitForTimeout(4000);s=await info(page);ok(!s.umbral&&!s.guia,"al recargar: ni umbral ni guía encima");await ctx.close();}
{const {page,ctx}=await abrir({width:412,height:800},"",humano+'localStorage.setItem("tablero-encantado.tutorial.v1","1");');await entrar(page);const s=await info(page);
 ok(!s.umbral&&s.abiertos.length>=1,"usuario recurrente: entrada de siempre "+s.abiertos);await ctx.close();}
{const {page,ctx}=await abrir({width:412,height:800},"",humano+'localStorage.setItem("sb-x-auth-token","{}");');await entrar(page);const s=await info(page);
 ok(!s.umbral,"con sesión guardada: no ve el umbral");await ctx.close();}
{const {page,ctx}=await abrir({width:412,height:800},"?umbral=1",'localStorage.setItem("tablero-encantado.idioma.v1","en");');
 const k=await page.evaluate(()=>{const b=document.querySelector('#intro .lang-seg [data-lang="en"]');if(b)b.click();return !!b});await entrar(page);await page.waitForTimeout(600);
 const t=await page.evaluate(()=>document.getElementById("umbral").innerText);ok(/first word is yours/.test(t)&&/FACE ME/i.test(t),"en inglés: "+t.replace(/\n/g," | "));await ctx.close();}
await b.close();srv.close();console.log(fallos?fallos+" FALLOS":"TODO OK");process.exit(fallos?1:0)})();
