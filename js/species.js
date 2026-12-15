/* Colossal: squid to California — playable cephalopods, their real-life traits, unlocks and the selector */
'use strict';
// Each cephalopod changes how you move, hunt and defend yourself, which abilities you unlock,
// and which extra enemies (including humans) you meet. They unlock one per finished game, and each
// is harder than the last. Stats are multipliers on the colossal squid's.
//   speed/dash/turn: movement   armor: damage taken is divided by this   str: damage dealt
//   reach: how far the tentacles or arms strike   eat: how fast you eat   eye: how far you see threats
//   regen: how fast wounds and torn arms heal   noise: how much noise size makes
const CEPH=[
 {id:'colossal',name:'Colossal squid',sci:'Mesonychoteuthis hamiltoni',body:'squid',diff:0,
  pal:{fin:'#9e3324',mant:['#4e100c','#a8392a','#d4654c','#b5442f','#5a140f'],spot:'80,8,6',head:['#5a1610','#b5482f','#6a1a12'],siph:'#8a2a1e',iris:['#5d7f9a','#22384c','#0b141c'],glow:'#7fd6ff',arm:[168,52,38]},
  eyeR:.042,
  fact:'The heaviest invertebrate alive, with the largest eyes of any animal (27 cm across), probably for spotting sperm whales by the glow they stir up. It is a slow ambush hunter: it waits, then shoots out two hooked tentacles.',
  play:'Slow and heavy. Your hooked tentacles strike prey at long range, and your giant eyes spot whales and hunters far off in the dark.',
  st:{speed:1,dash:1,turn:1,armor:1,str:1,reach:1.15,eat:1,eye:2,regen:1,noise:1},
  abil:['ink','hooks','flash','frenzy'],hum:[],extra:[]},
 {id:'humboldt',name:'Humboldt squid',sci:'Dosidicus gigas',body:'squid',diff:1,
  pal:{fin:'#b8301c',mant:['#5a0e06','#c83a1e','#ff7048','#d8482a','#6a1208'],spot:'120,10,0',head:['#6a1408','#d0482a','#7a1a0c'],siph:'#a0301c',iris:['#c0a060','#604010','#100800'],glow:'#ff8a50',arm:[200,60,36]},
  eyeR:.03,
  fact:'"Red devils" hunt in packs, flashing red and white to signal each other. They are fast, aggressive and drawn to light, which is how fishing boats catch them at night on glowing jigs.',
  play:'Fast and aggressive but thin-skinned. Your pack can join the fight, but bright fishing jigs pull you in: tap fast to tear free.',
  st:{speed:1.3,dash:1.2,turn:1.2,armor:.85,str:.95,reach:.85,eat:1.4,eye:1.1,regen:1,noise:1.2},
  abil:['pack','strobe','burst','frenzy'],hum:['jig'],extra:['sealion']},
 {id:'cuttle',name:'Giant cuttlefish',sci:'Sepia apama',body:'cuttle',diff:2,
  pal:{fin:'#c8b49a',mant:['#5a4a3a','#a08870','#e0d0b8','#b09878','#5a4838'],spot:'60,40,20',head:['#6a5a48','#b8a088','#6a5848'],siph:'#806850',iris:['#d0c090','#504020','#000'],glow:'#c0ffe0',arm:[176,150,120]},
  eyeR:.03,
  fact:'A master of disguise: millions of colour cells let it vanish against the background, and rippling "passing clouds" of colour mesmerise its prey. It hovers on a fin skirt and stays buoyant with its cuttlebone.',
  play:'Agile but slow. Vanish with camouflage, mesmerise prey and hunters, and fool attackers with an ink decoy. Spearfishing divers hunt you.',
  st:{speed:.85,dash:.9,turn:1.5,armor:.95,str:.9,reach:.8,eat:1.1,eye:1.5,regen:1,noise:.8},
  abil:['camo','hypno','decoy','cuttlebone'],hum:['diver'],extra:['dolphin']},
 {id:'mimic',name:'Mimic octopus',sci:'Thaumoctopus mimicus',body:'octopus',diff:3,
  pal:{fin:'#8a6a4a',mant:['#3a2a1a','#8a6a48','#e8dcc8','#8a6a48','#3a2a1a'],spot:'40,25,10',head:['#4a3420','#a08060','#4a3420'],siph:'#6a4a30',iris:['#e0d080','#605010','#000'],glow:'#ffe0a0',arm:[150,112,78],band:'#f4ecdc'},
  eyeR:.028,
  fact:'Discovered only in 1998, it impersonates venomous animals: it spreads into a lionfish or threads its arms into a banded sea snake. It has eight arms and no tentacles, and it can regrow a lost arm.',
  play:'No long tentacles, so you grab with short arms. Impersonate a lionfish or sea snake to scare hunters, and hide in a shell den. Watch for trawl nets.',
  st:{speed:.8,dash:.85,turn:1.3,armor:.9,str:.85,reach:.65,eat:1,eye:1,regen:3,noise:.9},
  abil:['lion','snake','ink','den'],hum:['net'],extra:['moray']},
 {id:'vampire',name:'Vampire squid',sci:'Vampyroteuthis infernalis',body:'vampire',diff:4,
  pal:{fin:'#3a0c14',mant:['#14040a','#4a0e1a','#7a1c2a','#4a0e1a','#14040a'],spot:'20,0,5',head:['#1a050a','#5a1420','#1a050a'],siph:'#3a0a14',iris:['#80c8ff','#2050a0','#000'],glow:'#6ab0ff',arm:[90,20,34]},
  eyeR:.04,
  fact:'Neither squid nor octopus, it lives in the oxygen-poor deep where few predators can follow. It eats drifting "marine snow" with two long sticky filaments. Threatened, it turns its spiny cloak inside out and puffs out glowing mucus instead of ink.',
  play:'A weak fighter that feeds on drifting marine snow. Survive with your spiny cloak, glowing mucus and decoy arm tips. Research submersibles try to catch you.',
  st:{speed:.9,dash:.9,turn:1.1,armor:1.1,str:.7,reach:1.5,eat:.85,eye:1.8,regen:1,noise:.7},
  abil:['cloak','mucus','tipdecoy','omz'],hum:['rov'],extra:['angler'],snow:1},
 {id:'blue',name:'Blue-ringed octopus',sci:'Hapalochlaena lunulata',body:'octopus',diff:5,
  pal:{fin:'#c8a040',mant:['#5a4410','#c8a040','#f0d890','#c8a040','#5a4410'],spot:'90,60,0',head:['#6a5014','#d0b050','#6a5014'],siph:'#a08030',iris:['#f0e0a0','#806010','#000'],glow:'#40a0ff',arm:[200,160,70],rings:1},
  eyeR:.026,
  fact:'Small enough to sit in your palm, it carries tetrodotoxin over 1,000 times deadlier than cyanide. When threatened, its 60 blue rings blaze in warning. Its venomous bite paralyses prey, which it then eats at leisure.',
  play:'Fragile, but every bite and grapple poisons, so even huge hunters slowly die. Flash your rings to warn attackers off. Nets and divers both hunt the reef.',
  st:{speed:.9,dash:1,turn:1.3,armor:.7,str:.75,reach:.6,eat:1,eye:.9,regen:1.5,noise:.8},
  abil:['rings','venom','ink','den'],hum:['net','diver'],extra:['moray'],venom:1},
];
let ceph=0;   // index into CEPH of the one being played
const SPC=()=>CEPH[ceph],ST=()=>CEPH[ceph].st;

/* ---------- extra enemy species (added to the hunter pool for some cephalopods) ---------- */
SP.sealion={n:'California sea lion',min:1.2,max:3,kind:'seal',top:'#5a4030',bot:'#9a7a58',hostile:1,lv:[]};
SP.dolphin={n:'bottlenose dolphin',min:1.5,max:4,kind:'shark',top:'#6a7a88',bot:'#d8e0e6',h:.18,hostile:1,lv:[]};
SP.moray={n:'giant moray eel',min:1,max:3,kind:'eel',top:'#4a5a28',bot:'#8a9a48',hostile:1,lv:[]};
SP.angler2={n:'deep-sea anglerfish',min:.6,max:2,kind:'angler',top:'#2c231e',bot:'#57463a',hostile:1,lv:[]};
const EXTRA_KEY={sealion:'sealion',dolphin:'dolphin',moray:'moray',angler:'angler2'};
// The hunters a level can send: the usual ones plus this cephalopod's own enemies.
function predPool(){return[...PRED[level],...SPC().extra.map(e=>EXTRA_KEY[e])]}

/* ---------- difficulty ---------- */
// Each cephalopod is harder than the last, and every death on the same level makes it a little easier
// (up to 60%), so no level is ever impossible.
let levelDeaths=0;
function mercy(){return Math.min(.6,.2*levelDeaths)}
function enemyDmg(){return(1.8+.15*SPC().diff)*(1-mercy())}
function enemyRate(){return(1+.05*SPC().diff)*(1-mercy()*.8)}
function enemyHp(){return 1+.1*SPC().diff}

/* ---------- unlocks ---------- */
const UKEY='colossal-squid-ceph';
function loadU(){try{return JSON.parse(localStorage.getItem(UKEY)||'null')||{n:0}}catch(e){return{n:0}}}
function saveU(u){try{localStorage.setItem(UKEY,JSON.stringify(u))}catch(e){}}
let unlocks=loadU();
if(unlocks.sel>0&&cephOpen(unlocks.sel))ceph=unlocks.sel;
// Finishing a game unlocks the next cephalopod. Returns the newly unlocked one, if any.
function unlockNext(){
  while(unlocks.n<CEPH.length-1){const was=cephOpen(unlocks.n+1);unlocks.n++;saveU(unlocks);if(!was)return CEPH[unlocks.n]}
  return null;
}
function stars(n){return '★'.repeat(n+1)+'☆'.repeat(CEPH.length-1-n)}
function showSelector(){
  $('title').classList.remove('on');
  const items=CEPH.map((c,i)=>{
    const open=cephOpen(i),f=featById('c'+i),fl=f&&featLine(f);
    return open
      ?`<button type="button" class="ceph${i===ceph?' cur':''}" data-i="${i}"><b>${c.name}</b><i>${c.sci}</i><span class="diff" aria-label="Difficulty ${c.diff+1} of ${CEPH.length}">${stars(c.diff)}</span><small>${c.play}</small></button>`
      :`<div class="ceph locked"><b>Locked</b><span class="diff">${stars(c.diff)}</span><small>${i===unlocks.n+1?'Reach California once more to unlock it, or ':'Unlock it with '}${fl?fl.how:''}.</small></div>`;
  }).join('');
  card(`<p class="k">${CEPH.filter((c,i)=>cephOpen(i)).length} of ${CEPH.length} unlocked · one more each time you reach California, or earn them with milestones</p><h2>Choose your cephalopod</h2><div class="cephs">${items}</div>`,
    [{t:'Back',alt:1,f:()=>{hideCard();showTitle()}}]);
  for(const b of document.querySelectorAll('.ceph[data-i]'))b.onclick=()=>{initAudio();sfx.ui();ceph=+b.dataset.i;hideCard();newGame()};
}
function newGame(){unlocks.sel=ceph;saveU(unlocks);level=0;suit=0;levelDeaths=0;sq=newSquid(.3,1,SPC().body);titleSq=null;setSong(0);startLevel()}
