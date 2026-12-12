/* Colossal: squid to California — main loop, title screen and start buttons */
'use strict';
/* ---------- main ---------- */
function frame(){
  ctx.setTransform(1,0,0,1,0,0);
  if(state==='win'){drawBeach();return}
  if(state==='title'||!sq){drawTitle();return}
  drawBG();worldTx();
  for(const p of inks){ctx.globalAlpha=clamp(p.life/p.max,0,1)*.7;ctx.fillStyle='#07040a';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill()}
  ctx.globalAlpha=1;
  for(const m of mats)drawMat(m);
  for(const c of creatures){if(hyp(c.x-cam.x,c.y-cam.y)<viewR+c.len)drawCreature(c)}
  for(const c of creatures)drawRing(c);
  for(const w of whales)drawWhale(w);
  drawArms(sq);if(sq.hold)drawCreature(sq.hold.c);drawSquidBody(sq);drawSnatches();drawAbilFx();
  for(const p of parts){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.k==='bub'?'rgba(210,240,255,.6)':'rgba(255,200,180,.8)';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill()}
  ctx.globalAlpha=1;
  drawDarkness();drawGlows();drawHUDcanvas();
  if(state==='play')updateHUD();
}
let last=performance.now(),SPD=1;
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!paused)for(let k=0;k<SPD;k++)update(dt);
  try{frame()}catch(e){console.error(e)}
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

function showTitle(){state='title';hideHud();$('title').classList.add('on');const s=load();$('contBtn').style.display=s&&s.level>0?'block':'none'}
$('startBtn').onclick=()=>{initAudio();sfx.ui();setSong(0);$('title').classList.remove('on');level=0;suit=0;sq=newSquid(.3);startLevel()};
$('contBtn').onclick=()=>{initAudio();const s=load();$('title').classList.remove('on');level=clamp(s.level,0,LV.length-1);suit=s.suit||level;sq=newSquid(s.L||.3,s.str||1);setSong(clamp(s.level,0,4));startLevel()};
// Test hook used by tests/smoke.js to drive the game headlessly.
window.__game={forceWhale(){spawnWhale()},get grabbing(){return !!grab},tap(){grabTap(false)},get target(){return LV[level].target},giant(){const o=PRED[level];PRED[level]=['rival'];spawnPredator();PRED[level]=o},get battle(){return battleI},get audio(){return AC&&AC.state},get heat(){return heat},set spd(v){SPD=v},steer(a,d){sq.ta=a;if(d)dash(a)},get mats(){return mats},get level(){return level},get state(){return state},get sq(){return sq},get whales(){return whales},get creatures(){return creatures},setLevel(l){level=l},ability(id){abCd[id]=0;useAbility(id)},use(id){useAbility(id)},get holding(){return !!sq.hold},hurt(n){sq.inv=0;damage(n,sq.x+1,sq.y,'test')},win(){level=4;sq.L=13;matsHave=9}};

// Installable web app: register the offline service worker when served over http(s).
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{})});
}
