export const BOARD_SIZE = 8;
export const MIN_QUEENS = 4;
export const MAX_QUEENS = 12;
export const DEFAULT_QUEENS = 7;

export const KING_DIRS = [
  { dr: -1, dc: 0, arrow: "↑" },
  { dr: -1, dc: 1, arrow: "↗" },
  { dr: 0, dc: 1, arrow: "→" },
  { dr: 1, dc: 1, arrow: "↘" },
  { dr: 1, dc: 0, arrow: "↓" },
  { dr: 1, dc: -1, arrow: "↙" },
  { dr: 0, dc: -1, arrow: "←" },
  { dr: -1, dc: -1, arrow: "↖" },
];

export function randomizeQueensAndKing(queenCount = DEFAULT_QUEENS) {
  const count = Math.max(MIN_QUEENS, Math.min(MAX_QUEENS, Number(queenCount) || DEFAULT_QUEENS));
  const kr = Math.floor(Math.random() * 6) + 1;
  const kc = Math.floor(Math.random() * 6) + 1;
  const used = new Set([`${kr},${kc}`]);
  const queens = [];

  while (queens.length < count) {
    let r;
    let c;
    if (Math.random() < 0.75) {
      const dir = KING_DIRS[Math.floor(Math.random() * KING_DIRS.length)];
      const dist = Math.floor(Math.random() * 6) + 1;
      r = kr + dir.dr * dist;
      c = kc + dir.dc * dist;
    } else {
      r = Math.floor(Math.random() * BOARD_SIZE);
      c = Math.floor(Math.random() * BOARD_SIZE);
    }
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) continue;
    const key = `${r},${c}`;
    if (used.has(key)) continue;
    used.add(key);
    queens.push([r, c]);
  }

  return { king: [kr, kc], queens };
}

export function buildQueensKingSteps(queens, king) {
  const queenSet = new Set(queens.map(([r, c]) => `${r},${c}`));
  const attackers = [];
  const attackerSet = new Set();

  const steps = [
    {
      kind: "intro",
      dirIdx: -1,
      rayCells: [],
      hit: null,
      attackers: [],
      attackerSet: new Set(),
    },
  ];

  KING_DIRS.forEach((dir, dirIdx) => {
    const rayCells = [];
    let hit = null;
    for (let d = 1; d < BOARD_SIZE; d += 1) {
      const r = king[0] + dir.dr * d;
      const c = king[1] + dir.dc * d;
      if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) break;
      const key = `${r},${c}`;
      rayCells.push(key);
      if (queenSet.has(key)) {
        hit = [r, c];
        attackers.push([r, c]);
        attackerSet.add(key);
        break;
      }
    }
    steps.push({
      kind: "ray",
      dirIdx,
      rayCells,
      hit,
      attackers: attackers.map((p) => [...p]),
      attackerSet: new Set(attackerSet),
    });
  });

  steps.push({
    kind: "done",
    dirIdx: -1,
    rayCells: [],
    hit: null,
    attackers: attackers.map((p) => [...p]),
    attackerSet: new Set(attackerSet),
  });

  return steps;
}
