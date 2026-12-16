export const MIN_MOVES = 4;
export const MAX_MOVES = 12;

const DELTA = {
  U: [0, 1],
  D: [0, -1],
  L: [-1, 0],
  R: [1, 0],
};

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function buildRobotSteps(moves) {
  let x = 0;
  let y = 0;
  const trail = [[0, 0]];

  const steps = [
    {
      kind: "intro",
      moveIndex: -1,
      move: null,
      x: 0,
      y: 0,
      trail: [[0, 0]],
      atOrigin: true,
    },
  ];

  moves.forEach((m, idx) => {
    const [dx, dy] = DELTA[m] || [0, 0];
    x += dx;
    y += dy;
    trail.push([x, y]);
    steps.push({
      kind: idx === moves.length - 1 ? "done" : "move",
      moveIndex: idx,
      move: m,
      x,
      y,
      trail: trail.map((p) => [...p]),
      atOrigin: x === 0 && y === 0,
    });
  });

  return steps;
}

export function randomizeRobotMoves(length = 6) {
  const safeLen = Math.max(MIN_MOVES, Math.min(MAX_MOVES, length));
  const shouldReturn = Math.random() < 0.6;

  if (shouldReturn) {
    const pairs = Math.floor(safeLen / 2);
    const list = [];
    for (let i = 0; i < pairs; i += 1) {
      if (Math.random() < 0.5) list.push("U", "D");
      else list.push("L", "R");
    }
    if (list.length < safeLen) {
      // keep even length for balanced return
      return list;
    }
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = randomInt(0, i);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  const dirs = ["U", "D", "L", "R"];
  return Array.from({ length: safeLen }, () => dirs[randomInt(0, 3)]);
}
