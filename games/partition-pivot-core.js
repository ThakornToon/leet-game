export const MIN_LEN = 5;
export const MAX_LEN = 10;
export const DEFAULT_LEN = 7;

export function randomizePartitionInput(len = DEFAULT_LEN) {
  const n = Math.max(MIN_LEN, Math.min(MAX_LEN, Number(len) || DEFAULT_LEN));
  const nums = Array.from({ length: n }, () => Math.floor(Math.random() * 15) + 1);
  const pivot = nums[Math.floor(Math.random() * n)];
  return { nums, pivot };
}

export function buildPartitionPivotSteps(nums, pivot) {
  const less = [];
  const equal = [];
  const greater = [];

  const steps = [
    {
      kind: "intro",
      idx: -1,
      val: null,
      bucket: null,
      less: [],
      equal: [],
      greater: [],
      combined: [],
    },
  ];

  nums.forEach((val, idx) => {
    let bucket;
    if (val < pivot) {
      less.push(val);
      bucket = "less";
    } else if (val === pivot) {
      equal.push(val);
      bucket = "equal";
    } else {
      greater.push(val);
      bucket = "greater";
    }
    steps.push({
      kind: "scan",
      idx,
      val,
      bucket,
      less: [...less],
      equal: [...equal],
      greater: [...greater],
      combined: [...less, ...equal, ...greater],
    });
  });

  steps.push({
    kind: "done",
    idx: nums.length - 1,
    val: null,
    bucket: null,
    less: [...less],
    equal: [...equal],
    greater: [...greater],
    combined: [...less, ...equal, ...greater],
  });

  return steps;
}
