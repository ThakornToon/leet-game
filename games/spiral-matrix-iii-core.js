export const MIN_DIM = 2;
export const MAX_DIM = 5;
export const DEFAULT_ROWS = 3;
export const DEFAULT_COLS = 4;

export const SPIRAL_DIRS = [
  { dr: 0, dc: 1, arrow: "→", nameTh: "ขวา", nameEn: "East" },
  { dr: 1, dc: 0, arrow: "↓", nameTh: "ลง", nameEn: "South" },
  { dr: 0, dc: -1, arrow: "←", nameTh: "ซ้าย", nameEn: "West" },
  { dr: -1, dc: 0, arrow: "↑", nameTh: "ขึ้น", nameEn: "North" },
];

export function randomizeSpiralIII(rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
  const m = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(rows) || DEFAULT_ROWS));
  const n = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(cols) || DEFAULT_COLS));
  const rStart = Math.floor(Math.random() * m);
  const cStart = Math.floor(Math.random() * n);
  return { rows: m, cols: n, rStart, cStart };
}

export function buildSpiralIIISteps(rows, cols, rStart, cStart) {
  const total = rows * cols;
  const orderGrid = Array.from({ length: rows }, () => Array(cols).fill(null));
  const visited = [];

  let r = rStart;
  let c = cStart;
  orderGrid[r][c] = 1;
  visited.push([r, c]);

  const steps = [
    {
      kind: "intro",
      r,
      c,
      dirIdx: 0,
      order: 1,
      visited: visited.map((p) => [...p]),
      orderGrid: orderGrid.map((row) => [...row]),
    },
  ];

  let len = 1;
  let dirIdx = 0;

  while (visited.length < total) {
    for (let repeat = 0; repeat < 2 && visited.length < total; repeat += 1) {
      const { dr, dc } = SPIRAL_DIRS[dirIdx];
      for (let step = 0; step < len && visited.length < total; step += 1) {
        r += dr;
        c += dc;
        if (r >= 0 && r < rows && c >= 0 && c < cols) {
          visited.push([r, c]);
          orderGrid[r][c] = visited.length;
          steps.push({
            kind: "visit",
            r,
            c,
            dirIdx,
            order: visited.length,
            visited: visited.map((p) => [...p]),
            orderGrid: orderGrid.map((row) => [...row]),
          });
        }
      }
      dirIdx = (dirIdx + 1) % 4;
    }
    len += 1;
  }

  steps.push({
    kind: "done",
    r,
    c,
    dirIdx,
    order: visited.length,
    visited: visited.map((p) => [...p]),
    orderGrid: orderGrid.map((row) => [...row]),
  });

  return steps;
}
