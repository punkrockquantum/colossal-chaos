/* Colossal: squid to California — the land level: crawl up a California beach in your suit, eat what
   you find, stay wet, dodge the fishermen and reach the tiki bar for piña coladas */
'use strict';
// Seen from above. Distances are in your own body lengths (U), fixed when the level starts, so the
// beach is the same walk whatever size you arrive at. The sea is at the bottom (+y), the bar at the top.
LV.push({name:'California Beach',depth:'Dry land · Santa Monica',target:0,mat:'colada',need:3,miles:0,land:1,
  top:'#7ec8e8',bot:'#e8d3a6',dark:0,rays:0,whale:[0,999,999],ratio:1});
MAT.colada={n:'Piña colada',pl:'Piña coladas',c:'#fff1c0'};
PRED.push([]);
const isLand=()=>!!(LV[level]&&LV[level].land);

// Things to eat. len is in U. hyd: how much it wets you. mv: how it moves.
const FOOD={
 crab:{n:'sand crab',len:.22,hp:6,hyd:8,mv:'scuttle'},
 flea:{n:'sand hopper',len:.08,hp:2,hyd:3,mv:'hop'},
 gull:{n:'seagull',len:.4,hp:10,hyd:4,mv:'gull'},
 hotdog:{n:'hot dog',len:.3,hp:12,hyd:-4},
 fries:{n:'fries',len:.22,hp:9,hyd:-6},
 icecream:{n:'ice cream',len:.2,hp:8,hyd:12},
 taco:{n:'fish taco',len:.24,hp:11,hyd:2},
 bucket:{n:'bait bucket',len:.32,hp:16,hyd:14},
 melon:{n:'watermelon slice',len:.26,hp:8,hyd:18},
};
const BAR_Y=-64,BEACH_W=6.5;
let land=null;
function landBegin(){
  const U=sq.L;
  land={U,hyd:100,fishers:[],casts:[],food:[],pools:[],props:[],spawnT:rnd(28,36),drink:null,seed:Math.random()*1000,warnDry:0};
  const L=land;
  sq.x=0;sq.y=0;sq.a=-Math.PI/2;sq.ta=sq.a;
  for(const a of sq.arms)for(const p of a.p){p.x=sq.x;p.y=sq.y+.3*U}
  // tide pools, a beach shower, umbrellas, towels, sandcastles, palms
  for(let i=0;i<6;i++)L.pools.push({x:rnd(-4.5,4.5),y:-8-i*8.5+rnd(-2,2),r:rnd(.8,1.1)});
  L.pools.push({x:rnd(-3,3),y:-55,r:.7,shower:1});
  for(let i=0;i<44;i++){const y=rnd(-56,-3),x=rnd(-5.8,5.8);if(L.pools.some(p=>hyp(p.x-x,p.y-y)<2))continue;
    const k=['umbrella','umbrella','towel','towel','castle','palm','towel'][i%7];L.props.push({k,x,y,r:k==='umbrella'?.6:k==='castle'?.4:k==='palm'?.25:0,c:['#ff6a4d','#2a8ad8','#ffd23a','#3ac08a','#e84a9a'][i%5],a:rnd(0,TAU)})}
  L.props.push({k:'tower',x:-5,y:-30,r:.5});
  // Fishermen along the way (rods cast hooks; netters swing landing nets up close), one guarding the bar.
  [[-11,'rod'],[-21,'rod'],[-30,'net'],[-38,'rod'],[-46,'rod'],[-52,'net'],[-58,'rod']].forEach(([y,k])=>addFisher(k,rnd(-4.5,4.5),y+rnd(-2,2)));
  // Food: crabs and hoppers on the wet sand, picnic leftovers further up, gulls everywhere.
  for(let i=0;i<90;i++){const y=rnd(-58,-2);const ks=y>-12?['crab','crab','flea','gull','melon']:['crab','flea','gull','hotdog','fries','icecream','taco','melon','gull'];addFood(ks[Math.random()*ks.length|0],rnd(-5.8,5.8),y)}
  cam.view=U*4.6;cam.x=0;cam.y=-U*.8;ppm=Math.min(W,H)/cam.view;viewR=hyp(W,H)/2/ppm;
  $('abil').style.display='none';
}
function addFisher(k,x,y,walk){land.fishers.push({k,x,y,a:Math.PI/2,st:'idle',t:rnd(1,3),stun:0,hit:0,drop:0,walk:walk||0,bob:rnd(0,TAU)})}
function addFood(k,x,y){const f=FOOD[k];land.food.push({k,f,x,y,a:rnd(0,TAU),t:rnd(0,9),len:f.len*rnd(.85,1.15),v:0,fly:0,cd:0,hue:rnd(0,1)})}

function updateLand(dt){
  const L=land,U=L.U,S=ST(),dg=danger(),bk=bulk();
  lvT+=dt;
  // movement: a slow crawl on kelp-soled arms; a double tap lunges a few body lengths
  const thr=sq.thr||1,tr=3.2*S.turn*dt;
  if(!trap&&!L.drink)sq.a+=clamp(angDiff(sq.a,sq.ta),-tr,tr);
  const crawl=U*(.35+.55*thr)*Math.sqrt(S.speed)*speedMul()*(sq.hold?.6:1),lunge=U*3.2*Math.sqrt(S.dash);
  sq.v=lerp(sq.v,trap||L.drink?0:sq.dash>0?lunge:crawl,1-Math.exp(-dt*(sq.dash>0?12:4)));
  if(!trap){sq.x+=(Math.cos(sq.a)*sq.v+sq.kx)*dt;sq.y+=(Math.sin(sq.a)*sq.v+sq.ky)*dt}
  sq.kx*=Math.exp(-dt*5);sq.ky*=Math.exp(-dt*5);
  sq.x=clamp(sq.x,-BEACH_W*U,BEACH_W*U);sq.y=clamp(sq.y,(BAR_Y+1.7)*U,1.2*U);
  for(const p of L.props)if(p.r){const d=hyp(sq.x-p.x*U,sq.y-p.y*U),m=(p.r+.25)*U;if(d<m){const a=Math.atan2(sq.y-p.y*U,sq.x-p.x*U);sq.x=p.x*U+Math.cos(a)*m;sq.y=p.y*U+Math.sin(a)*m}}
  sq.dash-=dt;sq.dashCd-=dt;sq.inv-=dt;sq.hurt-=dt;sq.eat-=dt;sq.lastHit+=dt;
  sq.en=Math.min(100,sq.en+12*dt);
  sq.armK=1+.45*bk;updArms(sq,dt);updateHold(dt);updateAbil(dt);
  // drying out: the hydro-gel tank buys time, tide pools and the beach shower top you up
  let wet=0;for(const p of L.pools)if(hyp(sq.x-p.x*U,sq.y-p.y*U)<p.r*U*(p.shower?1.4:1))wet=1;
  if(sq.y>.6*U)wet=1;
  L.hyd=clamp(L.hyd+(wet?38:-(1.25+(sq.dash>0?2:0)+.6*dg))*dt,0,100);
  if(L.hyd<=0){sq.hp-=6*dt;sq.hurt=.1;if(sq.hp<=0){die('Dried out on the hot sand');return}}
  else if(L.hyd<25&&T-L.warnDry>8){L.warnDry=T;toast('You are drying out! Find a tide pool');sfx.warn()}
  if(sq.lastHit>4&&L.hyd>50)sq.hp=Math.min(100,sq.hp+2*dt);
  if(sq.hp<30){hbT-=dt;if(hbT<=0){hbT=.95;sfx.heart()}}
  // noise: same rules as the sea. Fishermen notice a noisy squid from further away.
  if(sq.dash>0)heat+=70*dt;
  heat+=((10+40*thr*thr)*(perk('quiet')?.85:1)+22*dg-heat)*(1-Math.exp(-dt*.3));heat=clamp(heat,0,100);
  const stg=dg>=1?2:dg>0?1:0;
  if(stg>dgStage){dgStage=stg;toast(stg===1?'Word is spreading: more fishermen are coming down the beach':'Every fisherman on the beach is after you!');sfx.warn()}
  // more fishermen wander down the longer you take
  L.spawnT-=dt*(1+1.6*dg);
  if(L.spawnT<=0){L.spawnT=rnd(26,36);const sd=Math.random()<.5?-1:1;addFisher(Math.random()<.35?'net':'rod',sd*(BEACH_W+1),sq.y/U-rnd(2,5),1);toast('Another fisherman is coming down the beach')}
  updateFood(dt);
  updateFishers(dt);
  if(state!=='play')return;
  if(trap)updateLineTrap(dt);
  if(state!=='play')return;
  updateBar(dt);
  for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}
  parts=parts.filter(p=>p.life>0);
  for(const t of texts){t.y-=U*.4*dt;t.life-=dt}
  texts=texts.filter(t=>t.life>0);
  shake=Math.max(0,shake-dt);hurtFlash=Math.max(0,hurtFlash-dt);
  // camera
  // near the bar the camera pans up so you can see it under the HUD
  const nb=clamp(1-(sq.y/U-(BAR_Y+2))/8,0,1),tx=lerp(sq.x+Math.cos(sq.a)*U*.4,0,nb*.5),ty=lerp(sq.y+Math.sin(sq.a)*U*.4-U*.3,(BAR_Y+.6)*U,nb*.75);
  cam.view=lerp(cam.view,U*4.6,1-Math.exp(-dt*2));cam.x=lerp(cam.x,tx,1-Math.exp(-dt*3));cam.y=lerp(cam.y,ty,1-Math.exp(-dt*3));
  ppm=Math.min(W,H)/cam.view;viewR=hyp(W,H)/2/ppm;
  if(matsHave>=LV[level].need&&!L.drink)levelDone();
}
function updateFood(dt){
  const L=land,U=L.U;
  for(const f of L.food){
    f.t+=dt;f.cd-=dt;const x=f.x*U,y=f.y*U,d=hyp(sq.x-x,sq.y-y),away=Math.atan2(y-sq.y,x-sq.x);
    if(f.f.mv==='scuttle'){ // crabs run sideways and dig in
      if(d<2.2*U){f.a=away;f.v=U*.9}else{f.v=lerp(f.v,0,dt*2);if(Math.random()<dt*.4)f.a=rnd(0,TAU)}
    }else if(f.f.mv==='hop'){if(f.cd<=0&&(d<1.5*U||Math.random()<dt*.3)){f.cd=rnd(.4,1);f.a=d<1.5*U?away+rnd(-.6,.6):rnd(0,TAU);f.v=U*2.2}f.v=lerp(f.v,0,dt*6)}
    else if(f.f.mv==='gull'){
      if(f.fly>0){f.fly-=dt;f.v=U*2.6;if(f.fly<=0){f.v=0}}
      else if(d<(2+heat/60)*U){f.fly=rnd(1.2,2);f.a=away+rnd(-.5,.5);if(Math.random()<.3)sfx.gull()}
      else{f.v=lerp(f.v,U*.15*(Math.sin(f.t*.8+f.hue*9)>0),dt*3);if(Math.random()<dt*.5)f.a+=rnd(-1,1)}
    }
    if(f.v){f.x+=Math.cos(f.a)*f.v*dt/U;f.y+=Math.sin(f.a)*f.v*dt/U;f.x=clamp(f.x,-BEACH_W-1,BEACH_W+1);f.y=clamp(f.y,BAR_Y+3,1)}
  }
  // grab: anything within reach of your arms, one at a time
  if(!sq.hold&&!trap&&strikeCd<=0&&!L.drink){
    const R=U*.85*ST().reach**.5;let best=null,bd=1e9;
    for(const f of L.food){if(f.fly>0)continue;const d=hyp(f.x*U-sq.x,f.y*U-sq.y);if(d<R&&d<bd){bd=d;best=f}}
    if(best){L.food.splice(L.food.indexOf(best),1);strikeCd=.4;const c={k:best.k,land:1,f:best.f,x:best.x*U,y:best.y*U,a:best.a,t:0,len:best.len*U,hue:best.hue};
      sq.hold={c,t:0,len0:c.len,x0:c.x,y0:c.y,reel:.25,dur:(.8+best.f.len*2)/ST().eat/(perk('gulp')?1.2:1)};sq.eat=.5;snatch(c.x,c.y,c.len);sfx.squeeze()}
  }
  if(L.food.length<70&&Math.random()<dt*.6){const ks=['crab','flea','gull','hotdog','fries','icecream','taco','melon'];addFood(ks[Math.random()*ks.length|0],rnd(-5.8,5.8),sq.y/L.U-rnd(4,10))}
}
// Called by finishHold on land.
function landAte(c){
  const L=land,f=c.f;stat('meals');
  sq.hp=Math.min(100,sq.hp+f.hp);L.hyd=clamp(L.hyd+f.hyd,0,100);addStr(.006);healInj(.03);sfx.eat(.4);
  texts.push({x:c.x,y:c.y,t:`${f.n}${f.hyd>=10?' · refreshing':f.hyd<0?' · salty':''}`,c:'#ffe7a0',life:1.2});
}
function updateFishers(dt){
  const L=land,U=L.U,see=(5.5+4*heat/100)*U*(hidden()?.4:1);
  for(const h of L.fishers){
    h.t-=dt;h.stun-=dt;h.hit-=dt;
    const x=h.x*U,y=h.y*U,dx=sq.x-x,dy=sq.y-y,d=hyp(dx,dy),toS=Math.atan2(dy,dx);
    if(h.walk&&h.st!=='down'){const tx=clamp(sq.x/U,-BEACH_W+.5,BEACH_W-.5);if(Math.abs(h.x-tx)>3){h.x+=Math.sign(tx-h.x)*1.1*dt}else h.walk=0}
    if(h.stun>0){h.st='down';continue}else if(h.st==='down'){h.st='idle';h.t=1.5}
    if(h.st!=='cast')h.a+=clamp(angDiff(h.a,toS),-2*dt,2*dt);
    // A lunge knocks a fisherman flat; he drops his bait bucket the first time.
    if(sq.dash>0&&d<.7*U&&h.hit<=0){h.hit=1;h.stun=4;shake=.3;sfx.hit();stat('battles');texts.push({x,y,t:'Knocked flat!',c:'#fff2c0',life:1.3});
      if(!h.drop){h.drop=1;addFood('bucket',h.x+rnd(-.5,.5),h.y+.6)}
      if(trap&&trap.h===h){trap.prog=100;struggle(false)}continue}
    if(h.k==='rod'){
      if(h.st==='idle'&&h.t<=0&&d<see&&!trap&&!L.drink){h.st='cast';h.t=.9;h.tx=sq.x+Math.cos(sq.a)*sq.v*.9;h.ty=sq.y+Math.sin(sq.a)*sq.v*.9;sfx.click(.15)}
      else if(h.st==='cast'&&h.t<=0){h.st='wait';h.t=rnd(3.2,4.8)/enemyRate();L.casts.push({h,x0:x,y0:y,tx:h.tx,ty:h.ty,t:0,fly:.7,stay:1.8,r:.42*U})}
      else if(h.st==='wait'&&h.t<=0)h.st='idle';
    }else{
      if(h.st==='idle'&&d<1.9*U&&h.t<=0){h.st='swing';h.t=.65;sfx.warn()}
      else if(h.st==='swing'&&h.t<=0){h.st='idle';h.t=rnd(1.6,2.4);
        if(d<2.1*U&&sq.inv<=0){damage(11,x,y,'Scooped into a fisherman\'s landing net');sq.kx=Math.cos(toS)*U*4;sq.ky=Math.sin(toS)*U*4}}
    }
  }
  for(const c of L.casts){
    c.t+=dt;
    if(c.t>=c.fly&&!c.landed){c.landed=1;sfx.click(.2)}
    if(c.landed&&!trap&&!L.drink&&sq.inv<=0&&hyp(sq.x-c.tx,sq.y-c.ty)<c.r+sq.L*.12){trap={k:'line',h:c.h,prog:0};c.done=1;toast('Hooked by a fisherman! Tap fast to thrash free');sfx.bite();shake=.4;sq.hold=null}
    if(c.t>c.fly+c.stay)c.done=1;
  }
  L.casts=L.casts.filter(c=>!c.done);
}
function updateLineTrap(dt){
  const t=trap,h=t.h,U=land.U,x=h.x*U,y=h.y*U,d=hyp(sq.x-x,sq.y-y);
  t.prog=Math.max(0,t.prog-dt*6);
  if(d>.8*U){const a=Math.atan2(y-sq.y,x-sq.x);sq.x+=Math.cos(a)*U*1.1*dt;sq.y+=Math.sin(a)*U*1.1*dt}
  sq.a+=Math.sin(T*10)*dt*3;
  t.dmgT=(t.dmgT||0)-dt;
  if(t.dmgT<=0){t.dmgT=1;sq.inv=0;damage(d<.9*U?10:4,x,y,'Reeled in and dropped in a fisherman\'s cooler')}
}
// The tiki bar: get to the counter and your arms do the rest. Three piña coladas and you have made it.
function barPos(){return{x:0,y:(BAR_Y+1.6)*land.U}}
function updateBar(dt){
  const L=land,U=L.U,b=barPos();
  if(L.drink){L.drink.t+=dt;sq.a=lerp(sq.a,-Math.PI/2,.1);
    if(L.drink.t>=1.6){L.drink=null;matsHave++;stat('coladas');L.hyd=clamp(L.hyd+40,0,100);sq.hp=Math.min(100,sq.hp+20);sfx.mat();
      texts.push({x:sq.x,y:sq.y-U*.5,t:`Piña colada ${matsHave}/3`,c:'#fff1c0',life:1.8});toast(matsHave<3?'Delicious. Another one!':'Paradise.')}
    return}
  if(matsHave<3&&!trap&&hyp(sq.x-b.x,sq.y-b.y)<1.8*U&&!sq.hold){L.drink={t:0,i:matsHave};sfx.squeeze();if(matsHave===0)toast('Bartender! Piña colada, please')}
}

/* ---------- drawing ---------- */
const hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
function drawLandBG(){
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#e8d3a6';ctx.fillRect(0,0,W,H);
}
function drawLandWorld(){
  const L=land,U=L.U,x0=cam.x-viewR,x1=cam.x+viewR,y0=cam.y-viewR,y1=cam.y+viewR;
  // sand specks
  const g=U*.5;ctx.fillStyle='rgba(150,115,70,.25)';
  for(let gx=Math.floor(x0/g);gx<=x1/g;gx++)for(let gy=Math.floor(y0/g);gy<=y1/g;gy++){const h=hash(gx,gy);if(h<.6)ctx.fillRect((gx+h)*g,(gy+hash(gy,gx))*g,U*.03,U*.03)}
  // dunes beyond the beach edges
  ctx.fillStyle='#cdb27e';ctx.fillRect(x0,y0,(-BEACH_W-.6)*U-x0,y1-y0);ctx.fillRect((BEACH_W+.6)*U,y0,x1-(BEACH_W+.6)*U,y1-y0);
  ctx.fillStyle='#7a9a4a';for(let gy=Math.floor(y0/U);gy<=y1/U;gy++)for(const sd of[-1,1]){const hx=sd*(BEACH_W+1.4+hash(gy,sd)*2)*U;ctx.beginPath();ctx.arc(hx,gy*U,U*.25,0,TAU);ctx.fill()}
  // wet sand, foam and the sea
  if(y1>-.5*U){
    ctx.fillStyle='#c9ad7c';ctx.fillRect(x0,.2*U,x1-x0,y1);
    ctx.fillStyle=lg(.8*U,y1,['#3a9ac0','#1e6a90']);ctx.beginPath();ctx.moveTo(x0,y1+U);for(let x=x0;x<=x1;x+=U*.25)ctx.lineTo(x,(.9+.15*Math.sin(x/U*1.3+T*1.2))*U);ctx.lineTo(x1,y1+U);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=U*.06;ctx.beginPath();for(let x=x0;x<=x1;x+=U*.25)ctx.lineTo(x,(.85+.15*Math.sin(x/U*1.3+T*1.2))*U);ctx.stroke();
  }
  // boardwalk and the tiki bar
  ctx.fillStyle='#9a6a3a';ctx.fillRect(x0,(BAR_Y-6)*U,x1-x0,6.6*U);
  ctx.strokeStyle='rgba(60,35,15,.6)';ctx.lineWidth=U*.03;for(let y=BAR_Y-6;y<BAR_Y+.6;y+=.45){ctx.beginPath();ctx.moveTo(x0,y*U);ctx.lineTo(x1,y*U);ctx.stroke()}
  drawBar();
  // tide pools and the shower
  for(const p of L.pools){const x=p.x*U,y=p.y*U,r=p.r*U;
    if(p.shower){ctx.fillStyle='rgba(150,210,240,.35)';ctx.beginPath();ctx.arc(x,y,r*1.4,0,TAU);ctx.fill();ctx.fillStyle='#888';ctx.beginPath();ctx.arc(x,y,r*.18,0,TAU);ctx.fill();
      ctx.fillStyle='rgba(220,245,255,.8)';for(let i=0;i<10;i++){const a=i/10*TAU+T*2,rr=r*(.3+.9*((T*1.5+i*.37)%1));ctx.beginPath();ctx.arc(x+Math.cos(a)*rr,y+Math.sin(a)*rr,U*.03,0,TAU);ctx.fill()}continue}
    ctx.fillStyle='#8a7a6a';for(let i=0;i<9;i++){const a=i/9*TAU;ctx.beginPath();ctx.arc(x+Math.cos(a)*r,y+Math.sin(a)*r*.75,r*.22,0,TAU);ctx.fill()}
    ctx.fillStyle=lg(y-r,y+r,['#5ac0d8','#1e7a98']);ctx.beginPath();ctx.ellipse(x,y,r,r*.72,0,0,TAU);ctx.fill();
    ctx.fillStyle='#ff7a4a';ctx.beginPath();ctx.arc(x+r*.4,y+r*.2,r*.1,0,TAU);ctx.fill();ctx.fillStyle='#6a2a8a';ctx.beginPath();ctx.arc(x-r*.35,y-r*.1,r*.08,0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=U*.02;ctx.beginPath();ctx.ellipse(x-r*.2,y-r*.2,r*.35,r*.12,.3,0,TAU*.3);ctx.stroke()}
  // props
  for(const p of L.props){const x=p.x*U,y=p.y*U;
    if(p.k==='towel'){ctx.save();ctx.translate(x,y);ctx.rotate(p.a);ctx.fillStyle=p.c;ctx.fillRect(-.45*U,-.22*U,.9*U,.44*U);ctx.fillStyle='rgba(255,255,255,.6)';for(let i=0;i<3;i++)ctx.fillRect((-.4+i*.32)*U,-.22*U,.08*U,.44*U);
      // a sunbather, who sits up and stares as you crawl past
      const near=hyp(sq.x-x,sq.y-y)<2*U;ctx.fillStyle='#e8b088';ctx.beginPath();ctx.ellipse(near?-.2*U:0,0,(near?.2:.32)*U,.11*U,0,0,TAU);ctx.fill();ctx.beginPath();ctx.arc(near?-.42*U:-.38*U,0,.1*U,0,TAU);ctx.fill();
      ctx.fillStyle=p.c==='#ffd23a'?'#2a8ad8':'#ffd23a';ctx.fillRect(-.05*U,-.1*U,.12*U,.2*U);ctx.restore();
      if(near&&Math.sin(T*3+p.a)>.6){ctx.fillStyle='#fff';ctx.font=`700 ${U*.22}px Barlow`;ctx.textAlign='center';ctx.fillText(p.a>3?'Whoa!':'Is that a squid?',x,y-.4*U)}}
    else if(p.k==='castle'){ctx.fillStyle='#d8b880';ctx.fillRect(x-.35*U,y-.25*U,.7*U,.5*U);ctx.fillStyle='#c8a468';for(const [dx,dy] of[[-.35,-.25],[.35,-.25],[-.35,.25],[.35,.25]]){ctx.beginPath();ctx.arc(x+dx*U,y+dy*U,.14*U,0,TAU);ctx.fill()}ctx.fillStyle='#ff4a4a';ctx.fillRect(x,y-.5*U,.12*U,.08*U)}
    else if(p.k==='tower'){ctx.fillStyle='#e8e0d0';ctx.fillRect(x-.5*U,y-.5*U,U,U);ctx.fillStyle='#ff3a2a';ctx.fillRect(x-.5*U,y-.5*U,U,.2*U);ctx.fillStyle='#333';ctx.font=`700 ${U*.18}px Barlow Condensed`;ctx.textAlign='center';ctx.fillText('LIFEGUARD',x,y+.1*U)}
  }
  // casts in flight and on the sand
  for(const c of L.casts){const f=clamp(c.t/c.fly,0,1),hx=lerp(c.x0,c.tx,f),hy=lerp(c.y0,c.ty,f)-Math.sin(f*Math.PI)*U*1.2;
    if(!c.landed){ctx.strokeStyle=`rgba(255,40,30,${.5+.4*Math.sin(T*20)})`;ctx.lineWidth=U*.03;ctx.setLineDash([U*.1,U*.07]);ctx.beginPath();ctx.arc(c.tx,c.ty,c.r,0,TAU);ctx.stroke();ctx.setLineDash([])}
    else{ctx.fillStyle='rgba(255,60,40,.18)';ctx.beginPath();ctx.arc(c.tx,c.ty,c.r,0,TAU);ctx.fill()}
    ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=U*.012;ctx.beginPath();ctx.moveTo(c.x0,c.y0);ctx.quadraticCurveTo((c.x0+hx)/2,(c.y0+hy)/2-U*.5,hx,hy);ctx.stroke();
    ctx.strokeStyle='#ddd';ctx.lineWidth=U*.03;ctx.beginPath();ctx.arc(hx,hy,U*.07,0,Math.PI*1.3);ctx.stroke()}
  if(trap&&trap.k==='line'){const h=trap.h;ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=U*.015;ctx.beginPath();ctx.moveTo(h.x*U,h.y*U);ctx.lineTo(sq.x,sq.y);ctx.stroke()}
  for(const f of L.food)drawFood({k:f.k,x:f.x*U,y:f.y*U,a:f.a,t:f.t,len:f.len*U,fly:f.fly,v:f.v,hue:f.hue});
  for(const h of L.fishers)drawFisher(h);
  // umbrellas and palms over the top of everything on the ground
  for(const p of L.props){const x=p.x*U,y=p.y*U;
    if(p.k==='umbrella'){for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#fff':p.c;ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,.75*U,i/8*TAU+p.a,(i+1)/8*TAU+p.a);ctx.fill()}ctx.fillStyle='#555';ctx.beginPath();ctx.arc(x,y,.06*U,0,TAU);ctx.fill()}
    else if(p.k==='palm'){ctx.fillStyle='#2e6a2a';for(let i=0;i<7;i++){const a=i/7*TAU+p.a+Math.sin(T+i)*.05;ctx.beginPath();ctx.ellipse(x+Math.cos(a)*.55*U,y+Math.sin(a)*.55*U,.6*U,.16*U,a,0,TAU);ctx.fill()}ctx.fillStyle='#6a4a2a';ctx.beginPath();ctx.arc(x,y,.18*U,0,TAU);ctx.fill()}
  }
}
function drawBar(){
  const U=land.U,b=barPos(),y=BAR_Y*U;
  ctx.fillStyle='#7a5a2a';ctx.fillRect(-3.4*U,y-3*U,6.8*U,3*U);
  ctx.fillStyle='#c8a050';ctx.beginPath();ctx.moveTo(-3.8*U,y-3.4*U);ctx.lineTo(3.8*U,y-3.4*U);ctx.lineTo(3.4*U,y+.3*U);ctx.lineTo(-3.4*U,y+.3*U);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(120,80,20,.6)';ctx.lineWidth=U*.04;for(let i=-7;i<=7;i++){ctx.beginPath();ctx.moveTo(i*.5*U,y-3.3*U);ctx.lineTo(i*.46*U,y+.3*U);ctx.stroke()}
  ctx.fillStyle='#5a3a18';ctx.fillRect(-3*U,y+.3*U,6*U,.7*U);
  ctx.fillStyle='#ffe9b0';ctx.font=`700 ${U*.5}px "Barlow Condensed",sans-serif`;ctx.textAlign='center';ctx.fillText('TIKI BAR',0,y-1.2*U);
  ctx.font=`600 ${U*.2}px Barlow,sans-serif`;ctx.fillText('PIÑA COLADAS · CEPHALOPODS WELCOME',0,y-.7*U);
  // bartender
  ctx.fillStyle='#e8b088';ctx.beginPath();ctx.arc(0,y-.1*U,.22*U,0,TAU);ctx.fill();ctx.fillStyle='#3a8a5a';ctx.beginPath();ctx.ellipse(0,y+.15*U,.4*U,.2*U,0,0,TAU);ctx.fill();
  // stools and the drinks waiting on the counter
  for(let i=-2;i<=2;i++){ctx.fillStyle='#3a2a1a';ctx.beginPath();ctx.arc(i*1.2*U,y+1.4*U,.2*U,0,TAU);ctx.fill()}
  for(let i=0;i<3;i++){if(i<matsHave)continue;const gx=(i-1)*1.2*U,gy=y+.65*U;const sip=land.drink&&land.drink.i===i;
    drawColada(sip?lerp(gx,sq.x,.3):gx,sip?lerp(gy,sq.y,.3):gy,U*.28,sip?1-land.drink.t/1.6:1);glow(gx,gy,U*.5,'#fff1c0',.35)}
}
function drawColada(x,y,r,fill){
  ctx.fillStyle='rgba(220,240,255,.5)';ctx.beginPath();ctx.moveTo(x-r*.6,y-r);ctx.lineTo(x+r*.6,y-r);ctx.lineTo(x+r*.25,y+r*.3);ctx.lineTo(x-r*.25,y+r*.3);ctx.fill();
  if(fill>0){ctx.fillStyle='#fff4d8';ctx.beginPath();const t=y+r*.3-(r*1.3)*fill;ctx.moveTo(x-r*(.25+.35*fill),t);ctx.lineTo(x+r*(.25+.35*fill),t);ctx.lineTo(x+r*.25,y+r*.3);ctx.lineTo(x-r*.25,y+r*.3);ctx.fill()}
  ctx.fillStyle='#e8e8f0';ctx.fillRect(x-r*.06,y+r*.3,r*.12,r*.5);ctx.fillRect(x-r*.35,y+r*.75,r*.7,r*.1);
  ctx.fillStyle='#ffd23a';ctx.beginPath();ctx.arc(x+r*.55,y-r*.9,r*.28,0,TAU);ctx.fill();ctx.fillStyle='#e8303a';ctx.beginPath();ctx.arc(x-r*.3,y-r*1.05,r*.14,0,TAU);ctx.fill();
  ctx.strokeStyle='#ff6ab0';ctx.lineWidth=r*.08;ctx.beginPath();ctx.moveTo(x,y-r*.6);ctx.lineTo(x+r*.3,y-r*1.6);ctx.stroke();
}
function drawFood(c){
  const r=c.len;ctx.save();ctx.translate(c.x,c.y);
  switch(c.k){
    case 'crab':{ctx.rotate(c.a+Math.PI/2);ctx.strokeStyle='#c8501a';ctx.lineWidth=r*.08;ctx.lineCap='round';
      for(const sg of[-1,1])for(let i=0;i<3;i++){const w=Math.sin(c.t*20+i)*.1*(c.v>0);ctx.beginPath();ctx.moveTo(sg*r*.25,(i-1)*r*.15);ctx.lineTo(sg*r*.55,(i-1)*r*.2+w*r);ctx.stroke()}
      ctx.fillStyle='#e86a2a';ctx.beginPath();ctx.ellipse(0,0,r*.32,r*.24,0,0,TAU);ctx.fill();
      for(const sg of[-1,1]){ctx.beginPath();ctx.arc(sg*r*.3,-r*.35,r*.12,0,TAU);ctx.fill()}ctx.fillStyle='#111';ctx.beginPath();ctx.arc(-r*.08,-r*.22,r*.04,0,TAU);ctx.arc(r*.08,-r*.22,r*.04,0,TAU);ctx.fill();break}
    case 'flea':ctx.fillStyle='#b89a70';ctx.beginPath();ctx.ellipse(0,0,r*.5,r*.25,c.a,0,TAU);ctx.fill();break;
    case 'gull':{ctx.rotate(c.a);const fl=c.fly>0?Math.sin(c.t*18)*.5:0;ctx.fillStyle='#9aa4ac';
      for(const sg of[-1,1]){ctx.beginPath();ctx.ellipse(-r*.05,sg*r*(c.fly>0?.45:.15),r*(c.fly>0?.18:.25),r*(c.fly>0?.5+fl*.2:.12),0,0,TAU);ctx.fill()}
      ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(0,0,r*.35,r*.14,0,0,TAU);ctx.fill();ctx.beginPath();ctx.arc(r*.32,0,r*.1,0,TAU);ctx.fill();
      ctx.fillStyle='#ffb020';ctx.beginPath();ctx.moveTo(r*.4,-r*.03);ctx.lineTo(r*.55,0);ctx.lineTo(r*.4,r*.03);ctx.fill();ctx.fillStyle='#222';ctx.fillRect(-r*.4,-r*.06,r*.1,r*.12);break}
    case 'hotdog':ctx.rotate(c.a);ctx.fillStyle='#e8b060';ctx.beginPath();ctx.ellipse(0,0,r*.5,r*.18,0,0,TAU);ctx.fill();ctx.fillStyle='#b8402a';ctx.beginPath();ctx.ellipse(0,0,r*.55,r*.09,0,0,TAU);ctx.fill();
      ctx.strokeStyle='#ffd020';ctx.lineWidth=r*.04;ctx.beginPath();for(let i=0;i<8;i++)ctx.lineTo(-r*.4+i*r*.11,(i%2?-1:1)*r*.04);ctx.stroke();break;
    case 'fries':ctx.rotate(c.a*.2);ctx.fillStyle='#ffd23a';for(let i=0;i<6;i++)ctx.fillRect(-r*.3+i*r*.1,-r*.45-(i%3)*r*.06,r*.07,r*.4);ctx.fillStyle='#d8202a';ctx.fillRect(-r*.35,-r*.15,r*.7,r*.45);ctx.fillStyle='#ffd23a';ctx.font=`700 ${r*.3}px Barlow`;ctx.textAlign='center';ctx.fillText('M',0,r*.18);break;
    case 'icecream':ctx.fillStyle='#d89a50';ctx.beginPath();ctx.moveTo(-r*.2,-r*.05);ctx.lineTo(r*.2,-r*.05);ctx.lineTo(0,r*.5);ctx.fill();ctx.fillStyle=c.hue<.5?'#ffb0c8':'#a8e0ff';ctx.beginPath();ctx.arc(0,-r*.15,r*.24,0,TAU);ctx.fill();ctx.fillStyle='#e8202a';ctx.beginPath();ctx.arc(0,-r*.38,r*.06,0,TAU);ctx.fill();break;
    case 'taco':ctx.rotate(c.a);ctx.fillStyle='#f0c060';ctx.beginPath();ctx.arc(0,0,r*.42,Math.PI,TAU);ctx.closePath();ctx.fill();ctx.fillStyle='#5ac040';ctx.beginPath();ctx.ellipse(0,-r*.05,r*.38,r*.08,0,0,TAU);ctx.fill();ctx.fillStyle='#f4f0e0';ctx.fillRect(-r*.25,-r*.12,r*.5,r*.05);break;
    case 'melon':ctx.rotate(c.a);ctx.fillStyle='#3a9a3a';ctx.beginPath();ctx.arc(0,0,r*.5,0,Math.PI);ctx.fill();ctx.fillStyle='#ff4a5a';ctx.beginPath();ctx.arc(0,0,r*.42,0,Math.PI);ctx.fill();ctx.fillStyle='#111';for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(-r*.25+i*r*.12,r*.15+(i%2)*r*.08,r*.025,0,TAU);ctx.fill()}break;
    case 'bucket':ctx.fillStyle='#e8e8e8';ctx.beginPath();ctx.arc(0,0,r*.42,0,TAU);ctx.fill();ctx.fillStyle='#3a7ab0';ctx.beginPath();ctx.arc(0,0,r*.34,0,TAU);ctx.fill();ctx.fillStyle='#c8d0d8';for(let i=0;i<4;i++){const a=i*1.6+c.t;ctx.beginPath();ctx.ellipse(Math.cos(a)*r*.15,Math.sin(a)*r*.15,r*.14,r*.05,a,0,TAU);ctx.fill()}break;
  }
  ctx.restore();
}
function drawFisher(h){
  const U=land.U,x=h.x*U,y=h.y*U;
  if(h.st==='swing'){ctx.strokeStyle=`rgba(255,40,30,${.5+.4*Math.sin(T*25)})`;ctx.lineWidth=U*.04;ctx.beginPath();ctx.arc(x,y,2*U,h.a-.9,h.a+.9);ctx.stroke()}
  ctx.save();ctx.translate(x,y);ctx.rotate(h.st==='down'?h.a+1.4:h.a);const s=U*.9;
  if(h.st==='down'){ctx.globalAlpha=.85}
  // cooler beside him
  ctx.fillStyle='#2a6ad0';ctx.fillRect(-s*.5,s*.25,s*.35,s*.25);ctx.fillStyle='#fff';ctx.fillRect(-s*.5,s*.25,s*.35,s*.06);
  // body from above: shoulders, arms, bucket hat
  ctx.fillStyle=h.k==='net'?'#5a6a3a':'#8a5a3a';ctx.beginPath();ctx.ellipse(0,0,s*.18,s*.32,0,0,TAU);ctx.fill();
  ctx.strokeStyle='#e8b088';ctx.lineWidth=s*.08;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,-s*.25);ctx.lineTo(s*.28,-s*.1);ctx.moveTo(0,s*.25);ctx.lineTo(s*.28,s*.05);ctx.stroke();
  ctx.fillStyle='#d8c890';ctx.beginPath();ctx.arc(0,0,s*.17,0,TAU);ctx.fill();ctx.fillStyle='#b8a870';ctx.beginPath();ctx.arc(0,0,s*.11,0,TAU);ctx.fill();
  if(h.k==='rod'){const raise=h.st==='cast'?Math.sin((.9-h.t)/.9*Math.PI)*.8:0;ctx.strokeStyle='#333';ctx.lineWidth=s*.035;ctx.beginPath();ctx.moveTo(s*.28,-s*.03);ctx.lineTo(s*(1.3-raise*.6),-s*.03-raise*s*.6);ctx.stroke()}
  else{const sw=h.st==='swing'?Math.sin((.65-h.t)/.65*Math.PI)*1.2:0;ctx.rotate(sw-.6);ctx.strokeStyle='#5a3a1a';ctx.lineWidth=s*.04;ctx.beginPath();ctx.moveTo(s*.28,0);ctx.lineTo(s*.9,0);ctx.stroke();
    ctx.strokeStyle='rgba(240,240,240,.8)';ctx.lineWidth=s*.02;ctx.beginPath();ctx.arc(s*1.1,0,s*.22,0,TAU);ctx.stroke()}
  ctx.restore();
  if(h.st==='down'){ctx.fillStyle='#fff';ctx.font=`700 ${U*.3}px Barlow`;ctx.textAlign='center';ctx.fillText('★ ★',x,y-U*.6+Math.sin(T*6)*U*.05)}
}
function landArrows(){
  const U=land.U,b=barPos();edgeArrow(b.x,b.y,'#ffe08a','Bar '+Math.round(hyp(b.x-sq.x,b.y-sq.y)/U)+' lengths');
  if(land.hyd<45){let best=null,bd=1e9;for(const p of land.pools){const d=hyp(p.x*U-sq.x,p.y*U-sq.y);if(d<bd){bd=d;best=p}}if(best)edgeArrow(best.x*U,best.y*U,'#5ac8ff','Water')}
  for(const h of land.fishers)if(h.st!=='down'&&hyp(h.x*U-sq.x,h.y*U-sq.y)<viewR*1.6)edgeArrow(h.x*U,h.y*U,'#ffd23a','Fisher');
}
function drawLandFrame(){
  drawLandBG();worldTx();drawLandWorld();
  drawArms(sq);if(sq.hold)drawFood(sq.hold.c);drawSquidBody(sq);drawSnatches();
  for(const p of parts){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.k==='bub'?'rgba(210,240,255,.6)':'rgba(255,200,180,.8)';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill()}
  ctx.globalAlpha=1;
  // a hot, bright day: drying out tints the screen
  ctx.setTransform(DPR,0,0,DPR,0,0);if(land.hyd<30){ctx.fillStyle=`rgba(255,190,90,${(30-land.hyd)/30*.25})`;ctx.fillRect(0,0,W,H)}
  drawGlows();drawHUDcanvas();landArrows();
  if(state==='play')updateHUD();
}
