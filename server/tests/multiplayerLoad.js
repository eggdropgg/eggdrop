// Start the server first. Usage: npm run test:load -- 25
const assert = require('node:assert/strict');
const { Client } = require('colyseus.js');
const url = process.env.SERVER_URL || 'ws://127.0.0.1:2567';
const count = Number(process.argv[2] || 25);
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const connections = [];
async function until(check, label, timeout=12000) {
  const end=Date.now()+timeout;
  while (!check()) {
    if (Date.now()>end) throw Error('Timed out waiting for '+label);
    await sleep(25);
  }
}
function track(room) {
  connections.push(room);
  room.onMessage('log',()=>{});
  room.onMessage('history',()=>{});
  room.onMessage('notice',m=>{throw Error(m)});
  return room;
}
async function main() {
  assert(Number.isInteger(count)&&count>0);
  const groups=[];
  for (let i=0;i<count;i++) {
    const host=track(await new Client(url).create('eggdrop',{private:true,name:'Host '+i}));
    const group=[host];
    for (let j=1;j<4;j++) {
      const guest=track(await new Client(url).joinById(host.roomId,{name:'Guest '+j}));
      guest.send('ready',true);group.push(guest);
    }
    groups.push(group);
  }
  await Promise.all(groups.map(async ([host])=>{
    await until(()=>host.state.players?.size===4 &&
      [...host.state.players].every(([id,p])=>id===host.sessionId||p.ready),'ready seats');
    assert.equal(new Set([...host.state.players.values()].map(p=>p.color)).size,4);
    host.send('start');
  }));
  await until(()=>connections.every(r=>r.state.phase==='playing'),'all matches');
  for (const room of connections) {
    const p=room.state.players.get(room.sessionId);
    room.send('control',{action:p.x===0?'RIGHT':'LEFT',ms:50,round:room.state.round,seq:1});
  }
  await until(()=>connections.every(r=>r.state.players.get(r.sessionId).stepTicks>0),'movement');
  for (const room of connections) {
    const p=room.state.players.get(room.sessionId);
    room.send('control',{action:'DROP_EGG',ms:0,round:room.state.round,seq:2});
  }
  await until(()=>connections.every(r=>r.state.eggs.size>0),'eggs');
  await until(()=>connections.every(r=>r.state.players.get(r.sessionId).recoverAt>0),'knockdown');
  await until(()=>connections.every(r=>{
    const p=r.state.players.get(r.sessionId);
    return p.alive && !p.recoverAt && r.state.phase==='playing';
  }),'recovery');
  console.log(count+' rooms, '+connections.length+' simultaneous WebSocket players passed.');
}
main().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{
  await Promise.allSettled(connections.map(r=>r.leave()));
});
