export const LIMITS = {
  minRows: 3,
  maxRows: 8,
  minCols: 3,
  maxCols: 8,
  maxSpecial: 2,
  emptyChance: 0.25,
  oneChance: 0.35,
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
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function shuffle(items, rng) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function range(start, end) {
  const values = [];
  for (let value = start; value <= end; value += 1) values.push(value);
  return values;
}

export function countRowSums(matrix) {
  return matrix.map((row) => row.reduce((sum, value) => sum + (value === 1 ? 1 : 0), 0));
}

export function countColSums(matrix) {
  const cols = matrix.length ? matrix[0].length : 0;
  const sums = Array(cols).fill(0);
  for (const row of matrix) {
    for (let col = 0; col < cols; col += 1) sums[col] += row[col] === 1 ? 1 : 0;
  }
  return sums;
}

export function findSpecialPositions(matrix) {
  const rowSums = countRowSums(matrix);
  const colSums = countColSums(matrix);
  const positions = [];
  for (let row = 0; row < matrix.length; row += 1) {
    for (let col = 0; col < matrix[row].length; col += 1) {
      if (matrix[row][col] === 1 && rowSums[row] === 1 && colSums[col] === 1) {
        positions.push([row, col]);
      }
    }
  }
  return positions;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function makeBoard(rows, cols, rng, probability) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (rng() < probability ? 1 : 0)),
  );
}

function isInteresting(matrix) {
  const flat = matrix.flat();
  if (!flat.includes(0) || !flat.includes(1)) return false;
  return findSpecialPositions(matrix).length <= LIMITS.maxSpecial;
}

export function generateBoard({ maxRows = LIMITS.maxRows, maxCols = LIMITS.maxCols, rng = Math.random } = {}) {
  const topRows = clamp(maxRows, LIMITS.minRows, LIMITS.maxRows);
  const topCols = clamp(maxCols, LIMITS.minCols, LIMITS.maxCols);
  const rows = randomInt(LIMITS.minRows, topRows, rng);
  const cols = randomInt(LIMITS.minCols, topCols, rng);
  const wantZero = rng() < LIMITS.emptyChance;

  let fallbackZero = null;
  let fallbackSome = null;

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const matrix = makeBoard(rows, cols, rng, LIMITS.oneChance);
    if (!isInteresting(matrix)) continue;
    const special = findSpecialPositions(matrix);
    const candidate = { matrix, rows, cols, special };
    if (special.length === 0) {
      fallbackZero = candidate;
      if (wantZero) return candidate;
    } else {
      fallbackSome = candidate;
      if (!wantZero) return candidate;
    }
  }

  // Very small boards can be unlucky; a single centre 1 always gives a valid board.
  const fallback = Array.from({ length: rows }, () => Array(cols).fill(0));
  const middleRow = Math.floor(rows / 2);
  const middleCol = Math.floor(cols / 2);
  fallback[middleRow][middleCol] = 1;
  return { matrix: fallback, rows, cols, special: findSpecialPositions(fallback) };
}

export function buildSteps(matrix) {
  const rows = matrix.length;
  const cols = rows ? matrix[0].length : 0;
  const rowSums = countRowSums(matrix);
  const colSums = countColSums(matrix);
  const allSpecial = findSpecialPositions(matrix);
  const steps = [
    {
      type: "intro",
      rows,
      cols,
      matrix,
      rowSums,
      colSums,
      rowMarks: [],
      colMarks: [],
      candidate: null,
      specialSoFar: [],
      specialCount: 0,
    },
  ];

  for (let row = 0; row < rows; row += 1) {
    const ones = [];
    for (let col = 0; col < cols; col += 1) if (matrix[row][col] === 1) ones.push(col);
    const candidate = rowSums[row] === 1 ? [row, ones[0]] : null;
    steps.push({
      type: "row",
      rows,
      cols,
      matrix,
      rowSums,
      colSums,
      row,
      rowSum: rowSums[row],
      ones,
      candidate,
      candidatePassesColumn: candidate ? colSums[candidate[1]] === 1 : false,
      rowMarks: range(0, row),
      colMarks: [],
      specialSoFar: [],
      specialCount: 0,
    });
  }

  for (let col = 0; col < cols; col += 1) {
    const ones = [];
    for (let row = 0; row < rows; row += 1) if (matrix[row][col] === 1) ones.push(row);
    const candidate = colSums[col] === 1 ? [ones[0], col] : null;
    steps.push({
      type: "col",
      rows,
      cols,
      matrix,
      rowSums,
      colSums,
      col,
      colSum: colSums[col],
      ones,
      candidate,
      candidatePassesRow: candidate ? rowSums[candidate[0]] === 1 : false,
      rowMarks: range(0, rows - 1),
      colMarks: range(0, col),
      specialSoFar: allSpecial.filter(([row, colIndex]) => colIndex <= col),
      specialCount: allSpecial.filter(([row, colIndex]) => colIndex <= col).length,
    });
  }

  steps.push({
    type: "done",
    rows,
    cols,
    matrix,
    rowSums,
    colSums,
    rowMarks: range(0, rows - 1),
    colMarks: range(0, cols - 1),
    candidate: null,
    specialSoFar: allSpecial,
    specialCount: allSpecial.length,
    rowCandidateCount: rowSums.filter((sum) => sum === 1).length,
    colCandidateCount: colSums.filter((sum) => sum === 1).length,
    candidateCount: rowSums.filter((sum) => sum === 1).length + colSums.filter((sum) => sum === 1).length - allSpecial.length,
    rejectedCount: rowSums.filter((sum) => sum === 1).length + colSums.filter((sum) => sum === 1).length - allSpecial.length * 2,
  });

  return steps;
}

export function parseAnswer(raw, expectedCount) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, code: "empty" };

  if (/^(none|no special positions?|ไม่มี|ไม่มีตำแหน่งพิเศษ)$/i.test(text)) {
    return expectedCount === 0
      ? { ok: true, code: "ok" }
      : { ok: false, code: "count", expected: expectedCount, received: 0 };
  }

  if (!/^-?\d+$/.test(text)) return { ok: false, code: "notInteger" };
  const value = Number(text);
  if (value < 0) return { ok: false, code: "negative" };
  if (value !== expectedCount) return { ok: false, code: "count", expected: expectedCount, received: value };
  return { ok: true, code: "ok" };
}