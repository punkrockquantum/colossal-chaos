/* Colossal: squid to California — human threats: fishing jigs, trawl nets, spearfishing divers, research submersibles */
'use strict';
// Which humans you meet depends on the cephalopod (CEPH[].hum). They get more frequent in later,
// shallower levels. Jigs, nets and submersible claws trap you: tap fast (or dash) to struggle free.
const HUM={
 jig:{n:'Fishing jig',from:1,label:'Jig'},
 net:{n:'Trawl net',from:1,label:'Net'},
 diver:{n:'Spearfishing diver',from:2,label:'Diver'},
 rov:{n:'Research submersible',from:0,label:'Sub'},
 boat:{n:'Fishing boat',from:4,label:'Boat'},   // kelp forest only, for every cephalopod
};
let humans=[],spears=[],trap=null,humanTimer=25;

function spawnHuman(k){
  const L=sq.L,v=viewR;
  if(k==='jig'){
    const x=sq.x+rnd(-.6,.6)*v,y=sq.y+rnd(-.2,.35)*v;
    humans.push({k,x,y:sq.y-v*1.4,ty:y,t:0,life:rnd(14,20),r:Math.max(.12,L*.16)});
    toast('A glowing fishing jig drops from a boat above');
  }else if(k==='net'){
    const dir=Math.random()<.5?1:-1;
    humans.push({k,dir,x:sq.x-dir*v*1.7,y:sq.y+rnd(-.15,.15)*v,h:v*.85,len:v*.9,sp:L*1.45,t:0,torn:0});
    toast('A trawl net is sweeping toward you! Swim up or down out of its path');sfx.warn();
  }else if(k==='diver'){
    const a=-Math.PI/2+rnd(-1,1),d=v*1.2,len=clamp(1.8,L*.55,L*2.5);
    humans.push({k,x:sq.x+Math.cos(a)*d,y:sq.y+Math.sin(a)*d,a:0,len,hp:3,st:'swim',t:rnd(2,3),kick:0,hitCd:0,stun:0});
    toast('A spearfishing diver has spotted you');
  }else if(k==='boat'){
    // A sport-fishing boat drifts over the kelp with baited hooks. The bait looks like any other fish,
    // but it hangs on a line and does not flee. Grab it and you are hooked.
    const h={k,x:sq.x+rnd(-.3,.3)*v,y:sq.y-v*1.05,t:0,life:rnd(38,50),vx:L*rnd(-.12,.12)};
    humans.push(h);
    const kinds=['anchovy','sardine','mackerel'];
    for(let i=0;i<3;i++){const sk=kinds[i],s=SP[sk],off=(i-1)*v*.38+rnd(-.08,.08)*v,dep=sq.y+rnd(-.25,.45)*v;
      creatures.push({k:sk,s,ls:Object.assign(makeLook(s),{k:sk}),len:L*rnd(.16,.3),x:h.x+off,y:h.y,a:Math.random()<.5?0:Math.PI,wa:0,t:rnd(0,9),wf:9,v:0,cd:0,bob:rnd(0,TAU),bait:h,off,dep})}
    toast('A fishing boat drifts overhead. Some of these fish are bait on hooks');
  }else if(k==='rov'){
    const a=rnd(0,TAU),d=v*1.3,len=clamp(2.5,L*.5,L*2.5);
    humans.push({k,x:sq.x+Math.cos(a)*d,y:sq.y+Math.sin(a)*d,a:a+Math.PI,len,hp:3,st:'approach',t:0,life:30,claw:0,hitCd:0,stun:0});
    toast('A research submersible\'s lights sweep the dark');sfx.warn();
  }
}
function updateHumans(dt,scx,scy,sR){
  const kinds=[...SPC().hum.filter(k=>level>=HUM[k].from),...(level===4?['boat','boat']:[])];
  if(kinds.length){
    humanTimer-=dt*(1+.1*level)*enemyRate();
    if(humanTimer<=0){humanTimer=rnd(45,70);if(humans.filter(h=>!h.gone).length<1)spawnHuman(kinds[Math.random()*kinds.length|0])}
  }
  const L=sq.L;
  for(const h of humans){
    h.t+=dt;h.stun=(h.stun||0)-dt;h.hitCd=(h.hitCd||0)-dt;
    if(h.k==='boat'){
      h.life-=dt;h.x+=h.vx*dt;
      if(h.life<=0||h.gone){h.y-=L*1.5*dt;h.x+=L*dt;if(h.y<sq.y-viewR*2.5)h.dead=1}
      continue;
    }
    if(h.k==='jig'){
      h.life-=dt;
      if(h.life<=0||h.gone){h.y-=L*3*dt;if(h.y<sq.y-viewR*2)h.dead=1;continue}
      h.y=lerp(h.y,h.ty+Math.sin(h.t*2.2)*L*.4*(h.t>3?1:0),1-Math.exp(-dt*1.5));
      const d=hyp(h.x-scx,h.y-scy);
      // Humboldt squid are drawn to light (real fishermen exploit this).
      if(SPC().id==='humboldt'&&d<L*5&&!trap&&hideT<=0){const a=Math.atan2(h.y-sq.y,h.x-sq.x);sq.kx+=Math.cos(a)*L*1.2*dt;sq.ky+=Math.sin(a)*L*1.2*dt}
      if(d<sR+h.r&&!trap&&sq.inv<=0&&denT<=0){trap={k:'jig',h,prog:0};h.hooked=1;toast('Hooked on a jig! Tap fast to tear free');sfx.bite();shake=.4}
    }else if(h.k==='net'){
      h.x+=h.dir*h.sp*dt;
      const back=h.x-h.dir*h.len;   // the bag trails behind the mouth
      if((h.x-sq.x)*h.dir>viewR*2.2)h.dead=1;
      // Anything inside the mouth is swept in.
      const inside=(px,py)=>(px-back)*h.dir>0&&(h.x-px)*h.dir>0&&Math.abs(py-h.y)<h.h/2;
      for(const c of creatures)if(!c.pred&&!c.dead&&!c.bait&&inside(c.x,c.y)&&Math.abs(c.x-h.x)<L*.4){c.dead=1;h.catch=(h.catch||0)+1}
      if(!h.torn&&!trap&&denT<=0&&inside(scx,scy)&&Math.abs(scx-h.x)<sR+L*.3){trap={k:'net',h,prog:0};toast('Caught in a trawl net! Tap fast and dash to struggle free');sfx.bite();shake=.4}
    }else if(h.k==='diver'){
      const dx=sq.x-h.x,dy=sq.y-h.y,d=hyp(dx,dy),toS=Math.atan2(dy,dx);
      h.a=lerp(h.a,toS,1-Math.exp(-dt*3));h.kick+=dt*6;h.t-=dt;
      const want=viewR*.6,sp=L*(h.st==='flee'?2.5:1.4)*(h.stun>0?.2:1);
      let mx=0,my=0;
      if(h.st==='flee'){mx=Math.cos(toS+Math.PI);my=-1;if(d>viewR*2)h.dead=1}
      else{mx=Math.cos(toS)*(d>want?1:-.6);my=Math.sin(toS)*(d>want?1:-.6)+(h.y>sq.y-viewR*.15?-.4:0)}
      const m=hyp(mx,my)||1;h.x+=mx/m*sp*dt;h.y+=my/m*sp*dt;
      if(h.st==='swim'&&h.t<=0&&d<viewR*.9&&h.stun<=0&&aim()===sq){h.st='aim';h.t=1.2;sfx.click(.2)}
      else if(h.st==='aim'&&h.t<=0){
        h.st='swim';h.t=rnd(3.5,5)/enemyRate();
        const a=Math.atan2(sq.y-h.y,sq.x-h.x),v=L*9+8;
        spears.push({x:h.x,y:h.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:1.5,len:h.len*.6});sfx.dash();
      }
      if(d<h.len*.5+sR&&sq.dash>0&&h.hitCd<=0){h.hitCd=.6;h.hp--;h.stun=1.5;shake=.3;sfx.hit();texts.push({x:h.x,y:h.y,t:h.hp>0?'Diver knocked back':'Diver flees!',c:'#fff2c0',life:1.3});
        h.x+=Math.cos(toS+Math.PI)*L;h.y+=Math.sin(toS+Math.PI)*L;if(h.hp<=0){h.st='flee';addStr(.04)}}
    }else if(h.k==='rov'){
      h.life-=dt;
      const dx=sq.x-h.x,dy=sq.y-h.y,d=hyp(dx,dy),toS=Math.atan2(dy,dx);
      if(h.life<=0||h.hp<=0){h.st='leave'}
      const ta=h.st==='leave'?-Math.PI/2:(aim()===sq?toS:h.a+Math.sin(h.t)*.3);
      h.a+=clamp(angDiff(h.a,ta),-1.2*dt,1.2*dt);
      const sp=L*(h.st==='leave'?1.5:1.1)*(h.stun>0?.1:1)*(trap&&trap.h===h?.3:1);
      h.x+=Math.cos(h.a)*sp*dt;h.y+=Math.sin(h.a)*sp*dt;
      if(h.st==='leave'&&d>viewR*2.2)h.dead=1;
      // Its floodlights dazzle you and make every hunter notice you.
      if(h.st!=='leave'&&d<viewR*.8&&Math.abs(angDiff(h.a,toS))<.45&&hideT<=0){heat=Math.min(100,heat+14*dt);h.light=1}else h.light=0;
      if(h.st!=='leave'&&!trap&&d<h.len*.55+sR&&sq.inv<=0&&denT<=0&&h.stun<=0&&sq.dash<=0){trap={k:'rov',h,prog:0};toast('Grabbed by the submersible\'s claw! Tap fast');sfx.bite();shake=.4}
      if(d<h.len*.5+sR&&sq.dash>0&&h.hitCd<=0){h.hitCd=.6;h.hp--;h.stun=2;h.flash=.3;shake=.35;sfx.hit();texts.push({x:h.x,y:h.y,t:h.hp>0?'Sub damaged':'The sub retreats!',c:'#fff2c0',life:1.3});if(h.hp<=0)addStr(.06)}
    }
  }
  humans=humans.filter(h=>!h.dead);
  // Spears
  for(const s of spears){
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.t-=dt;
    if(!s.hit&&hyp(s.x-scx,s.y-scy)<sR&&sq.inv<=0&&denT<=0){s.hit=1;s.t=0;damage(16+4*level,s.x-s.vx,s.y-s.vy,'Speared by a diver');sfx.bite()}
  }
  spears=spears.filter(s=>s.t>0);
  if(trap)updateTrap(dt);
}
function updateTrap(dt){
  const t=trap,h=t.h,L=sq.L;
  t.prog=Math.max(0,t.prog-dt*(t.k==='net'?4:6));
  if(h.dead){freeTrap();return}
  if(t.k==='jig'){h.y-=L*.5*dt;sq.x=lerp(sq.x,h.x,.2);sq.y=lerp(sq.y,h.y+L*.2,.2)}
  else if(t.k==='net'){sq.x=h.x-h.dir*L*.5;sq.y=lerp(sq.y,h.y,.05)}
  else if(t.k==='hook'){sq.y=Math.max(h.y+L*.35,sq.y-L*.7*dt);sq.x=lerp(sq.x,t.bx,1-Math.exp(-dt*2));t.bx+=h.vx*dt;sq.a=-Math.PI/2+Math.sin(T*9)*.5;
    if(Math.random()<dt*8)parts.push({x:sq.x,y:sq.y,vx:rnd(-1,1)*L,vy:rnd(-1,1)*L,life:.5,max:.5,r:L*.03,k:'bub'})}
  else{sq.x=lerp(sq.x,h.x+Math.cos(h.a)*h.len*.5,.2);sq.y=lerp(sq.y,h.y+Math.sin(h.a)*h.len*.5,.2)}
  sq.v=0;
  t.dmgT=(t.dmgT||0)-dt;
  if(t.dmgT<=0){t.dmgT=1;sq.inv=0;damage(t.k==='net'?5:t.k==='hook'?(sq.y<h.y+L*.5?14:6):6,h.x,h.y,t.k==='jig'||t.k==='hook'?'Hauled up onto a fishing boat':t.k==='net'?'Hauled up in a trawl net':'Captured by a research submersible')}
}
function struggle(bite){
  if(!trap)return;
  if(bite){if(sq.en<10)return;sq.en-=10;trap.prog+=20*ST().str**.3;sfx.beak()}else{trap.prog+=9*ST().str**.3;sfx.squeeze()}
  shake=.15;
  if(trap.prog>=100){stat('escapes');texts.push({x:sq.x,y:sq.y-sq.L*.4,t:'Torn free!',c:'#9fe7e4',life:1.4});freeTrap()}
}
function freeTrap(){
  const t=trap;if(!t)return;trap=null;const h=t.h;
  if(t.k==='jig'){h.gone=1;h.life=0}
  if(t.k==='net'){h.torn=1;sq.ky+=(sq.y>h.y?1:-1)*sq.L*5}
  if(t.k==='rov'){h.stun=2.5}
  if(t.k==='line'){heat=100;h.t=3}
  if(t.k==='hook'&&t.prog>=100){
    // Snapping the line takes so much thrashing that every hunter in the kelp hears it.
    h.life=Math.min(h.life,2);heat=100;predTimer=0;toast('You snapped the line, but your thrashing rang the dinner bell!');sfx.growl();
    const on=creatures.filter(c=>c.pred&&c.st!=='leave'&&c.st!=='flee').length;if(on<2)setTimeout(()=>{if(state==='play')spawnPredator()},700);
  }
  sq.inv=Math.max(sq.inv,1.2);sq.kx+=rnd(-1,1)*sq.L*2;
}

/* ---------- drawing ---------- */
// Thin fishing line from the boat down to a baited hook, with a glint at the hook.
function drawBaitLine(c){
  const h=c.bait,L=sq.L;
  ctx.strokeStyle='rgba(235,245,255,.35)';ctx.lineWidth=L*.006;ctx.beginPath();ctx.moveTo(h.x+c.off,h.y);ctx.lineTo(c.x,c.y);ctx.stroke();
  ctx.strokeStyle='rgba(220,225,235,.8)';ctx.lineWidth=L*.008;ctx.beginPath();ctx.arc(c.x,c.y+c.len*.12,c.len*.12,0,Math.PI*1.2);ctx.stroke();
  if(Math.sin(T*3+c.bob)>.85)glow(c.x,c.y,c.len*.4,'#ffffff',.5);
}
function updateBait(c,dt){
  const h=c.bait,L=sq.L;
  if(h.dead||h.gone||h.life<=0){c.y-=L*2*dt;if(c.y<sq.y-viewR*2)c.dead=1;return true}
  const tx=h.x+c.off+Math.sin(c.t*.7+c.bob)*L*.15,ty=c.dep+Math.sin(c.t*1.3+c.bob)*L*.12;
  c.x=lerp(c.x,tx,1-Math.exp(-dt*1.5));c.y=lerp(c.y,ty,1-Math.exp(-dt*.8));
  c.a=(Math.cos(c.a)<0?Math.PI:0)+Math.sin(c.t*6)*.25;c.wf=12;c.v=0;
  return true;
}
// Taking bait: the hook sets and the boat starts reeling you up.
function hookOnBait(c){
  c.dead=1;trap={k:'hook',h:c.bait,prog:0,bx:c.x};sq.hold=null;
  toast('Hooked! That fish was bait. Tap fast to thrash free');sfx.bite();shake=.5;snatch(c.x,c.y,c.len);
}
function drawHumans(){
  const L=sq.L;
  for(const h of humans){
    if(h.k==='boat'){
      const w=Math.max(L*3,viewR*.45);
      ctx.fillStyle='rgba(10,20,25,.85)';ctx.beginPath();ctx.moveTo(h.x-w/2,h.y);ctx.quadraticCurveTo(h.x,h.y+w*.22,h.x+w/2,h.y-w*.02);ctx.lineTo(h.x+w*.55,h.y-w*.05);ctx.lineTo(h.x-w*.5,h.y-w*.05);ctx.fill();
      ctx.fillStyle='rgba(200,230,240,.25)';ctx.fillRect(h.x-w*.7,h.y-w*.06,w*1.4,w*.012);
      ctx.strokeStyle='#222';ctx.lineWidth=L*.03;ctx.beginPath();ctx.moveTo(h.x-w*.46,h.y+w*.02);ctx.lineTo(h.x-w*.52,h.y+w*.07);ctx.stroke();
      if(Math.random()<.3)parts.push({x:h.x-w*.52,y:h.y+w*.07,vx:-L*rnd(.5,1.5),vy:rnd(-.2,.2)*L,life:1,max:1,r:L*rnd(.02,.05),k:'bub'});
      continue;
    }
    if(h.k==='jig'){
      ctx.strokeStyle='rgba(230,240,255,.5)';ctx.lineWidth=L*.008;ctx.beginPath();ctx.moveTo(h.x,h.y-viewR*3);ctx.lineTo(h.x,h.y);ctx.stroke();
      ctx.save();ctx.translate(h.x,h.y);ctx.scale(h.r,h.r);
      ctx.fillStyle='#ffe0f0';ctx.beginPath();ctx.ellipse(0,.2,.18,.6,0,0,TAU);ctx.fill();
      ctx.strokeStyle='#d0d8e0';ctx.lineWidth=.06;for(let i=0;i<8;i++){const a=i/8*TAU;ctx.beginPath();ctx.moveTo(0,.8);ctx.lineTo(Math.cos(a)*.3,.8+.1);ctx.lineTo(Math.cos(a)*.35,.65);ctx.stroke()}
      ctx.restore();glow(h.x,h.y+h.r*.2,h.r*4,'#80ffd0',.6+.3*Math.sin(T*6));
    }else if(h.k==='net'){
      const back=h.x-h.dir*h.len,top=h.y-h.h/2,bot=h.y+h.h/2;
      ctx.fillStyle='rgba(180,200,190,.12)';ctx.strokeStyle='rgba(200,220,210,.55)';ctx.lineWidth=L*.01;
      ctx.beginPath();ctx.moveTo(h.x,top);ctx.lineTo(back,h.y-h.h*.12);ctx.lineTo(back-h.dir*h.len*.2,h.y);ctx.lineTo(back,h.y+h.h*.12);ctx.lineTo(h.x,bot);ctx.closePath();ctx.fill();
      ctx.save();ctx.clip();ctx.beginPath();const st=h.h/9;
      for(let i=-12;i<=12;i++){ctx.moveTo(h.x+i*st-h.len,top);ctx.lineTo(h.x+i*st+h.len,bot);ctx.moveTo(h.x+i*st+h.len,top);ctx.lineTo(h.x+i*st-h.len,bot)}
      ctx.stroke();ctx.restore();
      ctx.strokeStyle='#e8a040';ctx.lineWidth=L*.03;ctx.beginPath();ctx.moveTo(h.x,top);ctx.lineTo(h.x,bot);ctx.stroke();
      ctx.fillStyle='#ff7a30';for(let i=0;i<=6;i++){ctx.beginPath();ctx.arc(h.x,top+i*h.h/6,L*.05,0,TAU);ctx.fill()}
      ctx.strokeStyle='rgba(230,240,255,.4)';ctx.lineWidth=L*.01;ctx.beginPath();ctx.moveTo(h.x,top);ctx.lineTo(h.x+h.dir*viewR,top-viewR*2);ctx.moveTo(h.x,bot);ctx.lineTo(h.x+h.dir*viewR,top-viewR*2);ctx.stroke();
      if(h.torn){ctx.fillStyle='rgba(0,0,0,.4)';ctx.beginPath();ctx.arc(h.x-h.dir*L*.5,h.y,L*.3,0,TAU);ctx.fill()}
    }else if(h.k==='diver'){
      if(h.st==='aim'){ctx.strokeStyle=`rgba(255,40,30,${.4+.4*Math.sin(T*25)})`;ctx.lineWidth=L*.012;ctx.setLineDash([L*.08,L*.05]);ctx.beginPath();ctx.moveTo(h.x,h.y);ctx.lineTo(sq.x,sq.y);ctx.stroke();ctx.setLineDash([])}
      ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.a);if(Math.cos(h.a)<0)ctx.scale(1,-1);ctx.scale(h.len,h.len);
      const k=Math.sin(h.kick)*.12;
      ctx.fillStyle='#111';ctx.strokeStyle='#111';ctx.lineCap='round';
      ctx.lineWidth=.07;ctx.beginPath();ctx.moveTo(-.1,.02);ctx.lineTo(-.32,.03+k);ctx.moveTo(-.1,-.02);ctx.lineTo(-.32,-.03-k);ctx.stroke();
      ctx.fillStyle='#2a6ad0';ctx.beginPath();ctx.moveTo(-.32,.03+k);ctx.lineTo(-.5,.09+k*1.5);ctx.lineTo(-.48,-.01+k);ctx.fill();ctx.beginPath();ctx.moveTo(-.32,-.03-k);ctx.lineTo(-.5,-.09-k*1.5);ctx.lineTo(-.48,.01-k);ctx.fill();
      ctx.fillStyle='#16181c';ctx.beginPath();ctx.ellipse(.05,0,.17,.07,0,0,TAU);ctx.fill();
      ctx.fillStyle='#c8c8c8';ctx.beginPath();ctx.ellipse(.0,-.07,.13,.035,0,0,TAU);ctx.fill();
      ctx.fillStyle='#16181c';ctx.beginPath();ctx.arc(.26,0,.06,0,TAU);ctx.fill();
      ctx.fillStyle='#9ad8ff';ctx.beginPath();ctx.ellipse(.29,.01,.025,.035,0,0,TAU);ctx.fill();
      ctx.strokeStyle='#16181c';ctx.lineWidth=.04;ctx.beginPath();ctx.moveTo(.15,.04);ctx.lineTo(.34,.07);ctx.stroke();
      ctx.strokeStyle='#888';ctx.lineWidth=.025;ctx.beginPath();ctx.moveTo(.3,.07);ctx.lineTo(.62,.07);ctx.stroke();
      ctx.restore();
      if(Math.random()<.05)parts.push({x:h.x,y:h.y,vx:rnd(-.1,.1)*L,vy:-L*.3,life:1.2,max:1.2,r:h.len*.02,k:'bub'});
    }else if(h.k==='rov'){
      if(h.light){ctx.fillStyle='rgba(255,255,220,.08)';ctx.beginPath();ctx.moveTo(h.x,h.y);ctx.arc(h.x,h.y,viewR*.8,h.a-.45,h.a+.45);ctx.closePath();ctx.fill()}
      ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.a);if(Math.cos(h.a)<0)ctx.scale(1,-1);ctx.scale(h.len,h.len);
      ctx.fillStyle=h.flash>0?'#fff':'#f0c020';ctx.fillRect(-.35,-.2,.6,.32);
      ctx.strokeStyle='#333';ctx.lineWidth=.03;ctx.strokeRect(-.35,-.2,.6,.32);ctx.beginPath();ctx.moveTo(-.35,-.04);ctx.lineTo(.25,-.04);ctx.stroke();
      ctx.fillStyle='#222';ctx.fillRect(-.42,-.12,.07,.16);ctx.fillRect(-.2,.12,.3,.06);
      ctx.fillStyle='#9ad';ctx.beginPath();ctx.arc(.25,-.1,.06,0,TAU);ctx.fill();
      ctx.strokeStyle='#444';ctx.lineWidth=.035;const cl=.15+.1*Math.sin(T*3);ctx.beginPath();ctx.moveTo(.2,.1);ctx.lineTo(.42,.18);ctx.lineTo(.5,.18-cl);ctx.moveTo(.42,.18);ctx.lineTo(.52,.22+cl*.3);ctx.stroke();
      ctx.restore();
      const[lx,ly]=toW(h,h.len,.27,-.16);glow(lx,ly,h.len*.4,'#fff8d0',.9);const[mx,my]=toW(h,h.len,.27,.0);glow(mx,my,h.len*.3,'#fff8d0',.7);
      h.flash=(h.flash||0)-1/60;
    }
  }
  if(trap&&trap.k==='hook'){ctx.strokeStyle='rgba(240,248,255,.85)';ctx.lineWidth=L*.012;ctx.beginPath();ctx.moveTo(trap.bx,trap.h.y);ctx.lineTo(sq.x,sq.y);ctx.stroke()}
  ctx.strokeStyle='#c8ccd0';ctx.lineWidth=L*.015;ctx.lineCap='round';
  for(const s of spears){const v=hyp(s.vx,s.vy);ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(s.x-s.vx/v*s.len,s.y-s.vy/v*s.len);ctx.stroke()}
}
function humanArrows(){for(const h of humans)if(!h.gone&&h.st!=='flee'&&h.st!=='leave')edgeArrow(h.x,h.k==='net'?h.y:h.y,'#ffd23a',HUM[h.k].label)}
