const flock=new Image();
const knockoutSheet=new Image(),knockouts=[];
knockoutSheet.onload=()=>{
 // Swap the golden feather palette once, retaining the comb, eyes, feet and beak.
 const palettes=[[[150,146,155],[255,253,250]],[[75,37,29],[204,130,83]],null,[[27,26,32],[92,90,100]]];
 for(const palette of palettes){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.drawImage(knockoutSheet,0,0,128,128,0,0,128,128);
  if(palette){
   const pixels=ctx.getImageData(0,0,128,128),rgb=pixels.data;
   for(let i=0;i<rgb.length;i+=4){
    const [r,g,b]=rgb.subarray(i,i+3),gold=(g-b)/Math.max(1,r-b);
    const mix=Math.max(0,Math.min(1,(gold-.43)*20));
    const light=Math.max(0,Math.min(1,(.3*r+.6*g+.1*b-110)/119));
    for(let c=0;c<3;c++)rgb[i+c]+=mix*(palette[0][c]+light*(palette[1][c]-palette[0][c])-rgb[i+c]);
   }
   ctx.putImageData(pixels,0,0);
  }
  knockouts.push(canvas);
 }
 onArtLoaded()
};
knockoutSheet.src='./assets/knockout-v1.webp';
function drawKnockout(g,p,x,y){
 g.drawImage(knockouts[p.i],x,y+1,32,32);
}
const itemSheet=new Image();
let spritesReady=false;
function onArtLoaded(){
 spritesReady=flock.naturalWidth>0&&itemSheet.naturalWidth>0&&knockouts.length===4;
}
itemSheet.onload=onArtLoaded;
itemSheet.src='./assets/items-v1.webp';
flock.onload=onArtLoaded;

flock.src='./assets/flock-v1.webp';
function chicken(g,x,y,i,direction=2,ghost=false,height=29){
 if(!spritesReady)return;
 g.save();if(ghost)g.globalAlpha=0.5;g.imageSmoothingEnabled=true;
 g.drawImage(flock,direction*96,i*96,96,96,x+(32-height)/2,y+30-height,height,height);g.restore()
}
const paths=new Map();
function shape(g,d,color){if(!paths.has(d))paths.set(d,new Path2D(d));g.fillStyle=color;g.fill(paths.get(d))}
function oval(g,x,y,rx,ry,color,angle=0){g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2);g.fillStyle=color;g.fill()}
function box(g,x,y,w,h,r,color){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill()}
function pict(g,x,y,k,size=14){
 if(itemSheet.naturalWidth)g.drawImage(itemSheet,k*96,0,96,96,x,y,size,size)
}
function crystal(g,x,y,s=1){g.save();g.translate(x,y);g.scale(s,s);
 shape(g,'M-11 5 L-12 -3 L-8 -8 L-3 -3 L-3 7Z','#73c6bd');shape(g,'M-8 -8 L-6 1 L-3 7 L-3 -3Z','#aeddd3');
 shape(g,'M-6 7 L-5 -9 L1 -15 L7 -8 L6 6 L1 10Z','#8ebfc9');shape(g,'M1 -15 L2 1 L1 10 L-5 7 L-5 -9Z','#b1e4dd');
 shape(g,'M1 -15 L7 -8 L2 -4Z','#d3f2e8');shape(g,'M5 8 L8 -4 L13 -7 L13 1 L10 8Z','#91aeaF');shape(g,'M8 -4 L13 -7 L10 2 L5 8Z','#c2dcd9');g.restore()}
const terrainCanvas=document.createElement('canvas');terrainCanvas.width=872;terrainCanvas.height=616;let terrainKey='';
function ground(g,grid){g.setTransform(2,0,0,2,0,0);
 box(g,0,0,436,308,9,'#77bba4');box(g,3,3,430,302,7,'#b3d9b2');
 for(let j=0;j<45;j++){let x=6+j*9.5;oval(g,x,5,3.2,1.5,j%2?'#87bf9c':'#eff0bd',j%2?.45:-.45);oval(g,x,303,3,1.4,'#8ebc96',-.4)}
 for(let k=0;k<grid.length;k++){
  const x=10+k%13*32,y=10+Math.floor(k/13)*32,t=grid[k];g.save();g.translate(x,y);g.fillStyle=(k%2)?'#dcebc8':'#e7f0d4';g.fillRect(0,0,32,32);
  if(k%4===0){oval(g,4,27,1.6,.8,'#b6d3a9',-.6);oval(g,6,26,1.3,.7,'#bfdbb5',.65)}
  if(t===1||t===3){oval(g,16,26,13,3,'#aec8a8');if(t===3){crystal(g,16,16,1.04)}else{
    shape(g,'M2 23 L4 15 L11 6 L21 4 L28 11 L30 21 L24 26 L9 27Z','#919da4');
    shape(g,'M4 15 L11 6 L21 4 L25 10 L17 15 L8 18Z','#c3ced0');
    shape(g,'M17 15 L25 10 L28 12 L30 21 L24 24 L17 22Z','#a6b2b9')
  }}
  if(t===2){
   oval(g,16,26,14,2.6,'#b5c5a2');
   box(g,2,10,27,16,2,'#dba74f');
   shape(g,'M2 10 L7 5 L29 5 L29 10Z','#f7d481');
   shape(g,'M26 12 L30 7 L30 22 L26 26Z','#bd883e');
   for(let j=0;j<7;j++){const xx=4+(j*7)%17,yy=12+(j*3)%12;box(g,xx,yy,4+j%3,0.8,.3,j%2?'#f8d588':'#c6974c')}
   for(const xx of [8,21]){box(g,xx,10,1.8,16,.5,'#96754a');g.beginPath();g.moveTo(xx+.8,10.3);g.lineTo(xx+4.8,5.3);g.strokeStyle='#ac8a58';g.lineWidth=1.6;g.stroke()}
  }g.restore()
 }}
function drawYolk(g,game){
 if(!game.bursts.length)return;
 const blasts=new Map();
 for(const hit of game.bursts){
  const x=hit.k%13,y=Math.floor(hit.k/13),ox=hit.x??x,oy=hit.y??y;
  const key=[ox,oy,hit.at].join('/');
  let blast=blasts.get(key);
  if(!blast){blast={ox,oy,at:hit.at,left:0,right:0,up:0,down:0};blasts.set(key,blast)}
  blast.left=Math.max(blast.left,ox-x);blast.right=Math.max(blast.right,x-ox);
  blast.up=Math.max(blast.up,oy-y);blast.down=Math.max(blast.down,y-oy)
 }
 g.save();
 for(const b of blasts.values()){
  const age=Math.max(0,430-(b.at-game.now)),reach=1-Math.pow(1-Math.min(1,age/110),2);
  const x=26+b.ox*32,y=26+b.oy*32;
  g.globalAlpha=Math.min(1,Math.max(0,(b.at-game.now)/85));
  for(const [width,color] of [[13,'#f3ae16'],[9,'#ffd737']]){
   const radius=width/2;
   box(g,x-b.left*32*reach-radius,y-radius,(b.left+b.right)*32*reach+width,width,radius,color);
   box(g,x-radius,y-b.up*32*reach-radius,width,(b.up+b.down)*32*reach+width,radius,color)
  }
 }
 g.restore()
}
function boardArt(g,game,you,motion,time){
 const key=game.grid.join('');if(key!==terrainKey){ground(terrainCanvas.getContext('2d'),game.grid);terrainKey=key}
 g.setTransform(2,0,0,2,0,0);g.drawImage(terrainCanvas,0,0,436,308);
 for(const [key,k] of Object.entries(game.items)){const x=10+key%13*32,y=10+Math.floor(key/13)*32;box(g,x+6,y+6,20,20,6,'#85b3a1');box(g,x+6,y+4,20,20,6,['#e3f6eb','#fff2cf','#fff0cd'][k]);pict(g,x+9,y+7,k)}
 if(game.warn!=null){let x=10+game.warn%13*32,y=10+Math.floor(game.warn/13)*32;box(g,x,y,32,32,4,'#f9afab');g.fillStyle='#8b3f58';g.font='bold 21px sans-serif';g.fillText('!',x+12,y+23)}
 drawYolk(g,game);
 for(const e of game.eggs.concat(motion.previewEggs||[])){
  const x=10+e.x*32,y=10+e.y*32,elapsed=3000-(e.at-game.now);
  const phase=elapsed/520+Math.max(0,elapsed-2350)/510;
  const hop=Math.abs(Math.sin(phase*Math.PI));
  oval(g,x+16,y+26,7.7-hop*1.9,1.9-hop*.4,'#a3b792');
  g.save();g.translate(x+16,y+26-hop*4.5);g.rotate(Math.sin(phase*Math.PI*2)*.055);
  g.scale(1.045-hop*.045,.92+hop*.08);pict(g,-10,-20,1,20);g.restore()
 }
 for(const p of [...game.birds].sort((a,b)=>Number(a.alive)-Number(b.alive))){if(p.absent)continue;const sample=motion.sample(p.id,p,p.id === you ? motion.localTime(time) : time);const [px,py]=p.id===you && motion.localPosition?motion.localPosition:sample;
  const face=sample[3],phase=p.bot?sample[2]:((px+py)%1+1)%1,x=10+px*32,y=10+py*32;oval(g,x+16,y+27,10,2.3,'#629a8155');
  const previous=motion.drawnPositions.get(p.id);
  const walking=(p.id!==you || Boolean(motion.localFacing)) && previous && !previous.down && (Math.abs(px-previous.x)+Math.abs(py-previous.y)>0.00001);
  motion.drawnPositions.set(p.id,{x:px,y:py,down:Boolean(p.recoverAt)});
  if(p.recoverAt && knockouts[p.i]){
    g.save();
    // Integrate frequency over time so the pulse accelerates without phase jumps.
    const elapsed=Math.max(0,Math.min(5,5-(p.recoverAt-game.now)/1000));
    const cycles=0.6*elapsed+0.24*elapsed*elapsed;
    g.globalAlpha=0.7+0.3*Math.cos(2*Math.PI*cycles);
    drawKnockout(g,p,10+p.x*32,10+p.y*32);
    g.restore();
    continue;
  }
  const stride=walking && p.alive ? Math.sin(phase*Math.PI*2) : 0;
  const lift=Math.abs(stride);
  g.save();g.translate(x+16,y+28-2.6*lift);
  g.rotate(stride*.105);g.scale(1-.035*lift,1+.045*lift);
  chicken(g,-16,-28,p.i,FACES[(p.id===you && motion.localFacing)||face],!p.alive);g.restore();
  if(p.id===you){g.save();g.translate(x+16,y+1);shape(g,'M-3 -2 L3 -2 L0 2Z','#394f55');g.restore()}
 }}

const FACES={UP:0,RIGHT:1,DOWN:2,LEFT:3};
const COLORS={White:0,Brown:1,Gold:2,Black:3};
export function scene(state){
 const items={};for(const [k,v] of state.items)items[k]=['feather','egg','corn'].indexOf(v);
 const bursts=[];for(const [k,end] of state.blasts){
  const origin=state.blastOrigins.get(k)??Number(k);
  bursts.push({k:Number(k),x:origin%13,y:Math.floor(origin/13),at:end*50});
 }
 return {grid:[...state.board].map(c=>({'.':0,'#':1,H:2,C:3})[c]),warn:state.warning<0?null:state.warning,
  items,bursts,eggs:[...state.eggs.values()].map(e=>({x:e.tile%13,y:Math.floor(e.tile/13),at:e.due*50})),
  birds:[...state.players].map(([id,p])=>({id,bot:p.bot,i:COLORS[p.color],face:p.face,x:p.x,y:p.y,alive:p.alive,recoverAt:p.recoverAt*50}))};
}
export function draw(canvas,game,you,motion,time){
 game.now=time*50;boardArt(canvas.getContext('2d'),game,you,motion,time);
}
