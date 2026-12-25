// Check if There Is a Valid Path in a Grid (#1391)
// BFS over cells. A move is legal only when both street tiles open toward each other.
// Every snapshot is one UI step.

export const LIMITS = Object.freeze({
  minRows: 1,
  maxRows: 4,
  minCols: 1,
  maxCols: 5,
});

export const DIRECTIONS = Object.freeze([[-1, 0], [0, 1], [1, 0], [0, -1]]);

export const STREET_DIRS = Object.freeze({
  1: Object.freeze([[0, -1], [0, 1]]),
  2: Object.freeze([[-1, 0], [1, 0]]),
  3: Object.freeze([[0, -1], [1, 0]]),
  4: Object.freeze([[0, 1], [1, 0]]),
  5: Object.freeze([[0, -1], [-1, 0]]),
  6: Object.freeze([[0, 1], [-1, 0]]),
});

const key = (row, column) => `${row},${column}`;

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(min, max, rng = Math.random) {
  if (max < min) throw new RangeError("max must be greater than or equal to min");
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function inBounds(grid, row, column) {
  return row >= 0 && row < grid.length && column >= 0 && column < grid[0].length;
}

export function areConnected(grid, row1, column1, row2, column2) {
  if (!inBounds(grid, row1, column1) || !inBounds(grid, row2, column2)) return false;
  const first = STREET_DIRS[grid[row1][column1]] || [];
  const second = STREET_DIRS[grid[row2][column2]] || [];
  const rowStep = row2 - row1;
  const columnStep = column2 - column1;
  return first.some(([rowDelta, columnDelta]) => rowDelta === rowStep && columnDelta === columnStep)
    && second.some(([rowDelta, columnDelta]) => rowDelta === -rowStep && columnDelta === -columnStep);
}

export function createExample() {
  return [
    [2, 1, 1],
    [2, 1, 1],
    [6, 1, 1],
  ];
}

export function solveGrid(grid) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  if (rows === 0 || cols === 0) return { reachable: false, path: null, distance: -1 };
  if (rows === 1 && cols === 1) return { reachable: true, path: [[0, 0]], distance: 0 };

  const visited = new Set([key(0, 0)]);
  const parent = new Map();
  const queue = [[0, 0]];
  let head = 0;

  while (head < queue.length) {
    const [row, column] = queue[head];
    head += 1;
    if (row === rows - 1 && column === cols - 1) {
      const path = [];
      let current = key(row, column);
      while (current) {
        const [pathRow, pathColumn] = current.split(",").map(Number);
        path.unshift([pathRow, pathColumn]);
        current = parent.get(current);
      }
      return { reachable: true, path, distance: path.length - 1 };
    }

    for (const [rowDelta, columnDelta] of DIRECTIONS) {
      const nextRow = row + rowDelta;
      const nextColumn = column + columnDelta;
      if (!inBounds(grid, nextRow, nextColumn)) continue;
      if (!areConnected(grid, row, column, nextRow, nextColumn)) continue;
      const nextKey = key(nextRow, nextColumn);
      if (visited.has(nextKey)) continue;
      visited.add(nextKey);
      parent.set(nextKey, key(row, column));
      queue.push([nextRow, nextColumn]);
    }
  }

  return { reachable: false, path: null, distance: -1 };
}

export function buildSteps(grid) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const steps = [];
  const blankDistances = () => Array.from({ length: rows }, () => Array(cols).fill(null));
  const snapshotDistances = (distances) => distances.map((row) => row.slice());

  const baseStep = (kind, extra = {}) => ({
    kind,
    rows,
    cols,
    current: null,
    queue: [],
    visited: [],
    distances: blankDistances(),
    discovered: [],
    skipped: [],
    decisions: [],
    path: null,
    distance: -1,
    answer: null,
    ...extra,
  });

  steps.push(baseStep("intro"));

  if (rows === 0 || cols === 0) {
    steps.push(baseStep("exhausted", { answer: false }));
    return steps;
  }

  const distances = blankDistances();
  distances[0][0] = 0;
  const visited = new Set([key(0, 0)]);
  const parent = new Map();
  const queue = [[0, 0]];

  steps.push(baseStep("start", {
    current: [0, 0],
    queue: [[0, 0]],
    visited: [key(0, 0)],
    distances: snapshotDistances(distances),
  }));

  if (rows === 1 && cols === 1) {
    steps.push(baseStep("goal", {
      current: [0, 0],
      queue: [],
      visited: [key(0, 0)],
      distances: snapshotDistances(distances),
      path: [[0, 0]],
      distance: 0,
      answer: true,
    }));
    return steps;
  }

  while (queue.length > 0) {
    const [row, column] = queue.shift();

    if (row === rows - 1 && column === cols - 1) {
      const path = [];
      let currentKey = key(row, column);
      while (currentKey) {
        const [pathRow, pathColumn] = currentKey.split(",").map(Number);
        path.unshift([pathRow, pathColumn]);
        currentKey = parent.get(currentKey);
      }
      steps.push(baseStep("goal", {
        current: [row, column],
        queue: queue.slice(),
        visited: [...visited],
        distances: snapshotDistances(distances),
        path,
        distance: path.length - 1,
        answer: true,
      }));
      return steps;
    }

    const discovered = [];
    const skipped = [];
    const decisions = [];

    for (const [rowDelta, columnDelta] of DIRECTIONS) {
      const nextRow = row + rowDelta;
      const nextColumn = column + columnDelta;

      if (!inBounds(grid, nextRow, nextColumn)) {
        decisions.push({ row: nextRow, column: nextColumn, reason: "outside" });
        skipped.push([nextRow, nextColumn, "outside"]);
        continue;
      }
      if (!areConnected(grid, row, column, nextRow, nextColumn)) {
        decisions.push({ row: nextRow, column: nextColumn, reason: "disconnected" });
        skipped.push([nextRow, nextColumn, "disconnected"]);
        continue;
      }

      const nextKey = key(nextRow, nextColumn);
      if (visited.has(nextKey)) {
        decisions.push({ row: nextRow, column: nextColumn, reason: "visited" });
        skipped.push([nextRow, nextColumn, "visited"]);
        continue;
      }

      visited.add(nextKey);
      parent.set(nextKey, key(row, column));
      distances[nextRow][nextColumn] = distances[row][column] + 1;
      queue.push([nextRow, nextColumn]);
      discovered.push([nextRow, nextColumn]);
      decisions.push({ row: nextRow, column: nextColumn, reason: "queued" });
    }

    steps.push(baseStep("expand", {
      current: [row, column],
      queue: queue.slice(),
      visited: [...visited],
      distances: snapshotDistances(distances),
      discovered,
      skipped,
      decisions,
    }));
  }

  steps.push(baseStep("exhausted", {
    answer: false,
    queue: [],
    visited: [...visited],
    distances: snapshotDistances(distances),
  }));
  return steps;
}

export function randomGrid(rows, cols, rng = Math.random) {
  const safeRows = Math.max(1, Math.floor(rows));
  const safeCols = Math.max(1, Math.floor(cols));
  const makeSolvable = () => {
    const grid = Array.from({ length: safeRows }, () => Array.from({ length: safeCols }, () => randomInt(1, 6, rng)));
    if (safeRows === 1 && safeCols === 1) {
      grid[0][0] = randomInt(1, 6, rng);
      return grid;
    }
    if (safeRows === 1) {
      for (let column = 0; column < safeCols; column += 1) grid[0][column] = 1;
      return grid;
    }
    if (safeCols === 1) {
      for (let row = 0; row < safeRows; row += 1) grid[row][0] = 2;
      return grid;
    }
    // A guaranteed route: down the first column, turn at the bottom-left,
    // then follow the bottom row to the goal.
    for (let row = 0; row < safeRows; row += 1) grid[row][0] = 2;
    grid[safeRows - 1][0] = 6;
    for (let column = 1; column < safeCols; column += 1) grid[safeRows - 1][column] = 1;
    return grid;
  };
  const makeUnsolvable = () => {
    const grid = Array.from({ length: safeRows }, () => Array.from({ length: safeCols }, () => randomInt(1, 6, rng)));
    // Seal the start: it opens only east/west, and the cell to its right
    // opens only north/south (or there is no south when cols === 1).
    grid[0][0] = 1;
    if (safeCols > 1) grid[0][1] = 2;
    return grid;
  };

  if (safeRows + safeCols === 2) return makeSolvable();
  if (rng() < 0.2) return makeUnsolvable();
  return makeSolvable();
}

export function parseAnswer(value) {
  const text = String(value ?? "").trim().toLowerCase();
  if (text === "") return { ok: false, error: "empty" };
  if (["1", "true", "yes", "ใช่", "ใช"].includes(text)) return { ok: true, value: true };
  if (["0", "false", "no", "ไม่ใช่", "ไม่"].includes(text)) return { ok: true, value: false };
  return { ok: false, error: "invalid" };
}