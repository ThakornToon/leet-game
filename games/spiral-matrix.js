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
    title: t("เดินเก็บช่องเป็นเกลียว", "Collect the spiral matrix"),
    description: t(
      "เลือกช่องในลำดับที่ตัวเดินจะกวาดกระดานจากขอบเข้าสู่ตรงกลาง",
      "Select cells in the order a walker sweeps the board from its edge toward the center.",
    ),
  });
  let matrix = [
    [4, 7, 2, 9],
    [1, 5, 8, 3],
    [6, 0, 2, 7],
  ];
  let path = [];
  let maxDimension = 10;
  const board = element("div", "cell-grid");
  const progress = element("p", "target-label");
  const checkButton = actionButton(t("ตรวจเส้นทาง", "Check path"), checkAnswer, "button-primary");
  const undoButton = actionButton(t("ย้อนช่องล่าสุด", "Undo last cell"), undo, "button-outline");
  shell.board.append(progress, board);
  shell.actions.append(
    undoButton,
    checkButton,
    actionButton(t("สุ่มกระดานใหม่", "Randomize matrix"), newRound, "button-secondary"),
  );
  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("เก็บทุกช่องตามเข็มนาฬิกา", "Collect every cell clockwise"),
    t(
      "เริ่มจากมุมซ้ายบน เดินไปทางขวาตามขอบ แล้ววนเข้าด้านใน ช่องที่เลือกจะแสดงลำดับการเดิน",
      "Start at the top-left, move right along the edge, then spiral inward. Selected cells show the order visited.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"),
    min: 6,
    max: 10,
    onApply: (value) => {
      maxDimension = value;
      newRound();
    },
  });

  function spiralOrder() {
    const result = [];
    let top = 0;
    let bottom = matrix.length - 1;
    let left = 0;
    let right = matrix[0].length - 1;
    while (top <= bottom && left <= right) {
      for (let column = left; column <= right; column += 1) result.push(`${top},${column}`);
      top += 1;
      for (let row = top; row <= bottom; row += 1) result.push(`${row},${right}`);
      right -= 1;
      if (top <= bottom) {
        for (let column = right; column >= left; column -= 1) result.push(`${bottom},${column}`);
        bottom -= 1;
      }
      if (left <= right) {
        for (let row = bottom; row >= top; row -= 1) result.push(`${row},${left}`);
        left += 1;
      }
    }
    return result;
  }

  function render() {
    board.style.gridTemplateColumns = `repeat(${matrix[0].length}, minmax(0, 1fr))`;
    const pathIndex = new Map(path.map((key, index) => [key, index + 1]));
    board.replaceChildren();
    matrix.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
      const key = `${rowIndex},${columnIndex}`;
      const order = pathIndex.get(key);
      const cell = actionButton(order ? String(order) : String(value), () => choose(rowIndex, columnIndex), "choice-tile");
      cell.setAttribute("aria-pressed", String(order !== undefined));
      cell.setAttribute("aria-label", t(
        `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1} ค่า ${value}${order ? ` ลำดับที่ ${order}` : ""}`,
        `Row ${rowIndex + 1}, column ${columnIndex + 1}, value ${value}${order ? `, step ${order}` : ""}`,
      ));
      board.append(cell);
    }));
    progress.textContent = t(`เลือกแล้ว ${path.length} จาก ${matrix.length * matrix[0].length} ช่อง`, `${path.length} of ${matrix.length * matrix[0].length} cells selected`);
    undoButton.disabled = path.length === 0;
    checkButton.disabled = path.length !== matrix.length * matrix[0].length;
  }

  function choose(row, column) {
    const key = `${row},${column}`;
    if (path.includes(key) || path.length >= matrix.length * matrix[0].length) return;
    path.push(key);
    clearFeedback(shell);
    setStatus(shell, t("เลือกช่องต่อไปในเส้นทางเกลียว", "Choose the next cell in the spiral path."));
    render();
  }

  function undo() {
    if (path.length === 0) return;
    path.pop();
    clearFeedback(shell);
    setStatus(shell, t("นำช่องล่าสุดออกแล้ว", "Removed the last cell."));
    render();
  }

  function checkAnswer() {
    const expected = spiralOrder();
    if (path.length !== expected.length) return;
    if (path.every((key, index) => key === expected[index])) {
      setStatus(shell, t("ถูกต้อง เดินเก็บครบทุกช่องเป็นเกลียว", "Correct! You collected every cell in spiral order."), "success");
      showFeedback(shell, "success", t("เดินจากขอบเข้าสู่จุดกึ่งกลางได้สำเร็จ", "You followed the spiral from the edge to the center."));
    } else {
      const firstWrong = path.findIndex((key, index) => key !== expected[index]);
      setStatus(shell, t(`เส้นทางคลาดเคลื่อนที่ช่องลำดับ ${firstWrong + 1}`, `The path first differs at step ${firstWrong + 1}.`), "error");
      showFeedback(shell, "error", t("ย้อนช่องล่าสุดหรือล้างเส้นทางแล้วลองเดินตามขอบ", "Undo the last cell or reset the path, then follow the outer edge."));
    }
  }

  function newRound() {
    const rows = randomSize(6, maxDimension);
    const columns = randomSize(6, maxDimension);
    matrix = Array.from({ length: rows }, () =>
      Array.from({ length: columns }, () => randomInteger(0, 9)),
    );
    path = [];
    clearFeedback(shell);
    setStatus(shell, t("เริ่มที่มุมซ้ายบน แล้วเลือกช่องตามลำดับเกลียว", "Start at the top-left and select cells in spiral order."));
    render();
  }

  setStatus(shell, t("เริ่มที่มุมซ้ายบน แล้วเลือกช่องตามลำดับเกลียว", "Start at the top-left and select cells in spiral order."));
  render();
}
