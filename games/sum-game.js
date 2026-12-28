import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js?v=230";
import {
  LIMITS,
  analyze,
  buildSteps,
  generateRandomProblem,
} from "./sum-game-core.js?v=2";

const AUTO_DELAY_MS = 950;
const DEFAULT_NUM = LIMITS.defaultQuestion;
const MIN_LENGTH = LIMITS.minLength;
const MAX_LENGTH = LIMITS.maxLength;
const MAX_QUESTION_MARKS = LIMITS.maxQuestionMarks;

const signed = (value) => String(value).replace("-", "−");

function sideName(side) {
  return side === "left" ? t("ครึ่งซ้าย", "left half") : t("ครึ่งขวา", "right half");
}

function buildHalf(side) {
  const wrap = element("section", `sg-half sg-half-${side}`);
  const head = element("div", "sg-half-head");
  const label = element("span", "sg-half-label", t(
    side === "left" ? "ครึ่งซ้าย" : "ครึ่งขวา",
    side === "left" ? "Left half" : "Right half",
  ));
  const sum = element("strong", "sg-half-sum", "0");
  head.append(label, sum);
  const tiles = element("div", "sg-tiles");
  wrap.append(head, tiles);
  return { wrap, tiles, sum };
}

function tileEl(char, index, side) {
  const tile = element("div", `sg-tile${char === "?" ? " is-question" : " is-digit"}`);
  tile.dataset.side = side;
  tile.dataset.position = String(index);
  tile.dataset.char = char;
  tile.setAttribute("role", "img");
  tile.setAttribute(
    "aria-label",
    char === "?"
      ? t(`ตำแหน่ง ${index + 1} ใน ${sideName(side)}: เครื่องหมาย ?`, `Position ${index + 1} in the ${sideName(side)}: ?`)
      : t(`ตำแหน่ง ${index + 1} ใน ${sideName(side)}: ตัวเลข ${char}`, `Position ${index + 1} in the ${sideName(side)}: digit ${char}`),
  );
  tile.append(element("span", "sg-tile-char", char));
  return tile;
}

function buildBars() {
  const root = element("div", "sg-bars");
  const head = element("div", "sg-bars-head");
  head.append(
    element("span", "sg-bars-title", t("ผลรวมที่รู้อยู่", "Known sums")),
    element("span", "sg-bars-hint", t("ความยาวของแถบเทียบผลรวม", "Bar length compares the sums")),
  );
  const makeRow = (labelTh, labelEn, fillClass) => {
    const row = element("div", "sg-bar-row");
    const label = element("span", "sg-bar-label", t(labelTh, labelEn));
    const track = element("div", "sg-bar-track");
    const fill = element("span", `sg-bar-fill ${fillClass}`);
    track.append(fill);
    const value = element("strong", "sg-bar-value", "0");
    row.append(label, track, value);
    return { row, fill, value };
  };
  const left = makeRow("ซ้าย", "Left", "is-left");
  const right = makeRow("ขวา", "Right", "is-right");
  root.append(head, left.row, right.row);
  return { root, left, right };
}

function buildStats() {
  const root = element("div", "sg-stats");
  const head = element("div", "sg-stats-head");
  head.append(
    element("span", "sg-stats-title", t("ข้อมูลกระดาน", "Board data")),
    element("span", "sg-stats-hint", t("ค่าจากกระดาน", "Values from the board")),
  );
  const grid = element("div", "sg-stats-grid");
  const make = (key, labelTh, labelEn) => {
    const item = element("div", "sg-stat");
    const label = element("span", "sg-stat-label", t(labelTh, labelEn));
    const value = element("strong", "sg-stat-value", "0");
    item.append(label, value);
    grid.append(item);
    return { key, item, value };
  };
  root.append(head, grid);
  return {
    root,
    grid,
    chips: {
      q1: make("q1", "? ซ้าย", "? left"),
      q2: make("q2", "? ขวา", "? right"),
      totalQ: make("totalQ", "? รวม", "? total"),
      s1: make("s1", "ผลรวม ซ้าย", "left sum"),
      s2: make("s2", "ผลรวม ขวา", "right sum"),
      diff: make("diff", "ผลต่าง", "difference"),
    },
  };
}

function stepperItems(steps) {
  const items = [
    { th: "ดูกระดาน", en: "Board" },
    { th: "นับ ?", en: "Count ?" },
    { th: "บวก", en: "Add" },
    { th: "เช็กคี่/คู่", en: "Check parity" },
  ];
  if (steps.some((step) => step.kind === "balance")) {
    items.push({ th: "เช็กสมดุล", en: "Check balance" });
  }
  items.push({ th: "ผลลัพธ์", en: "Result" });
  return items;
}

function buildStepper(items) {
  const root = element("ol", "sg-stepper");
  root.replaceChildren(
    ...items.map((item) => element("li", "", t(item.th, item.en))),
  );
  return root;
}

function buildStepCard() {
  const root = element("section", "sg-step-card");
  const progress = element("div", "sg-progress");
  const fill = element("span", "sg-progress-fill");
  progress.append(fill);

  const head = element("div", "sg-step-head");
  const kicker = element("p", "sg-kicker", "");
  const counter = element("span", "sg-step-counter", "");
  head.append(kicker, counter);

  const title = element("h3", "sg-step-title", "");
  const body = element("div", "sg-step-body");
  const equation = element("div", "sg-step-eq");
  const result = element("div", "sg-step-result");
  result.hidden = true;

  root.append(progress, head, title, body, equation, result);
  return { root, progress, fill, kicker, counter, title, body, equation, result };
}

function copyParagraphs(items) {
  const wrapper = element("div", "sg-step-copy");
  for (const [thai, english] of items) wrapper.append(element("p", "", t(thai, english)));
  return wrapper;
}

function equationLines(items) {
  const wrapper = element("div", "sg-step-eq");
  for (const [thai, english] of items) wrapper.append(element("div", "sg-eq-line", t(thai, english)));
  return wrapper;
}

function stepTitle(step) {
  switch (step.kind) {
    case "intro":
      return t("ดูกระดานก่อน", "Look at the board");
    case "counts":
      return t("นับ ? ในแต่ละครึ่ง", "Count ? in each half");
    case "sums":
      return t("บวกตัวเลขที่รู้อยู่แล้ว", "Add the known digits");
    case "parity":
      return step.parity === 1
        ? t("? ทั้งหมดเป็นคี่ — Alice ได้การส่งสุดท้าย", "Total ? is odd — Alice gets the last move")
        : t("? ทั้งหมดเป็นคู่ — ต้องเช็กสมดุล", "Total ? is even — check the balance");
    case "balance":
      return step.totalQ === 0
        ? t("ไม่มี ? — เทียบผลรวมเดิม", "No ? — compare the original sums")
        : t("เช็กเงื่อนไขสมดุล", "Check the balance condition");
    case "done":
      return t("ผลลัพธ์", "Result");
    default:
      return t("ขั้น", "Step");
  }
}

function stepCopy(step) {
  if (step.kind === "intro") {
    return copyParagraphs([
      ["ตัวเลขถูกแบ่งเป็นครึ่งซ้ายและครึ่งขวา ความยาวเท่ากัน", "The number is split into a left half and a right half of equal length."],
      ["Alice ต้องการให้ผลรวมสองครึ่งไม่เท่ากัน ส่วน Bob ต้องการให้เท่ากัน", "Alice wants the two half-sums to differ; Bob wants them to match."],
      ["Alice เริ่มก่อน แต่ละครั้งเปลี่ยน ? เป็นตัวเลข 0–9 หนึ่งตำแหน่ง", "Alice moves first; each turn replaces one ? with a digit from 0 to 9."],
    ]);
  }
  if (step.kind === "counts") {
    return copyParagraphs([
      ["นับเครื่องหมาย ? ในครึ่งซ้ายและครึ่งขวาแยกกัน", "Count the ? marks in the left and right halves separately."],
      ["จำนวน ? ทั้งหมดคือผลรวมของสองครึ่ง", "The total ? count is the sum of the two halves."],
    ]);
  }
  if (step.kind === "sums") {
    return copyParagraphs([
      ["กัน ? ออกแล้วบวกเฉพาะตัวเลขในแต่ละครึ่ง", "Set the ? aside and add only the digits in each half."],
      ["ผลต่างที่ใช้ต่อของคือผลรวมซ้ายลบผลรวมขวา", "The difference used below is the left sum minus the right sum."],
    ]);
  }
  if (step.kind === "parity") {
    return step.parity === 1
      ? copyParagraphs([
          ["เมื่อจำนวน ? เป็นคี่ Alice มีการเคลื่อนที่มากกว่า Bob หนึ่งครั้ง", "With an odd number of ?, Alice has one more move than Bob."],
          ["การเล่นรอบสุดท้ายของเธอทำให้ผลรวมสองฝั่งไม่เท่ากันได้", "Her final move can make the two half-sums differ."],
        ])
      : copyParagraphs([
          ["เมื่อจำนวน ? เป็นคู่ ทั้งสองคนได้จำนวนเคลื่อนที่เท่ากัน", "With an even number of ?, both players have the same number of moves."],
          ["Bob อาจบดบังการเปลี่ยนได้ แต่ยังต้องเช็กเงื่อนไขสมดุล", "Bob may be able to cancel the change, but the balance condition still needs checking."],
        ]);
  }
  if (step.kind === "balance") {
    if (step.totalQ === 0) {
      return copyParagraphs([
        ["กระดานไม่มี ? ให้เปลี่ยน ดังนั้นผลรวมเดิมคือผลรวมสุดท้าย", "The board has no ? to replace, so the original sums are final."],
        ["ถ้าเท่ากัน Bob ชนะ ไม่เช่นนั้น Alice ชนะ", "If they match, Bob wins; otherwise Alice wins."],
      ]);
    }
    return copyParagraphs([
      ["จับคู่ ? ซ้ายกับ ? ขวาทีละคู่ Bob ตอบด้วยตัวเลขเดียวกัน เพื่อให้คู่นั้นไม่เปลี่ยนผลต่าง", "Pair one left ? with one right ?; Bob answers with the same digit so the pair does not change the difference."],
      ["ถ้าเหลือ ? ฝั่งเดียว จำนวนเป็นคู่ Bob จับคู่กันเอง ตอบให้ผลรวมคู่ = 9 ค่าเฉลี่ย 4.5 ต่อ ?", "If one side has extra ?, Bob pairs those and answers so each pair sums to 9 (4.5 average per ?)."],
      ["ดังนั้น Bob ชนะเมื่อผลต่างเริ่มต้นเท่า 4.5 × (? ขวา − ? ซ้าย) พอดี; นำสองคูณให้เป็นสมการเต็ม: 2 × (s1 − s2) = 9 × (q2 − q1)", "So Bob wins when the initial difference exactly equals 4.5 × (right ? − left ?); in integer form: 2 × (s1 − s2) = 9 × (q2 − q1)."],
      ["ไม่เช่นนั้น Alice ชนะ เพราะ Bob ไม่ชดเชยผลต่างได้ทุกกรณี", "Otherwise Alice wins because Bob cannot offset the difference in every case."],
    ]);
  }
  if (step.kind === "done") {
    const reasonTh = step.reason === "last-move"
      ? t("จำนวน ? เป็นคี่ Alice ได้การเล่นสุดท้าย", "The total ? count is odd, so Alice has the last move.")
      : step.reason === "balance"
        ? t("เงื่อนไขสมดุลเป็นจริง Bob จึงชนะ", "The balance condition holds, so Bob wins.")
        : t("เงื่อนไขสมดุลไม่เป็นจริง Alice จึงชนะ", "The balance condition does not hold, so Alice wins.");
    const reasonEn = step.reason === "last-move"
      ? t("With an odd number of ?, Alice gets the final move.", "With an odd number of ?, Alice gets the final move.")
      : step.reason === "balance"
        ? t("The balance condition is true, so Bob wins.", "The balance condition is true, so Bob wins.")
        : t("The balance condition is false, so Alice wins.", "The balance condition is false, so Alice wins.");
    const body = copyParagraphs([
      [`? ซ้าย = ${step.q1} · ? ขวา = ${step.q2} · ? รวม = ${step.totalQ}`, `? left = ${step.q1} · ? right = ${step.q2} · ? total = ${step.totalQ}`],
      [`ผลรวมซ้าย = ${step.s1} · ผลรวมขวา = ${step.s2} · ผลต่าง = ${signed(step.diff)}`, `Left sum = ${step.s1} · Right sum = ${step.s2} · Difference = ${signed(step.diff)}`],
      [reasonTh, reasonEn],
    ]);
    return body;
  }
  return copyParagraphs([]);
}

function stepEquation(step) {
  if (step.kind === "intro") {
    return equationLines([
      ["Alice: ผลรวมซ้าย ≠ ผลรวมขวา", "Alice: left sum ≠ right sum"],
      ["Bob: ผลรวมซ้าย = ผลรวมขวา", "Bob: left sum = right sum"],
    ]);
  }
  if (step.kind === "counts") {
    return equationLines([
      [`? ซ้าย = ${step.q1}`, `? left = ${step.q1}`],
      [`? ขวา = ${step.q2}`, `? right = ${step.q2}`],
      [`? รวม = ${step.q1} + ${step.q2} = ${step.totalQ}`, `? total = ${step.q1} + ${step.q2} = ${step.totalQ}`],
    ]);
  }
  if (step.kind === "sums") {
    const leftDigits = step.left.replace(/\?/g, "");
    const rightDigits = step.right.replace(/\?/g, "");
    const leftExpression = leftDigits ? leftDigits.split("").join(" + ") : "0";
    const rightExpression = rightDigits ? rightDigits.split("").join(" + ") : "0";
    return equationLines([
      [`ซ้าย = ${leftExpression} = ${step.s1}`, `Left = ${leftExpression} = ${step.s1}`],
      [`ขวา = ${rightExpression} = ${step.s2}`, `Right = ${rightExpression} = ${step.s2}`],
      [`ผลต่าง = ${step.s1} − ${step.s2} = ${signed(step.diff)}`, `Difference = ${step.s1} − ${step.s2} = ${signed(step.diff)}`],
    ]);
  }
  if (step.kind === "parity") {
    return equationLines([
      [`? รวม = ${step.q1} + ${step.q2} = ${step.totalQ}`, `? total = ${step.q1} + ${step.q2} = ${step.totalQ}`],
      [`${step.totalQ} % 2 = ${step.parity} (${step.parity === 1 ? "คี่" : "คู่"})`, `${step.totalQ} % 2 = ${step.parity} (${step.parity === 1 ? "odd" : "even"})`],
    ]);
  }
  if (step.kind === "balance") {
    if (step.totalQ === 0) {
      return equationLines([
        [`${step.s1} ${step.s1 === step.s2 ? "=" : "≠"} ${step.s2} → ${step.bobWins ? t("Bob ชนะ", "Bob wins") : t("Alice ชนะ", "Alice wins")}`,
          `${step.s1} ${step.s1 === step.s2 ? "=" : "≠"} ${step.s2} → ${step.bobWins ? "Bob wins" : "Alice wins"}`],
      ]);
    }
    return equationLines([
      ["2 × (s1 − s2) = 9 × (q2 − q1)", "2 × (s1 − s2) = 9 × (q2 − q1)"],
      [`2 × (${step.s1} − ${step.s2}) = ${signed(step.lhs)}`, `2 × (${step.s1} − ${step.s2}) = ${signed(step.lhs)}`],
      [`9 × (${step.q2} − ${step.q1}) = ${signed(step.rhs)}`, `9 × (${step.q2} − ${step.q1}) = ${signed(step.rhs)}`],
      [`${signed(step.lhs)} ${step.equal ? "=" : "≠"} ${signed(step.rhs)} → ${step.bobWins ? t("Bob ชนะ", "Bob wins") : t("Alice ชนะ", "Alice wins")}`,
        `${signed(step.lhs)} ${step.equal ? "=" : "≠"} ${signed(step.rhs)} → ${step.bobWins ? "Bob wins" : "Alice wins"}`],
    ]);
  }
  if (step.kind === "done") {
    return equationLines([
      [`? ซ้าย = ${step.q1} · ? ขวา = ${step.q2} · ? รวม = ${step.totalQ}`, `? left = ${step.q1} · ? right = ${step.q2} · ? total = ${step.totalQ}`],
      [`ผลรวมซ้าย = ${step.s1} · ผลรวมขวา = ${step.s2} · ผลต่าง = ${signed(step.diff)}`, `Left sum = ${step.s1} · Right sum = ${step.s2} · Difference = ${signed(step.diff)}`],
      [`${signed(step.lhs)} ${step.equal ? "=" : "≠"} ${signed(step.rhs)}`, `${signed(step.lhs)} ${step.equal ? "=" : "≠"} ${signed(step.rhs)}`],
      [`→ ${step.winner === "alice" ? t("Alice ชนะ", "Alice wins") : t("Bob ชนะ", "Bob wins")}`, `→ ${step.winner === "alice" ? "Alice wins" : "Bob wins"}`],
    ]);
  }
  return equationLines([]);
}

function showResult(stepCard, step, final = false) {
  const winner = step.winner === "alice" ? "alice" : "bob";
  const title = winner === "alice"
    ? t("Alice ชนะ", "Alice wins")
    : t("Bob ชนะ", "Bob wins");
  const note = final
    ? step.reason === "last-move"
      ? t("เพราะ ? ทั้งหมดเป็นคี่และ Alice ได้การเล่นสุดท้าย", "because the total ? count is odd and Alice has the last move.")
      : step.reason === "balance"
        ? t("เพราะเงื่อนไขสมดุลเป็นจริง", "because the balance condition holds.")
        : t("เพราะเงื่อนไขสมดุลไม่เป็นจริง", "because the balance condition does not hold.")
    : step.reason === "last-move"
      ? t("Alice ได้การเล่นรอบสุดท้าย", "Alice has the final move.")
      : step.bobWins
        ? t("เงื่อนไขสมดุลเป็นจริง", "The balance condition holds.")
        : t("เงื่อนไขสมดุลไม่เป็นจริง", "The balance condition does not hold.");
  stepCard.result.hidden = false;
  stepCard.result.classList.add("is-visible");
  stepCard.result.dataset.winner = winner;
  stepCard.result.classList.toggle("is-final", final);
  stepCard.result.replaceChildren(element("strong", "", title), element("span", "", note));
}

function finalMessage(step) {
  const winner = step.winner === "alice" ? t("Alice ชนะ", "Alice wins") : t("Bob ชนะ", "Bob wins");
  const reason = step.reason === "last-move"
    ? t("เพราะ ? ทั้งหมดเป็นคี่และ Alice ได้การเล่นสุดท้าย", "because the total ? count is odd and Alice has the last move.")
    : step.reason === "balance"
      ? t("เพราะเงื่อนไขสมดุลเป็นจริง", "because the balance condition holds.")
      : t("เพราะเงื่อนไขสมดุลไม่เป็นจริง", "because the balance condition does not hold.");
  return t(`${winner} — ${reason}`, `${winner} — ${reason}`);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Sum Game — ทำให้ผลรวมสองครึ่งสมดุล", "Sum Game — balance the two halves"),
    description: t(
      "อ่านตัวเลขที่มีช่อง ? แล้วตัดสินว่า Alice ชนะได้หรือไม่: นับ ? แต่ละครึ่ง บวกตัวเลขที่รู้ แล้วเช็ก 2×(ผลรวมซ้าย−ขวา)=9×(?=ขวา−?=ซ้าย) และ ? ทั้งหมดเป็นคู่ (ถ้า ? เป็นคี่ Alice ชนะ)",
      "Read a number with ? marks and decide whether Alice wins: count ? per half, add known digits, and check 2×(left−right)=9×(right?−left?) with an even total ? (if odd, Alice wins).",
    ),
  });

  let settings = {
    maxLength: LIMITS.defaultMaxLength,
    maxQuestionMarks: LIMITS.defaultMaxQuestionMarks,
  };
  let problem = { num: DEFAULT_NUM };
  let steps = buildSteps(problem.num).steps;
  let index = 0;
  let autoTimer = null;
  let leftTiles = [];
  let rightTiles = [];

  const left = buildHalf("left");
  const right = buildHalf("right");
  const divider = element("div", "sg-divider");
  divider.setAttribute("aria-hidden", "true");
  divider.append(element("span", "", "·"));

  const split = element("div", "sg-split");
  split.append(left.wrap, divider, right.wrap);

  const bars = buildBars();
  const stats = buildStats();
  const board = element("div", "sg-board");
  board.append(split, bars.root, stats.root);

  const stepper = buildStepper(stepperItems(steps));
  const stepCard = buildStepCard();
  board.append(stepper, stepCard.root);
  shell.board.append(board);

  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    () => goTo(index - 1),
    "button-outline",
  );
  const nextButton = actionButton(
    t("ขั้นถัดไป", "Next step"),
    () => goTo(index + 1),
    "button-primary",
  );
  const autoButton = actionButton(
    t("เล่นอัตโนมัติ", "Auto play"),
    toggleAuto,
    "button-secondary",
  );
  const resultButton = actionButton(
    t("ไปที่ผลลัพธ์", "Jump to result"),
    () => goTo(steps.length - 1),
    "button-outline",
  );
  const restartButton = actionButton(
    t("เริ่มใหม่", "Restart"),
    restart,
    "button-outline",
  );
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomize,
    "button-outline",
  );

  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";

  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  const settingsBox = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ขนาดช่อง ? และความยาว", "Board size and ? count"),
  );
  const lengthField = labelledInput(
    t(`ความยาวสูงสุด (${MIN_LENGTH}–${MAX_LENGTH})`, `Maximum length (${MIN_LENGTH}–${MAX_LENGTH})`),
    { type: "number", value: settings.maxLength, min: MIN_LENGTH, max: MAX_LENGTH, step: 2 },
  );
  const questionField = labelledInput(
    t(`? สูงสุด (0–${MAX_QUESTION_MARKS})`, `Maximum ? count (0–${MAX_QUESTION_MARKS})`),
    { type: "number", value: settings.maxQuestionMarks, min: 0, max: MAX_QUESTION_MARKS, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าที่เลือกใช้เป็นขอบเขตบน โจทย์ใหม่จะสุ่มความยาวและจำนวน ? ให้อยู่ในช่วงนี้",
      "The values are upper bounds. A new board is randomized with a length and ? count within these ranges.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    applySettings,
    "button-outline",
  );
  settingsBox.append(lengthField.label, questionField.label, settingsHint, applyButton);

  lengthField.input.addEventListener("input", () => {
    lengthField.input.setCustomValidity("");
  });
  questionField.input.addEventListener("input", () => {
    questionField.input.setCustomValidity("");
  });

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How to think"),
    t("Alice กับ Bob", "Alice and Bob"),
    t(
      "Alice ต้องการผลรวมสองครึ่งไม่เท่ากัน ส่วน Bob ต้องการให้เท่ากัน ทั้งสองคนเลือก ? หนึ่งช่องแล้วใส่ตัวเลข 0–9 สลับกันโดย Alice เริ่มก่อน",
      "Alice wants the half-sums to differ, Bob wants them to match. They take turns replacing one ? with a digit from 0 to 9, with Alice starting.",
    ),
  );
  const rules = element("div", "sg-rules");
  const ruleItems = [
    [t("Alice", "Alice"), t("ต้องการผลรวมครึ่งซ้าย ≠ ครึ่งขวา", "wants left sum ≠ right sum")],
    [t("Bob", "Bob"), t("ต้องการผลรวมครึ่งซ้าย = ครึ่งขวา", "wants left sum = right sum")],
    [t("Alice", "Alice"), t("เริ่มก่อนและเมื่อ ? ทั้งหมดเป็นคี่เธอได้การเล่นล่าสุด", "moves first and gets the last move when the total ? count is odd")],
  ];
  for (const [who, text] of ruleItems) {
    const row = element("div", "sg-rule");
    row.append(element("span", "sg-rule-mark", who), element("span", "", text));
    rules.append(row);
  }
  shell.sidebar.append(rules);

  const formula = element("div", "sg-formula");
  formula.append(element("strong", "", t("เงื่อนไขที่ทำให้ Bob ชนะ", "Bob wins when")) );
  formula.append(element("span", "",
    t("2 × (ผลรวมซ้าย − ผลรวมขวา) = 9 × (? ขวา − ? ซ้าย) และ ? ทั้งหมดเป็นคู่",
      "2 × (left sum − right sum) = 9 × (? right − ? left) and the total ? count is even."),
  ));
  formula.append(element("p", "sg-formula-note", t(
    "จับคู่ ? ซ้ายกับขวา Bob ตอบให้คู่เท่า; ? ที่เหลือเป็นคู่ Bob ทำให้ผลรวมคู่ 9 (เฉลี่ย 4.5 ต่อ ?) ถ้าเงื่อนไขไม่เป็นจริง Alice ชนะ",
    "Pair left ? with right ?; Bob cancels each pair. Extra ? come in pairs; Bob makes each pair sum 9 (4.5 average per ?). If the condition is false, Alice wins.",
  )));
  shell.sidebar.append(formula);

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เวลาการคำนวณ", "Running time"),
    t("อ่านตัวเลขทุกตัวอักษรครั้งเดียวและคำนวณสภาวะสุดท้าย", "Scan the characters once and evaluate the final condition."),
    [
      [t("สแกน", "Scan"), "O(n)", t("ความยาวสตริง", "string length")],
      [t("พื้นที่เก็บ", "Space"), "O(1)", t("เฉพาะตัวแปรนับ/ผลรวม", "a few counters and sums")],
    ],
  );

  shell.sidebar.append(settingsBox);

  function setBoard(num) {
    const data = analyze(num);
    leftTiles = [...data.left].map((char, index) => tileEl(char, index, "left"));
    rightTiles = [...data.right].map((char, index) => tileEl(char, index, "right"));
    left.tiles.replaceChildren(...leftTiles);
    right.tiles.replaceChildren(...rightTiles);
    left.sum.textContent = String(data.s1);
    right.sum.textContent = String(data.s2);
    updateBars(data);
    updateStats(data);
    stepper.replaceChildren(...stepperItems(steps).map((item) => element("li", "", t(item.th, item.en))));
  }

  function updateBars(data) {
    const max = 9 * data.half;
    const width = (value) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
    bars.left.fill.style.width = width(data.s1);
    bars.left.value.textContent = String(data.s1);
    bars.right.fill.style.width = width(data.s2);
    bars.right.value.textContent = String(data.s2);
    bars.root.setAttribute(
      "aria-label",
      t(`ผลรวมครึ่งซ้าย ${data.s1} ครึ่งขวา ${data.s2}`, `Left half sum ${data.s1}, right half sum ${data.s2}`),
    );
  }

  function updateStats(data) {
    stats.chips.q1.value.textContent = String(data.q1);
    stats.chips.q2.value.textContent = String(data.q2);
    stats.chips.totalQ.value.textContent = String(data.totalQ);
    stats.chips.s1.value.textContent = String(data.s1);
    stats.chips.s2.value.textContent = String(data.s2);
    stats.chips.diff.value.textContent = String(data.diff);
  }

  function updateStepper() {
    [...stepper.children].forEach((item, index) => {
      item.classList.toggle("is-current", index === currentIndex());
      item.classList.toggle("is-done", index < currentIndex());
    });
  }

  function currentIndex() {
    return index;
  }

  function updateActions() {
    const last = index === steps.length - 1;
    previousButton.disabled = index === 0;
    nextButton.disabled = last;
    resultButton.disabled = last;
    autoButton.disabled = last;
    autoButton.textContent = autoTimer
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");
  }

  function renderStep() {
    const step = steps[index];
    const preserveScrollY = window.scrollY;
    const total = steps.length;
    const focus = step.focus;

    [...leftTiles, ...rightTiles].forEach((tile) => {
      const isQuestion = tile.dataset.char === "?";
      let active = false;
      let muted = false;
      if (focus === "question" || (focus === "balance" && isQuestion)) {
        active = isQuestion;
        muted = !isQuestion;
      } else if (focus === "digit") {
        active = !isQuestion;
        muted = isQuestion;
      }
      tile.classList.toggle("is-focus", active);
      tile.classList.toggle("is-muted", muted);
    });

    const activeStats = new Set(
      step.kind === "counts" || step.kind === "parity"
        ? ["q1", "q2", "totalQ"]
        : step.kind === "sums"
          ? ["s1", "s2", "diff"]
          : step.kind === "balance"
            ? ["diff"]
            : [],
    );
    Object.values(stats.chips).forEach((chip) => {
      chip.item.classList.toggle("is-current", activeStats.has(chip.key));
    });

    stepCard.kicker.textContent = t(`ขั้น ${index + 1} / ${total}`, `Step ${index + 1} / ${total}`);
    stepCard.counter.textContent = step.kind === "done"
      ? t("ผลลัพธ์", "Result")
      : step.kind === "balance"
        ? t("เงื่อนไข", "Condition")
        : t("ระหว่างทาง", "In progress");
    stepCard.title.textContent = stepTitle(step);
    stepCard.body.replaceChildren(stepCopy(step));
    stepCard.equation.replaceChildren(stepEquation(step));

    stepCard.result.hidden = true;
    stepCard.result.removeAttribute("data-winner");
    stepCard.result.textContent = "";
    stepCard.result.classList.remove("is-final", "is-visible");
    if (step.kind === "parity" && step.parity === 1) {
      showResult(stepCard, step, false);
    } else if (step.kind === "balance") {
      showResult(stepCard, step, false);
    } else if (step.kind === "done") {
      showResult(stepCard, step, true);
    }

    updateStepper();
    stepCard.fill.style.width = `${total === 1 ? 100 : (index / (total - 1)) * 100}%`;
    setStatus(
      shell,
      t(`ขั้น ${index + 1} จาก ${total}: ${stepTitle(step)}`, `Step ${index + 1} of ${total}: ${stepTitle(step)}`),
      step.kind === "done" ? "success" : "",
    );

    if (step.kind === "done") showFeedback(shell, step.winner === "alice" ? "success" : "info", finalMessage(step));
    else clearFeedback(shell);

    if (window.scrollY !== preserveScrollY) {
      window.scrollTo({ top: preserveScrollY, behavior: "auto" });
    }

  }

  function goTo(nextIndex) {
    if (autoTimer) stopAuto();
    const target = Math.max(0, Math.min(steps.length - 1, nextIndex));
    if (target === index) return;
    index = target;
    renderStep();
    updateActions();
  }

  function startAuto() {
    if (autoTimer || index >= steps.length - 1) return;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = setInterval(() => {
      if (index >= steps.length - 1) {
        stopAuto();
        return;
      }
      index += 1;
      renderStep();
      updateActions();
      if (index >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      return;
    }
    startAuto();
  }

  function restart() {
    stopAuto();
    clearFeedback(shell);
    index = 0;
    renderStep();
    updateActions();
    setStatus(
      shell,
      t(`เริ่มใหม่บนกระดานเดิม: ความยาว ${steps[0].length}, ? = ${steps[0].totalQ}`, `Restarted on the same board: length ${steps[0].length}, ? = ${steps[0].totalQ}`),
      "",
    );
  }

  function randomize() {
    stopAuto();
    clearFeedback(shell);
    problem = generateRandomProblem(settings.maxLength, settings.maxQuestionMarks);
    steps = buildSteps(problem.num).steps;
    index = 0;
    setBoard(problem.num);
    renderStep();
    updateActions();
    setStatus(
      shell,
      t(`โจทย์ใหม่: ความยาว ${problem.length}, ? = ${problem.questionMarks}`, `New board: length ${problem.length}, ? = ${problem.questionMarks}`),
      "",
    );
  }

  function applySettings() {
    const lengthValue = lengthField.input.valueAsNumber;
    const questionValue = questionField.input.valueAsNumber;
    const validLength = Number.isInteger(lengthValue)
      && lengthValue >= MIN_LENGTH
      && lengthValue <= MAX_LENGTH
      && lengthValue % 2 === 0;
    const validQuestion = Number.isInteger(questionValue)
      && questionValue >= 0
      && questionValue <= MAX_QUESTION_MARKS;

    lengthField.input.setCustomValidity(
      validLength ? "" : t("ใส่ความยาวคู่ตั้งแต่ 4 ถึง 12", "Enter an even length from 4 to 12."),
    );
    questionField.input.setCustomValidity(
      validQuestion ? "" : t("ใส่จำนวน ? ตั้งแต่ 0 ถึง 6", "Enter a ? count from 0 to 6."),
    );

    if (!validLength || !validQuestion) {
      setStatus(
        shell,
        t("ตั้งค่าไม่ถูกต้อง กระดานปัจจุบันยังคงอยู่", "Invalid settings. The current board is unchanged."),
        "error",
      );
      return;
    }

    settings.maxLength = lengthValue;
    settings.maxQuestionMarks = questionValue;
    stopAuto();
    clearFeedback(shell);
    problem = generateRandomProblem(settings.maxLength, settings.maxQuestionMarks);
    steps = buildSteps(problem.num).steps;
    index = 0;
    setBoard(problem.num);
    renderStep();
    updateActions();
    setStatus(
      shell,
      t(
        `ตั้งค่าแล้ว: ความยาวสูงสุด ${lengthValue}, ? สูงสุด ${questionValue} · โจทย์ใหม่ ความยาว ${problem.length}, ? = ${problem.questionMarks}`,
        `Settings applied: max length ${lengthValue}, max ? ${questionValue} · new board length ${problem.length}, ? = ${problem.questionMarks}`,
      ),
      "",
    );
  }

  setBoard(problem.num);
  renderStep();
  updateActions();
}