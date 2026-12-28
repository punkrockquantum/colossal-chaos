/* Colossal: squid to California — game state, saving, UI cards, spawning, input, simulation and AI */
'use strict';
/* ---------- state ---------- */
let state='title',level=0,T=0,paused=false;
let sq,creatures=[],whales=[],mats=[],parts=[],rings=[],texts=[],inks=[],taps=[],snow=[];
let cam={x:0,y:0,view:2},ppm=100,viewR=10,shake=0,hurtFlash=0;
// goalL: this level's size goal: the level's own target, or 20% bigger than you start it, whichever is
// larger (capped at twice the target), so there is always some growing to do.
let lvT=0,dgStage=0,goalL=.9,heat=0,levelStartStr=1,predTimer=14,heatWarn=-99,matsHave=0,levelStartL=.3,whaleTimer=0,suit=0,winT=0,lastEnLow=0;
for(let i=0;i<140;i++)snow.push({x:Math.random(),y:Math.random(),z:rnd(.15,1),r:rnd(.4,1.6),s:rnd(.2,1)});

// Body plans: squid (8 arms + 2 long tentacles), cuttle (short arms + 2 tentacles), octopus (8 long arms),
// vampire (8 webbed arms + 2 long sticky filaments).
function newSquid(L,str=1,body='squid'){
  const s={x:0,y:0,a:0,ta:0,v:0,L,str,body,hp:100,en:100,dash:0,dashCd:0,inv:0,hurt:0,kx:0,ky:0,lastHit:99,eat:0,inj:0,wounds:[],hold:null,spots:[],arms:[]};
  for(let i=0;i<46;i++){const x=rnd(.03,.45),hw=.085*Math.sin(Math.PI*clamp((x+.02)/.52,0,1))**.6;s.spots.push({x,y:rnd(-hw,hw)*.9,r:rnd(.004,.012),p:rnd(0,TAU)})}
  const plan={squid:[10,[3,6],.46,11,.95,16,.075,1.1,.35],cuttle:[10,[3,6],.3,9,.6,12,.07,1,.3],octopus:[8,[],.95,15,0,0,.11,1.7,0],vampire:[10,[3,6],.5,11,1.35,18,.08,1.3,.2]}[body];
  const [N,tens,al,an,tl,tn,off,spr,tspr]=plan;
  for(let j=0;j<N;j++){const ten=tens.includes(j),n=ten?tn:an,f=j/(N-1)-.5;
    const arm={ten,len:ten?tl:al,n,off:f*off,spread:f*(ten?tspr:spr),ph:rnd(0,TAU),cut:0,p:[]};for(let i=0;i<=n;i++)arm.p.push({x:-i*.05*L,y:0});s.arms.push(arm)}
  return s;
}

/* ---------- save ---------- */
function save(){try{localStorage.setItem('colossal-chaos-save',JSON.stringify({level,L:sq.L,suit,str:sq.str,ceph}))}catch(e){}}
function load(){try{return JSON.parse(localStorage.getItem('colossal-chaos-save')||'null')}catch(e){return null}}
function clearSave(){try{localStorage.removeItem('colossal-chaos-save')}catch(e){}}
const saved=load();if(saved&&saved.level>0)$('contBtn').style.display='block';

/* ---------- UI ---------- */
let toastT=0;
function toast(t){$('toast').textContent=t;$('toast').style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').style.opacity=0,2200)}
function card(html,btns){
  const c=$('msgCard');c.innerHTML=html;
  btns.forEach(b=>{const e=document.createElement('button');e.type='button';e.className='btn'+(b.alt?' alt':'');e.textContent=b.t;e.onclick=()=>{initAudio();sfx.ui();b.f()};c.appendChild(e)});
  $('msg').classList.add('on');
}
function hideCard(){$('msg').classList.remove('on')}
function suitList(){return LV.filter(l=>l.part).map((l,i)=>`<li class="${i<suit?'done':''}"><b>${i<suit?'Built':'Needed'}</b> · ${l.part}</li>`).join('')}

function startLevel(){
  const l=LV[level];
  hideCard();state='intro';goalL=Math.max(l.target,Math.round(sq.L*1.5*10)/10);
  if(l.land){
    card(`<p class="k">${SPC().name} · Level ${level+1} of ${LV.length} · ${l.depth}</p><h2>${l.name}</h2>
     <p>You made it out of the sea. Your suit is on, your kelp soles grip the sand, and somewhere up the beach is a tiki bar.</p>
     <ul><li><b>Reach the tiki bar</b> at the top of the beach and drink 3 piña coladas</li><li><b>Eat</b> whatever you find: sand crabs, hoppers, seagulls, dropped hot dogs, fries, tacos, ice cream</li><li><b>Stay wet</b>: you dry out on the sand. Tide pools, the shower and juicy food top up your water</li><li><b>Fishermen</b> cast hooks where you are heading (watch for the red circle) and swing landing nets up close. Hooked? Tap fast to thrash free. Lunge (double tap) into one to knock him flat</li><li><b>Creep</b>: tap close to you to crawl quietly. Noise lets fishermen spot you from further away, and the longer you take, the more of them come down the beach</li></ul>`,
     [{t:'Crawl ashore',f:()=>{hideCard();beginPlay()}}]);
    return;
  }
  const hum=SPC().hum.filter(k=>HUM[k].from===level).map(k=>HUM[k].n.toLowerCase());
  card(`<p class="k">${SPC().name} · Level ${level+1} of ${LV.length} · ${l.depth}</p><h2>${l.name}</h2>
   ${level===0?`<p><i>${SPC().sci}</i>. ${SPC().fact}</p><p><b>${SPC().play}</b></p>`:''}${hum.length?`<p><b>New danger: humans.</b> Watch for the ${hum.join(' and ')}. If one traps you, tap fast to struggle free.</p>`:''}${levelDeaths?`<p><b>The sea shows mercy:</b> hunters and humans are ${Math.round(mercy()*100)}% weaker until you clear this level.</p>`:''}
   <ul><li><b>Grow</b> to ${fmtLen(goalL)} (now ${fmtLen(sq.L)})</li><li><b>Collect</b> ${l.need} × ${MAT[l.mat].n}${l.mat==='amber'?' (drifting, or dropped by beaten whales)':''}</li><li><b>Builds</b> ${l.part}</li><li><b>Move quietly</b>: tap close to your squid to creep, far away to swim fast, double tap to jet. Jets are loud. After about a minute your scent spreads and more hunters come, so do not dawdle</li><li><b>Jet power</b>: the bigger you grow, the harder your jet, up to this level's limit at ${fmtLen(goalL*1.2)}</li><li><b>Agility</b> ${Math.round((1-.75*bulk())*100)}%: the bigger you get, the slower you cruise and turn compared with everything else, and the easier you are to hit. Your jet is how a giant moves</li><li><b>Strength</b> ×${sq.str.toFixed(2)}: every meal raises it, beating bigger hunters raises it more</li></ul>
   <p>${level===0?'Swim close to anything smaller than you and your '+(SPC().body==='octopus'?'arms':'tentacles')+' shoot out, grab it and reel it in. Eating takes time: your arms are busy, you swim slower, and a hit makes you drop your meal. Red-ringed hunters are bigger than you and must be battled: double tap into one to grab on, tap fast to squeeze and double tap to bite. Dashing and growing big make noise that draws hunters.':'Sperm whales hunt more often from here on. The more noise you make, the more hunters come for you. Follow the glowing arrow to the next material.'}</p>`+abilityCard(),
   [{t:'Swim',f:()=>{hideCard();beginPlay()}}]);
}
function beginPlay(){
  state='play';levelStartL=sq.L;levelStartStr=sq.str;setSong(level);matsHave=0;creatures=[];whales=[];mats=[];parts=[];rings=[];texts=[];inks=[];
  sq.x=0;sq.y=0;sq.hp=100;sq.en=100;sq.dash=0;sq.inv=1.5;sq.kx=sq.ky=0;
  for(const a of sq.arms)for(const p of a.p){p.x=sq.x-.3*sq.L;p.y=sq.y}
  whaleTimer=LV[level].whale[1];heat=0;lvT=0;dgStage=0;sq.thr=1;predTimer=rnd(18,26);grab=null;slowmo=0;snatches=[];sq.hold=null;humans=[];spears=[];trap=null;humanTimer=rnd(35,50);resetAbilities();
  cam.view=sq.L*6.5;updateCam(0,true);
  $('hud').style.display='block';$('aud').style.display='flex';$('abil').style.display='flex';
  document.querySelector('.bar.en span').textContent=isLand()?'Lunge':'Jet';$('gJet').style.display=isLand()?'none':'';
  if(isLand()){landBegin();return}
  for(let i=0;i<28;i++)spawnCreature(true);
}

/* ---------- spawning ---------- */
function spawnCreature(near){
  const L=sq.L;
  let c=Object.entries(SP).filter(([k,s])=>s.lv.includes(level)&&s.max>=L*.08&&s.min<=L*1.6),giant=false;
  // Once you outgrow the real ocean, the biggest local prey turn up absurdly oversized too, so there is always food.
  if(c.length<3){c=Object.entries(SP).filter(([k,s])=>s.lv.includes(level)&&!s.hostile).sort((a,b)=>b[1].max-a[1].max).slice(0,3);giant=true;if(!c.length)return}
  const [k,s]=c[Math.random()*c.length|0];
  const lo=Math.max(s.min,L*.08),hi=Math.min(s.max,L*1.8);if(lo>hi&&!giant)return;
  let len=giant&&lo>=hi*.9?L*rnd(.1,.45):(Math.random()<.8&&lo<L*.7)?rnd(Math.max(lo,Math.min(L*.3,hi*.5)),Math.min(hi,L*.7)):rnd(lo,hi);
  if(s.hostile&&len>L*.85){if(lo>L*.75)return;len=rnd(lo,L*.75)}
  const a=rnd(0,TAU),d=near?rnd(viewR*.45,viewR*1.3):rnd(viewR*.85,viewR*1.4);
  const x=sq.x+Math.cos(a)*d,y=sq.y+Math.sin(a)*d,n=s.school?ri(s.school[0],s.school[1]):1,dir=rnd(0,TAU);
  const sid=n>1?++schoolId:0,look=makeLook(s);look.k=k;
  for(let i=0;i<n;i++){
    const l=len*rnd(.88,1.12);
    creatures.push({k,s,ls:n>1?look:Object.assign(makeLook(s),{k}),sid,len:l,x:x+rnd(-2,2)*l*1.5,y:y+rnd(-2,2)*l,a:dir+rnd(-.3,.3),wa:dir,t:rnd(0,9),wf:rnd(7,10),v:0,cd:0,bob:rnd(0,TAU)});
  }
}
function spawnMat(x,y){
  const L=sq.L;
  if(x===undefined){const a=rnd(0,TAU),d=rnd(11,20)*L;x=sq.x+Math.cos(a)*d;y=sq.y+Math.sin(a)*d}
  mats.push({x,y,type:LV[level].mat,t:rnd(0,9)});
}
function spawnWhale(){
  const a=rnd(0,TAU),d=viewR*(1.2+.3*ST().eye),len=sq.L*LV[level].ratio*rnd(.9,1.1);
  const w={x:sq.x+Math.cos(a)*d,y:sq.y+Math.sin(a)*d,a:a+Math.PI,len,maxhp:(70+25*level)*(.7+.3*sq.str)*enemyHp(),st:'hunt',stT:0,click:0,jaw:0,air:rnd(38,58),
    pat:1.8+level*.3,stun:0,hitCd:0,tail:0,flash:0,v:0,ca:0,scars:[],wr:[]};
  w.hp=w.maxhp;
  for(let i=0;i<14;i++)w.scars.push({x:rnd(.22,.48),y:rnd(-.085,.06),r:rnd(.005,.013),s:Math.random()<.35});
  for(let i=0;i<16;i++)w.wr.push({x:rnd(-.36,.15),y:rnd(-.06,.06),l:rnd(.02,.05)});
  whales.push(w);toast(ST().eye>=1.5?`Your eyes catch the glow of a sperm whale ${Math.round(d)} m away`:'Sperm whale clicks nearby…');sfx.whale();
}

/* ---------- input ---------- */
let lastTap=0,ltx=0,lty=0;
cv.addEventListener('pointerdown',e=>{
  e.preventDefault();if(AC&&AC.state!=='running'&&!paused)AC.resume();
  if(state!=='play'||paused)return;
  const now=performance.now(),sx=W/2+(sq.x-cam.x)*ppm,sy=H/2+(sq.y-cam.y)*ppm;
  const a=Math.atan2(e.clientY-sy,e.clientX-sx);
  taps.push({x:e.clientX,y:e.clientY,t:0,d:0});
  const dbl=now-lastTap<330&&hyp(e.clientX-ltx,e.clientY-lty)<110;
  if(trap){struggle(dbl);if(dbl){lastTap=0;taps[taps.length-1].d=1}else{lastTap=now;ltx=e.clientX;lty=e.clientY}return}
  if(grab){grabTap(dbl);if(dbl){lastTap=0;taps[taps.length-1].d=1}else{lastTap=now;ltx=e.clientX;lty=e.clientY}return}
  sq.ta=a;
  // Tap close to the squid to creep quietly, far away to swim at full speed.
  if(!dbl)sq.thr=clamp((hyp(e.clientX-sx,e.clientY-sy)-25)/(Math.min(W,H)*.3),.3,1);
  if(dbl){dash(a);lastTap=0;taps[taps.length-1].d=1}
  else{lastTap=now;ltx=e.clientX;lty=e.clientY}
},{passive:false});
cv.addEventListener('dblclick',e=>e.preventDefault());
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('visibilitychange',()=>{paused=document.hidden;if(AC){if(paused)AC.suspend();else AC.resume()}});

function dash(a){
  if(trap){struggle(true);return}
  if(grab){grabTap(true);return}
  if(sq.dashCd>0||denT>0)return;
  const cost=(22+10*dashPow())*(frenzyT>0?.5:1)*(has('burst')?.6:1);
  if(sq.en<cost){if(T-lastEnLow>1.5){toast('Jet is recharging');lastEnLow=T}return}
  sq.en-=cost;sq.dash=(.35+.25*dashPow())*(1-.3*sq.inj);sq.dashCd=has('burst')?.25:.45;sq.ta=a;sq.a+=clamp(angDiff(sq.a,a),-1.2*(1-.6*bulk()),1.2*(1-.6*bulk()));sq.hitWhale=false;
  sfx.dash();
  for(let i=0;i<10;i++)parts.push({x:sq.x-Math.cos(sq.a)*sq.L*.05,y:sq.y-Math.sin(sq.a)*sq.L*.05,vx:-Math.cos(sq.a)*sq.L*rnd(.5,2)+rnd(-.3,.3)*sq.L,vy:-Math.sin(sq.a)*sq.L*rnd(.5,2)+rnd(-.3,.3)*sq.L,life:rnd(.5,1.1),max:1.1,r:sq.L*rnd(.01,.03),k:'bub'});
}

/* ---------- update ---------- */
function updateCam(dt,snap){
  let near=false;for(const w of whales)if(hyp(w.x-sq.x,w.y-sq.y)<viewR*1.4&&w.st!=='leave')near=true;
  for(const c of creatures)if(c.body&&hyp(c.x-sq.x,c.y-sq.y)<viewR*1.4)near=true;
  // The camera pulls back much more slowly than you grow, across the whole game (not reset each level),
  // so the squid keeps looming larger; by the beach its tentacles trail off screen.
  let tv=Math.max(sq.L*2.2,1.95*(sq.L/.3)**.75)*(near?1.25:1);
  if(grab)tv=Math.max(tv,grab.o.len*1.5);
  cam.view=snap?tv:lerp(cam.view,tv,1-Math.exp(-dt*1.5));
  const lead=sq.L*.7;   // look ahead; a big squid's arms may trail off screen
  const tx=grab?(sq.x+grab.o.x)/2:sq.x+Math.cos(sq.a)*lead,ty=grab?(sq.y+grab.o.y)/2:sq.y+Math.sin(sq.a)*lead;
  if(snap){cam.x=tx;cam.y=ty}else{cam.x=lerp(cam.x,tx,1-Math.exp(-dt*3));cam.y=lerp(cam.y,ty,1-Math.exp(-dt*3))}
  ppm=Math.min(W,H)/cam.view;viewR=hyp(W,H)/2/ppm;
}
function damage(n,fromX,fromY,msg){
  if(sq.inv>0)return;
  n*=(1+.6*bulk())*dmgTakenMul();n/=(sq.str||1)**.35;sq.hp-=n;sfx.hurt();sq.inv=1.3-.6*bulk();sq.hurt=.5;injure(n);sq.lastHit=0;hurtFlash=.6;shake=.5;
  const a=Math.atan2(sq.y-fromY,sq.x-fromX);sq.kx=Math.cos(a)*sq.L*4;sq.ky=Math.sin(a)*sq.L*4;
  texts.push({x:sq.x,y:sq.y-sq.L*.3,t:'-'+Math.round(n),c:'#ff6a4d',life:1.2});
  for(let i=0;i<16;i++)inks.push({x:sq.x+rnd(-.1,.1)*sq.L,y:sq.y+rnd(-.1,.1)*sq.L,vx:rnd(-1,1)*sq.L*.8,vy:rnd(-1,1)*sq.L*.8,r:sq.L*rnd(.08,.18),life:rnd(2,3.5),max:3.5});
  if(sq.hp<=0)die(msg);
}
function die(msg){
  levelDeaths++;trap=null;
  state='dead';sq.hp=0;battleTarget=battleI=0;hideHud();sfx.over();
  card(`<p class="k">${LV[level].name} · battle lost</p><h2>Game over</h2><p><b>${msg||'You were eaten'}.</b></p><p>You restart this level from the beginning at ${fmtLen(levelStartL)}, with its materials uncollected.</p><p><b>The sea shows mercy:</b> hunters and humans will be ${Math.round(mercy()*100)}% weaker until you clear this level.</p><p>Tip: keep the Noise meter low when you are hurt, use your abilities, and strike a hunter just as it lunges for a counter hit.</p>`,
    [{t:'Restart level',f:()=>{sq=newSquid(levelStartL,levelStartStr,SPC().body);hideCard();beginPlay()}},{t:'Back to title',alt:1,f:()=>{hideCard();showTitle()}}]);
}
function levelDone(){
  state='done';battleTarget=battleI=0;hideHud();suit=Math.max(suit,level+1);sfx.fanfare();stat('levels');
  const l=LV[level];
  if(level===LV.length-1){
    clearSave();state='win';winT=0;setSong(5);stat('runs');
    const nu=unlockNext();
    setTimeout(()=>{$('msg').classList.add('end');card(`<p class="k">0 miles to go</p><h2>Welcome to California</h2><p>From a 30 cm hatchling in the abyss to a ${fmtLen(sq.L)} ${SPC().name.toLowerCase()} in a full land suit, three piña coladas down at the tiki bar. The sand is warm, the sun is low, and no sperm whale will ever find you here.</p>${nu?`<p><b>New cephalopod unlocked: ${nu.name}.</b> ${nu.play}</p>`:'<p><b>You have unlocked every cephalopod.</b></p>'}`,
      [...(nu?[{t:'Play as the '+nu.name,f:()=>{$('msg').classList.remove('end');hideCard();ceph=CEPH.indexOf(nu);newGame()}}]:[]),{t:'Choose cephalopod',alt:!!nu,f:()=>{$('msg').classList.remove('end');hideCard();showSelector()}}])},5200);
    return;
  }
  const preL=sq.L;sq.L*=1.5;addStr(.15);healInj(1);levelDeaths=0;setTimeout(()=>sfx.spurt(),900);
  level++;save();
  card(`<p class="k">${l.name} cleared · ${LV[level].miles.toLocaleString()} miles to California</p><h2>${l.part} built</h2><p>${l.partD}</p><p><b>Growth spurt:</b> ${fmtLen(preL)} → ${fmtLen(sq.L)} · Strength ×${sq.str.toFixed(2)} · your torn arms have regrown</p><ul>${suitList()}</ul>`,
    [{t:'Rise to the '+LV[level].name,f:()=>{hideCard();startLevel()}}]);
}

function update(dt){
  T+=dt;tickUnlockToasts();
  battleI=lerp(battleI,battleTarget,1-Math.exp(-dt*1.5));
  if(state==='win'){winT+=dt;gullT-=dt;if(gullT<=0){gullT=rnd(3,7);sfx.gull()}return}
  if(state!=='play')return;
  if(slowmo>0){slowmo-=dt;dt*=.35}
  if(isLand()){updateLand(dt);return}
  // cruise sets hunters' and prey's pace; you get slower than that, per body length, as you grow.
  const L=sq.L,lv=LV[level],cruise=L*1.5;
  const bk=bulk(),sm=speedMul(),S=ST(),agil=(1-.65*bk)*(.55+.45*sm)*S.turn*(has('cuttlebone')?1.2:1),tr=(sq.dash>0?7:3.4)*agil*dt;
  sq.a+=clamp(angDiff(sq.a,sq.ta),-tr,tr);
  // Giants cruise sluggishly (a quarter of a hunter's pace at full bulk) but their jet keeps getting stronger.
  const thr=sq.thr||1,myCruise=L*1.5*(1-.75*bk)*S.speed*thr;
  const tv=(sq.dash>0?L*4.6*(1-.3*bk)*dashMul()*S.dash*(has('burst')?1.15:1):myCruise)*sm*(sq.hold?.55:1);
  sq.v=lerp(sq.v,tv,1-Math.exp(-dt*(sq.dash>0?14:3*(1-.6*bk))));
  if(!grab&&!trap){sq.x+=(Math.cos(sq.a)*sq.v+sq.kx)*dt;sq.y+=(Math.sin(sq.a)*sq.v+sq.ky)*dt}
  sq.kx*=Math.exp(-dt*4);sq.ky*=Math.exp(-dt*4);
  sq.dash-=dt;sq.dashCd-=dt;sq.inv-=dt;sq.hurt-=dt;sq.eat-=dt;sq.lastHit+=dt;
  sq.en=Math.min(100,sq.en+(13-4*bk)*dt*(has('burst')?1.3:1));
  if(sq.lastHit>4&&heat<60)sq.hp=Math.min(100,sq.hp+3*dt);
  if(sq.hp<30){hbT-=dt;if(hbT<=0){hbT=.95;sfx.heart()}}
  // arms
  sq.armK=1+.45*bk;   // arms and tentacles grow longer as well as bigger
  updArms(sq,dt);updateHold(dt);updateAbil(dt);
  const scx=sq.x+Math.cos(sq.a)*L*.12,scy=sq.y+Math.sin(sq.a)*L*.12,sR=L*(.24+.08*bk);
  // creatures
  if(creatures.length<60&&Math.random()<dt*9)spawnCreature(false);
  const schools=schoolStats();
  for(const c of creatures){
    c.t+=dt;c.cd-=dt;
    const dx=sq.x-c.x,dy=sq.y-c.y,d=hyp(dx,dy),edible=c.len<L*.8,host=c.s.hostile&&c.len>=L*.8;
    if(host||(c.pred&&(c.st==='flee'||c.st==='leave'))){if(!c.pred)initPred(c);updatePred(c,dt,cruise,scx,scy,sR,d);if(state!=='play')return;continue}
    let ta=c.wa,sp,back=0;
    const base=Math.min(c.len*1.2+L*.15,cruise*.55),b=c.s.beh||'';
    if(c.hyp>0){c.hyp-=dt;c.a+=dt*2;c.x+=dx/(d||1)*L*.5*dt;c.y+=dy/(d||1)*L*.5*dt;c.v=0;continue}
    if(c.bait){if(updateBait(c,dt))continue}
    else if(c.s.kind==='jelly'||b==='drift'){sp=c.len*.25;ta=-Math.PI/2+Math.sin(c.t*.3+c.bob)*1.2}
    else{const st=faunaSteer(c,dt,d,dx,dy,edible&&d<L*1.7+c.len*2&&!hidden(),base,L,schools);ta=st.ta;sp=st.sp;back=st.back}
    if(c.s.kind!=='jelly'&&b!=='drift'){const tr=turnRate(b);c.a+=clamp(angDiff(c.a,ta),-tr*dt,tr*dt)}
    c.v=lerp(c.v,sp||0,1-Math.exp(-dt*(back?12:3)));
    const ma=c.s.kind==='jelly'||b==='drift'?ta:back?c.a+Math.PI:c.a;
    c.x+=Math.cos(ma)*c.v*dt;c.y+=Math.sin(ma)*c.v*dt;
    c.wf=c.v>base*1.2?14:8;
    if(d>viewR*2.6){c.dead=1;continue}
    const cr=c.len*RAD[c.s.kind],cd=hyp(c.x-scx,c.y-scy);
    if(cd<sR+cr){
      if(edible&&!sq.hold&&!trap&&denT<=0)startHold(c);
      else if(edible){const a=Math.atan2(c.y-scy,c.x-scx);c.x=scx+Math.cos(a)*(sR+cr);c.y=scy+Math.sin(a)*(sR+cr)}
      else if(host&&c.cd<=0&&sq.dash<=0){c.cd=1.6;damage(10+level*2,c.x,c.y,'Bitten by a shark');sfx.bite()}
      else if(host&&sq.dash>0&&c.cd<=0){c.cd=1;c.a+=Math.PI;c.v=cruise*1.5;sfx.hit();texts.push({x:c.x,y:c.y,t:'Repelled',c:'#fff',life:1})}
      else{const a=Math.atan2(c.y-scy,c.x-scx);c.x=scx+Math.cos(a)*(sR+cr);c.y=scy+Math.sin(a)*(sR+cr)}
    }
  }
  creatures=creatures.filter(c=>!c.dead);
  tryStrike();
  // materials
  const want=lv.mat==='amber'?1:Math.min(2,lv.need-matsHave);
  if(matsHave<lv.need&&mats.filter(m=>!m.drop).length<want)spawnMat();
  for(const m of mats){
    m.t+=dt;if(hyp(m.x-scx,m.y-scy)<sR+L*.25){m.dead=1;matsHave++;sfx.mat();texts.push({x:m.x,y:m.y,t:MAT[m.type].n+'!',c:MAT[m.type].c,life:1.6});toast(`${MAT[m.type].n} ${Math.min(matsHave,lv.need)}/${lv.need}`)}
    else if(hyp(m.x-sq.x,m.y-sq.y)>L*45&&!m.drop)m.dead=1;
  }
  mats=mats.filter(m=>!m.dead);
  // whales
  // Noise: swimming fast and jetting are loud, creeping is quiet. Size adds a little. The longer you take
  // over a level, the further your scent spreads and the more hunters find you whatever you do.
  lvT+=dt;const sizeR=clamp(sq.L/goalL,0,1.2),dg=danger();
  if(sq.dash>0)heat+=(95+level*10)*dt;
  const ht=((16*sizeR*S.noise*(has('cuttlebone')?.5:1)+4*level)+40*thr*thr)*(perk('quiet')?.85:1)+22*dg;
  heat+=(ht-heat)*(1-Math.exp(-dt*.3));heat=clamp(heat,0,100);
  if(heat>70&&T-heatWarn>20){heatWarn=T;toast('Your thrashing is drawing hunters!')}
  const stg=dg>=1?2:dg>0?1:0;
  if(stg>dgStage){dgStage=stg;toast(stg===1?'Your scent is spreading. The longer you take, the more hunters come':'Every hunter nearby knows you are here!');sfx.warn()}
  // Encounters are spaced out like in the wild: big predators are a small share of the animals around you,
  // usually one at a time. Noise and size bring them sooner, but never in swarms.
  const huntersOn=creatures.filter(c=>c.pred&&c.st!=='leave'&&c.st!=='flee').length,whalesOn=whales.filter(w=>w.st!=='leave'&&w.st!=='flee').length;
  const cap=1+(level>=1&&heat>50?1:0)+(dg>.9?1:0);
  predTimer-=dt*(.35+heat/90)*(.8+.4*sizeR)*(1+1.3*dg)*enemyRate();
  if(predTimer<=0){predTimer=rnd(22,34);if(huntersOn<cap&&huntersOn+whalesOn<=cap)spawnPredator()}
  whaleTimer-=dt*(.45+heat/80)*(1+dg)*enemyRate();
  if(whaleTimer<=0){whaleTimer=lv.whale[2]*rnd(1.4,1.9);if(whalesOn<1&&huntersOn<2)spawnWhale()}
  for(const w of whales)updateWhale(w,dt,cruise,scx,scy,sR);
  whales=whales.filter(w=>!w.dead);
  updateHumans(dt,scx,scy,sR);if(state!=='play')return;
  if(grab){updateGrab(dt);if(state!=='play')return}
  // fx
  for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.k==='bub')p.vy-=sq.L*.6*dt}
  parts=parts.filter(p=>p.life>0);
  for(const p of inks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.97;p.vy*=.97;p.r+=sq.L*.08*dt;p.life-=dt}
  inks=inks.filter(p=>p.life>0);
  for(const r of rings){r.r+=r.sp*dt;r.life-=dt}
  rings=rings.filter(r=>r.life>0);
  for(const t of texts){t.y-=sq.L*.4*dt;t.life-=dt}
  texts=texts.filter(t=>t.life>0);
  if(sq.dash>0&&Math.random()<.5)parts.push({x:sq.x+rnd(-.05,.05)*L,y:sq.y+rnd(-.05,.05)*L,vx:0,vy:0,life:.8,max:.8,r:L*rnd(.008,.02),k:'bub'});
  shake=Math.max(0,shake-dt);hurtFlash=Math.max(0,hurtFlash-dt);
  updateCam(dt);
  if(sq.L>=goalL&&matsHave>=lv.need)levelDone();
}
function updArms(s,dt){
  const L=s.L,ca=Math.cos(s.a),sa=Math.sin(s.a),flip=ca<0?-1:1,k=1-Math.exp(-dt*9);
  for(const arm of s.arms){
    const ax=-.1*L,ay=arm.off*L*flip;
    arm.p[0].x=s.x+ax*ca-ay*sa;arm.p[0].y=s.y+ax*sa+ay*ca;
    const seg=arm.len*L*(s.armK||1)/arm.n,spread=arm.spread*(s.dash>0?.25:s.eat>0?1.8:1);
    for(let i=1;i<=arm.n;i++){
      const pr=arm.p[i-1],p=arm.p[i],f=i/arm.n;
      const back=(s===sq&&armorT>0&&!arm.ten?s.a+spread*.3:s.a+Math.PI)+spread*(1-f*.4)+Math.sin(T*(s.dash>0?9:3)+i*.45+arm.ph)*(.12+.3*f)*(arm.ten?1.2:1);
      const tx=pr.x+Math.cos(back)*seg,ty=pr.y+Math.sin(back)*seg;
      p.x+=(tx-p.x)*k;p.y+=(ty-p.y)*k;
      const dx=p.x-pr.x,dy=p.y-pr.y,d=hyp(dx,dy)||1;p.x=pr.x+dx/d*seg;p.y=pr.y+dy/d*seg;
    }
  }
}
function updateWhale(w,dt,cruise,scx,scy,sR){
  const tp=aim(),dx=sq.x-w.x,dy=sq.y-w.y,d=hyp(dx,dy),toS=tp?Math.atan2(tp.y-w.y,tp.x-w.x):w.a+Math.sin(T*.4+w.len)*.5;
  if(tickPoison(w,dt)){whaleDefeated(w);return}
  if(!tp||scared(d))w.pat-=dt*(has('omz')?.2:.1);
  w.tail+=dt*(w.st==='charge'?9:3.5);w.air-=dt;w.stT-=dt;w.hitCd-=dt;w.stun-=dt;w.flash-=dt;w.click-=dt;
  if(w.grabbed){w.a+=Math.sin(T*1.3+w.len)*1.3*dt;w.v=lerp(w.v,cruise*.9,1-Math.exp(-dt*2));w.x+=Math.cos(w.a)*w.v*dt;w.y+=Math.sin(w.a)*w.v*dt;w.tail+=dt*7;w.jaw=grab&&grab.u>.18?.5+.5*Math.sin(T*5):0;return}
  let sp=cruise*(.82+.05*level),turn=1.1,ta=toS;
  if((w.air<=0||w.pat<=0)&&w.st!=='leave'&&w.st!=='charge'){w.st='leave';toast(w.air<=0?'The whale rises for air':'The whale gives up the hunt')}
  if(w.st==='hunt'){
    if(w.click<=0){w.click=d<w.len*2?.35:.7;sfx.click(.1);rings.push({x:w.x+Math.cos(w.a)*w.len*.5,y:w.y+Math.sin(w.a)*w.len*.5,a:w.a,r:0,sp:w.len*1.4,life:1,max:1,red:0})}
    if(tp===sq&&!scared(d)&&d<w.len*(1.25+.35*bulk())&&Math.abs(angDiff(w.a,toS))<.6&&w.stun<=0){w.st='windup';w.stT=.75}
  }else if(w.st==='windup'){
    sp=cruise*.35;turn=2.2;w.jaw=Math.min(1,w.jaw+dt*1.6);
    if(w.click<=0){w.click=.07;sfx.click(.16);rings.push({x:w.x+Math.cos(w.a)*w.len*.5,y:w.y+Math.sin(w.a)*w.len*.5,a:w.a,r:0,sp:w.len*1.8,life:.6,max:.6,red:1})}
    if(w.stT<=0){w.st='charge';w.stT=1.1;w.ca=toS;w.pat-=.45}
  }else if(w.st==='charge'){
    sp=cruise*(2.3+.1*level);turn=.5;ta=w.ca;w.jaw=1;
    const hx=w.x+Math.cos(w.a)*w.len*.44,hy=w.y+Math.sin(w.a)*w.len*.44;
    if(hyp(hx-scx,hy-scy)<w.len*.09+sR&&sq.dash<=0&&sq.inv<=0){
      damage(24+5*level,hx,hy,'Swallowed by a sperm whale');sfx.bite();onHitBy(w);w.st='recover';w.stT=2.2;
      if(state!=='play')return;
    }
    if(w.stT<=0){w.st='recover';w.stT=1.4}
  }else if(w.st==='recover'){
    sp=cruise*.45;turn=.8;w.jaw=Math.max(0,w.jaw-dt*1.5);
    if(inks.length>4)ta=w.a;
    if(w.stT<=0)w.st='hunt';
  }else if(w.st==='leave'){
    ta=-Math.PI/2+(Math.cos(w.a)>0?.5:-.5);sp=cruise*1.1;w.jaw=Math.max(0,w.jaw-dt);
    if(d>viewR*3)w.dead=1;
  }else if(w.st==='flee'){
    ta=toS+Math.PI;sp=cruise*1.4;w.jaw=0;if(d>viewR*3)w.dead=1;
  }
  if(scared(d)&&w.st!=='leave'&&w.st!=='flee'){ta=Math.atan2(w.y-sq.y,w.x-sq.x);if(w.st==='windup'){w.st='recover';w.stT=1.5}}
  if(w.st!=='windup'&&w.st!=='charge')w.jaw=Math.max(0,w.jaw-dt*1.2);
  if(w.stun>0)sp*=.3;
  w.a+=clamp(angDiff(w.a,ta),-turn*dt,turn*dt);
  w.v=lerp(w.v,sp,1-Math.exp(-dt*(w.st==='charge'?6:2)));
  w.x+=Math.cos(w.a)*w.v*dt;w.y+=Math.sin(w.a)*w.v*dt;
  // squid strikes whale
  const ca=Math.cos(w.a),sa=Math.sin(w.a);
  const rx=scx-w.x,ry=scy-w.y,along=clamp(rx*ca+ry*sa,-w.len*.42,w.len*.48);
  const px=w.x+ca*along,py=w.y+sa*along,bd=hyp(scx-px,scy-py),br=w.len*.085;
  if(bd<br+sR){
    if(sq.dash>0&&w.hitCd<=0&&w.st!=='flee'&&w.st!=='leave'){
      const counter=(w.st==='windup'||w.st==='charge')&&along>w.len*.2;
      const dmg=(16+3*level)*(counter?1.6:1)*power()*(1+.6*dashPow());
      w.hp-=dmg;w.hitCd=.5;w.stun=.8;w.flash=.25;w.pat-=1;shake=.3;sfx.hit();
      if(w.st==='charge'||w.st==='windup'){w.st='recover';w.stT=1.6}
      texts.push({x:px,y:py,t:(counter?'Counter! -':'-')+Math.round(dmg),c:'#fff2c0',life:1.2});
      for(let i=0;i<12;i++)parts.push({x:px,y:py,vx:rnd(-1,1)*sq.L,vy:rnd(-1,1)*sq.L,life:.7,max:.7,r:sq.L*.03,k:'bit'});
      if(w.hp<=0)whaleDefeated(w);else if(!grab){w.hp+=dmg;startGrab(w,'whale',dmg)}
      else{const a=Math.atan2(scy-py,scx-px);sq.kx=Math.cos(a)*sq.L*3;sq.ky=Math.sin(a)*sq.L*3;sq.dash=0;sq.inv=Math.max(sq.inv,.5)}
    }else if(!w.grabbed){const a=Math.atan2(scy-py,scx-px);sq.x+=Math.cos(a)*(br+sR-bd);sq.y+=Math.sin(a)*(br+sR-bd)}
  }
}
function whaleDefeated(w){
        const old=sq.L,ratio=w.len/sq.L;w.st='flee';stat('whales');sq.hp=Math.min(100,sq.hp+40);grow(sq.L*sq.L*.15*ratio*ratio,true);addStr(.05*ratio**1.5);healInj(.35);toast('You drove off the sperm whale!');sfx.victory();
        texts.push({x:sq.x,y:sq.y-sq.L*.5,t:`+${fmtLen(sq.L-old)} · Strength ×${sq.str.toFixed(2)}`,c:'#9fe7e4',life:2.2});
        texts.push({x:w.x,y:w.y,t:'Whale defeated',c:'#ffd27a',life:2});
        if(LV[level].mat==='amber'&&matsHave<LV[level].need)mats.push({x:w.x,y:w.y,type:'amber',t:0,drop:1});
}
function initPred(c){c.pred=1;c.maxhp=c.hp=(35*(c.len/sq.L)+12*level)*(.6+.4*sq.str)*enemyHp();c.st='stalk';c.stT=0;c.stun=0;c.hitCd=0;c.flash=0;c.give=rnd(14,22)*(1+danger())}
function spawnPredator(){
  // Giant squid fights are rare in the wild, so only about 1 in 4 encounters is with one.
  const pool=predPool(),others=pool.filter(k=>k!=='rival');
  const k=pool.includes('rival')&&(Math.random()<.25||!others.length)?'rival':others[Math.random()*others.length|0],s=SP[k];
  const big=k==='rival',len=sq.L*(big?rnd(1.7,2.5)+.1*level:rnd(1.05,1.4)+.05*level)*(1+.12*danger()),a=rnd(0,TAU),d=viewR*rnd(1.1,1.4)+(big?len*.5:0);
  const c={k,s,len,x:sq.x+Math.cos(a)*d,y:sq.y+Math.sin(a)*d,a:a+Math.PI,wa:a+Math.PI,t:0,wf:8,v:0,cd:0,bob:rnd(0,TAU)};
  if(big){c.body=newSquid(len);for(const arm of c.body.arms){if(arm.ten)arm.len=1.6;for(const p of arm.p){p.x=c.x;p.y=c.y}}}
  initPred(c);creatures.push(c);toast(big?`A giant squid ${(len/sq.L).toFixed(1)}× your size is hunting you!`:`A ${s.n} heard you…`);sfx.growl();
}
function updatePred(c,dt,cruise,scx,scy,sR,d){
  const tp=aim(),toS=tp?Math.atan2(tp.y-c.y,tp.x-c.x):c.a+Math.sin(T*.6+c.bob)*.6,n=c.s.n;
  if(tickPoison(c,dt)){predDefeated(c);return}
  c.stT-=dt;c.stun-=dt;c.hitCd-=dt;c.flash-=dt;c.give-=dt*(d>sq.L*8?1.5:heat>50?.25:.8)*(has('omz')?2:1)*(tp?1:2);
  if(c.grabbed){c.a+=Math.sin(T*2.2+c.bob)*2.2*dt;c.v=lerp(c.v,cruise*.75,1-Math.exp(-dt*3));c.x+=Math.cos(c.a)*c.v*dt;c.y+=Math.sin(c.a)*c.v*dt;c.wf=20;
    if(c.body){const b=c.body;b.x=c.x;b.y=c.y;b.a=c.a;b.L=c.len;b.dash=0;b.eat=1;b.hurt=c.flash>0?.1:0;updArms(b,dt)}return}
  let ta=toS,sp=cruise*(.7+heat/400),turn=2.2;
  if(c.st==='stalk'){
    if(tp===sq&&!scared(d)&&d<c.len*1.1+sq.L*(.8+.7*bulk())&&Math.abs(angDiff(c.a,toS))<.5+.25*bulk()&&c.stun<=0){c.st='windup';c.stT=.55-heat/500;sfx.warn()}
    if(c.give<=0&&d>viewR*.8)c.st='leave';
  }else if(c.st==='windup'){sp=cruise*.3;turn=3.5;if(c.stT<=0){c.st='lunge';c.stT=.6;c.ca=toS}}
  else if(c.st==='lunge'){
    sp=cruise*(2.1+.08*level);turn=.6;ta=c.ca;
    const hx=c.x+Math.cos(c.a)*c.len*.4,hy=c.y+Math.sin(c.a)*c.len*.4;
    if(hyp(hx-scx,hy-scy)<c.len*.1+sR&&sq.dash<=0&&sq.inv<=0){
      damage((14+4*level)*clamp(c.len/sq.L,.8,2),hx,hy,(c.s.kind==='squid'?'Torn apart by a ':'Killed by a ')+n);sfx.bite();onHitBy(c);c.st='recover';c.stT=1.2;if(Math.random()<.35){c.st='leave';texts.push({x:c.x,y:c.y,t:'It swims off with a mouthful',c:'#ffb090',life:1.6})}
      if(state!=='play')return;
    }
    if(c.stT<=0){c.st='recover';c.stT=1}
  }else if(c.st==='recover'){sp=cruise*.5;turn=1.5;if(c.stT<=0)c.st='stalk'}
  else{ta=toS+Math.PI;sp=cruise*(c.st==='flee'?1.2:.9)}
  if(scared(d)&&c.st!=='flee'&&c.st!=='leave'){ta=Math.atan2(c.y-sq.y,c.x-sq.x);sp=cruise*.8;if(c.st==='windup'){c.st='recover';c.stT=1.5}}
  if(c.stun>0)sp*=.3;
  c.a+=clamp(angDiff(c.a,ta),-turn*dt,turn*dt);
  c.v=lerp(c.v,sp,1-Math.exp(-dt*(c.st==='lunge'?7:3)));
  c.x+=Math.cos(c.a)*c.v*dt;c.y+=Math.sin(c.a)*c.v*dt;c.wf=c.st==='lunge'?16:9;
  if(c.body){const b=c.body;b.x=c.x;b.y=c.y;b.a=c.a;b.L=c.len;b.dash=c.st==='lunge'?1:0;b.eat=c.st==='windup'?1:0;b.hurt=c.flash>0?.1:0;updArms(b,dt)}
  if(d>viewR*3){c.dead=1;return}
  const ca=Math.cos(c.a),sa=Math.sin(c.a),al=clamp((scx-c.x)*ca+(scy-c.y)*sa,-c.len*.4,c.len*.45);
  const px=c.x+ca*al,py=c.y+sa*al,bd=hyp(scx-px,scy-py),br=c.len*RAD[c.s.kind];
  if(bd>=br+sR)return;
  if(sq.dash>0&&c.hitCd<=0&&c.st!=='flee'&&c.st!=='leave'){
    const counter=c.st==='windup'||c.st==='lunge';
    const dmg=(18+3*level)*(counter?1.6:1)*clamp(sq.L/c.len,.7,1.3)*power()*(1+.6*dashPow());
    c.hp-=dmg;c.hitCd=.45;c.stun=.7;c.flash=.25;shake=.25;sfx.hit();
    if(counter){c.st='recover';c.stT=1.2}
    if(c.hp>0&&c.hp<c.maxhp*.5&&!grab&&Math.random()<.5){c.st='flee';toast(`The wounded ${n} retreats`)}
    texts.push({x:px,y:py,t:(counter?'Counter! -':'-')+Math.round(dmg),c:'#fff2c0',life:1.2});
    for(let i=0;i<12;i++)parts.push({x:px,y:py,vx:rnd(-1,1)*sq.L,vy:rnd(-1,1)*sq.L,life:.7,max:.7,r:sq.L*.03,k:'bit'});
    if(c.hp<=0)predDefeated(c);
    else if(!grab){c.hp+=dmg;startGrab(c,'pred',dmg)}
    else{const a=Math.atan2(scy-py,scx-px);sq.kx=Math.cos(a)*sq.L*3;sq.ky=Math.sin(a)*sq.L*3;sq.dash=0;sq.inv=Math.max(sq.inv,.4);
      if(c.hp<c.maxhp*.25&&Math.random()<.5){c.st='flee';toast(`The ${n} retreats`)}}
  }else if(!c.grabbed){const a=Math.atan2(scy-py,scx-px);sq.x+=Math.cos(a)*(br+sR-bd);sq.y+=Math.sin(a)*(br+sR-bd)}
}
function predDefeated(c){
      const n=c.s.n,ratio=c.len/sq.L,old=sq.L;c.dead=1;stat('battles');
      grow(sq.L*sq.L*.25*Math.min(ratio,2.5)**2,true);addStr(.04*ratio**1.5);healInj(.15+.1*ratio);sq.hp=Math.min(100,sq.hp+30+15*Math.max(0,ratio-1));sfx.victory();
      toast(ratio>1.8?`You defeated a ${n} ${ratio.toFixed(1)}× your size!`:`You beat the ${n} and ate it!`);
      texts.push({x:c.x,y:c.y,t:'Victory',c:'#ffd27a',life:2});texts.push({x:sq.x,y:sq.y-sq.L*.5,t:`+${fmtLen(sq.L-old)} · Strength ×${sq.str.toFixed(2)}`,c:'#9fe7e4',life:2.2});
}
// Bulk: 0 for a 30 cm hatchling, 1 at about 21 m. Bigger means clumsier and easier to hit.
function bulk(){return clamp(Math.log(sq.L/.3)/Math.log(70),0,1)}
// Jet power: bigger squid dash harder, longer and further, up to a limit set by each level (reached at 1.2x its size goal).
// Jet scale runs on to about 600 m, so the jet keeps strengthening long after bulk has maxed out.
const jetK=L=>clamp(Math.log(L/.3)/Math.log(2000),0,1);
function dashCap(){return jetK(goalL*1.2)}
function dashPow(){return Math.min(jetK(sq.L),dashCap())}
function dashMul(){return 1+.5*dashPow()}
// Danger from lingering: none for the first 50 s of a level, then rising to 1.6 over about three minutes.
function danger(){return clamp((lvT-50)/130,0,1.6)}
function addStr(x){sq.str=Math.min(8,sq.str+x/sq.str**1.5)}
// Battles have a much higher ceiling than ordinary meals, so beating big hunters is how you get huge.
// Absurd growth: gains are doubled and only taper far beyond this level's goal.
function grow(a2,battle){const M=LV[level].target*(battle?22:15),k=1/(1+(sq.L/M)**3);sq.L=Math.sqrt(sq.L*sq.L+a2*1.5*k)}
function hideHud(){for(const id of['hud','aud','abil'])$(id).style.display='none'}
function abilityCard(){const got=abilList().filter(a=>a.lv<=level);if(!got.length)return '';const nw=got.find(a=>a.lv===level),old=got.filter(a=>a!==nw);return`<p class="k">Abilities</p><ul>${nw?`<li class="new"><b>New: ${nw.name}</b>${nw.passive?' (always on)':''}. ${nw.desc}</li>`:''}${old.length?`<li><b>Also yours</b> ${old.map(a=>a.name).join(', ')}</li>`:''}</ul>`}
function fmtLen(m){return m<1?(m*100).toFixed(1)+' cm':m<1000?m.toFixed(m<100?2:0)+' m':(m/1000).toFixed(2)+' km'}

