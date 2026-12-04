const WIDTH = 13, HEIGHT = 9;
const SPAWNS = [[0, 0], [12, 8], [12, 0], [0, 8]];
const VECTORS = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
const index = (x, y) => y * WIDTH + x;
const inside = (x, y) => x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;

function createGarden() {
  return Array.from({ length: WIDTH * HEIGHT }, (_, i) => {
    const x = i % WIDTH, y = Math.floor(i / WIDTH);
    if (x % 2 && y % 2) return '#';
    if (SPAWNS.some(([sx, sy]) => Math.abs(x - sx) + Math.abs(y - sy) < 3)) return '.';
    return Math.random() < 0.48 ? 'H' : '.';
  }).join('');
}
function fallingOrder() {
  const cells = Array.from({ length: WIDTH * HEIGHT }, (_, i) => i);
  return cells.sort((a, b) => {
    function layer(i) {
      const x = i % WIDTH, y = Math.floor(i / WIDTH);
      return Math.min(x, WIDTH - 1 - x, y, HEIGHT - 1 - y);
    }
    return layer(a) - layer(b) || a - b;
  });
}
module.exports = { WIDTH, HEIGHT, SPAWNS, VECTORS, index, inside, createGarden, fallingOrder };
