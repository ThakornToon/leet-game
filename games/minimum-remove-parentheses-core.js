// Minimum Remove to Make Valid Parentheses (#1249)
// Builds an ordered, snapshot-based step list so the UI can walk through the
// stack algorithm one character at a time and still support previous/next.

export function buildSteps(input) {
  const chars = Array.from(input);
  const total = chars.length;
  const stack = [];
  const removed = new Array(total).fill(false);
  const steps = [];

  const resultAfter = (processed) => {
    let value = "";
    for (let index = 0; index < processed; index += 1) {
      if (!removed[index]) value += chars[index];
    }
    return value;
  };

  const makeStep = (
    type,
    position,
    char,
    matchedPosition,
    stackBefore,
    stackAfter,
    removedBefore,
    removedAfter,
    processed,
  ) => ({
    type,
    position,
    char,
    matchedPosition,
    stackBefore,
    stackAfter,
    removedBefore,
    removedAfter,
    processed,
    resultAfter: resultAfter(processed),
  });

  for (let index = 0; index < total; index += 1) {
    const char = chars[index];

    if (char === "(") {
      const stackBefore = [...stack];
      stack.push(index);
      steps.push(makeStep(
        "push",
        index,
        char,
        null,
        stackBefore,
        [...stack],
        [...removed],
        [...removed],
        index + 1,
      ));
      continue;
    }

    if (char === ")") {
      const stackBefore = [...stack];
      if (stack.length > 0) {
        const matchedPosition = stack.pop();
        steps.push(makeStep(
          "match",
          index,
          char,
          matchedPosition,
          stackBefore,
          [...stack],
          [...removed],
          [...removed],
          index + 1,
        ));
      } else {
        const removedBefore = [...removed];
        removed[index] = true;
        steps.push(makeStep(
          "remove-close",
          index,
          char,
          null,
          stackBefore,
          [...stack],
          removedBefore,
          [...removed],
          index + 1,
        ));
      }
      continue;
    }

    // Letters (and any non-parenthesis character) never affect validity.
    const stackBefore = [...stack];
    steps.push(makeStep(
      "keep",
      index,
      char,
      null,
      stackBefore,
      [...stack],
      [...removed],
      [...removed],
      index + 1,
    ));
  }

  // Anything still on the stack is an "(" that never found its ")".
  while (stack.length > 0) {
    const position = stack[stack.length - 1];
    const stackBefore = [...stack];
    stack.pop();
    const stackAfter = [...stack];
    const removedBefore = [...removed];
    removed[position] = true;
    steps.push(makeStep(
      "remove-open",
      position,
      "(",
      null,
      stackBefore,
      stackAfter,
      removedBefore,
      [...removed],
      total,
    ));
  }

  steps.push({
    type: "done",
    position: null,
    char: "",
    matchedPosition: null,
    stackBefore: [],
    stackAfter: [],
    removedBefore: [...removed],
    removedAfter: [...removed],
    processed: total,
    resultAfter: resultAfter(total),
  });

  const removedPositions = [];
  removed.forEach((value, index) => {
    if (value) removedPositions.push(index);
  });

  return {
    input,
    chars,
    steps,
    answer: steps[steps.length - 1].resultAfter,
    removedPositions,
    keptCount: total - removedPositions.length,
    removedCount: removedPositions.length,
  };
}

export function isValidParentheses(value) {
  const stack = [];
  for (const char of value) {
    if (char === "(") {
      stack.push(char);
    } else if (char === ")") {
      if (stack.length === 0) return false;
      stack.pop();
    }
  }
  return stack.length === 0;
}

// Random puzzle with a guaranteed parenthesis and length bounded by the
// player's sidebar limit. The optional `random` seam keeps tests deterministic.
export function createRandomPuzzle(maxLength, random = Math.random) {
  const limit = Math.max(2, Math.min(120, Math.floor(maxLength)));
  const minLength = Math.min(8, limit);
  const length = Math.floor(random() * (limit - minLength + 1)) + minLength;
  const parts = [];
  let balance = 0;

  for (let index = 0; index < length; index += 1) {
    const roll = random();
    if (roll < 0.22) {
      parts.push("(");
      balance += 1;
    } else if (roll < 0.45 && balance > 0) {
      parts.push(")");
      balance -= 1;
    } else if (roll < 0.6) {
      // Unmatched closing bracket: guaranteed to teach a removal.
      parts.push(")");
    } else if (roll < 0.66) {
      // Extra opening bracket: flushed and removed at the end.
      parts.push("(");
    } else {
      parts.push(String.fromCharCode(97 + Math.floor(random() * 26)));
    }
  }

  if (!parts.includes("(") && !parts.includes(")")) parts[0] = "(";
  return parts.join("");
}