export const MIN_N = 3;
export const MAX_N = 12;
export const DEFAULT_N = 10;

const OPS = ["*", "/", "+", "-"];

export function randomizeClumsyN(maxN = MAX_N) {
  const cap = Math.max(MIN_N, Math.min(MAX_N, Number(maxN) || MAX_N));
  return Math.floor(Math.random() * (cap - MIN_N + 1)) + MIN_N;
}

export function buildClumsySteps(n) {
  const stack = [n];
  const steps = [
    {
      kind: "intro",
      i: n,
      op: "",
      opIdx: -1,
      stack: [...stack],
      sum: n,
    },
  ];

  for (let i = n - 1, opIdx = 0; i >= 1; i -= 1, opIdx += 1) {
    const op = OPS[opIdx % 4];
    if (op === "*") {
      stack[stack.length - 1] *= i;
    } else if (op === "/") {
      stack[stack.length - 1] = Math.trunc(stack[stack.length - 1] / i);
    } else if (op === "+") {
      stack.push(i);
    } else {
      stack.push(-i);
    }
    const sum = stack.reduce((acc, v) => acc + v, 0);
    steps.push({
      kind: "op",
      i,
      op,
      opIdx,
      stack: [...stack],
      sum,
    });
  }

  const finalSum = stack.reduce((acc, v) => acc + v, 0);
  steps.push({
    kind: "done",
    i: 0,
    op: "",
    opIdx: -1,
    stack: [...stack],
    sum: finalSum,
  });

  return steps;
}
