export const LIMITS = Object.freeze({ minN: 1, maxN: 10, minValue: 1, maxValue: 99 });

export const DEFAULT_N = 6;
export const DEFAULT_ALICE = Object.freeze([7, 4, 9, 2, 6, 5]);
export const DEFAULT_BOB = Object.freeze([2, 8, 3, 9, 1, 7]);

function randomInt(minimum, maximum, rng) {
  return Math.floor(rng() * (maximum - minimum + 1)) + minimum;
}

function clamp(value, fallback, minimum, maximum) {
  const parsed = Math.trunc(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

function normalizeValues(values, size, label) {
  if (!Array.isArray(values) || values.length !== size) {
    throw new RangeError(`${label} must contain exactly ${size} entries`);
  }
  return values.map((raw) => {
    const value = Number(raw);
    if (!Number.isInteger(value) || value < LIMITS.minValue || value > LIMITS.maxValue) {
      throw new RangeError(`every ${label} value must be an integer between ${LIMITS.minValue} and ${LIMITS.maxValue}`);
    }
    return value;
  });
}

export function normalizeBoard(n, aliceValues, bobValues) {
  const size = Number(n);
  if (!Number.isInteger(size) || size < LIMITS.minN || size > LIMITS.maxN) {
    throw new RangeError(`n must be an integer between ${LIMITS.minN} and ${LIMITS.maxN}`);
  }
  const alice = normalizeValues(aliceValues, size, "alice");
  const bob = normalizeValues(bobValues, size, "bob");
  return {
    n: size,
    alice,
    bob,
    totalAlice: alice.reduce((sum, value) => sum + value, 0),
    totalBob: bob.reduce((sum, value) => sum + value, 0),
  };
}

/**
 * Build the greedy walkthrough for Stone Game VI.
 *
 * Taking a stone gives the current player a[i] and denies the opponent b[i],
 * so the net gain of a stone is a[i] + b[i]. Both players therefore take the
 * remaining stone with the largest a[i] + b[i]; Alice takes the 1st, 3rd, 5th
 * entries of that order and Bob takes the 2nd, 4th, 6th entries. Stones with
 * equal a+b may be ordered freely — swapping adjacent tied stones only swaps
 * them between the players and leaves the final score difference unchanged.
 */
export function buildSteps(boardInput) {
  const board = normalizeBoard(boardInput.n, boardInput.alice, boardInput.bob);
  const { n, alice, bob } = board;
  const order = Array.from({ length: n }, (_, index) => index).sort((left, right) => {
    const diff = bob[right] + alice[right] - (bob[left] + alice[left]);
    return diff !== 0 ? diff : left - right;
  });

  const picks = [];
  let aliceScore = 0;
  let bobScore = 0;
  for (let k = 0; k < n; k += 1) {
    const index = order[k];
    const player = k % 2 === 0 ? "Alice" : "Bob";
    if (player === "Alice") aliceScore += alice[index];
    else bobScore += bob[index];
    picks.push({
      k,
      rank: k + 1,
      index,
      alice: alice[index],
      bob: bob[index],
      sum: alice[index] + bob[index],
      player,
      aliceScore,
      bobScore,
      difference: aliceScore - bobScore,
      remainingCount: n - k - 1,
      order: order.slice(),
      remainingOrder: order.slice(k + 1),
      candidateOrder: order.slice(k),
    });
  }

  const answer = aliceScore > bobScore;
  const tie = aliceScore === bobScore;
  const winner = tie ? "Tie" : aliceScore > bobScore ? "Alice" : "Bob";
  const intro = {
    kind: "intro",
    n,
    alice: alice.slice(),
    bob: bob.slice(),
    totalAlice: board.totalAlice,
    totalBob: board.totalBob,
    order: order.slice(),
    picks,
    currentK: -1,
    aliceScore: 0,
    bobScore: 0,
    answer: null,
  };
  const pickSteps = picks.map((pick) => ({ ...pick, kind: "pick", currentK: pick.k, picks, n }));
  const done = {
    kind: "done",
    n,
    alice: alice.slice(),
    bob: bob.slice(),
    totalAlice: board.totalAlice,
    totalBob: board.totalBob,
    order: order.slice(),
    picks,
    currentK: n,
    aliceScore,
    bobScore,
    difference: aliceScore - bobScore,
    answer,
    tie,
    winner,
  };

  return { n, alice, bob, order, picks, steps: [intro, ...pickSteps, done], answer, tie, winner, totalAlice: board.totalAlice, totalBob: board.totalBob };
}

export function randomizeBoard(rng = Math.random, maxN = LIMITS.maxN, maxValue = LIMITS.maxValue) {
  const safeMaxN = clamp(maxN, LIMITS.maxN, LIMITS.minN, LIMITS.maxN);
  const safeMaxValue = clamp(maxValue, LIMITS.maxValue, LIMITS.minValue, LIMITS.maxValue);
  const n = randomInt(LIMITS.minN, safeMaxN, rng);
  const alice = Array.from({ length: n }, () => randomInt(LIMITS.minValue, safeMaxValue, rng));
  const bob = Array.from({ length: n }, () => randomInt(LIMITS.minValue, safeMaxValue, rng));
  return { n, alice, bob };
}

export function parseAnswer(raw) {
  const text = String(raw ?? "").trim().toLowerCase();
  if (["yes", "y", "true", "ใช่", "ใช"].includes(text)) return { ok: true, value: true };
  if (["no", "n", "false", "ไม่", "ไม่ใช่"].includes(text)) return { ok: true, value: false };
  if (["เสมอ", "tie", "draw"].includes(text)) return { ok: false, code: "tie" };
  return { ok: false, code: "answer" };
}