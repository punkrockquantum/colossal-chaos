/* Colossal: squid to California — Web Audio engine: generative music, battle layer and sound effects */
'use strict';
/* ---------- audio ---------- */
let AC=null,master=null,sfxBus=null,musBus=null,echo=null,sfxOn=true,musOn=true;
let song=0,step=0,nextT=0,battleI=0,battleTarget=0,hbT=0,gullT=3;
try{const p=JSON.parse(localStorage.getItem('colossal-squid-audio')||'{}');if(p.s===false)sfxOn=false;if(p.m===false)musOn=false}catch(e){}
const mf=n=>440*2**((n-69)/12);
const SONGS=[
 {bpm:52,root:38,prog:[[0,3,7],[-4,0,3],[-2,2,5],[-5,-2,3]],scale:[0,3,5,7,10],mel:.18,cut:420,pv:.03,lead:'sine',whale:1},
 {bpm:58,root:40,prog:[[0,3,7],[-4,0,3],[1,5,8],[-2,2,7]],scale:[0,1,3,5,7,8,10],mel:.22,cut:600,pv:.03,lead:'sine',whale:1},
 {bpm:64,root:41,prog:[[0,3,7],[-4,0,3],[-7,-3,0],[-2,2,5]],scale:[0,2,3,5,7,8,10],mel:.3,cut:900,pv:.028,lead:'triangle',whale:1},
 {bpm:72,root:43,prog:[[0,4,7],[-3,0,4],[-7,-3,0],[-5,-1,2]],scale:[0,2,4,7,9],mel:.38,cut:1400,pv:.025,lead:'triangle'},
 {bpm:80,root:45,prog:[[0,4,7],[-5,-1,2],[-3,0,4],[-7,-3,0]],scale:[0,2,4,7,9],mel:.42,cut:2000,pv:.022,lead:'triangle',pluck:.5},
 {bpm:96,root:48,prog:[[0,4,7],[5,9,12],[-3,0,4],[7,11,14]],scale:[0,2,4,7,9],mel:.5,cut:2600,pv:.018,lead:'triangle',pluck:1,beach:1},
];
function initAudio(){
  if(AC){if(AC.state!=='running')AC.resume();return}
  try{
    AC=new(window.AudioContext||window.webkitAudioContext)();
    master=AC.createGain();master.gain.value=.9;
    const comp=AC.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=4;master.connect(comp);comp.connect(AC.destination);
    sfxBus=AC.createGain();sfxBus.gain.value=sfxOn?.75:0;sfxBus.connect(master);
    musBus=AC.createGain();musBus.gain.value=musOn?.5:0;musBus.connect(master);
    echo=AC.createDelay(1);echo.delayTime.value=.38;const fb=AC.createGain();fb.gain.value=.38;const el=AC.createBiquadFilter();el.type='lowpass';el.frequency.value=1800;
    echo.connect(el);el.connect(fb);fb.connect(echo);el.connect(musBus);
    const len=AC.sampleRate*2,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);let v=0;
    for(let i=0;i<len;i++){v=(v+.02*(Math.random()*2-1))/1.02;d[i]=v*3}
    const src=AC.createBufferSource();src.buffer=buf;src.loop=true;const fl=AC.createBiquadFilter();fl.type='lowpass';fl.frequency.value=260;const g=AC.createGain();g.gain.value=.3;
    src.connect(fl);fl.connect(g);g.connect(sfxBus);src.start();
    nextT=AC.currentTime+.1;setInterval(sched,40);
  }catch(e){AC=null}
}
function note(t,f,dur,o={}){
  const{type='sine',vol=.1,a=.008,bus=sfxBus,slide=0,cut=0,q=0,send=0,det=0}=o;
  const os=AC.createOscillator(),g=AC.createGain();os.type=type;os.frequency.setValueAtTime(f,t);if(det)os.detune.value=det;
  if(slide)os.frequency.exponentialRampToValueAtTime(Math.max(20,f*slide),t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  let n=os;if(cut){const fl=AC.createBiquadFilter();fl.type='lowpass';fl.frequency.value=cut;if(q)fl.Q.value=q;os.connect(fl);n=fl}
  n.connect(g);g.connect(bus);if(send){const sg=AC.createGain();sg.gain.value=send;g.connect(sg);sg.connect(echo)}
  os.start(t);os.stop(t+dur+.05);return os;
}
function noiseAt(t,dur,vol,freq,type='highpass',bus=sfxBus,sweep=0){
  const n=Math.max(1,AC.sampleRate*dur|0),buf=AC.createBuffer(1,n,AC.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
  const sr=AC.createBufferSource();sr.buffer=buf;const fl=AC.createBiquadFilter();fl.type=type;fl.frequency.setValueAtTime(freq,t);
  if(sweep)fl.frequency.exponentialRampToValueAtTime(freq*sweep,t+dur);
  const g=AC.createGain();g.gain.value=vol;sr.connect(fl);fl.connect(g);g.connect(bus);sr.start(t);
}
function pad(t,f,dur,vol,cut){
  for(const d of[-9,9]){const o=AC.createOscillator(),g=AC.createGain(),fl=AC.createBiquadFilter();o.type='sawtooth';o.frequency.value=f;o.detune.value=d;fl.type='lowpass';fl.frequency.value=cut;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.3);g.gain.setValueAtTime(vol,t+dur*.75);g.gain.linearRampToValueAtTime(0,t+dur*1.05);
    o.connect(fl);fl.connect(g);g.connect(musBus);o.start(t);o.stop(t+dur*1.1)}
}
function kick(t,v,bus=musBus){note(t,130,.28,{vol:v,slide:.28,bus})}
function whaleSong(t){
  const o=note(t,mf(62+ri(-5,5)),3.2,{type:'sine',vol:.05,a:.8,bus:musBus,send:.7});
  o.frequency.linearRampToValueAtTime(mf(69),t+1.2);o.frequency.linearRampToValueAtTime(mf(58),t+3);
  const l=AC.createOscillator(),lg2=AC.createGain();l.frequency.value=5;lg2.gain.value=8;l.connect(lg2);lg2.connect(o.frequency);l.start(t);l.stop(t+3.3);
}
function setSong(i){if(song!==i){song=i;step=0}}
function sched(){
  if(!AC||AC.state!=='running')return;
  const S=SONGS[song],sd=60/S.bpm/2;
  if(nextT<AC.currentTime)nextT=AC.currentTime+.05;
  while(nextT<AC.currentTime+.15){if(musOn)playStep(S,step,nextT,sd);nextT+=sd;step++}
}
function playStep(S,st,t,sd){
  const ch=S.prog[Math.floor(st/16)%S.prog.length],r=S.root;
  if(st%16===0)for(const n of ch)pad(t,mf(r+12+n),sd*16,S.pv,S.cut);
  if(st%8===0)note(t,mf(r+ch[0]),sd*7,{type:'triangle',vol:.16,a:.05,bus:musBus});
  if(st%2===0&&Math.random()<S.mel){const deg=S.scale[Math.random()*S.scale.length|0];note(t,mf(r+24+deg+(Math.random()<.25?12:0)),sd*rnd(2,5),{type:S.lead,vol:.055,a:.02,send:.5,bus:musBus})}
  if(S.pluck&&[0,3,6,8,11,14].includes(st%16)&&Math.random()<S.pluck)ch.forEach((n,i)=>note(t+i*.018,mf(r+24+n),.4,{type:'triangle',vol:.04,bus:musBus,send:.15}));
  if(S.beach){noiseAt(t,.04,st%2?.03:.05,6000,'highpass',musBus);if(st%8===0||st%8===5)kick(t,.18)}
  if(S.whale&&st%64===24&&Math.random()<.7)whaleSong(t);
  if(battleI>.25){
    if(st%2===0)kick(t,.4*battleI);
    if(st%4===2)noiseAt(t,.13,.22*battleI,1400,'bandpass',musBus);
    noiseAt(t,.03,.05*battleI,7000,'highpass',musBus);
    note(t,mf(r+ch[0]+(st%4<2?0:7)),sd*.85,{type:'sawtooth',vol:.07*battleI,cut:700,bus:musBus});
    if(st%16===12)note(t,mf(r+12+ch[0]+1),sd*3,{type:'square',vol:.03*battleI,cut:1500,bus:musBus});
  }
}
function tone(f,dur,type='sine',vol=.2,slide=0){if(AC&&sfxOn)note(AC.currentTime,f,dur,{type,vol,slide})}
function noise(dur,vol=.2,freq=2000,type='highpass'){if(AC&&sfxOn)noiseAt(AC.currentTime,dur,vol,freq,type)}
const ok=()=>AC&&sfxOn,now=()=>AC.currentTime;
const sfx={
  ink(){if(!ok())return;const t=now();noiseAt(t,.7,.3,500,'lowpass',sfxBus,.3);note(t,110,.5,{vol:.14,slide:.5})},
  flash(){if(!ok())return;const t=now();for(let i=0;i<4;i++)note(t+i*.03,1400+i*500,.35,{vol:.08,type:'sine',slide:.6});noiseAt(t,.25,.18,5000)},
  frenzy(){if(!ok())return;const t=now();for(let i=0;i<6;i++)note(t+i*.07,160+i*60,.12,{vol:.12,type:'sawtooth'});noiseAt(t,.5,.2,900,'bandpass')},
  eat(r=.4){if(!ok())return;const t=now();noiseAt(t,.07,.18,1100+400*Math.random(),'bandpass');note(t,420-220*Math.min(1,r),.14,{vol:.22,slide:.45});note(t+.05,900+rnd(0,300),.05,{vol:.05,slide:1.6})},
  dash(){if(!ok())return;const t=now();noiseAt(t,.4,.32,1800,'lowpass',sfxBus,.15);note(t,160,.3,{vol:.12,slide:.5});for(let i=0;i<4;i++)note(t+.05+i*.05,rnd(500,900),.05,{vol:.04,slide:1.8})},
  click(v=.12){if(!ok())return;const t=now();noiseAt(t,.012,v,3500);note(t,90,.04,{vol:v*.6})},
  bite(){if(!ok())return;const t=now();noiseAt(t,.25,.4,500,'lowpass');note(t,95,.4,{type:'sawtooth',vol:.25,slide:.4,cut:900});noiseAt(t+.08,.08,.3,2500,'bandpass')},
  hit(){if(!ok())return;const t=now();note(t,75,.3,{type:'square',vol:.2,slide:.5,cut:600});noiseAt(t,.18,.35,350,'lowpass');noiseAt(t,.05,.15,3000,'bandpass')},
  hurt(){if(!ok())return;const t=now();noiseAt(t,.6,.25,2000,'lowpass',sfxBus,.1);note(t,200,.5,{type:'sawtooth',vol:.1,slide:.5,cut:800})},
  warn(){if(!ok())return;const t=now();note(t,220,.4,{type:'sawtooth',vol:.09,slide:2.6,cut:1800})},
  growl(){if(!ok())return;const t=now();note(t,62,1.1,{type:'sawtooth',vol:.2,a:.15,cut:380,slide:.8});note(t,65.5,1.1,{type:'sawtooth',vol:.16,a:.15,cut:380,slide:.8});noiseAt(t,.9,.1,250,'lowpass')},
  whale(){if(!ok())return;const t=now();for(let i=0;i<7;i++){noiseAt(t+i*.11,.012,.16,3200);note(t+i*.11,80,.04,{vol:.08})}},
  mat(){if(!ok())return;const t=now();[660,880,1320,1760].forEach((f,i)=>note(t+i*.08,f,.5,{vol:.12,send:.4}))},
  victory(){if(!ok())return;const t=now();noiseAt(t,.3,.25,900,'lowpass');[392,494,587,784].forEach((f,i)=>note(t+.1+i*.1,f,.5,{type:'triangle',vol:.16,send:.3}));note(t+.5,1047,.9,{type:'triangle',vol:.14,send:.4})},
  win(){sfx.victory()},
  fanfare(){if(!ok())return;const t=now();[[523,659,784],[587,740,880],[659,831,988,1319]].forEach((c,i)=>c.forEach(f=>note(t+i*.28,f,i===2?1.4:.3,{type:'triangle',vol:.1,send:.3})));kick(t,.3,sfxBus);kick(t+.56,.3,sfxBus)},
  spurt(){if(!ok())return;const t=now();note(t,180,1.1,{type:'sawtooth',vol:.1,slide:6,cut:2500});for(let i=0;i<8;i++)note(t+.5+i*.06,1200+i*180,.15,{vol:.04})},
  over(){if(!ok())return;const t=now();[440,415,392,311].forEach((f,i)=>note(t+i*.32,f,i===3?1.6:.35,{type:'sawtooth',vol:.12,cut:1100,send:.3}));note(t+.96,55,1.8,{type:'sine',vol:.25})},
  heart(){if(!ok())return;const t=now();kick(t,.35,sfxBus);kick(t+.18,.25,sfxBus)},
  wrap(){if(!ok())return;const t=now();noiseAt(t,.25,.4,700,'lowpass');note(t,140,.5,{type:'sawtooth',vol:.12,slide:.6,cut:600});noiseAt(t+.05,.4,.15,2200,'bandpass',sfxBus,.4)},
  squeeze(){if(!ok())return;const t=now();note(t,rnd(70,95),.22,{type:'sawtooth',vol:.08,slide:1.3,cut:420,q:6})},
  beak(){if(!ok())return;const t=now();noiseAt(t,.04,.4,3000,'bandpass');note(t,260,.12,{type:'square',vol:.12,slide:.4,cut:1500});noiseAt(t+.03,.15,.25,500,'lowpass')},
  ui(){if(!ok())return;note(now(),880,.06,{type:'triangle',vol:.08})},
  gull(){if(!ok())return;const t=now();for(let i=0;i<2;i++)note(t+i*.22,1900,.2,{type:'triangle',vol:.03,slide:.7})},
};
function saveAudio(){try{localStorage.setItem('colossal-squid-audio',JSON.stringify({s:sfxOn,m:musOn}))}catch(e){}}
function audLabels(){$('music').textContent=musOn?'Music on':'Music off';$('sound').textContent=sfxOn?'Sound on':'Sound off'}
$('music').onclick=()=>{initAudio();musOn=!musOn;if(musBus)musBus.gain.value=musOn?.5:0;audLabels();saveAudio()};
$('sound').onclick=()=>{initAudio();sfxOn=!sfxOn;if(sfxBus)sfxBus.gain.value=sfxOn?.75:0;audLabels();saveAudio();sfx.ui()};
audLabels();

