export const MIN_N = 3;
export const MAX_N = 15;
export const DEFAULT_N = 7;

export function randomizeGeneratedN(maxN = MAX_N) {
  const cap = Math.max(MIN_N, Math.min(MAX_N, Number(maxN) || MAX_N));
  return Math.floor(Math.random() * (cap - MIN_N + 1)) + MIN_N;
}

export function buildGeneratedArraySteps(n) {
  const nums = Array(n + 1).fill(null);
  nums[0] = 0;
  if (n >= 1) nums[1] = 1;

  const steps = [
    {
      kind: "intro",
      i: -1,
      parents: [],
      val: null,
      maxVal: n >= 1 ? 1 : 0,
      nums: [...nums],
    },
  ];

  let maxVal = n >= 1 ? 1 : 0;
  for (let i = 2; i <= n; i += 1) {
    const half = Math.floor(i / 2);
    let parents;
    if (i % 2 === 0) {
      nums[i] = nums[half];
      parents = [half];
    } else {
      nums[i] = nums[half] + nums[half + 1];
      parents = [half, half + 1];
    }
    if (nums[i] > maxVal) maxVal = nums[i];
    steps.push({
      kind: "gen",
      i,
      parents,
      val: nums[i],
      maxVal,
      nums: [...nums],
    });
  }

  steps.push({
    kind: "done",
    i: -1,
    parents: [],
    val: maxVal,
    maxVal,
    nums: [...nums],
  });

  return steps;
}
