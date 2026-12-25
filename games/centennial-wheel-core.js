export const LIMITS = {
  minArrivals: 3,
  maxArrivals: 8,
  minArrival: 0,
  maxArrival: 20,
  minBoardingCost: 1,
  maxBoardingCost: 20,
  minRunningCost: 1,
  maxRunningCost: 60,
};

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let value = Math.imul(a ^ (a >>> 15), 1 | a);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function simulate(problem) {
  const rotations = [];
  let waiting = 0;
  let profit = 0;
  let maxProfit = -Infinity;
  let bestRotation = -1;

  for (let index = 0; index < problem.customers.length || waiting > 0; index += 1) {
    const arrivals = index < problem.customers.length ? problem.customers[index] : 0;
    const waitingBefore = waiting;
    waiting += arrivals;
    const boarded = Math.min(4, waiting);
    waiting -= boarded;
    const revenue = boarded * problem.boardingCost;
    const cost = problem.runningCost;
    const delta = revenue - cost;
    const cumulativeProfit = profit + delta;
    const rotation = index + 1;
    const isBest = cumulativeProfit > maxProfit;
    if (isBest) {
      maxProfit = cumulativeProfit;
      bestRotation = rotation;
    }
    rotations.push({
      index,
      rotation,
      arrivals,
      waitingBefore,
      boarded,
      waitingAfter: waiting,
      revenue,
      cost,
      delta,
      cumulativeProfit,
      maxProfitSoFar: maxProfit,
      isBest,
      bestRotation,
    });
    profit = cumulativeProfit;
  }

  return {
    rotations,
    maxProfit,
    bestRotation,
    answer: maxProfit > 0 ? bestRotation : -1,
    totalRotations: rotations.length,
  };
}

export function buildSteps(problem) {
  const result = simulate(problem);
  const steps = [
    {
      type: "intro",
      problem,
      totalRotations: result.totalRotations,
    },
  ];

  for (const rotation of result.rotations) {
    steps.push({
      type: "rotation",
      ...rotation,
      isFinal: rotation.rotation === result.totalRotations,
    });
  }

  steps.push({
    type: "done",
    problem,
    totalRotations: result.totalRotations,
    maxProfit: result.maxProfit,
    bestRotation: result.bestRotation,
    answer: result.answer,
    rotations: result.rotations,
  });

  return {
    steps,
    answer: result.answer,
    maxProfit: result.maxProfit,
    bestRotation: result.bestRotation,
    totalRotations: result.totalRotations,
  };
}

export function parseAnswer(raw, expected) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, code: "empty" };
  const value = Number(text);
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    return { ok: false, code: "integer", received: text };
  }
  if (value !== expected) return { ok: false, code: "count", expected, received: value };
  return { ok: true, code: "ok" };
}

export function generateProblem(options = {}) {
  const {
    rng = createRng((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0),
    maxArrivals = LIMITS.maxArrivals,
    maxArrival = LIMITS.maxArrival,
    minBoardingCost = LIMITS.minBoardingCost,
    maxBoardingCost = LIMITS.maxBoardingCost,
    minRunningCost = LIMITS.minRunningCost,
    maxRunningCost = LIMITS.maxRunningCost,
    allowNegative = true,
  } = options;

  const safeMaxArrivals = clamp(Math.round(maxArrivals), LIMITS.minArrivals, 12);
  const safeMaxArrival = clamp(Math.round(maxArrival), LIMITS.minArrival, 50);
  const safeMinBoarding = clamp(Math.round(minBoardingCost), LIMITS.minBoardingCost, LIMITS.maxBoardingCost);
  const safeMaxBoarding = clamp(Math.round(maxBoardingCost), safeMinBoarding, 100);
  const safeMinRunning = clamp(Math.round(minRunningCost), LIMITS.minRunningCost, LIMITS.maxRunningCost);
  const safeMaxRunning = clamp(Math.round(maxRunningCost), safeMinRunning, 200);

  let fallback = null;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const length = randomInt(rng, LIMITS.minArrivals, safeMaxArrivals);
    const customers = Array.from({ length }, () => randomInt(rng, LIMITS.minArrival, safeMaxArrival));
    const boardingCost = randomInt(rng, safeMinBoarding, safeMaxBoarding);
    const runningCost = randomInt(rng, safeMinRunning, safeMaxRunning);
    const problem = { customers, boardingCost, runningCost };
    fallback = problem;
    const { maxProfit } = simulate(problem);
    if (maxProfit > 0) return problem;
    if (allowNegative && rng() < 0.22) return problem;
  }
  return fallback;
}