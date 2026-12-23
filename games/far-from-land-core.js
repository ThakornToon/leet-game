export const MIN_ROWS = 3;
export const MAX_ROWS = 8;
export const MIN_COLS = 3;
export const MAX_COLS = 8;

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

function prefixDistances(layers, rows, cols, layer) {
  const distances = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (let current = 0; current <= layer; current += 1) {
    for (const [row, column] of layers[current]) {
      distances[row][column] = current;
    }
  }
  return distances;
}

/** Upper bound for a random grid: at least one water cell must survive. */
export function maxLandCount(rows, cols) {
  return Math.max(1, rows * cols - 1);
}

/** Random grids keep the land sparse so the BFS layers stay easy to follow. */
export function randomLandCount(rows, cols, rng = Math.random) {
  const total = rows * cols;
  const max = Math.max(1, Math.floor(total / 4));
  return randomInteger(1, Math.min(max, total - 1), rng);
}

export function createGrid(rows, cols, landCount, rng = Math.random) {
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) {
    throw new RangeError("rows and cols must be positive integers");
  }
  if (!Number.isInteger(landCount)) {
    throw new RangeError("landCount must be an integer");
  }
  const safeRows = rows;
  const safeCols = cols;
  const safeLands = landCount;
  const total = safeRows * safeCols;
  if (safeLands < 1 || safeLands > total - 1) {
    throw new RangeError("landCount must be between 1 and rows * cols - 1");
  }

  const indices = Array.from({ length: total }, (_, index) => index);
  for (let index = total - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(rng() * (index + 1));
    [indices[index], indices[swapWith]] = [indices[swapWith], indices[index]];
  }

  const landSet = new Set(indices.slice(0, safeLands));
  const grid = Array.from({ length: safeRows }, (_, row) =>
    Array.from({ length: safeCols }, (_, column) =>
      landSet.has(row * safeCols + column) ? 1 : 0,
    ),
  );
  const landCells = Array.from(landSet)
    .sort((a, b) => a - b)
    .map((index) => [Math.floor(index / safeCols), index % safeCols]);

  return {
    rows: safeRows,
    cols: safeCols,
    grid,
    landCount: safeLands,
    landCells,
    waterCells: indices
      .filter((index) => !landSet.has(index))
      .sort((a, b) => a - b)
      .map((index) => [Math.floor(index / safeCols), index % safeCols]),
  };
}

export function randomGrid(rng = Math.random) {
  const rows = randomInteger(MIN_ROWS, MAX_ROWS, rng);
  const cols = randomInteger(MIN_COLS, MAX_COLS, rng);
  return createGrid(rows, cols, randomLandCount(rows, cols, rng), rng);
}

/**
 * Multi-source BFS from every land cell. Distances exist only for water cells;
 * land cells are sources with distance 0. Layers hold the cells reached at that
 * distance (layer 0 is all land).
 */
export function analyzeGrid(grid) {
  const rows = grid.length;
  const cols = rows === 0 ? 0 : grid[0].length;
  const distances = Array.from({ length: rows }, () => Array(cols).fill(null));
  const layers = [];
  const queue = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < cols; column += 1) {
      if (grid[row][column] === 1) {
        distances[row][column] = 0;
        queue.push([row, column]);
      }
    }
  }

  layers.push(queue.slice());
  let currentLayer = 0;
  let frontier = queue.slice();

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
          grid[nextRow][nextColumn] !== 0 ||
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

export function buildSteps(grid) {
  const analysis = analyzeGrid(grid);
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
    distances: cloneDistances(distances),
    maxDistance,
  });

  return steps;
}

export function farthestDistance(grid) {
  return analyzeGrid(grid).maxDistance;
}