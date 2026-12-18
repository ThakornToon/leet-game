export const MIN_DIM = 2;
export const MAX_DIM = 5;
export const DEFAULT_ROWS = 2;
export const DEFAULT_COLS = 3;

export function randomizeMatrix(rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
  const m = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(rows) || DEFAULT_ROWS));
  const n = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(cols) || DEFAULT_COLS));
  const matrix = [];
  for (let r = 0; r < m; r += 1) {
    const row = [];
    for (let c = 0; c < n; c += 1) {
      row.push(Math.floor(Math.random() * 19) - 9);
    }
    matrix.push(row);
  }
  return matrix;
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function buildTransposeSteps(matrix) {
  const m = matrix.length;
  const n = matrix[0].length;
  const transposed = Array.from({ length: n }, () => Array(m).fill(null));
  const copied = new Set();

  const steps = [
    {
      kind: "intro",
      r: -1,
      c: -1,
      value: null,
      copiedCount: 0,
      copied: new Set(copied),
      transposed: cloneGrid(transposed),
    },
  ];

  let count = 0;
  for (let r = 0; r < m; r += 1) {
    for (let c = 0; c < n; c += 1) {
      const value = matrix[r][c];
      transposed[c][r] = value;
      copied.add(`${r},${c}`);
      count += 1;
      steps.push({
        kind: "copy",
        r,
        c,
        value,
        copiedCount: count,
        copied: new Set(copied),
        transposed: cloneGrid(transposed),
      });
    }
  }

  steps.push({
    kind: "done",
    r: -1,
    c: -1,
    value: null,
    copiedCount: m * n,
    copied: new Set(copied),
    transposed: cloneGrid(transposed),
  });

  return steps;
}
