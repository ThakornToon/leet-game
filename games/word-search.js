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

const words = ["CODE", "TREE", "GAME", "NODE", "ARRAY", "STACK", "QUEUE", "BINARY"];
const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ค้นหาคำบนกระดาน", "Find the word on the board"),
    description: t(
      "เลือกตัวอักษรที่อยู่ติดกันแนวตั้งหรือแนวนอนเพื่อสะกดคำ โดยห้ามใช้ช่องเดิมซ้ำ",
      "Select vertically or horizontally adjacent letters to spell the word. Do not reuse a cell.",
    ),
  });
  let board = [];
  let word = "";
  let maxWordLength = 6;
  let path = [];
  const grid = element("div", "cell-grid");
  const target = element("p", "target-label", "");
  const pathLabel = element("p", "module-side-description", "");
  const checkButton = actionButton(t("ส่งเส้นทาง", "Submit path"), checkPath, "button-primary");
  const panel = sidePanel(
    shell.sidebar,
    t("สะกดคำ", "Spell the word"),
    t("หาเส้นทางให้เจอ", "Trace a path"),
    t(
      "แตะตัวอักษรทีละช่อง ช่องถัดไปต้องอยู่ติดกัน และย้อนแตะช่องที่เลือกแล้วเพื่อตัดเส้นทาง",
      "Select one letter at a time. The next cell must be adjacent; tap a selected cell to undo back to it.",
    ),
  );
  panel.append(element("p", "target-label", t("คำเป้าหมาย", "Target word")), target, pathLabel, checkButton);
  shell.board.append(grid);
  shell.actions.append(
    actionButton(t("ล้างเส้นทาง", "Clear path"), clearPath, "button-outline"),
    actionButton(t("สุ่มกระดานใหม่", "Randomize board"), newRound, "button-secondary"),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวคำสูงสุด", "Maximum word length"),
    min: 4,
    max: 6,
    onApply: (value) => {
      maxWordLength = value;
      newRound();
    },
  });

  function findPath(size, length) {
    const starts = Array.from({ length: size * size }, (_, index) => index)
      .sort(() => Math.random() - 0.5);
    for (const start of starts) {
      const route = [start];
      const visited = new Set(route);
      function extend() {
        if (route.length === length) return true;
        const current = route[route.length - 1];
        const row = Math.floor(current / size);
        const column = current % size;
        const options = directions
          .map(([rowOffset, columnOffset]) => [row + rowOffset, column + columnOffset])
          .filter(([nextRow, nextColumn]) =>
            nextRow >= 0 && nextRow < size && nextColumn >= 0 && nextColumn < size,
          )
          .map(([nextRow, nextColumn]) => nextRow * size + nextColumn)
          .filter((next) => !visited.has(next))
          .sort(() => Math.random() - 0.5);
        for (const next of options) {
          route.push(next);
          visited.add(next);
          if (extend()) return true;
          route.pop();
          visited.delete(next);
        }
        return false;
      }
      if (extend()) return route;
    }
    return [];
  }

  function render() {
    const size = board.length;
    grid.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
    grid.replaceChildren(...board.flatMap((row, rowIndex) => row.map((letter, columnIndex) => {
      const index = rowIndex * size + columnIndex;
      const pathIndex = path.indexOf(index);
      const button = actionButton(letter, () => selectCell(index), "cell-button choice-tile");
      button.classList.toggle("is-selected", pathIndex !== -1);
      button.setAttribute("aria-pressed", String(pathIndex !== -1));
      button.setAttribute("aria-label", t(
        `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1} ตัว ${letter}${pathIndex !== -1 ? ` ลำดับที่ ${pathIndex + 1}` : ""}`,
        `Row ${rowIndex + 1}, column ${columnIndex + 1}, letter ${letter}${pathIndex !== -1 ? `, path position ${pathIndex + 1}` : ""}`,
      ));
      return button;
    })));
    pathLabel.textContent = t(`เลือกแล้ว ${path.length} จาก ${word.length} ตัวอักษร`, `${path.length} of ${word.length} letters selected.`);
    checkButton.disabled = path.length !== word.length;
  }

  function selectCell(index) {
    const existing = path.indexOf(index);
    if (existing !== -1) {
      path = path.slice(0, existing + 1);
    } else {
      if (path.length >= word.length) return;
      if (path.length > 0) {
        const previous = path[path.length - 1];
        const size = board.length;
        const rowDistance = Math.abs(Math.floor(previous / size) - Math.floor(index / size));
        const columnDistance = Math.abs((previous % size) - (index % size));
        if (rowDistance + columnDistance !== 1) {
          setStatus(shell, t("ช่องถัดไปต้องอยู่ติดกันแนวตั้งหรือแนวนอน", "The next cell must be adjacent vertically or horizontally."), "error");
          return;
        }
      }
      path = [...path, index];
    }
    clearFeedback(shell);
    setStatus(shell, t("เลือกตัวอักษรต่อไปที่อยู่ติดกัน", "Select the next adjacent letter."));
    render();
  }

  function checkPath() {
    const selectedWord = path.map((index) => board[Math.floor(index / board.length)][index % board.length]).join("");
    if (selectedWord === word) {
      setStatus(shell, t(`สะกด ${word} ได้ถูกต้อง`, `You spelled ${word} correctly.`), "success");
      showFeedback(shell, "success", t("พบเส้นทางของคำเป้าหมายแล้ว", "You found the target word."));
    } else {
      setStatus(shell, t(`เส้นทางนี้สะกด ${selectedWord} ไม่ใช่ ${word}`, `That path spells ${selectedWord}, not ${word}.`), "error");
      showFeedback(shell, "error", t("ลองเส้นทางตัวอักษรอื่น", "Try another path."));
    }
  }

  function clearPath() {
    path = [];
    clearFeedback(shell);
    setStatus(shell, t("ล้างเส้นทางแล้ว เริ่มเลือกใหม่ได้เลย", "Path cleared. Start selecting again."));
    render();
  }

  function newRound() {
    const candidates = words.filter((candidate) => candidate.length <= maxWordLength);
    word = candidates[randomInteger(0, candidates.length - 1)];
    const size = 6;
    const route = findPath(size, word.length);
    const letters = Array.from({ length: size * size }, () =>
      String.fromCharCode(randomInteger(65, 90)),
    );
    route.forEach((index, position) => {
      letters[index] = word[position];
    });
    board = Array.from({ length: size }, (_, row) => letters.slice(row * size, (row + 1) * size));
    path = [];
    target.textContent = word;
    clearFeedback(shell);
    setStatus(shell, t("แตะตัวอักษรที่อยู่ติดกันเพื่อสะกดคำ", "Select adjacent letters to spell the word."));
    render();
  }

  newRound();
}
