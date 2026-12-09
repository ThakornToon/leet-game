import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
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
    title: t("ทำนายผลการทำเมทริกซ์เป็นศูนย์", "Predict the zeroed matrix"),
    description: t(
      "เลือกทุกช่องที่จะกลายเป็นศูนย์ เมื่อช่องที่เป็นศูนย์ทำให้ทั้งแถวและคอลัมน์เป็นศูนย์",
      "Select every cell that becomes zero when each existing zero clears its entire row and column.",
    ),
  });
  let matrix = [];
  let maxDimension = 20;
  let selected = new Set();
  const grid = element("div", "cell-grid");
  const checkButton = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const panel = sidePanel(
    shell.sidebar,
    t("เลือกช่องผลลัพธ์", "Select the result"),
    t("ช่องใดจะเป็นศูนย์?", "Which cells become zero?"),
    t(
      "แตะทุกช่องที่ควรเป็นศูนย์หลังใช้กฎ รวมช่องที่เป็นศูนย์ตั้งแต่แรกด้วย",
      "Select every cell that will be zero, including the original zeroes.",
    ),
  );
  panel.append(checkButton);
  shell.board.append(grid);
  shell.actions.append(actionButton(t("สุ่มเมทริกซ์ใหม่", "Randomize matrix"), newRound, "button-secondary"));
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"),
    min: 6,
    max: 20,
    onApply: (value) => {
      maxDimension = value;
      newRound();
    },
  });

  function expectedCells() {
    const zeroRows = new Set();
    const zeroColumns = new Set();
    matrix.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
      if (value === 0) {
        zeroRows.add(rowIndex);
        zeroColumns.add(columnIndex);
      }
    }));
    const cells = new Set();
    matrix.forEach((row, rowIndex) => row.forEach((_, columnIndex) => {
      if (zeroRows.has(rowIndex) || zeroColumns.has(columnIndex)) {
        cells.add(`${rowIndex},${columnIndex}`);
      }
    }));
    return cells;
  }

  function render() {
    grid.style.gridTemplateColumns = `repeat(${matrix[0].length}, minmax(0, 1fr))`;
    grid.replaceChildren(...matrix.flatMap((row, rowIndex) => row.map((value, columnIndex) => {
      const key = `${rowIndex},${columnIndex}`;
      const button = actionButton(String(value), () => toggleCell(key), "cell-button choice-tile");
      button.classList.toggle("is-selected", selected.has(key));
      button.setAttribute("aria-pressed", String(selected.has(key)));
      button.setAttribute("aria-label", t(
        `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1} ค่า ${value}${selected.has(key) ? " เลือกแล้ว" : ""}`,
        `Row ${rowIndex + 1}, column ${columnIndex + 1}, value ${value}${selected.has(key) ? ", selected" : ""}`,
      ));
      return button;
    })));
  }

  function toggleCell(key) {
    if (selected.has(key)) selected.delete(key);
    else selected.add(key);
    clearFeedback(shell);
    setStatus(shell, t(`เลือก ${selected.size} ช่อง`, `${selected.size} cell(s) selected.`));
    render();
  }

  function checkAnswer() {
    const expected = expectedCells();
    const correct = selected.size === expected.size && [...selected].every((key) => expected.has(key));
    if (correct) {
      setStatus(shell, t(`ถูกต้อง มีช่องเป็นศูนย์ทั้งหมด ${expected.size} ช่อง`, `Correct! ${expected.size} cells become zero.`), "success");
      showFeedback(shell, "success", t("ระบุแถวและคอลัมน์ที่ได้รับผลกระทบครบถ้วน", "You identified every affected row and column."));
    } else {
      setStatus(shell, t("ชุดช่องที่เลือกยังไม่ตรง ลองตรวจแถวและคอลัมน์ของศูนย์อีกครั้ง", "The selected cells do not match. Recheck every zero's row and column."), "error");
      showFeedback(shell, "error", t("อย่าลืมรวมช่องศูนย์เดิมด้วย", "Remember to include the original zero cells."));
    }
  }

  function newRound() {
    const height = randomSize(6, maxDimension);
    const width = randomSize(6, maxDimension);
    matrix = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => randomInteger(1, 9)),
    );
    const zeroCount = randomInteger(1, Math.min(3, height * width - 1));
    while (matrix.flat().filter((value) => value === 0).length < zeroCount) {
      matrix[randomInteger(0, height - 1)][randomInteger(0, width - 1)] = 0;
    }
    selected = new Set();
    clearFeedback(shell);
    setStatus(shell, t("เลือกทุกช่องที่จะกลายเป็นศูนย์ แล้วตรวจคำตอบ", "Select every cell that will become zero, then check your answer."));
    render();
  }

  newRound();
}
