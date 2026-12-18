export const MIN_DIM = 2;
export const MAX_DIM = 5;
export const DEFAULT_ROWS = 3;
export const DEFAULT_COLS = 3;

export function randomizeShiftGrid(rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
  const m = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(rows) || DEFAULT_ROWS));
  const n = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(cols) || DEFAULT_COLS));
  const total = m * n;
  const grid = [];
  let val = 1;
  for (let r = 0; r < m; r += 1) {
    const row = [];
    for (let c = 0; c < n; c += 1) {
      row.push(val);
      val += 1;
    }
    grid.push(row);
  }
  const k = Math.floor(Math.random() * Math.min(6, total)) + 1;
  return { grid, k };
}

function shiftOnce(grid) {
  const m = grid.length;
  const n = grid[0].length;
  const flat = grid.flat();
  const last = flat.pop();
  flat.unshift(last);
  const next = [];
  for (let r = 0; r < m; r += 1) {
    next.push(flat.slice(r * n, (r + 1) * n));
  }
  return next;
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function buildShiftGridSteps(initialGrid, k) {
  const m = initialGrid.length;
  const n = initialGrid[0].length;
  let current = cloneGrid(initialGrid);

  const steps = [
    {
      kind: "intro",
      shift: 0,
      wrappedVal: null,
      grid: cloneGrid(current),
      flat: current.flat(),
    },
  ];

  for (let s = 1; s <= k; s += 1) {
    const wrappedVal = current[m - 1][n - 1];
    current = shiftOnce(current);
    steps.push({
      kind: "shift",
      shift: s,
      wrappedVal,
      grid: cloneGrid(current),
      flat: current.flat(),
    });
  }

  steps.push({
    kind: "done",
    shift: k,
    wrappedVal: null,
    grid: cloneGrid(current),
    flat: current.flat(),
  });

  return steps;
}
