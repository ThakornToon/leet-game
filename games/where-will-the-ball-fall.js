import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ลูกบอลจะตกช่องไหน?", "Where will the ball fall?"),
    description: t(
      "เลือกลูกบอลจากด้านบน แล้วปล่อยให้ไหลผ่านแผงเอียงทีละแถว แผงที่ติดกันคนละทิศหรือชนขอบจะทำให้ติด",
      "Choose a ball at the top and guide it through the slanted panels one row at a time. Mismatched adjacent slopes or a wall will trap it.",
    ),
  });
  let grid = [];
  let rows = 6;
  let columns = 7;
  let startColumn = -1;
  let row = 0;
  let column = -1;
  let finished = false;
  let trail = new Set();
  let maxDimension = 20;
  const starts = element("div", "number-tiles");
  const board = element("div", "cell-grid");
  const answerField = labelledInput(t("ช่องทางออก (1 ถึง 7 หรือ -1 ถ้าติด)", "Exit column (1 to 7, or -1 if stuck)"), {
    type: "number",
    min: -1,
    max: columns,
    step: 1,
  });
  const panel = sidePanel(
    shell.sidebar,
    t("ทำนายทางออก", "Predict the exit"),
    t("ลูกบอลจะออกตรงไหน?", "Where does it exit?"),
    t("เลือกคอลัมน์เริ่มต้น แล้วจำลองจนลูกบอลออกด้านล่างหรือติดกับดัก", "Choose a starting column, then simulate until the ball exits the bottom or gets trapped."),
  );
  const checkButton = actionButton(t("ส่งคำตอบ", "Submit answer"), checkAnswer, "button-primary");
  panel.append(answerField.label, checkButton);
  shell.board.append(
    element("p", "lane-label", t("เลือกคอลัมน์เริ่มต้น", "Choose a starting column")),
    starts,
    board,
  );
  const stepButton = actionButton(t("ปล่อยลงหนึ่งแถว", "Drop one row"), step, "button-primary");
  shell.actions.append(
    stepButton,
    actionButton(t("สุ่มแผงใหม่", "Randomize board"), newRound, "button-secondary"),
  );
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("สังเกตแผงข้างเคียง", "Check adjacent panels")),
    element("h3", "", t("ทิศทางต้องเข้าคู่กัน", "Slopes must match")),
    element("p", "", t("ลูกบอลผ่านได้เมื่อแผงข้างช่องถัดไปเอียงทิศเดียวกันและไม่หลุดขอบ", "The ball can pass only when the neighboring panel tilts the same way and stays within the grid.")),
  );
  shell.sidebar.append(guide);
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"),
    min: 6,
    max: 20,
    onApply: (value) => {
      maxDimension = value;
      newRound();
    },
  });

  function render() {
    starts.replaceChildren(...Array.from({ length: columns }, (_, index) => {
      const button = actionButton(String(index + 1), () => chooseStart(index), `choice-tile${index === startColumn ? " is-selected" : ""}`);
      button.disabled = !finished && startColumn >= 0;
      button.setAttribute("aria-label", t(`เริ่มคอลัมน์ ${index + 1}`, `Start in column ${index + 1}`));
      return button;
    }));
    board.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    board.replaceChildren();
    grid.forEach((line, rowIndex) => line.forEach((slope, columnIndex) => {
      const key = `${rowIndex},${columnIndex}`;
      const cell = element(
        "div",
        `cell-button${trail.has(key) ? " is-selected" : ""}${startColumn >= 0 && rowIndex === row && columnIndex === column && !finished ? " cell-land" : ""}`,
        slope === 1 ? "↘" : "↙",
      );
      cell.setAttribute("aria-label", t(`แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: เอียง ${slope === 1 ? "ขวา" : "ซ้าย"}`, `Row ${rowIndex + 1}, column ${columnIndex + 1}: slopes ${slope === 1 ? "right" : "left"}`));
      board.append(cell);
    }));
    stepButton.disabled = startColumn < 0 || finished;
  }

  function chooseStart(index) {
    if (startColumn >= 0 && !finished) return;
    startColumn = index;
    column = index;
    row = 0;
    finished = false;
    trail = new Set([`0,${index}`]);
    answerField.input.value = "";
    answerField.input.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t(`เริ่มที่คอลัมน์ ${index + 1} แล้ว ปล่อยลูกบอลทีละแถว`, `Starting at column ${index + 1}. Drop the ball one row at a time.`));
    render();
  }

  function step() {
    if (startColumn < 0 || finished) return;
    const nextColumn = column + grid[row][column];
    if (nextColumn < 0 || nextColumn >= columns || grid[row][column] !== grid[row][nextColumn]) {
      finished = true;
      setStatus(shell, t(`ลูกบอลติดที่แถว ${row + 1}`, `The ball is stuck at row ${row + 1}.`), "error");
    } else {
      column = nextColumn;
      row += 1;
      if (row >= rows) {
        finished = true;
        setStatus(shell, t(`ลูกบอลออกทางคอลัมน์ ${column + 1}`, `The ball exits at column ${column + 1}.`), "success");
      } else {
        trail.add(`${row},${column}`);
        setStatus(shell, t(`ลูกบอลถึงแถว ${row + 1} คอลัมน์ ${column + 1}`, `Ball reached row ${row + 1}, column ${column + 1}.`));
      }
    }
    render();
  }

  function simulate(start) {
    let current = start;
    for (let r = 0; r < rows; r += 1) {
      const next = current + grid[r][current];
      if (next < 0 || next >= columns || grid[r][current] !== grid[r][next]) return -1;
      current = next;
    }
    return current + 1;
  }

  function checkAnswer() {
    const raw = answerField.input.value.trim();
    const answer = Number(raw);
    if (!raw || !Number.isInteger(answer) || answer < -1 || answer > columns || answer === 0) {
      answerField.input.setCustomValidity(t(`ใส่ -1 หรือคอลัมน์ตั้งแต่ 1 ถึง ${columns}`, `Enter -1 or a column from 1 to ${columns}.`));
      answerField.input.reportValidity();
      return;
    }
    answerField.input.setCustomValidity("");
    if (startColumn < 0) {
      setStatus(shell, t("เลือกลูกบอลเริ่มต้นก่อนส่งคำตอบ", "Choose a starting column before submitting."), "error");
      return;
    }
    if (!finished) {
      setStatus(shell, t("จำลองลูกบอลจนถึงทางออกหรือติดก่อนส่งคำตอบ", "Simulate until the ball exits or gets stuck before submitting."), "error");
      return;
    }
    const expected = simulate(startColumn);
    if (answer === expected) {
      setStatus(shell, expected === -1
        ? t("ถูกต้อง ลูกบอลติดอยู่ในแผง", "Correct! The ball gets stuck.")
        : t(`ถูกต้อง ลูกบอลออกช่อง ${expected}`, `Correct! The ball exits at column ${expected}.`), "success");
      showFeedback(shell, "success", t("ทำนายเส้นทางลูกบอลได้ถูกต้อง", "You predicted the ball's path correctly."));
    } else {
      setStatus(shell, t(`คำตอบที่ส่งคือ ${answer} แต่ผลจริงคือ ${expected}`, `You submitted ${answer}, but the result is ${expected}.`), "error");
      showFeedback(shell, "error", t("ตรวจทิศทางของแผงและช่องข้างเคียงอีกครั้ง", "Check the slopes and neighboring cells again."));
    }
  }

  function newRound() {
    rows = randomSize(6, maxDimension);
    columns = randomSize(6, maxDimension);
    grid = Array.from({ length: rows }, () =>
      Array.from({ length: columns }, () => randomInteger(0, 1) ? 1 : -1),
    );
    startColumn = -1;
    column = -1;
    row = 0;
    finished = false;
    trail = new Set();
    answerField.input.max = String(columns);
    answerField.input.value = "";
    answerField.input.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("เลือกคอลัมน์ด้านบนเพื่อปล่อยลูกบอล", "Choose a column above to drop the ball."));
    render();
  }

  answerField.input.addEventListener("input", () => answerField.input.setCustomValidity(""));
  newRound();
}
