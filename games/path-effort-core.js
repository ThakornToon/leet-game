// Path With Minimum Effort (#1631)
// Minimax Dijkstra: effort[v] is the smallest possible largest height step on a
// path from (0, 0) to v. Each settlement is captured as one step-by-step snapshot.

export const LIMITS = Object.freeze({
  minRows: 2,
  maxRows: 6,
  minCols: 2,
  maxCols: 6,
  minHeight: 0,
  maxHeight: 20,
});

export const DIRECTIONS = Object.freeze([
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]);

const cloneMatrix = (matrix) => matrix.map((row) => row.slice());
const cloneFlags = (flags) => flags.map((row) => row.slice());
const cloneParents = (parents) =>
  parents.map((row) => row.map((cell) => (cell ? [cell[0], cell[1]] : null)));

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

function bounded(value, min, max, fallback) {
  const number = Math.floor(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function createExample() {
  const heights = [
    [1, 2, 3],
    [3, 8, 2],
    [5, 3, 5],
  ];
  return { rows: heights.length, cols: heights[0].length, heights };
}

export function generateProblem(rng = Math.random, options = {}) {
  const maxRows = bounded(options.maxRows, LIMITS.minRows, LIMITS.maxRows, LIMITS.maxRows);
  const maxCols = bounded(options.maxCols, LIMITS.minCols, LIMITS.maxCols, LIMITS.maxCols);
  const maxHeight = bounded(options.maxHeight, LIMITS.minHeight, LIMITS.maxHeight, LIMITS.maxHeight);
  const rows = randomInt(LIMITS.minRows, maxRows, rng);
  const cols = randomInt(LIMITS.minCols, maxCols, rng);
  const heights = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => randomInt(LIMITS.minHeight, maxHeight, rng)),
  );
  return { rows, cols, heights };
}

function reconstructPathTo(parent, targetRow, targetCol) {
  const path = [];
  let row = targetRow;
  let col = targetCol;
  const maxSteps = parent.length * (parent[0]?.length ?? 0) + 1;
  let guard = 0;

  while (row !== null && col !== null && guard < maxSteps) {
    guard += 1;
    path.unshift([row, col]);
    if (row === 0 && col === 0) break;
    const prev = parent[row]?.[col];
    if (!prev) break;
    [row, col] = prev;
  }

  return path[0]?.[0] === 0 && path[0]?.[1] === 0 ? path : null;
}

function reconstructPath(parent, rows, cols) {
  return reconstructPathTo(parent, rows - 1, cols - 1);
}

function computePathEdges(heights, path, answer) {
  if (!path || path.length < 2) return { pathEdges: [], bottleneckEdges: [] };
  const pathEdges = [];
  const bottleneckEdges = [];

  for (let index = 1; index < path.length; index += 1) {
    const [fromRow, fromCol] = path[index - 1];
    const [toRow, toCol] = path[index];
    const fromHeight = heights[fromRow][fromCol];
    const toHeight = heights[toRow][toCol];
    const diff = Math.abs(fromHeight - toHeight);
    const isBottleneck = diff === answer;
    const edge = {
      step: index,
      from: [fromRow, fromCol],
      to: [toRow, toCol],
      fromHeight,
      toHeight,
      diff,
      isBottleneck,
    };
    pathEdges.push(edge);
    if (isBottleneck) bottleneckEdges.push(edge);
  }

  return { pathEdges, bottleneckEdges };
}

export function solveMinEffort(heights) {
  const rows = heights.length;
  const cols = rows > 0 ? heights[0].length : 0;
  const effort = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
  const settled = Array.from({ length: rows }, () => Array(cols).fill(false));
  const parent = Array.from({ length: rows }, () => Array(cols).fill(null));
  const settlements = [];
  const order = [];

  if (rows === 0 || cols === 0) {
    return {
      rows,
      cols,
      heights,
      effort,
      settled,
      parent,
      order,
      settlements,
      answer: Infinity,
      path: null,
      pathEdges: [],
      bottleneckEdges: [],
    };
  }

  effort[0][0] = 0;
  let current = [0, 0];

  while (current) {
    const [row, column] = current;
    const isGoal = row === rows - 1 && column === cols - 1;
    const settledBefore = cloneFlags(settled);
    const neighbors = [];

    for (const [rowDelta, columnDelta] of DIRECTIONS) {
      const nextRow = row + rowDelta;
      const nextColumn = column + columnDelta;
      if (nextRow < 0 || nextRow >= rows || nextColumn < 0 || nextColumn >= cols) continue;

      const diff = Math.abs(heights[row][column] - heights[nextRow][nextColumn]);

      if (isGoal) {
        neighbors.push({
          row: nextRow,
          column: nextColumn,
          height: heights[nextRow][nextColumn],
          diff,
          effortBefore: effort[nextRow][nextColumn],
          candidate: null,
          updated: false,
          effortAfter: effort[nextRow][nextColumn],
          status: settledBefore[nextRow][nextColumn] ? "settled" : "goal-stop",
        });
        continue;
      }

      if (settledBefore[nextRow][nextColumn]) {
        neighbors.push({
          row: nextRow,
          column: nextColumn,
          height: heights[nextRow][nextColumn],
          diff,
          effortBefore: effort[nextRow][nextColumn],
          candidate: null,
          updated: false,
          effortAfter: effort[nextRow][nextColumn],
          status: "settled",
        });
        continue;
      }

      const candidate = Math.max(effort[row][column], diff);
      const before = effort[nextRow][nextColumn];
      const updated = candidate < before;
      if (updated) {
        effort[nextRow][nextColumn] = candidate;
        parent[nextRow][nextColumn] = [row, column];
      }

      neighbors.push({
        row: nextRow,
        column: nextColumn,
        height: heights[nextRow][nextColumn],
        diff,
        effortBefore: before,
        candidate,
        updated,
        effortAfter: updated ? candidate : before,
        status: updated ? "updated" : "unchanged",
      });
    }

    settled[row][column] = true;
    order.push([row, column]);

    const frontier = [];
    for (let scanRow = 0; scanRow < rows; scanRow += 1) {
      for (let scanColumn = 0; scanColumn < cols; scanColumn += 1) {
        if (!settled[scanRow][scanColumn] && Number.isFinite(effort[scanRow][scanColumn])) {
          frontier.push({ row: scanRow, column: scanColumn, effort: effort[scanRow][scanColumn] });
        }
      }
    }
    frontier.sort((a, b) => a.effort - b.effort || a.row - b.row || a.column - b.column);

    const parentSnapshot = cloneParents(parent);
    const activePath = reconstructPathTo(parentSnapshot, row, column);

    settlements.push({
      current: [row, column],
      currentEffort: effort[row][column],
      neighbors,
      effortSnapshot: cloneMatrix(effort),
      settledSnapshot: cloneFlags(settled),
      parentSnapshot,
      activePath,
      frontier,
      orderSoFar: order.slice(),
      isStart: row === 0 && column === 0,
      isGoal,
    });

    if (isGoal) break;

    let next = null;
    let best = Infinity;
    for (let scanRow = 0; scanRow < rows; scanRow += 1) {
      for (let scanColumn = 0; scanColumn < cols; scanColumn += 1) {
        if (!settled[scanRow][scanColumn] && effort[scanRow][scanColumn] < best) {
          best = effort[scanRow][scanColumn];
          next = [scanRow, scanColumn];
        }
      }
    }
    current = next;
  }

  const answer = effort[rows - 1][cols - 1];
  const path = Number.isFinite(answer) ? reconstructPath(parent, rows, cols) : null;
  const { pathEdges, bottleneckEdges } = computePathEdges(heights, path, answer);

  return {
    rows,
    cols,
    heights,
    effort,
    settled,
    parent,
    order,
    settlements,
    answer,
    path,
    pathEdges,
    bottleneckEdges,
  };
}

export function buildSteps(problem) {
  const { rows, cols, heights } = problem;
  const simulation = solveMinEffort(heights);
  const initialEffort = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
  const initialSettled = Array.from({ length: rows }, () => Array(cols).fill(false));
  const initialParent = Array.from({ length: rows }, () => Array(cols).fill(null));
  const initialFrontier = [];
  if (rows > 0 && cols > 0) {
    initialEffort[0][0] = 0;
    initialFrontier.push({ row: 0, column: 0, effort: 0 });
  }

  const steps = [{
    kind: "intro",
    rows,
    cols,
    heights,
    effort: initialEffort,
    settled: initialSettled,
    parent: initialParent,
    activePath: null,
    frontier: initialFrontier,
    order: [],
    answer: null,
    path: null,
    totalSettlements: simulation.settlements.length,
  }];

  let settleNumber = 0;
  for (const settlement of simulation.settlements) {
    settleNumber += 1;
    steps.push({
      kind: "settle",
      rows,
      cols,
      heights,
      current: settlement.current,
      currentEffort: settlement.currentEffort,
      neighbors: settlement.neighbors,
      effort: settlement.effortSnapshot,
      settled: settlement.settledSnapshot,
      parent: settlement.parentSnapshot,
      activePath: settlement.activePath,
      frontier: settlement.frontier,
      order: settlement.orderSoFar,
      isStart: settlement.isStart,
      isGoal: settlement.isGoal,
      stepNumber: settleNumber,
      totalSettlements: simulation.settlements.length,
    });
    if (settlement.isGoal) break;
  }

  steps.push({
    kind: "done",
    rows,
    cols,
    heights,
    effort: simulation.effort,
    settled: simulation.settled,
    parent: simulation.parent,
    activePath: simulation.path,
    order: simulation.order,
    frontier: [],
    answer: simulation.answer,
    path: simulation.path,
    pathEdges: simulation.pathEdges,
    bottleneckEdges: simulation.bottleneckEdges,
  });

  return {
    steps,
    answer: simulation.answer,
    path: simulation.path,
    pathEdges: simulation.pathEdges,
    bottleneckEdges: simulation.bottleneckEdges,
    effort: simulation.effort,
    settled: simulation.settled,
    order: simulation.order,
    settlements: simulation.settlements,
    simulation,
  };
}

export function parseAnswer(raw) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, code: "empty" };
  if (!/^\d+$/.test(text)) return { ok: false, code: "integer" };
  const value = Number(text);
  if (!Number.isSafeInteger(value)) return { ok: false, code: "integer" };
  return { ok: true, value };
}
