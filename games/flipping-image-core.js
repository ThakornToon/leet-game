export const MIN_SIZE = 2;
export const MAX_SIZE = 8;
export const DEFAULT_SIZE = 4;

export function cloneImage(image) {
  return image.map((row) => [...row]);
}

export function randomizeImage(size = DEFAULT_SIZE) {
  const n = Math.max(MIN_SIZE, Math.min(MAX_SIZE, Number(size) || DEFAULT_SIZE));
  const image = [];
  for (let r = 0; r < n; r += 1) {
    const row = [];
    for (let c = 0; c < n; c += 1) {
      row.push(Math.random() < 0.5 ? 0 : 1);
    }
    image.push(row);
  }
  return image;
}

export function countOnes(image) {
  let ones = 0;
  for (const row of image) {
    for (const bit of row) {
      if (bit === 1) ones += 1;
    }
  }
  return ones;
}

export function buildFlipImageSteps(initialImage) {
  const n = initialImage.length;
  const working = cloneImage(initialImage);
  const steps = [
    {
      kind: "intro",
      row: -1,
      doneRows: 0,
      beforeRow: null,
      flippedRow: null,
      afterRow: null,
      working: cloneImage(working),
    },
  ];

  for (let r = 0; r < n; r += 1) {
    const beforeRow = [...working[r]];
    const flippedRow = [...beforeRow].reverse();
    working[r] = [...flippedRow];
    steps.push({
      kind: "flip",
      row: r,
      doneRows: r,
      beforeRow,
      flippedRow,
      afterRow: null,
      working: cloneImage(working),
    });

    const invertedRow = flippedRow.map((bit) => 1 - bit);
    working[r] = [...invertedRow];
    steps.push({
      kind: "invert",
      row: r,
      doneRows: r + 1,
      beforeRow,
      flippedRow,
      afterRow: invertedRow,
      working: cloneImage(working),
    });
  }

  steps.push({
    kind: "done",
    row: -1,
    doneRows: n,
    beforeRow: null,
    flippedRow: null,
    afterRow: null,
    working: cloneImage(working),
  });

  return steps;
}
