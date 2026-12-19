export const MIN_N = 1;
export const MAX_N = 30;

export function normalizeStartingNumber(input = {}) {
  const n = typeof input === "number" ? input : input?.n;
  if (!Number.isInteger(n) || n < MIN_N || n > MAX_N) {
    return { ok: false, error: "n" };
  }
  return { ok: true, n };
}

// Inclusive ceiling: draw a random n in [MIN_N, cap], never forcing the cap.
export function randomizeDivisorGameN(cap = MAX_N) {
  const upper = Math.max(MIN_N, Math.min(MAX_N, Number(cap) || MAX_N));
  return Math.floor(Math.random() * (upper - MIN_N + 1)) + MIN_N;
}

export function solveDivisorGame(input = {}) {
  const normalized = normalizeStartingNumber(input);
  if (!normalized.ok) throw new TypeError(`invalid starting number: ${normalized.error}`);
  const { n } = normalized;
  const dp = Array(n + 1).fill(false);
  const movesByN = Array.from({ length: n + 1 }, () => []);

  for (let current = 1; current <= n; current += 1) {
    for (let x = 1; x < current; x += 1) {
      if (current % x !== 0) continue;
      const to = current - x;
      movesByN[current].push({ x, to, nextWin: dp[to], wins: !dp[to] });
    }
    dp[current] = movesByN[current].some((move) => move.wins);
  }

  return { n, dp, movesByN, answer: dp[n] };
}

function optimalPlayPath(solution) {
  const { n, dp, movesByN } = solution;
  const path = [];
  let current = n;
  let player = "Alice";

  while (current > 1) {
    const candidates = movesByN[current];
    const chosen = dp[current] ? candidates.find((move) => move.wins) : candidates.at(-1);
    path.push({
      player,
      from: current,
      x: chosen.x,
      to: chosen.to,
      fromWin: dp[current],
      toWin: dp[chosen.to],
    });
    current = chosen.to;
    player = player === "Alice" ? "Bob" : "Alice";
  }

  return path;
}

// One step per starting number, filled in increasing order. `before`/`dp`
// hold only the rows up to and including the current number so an early
// step never leaks values it has not computed yet.
export function buildSteps(input = {}) {
  const solution = solveDivisorGame(input);
  const { n, dp, movesByN } = solution;
  const path = optimalPlayPath(solution);
  const snapshot = (knownThrough) => dp.map((value, index) => (
    index >= 1 && index <= knownThrough ? value : null
  ));
  const steps = [{
    kind: "intro",
    n,
    current: null,
    dp: snapshot(0),
    candidates: [],
    value: null,
    winningMove: null,
    answer: null,
    path: [],
    winner: null,
  }];

  for (let current = 1; current <= n; current += 1) {
    const candidates = movesByN[current];
    steps.push({
      kind: "evaluate",
      n,
      current,
      before: snapshot(current - 1),
      dp: snapshot(current),
      candidates,
      value: dp[current],
      winningMove: candidates.find((move) => move.wins) ?? null,
      answer: null,
      path: [],
      winner: null,
    });
  }

  steps.push({
    kind: "done",
    n,
    current: n,
    before: snapshot(n),
    dp: snapshot(n),
    candidates: movesByN[n],
    value: dp[n],
    winningMove: movesByN[n].find((move) => move.wins) ?? null,
    answer: solution.answer,
    path,
    winner: path.at(-1)?.player ?? "Bob",
  });
  return steps;
}