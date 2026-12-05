const { Egg, STARTING_STATS } = require('./GameState');
const { WIDTH, SPAWNS, VECTORS, inside, index, createGarden, fallingOrder } = require('./strawberryGarden');
const walk = require('./walk');
const HZ = 20, DT = 1000 / HZ;
const RECOVERY_TICKS = 5 * HZ;
const directions = Object.keys(VECTORS);
const active = phase => phase === 'playing' || phase === 'suddenDeath';

function path(board, egg) {
  const tiles = [egg.tile], x = egg.tile % WIDTH, y = Math.floor(egg.tile / WIDTH);
  for (const [dx, dy] of Object.values(VECTORS)) {
    for (let n = 1; n <= egg.range; n++) {
      const nx = x + dx * n, ny = y + dy * n, tile = index(nx, ny);
      if (!inside(nx, ny) || ['#','C'].includes(board[tile])) break;
      tiles.push(tile);
      if (board[tile] === 'H') break;
    }
  }
  return tiles;
}

class Simulation {
  constructor(state) {
    this.s = state;
    this.controls = new Map();
  }
  reset() {
    const s = this.s;
    this.controls.clear();
    s.solo = s.players.size === 1;
    s.round++; s.tick = 0; s.startAt = 3 * HZ; s.endsAt = s.startAt + 120 * HZ;
    s.phase = 'countdown'; s.board = createGarden(); s.warning = -1; s.winner = '';
    this.falls = fallingOrder();
    s.eggs.clear(); s.blasts.clear(); s.blastOrigins.clear(); s.items.clear();
    for (const p of s.players.values()) {
      const [x, y] = SPAWNS[p.seat];
      Object.assign(p, { x, y, worldX:x, worldY:y, ack:0, fromX: x, fromY: y, stepAt: 0, stepTicks: 0, face: 'DOWN',
        recoverAt: 0, alive: true, ...STARTING_STATS });
    }
  }
  control(id) {
    if (!this.controls.has(id)) this.controls.set(id, { held: '', tap: '', eggTile: null });
    return this.controls.get(id);
  }
  input(id, action, pressed, fromStep) {
    const s = this.s, p = s.players.get(id);
    if (!active(s.phase) || !p || p.bot || p.recoverAt) return;
    const c = this.control(id);
    if (action === 'DROP_EGG') {
      if (pressed && p.alive && c.eggTile === null) c.eggTile = this.dropTile(p);
    } else if (Object.hasOwn(VECTORS, action)) {
      if (pressed && fromStep !== undefined && fromStep !== p.stepAt) return;
      if (pressed && c.held !== action) {
        c.held = action;
        c.singleStep = fromStep !== undefined;
        p.face = action;
        c.tap = s.tick >= p.stepAt + p.stepTicks ? action : '';
      } else if (!pressed && c.held === action) c.held = '';
    }
  }
  enqueue(id, m) {
    const p=this.s.players.get(id);
    if (!active(this.s.phase) || !p || p.bot || !m || m.round!==this.s.round ||
        !Number.isSafeInteger(m.seq) || m.seq<=p.ack ||
        !(Object.hasOwn(VECTORS,m.action) || m.action==='DROP_EGG') ||
        !Number.isFinite(m.ms) || m.ms<0 || m.ms>100) return;
    const c=this.control(id);
    c.queue ??= [];
    if (c.queue.length>=32 || m.seq<=(c.queue.at(-1)?.seq||0)) return;
    c.queue.push(m);
  }
  processControls(id,p,c) {
    c.credit=Math.min(150,(c.credit??100)+DT);
    const startX=p.worldX,startY=p.worldY;
    for(const m of c.queue.splice(0)){
      p.ack=m.seq;
      if(p.recoverAt)continue;
      if(m.action==='DROP_EGG'){
        this.lay(id,p,index(p.x,p.y));
        continue;
      }
      const ms=Math.min(c.credit,m.ms);
      c.credit-=ms;
      p.face=m.action;
      let distance=walk.speed(p)*ms/1000;
      while(distance>0 && !p.recoverAt){
        const step=Math.min(distance,.4);
        const [x,y]=walk.advance(p.worldX,p.worldY,m.action,step,
          (tx,ty)=>this.open(tx,ty,!p.alive));
        distance-=step;
        p.worldX=x;p.worldY=y;
        const tx=Math.round(x),ty=Math.round(y);
        if(tx!==p.x || ty!==p.y){
          p.x=tx;p.y=ty;
          this.enterTile(id,p,tx,ty);
        }
      }
    }
    if(startX!==p.worldX || startY!==p.worldY){
      p.fromX=startX;p.fromY=startY;p.stepAt=this.s.tick;p.stepTicks=1;
    }
  }
  hit(id, p) {
    if (!p.alive) return;
    if (p.recoverAt) return this.eliminate(id, p);
    p.recoverAt = this.s.tick + RECOVERY_TICKS;
    p.fromX = p.x; p.fromY = p.y; p.stepTicks = 0;
    this.controls.delete(id);
  }
  eliminate(id, p) {
    if (!p.alive) return;
    p.alive = false; p.recoverAt = 0;
    p.fromX = p.x; p.fromY = p.y; p.stepTicks = 0;
    this.controls.delete(id);
  }
  finish() {
    if (!active(this.s.phase) && this.s.phase !== 'countdown') return;
    const alive = [...this.s.players].filter(([, p]) => p.alive);
    if (alive.length > (this.s.solo ? 0 : 1)) return;
    this.s.winner = alive[0]?.[0] || '';
    this.s.phase = 'results'; this.controls.clear();
  }
  open(x, y, ghost = false) {
    return inside(x, y) && (ghost || (this.s.board[index(x,y)] === '.' &&
      !this.s.eggs.has(String(index(x,y)))));
  }
  move(id, p, dir) {
    const s = this.s;
    if (!dir) return;
    p.face = dir;
    let [dx, dy] = VECTORS[dir];
    const inTransit = s.tick < p.stepAt + p.stepTicks;
    const progress = inTransit ? (s.tick-p.stepAt)/p.stepTicks : 1;
    const currentX = p.fromX + (p.x-p.fromX)*progress;
    const currentY = p.fromY + (p.y-p.fromY)*progress;
    if (inTransit) {
      const travelX = Math.sign(p.x-p.fromX), travelY = Math.sign(p.y-p.fromY);
      const alignment = dx*travelX + dy*travelY;
      if (alignment > 0) return;
      if (alignment === 0) {
        // For an early corner, return to the nearer junction if that turn is open.
        const remaining = Math.abs(p.x-currentX) + Math.abs(p.y-currentY);
        if (remaining <= 0.5 || !this.open(p.x-travelX+dx,p.y-travelY+dy,!p.alive)) return;
        dx=-travelX; dy=-travelY;
      }
    }
    const x = p.x + dx, y = p.y + dy, key = String(index(x,y));
    if (!this.open(x,y,!p.alive)) return;
    p.fromX=currentX; p.fromY=currentY;
    const distance = Math.abs(x-p.fromX) + Math.abs(y-p.fromY);
    const fullStepTicks = Math.max(1, Math.round(HZ / walk.speed(p)));
    p.x=x; p.y=y; p.stepAt=s.tick;
    p.stepTicks=Math.max(1,Math.round(distance*fullStepTicks));
    if(p.bot){
      const c=this.control(id);
      const exact=distance*HZ/walk.speed(p)+(c.stepRemainder||0);
      p.stepTicks=Math.max(1,Math.round(exact));
      c.stepRemainder=Math.max(-.5,exact-p.stepTicks);
    }
    this.enterTile(id,p,x,y);
  }
  enterTile(id,p,x,y) {
    if (!p.alive) return;
    const s=this.s,key=String(index(x,y));
    for (const [otherId, other] of s.players) {
      if (other.recoverAt && other.recoverAt < s.tick + RECOVERY_TICKS && other.x === x && other.y === y) this.eliminate(otherId, other);
    }
    const item = s.items.get(key);
    if (item === 'feather') p.feathers++;
    if (item === 'egg') p.capacity++;
    if (item === 'corn') p.range++;
    if (item) s.items.delete(key);
  }
  dropTile(p) {
    // x/y reserve the destination as soon as a step starts.
    if (this.s.tick < p.stepAt + p.stepTicks) return index(p.x - Math.sign(p.x-p.fromX), p.y - Math.sign(p.y-p.fromY));
    return index(p.x, p.y);
  }
  lay(id, p, tile = this.dropTile(p)) {
    const s = this.s, key = String(tile);
    if (!p.alive || s.board[tile] !== '.' || s.eggs.has(key)) return;
    if ([...s.eggs.values()].filter(e => e.owner === id).length >= p.capacity) return;
    s.eggs.set(key, Object.assign(new Egg(), { owner: id, tile, range: p.range, due: s.tick + 3*HZ }));
  }
  explode() {
    const s = this.s, queue = [...s.eggs.values()].filter(e => e.due <= s.tick);
    if (!queue.length) return;
    const hit = new Set();
    for (let i = 0; i < queue.length; i++) {
      const egg = queue[i];
      if (!s.eggs.delete(String(egg.tile))) continue;
      for (const tile of path(s.board, egg)) {
        hit.add(tile); s.blastOrigins.set(String(tile),egg.tile);
        const next = s.eggs.get(String(tile));
        if (next) queue.push(next);
      }
    }
    // All eggs detonating on this tick form a single blast wave.
    for (const [id,p] of s.players) {
      if (hit.has(index(p.x,p.y))) this.hit(id,p);
    }
    const board = [...s.board];
    for (const tile of hit) {
      const key = String(tile);
      s.blasts.set(key,s.tick+8); s.items.delete(key);
      if (board[tile] !== 'H') continue;
      board[tile] = '.';
      if (Math.random() < 0.64) s.items.set(key,['feather','egg','corn'][Math.floor(Math.random()*3)]);
    }
    s.board = board.join('');
  }
  suddenDeath() {
    const s = this.s;
    if (s.tick < s.endsAt) return;
    s.phase = 'suddenDeath';
    if ((s.tick-s.endsAt)%12 !== 0) return;
    if (s.warning >= 0) {
      const t = s.warning;
      s.board = s.board.slice(0,t)+'C'+s.board.slice(t+1);
      s.items.delete(String(t)); s.eggs.delete(String(t));
      for (const [id,p] of s.players) if (index(p.x,p.y) === t) this.eliminate(id,p);
    }
    s.warning = this.falls.shift() ?? -1;
  }
  botTurn(id, p) {
    const s = this.s;
    if (s.tick < p.stepAt+p.stepTicks) return;
    const danger = new Set();
    for (const egg of s.eggs.values()) for (const tile of path(s.board,egg)) danger.add(tile);
    danger.add(s.warning);
    const exits = directions.filter(d => {
      const [dx,dy] = VECTORS[d];return this.open(p.x+dx,p.y+dy);
    });
    const targets = [...s.players.values()].filter(other => other !== p && other.alive);
    const options = exits.map(dir => {
      const [dx,dy] = VECTORS[dir], x=p.x+dx, y=p.y+dy;
      const distance = Math.min(...targets.map(t => Math.abs(t.x-x)+Math.abs(t.y-y)));
      return { dir, score: (danger.has(index(x,y))?100:0) + distance + Math.random()*3 };
    }).sort((a,b)=>a.score-b.score);
    const nearHay = directions.some(d => {
      const [dx,dy]=VECTORS[d];return inside(p.x+dx,p.y+dy)&&s.board[index(p.x+dx,p.y+dy)]==='H';
    });
    if (exits.length && !danger.has(index(p.x,p.y)) && (nearHay ||
      targets.some(t=>Math.abs(t.x-p.x)+Math.abs(t.y-p.y)<=2))) this.lay(id,p);
    if (options.length) this.move(id,p,options[0].dir);
  }
  tick() {
    const s = this.s;
    if (s.phase === 'lobby' || s.phase === 'results') return;
    s.tick++;
    if (s.phase === 'countdown') {
      if (s.tick < s.startAt) return;
      s.phase = 'playing';
    }
    for (const [key,end] of s.blasts) if (end<=s.tick) { s.blasts.delete(key); s.blastOrigins.delete(key); }
    for (const p of s.players.values()) {
      if (p.recoverAt && s.tick >= p.recoverAt) p.recoverAt = 0;
    }
    this.suddenDeath(); this.explode();
    for (const [id,p] of s.players) {
      const frames=this.controls.get(id);
      if(frames?.queue){this.processControls(id,p,frames);continue}
      if (p.recoverAt || (!p.alive && p.bot)) continue;
      if (p.bot) { this.botTurn(id,p); continue; }
      const c = this.control(id);
      if (c.eggTile !== null) this.lay(id, p, c.eggTile);
      c.eggTile = null;
      this.move(id,p,c.held || c.tap);
      if (c.singleStep) c.held = '';
      c.tap = '';
    }
    this.finish();
  }
}
module.exports = { Simulation, DT };
