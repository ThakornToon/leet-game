export const LIMITS = {
  minRows: 1,
  maxRows: 8,
  minLength: 1,
  maxLength: 24,
  defaultMaxRows: 8,
  defaultMaxLength: 24,
};

export const DEFAULT_PROBLEM = {
  encodedText: "iveo    eed   l te   olc",
  rows: 4,
};

const PHRASES = [
  "a",
  "hi",
  "cipher",
  "hello world",
  "i love leetcode",
  "matrix diagonal",
  "read the diagonals",
  "spaces inside text",
  "stack and queue",
  "alice and bob",
  "the quick brown fox",
  "decode the slanted ciphertext",
];

function randomInt(minimum, maximum, random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

export function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function diagonalOrder(rows, cols) {
  const order = [];
  if (rows < 1 || cols < 1) return order;
  // The official scan starts every diagonal on row 0, then walks down-right.
  for (let startCol = 0; startCol < cols; startCol += 1) {
    for (let row = 0, col = startCol; row < rows && col < cols; row += 1, col += 1) {
      order.push({ row, col, key: startCol });
    }
  }
  return order;
}

export function buildMatrix(encodedText, rows) {
  if (!Number.isInteger(rows) || rows < 1) {
    throw new Error("rows must be a positive integer");
  }
  const length = encodedText.length;
  if (length === 0) {
    return { rows, cols: 0, matrix: Array.from({ length: rows }, () => []) };
  }
  if (length % rows !== 0) {
    throw new Error("encodedText length must be divisible by rows");
  }
  const cols = length / rows;
  if (cols < 1) throw new Error("encodedText is too short for rows");
  const matrix = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => encodedText[row * cols + col]),
  );
  return { rows, cols, matrix };
}

export function decodeCiphertext(encodedText, rows) {
  const { matrix } = buildMatrix(encodedText, rows);
  const order = diagonalOrder(rows, matrix[0]?.length ?? 0);
  let raw = "";
  for (const { row, col } of order) raw += matrix[row][col];
  return trimTrailing(raw);
}

export function trimTrailing(value) {
  return value.replace(/ +$/, "");
}

export function makeEncoded(originalText, rows, cols, startOffset = 0) {
  if (!Number.isInteger(rows) || rows < 1) throw new Error("rows must be a positive integer");
  if (!Number.isInteger(cols) || cols < 1) throw new Error("cols must be a positive integer");
  if (startOffset !== 0) throw new Error("startOffset must be 0 for this encoding");
  const order = diagonalOrder(rows, cols);
  if (originalText.length > order.length) {
    throw new Error("originalText does not fit the matrix");
  }
  const matrix = Array.from({ length: rows }, () => Array(cols).fill(" "));
  order.slice(0, originalText.length).forEach(({ row, col }, index) => {
    matrix[row][col] = originalText[index];
  });
  return {
    encodedText: matrix.map((row) => row.join("")).join(""),
    matrix,
    order,
    startOffset,
  };
}

function groupDiagonals(order) {
  const diagonals = [];
  for (const cell of order) {
    let diagonal = diagonals.find((item) => item.key === cell.key);
    if (!diagonal) {
      diagonal = { key: cell.key, cells: [] };
      diagonals.push(diagonal);
    }
    diagonal.cells.push(cell);
  }
  return diagonals;
}

export function buildSteps(encodedText, rows) {
  const { matrix, cols } = buildMatrix(encodedText, rows);
  const order = diagonalOrder(rows, cols);
  const diagonals = groupDiagonals(order);
  const fullRaw = order.map(({ row, col }) => matrix[row][col]).join("");
  const answer = trimTrailing(fullRaw);
  const leadingSpaces = fullRaw.length - fullRaw.trimStart().length;
  const trailingSpaces = fullRaw.length - trimTrailing(fullRaw).length;
  const shared = { encodedText, rows, cols, matrix, order, diagonals };

  const steps = [
    {
      ...shared,
      kind: "intro",
      diagonal: 0,
      totalDiagonals: diagonals.length,
      outputBefore: "",
      outputAfter: "",
      added: "",
      raw: "",
      leadingSpaces,
      trailingSpaces,
      answer: null,
    },
  ];

  let output = "";
  diagonals.forEach((diagonal, index) => {
    const cells = diagonal.cells.map(({ row, col, key }) => ({
      row,
      col,
      key,
      char: matrix[row][col],
      orderIndex: order.findIndex((item) => item.row === row && item.col === col),
    }));
    const outputBefore = output;
    for (const cell of cells) output += cell.char;
    steps.push({
      ...shared,
      kind: "diagonal",
      diagonal: index + 1,
      totalDiagonals: diagonals.length,
      key: diagonal.key,
      cells,
      outputBefore,
      outputAfter: output,
      added: cells.map((cell) => cell.char).join(""),
      raw: output,
      leadingSpaces: 0,
      trailingSpaces: 0,
      answer: null,
    });
  });

  steps.push({
    ...shared,
    kind: "done",
    diagonal: diagonals.length,
    totalDiagonals: diagonals.length,
    outputBefore: fullRaw,
    outputAfter: fullRaw,
    added: "",
    raw: fullRaw,
    leadingSpaces,
    trailingSpaces,
    answer,
  });

  return { steps, answer, raw: fullRaw, leadingSpaces, trailingSpaces, rows, cols, matrix, order, diagonals };
}

export function generateRandomProblem(maxRows = LIMITS.defaultMaxRows, maxLength = LIMITS.defaultMaxLength, random = Math.random) {
  if (!Number.isInteger(maxRows) || maxRows < LIMITS.minRows || maxRows > LIMITS.maxRows) {
    throw new Error(`maxRows must be an integer from ${LIMITS.minRows} to ${LIMITS.maxRows}`);
  }
  if (!Number.isInteger(maxLength) || maxLength < LIMITS.minLength || maxLength > LIMITS.maxLength) {
    throw new Error(`maxLength must be an integer from ${LIMITS.minLength} to ${LIMITS.maxLength}`);
  }
  const rows = randomInt(LIMITS.minRows, maxRows, random);
  const choices = PHRASES.filter((phrase) => phrase.length <= maxLength);
  const pool = choices.length > 0 ? choices : ["a"];
  const originalText = pool[Math.floor(random() * pool.length)];
  // The official scan reads only the top-row diagonals (rows + cols - 1 cells),
  // so make sure those cells can hold the whole text; the rest of the matrix is padding.
  const cols = Math.max(2, originalText.length - rows + 1);
  const made = makeEncoded(originalText, rows, cols);
  return {
    encodedText: made.encodedText,
    rows,
    cols,
    answer: originalText,
    startOffset: 0,
  };
}