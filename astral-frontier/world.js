import * as T from './vendor/three.module.min.js';
export {T};
// The world is a flat walkable map. Three's math objects are used only for coordinates.
let seed=9182433;
export const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const rr=(a,b)=>a+(b-a)*rand();
export const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
export const riverX=z=>2.4*Math.sin(z*.105)+.8*Math.sin(z*.23);
const bridges=[-8,17],obstacles=[];
const bridgeNear=z=>bridges.some(b=>Math.abs(z-b)<1.8);
export const walkHeight=(x,z)=>0;
export function passable(x,z,r=.30){return Math.abs(x)<=42&&Math.abs(z)<=34&&(Math.abs(x-riverX(z))>=2.6||bridgeNear(z))&&!obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+r)}
function group(p,x=0,z=0){const o=new T.Group();o.position.set(x,0,z);p.add(o);return o}
function block(x,z,r){obstacles.push({x,z,r})}
const inBase=(x,z)=>x>=14.85&&x<=40&&z>=-22.2&&z<=8.5;
export function pathDistance(x,z){const trail=Math.abs(x+14+.8*Math.sin(z*.22));return Math.min(Math.abs(z+8+.6*Math.sin(x*.18)),Math.abs(z-17-.9*Math.sin(x*.14)),trail+Math.max(0,Math.abs(z-4)-15))}
function prop(p,key,x,z,h,r=0,options={}){const o=group(p,x,z);o.userData.art={key,h,static:true,...options};if(r)block(x,z,r);return o}
export function createWorld(scene){
 obstacles.length=0;seed=9182433;
 // Keep the same locations and usable bridge widths as the first prototype.
 const layer=group(scene);layer.userData.staticLayer=true;
 for(const z of bridges)prop(layer,'bridge',riverX(z),z,2.9,0,{ground:true,w:7.3});
 prop(layer,'arch',-19,-3,4.1,0);
 for(const [x,z] of [[-29,-12],[-34,-6],[-28,-21]])prop(layer,'hut',x,z,4.6,1.5);
 prop(layer,'shrine',-25,-8,3.2,0);prop(layer,'shrine',-11,-1.8,2,.7);
 for(const [x,z] of [[24,-13],[34,-13]])prop(layer,'lab',x,z,4.7,2.3);
 for(const [x,z] of [[28,-20],[17,-10]])prop(layer,'tower',x,z,4.2,.55);
 prop(layer,'aircraft',31,-3,3.7,1.65);prop(layer,'tank',21,-3,2.8,1.45);prop(layer,'mech',28,3,4.0,1.15);
 for(let i=0;i<5;i++){prop(layer,'lantern',-23+i*2.3,-6.2,1.7);prop(layer,'lantern',17+i*3,-6,1.85)}
 // Forest silhouettes, light clearings, and readable trails.
 for(let i=0;i<155;i++){const x=rr(-40,-5),z=rr(-32,32);if(pathDistance(x,z)<2||Math.abs(x-riverX(z))<4||Math.hypot(x+25,z+10)<8||Math.hypot(x+12,z-7)<5)continue;const s=rr(.75,1.2);prop(layer,z<-13&&rand()<.27?'purpleTree':rand()<.28?'pine':'tree',x,z,4.3*s,.35*s,{flip:rand()<.5})}
 for(let i=0;i<60;i++){const x=rr(5,40),z=rr(-32,32);if(inBase(x,z)||pathDistance(x,z)<2.1||Math.hypot(x-26,z+9)<14)continue;const k=rand()<.52?'pine':'rock';prop(layer,k,x,z,k==='pine'?rr(2.4,3.5):rr(.55,1.05),k==='pine'?.32:0,{flip:rand()<.5})}
 for(let i=0;i<190;i++){const x=rr(-40,40),z=rr(-32,32);if(inBase(x,z)||pathDistance(x,z)<.98||Math.abs(x-riverX(z))<3.1)continue;const n=rand();prop(layer,n<.13?'crystal':n<.35?'rock':'fern',x,z,n<.13?rr(.7,1.25):rr(.35,.85),0,{flip:rand()<.5})}
 for(let i=0;i<25;i++){const z=rr(-32,32),x=riverX(z)+(rand()<.5?-1:1)*rr(3.1,4.5);if(!bridgeNear(z))prop(layer,'fern',x,z,rr(.5,.9),0)}
 return {tick(){}};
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
