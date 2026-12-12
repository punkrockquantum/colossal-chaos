/* Colossal: squid to California — canvas setup, math helpers and game data (levels, materials, species) */
'use strict';
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
const $=id=>document.getElementById(id);
let W=0,H=0,DPR=1;
function resize(){DPR=Math.min(2,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);}
addEventListener('resize',resize);resize();

const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),ri=(a,b)=>Math.floor(rnd(a,b+1));
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,hyp=Math.hypot;
const angDiff=(a,b)=>{let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d};

/* ---------- data ---------- */
const LV=[
 {name:'The Abyss',depth:'3,000 m down',target:.9,mat:'pearl',need:3,part:'Pressure Dome',partD:'A glass bubble over your head and eyes, so the drop in pressure up top cannot crush you.',whale:[1,22,34],ratio:3.6,dark:.62,top:'#0a1a30',bot:'#010205',rays:0,miles:5200},
 {name:'Midnight Zone',depth:'1,500 m down',target:2.2,mat:'brass',need:4,part:'Brass Exo-Frame',partD:'Rings of salvaged shipwreck brass that hold your mantle up once there is no water to float in.',whale:[1,15,28],ratio:3.2,dark:.52,top:'#0b2140',bot:'#02060c',rays:0,miles:3900},
 {name:'Twilight Zone',depth:'500 m down',target:4.5,mat:'silica',need:4,part:'Moisture-Seal Visor',partD:'Glass-sponge silica spun into a visor that keeps your giant eyes wet and shades them from the sun.',whale:[2,12,24],ratio:2.6,dark:.38,top:'#0c3356',bot:'#041222',rays:.22,miles:2500},
 {name:'Open Pacific',depth:'120 m down',target:8,mat:'amber',need:3,part:'Hydro-Gel Mantle Tank',partD:'Ambergris sealant turns a gel sack into a tank that keeps your gills breathing seawater on land.',whale:[2,10,20],ratio:2.0,dark:.2,top:'#1d70a0',bot:'#062640',rays:.45,miles:1100},
 {name:'California Kelp Forest',depth:'25 m down',target:13,mat:'kelp',need:5,part:'Tentacle Walkers',partD:'Braided giant-kelp soles for eight arms, so you can stroll up the sand.',whale:[3,8,16],ratio:1.5,dark:.06,top:'#47a9b6',bot:'#0e3d46',rays:.75,kelp:1,miles:300},
];
const MAT={pearl:{n:'Abyssal pearl',pl:'Pearls',c:'#e8f4ff'},brass:{n:'Shipwreck brass',pl:'Brass',c:'#f0b84a'},silica:{n:'Glass-sponge silica',pl:'Silica',c:'#9ff3ff'},amber:{n:'Ambergris',pl:'Ambergris',c:'#f3dca0'},kelp:{n:'Giant kelp fiber',pl:'Kelp fiber',c:'#b6e04e'}};
const SP={
 krill:{min:.02,max:.05,kind:'shrimp',c:'#d0442c',lv:[0,1,2],school:[4,8]},
 glassShrimp:{min:.08,max:.22,kind:'shrimp',c:'#e8604a',glow:'#ff5a3a',lv:[0,1,2]},
 lantern:{min:.05,max:.15,kind:'fish',top:'#1e2b3b',bot:'#9fb2c2',h:.22,photo:'#6fd8ff',lv:[0,1,2,3],school:[3,6]},
 hatchet:{min:.04,max:.12,kind:'fish',top:'#4a5a6a',bot:'#e3ebf2',h:.5,silver:1,photo:'#7ab8ff',lv:[0,1,2],school:[3,6]},
 dragon:{min:.15,max:.4,kind:'eel',top:'#0d0c12',bot:'#24222e',lv:[0,1]},
 angler:{min:.15,max:.9,kind:'angler',top:'#2c231e',bot:'#57463a',lv:[0,1]},
 jelly:{min:.08,max:.9,kind:'jelly',c:'#c8323a',lv:[0,1,2,3,4]},
 grenadier:{min:.4,max:1.5,kind:'fish',top:'#5c5852',bot:'#b0a99e',h:.17,lv:[0,1,2]},
 squidlet:{min:.15,max:1.6,kind:'squid',c:'#c85a42',lv:[0,1,2,3]},
 tooth:{min:.7,max:2.2,kind:'fish',top:'#3c4346',bot:'#a0a7a9',h:.21,lv:[1,2,3]},
 rival:{n:'giant squid',min:.1,max:99,kind:'squid',c:'#9a3550',hostile:1,lv:[]},
 humboldt:{n:'Humboldt squid pack leader',min:.1,max:99,kind:'squid',c:'#c8462e',hostile:1,lv:[]},
 sleeper:{n:'Pacific sleeper shark',min:2,max:6,kind:'shark',top:'#2e3135',bot:'#50565c',h:.16,hostile:1,lv:[1,2,3]},
 oar:{min:2,max:8,kind:'oar',top:'#c9d2da',bot:'#f4f7f9',lv:[2,3]},
 sardine:{min:.12,max:.25,kind:'fish',top:'#2a5878',bot:'#eef3f6',h:.2,silver:1,lv:[3,4],school:[5,10]},
 tuna:{min:1,max:2.8,kind:'fish',top:'#132d4a',bot:'#dde2e6',h:.27,silver:1,lv:[3,4]},
 mola:{min:1.2,max:3.2,kind:'mola',top:'#7d8a94',bot:'#c9d0d4',lv:[3,4]},
 seal:{min:1.5,max:2.6,kind:'seal',top:'#4a3526',bot:'#8f6f54',lv:[4]},
 leopard:{min:1,max:1.9,kind:'shark',top:'#8f8672',bot:'#ddd7c7',h:.14,spots:1,lv:[4]},
 white:{n:'great white shark',min:3.5,max:6.1,kind:'shark',top:'#56616b',bot:'#f0f2f2',h:.21,hostile:1,lv:[3,4]},
};
const PRED=[['rival','sleeper'],['rival','sleeper'],['rival','sleeper','white'],['humboldt','white','rival'],['white','humboldt']];
const RAD={fish:.17,eel:.08,angler:.3,shark:.15,oar:.07,mola:.33,seal:.18,shrimp:.15,jelly:.3,squid:.14};

