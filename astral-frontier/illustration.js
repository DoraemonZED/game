// Original raster sprites; gameplay uses orthographic math, not 3D drawing.
import {MAP} from './world.js';
import {createGroundChunks} from './terrain.js';
const names={
 props:[4,3,['tree','pine','purpleTree','crystal','arch','hut','shrine','rock','lab','tower','tank','aircraft']],
 actors:[4,2,['hero','fen','beetle','wisp','drone','mount','elf','human']],
 extra:[4,2,['blade','hammer','rune','staff','bridge','mech','fern','lantern']]
};
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const image=url=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('美术资源加载失败: '+url));i.src=url});
function cell(img,cols,rows,n,trim=true){
 const w=img.width/cols,h=img.height/rows,c=canvas(Math.floor(w),Math.floor(h)),ctx=c.getContext('2d',{willReadFrequently:trim});ctx.drawImage(img,(n%cols)*w,Math.floor(n/cols)*h,w,h,0,0,c.width,c.height);if(!trim)return c;
 const d=ctx.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){if(d[(y*c.width+x)*4+3]>32){x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)}}
 if(x1<=x0||y1<=y0)return c;const o=canvas(x1-x0+1,y1-y0+1);o.getContext('2d').drawImage(c,x0,y0,o.width,o.height,0,0,o.width,o.height);return o
}
export async function createIllustrationRenderer(stage,T,riverX){
 const [terrain,props,actors,extra,heroMotion,creatureMotion,rideMotion,anchors]=await Promise.all([
  ...['terrain','props','actors','extra','hero-motion','creature-motion','ride-motion'].map(k=>image('./art/'+k+'.webp')),
  fetch('./art/motion-anchors.json').then(r=>{if(!r.ok)throw Error('动作锚点加载失败');return r.json()})
 ]);
 const images={};[props,actors,extra].forEach((sheet,i)=>{const [cols,rows,list]=Object.values(names)[i];list.forEach((k,n)=>images[k]=cell(sheet,cols,rows,n))});
 const heroFrames=Array.from({length:16},(_,i)=>cell(heroMotion,4,4,i,false)),creatureFrames=Array.from({length:12},(_,i)=>cell(creatureMotion,4,3,i,false)),rideFrames=Array.from({length:4},(_,i)=>cell(rideMotion,4,1,i,false));
 const portrait=canvas(128,128),portraitCtx=portrait.getContext('2d'),hero=images.hero;
 const crop=hero.height*.34,headX=hero.width*.56-crop*.5;portraitCtx.drawImage(hero,headX,0,crop,crop,0,0,128,128);images.portrait=portrait;
 const urls={};const assetURL=key=>images[key]?(urls[key]??=images[key].toDataURL('image/webp',.88)):null;
 const ground=createGroundChunks(Array.from({length:4},(_,i)=>cell(terrain,2,2,i,false)),riverX,MAP);
 const domElement=canvas(1,1),ctx=domElement.getContext('2d',{alpha:false});stage.append(domElement);
 let ratio=Math.min(devicePixelRatio||1,1.5),width=1,height=1,hitboxes=[];
 const info={render:{calls:0,heroFrame:'idle',groundChunks:{}}},vec=new T.Vector3(),p0=new T.Vector3();
 const color=n=>'#'+(n??0xffffff).toString(16).padStart(6,'0');
 function screen(camera,x,y,z){vec.set(x,y,z).project(camera);return{x:(vec.x*.5+.5)*width,y:(.5-vec.y*.5)*height}}
 function drawSprite(key,x,y,h,flip=false){const im=images[key];if(!im)return 0;const w=h*im.width/im.height;ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.drawImage(im,-w/2,-h,w,h);ctx.restore();return w}
 // Frames include transparent padding. Drawing at a fixed height and the
 // same foot baseline avoids rescaling poses, jitter, or sliding between frames.
 function drawFrame(im,x,y,h,flip,tilt=0){const H=h/.87,W=H*im.width/im.height,top=-H+H*12/im.height;
  ctx.save();ctx.translate(x,y);if(tilt)ctx.rotate(tilt);if(flip)ctx.scale(-1,1);ctx.drawImage(im,-W/2,top,W,H);ctx.restore();return {W,H,top}}
 function drawWeapon(key,x,y,frame,frameBox,flip,h,attack,pose){const im=images[key];if(!im)return;const a=anchors[frame]||[.58,.53],sign=flip?-1:1;
  const hx=x+sign*(a[0]-.5)*frameBox.W,hy=y+frameBox.top+a[1]*frameBox.H;
  const lengths={blade:.70,hammer:.72,rune:.43,staff:.82};const H=h*(lengths[key]||.65),W=H*im.width/im.height;const step=frame%4;
  let tilt=key==='rune'?.52:key==='staff'?.34:.28;
  if(attack){tilt=pose==='blade'?[-1.45,-.42,.84,.34][step]:pose==='hammer'?[-1.25,-.38,1.05,.40][step]:key==='rune'?[.60,.78,.12,.60][step]:[.10,.40,-.65,.26][step]}
  ctx.save();ctx.translate(hx,hy);ctx.scale(sign,1);ctx.rotate(tilt);ctx.drawImage(im,-W*(key==='rune'?.27:.17),-H*(key==='rune'?.76:.84),W,H);ctx.restore();
 }
 function maskBoundary(camera){
  // Beyond the padded map, fade terrain into the surrounding atmospheric
  // colour so an explorer at the edge sees a misty boundary, not a hard seam.
  const X=MAP.halfX+MAP.padding,Z=MAP.halfZ+MAP.padding;
  const a=screen(camera,0,0,0),b=screen(camera,1,0,0),c=screen(camera,0,0,1);
  ctx.save();ctx.transform(b.x-a.x,b.y-a.y,c.x-a.x,c.y-a.y,a.x,a.y);
  for(const side of [-1,1]){
   const gx=ctx.createLinearGradient(side*(X-6),0,side*X,0);
   gx.addColorStop(0,'rgba(60,87,72,0)');gx.addColorStop(1,'#3c5748');ctx.fillStyle=gx;
   ctx.fillRect(side<0?-X-1:X-6,-Z-1,7,Z*2+2);
   const gz=ctx.createLinearGradient(0,side*(Z-6),0,side*Z);
   gz.addColorStop(0,'rgba(60,87,72,0)');gz.addColorStop(1,'#3c5748');ctx.fillStyle=gz;
   ctx.fillRect(-X-1,side<0?-Z-1:Z-6,X*2+2,7);
  }ctx.restore();
 }
 function drawFog(fx,fy,scale){
  // Dark atmospheric fog at the edge, not luminous cloud blobs. The minimap
  // separately persists explored cells rather than revealing the whole world.
  const outer=scale*20.5,inner=scale*9.5,g=ctx.createRadialGradient(fx,fy,inner,fx,fy,outer);
  g.addColorStop(0,'rgba(15,33,36,0)');g.addColorStop(.58,'rgba(15,33,36,.10)');g.addColorStop(1,'rgba(14,31,34,.51)');
  ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
 }
 function render(scene,camera){
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#3c5748';ctx.fillRect(0,0,width,height);
  ground.draw(ctx,screen,camera,width,height);maskBoundary(camera);
  const scale=height/(camera.top-camera.bottom),staticGround=[],sprites=[],rings=[],fx=[];let heroPosition={x:width/2,y:height/2};hitboxes=[];scene.updateMatrixWorld(true);
  scene.traverseVisible(o=>{const art=o.userData.art,ring=o.userData.ring,effect=o.userData.effect;if(!art&&!ring&&!effect)return;o.getWorldPosition(p0);const p=screen(camera,p0.x,p0.y,p0.z);if(art?.key==='hero')heroPosition=screen(camera,p0.x,0,p0.z);
   if(p.x<-scale*8||p.x>width+scale*8||p.y<-scale*4||p.y>height+scale*8)return;const entry={o,art,ring,effect,p,x:p0.x,y:p0.y,z:p0.z,groundY:p0.y?screen(camera,p0.x,0,p0.z).y:p.y};if(art?.ground)staticGround.push(entry);else if(ring)rings.push(entry);else if(effect)fx.push(entry);else sprites.push(entry)});
  for(const {art,p} of staticGround){const w=art.w*scale,h=art.h*scale*.73;ctx.save();ctx.translate(p.x,p.y+scale*.15);ctx.scale(-1,1);const im=images[art.key];ctx.drawImage(im,-w/2,-h*.48,w,h);ctx.restore()}
  for(const {o,p,ring} of rings){ctx.save();ctx.globalAlpha=o.material.opacity;ctx.strokeStyle=color(o.material.color);ctx.lineWidth=Math.max(1,scale*.052);ctx.beginPath();ctx.ellipse(p.x,p.y,ring*scale,ring*scale*.57,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
  // Sort by ground footprint rather than airborne body position: foreground
  // tree canopies naturally cover the character, including riders and pets.
  sprites.sort((a,b)=>a.groundY-b.groundY);
  for(const {o,art,p,x,z} of sprites){
   const key=art.key,motion=o.userData.motion||{kind:'idle',cycle:0},heroActor=key==='hero';
   if(heroActor&&motion.kind==='ride')continue; // mounted rider is one complete animated sprite.
   const base=art.h*scale*o.scale.x,h=base*(art.body?.scale.x||1);
   const angle=o.rotation.y,flip=art.actor?Math.sin(angle)*.776-Math.cos(angle)*.63<0:!!art.flip;
   const back=Math.sin(angle)*.63+Math.cos(angle)*.776<0;
   const groundP=screen(camera,x,0,z),isFloating=key==='wisp'||key==='drone',bob=(art.body?.position.y||0)*scale;
   if(!art.static||key==='tree'||key==='pine'||key==='purpleTree'||key==='hut'||key==='lab'){ctx.save();ctx.globalAlpha=art.static?.14:.22;ctx.fillStyle='#20372b';ctx.beginPath();ctx.ellipse(groundP.x,groundP.y,Math.min(base*.25,scale*1.1),Math.min(base*.09,scale*.45),0,0,Math.PI*2);ctx.fill();ctx.restore()}
   let w=0,spriteH=h,by=p.y-bob;
   if(heroActor){
    const attack=motion.kind==='attack',step=Math.min(3,Math.floor((motion.progress||0)*4)),walk=Math.floor((motion.cycle||0)*4)%4;
    const frame=attack?(motion.pose==='blade'||motion.pose==='hammer'?8:12)+step:motion.kind==='walk'?(back?4:0)+walk:back?5:11;
    const box=drawFrame(heroFrames[frame],p.x,p.y,h,flip);w=box.W;spriteH=box.H;by=p.y;
    const weapon=attack&&motion.pose!=='skill'?motion.pose:motion.weapon||o.userData.weapon;
    if(weapon&&(!attack||motion.pose!=='skill'))drawWeapon(weapon,p.x,p.y,frame,box,flip,h,attack,motion.pose);
    info.render.heroFrame='hero-'+frame;
   }else if(key==='mount'){
    const step=motion.kind==='walk'?[1,3,2,0][Math.floor((motion.cycle||0)*4)%4]:0;
    const box=drawFrame(rideFrames[step],p.x,p.y,h*1.19,flip);w=box.W;spriteH=box.H;info.render.heroFrame='ride-'+step;
   }else if(key==='fen'||key==='beetle'){
    const row=key==='fen'?0:1;
    const step=motion.kind==='attack'?((motion.progress||0)<.15?0:((motion.progress||0)<.77?3:0)):motion.kind==='walk'?[1,0,2,0][Math.floor((motion.cycle||0)*4)%4]:0;
    const box=drawFrame(creatureFrames[row*4+step],p.x,p.y,h,flip);w=box.W;spriteH=box.H;by=p.y;
   }else if(isFloating){
    // A flying creature has no walking legs. Let it hover and visibly dip
    // forward during its attack rather than depicting an impossible walk.
    const im=images[key],float=scale*.26;
    by=p.y-bob-float;const lunge=motion.kind==='attack'?Math.sin((motion.progress||0)*Math.PI):0;
    ctx.save();ctx.translate(p.x+(flip?-1:1)*scale*.22*lunge,by);ctx.rotate((flip?-1:1)*lunge*.17);if(flip)ctx.scale(-1,1);w=h*im.width/im.height;ctx.drawImage(im,-w/2,-h,w,h);ctx.restore();
   }else w=drawSprite(key,p.x,by,h,flip);
   if(o.userData.enemy||o.userData.npc)hitboxes.push({object:o,x:p.x-w/2,y:by-spriteH,w,h:spriteH});
  }
  drawFog(heroPosition.x,heroPosition.y,scale);
  for(const {o,p,effect,x,z} of fx){
   const alpha=effect.material.opacity,rad=scale*o.scale.x,col=color(effect.material.color);
   ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineCap='round';ctx.lineWidth=Math.max(1.5,rad*.083);ctx.beginPath();
   if(effect.kind==='orb'){ctx.arc(p.x,p.y,Math.max(3,rad*.13),0,Math.PI*2);ctx.fill();ctx.globalAlpha*=.50;ctx.beginPath();ctx.arc(p.x,p.y,rad*.20,0,Math.PI*2);ctx.stroke()}
   else if(effect.kind==='slash'){const target=screen(camera,x+Math.sin(o.rotation.y),0,z+Math.cos(o.rotation.y)),angle=Math.atan2(target.y-p.y,target.x-p.x);ctx.translate(p.x,p.y-scale*.61);ctx.rotate(angle);ctx.beginPath();ctx.ellipse(rad*.28,0,rad*.80,rad*.52,0,-1.38,1.38);ctx.stroke();ctx.globalAlpha*=.42;ctx.lineWidth*=.55;ctx.beginPath();ctx.ellipse(rad*.28,0,rad*.96,rad*.63,0,-1.13,1.13);ctx.stroke()}
   else{ctx.ellipse(p.x,p.y,rad,rad*.54,0,0,Math.PI*2);ctx.stroke()}
   ctx.restore()
  }
  info.render.calls=sprites.length+staticGround.length+rings.length+fx.length+ground.visibleCount;
  info.render.groundChunks={loaded:ground.loadedCount,visible:ground.visibleCount,total:ground.totalCount,baked:ground.bakedCount};
 }
 return {domElement,info,render,assetURL,getPixelRatio:()=>ratio,setPixelRatio:v=>ratio=v,setSize(w,h){width=w;height=h;domElement.width=Math.round(w*ratio);domElement.height=Math.round(h*ratio);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium'},pick(x,y){for(let i=hitboxes.length-1;i>=0;i--){const h=hitboxes[i];if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h)return h.object}return null}};
}
