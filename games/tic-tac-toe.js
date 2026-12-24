import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const winningLines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เล่นเกม XO", "Play tic-tac-toe"),
    description: t(
      "คุณเล่น X และแข่งกับคู่ต่อสู้ O เลือกช่องว่างเพื่อสร้างแถวสามตัว และตรวจสถานะเกมได้ทุกตา",
      "You play X against an O opponent. Choose an empty cell to make a line of three and check the game status at any turn.",
    ),
  });
  let board = Array(9).fill("");
  let turn = "X";
  let finished = false;
  let outcome = "";
  const cells = element("div", "cell-grid tic-grid");
  const result = element("span", "stat-chip");
  const checkButton = actionButton(t("ตรวจผลเกม", "Check game result"), checkResult, "button-primary");
  shell.board.append(cells);
  shell.actions.append(
    checkButton,
    actionButton(t("เริ่มเกมใหม่", "Start a new game"), newRound, "button-secondary"),
  );
  const panel = sidePanel(
    shell.sidebar,
    t("ตาของคุณ", "Your turn"),
    t("สร้างแถวสามตัว", "Make a line of three"),
    t("เลือกช่องว่างเพื่อวาง X คู่ต่อสู้จะวาง O ในช่องว่างแบบสุ่ม เล่นจนมีผู้ชนะหรือเสมอ", "Select an empty cell for X. The opponent places O in a random empty cell. Play until someone wins or the board is full."),
  );
  panel.append(result);
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("ชนะเมื่อ", "Win by")),
    element("h3", "", t("เรียงสามช่อง", "Line up three")),
    element("p", "", t("เรียงแนวนอน แนวตั้ง หรือแนวทแยงก็ได้", "Make a horizontal, vertical, or diagonal line.")),
  );
  shell.sidebar.append(guide);

  function render() {
    cells.style.gridTemplateColumns = "repeat(3, minmax(0, 1fr))";
    cells.replaceChildren(...board.map((mark, index) => {
      const cell = actionButton(mark || "·", () => makeMove(index), `cell-button${mark ? ` is-selected tic-mark-${mark.toLowerCase()}` : ""}`);
      cell.disabled = finished || turn !== "X" || Boolean(mark);
      cell.setAttribute("aria-label", t(`ช่อง ${index + 1}: ${mark || "ว่าง"}`, `Cell ${index + 1}: ${mark || "empty"}`));
      return cell;
    }));
    result.replaceChildren(
      document.createTextNode(t("สถานะ", "Status")),
      element("strong", "", finished ? outcome : t(`ตา ${turn}`, `${turn}'s turn`)),
    );
  }

  function makeMove(index) {
    if (finished || turn !== "X" || board[index]) return;
    board[index] = "X";
    finishIfOver();
    if (!finished) {
      turn = "O";
      computerMove();
      if (!finished) setStatus(shell, t("ตาของคุณ วาง X ในช่องว่าง", "Your turn. Place X in an empty cell."));
    }
    render();
  }

  function computerMove() {
    const open = board.map((mark, index) => mark ? -1 : index).filter((index) => index >= 0);
    if (!open.length) return;
    const winningMove = findWinningMove("O");
    const blockingMove = findWinningMove("X");
    const center = board[4] ? -1 : 4;
    const move = winningMove >= 0 ? winningMove
      : blockingMove >= 0 ? blockingMove
        : center >= 0 && Math.random() < 0.45 ? center
          : open[randomInteger(0, open.length - 1)];
    board[move] = "O";
    finishIfOver();
    if (!finished) turn = "X";
  }

  function findWinningMove(mark) {
    for (let index = 0; index < board.length; index += 1) {
      if (board[index]) continue;
      board[index] = mark;
      const wins = winningLines.some((line) => line.every((cell) => board[cell] === mark));
      board[index] = "";
      if (wins) return index;
    }
    return -1;
  }

  function finishIfOver() {
    const winner = winningLines.find((line) => line.every((index) => board[index] && board[index] === board[line[0]]));
    if (winner) {
      finished = true;
      outcome = t(`${board[winner[0]]} ชนะ`, `${board[winner[0]]} wins`);
      setStatus(shell, t(`เกมจบแล้ว: ${outcome}`, `Game over: ${outcome}.`), "success");
    } else if (board.every(Boolean)) {
      finished = true;
      outcome = t("เสมอ", "Draw");
      setStatus(shell, t("เกมจบลงด้วยผลเสมอ", "The game ended in a draw."));
    } else {
      clearFeedback(shell);
      setStatus(shell, t(`วาง ${board.findIndex((mark) => mark === "") + 1} ช่องได้ · ตาของ ${turn === "X" ? "คุณ" : "คู่ต่อสู้"}`, `${turn === "X" ? "Your" : "Opponent's"} turn.`));
    }
  }

  function checkResult() {
    if (!finished) {
      const emptyCells = board.filter((mark) => !mark).length;
      const message = t(`ยังไม่มีผู้ชนะ · เหลือ ${emptyCells} ช่อง`, `No winner yet · ${emptyCells} empty cells`);
      setStatus(shell, message);
      showFeedback(shell, "info", message);
      return;
    }
    const won = outcome === t("X ชนะ", "X wins");
    setStatus(shell, t(`ยืนยันผล: ${outcome}`, `Confirmed result: ${outcome}.`), won ? "success" : "");
    showFeedback(shell, won ? "success" : "info", won
      ? t("ยอดเยี่ยม คุณชนะเกมนี้!", "Great job—you won this game!")
      : t(`เกมจบแล้ว: ${outcome}`, `The game is over: ${outcome}.`));
  }

  function newRound() {
    board = Array(9).fill("");
    finished = false;
    outcome = "";
    turn = "X";
    clearFeedback(shell);
    const computerStarts = randomInteger(0, 1) === 1;
    if (computerStarts) {
      turn = "O";
      computerMove();
    }
    setStatus(shell, computerStarts
      ? t("คู่ต่อสู้เริ่มก่อน", "The opponent goes first.")
      : t("คุณเริ่มก่อน วาง X ในช่องว่าง", "You go first. Place X in an empty cell."));
    render();
  }

  newRound();
}
