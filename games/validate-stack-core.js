export const MIN_LEN = 3;
export const MAX_LEN = 8;
export const DEFAULT_LEN = 5;

export function isValidStackSequence(pushed, popped) {
  const stack = [];
  let j = 0;
  for (const val of pushed) {
    stack.push(val);
    while (stack.length > 0 && j < popped.length && stack[stack.length - 1] === popped[j]) {
      stack.pop();
      j += 1;
    }
  }
  return j === popped.length;
}

export function randomizeStackSequences(length = DEFAULT_LEN) {
  const n = Math.max(MIN_LEN, Math.min(MAX_LEN, Number(length) || DEFAULT_LEN));
  const pushed = Array.from({ length: n }, (_, i) => i + 1);

  if (Math.random() < 0.6) {
    // Generate a guaranteed valid popped sequence via random push/pop simulation
    const stack = [];
    const popped = [];
    let i = 0;
    while (i < n || stack.length > 0) {
      if (stack.length === 0 || (i < n && Math.random() < 0.55)) {
        stack.push(pushed[i]);
        i += 1;
      } else {
        popped.push(stack.pop());
      }
    }
    return { pushed, popped };
  }

  // Generate an invalid sequence by shuffling until invalid (fallback: deterministic swap)
  const popped = [...pushed];
  for (let attempt = 0; attempt < 15; attempt += 1) {
    for (let i = popped.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [popped[i], popped[j]] = [popped[j], popped[i]];
    }
    if (!isValidStackSequence(pushed, popped)) {
      return { pushed, popped };
    }
  }
  return { pushed, popped: [n, 1, ...pushed.slice(1, n - 1)] };
}

export function buildStackSequenceSteps(pushed, popped) {
  const stack = [];
  let i = 0;
  let j = 0;

  const steps = [
    {
      kind: "intro",
      value: null,
      pushIndex: 0,
      popIndex: 0,
      stack: [],
      valid: null,
    },
  ];

  while (i < pushed.length) {
    const val = pushed[i];
    stack.push(val);
    i += 1;
    steps.push({
      kind: "push",
      value: val,
      pushIndex: i,
      popIndex: j,
      stack: [...stack],
      valid: null,
    });

    while (stack.length > 0 && j < popped.length && stack[stack.length - 1] === popped[j]) {
      const poppedVal = stack.pop();
      j += 1;
      steps.push({
        kind: "pop",
        value: poppedVal,
        pushIndex: i,
        popIndex: j,
        stack: [...stack],
        valid: null,
      });
    }
  }

  const valid = stack.length === 0 && j === popped.length;
  steps.push({
    kind: "done",
    value: valid ? null : popped[j],
    pushIndex: i,
    popIndex: j,
    stack: [...stack],
    valid,
  });

  return steps;
}
