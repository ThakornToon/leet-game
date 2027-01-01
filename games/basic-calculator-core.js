// Basic Calculator (#224)
// Snapshot-based single-pass stack evaluator for +, -, parentheses, unary -,
// multi-digit non-negative integers, and whitespace.

export const SAMPLE_PRESETS = [
  {
    id: "example-1",
    labelTh: "ตัวอย่าง 1: 1 + 1 (= 2)",
    labelEn: "Example 1: 1 + 1 (= 2)",
    expression: "1 + 1",
  },
  {
    id: "example-2",
    labelTh: "ตัวอย่าง 2: 2-1 + 2 (= 3)",
    labelEn: "Example 2: 2-1 + 2 (= 3)",
    expression: " 2-1 + 2 ",
  },
  {
    id: "example-3",
    labelTh: "ตัวอย่าง 3: (1+(4+5+2)-3)+(6+8) (= 23)",
    labelEn: "Example 3: (1+(4+5+2)-3)+(6+8) (= 23)",
    expression: "(1+(4+5+2)-3)+(6+8)",
  },
  {
    id: "example-4",
    labelTh: "ตัวอย่าง 4: -(3+(4-5)) (= -2)",
    labelEn: "Example 4: -(3+(4-5)) (= -2)",
    expression: "-(3+(4-5))",
  },
];

function isDigit(char) {
  return char >= "0" && char <= "9";
}

function normalizeZero(value) {
  return value === 0 ? 0 : value;
}

export function evaluateBasicCalculator(expression) {
  let result = 0;
  let sign = 1;
  const stack = [];
  let i = 0;

  while (i < expression.length) {
    const ch = expression[i];
    if (ch === " ") {
      i += 1;
      continue;
    }
    if (isDigit(ch)) {
      let num = 0;
      while (i < expression.length && isDigit(expression[i])) {
        num = num * 10 + (expression.charCodeAt(i) - 48);
        i += 1;
      }
      result = normalizeZero(result + sign * num);
      continue;
    }
    if (ch === "+") {
      sign = 1;
    } else if (ch === "-") {
      sign = -1;
    } else if (ch === "(") {
      stack.push({ result, sign });
      result = 0;
      sign = 1;
    } else if (ch === ")") {
      if (stack.length === 0) {
        throw new Error(`Unmatched ")" at index ${i}.`);
      }
      const frame = stack.pop();
      result = normalizeZero(frame.result + frame.sign * result);
      sign = 1;
    } else {
      throw new Error(`Unsupported character "${ch}" at index ${i}.`);
    }
    i += 1;
  }

  if (stack.length !== 0) {
    throw new Error(`Unmatched "(" remaining: ${stack.length}.`);
  }
  return result;
}

function cloneStack(stack) {
  return stack.map((item) => ({ result: item.result, sign: item.sign }));
}

export function buildSteps(expression) {
  const expr = String(expression);
  const chars = Array.from(expr);
  let result = 0;
  let sign = 1;
  const stack = [];
  const steps = [
    {
      type: "start",
      startIndex: null,
      endIndex: null,
      raw: "",
      value: null,
      isUnary: false,
      resultBefore: 0,
      resultAfter: 0,
      signBefore: 1,
      signAfter: 1,
      poppedFrame: null,
      pushedFrame: null,
      innerResult: null,
      stackBefore: [],
      stackAfter: [],
      processedChars: 0,
    },
  ];

  let i = 0;
  let lastMeaningful = "start"; // "start" | "op" | "open" | "value" | "close"

  while (i < chars.length) {
    const ch = chars[i];
    if (ch === " ") {
      i += 1;
      continue;
    }

    if (isDigit(ch)) {
      const startIndex = i;
      let raw = "";
      let value = 0;
      while (i < chars.length && isDigit(chars[i])) {
        raw += chars[i];
        value = value * 10 + (chars[i].charCodeAt(0) - 48);
        i += 1;
      }
      const endIndex = i - 1;
      const resultBefore = result;
      const signBefore = sign;
      result = normalizeZero(result + sign * value);
      steps.push({
        type: "number",
        startIndex,
        endIndex,
        raw,
        value,
        isUnary: false,
        resultBefore,
        resultAfter: result,
        signBefore,
        signAfter: sign,
        poppedFrame: null,
        pushedFrame: null,
        innerResult: null,
        stackBefore: cloneStack(stack),
        stackAfter: cloneStack(stack),
        processedChars: endIndex + 1,
      });
      lastMeaningful = "value";
      continue;
    }

    if (ch === "+") {
      const signBefore = sign;
      const isUnary = lastMeaningful === "start" || lastMeaningful === "open";
      sign = 1;
      steps.push({
        type: "plus",
        startIndex: i,
        endIndex: i,
        raw: "+",
        value: null,
        isUnary,
        resultBefore: result,
        resultAfter: result,
        signBefore,
        signAfter: sign,
        poppedFrame: null,
        pushedFrame: null,
        innerResult: null,
        stackBefore: cloneStack(stack),
        stackAfter: cloneStack(stack),
        processedChars: i + 1,
      });
      lastMeaningful = "op";
      i += 1;
      continue;
    }

    if (ch === "-") {
      const signBefore = sign;
      const isUnary = lastMeaningful === "start" || lastMeaningful === "open";
      sign = -1;
      steps.push({
        type: "minus",
        startIndex: i,
        endIndex: i,
        raw: "-",
        value: null,
        isUnary,
        resultBefore: result,
        resultAfter: result,
        signBefore,
        signAfter: sign,
        poppedFrame: null,
        pushedFrame: null,
        innerResult: null,
        stackBefore: cloneStack(stack),
        stackAfter: cloneStack(stack),
        processedChars: i + 1,
      });
      lastMeaningful = "op";
      i += 1;
      continue;
    }

    if (ch === "(") {
      const stackBefore = cloneStack(stack);
      const frame = { result, sign };
      stack.push(frame);
      const resultBefore = result;
      const signBefore = sign;
      result = 0;
      sign = 1;
      steps.push({
        type: "open",
        startIndex: i,
        endIndex: i,
        raw: "(",
        value: null,
        isUnary: false,
        resultBefore,
        resultAfter: 0,
        signBefore,
        signAfter: 1,
        poppedFrame: null,
        pushedFrame: { ...frame },
        innerResult: null,
        stackBefore,
        stackAfter: cloneStack(stack),
        processedChars: i + 1,
      });
      lastMeaningful = "open";
      i += 1;
      continue;
    }

    if (ch === ")") {
      if (stack.length === 0) {
        throw new Error(`Unmatched ")" at index ${i}.`);
      }
      const stackBefore = cloneStack(stack);
      const innerResult = result;
      const signBefore = sign;
      const frame = stack.pop();
      result = normalizeZero(frame.result + frame.sign * innerResult);
      sign = 1;
      steps.push({
        type: "close",
        startIndex: i,
        endIndex: i,
        raw: ")",
        value: null,
        isUnary: false,
        resultBefore: innerResult,
        resultAfter: result,
        signBefore,
        signAfter: 1,
        poppedFrame: { ...frame },
        pushedFrame: null,
        innerResult,
        stackBefore,
        stackAfter: cloneStack(stack),
        processedChars: i + 1,
      });
      lastMeaningful = "close";
      i += 1;
      continue;
    }

    throw new Error(`Unsupported character "${ch}" at index ${i}.`);
  }

  if (stack.length !== 0) {
    throw new Error(`Unmatched "(" remaining: ${stack.length}.`);
  }

  const answer = result;
  steps.push({
    type: "done",
    startIndex: null,
    endIndex: null,
    raw: "",
    value: null,
    isUnary: false,
    resultBefore: answer,
    resultAfter: answer,
    signBefore: sign,
    signAfter: sign,
    poppedFrame: null,
    pushedFrame: null,
    innerResult: null,
    stackBefore: [],
    stackAfter: [],
    processedChars: chars.length,
  });

  const maxDepth = steps.reduce((best, item) => Math.max(best, item.stackAfter.length), 0);
  const parenPairs = steps.filter((item) => item.type === "open").length;

  return {
    expression: expr,
    chars,
    steps,
    answer,
    maxDepth,
    parenPairs,
  };
}

function randomInt(min, max, random) {
  return Math.floor(random() * (max - min + 1)) + min;
}

// Generates a valid Basic Calculator expression with balanced parentheses
// and at most `maxTerms` numeric terms. Optional `random` keeps tests deterministic.
export function createRandomPuzzle(maxTerms = 9, random = Math.random) {
  const limit = Number.isFinite(maxTerms) ? Math.max(2, Math.min(16, Math.floor(maxTerms))) : 9;
  const minTerms = Math.min(3, limit);
  const totalTerms = randomInt(minTerms, limit, random);

  let remaining = totalTerms;
  let openDepth = 0;

  function buildExpr(allowUnary, maxDepth) {
    let out = "";
    if (allowUnary && random() < 0.25) {
      out += "-";
    }

    // Consume at least one term for the head.
    const canWrapHead = maxDepth > 0 && remaining >= 2 && random() < 0.48;
    if (canWrapHead) {
      openDepth += 1;
      const innerCount = Math.min(remaining, randomInt(2, Math.max(2, Math.min(4, remaining)), random));
      const before = remaining;
      out += "(" + buildSubgroup(innerCount, maxDepth - 1) + ")";
      openDepth -= 1;
      if (remaining === before) {
        remaining -= 1;
        out += String(randomInt(1, 15, random));
      }
    } else {
      remaining -= 1;
      out += String(randomInt(1, 20, random));
    }

    while (remaining > 0 && openDepth === 0) {
      const op = random() < 0.5 ? " + " : " - ";
      const wrapNext = maxDepth > 0 && remaining >= 2 && random() < 0.45;
      if (wrapNext) {
        const innerCount = Math.min(remaining, randomInt(2, Math.max(2, Math.min(4, remaining)), random));
        openDepth += 1;
        out += op + "(" + buildSubgroup(innerCount, maxDepth - 1) + ")";
        openDepth -= 1;
      } else {
        remaining -= 1;
        out += op + String(randomInt(1, 20, random));
      }
    }

    return out;
  }

  function buildSubgroup(count, maxDepth) {
    let out = "";
    let used = 0;
    if (random() < 0.2) out += "-";

    while (used < count && remaining > 0) {
      if (used > 0) {
        out += random() < 0.5 ? " + " : " - ";
      }
      const leftInGroup = count - used;
      const canNest = maxDepth > 0 && leftInGroup >= 2 && remaining >= 2 && random() < 0.32;
      if (canNest) {
        const nestedCount = Math.min(leftInGroup, randomInt(2, Math.min(3, leftInGroup), random));
        out += "(" + buildSubgroup(nestedCount, maxDepth - 1) + ")";
        used += nestedCount;
      } else {
        remaining -= 1;
        used += 1;
        out += String(randomInt(1, 15, random));
      }
    }
    return out;
  }

  return buildExpr(true, limit >= 5 ? 2 : 1);
}
