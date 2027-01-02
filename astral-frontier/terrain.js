// Ground texture streaming. A chunk is baked only when it enters the view;
// all paths, pattern origins and broad color changes use world coordinates.
const SIZE=20,PIXELS=22,BLEED=10,MAX_CACHED=18;
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
function patternTile(tile,width){
 const c=canvas(width*2,width*2),ctx=c.getContext('2d');
 for(let y=0;y<2;y++)for(let x=0;x<2;x++){
  ctx.save();ctx.translate((x+(x%2))*width,(y+(y%2))*width);ctx.scale(x%2?-1:1,y%2?-1:1);
  ctx.drawImage(tile,0,0,width,width);ctx.restore();
 }
 return c;
}
const polygon=(path,points)=>{points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath()};
const trace=(points,x,z)=>{
 const p=new Path2D();points.forEach(([px,pz],i)=>i?p.lineTo(x(px),z(pz)):p.moveTo(x(px),z(pz)));return p;
};
export function createGroundChunks(tiles,riverX,MAP){
 const minX=-MAP.halfX-MAP.padding,minZ=-MAP.halfZ-MAP.padding,W=-minX*2,H=-minZ*2;
 const cols=Math.ceil(W/SIZE),rows=Math.ceil(H/SIZE),cw=W*PIXELS,ch=H*PIXELS;
 const X=x=>(x-minX)*PIXELS,Z=z=>(z-minZ)*PIXELS;
 const patterns=tiles.map((tile,i)=>patternTile(tile,i===3?220:260));
 const paths=new Path2D();
 function trail(points,w,phase){
  const side=sign=>points.map(([x,z],i)=>{
   const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
   const dx=next[0]-prev[0],dz=next[1]-prev[1],len=Math.hypot(dx,dz)||1;
   const r=w/2+.10*Math.sin(i*1.1+phase)+.12*Math.sin(i*.35);
   return [X(x-dz/len*r*sign),Z(z+dx/len*r*sign)];
  });
  polygon(paths,[...side(1),...side(-1).reverse()]);
 }
 for(const z of [-8,17])trail(Array.from({length:W+1},(_,i)=>[minX+i,z+(z<0?-.6:.9)*Math.sin((minX+i)*(z<0?.18:.14))]),2.9,z);
 trail(Array.from({length:35},(_,i)=>[-14-.8*Math.sin((i-13)*.22),i-13]),2.45,3);
 for(const x of [-49,49])trail(Array.from({length:89},(_,i)=>[x-.45*Math.sin((i-44)*.2),i-44]),2.3,x);
 const riverPoints=Array.from({length:H+1},(_,i)=>[riverX(minZ+i),minZ+i]);
 const river=trace(riverPoints,X,Z);
 const banks=[-1,1].map(v=>trace(riverPoints.map(([x,z])=>[x+v*2.87,z]),X,Z));
 const yard=new Path2D();
 for(const region of [
  [[15,-22],[38,-22],[40,-19],[40,6],[37,8.5],[15,8.5],[14,4],[14,-19]],
  [[46,-35],[49,-40],[55,-40],[57,-35],[56,-28],[46,-28]],
  [[45,27],[53,26],[57,30],[57,40],[46,40],[44,35]]
 ])polygon(yard,region.map(([x,z])=>[X(x),Z(z)]));
 const cache=new Map();
 let bakedCount=0,visibleCount=0;
 function bake(ix,iz){
  const ox=ix*SIZE*PIXELS,oz=iz*SIZE*PIXELS,w=Math.min(SIZE*PIXELS,cw-ox),h=Math.min(SIZE*PIXELS,ch-oz);
  const c=canvas(w+BLEED*2,h+BLEED*2),ctx=c.getContext('2d',{alpha:false});
  ctx.translate(BLEED-ox,BLEED-oz);
  const [grass,trailTile,water,metal]=patterns.map(p=>ctx.createPattern(p,'repeat'));
  ctx.fillStyle=grass;ctx.fillRect(ox-BLEED,oz-BLEED,w+2*BLEED,h+2*BLEED);
  // Broad, quiet regional color fields: forest greens to the west,
  // warm highland grass to the east, violet shadows in the outer grove.
  const wash=ctx.createLinearGradient(0,0,cw,ch);
  wash.addColorStop(0,'#143e352b');wash.addColorStop(.54,'#d9bb6b00');wash.addColorStop(1,'#cfa86a29');
  ctx.fillStyle=wash;ctx.fillRect(ox-BLEED,oz-BLEED,w+2*BLEED,h+2*BLEED);
  for(const [x,z,r,tint] of [[-49,-33,18,'#665b9638'],[-48,31,18,'#ceb26a1c'],[50,-32,18,'#46666b31']]){
   const fog=ctx.createRadialGradient(X(x),Z(z),0,X(x),Z(z),r*PIXELS);fog.addColorStop(0,tint);fog.addColorStop(1,'#00000000');
   ctx.fillStyle=fog;ctx.fillRect(ox-BLEED,oz-BLEED,w+2*BLEED,h+2*BLEED);
  }
  ctx.save();ctx.fillStyle=trailTile;ctx.shadowColor='#685b4333';ctx.shadowBlur=8;ctx.fill(paths);ctx.restore();
  ctx.save();ctx.clip(yard);ctx.fillStyle=metal;ctx.fillRect(ox-BLEED,oz-BLEED,w+2*BLEED,h+2*BLEED);
  ctx.strokeStyle='#d2a85d77';ctx.lineWidth=.075*PIXELS;ctx.setLineDash([.32*PIXELS,.32*PIXELS]);
  for(const z of [-10,-5,0,5]){ctx.beginPath();ctx.moveTo(X(15),Z(z));ctx.lineTo(X(39),Z(z));ctx.stroke();}
  ctx.restore();
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.strokeStyle='#3d422b4d';ctx.lineWidth=7.05*PIXELS;ctx.stroke(river);
  ctx.strokeStyle=trailTile;ctx.lineWidth=6.8*PIXELS;ctx.stroke(river);
  ctx.strokeStyle=water;ctx.lineWidth=5.6*PIXELS;ctx.stroke(river);
  ctx.strokeStyle='#d6c19166';ctx.lineWidth=.045*PIXELS;banks.forEach(p=>ctx.stroke(p));
  bakedCount++;
  return {c,ox,oz};
 }
 function get(ix,iz){
  const key=iz*cols+ix;let item=cache.get(key);
  if(item)cache.delete(key);else item=bake(ix,iz);
  cache.set(key,item);return item;
 }
 function draw(ctx,screen,camera,width,height){
  const a=screen(camera,minX,0,minZ),b=screen(camera,minX+1,0,minZ),c=screen(camera,minX,0,minZ+1);
  const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y,det=ux*vy-uy*vx;
  if(!Number.isFinite(det)||Math.abs(det)<1e-9){visibleCount=0;return;}
  // Invert the orthographic ground projection; the AABB of its four screen
  // corners bounds the chunks needed this frame without baking the full map.
  const inverse=(x,y)=>{const dx=x-a.x,dy=y-a.y;return [(dx*vy-dy*vx)/det,(ux*dy-uy*dx)/det]};
  const corners=[inverse(-3,-3),inverse(width+3,-3),inverse(width+3,height+3),inverse(-3,height+3)];
  const x0=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[0]))/SIZE)),x1=Math.min(cols-1,Math.floor(Math.max(...corners.map(p=>p[0]))/SIZE));
  const z0=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[1]))/SIZE)),z1=Math.min(rows-1,Math.floor(Math.max(...corners.map(p=>p[1]))/SIZE));
  ctx.save();ctx.transform(ux/PIXELS,uy/PIXELS,vx/PIXELS,vy/PIXELS,a.x,a.y);
  visibleCount=0;
  for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
   const item=get(ix,iz);ctx.drawImage(item.c,item.ox-BLEED,item.oz-BLEED);visibleCount++;
  }
  ctx.restore();
  // Do not discard chunks drawn during this frame, even on unusual ultrawide
  // zooms. Release older canvas backing stores when the player travels.
  const limit=Math.max(MAX_CACHED,visibleCount+2);
  while(cache.size>limit){const oldest=cache.keys().next().value,item=cache.get(oldest);cache.delete(oldest);item.c.width=item.c.height=1;}
 }
 return {draw,get loadedCount(){return cache.size},get visibleCount(){return visibleCount},get totalCount(){return rows*cols},get bakedCount(){return bakedCount}};
}
