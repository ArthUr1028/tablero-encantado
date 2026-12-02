/* 2.427 · Cuentas: recuperar contraseña, nombre al crear cuenta, avisos sin tecnicismos y bienvenida del invitado.
   El servidor es SIMULADO: ninguna petición sale a Supabase; no se crean cuentas ni se mandan correos. */
const http=require("http"),fs=require("fs"),path=require("path");
let chromium;try{({chromium}=require("playwright-core"))}catch(e){({chromium}=require("/opt/node-tools/node_modules/playwright-core"))}
const RAIZ=path.join(__dirname,"..");
const srv=http.createServer((req,res)=>{const u=req.url.split("?")[0];const f=path.join(RAIZ,u==="/"?"index.html":u);if(!fs.existsSync(f)){res.writeHead(404);return res.end()}
 const t=f.endsWith(".js")?"application/javascript":f.endsWith(".html")?"text/html; charset=utf-8":"application/octet-stream";res.writeHead(200,{"Content-Type":t});fs.createReadStream(f).pipe(res)});
let fallos=0;const ok=(c,m)=>{console.log((c?"  ok   ":"  FALLA ")+m);if(!c)fallos++};
const SHOTS=process.env.CUENTAS_SHOTS||"";
const b64=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const JWT=b64({alg:"HS256",typ:"JWT"})+"."+b64({sub:"u-1",email:"nuevo@ejemplo.test",role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})+".firma";
(async()=>{await new Promise(r=>srv.listen(0,r));const base="http://127.0.0.1:"+srv.address().port+"/index.html";
const b=await chromium.launch();
async function abrir({query="?umbral=1",hash="",vp={width:412,height:800},previo=null,usuario={},perfil={id:"u-1",username:"nuevo",display_name:"nuevo"},responde={}}={}){
 const ctx=await b.newContext({viewport:vp,hasTouch:vp.width<500,isMobile:vp.width<500});
 if(previo) await ctx.addInitScript(previo);
 const page=await ctx.newPage();const errs=[],pedidos=[];page.on("pageerror",e=>errs.push(String(e)));page.on("dialog",d=>d.accept());
 await page.route(/^(?!http:\/\/127\.0\.0\.1).*/,async r=>{const q=r.request(),u=new URL(q.url());
  if(!u.hostname.endsWith("supabase.co")) return r.abort();
  const m=q.method(),cors={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"};
  if(m==="OPTIONS") return r.fulfill({status:200,headers:cors});
  let cuerpo=null;try{cuerpo=q.postDataJSON()}catch(e){}
  pedidos.push({m,ruta:u.pathname,busca:u.search,cuerpo});
  const j=(o,s=200)=>r.fulfill({status:s,headers:cors,contentType:"application/json",body:JSON.stringify(o)});
  const clave=m+" "+u.pathname;if(responde[clave]) return j(responde[clave][1],responde[clave][0]);
  const yo=Object.assign({id:"u-1",aud:"authenticated",email:"nuevo@ejemplo.test",user_metadata:{}},usuario);
  if(u.pathname==="/auth/v1/user"){ if(m==="PUT"&&cuerpo&&cuerpo.data) Object.assign(usuario.user_metadata||{},cuerpo.data); return j(yo) }
  if(u.pathname==="/auth/v1/recover") return j({});
  if(u.pathname==="/auth/v1/signup") return j(yo);
  if(u.pathname==="/rest/v1/profiles") return m==="PATCH"?r.fulfill({status:204,headers:cors}):j(perfil);
  return j([]);});
 await page.goto(base+query+hash,{waitUntil:"load"});await page.waitForTimeout(1800);return {page,errs,ctx,pedidos};}
async function entrar(p){await p.mouse.click(30,200);await p.waitForTimeout(800);await p.mouse.click(30,200);
 await p.waitForSelector("#intro-entrar",{state:"visible",timeout:20000});await p.waitForTimeout(500);await p.click("#intro-entrar",{force:true});await p.waitForTimeout(2200);}
const texto=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);return e?e.textContent.trim():null},s);
const foto=async(p,n)=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:path.join(SHOTS,n+".png")})}};
const armeria=async p=>{await p.evaluate(()=>{const i=document.getElementById("intro");if(i)i.remove();document.documentElement.classList.remove("intro-abierta");expandPanelExclusive(document.getElementById("panel-ajustes"));document.getElementById("aj-cuenta").scrollIntoView()});await p.waitForTimeout(700)};

console.log("— invitado");
for(const [n,vp] of [["celular",{width:412,height:800}],["celular_chico",{width:360,height:640}],["laptop",{width:1366,height:657}]]){
 const {page,errs,ctx,pedidos}=await abrir({query:"?umbral=1&invite=abc123",vp});await entrar(page);await page.waitForTimeout(1500);
 ok(/abrió las puertas/.test(await texto(page,"#umbral .um-texto")||""),n+": bienvenida propia del invitado");
 ok(await page.isVisible("#um-puertas")&&!(await page.$("#um-jugar")),n+": camino principal «Cruzar las puertas»");
 ok(!/invite=/.test(page.url()),n+": el código no queda en la dirección");
 await foto(page,n+"_invitado");
 await page.click("#um-puertas");await page.waitForTimeout(1500);
 const r=await page.evaluate(()=>{const v=id=>{const b=document.getElementById(id).getBoundingClientRect();return b.height>0&&b.top>=0&&b.bottom<=innerHeight};
  return {u:!!document.getElementById("umbral"),a:!document.getElementById("panel-ajustes").classList.contains("collapsed"),email:v("account-email"),crear:v("account-signup"),guia:!document.getElementById("tuto").hidden}});
 ok(!r.u&&r.a&&!r.guia,n+": llega a La Armería sin otra guía encima");
 ok(r.email&&r.crear,n+": correo y «Crear cuenta» a la vista "+JSON.stringify(r));
 ok(/quien te invitó apruebe/.test(await texto(page,"#account-note")),n+": el aviso dice que falta la aprobación");
 await foto(page,n+"_cuenta");
 await page.evaluate(()=>{const o=document.getElementById("owner-name");o.value="Morgana";o.dispatchEvent(new Event("input"))});
 await page.fill("#account-email","nuevo@ejemplo.test");await page.fill("#account-password","secreta-de-prueba");
 await page.click("#account-signup");await page.waitForTimeout(900);
 const s=pedidos.find(x=>x.ruta==="/auth/v1/signup");
 ok(s&&s.cuerpo.data&&s.cuerpo.data.nombre_elegido==="Morgana"&&s.cuerpo.data.invite_code==="ABC123",n+": al crear la cuenta viajan nombre e invitación");
 ok(/aprobará tu llegada/.test(await texto(page,"#account-note")),n+": aviso tras crear la cuenta");
 ok(!errs.length,n+": sin errores "+errs.join(" | "));await ctx.close();}

console.log("— quién ve el umbral (como persona real)");
const real="Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});";
for(const [n,query,previo,esperado] of [
 ["ya lo había visto y abre un enlace de invitación","?invite=ABC123",real+"localStorage.setItem('tablero-encantado.umbral.v1','1');",true],
 ["ya lo había visto, sin invitación","",real+"localStorage.setItem('tablero-encantado.umbral.v1','1');",false],
 ["con sesión guardada y enlace de invitación","?invite=ABC123",real+"localStorage.setItem('sb-x-auth-token','{}');",false],
 ["visitante nuevo","",real,true]]){
 const {page,ctx}=await abrir({query,previo});
 ok(await page.evaluate(()=>window.umbralDebe())===esperado,n+" → "+(esperado?"sí":"no"));await ctx.close();}

console.log("— la guía suelta de La Armería no se encima tras el umbral");
for(const [n,query] of [["invitado","?invite=ABC123"],["visitante nuevo",""]]){
 const {page,ctx}=await abrir({query,previo:real});await entrar(page);await page.waitForTimeout(1200);
 await page.click(query?"#um-puertas":"#um-explorar");await page.waitForTimeout(1500);
 if(!query){await page.click("#tuto-saltar");await page.waitForTimeout(500)}
 if(process.env.SIN_ARREGLO)await page.evaluate(()=>localStorage.removeItem("tablero-encantado.tutorial-armeria.v1"));await page.evaluate(()=>{const h=document.querySelector("#panel-ajustes > h2");h.click();h.click()});await page.waitForTimeout(3500);
 ok(await page.evaluate(()=>document.getElementById("tuto").hidden||!window.tutorialActive()),n+": tocar La Armería no abre la guía vieja");await ctx.close();}

console.log("— olvidé mi contraseña y avisos");
{const {page,errs,ctx,pedidos}=await abrir({query:"",responde:{"POST /auth/v1/token":[400,{error:"invalid_grant",error_description:"Invalid login credentials",msg:"Invalid login credentials"}]}});
 await armeria(page);
 await page.click("#account-forgot");await page.waitForTimeout(300);
 ok(/Escribe tu correo/.test(await texto(page,"#account-note"))&&!pedidos.some(x=>x.ruta==="/auth/v1/recover"),"sin correo: pide el correo y no envía nada");
 await page.fill("#account-email","nuevo@ejemplo.test");await page.click("#account-forgot");await page.waitForTimeout(900);
 const r=pedidos.find(x=>x.ruta==="/auth/v1/recover");
 ok(r&&r.cuerpo.email==="nuevo@ejemplo.test"&&/redirect_to=/.test(r.busca),"pide el enlace y dice a dónde volver "+(r&&decodeURIComponent(r.busca)));
 ok(/Si ese correo tiene cuenta/.test(await texto(page,"#account-note")),"aviso que no revela si la cuenta existe");
 await foto(page,"olvide");
 await page.fill("#account-password","equivocada");await page.click("#account-signin");await page.waitForTimeout(900);
 ok((await texto(page,"#account-note"))==="El correo o la contraseña no coinciden.","error de acceso en palabras del Tablero: "+await texto(page,"#account-note"));
 const m=await page.evaluate(()=>[motivo({message:"Ese código ya venció."}),motivo({message:"Escribe algo."}),motivo({message:'new row violates row-level security policy for table "x"'}),motivo({message:"TypeError: Failed to fetch"})]);
 ok(m[0]==="Ese código ya venció."&&m[1]==="Escribe algo."&&/Algo no salió bien/.test(m[2])&&/No hay conexión/.test(m[3]),"avisos propios pasan; los técnicos se traducen");
 await page.evaluate(()=>setLang("en"));await page.fill("#account-password","equivocada");await page.click("#account-signin");await page.waitForTimeout(900);
 ok((await texto(page,"#account-note"))==="The email or password don't match."&&(await texto(page,"#account-forgot"))==="Forgot your password?","en inglés");
 ok(!errs.length,"sin errores "+errs.join(" | "));await ctx.close();}

console.log("— volver desde el correo");
for(const [n,vp] of [["celular",{width:412,height:800}],["acostado",{width:870,height:390}],["laptop",{width:1366,height:657}]]){
 const {page,errs,ctx,pedidos}=await abrir({query:"",hash:"#access_token="+JWT+"&refresh_token=r1&expires_in=3600&token_type=bearer&type=recovery",vp});
 ok(await page.isVisible("#clave-ov"),n+": aparece la ventana de contraseña nueva");
 ok(await page.evaluate(()=>{const e=document.getElementById("clave-1").getBoundingClientRect();const x=document.elementFromPoint(e.x+e.width/2,e.y+e.height/2);return !!x&&x.id==="clave-1"}),n+": está por encima de la entrada");
 await foto(page,n+"_clave");
 await page.fill("#clave-1","abc");await page.fill("#clave-2","abc");await page.click("#clave-ok");
 ok(/al menos 6/.test(await texto(page,"#clave-nota")),n+": exige 6 caracteres");
 await page.fill("#clave-1","clave-nueva-1");await page.fill("#clave-2","clave-nueva-2");await page.press("#clave-2","Enter");await page.waitForTimeout(300);
 ok(/no coinciden/.test(await texto(page,"#clave-nota"))&&!pedidos.some(x=>x.m==="PUT"&&x.cuerpo&&x.cuerpo.password),n+": distintas no se guardan");
 await page.fill("#clave-2","clave-nueva-1");await page.press("#clave-2","Enter");await page.waitForTimeout(900);
 ok(pedidos.some(x=>x.m==="PUT"&&x.ruta==="/auth/v1/user"&&x.cuerpo.password==="clave-nueva-1"),n+": envía la contraseña nueva");
 ok((await texto(page,"#clave-t"))==="Contraseña nueva guardada",n+": lo confirma");
 await page.click("#clave-cerrar");ok(!(await page.$("#clave-ov")),n+": se cierra");
 ok(!errs.length,n+": sin errores "+errs.join(" | "));await ctx.close();}
{const {page,errs,ctx}=await abrir({query:"",hash:"#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"});
 ok((await texto(page,"#clave-t"))==="Ese enlace ya no sirve"&&!(await page.isVisible("#clave-1")),"enlace caducado: lo explica");await foto(page,"caducado");
 await page.click("#clave-cerrar");ok(!(await page.$("#clave-ov"))&&!errs.length,"se cierra sin errores");await ctx.close();}

console.log("— el nombre elegido llega a la cuenta");
for(const [n,meta,debe] of [["cuenta nueva con nombre elegido",{nombre_elegido:"Morgana"},true],["cuenta que ya existía",{},false]]){
 const {page,errs,ctx,pedidos}=await abrir({query:"",hash:"#access_token="+JWT+"&refresh_token=r1&expires_in=3600&token_type=bearer&type=signup",usuario:{user_metadata:meta}});
 await page.waitForTimeout(1500);
 const patch=pedidos.filter(x=>x.m==="PATCH"&&x.ruta==="/rest/v1/profiles"&&x.cuerpo&&x.cuerpo.display_name);
 const v=await page.evaluate(()=>document.getElementById("owner-name").value);
 if(debe){ok(patch.length>=1&&patch[0].cuerpo.display_name==="Morgana"&&v==="Morgana",n+": se guarda «Morgana» ("+v+")");
  ok(pedidos.some(x=>x.m==="PUT"&&x.cuerpo&&x.cuerpo.data&&x.cuerpo.data.nombre_elegido===null),n+": se usa una sola vez");}
 else ok(!patch.length&&v==="nuevo",n+": manda el nombre de la cuenta ("+v+")");
 ok(!errs.length,n+": sin errores "+errs.join(" | "));await ctx.close();}
await b.close();srv.close();console.log(fallos?("FALLARON "+fallos):"todo bien");process.exit(fallos?1:0)})();
