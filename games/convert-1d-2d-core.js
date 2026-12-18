export const MIN_DIM = 2;
export const MAX_DIM = 5;
export const DEFAULT_ROWS = 2;
export const DEFAULT_COLS = 3;

export function randomize1DTo2D(rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
  const m = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(rows) || DEFAULT_ROWS));
  const n = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(cols) || DEFAULT_COLS));
  const original = Array.from({ length: m * n }, () => Math.floor(Math.random() * 19) + 1);
  return { original, m, n };
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function build1DTo2DSteps(original, m, n) {
  if (original.length !== m * n) {
    return [
      {
        kind: "invalid",
        idx: -1,
        r: -1,
        c: -1,
        val: null,
        grid: [],
      },
    ];
  }

  const grid = Array.from({ length: m }, () => Array(n).fill(null));
  const steps = [
    {
      kind: "intro",
      idx: -1,
      r: -1,
      c: -1,
      val: null,
      grid: cloneGrid(grid),
    },
  ];

  for (let i = 0; i < original.length; i += 1) {
    const r = Math.floor(i / n);
    const c = i % n;
    const val = original[i];
    grid[r][c] = val;
    steps.push({
      kind: "place",
      idx: i,
      r,
      c,
      val,
      grid: cloneGrid(grid),
    });
  }

  steps.push({
    kind: "done",
    idx: original.length - 1,
    r: -1,
    c: -1,
    val: null,
    grid: cloneGrid(grid),
  });

  return steps;
}
