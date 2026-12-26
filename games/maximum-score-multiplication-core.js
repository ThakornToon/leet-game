export const LIMITS = Object.freeze({
  minN: 1,
  maxN: 8,
  minM: 1,
  maxM: 6,
  minNumber: -20,
  maxNumber: 20,
  minMultiplier: -9,
  maxMultiplier: 9,
});

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let value = Math.imul(a ^ (a >>> 15), 1 | a);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInteger(minimum, maximum, rng) {
  const sample = rng();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random must return a number from 0 inclusive to 1 exclusive");
  }
  return Math.floor(sample * (maximum - minimum + 1)) + minimum;
}

function validateLimits(n, m) {
  if (!Number.isInteger(n) || !Number.isInteger(m)) {
    throw new RangeError("n and m must be integers");
  }
  if (n < LIMITS.minN || n > LIMITS.maxN) {
    throw new RangeError(`n must be between ${LIMITS.minN} and ${LIMITS.maxN}`);
  }
  if (m < LIMITS.minM || m > Math.min(LIMITS.maxM, n)) {
    throw new RangeError(`m must be between ${LIMITS.minM} and ${Math.min(LIMITS.maxM, n)}`);
  }
}

export function createInstance({ n, m, random = Math.random } = {}) {
  validateLimits(n, m);
  if (typeof random !== "function") throw new TypeError("random must be a function");
  const nums = Array.from({ length: n }, () => randomInteger(LIMITS.minNumber, LIMITS.maxNumber, random));
  const multipliers = Array.from({ length: m }, () =>
    randomInteger(LIMITS.minMultiplier, LIMITS.maxMultiplier, random),
  );
  return { n, m, nums, multipliers };
}

export function randomizeInstance({ maxN = LIMITS.maxN, maxM = LIMITS.maxM, random = Math.random } = {}) {
  if (!Number.isInteger(maxN) || maxN < LIMITS.minN || maxN > LIMITS.maxN) {
    throw new RangeError(`maxN must be between ${LIMITS.minN} and ${LIMITS.maxN}`);
  }
  if (!Number.isInteger(maxM) || maxM < LIMITS.minM || maxM > LIMITS.maxM) {
    throw new RangeError(`maxM must be between ${LIMITS.minM} and ${LIMITS.maxM}`);
  }
  if (typeof random !== "function") throw new TypeError("random must be a function");
  const n = randomInteger(LIMITS.minN, maxN, random);
  const m = randomInteger(LIMITS.minM, Math.min(maxM, n), random);
  return createInstance({ n, m, random });
}

export function solve(instance) {
  const nums = instance.nums ?? instance;
  const multipliers = instance.multipliers ?? [];
  const n = nums.length;
  const m = multipliers.length;
  if (n < 1 || m < 1 || m > n) {
    throw new RangeError("need 1 <= multipliers.length <= nums.length");
  }
  for (const value of nums) {
    if (!Number.isInteger(value)) throw new TypeError("nums must contain integers");
  }
  for (const value of multipliers) {
    if (!Number.isInteger(value)) throw new TypeError("multipliers must contain integers");
  }

  const dp = Array.from({ length: m + 1 }, () => Array(m + 1).fill(0));
  for (let k = 1; k <= m; k += 1) {
    const multiplier = multipliers[k - 1];
    for (let i = 0; i <= k; i += 1) {
      const left = i > 0 ? dp[k - 1][i - 1] + multiplier * nums[i - 1] : -Infinity;
      const right = i < k ? dp[k - 1][i] + multiplier * nums[n - (k - i)] : -Infinity;
      dp[k][i] = Math.max(left, right);
    }
  }

  let bestI = 0;
  for (let i = 1; i <= m; i += 1) {
    if (dp[m][i] > dp[m][bestI]) bestI = i;
  }

  return { nums, multipliers, n, m, dp, answer: dp[m][bestI], bestI };
}

function dpTable(dp) {
  return dp.map((row, rowIndex) => row.map((value, column) => (column <= rowIndex ? value : null)));
}

function prefixTable(dp, k, i) {
  const table = Array.from({ length: dp.length }, () => Array(dp[0].length).fill(null));
  for (let row = 0; row <= k; row += 1) {
    const lastColumn = row === k ? i : row;
    for (let column = 0; column <= lastColumn; column += 1) table[row][column] = dp[row][column];
  }
  return table;
}

export function reconstruct(instance, solution = solve(instance)) {
  const { nums, multipliers, n, m, dp, bestI, answer } = solution;
  let k = m;
  let i = bestI;
  const reversed = [];

  while (k > 0) {
    const multiplier = multipliers[k - 1];
    const left = i > 0 ? dp[k - 1][i - 1] + multiplier * nums[i - 1] : -Infinity;
    const right = i < k ? dp[k - 1][i] + multiplier * nums[n - (k - i)] : -Infinity;
    const chooseLeft = left >= right;
    const index = chooseLeft ? i - 1 : n - (k - i);
    const previousI = chooseLeft ? i - 1 : i;
    reversed.push({
      operation: k,
      side: chooseLeft ? "L" : "R",
      index,
      value: nums[index],
      multiplier,
      contribution: multiplier * nums[index],
      scoreBefore: dp[k - 1][previousI],
      scoreAfter: dp[k][i],
    });
    if (chooseLeft) i -= 1;
    k -= 1;
  }

  const picks = reversed.reverse().map((pick, index) => ({ ...pick, operation: index + 1 }));
  const tieIndices = [];
  for (let i = 0; i <= m; i += 1) if (dp[m][i] === answer) tieIndices.push(i);

  return { bestI, answer, picks, tieIndices };
}

export function replayPicks(instance, picks) {
  const { nums, multipliers } = instance;
  let leftPicks = 0;
  let score = 0;
  const errors = [];

  for (const pick of picks) {
    const expectedIndex = pick.side === "L" ? leftPicks : nums.length - (pick.operation - 1 - leftPicks) - 1;
    if (pick.index !== expectedIndex) errors.push(`operation ${pick.operation}: index ${pick.index} != ${expectedIndex}`);
    if (nums[pick.index] !== pick.value) errors.push(`operation ${pick.operation}: value mismatch`);
    const contribution = multipliers[pick.operation - 1] * pick.value;
    if (contribution !== pick.contribution) errors.push(`operation ${pick.operation}: contribution mismatch`);
    score += contribution;
    if (score !== pick.scoreAfter) errors.push(`operation ${pick.operation}: score mismatch`);
    if (pick.side === "L") leftPicks += 1;
  }

  return { score, leftPicks, valid: errors.length === 0, errors };
}

export function buildSteps(instance) {
  const solution = solve(instance);
  const { nums, multipliers, n, m, dp, answer, bestI } = solution;
  const { picks, tieIndices } = reconstruct(instance, solution);
  const steps = [
    {
      kind: "intro",
      n,
      m,
      nums,
      multipliers,
      table: prefixTable(dp, 0, 0),
      current: null,
      used: [],
      value: null,
      leftCandidate: null,
      rightCandidate: null,
      choice: null,
      tie: false,
      answer: null,
      picks: [],
      bestI: null,
      tieIndices: [],
    },
  ];

  for (let k = 1; k <= m; k += 1) {
    for (let i = 0; i <= k; i += 1) {
      const multiplier = multipliers[k - 1];
      const leftCandidate = i > 0 ? dp[k - 1][i - 1] + multiplier * nums[i - 1] : null;
      const rightCandidate = i < k ? dp[k - 1][i] + multiplier * nums[n - (k - i)] : null;
      const leftPrevious = i > 0 ? dp[k - 1][i - 1] : null;
      const rightPrevious = i < k ? dp[k - 1][i] : null;
      const leftContribution = i > 0 ? multiplier * nums[i - 1] : null;
      const rightContribution = i < k ? multiplier * nums[n - (k - i)] : null;
      const choice =
        i > 0 && i < k ? (leftCandidate >= rightCandidate ? "left" : "right") : i > 0 ? "left" : "right";
      steps.push({
        kind: "cell",
        m,
        n,
        k,
        i,
        multiplier,
        leftIndex: i > 0 ? i - 1 : null,
        rightIndex: i < k ? n - (k - i) : null,
        leftNumber: i > 0 ? nums[i - 1] : null,
        rightNumber: i < k ? nums[n - (k - i)] : null,
        leftCandidate,
        rightCandidate,
        leftPrevious,
        rightPrevious,
        leftContribution,
        rightContribution,
        value: dp[k][i],
        choice,
        tie: i > 0 && i < k && leftCandidate === rightCandidate,
        table: prefixTable(dp, k, i),
        current: { k, i },
        used: [
          ...(i > 0 ? [{ k: k - 1, i: i - 1 }] : []),
          ...(i < k ? [{ k: k - 1, i }] : []),
        ],
        remaining: nums.slice(i, n - (k - i)),
        answer: null,
        picks: [],
        bestI: null,
        tieIndices: [],
      });
    }
  }

  steps.push({
    kind: "done",
    n,
    m,
    nums,
    multipliers,
    table: dpTable(dp),
    current: { k: m, i: bestI },
    used: [],
    value: answer,
    leftCandidate: null,
    rightCandidate: null,
    choice: "done",
    tie: tieIndices.length > 1,
    answer,
    bestI,
    tieIndices,
    picks,
    remaining: nums.slice(bestI, n - (m - bestI)),
  });

  return { steps, answer, bestI, dp, picks };
}