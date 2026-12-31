// Shortest Path in a Grid with Obstacles Elimination (#1293)
// BFS over (row, column, eliminations used). Every snapshot is one UI step.

export const DIRECTIONS = Object.freeze([[-1, 0], [0, 1], [1, 0], [0, -1]]);

const stateKey = (row, column, used) => `${row},${column},${used}`;

export function shortestPath(grid, k) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  if (rows === 0 || cols === 0) return -1;

  const startUsed = grid[0][0] === 1 ? 1 : 0;
  if (startUsed > k) return -1;
  if (rows === 1 && cols === 1) return 0;

  const visited = new Set([stateKey(0, 0, startUsed)]);
  const queue = [[0, 0, startUsed, 0]];

  for (let head = 0; head < queue.length; head += 1) {
    const [row, column, used, distance] = queue[head];
    if (row === rows - 1 && column === cols - 1) return distance;

    for (const [rowOffset, columnOffset] of DIRECTIONS) {
      const nextRow = row + rowOffset;
      const nextColumn = column + columnOffset;
      if (nextRow < 0 || nextColumn < 0 || nextRow >= rows || nextColumn >= cols) continue;
      const nextUsed = used + grid[nextRow][nextColumn];
      if (nextUsed > k) continue;
      const key = stateKey(nextRow, nextColumn, nextUsed);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push([nextRow, nextColumn, nextUsed, distance + 1]);
    }
  }

  return -1;
}

export function buildSteps(grid, k) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const steps = [];
  const startUsed = rows > 0 && cols > 0 ? grid[0][0] === 1 ? 1 : 0 : 0;
  const distance = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
  const parent = new Map();
  const visited = new Set();
  const queue = [];
  const stateDistances = new Map();
  let maxUsed = startUsed;

  const distancesSnapshot = () =>
    distance.map((row) => row.map((value) => (Number.isFinite(value) ? value : null)));
  const baseStep = (kind, extra = {}) => ({
    kind,
    rows,
    cols,
    k,
    startUsed,
    current: null,
    queue: [],
    discovered: [],
    skipped: [],
    distances: distancesSnapshot(),
    eliminationsUsed: 0,
    maxUsed: 0,
    answer: null,
    path: null,
    ...extra,
  });

  steps.push(baseStep("intro"));

  if (rows === 0 || cols === 0 || startUsed > k) {
    steps.push(baseStep("exhausted", { answer: -1 }));
    return steps;
  }

  distance[0][0] = 0;
  visited.add(stateKey(0, 0, startUsed));
  stateDistances.set(stateKey(0, 0, startUsed), 0);
  queue.push([0, 0, startUsed]);

  steps.push(
    baseStep("start", {
      current: [0, 0],
      queue: [[0, 0, startUsed]],
      distances: distancesSnapshot(),
      eliminationsUsed: startUsed,
      maxUsed: startUsed,
    }),
  );

  if (rows === 1 && cols === 1) {
    steps.push(
      baseStep("goal", {
        current: [0, 0],
        queue: [],
        eliminationsUsed: startUsed,
        maxUsed: startUsed,
        answer: 0,
        path: [[0, 0]],
      }),
    );
    return steps;
  }

  let head = 0;
  while (head < queue.length) {
    const [row, column, used] = queue[head++];
    const currentKey = stateKey(row, column, used);
    const currentDistance = stateDistances.get(currentKey);
    maxUsed = Math.max(maxUsed, used);
    if (row === rows - 1 && column === cols - 1) {
      const path = [];
      let key = currentKey;
      while (key) {
        const [pathRow, pathColumn] = key.split(",").map(Number);
        path.push([pathRow, pathColumn]);
        key = parent.get(key);
      }
      path.reverse();
      steps.push(
        baseStep("goal", {
          current: [row, column],
          queue: queue.slice(head).map((state) => [...state]),
          eliminationsUsed: used,
          maxUsed,
          answer: currentDistance,
          path,
        }),
      );
      return steps;
    }

    const discovered = [];
    const skipped = [];
    const decisions = [];
    for (const [rowOffset, columnOffset] of DIRECTIONS) {
      const nextRow = row + rowOffset;
      const nextColumn = column + columnOffset;
      if (nextRow < 0 || nextColumn < 0 || nextRow >= rows || nextColumn >= cols) {
        decisions.push({ row: nextRow, column: nextColumn, reason: "outside" });
        continue;
      }
      const nextUsed = used + grid[nextRow][nextColumn];
      const decision = { row: nextRow, column: nextColumn, used: nextUsed, wall: grid[nextRow][nextColumn] === 1 };
      if (nextUsed > k) {
        skipped.push([nextRow, nextColumn, nextUsed, "budget"]);
        decisions.push({ ...decision, reason: "budget" });
        continue;
      }
      const key = stateKey(nextRow, nextColumn, nextUsed);
      if (visited.has(key)) {
        skipped.push([nextRow, nextColumn, nextUsed, "visited"]);
        decisions.push({ ...decision, reason: "visited" });
        continue;
      }
      visited.add(key);
      stateDistances.set(key, currentDistance + 1);
      distance[nextRow][nextColumn] = Math.min(distance[nextRow][nextColumn], currentDistance + 1);
      parent.set(key, currentKey);
      queue.push([nextRow, nextColumn, nextUsed]);
      discovered.push([nextRow, nextColumn, nextUsed]);
      decisions.push({ ...decision, reason: "queued" });
    }

    steps.push(
      baseStep("expand", {
        current: [row, column],
        currentUsed: used,
        queue: queue.slice(head).map((state) => [...state]),
        discovered,
        skipped,
        decisions,
        currentDistance,
        eliminationsUsed: used,
        maxUsed,
      }),
    );
  }

  steps.push(baseStep("exhausted", { answer: -1, maxUsed }));
  return steps;
}

export function randomGrid(rows, cols, k, rng = Math.random) {
  const obstacleChance = 0.22;
  let fallback = null;

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const grid = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => (rng() < obstacleChance ? 1 : 0)),
    );
    grid[0][0] = 0;
    grid[rows - 1][cols - 1] = 0;
    if (shortestPath(grid, k) >= 0) return grid;
    fallback = grid;
    // Occasionally keep an unreachable board so the -1 outcome can happen.
    if (rng() < 0.2) return grid;
  }

  return fallback;
}

export function randomK(rows, cols, rng = Math.random) {
  const maxK = Math.max(0, Math.min(3, Math.floor((rows * cols) / 5)));
  return Math.floor(rng() * (maxK + 1));
}
