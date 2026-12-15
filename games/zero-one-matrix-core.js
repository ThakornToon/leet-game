export const MIN_ROWS = 3;
export const MAX_ROWS = 8;
export const MIN_COLS = 3;
export const MAX_COLS = 8;
export const MIN_ZEROS = 1;

const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function randomInteger(minimum, maximum, rng) {
  return Math.floor(rng() * (maximum - minimum + 1)) + minimum;
}

function cloneDistances(distances) {
  return distances.map((row) => row.slice());
}

export function createMatrix(rows, cols, zeroCount, rng = Math.random) {
  const safeRows = Math.floor(rows);
  const safeCols = Math.floor(cols);
  const safeZeros = Math.floor(zeroCount);
  if (!Number.isInteger(safeRows) || !Number.isInteger(safeCols) || !Number.isInteger(safeZeros)) {
    throw new RangeError("rows, cols, and zeroCount must be integers");
  }
  if (safeRows < 1 || safeCols < 1) {
    throw new RangeError("rows and cols must be at least 1");
  }
  if (safeZeros < 1 || safeZeros > safeRows * safeCols) {
    throw new RangeError("zeroCount must be between 1 and rows * cols");
  }

  const total = safeRows * safeCols;
  const indices = Array.from({ length: total }, (_, index) => index);
  for (let index = total - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(rng() * (index + 1));
    [indices[index], indices[swapWith]] = [indices[swapWith], indices[index]];
  }

  const zeroSet = new Set(indices.slice(0, safeZeros));
  const grid = Array.from({ length: safeRows }, (_, row) =>
    Array.from({ length: safeCols }, (_, column) =>
      zeroSet.has(row * safeCols + column) ? 0 : 1,
    ),
  );
  const zeroCells = Array.from(zeroSet)
    .sort((a, b) => a - b)
    .map((index) => [Math.floor(index / safeCols), index % safeCols]);

  return {
    rows: safeRows,
    cols: safeCols,
    grid,
    zeroCount: safeZeros,
    zeroCells,
  };
}

export function randomMatrix(rng = Math.random) {
  const rows = randomInteger(MIN_ROWS, MAX_ROWS, rng);
  const cols = randomInteger(MIN_COLS, MAX_COLS, rng);
  const total = rows * cols;
  const maxZeros = Math.max(1, Math.min(total - 1, Math.floor(total / 2)));
  const zeroCount = randomInteger(MIN_ZEROS, maxZeros, rng);
  return createMatrix(rows, cols, zeroCount, rng);
}

export function analyzeMatrix(grid) {
  const rows = grid.length;
  const cols = rows === 0 ? 0 : grid[0].length;
  const distances = Array.from({ length: rows }, () => Array(cols).fill(null));
  const layers = [];
  const queue = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < cols; column += 1) {
      if (grid[row][column] === 0) {
        distances[row][column] = 0;
        queue.push([row, column]);
      }
    }
  }

  layers.push(queue.slice());
  let frontier = queue.slice();
  let currentLayer = 0;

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
        distances[nextRow][nextColumn] = currentLayer + 1;
        next.push([nextRow, nextColumn]);
      }
    }
    if (next.length === 0) break;
    currentLayer += 1;
    layers.push(next);
    frontier = next;
  }

  return {
    rows,
    cols,
    distances,
    maxDistance: currentLayer,
    layers,
  };
}

function prefixDistances(layers, rows, cols, layer) {
  const distances = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (let current = 0; current <= layer; current += 1) {
    for (const [row, column] of layers[current]) {
      distances[row][column] = current;
    }
  }
  return distances;
}

export function buildSteps(grid) {
  const analysis = analyzeMatrix(grid);
  const { rows, cols, distances, maxDistance, layers } = analysis;
  const steps = [];

  steps.push({
    kind: "intro",
    index: 0,
    layer: 0,
    frontier: layers[0].slice(),
    discovered: [],
    distances: prefixDistances(layers, rows, cols, 0),
    maxDistance: 0,
    queue: layers[0].slice(),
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
      queue: layers[layer].slice(),
    });
  }

  steps.push({
    kind: "done",
    index: steps.length,
    layer: maxDistance,
    frontier: layers[maxDistance]?.slice() || [],
    discovered: [],
    distances: cloneDistances(distances),
    maxDistance,
    queue: [],
  });

  return steps;
}