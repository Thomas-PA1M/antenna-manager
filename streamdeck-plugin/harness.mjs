import { WebSocketServer } from "ws";
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
const L=[["/R1/band","/R1/1","/R1/2","/R1/3","/R1/4","/R1/5","/R1/6","/R1/7"],["/R2/band","/R2/1","/R2/2","/R2/3","/R2/4","/R2/5","/R2/6","/R2/7"],["/R1/0","/R1/rx","/R1/8","/R1/9","/R2/0","/R2/rx","/R2/8","/R2/9"],["/profiel/winter","/profiel/summer","/profiel/contest","/auto","/punt","","",""]];
const wss=new WebSocketServer({port:28196}); const img={}; let n=0;
wss.on("connection",s=>{
  s.on("message",d=>{const m=JSON.parse(d);
    if(m.event==="registerPlugin"){ s.send(JSON.stringify({event:"didReceiveGlobalSettings",payload:{settings:{adres:"127.0.0.1:1880"}}}));
      L.forEach((r,y)=>r.forEach((p,x)=>{ if(!p) return; s.send(JSON.stringify({event:"willAppear",action:"com.pa1m.station.knop",context:`k${x}_${y}`,payload:{settings:{pad:p},coordinates:{column:x,row:y}}}))}));
      setTimeout(()=>{writeFileSync("img1.json",JSON.stringify(img)); console.log("setImage berichten:",n); s.send(JSON.stringify({event:"keyDown",context:"k3_0"})); s.send(JSON.stringify({event:"keyDown",context:"k2_2"}));},2500);
      setTimeout(()=>{writeFileSync("img2.json",JSON.stringify(img)); console.log("na druk, berichten:",n); process.exit(0)},4500);
    }
    if(m.event==="setImage"){ img[m.context]=m.payload.image; n++; }
  });
});
const p=spawn("node",["com.pa1m.station.sdPlugin/bin/plugin.js","-port","28196","-pluginUUID","PUUID","-registerEvent","registerPlugin","-info","{}"],{stdio:"inherit"});
