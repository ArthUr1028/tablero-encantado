/* 2.422 · Recorrido interactivo de bienvenida: solo lo iluminado responde (toques reales por coordenadas), siempre se puede avanzar o saltar,
   lo elegido se queda, «Iniciar» empieza la partida de verdad y solo se abre desde «Explorar el castillo» en la bienvenida. */
const http=require("http"),fs=require("fs"),path=require("path");
let chromium;try{({chromium}=require("playwright-core"))}catch(e){({chromium}=require("/opt/node-tools/node_modules/playwright-core"))}
const RAIZ=path.join(__dirname,"..");
const srv=http.createServer((req,res)=>{const u=req.url.split("?")[0];const f=path.join(RAIZ,u==="/"?"index.html":u);if(!fs.existsSync(f)){res.writeHead(404);return res.end()}
const t=f.endsWith(".js")?"application/javascript":f.endsWith(".wasm")?"application/wasm":f.endsWith(".html")?"text/html; charset=utf-8":"application/octet-stream";res.writeHead(200,{"Content-Type":t});fs.createReadStream(f).pipe(res)});
let fallos=0;const ok=(c,m)=>{console.log((c?"  ok   ":"  FALLA ")+m);if(!c)fallos++};
const SHOTS=process.env.UMBRAL_SHOTS||"";
(async()=>{await new Promise(r=>srv.listen(0,r));const base="http://127.0.0.1:"+srv.address().port+"/index.html";
const b=await chromium.launch();
async function abrir(vp,query){const tactil=vp.width<900&&vp.height<900;const ctx=await b.newContext({viewport:vp,hasTouch:tactil,isMobile:tactil});
 const page=await ctx.newPage();const errs=[];page.on("pageerror",e=>errs.push(String(e)));page.on("dialog",d=>d.accept());
 await page.route(/^(?!http:\/\/127\.0\.0\.1).*/,r=>r.abort());
 await page.goto(base+(query||""),{waitUntil:"load"});await page.waitForTimeout(1500);return {page,errs,ctx,tactil};}
async function entrar(p){await p.mouse.click(30,200);await p.waitForTimeout(800);await p.mouse.click(30,200);
 await p.waitForSelector("#intro-entrar",{state:"visible",timeout:20000});await p.waitForTimeout(500);await p.click("#intro-entrar",{force:true});await p.waitForTimeout(2200);}
const est=p=>p.evaluate(()=>{const t=document.getElementById("tuto"),c=document.getElementById("tuto-tarjeta").getBoundingClientRect(),f=document.getElementById("tuto-foco").getBoundingClientRect();
 return {activa:window.tutorialActive(),oculta:t.hidden,vivo:t.classList.contains("vivo"),titulo:document.getElementById("tuto-titulo").textContent,texto:document.getElementById("tuto-texto").textContent,
 atras:!document.getElementById("tuto-atras").hidden,sigue:!document.getElementById("tuto-sigue").hidden,
 card:{t:Math.round(c.top),b:Math.round(c.bottom),l:Math.round(c.left),r:Math.round(c.right)},foco:{t:Math.round(f.top),b:Math.round(f.bottom),l:Math.round(f.left),r:Math.round(f.right)},
 vw:innerWidth,vh:innerHeight,tema:document.documentElement.getAttribute("data-theme")||"tierra",variante:variantOf(liveState().board),modo:currentMode,maq:vsMachine,reloj:clockEnabled,
 iniciada:matchStarted,pausa:matchPaused,humo:!!document.getElementById("battle-intro"),foc:document.activeElement&&document.activeElement.id,lista:!document.getElementById("var-list").hidden}});
/* punto del centro de un elemento y qué hay realmente encima de él */
const punto=(p,sel)=>p.evaluate(sel=>{const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect();if(!r.width||!r.height)return null;
 const x=r.left+r.width/2,y=r.top+r.height/2;const h=document.elementFromPoint(x,y);return {x,y,libre:!!h&&(h===e||e.contains(h)),dentro:x>0&&y>0&&x<innerWidth&&y<innerHeight}},sel);
async function tocar(o,sel){const p=o.page;let q=await punto(p,sel);
 if(!q||!q.dentro||!q.libre){await p.evaluate(sel=>document.querySelector(sel).scrollIntoView({block:"center"}),sel);await p.waitForTimeout(700);q=await punto(p,sel);}
 if(!q||!q.libre) return false; if(o.tactil) await p.touchscreen.tap(q.x,q.y); else await p.mouse.click(q.x,q.y); await p.waitForTimeout(900);return true;}
const paso=(p,re,ms)=>p.waitForFunction(re=>new RegExp(re).test(document.getElementById("tuto-titulo").textContent)&&!document.getElementById("tuto").hidden,re,{timeout:ms||9000}).then(()=>p.waitForTimeout(1300)).then(()=>true,()=>false);
/* cuántos controles visibles FUERA de lo iluminado alcanzaría un dedo (debe ser cero) */
const fugas=p=>p.evaluate(()=>{const f=document.getElementById("tuto-foco").getBoundingClientRect(),res=[];
 document.querySelectorAll("button,select,input,a[href],h2,#board>*").forEach(e=>{if(e.closest("#tuto"))return;const r=e.getBoundingClientRect();if(!r.width||!r.height)return;
 const x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>=innerWidth||y>=innerHeight)return;
 if(x>=f.left&&x<=f.right&&y>=f.top&&y<=f.bottom)return;const h=document.elementFromPoint(x,y);if(h&&(h===e||e.contains(h)))res.push(e.id||e.textContent.slice(0,20)||e.tagName)});return res});
const tapado=s=>{const c=s.card,f=s.foco;return Math.max(0,Math.min(c.r,f.r)-Math.max(c.l,f.l))*Math.max(0,Math.min(c.b,f.b)-Math.max(c.t,f.t))};
const foto=async(p,n)=>{if(SHOTS) await p.screenshot({path:SHOTS+"/"+n+".png"})};

const VPS=[["celular",{width:412,height:800}],["celular_chico",{width:360,height:640}],["laptop",{width:1366,height:657}],["escritorio",{width:1440,height:900}],["acostado",{width:870,height:380}]];
const SOLO=process.env.SOLO;
for(const [n,vp] of VPS){ if(SOLO&&SOLO!==n) continue;
 console.log("— "+n);
 const o=await abrir(vp,"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(2000);
 await p.click("#um-explorar");
 ok(await paso(p,"^1 ·"),"«Explorar el castillo» abre el recorrido");
 let s=await est(p);ok(s.vivo&&!s.atras&&s.sigue,"interactivo: solo avanzar o saltar");
 const comprueba=async(nombre)=>{s=await est(p);const f=await fugas(p);ok(!f.length,nombre+": nada fuera de lo iluminado responde"+(f.length?" → "+f.slice(0,6).join(", "):""));
  ok(s.card.t>=0&&s.card.b<=s.vh&&s.card.l>=0&&s.card.r<=s.vw,nombre+": la tarjeta cabe "+JSON.stringify(s.card));
  ok(tapado(s)<4,nombre+": la tarjeta no tapa lo iluminado ("+Math.round(tapado(s))+")");await foto(p,n+"_"+nombre);};
 await comprueba("p1");
 /* tocar fuera no hace nada: el encabezado de otro panel */
 await p.mouse.click(5,5);await p.waitForTimeout(300);
 ok(await tocar(o,"#theme-fuego"),"se puede tocar Fuego");
 s=await est(p);ok(s.tema==="fuego"&&/^Fuego/.test(s.texto)&&/^1 ·/.test(s.titulo),"cambia el tema, CLAUDIA responde y espera: "+s.texto);
 ok(await tocar(o,"#theme-agua"),"se puede probar otro elemento");s=await est(p);ok(s.tema==="agua"&&/^Agua/.test(s.texto),"queda Agua");await foto(p,n+"_p1b");
 await p.click("#tuto-sigue");ok(await paso(p,"^2 ·"),"paso 2");await comprueba("p2");
 ok(await tocar(o,"#var-pick"),"se abre la lista de variantes");await p.waitForTimeout(900);s=await est(p);ok(s.lista&&/^2 ·/.test(s.titulo),"lista abierta, aún en el paso 2");
 await foto(p,n+"_p2lista");
 if(o.tactil){ /* deslizar con el dedo (gesto real del navegador) hasta la última variante y comprobar que queda libre de la tarjeta */
  const cdp=await o.ctx.newCDPSession(p);let q=null;
  for(let k=0;k<8;k++){q=await punto(p,"#variant-shatranj");if(q&&q.libre&&q.dentro)break;
   const x=Math.round((await punto(p,"#var-list")||{x:vp.width/2}).x),y0=Math.round(vp.height*.55),toca=(type,y)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:y===null?[]:[{x,y}]});
   await toca("touchStart",y0);for(let m=1;m<=10;m++){await toca("touchMove",y0-m*Math.round(vp.height*.025));await p.waitForTimeout(30);}await toca("touchEnd",null);await p.waitForTimeout(700);}
  ok(!!(q&&q.libre&&q.dentro),"deslizando se alcanza la última variante");s=await est(p);ok(s.lista&&/^2 ·/.test(s.titulo),"deslizar no elige nada");await foto(p,n+"_p2desliza");}{const f=await fugas(p);ok(!f.length,"con la lista abierta nada de fuera responde "+f.slice(0,5).join(","));}
 ok(await tocar(o,"#variant-capablanca"),"se puede elegir Capablanca");s=await est(p);ok(s.variante==="capablanca"&&/elegidos/.test(s.texto),"variante elegida y respuesta");
 ok(await paso(p,"^3 ·"),"avanza sola al paso 3");await comprueba("p3");
 ok(await tocar(o,"#rival-maquina"),"se puede elegir CLAUDIA");s=await est(p);ok(s.maq&&/Conmigo/.test(s.texto),"rival CLAUDIA");ok(s.foc!=="owner-name","no salta a escribir el nombre ("+s.foc+")");
 await p.waitForTimeout(3600);s=await est(p);ok(/^3 ·/.test(s.titulo),"con CLAUDIA espera «Siguiente»");await comprueba("p3b");
 await p.selectOption("#machine-level",{index:0});await p.waitForTimeout(500);s=await est(p);ok(/Anotado/.test(s.texto),"el nivel se anota");
 await p.click("#tuto-sigue");ok(await paso(p,"^4 ·"),"paso 4");await comprueba("p4");
 ok(await tocar(o,"#clock-toggle"),"se puede poner reloj");s=await est(p);ok(s.reloj&&/Con reloj/.test(s.texto),"reloj puesto");await comprueba("p4b");
 await p.click("#tuto-sigue");ok(await paso(p,"^5 ·"),"paso 5");await comprueba("p5");
 s=await est(p);ok(!s.iniciada,"nada empezó antes de pulsar Iniciar");
 ok(await tocar(o,"#match-start"),"se puede pulsar Iniciar");s=await est(p);ok(s.oculta&&s.humo,"la guía se aparta y se ve la entrada a la batalla");
 ok(await paso(p,"castillo es tuyo",30000),"CLAUDIA vuelve al terminar la entrada");await p.waitForTimeout(800);
 s=await est(p);ok(s.iniciada&&s.pausa&&/espera mientras hablo/.test(s.texto),"partida iniciada y en pausa mientras habla");await foto(p,n+"_fin");
 const r1=await p.evaluate(()=>clockMs.w+clockMs.b);await p.waitForTimeout(1500);ok(await p.evaluate(()=>clockMs.w+clockMs.b)===r1,"el reloj no corre mientras habla");
 await p.click("#tuto-sigue");await p.waitForTimeout(900);s=await est(p);
 ok(!s.activa&&s.iniciada&&!s.pausa,"al terminar, la batalla sigue");
 ok(s.tema==="agua"&&s.variante==="capablanca"&&s.maq&&s.reloj,"lo elegido se queda");
 ok(await p.evaluate(()=>!document.body.classList.contains("tuto-vivo")&&!!localStorage.getItem("tablero-encantado.tutorial-bienvenida.v1")),"el modo interactivo se retira del todo");
 ok(!o.errs.length,"sin errores "+o.errs.slice(0,3));await o.ctx.close();
}

if(SOLO&&SOLO!=="ninguna"){await b.close();srv.close();console.log(fallos?"FALLOS: "+fallos:"TODO OK");process.exit(fallos?1:0);}
console.log("— solo con «Siguiente», sin tocar nada");
{const o=await abrir({width:412,height:800},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");
 for(const re of ["^1 ·","^2 ·","^3 ·","^4 ·","^5 ·","castillo es tuyo"]){ok(await paso(p,re),"llega a "+re);if(re!=="castillo es tuyo")await p.click("#tuto-sigue");}
 const s=await est(p);ok(!s.iniciada&&/Cuando quieras/.test(s.texto),"sin iniciar, lo dice así");await p.click("#tuto-sigue");await p.waitForTimeout(500);ok(!(await est(p)).activa,"se cierra");ok(!o.errs.length,"sin errores "+o.errs);await o.ctx.close();}
console.log("— saltar y teclado");
{const o=await abrir({width:1366,height:657},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");await paso(p,"^1 ·");
 const vistos=[];for(let k=0;k<12;k++){await p.keyboard.press("Tab");vistos.push(await p.evaluate(()=>document.activeElement.id));}
 ok(vistos.every(v=>/^(theme-|tuto-)/.test(v))&&vistos.some(v=>/^theme-/.test(v)),"el tabulador recorre solo lo iluminado y la tarjeta");
 await p.focus("#theme-metal");await p.keyboard.press("Enter");await p.waitForTimeout(500);ok((await est(p)).tema==="metal","con teclado también se elige");
 await p.click("#tuto-saltar");await p.waitForTimeout(600);let s=await est(p);ok(!s.activa&&s.tema==="metal","«Saltar» cierra y conserva lo elegido");
 await p.click("#theme-tierra").catch(()=>{});await p.waitForTimeout(300);ok((await est(p)).tema==="tierra","tras saltar todo responde");ok(!o.errs.length,"sin errores "+o.errs);await o.ctx.close();}
console.log("— cada variante llega hasta la batalla (Solitario, sin reloj)");
for(const v of ["clasica","maharaja","amazonas","shatranj","seirawan","crazyhouse","atomic","dark"]){
 const o=await abrir({width:412,height:800},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1200);await p.click("#um-explorar");await paso(p,"^1 ·");
 await p.click("#tuto-sigue");await paso(p,"^2 ·");let bien=await tocar(o,"#var-pick");await p.waitForTimeout(900);bien=bien&&await tocar(o,"#variant-"+v);
 bien=bien&&await paso(p,"^3 ·")&&await tocar(o,"#rival-humano")&&await paso(p,"^4 ·")&&await tocar(o,"#clock-off")&&await paso(p,"^5 ·")&&await tocar(o,"#match-start")&&await paso(p,"castillo es tuyo",30000);
 const s=await est(p);ok(bien&&s.iniciada&&!o.errs.length,v+": recorrido completo "+(o.errs[0]||"")+(bien?"":" (en «"+s.titulo+"»)"));await o.ctx.close();}
console.log("— no interrumpe una batalla y las guías actuales siguen igual");
{const o=await abrir({width:412,height:800},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1500);await p.click("#um-jugar");await p.waitForTimeout(900);await p.click("#um-explorar");await p.waitForTimeout(2500);
 ok(!(await est(p)).activa,"tras «Enfrentarme», abrir las puertas no lanza el recorrido");
 await p.evaluate(()=>window.tutorialStart("inicio"));await p.waitForTimeout(900);let s=await est(p);
 const g=await p.evaluate(()=>{const m=document.querySelector("#tuto .tuto-muro"),bq=document.querySelector("#tuto .tuto-bloqueo");return [getComputedStyle(m).display,getComputedStyle(bq).display,document.getElementById("tuto").getAttribute("aria-modal")]});
 ok(s.activa&&!s.vivo&&g[0]==="none"&&g[1]!=="none"&&g[2]==="true","la guía de inicio sigue bloqueando como antes "+g);ok(!o.errs.length,"sin errores "+o.errs);await o.ctx.close();}
console.log("— inglés");
{const ctx=await b.newContext({viewport:{width:412,height:800}});await ctx.addInitScript('localStorage.setItem("tablero-encantado.idioma.v1","en");');
 const p=await ctx.newPage();await p.route(/^(?!http:\/\/127\.0\.0\.1).*/,r=>r.abort());await p.goto(base+"?umbral=1",{waitUntil:"load"});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const b=document.querySelector('#intro .lang-seg [data-lang="en"]');if(b)b.click()});await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");await p.waitForTimeout(2200);
 const lee=()=>p.evaluate(()=>document.getElementById("tuto-tarjeta").innerText.replace(/\n/g," | "));
 let t=await lee();ok(/Dress your board/.test(t)&&/I am CLAUDIA/.test(t),"paso 1 en inglés: "+t);
 await p.click("#theme-fuego");await p.waitForTimeout(500);t=await lee();ok(/Fire: the field burns/.test(t),"respuesta en inglés: "+t);
 const restos=[];for(let k=0;k<5;k++){await p.click("#tuto-sigue");await p.waitForTimeout(1500);t=await lee();restos.push(t);}
 ok(restos.every(x=>!/[áéíóúñ¿¡«»]|Siguiente|Saltar/.test(x))&&/The castle is yours/.test(restos[4]),"todo traducido: "+restos.join(" || "));await ctx.close();}
await b.close();srv.close();console.log(fallos?"FALLOS: "+fallos:"TODO OK");process.exit(fallos?1:0)})();
