export const MIN_LEN = 6;
export const MAX_LEN = 14;
export const DEFAULT_LEN = 11;

export function randomizeDigitSumInput(maxLen = DEFAULT_LEN) {
  const len = Math.max(MIN_LEN, Math.min(MAX_LEN, Number(maxLen) || DEFAULT_LEN));
  let s = "";
  for (let i = 0; i < len; i += 1) {
    s += String(Math.floor(Math.random() * 10));
  }
  const k = Math.floor(Math.random() * 3) + 2; // 2..4
  return { s, k };
}

export function buildDigitSumSteps(initialS, k) {
  let current = initialS;
  let round = 0;

  const steps = [
    {
      kind: "intro",
      round: 0,
      before: current,
      groups: [],
      after: current,
    },
  ];

  while (current.length > k) {
    round += 1;
    const groups = [];
    let next = "";
    for (let i = 0; i < current.length; i += k) {
      const chunk = current.slice(i, i + k);
      const sum = [...chunk].reduce((acc, ch) => acc + Number(ch), 0);
      groups.push({ chunk, sum: String(sum) });
      next += String(sum);
    }
    steps.push({
      kind: "round",
      round,
      before: current,
      groups,
      after: next,
    });
    current = next;
  }

  steps.push({
    kind: "done",
    round,
    before: current,
    groups: [],
    after: current,
  });

  return steps;
}
