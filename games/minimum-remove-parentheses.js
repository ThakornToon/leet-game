import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";
import { buildSteps, createRandomPuzzle } from "./minimum-remove-parentheses-core.js";

const INITIAL_EXAMPLE = "lee(t(c)o)de)";
const SAMPLE_STRINGS = ["lee(t(c)o)de)", "a)b(c)d", "))(("];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ลบวงเล็บให้น้อยที่สุด", "Minimum Remove to Make Valid Parentheses"),
    description: t(
      "อ่านทีละอักขระจากซ้ายไปขวา เก็บดัชนี '(' ที่ยังไม่ถูกปิดใน stack ')' ที่ไม่มีคู่และ '(' ที่เหลืออยู่คือสิ่งที่ต้องลบ",
      "Read left to right, recording indices of unmatched '(' in a stack. A ')' with no match and any '(' left at the end are the only characters to remove.",
    ),
  });
  shell.main.classList.add("mrp-game");

  let input = INITIAL_EXAMPLE;
  let allSteps = [];
  let stepIndex = 0;
  let maxLength = 40;
  let autoTimer = null;

  function statChip(label, value) {
    const chip = element("div", "mrp-stat");
    chip.append(element("span", "", label), element("strong", "", String(value)));
    return chip;
  }

  function legendItem(className, label) {
    const item = element("span", "mrp-legend-item");
    item.append(element("span", `mrp-legend-swatch ${className}`), document.createTextNode(label));
    return item;
  }

  function countRemoved(removed) {
    return removed.filter(Boolean).length;
  }

  function formatStack(stack) {
    if (stack.length === 0) return t("ว่าง", "empty");
    return stack.map((position) => `${position + 1}:${input[position]}`).join(" ");
  }

  function charRole(char) {
    if (char === "(") return t("วงเล็บเปิด", "opening parenthesis");
    if (char === ")") return t("วงเล็บปิด", "closing parenthesis");
    return t("ตัวอักษร", "letter");
  }

  function describeStep(step) {
    if (step.type === "start") {
      return t(
        `เริ่มจาก "${input}" — อ่านจากซ้ายไปขวาและเริ่มด้วย stack ว่าง`,
        `Start with "${input}" — read left to right with an empty stack.`,
      );
    }
    if (step.type === "keep") {
      return t(
        `อ่าน "${step.char}" ที่ตำแหน่ง ${step.position + 1} — ตัวอักษรธรรมดา เก็บไว้ตามเดิมและ stack ไม่เปลี่ยน`,
        `Read "${step.char}" at position ${step.position + 1} — an ordinary letter, keep it and leave the stack unchanged.`,
      );
    }
    if (step.type === "push") {
      return t(
        `อ่าน "(" ที่ตำแหน่ง ${step.position + 1} — ยังไม่มี ")" ปิดคู่ จดดัชนีไว้ใน stack`,
        `Read "(" at position ${step.position + 1} — no ")" closes it yet, so record its index.`,
      );
    }
    if (step.type === "match") {
      return t(
        `อ่าน ")" ที่ตำแหน่ง ${step.position + 1} — จับคู่กับ "(" ที่ตำแหน่ง ${step.matchedPosition + 1} แล้วนำออกจาก stack`,
        `Read ")" at position ${step.position + 1} — it matches "(" at position ${step.matchedPosition + 1}, so pop it.`,
      );
    }
    if (step.type === "remove-close") {
      return t(
        `อ่าน ")" ที่ตำแหน่ง ${step.position + 1} — stack ว่าง ไม่มี "(" ให้จับคู่ ต้องลบตัวนี้`,
        `Read ")" at position ${step.position + 1} — the stack is empty, so this ')' has no match and must be removed.`,
      );
    }
    if (step.type === "remove-open") {
      return t(
        `เหลือ "(" ที่ตำแหน่ง ${step.position + 1} ใน stack แต่ไม่มี ")" ปิดอีก ต้องลบ`,
        `The "(" at position ${step.position + 1} is still on the stack and no ")" closes it, so it must be removed.`,
      );
    }
    return t(
      `อ่านครบทุกตัวแล้ว — สตริงที่ถูกต้องคือ "${step.resultAfter}" (เก็บ ${input.length - countRemoved(step.removedAfter)} ตัว ลบ ${countRemoved(step.removedAfter)} ตัว)`,
      `Finished reading — the valid string is "${step.resultAfter}" (${input.length - countRemoved(step.removedAfter)} kept, ${countRemoved(step.removedAfter)} removed).`,
    );
  }

  function describeEquation(step) {
    if (step.type === "start") {
      return t(
        `stack = ${formatStack(step.stackAfter)} · result = ""`,
        `stack = ${formatStack(step.stackAfter)} · result = ""`,
      );
    }
    if (step.type === "keep") {
      return t(
        `stack: ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
        `stack: ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
      );
    }
    if (step.type === "push") {
      return t(
        `push ${step.position + 1} | ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
        `push ${step.position + 1} | ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
      );
    }
    if (step.type === "match") {
      return t(
        `pop ${step.matchedPosition + 1} | ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
        `pop ${step.matchedPosition + 1} | ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
      );
    }
    if (step.type === "remove-close") {
      return t(
        `remove[${step.position + 1}] = true | ${formatStack(step.stackBefore)}`,
        `remove[${step.position + 1}] = true | ${formatStack(step.stackBefore)}`,
      );
    }
    if (step.type === "remove-open") {
      return t(
        `remove[${step.position + 1}] = true | ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
        `remove[${step.position + 1}] = true | ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
      );
    }
    return t(
      `result = "${step.resultAfter}" (${input.length - countRemoved(step.removedAfter)} kept, ${countRemoved(step.removedAfter)} removed)`,
      `result = "${step.resultAfter}" (${input.length - countRemoved(step.removedAfter)} kept, ${countRemoved(step.removedAfter)} removed)`,
    );
  }

  function logPosition(step) {
    if (step.type === "start") return "-";
    if (step.type === "done") return t("สรุป", "done");
    return t(`ตำแหน่ง ${step.position + 1}`, `position ${step.position + 1}`);
  }

  function logAction(step) {
    switch (step.type) {
      case "start":
        return t("เริ่มต้น", "start");
      case "keep":
        return t(`เก็บ "${step.char}"`, `keep "${step.char}"`);
      case "push":
        return t("push (", "push (");
      case "match":
        return t(`match (${step.matchedPosition + 1})`, `match (${step.matchedPosition + 1})`);
      case "remove-close":
        return t("ลบ )", "remove )");
      case "remove-open":
        return t("ลบ (", "remove (");
      case "done":
        return t("สรุปผล", "summarize");
      default:
        return "";
    }
  }

  // --- Board: original string -------------------------------------------------
  const stringPanel = element("section", "mrp-string-panel");
  const stringHead = element("div", "mrp-panel-head");
  const legend = element("div", "mrp-legend");
  legend.append(
    legendItem("is-current", t("กำลังอ่าน", "reading")),
    legendItem("is-kept", t("เก็บไว้", "kept")),
    legendItem("is-removed", t("ต้องลบ", "removed")),
  );

  stringHead.append(
    element("h3", "", t("สตริงต้นฉบับ", "Original string")),
    legend,
  );

  const stringView = element("div", "mrp-string");
  stringView.setAttribute("role", "group");
  stringView.setAttribute("aria-label", t("สตริงต้นฉบับ", "Original string"));

  const stringCounts = element("div", "mrp-counts");
  stringPanel.append(stringHead, stringView, stringCounts);

  // --- Board: stack + result --------------------------------------------------
  const panels = element("div", "mrp-panels");

  const stackPanel = element("section", "mrp-panel");
  const stackHead = element("div", "mrp-panel-head");
  const stackCount = element("span", "mrp-panel-count", "");
  stackHead.append(element("h3", "", t("Stack", "Stack")), stackCount);
  const stackView = element("div", "mrp-stack-view");
  stackView.setAttribute("role", "list");
  stackView.setAttribute("aria-label", t("คอลัมน์ stack", "Stack contents"));
  stackPanel.append(
    stackHead,
    stackView,
    element("p", "mrp-hint", t(
      "Last in, first out — ตัวบนสุดถูกแสดงอยู่ข้างบน",
      "Last in, first out — the top is shown first",
    )),
  );

  const resultPanel = element("section", "mrp-panel");
  const resultHead = element("div", "mrp-panel-head");
  const resultLabel = element("span", "mrp-panel-count", "");
  resultHead.append(element("h3", "", t("ผลลัพธ์", "Result")), resultLabel);
  const resultValue = element("p", "mrp-result");
  const resultMeta = element("div", "mrp-result-meta");
  resultPanel.append(resultHead, resultValue, resultMeta);

  panels.append(stackPanel, resultPanel);

  // --- Board: explanation and step log ----------------------------------------
  const explanation = element("section", "mrp-explanation");
  const kicker = element("p", "mrp-kicker");
  const explanationText = element("p", "mrp-explanation-text");
  const equation = element("p", "mrp-equation");
  explanation.append(kicker, explanationText, equation);

  const logTitle = element("p", "mrp-log-title", t("ประวัติขั้น", "Step log"));
  const logList = element("ol", "mrp-log");
  logList.setAttribute("aria-label", t("ลำดับขั้นที่ดำเนินการ", "Sequence of steps"));

  shell.board.append(
    stringPanel,
    panels,
    explanation,
    logTitle,
    logList,
  );

  // --- Sidebar: method, samples, settings, complexity --------------------------
  const methodPanel = sidePanel(
    shell.sidebar,
    t("วิธีทำ", "How it works"),
    t("ใช้ stack กับดัชนี", "Use a stack of indices"),
    t(
      "อ่านจากซ้ายไปขวา: เก็บดัชนี '(' ที่ยังไม่ถูกปิด เมื่อเจอ ')' ที่จับคู่ได้ให้ pop out ถ้า stack ว่างต้องลบ ')' ครบทุกตัวแล้ว '(' ที่เหลือใน stack ก็ต้องลบทั้งหมด",
      "Read left to right: record the index of every unmatched '('. A ')' with an empty stack must be removed; any '(' still on the stack after the last character must be removed too.",
    ),
  );
  const methodList = element("ol", "mrp-method-list");
  [
    t("เจอ '(' → push ดัชนีเข้า stack", "'(' → push its index onto the stack"),
    t("เจอ ')' และ stack ไม่ว่าง → จับคู่กับ '(' ด้านบนแล้ว pop", "')' with a non-empty stack → match the top '(' and pop"),
    t("เจอ ')' และ stack ว่าง → ต้องลบตัวนี้", "')' with an empty stack → this character must be removed"),
    t("อ่านครบแล้ว stack ยังมี '(' → ลบทุกตัวที่เหลือ", "After the last character, any remaining '(' in the stack must be removed"),
    t("เอาตัวที่เหลือเรียงตามลำดับเดิม → ได้ผลลัพธ์ที่ถูกต้องและลบจำนวนน้อยที่สุด", "Keep the remaining characters in order → valid result with the minimum removals"),
  ].forEach((text) => methodList.append(element("li", "", text)));
  methodPanel.append(methodList);

  const examplesPanel = sidePanel(
    shell.sidebar,
    t("ลองตัวอย่าง", "Try an example"),
    t("โหลดสตริงตัวอย่าง", "Load a sample string"),
    t("กดเพื่อเริ่มเล่นตัวอย่างนั้นทันที", "Click to start that sample immediately"),
  );
  const exampleList = element("div", "mrp-example-list");
  SAMPLE_STRINGS.forEach((value) => {
    const answer = buildSteps(value).answer;
    const button = element("button", "mrp-example-button");
    button.type = "button";
    button.append(
      element("code", "", value),
      element("span", "", `→ ${answer || t("ว่างเปล่า", "(empty)")}`),
    );
    button.addEventListener("click", () => loadPuzzle(value));
    exampleList.append(button);
  });
  examplesPanel.append(exampleList);

  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวสตริงสูงสุด", "Maximum string length"),
    min: 6,
    max: 120,
    initial: 40,
    onApply: (value) => {
      maxLength = value;
      loadPuzzle(createRandomPuzzle(value));
    },
  });

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("Time & space", "Time & space"),
    t(
      "หนึ่งผ่านสตริงจากซ้ายไปขวา; stack เก็บดัชนีที่ยังไม่ถูกปิด",
      "One left-to-right pass; the stack holds unmatched indices.",
    ),
    [
      [t("เวลา", "Time"), "O(n)", t("แต่ละตัวอักขระดูหนึ่งครั้ง", "Each character is visited once")],
      [t("พื้นที่", "Space"), "O(n)", t("stack อาจเก็บดัชนีสูงสุด n ตัว", "The stack can hold up to n indices")],
    ],
  );

  // --- Controls ---------------------------------------------------------------
  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    () => goTo(stepIndex - 1),
    "button-outline",
  );
  const nextButton = actionButton(
    t("ขั้นถัดไป", "Next step"),
    () => goTo(stepIndex + 1),
    "button-primary",
  );
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(
    t("ไปที่ผลลัพธ์", "Jump to result"),
    () => goTo(allSteps.length - 1),
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomize,
    "button-outline",
  );
  shell.actions.append(
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomButton,
  );

  // --- Navigation -------------------------------------------------------------
  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function goTo(target) {
    stopAuto();
    const next = Math.max(0, Math.min(allSteps.length - 1, target));
    if (next === stepIndex) {
      render();
      return;
    }
    stepIndex = next;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    loadPuzzle(createRandomPuzzle(maxLength));
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= allSteps.length - 1) stepIndex = 0;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= allSteps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
    }, 850);
    render();
  }

  function loadPuzzle(value) {
    stopAuto();
    input = value;
    const built = buildSteps(value);
    const startStep = {
      type: "start",
      position: null,
      char: "",
      matchedPosition: null,
      stackBefore: [],
      stackAfter: [],
      removedBefore: new Array(value.length).fill(false),
      removedAfter: new Array(value.length).fill(false),
      processed: 0,
      resultAfter: "",
    };
    allSteps = [startStep, ...built.steps];
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  // --- Render ----------------------------------------------------------------
  function render() {
    const step = allSteps[stepIndex];
    const isDone = step.type === "done";
    const current = isDone ? null : step.processed;

    stringView.replaceChildren(
      ...Array.from(input, (char, index) => {
        const token = element("span", "mrp-char");
        token.append(
          element("span", "mrp-char-value", char),
          element("span", "mrp-char-index", String(index + 1)),
        );

        const removed = Boolean(step.removedAfter[index]);
        const processed = index < step.processed || isDone;
        if (processed) {
          token.classList.add("is-processed");
          if (removed) token.classList.add("is-removed");
          else if (char === "(" || char === ")") token.classList.add("is-kept");
        }
        if (!isDone && index === current) token.classList.add("is-current");

        const state = removed
          ? t("ต้องลบ", "to remove")
          : processed
            ? t("เก็บไว้", "kept")
            : t("รอการอ่าน", "waiting");
        token.setAttribute(
          "aria-label",
          t(
            `ตำแหน่ง ${index + 1}: ${charRole(char)}, ${state}`,
            `Position ${index + 1}: ${charRole(char)}, ${state}`,
          ),
        );
        if (!isDone && index === current) token.setAttribute("aria-current", "step");
        return token;
      }),
    );

    const removedCount = countRemoved(step.removedAfter);
    const keptSoFar = step.processed - removedCount;
    stringCounts.replaceChildren(
      statChip(t("เก็บแล้ว", "kept so far"), keptSoFar),
      statChip(t("ลบแล้ว", "removed so far"), removedCount),
      statChip(t("ความยาว", "length"), input.length),
    );

    const stackEntries = [...step.stackAfter].reverse();
    if (stackEntries.length === 0) {
      stackView.replaceChildren(
        element("span", "mrp-stack-empty", t("stack ว่าง", "stack is empty")),
      );
    } else {
      stackView.replaceChildren(
        ...stackEntries.map((position, order) => {
          const row = element("div", "mrp-stack-item");
          if (order === 0) row.classList.add("is-top");
          row.append(
            element("span", "mrp-stack-index", String(position + 1)),
            element("span", "mrp-stack-char", input[position]),
            element("span", "mrp-stack-label", t("เปิดค้าง", "unclosed open")),
          );
          row.setAttribute(
            "aria-label",
            t(
              `ตำแหน่ง ${position + 1}: ${input[position]}${order === 0 ? " (บนสุด)" : ""}`,
              `Position ${position + 1}: ${input[position]}${order === 0 ? " (top)" : ""}`,
            ),
          );
          return row;
        }),
      );
    }
    stackCount.textContent = t(
      `${step.stackAfter.length} รายการ`,
      `${step.stackAfter.length} items`,
    );

    resultLabel.textContent = isDone
      ? t("ผลลัพธ์สุดท้าย", "Final result")
      : t("ผลลัพธ์ชั่วคราว", "Running result");
    resultValue.textContent = step.resultAfter || (isDone ? "" : t("ยังไม่มีตัวอักษรที่เก็บไว้", "No characters kept yet"));
    resultValue.classList.toggle("is-empty", !step.resultAfter);
    resultMeta.replaceChildren(
      statChip(t("เก็บแล้ว", "kept so far"), step.resultAfter.length),
      statChip(t("ลบแล้ว", "removed so far"), removedCount),
    );
    if (!isDone) {
      resultMeta.append(statChip(t("รออีก", "remaining"), input.length - step.processed));
    }

    kicker.textContent = t(
      `ขั้น ${stepIndex + 1} จาก ${allSteps.length}`,
      `Step ${stepIndex + 1} of ${allSteps.length}`,
    );
    explanationText.textContent = describeStep(step);
    equation.textContent = describeEquation(step);

    logList.replaceChildren(
      ...allSteps.map((item, index) => {
        const button = element("button", "mrp-log-item");
        button.type = "button";
        if (index < stepIndex) button.classList.add("is-past");
        if (index === stepIndex) button.classList.add("is-current");
        if (
          item.type === "remove-close"
          || item.type === "remove-open"
          || item.type === "done"
        ) {
          button.classList.add("is-attention");
        }
        button.append(
          element("span", "mrp-log-number", String(index + 1)),
          element("span", "mrp-log-position", logPosition(item)),
          element("span", "mrp-log-action", logAction(item)),
        );
        button.setAttribute(
          "aria-label",
          t(
            `ขั้น ${index + 1}: ${logPosition(item)} — ${logAction(item)}`,
            `Step ${index + 1}: ${logPosition(item)} — ${logAction(item)}`,
          ),
        );
        button.addEventListener("click", () => goTo(index));
        return button;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex >= allSteps.length - 1;
    resultButton.disabled = stepIndex >= allSteps.length - 1;
    autoButton.textContent = autoTimer !== null
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");

    if (isDone) {
      const removalEnglish = removedCount === 1 ? "1 removal" : `${removedCount} removals`;
      showFeedback(
        shell,
        "success",
        t(
          `ถูกต้อง! สตริงที่ถูกต้องคือ "${step.resultAfter}" (ลบ ${removedCount} ตัวจาก ${input.length} ตัว)`,
          `Correct! The valid string is "${step.resultAfter}" (${removalEnglish} out of ${input.length} characters).`,
        ),
      );
    } else {
      clearFeedback(shell);
    }

    setStatus(
      shell,
      isDone
        ? t(
            `เสร็จสิ้น — อ่านครบ ${input.length} ตัว · ผลลัพธ์ "${step.resultAfter}"`,
            `Done — read all ${input.length} characters · result "${step.resultAfter}"`,
          )
        : t(
            `ขั้น ${stepIndex + 1}/${allSteps.length} · อ่าน ${step.processed}/${input.length} ตัว · stack ${step.stackAfter.length}`,
            `Step ${stepIndex + 1}/${allSteps.length} · read ${step.processed}/${input.length} characters · stack ${step.stackAfter.length}`,
          ),
      isDone ? "success" : "",
    );
  }

  loadPuzzle(INITIAL_EXAMPLE);
}