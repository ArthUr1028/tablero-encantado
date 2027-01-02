// Ficha de Regin en El Sanctuarium, reglas y despojos que el Vé deshace
const http=require("http"),fs=require("fs"),path=require("path");const {chromium}=require("/opt/node-tools/node_modules/playwright-core");
const R=path.join(__dirname,"..");
const srv=http.createServer((q,r)=>{const f=path.join(R,q.url.split("?")[0]);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}r.writeHead(200,{"Content-Type":f.endsWith(".js")?"text/javascript":"text/html"});fs.createReadStream(f).pipe(r);});
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),err=[];
const p=await b.newPage({viewport:{width:390,height:844}});p.on("pageerror",e=>err.push(String(e)));await p.route(/^(?!http:\/\/127\.0\.0\.1).*/,r=>r.abort());
await p.goto("http://127.0.0.1:"+srv.address().port+"/index.html?intro=0");await p.waitForTimeout(2500);
const f=await p.evaluate(()=>{["intro","umbral"].forEach(i=>{const e=document.getElementById(i);if(e)e.remove();});const m=HOF.masters.find(m=>m.id==="regin");hofRenderMaster("regin");return {sec:m.secciones.length,img:!!hofBodyEl.querySelector(".hof-fig img"),reglas:VARIANT_INFO.regin.rules.length};});
// despojos: se reparten capturas alrededor del Vé hasta que algún trozo caiga en él
const d=await p.evaluate(()=>{let enVe=0,total=0;for(let i=0;i<60;i++) for(const to of [[4,4],[4,3],[5,4],[3,5]]) rubbleFrags({from:[to[0]+1,to[1]],to,capture:"bp"},i,9).forEach(x=>{total++;if(x.r===4&&x.c===4)enVe++;});return {enVe,total};});
console.log("ficha",JSON.stringify(f),"trozos que caerían en el Vé",JSON.stringify(d));
const ok=f.img&&f.sec===8&&d.enVe>0&&!err.length;console.log("errores",err.slice(0,3));console.log(ok?"Todo bien":"FALLA");process.exitCode=ok?0:1;await b.close();srv.close();})();
