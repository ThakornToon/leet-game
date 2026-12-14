export const MIN_GRID_DIMENSION = 3;
export const MAX_GRID_DIMENSION = 8;

function randomInteger(minimum, maximum, random) {
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random must return a number from 0 inclusive to 1 exclusive");
  }
  return Math.floor(sample * (maximum - minimum + 1)) + minimum;
}

function validateDimension(value, name) {
  if (
    !Number.isInteger(value) ||
    value < MIN_GRID_DIMENSION ||
    value > MAX_GRID_DIMENSION
  ) {
    throw new TypeError(
      `${name} must be an integer from ${MIN_GRID_DIMENSION} to ${MAX_GRID_DIMENSION}`,
    );
  }
}

export function generateIslandGrid(rows, columns, random = Math.random) {
  validateDimension(rows, "rows");
  validateDimension(columns, "columns");
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const grid = Array.from({ length: rows }, () => Array(columns).fill(0));
  const start = {
    row: randomInteger(0, rows - 1, random),
    column: randomInteger(0, columns - 1, random),
  };
  grid[start.row][start.column] = 1;
  const landCells = [start];
  const targetLand = Math.max(2, Math.floor(rows * columns * 0.3));

  while (landCells.length < targetLand) {
    const parent = landCells[randomInteger(0, landCells.length - 1, random)];
    const candidates = [
      { row: parent.row - 1, column: parent.column },
      { row: parent.row + 1, column: parent.column },
      { row: parent.row, column: parent.column - 1 },
      { row: parent.row, column: parent.column + 1 },
    ].filter(({ row, column }) =>
      row >= 0 &&
      row < rows &&
      column >= 0 &&
      column < columns &&
      grid[row][column] === 0,
    );
    if (candidates.length === 0) break;
    const cell = candidates[randomInteger(0, candidates.length - 1, random)];
    grid[cell.row][cell.column] = 1;
    landCells.push(cell);
  }
  return grid;
}

export function randomizeIsland({ maxRows, maxColumns, random = Math.random }) {
  validateDimension(maxRows, "maxRows");
  validateDimension(maxColumns, "maxColumns");
  if (typeof random !== "function") throw new TypeError("random must be a function");
  const rows = randomInteger(MIN_GRID_DIMENSION, maxRows, random);
  const columns = randomInteger(MIN_GRID_DIMENSION, maxColumns, random);
  return {
    grid: generateIslandGrid(rows, columns, random),
    rows,
    columns,
  };
}

export function buildPerimeterSteps(grid) {
  if (!Array.isArray(grid)) throw new TypeError("grid must be an array");
  const columns = grid[0]?.length ?? 0;
  if (grid.length > 0 && columns === 0) throw new TypeError("grid rows must not be empty");
  for (const row of grid) {
    if (
      !Array.isArray(row) ||
      row.length !== columns ||
      row.some((cell) => cell !== 0 && cell !== 1)
    ) {
      throw new TypeError("grid must be rectangular and contain only 0 or 1");
    }
  }

  const landCells = grid.flatMap((row, rowIndex) =>
    row.flatMap((cell, columnIndex) => cell === 1
      ? [{ row: rowIndex, column: columnIndex }]
      : []),
  );
  const processedCells = [];
  let sharedEdgeCount = 0;
  let perimeter = 0;
  const steps = [{
    kind: "intro",
    cell: null,
    landCellCount: landCells.length,
    processedLandCount: 0,
    processedCells: [],
    sharedEdgeCount: 0,
    sharedSides: [],
    totalSides: 0,
    perimeterDelta: 0,
    perimeter: 0,
  }];

  landCells.forEach(({ row, column }, index) => {
    const sharedAbove = row > 0 && grid[row - 1][column] === 1;
    const sharedLeft = column > 0 && grid[row][column - 1] === 1;
    const sharedEdgesAdded = Number(sharedAbove) + Number(sharedLeft);
    const sharedSides = [
      ...(sharedAbove ? ["above"] : []),
      ...(sharedLeft ? ["left"] : []),
    ];
    const perimeterDelta = 4 - 2 * sharedEdgesAdded;
    perimeter += perimeterDelta;
    sharedEdgeCount += sharedEdgesAdded;
    processedCells.push(`${row}:${column}`);
    steps.push({
      kind: "land",
      cell: { row, column },
      landCellCount: landCells.length,
      processedLandCount: index + 1,
      processedCells: [...processedCells],
      sharedSides,
      sharedEdgesAdded,
      sharedEdgeCount,
      totalSides: (index + 1) * 4,
      perimeterDelta,
      perimeter,
    });
  });

  steps.push({
    kind: "done",
    cell: null,
    landCellCount: landCells.length,
    processedLandCount: landCells.length,
    processedCells: [...processedCells],
    sharedSides: [],
    sharedEdgeCount,
    totalSides: landCells.length * 4,
    perimeterDelta: 0,
    perimeter,
  });
  return steps;
}
