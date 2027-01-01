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
import {
  SAMPLE_PRESETS,
  buildSteps,
  createRandomPuzzle,
} from "./basic-calculator-core.js";

const INITIAL_EXPRESSION = SAMPLE_PRESETS[2].expression;
const AUTO_DELAY_MS = 1350;
const MIN_MAX_TERMS = 2;
const MAX_MAX_TERMS = 16;
const DEFAULT_MAX_TERMS = 9;

function formatSign(sign) {
  return sign < 0 ? "-1" : "+1";
}

function formatStack(stack) {
  if (stack.length === 0) return t("ว่าง", "empty");
  return `[${stack.map((f) => `(${f.result}, ${formatSign(f.sign)})`).join(", ")}]`;
}

function statChip(label, value) {
  const chip = element("div", "bc-stat");
  chip.append(element("span", "", label), element("strong", "", String(value)));
  return chip;
}

function legendItem(className, label) {
  const item = element("span", "bc-legend-item");
  item.append(element("span", `bc-legend-swatch ${className}`), document.createTextNode(label));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เครื่องคิดเลขพื้นฐาน", "Basic Calculator"),
    description: t(
      "ประเมินนิพจน์ที่มีตัวเลขหลายหลัก, +, -, วงเล็บซ้อน และเครื่องหมายลบหน้า ด้วยตัวแปร result, sign และ stack เก็บบริบทของวงเล็บด้านนอก",
      "Evaluate an expression with multi-digit integers, +, -, nested parentheses, and unary minus using result, sign, and a stack for outer parenthesis contexts.",
    ),
  });
  shell.main.classList.add("bc-game");

  let expression = INITIAL_EXPRESSION;
  let model = null;
  let stepIndex = 0;
  let maxTerms = DEFAULT_MAX_TERMS;
  let autoTimer = null;

  // --- Board DOM ---
  const exprPanel = element("section", "bc-panel");
  const exprHead = element("div", "bc-panel-head");
  exprHead.append(element("h3", "", t("นิพจน์อินพุต (Expression)", "Input Expression")));
  const exprLegend = element("div", "bc-legend");
  exprLegend.append(
    legendItem("is-op", t("เครื่องหมาย", "Operator")),
    legendItem("is-paren", t("วงเล็บ", "Parenthesis")),
    legendItem("is-current", t("กำลังอ่าน", "Current")),
  );
  exprHead.append(exprLegend);

  const exprScroll = element("div", "bc-expr-scroll");
  const exprList = element("div", "bc-expr");
  exprList.setAttribute("role", "list");
  exprList.setAttribute("aria-label", t("อักขระในนิพจน์", "Expression characters"));
  exprScroll.append(exprList);
  const exprStats = element("div", "bc-stats");
  exprPanel.append(exprHead, exprScroll, exprStats);

  // Split workspace: Registers + Scope stack | Step explanation
  const workspace = element("div", "bc-workspace");

  const statePanel = element("section", "bc-panel");
  const stateHead = element("div", "bc-panel-head");
  stateHead.append(element("h3", "", t("สถานะและสแตกวงเล็บ", "Registers & Scope Stack")));
  const stateMeta = element("span", "bc-panel-meta");
  stateHead.append(stateMeta);

  const registers = element("div", "bc-registers");
  const resultReg = element("div", "bc-register");
  resultReg.append(element("span", "", "result"), element("strong", "", "0"));
  const signReg = element("div", "bc-register is-positive");
  signReg.append(element("span", "", "sign"), element("strong", "", "+1"));
  registers.append(resultReg, signReg);

  const stackLabel = element("div", "bc-stack-label");
  stackLabel.append(
    element("span", "", t("Stack (outer result, outer sign)", "Stack (outer result, outer sign)")),
    element("span", "bc-panel-meta", ""),
  );
  const stackShell = element("div", "bc-stack-shell");
  stackShell.setAttribute("role", "list");
  stackShell.setAttribute("aria-label", t("บริบทวงเล็บที่บันทึกไว้ใน stack", "Saved parenthesis frames on stack"));

  statePanel.append(stateHead, registers, stackLabel, stackShell);

  const explainPanel = element("section", "bc-panel bc-explain-card");
  const explainHead = element("div", "bc-panel-head");
  explainHead.append(element("h3", "", t("รายละเอียดขั้นตอนนี้", "Step Breakdown")));
  const stepKicker = element("span", "bc-step-kicker");
  explainHead.append(stepKicker);

  const stepText = element("p", "bc-step-text");
  const stepMath = element("p", "bc-step-math");
  const answerBanner = element("div", "bc-answer-banner");
  answerBanner.hidden = true;
  answerBanner.append(
    element("span", "", t("คำตอบสุดท้าย", "Final answer")),
    element("strong", "", ""),
  );
  explainPanel.append(explainHead, stepText, stepMath, answerBanner);

  workspace.append(statePanel, explainPanel);

  // History log
  const logPanel = element("section", "bc-panel");
  const logHead = element("div", "bc-panel-head");
  logHead.append(
    element("h3", "", t("ประวัติขั้นตอน (คลิกเพื่อกระโดดไปขั้นนั้น)", "Step History (click to jump)")),
  );
  const logMeta = element("span", "bc-panel-meta");
  logHead.append(logMeta);
  const logList = element("div", "bc-log-list");
  logPanel.append(logHead, logList);

  shell.board.append(exprPanel, workspace, logPanel);

  // --- Standard shell.actions ---
  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");

  shell.actions.append(
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomButton,
  );

  // --- Sidebar ---
  sidePanel(
    shell.sidebar,
    t("กติกาสำคัญ", "Key Rules"),
    t("จัดการวงเล็บและเครื่องหมายลบหน้า", "Handling Parentheses & Unary Minus"),
    t(
      "• พบตัวเลข → result += sign × number\n• พบ + หรือ - → ตั้ง sign = +1 หรือ -1\n• พบ ( → push (result, sign) ลง stack แล้วรีเซ็ต result = 0, sign = +1\n• พบ ) → pop (outerResult, outerSign) แล้วรวมค่า outerResult + outerSign × result\n• ช่องว่างจะถูกข้ามโดยไม่เปลี่ยนสถานะ",
      "• Number → result += sign × number\n• + or - → set sign = +1 or -1\n• ( → push (result, sign) onto stack, reset result = 0, sign = +1\n• ) → pop (outerResult, outerSign), merge outerResult + outerSign × result\n• Spaces are skipped without changing state",
    ),
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนพจน์ตัวเลขสูงสุด", "Max number of terms"),
    min: MIN_MAX_TERMS,
    max: MAX_MAX_TERMS,
    initial: maxTerms,
    onApply(value) {
      maxTerms = value;
      randomize();
    },
  });

  const presetPanel = sidePanel(
    shell.sidebar,
    t("ชุดตัวอย่าง", "Sample Presets"),
    t("ลองตัวอย่างมาตรฐาน", "Try classic examples"),
    t(
      "เลือกนิพจน์ตัวอย่างจาก LeetCode #224 เพื่อทดสอบวงเล็บซ้อนและเครื่องหมายลบหน้า",
      "Load classic LeetCode #224 expressions including nested parentheses and unary minus.",
    ),
  );
  const presetGroup = element("div", "bc-presets");
  for (const preset of SAMPLE_PRESETS) {
    presetGroup.append(
      actionButton(
        t(preset.labelTh, preset.labelEn),
        () => loadPuzzle(preset.expression),
        "button-outline bc-preset-button",
      ),
    );
  }
  presetPanel.append(presetGroup);

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("Single-pass + Stack", "Single-pass + Stack"),
    t("อ่านแต่ละอักขระเพียงรอบเดียว", "Processes every character once left to right."),
    [
      [t("เวลา", "Time"), "O(n)", t("วนอ่านอักขระทั้งหมด n ตัว", "Single pass over n characters")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("ขึ้นกับความลึกการซ้อนวงเล็บ", "Bounded by max parenthesis depth")],
    ],
  );

  // --- Controls ---
  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function loadPuzzle(nextExpr) {
    stopAuto();
    expression = nextExpr;
    model = buildSteps(expression);
    stepIndex = 0;
    render();
  }

  function goTo(index) {
    stopAuto();
    stepIndex = Math.max(0, Math.min(model.steps.length - 1, index));
    render();
  }

  function previousStep() {
    stopAuto();
    if (stepIndex > 0) {
      stepIndex -= 1;
      render();
    }
  }

  function nextStep() {
    stopAuto();
    if (stepIndex < model.steps.length - 1) {
      stepIndex += 1;
      render();
    }
  }

  function showResult() {
    stopAuto();
    stepIndex = model.steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    render();
  }

  function randomize() {
    stopAuto();
    loadPuzzle(createRandomPuzzle(maxTerms));
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= model.steps.length - 1) {
      stepIndex = 0;
      render();
    }
    autoTimer = setInterval(() => {
      if (!shell.main.isConnected) {
        stopAuto();
        return;
      }
      if (stepIndex >= model.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  // --- Text helpers ---
  function describeStep(step) {
    if (step.type === "start") {
      return t(
        `เริ่มต้นด้วย result = 0, sign = +1 และ stack ว่าง (นิพจน์ "${expression}")`,
        `Start with result = 0, sign = +1, and an empty stack for "${expression}".`,
      );
    }
    if (step.type === "number") {
      const signed = step.signBefore * step.value;
      return t(
        `อ่านตัวเลข ${step.value} (ตำแหน่ง ${step.startIndex + 1}–${step.endIndex + 1}) คูณเครื่องหมาย sign = ${formatSign(step.signBefore)} ได้ ${signed} แล้วบวกเข้า result จาก ${step.resultBefore} เป็น ${step.resultAfter}`,
        `Read number ${step.value} (positions ${step.startIndex + 1}–${step.endIndex + 1}). Apply sign = ${formatSign(step.signBefore)} (${signed}) and update result from ${step.resultBefore} to ${step.resultAfter}.`,
      );
    }
    if (step.type === "plus") {
      return t(
        `อ่าน "+" ที่ตำแหน่ง ${step.startIndex + 1} — ตั้ง sign = +1 สำหรับพจน์ถัดไป`,
        `Read "+" at position ${step.startIndex + 1} — set sign = +1 for the next term.`,
      );
    }
    if (step.type === "minus") {
      return step.isUnary
        ? t(
            `อ่าน "-" (เครื่องหมายลบหน้า / unary) ที่ตำแหน่ง ${step.startIndex + 1} — ตั้ง sign = -1 ให้กลับเครื่องหมายของตัวเลขหรือวงเล็บถัดไป`,
            `Read unary "-" at position ${step.startIndex + 1} — set sign = -1 to negate the next number or group.`,
          )
        : t(
            `อ่าน "-" ที่ตำแหน่ง ${step.startIndex + 1} — ตั้ง sign = -1 สำหรับพจน์ถัดไป`,
            `Read "-" at position ${step.startIndex + 1} — set sign = -1 for the next term.`,
          );
    }
    if (step.type === "open") {
      return t(
        `เข้าวงเล็บ "(" ที่ตำแหน่ง ${step.startIndex + 1} — บันทึก (${step.pushedFrame.result}, ${formatSign(step.pushedFrame.sign)}) ลง stack แล้วเริ่มคำนวณภายในด้วย result = 0, sign = +1`,
        `Enter "(" at position ${step.startIndex + 1} — push (${step.pushedFrame.result}, ${formatSign(step.pushedFrame.sign)}) onto stack and start fresh with result = 0, sign = +1.`,
      );
    }
    if (step.type === "close") {
      const f = step.poppedFrame;
      return t(
        `ปิดวงเล็บ ")" ที่ตำแหน่ง ${step.startIndex + 1} — pop (${f.result}, ${formatSign(f.sign)}) แล้วนำผลลัพธ์ในวงเล็บ ${step.innerResult} ไปรวม: ${f.result} + (${formatSign(f.sign)}) × (${step.innerResult}) = ${step.resultAfter}`,
        `Close ")" at position ${step.startIndex + 1} — pop (${f.result}, ${formatSign(f.sign)}) and merge inner result ${step.innerResult}: ${f.result} + (${formatSign(f.sign)}) × (${step.innerResult}) = ${step.resultAfter}.`,
      );
    }
    return t(
      `ประเมินครบทุกอักขระแล้ว คำตอบสุดท้ายของ "${expression}" คือ ${step.resultAfter}`,
      `Finished scanning the entire expression. The final value of "${expression}" is ${step.resultAfter}.`,
    );
  }

  function describeMath(step) {
    if (step.type === "start") {
      return `result = 0, sign = +1\nstack = ${formatStack(step.stackAfter)}`;
    }
    if (step.type === "number") {
      return `result = ${step.resultBefore} + (${formatSign(step.signBefore)}) × ${step.value} = ${step.resultAfter}\nsign = ${formatSign(step.signAfter)} · stack = ${formatStack(step.stackAfter)}`;
    }
    if (step.type === "plus" || step.type === "minus") {
      return `sign: ${formatSign(step.signBefore)} → ${formatSign(step.signAfter)}\nresult = ${step.resultAfter} · stack = ${formatStack(step.stackAfter)}`;
    }
    if (step.type === "open") {
      return `push (${step.pushedFrame.result}, ${formatSign(step.pushedFrame.sign)})\nreset result = 0, sign = +1\nstack = ${formatStack(step.stackAfter)}`;
    }
    if (step.type === "close") {
      const f = step.poppedFrame;
      return `pop (${f.result}, ${formatSign(f.sign)})\nresult = ${f.result} + (${formatSign(f.sign)}) × (${step.innerResult}) = ${step.resultAfter}\nsign = +1 · stack = ${formatStack(step.stackAfter)}`;
    }
    return t(
      `answer = ${step.resultAfter}\nวงเล็บทั้งหมด ${model.parenPairs} คู่ · ความลึกสูงสุด ${model.maxDepth}`,
      `answer = ${step.resultAfter}\nParenthesis pairs: ${model.parenPairs} · Max depth: ${model.maxDepth}`,
    );
  }

  function logTokenText(step) {
    if (step.type === "start") return t("เริ่ม", "Start");
    if (step.type === "done") return t("สรุป", "Done");
    return step.raw;
  }

  function logActionText(step) {
    if (step.type === "start") return t("result = 0, sign = +1, stack ว่าง", "result = 0, sign = +1, empty stack");
    if (step.type === "number") return `result: ${step.resultBefore} → ${step.resultAfter}`;
    if (step.type === "plus") return t("ตั้ง sign = +1", "set sign = +1");
    if (step.type === "minus") return step.isUnary ? t("ลบหน้า → sign = -1", "unary → sign = -1") : t("ตั้ง sign = -1", "set sign = -1");
    if (step.type === "open") return t(`push (${step.pushedFrame.result}, ${formatSign(step.pushedFrame.sign)})`, `push (${step.pushedFrame.result}, ${formatSign(step.pushedFrame.sign)})`);
    if (step.type === "close") return t(`pop & รวม → result = ${step.resultAfter}`, `pop & merge → result = ${step.resultAfter}`);
    return t(`คำตอบสุดท้าย = ${step.resultAfter}`, `Final answer = ${step.resultAfter}`);
  }

  // --- Render ---
  function render() {
    const step = model.steps[stepIndex];
    const isDone = step.type === "done";
    const totalSteps = model.steps.length;

    // 1. Character ribbon
    exprList.replaceChildren(
      ...model.chars.map((ch, idx) => {
        const isSpace = ch === " ";
        const isOp = ch === "+" || ch === "-";
        const isParen = ch === "(" || ch === ")";
        const isDigit = ch >= "0" && ch <= "9";
        const cls = [
          "bc-char",
          isSpace ? "is-space" : isOp ? "is-op" : isParen ? "is-paren" : isDigit ? "is-digit" : "",
        ].filter(Boolean).join(" ");

        const item = element("div", cls);
        item.setAttribute("role", "listitem");

        const isCurrent = step.startIndex !== null && idx >= step.startIndex && idx <= step.endIndex;
        const isProcessed = !isCurrent && (idx < step.processedChars || isDone);
        if (isCurrent) {
          item.classList.add("is-current");
          item.setAttribute("aria-current", "step");
        } else if (isProcessed) {
          item.classList.add("is-processed");
        }

        item.append(
          element("span", "bc-char-box", isSpace ? "␣" : ch),
          element("span", "bc-char-index", String(idx + 1)),
        );
        return item;
      }),
    );

    exprStats.replaceChildren(
      statChip("result", step.resultAfter),
      statChip("sign", formatSign(step.signAfter)),
      statChip(t("ความลึก", "Depth"), step.stackAfter.length),
      statChip(t("ความยาว", "Length"), model.chars.length),
    );

    // 2. Registers & stack
    stateMeta.textContent = t(
      `ความลึกสูงสุด ${model.maxDepth}`,
      `max depth ${model.maxDepth}`,
    );
    resultReg.querySelector("strong").textContent = String(step.resultAfter);
    signReg.querySelector("strong").textContent = formatSign(step.signAfter);
    signReg.classList.toggle("is-positive", step.signAfter >= 0);
    signReg.classList.toggle("is-negative", step.signAfter < 0);

    stackLabel.querySelector(".bc-panel-meta").textContent = t(
      `${step.stackAfter.length} ชั้น`,
      `${step.stackAfter.length} frame${step.stackAfter.length === 1 ? "" : "s"}`,
    );
    if (step.stackAfter.length === 0) {
      stackShell.replaceChildren(
        element("span", "bc-stack-empty", t("ไม่มีวงเล็บเปิดค้าง", "No open parentheses")),
      );
    } else {
      stackShell.replaceChildren(
        ...step.stackAfter.map((frame, idx) => {
          const isTop = idx === step.stackAfter.length - 1;
          const row = element("div", `bc-frame${isTop ? " is-top" : ""}`);
          row.setAttribute("role", "listitem");
          row.append(
            element("span", "", `result: ${frame.result}, sign: ${formatSign(frame.sign)}`),
            element("span", "bc-frame-badge", isTop ? "TOP" : `#${idx + 1}`),
          );
          return row;
        }),
      );
    }

    // 3. Explanation card
    stepKicker.textContent = t(
      `ขั้น ${stepIndex + 1} จาก ${totalSteps}`,
      `Step ${stepIndex + 1} of ${totalSteps}`,
    );
    stepText.textContent = describeStep(step);
    stepMath.textContent = describeMath(step);

    if (isDone) {
      answerBanner.hidden = false;
      answerBanner.querySelector("strong").textContent = String(step.resultAfter);
    } else {
      answerBanner.hidden = true;
    }

    // 4. Step history log
    logMeta.textContent = t(`${totalSteps} ขั้น`, `${totalSteps} steps`);
    logList.replaceChildren(
      ...model.steps.map((item, idx) => {
        const button = element("button", "bc-log-item");
        button.type = "button";
        if (idx === stepIndex) button.classList.add("is-current");
        if (item.type === "open" || item.type === "close") button.classList.add("is-paren");
        if (item.type === "plus" || item.type === "minus") button.classList.add("is-op");
        if (item.type === "done") button.classList.add("is-done");
        button.append(
          element("span", "bc-log-number", `#${idx + 1}`),
          element("span", "bc-log-token", logTokenText(item)),
          element("span", "bc-log-action", logActionText(item)),
        );
        button.addEventListener("click", () => goTo(idx));
        return button;
      }),
    );

    const activeLog = logList.querySelector(".is-current");
    if (activeLog) {
      const top = activeLog.offsetTop;
      const bottom = top + activeLog.offsetHeight;
      if (top < logList.scrollTop) {
        logList.scrollTop = top;
      } else if (bottom > logList.scrollTop + logList.clientHeight) {
        logList.scrollTop = bottom - logList.clientHeight;
      }
    }

    // 5. Actions state
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex >= totalSteps - 1;
    resultButton.disabled = stepIndex >= totalSteps - 1;
    autoButton.textContent = autoTimer !== null
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");

    // 6. Status & feedback
    if (isDone) {
      showFeedback(
        shell,
        "success",
        t(
          `เสร็จสิ้น! คำตอบของนิพจน์คือ ${step.resultAfter}`,
          `Done! The evaluated result is ${step.resultAfter}.`,
        ),
      );
      setStatus(
        shell,
        t(
          `เสร็จสิ้น — คำตอบ ${step.resultAfter} · วงเล็บ ${model.parenPairs} คู่`,
          `Done — answer ${step.resultAfter} · ${model.parenPairs} parenthesis pairs`,
        ),
        "success",
      );
    } else {
      clearFeedback(shell);
      setStatus(
        shell,
        t(
          `ขั้น ${stepIndex + 1}/${totalSteps} · result = ${step.resultAfter} · sign = ${formatSign(step.signAfter)} · stack ${step.stackAfter.length}`,
          `Step ${stepIndex + 1}/${totalSteps} · result = ${step.resultAfter} · sign = ${formatSign(step.signAfter)} · stack ${step.stackAfter.length}`,
        ),
      );
    }
  }

  loadPuzzle(INITIAL_EXPRESSION);
}
