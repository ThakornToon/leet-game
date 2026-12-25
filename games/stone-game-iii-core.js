// Stone Game III (#1406)
// Alice/Bob take 1-3 piles from the front. dp[i] is the best score
// difference (current player - opponent) from pile i onward.

export const LIMITS = Object.freeze({
  minN: 1,
  maxN: 12,
  minValue: -20,
  maxValue: 20,
});

export function parseAnswer(value) {
  const text = String(value ?? "").trim().toLowerCase();
  if (text === "") return { ok: false, error: "empty" };
  if (["alice", "alice wins"].includes(text)) return { ok: true, value: "Alice" };
  if (["bob", "bob wins"].includes(text)) return { ok: true, value: "Bob" };
  if (["tie", "เสมอ"].includes(text)) return { ok: true, value: "Tie" };
  return { ok: false, error: "invalid" };
}

export function solve(piles) {
  const values = piles.map(Number);
  const n = values.length;
  if (n === 0) throw new RangeError("piles must not be empty");
  const suffix = Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i -= 1) suffix[i] = suffix[i + 1] + values[i];
  const dp = Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i -= 1) {
    let best = -Infinity;
    for (let k = 1; k <= 3 && i + k <= n; k += 1) {
      const gain = suffix[i] - suffix[i + k];
      best = Math.max(best, gain - dp[i + k]);
    }
    dp[i] = best;
  }
  const diff = dp[0];
  const total = suffix[0];
  return {
    dp,
    diff,
    total,
    alice: (total + diff) / 2,
    bob: (total - diff) / 2,
    winner: diff > 0 ? "Alice" : diff < 0 ? "Bob" : "Tie",
    answer: diff > 0 ? "Alice" : diff < 0 ? "Bob" : "Tie",
  };
}

export function buildSteps(piles) {
  const values = piles.map(Number);
  const n = values.length;
  if (n === 0) throw new RangeError("piles must not be empty");
  const suffix = Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i -= 1) suffix[i] = suffix[i + 1] + values[i];

  const steps = [];
  steps.push({
    kind: "intro",
    piles: values.slice(),
    n,
    suffix: suffix.slice(),
    dp: Array(n + 1).fill(null),
    diff: null,
    total: suffix[0],
    alice: null,
    bob: null,
    winner: null,
    answer: null,
    tie: false,
    moves: [],
  });

  const dp = Array(n + 1).fill(0);
  const dpBefore = Array(n + 1).fill(null);
  for (let i = n - 1; i >= 0; i -= 1) {
    const candidates = [];
    let best = -Infinity;
    let bestK = null;
    for (let k = 1; k <= 3 && i + k <= n; k += 1) {
      const gain = suffix[i] - suffix[i + k];
      const nextDp = dp[i + k];
      const value = gain - nextDp;
      candidates.push({
        k,
        start: i,
        end: i + k - 1,
        gain,
        next: i + k,
        nextDp,
        value,
      });
      if (value > best) {
        best = value;
        bestK = k;
      }
    }
    const tie = candidates.filter((candidate) => candidate.value === best).length > 1;
    const dpAfter = dpBefore.slice();
    dpAfter[i] = best;
    dp[i] = best;
    steps.push({
      kind: "dp",
      piles: values.slice(),
      n,
      index: i,
      suffix: suffix[i],
      candidates,
      bestK,
      tie,
      dpBefore: dpBefore.slice(),
      dpAfter,
      dp: dpAfter.slice(),
      isLast: i === 0,
    });
    dpBefore[i] = best;
  }

  const moves = [];
  let index = 0;
  let player = 0; // 0 = Alice, 1 = Bob
  while (index < n) {
    let best = -Infinity;
    let bestK = null;
    for (let k = 1; k <= 3 && index + k <= n; k += 1) {
      const gain = suffix[index] - suffix[index + k];
      const value = gain - dp[index + k];
      if (value > best) {
        best = value;
        bestK = k;
      }
    }
    const gain = suffix[index] - suffix[index + bestK];
    moves.push({
      player: player === 0 ? "Alice" : "Bob",
      k: bestK,
      index,
      next: index + bestK,
      gain,
    });
    index += bestK;
    player ^= 1;
  }

  const diff = dp[0];
  const total = suffix[0];
  const alice = (total + diff) / 2;
  const bob = (total - diff) / 2;
  const winner = diff > 0 ? "Alice" : diff < 0 ? "Bob" : "Tie";
  steps.push({
    kind: "done",
    piles: values.slice(),
    n,
    suffix: suffix.slice(),
    dp: dp.slice(),
    diff,
    total,
    alice,
    bob,
    winner,
    answer: winner,
    tie: diff === 0,
    moves,
  });

  return { steps, answer: winner, diff, total, alice, bob, moves };
}

export function randomPiles(n, rng = Math.random, minValue = LIMITS.minValue, maxValue = LIMITS.maxValue) {
  const safeN = Math.min(LIMITS.maxN, Math.max(LIMITS.minN, Math.floor(n)));
  const min = Math.min(minValue, maxValue);
  const max = Math.max(minValue, maxValue);
  return Array.from({ length: safeN }, () => Math.floor(rng() * (max - min + 1)) + min);
}