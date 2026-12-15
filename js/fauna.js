/* Colossal: squid to California — the wider cast of sea life: extra species, individual variation,
   how each kind behaves, and how the new kinds are drawn */
'use strict';
// beh (behaviour) values:
//   dart    shrimp and lobsters: hang still, then tail-flip backwards when something comes close
//   school  stay with the school and turn together;  ball  sardines: a threatened school balls up
//   ambush  sit nearly still and lunge now and then (dragonfish, anglers, rockfish, gulpers)
//   jet     young squid: pulse along with jet bursts and squirt ink when chased
//   cruise  tuna, mahi-mahi, grenadiers: steady, fast, wide turns
//   flop    sunfish and dumbo octopus: slow and barely bother to flee
//   play    seals and otters: loop and roll about
//   hang    oarfish and barreleyes: hang head-up, drifting
//   glide   rays: slow, smooth wingbeats
//   drift   jellies and salps: just drift
Object.assign(SP.krill,{beh:'dart'});Object.assign(SP.glassShrimp,{beh:'dart'});
Object.assign(SP.lantern,{beh:'school'});Object.assign(SP.hatchet,{beh:'school'});
Object.assign(SP.dragon,{beh:'ambush'});Object.assign(SP.angler,{beh:'ambush'});
Object.assign(SP.grenadier,{beh:'glide'});Object.assign(SP.squidlet,{beh:'jet'});
Object.assign(SP.tooth,{beh:'cruise'});Object.assign(SP.oar,{beh:'hang'});
Object.assign(SP.sardine,{beh:'ball'});Object.assign(SP.tuna,{beh:'cruise'});
Object.assign(SP.mola,{beh:'flop'});Object.assign(SP.seal,{beh:'play'});Object.assign(SP.leopard,{beh:'cruise'});
SP.jelly.lv=[0,1,2];SP.jelly.beh='drift';
Object.assign(SP,{
 gulper:{min:.3,max:1.2,kind:'gulper',top:'#120e14',bot:'#2a2230',lv:[0,1],beh:'ambush'},
 dumbo:{min:.1,max:.5,kind:'dumbo',c:'#e8a08a',lv:[0,1],beh:'flop'},
 viper:{min:.15,max:.35,kind:'fish',top:'#1a2028',bot:'#3a4a58',h:.16,fang:1,photo:'#5ac8ff',lv:[1,2],beh:'ambush'},
 barrel:{min:.1,max:.2,kind:'fish',top:'#3a3a40',bot:'#8a8a90',h:.28,barrel:1,lv:[1,2],beh:'hang'},
 salp:{min:.2,max:1.4,kind:'salp',lv:[2,3],beh:'drift'},
 hake:{min:.4,max:1.1,kind:'fish',top:'#5a6470',bot:'#c8ccd0',h:.17,silver:1,lv:[2,3],beh:'cruise'},
 mackerel:{min:.2,max:.45,kind:'fish',top:'#1c5a6a',bot:'#e8f0f0',h:.18,silver:1,stripes:'#0a2a30',lv:[3,4],school:[4,8],beh:'school'},
 mahi:{min:.8,max:1.8,kind:'fish',top:'#1a8a5a',bot:'#f0d040',h:.24,mahi:1,lv:[3],beh:'cruise'},
 manta:{min:2,max:6,kind:'ray',top:'#1a2028',bot:'#e8eef0',lv:[3],beh:'glide'},
 moon:{min:.15,max:.5,kind:'jelly',jel:'moon',lv:[3,4],beh:'drift'},
 nettle:{min:.2,max:.7,kind:'jelly',jel:'nettle',lv:[4],beh:'drift'},
 garibaldi:{min:.15,max:.35,kind:'fish',top:'#ff6a10',bot:'#ffa030',h:.34,lv:[4],beh:'glide'},
 sheephead:{min:.4,max:.9,kind:'fish',top:'#1a1414',bot:'#2a1a1a',h:.3,mid:'#e0405a',lv:[4],beh:'cruise'},
 rockfish:{min:.2,max:.6,kind:'fish',top:'#a03a2a',bot:'#e0a080',h:.3,spiny:1,lv:[4],beh:'ambush'},
 batray:{min:.6,max:1.6,kind:'ray',top:'#2a2a2e',bot:'#d8d8d8',lv:[4],beh:'glide'},
 otter:{min:1,max:1.5,kind:'otter',top:'#4a3020',bot:'#c0a080',lv:[4],beh:'play'},
 lobster:{min:.2,max:.6,kind:'lobster',c:'#a8482a',lv:[4],beh:'dart'},
 anchovy:{min:.08,max:.18,kind:'fish',top:'#3a6a8a',bot:'#f0f4f6',h:.16,silver:1,lv:[4],school:[6,12],beh:'ball'},
});
Object.assign(RAD,{gulper:.12,dumbo:.3,salp:.08,ray:.35,otter:.16,lobster:.14});

// Every animal looks a little different: colour, shade and build vary from one to the next.
function jit(hex,a){if(!hex||hex[0]!=='#'||hex.length!==7)return hex;const k=1+rnd(-a,a),v=[1,3,5].map(i=>clamp(Math.round(parseInt(hex.substr(i,2),16)*k*(1+rnd(-a,a)*.5)),0,255));return'#'+v.map(x=>x.toString(16).padStart(2,'0')).join('')}
function makeLook(s){const a=.16,o=Object.create(s);for(const k of['top','bot','c','mid'])if(s[k])o[k]=jit(s[k],a);if(s.h)o.h=s.h*rnd(.86,1.14);o.fat=rnd(.9,1.12);return o}
let schoolId=0;

// Per-frame school centres and headings, so school members steer together.
function schoolStats(){
  const S={};
  for(const c of creatures)if(c.sid&&!c.dead){const g=S[c.sid]||(S[c.sid]={x:0,y:0,cx:0,cy:0,n:0});g.x+=c.x;g.y+=c.y;g.cx+=Math.cos(c.a);g.cy+=Math.sin(c.a);g.n++}
  for(const k in S){const g=S[k];g.x/=g.n;g.y/=g.n;g.a=Math.atan2(g.cy,g.cx)}
  return S;
}
// Steering for an ordinary (non-hunting) animal. Returns {ta, sp, back} where back means swim backwards.
function faunaSteer(c,dt,d,dx,dy,threat,base,L,S){
  const b=c.s.beh||'',away=Math.atan2(-dy,-dx),fleeSp=Math.min(c.len*3+L*.2,L*1.05);
  c.burst=(c.burst||0)-dt;
  if(threat){
    if(b==='dart'){if(c.burst<=0&&c.cd<=0){c.burst=.3;c.cd=rnd(.7,1.2)}return{ta:away+Math.PI,sp:c.burst>0?Math.min(L*1.5,c.len*16+L*.4):c.len*.3,back:1}}
    if(b==='ball'&&c.sid&&S[c.sid]&&S[c.sid].n>3){const g=S[c.sid],r=hyp(c.x-g.x,c.y-g.y),ang=Math.atan2(c.y-g.y,c.x-g.x);
      return{ta:ang+Math.PI/2+(r>c.len*2.5?Math.PI*.35:0),sp:fleeSp*.9}}
    if(b==='jet'){if(!c.inked){c.inked=1;for(let i=0;i<4;i++)inks.push({x:c.x,y:c.y,vx:rnd(-1,1)*c.len,vy:rnd(-1,1)*c.len,r:c.len*rnd(.3,.5),life:rnd(1.5,2.5),max:2.5})}
      return{ta:away,sp:fleeSp*(.3+1.5*Math.max(0,Math.sin(c.t*7)))}}
    if(b==='flop')return{ta:away,sp:c.len*.6};
    return{ta:away+Math.sin(c.t*2+c.bob)*.4,sp:fleeSp*(b==='cruise'?1.15:b==='ambush'||b==='hang'?.7:1)};
  }
  if((b==='school'||b==='ball')&&c.sid&&S[c.sid]){const g=S[c.sid],r=hyp(c.x-g.x,c.y-g.y);
    c.wa=g.a+Math.sin(c.t*.8+c.bob)*.25;return{ta:r>c.len*3?Math.atan2(g.y-c.y,g.x-c.x):c.wa+(Math.random()<dt*.3?rnd(-1,1):0),sp:base}}
  if(b==='play'){c.wa+=dt*2.4*Math.sin(c.t*.45+c.bob);return{ta:c.wa,sp:base*1.7}}
  if(b==='hang')return{ta:-Math.PI/2+Math.sin(c.t*.4+c.bob)*.25,sp:c.len*.06};
  if(b==='ambush'){c.wa+=rnd(-1,1)*dt*.3;const lunge=Math.sin(c.t*.35+c.bob)>.985;return{ta:c.wa,sp:lunge?c.len*4:c.len*.12}}
  if(b==='glide'){c.wa+=Math.sin(c.t*.3+c.bob)*dt*.5;return{ta:c.wa,sp:base*1.1}}
  if(b==='jet'){c.wa+=rnd(-1,1)*dt*.8;return{ta:c.wa,sp:base*(.2+1.6*Math.max(0,Math.sin(c.t*3+c.bob)))}}
  if(b==='flop'){c.wa+=rnd(-1,1)*dt*.5;return{ta:c.wa,sp:base*.4}}
  if(b==='dart'){c.wa+=rnd(-1,1)*dt*1.5;return{ta:c.wa,sp:base*.35}}
  c.wa+=rnd(-1,1)*dt*.8;return{ta:c.wa,sp:base*(b==='cruise'?1.5:1)};
}
const turnRate=b=>b==='cruise'||b==='glide'?1.4:b==='dart'?7:b==='flop'?1:2.6;

/* ---------- drawing ---------- */
// Extra details on the generic fish body (local space, nose at +0.5).
function fishExtras(s,c,hh){
  if(s.stripes){ctx.strokeStyle=s.stripes;ctx.lineWidth=.012;for(let i=0;i<8;i++){const x=.3-i*.075;ctx.beginPath();ctx.moveTo(x,-hh*.9);ctx.quadraticCurveTo(x-.03,-hh*.55,x+.01,-hh*.25);ctx.stroke()}}
  if(s.mid){ctx.fillStyle=s.mid;ctx.beginPath();ctx.moveTo(.22,-hh*.95);ctx.quadraticCurveTo(-.05,-hh*1.05,-.22,-hh*.6);ctx.lineTo(-.22,hh*.6);ctx.quadraticCurveTo(-.05,hh*1.05,.22,hh*.95);ctx.quadraticCurveTo(.26,0,.22,-hh*.95);ctx.fill();ctx.fillStyle='#f4f0ea';ctx.beginPath();ctx.ellipse(.43,hh*.35,.06,hh*.35,0,0,TAU);ctx.fill()}
  if(s.mahi){ctx.fillStyle=s.top;ctx.beginPath();ctx.moveTo(.5,0);ctx.quadraticCurveTo(.5,-hh*1.5,.3,-hh*1.25);ctx.lineTo(.3,0);ctx.fill();
    ctx.beginPath();ctx.moveTo(.32,-hh*1.15);for(let i=0;i<=10;i++)ctx.lineTo(.32-i*.065,-hh*(1.15+.35*Math.sin(i*.6+c.t*3)*.3)-hh*.25);ctx.lineTo(-.34,-hh*.2);ctx.fill();
    ctx.fillStyle='rgba(60,180,255,.5)';for(let i=0;i<6;i++){ctx.beginPath();ctx.arc(.25-i*.09,-hh*.3,.012,0,TAU);ctx.fill()}}
  if(s.spiny){ctx.strokeStyle=s.top;ctx.lineWidth=.012;for(let i=0;i<9;i++){const x=.25-i*.055;ctx.beginPath();ctx.moveTo(x,-hh*.9);ctx.lineTo(x-.01,-hh*1.6);ctx.stroke()}
    ctx.fillStyle='rgba(255,230,200,.4)';for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(.25-i*.08,hh*(.2+.2*(i%2)),.018,0,TAU);ctx.fill()}}
  if(s.fang){ctx.fillStyle='#000';ctx.beginPath();ctx.moveTo(.5,0);ctx.lineTo(.3,hh*.4);ctx.lineTo(.48,hh*.25);ctx.fill();ctx.strokeStyle='#e8f0f0';ctx.lineWidth=.008;
    for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(.47-i*.035,hh*.05);ctx.lineTo(.46-i*.035,hh*.9);ctx.stroke()}}
  if(s.barrel){ctx.fillStyle='rgba(180,230,255,.22)';ctx.strokeStyle='rgba(200,240,255,.6)';ctx.lineWidth=.008;ctx.beginPath();ctx.ellipse(.28,-hh*.6,.2,hh*.9,0,Math.PI,TAU);ctx.fill();ctx.stroke();
    ctx.fillStyle='#4adf6a';ctx.beginPath();ctx.ellipse(.3,-hh*.9,.03,hh*.35,0,0,TAU);ctx.fill();ctx.beginPath();ctx.ellipse(.22,-hh*.85,.025,hh*.3,0,0,TAU);ctx.fill()}
}
function drawJellyKind(c,s,len){
  const p=1+.12*Math.sin(c.t*2.5+c.bob);
  ctx.save();ctx.translate(c.x,c.y);ctx.scale(len,len);
  if(s.jel==='moon'){
    ctx.strokeStyle='rgba(220,235,255,.35)';ctx.lineWidth=.008;
    for(let i=0;i<16;i++){const x0=-.3+i*.04;ctx.beginPath();ctx.moveTo(x0,.02);ctx.lineTo(x0+Math.sin(c.t*2+i)*.02,.1);ctx.stroke()}
    ctx.fillStyle='rgba(210,230,255,.35)';ctx.beginPath();ctx.ellipse(0,0,.32/p,.16*p,0,Math.PI,TAU);ctx.quadraticCurveTo(0,.05,-.32/p,0);ctx.fill();
    ctx.strokeStyle='rgba(255,150,200,.7)';ctx.lineWidth=.02;for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(-.12+i*.08,-.06*p,.035,0,TAU);ctx.stroke()}
    ctx.restore();glow(c.x,c.y-len*.05,len*.3,'#c0e0ff',.25);return;
  }
  if(s.jel==='nettle'){
    ctx.strokeStyle='rgba(230,170,60,.6)';ctx.lineWidth=.006;
    for(let i=0;i<12;i++){ctx.beginPath();const x0=-.25+i*.045;ctx.moveTo(x0,.02);for(let k=1;k<10;k++)ctx.lineTo(x0+Math.sin(c.t*1.5+k*.7+i)*.05,.02+k*.16);ctx.stroke()}
    ctx.strokeStyle='rgba(255,245,230,.6)';ctx.lineWidth=.03;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(-.05+i*.03,.03);ctx.quadraticCurveTo(-.1+i*.07+Math.sin(c.t+i)*.05,.4,-.05+i*.04,.8);ctx.stroke()}
    ctx.fillStyle=lg(-.25,.05,['rgba(240,180,70,.9)','rgba(180,100,30,.75)']);ctx.beginPath();ctx.ellipse(0,0,.28/p,.22*p,0,Math.PI,TAU);ctx.quadraticCurveTo(0,.06,-.28/p,0);ctx.fill();
    ctx.strokeStyle='rgba(120,60,20,.5)';ctx.lineWidth=.008;for(let i=0;i<8;i++){ctx.beginPath();ctx.moveTo(0,-.2*p);ctx.lineTo(-.26/p+i*.075/p,0);ctx.stroke()}
    ctx.restore();return;
  }
  ctx.restore();return false;
}
const FAUNA={
 gulper(c,s,len){orient(c,len);const m=.12+.06*Math.sin(c.t*.8+c.bob);
  ctx.strokeStyle=s.top;ctx.lineCap='round';ctx.lineWidth=.025;ctx.beginPath();ctx.moveTo(.1,0);for(let i=1;i<=14;i++)ctx.lineTo(.1-i*.045,Math.sin(c.t*3-i*.6)*.03*i/14);ctx.stroke();
  ctx.fillStyle=lg(-.2,.2,[s.bot,s.top]);ctx.beginPath();ctx.moveTo(.08,-.03);ctx.quadraticCurveTo(.35,-.25-m,.5,-m*1.2);ctx.lineTo(.18,0);ctx.lineTo(.5,m*1.2);ctx.quadraticCurveTo(.35,.25+m,.08,.03);ctx.closePath();ctx.fill();
  ctx.fillStyle='#000';ctx.beginPath();ctx.moveTo(.5,-m*1.2);ctx.lineTo(.2,0);ctx.lineTo(.5,m*1.2);ctx.fill();
  ctx.fillStyle='#8ac';ctx.beginPath();ctx.arc(.2,-.05,.01,0,TAU);ctx.fill();ctx.restore();
  const[x,y]=toW(c,len,.1-14*.045,Math.sin(c.t*3-14*.6)*.03);glow(x,y,len*.08,'#ff4a8a',.6+.4*Math.sin(c.t*5))},
 dumbo(c,s,len){ctx.save();ctx.translate(c.x,c.y);ctx.scale(len,len);const f=Math.sin(c.t*3+c.bob)*.5;
  ctx.fillStyle=s.c;ctx.globalAlpha=.85;for(let i=0;i<8;i++){const a=Math.PI*.15+i/7*Math.PI*.7;ctx.beginPath();ctx.moveTo(0,.05);ctx.quadraticCurveTo(Math.cos(a)*.2,.1+Math.sin(a)*.15,Math.cos(a)*.28,.15+Math.sin(a)*.12+Math.sin(c.t*2+i)*.02);ctx.lineTo(Math.cos(a)*.22,.08);ctx.fill()}
  ctx.globalAlpha=1;for(const sg of[-1,1]){ctx.save();ctx.translate(sg*.17,-.15);ctx.rotate(sg*(.4+f));ctx.beginPath();ctx.ellipse(0,0,.1,.06,0,0,TAU);ctx.fill();ctx.restore()}
  ctx.fillStyle=lg(-.3,.1,[jit(s.c,.0),s.c]);ctx.beginPath();ctx.ellipse(0,-.08,.2,.22,0,0,TAU);ctx.fill();
  ctx.fillStyle='#1a0a0a';for(const sg of[-1,1]){ctx.beginPath();ctx.arc(sg*.08,-.03,.025,0,TAU);ctx.fill()}ctx.restore()},
 salp(c,s,len){orient(c,len);ctx.strokeStyle='rgba(200,240,255,.55)';ctx.fillStyle='rgba(180,230,255,.15)';ctx.lineWidth=.008;
  for(let i=0;i<7;i++){const x=.42-i*.14,y=Math.sin(c.t*1.2+i*.8)*.04;ctx.beginPath();ctx.ellipse(x,y,.06,.045,0,0,TAU);ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,160,90,.7)';ctx.beginPath();ctx.arc(x,y,.012,0,TAU);ctx.fill();ctx.fillStyle='rgba(180,230,255,.15)'}
  ctx.restore();glow(c.x,c.y,len*.25,'#9fe0ff',.2)},
 ray(c,s,len){orient(c,len);const f=Math.sin(c.t*(c.v>c.len?4:1.6)+c.bob);
  ctx.fillStyle=s.top;ctx.beginPath();ctx.moveTo(.32,0);ctx.quadraticCurveTo(.1,-.55*f-.05,-.05,-.5*(.6+.4*Math.abs(f)));ctx.quadraticCurveTo(-.1,-.15,-.2,0);ctx.quadraticCurveTo(-.1,.15,-.05,.5*(.6+.4*Math.abs(f)));ctx.quadraticCurveTo(.1,.55*f+.05,.32,0);ctx.fill();
  ctx.strokeStyle=s.top;ctx.lineWidth=.012;ctx.beginPath();ctx.moveTo(-.2,0);ctx.lineTo(-.6,Math.sin(c.t*2)*.03);ctx.stroke();
  if(s.k==='manta'||len>2){ctx.fillStyle=s.top;for(const sg of[-1,1]){ctx.beginPath();ctx.ellipse(.33,sg*.05,.05,.015,sg*.4,0,TAU);ctx.fill()}}
  ctx.fillStyle='rgba(255,255,255,.12)';ctx.beginPath();ctx.ellipse(.08,0,.12,.08,0,0,TAU);ctx.fill();
  ctx.fillStyle='#000';ctx.beginPath();ctx.arc(.27,-.04,.012,0,TAU);ctx.arc(.27,.04,.012,0,TAU);ctx.fill();ctx.restore()},
 otter(c,s,len){orient(c,len);const k=Math.sin(c.t*6)*.1,roll=Math.sin(c.t*.7+c.bob)>.6;
  ctx.fillStyle=s.top;ctx.save();ctx.translate(-.32,0);ctx.rotate(k);ctx.beginPath();ctx.ellipse(-.1,0,.13,.035,0,0,TAU);ctx.fill();ctx.restore();
  for(const sg of[-1,1]){ctx.beginPath();ctx.ellipse(-.25,sg*.07,.06,.025,sg*(.4+k),0,TAU);ctx.fill()}
  ctx.fillStyle=lg(-.1,.1,roll?[s.bot,s.top]:[s.top,s.bot]);ctx.beginPath();ctx.ellipse(0,0,.32,.09,0,0,TAU);ctx.fill();
  ctx.fillStyle=s.bot;ctx.beginPath();ctx.arc(.34,0,.075,0,TAU);ctx.fill();
  ctx.fillStyle='#111';ctx.beginPath();ctx.arc(.38,-.03,.012,0,TAU);ctx.arc(.38,.03,.012,0,TAU);ctx.arc(.42,0,.015,0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=.004;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(.42,.0);ctx.lineTo(.5,-.04+i*.04);ctx.stroke()}
  if(roll){ctx.fillStyle='#8a6a5a';ctx.beginPath();ctx.ellipse(.12,0,.04,.035,0,0,TAU);ctx.fill()}ctx.restore()},
 lobster(c,s,len){orient(c,len);const fl=c.burst>0?Math.sin(c.t*40)*.3:0;
  ctx.fillStyle=s.c;ctx.strokeStyle=s.c;ctx.lineCap='round';
  ctx.lineWidth=.012;ctx.beginPath();ctx.moveTo(.4,-.03);ctx.quadraticCurveTo(.8,-.3,1,-.1+Math.sin(c.t*2)*.05);ctx.moveTo(.4,.03);ctx.quadraticCurveTo(.8,.3,1,.1-Math.sin(c.t*2)*.05);ctx.stroke();
  ctx.fillStyle=lg(-.1,.1,[jit(s.c,0),'#e8a070',jit(s.c,0)]);ctx.beginPath();ctx.ellipse(.2,0,.22,.085,0,0,TAU);ctx.fill();
  for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(-.06-i*.07,0,.045,.07-i*.006,0,0,TAU);ctx.fill()}
  ctx.save();ctx.translate(-.4,0);ctx.rotate(fl);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-.12,-.1);ctx.lineTo(-.14,.1);ctx.closePath();ctx.fill();ctx.restore();
  ctx.lineWidth=.01;for(let i=0;i<4;i++)for(const sg of[-1,1]){ctx.beginPath();ctx.moveTo(.15-i*.06,sg*.07);ctx.lineTo(.1-i*.06+Math.sin(c.t*8+i)*.02,sg*.16);ctx.stroke()}
  ctx.fillStyle='rgba(255,240,200,.5)';for(let i=0;i<6;i++){ctx.beginPath();ctx.arc(.32-i*.06,-.04+(i%2)*.06,.01,0,TAU);ctx.fill()}
  ctx.fillStyle='#000';ctx.beginPath();ctx.arc(.4,-.04,.012,0,TAU);ctx.arc(.4,.04,.012,0,TAU);ctx.fill();ctx.restore()},
};
