/* 2.422/2.423 · Recorrido interactivo de bienvenida (nombre primero, nada avanza solo, tarjeta legible en todos los elementos): solo lo iluminado responde (toques reales por coordenadas), siempre se puede avanzar o saltar,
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
const alNombre=async p=>{await paso(p,"^1 ·");await p.click("#tuto-sigue");await paso(p,"^2 ·")};
const paso=(p,re,ms)=>p.waitForFunction(re=>new RegExp(re).test(document.getElementById("tuto-titulo").textContent)&&!document.getElementById("tuto").hidden,re,{timeout:ms||9000}).then(()=>p.waitForTimeout(1300)).then(()=>true,()=>false);
/* cuántos controles visibles FUERA de lo iluminado alcanzaría un dedo (debe ser cero) */
const fugas=p=>p.evaluate(()=>{const f=document.getElementById("tuto-foco").getBoundingClientRect(),res=[];
 document.querySelectorAll("button,select,input,a[href],h2,#board>*").forEach(e=>{if(e.closest("#tuto"))return;const r=e.getBoundingClientRect();if(!r.width||!r.height)return;
 const x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>=innerWidth||y>=innerHeight)return;
 if(x>=f.left&&x<=f.right&&y>=f.top&&y<=f.bottom)return;const h=document.elementFromPoint(x,y);if(h&&(h===e||e.contains(h)))res.push(e.id||e.textContent.slice(0,20)||e.tagName)});return res});
const tapado=s=>{const c=s.card,f=s.foco;return Math.max(0,Math.min(c.r,f.r)-Math.max(c.l,f.l))*Math.max(0,Math.min(c.b,f.b)-Math.max(c.t,f.t))};
const foto=async(p,n)=>{if(SHOTS) await p.screenshot({path:SHOTS+"/"+n+".png"})};

/* contraste (WCAG) de cada letra de la tarjeta contra el color más desfavorable de su fondo */
const contraste=p=>p.evaluate(()=>{const num=s=>{const c=document.createElement("canvas");c.width=c.height=1;const g=c.getContext("2d");g.fillStyle=s;g.fillRect(0,0,1,1);return [...g.getImageData(0,0,1,1).data]};
 const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 const card=document.getElementById("tuto-tarjeta"),cs=getComputedStyle(card);let fondos=(cs.backgroundImage.match(/(rgba?|color)\([^()]*\)/g)||[]);if(!fondos.length)fondos=[cs.backgroundColor];fondos=fondos.map(num);
 let peor=99,quien="";for(const id of ["#tuto-titulo","#tuto-texto","#tuto-saltar","#tuto-atras","#tuto-sigue","#tuto-cap"]){const e=document.querySelector(id);if(!e||e.hidden)continue;const st=getComputedStyle(e),col=num(st.color),op=+st.opacity;
  let fs=fondos;if(id==="#tuto-sigue"){const bi=(st.backgroundImage.match(/(rgba?|color)\([^()]*\)/g)||[st.backgroundColor]).map(num);fs=bi.flatMap(b=>fondos.map(f=>[0,1,2].map(k=>b[k]*b[3]/255+f[k]*(1-b[3]/255))));}
  for(const f of fs){const a=(col[3]/255)*op,m=[0,1,2].map(k=>col[k]*a+f[k]*(1-a)),L1=lum(m),L2=lum(f),r=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);if(r<peor){peor=r;quien=id}}}
 return {peor:Math.round(peor*10)/10,quien}});
const VPS=[["celular",{width:412,height:800}],["celular_chico",{width:360,height:640}],["laptop",{width:1366,height:657}],["escritorio",{width:1440,height:900}],["acostado",{width:870,height:380}]];
const SOLO=process.env.SOLO;
for(const [n,vp] of VPS){ if(SOLO&&SOLO!==n) continue;
 console.log("— "+n);
 const o=await abrir(vp,"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(2000);
 await p.click("#um-explorar");
 ok(await paso(p,"^1 ·"),"«Explorar el castillo» abre el recorrido en el idioma");
 let s=await est(p);ok(s.vivo&&!s.atras&&s.sigue,"en el primer paso no hay a dónde retroceder");
 const comprueba=async(nombre)=>{s=await est(p);const f=await fugas(p);ok(!f.length,nombre+": nada fuera de lo iluminado responde"+(f.length?" → "+f.slice(0,6).join(", "):""));
  ok(s.card.t>=0&&s.card.b<=s.vh&&s.card.l>=0&&s.card.r<=s.vw,nombre+": la tarjeta cabe "+JSON.stringify(s.card));
  ok(s.foco.b-s.foco.t>=s.vh-24||(s.foco.t>=-9&&s.foco.b<=s.vh+9),nombre+": lo iluminado se ve entero "+JSON.stringify(s.foco));ok(tapado(s)<4,nombre+": la tarjeta no tapa lo iluminado ("+Math.round(tapado(s))+")");await foto(p,n+"_"+nombre);};
 await comprueba("i1");
 {const l0=await p.evaluate(()=>langNow());ok(await tocar(o,'#aj-idioma [data-lang="en"]'),"se toca EN");await p.waitForTimeout(500);s=await est(p);
  ok(await p.evaluate(()=>langNow())==="en"&&/English it is/.test(s.texto)&&/^1 ·/.test(s.titulo),"cambia a inglés, CLAUDIA responde y espera: "+s.texto);
  ok(await tocar(o,'#aj-idioma [data-lang="es"]'),"se toca ES");await p.waitForTimeout(500);s=await est(p);
  ok(await p.evaluate(()=>langNow())==="es"&&/Español, entonces/.test(s.texto)&&/^1 ·/.test(s.titulo),"vuelve a español y sigue en el paso: "+s.texto);}
 await p.click("#tuto-sigue");ok(await paso(p,"^2 ·"),"paso 2: nombre y rostro");await comprueba("p0");
 ok(await tocar(o,"#owner-name"),"se puede tocar el campo del nombre");await p.keyboard.type("Arturo",{delay:40});await p.waitForTimeout(600);
 s=await est(p);ok(s.foc==="owner-name"&&/Así te llamaré: Arturo\./.test(s.texto)&&/^2 ·/.test(s.titulo),"CLAUDIA toma el nombre: "+s.texto);await comprueba("p0b");
 if(o.tactil&&vp.height>vp.width){const y=await p.evaluate(()=>document.getElementById("owner-name").getBoundingClientRect().bottom);ok(y<vp.height*.62&&s.card.b<=y,"el campo queda arriba del teclado y la tarjeta no lo estorba (campo hasta "+Math.round(y)+" de "+vp.height+")");}
 ok(await tocar(o,"#av-open"),"se puede tocar el círculo del avatar");
 s=await est(p);ok(s.oculta&&s.activa&&await p.evaluate(()=>!document.getElementById("av-ov").hidden&&/Arturo, así te verán/.test((document.querySelector("#av-ov .av-claudia")||{}).textContent||"")),"la guía se aparta y CLAUDIA presenta el avatar");await foto(p,n+"_avatar");
 ok(await tocar(o,'#av-ov [data-t="sym"]'),"pestaña de símbolos");ok(await tocar(o,"#av-syms button:nth-child(3)"),"se elige un símbolo");await foto(p,n+"_avatar_sym");
 ok(await tocar(o,'#av-ov [data-t="maestro"]'),"pestaña de maestros");ok(await tocar(o,'#av-ov [data-t="sym"]'),"se regresa");
 ok(await tocar(o,"#av-ok"),"«Listo»");await p.waitForTimeout(600);s=await est(p);
 ok(!s.oculta&&/^2 ·/.test(s.titulo)&&/digno de leyenda/.test(s.texto),"regresa al paso 1: "+s.texto);
 ok(await p.evaluate(()=>/"t":"sym"/.test(localStorage.getItem("tablero-encantado.avatar.v1")||"")&&!document.querySelector("#av-ov .av-claudia")&&!document.getElementById("av-ov").classList.contains("de-claudia")),"avatar guardado y la ventana vuelve a la normalidad");await comprueba("p0c");
 /* cerrar la ventana de las otras formas también devuelve la guía */
 await tocar(o,"#av-open");await p.keyboard.press("Escape");await p.waitForTimeout(600);ok(!(await est(p)).oculta,"con Escape también regresa");
 await tocar(o,"#av-open");await tocar(o,"#av-x");await p.waitForTimeout(600);ok(!(await est(p)).oculta,"con la × también regresa");
 await p.click("#tuto-sigue");ok(await paso(p,"^3 ·"),"paso 3");s=await est(p);ok(/^Arturo, /.test(s.texto),"CLAUDIA llama por su nombre: "+s.texto.slice(0,40));
 await comprueba("p1");
 /* tocar fuera no hace nada: el encabezado de otro panel */
 await p.mouse.click(5,5);await p.waitForTimeout(300);
 ok(await tocar(o,"#theme-fuego"),"se puede tocar Fuego");
 s=await est(p);ok(s.tema==="fuego"&&/^Fuego/.test(s.texto)&&/^3 ·/.test(s.titulo),"cambia el tema, CLAUDIA responde y espera: "+s.texto);
 ok(await tocar(o,"#theme-agua"),"se puede probar otro elemento");s=await est(p);ok(s.tema==="agua"&&/^Agua/.test(s.texto),"queda Agua");await foto(p,n+"_p1b");
 for(const tm of ["tierra","agua","fuego","aire","metal"]){await p.click("#theme-"+tm);await p.waitForTimeout(700);const c=await contraste(p);ok(c.peor>=4.5,tm+": la tarjeta se lee (contraste mínimo "+c.peor+" en "+c.quien+")");await foto(p,n+"_tema_"+tm);}
 await p.click("#theme-agua");await p.waitForTimeout(500);
 const pres=id=>p.evaluate(id=>document.getElementById(id).getAttribute("aria-pressed")==="true",id);
 await p.click("#tuto-sigue");ok(await paso(p,"^4 ·"),"paso 4");await comprueba("a3");
 ok(await p.evaluate(()=>!document.getElementById("tuto-cap").hidden),"se puede ir directo al Consilium");
 for(const tm of ["aire","agua"]){await p.evaluate(t=>document.getElementById("theme-"+t).click(),tm);await p.waitForTimeout(900);const c=await contraste(p);ok(c.peor>=4.5,tm+": también se lee «Ir al Consilium» ("+c.peor+" en "+c.quien+")");if(tm==="aire")await foto(p,n+"_a3aire");}
 for(const [id,txt] of [["relieve-toggle",/Relieve/],["tablero3d-toggle",/Textura/]]){const antes=await pres(id);ok(await tocar(o,"#"+id),"se toca "+id);s=await est(p);ok(await pres(id)!==antes&&txt.test(s.texto)&&/^4 ·/.test(s.titulo),"cambia y CLAUDIA lo explica: "+s.texto);await foto(p,n+"_"+id);await tocar(o,"#"+id);ok(await pres(id)===antes,"y se puede deshacer");}
 await tocar(o,"#relieve-toggle");const elegido=await pres("relieve-toggle");
 await p.click("#tuto-sigue");ok(await paso(p,"^5 ·"),"paso 5");await comprueba("a4");
 for(const id of ["huellas-toggle","legales-toggle"]){const antes=await pres(id);ok(await tocar(o,"#"+id),"se toca "+id);ok(await pres(id)!==antes&&/^5 ·/.test((await est(p)).titulo),"cambia y espera");await tocar(o,"#"+id);}
 ok(await tocar(o,"#lite-toggle"),"se enciende el modo ligero");s=await est(p);ok(await p.evaluate(()=>document.documentElement.classList.contains("lite"))&&/ligero encendido/.test(s.texto),"modo ligero: "+s.texto);await comprueba("a4lite");{const c=await contraste(p);ok(c.peor>=4.5,"en modo ligero la tarjeta se lee ("+c.peor+" en "+c.quien+")");}
 ok(await tocar(o,"#lite-toggle"),"se apaga");ok(await p.evaluate(()=>!document.documentElement.classList.contains("lite")),"vuelve el color");
 await p.click("#tuto-sigue");ok(await paso(p,"^6 ·"),"paso 6");await p.waitForTimeout(500);ok(await p.evaluate(()=>document.getElementById("aj-mas").open),"«Más ajustes» se abre solo");await comprueba("a5");
 ok(await tocar(o,"#aj-snd"),"se pueden tocar los efectos");ok(/Anotado/.test((await est(p)).texto),"anotado");await tocar(o,"#aj-snd");
 await p.click("#tuto-sigue");ok(await paso(p,"^7 ·"),"paso 7");await comprueba("a6");
 await p.selectOption("#toast-voice-mode",{index:1});await p.waitForTimeout(500);ok(/Anotado/.test((await est(p)).texto),"la voz se anota");
 await p.click("#tuto-sigue");ok(await paso(p,"^8 ·"),"paso 8: notificaciones");await comprueba("a7");
 {await p.evaluate(()=>{window.__pidio=0;const b=document.getElementById("push-box");if(b){b.hidden=false;b.addEventListener("click",()=>{window.__pidio++})}});
  await p.waitForTimeout(400);ok(await p.evaluate(()=>!document.getElementById("push-box").hidden),"las notificaciones están a la vista");
  await p.evaluate(()=>{const b=document.getElementById("push-toggle");b.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}))});await p.waitForTimeout(300);
  s=await est(p);ok(await p.evaluate(()=>window.__pidio)===0&&/Esta puerta la abres tú/.test(s.texto)&&/^8 ·/.test(s.titulo),"«Activar» solo se muestra: no llega a la app y CLAUDIA lo explica: "+s.texto);
  ok(await p.evaluate(()=>!!document.getElementById("tuto-cap")&&!document.getElementById("tuto-cap").hidden),"se puede saltar al Consilium");}
 await p.click("#tuto-sigue");ok(await paso(p,"^9 · ¿Batalla"),"paso 9: batalla o estudio");await comprueba("m7");
 ok(await p.evaluate(()=>document.getElementById("tuto-cap").hidden&&!document.getElementById("aj-mas").open),"ya en el Consilium; «Más ajustes» vuelve a cerrarse");
 const puntos=()=>p.evaluate(()=>[...document.querySelectorAll("#tuto-puntos i")].filter(i=>i.getClientRects().length||!i.hidden).length);
 ok((await est(p)).modo==="play","llega con «Jugar una partida» marcado");
 ok(await puntos()===14,"14 puntos en el camino de batalla ("+await puntos()+")");
 ok(await tocar(o,"#mode-free"),"se puede tocar «Tablero libre»");s=await est(p);ok(s.modo==="free"&&/mesa de estudio/.test(s.texto)&&/^9 ·/.test(s.titulo),"cambia el modo, lo explica y espera: "+s.texto);await comprueba("m7libre");
 ok(await tocar(o,"#mode-play"),"se puede volver a «Jugar una partida»");s=await est(p);ok(s.modo==="play"&&/Una partida/.test(s.texto),"modo partida");
 await p.waitForTimeout(2500);ok(/^9 ·/.test((await est(p)).titulo),"la elección no avanza sola");
 await p.click("#tuto-sigue");ok(await paso(p,"^10 ·"),"paso 10");await comprueba("p2");
 ok(await pres("relieve-toggle")===elegido,"el relieve elegido se conserva");
 ok(await tocar(o,"#var-pick"),"se abre la lista de variantes");await p.waitForTimeout(900);s=await est(p);ok(s.lista&&/^10 ·/.test(s.titulo),"lista abierta, aún en el paso 8");
 await foto(p,n+"_p2lista");
 if(o.tactil){ /* deslizar con el dedo (gesto real del navegador) hasta la última variante y comprobar que queda libre de la tarjeta */
  const cdp=await o.ctx.newCDPSession(p);let q=null;
  for(let k=0;k<8;k++){q=await punto(p,"#variant-shatranj");if(q&&q.libre&&q.dentro)break;
   const x=Math.round((await punto(p,"#var-list")||{x:vp.width/2}).x),y0=Math.round(vp.height*.55),toca=(type,y)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:y===null?[]:[{x,y}]});
   await toca("touchStart",y0);for(let m=1;m<=10;m++){await toca("touchMove",y0-m*Math.round(vp.height*.025));await p.waitForTimeout(30);}await toca("touchEnd",null);await p.waitForTimeout(700);}
  ok(!!(q&&q.libre&&q.dentro),"deslizando se alcanza la última variante");s=await est(p);ok(s.lista&&/^10 ·/.test(s.titulo),"deslizar no elige nada");await foto(p,n+"_p2desliza");}{const f=await fugas(p);ok(!f.length,"con la lista abierta nada de fuera responde "+f.slice(0,5).join(","));}
 ok(await tocar(o,"#variant-capablanca"),"se puede elegir Capablanca");s=await est(p);ok(s.variante==="capablanca"&&/descripción/.test(s.texto),"variante elegida y respuesta");
 await p.waitForTimeout(3800);s=await est(p);ok(/^10 ·/.test(s.titulo),"no avanza sola: se puede seguir explorando");await comprueba("p2ficha");
 ok(await tocar(o,"#var-rules summary"),"se abre «Cómo se juega»");ok(await p.evaluate(()=>document.getElementById("var-rules").open&&document.querySelectorAll("#var-rules-list li").length>0),"se leen sus reglas");await foto(p,n+"_p2reglas");
 ok(await p.evaluate(()=>getComputedStyle(document.getElementById("var-hof")).visibility==="hidden"),"el enlace al Sanctuarium no saca del recorrido");
 ok(await tocar(o,"#var-pick"),"se vuelve a abrir la lista");await p.waitForTimeout(700);ok(await tocar(o,"#variant-atomic"),"se prueba otra variante");
 s=await est(p);ok(s.variante==="atomic"&&/^10 ·/.test(s.titulo),"cambia a Atomic y sigue en el paso");
 ok(await tocar(o,"#var-pick"),"y otra vez");await p.waitForTimeout(700);ok(await tocar(o,"#variant-capablanca"),"regresa a Capablanca");
 await p.click("#tuto-sigue");ok(await paso(p,"^11 ·"),"paso 11");await comprueba("p3");
 ok(await tocar(o,"#rival-humano"),"se puede probar Solitario");await p.waitForTimeout(3600);s=await est(p);ok(!s.maq&&/^11 ·/.test(s.titulo),"Solitario tampoco avanza solo");
 ok(await tocar(o,"#rival-maquina"),"se puede elegir CLAUDIA");s=await est(p);ok(s.maq&&/Conmigo/.test(s.texto),"rival CLAUDIA");ok(s.foc!=="owner-name","no salta a escribir el nombre ("+s.foc+")");
 await p.waitForTimeout(3600);s=await est(p);ok(/^11 ·/.test(s.titulo),"con CLAUDIA espera «Siguiente»");await comprueba("p3b");
 await p.selectOption("#machine-level",{index:0});await p.waitForTimeout(500);s=await est(p);ok(/Anotado/.test(s.texto),"el nivel se anota");
 await p.click("#tuto-sigue");ok(await paso(p,"^12 ·"),"paso 12");await comprueba("p4");
 ok(await tocar(o,"#clock-off"),"se puede probar sin reloj");await p.waitForTimeout(3600);ok(/^12 ·/.test((await est(p)).titulo),"sin reloj tampoco avanza solo");
 ok(await tocar(o,"#clock-toggle"),"se puede poner reloj");s=await est(p);ok(s.reloj&&/Con reloj/.test(s.texto),"reloj puesto");await comprueba("p4b");
 await p.click("#tuto-sigue");ok(await paso(p,"^13 ·"),"paso 13");await comprueba("p5");
 ok(/^Arturo, todo/.test((await est(p)).texto),"antes de la batalla lo llama por su nombre");
 s=await est(p);ok(!s.iniciada,"nada empezó antes de pulsar Iniciar");
 ok(await tocar(o,"#match-start"),"se puede pulsar Iniciar");s=await est(p);ok(s.oculta&&s.humo,"la guía se aparta y se ve la entrada a la batalla");
 ok(await paso(p,"castillo es tuyo",30000),"CLAUDIA vuelve al terminar la entrada");await p.waitForTimeout(800);
 s=await est(p);ok(s.iniciada&&s.pausa&&/espera mientras hablo/.test(s.texto)&&s.titulo==="El castillo es tuyo, Arturo","partida iniciada, en pausa, y despedida con su nombre: "+s.titulo);await foto(p,n+"_fin");
 const r1=await p.evaluate(()=>clockMs.w+clockMs.b);await p.waitForTimeout(1500);ok(await p.evaluate(()=>clockMs.w+clockMs.b)===r1,"el reloj no corre mientras habla");
 await p.click("#tuto-sigue");await p.waitForTimeout(900);s=await est(p);
 ok(!s.activa&&s.iniciada&&!s.pausa,"al terminar, la batalla sigue");
 ok(s.tema==="agua"&&s.variante==="capablanca"&&s.maq&&s.reloj&&await p.evaluate(()=>localStorage.getItem("tablero-encantado.nombre.v1")==="Arturo"),"lo elegido y el nombre se quedan");
 ok(await p.evaluate(()=>!document.body.classList.contains("tuto-vivo")&&!!localStorage.getItem("tablero-encantado.tutorial-bienvenida.v1")),"el modo interactivo se retira del todo");
 ok(!o.errs.length,"sin errores "+o.errs.slice(0,3));await o.ctx.close();
}

for(const [n,vp] of VPS){ if(process.env.LIBRE!==n && !(!process.env.LIBRE&&!SOLO)) continue;
 console.log("— tablero libre · "+n);
 const o=await abrir(vp,"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");await alNombre(p);
 const comprueba=async(nombre)=>{await p.waitForTimeout(700);/* La Legión: segundo ajuste cuando el Consilium termina de plegarse */const s=await est(p),f=await fugas(p);ok(!f.length,nombre+": nada fuera de lo iluminado responde"+(f.length?" → "+f.slice(0,6).join(", "):""));
  ok(s.card.t>=0&&s.card.b<=s.vh&&s.card.l>=0&&s.card.r<=s.vw,nombre+": la tarjeta cabe "+JSON.stringify(s.card));ok(s.foco.b-s.foco.t>=s.vh-24||(s.foco.t>=-9&&s.foco.b<=s.vh+9),nombre+": lo iluminado se ve entero "+JSON.stringify(s.foco));ok(tapado(s)<4,nombre+": la tarjeta no tapa lo iluminado ("+Math.round(tapado(s))+")");await foto(p,"libre_"+n+"_"+nombre);};
 const sig=async re=>{await p.click("#tuto-sigue");return await paso(p,re)};
 await sig("^3 ·");await sig("^4 ·");await p.click("#tuto-cap");ok(await paso(p,"^9 ·"),"paso 9");
 ok(await tocar(o,"#mode-free"),"elige tablero libre");
 ok(await sig("^10 ·"),"paso 10: campo de batalla");ok((await est(p)).modo==="free","sigue en tablero libre");
 ok(await sig("^11 · Convoca"),"paso 11: La Legión, no el adversario");await comprueba("l9");
 ok(await tocar(o,'#palette button[data-val="wq"]'),"toma la dama");let s=await est(p);ok(/Pieza en la mano/.test(s.texto),"respuesta: "+s.texto);
 ok(await tocar(o,'#palette button[data-val="wn"]'),"cambia al caballo");ok(await p.evaluate(()=>brush==="wn"),"caballo en la mano");
 ok(await sig("^12 · Despliega"),"paso 12: el campo");await comprueba("l10");
 const casilla=await p.evaluate(()=>{const r=document.getElementById("board").getBoundingClientRect();return {x:r.left+r.width*(3.5/8),y:r.top+r.height*(4.5/8)}});
 const antes=await p.evaluate(()=>toFEN(liveState()));
 if(o.tactil) await p.touchscreen.tap(casilla.x,casilla.y); else await p.mouse.click(casilla.x,casilla.y); await p.waitForTimeout(1200);
 const despues=await p.evaluate(()=>toFEN(liveState()));s=await est(p);
 ok(despues!==antes&&/3N4/.test(despues)&&/se forja una posición/.test(s.texto)&&/^12 ·/.test(s.titulo),"coloca el caballo con un toque y CLAUDIA responde: "+despues.split(" ")[0]);await comprueba("l10b");
 ok(await sig("^13 · De la mesa"),"paso 13");await comprueba("l11");
 ok(await tocar(o,"#free-turn"),"cambia el turno");s=await est(p);ok(/mueven las negras/.test(s.texto),"turno: "+s.texto);
 await tocar(o,"#free-turn");
 ok(await sig("castillo es tuyo"),"despedida");s=await est(p);ok(s.modo==="free"&&/mesa de estudio queda/.test(s.texto)&&!s.iniciada,"despedida de estudio");await foto(p,"libre_"+n+"_fin");
 await p.click("#tuto-sigue");await p.waitForTimeout(800);ok(await p.evaluate(()=>!window.tutorialActive()&&brush===null&&currentMode==="free"&&/3N4/.test(toFEN(liveState()))),"el montaje se queda y ninguna pieza queda en la mano");
 ok(!o.errs.length,"sin errores "+o.errs.slice(0,3));await o.ctx.close();
 /* de la mesa a la batalla: «Jugar desde esta posición» continúa por rival, reloj e Iniciar */
 const q=await abrir(vp,"?umbral=1");const g=q.page;await entrar(g);await g.waitForTimeout(1500);await g.click("#um-explorar");await alNombre(g);
 const sg=async re=>{await g.click("#tuto-sigue");return await paso(g,re)};await sg("^3 ·");await sg("^4 ·");await g.click("#tuto-cap");await paso(g,"^9 ·");await tocar(q,"#mode-free");await sg("^10 ·");await sg("^11 ·");await sg("^12 ·");await sg("^13 ·");
 ok(await tocar(q,"#free-play")&&await paso(g,"^11 · Elige a tu adversario"),"«Jugar desde esta posición» sigue con el adversario");
 ok(await tocar(q,"#rival-humano")&&await sg("^12 · Mide")&&await sg("^13 · Que comience")&&await tocar(q,"#match-start")&&await paso(g,"castillo es tuyo",30000),"y llega hasta la batalla");
 ok((await est(g)).iniciada&&!q.errs.length,"batalla iniciada sin errores "+q.errs.slice(0,3));await q.ctx.close();}
for(const [n,vp] of VPS){ if(process.env.ATRAS!==n && !(!process.env.ATRAS&&!SOLO)) continue;
 console.log("— retroceder · "+n);
 const o=await abrir(vp,"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");await paso(p,"^1 ·");
 const sig=async re=>{await p.click("#tuto-sigue");return await paso(p,re)};
 const atras=async re=>await tocar(o,"#tuto-atras")&&await paso(p,re);
 const comprueba=async(nombre)=>{await p.waitForTimeout(700);const s=await est(p),f=await fugas(p);ok(!f.length,nombre+": nada fuera de lo iluminado responde"+(f.length?" → "+f.slice(0,6).join(", "):""));
  ok(s.card.t>=0&&s.card.b<=s.vh&&s.card.l>=0&&s.card.r<=s.vw,nombre+": la tarjeta cabe "+JSON.stringify(s.card));
  ok(s.foco.b-s.foco.t>=s.vh-24||(s.foco.t>=-9&&s.foco.b<=s.vh+9),nombre+": lo iluminado se ve entero "+JSON.stringify(s.foco));ok(tapado(s)<4,nombre+": la tarjeta no tapa lo iluminado ("+Math.round(tapado(s))+")");
  ok(await p.evaluate(()=>["tuto-saltar","tuto-atras","tuto-sigue"].map(i=>document.getElementById(i)).filter(b=>!b.hidden).every(b=>{const r=b.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.height>=36&&b.scrollWidth<=b.clientWidth+1&&(h===b||b.contains(h))})),nombre+": los botones se leen y se pueden tocar");await foto(p,"atras_"+n+"_"+nombre);};
 const pres=id=>p.evaluate(id=>document.getElementById(id).getAttribute("aria-pressed")==="true",id);
 ok(!(await est(p)).atras,"paso 1 sin «Anterior»");await sig("^2 ·");ok((await est(p)).atras,"el paso 2 ya tiene «Anterior»");await p.fill("#owner-name","Arturo");
 await sig("^3 ·");ok((await est(p)).atras,"desde el paso 2 aparece «Anterior»");await comprueba("a2");await tocar(o,"#theme-agua");
 await sig("^4 ·");await comprueba("a3");const r0=await pres("relieve-toggle");await tocar(o,"#relieve-toggle");
 ok(await atras("^3 ·"),"regresa del 3 al 2");ok((await est(p)).tema==="agua","el elemento elegido sigue");ok(await tocar(o,"#theme-fuego")&&(await est(p)).tema==="fuego","y se puede cambiar");
 ok(await atras("^2 ·"),"regresa al 1");let s=await est(p);ok(s.atras&&/Te conozco como Arturo/.test(s.texto)&&await p.evaluate(()=>document.getElementById("owner-name").value==="Arturo"),"el nombre sigue: "+s.texto);await comprueba("a1");
 ok(await tocar(o,"#av-open")&&await tocar(o,"#av-x"),"el avatar vuelve a abrirse");await p.waitForTimeout(500);
 await sig("^3 ·");await sig("^4 ·");ok(await pres("relieve-toggle")!==r0,"el relieve elegido sigue al volver");
 await sig("^5 ·");await sig("^6 ·");ok(await atras("^5 ·"),"del 5 al 4");ok(await p.evaluate(()=>!document.getElementById("aj-mas").open),"«Más ajustes» se cierra al salir");ok(await sig("^6 ·")&&await p.evaluate(()=>document.getElementById("aj-mas").open),"y se vuelve a abrir");
 await p.click("#tuto-cap");await paso(p,"^9 ·");await comprueba("a7");await tocar(o,"#mode-free");
 await sig("^10 ·");ok(await atras("^9 ·"),"del 8 al 7");ok((await est(p)).modo==="free","al regresar se respeta «Tablero libre»");
 ok(await atras("^8 ·"),"del Consilium se regresa a La Armería");await comprueba("a7");ok(await sig("^9 ·")&&(await est(p)).modo==="free","y al volver sigue en tablero libre");
 await sig("^10 ·");await tocar(o,"#var-pick");ok(await atras("^9 ·")&&!(await est(p)).lista,"con la lista abierta también se retrocede, y se recoge");
 await sig("^10 ·");await sig("^11 · Convoca");ok(await atras("^10 ·"),"estudio: del 9 al 8");await sig("^11 ·");await tocar(o,'#palette button[data-val="wn"]');await sig("^12 ·");
 ok(await atras("^11 · Convoca"),"del campo a La Legión");await comprueba("l9atras");await sig("^12 ·");await sig("^13 ·");ok(await atras("^12 · Despliega"),"del 11 al 10");await sig("^13 ·");
 await sig("castillo es tuyo");ok((await est(p)).atras,"en la despedida de estudio se puede regresar");ok(await atras("^13 · De la mesa"),"y regresa al último paso de estudio");
 ok(await tocar(o,"#free-play")&&await paso(p,"^11 · Elige a tu adversario"),"pasa a la batalla");ok(await atras("^10 ·"),"de adversario regresa al campo de batalla");ok(await atras("^9 ·"),"y a la elección de modo");
 ok((await est(p)).modo==="play"&&await pres("mode-play"),"marcada la partida");await sig("^10 ·");await sig("^11 · Elige a");await tocar(o,"#rival-humano");await sig("^12 ·");await tocar(o,"#clock-toggle");
 ok(await atras("^11 ·")&&!(await est(p)).maq&&await pres("rival-humano"),"el rival elegido sigue");await comprueba("p9atras");ok(await sig("^12 ·")&&(await est(p)).reloj,"el reloj elegido sigue");
 await sig("^13 ·");ok(await atras("^12 ·")&&await tocar(o,"#clock-off")&&!(await est(p)).reloj,"antes de iniciar se puede cambiar el reloj");await sig("^13 ·");
 await sig("castillo es tuyo");ok((await est(p)).atras,"sin iniciar, la despedida permite regresar");ok(await atras("^13 · Que comience"),"regresa a «Iniciar»");
 ok(await tocar(o,"#match-start")&&await paso(p,"castillo es tuyo",30000),"inicia la batalla");await p.waitForTimeout(800);s=await est(p);ok(!s.atras&&s.iniciada,"con la batalla iniciada ya no hay «Anterior»");
 await p.keyboard.press("ArrowLeft");await p.waitForTimeout(900);ok(/castillo es tuyo/.test((await est(p)).titulo),"ni con la flecha del teclado");
 ok(!o.errs.length,"sin errores "+o.errs.slice(0,3));await o.ctx.close();}
if(SOLO&&SOLO!=="ninguna"){await b.close();srv.close();console.log(fallos?"FALLOS: "+fallos:"TODO OK");process.exit(fallos?1:0);}
console.log("— solo con «Siguiente», sin tocar nada");
{const o=await abrir({width:412,height:800},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");
 for(const re of ["^1 ·","^2 ·","^3 ·","^4 ·","^5 ·","^6 ·","^7 ·","^8 ·","^9 ·","^10 ·","^11 ·","^12 ·","^13 ·","castillo es tuyo"]){ok(await paso(p,re),"llega a "+re);if(re==="^11 ·")ok(/adversario/.test((await est(p)).titulo),"sin tocar nada se recorre el camino de batalla");if(re!=="castillo es tuyo")await p.click("#tuto-sigue");}
 const s=await est(p);ok(!s.iniciada&&s.modo==="play"&&/pulsa «Iniciar»/.test(s.texto)&&s.titulo==="El castillo es tuyo","sin iniciar ni nombre, lo dice así");await p.click("#tuto-sigue");await p.waitForTimeout(500);ok(!(await est(p)).activa,"se cierra");ok(!o.errs.length,"sin errores "+o.errs);await o.ctx.close();}
console.log("— saltar y teclado");
{const o=await abrir({width:1366,height:657},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");await alNombre(p);
 await p.focus("#owner-name");await p.keyboard.type("Ana Ruiz");await p.keyboard.press("Enter");ok(await paso(p,"^3 ·")&&/^Ana Ruiz, /.test((await est(p)).texto),"«Intro» tras el nombre avanza");
 const vistos=[];for(let k=0;k<12;k++){await p.keyboard.press("Tab");vistos.push(await p.evaluate(()=>document.activeElement.id));}
 ok(vistos.every(v=>/^(theme-|tuto-)/.test(v))&&vistos.some(v=>/^theme-/.test(v)),"el tabulador recorre solo lo iluminado y la tarjeta");
 await p.focus("#theme-metal");await p.keyboard.press("Enter");await p.waitForTimeout(500);ok((await est(p)).tema==="metal","con teclado también se elige");
 await p.click("#tuto-saltar");await p.waitForTimeout(600);let s=await est(p);ok(!s.activa&&s.tema==="metal","«Saltar» cierra y conserva lo elegido");
 await p.click("#theme-tierra").catch(()=>{});await p.waitForTimeout(300);ok((await est(p)).tema==="tierra","tras saltar todo responde");ok(!o.errs.length,"sin errores "+o.errs);await o.ctx.close();}
console.log("— cada variante llega hasta la batalla (Solitario, sin reloj)");
for(const v of ["clasica","maharaja","amazonas","shatranj","seirawan","crazyhouse","atomic","dark"]){
 const o=await abrir({width:412,height:800},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1200);await p.click("#um-explorar");await alNombre(p);
 const sig=async re=>{await p.click("#tuto-sigue");return await paso(p,re)};await sig("^3 ·");await sig("^4 ·");await p.click("#tuto-cap");ok(await paso(p,"^9 ·"),v+": «Ir al Consilium» lleva al paso 7");await sig("^10 ·");let bien=await tocar(o,"#var-pick");await p.waitForTimeout(900);bien=bien&&await tocar(o,"#variant-"+v);
 bien=bien&&await sig("^11 ·")&&await tocar(o,"#rival-humano")&&await sig("^12 ·")&&await tocar(o,"#clock-off")&&await sig("^13 ·")&&await tocar(o,"#match-start")&&await paso(p,"castillo es tuyo",30000);
 const s=await est(p);ok(bien&&s.iniciada&&!o.errs.length,v+": recorrido completo "+(o.errs[0]||"")+(bien?"":" (en «"+s.titulo+"»)"));await o.ctx.close();}
console.log("— no interrumpe una batalla y las guías actuales siguen igual");
{const o=await abrir({width:412,height:800},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1500);await p.click("#um-jugar");await p.waitForTimeout(900);await p.click("#um-explorar");await p.waitForTimeout(2500);
 ok(!(await est(p)).activa,"tras «Enfrentarme», abrir las puertas no lanza el recorrido");
 await p.evaluate(()=>window.tutorialStart("inicio"));await p.waitForTimeout(900);let s=await est(p);
 const g=await p.evaluate(()=>{const m=document.querySelector("#tuto .tuto-muro"),bq=document.querySelector("#tuto .tuto-bloqueo");return [getComputedStyle(m).display,getComputedStyle(bq).display,document.getElementById("tuto").getAttribute("aria-modal")]});
 ok(s.activa&&!s.vivo&&g[0]==="none"&&g[1]!=="none"&&g[2]==="true","la guía de inicio sigue bloqueando como antes "+g);ok(!o.errs.length,"sin errores "+o.errs);await o.ctx.close();}
console.log("— las guías anteriores también se leen en Aire (y el modo ligero)");
for(const [tm,lite] of [["aire",false],["aire",true],["tierra",true]]){const o=await abrir({width:412,height:800},"?umbral=1");const p=o.page;await entrar(p);await p.waitForTimeout(1200);await p.click("#um-ya");await p.waitForTimeout(800);
 await p.evaluate(([tm,lite])=>{document.getElementById("theme-"+tm).click();if(lite)document.documentElement.classList.add("lite");window.tutorialStart("inicio")},[tm,lite]);await p.waitForTimeout(1500);const c=await contraste(p);ok(c.peor>=4.5,tm+(lite?" + ligero":"")+": guía de inicio legible ("+c.peor+" en "+c.quien+")");await foto(p,"guia_"+tm+(lite?"_lite":""));await o.ctx.close();}
console.log("— inglés");
{const ctx=await b.newContext({viewport:{width:412,height:800}});await ctx.addInitScript('localStorage.setItem("tablero-encantado.idioma.v1","en");');
 const p=await ctx.newPage();await p.route(/^(?!http:\/\/127\.0\.0\.1).*/,r=>r.abort());await p.goto(base+"?umbral=1",{waitUntil:"load"});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const b=document.querySelector('#intro .lang-seg [data-lang="en"]');if(b)b.click()});await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");await p.waitForTimeout(2200);
 const lee=()=>p.evaluate(()=>document.getElementById("tuto-tarjeta").innerText.replace(/\n/g," | "));
 let t=await lee();ok(/Choose your language/.test(t)&&/Spanish or English/.test(t),"idioma en inglés: "+t);
 await p.click("#tuto-sigue");await p.waitForTimeout(1500);t=await lee();ok(/Your name and your face/.test(t)&&/what I should call you/.test(t),"nombre y rostro en inglés: "+t);
 await p.fill("#owner-name","Arturo");await p.waitForTimeout(500);t=await lee();ok(/So I shall call you: Arturo\./.test(t),"respuesta en inglés: "+t);
 const restos=[];for(let k=0;k<12;k++){await p.click("#tuto-sigue");await p.waitForTimeout(1500);if(k===0){await p.click("#theme-fuego");await p.waitForTimeout(500);}restos.push(await lee());}
 ok(restos.every(x=>!/[áéíóúñ¿¡«»]|Siguiente|Saltar|\{n\}/.test(x))&&/Arturo, all is ready/.test(restos[10])&&/The castle is yours, Arturo/.test(restos[11]),"todo traducido: "+(restos.filter(x=>/[áéíóúñ¿¡«»]|Siguiente|Saltar|\{n\}/.test(x)).join(" || ")||[restos[10],restos[11]].join(" || ")));
 /* camino de tablero libre en inglés */
 await p.goto(base+"?umbral=1",{waitUntil:"load"});await p.waitForTimeout(1500);await p.evaluate(()=>{const b=document.querySelector('#intro .lang-seg [data-lang="en"]');if(b)b.click()});await entrar(p);await p.waitForTimeout(1500);await p.click("#um-explorar");await p.waitForTimeout(2200);
 for(let k=0;k<8;k++){await p.click("#tuto-sigue");await p.waitForTimeout(1300);}
 await p.click("#mode-free");await p.waitForTimeout(700);const libre=[await lee()];
 await p.click("#tuto-sigue");await p.waitForTimeout(1500);await p.click("#tuto-sigue");await p.waitForTimeout(2200);libre.push(await lee());await p.click('#palette button[data-val="wq"]');await p.waitForTimeout(700);libre.push(await lee());
 await p.click("#tuto-sigue");await p.waitForTimeout(2000);libre.push(await lee());await p.click("#tuto-sigue");await p.waitForTimeout(2000);libre.push(await lee());await p.click("#free-turn");await p.waitForTimeout(700);libre.push(await lee());await p.click("#tuto-sigue");await p.waitForTimeout(1500);libre.push(await lee());
 ok(libre.every(x=>!/[áéíóúñ¿¡«»]|Siguiente|Saltar|Terminar|\{n\}/.test(x))&&/Summon your legion/.test(libre[1])&&/study table/.test(libre[6]),"tablero libre traducido: "+libre.join(" || "));await ctx.close();}
await b.close();srv.close();console.log(fallos?"FALLOS: "+fallos:"TODO OK");process.exit(fallos?1:0)})();
