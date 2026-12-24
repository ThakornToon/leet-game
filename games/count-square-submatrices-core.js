export function emptyDp(rows, cols) {
  return Array.from({ length: rows }, () => Array(cols).fill(0));
}

export function cloneDp(dp) {
  return dp.map((row) => row.slice());
}

export function dpValueAt(grid, dp, row, col) {
  if (grid[row][col] !== 1) return 0;
  if (row === 0 || col === 0) return 1;
  return 1 + Math.min(dp[row - 1][col], dp[row][col - 1], dp[row - 1][col - 1]);
}

export function computeDp(grid) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const dp = emptyDp(rows, cols);
  let total = 0;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const value = dpValueAt(grid, dp, row, col);
      dp[row][col] = value;
      total += value;
    }
  }

  return { dp, total, rows, cols };
}

export function breakdownBySize(dp) {
  const rows = dp.length;
  const cols = rows > 0 ? dp[0].length : 0;
  const maxSize = rows > 0 && cols > 0 ? Math.min(rows, cols) : 0;
  const bySize = Array(maxSize + 1).fill(0);
  const byDp = new Map();
  let maxDp = 0;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const value = dp[row][col];
      if (value <= 0) continue;
      maxDp = Math.max(maxDp, value);
      byDp.set(value, (byDp.get(value) ?? 0) + 1);
      for (let size = 1; size <= value; size += 1) {
        bySize[size] += 1;
      }
    }
  }

  return {
    bySize,
    byDp,
    maxDp,
    total: bySize.reduce((sum, count) => sum + count, 0),
  };
}

export function buildSteps(grid) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const ones = grid.flat().filter((value) => value === 1).length;
  const steps = [
    {
      kind: "intro",
      rows,
      cols,
      ones,
      total: 0,
      dp: emptyDp(rows, cols),
    },
  ];

  const { dp, total } = computeDp(grid);
  let running = 0;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const value = grid[row][col] === 1 ? 1 : 0;
      const top = row > 0 ? dp[row - 1][col] : 0;
      const left = col > 0 ? dp[row][col - 1] : 0;
      const topLeft = row > 0 && col > 0 ? dp[row - 1][col - 1] : 0;
      const boundary = row === 0 || col === 0;
      const cellDp = dpValueAt(grid, dp, row, col);

      running += cellDp;

      steps.push({
        kind: "cell",
        row,
        col,
        value,
        dpValue: cellDp,
        top,
        left,
        topLeft,
        boundary,
        totalBefore: running - cellDp,
        totalAfter: running,
        dp: cloneDp(dp),
      });
    }
  }

  steps.push({
    kind: "done",
    rows,
    cols,
    ones,
    total,
    dp: cloneDp(dp),
    breakdown: breakdownBySize(dp),
  });

  return steps;
}

export function countSquares(grid) {
  return computeDp(grid).total;
}

export function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function createRandomGrid(rows, cols, random = Math.random, onesProbability = 0.6) {
  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (random() < onesProbability ? 1 : 0)),
  );

  if (rows * cols > 1) {
    const first = grid[0][0];
    const allSame = grid.every((row) => row.every((value) => value === first));
    if (allSame) {
      const row = Math.floor(random() * rows);
      const col = Math.floor(random() * cols);
      grid[row][col] = first === 1 ? 0 : 1;
    }
  }

  return grid;
}