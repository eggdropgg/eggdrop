const { Schema, MapSchema, defineTypes } = require('@colyseus/schema');

const STARTING_STATS = Object.freeze({ capacity: 1, range: 1, feathers: 0 });

class Chicken extends Schema {
  constructor() {
    super();
    Object.assign(this, {
      name: '', color: '', seat: 0, bot: false, ready: false, alive: true,
      worldX: 0, worldY: 0, ack: 0, x: 0, y: 0, fromX: 0, fromY: 0, face: 'DOWN', stepAt: 0, stepTicks: 0,
      recoverAt: 0, ...STARTING_STATS
    });
  }
}
defineTypes(Chicken, {
  name: 'string', color: 'string', seat: 'uint8', bot: 'boolean', ready: 'boolean',
  worldX:'float64', worldY:'float64', ack:'uint32', alive: 'boolean', x: 'uint8', y: 'uint8', fromX: 'float32', fromY: 'float32',
  face: 'string', stepAt: 'uint32', stepTicks: 'uint8', recoverAt: 'uint32',
  capacity: 'uint16', range: 'uint16', feathers: 'uint16'
});

class Egg extends Schema {}
defineTypes(Egg, { owner: 'string', tile: 'uint8', range: 'uint16', due: 'uint32' });

class GameState extends Schema {
  constructor() {
    super();
    Object.assign(this, {
      solo: false, phase: 'lobby', code: '', host: '', private: false, round: 0, tick: 0,
      startAt: 0, endsAt: 0, warning: -1, winner: '', board: '',
      players: new MapSchema(), eggs: new MapSchema(), blasts: new MapSchema(),
      blastOrigins: new MapSchema(), items: new MapSchema()
    });
  }
}
defineTypes(GameState, {
  solo: 'boolean', phase: 'string', code: 'string', host: 'string', private: 'boolean', round: 'uint32',
  tick: 'uint32', startAt: 'uint32', endsAt: 'uint32', warning: 'int16',
  winner: 'string', board: 'string', players: { map: Chicken }, eggs: { map: Egg },
  blasts: { map: 'uint32' }, blastOrigins: { map: 'uint8' }, items: { map: 'string' }
});
module.exports = { GameState, Chicken, Egg, STARTING_STATS };
