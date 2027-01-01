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
  isOperator,
} from "./evaluate-rpn-core.js";

const INITIAL_TOKENS = SAMPLE_PRESETS[0].tokens;
const AUTO_DELAY_MS = 1400;
const MIN_MAX_TOKENS = 3;
const MAX_MAX_TOKENS = 21;
const DEFAULT_MAX_TOKENS = 13;

function formatStack(stack) {
  if (stack.length === 0) return t("ว่าง", "empty");
  return `[${stack.join(", ")}]`;
}

function formatQuotient(value) {
  if (!Number.isFinite(value)) return String(value);
  return Number.isInteger(value) ? String(value) : value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

function statChip(label, value) {
  const chip = element("div", "rpn-stat");
  chip.append(element("span", "", label), element("strong", "", String(value)));
  return chip;
}

function legendItem(className, label) {
  const item = element("span", "rpn-legend-item");
  item.append(element("span", `rpn-legend-swatch ${className}`), document.createTextNode(label));
  return item;
}

function opSymbolDisplay(op) {
  if (op === "*") return "×";
  if (op === "/") return "÷";
  return op;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ประเมินนิพจน์ Reverse Polish Notation", "Evaluate Reverse Polish Notation"),
    description: t(
      "อ่าน token จากซ้ายไปขวา: ถ้าเป็นตัวเลขให้ push ลง stack ถ้าเป็นเครื่องหมาย (+, -, *, /) ให้ pop ตัวบนสุดสองตัวมาคำนวณ (ตัวล่างเป็นตัวตั้ง, ตัวบนเป็นตัวกระทำ) แล้ว push ผลลัพธ์กลับ",
      "Read tokens left to right: push numbers onto the stack. For an operator (+, -, *, /), pop the top two values (second popped as left, top as right), compute, and push the result back.",
    ),
  });
  shell.main.classList.add("rpn-game");

  let tokens = [...INITIAL_TOKENS];
  let model = null;
  let stepIndex = 0;
  let maxTokens = DEFAULT_MAX_TOKENS;
  let autoTimer = null;

  // --- Board DOM ---
  const tokenPanel = element("section", "rpn-panel");
  const tokenHead = element("div", "rpn-panel-head");
  const tokenTitle = element("h3", "", t("ลำดับ Token (RPN)", "Token Sequence (RPN)"));
  const tokenLegend = element("div", "rpn-legend");
  tokenLegend.append(
    legendItem("is-operand", t("ตัวเลข", "Operand")),
    legendItem("is-operator", t("เครื่องหมาย", "Operator")),
    legendItem("is-current", t("กำลังอ่าน", "Current")),
  );
  tokenHead.append(tokenTitle, tokenLegend);

  const tokenScroll = element("div", "rpn-token-scroll");
  const tokenList = element("div", "rpn-tokens");
  tokenList.setAttribute("role", "list");
  tokenList.setAttribute("aria-label", t("รายการ token ของนิพจน์ RPN", "RPN expression tokens"));
  tokenScroll.append(tokenList);
  const tokenStats = element("div", "rpn-stats");
  tokenPanel.append(tokenHead, tokenScroll, tokenStats);

  // Split workspace: Stack + Current step explanation
  const workspace = element("div", "rpn-workspace");

  const stackPanel = element("section", "rpn-panel");
  const stackHead = element("div", "rpn-panel-head");
  stackHead.append(
    element("h3", "", t("สแตกค่าปัจจุบัน (LIFO)", "Value Stack (LIFO)")),
  );
  const stackMeta = element("span", "rpn-panel-meta");
  stackHead.append(stackMeta);
  const stackShell = element("div", "rpn-stack-shell");
  stackShell.setAttribute("role", "list");
  stackShell.setAttribute("aria-label", t("ค่าภายใน stack", "Values on the stack"));
  stackPanel.append(stackHead, stackShell);

  const explainPanel = element("section", "rpn-panel rpn-explain-card");
  const explainHead = element("div", "rpn-panel-head");
  explainHead.append(element("h3", "", t("รายละเอียดขั้นตอนนี้", "Step Breakdown")));
  const stepKicker = element("span", "rpn-step-kicker");
  explainHead.append(stepKicker);

  const stepText = element("p", "rpn-step-text");
  const opPreview = element("div", "rpn-op-preview");
  opPreview.hidden = true;
  const stepMath = element("p", "rpn-step-math");
  const answerBanner = element("div", "rpn-answer-banner");
  answerBanner.hidden = true;
  answerBanner.append(
    element("span", "", t("คำตอบสุดท้าย", "Final answer")),
    element("strong", "", ""),
  );

  explainPanel.append(explainHead, stepText, opPreview, stepMath, answerBanner);
  workspace.append(stackPanel, explainPanel);

  // Step log
  const logPanel = element("section", "rpn-panel");
  const logHead = element("div", "rpn-panel-head");
  logHead.append(
    element("h3", "", t("ประวัติขั้นตอน (คลิกเพื่อกระโดดไปขั้นนั้น)", "Step History (click to jump)")),
  );
  const logMeta = element("span", "rpn-panel-meta");
  logHead.append(logMeta);
  const logList = element("div", "rpn-log-list");
  logPanel.append(logHead, logList);

  shell.board.append(tokenPanel, workspace, logPanel);

  // --- Standard shell.actions (no inputs inside shell.actions) ---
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
    t("ลำดับการ Pop และหารจำนวนเต็ม", "Pop Order & Truncation"),
    t(
      "• พบตัวเลข → push ลงบนสุดของ stack\n• พบเครื่องหมาย → pop b (ตัวบนสุด) แล้ว pop a (ตัวถัดไป)\n• คำนวณ a op b (เช่น a - b หรือ a / b) แล้ว push กลับ\n• การหารจำนวนเต็มปัดเศษเข้าหาศูนย์เสมอ (เช่น 13 ÷ 5 = 2, -3 ÷ 2 = -1)",
      "• Number → push onto the top of the stack\n• Operator → pop b (top), then pop a (second from top)\n• Compute a op b (order matters for - and /) and push back\n• Integer division always truncates toward zero (e.g. 13 ÷ 5 = 2, -3 ÷ 2 = -1)",
    ),
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวน token สูงสุด", "Max token count"),
    min: MIN_MAX_TOKENS,
    max: MAX_MAX_TOKENS,
    initial: maxTokens,
    onApply(value) {
      maxTokens = value;
      randomize();
    },
  });

  const presetPanel = sidePanel(
    shell.sidebar,
    t("ชุดตัวอย่าง", "Sample Presets"),
    t("ลองตัวอย่างมาตรฐาน", "Try classic examples"),
    t(
      "เลือกนิพจน์ตัวอย่างจาก LeetCode #150 เพื่อดูการทำงานของ stack",
      "Load a classic LeetCode #150 expression to trace the stack.",
    ),
  );
  const presetGroup = element("div", "rpn-presets");
  for (const preset of SAMPLE_PRESETS) {
    const button = actionButton(
      t(preset.labelTh, preset.labelEn),
      () => loadPuzzle(preset.tokens),
      "button-outline rpn-preset-button",
    );
    presetGroup.append(button);
  }
  presetPanel.append(presetGroup);

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("วิธีใช้ Stack", "Stack Evaluation"),
    t("อ่านแต่ละ token และ push/pop ไม่เกินหนึ่งรอบ", "Each token is processed once in linear time."),
    [
      [t("เวลา", "Time"), "O(n)", t("วนอ่าน token ครบ n ตัวเพียงรอบเดียว", "Single left-to-right pass over n tokens")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("เก็บค่ากลางไว้ใน stack ชั่วคราว", "Stores pending operands on the stack")],
    ],
  );

  // --- Controls ---
  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function loadPuzzle(nextTokens) {
    stopAuto();
    tokens = [...nextTokens];
    model = buildSteps(tokens);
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
    loadPuzzle(createRandomPuzzle(maxTokens));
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

  // --- Copy Helpers ---
  function describeStep(step) {
    if (step.type === "start") {
      return t(
        `เริ่มต้นด้วยนิพจน์ ${tokens.length} token และ stack ว่าง กด "ขั้นถัดไป" เพื่ออ่าน token แรก`,
        `Start with ${tokens.length} tokens and an empty stack. Click "Next step" to read the first token.`,
      );
    }
    if (step.type === "push") {
      return t(
        `อ่าน "${step.token}" (ตำแหน่ง #${step.index + 1}) ซึ่งเป็นตัวเลข จึง push ค่า ${step.value} ลงบนสุดของ stack`,
        `Read "${step.token}" (position #${step.index + 1}). It is a number, so push ${step.value} onto the top of the stack.`,
      );
    }
    if (step.type === "op") {
      const sym = opSymbolDisplay(step.operator);
      const base = t(
        `อ่านเครื่องหมาย "${step.token}" (ตำแหน่ง #${step.index + 1}): pop ตัวบนสุด b = ${step.right} และตัวถัดไป a = ${step.left} มาคำนวณ ${step.left} ${sym} ${step.right} = ${step.result} แล้ว push กลับเข้า stack`,
        `Read operator "${step.token}" (position #${step.index + 1}): pop top b = ${step.right} and next a = ${step.left}, compute ${step.left} ${sym} ${step.right} = ${step.result}, then push it back.`,
      );
      if (step.truncated) {
        return `${base} ${t(
          `(หารจริงได้ ${formatQuotient(step.exactQuotient)} ปัดเข้าหาศูนย์เป็น ${step.result})`,
          `(exact ${formatQuotient(step.exactQuotient)}, truncated toward zero to ${step.result})`,
        )}`;
      }
      return base;
    }
    return t(
      `อ่านครบทุก token แล้ว ค่าเดียวที่เหลือใน stack คือคำตอบสุดท้าย: ${step.result}`,
      `All tokens processed. The single value left on the stack is the final answer: ${step.result}.`,
    );
  }

  function describeMath(step) {
    if (step.type === "start") {
      return t(
        `tokens = [${tokens.join(", ")}]\nstack = []`,
        `tokens = [${tokens.join(", ")}]\nstack = []`,
      );
    }
    if (step.type === "push") {
      return `stack: ${formatStack(step.stackBefore)} → push(${step.value}) → ${formatStack(step.stackAfter)}`;
    }
    if (step.type === "op") {
      const sym = opSymbolDisplay(step.operator);
      const lines = [
        `pop b = ${step.right}, pop a = ${step.left}`,
        step.truncated
          ? `a ${sym} b = ${step.left} ${sym} ${step.right} = ${formatQuotient(step.exactQuotient)} → trunc → ${step.result}`
          : `a ${sym} b = ${step.left} ${sym} ${step.right} = ${step.result}`,
        `stack: ${formatStack(step.stackBefore)} → ${formatStack(step.stackAfter)}`,
      ];
      return lines.join("\n");
    }
    return t(
      `ผลลัพธ์สุดท้าย: stack[0] = ${step.result}\nจำนวน token ทั้งหมด: ${tokens.length} (${model.operandCount} ตัวเลข, ${model.operatorCount} เครื่องหมาย)`,
      `Final result: stack[0] = ${step.result}\nTotal tokens: ${tokens.length} (${model.operandCount} operands, ${model.operatorCount} operators)`,
    );
  }

  function logTokenText(step) {
    if (step.type === "start") return t("เริ่ม", "Start");
    if (step.type === "done") return t("สรุป", "Done");
    return step.token;
  }

  function logActionText(step) {
    if (step.type === "start") {
      return t("เริ่มต้นด้วย stack ว่าง", "Initialize with empty stack");
    }
    if (step.type === "push") {
      return t(`push ${step.value} → stack ${formatStack(step.stackAfter)}`, `push ${step.value} → stack ${formatStack(step.stackAfter)}`);
    }
    if (step.type === "op") {
      const sym = opSymbolDisplay(step.operator);
      return t(
        `${step.left} ${sym} ${step.right} = ${step.result} → stack ${formatStack(step.stackAfter)}`,
        `${step.left} ${sym} ${step.right} = ${step.result} → stack ${formatStack(step.stackAfter)}`,
      );
    }
    return t(`คำตอบสุดท้าย = ${step.result}`, `Final answer = ${step.result}`);
  }

  // --- Render ---
  function render() {
    const step = model.steps[stepIndex];
    const isDone = step.type === "done";
    const totalSteps = model.steps.length;

    // 1. Token ribbon
    tokenList.replaceChildren(
      ...tokens.map((tok, index) => {
        const op = isOperator(tok);
        const item = element("div", `rpn-token ${op ? "is-operator" : "is-operand"}`);
        item.setAttribute("role", "listitem");

        const isCurrent = step.index === index;
        const isProcessed = index < step.processed && !isCurrent;
        if (isCurrent) {
          item.classList.add("is-current");
          item.setAttribute("aria-current", "step");
        } else if (isProcessed || isDone) {
          item.classList.add("is-processed");
        }

        const chip = element("span", "rpn-token-chip", op ? opSymbolDisplay(tok) : tok);
        const idxLabel = element("span", "rpn-token-index", `#${index + 1}`);
        item.append(chip, idxLabel);

        const roleLabel = op ? t("เครื่องหมาย", "operator") : t("ตัวเลข", "number");
        item.setAttribute("aria-label", t(`ตำแหน่ง ${index + 1}: ${roleLabel} ${tok}`, `Position ${index + 1}: ${roleLabel} ${tok}`));
        return item;
      }),
    );

    tokenStats.replaceChildren(
      statChip(t("อ่านแล้ว", "Read"), `${step.processed}/${tokens.length}`),
      statChip(t("คงเหลือ", "Remaining"), tokens.length - step.processed),
      statChip(t("ตัวเลข", "Operands"), model.operandCount),
      statChip(t("เครื่องหมาย", "Operators"), model.operatorCount),
    );

    // 2. Stack visualization
    stackMeta.textContent = t(
      `${step.stackAfter.length} ค่า`,
      `${step.stackAfter.length} item${step.stackAfter.length === 1 ? "" : "s"}`,
    );
    if (step.stackAfter.length === 0) {
      stackShell.replaceChildren(
        element("span", "rpn-stack-empty", t("stack ว่าง", "Stack is empty")),
      );
    } else {
      stackShell.replaceChildren(
        ...step.stackAfter.map((val, idx) => {
          const isTop = idx === step.stackAfter.length - 1;
          const row = element("div", "rpn-stack-item");
          row.setAttribute("role", "listitem");
          if (isTop) {
            row.classList.add("is-top");
            if (step.type === "push") row.classList.add("is-pushed");
            if (step.type === "op" || isDone) row.classList.add("is-result");
          }

          let badgeText = `#${idx + 1}`;
          if (isTop) {
            if (step.type === "push") badgeText = t("TOP · เพิ่ง push", "TOP · pushed");
            else if (step.type === "op") badgeText = t("TOP · ผลลัพธ์", "TOP · result");
            else if (isDone) badgeText = t("คำตอบ", "Answer");
            else badgeText = "TOP";
          }

          row.append(
            element("span", "rpn-stack-value", String(val)),
            element("span", "rpn-stack-badge", badgeText),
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

    if (step.type === "op") {
      opPreview.hidden = false;
      opPreview.replaceChildren(
        element("span", "rpn-op-pill", String(step.left)),
        element("span", "rpn-op-pill is-operator", opSymbolDisplay(step.operator)),
        element("span", "rpn-op-pill", String(step.right)),
        element("span", "rpn-op-symbol", "="),
        element("span", "rpn-op-pill is-result", String(step.result)),
      );
    } else {
      opPreview.hidden = true;
      opPreview.replaceChildren();
    }

    if (isDone) {
      answerBanner.hidden = false;
      answerBanner.querySelector("strong").textContent = String(step.result);
    } else {
      answerBanner.hidden = true;
    }

    // 4. Step log
    logMeta.textContent = t(`${totalSteps} ขั้น`, `${totalSteps} steps`);
    logList.replaceChildren(
      ...model.steps.map((item, idx) => {
        const button = element("button", "rpn-log-item");
        button.type = "button";
        if (idx < stepIndex) button.classList.add("is-past");
        if (idx === stepIndex) button.classList.add("is-current");
        if (item.type === "op") button.classList.add("is-op");
        if (item.type === "done") button.classList.add("is-done");
        button.append(
          element("span", "rpn-log-number", `#${idx + 1}`),
          element("span", "rpn-log-token", logTokenText(item)),
          element("span", "rpn-log-action", logActionText(item)),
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

    // 5. Action buttons state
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
          `เสร็จสิ้น! ผลลัพธ์ของนิพจน์ RPN คือ ${step.result}`,
          `Done! The evaluated RPN result is ${step.result}.`,
        ),
      );
      setStatus(
        shell,
        t(
          `เสร็จสิ้น — อ่านครบ ${tokens.length} token · คำตอบ ${step.result}`,
          `Done — read all ${tokens.length} tokens · answer ${step.result}`,
        ),
        "success",
      );
    } else {
      clearFeedback(shell);
      setStatus(
        shell,
        t(
          `ขั้น ${stepIndex + 1}/${totalSteps} · อ่าน ${step.processed}/${tokens.length} token · stack มี ${step.stackAfter.length} ค่า`,
          `Step ${stepIndex + 1}/${totalSteps} · read ${step.processed}/${tokens.length} tokens · stack size ${step.stackAfter.length}`,
        ),
      );
    }
  }

  loadPuzzle(INITIAL_TOKENS);
}
