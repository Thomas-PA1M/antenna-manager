import { WebSocketServer } from "ws"; import { spawn } from "node:child_process"; import { writeFileSync } from "node:fs";
import { log } from "./fakeflex.mjs";
const F=[{functie:"freq",slice:"A"},{functie:"freq",slice:"B"},{functie:"tx",slice:"A"},{functie:"tx",slice:"B"},{functie:"actief",slice:"B"},{functie:"mute",slice:"B"},{functie:"diversity",slice:"A"},{functie:"mode",slice:"A",mode:"CW"},{functie:"mode",slice:"A",mode:"USB"},{functie:"freq",slice:"C"}];
const wss=new WebSocketServer({port:28197}); const img={};
wss.on("connection",s=>{ s.on("message",d=>{const m=JSON.parse(d);
  if(m.event==="registerPlugin"){ s.send(JSON.stringify({event:"didReceiveGlobalSettings",payload:{settings:{flex:"127.0.0.1",adres:"127.0.0.1:1"}}}));
    F.forEach((f,i)=>s.send(JSON.stringify({event:"willAppear",action:"com.pa1m.station.flex",context:"f"+i,payload:{settings:f}})));
    setTimeout(()=>{writeFileSync("f1.json",JSON.stringify(img)); ["f3","f4","f5","f8"].forEach(c=>s.send(JSON.stringify({event:"keyDown",context:c})));},1500);
    setTimeout(()=>{writeFileSync("f2.json",JSON.stringify(img)); console.log(log.join("\n")); process.exit(0)},3000);}
  if(m.event==="setImage") img[m.context]=m.payload.image; });});
spawn("node",["com.pa1m.station.sdPlugin/bin/plugin.js","-port","28197","-pluginUUID","P","-registerEvent","registerPlugin","-info","{}"],{stdio:"inherit"});
