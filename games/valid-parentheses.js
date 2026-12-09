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
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";

const openToClose = { "(": ")", "[": "]", "{": "}" };
const closeToOpen = { ")": "(", "]": "[", "}": "{" };
const openerSet = new Set(Object.keys(openToClose));
const allBrackets = new Set([...Object.keys(openToClose), ...Object.keys(closeToOpen)]);

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("จับคู่วงเล็บ", "Match brackets"),
    description: t(
      "วงเล็บเปิดต้องปิดด้วยชนิดเดียวกันและเรียงตามลำดับ อ่านจากซ้ายไปขวาแล้วใช้ stack ช่วยตรวจ",
      "Each opening bracket must be closed by the same type in the correct order. Read from left to right and use a stack to check.",
    ),
  });
  shell.main.classList.add("valid-parentheses-game");
  shell.sidebar.classList.add("valid-parentheses-sidebar");

  let sequence = "({[]})";
  let index = 0;
  let stack = [];
  let trace = [];
  let history = [];
  let simulationStatus = "ready";
  let answerSubmitted = false;
  let maxLength = 200;

  const sequenceView = element("div", "sequence-view");
  sequenceView.setAttribute("role", "group");
  sequenceView.setAttribute("aria-label", t("ลำดับวงเล็บ", "Bracket sequence"));

  const progressLabel = element("div", "progress-label");
  progressLabel.append(
    element("span", "", t("อ่านแล้ว", "Read")),
    element("span"),
  );
  const progressValue = progressLabel.lastElementChild;
  const progressTrack = element("div", "progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าการอ่านวงเล็บ", "Bracket reading progress"));
  progressTrack.setAttribute("aria-valuemin", "0");
  const progressFill = element("span");
  progressTrack.append(progressFill);

  const stackTrace = element("div", "stack-trace");
  const stackPanel = element("section", "stack-panel");
  const stackHeading = element("div", "stack-heading");
  stackHeading.append(
    element("h3", "", "Stack"),
    element("span", "", t("ตัวบนสุดอยู่ด้านบน", "Top of stack is at the top")),
  );
  const stackView = element("div", "stack-view");
  stackView.setAttribute("aria-live", "polite");
  stackPanel.append(
    stackHeading,
    stackView,
    element("p", "stack-note", t("เข้าทีหลัง ออกก่อน", "Last in, first out")),
  );

  const tracePanel = element("section", "trace-panel");
  const traceHeading = element("div", "stack-heading");
  const traceCount = element("span");
  traceHeading.append(element("h3", "", t("ขั้นตอน", "Steps")), traceCount);
  const traceList = element("ol", "trace-list");
  traceList.setAttribute("aria-live", "polite");
  tracePanel.append(traceHeading, traceList);
  stackTrace.append(stackPanel, tracePanel);
  shell.board.append(sequenceView, progressLabel, progressTrack, stackTrace);

  const undoButton = actionButton(
    t("ย้อนหนึ่งขั้น", "Undo one step"),
    undoStep,
    "button-secondary",
  );
  const readNextButton = actionButton(
    t("อ่านตัวถัดไป", "Read next"),
    readNext,
    "button-primary",
  );
  const randomizeButton = actionButton(
    t("สุ่มสตริงและเริ่ม", "Randomize string & start"),
    newRound,
    "button-outline",
  );
  shell.actions.append(undoButton, readNextButton, randomizeButton);

  const answerPanel = sidePanel(
    shell.sidebar,
    t("ส่งคำตอบ", "Submit your answer"),
    t("วงเล็บชุดนี้ถูกต้องไหม?", "Are these brackets valid?"),
    t(
      "เลือกคำตอบได้เลย ไม่จำเป็นต้องอ่านทีละตัวก่อน",
      "You can answer now without reading each bracket first.",
    ),
  );
  const answerButtons = [
    actionButton("", () => submitAnswer(true), "button-true"),
    actionButton("", () => submitAnswer(false), "button-false"),
  ];
  answerButtons[0].append(
    element("span", "", t("ถูกต้อง", "Valid")),
    element("span", "", "true"),
  );
  answerButtons[1].append(
    element("span", "", t("ไม่ถูกต้อง", "Invalid")),
    element("span", "", "false"),
  );
  const truthActions = element("div", "truth-actions");
  truthActions.append(...answerButtons);
  answerPanel.append(truthActions);

  const customPanel = settingsPanel(
    shell.sidebar,
    t("กำหนดโจทย์เอง", "Custom puzzle"),
    t("ใส่วงเล็บชุดใหม่", "Enter a new bracket string"),
  );
  const sequenceField = labelledInput(
    t("สตริงวงเล็บ", "Bracket string"),
    { value: sequence, className: "module-input sequence-input" },
  );
  sequenceField.input.id = "sequence-input";
  sequenceField.input.name = "sequence";
  sequenceField.input.maxLength = 60;
  sequenceField.input.autocomplete = "off";
  sequenceField.input.spellcheck = false;
  sequenceField.input.required = true;
  sequenceField.input.setAttribute("aria-describedby", "sequence-help");
  const sequenceHelp = element(
    "p",
    "input-help",
    t(
      "ใช้เฉพาะ (), [] และ {} (ไม่เกิน 60 ตัว)",
      "Use only (), [], and {} (up to 60 characters).",
    ),
  );
  sequenceHelp.id = "sequence-help";
  const customForm = element("form", "valid-parentheses-custom-form");
  const startCustomButton = element("button", "button button-outline");
  startCustomButton.type = "submit";
  startCustomButton.append(
    element("span", "", t("เริ่มโจทย์นี้", "Start this puzzle")),
    element("span", "", " →"),
  );
  customForm.append(sequenceField.label, sequenceHelp, startCustomButton);
  customPanel.append(customForm);
  customForm.addEventListener("submit", (event) => {
    event.preventDefault();
    startPuzzle(sequenceField.input.value);
  });
  sequenceField.input.addEventListener("input", () => sequenceField.input.setCustomValidity(""));

  randomSizeLimitControl(shell.sidebar, {
    label: t("เพดานความยาวโจทย์สุ่ม", "Maximum randomized length"),
    min: 6,
    max: 200,
    onApply: (value) => {
      maxLength = value;
      newRound();
    },
  });

  const examplesPanel = sidePanel(
    shell.sidebar,
    t("ลองตัวอย่าง", "Try an example"),
    t("สังเกตลำดับการปิด", "Watch the closing order"),
  );
  const exampleButtons = element("div", "example-buttons");
  [
    ["({[]})", t("ถูกต้อง", "Valid")],
    ["([)]", t("ปิดผิดลำดับ", "Wrong order")],
  ].forEach(([value, label]) => {
    const button = element("button", "sample-button");
    button.type = "button";
    button.dataset.sequence = value;
    button.append(element("code", "", value), element("span", "", label));
    button.addEventListener("click", () => startPuzzle(value));
    exampleButtons.append(button);
  });
  examplesPanel.append(exampleButtons);

  function render() {
    sequenceView.replaceChildren(
      ...Array.from(sequence, (bracket, bracketIndex) => {
        const token = element("span", "bracket-token", bracket);
        if (bracketIndex < index) token.classList.add("is-processed");
        if (bracketIndex === index && simulationStatus !== "mismatch") {
          token.classList.add("is-current");
        }
        if (bracketIndex === index && simulationStatus === "mismatch") {
          token.classList.add("is-error");
        }
        token.setAttribute(
          "aria-label",
          t(`ตัวที่ ${bracketIndex + 1}: ${bracket}`, `Bracket ${bracketIndex + 1}: ${bracket}`),
        );
        if (bracketIndex === index && index < sequence.length) {
          token.setAttribute("aria-current", "step");
        }
        return token;
      }),
    );

    renderStack();
    renderTrace();
    progressValue.textContent = t(
      `${index} / ${sequence.length} ตัว`,
      `${index} / ${sequence.length} brackets`,
    );
    progressTrack.setAttribute("aria-valuemax", String(sequence.length));
    progressTrack.setAttribute("aria-valuenow", String(index));
    progressFill.style.width = `${(index / sequence.length) * 100}%`;
    setStatus(shell, getSimulationMessage(), getStatusKind());
    readNextButton.disabled = index >= sequence.length || simulationStatus === "mismatch";
    undoButton.disabled = history.length === 0;
    answerButtons.forEach((button) => {
      button.disabled = answerSubmitted;
    });
  }

  function renderStack() {
    if (stack.length === 0) {
      stackView.replaceChildren(
        element("span", "stack-empty", t("ยังไม่มีวงเล็บเปิด", "No opening brackets yet.")),
      );
      return;
    }

    stackView.replaceChildren(
      ...[...stack].reverse().map((entry, position) => {
        const token = element("span", "stack-token", entry.bracket);
        if (position === 0) token.classList.add("is-stack-top");
        token.setAttribute(
          "aria-label",
          t(
            `วงเล็บ ${entry.bracket}${position === 0 ? " อยู่บนสุด" : ""}`,
            `Bracket ${entry.bracket}${position === 0 ? " at the top" : ""}`,
          ),
        );
        return token;
      }),
    );
  }

  function renderTrace() {
    traceCount.textContent = t(`${trace.length} รายการ`, `${trace.length} steps`);
    traceList.replaceChildren(
      ...trace.map((entry) => {
        const row = element("li", `trace-entry trace-${entry.kind}`);
        row.append(
          element("span", "trace-position", `${entry.index + 1}`),
          element("span", "", entry.message),
        );
        return row;
      }),
    );
    if (trace.length === 0) {
      traceList.append(
        element("li", "trace-empty", t("การอ่านแต่ละตัวจะแสดงตรงนี้", "Each step will appear here.")),
      );
    }
  }

  function getSimulationMessage() {
    switch (simulationStatus) {
      case "mismatch":
        return trace.at(-1)?.message
          ?? t("วงเล็บปิดไม่ตรงกับตัวบนสุดของ stack", "The closing bracket does not match the top of the stack.");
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

  function getStatusKind() {
    if (simulationStatus === "mismatch" || simulationStatus === "unclosed") return "error";
    if (simulationStatus === "balanced") return "success";
    return "";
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
      return {
        valid: false,
        reason: t(
          `ยังมีวงเล็บเปิดที่ไม่ถูกปิด: ${unmatched}`,
          `These opening brackets are not closed: ${unmatched}`,
        ),
      };
    }
    return {
      valid: true,
      reason: t("วงเล็บทุกคู่ปิดครบและเรียงลำดับถูกต้อง", "Every bracket is matched in the correct order."),
    };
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
          ? t(
            `ไม่ถูกต้อง: ${bracket} ปิดไม่ได้ เพราะวงเล็บบนสุดคือ ${top.bracket}`,
            `Invalid: ${bracket} cannot close because the top of the stack is ${top.bracket}.`,
          )
          : t(
            `ไม่ถูกต้อง: ${bracket} ไม่มีวงเล็บเปิดให้จับคู่`,
            `Invalid: ${bracket} has no opening bracket to match.`,
          );
        trace = [...trace, { index, kind: "error", message: reason }];
        simulationStatus = "mismatch";
      } else {
        stack = stack.slice(0, -1);
        trace = [
          ...trace,
          {
            index,
            kind: "match",
            message: t(
              `จับคู่ ${top.bracket} กับ ${bracket} แล้วนำออกจาก stack`,
              `Match ${top.bracket} with ${bracket} and pop it from the stack.`,
            ),
          },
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
    const message = isCorrect
      ? t(
        `ถูกต้อง! ${answer.valid ? "สตริงนี้จับคู่วงเล็บได้ครบ" : answer.reason}`,
        `Correct! ${answer.valid ? "Every bracket in this string is matched." : answer.reason}`,
      )
      : t(
        `ยังไม่ถูก คำตอบที่ถูกคือ ${answer.valid ? "ถูกต้อง" : "ไม่ถูกต้อง"} — ${answer.reason}`,
        `Not quite. The correct answer is ${answer.valid ? "valid" : "invalid"} — ${answer.reason}`,
      );
    showFeedback(shell, isCorrect ? "success" : "error", message);
    if (isCorrect) answerSubmitted = true;
    render();
  }

  function startPuzzle(value) {
    const invalidCharacter = Array.from(value).find((bracket) => !allBrackets.has(bracket));
    if (value.length === 0 || invalidCharacter) {
      sequenceField.input.setCustomValidity(
        invalidCharacter
          ? t(
            `ใช้ได้เฉพาะวงเล็บ (), [] และ {} (พบ ${invalidCharacter})`,
            `Use only (), [], and {} (found ${invalidCharacter}).`,
          )
          : t("กรอกวงเล็บอย่างน้อยหนึ่งตัว", "Enter at least one bracket."),
      );
      sequenceField.input.reportValidity();
      return;
    }

    sequenceField.input.setCustomValidity("");
    sequence = value;
    sequenceField.input.value = value;
    index = 0;
    stack = [];
    trace = [];
    history = [];
    simulationStatus = "ready";
    answerSubmitted = false;
    clearFeedback(shell);
    render();
  }

  function createRandomPuzzle() {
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

  function newRound() {
    startPuzzle(createRandomPuzzle());
  }

  render();
}
