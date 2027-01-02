// The illustration renderer draws raster assets on a real Canvas 2D surface.
// Orthographic math stays shared with click-to-move and pathfinding, but no 3D meshes are drawn.
const names={
 props:[4,3,['tree','pine','purpleTree','crystal','arch','hut','shrine','rock','lab','tower','tank','aircraft']],
 actors:[4,2,['hero','fen','beetle','wisp','drone','mount','elf','human']],
 extra:[4,2,['blade','hammer','rune','staff','bridge','mech','fern','lantern']]
};
const W=94,H=78,S=26,OX=W/2,OZ=H/2;
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const image=url=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('美术资源加载失败: '+url));i.src=url});
function cell(img,cols,rows,n,trim=true){const w=img.width/cols,h=img.height/rows,c=canvas(Math.floor(w),Math.floor(h)),ctx=c.getContext('2d',{willReadFrequently:trim});ctx.drawImage(img,(n%cols)*w,Math.floor(n/cols)*h,w,h,0,0,c.width,c.height);if(!trim)return c;
 const d=ctx.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){if(d[(y*c.width+x)*4+3]>32){x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)}}if(x1<=x0||y1<=y0)return c;const o=canvas(x1-x0+1,y1-y0+1);o.getContext('2d').drawImage(c,x0,y0,o.width,o.height,0,0,o.width,o.height);return o}
function pattern(ctx,tile,width=260){const c=canvas(width*2,width*2),g=c.getContext('2d');for(let y=0;y<2;y++)for(let x=0;x<2;x++){g.save();g.translate((x+(x%2))*width,(y+(y%2))*width);g.scale(x%2?-1:1,y%2?-1:1);g.drawImage(tile,0,0,width,width);g.restore()}return ctx.createPattern(c,'repeat')}
function bakeGround(tiles,riverX){const c=canvas(W*S,H*S),ctx=c.getContext('2d');const [grass,trail,water,metal]=tiles.map((t,i)=>pattern(ctx,t,i===3?230:288));const X=x=>(x+OX)*S,Z=z=>(z+OZ)*S;ctx.fillStyle=grass;ctx.fillRect(0,0,c.width,c.height);
 // Broad weathered terrain tones, base yard, and curved paths.
 const glow=ctx.createLinearGradient(0,0,c.width,c.height);glow.addColorStop(0,'#113c3433');glow.addColorStop(.5,'#d9bb6b00');glow.addColorStop(1,'#cfa86a45');ctx.fillStyle=glow;ctx.fillRect(0,0,c.width,c.height);
 function road(points,width,fill){ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();points.forEach(([x,z],i)=>i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z)));ctx.strokeStyle='#3d422b4d';ctx.lineWidth=(width+.55)*S;ctx.stroke();ctx.strokeStyle=fill;ctx.lineWidth=width*S;ctx.stroke()}
 // Irregular, softly blended trail edges: join the outlines before filling, so intersections have no borders.
 ctx.beginPath();
 function outline(points,w,phase){const side=(sign)=>points.map(([x,z],i)=>{const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],dx=next[0]-prev[0],dz=next[1]-prev[1],l=Math.hypot(dx,dz)||1,r=w/2+.15*Math.sin(i*1.64+phase)+.12*Math.sin(i*.49);return [X(x-dz/l*r*sign),Z(z+dx/l*r*sign)]});const poly=[...side(1),...side(-1).reverse()];poly.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()}
 for(const z of [-8,17])outline(Array.from({length:95},(_,i)=>[-47+i,z+(z<0?-.6:.9)*Math.sin((-47+i)*(z<0?.18:.14))]),2.9,z);
 outline(Array.from({length:35},(_,i)=>[-14-.8*Math.sin((i-13)*.22),i-13]),2.45,3);
 ctx.save();ctx.shadowColor='#947b4b99';ctx.shadowBlur=13;ctx.fillStyle=trail;ctx.fill();ctx.restore();
 ctx.save();ctx.beginPath();[ [15,-22],[38,-22],[40,-19],[40,6],[37,8.5],[15,8.5],[14,4],[14,-19] ].forEach(([x,z],i)=>i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z)));ctx.closePath();ctx.clip();ctx.fillStyle=metal;ctx.fillRect(X(13),Z(-24),28*S,35*S);ctx.strokeStyle='#d2a85d99';ctx.lineWidth=.09*S;ctx.setLineDash([.32*S,.32*S]);for(const z of [-10,-5,0,5]){ctx.beginPath();ctx.moveTo(X(15),Z(z));ctx.lineTo(X(39),Z(z));ctx.stroke()}ctx.restore();
 const river=Array.from({length:79},(_,i)=>[riverX(i-39),i-39]);road(river,6.9,trail);road(river,5.6,water);
 // A subtly shaded edge defines land and water contours without hiding the hand-painted textures.
 ctx.strokeStyle='#d6c19166';ctx.lineWidth=.045*S;for(const side of [-1,1]){ctx.beginPath();river.forEach(([x,z],i)=>i?ctx.lineTo(X(x+side*2.87),Z(z)):ctx.moveTo(X(x+side*2.87),Z(z)));ctx.stroke()}
 return c
}
export async function createIllustrationRenderer(stage,T,riverX){
 const [terrain,...sheets]=await Promise.all(['terrain','props','actors','extra'].map(k=>image('./art/'+k+'.webp')));
 const images={};Object.values(names).forEach(([cols,rows,list],i)=>list.forEach((k,n)=>images[k]=cell(sheets[i],cols,rows,n)));
 const portrait=canvas(128,128),portraitCtx=portrait.getContext('2d'),hero=images.hero;
 const crop=hero.height*.33,headX=hero.width*.57-crop*.5;portraitCtx.drawImage(hero,headX,0,crop,crop,0,0,128,128);images.portrait=portrait;
 const urls={};const assetURL=key=>images[key]?(urls[key]??=images[key].toDataURL('image/webp',.88)):null;
 const ground=bakeGround(Array.from({length:4},(_,i)=>cell(terrain,2,2,i,false)),riverX);
 const domElement=canvas(1,1),ctx=domElement.getContext('2d',{alpha:false});stage.append(domElement);let ratio=Math.min(devicePixelRatio||1,1.5),width=1,height=1,hitboxes=[],frames=0;const info={render:{calls:0}};
 const vec=new T.Vector3(),p0=new T.Vector3(),pX=new T.Vector3(),pZ=new T.Vector3();
 const color=n=>'#'+(n??0xffffff).toString(16).padStart(6,'0');
 function screen(camera,x,y,z){vec.set(x,y,z).project(camera);return{x:(vec.x*.5+.5)*width,y:(.5-vec.y*.5)*height}}
 function drawSprite(key,x,y,h,flip=false,w=null,tilt=0){const im=images[key];if(!im)return;const sw=w??h*im.width/im.height;ctx.save();ctx.translate(x,y);if(tilt)ctx.rotate(tilt);if(flip)ctx.scale(-1,1);ctx.drawImage(im,-sw/2,-h,sw,h);ctx.restore();return sw}
 function render(scene,camera){
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#32483d';ctx.fillRect(0,0,width,height);
  const a=screen(camera,-OX,0,-OZ),b=screen(camera,-OX+1,0,-OZ),c=screen(camera,-OX,0,-OZ+1);
  ctx.save();ctx.transform((b.x-a.x)/S,(b.y-a.y)/S,(c.x-a.x)/S,(c.y-a.y)/S,a.x,a.y);ctx.drawImage(ground,0,0);ctx.restore();
  const scale=height/(camera.top-camera.bottom),staticGround=[],sprites=[],rings=[],fx=[];hitboxes=[];scene.updateMatrixWorld(true);
  scene.traverseVisible(o=>{const art=o.userData.art,ring=o.userData.ring,effect=o.userData.effect;if(!art&&!ring&&!effect)return;o.getWorldPosition(p0);const point=screen(camera,p0.x,p0.y,p0.z);if(point.x<-scale*8||point.x>width+scale*8||point.y<-scale*4||point.y>height+scale*8)return;const entry={o,art,ring,effect,p:point,x:p0.x,y:p0.y,z:p0.z};if(art?.ground)staticGround.push(entry);else if(ring)rings.push(entry);else if(effect)fx.push(entry);else sprites.push(entry)});
  // The footprint of a bridge uses the same world coordinates as collision.
  for(const {art,p} of staticGround){const w=art.w*scale,h=art.h*scale*.73;/* flat sprite aligned with X axis */ctx.save();ctx.translate(p.x,p.y+scale*.15);ctx.scale(-1,1);const im=images[art.key];ctx.drawImage(im,-w/2,-h*.48,w,h);ctx.restore()}
  for(const {o,p,ring} of rings){ctx.save();ctx.globalAlpha=o.material.opacity;ctx.strokeStyle=color(o.material.color);ctx.lineWidth=Math.max(1,scale*.052);ctx.beginPath();ctx.ellipse(p.x,p.y,ring*scale,ring*scale*.57,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
  sprites.sort((a,b)=>a.p.y-b.p.y);
  for(const {o,art,p,x,y,z} of sprites){const sc=o.scale.x,base=art.h*scale*sc,h=base*(art.body?.scale.x||1);const bob=(art.body?.position.y||0)*scale;const artKey=art.key;let flip=art.flip||false,tilt=0;if(art.actor){flip=Math.sin(o.rotation.y)*.776-Math.cos(o.rotation.y)*.63<0;tilt=artKey==='hero'&&o.userData.moving?Math.sin(frames*.24)*.026:0}
    const groundP=screen(camera,x,0,z);ctx.save();ctx.globalAlpha=.24;ctx.fillStyle='#1e2d25';ctx.beginPath();ctx.ellipse(groundP.x,groundP.y,Math.min(base*.22,scale*1.1),Math.min(base*.095,scale*.45),0,0,Math.PI*2);ctx.fill();ctx.restore();
    const w=drawSprite(artKey,p.x,p.y-bob,h,flip,null,tilt);
    if(artKey==='hero'&&o.userData.weapon){const sign=flip?-1:1,ay=p.y-h*.40-bob,ax=p.x+sign*w*.32;const attack=o.userData.attack||0;drawSprite(o.userData.weapon,ax,ay+h*.14,h*.72,flip,null,sign*(attack?Math.sin(attack*10)*.6:0))}
    if(o.userData.enemy||o.userData.npc)hitboxes.push({object:o,x:p.x-w/2,y:p.y-h-bob,w,h});
  }
  for(const {o,p,effect} of fx){const alpha=effect.material.opacity,rad=scale*o.scale.x;const col=color(effect.material.color);ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineCap='round';ctx.shadowColor=col;ctx.shadowBlur=10;ctx.lineWidth=Math.max(1.5,rad*.09);ctx.beginPath();if(effect.kind==='orb'){ctx.arc(p.x,p.y,Math.max(3,rad*.13),0,Math.PI*2);ctx.fill()}else if(effect.kind==='slash'){ctx.translate(p.x,p.y-scale*.6);ctx.rotate(o.rotation.y*.5);ctx.ellipse(0,0,rad*.85,rad*.5,-.4,-1.8,1.05);ctx.stroke()}else{ctx.ellipse(p.x,p.y,rad,rad*.54,0,0,Math.PI*2);ctx.stroke()}ctx.restore()}
  info.render.calls=sprites.length+staticGround.length+rings.length+fx.length+1;frames++;
 }
 return {domElement,info,render,assetURL,getPixelRatio:()=>ratio,setPixelRatio:v=>ratio=v,setSize(w,h){width=w;height=h;domElement.width=Math.round(w*ratio);domElement.height=Math.round(h*ratio)},pick(x,y){for(let i=hitboxes.length-1;i>=0;i--){const h=hitboxes[i];if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h)return h.object}return null}};
}
