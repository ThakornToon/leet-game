export const MOD = 1_000_000_007;
export const MIN_ROWS = 1;
export const MAX_ROWS = 6;
export const MIN_COLS = 1;
export const MAX_COLS = 6;
export const MIN_MOVES = 1;
export const MAX_MOVES = 8;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function createGrid(rows, cols, fill = 0) {
  return Array.from({ length: rows }, () => Array(cols).fill(fill));
}

export function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function buildSteps({ rows, cols, maxMove, startRow, startCol }) {
  let dp = createGrid(rows, cols, 0);
  dp[startRow][startCol] = 1;
  let totalOut = 0;

  const steps = [
    {
      kind: "intro",
      move: 0,
      maxMove,
      rows,
      cols,
      startRow,
      startCol,
      prevDp: null,
      dp: cloneGrid(dp),
      edgeOut: { top: 0, bottom: 0, left: 0, right: 0 },
      moveOut: 0,
      totalOut: 0,
    },
  ];

  for (let move = 1; move <= maxMove; move += 1) {
    const next = createGrid(rows, cols, 0);
    const edgeOut = { top: 0, bottom: 0, left: 0, right: 0 };
    let moveOut = 0;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const ways = dp[r][c];
        if (!ways) continue;

        if (r - 1 < 0) {
          edgeOut.top = (edgeOut.top + ways) % MOD;
          moveOut = (moveOut + ways) % MOD;
        } else {
          next[r - 1][c] = (next[r - 1][c] + ways) % MOD;
        }

        if (r + 1 >= rows) {
          edgeOut.bottom = (edgeOut.bottom + ways) % MOD;
          moveOut = (moveOut + ways) % MOD;
        } else {
          next[r + 1][c] = (next[r + 1][c] + ways) % MOD;
        }

        if (c - 1 < 0) {
          edgeOut.left = (edgeOut.left + ways) % MOD;
          moveOut = (moveOut + ways) % MOD;
        } else {
          next[r][c - 1] = (next[r][c - 1] + ways) % MOD;
        }

        if (c + 1 >= cols) {
          edgeOut.right = (edgeOut.right + ways) % MOD;
          moveOut = (moveOut + ways) % MOD;
        } else {
          next[r][c + 1] = (next[r][c + 1] + ways) % MOD;
        }
      }
    }

    totalOut = (totalOut + moveOut) % MOD;
    steps.push({
      kind: move === maxMove ? "done" : "move",
      move,
      maxMove,
      rows,
      cols,
      startRow,
      startCol,
      prevDp: cloneGrid(dp),
      dp: cloneGrid(next),
      edgeOut,
      moveOut,
      totalOut,
    });
    dp = next;
  }

  return steps;
}

export function randomizeParams({
  rows = randomInt(2, 5),
  cols = randomInt(2, 5),
  maxMove = randomInt(2, 6),
} = {}) {
  const safeRows = Math.max(MIN_ROWS, Math.min(MAX_ROWS, rows));
  const safeCols = Math.max(MIN_COLS, Math.min(MAX_COLS, cols));
  const safeMoves = Math.max(MIN_MOVES, Math.min(MAX_MOVES, maxMove));
  const startRow = randomInt(0, safeRows - 1);
  const startCol = randomInt(0, safeCols - 1);
  return {
    rows: safeRows,
    cols: safeCols,
    maxMove: safeMoves,
    startRow,
    startCol,
  };
}
