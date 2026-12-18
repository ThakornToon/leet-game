export const MIN_LEN = 4;
export const MAX_LEN = 9;
export const DEFAULT_LEN = 5;

export function randomizeTargetArrayInput(len = DEFAULT_LEN) {
  const n = Math.max(MIN_LEN, Math.min(MAX_LEN, Number(len) || DEFAULT_LEN));
  const nums = [];
  const index = [];
  for (let i = 0; i < n; i += 1) {
    nums.push(Math.floor(Math.random() * 10));
    index.push(Math.floor(Math.random() * (i + 1)));
  }
  return { nums, index };
}

export function buildCreateTargetSteps(nums, index) {
  const target = [];
  const steps = [
    {
      kind: "intro",
      stepIdx: -1,
      val: null,
      pos: null,
      shiftedCount: 0,
      target: [],
    },
  ];

  for (let i = 0; i < nums.length; i += 1) {
    const val = nums[i];
    const pos = index[i];
    const shiftedCount = target.length - pos;
    target.splice(pos, 0, val);
    steps.push({
      kind: "insert",
      stepIdx: i,
      val,
      pos,
      shiftedCount,
      target: [...target],
    });
  }

  steps.push({
    kind: "done",
    stepIdx: nums.length - 1,
    val: null,
    pos: null,
    shiftedCount: 0,
    target: [...target],
  });

  return steps;
}
