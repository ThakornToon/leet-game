export const LIMITS = {
  minN: 1,
  maxN: 12,
  minValue: 1,
  maxValue: 99,
  defaultMaxN: 12,
  defaultMaxValue: 40,
};

export const DEFAULT_VALUES = [3, 1, 2, 4, 6, 5];

export function createRng(seed) {
  let state = seed >>> 0;
  return function rng() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(minimum, maximum, random = Math.random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

export function residueOf(value) {
  return ((value % 3) + 3) % 3;
}

export function classify(values) {
  const counts = [0, 0, 0];
  const residues = values.map(residueOf);
  for (const residue of residues) counts[residue] += 1;
  return { counts, residues };
}

export function decide(counts) {
  const [c0, c1, c2] = counts;
  const even = c0 % 2 === 0;
  const both = c1 > 0 && c2 > 0;
  const diff = Math.abs(c1 - c2);
  const spread = diff > 2;
  const rule = even ? "both" : "spread";
  const aliceWins = even ? both : spread;
  return { c0, c1, c2, even, both, diff, spread, rule, aliceWins };
}

export function simulateStart(counts, firstType) {
  const total = counts[0] + counts[1] + counts[2];
  const remaining = [...counts];
  if (remaining[firstType] === 0) {
    return {
      firstType,
      aliceWins: false,
      moves: [],
      finalCounts: remaining,
      currentSum: 0,
      reason: "no-first-type",
    };
  }

  remaining[firstType] -= 1;
  const moves = [
    {
      player: "Alice",
      type: firstType,
      sumBefore: 0,
      sumAfter: firstType,
      remainingBefore: [...counts],
      remainingAfter: [...remaining],
      safe: true,
      skip: false,
    },
  ];
  let currentSum = firstType;
  let aliceTurn = false; // Bob's turn after Alice's first move

  for (let move = 1; move < total; move += 1) {
    const player = aliceTurn ? "Alice" : "Bob";
    const safeType = currentSum === 1 ? 1 : 2;
    const hasSafe = remaining[safeType] > 0;
    const hasZero = remaining[0] > 0;
    const remainingBefore = [...remaining];

    if (hasSafe) {
      const sumBefore = currentSum;
      remaining[safeType] -= 1;
      currentSum = (currentSum + safeType) % 3;
      moves.push({
        player,
        type: safeType,
        sumBefore,
        sumAfter: currentSum,
        remainingBefore,
        remainingAfter: [...remaining],
        safe: true,
        skip: false,
      });
    } else if (hasZero) {
      remaining[0] -= 1;
      moves.push({
        player,
        type: 0,
        sumBefore: currentSum,
        sumAfter: currentSum,
        remainingBefore,
        remainingAfter: [...remaining],
        safe: false,
        skip: true,
      });
    } else {
      return {
        firstType,
        aliceWins: !aliceTurn,
        moves,
        finalCounts: remaining,
        currentSum,
        loser: player,
        reason: "no-safe-move",
      };
    }

    aliceTurn = !aliceTurn;
  }

  return {
    firstType,
    aliceWins: false,
    moves,
    finalCounts: remaining,
    currentSum,
    loser: "Bob",
    reason: "stones-empty",
  };
}

export function simulateBoth(counts) {
  const start1 = simulateStart(counts, 1);
  const start2 = simulateStart(counts, 2);
  const aliceWins = start1.aliceWins || start2.aliceWins;
  return {
    counts: [...counts],
    start1,
    start2,
    aliceWins,
    winningStart: aliceWins ? (start1.aliceWins ? 1 : 2) : 0,
  };
}

export function isValidValues(values, n = values?.length) {
  return (
    Array.isArray(values) &&
    Number.isInteger(n) &&
    n === values.length &&
    n >= 1 &&
    values.every((value) => Number.isInteger(value))
  );
}

export function buildSteps({ n, values }) {
  if (!isValidValues(values, n)) {
    throw new Error("Stone Game IX needs a non-empty array of integers whose length is n.");
  }
  const { counts, residues } = classify(values);
  const indices = [[], [], []];
  residues.forEach((residue, index) => indices[residue].push(index));
  const result = decide(counts);
  const simulation = simulateBoth(counts);
  const base = {
    n,
    values: [...values],
    residues,
    finalCounts: counts,
    answer: null,
  };
  const revealed = (upto) => [0, 1, 2].map((residue) => (residue <= upto ? counts[residue] : null));
  const steps = [
    { ...base, kind: "intro", counts: [null, null, null] },
    ...[0, 1, 2].map((residue) => ({
      ...base,
      kind: "count",
      residue,
      count: counts[residue],
      indices: indices[residue],
      counts: revealed(residue),
      answer: null,
    })),
    {
      ...base,
      kind: "parity",
      counts,
      c0: counts[0],
      c1: counts[1],
      c2: counts[2],
      even: result.even,
      rule: result.rule,
      both: result.both,
      diff: result.diff,
      spread: result.spread,
      simulation,
      start1: simulation.start1,
      start2: simulation.start2,
      winningStart: simulation.winningStart,
      aliceWins: simulation.aliceWins,
      condition: null,
      answer: null,
    },
    {
      ...base,
      kind: "decide",
      counts,
      c0: counts[0],
      c1: counts[1],
      c2: counts[2],
      even: result.even,
      rule: result.rule,
      both: result.both,
      diff: result.diff,
      spread: result.spread,
      simulation,
      start1: simulation.start1,
      start2: simulation.start2,
      winningStart: simulation.winningStart,
      aliceWins: simulation.aliceWins,
      condition: simulation.aliceWins,
      answer: simulation.aliceWins,
    },
    {
      ...base,
      kind: "done",
      counts,
      c0: counts[0],
      c1: counts[1],
      c2: counts[2],
      even: result.even,
      rule: result.rule,
      both: result.both,
      diff: result.diff,
      spread: result.spread,
      simulation,
      start1: simulation.start1,
      start2: simulation.start2,
      winningStart: simulation.winningStart,
      aliceWins: simulation.aliceWins,
      condition: simulation.aliceWins,
      answer: simulation.aliceWins,
    },
  ];

  return { steps, answer: simulation.aliceWins, n, counts, residues };
}

export function generateRandomProblem(maxN = LIMITS.defaultMaxN, maxValue = LIMITS.defaultMaxValue, random = Math.random) {
  if (!Number.isInteger(maxN) || maxN < LIMITS.minN || maxN > LIMITS.maxN) {
    throw new Error(`maxN must be an integer from ${LIMITS.minN} to ${LIMITS.maxN}.`);
  }
  if (!Number.isInteger(maxValue) || maxValue < LIMITS.minValue || maxValue > LIMITS.maxValue) {
    throw new Error(`maxValue must be an integer from ${LIMITS.minValue} to ${LIMITS.maxValue}.`);
  }
  const n = randomInt(LIMITS.minN, maxN, random);
  const values = Array.from({ length: n }, () => randomInt(LIMITS.minValue, maxValue, random));
  return { n, values };
}

export function parseBooleanAnswer(raw) {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return { ok: false, code: "empty" };
  if (["true", "yes", "ใช่", "ใช"].includes(text)) return { ok: true, value: true };
  if (["false", "no", "ไม่ใช่", "ไม่"].includes(text)) return { ok: true, value: false };
  return { ok: false, code: "invalid" };
}