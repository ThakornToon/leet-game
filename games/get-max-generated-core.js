// Get Maximum in Generated Array (#1646)
// nums[0] = 0, nums[1] = 1
// nums[2k] = nums[k], nums[2k + 1] = nums[k] + nums[k + 1]

export const MIN_N = 3;
export const MAX_N = 15;
export const DEFAULT_N = 7;

export function clampMaxN(value) {
  const num = Math.floor(Number(value));
  if (!Number.isFinite(num)) return MAX_N;
  return Math.max(MIN_N, Math.min(MAX_N, num));
}

export function randomizeGeneratedN(maxN = MAX_N, avoid = null, rng = Math.random) {
  const cap = clampMaxN(maxN);
  const count = cap - MIN_N + 1;
  if (count <= 1) return MIN_N;

  let pick = Math.floor(rng() * count) + MIN_N;
  if (avoid !== null && avoid >= MIN_N && avoid <= cap && pick === avoid) {
    // Shift by at least 1 within [MIN_N, cap] so repeated clicks visibly change n.
    const offset = 1 + Math.floor(rng() * (count - 1));
    pick = MIN_N + ((pick - MIN_N + offset) % count);
  }
  return pick;
}

export function buildGeneratedArraySteps(n) {
  const size = Math.max(0, Math.floor(Number(n)) || 0);
  const nums = Array(size + 1).fill(null);
  nums[0] = 0;
  if (size >= 1) nums[1] = 1;

  const initialMax = size >= 1 ? 1 : 0;
  const steps = [
    {
      kind: "intro",
      i: -1,
      half: -1,
      isEven: null,
      parents: [],
      parentValues: [],
      val: null,
      prevMaxVal: initialMax,
      maxVal: initialMax,
      isNewMax: false,
      maxIndices: size >= 1 ? [1] : [0],
      nums: [...nums],
    },
  ];

  let maxVal = initialMax;
  for (let i = 2; i <= size; i += 1) {
    const half = Math.floor(i / 2);
    const isEven = i % 2 === 0;
    const parents = isEven ? [half] : [half, half + 1];
    const parentValues = parents.map((index) => ({ index, value: nums[index] }));
    nums[i] = isEven ? nums[half] : nums[half] + nums[half + 1];

    const prevMaxVal = maxVal;
    const isNewMax = nums[i] > prevMaxVal;
    if (isNewMax) maxVal = nums[i];

    const maxIndices = [];
    for (let idx = 0; idx <= i; idx += 1) {
      if (nums[idx] === maxVal) maxIndices.push(idx);
    }

    steps.push({
      kind: "gen",
      i,
      half,
      isEven,
      parents,
      parentValues,
      val: nums[i],
      prevMaxVal,
      maxVal,
      isNewMax,
      maxIndices,
      nums: [...nums],
    });
  }

  const maxIndices = [];
  for (let idx = 0; idx <= size; idx += 1) {
    if (nums[idx] === maxVal) maxIndices.push(idx);
  }

  steps.push({
    kind: "done",
    i: -1,
    half: -1,
    isEven: null,
    parents: [],
    parentValues: [],
    val: maxVal,
    prevMaxVal: maxVal,
    maxVal,
    isNewMax: false,
    maxIndices,
    nums: [...nums],
  });

  return steps;
}
