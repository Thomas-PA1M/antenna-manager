import { WebSocketServer } from "ws"; import { spawn } from "node:child_process"; import { writeFileSync } from "node:fs";
import { log } from "./fakeflex.mjs";
const F=[{functie:"afstemmen",slice:"A",khz:"1008",mode:"AM",naam:"Radio 1008"},{functie:"afstemmen",slice:"A",khz:"1395",mode:"AM",naam:"Big L"},{functie:"afstemmen",slice:"B",khz:"14025",mode:""},{functie:"afstemmen",slice:"A",khz:""},{functie:"freq",slice:"A"}];
const wss=new WebSocketServer({port:28199}); const img={};
wss.on("connection",s=>{ s.on("message",d=>{const m=JSON.parse(d);
  if(m.event==="registerPlugin"){ s.send(JSON.stringify({event:"didReceiveGlobalSettings",payload:{settings:{flex:"127.0.0.1",adres:"127.0.0.1:1"}}}));
    F.forEach((f,i)=>s.send(JSON.stringify({event:"willAppear",action:"com.pa1m.station.flex",context:"f"+i,payload:{settings:f}})));
    setTimeout(()=>{s.send(JSON.stringify({event:"keyDown",context:"f1"}))},1200);
    setTimeout(()=>{writeFileSync("f4.json",JSON.stringify(img)); console.log(log.slice(-4).join("\n")); process.exit(0)},2400);}
  if(m.event==="setImage") img[m.context]=m.payload.image; if(m.event==="showAlert") console.log("alert",m.context); });});
spawn("node",["com.pa1m.station.sdPlugin/bin/plugin.js","-port","28199","-pluginUUID","P","-registerEvent","registerPlugin","-info","{}"],{stdio:"inherit"});
