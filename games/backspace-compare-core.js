export const MIN_LEN = 4;
export const MAX_LEN = 12;
export const DEFAULT_LEN = 6;

const LETTERS = ["a", "b", "c", "d"];

function randomString(len) {
  let out = "";
  for (let i = 0; i < len; i += 1) {
    const useBackspace = i > 0 && Math.random() < 0.32;
    out += useBackspace ? "#" : LETTERS[Math.floor(Math.random() * LETTERS.length)];
  }
  return out;
}

function evalBackspace(str) {
  const stack = [];
  for (const ch of str) {
    if (ch === "#") stack.pop();
    else stack.push(ch);
  }
  return stack.join("");
}

export function randomizeBackspacePair(maxLen = DEFAULT_LEN) {
  const len = Math.max(MIN_LEN, Math.min(MAX_LEN, Number(maxLen) || DEFAULT_LEN));
  const s = randomString(len);
  // ~55% chance to construct a string t that evaluates to the same result with different backspaces
  if (Math.random() < 0.55) {
    const target = evalBackspace(s);
    const chars = [...target];
    while (chars.length < len) {
      const pos = Math.floor(Math.random() * (chars.length + 1));
      const noise = LETTERS[Math.floor(Math.random() * LETTERS.length)];
      chars.splice(pos, 0, noise, "#");
    }
    return { s, t: chars.slice(0, Math.max(len, chars.length)).join("") };
  }
  return { s, t: randomString(len) };
}

export function buildBackspaceSteps(s, strT) {
  const stackS = [];
  const stackT = [];
  const steps = [
    {
      kind: "intro",
      target: null,
      index: -1,
      char: "",
      action: "",
      popped: null,
      sIndex: -1,
      tIndex: -1,
      stackS: [],
      stackT: [],
      equal: null,
    },
  ];

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    let popped = null;
    let action = "push";
    if (ch === "#") {
      action = stackS.length > 0 ? "pop" : "noop";
      popped = stackS.pop() ?? null;
    } else {
      stackS.push(ch);
    }
    steps.push({
      kind: "step",
      target: "s",
      index: i,
      char: ch,
      action,
      popped,
      sIndex: i,
      tIndex: -1,
      stackS: [...stackS],
      stackT: [...stackT],
      equal: null,
    });
  }

  for (let j = 0; j < strT.length; j += 1) {
    const ch = strT[j];
    let popped = null;
    let action = "push";
    if (ch === "#") {
      action = stackT.length > 0 ? "pop" : "noop";
      popped = stackT.pop() ?? null;
    } else {
      stackT.push(ch);
    }
    steps.push({
      kind: "step",
      target: "t",
      index: j,
      char: ch,
      action,
      popped,
      sIndex: s.length - 1,
      tIndex: j,
      stackS: [...stackS],
      stackT: [...stackT],
      equal: null,
    });
  }

  const finalS = stackS.join("");
  const finalT = stackT.join("");
  steps.push({
    kind: "done",
    target: null,
    index: -1,
    char: "",
    action: "",
    popped: null,
    sIndex: s.length - 1,
    tIndex: strT.length - 1,
    stackS: [...stackS],
    stackT: [...stackT],
    equal: finalS === finalT,
  });

  return steps;
}
