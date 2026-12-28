export const LIMITS = {
  minRows: 2,
  maxRows: 8,
  minCols: 2,
  maxCols: 8,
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

export function randomInt(min, max, rng = Math.random) {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  return Math.floor(rng() * (high - low + 1)) + low;
}

export function shuffle(items, rng) {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const j = Math.floor(rng() * (index + 1));
    [copy[index], copy[j]] = [copy[j], copy[index]];
  }
  return copy;
}

export function isValidBox(box) {
  if (!Array.isArray(box) || box.length === 0) return false;
  const cols = box[0]?.length;
  if (!Number.isInteger(cols) || cols === 0) return false;
  return box.every(
    (row) =>
      Array.isArray(row) &&
      row.length === cols &&
      row.every((cell) => cell === "." || cell === "#" || cell === "*"),
  );
}

export function applyGravityColumn(box, column) {
  if (!isValidBox(box)) throw new TypeError("box must be a rectangular grid of .#*");
  if (
    !Number.isInteger(column) ||
    column < 0 ||
    column >= box[0].length
  ) {
    throw new RangeError(`column must be between 0 and ${box[0].length - 1}`);
  }
  const rows = box.length;
  const next = box.map((row) => row.slice());
  let write = rows - 1;
  for (let row = rows - 1; row >= 0; row -= 1) {
    const cell = box[row][column];
    if (cell === "*") {
      next[row][column] = "*";
      write = row - 1;
    } else if (cell === "#") {
      if (write === row) {
        next[row][column] = "#";
      } else {
        next[write][column] = "#";
        next[row][column] = ".";
      }
      write -= 1;
    } else {
      next[row][column] = ".";
    }
  }
  return next;
}

export function applyGravity(box) {
  if (!isValidBox(box)) throw new TypeError("box must be a rectangular grid of .#*");
  let current = box;
  for (let column = 0; column < current[0].length; column += 1) {
    current = applyGravityColumn(current, column);
  }
  return current;
}

export function rotateClockwise(box) {
  if (!isValidBox(box)) throw new TypeError("box must be a rectangular grid of .#*");
  const rows = box.length;
  const cols = box[0].length;
  const rotated = Array.from({ length: cols }, () => Array(rows).fill("."));
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      rotated[col][rows - 1 - row] = box[row][col];
    }
  }
  return rotated;
}

export function partialRotate(box, filledColumns) {
  if (!isValidBox(box)) throw new TypeError("box must be a rectangular grid of .#*");
  const rows = box.length;
  const cols = box[0].length;
  const filled = Math.max(0, Math.min(rows, Math.floor(filledColumns)));
  const target = Array.from({ length: cols }, () => Array(rows).fill("."));
  for (let index = 0; index < filled; index += 1) {
    const sourceRow = rows - 1 - index;
    for (let col = 0; col < cols; col += 1) {
      target[col][index] = box[sourceRow][col];
    }
  }
  return target;
}

export function pendingTarget(rows, cols) {
  if (!Number.isInteger(rows) || rows <= 0 || !Number.isInteger(cols) || cols <= 0) {
    throw new RangeError("rows and cols must be positive integers");
  }
  return Array.from({ length: cols }, () => Array(rows).fill("."));
}

export function countMovedStones(columnBefore, columnAfter) {
  const before = [];
  const after = [];
  for (let row = 0; row < columnBefore.length; row += 1) {
    if (columnBefore[row] === "#") before.push(row);
    if (columnAfter[row] === "#") after.push(row);
  }
  if (before.length !== after.length) return 0;
  let moved = 0;
  for (let index = 0; index < before.length; index += 1) {
    if (before[index] < after[index]) moved += 1;
  }
  return moved;
}

export function hasBlockedStone(column) {
  for (let row = 0; row < column.length - 1; row += 1) {
    if (column[row] === "#" && column[row + 1] === "*") return true;
  }
  return false;
}

export function isSettled(box) {
  if (!isValidBox(box)) return false;
  for (let row = 0; row < box.length; row += 1) {
    for (let col = 0; col < box[0].length; col += 1) {
      if (box[row][col] !== "#") continue;
      if (row === box.length - 1) continue;
      const below = box[row + 1][col];
      if (below !== "#" && below !== "*") return false;
    }
  }
  return true;
}

export function hasEmptyRight(box) {
  if (!isValidBox(box)) return false;
  for (let row = 0; row < box.length; row += 1) {
    for (let col = 0; col + 1 < box[0].length; col += 1) {
      if (box[row][col] === "#" && box[row][col + 1] === ".") return true;
    }
  }
  return false;
}

export function buildSteps(initialBox) {
  if (!isValidBox(initialBox)) throw new TypeError("initialBox must be a rectangular grid of .#*");
  const rows = initialBox.length;
  const cols = initialBox[0].length;
  const stones = initialBox.flat().filter((cell) => cell === "#").length;
  const obstacles = initialBox.flat().filter((cell) => cell === "*").length;
  const rotated = rotateClockwise(initialBox);
  const final = applyGravity(rotated);
  const targetRows = rotated.length;
  const targetCols = rotated[0].length;

  const steps = [
    {
      type: "intro",
      rows,
      cols,
      sourceRows: rows,
      sourceCols: cols,
      targetRows,
      targetCols,
      box: initialBox,
      target: pendingTarget(targetRows, targetCols),
      filledColumns: 0,
      processedColumns: 0,
      movedTotal: 0,
      stones,
      obstacles,
    },
  ];

  for (let sourceRow = rows - 1; sourceRow >= 0; sourceRow -= 1) {
    const filled = rows - sourceRow;
    steps.push({
      type: "rotate",
      rows,
      cols,
      sourceRows: rows,
      sourceCols: cols,
      targetRows,
      targetCols,
      box: initialBox,
      target: partialRotate(initialBox, filled),
      filledColumns: filled,
      processedColumns: 0,
      movedTotal: 0,
      row: sourceRow,
      sourceRow,
      targetColumn: filled - 1,
      example: { from: [sourceRow, 0], to: [filled - 1, 0], value: initialBox[sourceRow][0] },
      stones,
      obstacles,
    });
  }

  let current = rotated;
  let movedTotal = 0;
  for (let column = 0; column < targetCols; column += 1) {
    const before = current;
    const after = applyGravityColumn(current, column);
    const columnBefore = before.map((row) => row[column]);
    const columnAfter = after.map((row) => row[column]);
    const moved = countMovedStones(columnBefore, columnAfter);
    movedTotal += moved;
    current = after;
    steps.push({
      type: "gravity",
      rows,
      cols,
      sourceRows: targetRows,
      sourceCols: targetCols,
      targetRows,
      targetCols,
      box: before,
      target: after,
      filledColumns: column + 1,
      processedColumns: column + 1,
      movedTotal,
      column,
      columnBefore,
      columnAfter,
      moved,
      blocked: hasBlockedStone(columnAfter),
      stones,
      obstacles,
    });
  }

  steps.push({
    type: "done",
    rows,
    cols,
    sourceRows: targetRows,
    sourceCols: targetCols,
    targetRows,
    targetCols,
    box: final,
    target: final,
    filledColumns: targetCols,
    processedColumns: targetCols,
    movedTotal,
    stones,
    obstacles,
  });

  return steps;
}

export function formatGrid(grid) {
  if (!isValidBox(grid)) throw new TypeError("grid must be a rectangular grid of .#*");
  return grid.map((row) => row.join("")).join(";");
}

export function parseGridAnswer(raw, expected) {
  if (!isValidBox(expected)) throw new TypeError("expected must be a rectangular grid of .#*");
  const text = String(raw ?? "").replace(/[ \t]/g, "").replace(/\u00b7/g, ".");
  if (text === "") return { ok: false, code: "empty" };

  const rows = text.split(/[;\n]+/).map((row) => row.trim()).filter((row) => row.length > 0);
  if (rows.length !== expected.length) {
    return {
      ok: false,
      code: "shape",
      expectedRows: expected.length,
      expectedCols: expected[0].length,
      receivedRows: rows.length,
    };
  }

  const grid = [];
  for (const row of rows) {
    if (row.length !== expected[0].length) {
      return {
        ok: false,
        code: "shape",
        expectedRows: expected.length,
        expectedCols: expected[0].length,
        receivedRows: rows.length,
        receivedCols: row.length,
      };
    }
    const cells = [];
    for (const character of row) {
      if (character !== "." && character !== "#" && character !== "*") {
        return { ok: false, code: "character", character };
      }
      cells.push(character);
    }
    grid.push(cells);
  }

  const mismatches = [];
  for (let row = 0; row < expected.length; row += 1) {
    for (let col = 0; col < expected[row].length; col += 1) {
      if (grid[row][col] !== expected[row][col]) {
        mismatches.push({
          row,
          col,
          expected: expected[row][col],
          received: grid[row][col],
        });
      }
    }
  }

  if (mismatches.length === 0) return { ok: true, code: "ok", grid };
  return { ok: false, code: "mismatch", mismatches, expected, received: grid };
}

export function generateBox({ rows, cols, rng = Math.random } = {}) {
  const finalRows = rows === undefined ? randomInt(LIMITS.minRows, LIMITS.maxRows, rng) : rows;
  const finalCols = cols === undefined ? randomInt(LIMITS.minCols, LIMITS.maxCols, rng) : cols;

  if (!Number.isInteger(finalRows) || finalRows < LIMITS.minRows || finalRows > LIMITS.maxRows) {
    throw new RangeError(`rows must be an integer between ${LIMITS.minRows} and ${LIMITS.maxRows}`);
  }
  if (!Number.isInteger(finalCols) || finalCols < LIMITS.minCols || finalCols > LIMITS.maxCols) {
    throw new RangeError(`cols must be an integer between ${LIMITS.minCols} and ${LIMITS.maxCols}`);
  }

  const grid = Array.from({ length: finalRows }, () => Array(finalCols).fill("."));
  const blockedCol = randomInt(0, finalCols - 2, rng);
  const obstacleRow = randomInt(1, finalRows - 1, rng);
  const fallCol = (blockedCol + 1) % finalCols;

  grid[obstacleRow][blockedCol] = "*";
  grid[obstacleRow - 1][blockedCol] = "#";
  grid[finalRows - 1][fallCol] = "#";

  const reserved = new Set([
    `${obstacleRow},${blockedCol}`,
    `${obstacleRow - 1},${blockedCol}`,
    `${obstacleRow - 1},${blockedCol + 1}`,
    `${finalRows - 1},${fallCol}`,
  ]);

  const free = [];
  for (let row = 0; row < finalRows; row += 1) {
    for (let col = 0; col < finalCols; col += 1) {
      if (!reserved.has(`${row},${col}`)) free.push([row, col]);
    }
  }

  const eligibleStones = free.filter(([row, col]) =>
    row === finalRows - 1 || grid[row + 1][col] === "#" || grid[row + 1][col] === "*",
  );
  shuffle(eligibleStones, rng);

  const extraStones = Math.min(
    randomInt(0, Math.max(0, Math.floor((finalRows * finalCols) / 4)), rng),
    eligibleStones.length,
  );
  for (let index = 0; index < extraStones; index += 1) {
    const [row, col] = eligibleStones[index];
    grid[row][col] = "#";
  }

  const obstaclePool = free.filter(([row, col]) => grid[row][col] === ".");
  const extraObstacles = finalRows * finalCols >= 6 ? randomInt(0, 1, rng) : 0;
  for (let index = 0; index < Math.min(extraObstacles, obstaclePool.length); index += 1) {
    const [row, col] = obstaclePool[index];
    grid[row][col] = "*";
  }

  return { box: grid, rows: finalRows, cols: finalCols };
}