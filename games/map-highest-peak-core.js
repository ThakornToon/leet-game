export const LIMITS = {
  minRows: 3,
  maxRows: 8,
  minCols: 3,
  maxCols: 8,
  minWater: 1,
};

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInteger(minimum, maximum, rng) {
  return Math.floor(rng() * (maximum - minimum + 1)) + minimum;
}

function shuffle(items, rng) {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(rng() * (index + 1));
    [copy[index], copy[swapWith]] = [copy[swapWith], copy[index]];
  }
  return copy;
}

export function maxWater(rows, cols) {
  return Math.max(1, Math.floor((rows * cols) / 2));
}

export function createIsWater(rows, cols, waterCount, rng = Math.random) {
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || !Number.isInteger(waterCount)) {
    throw new RangeError("rows, cols, and waterCount must be integers");
  }
  const safeRows = rows;
  const safeCols = cols;
  const safeWater = waterCount;
  if (safeRows < 1 || safeCols < 1) {
    throw new RangeError("rows and cols must be at least 1");
  }
  if (safeWater < 1 || safeWater > safeRows * safeCols) {
    throw new RangeError("waterCount must be between 1 and rows * cols");
  }

  const total = safeRows * safeCols;
  const indices = shuffle(Array.from({ length: total }, (_, index) => index), rng);
  const waterSet = new Set(indices.slice(0, safeWater));
  const grid = Array.from({ length: safeRows }, (_, row) =>
    Array.from({ length: safeCols }, (_, column) => (waterSet.has(row * safeCols + column) ? 1 : 0)),
  );
  const waterCells = Array.from(waterSet)
    .sort((a, b) => a - b)
    .map((index) => [Math.floor(index / safeCols), index % safeCols]);

  return { rows: safeRows, cols: safeCols, grid, waterCount: safeWater, waterCells };
}

export function randomIsWater(rng = Math.random, limits = LIMITS) {
  const rows = randomInteger(limits.minRows, limits.maxRows, rng);
  const cols = randomInteger(limits.minCols, limits.maxCols, rng);
  const waterCount = randomInteger(limits.minWater, maxWater(rows, cols), rng);
  return createIsWater(rows, cols, waterCount, rng);
}

const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function analyzeIsWater(isWater) {
  const rows = isWater.length;
  const cols = rows === 0 ? 0 : isWater[0].length;
  const distances = Array.from({ length: rows }, () => Array(cols).fill(null));
  const layers = [];
  const queue = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < cols; column += 1) {
      if (isWater[row][column] === 1) {
        distances[row][column] = 0;
        queue.push([row, column]);
      }
    }
  }

  layers.push(queue.slice());
  let frontier = queue.slice();
  let layer = 0;

  while (frontier.length > 0) {
    const next = [];
    for (const [row, column] of frontier) {
      for (const [dr, dc] of DIRECTIONS) {
        const nextRow = row + dr;
        const nextColumn = column + dc;
        if (
          nextRow < 0 ||
          nextRow >= rows ||
          nextColumn < 0 ||
          nextColumn >= cols ||
          distances[nextRow][nextColumn] !== null
        ) {
          continue;
        }
        distances[nextRow][nextColumn] = layer + 1;
        next.push([nextRow, nextColumn]);
      }
    }
    if (next.length === 0) break;
    layer += 1;
    layers.push(next);
    frontier = next;
  }

  return { rows, cols, distances, maxDistance: layer, layers };
}

function prefixDistances(layers, rows, cols, layer) {
  const distances = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (let current = 0; current <= layer; current += 1) {
    for (const [row, column] of layers[current]) distances[row][column] = current;
  }
  return distances;
}

export function buildSteps(isWater) {
  const analysis = analyzeIsWater(isWater);
  const { rows, cols, distances, maxDistance, layers } = analysis;
  const steps = [];

  steps.push({
    kind: "intro",
    index: 0,
    layer: 0,
    frontier: layers[0].slice(),
    discovered: [],
    distances: Array.from({ length: rows }, () => Array(cols).fill(null)),
    maxDistance: 0,
    isWater: isWater.map((row) => row.slice()),
  });

  for (let layer = 1; layer <= maxDistance; layer += 1) {
    steps.push({
      kind: "layer",
      index: steps.length,
      layer,
      frontier: layers[layer - 1].slice(),
      discovered: layers[layer].slice(),
      distances: prefixDistances(layers, rows, cols, layer),
      maxDistance: layer,
    });
  }

  steps.push({
    kind: "done",
    index: steps.length,
    layer: maxDistance,
    frontier: layers[maxDistance]?.slice() || [],
    discovered: [],
    distances: distances.map((row) => row.slice()),
    maxDistance,
  });

  return steps;
}