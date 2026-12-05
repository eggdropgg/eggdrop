// Shared by the Canvas preview and authoritative simulation. Units are board tiles.
const EggWalk = (() => {
  const vector = {UP:[0,-1], DOWN:[0,1], LEFT:[-1,0], RIGHT:[1,0]};
  const speed = p => 4 * (1 + .05 * (p.feathers + p.range - 1));
  function advance(x, y, direction, distance, open) {
    if (!direction || !distance) return [x,y];
    const [dx,dy] = vector[direction];
    const horizontal = dx !== 0;
    const cross = horizontal ? y : x;
    const offset = Math.round(cross) - cross;
    if (offset !== 0) {
      // Commit a perpendicular turn in the current tile. A blocked turn
      // leaves the chicken exactly where the previous direction stopped.
      if (!open(Math.round(x)+dx, Math.round(y)+dy)) return [x,y];
      if (horizontal) y = Math.round(y);
      else x = Math.round(x);
    }
    if (distance <= 0) return [x,y];

    // Check the next center BEFORE passing the current one. Checking only
    // the rounded cell can overshoot a junction on a long frame.
    const along = horizontal ? x : y;
    const sign = dx || dy;
    const ahead = sign > 0 ? Math.floor(along) + 1 : Math.ceil(along) - 1;
    const tx = horizontal ? ahead : x;
    const ty = horizontal ? y : ahead;
    if (ahead !== Math.round(along) && !open(tx,ty)) return [x,y];
    const toNext = Math.abs(ahead - along);
    if (distance >= toNext) {
      x = tx; y = ty; distance -= toNext;
      if (!open(x+dx,y+dy)) return [x,y];
    }
    return [x+dx*distance,y+dy*distance];
  }
  return {advance,speed,vector};
})();
if (typeof module !== 'undefined' && module.exports) module.exports=EggWalk;
else globalThis.EggWalk=EggWalk;
