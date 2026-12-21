import net from "node:net";
const sl={0:{index_letter:"A",RF_frequency:"14.025000",mode:"CW",tx:"1",active:"1",audio_mute:"0",diversity:"0",in_use:"1"},
          1:{index_letter:"B",RF_frequency:"21.250000",mode:"USB",tx:"0",active:"0",audio_mute:"1",diversity:"0",in_use:"1"}};
const st=i=>"S1234|slice "+i+" "+Object.entries(sl[i]).map(([k,v])=>k+"="+v).join(" ")+"\n";
export const log=[];
net.createServer(c=>{c.write("V1.4.0.0\nH1234ABCD\n"); let b="";
 c.on("data",d=>{b+=d;let i;while((i=b.indexOf("\n"))>=0){const l=b.slice(0,i);b=b.slice(i+1);log.push(l);
   const m=/^C(\d+)\|(.*)$/.exec(l); if(!m) continue; c.write("R"+m[1]+"|0|\n");
   if(m[2]==="sub slice all"){c.write(st(0)+st(1));}
   const tu=/^slice tune (\d+) (\S+)/.exec(m[2]); if(tu){ sl[tu[1]].RF_frequency=Number(tu[2]).toFixed(6); for(const k in sl) c.write(st(k)); }
   const s=/^slice set (\d+) (\w+)=(\S+)/.exec(m[2]); if(s){ if(s[2]==="tx"&&s[3]==="1") for(const k in sl) sl[k].tx=k===s[1]?"1":"0";
     else if(s[2]==="active") for(const k in sl) sl[k].active=k===s[1]?"1":"0"; else sl[s[1]][s[2]]=s[3];
     for(const k in sl) c.write(st(k)); }
 }});}).listen(4992,"127.0.0.1");
