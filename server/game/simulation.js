const { Egg } = require('./GameState');
const { WIDTH, SPAWNS, VECTORS, inside, index, createGarden, fallingOrder } = require('./strawberryGarden');
const HZ = 20, DT = 1000 / HZ;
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
    s.round++; s.tick = 0; s.startAt = 3 * HZ; s.endsAt = s.startAt + 120 * HZ;
    s.phase = 'countdown'; s.board = createGarden(); s.warning = -1; s.winner = '';
    this.falls = fallingOrder();
    s.eggs.clear(); s.blasts.clear(); s.blastOrigins.clear(); s.items.clear();
    for (const p of s.players.values()) {
      const [x, y] = SPAWNS[p.seat];
      Object.assign(p, { x, y, fromX: x, fromY: y, stepAt: 0, stepTicks: 0, face: 'DOWN',
        ghostAt: 0, alive: true, capacity: 1, range: 1, feathers: 0 });
    }
  }
  control(id) {
    if (!this.controls.has(id)) this.controls.set(id, { held: '', tap: '', egg: false });
    return this.controls.get(id);
  }
  input(id, action, pressed) {
    const s = this.s, p = s.players.get(id);
    if (!active(s.phase) || !p || p.bot || (!p.alive && s.tick < p.ghostAt)) return;
    const c = this.control(id);
    if (action === 'DROP_EGG') {
      if (pressed && p.alive) c.egg = true;
    } else if (Object.hasOwn(VECTORS, action)) {
      if (pressed && c.held !== action) {
        c.held = action;
        c.tap = s.tick >= p.stepAt + p.stepTicks ? action : '';
      } else if (!pressed && c.held === action) c.held = '';
    }
  }
  eliminate(id, p) {
    if (!p.alive) return;
    p.alive = false; p.ghostAt = this.s.tick + 3 * HZ;
    p.fromX = p.x; p.fromY = p.y; p.stepTicks = 0;
    this.controls.delete(id);
  }
  finish() {
    if (!active(this.s.phase) && this.s.phase !== 'countdown') return;
    const alive = [...this.s.players].filter(([, p]) => p.alive);
    if (alive.length > 1) return;
    this.s.winner = alive[0]?.[0] || '';
    this.s.phase = 'results'; this.controls.clear();
  }
  open(x, y, ghost = false) {
    return inside(x, y) && (ghost || (this.s.board[index(x,y)] === '.' &&
      !this.s.eggs.has(String(index(x,y)))));
  }
  move(id, p, dir) {
    const s = this.s;
    if (!dir || s.tick < p.stepAt + p.stepTicks) return;
    p.face = dir;
    const [dx, dy] = VECTORS[dir], x = p.x + dx, y = p.y + dy, key = String(index(x,y));
    if (!this.open(x,y,!p.alive)) return;
    p.fromX = p.x; p.fromY = p.y; p.x = x; p.y = y; p.stepAt = s.tick;
    p.stepTicks = Math.max(1, Math.round(HZ / (3.75 * (1 + 0.10*p.feathers) * (1 + 0.05*(p.range-1)))));
    if (!p.alive) return;
    if (s.blasts.has(key)) return this.eliminate(id,p);
    const item = s.items.get(key);
    if (item === 'feather') p.feathers++;
    if (item === 'egg') p.capacity++;
    if (item === 'corn') p.range++;
    if (item) s.items.delete(key);
  }
  lay(id, p) {
    const s = this.s, tile = index(p.x,p.y), key = String(tile);
    if (!p.alive || s.eggs.has(key)) return;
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
    const board = [...s.board];
    for (const tile of hit) {
      const key = String(tile);
      s.blasts.set(key,s.tick+8); s.items.delete(key);
      if (board[tile] !== 'H') continue;
      board[tile] = '.';
      if (Math.random() < 0.64) s.items.set(key,['feather','egg','corn'][Math.floor(Math.random()*3)]);
    }
    s.board = board.join('');
    for (const [id,p] of s.players) if (hit.has(index(p.x,p.y))) this.eliminate(id,p);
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
    const danger = new Set([...s.blasts.keys()].map(Number));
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
    this.suddenDeath(); this.explode();
    for (const [id,p] of s.players) {
      if (!p.alive && (p.bot || s.tick<p.ghostAt)) continue;
      if (p.bot) { this.botTurn(id,p); continue; }
      const c = this.control(id);
      if (c.egg) this.lay(id,p);
      c.egg=false;
      this.move(id,p,c.held || c.tap);
      c.tap='';
    }
    this.finish();
  }
}
module.exports = { Simulation, DT };
