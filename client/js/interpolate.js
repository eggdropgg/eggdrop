// Samples carry the server's tile endpoints. Only the server can create a move.
// A two-tick buffer absorbs ordinary variation in packet arrival time.
export class Motion {
  constructor(){this.reset()}
  reset(){this.round=-1;this.tracks=new Map();this.drawnPositions=new Map();this.lastTick=0;this.cursor=0;this.received=performance.now()}
  receive(state){
    if(this.round!==state.round){this.reset();this.round=state.round;this.cursor=Math.max(0,state.tick-2)}
    this.lastTick=state.tick;this.received=performance.now();
    for(const [id,p] of state.players){
      const track=this.tracks.get(id)||[];
      if(!track.length || track.at(-1).at!==p.stepAt || track.at(-1).alive!==p.alive || track.at(-1).duration!==p.stepTicks){
        track.push({at:p.stepAt,duration:p.stepTicks,fromX:p.fromX,fromY:p.fromY,x:p.ack?p.worldX:p.x,y:p.ack?p.worldY:p.y,alive:p.alive,face:p.face});
        if(track.length>32)track.shift();
        this.tracks.set(id,track);
      }
    }
  }
  time(now){
    const estimate=this.lastTick-2+Math.max(0,now-this.received)/50;
    this.cursor=Math.max(this.cursor,Math.min(this.lastTick+1,estimate));
    return this.cursor;
  }
  localTime(remoteTime) {
    // Draw confirmed local steps without the two-tick remote jitter buffer.
    // Never extrapolate into a tile beyond a confirmed endpoint.
    return Math.min(this.lastTick + 1, remoteTime + 2);
  }
  sample(id,p,time){
    const track=this.tracks.get(id);
    if(!track?.length)return [p.x,p.y,1,p.face];
    let m=track[0];
    for(const candidate of track){if(candidate.at>time)break;m=candidate}
    const t=m.duration?Math.max(0,Math.min(1,(time-m.at)/m.duration)):1;
    if(m.fromX!==m.x && m.fromY!==m.y){
      // Remote chickens follow the same right-angle bend the server took.
      const firstX=Number.isInteger(m.x) && !Number.isInteger(m.fromX);
      const dx=m.x-m.fromX, dy=m.y-m.fromY;
      const traveled=t*(Math.abs(dx)+Math.abs(dy));
      const first=Math.min(traveled,Math.abs(firstX?dx:dy));
      const second=traveled-first;
      return [m.fromX+Math.sign(dx)*(firstX?first:second),
        m.fromY+Math.sign(dy)*(firstX?second:first),t,m.face];
    }
    return [m.fromX+(m.x-m.fromX)*t,m.fromY+(m.y-m.fromY)*t,t,t===1?p.face:m.face];
  }
}
