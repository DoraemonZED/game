import * as T from './vendor/three.module.min.js';
export {T};
// The world is a flat walkable map. Three's math objects are used only for coordinates.
export const MAP=Object.freeze({halfX:56,halfZ:44,padding:5});
export const LANDMARKS=Object.freeze([
 {name:'霜叶精灵聚落',x:-25,z:-8},
 {name:'人类远征站',x:26,z:-9},
 {name:'古代星门',x:-19,z:-3},
 {name:'暮色古林',x:-49,z:-32},
 {name:'远山灵泉',x:-48,z:30},
 {name:'远程信标',x:49,z:-32},
 {name:'遗落机库',x:49,z:30}
]);
let seed=9182433;
export const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const rr=(a,b)=>a+(b-a)*rand();
export const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
export const riverX=z=>2.4*Math.sin(z*.105)+.8*Math.sin(z*.23);
const bridges=[-8,17],obstacles=new Map(),BUCKET=4;
let maxCollider=0;
const bridgeNear=z=>bridges.some(b=>Math.abs(z-b)<1.8);
export const walkHeight=(x,z)=>0;
function bucketKey(x,z){return x+','+z}
function block(x,z,r){
 const key=bucketKey(Math.floor(x/BUCKET),Math.floor(z/BUCKET)),list=obstacles.get(key)||[];
 list.push({x,z,r});obstacles.set(key,list);maxCollider=Math.max(maxCollider,r);
}
export function passable(x,z,r=.30){
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>MAP.halfX||Math.abs(z)>MAP.halfZ)return false;
 if(Math.abs(x-riverX(z))<2.6&&!bridgeNear(z))return false;
 const reach=maxCollider+r;
 for(let bx=Math.floor((x-reach)/BUCKET);bx<=Math.floor((x+reach)/BUCKET);bx++){
  for(let bz=Math.floor((z-reach)/BUCKET);bz<=Math.floor((z+reach)/BUCKET);bz++){
   const list=obstacles.get(bucketKey(bx,bz));if(!list)continue;
   for(const o of list){const dx=o.x-x,dz=o.z-z,range=o.r+r;if(dx*dx+dz*dz<range*range)return false;}
  }
 }
 return true;
}
function group(p,x=0,z=0){const o=new T.Group();o.position.set(x,0,z);p.add(o);return o}
const inBase=(x,z)=>x>=14.85&&x<=40&&z>=-22.2&&z<=8.5;
function legacyPathDistance(x,z){const trail=Math.abs(x+14+.8*Math.sin(z*.22));return Math.min(Math.abs(z+8+.6*Math.sin(x*.18)),Math.abs(z-17-.9*Math.sin(x*.14)),trail+Math.max(0,Math.abs(z-4)-15))}
export function pathDistance(x,z){
 const d=legacyPathDistance(x,z),outerTrail=Math.min(Math.abs(x+49+.45*Math.sin(z*.2)),Math.abs(x-49+.45*Math.sin(z*.2)));
 return Math.min(d,outerTrail);
}
function prop(p,key,x,z,h,r=0,options={}){const o=group(p,x,z);o.userData.art={key,h,static:true,...options};if(r)block(x,z,r);return o}
export function createWorld(scene){
 obstacles.clear();maxCollider=0;seed=9182433;
 // Preserve both bridges, their crossing widths, and the original settlement footprints.
 const layer=group(scene);layer.userData.staticLayer=true;
 for(const z of bridges)prop(layer,'bridge',riverX(z),z,2.9,0,{ground:true,w:7.3});
 const placement=[];
 const place=(key,x,z,h,r=0,options={})=>{placement.push({x,z,h,key});return prop(layer,key,x,z,h,r,options)};
 const spaced=(x,z,gap=3.2)=>placement.every(p=>Math.hypot(p.x-x,p.z-z)>=gap);
 place('arch',-19,-3,4.1,0);
 for(const [x,z] of [[-29,-12],[-34,-6],[-28,-21]])place('hut',x,z,4.6,1.5);
 place('shrine',-25,-8,3.2,0);place('shrine',-11,-1.8,2,.7);
 for(const [x,z] of [[24,-13],[34,-13]])place('lab',x,z,4.7,2.3);
 for(const [x,z] of [[28,-20],[17,-10]])place('tower',x,z,4.2,.55);
 place('aircraft',31,-3,3.7,1.65);place('tank',21,-3,2.8,1.45);place('mech',28,3,4.0,1.15);
 // Fewer lanterns leave room for players and buildings; collisions remain unchanged.
 for(const i of [0,2,4]){place('lantern',-23+i*2.3,-6.2,1.7);place('lantern',17+i*3,-6,1.85)}
 // Sample the original coordinates and random decisions exactly before thinning.
 // Every retained collider in the old playable bounds is therefore a subset
 // of the previous map, so an existing saved walkable location stays walkable.
 for(let i=0;i<155;i++){
  const x=rr(-40,-5),z=rr(-32,32);
  if(legacyPathDistance(x,z)<2||Math.abs(x-riverX(z))<4||Math.hypot(x+25,z+10)<8||Math.hypot(x+12,z-7)<5)continue;
  const s=rr(.75,1.2),key=z<-13&&rand()<.27?'purpleTree':rand()<.28?'pine':'tree',flip=rand()<.5;
  if(spaced(x,z,4.2)&&Math.hypot(x+12,z-7)>6.2)place(key,x,z,4.3*s,.35*s,{flip});
 }
 for(let i=0;i<60;i++){
  const x=rr(5,40),z=rr(-32,32);
  if(inBase(x,z)||legacyPathDistance(x,z)<2.1||Math.hypot(x-26,z+9)<14)continue;
  const key=rand()<.52?'pine':'rock',h=key==='pine'?rr(2.4,3.5):rr(.55,1.05),flip=rand()<.5;
  if(spaced(x,z,key==='pine'?4:3.1))place(key,x,z,h,key==='pine'?.32:0,{flip});
 }
 for(let i=0;i<190;i++){
  const x=rr(-40,40),z=rr(-32,32);
  if(inBase(x,z)||legacyPathDistance(x,z)<.98||Math.abs(x-riverX(z))<3.1)continue;
  const n=rand(),key=n<.13?'crystal':n<.35?'rock':'fern',h=n<.13?rr(.7,1.25):rr(.35,.85),flip=rand()<.5;
  if(spaced(x,z,3.1)&&Math.hypot(x+12,z-7)>3.5)place(key,x,z,h,0,{flip});
 }
 for(let i=0;i<25;i++){
  const z=rr(-32,32),x=riverX(z)+(rand()<.5?-1:1)*rr(3.1,4.5);
  if(!bridgeNear(z)){const h=rr(.5,.9);if(spaced(x,z,3))place('fern',x,z,h,0);}
 }
 // Distinct small discoveries along the new outer routes. All new solid
 // footprints lie outside the original ±42 × ±34 walkable area.
 place('arch',-49,-32,3.8);
 place('purpleTree',-53,-35,4.5,.4);
 place('purpleTree',-45,-35,3.9,.35,{flip:true});
 place('crystal',-49,-37,1.25);
 place('shrine',-48,30,3.0,.7);
 place('tree',-53,29,4.2,.4);
 place('tree',-45,36,4.0,.35,{flip:true});
 place('tower',49,-32,4.2,.55);
 place('lab',53,-36,4.0,2.0);
 place('lantern',46,-34,1.45);
 place('lab',49,30,4.25,2.2);
 place('aircraft',53,35,3.4,1.6);
 place('mech',47,36,3.3,1.1);
 // Use the continuation of the seeded map, with large gaps between silhouettes.
 for(let i=0;i<120;i++){
  const x=rr(-MAP.halfX+1.6,MAP.halfX-1.6),z=rr(-MAP.halfZ+1.6,MAP.halfZ-1.6);
  if(Math.abs(x)<45&&Math.abs(z)<37)continue;
  if(pathDistance(x,z)<2.2||Math.abs(x-riverX(z))<4||!spaced(x,z,4.6))continue;
  const n=rand(),key=x<0?(n<.2?'purpleTree':n<.55?'pine':'tree'):(n<.35?'pine':n<.7?'rock':'crystal');
  const h=key==='pine'?rr(2.7,3.8):key==='tree'||key==='purpleTree'?rr(3.6,4.5):rr(.65,1.25);
  place(key,x,z,h,key==='pine'||key==='tree'||key==='purpleTree'?.34:0,{flip:rand()<.5});
 }
 return {tick(){},staticCount:layer.children.length};
}
function actor(parent,key,h,scale=1){const object=group(parent),body=group(object),legs=[group(body),group(body)];object.scale.setScalar(scale);object.userData.art={key,h,actor:true,body};return{object,body,legs}}
export function createHero(parent){const a=actor(parent,'hero',2.45);return {...a,arms:[group(a.body),group(a.body)],cape:group(a.body),sword:group(a.body),gun:group(a.body),hammer:group(a.body),staff:group(a.body)}}
export const creatureDefs={
 fen:{name:'绒角灵狐',color:0xcda36e,accent:0xf8e1a3,hp:82,damage:8,xp:28,kind:'beast',level:1},
 beetle:{name:'翡翠晶甲虫',color:0x66ac8b,accent:0x9ff6d3,hp:112,damage:10,xp:40,kind:'beetle',level:2},
 wisp:{name:'月辉灵萤',color:0xa69ad8,accent:0xe4c8ff,hp:96,damage:11,xp:36,kind:'wisp',level:2},
 drone:{name:'失控侦察机',color:0x8595a9,accent:0xffc05e,hp:142,damage:14,xp:54,kind:'drone',level:3}
};
export const createCreature=(p,type,scale=1)=>actor(p,type,type==='fen'?1.7:type==='beetle'?1.55:1.55,scale);
export const createMount=p=>actor(p,'mount',2.55);
export function createFactionNPC(p,faction){return actor(p,faction==='elf'?'elf':'human',2.4).object}
export function makeRing(parent,shade=0x94f2bf,r=1){const o=group(parent);o.material={opacity:.8,color:shade};o.userData.ring=r;return o}
export function createFX(parent,kind,x,z,shade=0x98f3d4){const object=group(parent,x,z);const material={opacity:1,color:shade,dispose(){}};object.userData.effect={kind,material};return{object,material}}
