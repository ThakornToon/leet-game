export const LIMITS = { minN: 1, maxN: 40 };

export function squaresUpTo(n) {
  const squares = [];
  for (let root = 1; root * root <= n; root += 1) squares.push(root * root);
  return squares;
}

export function parseAnswer(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (["yes", "y", "true", "ใช่", "ใช"].includes(normalized)) {
    return { ok: true, value: true };
  }
  if (["no", "n", "false", "ไม่ใช่", "ไม่"].includes(normalized)) {
    return { ok: true, value: false };
  }
  return { ok: false, error: "answer" };
}

export function solve(n) {
  const squares = squaresUpTo(n);
  const win = new Array(n + 1).fill(false);
  const winningMoves = Array.from({ length: n + 1 }, () => []);
  const bestMove = new Array(n + 1).fill(null);

  for (let i = 1; i <= n; i += 1) {
    winningMoves[i] = squares.filter((square) => square <= i && !win[i - square]);
    win[i] = winningMoves[i].length > 0;
    bestMove[i] = winningMoves[i][0] ?? null;
  }

  return {
    n,
    squares,
    win,
    winningMoves,
    bestMove,
    answer: win[n],
    winner: win[n] ? "Alice" : "Bob",
  };
}

function buildSolution(n, win, squares) {
  const moves = [];
  let current = n;
  let player = 1;

  while (current > 0) {
    const options = squares.filter((square) => square <= current);
    const move = win[current]
      ? options.find((square) => !win[current - square]) ?? options[0]
      : options[0];
    const next = current - move;
    moves.push({
      player,
      square: move,
      from: current,
      to: next,
      winning: win[current] && !win[next],
    });
    current = next;
    player = 3 - player;
  }

  return moves;
}

export function buildSteps(n) {
  const solved = solve(n);
  const { squares, win, winningMoves, bestMove } = solved;
  const blank = Array(n + 1).fill(null);

  const steps = [{
    kind: "intro",
    n,
    squares,
    dpBefore: blank.slice(),
    dpAfter: blank.slice(),
    answer: null,
  }];
  steps[0].dpBefore[0] = false;
  steps[0].dpAfter[0] = false;

  for (let i = 1; i <= n; i += 1) {
    const dpBefore = Array.from({ length: n + 1 }, (_, index) => (index < i ? win[index] : null));
    const dpAfter = Array.from({ length: n + 1 }, (_, index) => (index <= i ? win[index] : null));
    const candidates = squares
      .filter((square) => square <= i)
      .map((square) => ({
        square,
        next: i - square,
        nextWin: win[i - square],
        wins: !win[i - square],
        best: bestMove[i] === square && !win[i - square],
      }));

    steps.push({
      kind: "dp",
      i,
      n,
      squares,
      dpBefore,
      dpAfter,
      candidates,
      winningMoves: winningMoves[i],
      bestMove: bestMove[i],
      dpValue: win[i],
    });
  }

  steps.push({
    kind: "done",
    n,
    squares,
    dp: win.slice(),
    winningMoves: winningMoves[n],
    bestMove: bestMove[n],
    answer: win[n],
    winner: win[n] ? "Alice" : "Bob",
    solution: buildSolution(n, win, squares),
  });

  return {
    n,
    steps,
    answer: win[n],
    winner: win[n] ? "Alice" : "Bob",
    win,
    squares,
  };
}

export function randomN(maxN, rng = Math.random) {
  return LIMITS.minN + Math.floor(rng() * (maxN - LIMITS.minN + 1));
}