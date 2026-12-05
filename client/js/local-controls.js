import './walk.js';
const {advance,speed} = globalThis.EggWalk;

// Each message describes time spent holding a button. The server validates time,
// walls, pickups and egg capacity before acknowledging it in the room state.
export class LocalControls {
  constructor(room){this.room=room;this.reset()}
  reset(){
    this.pending=[];this.seq=0;this.direction=null;this.last=performance.now();this.lastDrawn=this.last;
  }
  send(action,ms){
    const room=this.room();if(!room)return;
    const message={action,ms,seq:++this.seq,round:room.state.round};
    this.pending.push(message);room.send('control',message);
  }
  flush(now){
    const elapsed=Math.min(100,Math.max(0,now-this.last));
    if(this.direction && elapsed>0)this.send(this.direction,elapsed);
    this.last=now;
  }
  change(direction){
    // Commit only travel already drawn. Charging the gap up to keyup
    // would make the next frame drift farther along the released key.
    this.flush(Math.max(this.last,this.lastDrawn));
    this.last=performance.now();
    this.direction=direction;
  }
  egg(){this.flush(performance.now());this.send('DROP_EGG',0)}
  frame(now){if(now-this.last>=45)this.flush(now)}
  sample(p,state,now){
    this.pending=this.pending.filter(m=>m.seq>p.ack);
    let x=p.worldX,y=p.worldY;
    const occupied=new Set(state.eggs.keys());
    let count=[...state.eggs.values()].filter(e=>e.owner===this.room()?.sessionId).length;
    this.previewEggs=[];
    const open=(tx,ty)=>tx>=0 && tx<13 && ty>=0 && ty<9 &&
      (!p.alive || (state.board[ty*13+tx]==='.' && !occupied.has(String(ty*13+tx))));
    const walk=(dir,ms)=>{
      if(!dir||!ms)return;
      let distance=speed(p)*ms/1000;
      while(distance>0){
        const step=Math.min(distance,.4);
        [x,y]=advance(x,y,dir,step,open);
        distance-=step;
      }
    };
    if(!p.recoverAt){
      for(const m of this.pending){
        if(m.action!=='DROP_EGG'){walk(m.action,m.ms);continue}
        const tx=Math.round(x),ty=Math.round(y),key=String(ty*13+tx);
        if(p.alive && count<p.capacity && !occupied.has(key) && state.board[Number(key)]==='.'){
          occupied.add(key);count++;
          this.previewEggs.push({x:tx,y:ty,at:(state.tick+60)*50});
        }
      }
      walk(this.direction,Math.max(0,Math.min(100,now-this.last)));
    }
    this.lastDrawn=now;
    return [x,y];
  }
}
