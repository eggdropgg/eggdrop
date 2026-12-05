const assert = require('node:assert/strict');
const { Chicken, Egg, GameState } = require('../game/GameState');
const { Simulation } = require('../game/simulation');

function round(count) {
  const s = new GameState();
  for (let seat=0; seat<count; seat++) s.players.set(String(seat), Object.assign(new Chicken(), {seat}));
  const sim = new Simulation(s);
  sim.reset();
  while (s.phase==='countdown') sim.tick();
  return {s,sim,p:s.players.get('0')};
}
function blast(s,tile) {
  s.eggs.set(String(tile),Object.assign(new Egg(),{tile,owner:'0',range:1,due:s.tick+1}));
}
{
  const {s,sim,p}=round(1);
  blast(s,0); sim.tick();
  for(let i=0;i<99;i++) {
    sim.input('0','RIGHT',true); sim.input('0','DROP_EGG',true); sim.tick();
    assert(p.recoverAt && p.alive && p.x===0 && !s.eggs.size && s.phase==='playing');
  }
  sim.tick(); assert.equal(p.recoverAt,0);
  sim.input('0','RIGHT',true); sim.tick(); assert.equal(p.x,1);
}
for(const cause of ['opponent','second egg','chain']) {
  const {s,sim,p}=round(2);
  blast(s,0);
  if(cause==='chain') blast(s,1);
  sim.tick();
  if(cause!=='chain') {
    assert(p.alive && p.recoverAt && s.phase==='playing');
    if(cause==='opponent') {
      for(let i=0;i<9;i++) sim.tick();
      Object.assign(s.players.get('1'),{x:1,y:0});
      sim.input('1','LEFT',true);
    } else blast(s,1);
    sim.tick();
  }
  if(cause==='chain') assert(p.alive && p.recoverAt && s.phase==='playing');
  else assert(!p.alive && s.phase==='results' && s.winner==='1');
}
console.log('Solo recovery, contact, second blast and chain reactions passed');
{
  const {s,sim,p}=round(4);
  for (const chicken of s.players.values()) {
    Object.assign(chicken,{capacity:3,range:4,feathers:2});
  }
  s.players.get('2').bot=true;
  sim.reset();
  for(const chicken of s.players.values()){
    assert.deepEqual([chicken.capacity,chicken.range,chicken.feathers],[1,1,0]);
  }
  while(s.phase==='countdown') sim.tick();
  sim.input('0','RIGHT',true,p.stepAt);sim.tick();
  const first=p.stepAt;
  assert.deepEqual([p.x,p.y],[1,0]);
  sim.input('0','RIGHT',true,0);
  while(s.tick<=first+p.stepTicks) sim.tick();
  assert.deepEqual([p.x,p.y],[1,0]);
  sim.input('0','LEFT',true,first);sim.tick();
  assert.deepEqual([p.x,p.y],[0,0]);
}
console.log('Replay stat reset and stale-direction checks passed');
{
  const {s,sim,p}=round(1);
  s.board='.'.repeat(s.board.length);
  sim.input('0','RIGHT',true); sim.tick();
  const start=p.stepAt, duration=p.stepTicks;
  while(s.tick<start+duration*2) sim.tick();
  assert.equal(p.x,3);
  assert.equal(p.stepAt,start+duration*2);
  sim.input('0','DOWN',true); sim.input('0','RIGHT',false);
  sim.tick();
  assert(p.fromX>2 && p.fromX<3 && p.x===2 && p.face==='DOWN');
  sim.tick(); assert.deepEqual([p.x,p.y],[2,1]);
  sim.input('0','UP',true);sim.tick();
  assert(p.fromY>0 && p.fromY<1 && p.y===0);
  sim.input('0','UP',false);
  for(let i=0;i<duration*2;i++)sim.tick();
  assert.deepEqual([p.x,p.y],[2,0]);
}
console.log('Continuous cadence, early corner, reversal and release passed');
{
  const {s,sim,p}=round(1);
  s.board='.'.repeat(s.board.length);
  let seq=0;
  const send=(action,ms)=>sim.enqueue('0',{seq:++seq,round:s.round,action,ms});
  for(let i=0;i<3;i++){send('RIGHT',50);sim.tick()}
  assert.equal(p.x,1);
  send('DROP_EGG',0);send('DOWN',25);sim.tick();
  assert(s.eggs.has('1'));
  const stopped=p.worldX;assert(Math.abs(stopped-1)<1e-8);
  assert(Math.abs(p.worldY-.1)<1e-8);
  for(let i=0;i<10;i++)sim.tick();
  assert.equal(p.worldX,stopped);assert(Math.abs(p.worldY-.1)<1e-8);
  p.feathers=1;send('DOWN',50);sim.tick();
  assert(Math.abs(p.worldY-.31)<1e-8);
}
console.log('Mid-tile stop, axis switch, egg placement, exact feather speed passed');
{
  const {s,sim,p}=round(1);
  const tiles=[...s.board];tiles[1]='H';tiles[2]='.';s.board=tiles.join('');
  // Egg at tile 2 hits the bale at tile 1. The chicken starts outside the impact.
  blast(s,2);sim.tick();
  assert.equal(s.board[1],'.');
  for(let seq=1;seq<=3;seq++){
    sim.enqueue('0',{action:'RIGHT',ms:50,seq,round:s.round});sim.tick();
  }
  assert.equal(p.x,1);assert(s.blasts.has('1'));
  assert(p.alive && !p.recoverAt);
  blast(s,2);sim.tick();
  assert(p.alive && p.recoverAt);
}
console.log('Freshly cleared tile is safe during the yolk animation; a new impact still hits.');
{
  const {advance}=require('../game/walk');
  for(const sign of [1,-1]) for(const horizontal of [true,false]){
    const wall=horizontal?[2+sign,2]:[2,2+sign];
    const open=(x,y)=>x!==wall[0] || y!==wall[1];
    const dir=horizontal?(sign===1?'RIGHT':'LEFT'):(sign===1?'DOWN':'UP');
    let pos=horizontal?[2-sign*.16,2]:[2,2-sign*.16];
    for(let i=0;i<10;i++)pos=advance(...pos,dir,.37,open);
    assert.deepEqual(pos,[2,2]);
  }
  let pos=[.69,1];
  pos=advance(...pos,'DOWN',.4,()=>true);
  assert.equal(pos[0],1);assert(Math.abs(pos[1]-1.4)<1e-10);
  assert(Math.abs(advance(.8,0,'RIGHT',.4,(x,y)=>x!==1 || y!==0)[0]-1.2)<1e-10);
}
console.log('Centered corners, four stone approaches and exiting a dropped egg passed');
