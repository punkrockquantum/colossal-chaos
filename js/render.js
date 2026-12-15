/* Colossal: squid to California — all canvas drawing: background, squid, creatures, whales, HUD, ending */
'use strict';
/* ---------- drawing helpers ---------- */
const glowCache={};
function glowSprite(c){
  if(glowCache[c])return glowCache[c];
  const g=document.createElement('canvas');g.width=g.height=64;const x=g.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,c);gr.addColorStop(.25,c+'aa');gr.addColorStop(1,c+'00');x.fillStyle=gr;x.fillRect(0,0,64,64);return glowCache[c]=g;
}
let glows=[];
function glow(x,y,r,c,a=1){glows.push({x,y,r,c,a})}
function toW(o,len,lx,ly){const ca=Math.cos(o.a),sa=Math.sin(o.a),f=ca<0?-1:1;lx*=len;ly*=len*f;return[o.x+lx*ca-ly*sa,o.y+lx*sa+ly*ca]}
function lg(y0,y1,stops){const g=ctx.createLinearGradient(0,y0,0,y1);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g}
function orient(o,len){ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.a);if(Math.cos(o.a)<0)ctx.scale(1,-1);ctx.scale(len,len)}

/* ---------- background ---------- */
function drawBG(){
  const l=LV[level];
  ctx.setTransform(DPR,0,0,DPR,0,0);
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,l.top);g.addColorStop(1,l.bot);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  if(l.rays){
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<6;i++){
      const x=((i*W/4.5-cam.x*ppm*.08)%(W*1.4)+W*1.4)%(W*1.4)-W*.2,sw=W*(.08+.05*Math.sin(T*.3+i));
      const gr=ctx.createLinearGradient(0,0,0,H);gr.addColorStop(0,`rgba(200,240,255,${l.rays*.22})`);gr.addColorStop(1,'rgba(200,240,255,0)');
      ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+sw,0);ctx.lineTo(x+sw*.6+H*.35,H);ctx.lineTo(x+H*.35-sw*.6,H);ctx.closePath();ctx.globalAlpha=.6+.4*Math.sin(T*.5+i*1.7);ctx.fill();
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    if(l.rays>.4){ctx.globalAlpha=.12;for(let i=0;i<14;i++){const x=(i*97+Math.sin(T+i)*20-cam.x*ppm*.1)%W;ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse((x+W)%W,8+Math.sin(T*1.3+i)*4,40,5,0,0,TAU);ctx.fill()}ctx.globalAlpha=1}
  }
  if(l.kelp){
    for(let layer=0;layer<2;layer++){
      const par=layer?.35:.18,col=layer?'#2c5a22':'#1e4a3a',sp=layer?150:110;
      ctx.strokeStyle=col;ctx.fillStyle=col;ctx.globalAlpha=layer?.75:.5;
      for(let i=-2;i<W/sp+3;i++){
        const base=i*sp-((cam.x*ppm*par)%sp),hgt=H*(.75+.2*Math.sin(i*2.3+layer));
        ctx.lineWidth=layer?5:3;ctx.beginPath();ctx.moveTo(base,H+10);
        for(let s=1;s<=12;s++){const y=H-hgt*s/12,x=base+Math.sin(T*.8+s*.4+i)*s*2.2;ctx.lineTo(x,y)}ctx.stroke();
        for(let s=2;s<12;s+=1){const y=H-hgt*s/12,x=base+Math.sin(T*.8+s*.4+i)*s*2.2,dir=s%2?1:-1;
          ctx.beginPath();ctx.ellipse(x+dir*10,y,14,5,dir*.6+Math.sin(T+s)*.2,0,TAU);ctx.fill()}
      }
    }
    ctx.globalAlpha=1;
  }
  // marine snow
  for(const p of snow){
    const x=((p.x*W-cam.x*ppm*p.z*.25)%W+W)%W,y=((p.y*H-cam.y*ppm*p.z*.25+T*8*p.s)%H+H)%H;
    ctx.fillStyle=`rgba(220,235,240,${.15+.45*p.z})`;ctx.fillRect(x,y,p.r*p.z+.3,p.r*p.z+.3);
  }
}

/* ---------- squid ---------- */
const PAL={
 pl:{fin:'#9e3324',mant:['#4e100c','#a8392a','#d4654c','#b5442f','#5a140f'],hurt:['#eac0b0','#ffe0d4','#eac0b0'],spot:'80,8,6',head:['#5a1610','#b5482f','#6a1a12'],siph:'#8a2a1e',iris:['#5d7f9a','#22384c','#0b141c'],glow:'#7fd6ff',arm:[168,52,38]},
 en:{fin:'#5e1d44',mant:['#24071c','#6e2450','#a04876','#7a2a58','#2a0719'],hurt:['#f0d0e0','#fff','#f0d0e0'],spot:'40,0,30',head:['#2e0a24','#86305e','#36102a'],siph:'#5a1a40',iris:['#ffcc66','#aa3311','#300'],glow:'#ff3030',arm:[120,48,84]}};
function drawArms(s,en){
  const L=s.L,A=en?PAL.en.arm:playerPal().arm,body=en?'squid':(s.body||SPC().body);
  const band=!en&&fearT>0&&(fearKind==='lion'||fearKind==='snake')?(fearKind==='lion'?['#c83020','#f4e8d8']:['#111','#eee']):null;
  const rings=!en&&SPC().pal.rings;
  if(!en&&hideT>0)ctx.globalAlpha=.22;
  if(body==='vampire')drawWeb(s);
  for(const arm of s.arms){
    const p=arm.p,N=arm.n,cut=arm.cut||0,n=Math.max(2,Math.round(N*(1-cut)));
    const base=body==='octopus'?.05:body==='vampire'?(arm.ten?.007:.04):arm.ten?.022:.036;
    const w0=base*L*(!en&&grab?1.6:1)*(1+.6*((s.armK||1)-1));
    for(let i=1;i<=n;i++){
      const f=i/N;let w=w0*(1-f*.85);
      if(arm.ten&&f>.72&&body!=='vampire')w=w0*(1.25-.6*(f-.72)/.28);
      ctx.strokeStyle=band?band[(i>>1)%2]:`rgb(${A[0]+f*50|0},${A[1]+f*55|0},${A[2]+f*45|0})`;ctx.lineWidth=w;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(p[i-1].x,p[i-1].y);ctx.lineTo(p[i].x,p[i].y);ctx.stroke();
    }
    if(rings){const on=fearT>0&&fearKind==='rings'||s.hurt>0;ctx.strokeStyle=`rgba(40,130,255,${on?.95:.5})`;ctx.lineWidth=w0*.12;for(let i=2;i<=n;i+=2){ctx.beginPath();ctx.arc(p[i].x,p[i].y,w0*.3*(1-i/N*.6),0,TAU);ctx.stroke()}}
    ctx.fillStyle='rgba(255,210,190,.55)';
    for(let i=2;i<=n;i+=arm.ten?1:2){if(arm.ten&&i/N<.7)continue;ctx.beginPath();ctx.arc(p[i].x,p[i].y,w0*.22,0,TAU);ctx.fill()}
    // Swivel hooks (unlocked ability) along the club and arm tips.
    if(!en&&has('hooks')){ctx.strokeStyle='#f4ead0';ctx.lineWidth=w0*.12;for(let i=3;i<=n;i+=2){if(arm.ten&&i/N<.7)continue;const a=Math.atan2(p[i].y-p[i-1].y,p[i].x-p[i-1].x)+Math.PI/2,r=w0*(1-i/N*.6)*.75;ctx.beginPath();ctx.arc(p[i].x+Math.cos(a)*r*.3,p[i].y+Math.sin(a)*r*.3,r*.5,a-1,a+1.6);ctx.stroke()}}
    // A torn arm ends in a raw, bleeding stump.
    if(cut>.08){const e=p[n],wr=Math.max(w0*(1-n/N*.85)*1.1,w0*.45);ctx.fillStyle='#ffb3a0';ctx.beginPath();ctx.arc(e.x,e.y,wr,0,TAU);ctx.fill();ctx.fillStyle='#b8160c';ctx.beginPath();ctx.arc(e.x,e.y,wr*.6,0,TAU);ctx.fill();
      if(Math.random()<.08)parts.push({x:e.x,y:e.y,vx:rnd(-.2,.2)*L,vy:rnd(-.2,.2)*L,life:.8,max:.8,r:wr*.5,k:'bit'});continue}
    if(!en&&(suit>=5||state==='win')){const e=p[n];ctx.fillStyle='#b6e04e';ctx.beginPath();ctx.arc(e.x,e.y,w0*.5,0,TAU);ctx.fill()}
    if(!en&&body==='vampire'&&!arm.ten&&cut<.08)glow(p[n].x,p[n].y,L*.03,'#6ab0ff',.6+.3*Math.sin(T*4+arm.ph));
  }
  ctx.globalAlpha=1;
}
function drawSquidBody(s,en){
  if(!en){const b=s.body||SPC().body;if(b!=='squid'){drawAltBody(s,b);return}}
  const L=s.L,P=en?PAL.en:playerPal(),su=en?0:suit;
  orient(s,L);
  const breath=1+.05*Math.sin(T*5)-(s.dash>0?.12:0),flap=.12*(1+.3*Math.sin(T*(s.dash>0?14:4)));
  ctx.globalAlpha=(s.inv>0&&s.hurt<=0?(.65+.35*Math.sin(T*30)):1)*(!en&&hideT>0?.22:1);
  // fins
  ctx.fillStyle=P.fin;
  for(const sgn of[-1,1]){ctx.beginPath();ctx.moveTo(.48,0);ctx.bezierCurveTo(.46,sgn*flap*.9,.36,sgn*flap*1.15,.26,sgn*.05);ctx.lineTo(.3,0);ctx.closePath();ctx.fill()}
  // mantle
  ctx.save();ctx.scale(1,breath);
  ctx.beginPath();ctx.moveTo(.49,0);ctx.bezierCurveTo(.48,-.05,.39,-.086,.25,-.089);ctx.bezierCurveTo(.12,-.091,.04,-.083,0,-.07);ctx.lineTo(0,.07);
  ctx.bezierCurveTo(.04,.083,.12,.091,.25,.089);ctx.bezierCurveTo(.39,.086,.48,.05,.49,0);ctx.closePath();
  ctx.fillStyle=lg(-.09,.09,s.hurt>0?P.hurt:P.mant);ctx.fill();
  ctx.save();ctx.clip();
  for(const sp of s.spots){ctx.fillStyle=`rgba(${P.spot},${.35+.3*Math.sin(T*2.2+sp.p)})`;ctx.beginPath();ctx.arc(sp.x,sp.y,sp.r*(1+.4*Math.sin(T*3+sp.p)),0,TAU);ctx.fill()}
  if(!en){const k=skinFeat();if(k&&k.stripes){ctx.fillStyle=k.stripes;ctx.globalAlpha*=.7;for(let i=0;i<7;i++){const x=.06+i*.06;ctx.beginPath();ctx.moveTo(x,-.1);ctx.quadraticCurveTo(x+.03,0,x-.01,.1);ctx.lineTo(x+.018,.1);ctx.quadraticCurveTo(x+.048,0,x+.022,-.1);ctx.fill()}ctx.globalAlpha/=.7}}
  const sh=ctx.createLinearGradient(.49,0,0,0);sh.addColorStop(0,'rgba(255,200,180,.18)');sh.addColorStop(1,'rgba(30,0,0,.25)');ctx.fillStyle=sh;ctx.fillRect(0,-.1,.5,.2);
  ctx.fillStyle='rgba(255,230,220,.18)';ctx.beginPath();ctx.ellipse(.25,-.045,.2,.012,0,0,TAU);ctx.fill();
  ctx.restore();
  // wounds: pale scratches and sucker-tears on the mantle
  if(s.wounds&&s.wounds.length){ctx.lineCap='round';for(const w of s.wounds){ctx.strokeStyle='rgba(255,225,210,.85)';ctx.lineWidth=.014;ctx.beginPath();ctx.moveTo(w.x-Math.cos(w.a)*w.l/2,w.y-Math.sin(w.a)*w.l/2);ctx.lineTo(w.x+Math.cos(w.a)*w.l/2,w.y+Math.sin(w.a)*w.l/2);ctx.stroke();ctx.strokeStyle='rgba(140,0,0,.95)';ctx.lineWidth=.006;ctx.stroke()}}
  if(su>=2){ctx.strokeStyle='#c99a3a';ctx.lineWidth=.012;for(const x of[.1,.22,.34]){ctx.beginPath();ctx.moveTo(x,-.088);ctx.quadraticCurveTo(x+.02,0,x,.088);ctx.stroke();ctx.fillStyle='#ffe09a';ctx.beginPath();ctx.arc(x+.012,-.05,.005,0,TAU);ctx.arc(x+.012,.05,.005,0,TAU);ctx.fill()}}
  if(su>=4){ctx.fillStyle='rgba(90,200,255,.22)';ctx.beginPath();ctx.ellipse(.22,-.02,.2,.06,0,0,TAU);ctx.fill()}
  ctx.restore();
  // siphon
  ctx.fillStyle=P.siph;ctx.beginPath();ctx.moveTo(.02,.05);ctx.lineTo(-.06,.07);ctx.lineTo(-.06,.045);ctx.closePath();ctx.fill();
  // head
  ctx.fillStyle=lg(-.07,.07,P.head);ctx.beginPath();ctx.ellipse(-.045,0,.068,.062,0,0,TAU);ctx.fill();
  // eye
  const er=en?.031:SPC().eyeR;
  ctx.fillStyle='#1a0504';ctx.beginPath();ctx.arc(-.04,-.006,er*1.15,0,TAU);ctx.fill();
  const ig=ctx.createRadialGradient(-.043,-.009,0,-.04,-.006,er);ig.addColorStop(0,P.iris[0]);ig.addColorStop(.6,P.iris[1]);ig.addColorStop(1,P.iris[2]);
  ctx.fillStyle=ig;ctx.beginPath();ctx.arc(-.04,-.006,er,0,TAU);ctx.fill();
  ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(-.04,-.006,er*.55,er*.35,0,0,TAU);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.85)';ctx.beginPath();ctx.arc(-.048,-.016,er*.22,0,TAU);ctx.fill();
  if(!en)drawAcc(-.04,-.006,er);
  if(su>=3){ctx.fillStyle='rgba(255,200,80,.32)';ctx.beginPath();ctx.arc(-.04,-.006,er*1.35,0,TAU);ctx.fill()}
  if(su>=1){ctx.strokeStyle='rgba(200,240,255,.7)';ctx.lineWidth=.006;ctx.fillStyle='rgba(180,230,255,.12)';ctx.beginPath();ctx.arc(-.05,0,.105,0,TAU);ctx.fill();ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=.008;ctx.beginPath();ctx.arc(-.05,0,.085,-2.4,-1.6);ctx.stroke()}
  ctx.globalAlpha=1;ctx.restore();
  if(!en)skinLights(s);const [ex,ey]=toW(s,L,-.04,.03);glow(ex,ey,L*(en?.09:.06),P.glow,.55+.25*Math.sin(T*2));
}

/* ---------- creatures ---------- */
function drawFishBody(s,c,hh,shark){
  const w=Math.sin(c.t*c.wf)*.22;
  // tail
  ctx.save();ctx.translate(-.36,0);ctx.rotate(w);ctx.fillStyle=s.top;ctx.beginPath();
  if(shark){ctx.moveTo(0,-hh*.15);ctx.lineTo(-.2,-hh*1.9);ctx.quadraticCurveTo(-.12,-hh*.2,-.11,hh*.8);ctx.lineTo(0,hh*.15)}
  else{ctx.moveTo(0,-hh*.15);ctx.lineTo(-.17,-hh*1.15-.02);ctx.quadraticCurveTo(-.1,0,-.17,hh*1.15+.02);ctx.lineTo(0,hh*.15)}
  ctx.closePath();ctx.fill();ctx.restore();
  // dorsal
  ctx.fillStyle=s.top;ctx.beginPath();
  if(shark){ctx.moveTo(.14,-hh*.95);ctx.lineTo(.02,-hh*2.1);ctx.quadraticCurveTo(0,-hh*1.2,-.06,-hh*.9)}
  else{ctx.moveTo(.12,-hh*.97);ctx.quadraticCurveTo(0,-hh*1.7,-.12,-hh*.9)}
  ctx.fill();
  // body
  ctx.beginPath();ctx.moveTo(.5,shark?hh*.1:0);
  ctx.bezierCurveTo(shark?.47:.49,-hh*.9,.25,-hh*1.05,0,-hh);ctx.bezierCurveTo(-.2,-hh*.92,-.32,-hh*.36,-.37,-hh*.14);
  ctx.lineTo(-.37,hh*.14);ctx.bezierCurveTo(-.32,hh*.36,-.2,hh*.92,0,hh);ctx.bezierCurveTo(.25,hh*1.05,.47,hh*.8,.5,shark?hh*.1:0);ctx.closePath();
  ctx.fillStyle=lg(-hh,hh,[s.top,s.top,s.bot,s.bot]);ctx.fill();
  if(s.silver){ctx.fillStyle='rgba(255,255,255,.28)';ctx.beginPath();ctx.ellipse(.05,-hh*.05,.35,hh*.12,0,0,TAU);ctx.fill()}
  if(s.spots){ctx.fillStyle='rgba(40,30,20,.6)';for(let i=0;i<9;i++){ctx.beginPath();ctx.ellipse(.35-i*.08,-hh*.45+(i%2)*hh*.2,.02,hh*.22,0,0,TAU);ctx.fill()}}
  // pectoral
  ctx.fillStyle=s.top;ctx.globalAlpha=.85;ctx.beginPath();ctx.moveTo(.22,hh*.35);ctx.quadraticCurveTo(shark?.1:.12,hh*(shark?1.6:1),shark?.04:.08,hh*(shark?1.5:.8));ctx.lineTo(.18,hh*.4);ctx.fill();ctx.globalAlpha=1;
  // gills
  ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=.008;
  if(shark){for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(.27-i*.022,-hh*.2);ctx.lineTo(.26-i*.022,hh*.35);ctx.stroke()}}
  else{ctx.beginPath();ctx.arc(.38,0,hh*.75,-.9,.9);ctx.stroke()}
  fishExtras(s,c,hh);
  // eye
  const er=Math.max(.022,hh*(level<2?.28:.18));
  ctx.fillStyle='#0a0a0a';ctx.beginPath();ctx.arc(shark?.4:.4,-hh*.22,er,0,TAU);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.arc(.4-er*.3,-hh*.22-er*.3,er*.3,0,TAU);ctx.fill();
}
function drawCreature(c){
  const s=c.ls||c.s,len=c.len;
  if(c.body){drawArms(c.body,1);drawSquidBody(c.body,1);return}
  if(c.bait)drawBaitLine(c);
  if(FAUNA[s.kind]){FAUNA[s.kind](c,s,len);return}
  if(s.kind==='jelly'&&s.jel){drawJellyKind(c,s,len);return}
  if(s.kind==='jelly'){
    const p=1+.12*Math.sin(c.t*2.5+c.bob);
    ctx.save();ctx.translate(c.x,c.y);ctx.scale(len,len);
    ctx.strokeStyle='rgba(200,60,70,.45)';ctx.lineWidth=.012;
    for(let i=0;i<8;i++){ctx.beginPath();const x0=-.25+i*.07;ctx.moveTo(x0,.05);for(let k=1;k<6;k++)ctx.lineTo(x0+Math.sin(c.t*2+k+i)*.04,.05+k*.12);ctx.stroke()}
    ctx.fillStyle=lg(-.25,.08,['rgba(230,80,90,.9)','rgba(150,20,35,.75)']);
    ctx.beginPath();ctx.ellipse(0,0,.3/p*1.05,.22*p,0,Math.PI,TAU);ctx.quadraticCurveTo(0,.12,-.3/p*1.05,0);ctx.fill();
    ctx.restore();
    for(let i=0;i<6;i++)glow(c.x+Math.cos(i/6*Math.PI+Math.PI)*len*.27,c.y+len*.02,len*.07,'#ff3050',.4+.4*Math.sin(c.t*4+i));
    return;
  }
  if(s.kind==='shrimp'){
    orient(c,len);ctx.globalAlpha=s.glow?.8:1;
    ctx.strokeStyle=s.c;ctx.lineCap='round';
    for(let i=0;i<6;i++){ctx.lineWidth=.16-i*.017;ctx.beginPath();const a0=-.4+i*.13,a1=a0+.13;ctx.arc(0,-.2,.38,Math.PI/2+a0+Math.sin(c.t*8)*.03,Math.PI/2+a1);ctx.stroke()}
    ctx.lineWidth=.012;ctx.strokeStyle='rgba(255,170,150,.8)';
    ctx.beginPath();ctx.moveTo(.3,.0);ctx.quadraticCurveTo(.7,-.25,.9,-.05+Math.sin(c.t*3)*.05);ctx.moveTo(.3,.02);ctx.quadraticCurveTo(.6,.3,.85,.2);ctx.stroke();
    for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(.15-i*.08,.12);ctx.lineTo(.12-i*.08+Math.sin(c.t*12+i)*.03,.26);ctx.stroke()}
    ctx.fillStyle='#111';ctx.beginPath();ctx.arc(.3,-.06,.035,0,TAU);ctx.fill();
    ctx.globalAlpha=1;ctx.restore();
    if(s.glow){const[x,y]=toW(c,len,.1,.1);glow(x,y,len*.25,s.glow,.5)}
    return;
  }
  orient(c,len);
  switch(s.kind){
    case 'fish':drawFishBody(s,c,s.h/2,0);break;
    case 'shark':drawFishBody(s,c,s.h/2,1);break;
    case 'eel':{
      ctx.fillStyle=lg(-.04,.04,[s.top,s.bot]);ctx.beginPath();ctx.moveTo(.5,0);
      for(let i=0;i<=10;i++){const x=.5-i*.1,y=Math.sin(c.t*6-i*.8)*.02*i/10;ctx.lineTo(x,y-.045*(1-i/12))}
      for(let i=10;i>=0;i--){const x=.5-i*.1,y=Math.sin(c.t*6-i*.8)*.02*i/10;ctx.lineTo(x,y+.045*(1-i/12))}
      ctx.fill();ctx.strokeStyle='#e8e0d0';ctx.lineWidth=.006;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(.47-i*.012,.02);ctx.lineTo(.465-i*.012,.04);ctx.stroke()}
      ctx.strokeStyle='#333';ctx.lineWidth=.006;ctx.beginPath();ctx.moveTo(.44,.04);ctx.quadraticCurveTo(.4,.2,.5+Math.sin(c.t)*.05,.3);ctx.stroke();
      ctx.fillStyle='#000';ctx.beginPath();ctx.arc(.44,-.01,.014,0,TAU);ctx.fill();
      ctx.restore();let[x,y]=toW(c,len,.5,.3);glow(x,y,len*.06,'#ff4040',.9);[x,y]=toW(c,len,.43,.01);glow(x,y,len*.05,'#ff5555',.7);return;
    }
    case 'angler':{
      ctx.fillStyle=lg(-.3,.3,[s.top,s.bot]);ctx.beginPath();ctx.moveTo(.45,-.05);ctx.bezierCurveTo(.4,-.35,-.1,-.4,-.3,-.1);ctx.lineTo(-.45,-.18+Math.sin(c.t*8)*.05);ctx.lineTo(-.45,.18+Math.sin(c.t*8)*.05);ctx.lineTo(-.3,.1);ctx.bezierCurveTo(-.1,.38,.35,.35,.48,.12);ctx.closePath();ctx.fill();
      ctx.fillStyle='#120c0a';ctx.beginPath();ctx.moveTo(.48,.12);ctx.lineTo(.3,.05);ctx.lineTo(.46,-.04);ctx.fill();
      ctx.fillStyle='#ede3d0';for(let i=0;i<6;i++){ctx.beginPath();const x=.32+i*.028;ctx.moveTo(x,.05+i*.0);ctx.lineTo(x+.01,-.02);ctx.lineTo(x+.02,.05);ctx.fill()}
      ctx.strokeStyle='#3a2a20';ctx.lineWidth=.012;ctx.beginPath();ctx.moveTo(.3,-.28);ctx.quadraticCurveTo(.55,-.55,.62,-.3+Math.sin(c.t*2)*.04);ctx.stroke();
      ctx.fillStyle='#000';ctx.beginPath();ctx.arc(.32,-.12,.02,0,TAU);ctx.fill();
      ctx.restore();const[x,y]=toW(c,len,.62,-.3);glow(x,y,len*.22,'#b0fff0',.7+.3*Math.sin(c.t*3));return;
    }
    case 'squid':{
      ctx.strokeStyle=s.c;ctx.lineCap='round';
      for(let i=0;i<8;i++){ctx.lineWidth=.025;ctx.beginPath();ctx.moveTo(-.05,(i-3.5)*.01);ctx.quadraticCurveTo(-.25,(i-3.5)*.03+Math.sin(c.t*4+i)*.04,-.5,(i-3.5)*.04+Math.sin(c.t*4+i+1)*.06);ctx.stroke()}
      ctx.fillStyle=lg(-.08,.08,['#6a1d12',s.c,'#6a1d12']);ctx.beginPath();ctx.moveTo(.5,0);ctx.quadraticCurveTo(.3,-.1,0,-.06);ctx.lineTo(0,.06);ctx.quadraticCurveTo(.3,.1,.5,0);ctx.fill();
      ctx.beginPath();ctx.moveTo(.5,0);ctx.lineTo(.36,-.11);ctx.lineTo(.32,0);ctx.lineTo(.36,.11);ctx.fill();
      ctx.fillStyle='#0c1620';ctx.beginPath();ctx.arc(-.01,-.01,.025,0,TAU);ctx.fill();break;
    }
    case 'oar':{
      const pts=[];for(let i=0;i<=24;i++){const x=.5-i/24,y=Math.sin(c.t*3-i*.5)*.025*(i/24+.3);pts.push([x,y,.03*(1-i/30)])}
      ctx.strokeStyle='#e0303a';ctx.lineWidth=.014;ctx.beginPath();pts.forEach(([x,y,t],i)=>i?ctx.lineTo(x,y-t-.008):ctx.moveTo(x,y-t-.008));ctx.stroke();
      ctx.fillStyle=lg(-.03,.03,[s.top,s.bot]);ctx.beginPath();pts.forEach(([x,y,t],i)=>i?ctx.lineTo(x,y-t):ctx.moveTo(x,y-t));for(let i=pts.length-1;i>=0;i--)ctx.lineTo(pts[i][0],pts[i][1]+pts[i][2]);ctx.fill();
      ctx.fillStyle='rgba(120,140,160,.5)';for(let i=2;i<22;i+=2){ctx.fillRect(pts[i][0],pts[i][1]-.012,.012,.024)}
      ctx.strokeStyle='#e0303a';ctx.lineWidth=.008;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(.47-i*.01,-.03);ctx.quadraticCurveTo(.45-i*.02,-.1,.42-i*.03+Math.sin(c.t*2+i)*.01,-.12-i*.01);ctx.stroke()}
      ctx.fillStyle='#111';ctx.beginPath();ctx.arc(.48,-.005,.008,0,TAU);ctx.fill();break;
    }
    case 'mola':{
      const fl=Math.sin(c.t*3)*.08;ctx.fillStyle=s.top;
      ctx.beginPath();ctx.moveTo(-.1,-.3);ctx.lineTo(-.2+fl,-.75);ctx.lineTo(-.32,-.3);ctx.fill();ctx.beginPath();ctx.moveTo(-.1,.3);ctx.lineTo(-.2-fl,.75);ctx.lineTo(-.32,.3);ctx.fill();
      ctx.fillStyle=lg(-.4,.4,[s.top,s.bot,s.top]);ctx.beginPath();ctx.ellipse(0,0,.42,.38,0,0,TAU);ctx.fill();
      ctx.fillStyle=s.bot;ctx.beginPath();ctx.ellipse(-.4,0,.06,.3,0,0,TAU);ctx.fill();
      ctx.strokeStyle='rgba(60,60,60,.25)';ctx.lineWidth=.01;for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(.1,0,.1+i*.06,-1,1);ctx.stroke()}
      ctx.fillStyle='#222';ctx.beginPath();ctx.arc(.28,-.06,.03,0,TAU);ctx.fill();ctx.fillStyle='#3a3a3a';ctx.beginPath();ctx.ellipse(.42,.02,.02,.03,0,0,TAU);ctx.fill();break;
    }
    case 'seal':{
      const w=Math.sin(c.t*5)*.15;
      ctx.fillStyle=s.top;ctx.save();ctx.translate(-.35,0);ctx.rotate(w);ctx.beginPath();ctx.moveTo(0,-.03);ctx.lineTo(-.16,-.08);ctx.lineTo(-.15,.06);ctx.closePath();ctx.fill();ctx.restore();
      ctx.save();ctx.translate(.12,.06);ctx.rotate(.6+w);ctx.beginPath();ctx.ellipse(-.08,.04,.12,.03,0,0,TAU);ctx.fill();ctx.restore();
      ctx.fillStyle=lg(-.1,.1,[s.top,s.top,s.bot]);ctx.beginPath();ctx.moveTo(.5,.02);ctx.bezierCurveTo(.48,-.06,.38,-.09,.3,-.08);ctx.bezierCurveTo(.1,-.12,-.2,-.08,-.38,-.02);ctx.lineTo(-.38,.03);ctx.bezierCurveTo(-.2,.1,.1,.11,.3,.07);ctx.bezierCurveTo(.4,.07,.48,.06,.5,.02);ctx.fill();
      ctx.fillStyle='#111';ctx.beginPath();ctx.arc(.42,-.03,.014,0,TAU);ctx.fill();
      ctx.strokeStyle='rgba(240,230,210,.6)';ctx.lineWidth=.003;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(.48,.02);ctx.lineTo(.56,.0+i*.015);ctx.stroke()}break;
    }
  }
  ctx.restore();
  if(c.pred&&s.kind==='squid'){const[x,y]=toW(c,len,-.01,-.01);glow(x,y,len*.07,'#ff3030',.85)}
  if(s.photo){for(let i=0;i<5;i++){const[x,y]=toW(c,len,.3-i*.13,s.h*.33);glow(x,y,len*.05,s.photo,.7)}}
}
function drawRing(c){
  // size cue: red ring around creatures you cannot eat
  if(c.pred){
    const wu=c.st==='windup'||c.st==='lunge',pl=.5+.5*Math.sin(T*20);
    ctx.strokeStyle=wu?`rgba(255,60,40,${.6+.4*pl})`:'rgba(255,70,50,.5)';ctx.lineWidth=sq.L*(wu?.025:.012);
    ctx.beginPath();ctx.ellipse(c.x,c.y,c.len*.6,c.len*.3,c.a,0,TAU);ctx.stroke();
    const bw=c.len*.5,by=c.y-c.len*.38;ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(c.x-bw/2,by,bw,sq.L*.035);
    ctx.fillStyle=c.flash>0?'#fff':'#ff6a4d';ctx.fillRect(c.x-bw/2,by,bw*clamp(c.hp/c.maxhp,0,1),sq.L*.035);
    return;
  }
  if(c.len<sq.L*.8||c.s.kind==='jelly')return;
  if(hyp(c.x-sq.x,c.y-sq.y)>sq.L*6)return;
  ctx.strokeStyle=c.s.hostile?'rgba(255,70,50,.55)':'rgba(255,150,120,.3)';ctx.lineWidth=sq.L*.012;ctx.setLineDash([sq.L*.04,sq.L*.03]);
  ctx.beginPath();ctx.ellipse(c.x,c.y,c.len*.6,c.len*.3,c.a,0,TAU);ctx.stroke();ctx.setLineDash([]);
}

/* ---------- whale ---------- */
function drawWhale(w){
  orient(w,w.len);
  const ta=Math.sin(w.tail)*.22;
  const top='#3a3533',mid='#4d4642',belly='#6f665f';
  // tail
  ctx.save();ctx.translate(-.36,0);ctx.rotate(ta);
  ctx.fillStyle=lg(-.05,.05,[top,mid]);ctx.beginPath();ctx.moveTo(.02,-.05);ctx.quadraticCurveTo(-.06,-.02,-.12,-.012);ctx.lineTo(-.12,.012);ctx.quadraticCurveTo(-.06,.025,.02,.05);ctx.fill();
  ctx.save();ctx.translate(-.12,0);ctx.rotate(ta*1.4);ctx.fillStyle=top;ctx.beginPath();ctx.moveTo(.01,-.01);ctx.quadraticCurveTo(-.05,-.04,-.12,-.03);ctx.quadraticCurveTo(-.08,0,-.12,.03);ctx.quadraticCurveTo(-.05,.04,.01,.01);ctx.fill();ctx.restore();
  ctx.restore();
  // mouth interior + jaw
  const jo=w.jaw*.42;
  ctx.save();ctx.translate(.17,.066);ctx.rotate(jo);
  ctx.fillStyle='#e9dcd2';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(.3,-.004);ctx.lineTo(.3,.012);ctx.lineTo(0,.022);ctx.fill();
  ctx.fillStyle='#f7f2ea';for(let i=0;i<9;i++){const x=.05+i*.027;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+.006,-.014);ctx.lineTo(x+.012,0);ctx.fill()}
  ctx.fillStyle=mid;ctx.beginPath();ctx.moveTo(0,.01);ctx.lineTo(.3,.008);ctx.lineTo(.3,.016);ctx.quadraticCurveTo(.15,.035,0,.03);ctx.fill();
  ctx.restore();
  if(w.jaw>.05){ctx.fillStyle='#c79e9a';ctx.beginPath();ctx.moveTo(.17,.066);ctx.lineTo(.47,.062);const jx=.17+Math.cos(jo)*.3,jy=.066+Math.sin(jo)*.3;ctx.lineTo(jx,jy);ctx.closePath();ctx.fill()}
  // body
  ctx.beginPath();ctx.moveTo(.5,.01);ctx.bezierCurveTo(.507,-.06,.49,-.098,.44,-.101);ctx.lineTo(.2,-.1);ctx.bezierCurveTo(.05,-.1,-.1,-.086,-.22,-.07);
  ctx.quadraticCurveTo(-.26,-.088,-.3,-.064);ctx.quadraticCurveTo(-.34,-.052,-.38,-.05);ctx.lineTo(-.38,.046);ctx.bezierCurveTo(-.25,.07,-.05,.095,.12,.086);
  ctx.lineTo(.18,.07);ctx.bezierCurveTo(.33,.068,.47,.066,.5,.01);ctx.closePath();
  ctx.fillStyle=lg(-.1,.09,w.flash>0?['#bbb','#ddd','#eee']:[top,mid,mid,belly]);ctx.fill();
  ctx.save();ctx.clip();
  ctx.strokeStyle='rgba(0,0,0,.22)';ctx.lineWidth=.003;
  for(const r of w.wr){ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.quadraticCurveTo(r.x+.006,r.y+r.l/2,r.x,r.y+r.l);ctx.stroke()}
  ctx.strokeStyle='rgba(235,230,220,.45)';ctx.lineWidth=.003;
  for(const sc of w.scars){ctx.beginPath();if(sc.s){ctx.moveTo(sc.x,sc.y);ctx.lineTo(sc.x+.05,sc.y+.01)}else ctx.arc(sc.x,sc.y,sc.r,0,TAU);ctx.stroke()}
  ctx.fillStyle='rgba(255,255,255,.06)';ctx.beginPath();ctx.ellipse(.3,-.07,.18,.015,0,0,TAU);ctx.fill();
  ctx.restore();
  // flipper, eye, blowhole
  ctx.fillStyle=top;ctx.beginPath();ctx.ellipse(.1,.082,.04,.012,.5+Math.sin(w.tail)*.15,0,TAU);ctx.fill();
  ctx.fillStyle='#0b0908';ctx.beginPath();ctx.ellipse(.16,.035,.008,.006,0,0,TAU);ctx.fill();
  ctx.restore();
}

/* ---------- materials ---------- */
function drawMat(m){
  const r=sq.L*.13,p=1+.08*Math.sin(m.t*3);
  ctx.save();ctx.translate(m.x,m.y);ctx.scale(r*p,r*p);
  switch(m.type){
    case 'pearl':ctx.fillStyle=lg(-.6,.6,['#6b5d6e','#3a3240']);ctx.beginPath();ctx.ellipse(0,.45,1.1,.45,0,0,Math.PI);ctx.fill();ctx.beginPath();ctx.ellipse(0,-.1,1.05,.5,-.25,Math.PI,TAU);ctx.fill();
      {const g=ctx.createRadialGradient(-.15,-.1,0,0,0,.5);g.addColorStop(0,'#fff');g.addColorStop(.5,'#dfe8f5');g.addColorStop(1,'#8fa6c8');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,.25,.48,0,TAU);ctx.fill()}break;
    case 'brass':ctx.rotate(m.t*.4);ctx.fillStyle=lg(-1,1,['#ffd77a','#b9832a','#6e4a14']);ctx.beginPath();for(let i=0;i<16;i++){const a=i/16*TAU,rr=i%2?.75:1;ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr)}ctx.fill();ctx.fillStyle='#3a6a5a';ctx.globalAlpha=.5;ctx.beginPath();ctx.arc(.3,.2,.3,0,TAU);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#2a1a06';ctx.beginPath();ctx.arc(0,0,.28,0,TAU);ctx.fill();break;
    case 'silica':ctx.strokeStyle='rgba(200,250,255,.9)';ctx.lineWidth=.06;ctx.beginPath();ctx.moveTo(-.4,1);ctx.lineTo(-.5,-1);ctx.moveTo(.4,1);ctx.lineTo(.5,-1);for(let i=0;i<6;i++){const y=1-i*.4;ctx.moveTo(-.42-i*.015,y);ctx.lineTo(.42+i*.015,y-.4);ctx.moveTo(.42+i*.015,y);ctx.lineTo(-.42-i*.015,y-.4)}ctx.stroke();ctx.fillStyle='rgba(160,240,255,.15)';ctx.fillRect(-.5,-1,1,2);break;
    case 'amber':ctx.fillStyle=lg(-.7,.7,['#f6e7bf','#c9ad78','#8f7a55']);ctx.beginPath();ctx.moveTo(-.8,0);ctx.bezierCurveTo(-.8,-.7,.2,-.8,.7,-.3);ctx.bezierCurveTo(1,.2,.5,.7,0,.6);ctx.bezierCurveTo(-.5,.7,-.8,.4,-.8,0);ctx.fill();ctx.fillStyle='rgba(90,70,40,.35)';for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(-.4+i*.22,(i%2)*.2-.1,.08,0,TAU);ctx.fill()}break;
    case 'kelp':ctx.strokeStyle='#7a9a2a';ctx.lineWidth=.18;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(-.8,-.2+i*.13);ctx.bezierCurveTo(-.2,-.6+i*.15,.2,.4+i*.05,.9,-.1+i*.12);ctx.stroke()}ctx.fillStyle='#c79a4a';ctx.fillRect(-.1,-.35,.2,.8);break;
  }
  ctx.restore();
  glow(m.x,m.y,r*3.2*p,MAT[m.type].c,.55);
}

/* ---------- overlays ---------- */
function drawDarkness(){
  const l=LV[level];if(l.dark<=0)return;
  ctx.setTransform(DPR,0,0,DPR,0,0);
  const sx=W/2+(sq.x-cam.x)*ppm,sy=H/2+(sq.y-cam.y)*ppm,m=Math.max(W,H);
  const g=ctx.createRadialGradient(sx,sy,Math.min(W,H)*(.2+.08*ST().eye),sx,sy,m*(.6+.12*ST().eye));
  g.addColorStop(0,'rgba(0,2,6,0)');g.addColorStop(.5,`rgba(0,2,6,${l.dark*.6})`);g.addColorStop(1,`rgba(0,2,6,${l.dark})`);
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
}
function worldTx(){const sx=shake>0?rnd(-1,1)*shake*12:0,sy=shake>0?rnd(-1,1)*shake*12:0;ctx.setTransform(DPR*ppm,0,0,DPR*ppm,DPR*(W/2-cam.x*ppm+sx),DPR*(H/2-cam.y*ppm+sy))}
function drawGlows(){
  worldTx();ctx.globalCompositeOperation='lighter';
  for(const g of glows){ctx.globalAlpha=clamp(g.a,0,1);ctx.drawImage(glowSprite(g.c),g.x-g.r,g.y-g.r,g.r*2,g.r*2)}
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';glows=[];
}
function edgeArrow(x,y,col,label){
  const sx=W/2+(x-cam.x)*ppm,sy=H/2+(y-cam.y)*ppm,pad=34;
  if(sx>pad&&sx<W-pad&&sy>120&&sy<H-pad)return;
  const cx=W/2,cy=H/2,a=Math.atan2(sy-cy,sx-cx);
  const k=Math.min((W/2-pad)/Math.abs(Math.cos(a)||1e-6),(H/2-pad-40)/Math.abs(Math.sin(a)||1e-6));
  const ax=cx+Math.cos(a)*k,ay=Math.max(150,cy+Math.sin(a)*k+20);
  ctx.save();ctx.translate(ax,ay);ctx.rotate(a);ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=12;
  ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,-10);ctx.lineTo(-3,0);ctx.lineTo(-8,10);ctx.closePath();ctx.fill();ctx.restore();
  if(label){ctx.font='600 12px Barlow,sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.55)';ctx.strokeText(label,ax-Math.cos(a)*24,ay-Math.sin(a)*24+4);ctx.fillStyle=col;ctx.fillText(label,ax-Math.cos(a)*24,ay-Math.sin(a)*24+4)}
}
function drawHUDcanvas(){
  ctx.setTransform(DPR,0,0,DPR,0,0);
  // sonar
  for(const r of rings){
    const sx=W/2+(r.x-cam.x)*ppm,sy=H/2+(r.y-cam.y)*ppm,rr=r.r*ppm;
    ctx.strokeStyle=r.red?`rgba(255,80,60,${r.life/r.max*.8})`:`rgba(170,220,255,${r.life/r.max*.45})`;ctx.lineWidth=r.red?3:2;
    ctx.beginPath();ctx.arc(sx,sy,rr,r.a-.7,r.a+.7);ctx.stroke();
  }
  ctx.textAlign='center';
  for(const t of texts){const sx=W/2+(t.x-cam.x)*ppm,sy=H/2+(t.y-cam.y)*ppm;ctx.globalAlpha=clamp(t.life,0,1);ctx.fillStyle=t.c;ctx.font='700 18px "Barlow Condensed",sans-serif';ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillText(t.t,sx,sy)}
  ctx.globalAlpha=1;ctx.shadowBlur=0;
  for(const t of taps){t.t+=1/60;ctx.strokeStyle=t.d?`rgba(255,106,77,${1-t.t*2})`:`rgba(160,231,228,${.8-t.t*2})`;ctx.lineWidth=2;ctx.beginPath();ctx.arc(t.x,t.y,10+t.t*60*(t.d?1.6:1),0,TAU);ctx.stroke()}
  taps=taps.filter(t=>t.t<.45);
  // arrows
  let best=null,bd=1e9;for(const m of mats){const d=hyp(m.x-sq.x,m.y-sq.y);if(d<bd){bd=d;best=m}}
  if(best)edgeArrow(best.x,best.y,MAT[best.type].c,Math.round(bd)+' m');
  // Big eyes see threats from much further away.
  const eye=ST().eye;
  for(const w of whales)if(w.st!=='leave'&&w.st!=='flee')edgeArrow(w.x,w.y,'#ff4a3a',eye>=1.5?'Whale '+Math.round(hyp(w.x-sq.x,w.y-sq.y))+' m':'Whale');
  humanArrows();
  for(const c of creatures)if(c.pred&&c.st!=='leave'&&c.st!=='flee'&&hyp(c.x-sq.x,c.y-sq.y)<viewR*(1+.4*eye))edgeArrow(c.x,c.y,'#ff9a3a',c.s.kind==='squid'?'Squid':'Shark');
  if(hurtFlash>0){ctx.fillStyle=`rgba(200,0,0,${hurtFlash*.35})`;ctx.fillRect(0,0,W,H)}
  const v=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.45)');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
}
let hudCache='';
function updateHUD(){
  const l=LV[level];
  const key=[level,Math.round(sq.inj*100),sq.str.toFixed(2),Math.round(bulk()*100),Math.round(sq.hp),Math.round(sq.en),Math.round(heat),sq.L.toFixed(3),matsHave,isLand()&&land?Math.round(land.hyd):0,Math.round(danger()*20),sq.thr<.6].join();
  if(key!==hudCache){
    hudCache=key;
    $('lvl').innerHTML=`${level+1}. ${l.name}<small>${l.depth}</small>`;
    $('miles').innerHTML=l.land?'<b>Tiki bar</b>up the beach':`<b>${l.miles.toLocaleString()} mi</b>to California`;
    $('hpb').style.width=clamp(sq.hp,0,100)+'%';$('enb').style.width=sq.en+'%';$('nzb').style.width=heat+'%';$('nz').classList.toggle('hot',heat>70);
    const gs=$('gSize');gs.textContent=`Size ${fmtLen(sq.L)} / ${goalL} m`;gs.className='goal'+(sq.L>=goalL?' ok':'');
    const gm=$('gMat');gm.textContent=`${MAT[l.mat].pl} ${Math.min(matsHave,l.need)} / ${l.need}`;gm.className='goal'+(matsHave>=l.need?' ok':'');$('gJet').textContent=`Jet ×${dashMul().toFixed(2)}${dashPow()>=dashCap()-.001?' · max':''}`;$('gAg').textContent=`Agility ${Math.round((1-.75*bulk())*(.55+.45*speedMul())*100)}%`;if(l.land){gs.textContent=`Water ${Math.round(land.hyd)}%`;gs.className='goal'+(land.hyd<30?' bad':' ok');$('gAg').textContent=sq.thr<.6?'Creeping':'Crawling'}
    const sc=$('gScent'),dgv=danger();sc.textContent=dgv>0?`Scent ${Math.round(dgv/1.6*100)}%`:'Scent fresh';sc.className='goal'+(dgv>=1?' bad':dgv<=0?' ok':'');
    const gw=$('gInj');gw.textContent=sq.inj>.03?`Wounds ${Math.round(sq.inj*100)}% · −${Math.round(sq.inj*40)}% power`:'Unhurt';gw.className='goal'+(sq.inj>.4?' bad':sq.inj<=.03?' ok':'');$('gStr').textContent=`Strength ×${sq.str.toFixed(2)}`;
  }
  abilHUD();
  let eng=null,ed=1e9;
  for(const w of whales){const dd=hyp(w.x-sq.x,w.y-sq.y);if(w.st!=='leave'&&w.st!=='flee'&&dd<viewR*1.3&&dd<ed){ed=dd;eng=w}}
  for(const c of creatures){const dd=hyp(c.x-sq.x,c.y-sq.y);if(c.pred&&c.st!=='leave'&&c.st!=='flee'&&dd<viewR&&dd<ed){ed=dd;eng=c}}
  if(grab)eng=grab.o;
  $('grip').style.display=grab||trap?'block':'none';
  const gl=trap?'TRAPPED · TAP FAST TO STRUGGLE FREE':'GRIP · TAP FAST TO SQUEEZE, DOUBLE TAP TO BITE';if($('grip').firstChild.nodeValue!==gl)$('grip').firstChild.nodeValue=gl;
  if(grab)$('gripb').style.width=clamp(grab.grip,0,100)+'%';else if(trap)$('gripb').style.width=clamp(trap.prog,0,100)+'%';
  battleTarget=eng?1:0;$('boss').style.display=eng?'block':'none';
  if(eng){$('bossb').style.width=clamp(eng.hp/eng.maxhp*100,0,100)+'%';const nm=eng.s?eng.s.n:'sperm whale';if($('bossN').textContent!==nm.toUpperCase())$('bossN').textContent=nm.toUpperCase()}
}

/* ---------- beach ending ---------- */
function drawBeach(){
  ctx.setTransform(DPR,0,0,DPR,0,0);
  const t=winT,hz=H*.48;
  ctx.fillStyle=lg(0,hz,['#3a5fa8','#e98a6a','#ffcf8a']);ctx.fillRect(0,0,W,hz);
  const sunY=hz-H*.06+Math.max(0,t-4)*2;
  const sg=ctx.createRadialGradient(W*.68,sunY,0,W*.68,sunY,H*.2);sg.addColorStop(0,'#fff6d8');sg.addColorStop(.2,'#ffd27a');sg.addColorStop(1,'rgba(255,180,100,0)');ctx.fillStyle=sg;ctx.fillRect(0,0,W,hz);
  ctx.fillStyle=lg(hz,H*.72,['#f1a072','#3a7da0','#1e5f80']);ctx.fillRect(0,hz,W,H*.24);
  ctx.fillStyle='rgba(255,230,180,.5)';for(let i=0;i<18;i++){const y=hz+4+i*i*.6;ctx.fillRect(W*.68-30+Math.sin(t*2+i)*10,y,60-i*2,2)}
  // waves and sand
  ctx.fillStyle='#e8d3a6';ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(0,H*.74);for(let x=0;x<=W;x+=10)ctx.lineTo(x,H*.72+Math.sin(x*.01)*8);ctx.lineTo(W,H);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();for(let x=0;x<=W;x+=8)ctx.lineTo(x,H*.715+Math.sin(x*.03+t*2)*3+Math.sin(t)*4);ctx.lineTo(W,H*.73);ctx.lineTo(0,H*.73);ctx.fill();
  // palms
  const palm=(x,h,lean)=>{ctx.strokeStyle='#3a2a1c';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(x,H*.78);ctx.quadraticCurveTo(x+lean*.5,H*.78-h*.5,x+lean,H*.78-h);ctx.stroke();
    ctx.strokeStyle='#1e3a1a';ctx.lineWidth=5;for(let i=0;i<7;i++){const a=-Math.PI+i/6*Math.PI+Math.sin(t*1.5+i)*.05;ctx.beginPath();ctx.moveTo(x+lean,H*.78-h);ctx.quadraticCurveTo(x+lean+Math.cos(a)*h*.25,H*.78-h+Math.sin(a)*h*.2-10,x+lean+Math.cos(a)*h*.42,H*.78-h+Math.sin(a)*h*.15+h*.12);ctx.stroke()}};
  palm(W*.12,H*.42,30);palm(W*.88,H*.36,-25);
  // sign
  ctx.fillStyle='#6a4a2a';ctx.fillRect(W*.22,H*.7,5,H*.12);ctx.fillStyle='#f3e6c8';ctx.fillRect(W*.22-50,H*.66,105,30);ctx.fillStyle='#8a2a1e';ctx.font='700 18px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillText('CALIFORNIA',W*.22+2,H*.66+21);
  // umbrella
  const ux=W*.7;ctx.strokeStyle='#ddd';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ux,H*.88);ctx.lineTo(ux,H*.68);ctx.stroke();
  ctx.fillStyle='#ff6a4d';ctx.beginPath();ctx.moveTo(ux-60,H*.7);ctx.quadraticCurveTo(ux,H*.6,ux+60,H*.7);ctx.fill();
  // squid walking out
  const p=clamp(t/4.5,0,1),e=1-(1-p)**3,s=Math.min(W,H)*.32;
  const x=lerp(W*.3,W*.55,e),y=lerp(H*.82,H*.79,e);
  if(!sq.beach){sq.beach=1}
  const fake={x:0,y:0,a:-Math.PI/2,L:1,inv:0,hurt:0,dash:0,spots:sq.spots,arms:[]};
  ctx.setTransform(DPR,0,0,DPR,DPR*x,DPR*(y-s*.45));
  ctx.scale(s,s);
  // walking arms
  for(let i=0;i<8;i++){const ph=t*6+i;const bx=(i-3.5)*.03,lx=(i-3.5)*.07+Math.sin(ph)*.03;ctx.strokeStyle='#b5442f';ctx.lineWidth=.03;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(bx,.02);ctx.quadraticCurveTo(bx*1.5,.25,lx,.45-Math.max(0,Math.sin(ph))*.04);ctx.stroke();ctx.fillStyle='#b6e04e';ctx.beginPath();ctx.arc(lx,.45-Math.max(0,Math.sin(ph))*.04,.022,0,TAU);ctx.fill()}
  const sv=suit;suit=5;const bob=Math.sin(t*6)*.008;
  ctx.translate(0,bob);
  const saveT=T;drawSquidBody(fake);suit=sv;T=saveT;glows=[];
  ctx.setTransform(DPR,0,0,DPR,0,0);drawColada(x+s*.2,y-s*.42+Math.sin(t*6)*s*.01,s*.07,clamp(1-(t-6)/8,.2,1));
  if(t<1.2){ctx.fillStyle=`rgba(0,0,0,${1-t/1.2})`;ctx.fillRect(0,0,W,H)}
}

/* ---------- title backdrop ---------- */
let titleSq=null;
function drawTitle(){
  if(!titleSq){titleSq=newSquid(1,1,SPC().body);titleSq.x=0;titleSq.y=0}
  const s=titleSq;s.ta=Math.sin(T*.3)*.8-.4;s.a=lerp(s.a,s.ta,.02);s.x+=Math.cos(s.a)*.01;s.y+=Math.sin(s.a)*.01;
  const saveSq=sq;sq=s;
  for(const arm of s.arms){const ca=Math.cos(s.a),sa=Math.sin(s.a),f=ca<0?-1:1;arm.p[0].x=s.x+(-.1)*ca-arm.off*f*sa;arm.p[0].y=s.y+(-.1)*sa+arm.off*f*ca;const seg=arm.len/arm.n;
    for(let i=1;i<=arm.n;i++){const pr=arm.p[i-1],p=arm.p[i],b=s.a+Math.PI+arm.spread+Math.sin(T*3+i*.45+arm.ph)*(.12+.3*i/arm.n);p.x+=(pr.x+Math.cos(b)*seg-p.x)*.15;p.y+=(pr.y+Math.sin(b)*seg-p.y)*.15;const dx=p.x-pr.x,dy=p.y-pr.y,d=hyp(dx,dy)||1;p.x=pr.x+dx/d*seg;p.y=pr.y+dy/d*seg}}
  cam.x=s.x-.25;cam.y=s.y+.05;ppm=Math.min(W,H)/2.6;viewR=hyp(W,H)/2/ppm;
  level=Math.min(level,LV.length-1);
  drawBG();worldTx();drawArms(s);drawSquidBody(s);drawDarkness();drawGlows();
  sq=saveSq;
}

