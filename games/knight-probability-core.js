export const MIN_N = 2;
export const MAX_N = 8;
export const MIN_K = 1;
export const MAX_K = 10;

export const KNIGHT_MOVES = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

export function createBoard(size, fill = 0) {
  return Array.from({ length: size }, () => Array(size).fill(fill));
}

export function cloneBoard(board) {
  return board.map((row) => [...row]);
}

function inBounds(size, row, col) {
  return row >= 0 && row < size && col >= 0 && col < size;
}

function sumBoard(board) {
  return board.reduce(
    (total, row) => total + row.reduce((sum, value) => sum + value, 0),
    0,
  );
}

function pickHot(board) {
  let hot = { row: 0, col: 0, value: -1 };
  for (let row = 0; row < board.length; row += 1) {
    for (let col = 0; col < board[row].length; col += 1) {
      if (board[row][col] > hot.value) hot = { row, col, value: board[row][col] };
    }
  }
  return hot;
}

function incomingFor(board, row, col) {
  const incoming = [];
  for (const [dr, dc] of KNIGHT_MOVES) {
    const nr = row + dr;
    const nc = col + dc;
    if (inBounds(board.length, nr, nc) && board[nr][nc] > 0) {
      incoming.push({ row: nr, col: nc, value: board[nr][nc] });
    }
  }
  return incoming;
}

export function buildSteps({ n, k, startRow, startCol }) {
  const size = Math.min(MAX_N, Math.max(MIN_N, Number.isFinite(n) ? Math.trunc(n) : MIN_N));
  const moves = Math.min(MAX_K, Math.max(MIN_K, Number.isFinite(k) ? Math.trunc(k) : MIN_K));
  const row = Math.min(size - 1, Math.max(0, Number.isFinite(startRow) ? Math.trunc(startRow) : 0));
  const col = Math.min(size - 1, Math.max(0, Number.isFinite(startCol) ? Math.trunc(startCol) : 0));

  let probabilities = createBoard(size, 0);
  probabilities[row][col] = 1;

  const steps = [
    {
      kind: "intro",
      move: 0,
      maxMove: moves,
      n: size,
      startRow: row,
      startCol: col,
      prev: cloneBoard(probabilities),
      next: cloneBoard(probabilities),
      remaining: 1,
      fellOff: 0,
      hot: { row, col, value: 1, incoming: [] },
    },
  ];

  for (let move = 1; move <= moves; move += 1) {
    const next = createBoard(size, 0);
    let fellOff = 0;

    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const value = probabilities[r][c];
        if (value === 0) continue;
        for (const [dr, dc] of KNIGHT_MOVES) {
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(size, nr, nc)) next[nr][nc] += value / 8;
          else fellOff += value / 8;
        }
      }
    }

    const hot = pickHot(next);
    steps.push({
      kind: move === moves ? "done" : "move",
      move,
      maxMove: moves,
      n: size,
      startRow: row,
      startCol: col,
      prev: cloneBoard(probabilities),
      next: cloneBoard(next),
      remaining: sumBoard(next),
      fellOff,
      hot: {
        row: hot.row,
        col: hot.col,
        value: hot.value,
        incoming: incomingFor(probabilities, hot.row, hot.col),
      },
    });

    probabilities = next;
  }

  return steps;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function randomizeParams({ n = randomInt(3, 6), k = randomInt(2, 6) } = {}) {
  const safeN = Math.min(MAX_N, Math.max(MIN_N, Math.trunc(n)));
  const safeK = Math.min(MAX_K, Math.max(MIN_K, Math.trunc(k)));
  return {
    n: safeN,
    k: safeK,
    startRow: randomInt(0, safeN - 1),
    startCol: randomInt(0, safeN - 1),
  };
}