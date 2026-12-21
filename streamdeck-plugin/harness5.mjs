import { WebSocketServer } from "ws"; import { spawn } from "node:child_process"; import { writeFileSync } from "node:fs";
import { log } from "./fakeflex2.mjs";
const F=[["nb","A"],["nr","A"],["anf","A"],["apf","B"],["wnb","A"],["squelch","A"],["agc","A",{agc:"slow"}],["agc","A",{agc:"fast"}],
 ["rit","B"],["xit","B"],["ritwis","B"],["lock","B"],["profiel","",{ptype:"global",profiel:"AM"}],["profiel","",{ptype:"global",profiel:"Contest CW"}],["profiel","",{ptype:"tx",profiel:"SSB"}],["profiel","",{ptype:"global",profiel:"Bestaat niet"}],
 ["mon",""],["proc",""],["vox",""],["breakin",""],["pgxl",""],["afstemmen","A",{khz:"1224",mode:"AM",naam:"Buitenpost"}]];
const wss=new WebSocketServer({port:28200}); const img={}; const ctx=i=>"f"+i;
wss.on("connection",s=>{ s.on("message",d=>{const m=JSON.parse(d);
  if(m.event==="registerPlugin"){ s.send(JSON.stringify({event:"didReceiveGlobalSettings",payload:{settings:{flex:"127.0.0.1",adres:"127.0.0.1:1"}}}));
    F.forEach(([f,sl,x],i)=>s.send(JSON.stringify({event:"willAppear",action:"com.pa1m.station.flex",context:ctx(i),payload:{settings:Object.assign({functie:f,slice:sl||"A"},x||{})}})));
    setTimeout(()=>{writeFileSync("h5a.json",JSON.stringify(img)); [0,6,10,11,12,16,20].forEach(i=>s.send(JSON.stringify({event:"keyDown",context:ctx(i)})));
      s.send(JSON.stringify({event:"propertyInspectorDidAppear",action:"com.pa1m.station.flex",context:ctx(12)}));},1200);
    setTimeout(()=>{writeFileSync("h5b.json",JSON.stringify(img)); console.log(log.filter(l=>!/info|sub /.test(l)).join("\n")); process.exit(0)},2600);}
  if(m.event==="setImage") img[m.context]=m.payload.image; if(m.event==="sendToPropertyInspector") console.log("PI:",JSON.stringify(m.payload)); if(m.event==="showAlert") console.log("ALERT",m.context);});});
spawn("node",["com.pa1m.station.sdPlugin/bin/plugin.js","-port","28200","-pluginUUID","P","-registerEvent","registerPlugin","-info","{}"],{stdio:"inherit"});
