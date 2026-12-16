import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const NUMBER_COMMANDS = ["-5", "-4", "-3", "-2", "-1", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const MIN_ROUNDS = 4;
const MAX_ROUNDS = 6;

function applyCommand(rounds, command) {
  if (/^-?\d+$/.test(command)) {
    const value = Number(command);
    return { rounds: [...rounds, { value, command, operands: [] }] };
  }

  if (command === "+") {
    if (rounds.length < 2) {
      return { error: t("ต้องมีสองรอบก่อนใช้ +", "Need at least two rounds before using +.") };
    }
    const before = rounds.at(-2);
    const previous = rounds.at(-1);
    const value = before.value + previous.value;
    return { rounds: [...rounds, { value, command, operands: [before.value, previous.value] }] };
  }

  if (command === "D") {
    if (rounds.length < 1) {
      return { error: t("ต้องมีอย่างน้อยหนึ่งรอบก่อนใช้ D", "Need at least one round before using D.") };
    }
    const previous = rounds.at(-1);
    return { rounds: [...rounds, { value: previous.value * 2, command, operands: [previous.value] }] };
  }

  if (command === "C") {
    if (rounds.length < 1) {
      return { error: t("ต้องมีอย่างน้อยหนึ่งรอบก่อนใช้ C", "Need at least one round before using C.") };
    }
    return { rounds: rounds.slice(0, -1), removed: rounds.at(-1) };
  }

  return { error: t("คำสั่งนี้ไม่ถูกต้อง", "Invalid command.") };
}

function pickCommand(rounds) {
  const options = [...NUMBER_COMMANDS];
  if (rounds.length >= 2) options.push("+", "+");
  if (rounds.length >= 1) options.push("D", "C");
  return options[randomInteger(0, options.length - 1)];
}

function createDataset() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const target = randomInteger(MIN_ROUNDS, MAX_ROUNDS);
    let rounds = [];
    let valid = true;

    while (rounds.length < target) {
      const result = applyCommand(rounds, pickCommand(rounds));
      if (result.error) {
        valid = false;
        break;
      }
      rounds = result.rounds;
    }

    if (!valid) continue;
    const hasOperation = rounds.some((round) => ["+", "D", "C"].includes(round.command));
    const total = rounds.reduce((sum, round) => sum + round.value, 0);
    if (hasOperation && total !== 0) return rounds;
  }

  return [
    { value: 5, command: "5", operands: [] },
    { value: 2, command: "2", operands: [] },
    { value: 8, command: "+", operands: [5, 2] },
    { value: 16, command: "D", operands: [8] },
  ];
}

function buildRules() {
  const list = element("div", "baseball-rules");
  const rule = (command, description) => {
    const row = element("div", "baseball-rule");
    row.append(
      element("span", "baseball-rule-command", command),
      element("span", "", description),
    );
    list.append(row);
  };

  rule("5", t("เพิ่มคะแนนรอบใหม่", "Add a new round score"));
  rule("+", t("บวกคะแนนสองรอบล่าสุด", "Add the last two rounds"));
  rule("D", t("คูณสองรอบล่าสุด", "Double the last round"));
  rule("C", t("ลบรอบล่าสุดออก", "Remove the last round"));
  return list;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("บันทึกคะแนนเบสบอล", "Baseball Game"),
    description: t(
      "บันทึกคะแนนแต่ละรอบด้วยคำสั่งตัวเลข, +, D หรือ C จากนั้นรวมคะแนนทุกรอบแล้วตรวจคำตอบ",
      "Record each round with a number, +, D, or C. Then add up every round and check your total.",
    ),
  });

  let initialRounds = createDataset();
  let rounds = initialRounds.map((round) => ({ ...round }));
  let solved = false;
  let correct = false;
  let highlight = [];
  let statusMessage = "";
  let statusKind = "";

  const board = element("div", "baseball-board");
  const recordHead = element("div", "baseball-record-head");
  const recordTitle = element("p", "baseball-record-title", t("ประวัติคะแนน", "Score record"));
  const recordCount = element("span", "baseball-record-count", "");
  recordHead.append(recordTitle, recordCount);

  const roundsList = element("div", "baseball-rounds");
  roundsList.setAttribute("role", "list");
  const emptyNote = element("p", "baseball-empty", "");

  const pad = element("div", "baseball-pad");
  pad.append(element("p", "baseball-pad-label", t("เพิ่มคำสั่ง", "Add a command")));
  const numberPad = element("div", "baseball-pad-numbers");
  NUMBER_COMMANDS.forEach((command) => {
    numberPad.append(actionButton(command, () => addCommand(command), "button-outline"));
  });
  const operationPad = element("div", "baseball-pad-ops");
  operationPad.append(
    actionButton("+", () => addCommand("+"), "button-secondary"),
    actionButton("D", () => addCommand("D"), "button-secondary"),
    actionButton("C", () => addCommand("C"), "button-secondary"),
  );
  pad.append(numberPad, operationPad);

  const totalPanel = element("div", "baseball-total");
  totalPanel.dataset.state = "hidden";
  const totalLabel = element("span", "baseball-total-label", t("คะแนนรวม", "Total score"));
  const totalValue = element("strong", "baseball-total-value", "??");
  const totalHint = element("span", "baseball-total-hint", "");
  totalHint.id = "baseball-total-hint";
  totalPanel.append(totalLabel, totalValue, totalHint);

  const answerField = labelledInput(t("คะแนนรวมที่คำนวณ", "Calculated total"), {
    type: "number",
    step: 1,
    placeholder: t("เช่น 12", "e.g. 12"),
  });
  answerField.input.setAttribute("aria-describedby", "baseball-total-hint");
  const answerWrap = element("div", "baseball-answer");
  answerWrap.append(answerField.label);

  board.append(recordHead, roundsList, pad, totalPanel, answerWrap);
  shell.board.append(board);

  const checkButton = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const undoButton = actionButton(t("ย้อนกลับ", "Undo"), undo, "button-outline");
  const clearButton = actionButton(t("ล้างค่า", "Clear"), clear, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(checkButton, undoButton, clearButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("คำสั่ง", "Commands"),
    t("กฎการคำนวณคะแนน", "Scoring rules"),
    t("ตัวเลขเพิ่มรอบใหม่, + บวกสองรอบล่าสุด, D คูณสองรอบล่าสุด, และ C ลบรอบล่าสุด", "A number adds a round, + sums the last two, D doubles the last, and C removes the last."),
  ).append(buildRules());

  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("วิธีเล่น", "How to play")),
    element("h3", "", t("คำนวณแล้วตรวจคำตอบ", "Calculate and check")),
  );
  const steps = element("ol", "baseball-steps");
  steps.append(
    element("li", "", t("ดูประวัติคะแนนบนกระดานและสังเกตคำสั่งที่ใช้", "Read the score record and notice the commands used.")),
    element("li", "", t("รวมคะแนนของทุกรอบแล้วใส่ในช่องด้านล่าง", "Add up every round and enter the total below.")),
    element("li", "", t('กด "ตรวจคำตอบ" เพื่อยืนยันผลลัพธ์', 'Press "Check answer" to confirm the result.')),
  );
  guide.append(steps);
  guide.append(
    element("p", "baseball-example", t("ตัวอย่าง: 5, 2, C, D, + ได้ 5, 10, 15 รวม 30", "Example: 5, 2, C, D, + gives 5, 10, 15, total 30.")),
  );
  shell.sidebar.append(guide);

  function renderRecord() {
    recordCount.textContent = rounds.length === 0
      ? t("0 รอบ", "0 rounds")
      : t(`${rounds.length} รอบ`, `${rounds.length} rounds`);

    if (rounds.length === 0) {
      roundsList.removeAttribute("role");
      emptyNote.textContent = t("ยังไม่มีคะแนน กดคำสั่งด้านล่างเพื่อเริ่มบันทึก", "No scores yet. Add a command below to start.");
      roundsList.replaceChildren(emptyNote);
      return;
    }

    roundsList.setAttribute("role", "list");
    const cards = rounds.map((round, index) => {
      const card = element("article", "baseball-round");
      card.setAttribute("role", "listitem");
      card.dataset.command = round.command;
      const note = round.command === "+" && round.operands.length === 2
        ? `${round.operands[0]} + ${round.operands[1]}`
        : round.command === "D" && round.operands.length === 1
          ? `${round.operands[0]} × 2`
          : "";
      card.setAttribute(
        "aria-label",
        t(
          `รอบที่ ${index + 1} คะแนน ${round.value} คำสั่ง ${round.command}${note ? ` หมายเหตุ ${note}` : ""}`,
          `Round ${index + 1}: score ${round.value}, command ${round.command}${note ? `, note ${note}` : ""}`,
        ),
      );
      card.append(
        element("span", "baseball-round-index", String(index + 1)),
        element("strong", "baseball-round-value", String(round.value)),
        element("span", "baseball-round-command", round.command),
      );

      if (note) card.append(element("span", "baseball-round-note", note));

      if (index === rounds.length - 1) card.classList.add("is-current");
      else if (highlight.includes(index)) card.classList.add("is-highlighted");
      return card;
    });

    roundsList.replaceChildren(...cards);
  }

  function render() {
    renderRecord();

    const total = rounds.reduce((sum, round) => sum + round.value, 0);
    const isCorrect = solved && correct;
    totalPanel.dataset.state = isCorrect ? "correct" : "hidden";
    totalValue.textContent = isCorrect ? String(total) : "??";
    totalHint.textContent = isCorrect
      ? t(`ถูกต้อง! คะแนนรวมคือ ${total}`, `Correct! The total is ${total}.`)
      : solved
        ? t("ยังไม่ตรงกับผลรวมปัจจุบัน ลองใหม่", "Not matching the current total. Try again.")
        : t("คำนวณผลรวมของรอบทั้งหมดแล้วกรอกในช่องด้านล่าง", "Add up every round, then enter the total below.");

    undoButton.disabled = rounds.length === 0;
    clearButton.disabled = rounds.length === 0 && answerField.input.value === "";
    setStatus(shell, statusMessage, statusKind);
  }

  function addCommand(command) {
    const result = applyCommand(rounds, command);
    if (result.error) {
      clearFeedback(shell);
      setStatus(shell, result.error, "error");
      return;
    }

    rounds = result.rounds;
    answerField.input.value = "";
    solved = false;
    correct = false;
    clearFeedback(shell);

    if (result.removed) {
      highlight = [];
      statusMessage = t(
        `ใช้ C ลบรอบล่าสุด (${result.removed.value}) ออก คงเหลือ ${rounds.length} รอบ`,
        `Used C to remove the last round (${result.removed.value}); ${rounds.length} rounds remain.`,
      );
    } else {
      const entry = result.rounds.at(-1);
      highlight = entry.command === "+" && rounds.length > 1 ? [rounds.length - 2] : [];
      if (entry.command === "+") {
        statusMessage = t(
          `ใช้ + กับ ${entry.operands[0]} + ${entry.operands[1]} = ${entry.value}`,
          `Used + on ${entry.operands[0]} + ${entry.operands[1]} = ${entry.value}.`,
        );
      } else if (entry.command === "D") {
        statusMessage = t(
          `ใช้ D กับ ${entry.operands[0]} × 2 = ${entry.value}`,
          `Used D on ${entry.operands[0]} × 2 = ${entry.value}.`,
        );
      } else {
        statusMessage = t(
          `เพิ่มรอบใหม่ด้วยคำสั่ง ${entry.command}: คะแนน ${entry.value}`,
          `Added a round with ${entry.command}: score ${entry.value}.`,
        );
      }
    }
    statusKind = "";
    render();
  }

  function checkAnswer() {
    const raw = answerField.input.value.trim();
    if (raw === "") {
      setStatus(shell, t("กรอกคะแนนรวมก่อนตรวจ", "Enter the total before checking."), "error");
      answerField.input.focus();
      return;
    }

    const parsed = Number(raw);
    if (!Number.isInteger(parsed)) {
      setStatus(shell, t("กรอกเป็นจำนวนเต็มให้ถูกต้อง", "Enter a whole number."), "error");
      answerField.input.focus();
      return;
    }

    const total = rounds.reduce((sum, round) => sum + round.value, 0);
    solved = true;
    correct = parsed === total;

    if (correct) {
      showFeedback(shell, "success", t(`ถูกต้อง! คะแนนรวมคือ ${total}`, `Correct! The total is ${total}.`));
      statusMessage = t(`คำตอบถูกต้อง คะแนนรวม ${total}`, `Correct: total ${total}.`);
      statusKind = "success";
    } else {
      showFeedback(shell, "error", t(`ไม่ตรงกัน ลองคำนวณใหม่ (${rounds.length} รอบ)`, `Not quite. Try again with ${rounds.length} rounds.`));
      statusMessage = t("ยังไม่ตรงกับผลรวมปัจจุบัน", "Not matching the current total.");
      statusKind = "error";
    }
    render();
  }

  function undo() {
    if (rounds.length === 0) return;
    const removed = rounds.at(-1);
    rounds = rounds.slice(0, -1);
    answerField.input.value = "";
    solved = false;
    correct = false;
    highlight = [];
    clearFeedback(shell);
    statusMessage = t(
      `ย้อนกลับ: ลบ ${removed.value} ออก คงเหลือ ${rounds.length} รอบ`,
      `Undo: removed ${removed.value}; ${rounds.length} rounds remain.`,
    );
    statusKind = "";
    render();
  }

  function clear() {
    rounds = [];
    answerField.input.value = "";
    solved = false;
    correct = false;
    highlight = [];
    clearFeedback(shell);
    statusMessage = t("ล้างค่าคะแนนแล้ว เริ่มบันทึกใหม่", "Cleared the score record. Start a new record.");
    statusKind = "";
    render();
  }

  function restart() {
    rounds = initialRounds.map((round) => ({ ...round }));
    answerField.input.value = "";
    solved = false;
    correct = false;
    highlight = [];
    clearFeedback(shell);
    statusMessage = t(
      `เริ่มใหม่จากชุดข้อมูลเดิม (${rounds.length} รอบ)`,
      `Restarted with the same dataset (${rounds.length} rounds).`,
    );
    statusKind = "";
    render();
  }

  function randomize() {
    initialRounds = createDataset();
    rounds = initialRounds.map((round) => ({ ...round }));
    answerField.input.value = "";
    solved = false;
    correct = false;
    highlight = [];
    clearFeedback(shell);
    statusMessage = t(
      `สร้างชุดข้อมูลใหม่ (${rounds.length} รอบ)`,
      `Created a new dataset (${rounds.length} rounds).`,
    );
    statusKind = "";
    render();
  }

  answerField.input.addEventListener("input", () => {
    if (!solved) return;
    solved = false;
    correct = false;
    clearFeedback(shell);
    statusMessage = t("คำตอบอัปเดตแล้ว กดตรวจคำตอบอีกครั้ง", "Answer updated. Check again.");
    statusKind = "";
    render();
  });

  statusMessage = t(
    `มีประวัติ ${rounds.length} รอบ ให้รวมคะแนนทุกรอบแล้วใส่คำตอบ`,
    `A ${rounds.length}-round record is ready. Add up every round and enter your total.`,
  );
  render();
}