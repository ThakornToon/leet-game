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

const colors = [
  { name: ["แดง", "Red"], value: "#d97868" },
  { name: ["เหลือง", "Yellow"], value: "#e5bd58" },
  { name: ["เขียว", "Green"], value: "#73a779" },
  { name: ["น้ำเงิน", "Blue"], value: "#6d95c4" },
];
const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ระบายสีพื้นที่เชื่อมต่อ", "Flood-fill the connected area"),
    description: t(
      "เลือกจุดเริ่มและสีใหม่ ระบายพื้นที่สีเดิมที่เชื่อมต่อกัน แล้วเปลี่ยนสีจนทั้งกระดานเป็นสีเป้าหมาย",
      "Choose a starting cell and a new color. Recolor its connected region until the whole board matches the target.",
    ),
  });
  let grid = [];
  let targetColor = 0;
  let source = null;
  let selectedColor = null;
  let moves = 0;
  let finished = false;
  let maxDimension = 20;
  const board = element("div", "cell-grid");
  board.style.maxWidth = "440px";
  const palette = element("div", "number-tiles");
  const targetLabel = element("p", "target-label", "");
  const moveLabel = element("span", "stat-chip");
  const applyButton = actionButton(t("ระบายพื้นที่", "Fill region"), applyFill, "button-primary");
  const submitButton = actionButton(t("ตรวจคำตอบ", "Check board"), checkAnswer, "button-outline");
  shell.board.append(targetLabel, board, palette, moveLabel);
  shell.actions.append(applyButton, submitButton, actionButton(t("สุ่มกระดานใหม่", "Randomize board"), newRound, "button-secondary"));
  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("เชื่อมสีให้ครบ", "Unify the colors"),
    t(
      "แตะช่องเพื่อเลือกจุดเริ่ม จากนั้นเลือกสีและระบายพื้นที่ที่เชื่อมต่อกัน เป้าหมายคือทำให้ทุกช่องเป็นสีเป้าหมาย",
      "Select a starting cell, choose a color, and fill its connected region. Make every cell match the target color.",
    ),
  );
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
    board.style.gridTemplateColumns = `repeat(${grid[0].length}, minmax(0, 1fr))`;
    board.replaceChildren();
    grid.forEach((row, rowIndex) => row.forEach((colorIndex, columnIndex) => {
      const cell = actionButton(
        source?.[0] === rowIndex && source?.[1] === columnIndex ? "●" : "",
        () => {
          if (finished) return;
          source = [rowIndex, columnIndex];
          clearFeedback(shell);
          setStatus(shell, t(`เลือกจุดเริ่มแถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}`, `Starting cell selected: row ${rowIndex + 1}, column ${columnIndex + 1}.`));
          render();
        },
        "cell-button",
      );
      cell.style.backgroundColor = colors[colorIndex].value;
      cell.style.borderColor = colors[colorIndex].value;
      cell.style.color = "#fff";
      cell.disabled = finished;
      cell.setAttribute("aria-label", t(
        `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: สี${colors[colorIndex].name[0]}`,
        `Row ${rowIndex + 1}, column ${columnIndex + 1}: ${colors[colorIndex].name[1]}`,
      ));
      cell.setAttribute("aria-pressed", String(source?.[0] === rowIndex && source?.[1] === columnIndex));
      board.append(cell);
    }));
    palette.replaceChildren(...colors.map((color, index) => {
      const button = actionButton(t(...color.name), () => {
        if (finished) return;
        selectedColor = index;
        clearFeedback(shell);
        setStatus(shell, t(`เลือกสี${color.name[0]}แล้ว`, `${color.name[1]} selected.`));
        render();
      }, "choice-tile");
      button.classList.toggle("is-selected", selectedColor === index);
      button.setAttribute("aria-pressed", String(selectedColor === index));
      button.style.borderColor = color.value;
      return button;
    }));
    targetLabel.replaceChildren(
      element("span", "", t("สีเป้าหมาย", "Target color")),
      element("strong", "", t(...colors[targetColor].name)),
    );
    targetLabel.querySelector("strong").style.color = colors[targetColor].value;
    moveLabel.textContent = t(`ใช้ไป ${moves} ครั้ง`, `${moves} fill(s) used`);
    applyButton.disabled = finished || source === null || selectedColor === null;
    submitButton.disabled = finished;
  }

  function applyFill() {
    if (finished || source === null || selectedColor === null) return;
    const [startRow, startColumn] = source;
    const oldColor = grid[startRow][startColumn];
    if (oldColor === selectedColor) {
      setStatus(shell, t("เลือกสีที่ต่างจากพื้นที่เริ่มต้นก่อน", "Choose a color different from the starting region."), "error");
      showFeedback(shell, "error", t("การระบายสีเดิมไม่เปลี่ยนกระดาน", "Filling with the current color would not change the board."));
      return;
    }
    const queue = [[startRow, startColumn]];
    const visited = new Set([`${startRow},${startColumn}`]);
    while (queue.length) {
      const [row, column] = queue.shift();
      if (grid[row][column] !== oldColor) continue;
      grid[row][column] = selectedColor;
      directions.forEach(([rowOffset, columnOffset]) => {
        const nextRow = row + rowOffset;
        const nextColumn = column + columnOffset;
        const key = `${nextRow},${nextColumn}`;
        if (grid[nextRow]?.[nextColumn] === oldColor && !visited.has(key)) {
          visited.add(key);
          queue.push([nextRow, nextColumn]);
        }
      });
    }
    moves += 1;
    clearFeedback(shell);
    setStatus(shell, t("ระบายพื้นที่เชื่อมต่อแล้ว ตรวจดูผลและเลือกการระบายครั้งถัดไป", "Connected region filled. Review the board and choose the next fill."));
    render();
  }

  function checkAnswer() {
    if (finished) return;
    const solved = grid.every((row) => row.every((colorIndex) => colorIndex === targetColor));
    if (solved) {
      finished = true;
      setStatus(shell, t(`ถูกต้อง! ทำให้กระดานเป็นสี${colors[targetColor].name[0]}ได้ใน ${moves} ครั้ง`, `Correct! You made the board ${colors[targetColor].name[1].toLowerCase()} in ${moves} fill(s).`), "success");
      showFeedback(shell, "success", t("ทุกช่องเป็นสีเป้าหมายแล้ว", "Every cell matches the target color."));
    } else {
      const differentCells = grid.flat().filter((colorIndex) => colorIndex !== targetColor).length;
      setStatus(shell, t(`ยังเหลือ ${differentCells} ช่องที่ไม่ใช่สีเป้าหมาย`, `${differentCells} cell(s) still differ from the target.`), "error");
      showFeedback(shell, "error", t("ระบายพื้นที่เชื่อมต่อเพิ่มเติมแล้วลองอีกครั้ง", "Fill more connected regions and try again."));
    }
    render();
  }

  function newRound() {
    const height = randomSize(6, maxDimension);
    const width = randomSize(6, maxDimension);
    grid = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => randomInteger(0, colors.length - 1)),
    );
    targetColor = randomInteger(0, colors.length - 1);
    if (grid.every((row) => row.every((colorIndex) => colorIndex === targetColor))) {
      grid[0][0] = (targetColor + 1) % colors.length;
    }
    source = null;
    selectedColor = null;
    moves = 0;
    finished = false;
    clearFeedback(shell);
    setStatus(shell, t("เลือกจุดเริ่มและสี แล้วระบายพื้นที่", "Choose a starting cell and color, then fill the region."));
    render();
  }

  newRound();
}
