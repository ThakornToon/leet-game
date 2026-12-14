import {
  MAX_RANDOM_CHOOSABLE_LIMIT,
  MAX_RANDOM_TARGET_LIMIT,
  MIN_RANDOM_CHOOSABLE_LIMIT,
  MIN_RANDOM_TARGET_LIMIT,
  buildCanIWinSteps,
  randomizeCanIWin,
} from "./can-i-win-core.js?v=476";
import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 850;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เลือกเลขให้ชนะ", "Can I Win?"),
    description: t(
      "ผู้เล่นสลับกันเลือกเลขที่ยังไม่ถูกใช้ เป้าหมายคือแตะหรือเกินผลรวมที่กำหนดก่อนคู่แข่ง",
      "Players take turns choosing unused numbers. Reach or pass the target total before your opponent.",
    ),
  });
  let maxChoosableInteger = 6;
  let desiredTotal = 13;
  let maxChoosableLimit = 7;
  let desiredTotalLimit = 25;
  let steps = [];
  let stepIndex = 0;
  let traceIndex = 0;
  let autoTimer = null;
  let summaryMode = false;

  const progress = element("p", "ciw-progress");
  const stepPanel = element("section", "ciw-step-panel");
  stepPanel.setAttribute("aria-live", "polite");
  const tracePanel = element("section", "ciw-trace-panel");
  const traceHeading = element("h3", "");
  const traceMessage = element("p", "ciw-trace-message");
  const traceStack = element("ol", "ciw-trace-stack");
  traceStack.setAttribute("aria-label", t("ลำดับการเรียก backtrack", "Backtrack call stack"));
  tracePanel.append(traceHeading, traceMessage, traceStack);
  tracePanel.hidden = true;
  const numberBoard = element("div", "ciw-number-board");
  numberBoard.setAttribute("role", "list");
  const responsePanel = element("section", "ciw-response-panel");
  const responseHeading = element("h3", "");
  const responseGrid = element("ul", "ciw-response-grid");
  responseGrid.setAttribute("role", "list");
  responsePanel.append(responseHeading, responseGrid);
  responsePanel.hidden = true;
  const metrics = element("div", "ciw-metrics");
  shell.board.append(progress, stepPanel, tracePanel, numberBoard, responsePanel, metrics);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const summaryButton = actionButton(t("สรุปคำตอบ", "Quick summary"), showSummary, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart walkthrough"), restart, "button-secondary");
  summaryButton.title = t("ข้าม backtrack ทั้งหมดแล้วดูผลสรุป", "Skip the backtrack trace and show the summary.");
  shell.actions.append(previousButton, nextButton, autoButton, summaryButton, restartButton);

  sidePanel(
    shell.sidebar,
    t("กลยุทธ์ชนะ", "Winning strategy"),
    t("คิดทีละตา", "Think one turn at a time"),
    t(
      "ลองเลขที่ยังไม่ใช้: ถ้าผลรวมถึงเป้า เราชนะทันที; ถ้ายังไม่ถึง ให้ดูว่าคู่แข่งมีทางชนะไหม ถ้ามี เราแพ้ทางเลือกนี้ ถ้าไม่มี เราชนะได้ จำผลของชุดเลขที่ใช้แล้วไว้เพื่อไม่คิดซ้ำ",
      "Try an unused number. If the sum reaches the target, win now. Otherwise ask whether the opponent can win next: if yes, this pick loses; if not, it wins. Remember each used-number set so it is not solved twice.",
    ),
  );
  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าตัวอย่างสุ่ม", "Random example settings"),
    t("ขอบเขตตัวเลขและเป้าหมาย", "Number and target limits"),
  );
  const maxField = labelledInput(
    t(
      `เลขสูงสุดที่สุ่มได้ (${MIN_RANDOM_CHOOSABLE_LIMIT}–${MAX_RANDOM_CHOOSABLE_LIMIT})`,
      `Maximum number limit (${MIN_RANDOM_CHOOSABLE_LIMIT}–${MAX_RANDOM_CHOOSABLE_LIMIT})`,
    ),
    { type: "number", value: maxChoosableLimit, min: MIN_RANDOM_CHOOSABLE_LIMIT, max: MAX_RANDOM_CHOOSABLE_LIMIT, step: 1 },
  );
  const targetField = labelledInput(
    t(
      `เป้าหมายสูงสุดที่สุ่มได้ (${MIN_RANDOM_TARGET_LIMIT}–${MAX_RANDOM_TARGET_LIMIT})`,
      `Maximum target limit (${MIN_RANDOM_TARGET_LIMIT}–${MAX_RANDOM_TARGET_LIMIT})`,
    ),
    { type: "number", value: desiredTotalLimit, min: MIN_RANDOM_TARGET_LIMIT, max: MAX_RANDOM_TARGET_LIMIT, step: 1 },
  );
  const hint = element(
    "p",
    "module-side-description setting-range",
    t(
      "สุ่มเลขสูงสุด M และเป้าหมาย โดยเป้าหมายจะมากกว่า M เพื่อให้เห็นการคิดตอบโต้",
      "Randomizes the maximum number M and target. The target stays above M so the walkthrough can show counter-moves.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มโจทย์", "Apply limits and randomize"),
    randomizeExample,
    "button-outline",
  );
  settings.append(maxField.label, targetField.label, hint, applyButton);
  maxField.input.addEventListener("input", () => maxField.input.setCustomValidity(""));
  targetField.input.addEventListener("input", () => targetField.input.setCustomValidity(""));

  function randomizeExample() {
    const nextMaxLimit = maxField.input.valueAsNumber;
    const nextTargetLimit = targetField.input.valueAsNumber;
    const validMaxLimit = Number.isInteger(nextMaxLimit) &&
      nextMaxLimit >= MIN_RANDOM_CHOOSABLE_LIMIT &&
      nextMaxLimit <= MAX_RANDOM_CHOOSABLE_LIMIT;
    const validTargetLimit = Number.isInteger(nextTargetLimit) &&
      nextTargetLimit >= MIN_RANDOM_TARGET_LIMIT &&
      nextTargetLimit <= MAX_RANDOM_TARGET_LIMIT;
    maxField.input.setCustomValidity(validMaxLimit ? "" : t(
      `ใส่เลขจำนวนเต็ม ${MIN_RANDOM_CHOOSABLE_LIMIT}–${MAX_RANDOM_CHOOSABLE_LIMIT}`,
      `Enter a whole number from ${MIN_RANDOM_CHOOSABLE_LIMIT} to ${MAX_RANDOM_CHOOSABLE_LIMIT}.`,
    ));
    targetField.input.setCustomValidity(validTargetLimit ? "" : t(
      `ใส่เป้าหมายจำนวนเต็ม ${MIN_RANDOM_TARGET_LIMIT}–${MAX_RANDOM_TARGET_LIMIT}`,
      `Enter a whole-number target from ${MIN_RANDOM_TARGET_LIMIT} to ${MAX_RANDOM_TARGET_LIMIT}.`,
    ));
    if (!maxField.input.reportValidity() || !targetField.input.reportValidity()) return;

    stopAuto();
    maxChoosableLimit = nextMaxLimit;
    desiredTotalLimit = nextTargetLimit;
    ({ maxChoosableInteger, desiredTotal } = randomizeCanIWin({
      maxChoosableLimit,
      desiredTotalLimit,
    }));
    steps = buildCanIWinSteps(maxChoosableInteger, desiredTotal);
    stepIndex = 0;
    traceIndex = 0;
    summaryMode = false;
    clearFeedback(shell);
    render();
    setStatus(shell, t(
      `สุ่มโจทย์ใหม่: เลือกเลข 1–${maxChoosableInteger} ให้ถึง ${desiredTotal}`,
      `New example: choose from 1–${maxChoosableInteger} to reach ${desiredTotal}.`,
    ));
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    traceIndex = 0;
    summaryMode = false;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่ม walkthrough เดิมใหม่", "Walkthrough restarted."));
  }

  function previousStep() {
    stopAuto();
    summaryMode = false;
    const step = steps[stepIndex];
    if (step.kind === "choice" && traceIndex > 0) {
      traceIndex -= 1;
      clearFeedback(shell);
      render();
      setStatus(shell, describeTraceEvent(step.traceEvents[traceIndex]));
      return;
    }
    if (stepIndex === 0) {
      render();
      return;
    }
    stepIndex -= 1;
    const previous = steps[stepIndex];
    traceIndex = previous.kind === "choice" ? previous.traceEvents.length - 1 : 0;
    clearFeedback(shell);
    render();
    if (previous.kind === "choice") {
      setStatus(shell, describeTraceEvent(previous.traceEvents[traceIndex]));
    }
  }

  function nextStep() {
    stopAuto();
    summaryMode = false;
    advanceStep();
  }

  function showSummary() {
    stopAuto();
    summaryMode = true;
    stepIndex = steps.length - 1;
    traceIndex = 0;
    clearFeedback(shell);
    render();
    showFinalResult();
  }

  function showChoiceSummary(number) {
    stopAuto();
    const choiceStep = steps.find((step) => step.kind === "choice" && step.number === number);
    if (!choiceStep) throw new Error(`Missing Can I Win result for starting pick ${number}`);
    stepIndex = steps.indexOf(choiceStep);
    traceIndex = choiceStep.traceEvents.length - 1;
    summaryMode = true;
    clearFeedback(shell);
    render();
    setStatus(shell, describeChoice(choiceStep), choiceStep.firstPlayerCanWin ? "success" : "");
  }

  function advanceStep() {
    const step = steps[stepIndex];
    if (step.kind === "choice" && traceIndex < step.traceEvents.length - 1) {
      traceIndex += 1;
      render();
      setStatus(shell, describeTraceEvent(step.traceEvents[traceIndex]));
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    traceIndex = 0;
    const next = steps[stepIndex];
    if (next.kind === "done") stopAuto();
    render();
    if (next.kind === "done") {
      showFinalResult();
    } else if (next.kind === "choice") {
      setStatus(shell, describeTraceEvent(next.traceEvents[0]));
    }
  }

  function showFinalResult() {
    const finalStep = steps[steps.length - 1];
    const result = finalStep.firstPlayerCanWin
      ? t(`ชนะได้ด้วยเลข ${finalStep.winningPick}`, `A winning first move is ${finalStep.winningPick}.`)
      : t("ไม่มีเลขเริ่มต้นที่บังคับให้ชนะได้", "No first move can force a win.");
    setStatus(shell, result, finalStep.firstPlayerCanWin ? "success" : "");
    if (finalStep.firstPlayerCanWin) showFeedback(shell, "success", result);
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      setStatus(shell, t("หยุดเล่นอัตโนมัติชั่วคราว", "Autoplay paused."));
      return;
    }
    if (steps[stepIndex].kind === "done") return;
    clearFeedback(shell);
    summaryMode = false;
    autoTimer = window.setInterval(advanceStep, AUTO_DELAY_MS);
    render();
    setStatus(shell, t("กำลังเล่นอัตโนมัติ…", "Autoplay is running…"));
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function describeChoice(step) {
    if (step.immediateWin) {
      return t(
        `คุณหยิบ ${step.number}: ผลรวม ${step.number} ถึงเป้าหมาย ${desiredTotal} แล้ว ชนะทันที`,
        `You pick ${step.number}: the sum reaches the target ${desiredTotal}, so you win now.`,
      );
    }
    if (step.maximumSum < desiredTotal) {
      return t(
        `ถึงเลือกเลขทั้งหมด ผลรวมสูงสุด ${step.maximumSum} ก็ยังไม่ถึง ${desiredTotal}`,
        `Even using every number, the maximum sum ${step.maximumSum} cannot reach ${desiredTotal}.`,
      );
    }
    if (step.firstPlayerCanWin) {
      return t(
        `คุณหยิบ ${step.number}: เป้าที่เหลือลดจาก ${desiredTotal} เป็น ${desiredTotal - step.number} ไม่ว่าคู่แข่งหยิบเลขไหน คุณยังมีคำตอบที่ทำให้ชนะได้`,
        `You pick ${step.number}: the remaining target drops from ${desiredTotal} to ${desiredTotal - step.number}. Whatever the opponent picks, you still have a winning reply.`,
      );
    }
    return t(
      `คุณหยิบ ${step.number}: เป้าที่เหลือลดจาก ${desiredTotal} เป็น ${desiredTotal - step.number} แต่คู่แข่งมีทางเลือก ${step.winningPick} ที่บังคับให้เขาชนะ`,
      `You pick ${step.number}: the remaining target drops from ${desiredTotal} to ${desiredTotal - step.number}, but the opponent can force a win by choosing ${step.winningPick}.`,
    );
  }

  function describeTraceEvent(event) {
    const usedNumbers = `{${(event.usedNumbers ?? event.stack.at(-1)?.usedNumbers ?? []).join(", ")}}`;
    switch (event.type) {
      case "root-choice":
        return t(
          `ลองเปิดด้วย ${event.number}: เป้าเริ่ม ${event.remainingTarget} และใช้เลข {${event.number}} แล้ว`,
          `Try opening with ${event.number}: target starts at ${event.remainingTarget}; used = {${event.number}}.`,
        );
      case "enter":
        return t(
          `เรียก backtrack(เป้าที่เหลือ ${event.stack.at(-1).remainingTarget}, used=${usedNumbers})`,
          `Call backtrack(remaining=${event.stack.at(-1).remainingTarget}, used=${usedNumbers}).`,
        );
      case "try-number":
        return t(
          `ลอง i=${event.number}: เป้าที่เหลือคือ ${event.stack.at(-1).remainingTarget}; ตรวจว่า i ≥ เป้าหรือไม่`,
          `Try i=${event.number}: remaining target is ${event.stack.at(-1).remainingTarget}; check whether i ≥ target.`,
        );
      case "reaches-target":
        return t(
          `${event.number} ≥ ${event.stack.at(-1).remainingTarget}: ถึงเป้าในตานี้ จึงชนะทันที`,
          `${event.number} ≥ ${event.stack.at(-1).remainingTarget}: reach the target and win this turn.`,
        );
      case "call-next-state":
        return t(
          `${event.number} ยังไม่ถึงเป้า จึงเรียก backtrack(${event.nextTarget}, used=${event.stack.at(-1).usedNumbers.concat(event.number).join(",")})`,
          `${event.number} is too small, so call backtrack(${event.nextTarget}, used={${event.stack.at(-1).usedNumbers.concat(event.number).join(", ")}}).`,
        );
      case "child-result":
        return event.opponentCanWin
          ? t(
            `คู่แข่งชนะได้หลังจากเลือก ${event.number} นี้ จึงลองเลขถัดไป`,
            `The opponent can win after ${event.number}, so try another number.`,
          )
          : t(
            `คู่แข่งชนะจากสถานะถัดไปไม่ได้ ดังนั้นเลือก ${event.number} แล้วเราชนะได้`,
            `The opponent cannot win from the next state, so choosing ${event.number} wins.`,
          );
      case "memo-hit":
        return t(
          `ชุดเลข ${usedNumbers} เคยคำนวณแล้ว: ${event.result.canWin ? "ชนะได้" : "ชนะไม่ได้"} นำคำตอบเดิมกลับมาใช้`,
          `Memo already contains used=${usedNumbers}: ${event.result.canWin ? "winning" : "losing"}. Reuse it.`,
        );
      case "store-result":
        return t(
          `บันทึก memo[${usedNumbers}] = ${event.result.canWin ? "ชนะ" : "แพ้"}${event.result.winningPick === null ? "" : ` (เลือก ${event.result.winningPick})`} แล้วส่งผลกลับไป`,
          `Store memo[${usedNumbers}] = ${event.result.canWin ? "win" : "lose"}${event.result.winningPick === null ? "" : ` (pick ${event.result.winningPick})`}, then return.`,
        );
      case "already-lost":
        return t("เป้าถูกถึงไปแล้วในตาก่อนหน้า: ผู้เล่นตานี้ชนะไม่ได้", "The previous move already reached the target; this player cannot win.");
      case "root-immediate-win":
        return t(`เลือก ${event.number} แล้วถึงเป้า ${desiredTotal} ทันที`, `Choosing ${event.number} reaches ${desiredTotal} immediately.`);
      case "target-unreachable":
        return t(
          `ผลรวมสูงสุด ${event.maximumSum} น้อยกว่าเป้า ${event.remainingTarget}: หยุดค้นหาและตอบว่าแพ้`,
          `Maximum sum ${event.maximumSum} is below target ${event.remainingTarget}: stop searching and return lose.`,
        );
      case "root-result":
        return event.firstPlayerCanWin
          ? t(`เริ่มด้วย ${event.number} แล้วเราบังคับชนะได้`, `Starting with ${event.number} lets us force a win.`)
          : t(`เริ่มด้วย ${event.number} แล้วคู่แข่งบังคับชนะได้`, `Starting with ${event.number} lets the opponent force a win.`);
      default:
        throw new Error(`Unknown Can I Win trace event: ${event.type}`);
    }
  }

  function describeFrame(frame) {
    const used = `{${frame.usedNumbers.join(", ")}}`;
    const actions = {
      enter: t("เริ่มตรวจทางเลือก", "checking available numbers"),
      "try-number": t(`กำลังลอง ${frame.currentNumber}`, `trying ${frame.currentNumber}`),
      "reaches-target": t(`${frame.currentNumber} ถึงเป้าทันที`, `${frame.currentNumber} reaches target`),
      "call-next-state": t(`รอผลจากเป้า ${frame.nextTarget}`, `waiting for target ${frame.nextTarget}`),
      "opponent-can-win": t("คู่แข่งชนะได้; ลองเลขถัดไป", "opponent wins; try the next number"),
      "opponent-cannot-win": t(`${frame.currentNumber} ทำให้เราชนะ`, `${frame.currentNumber} guarantees a win`),
      "store-result": t(`บันทึกผล ${frame.result ? "ชนะ" : "แพ้"}`, `memoize ${frame.result ? "win" : "lose"}`),
      "memo-hit": t(`ใช้ผลจำเดิม ${frame.result ? "ชนะ" : "แพ้"}`, `reuse memo: ${frame.result ? "win" : "lose"}`),
      "already-lost": t("เป้าถึงแล้วในตาก่อน", "target reached on the previous turn"),
    };
    const action = actions[frame.action];
    if (!action) throw new Error(`Unknown Can I Win frame action: ${frame.action}`);
    return `backtrack(${frame.remainingTarget}, used=${used}) · ${action}`;
  }

  function renderStep(step) {
    if (step.kind === "intro") {
      progress.textContent = t(
        `เลข 1–${maxChoosableInteger} · เป้าหมาย ${desiredTotal}`,
        `Numbers 1–${maxChoosableInteger} · target ${desiredTotal}`,
      );
      const ruleSteps = element("ol", "ciw-rule-list");
      ruleSteps.append(
        element("li", "", t(
          "ลองเลข i ที่ยังไม่ใช้จากน้อยไปมาก",
          "Try each unused number i from smallest to largest.",
        )),
        element("li", "", t(
          "ถ้า i ≥ เป้าที่เหลือ: ชนะทันที",
          "If i ≥ the remaining target, win immediately.",
        )),
        element("li", "", t(
          "ถ้ายังไม่ถึง: คิดตาถัดไปด้วยเป้าใหม่ = เป้าเดิม − i และบันทึก i ว่าใช้แล้ว",
          "If not, check the next turn with a new target = old target − i, and mark i as used.",
        )),
        element("li", "", t(
          "ถ้าคู่แข่งชนะจากสถานะใหม่ไม่ได้: เลข i นี้เป็นทางชนะ; จำคำตอบตามชุดเลขที่ใช้แล้ว",
          "If the opponent cannot win from that state, i is a winning move. Memoize the answer for this used-number set.",
        )),
      );
      stepPanel.replaceChildren(
        element("h3", "", t("วิธีคิดของเกมนี้", "How to reason about this game")),
        element("p", "", t(
          `เลขรวมทั้งหมดคือ ${step.maximumSum}. ที่แต่ละตาใช้เป้าหมายที่เหลือแทนผลรวมที่สะสม`,
          `All numbers sum to ${step.maximumSum}. At each turn, track the remaining target instead of the running sum.`,
        )),
        ruleSteps,
      );
      tracePanel.hidden = true;
      traceStack.replaceChildren();
      responsePanel.hidden = true;
      responseGrid.replaceChildren();
      return;
    }
    if (step.kind === "done") {
      progress.textContent = t("ตรวจครบทุกเลขเริ่มต้นแล้ว", "All starting picks checked");
      stepPanel.replaceChildren(
        element("h3", "", step.firstPlayerCanWin
          ? t("มีทางบังคับชนะ", "A winning strategy exists")
          : t("บังคับชนะไม่ได้", "A forced win is impossible")),
        element("p", "", step.firstPlayerCanWin
          ? t(
            `เริ่มด้วย ${step.winningPick}: ทำให้คู่แข่งอยู่ในสถานะที่แพ้ทุกทางเลือก`,
            `Start with ${step.winningPick}; it leaves the opponent in a losing state.`,
          )
          : t(
            step.maximumSum < desiredTotal
              ? `ผลรวมสูงสุด ${step.maximumSum} ยังไม่ถึง ${desiredTotal}`
              : "ทุกเลขเริ่มต้นเปิดโอกาสให้คู่แข่งบังคับชนะ",
            step.maximumSum < desiredTotal
              ? `The maximum sum ${step.maximumSum} cannot reach ${desiredTotal}.`
              : "Every starting pick gives the opponent a way to force a win.",
          )),
      );
      tracePanel.hidden = true;
      traceStack.replaceChildren();
      responsePanel.hidden = true;
      responseGrid.replaceChildren();
      return;
    }

    const traceEvent = step.traceEvents[traceIndex];
    const traceComplete = traceEvent.type === "root-result";
    progress.textContent = traceComplete
      ? t(
        `ตรวจเลขเริ่มต้น ${step.number} เสร็จแล้ว · backtrack ${traceIndex + 1}/${step.traceEvents.length}`,
        `Finished testing start ${step.number} · backtrack ${traceIndex + 1}/${step.traceEvents.length}`,
      )
      : t(
        `ทดสอบเลขเริ่มต้น ${step.number} · backtrack ${traceIndex + 1}/${step.traceEvents.length}`,
        `Testing starting pick ${step.number} · backtrack ${traceIndex + 1}/${step.traceEvents.length}`,
      );
    stepPanel.replaceChildren(
      element("h3", "", traceComplete
        ? t(`ผลของการเริ่มด้วย ${step.number}`, `Result for starting with ${step.number}`)
        : t(`กำลังลองเริ่มด้วย ${step.number}`, `Testing a start with ${step.number}`)),
      element("p", "", traceComplete
        ? describeChoice(step)
        : describeTraceEvent(traceEvent)),
    );
    tracePanel.hidden = traceComplete;
    traceHeading.textContent = t(
      `ขั้น backtrack ${traceIndex + 1} จาก ${step.traceEvents.length}`,
      `Backtrack step ${traceIndex + 1} of ${step.traceEvents.length}`,
    );
    traceMessage.textContent = describeTraceEvent(traceEvent);
    traceStack.replaceChildren(...traceEvent.stack.map((frame, index) => {
      const item = element("li", `ciw-trace-frame${index === traceEvent.stack.length - 1 ? " is-active" : ""}`);
      item.append(element("code", "", describeFrame(frame)));
      return item;
    }));

    const showOpponentReplies = traceComplete && step.opponentReplies.length > 0;
    responsePanel.hidden = !showOpponentReplies;
    responseHeading.textContent = step.firstPlayerCanWin
      ? t(
        "ตรวจทุกเลขที่คู่แข่งอาจหยิบ — คุณยังมีทางบังคับชนะ:",
        "Check every opponent pick — you still have a way to force a win:",
      )
      : t(
        `ตรวจทุกเลขที่คู่แข่งอาจหยิบ — ช่องที่มีเครื่องหมายเตือนคือทางชนะของเขา:`,
        "Check every opponent pick — warning cards show a winning move for them:",
      );
    responseGrid.replaceChildren(...step.opponentReplies.map((reply) => {
      const isOpponentWinning = reply.outcome !== "you-can-force-win";
      const item = element("li", `ciw-response${isOpponentWinning ? " is-opponent-winning" : " is-you-winning"}`);
      const sequence = element("div", "ciw-response-sequence");
      let outcome;
      sequence.append(responseMove(
        t("คู่แข่งหยิบ", "Opponent picks"),
        reply.opponentPick,
        reply.totalAfterOpponent,
        reply.targetRemaining,
        "is-opponent",
      ));
      if (reply.outcome === "opponent-wins-now") {
        outcome = t("ถึงเป้าทันที: คู่แข่งชนะ", "Target reached: opponent wins");
      } else if (reply.outcome === "you-can-force-win") {
        sequence.append(
          responseArrow(),
          responseMove(
            t("คุณตอบ", "You reply"),
            reply.yourPick,
            reply.totalAfterYourPick,
            reply.targetRemainingAfterYourPick,
            "is-you",
          ),
        );
        outcome = reply.yourMoveReachesTarget
            ? t("ถึงเป้า: คุณชนะ", "Target reached: you win")
            : reply.opponentCanWinAfterYourPick
              ? t("คู่แข่งยังบังคับชนะได้", "Opponent can still force a win")
              : t("คู่แข่งบังคับชนะไม่ได้", "Opponent cannot force a win");
      } else {
        sequence.append(
          responseArrow(),
          responseMove(
              t("ตัวอย่างที่คุณเลือก", "Example you choose"),
            reply.yourPick,
            reply.totalAfterYourPick,
            reply.targetRemainingAfterYourPick,
            "is-you",
          ),
          responseArrow(),
          responseMove(
            t("คู่แข่งสวน", "Opponent counters"),
            reply.opponentWinningPick,
            reply.totalAfterCounter,
            reply.targetRemainingAfterCounter,
            "is-opponent",
          ),
        );
        outcome = reply.opponentCanForceWinAfterCounter
          ? t("คู่แข่งบังคับชนะได้", "Opponent can force a win")
          : t("ตรวจแล้วว่ายังไม่ชนะ", "This line does not force a win");
      }
      item.append(sequence, responseOutcome(outcome));
      return item;
    }));
    return traceComplete;
  }

  function responseMove(label, number, total, remaining, kind) {
    const move = element("div", `ciw-response-move ${kind}`);
    move.append(
      element("span", "ciw-response-label", label),
      element("strong", "", String(number)),
      element("span", "ciw-response-total", t(
        `รวม ${total} · ขาด ${remaining}`,
        `sum ${total} · need ${remaining}`,
      )),
    );
    return move;
  }

  function responseArrow() {
    const arrow = element("span", "ciw-response-arrow", "→");
    arrow.setAttribute("aria-hidden", "true");
    return arrow;
  }

  function responseOutcome(text) {
    return element("span", "ciw-response-outcome", text);
  }

  function renderNumberBoard(step, traceComplete) {
    const isSummary = step.kind === "done" || summaryMode;
    const choices = isSummary
      ? steps[steps.length - 1].testedChoices
      : step.kind === "choice"
        ? traceComplete ? step.allTestedChoices : step.testedChoices
        : step.testedChoices;
    const outcomes = new Map(choices.map((choice) => [choice.number, choice]));
    numberBoard.setAttribute("role", isSummary ? "group" : "list");
    numberBoard.setAttribute("aria-label", t(
      `เลขที่เลือกได้จาก 1 ถึง ${maxChoosableInteger}`,
      `Available numbers from 1 to ${maxChoosableInteger}`,
    ));
    numberBoard.replaceChildren(...Array.from(
      { length: maxChoosableInteger },
      (_, index) => index + 1,
    ).map((number) => {
      const outcome = outcomes.get(number);
      const isCurrent = step.kind === "choice" && step.number === number;
      const isChecking = isCurrent && !traceComplete;
      const card = element(
        isSummary ? "button" : "div",
        `ciw-number-card${isSummary ? " is-actionable" : ""}${isCurrent ? " is-current" : ""}${outcome ? outcome.canWin ? " is-winning" : " is-losing" : ""}`,
      );
      if (isSummary) {
        card.setAttribute("type", "button");
        card.addEventListener("click", () => showChoiceSummary(number));
      } else {
        card.setAttribute("role", "listitem");
      }
      const outcomeLabel = outcome
        ? outcome.canWin ? t("เปิดนี้ชนะได้", "Can force a win") : t("คู่แข่งบังคับชนะ", "Opponent can force a win")
        : isChecking
          ? t("กำลังตรวจ", "Checking")
          : t("ยังไม่ตรวจ", "Not checked");
      card.setAttribute("aria-label", t(
        `เลข ${number}: ${outcomeLabel}${isChecking ? ", กำลังตรวจ" : ""}${isSummary ? ", กดเพื่อดูผลหลัง backtrack" : ""}`,
        `Number ${number}: ${outcomeLabel}${isChecking ? ", currently testing" : ""}${isSummary ? ", view final backtrack result" : ""}`,
      ));
      card.append(
        element("strong", "", String(number)),
        element("span", "ciw-number-status", outcomeLabel),
      );
      return card;
    }));
  }

  function renderMetrics(step, traceEvent, traceComplete) {
    const checkedChoices = step.testedChoices.length +
      (step.kind === "choice" && traceComplete ? 1 : 0);
    const values = [
      [t("ผลรวมสูงสุด", "Maximum sum"), step.maximumSum],
      [t("เลขเริ่มต้นที่ตรวจแล้ว", "Starting picks checked"), checkedChoices],
      [t("ชุดเลขที่จำไว้", "Remembered number sets"), traceEvent?.memoizedStateCount ?? step.memoizedStateCount],
    ];
    metrics.replaceChildren(...values.map(([label, value]) => {
      const item = element("div", "ciw-metric");
      item.append(element("span", "", label), element("strong", "", String(value)));
      return item;
    }));
  }

  function render() {
    const step = steps[stepIndex];
    const traceComplete = renderStep(step) === true;
    const traceEvent = step.kind === "choice" ? step.traceEvents[traceIndex] : null;
    renderNumberBoard(step, traceComplete);
    renderMetrics(step, traceEvent, traceComplete);
    previousButton.disabled = stepIndex === 0 && traceIndex === 0;
    nextButton.disabled = step.kind !== "choice" && stepIndex === steps.length - 1;
    previousButton.textContent = step.kind === "choice" && traceIndex > 0
      ? t("ย้อน backtrack", "Previous backtrack step")
      : t("ขั้นก่อนหน้า", "Previous step");
    autoButton.disabled = step.kind === "done";
    autoButton.textContent = autoTimer === null
      ? t("เล่นอัตโนมัติ", "Auto play")
      : t("หยุดเล่นอัตโนมัติ", "Stop autoplay");
    summaryButton.disabled = step.kind === "done";
    summaryButton.textContent = step.kind === "done"
      ? t("สรุปแล้ว", "Summary shown")
      : summaryMode
        ? t("กลับภาพรวม", "Back to summary")
      : t("สรุปคำตอบ", "Quick summary");
    summaryButton.title = summaryMode
      ? t("กลับไปดูผลสรุปของทุกเลข", "Return to the full result summary")
      : t("ข้าม backtrack ทั้งหมดแล้วดูผลสรุป", "Skip the backtrack trace and show the summary.");
    nextButton.textContent = step.kind === "intro"
      ? t("เริ่ม backtrack", "Start backtracking")
      : step.kind === "done"
        ? t("ตรวจครบแล้ว", "Complete")
        : traceIndex < step.traceEvents.length - 1
          ? t("ขั้น backtrack ถัดไป", "Next backtrack step")
          : stepIndex === steps.length - 2
            ? t("ดูผลสรุป", "See overall result")
            : t("ตรวจเลขเริ่มต้นถัดไป", "Check next starting number");
  }

  randomizeExample();
}
