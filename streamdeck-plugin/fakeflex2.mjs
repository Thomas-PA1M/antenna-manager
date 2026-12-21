import net from "node:net";
const sl={0:{index_letter:"A",RF_frequency:"1.224000",mode:"AM",tx:"1",active:"1",audio_mute:"0",diversity:"0",in_use:"1",nb:"1",nr:"0",anf:"0",apf:"0",wnb:"0",squelch:"0",agc_mode:"slow",rit_on:"0",rit_freq:"0",xit_on:"0",xit_freq:"0",lock:"0"},
          1:{index_letter:"B",RF_frequency:"14.025000",mode:"CW",tx:"0",active:"0",audio_mute:"0",diversity:"0",in_use:"1",nb:"0",nr:"1",anf:"0",apf:"1",wnb:"0",squelch:"0",agc_mode:"fast",rit_on:"1",rit_freq:"120",xit_on:"0",xit_freq:"0",lock:"1"}};
const tx={sb_monitor:"0",speech_processor_enable:"1",vox_enable:"0",break_in:"1"};
const amp={model:"PowerGeniusXL",operate:"1",state:"IDLE"};
const prof={global:{list:["Default","AM","Contest CW"],current:"Default"},tx:{list:["Default","SSB"],current:"SSB"},mic:{list:["Default"],current:"Default"}};
const ss=i=>"S1|slice "+i+" "+Object.entries(sl[i]).map(([k,v])=>k+"="+v).join(" ")+"\n";
const st=()=>"S1|transmit "+Object.entries(tx).map(([k,v])=>k+"="+v).join(" ")+"\n";
const sa=()=>"S1|amplifier 0x9A "+Object.entries(amp).map(([k,v])=>k+"="+v).join(" ")+"\n";
const sp=t=>"S1|profile "+t+" list="+prof[t].list.join("^")+"^\nS1|profile "+t+" current="+prof[t].current+"\n";
export const log=[];
net.createServer(c=>{c.write("V1.4.0.0\nH1234\n"); let b="";
 c.on("data",d=>{b+=d;let i;while((i=b.indexOf("\n"))>=0){const l=b.slice(0,i);b=b.slice(i+1);log.push(l);
   const m=/^C(\d+)\|(.*)$/.exec(l); if(!m) continue; c.write("R"+m[1]+"|0|\n"); const q=m[2]; let r;
   if(q==="sub slice all") c.write(ss(0)+ss(1));
   if(q==="sub tx all") c.write(st()); if(q==="sub amplifier all") c.write(sa());
   if(r=/^profile (\w+) info/.exec(q)) c.write(sp(r[1]));
   if(r=/^profile (\w+) load "(.*)"/.exec(q)){prof[r[1]].current=r[2]; c.write("S1|profile "+r[1]+" current="+r[2]+"\n");}
   if(r=/^transmit set (\w+)=(\d)/.exec(q)){tx[r[1]==="mon"?"sb_monitor":r[1]]=r[2]; c.write(st());}
   if(r=/^cw break_in (\d)/.exec(q)){tx.break_in=r[1]; c.write(st());}
   if(r=/^amplifier set \S+ operate=(\d)/.exec(q)){amp.operate=r[1]; amp.state=r[1]==="1"?"IDLE":"STANDBY"; c.write(sa());}
   if(r=/^slice (lock|unlock) (\d+)/.exec(q)){sl[r[2]].lock=r[1]==="lock"?"1":"0"; c.write(ss(r[2]));}
   if(r=/^slice set (\d+) (.*)/.exec(q)){ for(const kv of r[2].split(" ")){const [k,v]=kv.split("="); sl[r[1]][k]=v;} c.write(ss(r[1])); }
 }});}).listen(4992,"127.0.0.1");
