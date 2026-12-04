const { Room, ServerError, updateLobby } = require('@colyseus/core');
const { randomInt, randomUUID } = require('node:crypto');
const { GameState, Chicken } = require('../game/GameState');
const { Simulation, DT } = require('../game/simulation');
const { VECTORS } = require('../game/strawberryGarden');

const COLORS = ['White','Black','Gold','Brown'];
const codes = new Set();
function reserveCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({length: 6}, () => alphabet[randomInt(alphabet.length)]).join('');
  } while (codes.has(code));
  codes.add(code);
  return code;
}
const clean = (value, max) => typeof value === 'string'
  ? [...value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()].slice(0,max).join('') : '';
function randomName() {
  const bases = ['weepforsheep','toastymochi','peckishpeach','sleepywaffle'];
  return bases[randomInt(bases.length)]+'#'+randomInt(1000,10000);
}

class EggDropRoom extends Room {
  async onCreate(options) {
    this.roomId = reserveCode();
    this.maxClients = 4;
    this.setState(new GameState());
    this.state.code = this.roomId;
    this.state.private = options.private === true;
    await this.setPrivate(true); // Publish after the first player supplies the host name.
    this.sim = new Simulation(this.state);
    this.history = [];
    this.rates = new Map();
    this.logId = 0;
    this.setPatchRate(DT);
    let accumulated = 0;
    this.setSimulationInterval(elapsed => {
      accumulated += Math.min(elapsed,250);
      while (accumulated >= DT) {
        accumulated -= DT;
        this.sim.tick();
      }
    },DT);
    this.bindMessages();
  }
  bindMessages() {
    this.onMessage('*',(client,type,data) => {
      const s=this.state, id=client.sessionId, p=s.players.get(id);
      if (!p || !this.allow(id,'messages',100,1000)) return;
      const error = message => client.send('notice',message);
      if (type === 'input') {
        if (!data || typeof data.pressed !== 'boolean' ||
            !(Object.hasOwn(VECTORS,data.action) || data.action === 'DROP_EGG')) return;
        this.sim.input(id,data.action,data.pressed);
        return;
      }
      if (type === 'chat') {
        const text=clean(data,240);
        if (text && this.allow(id,'chat',6,5000)) this.log('chat',text,id,p.name);
        return;
      }
      if (type === 'name') {
        const name=clean(data,24);
        if (!name) return error('Enter a display name.');
        p.name=name;
        if (id===s.host) this.publish();
        return;
      }
      if (type==='replay' && id===s.host && s.phase==='results') {
        s.phase='lobby';
        for (const player of s.players.values()) player.ready=player.bot;
        this.publish();
        return;
      }
      if (s.phase !== 'lobby') return error('This control is available in the waiting room.');
      if (type === 'color') {
        if (!COLORS.includes(data) || [...s.players].some(([key,v])=>key!==id&&v.color===data))
          return error('Choose an available chicken color.');
        p.color=data;
        return;
      }
      if (type==='ready' && id!==s.host && typeof data==='boolean') {
        p.ready=data;
        return;
      }
      if (id!==s.host) return error('Only the host can do that.');
      switch(type) {
        case 'private':
          if (typeof data!=='boolean') return;
          s.private=data; this.publish(); break;
        case 'kick': {
          const target=this.clients.find(c=>c.sessionId===data);
          if (!target || target===client) return error('Select another human player.');
          target.send('notice','The host removed you from the room.');
          target.leave(4003); break;
        }
        case 'addBot': {
          if (s.players.size>=4) return error('All four spots are occupied.');
          const bot=this.makePlayer({},true);
          const botId='bot-'+randomUUID();
          s.players.set(botId,bot);
          this.log('system','Joined the game',botId,bot.name);
          this.publish(); break;
        }
        case 'removeBot': {
          const bot=s.players.get(data);
          if (!bot?.bot) return error('Select a bot.');
          s.players.delete(data); this.log('system','Left the game',data,bot.name);
          this.publish(); break;
        }
        case 'start':
          if (s.players.size<2) return error('At least two chickens are needed.');
          if ([...s.players].some(([key,v])=>key!==id&&!v.bot&&!v.ready))
            return error('Every guest must be ready.');
          this.sim.reset(); this.log('system','Round '+s.round+' is starting.');
          this.publish(); break;
      }
    });
  }
  allow(id,key,max,period) {
    if (!this.rates.has(id)) this.rates.set(id,new Map());
    const buckets=this.rates.get(id), now=Date.now();
    let bucket=buckets.get(key);
    if (!bucket || now>=bucket.until) { bucket={until:now+period,count:0}; buckets.set(key,bucket); }
    return ++bucket.count<=max;
  }
  makePlayer(options,bot=false) {
    const used=[...this.state.players.values()];
    const seat=[0,1,2,3].find(i=>!used.some(p=>p.seat===i));
    const colors=COLORS.filter(color=>!used.some(p=>p.color===color));
    const name=bot?'Player '+(seat+1)+' Bot':clean(options.name,24)||randomName();
    return Object.assign(new Chicken(),{seat,name,bot,ready:bot,
      color:colors.includes(options.color)?options.color:colors[0]});
  }
  async onJoin(client,options) {
    const s=this.state;
    if (s.phase!=='lobby' || s.players.size>=4) throw new ServerError(4211,'Room unavailable.');
    const first=!s.host, p=this.makePlayer(options);
    s.players.set(client.sessionId,p);
    if (first) s.host=client.sessionId;
    client.send('history',this.history.slice());
    this.log('system',first?'Created a room':'Joined the game',client.sessionId,p.name);
    await this.publish();
  }
  log(kind,text,sender='',name='') {
    const entry={id:++this.logId,kind,sender,name,text,time:Date.now()};
    this.history.push(entry);
    if (this.history.length>60) this.history.shift();
    this.broadcast('log',entry);
  }
  async publish() {
    // Metadata is the entire public summary. Never store chat or the roster in it.
    const s=this.state;
    const hide=s.private || s.phase!=='lobby' || !s.host;
    if (hide) await this.setPrivate(true);
    await this.setMetadata({hostName:s.players.get(s.host)?.name||'',playerCount:s.players.size,capacity:4});
    if (!s.private && s.phase==='lobby' && s.host) await this.setPrivate(false);
    updateLobby(this);
  }
  async onLeave(client) {
    const s=this.state, id=client.sessionId, p=s.players.get(id);
    if (!p) return;
    s.players.delete(id);this.rates.delete(id);this.sim.controls.delete(id);
    this.log('system','Left the game',id,p.name);
    if (s.host===id) {
      s.host=[...s.players].find(([,v])=>!v.bot)?.[0]||'';
      if (s.host) this.log('system','Is now the host',s.host,s.players.get(s.host).name);
    }
    this.sim.finish();
    await this.publish();
  }
  onDispose() { codes.delete(this.roomId); }
}
module.exports = { EggDropRoom };
