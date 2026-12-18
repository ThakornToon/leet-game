export const MIN_DIM = 2;
export const MAX_DIM = 5;
export const DEFAULT_ROWS = 2;
export const DEFAULT_COLS = 3;

export function randomizeOddCells(rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
  const m = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(rows) || DEFAULT_ROWS));
  const n = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(cols) || DEFAULT_COLS));
  const opCount = Math.floor(Math.random() * 3) + 2;
  const indices = [];
  for (let i = 0; i < opCount; i += 1) {
    indices.push([Math.floor(Math.random() * m), Math.floor(Math.random() * n)]);
  }
  return { m, n, indices };
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

function countOdds(grid) {
  let odd = 0;
  for (const row of grid) {
    for (const v of row) {
      if (v % 2 === 1) odd += 1;
    }
  }
  return odd;
}

export function buildOddCellsSteps(m, n, indices) {
  const grid = Array.from({ length: m }, () => Array(n).fill(0));
  const steps = [
    {
      kind: "intro",
      opIndex: -1,
      ri: -1,
      ci: -1,
      oddCount: 0,
      grid: cloneGrid(grid),
    },
  ];

  indices.forEach(([ri, ci], opIndex) => {
    for (let c = 0; c < n; c += 1) grid[ri][c] += 1;
    for (let r = 0; r < m; r += 1) grid[r][ci] += 1;
    steps.push({
      kind: "op",
      opIndex,
      ri,
      ci,
      oddCount: countOdds(grid),
      grid: cloneGrid(grid),
    });
  });

  steps.push({
    kind: "done",
    opIndex: indices.length - 1,
    ri: -1,
    ci: -1,
    oddCount: countOdds(grid),
    grid: cloneGrid(grid),
  });

  return steps;
}
