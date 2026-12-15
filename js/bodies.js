/* Colossal: squid to California — drawing the other cephalopod body plans: cuttlefish, octopus, vampire squid */
'use strict';
// Local coordinates are in body lengths, mantle toward +x, head at 0, arms trailing toward -x (see orient()).
function playerPal(){const k=skinFeat();return Object.assign({},PAL.pl,SPC().pal,k&&k.pal?k.pal:{})}
function suitBits(su,cx,rx,ry){
  if(su>=2){ctx.strokeStyle='#c99a3a';ctx.lineWidth=.012;for(const x of[cx-rx*.5,cx,cx+rx*.5]){ctx.beginPath();ctx.moveTo(x,-ry);ctx.quadraticCurveTo(x+.02,0,x,ry);ctx.stroke()}}
  if(su>=4){ctx.fillStyle='rgba(90,200,255,.22)';ctx.beginPath();ctx.ellipse(cx,0,rx*.8,ry*.6,0,0,TAU);ctx.fill()}
}
function dome(su,x){
  if(su<1)return;
  ctx.strokeStyle='rgba(200,240,255,.7)';ctx.lineWidth=.006;ctx.fillStyle='rgba(180,230,255,.12)';ctx.beginPath();ctx.arc(x,0,.1,0,TAU);ctx.fill();ctx.stroke();
}
function eyeAt(x,y,r,P,pupil){
  ctx.fillStyle='#120404';ctx.beginPath();ctx.arc(x,y,r*1.15,0,TAU);ctx.fill();
  const ig=ctx.createRadialGradient(x-r*.2,y-r*.2,0,x,y,r);ig.addColorStop(0,P.iris[0]);ig.addColorStop(.6,P.iris[1]);ig.addColorStop(1,P.iris[2]);
  ctx.fillStyle=ig;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  ctx.fillStyle='#000';
  if(pupil==='w'){ctx.lineWidth=r*.35;ctx.strokeStyle='#000';ctx.beginPath();ctx.moveTo(x-r*.7,y-r*.3);ctx.lineTo(x-r*.35,y+r*.35);ctx.lineTo(x,y-r*.05);ctx.lineTo(x+r*.35,y+r*.35);ctx.lineTo(x+r*.7,y-r*.3);ctx.stroke()}
  else if(pupil==='bar'){ctx.fillRect(x-r*.7,y-r*.18,r*1.4,r*.36)}
  else{ctx.beginPath();ctx.ellipse(x,y,r*.55,r*.38,0,0,TAU);ctx.fill()}
  ctx.fillStyle='rgba(255,255,255,.85)';ctx.beginPath();ctx.arc(x-r*.3,y-r*.3,r*.22,0,TAU);ctx.fill();
  drawAcc(x,y,r);
}
function drawAltBody(s,b){
  const L=s.L,P=playerPal(),su=suit;
  orient(s,L);
  ctx.globalAlpha=(s.inv>0&&s.hurt<=0?(.65+.35*Math.sin(T*30)):1)*(hideT>0?.22:1);
  const hurt=s.hurt>0;
  if(b==='cuttle'){
    // fin skirt rippling all around the mantle
    ctx.fillStyle=P.fin;ctx.globalAlpha*=.85;ctx.beginPath();
    for(let i=0;i<=48;i++){const t=i/48*TAU,w=.012*Math.sin(t*12-T*(s.dash>0?16:7));ctx.lineTo(.21+Math.cos(t)*(.27+w),Math.sin(t)*(.135+w))}
    ctx.fill();ctx.globalAlpha/=.85;
    ctx.beginPath();ctx.ellipse(.21,0,.25,.11,0,0,TAU);ctx.fillStyle=lg(-.11,.11,hurt?P.hurt:P.mant);ctx.fill();
    ctx.save();ctx.clip();
    // "passing clouds": dark bands rolling along the body (fast when mesmerising prey)
    const sp=abCd.hypno>ABILS.hypno.cd-5?1.2:.15;
    ctx.fillStyle=`rgba(30,15,5,${sp>1?.55:.25})`;
    for(let k=0;k<9;k++){const x=-.05+((k*.065+T*sp)%.58);ctx.beginPath();ctx.ellipse(x,0,.012,.12,.2,0,TAU);ctx.fill()}
    for(const sp2 of s.spots.slice(0,20)){ctx.fillStyle='rgba(255,250,230,.25)';ctx.beginPath();ctx.arc(sp2.x,sp2.y,sp2.r*1.3,0,TAU);ctx.fill()}
    ctx.restore();
    suitBits(su,.22,.2,.1);
    ctx.fillStyle=lg(-.07,.07,P.head);ctx.beginPath();ctx.ellipse(-.03,0,.06,.075,0,0,TAU);ctx.fill();
    eyeAt(-.025,-.03,.024,P,'w');dome(su,-.03);
  }else if(b==='octopus'){
    ctx.beginPath();ctx.ellipse(.2,0,.24,.16+.01*Math.sin(T*4),0,0,TAU);ctx.fillStyle=lg(-.17,.17,hurt?P.hurt:P.mant);ctx.fill();
    ctx.save();ctx.clip();
    if(P.band){const lion=fearT>0&&fearKind==='lion',snake=fearT>0&&fearKind==='snake';
      ctx.fillStyle=lion?'rgba(200,40,20,.7)':snake?'rgba(10,10,10,.8)':'rgba(40,25,10,.55)';
      for(let k=0;k<6;k++){ctx.beginPath();ctx.ellipse(.02+k*.08,0,.022,.18,.25,0,TAU);ctx.fill()}}
    for(const sp of s.spots.slice(0,30)){ctx.fillStyle=`rgba(${P.spot},.35)`;ctx.beginPath();ctx.arc(sp.x*.95,sp.y*1.6,sp.r*1.6,0,TAU);ctx.fill()}
    ctx.restore();
    if(P.rings){const on=fearT>0&&fearKind==='rings'||hurt||grab,a=on?.95:.45;
      for(const sp of s.spots.slice(0,16)){const x=sp.x*.95,y=sp.y*1.6;ctx.strokeStyle=`rgba(40,130,255,${a})`;ctx.lineWidth=.009;ctx.beginPath();ctx.arc(x,y,.013,0,TAU);ctx.stroke();ctx.fillStyle='rgba(10,10,20,.8)';ctx.beginPath();ctx.arc(x,y,.007,0,TAU);ctx.fill()}}
    suitBits(su,.2,.18,.15);
    ctx.fillStyle=lg(-.08,.08,P.head);ctx.beginPath();ctx.ellipse(-.03,0,.07,.085,0,0,TAU);ctx.fill();
    ctx.fillStyle=P.head[1];ctx.beginPath();ctx.arc(-.01,-.07,.028,0,TAU);ctx.fill();
    eyeAt(-.01,-.07,.02,P,'bar');dome(su,-.03);
  }else{ // vampire squid
    const fl=Math.sin(T*(s.dash>0?12:4))*.2;
    ctx.fillStyle=P.fin;
    for(const sg of[-1,1]){ctx.save();ctx.translate(.3,sg*.08);ctx.rotate(sg*(.6+fl));ctx.beginPath();ctx.ellipse(.0,sg*.03,.035,.06,0,0,TAU);ctx.fill();ctx.restore()}
    ctx.beginPath();ctx.ellipse(.17,0,.2,.095,0,0,TAU);ctx.fillStyle=lg(-.1,.1,hurt?P.hurt:P.mant);ctx.fill();
    if(armorT>0){ctx.strokeStyle='#e8c0c8';ctx.lineWidth=.008;for(let i=0;i<14;i++){const t=i/14*TAU;ctx.beginPath();ctx.moveTo(.17+Math.cos(t)*.2,Math.sin(t)*.095);ctx.lineTo(.17+Math.cos(t)*.25,Math.sin(t)*.13);ctx.stroke()}}
    suitBits(su,.17,.15,.09);
    ctx.fillStyle=lg(-.08,.08,P.head);ctx.beginPath();ctx.ellipse(-.03,0,.065,.08,0,0,TAU);ctx.fill();
    eyeAt(-.025,-.025,.034,P,'');dome(su,-.03);
  }
  ctx.globalAlpha=1;ctx.restore();
  skinLights(s);const [ex,ey]=toW(s,L,-.03,.03);glow(ex,ey,L*.05,P.glow,(.45+.25*Math.sin(T*2))*(hideT>0?.2:1));
  if(b==='vampire'){for(const sg of[-1,1]){const[x,y]=toW(s,L,.3,sg*.08);glow(x,y,L*.06,'#6ab0ff',.6+.3*Math.sin(T*3+sg))}}
  if(b==='octopus'&&P.rings&&(fearT>0&&fearKind==='rings'))glow(s.x,s.y,L*.4,'#2a7cff',.5+.3*Math.sin(T*14));
}
// Webbing between a vampire squid's arms.
function drawWeb(s){
  const arms=s.arms.filter(a=>!a.ten),P=playerPal();
  ctx.fillStyle=`rgba(${P.arm[0]*.6|0},${P.arm[1]*.6|0},${P.arm[2]*.6|0},${hideT>0?.2:.85})`;
  for(let j=0;j<arms.length-1;j++){
    const a=arms[j].p,b=arms[j+1].p,m=Math.round(arms[j].n*.6);
    ctx.beginPath();ctx.moveTo(a[0].x,a[0].y);for(let i=1;i<=m;i++)ctx.lineTo(a[i].x,a[i].y);for(let i=m;i>=0;i--)ctx.lineTo(b[i].x,b[i].y);ctx.fill();
  }
}
