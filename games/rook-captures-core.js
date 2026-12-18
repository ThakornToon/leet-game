export const BOARD_SIZE = 8;
export const MIN_PIECES = 3;
export const MAX_PIECES = 10;
export const DEFAULT_PIECES = 6;

export const ROOK_DIRS = [
  { dr: -1, dc: 0, arrow: "↑", nameTh: "ขึ้น (North)", nameEn: "Up (North)" },
  { dr: 0, dc: 1, arrow: "→", nameTh: "ขวา (East)", nameEn: "Right (East)" },
  { dr: 1, dc: 0, arrow: "↓", nameTh: "ลง (South)", nameEn: "Down (South)" },
  { dr: 0, dc: -1, arrow: "←", nameTh: "ซ้าย (West)", nameEn: "Left (West)" },
];

export function randomizeRookBoard(pieceCount = DEFAULT_PIECES) {
  const count = Math.max(MIN_PIECES, Math.min(MAX_PIECES, Number(pieceCount) || DEFAULT_PIECES));
  const board = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill("."));
  const rookR = Math.floor(Math.random() * 6) + 1;
  const rookC = Math.floor(Math.random() * 6) + 1;
  board[rookR][rookC] = "R";

  let placed = 0;
  while (placed < count) {
    // Bias placement along rook's row or column so rays hit pieces often
    const onLine = Math.random() < 0.75;
    const r = onLine && Math.random() < 0.5 ? rookR : Math.floor(Math.random() * BOARD_SIZE);
    const c = onLine && r !== rookR ? rookC : Math.floor(Math.random() * BOARD_SIZE);
    if (board[r][c] !== ".") continue;
    board[r][c] = Math.random() < 0.68 ? "p" : "B";
    placed += 1;
  }

  return board;
}

export function findRook(board) {
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      if (board[r][c] === "R") return [r, c];
    }
  }
  return [0, 0];
}

export function buildRookCaptureSteps(board) {
  const [rr, rc] = findRook(board);
  const captured = new Set();
  let captures = 0;

  const steps = [
    {
      kind: "intro",
      dirIdx: -1,
      rayCells: [],
      outcome: "",
      hitCoord: null,
      captures: 0,
      captured: new Set(),
      rook: [rr, rc],
    },
  ];

  ROOK_DIRS.forEach((dir, dirIdx) => {
    const rayCells = [];
    let outcome = "edge";
    let hitCoord = null;
    let r = rr + dir.dr;
    let c = rc + dir.dc;

    while (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
      rayCells.push(`${r},${c}`);
      const piece = board[r][c];
      if (piece === "p") {
        outcome = "capture";
        hitCoord = [r, c];
        captures += 1;
        captured.add(`${r},${c}`);
        break;
      }
      if (piece === "B") {
        outcome = "blocked";
        hitCoord = [r, c];
        break;
      }
      r += dir.dr;
      c += dir.dc;
    }

    steps.push({
      kind: "ray",
      dirIdx,
      rayCells,
      outcome,
      hitCoord,
      captures,
      captured: new Set(captured),
      rook: [rr, rc],
    });
  });

  steps.push({
    kind: "done",
    dirIdx: -1,
    rayCells: [],
    outcome: "",
    hitCoord: null,
    captures,
    captured: new Set(captured),
    rook: [rr, rc],
  });

  return steps;
}
