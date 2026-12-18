export const MIN_LEN = 3;
export const MAX_LEN = 7;
export const DEFAULT_LEN = 4;

export function randomizeSeparateDigits(len = DEFAULT_LEN) {
  const n = Math.max(MIN_LEN, Math.min(MAX_LEN, Number(len) || DEFAULT_LEN));
  const nums = [];
  for (let i = 0; i < n; i += 1) {
    nums.push(Math.floor(Math.random() * 980) + 10);
  }
  return nums;
}

export function buildSeparateDigitsSteps(nums) {
  const answer = [];
  const steps = [
    {
      kind: "intro",
      idx: -1,
      num: null,
      digits: [],
      newStart: 0,
      answer: [],
    },
  ];

  nums.forEach((num, idx) => {
    const digits = [...String(num)].map(Number);
    const newStart = answer.length;
    answer.push(...digits);
    steps.push({
      kind: "split",
      idx,
      num,
      digits,
      newStart,
      answer: [...answer],
    });
  });

  steps.push({
    kind: "done",
    idx: nums.length - 1,
    num: null,
    digits: [],
    newStart: answer.length,
    answer: [...answer],
  });

  return steps;
}
