import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const seed = [
  [0, 0, 0, 0, 0],
  [0, 0, 1, 0, 0],
  [0, 0, 1, 0, 0],
  [0, 0, 1, 0, 0],
  [0, 0, 0, 0, 0],
];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("คาดเดารุ่นถัดไป", "Predict the next generation"),
    description: t(
      "เลือกเซลล์มีชีวิตในกระดานคำตอบให้ตรงกับรุ่นถัดไปของ Game of Life",
      "Mark the live cells in your answer board to match the next Game of Life generation.",
    ),
  });
  let current = seed.map((row) => [...row]);
  let answer = current.map((row) => row.map(() => 0));
  let maxDimension = 20;
  const boards = element("div", "life-boards");
  const currentBoard = element("div", "life-board");
  const answerBoard = element("div", "life-board");
  const currentSection = element("section", "life-board-section");
  currentSection.append(element("h3", "", t("รุ่นปัจจุบัน · แตะเพื่อแก้", "Current generation · tap to edit")), currentBoard);
  const answerSection = element("section", "life-board-section");
  answerSection.append(element("h3", "", t("คำตอบของคุณ · รุ่นถัดไป", "Your answer · next generation")), answerBoard);
  boards.append(currentSection, answerSection);
  shell.board.append(boards);
  shell.actions.append(
    actionButton(t("ตรวจรุ่นถัดไป", "Check next generation"), checkAnswer, "button-primary"),
    actionButton(t("สุ่มกระดานและขนาด", "Randomize board & size"), randomPattern, "button-secondary"),
    actionButton(t("ล้างคำตอบ", "Clear answer"), clearAnswer, "button-outline"),
  );
  sidePanel(
    shell.sidebar,
    t("กติกาเซลล์", "Cell rules"),
    t("เพื่อนบ้าน 8 ช่อง", "Eight neighbors"),
    t(
      "เซลล์มีชีวิตที่มีเพื่อนบ้าน 2 หรือ 3 ช่องจะอยู่ต่อ เซลล์ตายที่มีเพื่อนบ้าน 3 ช่องจะเกิดใหม่",
      "A live cell survives with two or three live neighbors. A dead cell becomes alive with exactly three.",
    ),
  );
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("วิธีตอบ", "How to answer")),
    element("h3", "", t("แตะช่องเพื่อสลับสถานะ", "Tap cells to toggle them")),
    element("p", "", t("กระดานซ้ายเป็นรุ่นปัจจุบัน กระดานขวาให้คุณกรอกสถานะที่คาดว่าจะเกิดในรุ่นถัดไป", "The left board shows the current generation. Fill in the next generation on the right.")),
  );
  shell.sidebar.append(guide);
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"),
    min: 6,
    max: 20,
    onApply: (value) => {
      maxDimension = value;
      randomPattern();
    },
  });

  function renderBoard(container, grid, editable, prefix) {
    container.replaceChildren();
    grid.forEach((row, rowIndex) => {
      row.forEach((alive, columnIndex) => {
        const button = actionButton(
          alive ? "●" : "·",
          () => {
            if (!editable) return;
            grid[rowIndex][columnIndex] = alive ? 0 : 1;
            if (container === currentBoard) current = grid;
            else answer = grid;
            render();
          },
          `life-cell${alive ? " is-alive" : ""}${editable ? " is-editable" : ""}`,
        );
        button.disabled = !editable;
        button.setAttribute("aria-pressed", String(Boolean(alive)));
        button.setAttribute("aria-label", t(
          `${prefix} แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: ${alive ? "มีชีวิต" : "ตาย"}`,
          `${prefix}, row ${rowIndex + 1}, column ${columnIndex + 1}: ${alive ? "alive" : "dead"}`,
        ));
        container.append(button);
      });
    });
  }

  function render() {
    currentBoard.style.gridTemplateColumns = `repeat(${current[0].length}, minmax(0, 1fr))`;
    answerBoard.style.gridTemplateColumns = `repeat(${answer[0].length}, minmax(0, 1fr))`;
    renderBoard(currentBoard, current, true, t("รุ่นปัจจุบัน", "Current generation"));
    renderBoard(answerBoard, answer, true, t("คำตอบ", "Answer"));
  }

  function nextGeneration(grid) {
    return grid.map((row, rowIndex) =>
      row.map((alive, columnIndex) => {
        let neighbors = 0;
        for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
          for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
            if (rowOffset === 0 && columnOffset === 0) continue;
            const neighborRow = rowIndex + rowOffset;
            const neighborColumn = columnIndex + columnOffset;
            if (
              neighborRow >= 0 &&
              neighborRow < grid.length &&
              neighborColumn >= 0 &&
              neighborColumn < row.length
            ) {
              neighbors += grid[neighborRow][neighborColumn];
            }
          }
        }
        return alive ? Number(neighbors === 2 || neighbors === 3) : Number(neighbors === 3);
      }),
    );
  }

  function checkAnswer() {
    const expected = nextGeneration(current);
    const correct = expected.every((row, rowIndex) =>
      row.every((cell, columnIndex) => cell === answer[rowIndex][columnIndex]),
    );
    if (correct) {
      setStatus(shell, t("ถูกต้อง กระดานคำตอบตรงกับรุ่นถัดไป", "Correct! Your board matches the next generation."), "success");
      showFeedback(shell, "success", t("กฎการเกิดและการอยู่รอดของเซลล์ถูกต้อง", "You applied the birth and survival rules correctly."));
    } else {
      setStatus(shell, t("ยังไม่ตรง ลองนับเพื่อนบ้านรอบแต่ละช่องอีกครั้ง", "Not quite. Count the neighbors around each cell again."), "error");
      showFeedback(shell, "error", t("ตรวจทั้งเซลล์ที่ควรเกิดใหม่และเซลล์ที่ควรตาย", "Check both cells that become alive and cells that die."));
    }
  }

  function randomPattern() {
    const height = randomInteger(6, maxDimension);
    const width = randomInteger(6, maxDimension);
    current = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => (Math.random() < 0.34 ? 1 : 0)),
    );
    answer = current.map((row) => row.map(() => 0));
    clearFeedback(shell);
    setStatus(shell, t("ตั้งกระดานคำตอบให้เป็นรุ่นถัดไป", "Set your answer board to the next generation."));
    render();
  }

  function clearAnswer() {
    answer = current.map((row) => row.map(() => 0));
    clearFeedback(shell);
    setStatus(shell, t("ล้างกระดานคำตอบแล้ว", "Answer board cleared."));
    render();
  }

  setStatus(shell, t("คำนวณแต่ละช่องจากเพื่อนบ้านทั้ง 8 ช่อง", "Use all eight neighbors to calculate each cell."));
  render();
}
