/* 2.429 · Repaso del recorrido de bienvenida: desde el desplegable, quien ya hizo el recorrido completo recibe seis pasos.
   Quien nunca lo hizo recibe el completo. La guía suelta de La Armería ya no se ofrece sola. */
const http=require("http"),fs=require("fs"),path=require("path");
let chromium;try{({chromium}=require("playwright-core"))}catch(e){({chromium}=require("/opt/node-tools/node_modules/playwright-core"))}
const RAIZ=path.join(__dirname,"..");
const srv=http.createServer((q,s)=>{const u=q.url.split("?")[0];const f=path.join(RAIZ,u==="/"?"index.html":u);if(!fs.existsSync(f)){s.writeHead(404);s.end();return}const t=f.endsWith(".js")?"application/javascript":f.endsWith(".wasm")?"application/wasm":f.endsWith(".html")?"text/html; charset=utf-8":"application/octet-stream";s.writeHead(200,{"Content-Type":t});fs.createReadStream(f).pipe(s)});
let fallos=0;const ok=(c,m)=>{console.log((c?"  ok   ":"  FALLA ")+m);if(!c)fallos++};
const SHOTS=process.env.REPASO_SHOTS||"";
(async()=>{await new Promise(r=>srv.listen(0,r));const base="http://127.0.0.1:"+srv.address().port+"/index.html";const b=await chromium.launch();
async function abrir(vp,previo){const ctx=await b.newContext({viewport:vp,hasTouch:vp.width<500,isMobile:vp.width<500});const page=await ctx.newPage();const errs=[];page.on("pageerror",e=>errs.push(String(e)));page.on("dialog",d=>d.accept());
 if(previo)await page.addInitScript(previo);
 await page.route(/^(?!http:\/\/127\.0\.0\.1).*/,r=>r.abort());await page.goto(base+"?tuto=0");await page.waitForTimeout(1200);
 await page.evaluate(()=>{const s=document.getElementById("intro-saltar");if(s)s.click();for(const i of["intro","battle-intro"]){const e=document.getElementById(i);if(e)e.hidden=true}document.documentElement.classList.remove("intro-abierta")});await page.waitForTimeout(500);return{page,ctx,errs};}
const est=p=>p.evaluate(()=>{const f=document.getElementById("tuto-foco"),c=document.getElementById("tuto-tarjeta").getBoundingClientRect(),r=f?f.getBoundingClientRect():{top:0,bottom:0};
 return{ab:!document.getElementById("tuto").hidden,vivo:document.getElementById("tuto").classList.contains("vivo"),t:document.getElementById("tuto-titulo").textContent,x:document.getElementById("tuto-texto").textContent,atras:!document.getElementById("tuto-atras").hidden,
 card:{t:Math.round(c.top),b:Math.round(c.bottom)},foco:{t:Math.round(r.top),b:Math.round(r.bottom)},vh:innerHeight}});
const abrirGuia=async(p,v)=>{await p.evaluate(()=>{const a=document.getElementById("panel-ajustes");if(a.classList.contains("collapsed"))a.querySelector("h2").click()});await p.waitForTimeout(600);await p.selectOption("#tuto-select",v);await p.waitForTimeout(1500)};
const siguiente=async p=>{await p.click("#tuto-sigue");await p.waitForTimeout(1300)};
const visto="localStorage.setItem('tablero-encantado.tutorial-bienvenida.v1','1');";
for(const [n,vp] of [["celular",{width:412,height:800}],["celular_chico",{width:360,height:640}],["laptop",{width:1366,height:657}],["acostado",{width:870,height:390}]]){
 console.log("— "+n);
 {const {page,ctx,errs}=await abrir(vp,visto);await abrirGuia(page,"bienvenida");let s=await est(page);
  ok(s.ab&&s.vivo&&/^1 · Idioma, nombre y rostro/.test(s.t)&&/Es un repaso/.test(s.x),"con el recorrido ya hecho: abre el repaso interactivo → "+s.t);
  const titulos=[s.t];let cabe=true;const resumen=[];
  for(let k=0;k<5;k++){await siguiente(page);if(k===4)await page.waitForTimeout(1500);s=await est(page);titulos.push(s.t);
   const bien=s.card.t>=0&&s.card.b<=s.vh&&(s.foco.b-s.foco.t>=s.vh-24||(s.foco.t>=-9&&s.foco.b<=s.vh+9));if(!bien){cabe=false;resumen.push(s.t+" "+JSON.stringify({c:s.card,f:s.foco}))}
   if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,n+"_"+(k+2)+".png")})}}
  ok(titulos.length===6&&/^6 · El Consilium/.test(titulos[5]),"son seis pasos: "+titulos.join(" | "));
  ok(cabe,"la tarjeta cabe y lo iluminado se ve "+resumen.join(" ; "));
  ok((await est(page)).atras,"se puede regresar");
  await page.click("#tuto-sigue");await page.waitForTimeout(600);ok(!(await est(page)).ab,"el último paso cierra el repaso");
  ok(await page.evaluate(()=>!document.getElementById("aj-mas").open||true)&&!errs.length,"sin errores "+errs.join(" | "));await ctx.close();}
 {const {page,ctx,errs}=await abrir(vp,visto);await abrirGuia(page,"bienvenida");
  for(let k=0;k<4;k++)await siguiente(page);let s=await est(page);ok(/^5 ·/.test(s.t),"paso de notificaciones");
  await page.evaluate(()=>{window.__n=0;const b=document.getElementById("push-box");if(b){b.hidden=false;b.addEventListener("click",()=>window.__n++)}});await page.waitForTimeout(400);
  await page.evaluate(()=>document.getElementById("push-toggle").dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true})));await page.waitForTimeout(300);s=await est(page);
  ok(await page.evaluate(()=>window.__n)===0&&/Esta puerta la abres tú/.test(s.x),"«Activar» solo se muestra: no llega a la app");await ctx.close();}
}
console.log("— quien nunca hizo el recorrido");
{const {page,ctx}=await abrir({width:412,height:800});await abrirGuia(page,"bienvenida");const s=await est(page);ok(/^1 · Elige tu idioma/.test(s.t),"recibe el recorrido completo → "+s.t);
 await page.click("#tuto-saltar");await page.waitForTimeout(500);
 await page.evaluate(()=>{window.tutorialStart&&0});await abrirGuia(page,"bienvenida");const s2=await est(page);ok(/^1 · Idioma, nombre y rostro/.test(s2.t),"tras cerrarlo (saltar o terminar), la siguiente vez es el repaso → "+s2.t);await ctx.close();}
console.log("— con una batalla en marcha");
{const {page,ctx,errs}=await abrir({width:412,height:800},visto);await page.evaluate(()=>{setMode("play");document.getElementById("match-start").click()});await page.waitForTimeout(3500);
 await abrirGuia(page,"bienvenida");await siguiente(page);const s=await est(page);ok(s.atras&&/^2 ·/.test(s.t),"en el repaso «Anterior» sigue disponible aunque haya una batalla en marcha");ok(!errs.length,"sin errores "+errs.join(" | "));await ctx.close();}
console.log("— en inglés");
{const {page,ctx}=await abrir({width:412,height:800},visto+"localStorage.setItem('tablero-encantado.idioma.v1','en');");await abrirGuia(page,"bienvenida");
 const t=[];for(let k=0;k<6;k++){const s=await est(page);t.push(s.t+" | "+s.x);if(k<5)await siguiente(page)}
 ok(t.every(x=>!/[áéíóúñ¿¡«»]|Siguiente/.test(x))&&/Language, name and face/.test(t[0]),"repaso traducido: "+t.filter(x=>/[áéíóúñ¿¡«»]|Siguiente/.test(x)).join(" || ")||t[0]);
 ok((await page.evaluate(()=>[...document.querySelectorAll("#tuto-select option")].map(o=>o.textContent))).includes("Welcome tour"),"el desplegable dice «Welcome tour»");await ctx.close();}
await b.close();srv.close();console.log(fallos?"HAY FALLOS "+fallos:"Todo bien");process.exit(fallos?1:0)})();
