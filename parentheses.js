import { initializeLanguage, t } from "./i18n.js";
import { randomInteger, randomSize } from "./games/shared.js";

initializeLanguage();
document.title = t("จับคู่วงเล็บ — LeetCode #20", "Match Brackets — LeetCode #20");

const openToClose = { "(": ")", "[": "]", "{": "}" };
const closeToOpen = { ")": "(", "]": "[", "}": "{" };
const openerSet = new Set(Object.keys(openToClose));
const allBrackets = new Set([...Object.keys(openToClose), ...Object.keys(closeToOpen)]);

const sequenceView = document.querySelector("#sequence-view");
const stackView = document.querySelector("#stack-view");
const traceList = document.querySelector("#trace-list");
const traceCount = document.querySelector("#trace-count");
const progressTrack = document.querySelector("#progress-track");
const progressFill = document.querySelector("#progress-fill");
const progressValue = document.querySelector("#progress-value");
const simulationStatusText = document.querySelector("#simulation-status");
const answerResult = document.querySelector("#answer-result");
const sequenceInput = document.querySelector("#sequence-input");
const randomLengthLimit = document.querySelector("#random-length-limit");
const readNextButton = document.querySelector("#read-next");
const undoButton = document.querySelector("#undo-step");
const answerButtons = [
  document.querySelector("#submit-valid"),
  document.querySelector("#submit-invalid"),
];

let sequence = "({[]})";
let index = 0;
let stack = [];
let trace = [];
let history = [];
let simulationStatus = "ready";
let answerSubmitted = false;

function render() {
  sequenceView.replaceChildren(
    ...Array.from(sequence, (bracket, bracketIndex) => {
      const token = document.createElement("span");
      token.className = "bracket-token";
      if (bracketIndex < index) token.classList.add("is-processed");
      if (bracketIndex === index && simulationStatus !== "mismatch") {
        token.classList.add("is-current");
      }
      if (bracketIndex === index && simulationStatus === "mismatch") {
        token.classList.add("is-error");
      }
      token.textContent = bracket;
      token.setAttribute("aria-label", t(`ตัวที่ ${bracketIndex + 1}: ${bracket}`, `Bracket ${bracketIndex + 1}: ${bracket}`));
      if (bracketIndex === index && index < sequence.length) {
        token.setAttribute("aria-current", "step");
      }
      return token;
    }),
  );

  renderStack();
  renderTrace();
  progressValue.textContent = t(`${index} / ${sequence.length} ตัว`, `${index} / ${sequence.length} brackets`);
  progressTrack.setAttribute("aria-valuemax", String(sequence.length));
  progressTrack.setAttribute("aria-valuenow", String(index));
  progressFill.style.width = `${(index / sequence.length) * 100}%`;
  simulationStatusText.textContent = getSimulationMessage();
  if (simulationStatus === "mismatch" || simulationStatus === "unclosed") {
    simulationStatusText.dataset.kind = "error";
  } else if (simulationStatus === "balanced") {
    simulationStatusText.dataset.kind = "success";
  } else {
    delete simulationStatusText.dataset.kind;
  }
  readNextButton.disabled = index >= sequence.length || simulationStatus === "mismatch";
  undoButton.disabled = history.length === 0;
  answerButtons.forEach((button) => {
    button.disabled = answerSubmitted;
  });
}

function renderStack() {
  if (stack.length === 0) {
    const empty = document.createElement("span");
    empty.className = "stack-empty";
    empty.textContent = t("ยังไม่มีวงเล็บเปิด", "No opening brackets yet.");
    stackView.replaceChildren(empty);
    return;
  }

  stackView.replaceChildren(
    ...[...stack].reverse().map((entry, position) => {
      const token = document.createElement("span");
      token.className = "stack-token";
      if (position === 0) token.classList.add("is-stack-top");
      token.textContent = entry.bracket;
      token.setAttribute("aria-label", t(
        `วงเล็บ ${entry.bracket}${position === 0 ? " อยู่บนสุด" : ""}`,
        `Bracket ${entry.bracket}${position === 0 ? " at the top" : ""}`,
      ));
      return token;
    }),
  );
}

function renderTrace() {
  traceCount.textContent = t(`${trace.length} รายการ`, `${trace.length} steps`);
  traceList.replaceChildren(
    ...trace.map((entry) => {
      const row = document.createElement("li");
      row.className = `trace-entry trace-${entry.kind}`;

      const position = document.createElement("span");
      position.className = "trace-position";
      position.textContent = `${entry.index + 1}`;

      const detail = document.createElement("span");
      detail.textContent = entry.message;
      row.append(position, detail);
      return row;
    }),
  );
  if (trace.length === 0) {
    const empty = document.createElement("li");
    empty.className = "trace-empty";
    empty.textContent = t("การอ่านแต่ละตัวจะแสดงตรงนี้", "Each step will appear here.");
    traceList.append(empty);
  }
}

function getSimulationMessage() {
  switch (simulationStatus) {
    case "mismatch":
      return trace.at(-1)?.message ?? t("วงเล็บปิดไม่ตรงกับตัวบนสุดของ stack", "The closing bracket does not match the top of the stack.");
    case "balanced":
      return t("อ่านครบแล้ว และจับคู่วงเล็บได้หมด — สตริงนี้ถูกต้อง", "All brackets are matched — this string is valid.");
    case "unclosed":
      return t(
        `อ่านครบแล้ว แต่ยังมีวงเล็บเปิดค้าง ${stack.map((entry) => entry.bracket).join(" ")}`,
        `Finished reading, but these opening brackets remain: ${stack.map((entry) => entry.bracket).join(" ")}`,
      );
    case "running":
      return t(`อ่านแล้ว ${index} จาก ${sequence.length} ตัว`, `Read ${index} of ${sequence.length} brackets.`);
    default:
      return t("เริ่มจากตัวแรก แล้วกดอ่านตัวถัดไป", "Start with the first bracket, then read the next one.");
  }
}

function isValidSequence(value) {
  const pending = [];
  for (let position = 0; position < value.length; position += 1) {
    const bracket = value[position];
    if (openerSet.has(bracket)) {
      pending.push({ bracket, index: position });
      continue;
    }

    const expectedOpening = closeToOpen[bracket];
    const top = pending[pending.length - 1];
    if (!top || top.bracket !== expectedOpening) {
      if (!top) {
        return {
          valid: false,
          reason: t(
            `ตำแหน่ง ${position + 1} มี ${bracket} แต่ไม่มีวงเล็บเปิดรออยู่`,
            `Position ${position + 1} has ${bracket}, but there is no opening bracket to match it.`,
          ),
        };
      }
      return {
        valid: false,
        reason: t(
          `ตำแหน่ง ${position + 1} ปิด ${bracket} แต่ด้านบนสุดของ stack คือ ${top.bracket}`,
          `Position ${position + 1} closes ${bracket}, but the top of the stack is ${top.bracket}.`,
        ),
      };
    }
    pending.pop();
  }

  if (pending.length > 0) {
    const unmatched = pending.map((entry) => entry.bracket).join(" ");
    return { valid: false, reason: t(`ยังมีวงเล็บเปิดที่ไม่ถูกปิด: ${unmatched}`, `These opening brackets are not closed: ${unmatched}`) };
  }
  return { valid: true, reason: t("วงเล็บทุกคู่ปิดครบและเรียงลำดับถูกต้อง", "Every bracket is matched in the correct order.") };
}

function readNext() {
  if (index >= sequence.length || simulationStatus === "mismatch") return;
  history.push({
    index,
    stack: [...stack],
    trace: [...trace],
    simulationStatus,
  });

  const bracket = sequence[index];
  if (openerSet.has(bracket)) {
    stack = [...stack, { bracket, index }];
    trace = [...trace, { index, kind: "push", message: t(`ใส่ ${bracket} ลง stack`, `Push ${bracket} onto the stack.`) }];
    index += 1;
    simulationStatus = "running";
  } else {
    const top = stack[stack.length - 1];
    if (!top || top.bracket !== closeToOpen[bracket]) {
      const reason = top
        ? t(`ไม่ถูกต้อง: ${bracket} ปิดไม่ได้ เพราะวงเล็บบนสุดคือ ${top.bracket}`, `Invalid: ${bracket} cannot close because the top of the stack is ${top.bracket}.`)
        : t(`ไม่ถูกต้อง: ${bracket} ไม่มีวงเล็บเปิดให้จับคู่`, `Invalid: ${bracket} has no opening bracket to match.`);
      trace = [...trace, { index, kind: "error", message: reason }];
      simulationStatus = "mismatch";
    } else {
      stack = stack.slice(0, -1);
      trace = [
        ...trace,
        { index, kind: "match", message: t(`จับคู่ ${top.bracket} กับ ${bracket} แล้วนำออกจาก stack`, `Match ${top.bracket} with ${bracket} and pop it from the stack.`) },
      ];
      index += 1;
      simulationStatus = "running";
    }
  }

  if (simulationStatus !== "mismatch" && index === sequence.length) {
    simulationStatus = stack.length === 0 ? "balanced" : "unclosed";
  }
  render();
}

function undoStep() {
  const previous = history.pop();
  if (!previous) return;
  index = previous.index;
  stack = previous.stack;
  trace = previous.trace;
  simulationStatus = previous.simulationStatus;
  render();
}

function submitAnswer(claimedValid) {
  const answer = isValidSequence(sequence);
  const isCorrect = answer.valid === claimedValid;
  answerResult.hidden = false;
  answerResult.dataset.kind = isCorrect ? "success" : "error";
  answerResult.textContent = isCorrect
    ? t(
      `ถูกต้อง! ${answer.valid ? "สตริงนี้จับคู่วงเล็บได้ครบ" : answer.reason}`,
      `Correct! ${answer.valid ? "Every bracket in this string is matched." : answer.reason}`,
    )
    : t(
      `ยังไม่ถูก คำตอบที่ถูกคือ ${answer.valid ? "ถูกต้อง" : "ไม่ถูกต้อง"} — ${answer.reason}`,
      `Not quite. The correct answer is ${answer.valid ? "valid" : "invalid"} — ${answer.reason}`,
    );

  if (isCorrect) answerSubmitted = true;
  render();
}

function startPuzzle(value) {
  const invalidCharacter = Array.from(value).find((bracket) => !allBrackets.has(bracket));
  if (value.length === 0 || invalidCharacter) {
    sequenceInput.setCustomValidity(
      invalidCharacter
        ? t(`ใช้ได้เฉพาะวงเล็บ (), [] และ {} (พบ ${invalidCharacter})`, `Use only (), [], and {} (found ${invalidCharacter}).`)
        : t("กรอกวงเล็บอย่างน้อยหนึ่งตัว", "Enter at least one bracket."),
    );
    sequenceInput.reportValidity();
    return;
  }

  sequenceInput.setCustomValidity("");
  sequence = value;
  sequenceInput.value = value;
  index = 0;
  stack = [];
  trace = [];
  history = [];
  simulationStatus = "ready";
  answerSubmitted = false;
  answerResult.hidden = true;
  answerResult.textContent = "";
  delete answerResult.dataset.kind;
  render();
}

function createRandomPuzzle(maxLength) {
  const balanced = createBalancedSequence(randomSize(3, Math.floor(maxLength / 2)));
  if (Math.random() < 0.5) return balanced;
  return balanced.length < maxLength
    ? `${balanced})`
    : `${balanced.slice(0, -1)}(`;
}

function createBalancedSequence(pairCount) {
  const openers = Object.keys(openToClose);
  const pending = [];
  let opened = 0;
  let value = "";

  while (opened < pairCount || pending.length > 0) {
    if (opened < pairCount && (pending.length === 0 || Math.random() < 0.55)) {
      const opening = openers[randomInteger(0, openers.length - 1)];
      pending.push(opening);
      opened += 1;
      value += opening;
    } else {
      value += openToClose[pending.pop()];
    }
  }
  return value;
}

readNextButton.addEventListener("click", readNext);
undoButton.addEventListener("click", undoStep);
answerButtons[0].addEventListener("click", () => submitAnswer(true));
answerButtons[1].addEventListener("click", () => submitAnswer(false));

document.querySelector("#random-puzzle").addEventListener("click", () => {
  const maxLength = randomLengthLimit.valueAsNumber;
  randomLengthLimit.setCustomValidity(
    Number.isInteger(maxLength) && maxLength >= 6 && maxLength <= 200
      ? ""
      : t("ใส่จำนวนเต็มตั้งแต่ 6 ถึง 200", "Enter a whole number from 6 to 200."),
  );
  if (!randomLengthLimit.reportValidity()) return;
  startPuzzle(createRandomPuzzle(maxLength));
});

randomLengthLimit.addEventListener("input", () => randomLengthLimit.setCustomValidity(""));
document.querySelector("#sequence-form").addEventListener("submit", (event) => {
  event.preventDefault();
  startPuzzle(sequenceInput.value);
});

sequenceInput.addEventListener("input", () => sequenceInput.setCustomValidity(""));
document.querySelectorAll("[data-sequence]").forEach((button) => {
  button.addEventListener("click", () => startPuzzle(button.dataset.sequence));
});

startPuzzle(sequence);
