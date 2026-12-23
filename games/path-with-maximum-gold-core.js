/**
 * Core logic and step-by-step DFS backtracking generator for
 * LeetCode #1219: Path with Maximum Gold.
 */

export const DIRECTIONS = [
  { dr: 0, dc: 1, arrow: "→", th: "ขวา", en: "right" },
  { dr: 1, dc: 0, arrow: "↓", th: "ลง", en: "down" },
  { dr: 0, dc: -1, arrow: "←", th: "ซ้าย", en: "left" },
  { dr: -1, dc: 0, arrow: "↑", th: "ขึ้น", en: "up" },
];

const PRUNE_DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export const DEFAULT_GRID = [
  [0, 6, 0],
  [5, 8, 7],
  [0, 9, 0],
];

export const EXAMPLE_GRIDS = [
  {
    id: "example-1",
    rows: 3,
    cols: 3,
    grid: [
      [0, 6, 0],
      [5, 8, 7],
      [0, 9, 0],
    ],
  },
  {
    id: "example-2",
    rows: 4,
    cols: 3,
    grid: [
      [1, 0, 7],
      [2, 0, 6],
      [3, 4, 5],
      [0, 3, 0],
    ],
  },
];

export const MIN_DIM = 2;
export const MAX_DIM = 15;
export const DEFAULT_MAX_ROWS = 5;
export const DEFAULT_MAX_COLS = 5;
export const MIN_MAX_GOLD = 1;
export const MAX_GOLD_CAP = 100;
export const DEFAULT_MAX_GOLD = 9;
export const MAX_RANDOM_GOLD_CELLS = 7;

export function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

export function cellKey(row, col) {
  return `${row},${col}`;
}

export function listGoldCells(grid) {
  const cells = [];
  for (let row = 0; row < grid.length; row += 1) {
    for (let col = 0; col < (grid[row]?.length || 0); col += 1) {
      if (grid[row][col] > 0) {
        cells.push([row, col]);
      }
    }
  }
  return cells;
}

function randomInt(min, max, rng) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Create a randomized grid suited for clear step-by-step DFS walkthroughs.
 * Keeps the number of gold cells bounded so the visualization stays fast and
 * readable, while ensuring at least two adjacent gold cells when possible.
 */
export function createRandomGoldGrid(
  rows = 3,
  cols = 3,
  maxGold = DEFAULT_MAX_GOLD,
  rng = Math.random,
) {
  const safeRows = Math.max(MIN_DIM, Math.min(MAX_DIM, Math.floor(rows)));
  const safeCols = Math.max(MIN_DIM, Math.min(MAX_DIM, Math.floor(cols)));
  const safeMaxGold = Math.max(MIN_MAX_GOLD, Math.min(MAX_GOLD_CAP, Math.floor(maxGold)));
  const totalCells = safeRows * safeCols;
  const targetMin = Math.min(totalCells, 4);
  const targetMax = Math.min(totalCells, MAX_RANDOM_GOLD_CELLS);
  const goldCount = randomInt(targetMin, targetMax, rng);

  const grid = Array.from({ length: safeRows }, () => Array(safeCols).fill(0));
  const chosen = new Set();

  // Grow a connected cluster for most cells so DFS demonstrates real branching.
  const seedRow = randomInt(0, safeRows - 1, rng);
  const seedCol = randomInt(0, safeCols - 1, rng);
  const frontier = [[seedRow, seedCol]];
  chosen.add(cellKey(seedRow, seedCol));
  grid[seedRow][seedCol] = randomInt(1, safeMaxGold, rng);

  while (chosen.size < goldCount && frontier.length > 0) {
    const pickIdx = randomInt(0, frontier.length - 1, rng);
    const [r, c] = frontier[pickIdx];
    const neighbors = DIRECTIONS
      .map(({ dr, dc }) => [r + dr, c + dc])
      .filter(
        ([nr, nc]) =>
          nr >= 0 &&
          nr < safeRows &&
          nc >= 0 &&
          nc < safeCols &&
          !chosen.has(cellKey(nr, nc)),
      );

    if (neighbors.length === 0) {
      frontier.splice(pickIdx, 1);
      continue;
    }

    const [nr, nc] = neighbors[randomInt(0, neighbors.length - 1, rng)];
    chosen.add(cellKey(nr, nc));
    grid[nr][nc] = randomInt(1, safeMaxGold, rng);
    frontier.push([nr, nc]);
  }

  // Fallback if cluster got isolated before reaching target count.
  if (chosen.size < goldCount) {
    const remaining = [];
    for (let r = 0; r < safeRows; r += 1) {
      for (let c = 0; c < safeCols; c += 1) {
        if (!chosen.has(cellKey(r, c))) remaining.push([r, c]);
      }
    }
    while (chosen.size < goldCount && remaining.length > 0) {
      const idx = randomInt(0, remaining.length - 1, rng);
      const [r, c] = remaining.splice(idx, 1)[0];
      chosen.add(cellKey(r, c));
      grid[r][c] = randomInt(1, safeMaxGold, rng);
    }
  }

  return grid;
}

/**
 * Pick random dimensions between MIN_DIM and the provided ceilings (maxRows, maxCols),
 * then generate a gold grid whose values are between 1 and maxGold.
 */
export function createRandomGoldGridInBounds(
  maxRows = DEFAULT_MAX_ROWS,
  maxCols = DEFAULT_MAX_COLS,
  maxGold = DEFAULT_MAX_GOLD,
  rng = Math.random,
) {
  const safeMaxRows = Math.max(MIN_DIM, Math.min(MAX_DIM, Math.floor(maxRows)));
  const safeMaxCols = Math.max(MIN_DIM, Math.min(MAX_DIM, Math.floor(maxCols)));
  const safeMaxGold = Math.max(MIN_MAX_GOLD, Math.min(MAX_GOLD_CAP, Math.floor(maxGold)));
  const rows = randomInt(MIN_DIM, safeMaxRows, rng);
  const cols = randomInt(MIN_DIM, safeMaxCols, rng);
  return createRandomGoldGrid(rows, cols, safeMaxGold, rng);
}

/**
 * Exact maximum-gold simple path using DFS with an admissible upper bound.
 * Exported for unit tests and fast optimal-path checks.
 */
export function findMaximumPath(grid) {
  const rows = grid.length;
  const cols = rows ? grid[0].length : 0;
  const totalGold = grid.flat().reduce((sum, value) => sum + value, 0);
  let bestTotal = 0;
  let bestPath = [];
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const path = [];

  const isPlayable = (row, col) =>
    row >= 0 && row < rows && col >= 0 && col < cols && grid[row][col] > 0;

  function explore(row, col, total, visitedGold) {
    if (total > bestTotal) {
      bestTotal = total;
      bestPath = [...path];
    }

    if (total + (totalGold - visitedGold) <= bestTotal) return;

    const candidates = [];
    for (const [dr, dc] of PRUNE_DIRECTIONS) {
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (isPlayable(nextRow, nextCol) && !visited[nextRow][nextCol]) {
        candidates.push([nextRow, nextCol]);
      }
    }
    candidates.sort(
      (a, b) =>
        grid[b[0]][b[1]] - grid[a[0]][a[1]] ||
        a[0] - b[0] ||
        a[1] - b[1],
    );

    for (const [nextRow, nextCol] of candidates) {
      visited[nextRow][nextCol] = true;
      path.push([nextRow, nextCol]);
      explore(
        nextRow,
        nextCol,
        total + grid[nextRow][nextCol],
        visitedGold + grid[nextRow][nextCol],
      );
      path.pop();
      visited[nextRow][nextCol] = false;
    }
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!isPlayable(row, col)) continue;
      visited[row][col] = true;
      path.push([row, col]);
      explore(row, col, grid[row][col], grid[row][col]);
      path.pop();
      visited[row][col] = false;
    }
  }

  return { total: bestTotal, path: bestPath };
}

/**
 * Inspect all 4 cardinal neighbors around (row, col) for UI explanation.
 */
function inspectNeighbors(grid, visited, row, col, triedSet, activeDirIndex = -1) {
  const rows = grid.length;
  const cols = rows ? grid[0].length : 0;
  return DIRECTIONS.map((dir, index) => {
    const nr = row + dir.dr;
    const nc = col + dir.dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
      return { ...dir, nr, nc, gold: 0, state: "out" };
    }
    const gold = grid[nr][nc];
    if (gold <= 0) {
      return { ...dir, nr, nc, gold: 0, state: "empty" };
    }
    if (visited[nr][nc]) {
      return { ...dir, nr, nc, gold, state: "visited" };
    }
    if (index === activeDirIndex) {
      return { ...dir, nr, nc, gold, state: "trying" };
    }
    if (triedSet.has(index)) {
      return { ...dir, nr, nc, gold, state: "done" };
    }
    return { ...dir, nr, nc, gold, state: "queued" };
  });
}

function snapshotStartResults(startResults) {
  return startResults.map((entry) => ({
    row: entry.row,
    col: entry.col,
    gold: entry.gold,
    status: entry.status,
    best: entry.best,
    path: entry.path.map(([r, c]) => [r, c]),
  }));
}

/**
 * Build a complete sequence of DFS backtracking steps for Path with Maximum Gold.
 * Each step is an immutable snapshot so stepping backward and forward is instant.
 */
export function buildWalkthrough(grid, { maxSteps = 450 } = {}) {
  const rows = grid.length;
  const cols = rows ? grid[0].length : 0;
  const goldCells = listGoldCells(grid);
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const path = [];
  const startResults = goldCells.map(([row, col]) => ({
    row,
    col,
    gold: grid[row][col],
    status: "pending",
    best: 0,
    path: [],
  }));

  let bestTotal = 0;
  let bestPath = [];
  let truncated = false;
  const steps = [];
  const startStepIndices = new Map();

  const pushStep = (step) => {
    steps.push({
      index: steps.length,
      totalStarts: goldCells.length,
      path: path.map(([r, c]) => [r, c]),
      bestTotal,
      bestPath: bestPath.map(([r, c]) => [r, c]),
      startResults: snapshotStartResults(startResults),
      ...step,
    });
  };

  pushStep({
    kind: "intro",
    startIndex: -1,
    current: null,
    from: null,
    direction: null,
    currentSum: 0,
    prevSum: 0,
    goldDelta: 0,
    neighbors: [],
    backtrackCell: null,
    restoredGold: 0,
    isNewBest: false,
  });

  function dfs(row, col, prevSum, startIdx, from, dir, depth, parentTriedDirs, dirFromParent) {
    if (steps.length >= maxSteps - 2) {
      truncated = true;
      return;
    }

    const goldValue = grid[row][col];
    const currentSum = prevSum + goldValue;
    visited[row][col] = true;
    path.push([row, col]);

    const triedDirs = new Set();
    const isStart = depth === 1;

    if (isStart) {
      startStepIndices.set(cellKey(row, col), steps.length);
    }

    const nextDirs = [];
    for (let i = 0; i < DIRECTIONS.length; i += 1) {
      const nr = row + DIRECTIONS[i].dr;
      const nc = col + DIRECTIONS[i].dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] > 0 && !visited[nr][nc]) {
        nextDirs.push(i);
      }
    }

    const firstDir = nextDirs.length > 0 ? nextDirs[0] : -1;
    const isNewStartBest = currentSum > startResults[startIdx].best;
    if (isNewStartBest) {
      startResults[startIdx].best = currentSum;
      startResults[startIdx].path = path.map(([r, c]) => [r, c]);
    }

    const beatGlobal = currentSum > bestTotal;
    if (beatGlobal) {
      bestTotal = currentSum;
      bestPath = path.map(([r, c]) => [r, c]);
    }

    pushStep({
      kind: isStart ? "start" : "visit",
      startIndex: startIdx,
      current: [row, col],
      from,
      direction: dir,
      currentSum,
      prevSum,
      goldDelta: goldValue,
      neighbors: inspectNeighbors(grid, visited, row, col, triedDirs, firstDir),
      backtrackCell: null,
      restoredGold: 0,
      isNewBest: beatGlobal,
    });

    for (let d = 0; d < DIRECTIONS.length; d += 1) {
      if (truncated) break;
      const direction = DIRECTIONS[d];
      const nr = row + direction.dr;
      const nc = col + direction.dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (grid[nr][nc] <= 0 || visited[nr][nc]) continue;

      dfs(nr, nc, currentSum, startIdx, [row, col], direction, depth + 1, triedDirs, d);
      triedDirs.add(d);
    }

    // Backtrack: remove this cell from the path and restore its gold value.
    path.pop();
    visited[row][col] = false;

    const parent = path.length > 0 ? path[path.length - 1] : null;
    if (parent && parentTriedDirs && dirFromParent >= 0) {
      parentTriedDirs.add(dirFromParent);
    }

    if (!truncated && steps.length < maxSteps - 1) {
      let nextParentDir = -1;
      if (parent && parentTriedDirs) {
        for (let d = dirFromParent + 1; d < DIRECTIONS.length; d += 1) {
          const nr = parent[0] + DIRECTIONS[d].dr;
          const nc = parent[1] + DIRECTIONS[d].dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] > 0 && !visited[nr][nc]) {
            nextParentDir = d;
            break;
          }
        }
      }

      const remainingDirs = inspectNeighbors(
        grid,
        visited,
        parent ? parent[0] : row,
        parent ? parent[1] : col,
        parent && parentTriedDirs ? parentTriedDirs : triedDirs,
        nextParentDir,
      );

      pushStep({
        kind: "backtrack",
        startIndex: startIdx,
        current: parent,
        from: null,
        direction: null,
        currentSum: prevSum,
        prevSum: currentSum,
        goldDelta: -goldValue,
        neighbors: parent ? remainingDirs : [],
        backtrackCell: [row, col],
        restoredGold: goldValue,
        isNewBest: false,
      });
    } else if (steps.length >= maxSteps - 1) {
      truncated = true;
    }
  }

  for (let i = 0; i < goldCells.length; i += 1) {
    if (truncated) break;
    const [row, col] = goldCells[i];
    startResults[i].status = "active";
    dfs(row, col, 0, i, null, null, 1, null, -1);
    startResults[i].status = "done";
  }

  // If truncated, ensure final summary reflects the true exact optimal answer.
  if (truncated) {
    const exact = findMaximumPath(grid);
    bestTotal = exact.total;
    bestPath = exact.path;
  }

  pushStep({
    kind: "done",
    startIndex: goldCells.length - 1,
    current: bestPath.length > 0 ? bestPath[bestPath.length - 1] : null,
    from: null,
    direction: null,
    currentSum: bestTotal,
    prevSum: bestTotal,
    goldDelta: 0,
    neighbors: [],
    backtrackCell: null,
    restoredGold: 0,
    isNewBest: false,
  });

  return {
    grid: cloneGrid(grid),
    rows,
    cols,
    goldCells,
    steps,
    bestTotal,
    bestPath,
    truncated,
    startStepIndices,
  };
}
