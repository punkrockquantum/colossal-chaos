/* Colossal: squid to California — injuries, wrapping and eating prey, and abilities unlocked in later levels */
'use strict';

/* ---------- abilities ---------- */
// lv is the level index (0 = The Abyss) from which the ability is available.
const ABIL=[
 {id:'ink',lv:1,name:'Ink cloud',btn:'Ink',cd:12,desc:'Blinds every hunter and whale nearby, quietens your noise, and breaks you free from a grapple you are losing.'},
 {id:'hooks',lv:2,name:'Swivel hooks',passive:1,desc:'Your arms grow the rotating hooks of a real colossal squid: your grip slips 40% slower and squeezes hit 50% harder.'},
 {id:'flash',lv:3,name:'Photophore flash',btn:'Flash',cd:18,desc:'The light organs beside your eyes blaze, stunning and searing every threat nearby. Mid-grapple it also tightens your grip.'},
 {id:'frenzy',lv:4,name:'Feeding frenzy',btn:'Frenzy',cd:28,desc:'For 7 seconds: double damage, faster swimming and a grip that never slips.'},
];
const has=id=>ABIL.some(a=>a.id===id&&level>=a.lv);
let abCd={ink:0,flash:0,frenzy:0},frenzyT=0,flashFx=0;

// Attack power and swimming speed after injuries and frenzy.
function power(){return sq.str*(1-.4*sq.inj)*(frenzyT>0?2:1)}
function speedMul(){return(1-.35*sq.inj)*(frenzyT>0?1.3:1)}

function resetAbilities(){
  abCd={ink:0,flash:0,frenzy:0};frenzyT=0;flashFx=0;
  const box=$('abil');box.innerHTML='';
  for(const a of ABIL)if(!a.passive&&has(a.id)){
    const b=document.createElement('button');b.type='button';b.id='ab-'+a.id;b.textContent=a.btn;b.title=a.name;
    b.onclick=e=>{e.stopPropagation();useAbility(a.id)};box.appendChild(b);
  }
}
function threats(range){
  return[...whales.filter(w=>w.st!=='leave'&&w.st!=='flee'),...creatures.filter(c=>c.pred&&c.st!=='leave'&&c.st!=='flee')]
    .filter(o=>hyp(o.x-sq.x,o.y-sq.y)<range+o.len*.5);
}
function useAbility(id){
  const a=ABIL.find(x=>x.id===id);
  if(!a||a.passive||!has(id)||abCd[id]>0||state!=='play'||paused)return;
  abCd[id]=a.cd;initAudio();
  if(id==='ink'){
    if(grab){const o=grab.o;grab=null;o.grabbed=0;sq.inv=1.2;texts.push({x:sq.x,y:sq.y-sq.L*.4,t:'Slipped free',c:'#9fe7e4',life:1.4})}
    for(const o of threats(viewR*1.2)){o.st='recover';o.stT=3.5;o.stun=1.5;if(o.pred)o.give-=8}
    heat=Math.max(0,heat-35);
    for(let i=0;i<40;i++)inks.push({x:sq.x+rnd(-.2,.2)*sq.L,y:sq.y+rnd(-.2,.2)*sq.L,vx:rnd(-1,1)*sq.L*1.6,vy:rnd(-1,1)*sq.L*1.6,r:sq.L*rnd(.15,.35),life:rnd(3,5),max:5});
    sq.kx=Math.cos(sq.a)*sq.L*4;sq.ky=Math.sin(sq.a)*sq.L*4;sfx.ink();toast('Ink cloud! The hunters lose you');
  }else if(id==='flash'){
    for(const o of threats(viewR*1.1)){
      const d=(12+6*level)*power()*.6;o.hp-=d;o.stun=2.5;o.flash=.4;
      if(['windup','charge','lunge'].includes(o.st)){o.st='recover';o.stT=2.5}
      texts.push({x:o.x,y:o.y,t:'Seared -'+Math.round(d),c:'#bff4ff',life:1.3});
      if(o.hp<=0&&!o.grabbed)o.pred?predDefeated(o):whaleDefeated(o);
    }
    if(grab)grab.grip=Math.min(100,grab.grip+40);
    flashFx=.7;shake=.3;sfx.flash();toast('Photophore flash!');
  }else if(id==='frenzy'){frenzyT=7;sfx.frenzy();toast('Feeding frenzy!')}
}

/* ---------- injuries ---------- */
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
}
// Squid regrow lost arms; eating and winning speed it up.
function healInj(x){sq.inj=Math.max(0,sq.inj-x);for(const a of sq.arms)a.cut=Math.max(0,a.cut-x*.9)}

/* ---------- wrapping prey ---------- */
function startHold(c){
  c.dead=1;sq.hold={c,t:0,len0:c.len,dur:.35+.8*Math.min(1,c.len/sq.L)};sq.eat=.5;
  snatch(c.x,c.y,c.len);sfx.squeeze();
}
function finishHold(){
  const h=sq.hold;if(!h)return;sq.hold=null;
  const c=h.c,len=h.len0,L=sq.L,old=L,r=len/L;
  grow(3.2*len*len);sq.hp=Math.min(100,sq.hp+6+r*10);healInj(.02+.05*r);addStr(.004+.012*r);sfx.eat(r);
  texts.push({x:c.x,y:c.y,t:'+'+fmtLen(sq.L-old),c:'#9fe7e4',life:1});
  for(let i=0;i<6;i++)parts.push({x:c.x,y:c.y,vx:rnd(-1,1)*len,vy:rnd(-1,1)*len,life:.6,max:.6,r:len*.08,k:'bit'});
}
function updateHold(dt){
  const h=sq.hold;if(!h)return;
  h.t+=dt;const c=h.c,L=sq.L,k=h.t/h.dur,d=.45*L,ca=Math.cos(sq.a),sa=Math.sin(sq.a);
  c.x=sq.x-ca*d;c.y=sq.y-sa*d;c.a=sq.a+Math.PI+Math.sin(h.t*22)*.5*(1-k);c.t+=dt*3;
  c.len=h.len0*(1-.45*k);
  const r=c.len*.3;
  // Arms reach out and close around the prey.
  sq.arms.forEach((arm,j)=>{
    const n=arm.n,m=Math.round(n*.35),ang=j/sq.arms.length*TAU+h.t*3,tx=c.x+Math.cos(ang)*r,ty=c.y+Math.sin(ang)*r,a0=arm.p[m];
    for(let i=m+1;i<=n;i++){
      const f=(i-m)/(n-m),px=lerp(a0.x,tx,f)+Math.sin(f*Math.PI)*Math.cos(ang+1.6)*r*.6,py=lerp(a0.y,ty,f)+Math.sin(f*Math.PI)*Math.sin(ang+1.6)*r*.6;
      arm.p[i].x=lerp(arm.p[i].x,px,.85);arm.p[i].y=lerp(arm.p[i].y,py,.85);
    }
  });
  if(h.t>=h.dur)finishHold();
}

/* ---------- per-frame upkeep and effects ---------- */
function updateAbil(dt){
  for(const k in abCd)abCd[k]=Math.max(0,abCd[k]-dt);
  if(frenzyT>0){frenzyT-=dt;if(Math.random()<.4)parts.push({x:sq.x+rnd(-.2,.2)*sq.L,y:sq.y+rnd(-.2,.2)*sq.L,vx:0,vy:-sq.L*.3,life:.6,max:.6,r:sq.L*.02,k:'bit'})}
  flashFx=Math.max(0,flashFx-dt);
  if(sq.lastHit>4)healInj(dt*.012);
}
function drawAbilFx(){
  if(frenzyT>0)glow(sq.x,sq.y,sq.L*.9,'#ff3030',.35+.15*Math.sin(T*12));
  if(flashFx>0)glow(sq.x,sq.y,sq.L*(3-2*flashFx),'#d8fbff',flashFx);
}
function abilHUD(){
  for(const a of ABIL){
    const b=$('ab-'+a.id);if(!b)continue;
    const p=abCd[a.id]/a.cd;
    b.style.background=p>0?`conic-gradient(#0009 ${p*360}deg,#ff6a4d55 0)`:'#ff6a4dcc';
    b.disabled=p>0;
  }
}
