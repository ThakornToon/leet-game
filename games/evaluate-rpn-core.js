// Evaluate Reverse Polish Notation (#150)
// Pure, snapshot-based step engine so the UI can navigate forward/backward
// through stack evaluations and tests can run deterministically without a DOM.

export const OPERATORS = new Set(["+", "-", "*", "/"]);

export const SAMPLE_PRESETS = [
  {
    id: "example-1",
    labelTh: "ตัวอย่าง 1 (ผลลัพธ์ 9)",
    labelEn: "Example 1 (result 9)",
    tokens: ["2", "1", "+", "3", "*"],
  },
  {
    id: "example-2",
    labelTh: "ตัวอย่าง 2 (ผลลัพธ์ 6)",
    labelEn: "Example 2 (result 6)",
    tokens: ["4", "13", "5", "/", "+"],
  },
  {
    id: "example-3",
    labelTh: "ตัวอย่าง 3 (ผลลัพธ์ 22)",
    labelEn: "Example 3 (result 22)",
    tokens: ["10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"],
  },
];

export function isOperator(token) {
  return OPERATORS.has(token);
}

export function normalizeZero(value) {
  return value === 0 ? 0 : value;
}

export function evaluateOperator(left, right, operator) {
  switch (operator) {
    case "+":
      return normalizeZero(left + right);
    case "-":
      return normalizeZero(left - right);
    case "*":
      return normalizeZero(left * right);
    case "/":
      if (right === 0) {
        throw new Error("Division by zero in RPN expression.");
      }
      // LeetCode #150: integer division always truncates toward zero.
      return normalizeZero(Math.trunc(left / right));
    default:
      throw new Error(`Unsupported operator: ${operator}`);
  }
}

export function evaluateRpn(tokens) {
  const stack = [];
  for (const token of tokens) {
    if (isOperator(token)) {
      if (stack.length < 2) {
        throw new Error(`Insufficient operands for operator "${token}".`);
      }
      const right = stack.pop();
      const left = stack.pop();
      stack.push(evaluateOperator(left, right, token));
    } else {
      const num = Number(token);
      if (!Number.isInteger(num)) {
        throw new Error(`Invalid integer token: "${token}".`);
      }
      stack.push(num);
    }
  }
  if (stack.length !== 1) {
    throw new Error(`Invalid RPN expression: ended with ${stack.length} values on stack.`);
  }
  return stack[0];
}

export function buildSteps(tokens) {
  const list = Array.isArray(tokens) ? tokens.map(String) : [];
  const total = list.length;
  const stack = [];
  const steps = [
    {
      type: "start",
      index: null,
      token: "",
      value: null,
      left: null,
      right: null,
      operator: null,
      result: null,
      exactQuotient: null,
      truncated: false,
      stackBefore: [],
      stackAfter: [],
      processed: 0,
    },
  ];

  for (let index = 0; index < total; index += 1) {
    const token = list[index];
    const stackBefore = [...stack];

    if (isOperator(token)) {
      if (stack.length < 2) {
        throw new Error(`Insufficient operands for operator "${token}" at index ${index}.`);
      }
      const right = stack.pop();
      const left = stack.pop();
      const result = evaluateOperator(left, right, token);
      const exactQuotient = token === "/" ? left / right : null;
      const truncated = token === "/" && !Number.isInteger(exactQuotient);
      stack.push(result);

      steps.push({
        type: "op",
        index,
        token,
        value: null,
        left,
        right,
        operator: token,
        result,
        exactQuotient,
        truncated,
        stackBefore,
        stackAfter: [...stack],
        processed: index + 1,
      });
    } else {
      const value = Number(token);
      if (!Number.isInteger(value)) {
        throw new Error(`Invalid integer token "${token}" at index ${index}.`);
      }
      stack.push(value);

      steps.push({
        type: "push",
        index,
        token,
        value,
        left: null,
        right: null,
        operator: null,
        result: value,
        exactQuotient: null,
        truncated: false,
        stackBefore,
        stackAfter: [...stack],
        processed: index + 1,
      });
    }
  }

  if (stack.length !== 1) {
    throw new Error(`Invalid RPN expression: ended with ${stack.length} values on stack.`);
  }

  const answer = stack[0];
  steps.push({
    type: "done",
    index: null,
    token: "",
    value: null,
    left: null,
    right: null,
    operator: null,
    result: answer,
    exactQuotient: null,
    truncated: false,
    stackBefore: [...stack],
    stackAfter: [...stack],
    processed: total,
  });

  return {
    tokens: list,
    steps,
    answer,
    operatorCount: list.filter(isOperator).length,
    operandCount: list.filter((item) => !isOperator(item)).length,
  };
}

function randomInt(min, max, random) {
  return Math.floor(random() * (max - min + 1)) + min;
}

function pickOperator(left, right, random) {
  const candidates = ["+", "-", "*"];
  if (Math.abs(left) > 80 || Math.abs(right) > 80) {
    // Prefer addition/subtraction/division when numbers grow large.
    const smallOps = ["+", "-"];
    if (right !== 0) smallOps.push("/", "/");
    return smallOps[Math.floor(random() * smallOps.length)];
  }
  if (right !== 0 && Math.abs(right) <= 12) {
    candidates.push("/");
  }
  return candidates[Math.floor(random() * candidates.length)];
}

// Generates a valid RPN token array whose length is odd and <= maxTokens.
// The optional `random` seam keeps tests deterministic.
export function createRandomPuzzle(maxTokens = 13, random = Math.random) {
  const rawLimit = Number.isFinite(maxTokens) ? Math.floor(maxTokens) : 13;
  const clampedLimit = Math.max(3, Math.min(21, rawLimit));
  const maxPairs = Math.floor((clampedLimit - 1) / 2);
  const minPairs = Math.min(2, maxPairs);
  const pairs = randomInt(minPairs, maxPairs, random);

  const tokens = [];
  const simStack = [];
  let operandsLeft = pairs + 1;
  let operatorsLeft = pairs;

  while (operandsLeft > 0 || operatorsLeft > 0) {
    const canOp = simStack.length >= 2 && operatorsLeft > 0;
    const canPush = operandsLeft > 0;

    let doOp = false;
    if (canOp && !canPush) {
      doOp = true;
    } else if (canOp && canPush) {
      // Slightly prefer building depth up to 3–4 items for richer stack visualization.
      const opChance = simStack.length >= 4 ? 0.65 : 0.42;
      doOp = random() < opChance;
    }

    if (doOp) {
      const right = simStack.pop();
      const left = simStack.pop();
      const op = pickOperator(left, right, random);
      const next = evaluateOperator(left, right, op);
      tokens.push(op);
      simStack.push(next);
      operatorsLeft -= 1;
    } else {
      // Mix positive and occasional negative small integers.
      const value = random() < 0.22
        ? randomInt(-9, -1, random)
        : randomInt(1, 15, random);
      tokens.push(String(value));
      simStack.push(value);
      operandsLeft -= 1;
    }
  }

  return tokens;
}
