export const MIN_WORDS = 3;
export const MAX_WORDS = 6;

const WORD_BANK = [
  "hello", "hallo", "world", "apple", "apply", "grape", "shape",
  "stone", "store", "storm", "light", "night", "sight", "mouse",
  "house", "code", "node", "mode", "tree", "free", "play", "plan",
];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function buildMagicSteps(dictionary, searchWord) {
  const steps = [
    {
      kind: "intro",
      wordIndex: -1,
      word: null,
      lengthMatch: false,
      diffPositions: [],
      matched: false,
    },
  ];

  for (let i = 0; i < dictionary.length; i += 1) {
    const word = dictionary[i];
    if (word.length !== searchWord.length) {
      steps.push({
        kind: i === dictionary.length - 1 ? "done" : "check",
        wordIndex: i,
        word,
        lengthMatch: false,
        diffPositions: [],
        matched: false,
      });
      continue;
    }

    const diffPositions = [];
    for (let k = 0; k < word.length; k += 1) {
      if (word[k] !== searchWord[k]) diffPositions.push(k);
    }
    const matched = diffPositions.length === 1;
    steps.push({
      kind: matched || i === dictionary.length - 1 ? "done" : "check",
      wordIndex: i,
      word,
      lengthMatch: true,
      diffPositions,
      matched,
    });
    if (matched) break;
  }

  return steps;
}

export function randomizeMagicDict(wordCount = 4) {
  const safeCount = Math.max(MIN_WORDS, Math.min(MAX_WORDS, wordCount));
  const pool = [...WORD_BANK];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const dictionary = pool.slice(0, safeCount);
  const base = dictionary[randomInt(0, dictionary.length - 1)];

  const mode = Math.random();
  let searchWord = base;
  if (mode < 0.72) {
    // Flip exactly 1 letter
    const pos = randomInt(0, base.length - 1);
    const letters = "abcdefghijklmnopqrstuvwxyz".replace(base[pos], "");
    const rep = letters[randomInt(0, letters.length - 1)];
    searchWord = base.slice(0, pos) + rep + base.slice(pos + 1);
  } else if (mode < 0.88) {
    // Flip 2 letters (likely false)
    const p1 = 0;
    const p2 = base.length - 1;
    searchWord = "z" + base.slice(1, p2) + "q";
  }
  return { dictionary, searchWord };
}
