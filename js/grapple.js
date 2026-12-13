/* Colossal: squid to California — grappling battles: arms wrap the enemy, tap to squeeze, double tap to bite */
'use strict';
// A dash into a hunter or whale no longer bounces off: the squid grabs on.
// grab = {o: target, kind: 'whale'|'pred', u: where along the body (fraction of length),
//         side: which flank, grip: 0-100, t: seconds held, hitT: time to target's next counter-attack}
let grab=null,slowmo=0,snatches=[];

function bodyOf(o,kind){return kind==='whale'?{lo:-.4,hi:.46,ht:.085}:{lo:-.38,hi:.43,ht:Math.max(.06,RAD[o.s.kind]*.85)}}

function startGrab(o,kind,dmg0){
  if(sq.hold)finishHold();
  const ca=Math.cos(o.a),sa=Math.sin(o.a),b=bodyOf(o,kind),rx=sq.x-o.x,ry=sq.y-o.y;
  grab={o,kind,b,u:clamp((rx*ca+ry*sa)/o.len,b.lo+.05,b.hi-.05),side:(-rx*sa+ry*ca)>=0?1:-1,grip:75,t:0,hitT:kind==='whale'?2:1.6,squeeze:0};
  o.grabbed=1;o.hp-=dmg0;envenom(o);o.flash=.3;sq.dash=0;sq.kx=sq.ky=0;slowmo=.5;shake=.6;
  texts.push({x:sq.x,y:sq.y-sq.L*.6,t:'WRAPPED!',c:'#ffd27a',life:1.6});
  toast('Wrapped! Tap fast to squeeze, double tap to bite');sfx.wrap();
  if(kind==='whale')for(let i=0;i<8;i++)o.scars.push({x:clamp(grab.u+rnd(-.06,.06),-.38,.47),y:rnd(-.08,.06),r:rnd(.006,.012),s:false});
}

// Attach point on the target's surface (world space) and the outward normal there.
function grabAnchor(){
  const g=grab,o=g.o,ca=Math.cos(o.a),sa=Math.sin(o.a),lx=g.u*o.len,ly=g.side*g.b.ht*o.len;
  return{x:o.x+lx*ca-ly*sa,y:o.y+lx*sa+ly*ca,nx:-sa*g.side,ny:ca*g.side,ca,sa};
}

function grabTap(bite){
  const g=grab;if(!g)return;
  const ratio=g.o.len/sq.L,eff=power()*clamp(1/ratio,.6,1.5);
  if(bite){
    if(sq.en<15){if(T-lastEnLow>1.5){toast('Jet is recharging');lastEnLow=T}return}
    sq.en-=15;const d=(9+3*level)*eff;g.o.hp-=d;envenom(g.o);g.o.flash=.2;g.grip=Math.min(100,g.grip+4);shake=.3;sfx.beak();
    const A=grabAnchor();texts.push({x:A.x,y:A.y,t:'Bite -'+Math.round(d),c:'#fff2c0',life:1});
    for(let i=0;i<8;i++)parts.push({x:A.x,y:A.y,vx:rnd(-1,1)*sq.L*.6,vy:rnd(-1,1)*sq.L*.6,life:.6,max:.6,r:sq.L*.025,k:'bit'});
  }else{
    g.grip=Math.min(100,g.grip+8);g.squeeze=1;g.o.hp-=(2.5+.8*level)*eff;sfx.squeeze();
  }
}

function updateGrab(dt){
  const g=grab,o=g.o,L=sq.L;
  if(o.dead||(g.kind==='pred'&&!creatures.includes(o))||(g.kind==='whale'&&!whales.includes(o))){grab=null;return}
  g.t+=dt;g.squeeze=Math.max(0,g.squeeze-dt*4);
  const ratio=o.len/L;
  if(frenzyT<=0)g.grip-=dt*(5+4*ratio)/Math.sqrt(sq.str)*(has('hooks')?.6:1)*(1+.5*sq.inj);
  o.hp-=(8+2*level)*power()*(has('hooks')?1.5:1)*clamp(1/ratio,.6,1.5)*(.4+g.grip/100)*dt;   // constant crushing squeeze
  heat=Math.min(100,heat+16*dt);                                              // a struggle is loud
  // The target fights back.
  g.hitT-=dt;
  if(g.hitT<=0){
    let n,msg;
    if(g.kind==='whale'){const head=g.u>.18;g.hitT=head?1.8:2.6;n=head?14+4*level:8+2*level;msg=head?'Crushed in a sperm whale\'s jaws':'Battered by a sperm whale';head?sfx.bite():sfx.hit()}
    else if(o.body){g.hitT=1.6;n=(9+3*level)*clamp(ratio,.8,1.8)*.7;msg='Strangled by a giant squid';sfx.squeeze();sfx.hit()}
    else{g.hitT=1.8;n=(8+3*level)*clamp(ratio,.8,1.6)*.7;msg='Killed by a '+o.s.n;sfx.bite()}
    sq.inv=0;damage(n,o.x,o.y,msg);g.grip-=10;shake=.45;
    if(state!=='play'){grab=null;return}
  }
  // Ride the thrashing target, mantle out, arms on it.
  const A=grabAnchor(),wob=Math.sin(g.t*13)*.03*L;
  sq.a=sq.ta=Math.atan2(A.ny,A.nx);sq.v=0;
  sq.x=A.x+A.nx*L*.16+A.ny*wob;sq.y=A.y+A.ny*L*.16-A.nx*wob;
  wrapArms(A);
  if(o.hp<=0)endGrab(true);else if(g.grip<=0)endGrab(false);
}

// Lay each arm across the target's body: base -> near flank -> over the body -> far flank -> curl back.
function wrapArms(A){
  const g=grab,o=g.o,L=sq.L,ca=A.ca,sa=A.sa,ht=g.b.ht*(1-.07*g.squeeze-.03*Math.sin(g.t*9));
  const W=(u,v)=>[o.x+u*o.len*ca-v*o.len*sa,o.y+u*o.len*sa+v*o.len*ca];
  const sc=Math.cos(sq.a),ss=Math.sin(sq.a),fl=sc<0?-1:1;
  sq.arms.forEach((arm,j)=>{
    const p=arm.p,n=arm.n,ay=arm.off*L*fl;
    p[0].x=sq.x-.1*L*sc-ay*ss;p[0].y=sq.y-.1*L*ss+ay*sc;
    const lane=arm.ten?(j===3?-1:1)*Math.min(.32,1.1*L/o.len):(j/9-.5)*Math.min(.3,.95*L/o.len);
    const u=clamp(g.u+lane,g.b.lo,g.b.hi),uf=clamp(u+lane*.25,g.b.lo,g.b.hi);
    const near=W(u,g.side*ht),far=W(uf,-g.side*ht*1.04),tip=W(uf+(j%2?.025:-.025),-g.side*ht*.35);
    const wig=(j%2?1:-1)*.05*o.len+Math.sin(g.t*7+j)*.012*o.len;
    for(let i=1;i<=n;i++){
      const f=i/n;let x,y;
      if(f<.28){const t=f/.28;x=lerp(p[0].x,near[0],t);y=lerp(p[0].y,near[1],t)}
      else if(f<.82){const t=(f-.28)/.54,b=Math.sin(t*Math.PI)*wig;x=lerp(near[0],far[0],t)+b*ca;y=lerp(near[1],far[1],t)+b*sa}
      else{const t=(f-.82)/.18;x=lerp(far[0],tip[0],t);y=lerp(far[1],tip[1],t)}
      p[i].x=x;p[i].y=y;
    }
  });
}

function endGrab(won){
  const g=grab,o=g.o;grab=null;o.grabbed=0;
  if(won){g.kind==='whale'?whaleDefeated(o):predDefeated(o);slowmo=.6;return}
  const ca=Math.cos(o.a),sa=Math.sin(o.a),nx=-sa*g.side,ny=ca*g.side;
  sq.kx=nx*sq.L*5;sq.ky=ny*sq.L*5;sq.inv=.9;o.stun=.6;shake=.5;sfx.hit();
  o.st='recover';o.stT=g.kind==='whale'?1.6:1.2;
  texts.push({x:sq.x,y:sq.y-sq.L*.4,t:'Shaken loose!',c:'#ff9a7a',life:1.4});
  for(let i=0;i<10;i++)inks.push({x:sq.x,y:sq.y,vx:rnd(-1,1)*sq.L*.7,vy:rnd(-1,1)*sq.L*.7,r:sq.L*rnd(.08,.16),life:rnd(1.5,2.5),max:2.5});
}

// Tentacles shooting out to snatch prey.
function snatch(x,y,r){snatches.push({x,y,r,t:0})}
function drawSnatches(){
  const L=sq.L;
  for(const s of snatches){
    s.t+=1/60;const k=clamp(1-s.t/.3,0,1);ctx.globalAlpha=k;
    for(const o of[-.02,.02]){
      const[bx,by]=toW(sq,L,-.1,o),mx=(bx+s.x)/2+(s.y-by)*.15*Math.sign(o),my=(by+s.y)/2-(s.x-bx)*.15*Math.sign(o);
      ctx.strokeStyle='#c0523c';ctx.lineWidth=L*.018;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(bx,by);ctx.quadraticCurveTo(mx,my,s.x,s.y);ctx.stroke();
      ctx.fillStyle='#d8705a';ctx.beginPath();ctx.arc(s.x,s.y,L*.03,0,TAU);ctx.fill();
    }
  }
  ctx.globalAlpha=1;snatches=snatches.filter(s=>s.t<.3);
}
