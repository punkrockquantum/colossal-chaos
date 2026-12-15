/* Colossal: squid to California — abilities and defences, wounds, tentacle strikes and eating, venom, marine snow */
'use strict';

/* ---------- abilities ---------- */
// Every cephalopod has four, unlocked one per level from level 2 (CEPH[].abil order = unlock order).
const ABILS={
 ink:{name:'Ink cloud',btn:'Ink',cd:12,desc:'Blinds every hunter and whale nearby, quietens your noise, and breaks you free from a grapple or a trap.'},
 hooks:{name:'Swivel hooks',passive:1,desc:'Your arms grow the rotating hooks of a real colossal squid: your grip slips 40% slower and squeezes hit 50% harder.'},
 flash:{name:'Photophore flash',btn:'Flash',cd:18,desc:'The light organs beside your eyes blaze, stunning and searing every threat nearby. Mid-grapple it also tightens your grip.'},
 frenzy:{name:'Feeding frenzy',btn:'Frenzy',cd:28,desc:'For 7 seconds: double damage, faster swimming and a grip that never slips.'},
 pack:{name:'Pack call',btn:'Pack',cd:22,desc:'Flash a signal and three pack-mates race in for 12 seconds, biting whatever is hunting you.'},
 strobe:{name:'Red-white strobe',btn:'Strobe',cd:14,desc:'Your skin strobes red and white like an angry Humboldt: nearby hunters are dazzled and back off for 4 seconds.'},
 burst:{name:'Sprint jets',passive:1,desc:'A powerful mantle: dashes cost 40% less jet, go 15% faster and recharge sooner.'},
 camo:{name:'Camouflage',btn:'Hide',cd:14,desc:'Match your background for 6 seconds. Hunters and whales lose track of you until you dash.'},
 hypno:{name:'Passing clouds',btn:'Hypno',cd:16,desc:'Dark bands ripple over your skin. Prey nearby freezes and drifts to you, and hunters are stunned for 2.5 seconds.'},
 decoy:{name:'Ink decoy',btn:'Decoy',cd:18,desc:'Squirt a "pseudomorph", a blob of ink shaped like you. Hunters chase it for 5 seconds while you slip away.'},
 cuttlebone:{name:'Cuttlebone hover',passive:1,desc:'Perfect buoyancy: your size makes half as much noise and you turn 20% faster.'},
 lion:{name:'Lionfish mimic',btn:'Lion',cd:15,desc:'Spread your arms into the venomous spines of a lionfish. For 6 seconds hunters avoid you, and any that strike are stung.'},
 snake:{name:'Sea-snake mimic',btn:'Snake',cd:20,desc:'Thread six arms into a hole and wave two as a banded sea snake. Hunters and whales flee from you for 7 seconds.'},
 den:{name:'Shell den',btn:'Den',cd:22,desc:'Pull two shells over yourself for 4 seconds: nothing can hurt you and you heal, but you cannot move.'},
 cloak:{name:'Pineapple posture',btn:'Cloak',cd:16,desc:'Turn your webbed cloak inside out to show its spines. For 5 seconds you take 75% less damage and attackers are spiked.'},
 mucus:{name:'Glowing mucus',btn:'Glow',cd:15,desc:'Puff a cloud of blue glowing mucus from your arm tips. It dazzles and stuns hunters and frees you from grapples and traps.'},
 tipdecoy:{name:'Decoy arm tip',btn:'Tip',cd:18,desc:'Shed a glowing arm tip. Hunters chase the light for 5 seconds. The arm grows back.'},
 omz:{name:'Oxygen-minimum zone',passive:1,desc:'You can rest where the water has almost no oxygen. Hunters that follow you tire twice as fast.'},
 rings:{name:'Warning rings',btn:'Rings',cd:12,desc:'Your 60 blue rings blaze. Hunters that see them freeze, then back off for 5 seconds.'},
 venom:{name:'Full venom sacs',passive:1,desc:'Your tetrodotoxin now works twice as fast on anything you bite or grapple.'},
};
const abilList=()=>SPC().abil.map((id,i)=>({id,lv:i+1,...ABILS[id]}));
const has=id=>{const i=SPC().abil.indexOf(id);return i>=0&&level>=i+1};
let abCd={},frenzyT=0,flashFx=0,hideT=0,fearT=0,fearKind='',armorT=0,denT=0,decoy=null,allies=[],strikeCd=0,flakes=[];

// Attack power and swimming speed after species, injuries and frenzy.
function power(){return sq.str*ST().str*(1-.4*sq.inj)*(frenzyT>0?2:1)}
function speedMul(){return(1-.35*sq.inj)*(frenzyT>0?1.3:1)*(denT>0?0:1)}
const hidden=()=>(hideT>0&&sq.dash<=0)||denT>0;
// Where a hunter thinks you are: a decoy, nowhere (hidden) or you.
function aim(){return decoy?decoy:hidden()?null:sq}
const scared=d=>fearT>0&&d<viewR*(fearKind==='snake'?1.6:1.2);

function resetAbilities(){
  abCd={};frenzyT=flashFx=hideT=fearT=armorT=denT=strikeCd=0;decoy=null;allies=[];flakes=[];
  const box=$('abil');box.innerHTML='';
  for(const a of abilList())if(!a.passive&&has(a.id)){
    abCd[a.id]=0;
    const b=document.createElement('button');b.type='button';b.id='ab-'+a.id;b.textContent=a.btn;b.title=a.name;
    b.onclick=e=>{e.stopPropagation();useAbility(a.id)};box.appendChild(b);
  }
}
function threats(range){
  return[...whales.filter(w=>w.st!=='leave'&&w.st!=='flee'),...creatures.filter(c=>c.pred&&c.st!=='leave'&&c.st!=='flee')]
    .filter(o=>hyp(o.x-sq.x,o.y-sq.y)<range+o.len*.5);
}
function breakFree(){
  if(grab){const o=grab.o;grab=null;o.grabbed=0;sq.inv=1.2;texts.push({x:sq.x,y:sq.y-sq.L*.4,t:'Slipped free',c:'#9fe7e4',life:1.4})}
  if(trap)freeTrap();
}
function stunAll(range,t,hurt){
  for(const o of threats(range)){
    o.stun=t;o.flash=.3;if(['windup','charge','lunge'].includes(o.st)){o.st='recover';o.stT=t}
    if(hurt){const d=hurt*power();o.hp-=d;texts.push({x:o.x,y:o.y,t:'-'+Math.round(d),c:'#bff4ff',life:1.3});if(o.hp<=0&&!o.grabbed)o.pred?predDefeated(o):whaleDefeated(o)}
  }
  for(const h of humans)if(hyp(h.x-sq.x,h.y-sq.y)<range)h.stun=t;
}
function useAbility(id){
  const a=ABILS[id];
  if(!a||a.passive||!has(id)||abCd[id]>0||state!=='play'||paused)return;
  abCd[id]=a.cd;initAudio();
  const L=sq.L;
  switch(id){
  case 'ink':
    breakFree();
    for(const o of threats(viewR*1.2)){o.st='recover';o.stT=3.5;o.stun=1.5;if(o.pred)o.give-=8}
    heat=Math.max(0,heat-35);
    for(let i=0;i<40;i++)inks.push({x:sq.x+rnd(-.2,.2)*L,y:sq.y+rnd(-.2,.2)*L,vx:rnd(-1,1)*L*1.6,vy:rnd(-1,1)*L*1.6,r:L*rnd(.15,.35),life:rnd(3,5),max:5});
    sq.kx=Math.cos(sq.a)*L*4;sq.ky=Math.sin(sq.a)*L*4;sfx.ink();toast('Ink cloud! The hunters lose you');break;
  case 'flash':
    stunAll(viewR*1.1,2.5,(12+6*level)*.6);if(grab)grab.grip=Math.min(100,grab.grip+40);
    flashFx=.7;shake=.3;sfx.flash();toast('Photophore flash!');break;
  case 'frenzy':frenzyT=7;sfx.frenzy();toast('Feeding frenzy!');break;
  case 'pack':
    for(let i=0;i<3;i++){const a=rnd(0,TAU),d=viewR*1.1;allies.push({x:sq.x+Math.cos(a)*d,y:sq.y+Math.sin(a)*d,a:a+Math.PI,len:L*.7,t:12,bite:0,s:{kind:'squid',c:'#e05030'},ph:rnd(0,9)})}
    sfx.growl();toast('Your pack answers!');break;
  case 'strobe':fearT=4;fearKind='strobe';stunAll(viewR*.8,1.5);flashFx=.5;sfx.flash();toast('Red-white strobe!');break;
  case 'camo':hideT=6;heat=Math.max(0,heat-20);sfx.ink();toast('Camouflaged: hold still, do not dash');break;
  case 'hypno':
    for(const c of creatures)if(!c.pred&&c.len<L*.8&&hyp(c.x-sq.x,c.y-sq.y)<viewR*.9)c.hyp=5;
    stunAll(viewR*.9,2.5);flashFx=.4;sfx.squeeze();toast('Passing clouds: prey is mesmerised');break;
  case 'decoy':case 'tipdecoy':
    decoy={x:sq.x,y:sq.y,vx:-Math.cos(sq.a)*L*.6,vy:-Math.sin(sq.a)*L*.6,t:5,kind:id,r:L*.35};
    if(id==='decoy')for(let i=0;i<14;i++)inks.push({x:sq.x+rnd(-.1,.1)*L,y:sq.y+rnd(-.1,.1)*L,vx:rnd(-.5,.5)*L,vy:rnd(-.5,.5)*L,r:L*rnd(.06,.12),life:rnd(1,2),max:2});
    else{const arm=sq.arms[Math.random()*sq.arms.length|0];arm.cut=Math.min(.7,arm.cut+.15)}
    for(const o of threats(viewR*1.5))if(o.st==='windup'||o.st==='lunge'||o.st==='charge'){o.st=o.pred?'stalk':'hunt'}
    sq.kx=Math.cos(sq.a)*L*3;sq.ky=Math.sin(sq.a)*L*3;sfx.ink();toast(id==='decoy'?'Ink decoy! The hunters chase it':'Glowing arm tip shed!');break;
  case 'lion':fearT=6;fearKind='lion';sfx.warn();toast('Lionfish mimic: hunters keep away');break;
  case 'snake':fearT=7;fearKind='snake';sfx.warn();toast('Sea-snake mimic: hunters flee');break;
  case 'den':denT=4;breakFree();sfx.wrap();toast('Hiding in a shell den');break;
  case 'cloak':armorT=5;sfx.wrap();toast('Pineapple posture: spines out');break;
  case 'mucus':
    breakFree();stunAll(viewR*.9,2.5);heat=Math.max(0,heat-25);
    for(let i=0;i<34;i++)inks.push({x:sq.x+rnd(-.2,.2)*L,y:sq.y+rnd(-.2,.2)*L,vx:rnd(-1,1)*L*1.3,vy:rnd(-1,1)*L*1.3,r:L*rnd(.1,.25),life:rnd(2.5,4),max:4,g:1});
    flashFx=.5;sfx.flash();toast('Glowing mucus cloud!');break;
  case 'rings':fearT=5;fearKind='rings';stunAll(viewR*.8,1);sfx.warn();toast('Warning rings blaze!');break;
  }
}
// Called when a hunter or whale lands a hit on you: some defences bite back.
function onHitBy(o){
  if(armorT>0||(fearT>0&&fearKind==='lion')){const d=(8+3*level)*power();o.hp-=d;o.stun=1;o.flash=.3;texts.push({x:o.x,y:o.y,t:(armorT>0?'Spiked -':'Stung -')+Math.round(d),c:'#ffd27a',life:1.2})}
  if(SPC().venom)envenom(o);
}
function dmgTakenMul(){return enemyDmg()/ST().armor*(armorT>0?.25:1)*(perk('tough')?.9:1)}

/* ---------- venom (blue-ringed octopus) ---------- */
function envenom(o){
  if(!SPC().venom)return;
  o.psn=6;o.pd=Math.max(o.pd||0,(o.maxhp*.035+1.5)*(has('venom')?2:1));
}
function tickPoison(o,dt){
  if(!(o.psn>0))return false;
  o.psn-=dt;o.hp-=o.pd*dt;
  if(Math.random()<dt*3)texts.push({x:o.x,y:o.y,t:'☠',c:'#7ab8ff',life:.8});
  if(o.hp<=0&&!o.grabbed){o.psn=0;return true}
  return false;
}

/* ---------- wounds ---------- */
// Every hit wounds the mantle and tears arms; wounds sap strength and speed until they heal.
function injure(n){
  sq.inj=Math.min(1,sq.inj+n/140);
  for(let i=0,k=n>22?2:1;i<k;i++){
    const arm=sq.arms[Math.random()*sq.arms.length|0],before=arm.cut;
    arm.cut=Math.min(.7,arm.cut+n/90+rnd(0,.1));
    if(before<.3&&arm.cut>=.3)texts.push({x:sq.x,y:sq.y+sq.L*(.3+.25*i),t:arm.ten?'Tentacle torn!':'Arm torn!',c:'#ff8a6a',life:1.4});
  }
  sq.wounds.push({x:rnd(.06,.42),y:rnd(-.055,.055),a:rnd(-1,1),l:rnd(.05,.1)});
  if(sq.wounds.length>12)sq.wounds.shift();
  // A hard hit makes you drop whatever you were eating.
  if(sq.hold&&n>6){const c=sq.hold.c;c.dead=0;c.len=sq.hold.len0;c.cd=2;c.hyp=0;creatures.push(c);sq.hold=null;texts.push({x:c.x,y:c.y,t:'Meal dropped!',c:'#ff9a7a',life:1.2})}
}
// Cephalopods regrow lost arms; eating and winning speed it up.
function healInj(x){x*=ST().regen;sq.inj=Math.max(0,sq.inj-x);for(const a of sq.arms)a.cut=Math.max(0,a.cut-x*.9)}

/* ---------- tentacle strikes and eating ---------- */
// The tentacles (or arms) shoot out to grab prey within reach. You then hold and eat it slowly:
// your arms are busy, you swim slower, and a hit makes you drop it.
const reach=()=>sq.L*.95*(sq.armK||1)*ST().reach;
function tryStrike(){
  if(sq.hold||strikeCd>0||grab||trap||denT>0)return;
  const R=reach(),ca=Math.cos(sq.a),sa=Math.sin(sq.a);
  let best=null,bd=1e9;
  for(const c of creatures){
    if(c.dead||c.pred||c.len>=sq.L*.8||(c.s.hostile&&c.len>=sq.L*.8))continue;
    const dx=c.x-sq.x,dy=c.y-sq.y,d=hyp(dx,dy)-c.len*.3;
    // Tentacles reach best to the sides and behind (arms trail the head); the mantle side is shorter.
    const front=(dx*ca+dy*sa)/(hyp(dx,dy)||1),r=R*(front>.3?.55:1);
    if(d<r&&d<bd){bd=d;best=c}
  }
  if(best){strikeCd=.5/ST().eat;startHold(best)}
}
function startHold(c){
  if(c.bait){hookOnBait(c);return}
  c.dead=1;const r=Math.min(1.2,c.len/sq.L);
  sq.hold={c,t:0,len0:c.len,x0:c.x,y0:c.y,reel:.25+.25*r,dur:(.7+2.2*r)/ST().eat/(perk('gulp')?1.2:1)};sq.eat=.5;
  snatch(c.x,c.y,c.len);sfx.squeeze();
}
function finishHold(){
  const h=sq.hold;if(!h)return;sq.hold=null;
  if(h.c.land){landAte(h.c);return}
  const c=h.c,len=h.len0,old=sq.L,r=len/sq.L;
  stat('meals');grow(4*len*len);sq.hp=Math.min(100,sq.hp+6+r*12);healInj(.02+.05*r);addStr(.01+.03*r);sfx.eat(r);
  texts.push({x:c.x,y:c.y,t:'+'+fmtLen(sq.L-old),c:'#9fe7e4',life:1});
  for(let i=0;i<6;i++)parts.push({x:c.x,y:c.y,vx:rnd(-1,1)*len,vy:rnd(-1,1)*len,life:.6,max:.6,r:len*.08,k:'bit'});
}
function updateHold(dt){
  const h=sq.hold;if(!h)return;
  h.t+=dt;const c=h.c,L=sq.L,k=h.t/h.dur,ca=Math.cos(sq.a),sa=Math.sin(sq.a);
  // Reel the catch in to the beak, then hold it there while it struggles and is eaten.
  const mx=sq.x-ca*.42*L,my=sq.y-sa*.42*L,e=Math.min(1,h.t/h.reel),ee=1-(1-e)**2;
  c.x=lerp(h.x0,mx,ee);c.y=lerp(h.y0,my,ee);
  c.a=sq.a+Math.PI+Math.sin(h.t*18)*.6*(1-k);c.t+=dt*3;
  c.len=h.len0*(1-.5*Math.max(0,(k-.2)/.8));
  const r=c.len*.3;
  sq.arms.forEach((arm,j)=>{
    const n=arm.n,m=Math.round(n*.35),ang=j/sq.arms.length*TAU+h.t*3,tx=c.x+Math.cos(ang)*r,ty=c.y+Math.sin(ang)*r,a0=arm.p[m];
    for(let i=m+1;i<=n;i++){
      const f=(i-m)/(n-m),px=lerp(a0.x,tx,f)+Math.sin(f*Math.PI)*Math.cos(ang+1.6)*r*.6,py=lerp(a0.y,ty,f)+Math.sin(f*Math.PI)*Math.sin(ang+1.6)*r*.6;
      arm.p[i].x=lerp(arm.p[i].x,px,.85);arm.p[i].y=lerp(arm.p[i].y,py,.85);
    }
  });
  if(Math.random()<dt*6)parts.push({x:c.x,y:c.y,vx:rnd(-.3,.3)*L,vy:rnd(-.3,.3)*L,life:.4,max:.4,r:c.len*.05,k:'bit'});
  if(h.t>=h.dur)finishHold();
}

/* ---------- marine snow (vampire squid food) ---------- */
function updateFlakes(dt){
  if(!SPC().snow)return;
  const L=sq.L,R=reach()*1.1;
  while(flakes.length<30){const a=rnd(0,TAU),d=rnd(Math.max(viewR*.4,R*1.4),Math.max(viewR*1.3,R*2.5));flakes.push({x:sq.x+Math.cos(a)*d,y:sq.y+Math.sin(a)*d,r:rnd(.6,1.4),t:rnd(0,9)})}
  for(const f of flakes){
    f.t+=dt;f.y+=L*.08*dt;f.x+=Math.sin(f.t*.7)*L*.03*dt;
    const d=hyp(f.x-sq.x,f.y-sq.y);
    if(d>Math.max(viewR*1.6,R*3))f.dead=1;
    else if(d<R&&!grab&&denT<=0&&strikeCd<=0){strikeCd=.25;f.dead=1;const old=sq.L;grow((L*.1*f.r)**2);sq.hp=Math.min(100,sq.hp+2);addStr(.006);if(Math.random()<.35)sfx.eat(.1);
      if(sq.L-old>.001)texts.push({x:f.x,y:f.y,t:'+'+fmtLen(sq.L-old),c:'#bfe4ff',life:.8});snatch(f.x,f.y,L*.1)}
  }
  flakes=flakes.filter(f=>!f.dead);
}

/* ---------- pack-mates (Humboldt squid) ---------- */
function updateAllies(dt){
  for(const a of allies){
    a.t-=dt;a.ph+=dt*8;
    let tgt=null,bd=viewR*1.5;
    for(const o of threats(viewR*1.5)){const d=hyp(o.x-a.x,o.y-a.y);if(d<bd){bd=d;tgt=o}}
    const tx=tgt?tgt.x:sq.x+Math.cos(a.ph*.1)*sq.L,ty=tgt?tgt.y:sq.y+Math.sin(a.ph*.1)*sq.L;
    const ta=Math.atan2(ty-a.y,tx-a.x);a.a+=clamp(angDiff(a.a,ta),-4*dt,4*dt);
    const sp=sq.L*(tgt?3:2);a.x+=Math.cos(a.a)*sp*dt;a.y+=Math.sin(a.a)*sp*dt;
    a.bite-=dt;
    if(tgt&&bd<tgt.len*.45+a.len*.3&&a.bite<=0){
      a.bite=.6;const d=(4+1.5*level)*power();tgt.hp-=d;tgt.flash=.15;
      texts.push({x:tgt.x,y:tgt.y,t:'-'+Math.round(d),c:'#ffb090',life:.8});
      if(tgt.hp<=0&&!tgt.grabbed)tgt.pred?predDefeated(tgt):whaleDefeated(tgt);
    }
  }
  allies=allies.filter(a=>a.t>0);
}

/* ---------- per-frame upkeep and effects ---------- */
function updateAbil(dt){
  for(const k in abCd)abCd[k]=Math.max(0,abCd[k]-dt);
  strikeCd-=dt;
  if(frenzyT>0){frenzyT-=dt;if(Math.random()<.4)parts.push({x:sq.x+rnd(-.2,.2)*sq.L,y:sq.y+rnd(-.2,.2)*sq.L,vx:0,vy:-sq.L*.3,life:.6,max:.6,r:sq.L*.02,k:'bit'})}
  flashFx=Math.max(0,flashFx-dt);hideT-=dt;fearT-=dt;armorT-=dt;
  if(hideT>0&&sq.dash>0){hideT=0;toast('Your dash gave you away')}
  if(denT>0){denT-=dt;sq.inv=Math.max(sq.inv,.15);sq.hp=Math.min(100,sq.hp+8*dt);healInj(dt*.05)}
  if(decoy){decoy.t-=dt;decoy.x+=decoy.vx*dt;decoy.y+=decoy.vy*dt;decoy.vx*=.98;decoy.vy*=.98;if(decoy.t<=0)decoy=null}
  if(sq.lastHit>4)healInj(dt*.012);
  updateAllies(dt);updateFlakes(dt);
}
function drawAbilFx(){
  const L=sq.L;
  for(const f of flakes)glow(f.x,f.y,L*.05*f.r,'#cfe8ff',.7);
  if(decoy){
    if(decoy.kind==='decoy'){ctx.globalAlpha=clamp(decoy.t,0,1)*.8;ctx.fillStyle='#0a0608';ctx.beginPath();ctx.ellipse(decoy.x,decoy.y,decoy.r,decoy.r*.35,sq.a,0,TAU);ctx.fill();ctx.globalAlpha=1}
    else glow(decoy.x,decoy.y,L*.25,'#6ab0ff',clamp(decoy.t,0,1)*(.7+.3*Math.sin(T*12)));
  }
  for(const a of allies)drawCreature({x:a.x,y:a.y,a:a.a,len:a.len,t:a.ph,s:a.s});
  if(frenzyT>0)glow(sq.x,sq.y,L*.9,'#ff3030',.35+.15*Math.sin(T*12));
  if(flashFx>0)glow(sq.x,sq.y,L*(3-2*flashFx),fearKind==='strobe'&&fearT>0?'#ffffff':'#d8fbff',flashFx);
  if(fearT>0&&fearKind==='rings')for(let i=0;i<8;i++){const a=i/8*TAU+T;glow(sq.x+Math.cos(a)*L*.2,sq.y+Math.sin(a)*L*.2,L*.12,'#3a8cff',.6+.4*Math.sin(T*10+i))}
  if(fearT>0&&fearKind==='strobe')glow(sq.x,sq.y,L*.6,Math.sin(T*30)>0?'#ff2a10':'#ffffff',.5);
  if(denT>0){ctx.fillStyle='#8a6a4a';ctx.strokeStyle='#d8c0a0';ctx.lineWidth=L*.02;for(const s of[-1,1]){ctx.beginPath();ctx.ellipse(sq.x,sq.y,L*.36,L*.2,sq.a+s*.12,s>0?0:Math.PI,s>0?Math.PI:TAU);ctx.fill();ctx.stroke()}}
  if(armorT>0)glow(sq.x,sq.y,L*.5,'#ff6080',.25);
}
function abilHUD(){
  for(const a of abilList()){
    const b=$('ab-'+a.id);if(!b)continue;
    const p=abCd[a.id]/a.cd;
    b.style.background=p>0?`conic-gradient(#0009 ${p*360}deg,#ff6a4d55 0)`:'#ff6a4dcc';
    b.disabled=p>0;
  }
}
