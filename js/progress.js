/* Colossal: squid to California — lifetime stats, milestones, unlockable looks and perks */
'use strict';
// Everything you do across all games adds to lifetime stats. Milestones unlock cephalopods early
// (as well as one per finished game), colour morphs, accessories and small perks.
const PKEY='colossal-squid-prof';
function loadP(){try{return Object.assign({meals:0,battles:0,whales:0,levels:0,runs:0,coladas:0,escapes:0,got:{},skin:'',acc:''},JSON.parse(localStorage.getItem(PKEY)||'{}'))}catch(e){return{meals:0,battles:0,whales:0,levels:0,runs:0,coladas:0,escapes:0,got:{},skin:'',acc:''}}}
let prof=loadP();
function saveP(){try{localStorage.setItem(PKEY,JSON.stringify(prof))}catch(e){}}

const STAT_N={meals:'meals eaten',battles:'hunters beaten',whales:'sperm whales beaten',levels:'levels cleared',runs:'trips to California',coladas:'piña coladas drunk',escapes:'traps escaped'};
// type: ceph (index into CEPH), skin (palette), acc (worn accessory), perk (always on once unlocked)
const FEATS=[
 {id:'c1',type:'ceph',ceph:1,stat:'battles',need:8},
 {id:'c2',type:'ceph',ceph:2,stat:'meals',need:400},
 {id:'c3',type:'ceph',ceph:3,stat:'escapes',need:6},
 {id:'c4',type:'ceph',ceph:4,stat:'whales',need:6},
 {id:'c5',type:'ceph',ceph:5,stat:'levels',need:18},
 {id:'albino',type:'skin',name:'Albino morph',desc:'Pale and pink-eyed.',stat:'meals',need:150,
  pal:{fin:'#e8d8d0',mant:['#b8a8a0','#f0e4de','#fff8f4','#f0e0d8','#b0a098'],spot:'230,150,150',head:['#c8b8b0','#f4e8e2','#c8b8b0'],siph:'#d8c0b8',iris:['#ff8090','#c02040','#400010'],arm:[226,206,198]}},
 {id:'glow',type:'skin',name:'Bioluminescent',desc:'Deep blue with glowing spots.',stat:'levels',need:5,
  pal:{fin:'#123a6a',mant:['#04102a','#123a7a','#2a6ac0','#164a8a','#04102a'],spot:'120,220,255',head:['#081a3a','#1a4a8a','#081a3a'],siph:'#0a2a5a',iris:['#a0ffff','#2080c0','#001020'],arm:[30,70,140]},lights:'#6ff0ff'},
 {id:'gold',type:'skin',name:'Golden',desc:'For a whale-beater.',stat:'whales',need:3,
  pal:{fin:'#c89a20',mant:['#6a4a08','#c8981e','#ffe080','#d8a828','#6a4a08'],spot:'140,90,0',head:['#7a5410','#d8a830','#7a5410'],siph:'#a07818',iris:['#fff0a0','#a07010','#201000'],arm:[214,166,48]}},
 {id:'tiger',type:'skin',name:'Tiger stripes',desc:'Battle stripes across your mantle.',stat:'battles',need:15,stripes:'#1a0604'},
 {id:'shades',type:'acc',name:'Beach shades',desc:'You have earned them.',stat:'coladas',need:1},
 {id:'crown',type:'acc',name:'Kraken crown',desc:'Ruler of the Pacific.',stat:'runs',need:2},
 {id:'tough',type:'perk',name:'Scarred hide',desc:'Take 10% less damage.',stat:'escapes',need:3},
 {id:'quiet',type:'perk',name:'Silent siphon',desc:'Make 15% less noise.',stat:'levels',need:10},
 {id:'gulp',type:'perk',name:'Bottomless beak',desc:'Eat 20% faster.',stat:'meals',need:800},
];
const featById=id=>FEATS.find(f=>f.id===id);
const perk=id=>!!prof.got[id];
function cephOpen(i){return i===0||i<=unlocks.n||!!prof.got['c'+i]}
let unlockToasts=[];
// Count a lifetime stat and unlock anything it completes.
function stat(k,n=1){
  prof[k]=(prof[k]||0)+n;
  for(const f of FEATS)if(!prof.got[f.id]&&f.stat===k&&prof[k]>=f.need){
    prof.got[f.id]=1;
    unlockToasts.push(f.type==='ceph'?`Unlocked the ${CEPH[f.ceph].name}!`:`Unlocked ${f.type==='perk'?'perk':'look'}: ${f.name}`);
  }
  saveP();
}
function tickUnlockToasts(){if(unlockToasts.length&&T-(tickUnlockToasts.t||-9)>2.6){tickUnlockToasts.t=T;toast(unlockToasts.shift());sfx.mat()}}
function skinFeat(){const f=featById(prof.skin);return f&&prof.got[f.id]?f:null}
function accOn(){return prof.got[prof.acc]?prof.acc:''}

function featLine(f){
  const got=!!prof.got[f.id],p=Math.min(prof[f.stat]||0,f.need);
  const name=f.type==='ceph'?CEPH[f.ceph].name:f.name;
  const how=`${p.toLocaleString()} / ${f.need.toLocaleString()} ${STAT_N[f.stat]}`;
  return{got,name,how};
}
// The Unlocks screen: progress on every milestone, and pick your look.
function showUnlocks(){
  $('title').classList.remove('on');
  const sec=(type,title)=>{
    const rows=FEATS.filter(f=>f.type===type).map(f=>{
      const {got,name,how}=featLine(f),sel=(type==='skin'&&prof.skin===f.id)||(type==='acc'&&prof.acc===f.id);
      const pick=got&&(type==='skin'||type==='acc');
      return `<${pick?'button type="button"':'div'} class="feat${got?'':' locked'}${sel?' cur':''}"${pick?` data-f="${f.id}"`:''}><b>${got?'':'🔒 '}${name}</b>${f.desc?`<small>${f.desc}</small>`:''}<small class="how">${got?(pick?(sel?'Wearing · tap to remove':'Tap to wear'):'Unlocked'):how}</small></${pick?'button':'div'}>`;
    }).join('');
    return `<p class="k">${title}</p><div class="feats">${rows}</div>`;
  };
  const st=Object.keys(STAT_N).map(k=>`${(prof[k]||0).toLocaleString()} ${STAT_N[k]}`).join(' · ');
  card(`<h2>Unlocks</h2><p class="small">${st}</p>${sec('ceph','Cephalopods (or reach California to unlock the next)')}${sec('skin','Colour morphs')}${sec('acc','Accessories')}${sec('perk','Perks, always on once unlocked')}`,
    [{t:'Back',alt:1,f:()=>{hideCard();showTitle()}}]);
  for(const b of document.querySelectorAll('.feat[data-f]'))b.onclick=()=>{initAudio();sfx.ui();const f=featById(b.dataset.f);
    if(f.type==='skin')prof.skin=prof.skin===f.id?'':f.id;else prof.acc=prof.acc===f.id?'':f.id;saveP();titleSq=null;showUnlocks()};
}
function skinLights(s){const k=skinFeat();if(!k||!k.lights)return;for(const sp of s.spots.slice(0,14)){const[x,y]=toW(s,s.L,sp.x,sp.y);glow(x,y,s.L*.03,k.lights,.5+.4*Math.sin(T*2.5+sp.p))}}
// Worn accessory, drawn in the body's local space at the eye.
function drawAcc(x,y,r){
  const a=accOn();if(!a)return;
  if(a==='shades'){ctx.fillStyle='#0b0b10';ctx.beginPath();ctx.ellipse(x,y,r*1.35,r*1.05,0,0,TAU);ctx.fill();ctx.fillStyle='rgba(120,200,255,.45)';ctx.beginPath();ctx.ellipse(x-r*.35,y-r*.35,r*.45,r*.25,-.5,0,TAU);ctx.fill();
    ctx.strokeStyle='#0b0b10';ctx.lineWidth=r*.35;ctx.beginPath();ctx.moveTo(x+r*1.2,y);ctx.lineTo(x+r*3,y-r*.3);ctx.stroke()}
  else if(a==='crown'){ctx.fillStyle='#ffd24a';ctx.strokeStyle='#8a5a00';ctx.lineWidth=r*.15;const cx=x-r*.2,cy=y-r*2.4,w=r*1.8;ctx.beginPath();ctx.moveTo(cx-w,cy+r);ctx.lineTo(cx-w,cy-r*.4);ctx.lineTo(cx-w*.5,cy+r*.2);ctx.lineTo(cx,cy-r*.9);ctx.lineTo(cx+w*.5,cy+r*.2);ctx.lineTo(cx+w,cy-r*.4);ctx.lineTo(cx+w,cy+r);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#ff3a5a';ctx.beginPath();ctx.arc(cx,cy+r*.35,r*.3,0,TAU);ctx.fill()}
}
