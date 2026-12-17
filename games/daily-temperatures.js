import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  sidePanel,
  showFeedback,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("อุณหภูมิรายวัน", "Daily Temperatures"),
    description: t(
      "หาจำนวนวันที่ต้องรอจนถึงวันที่อุ่นขึ้นถัดไป โดยใช้ monotonic stack เก็บวันที่ยังไม่พบคำตอบ",
      "Find how many days until the next warmer day with a monotonic stack of days still waiting for an answer.",
    ),
  });

  let maxDays = 30;
  let temperatures = [];
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const progress = element("p", "ip-progress");
  const explanation = element("section", "ip-step-panel");
  explanation.setAttribute("aria-live", "polite");
  const days = element("div", "cell-grid");
  days.style.gridTemplateColumns = "repeat(4, minmax(0, 1fr))";
  days.setAttribute("role", "img");
  days.setAttribute("aria-label", t("อุณหภูมิและผลการรอในแต่ละวัน", "Temperatures and wait results by day"));
  const answerLabel = element("div", "dt-readout");
  const stackLabel = element("div", "dt-readout");
  shell.board.append(progress, explanation, days, answerLabel, stackLabel);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("Monotonic stack", "Monotonic stack"),
    t("จากล่างขึ้นบน อุณหภูมิจะลดลง", "Temperatures decrease from bottom to top"),
    t(
      "ไล่ดูวันจากซ้ายไปขวา เก็บดัชนีวันไว้ในสแตก เมื่อเจอวันที่อุ่นกว่า ให้ pop วันที่เย็นกว่าทั้งหมดและบันทึกระยะห่าง ค่าบนสแตกจึงยังรอวันที่อุ่นกว่าอยู่",
      "Scan left to right, storing day indices. When a warmer day arrives, pop every cooler day and record the distance. Indices left on the stack are still waiting for a warmer day.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนวันสูงสุด", "Maximum number of days"),
    min: 7,
    max: 100,
    initial: maxDays,
    onApply: (value) => { maxDays = value; newRound(); },
  });

  function buildSteps() {
    const answer = Array(temperatures.length).fill(0);
    const stack = [];
    const result = [{ kind: "intro", current: null, stack: [], answer: [...answer], popped: [] }];
    temperatures.forEach((temperature, day) => {
      const popped = [];
      while (stack.length && temperatures[stack.at(-1)] < temperature) {
        const previousDay = stack.pop();
        answer[previousDay] = day - previousDay;
        popped.push(previousDay);
        result.push({ kind: "pop", current: day, stack: [...stack], answer: [...answer], popped: [...popped], resolvedDay: previousDay });
      }
      stack.push(day);
      result.push({ kind: "push", current: day, stack: [...stack], answer: [...answer], popped: [...popped] });
    });
    result.push({ kind: "done", current: null, stack: [...stack], answer: [...answer], popped: [] });
    return result;
  }

  function render() {
    const step = steps[stepIndex];
    days.replaceChildren(...temperatures.map((temperature, day) => {
      const tile = element("div", `dt-day-card${day === step.current ? " is-current" : ""}`);
      tile.append(
        element("span", "dt-day-number", t(`วันที่ ${day + 1}`, `Day ${day + 1}`)),
        element("strong", "dt-temperature", `${temperature}°`),
        element("span", "dt-wait", step.answer[day] === 0 ? "—" : t(`รอ ${step.answer[day]} วัน`, `wait ${step.answer[day]}d`)),
      );
      tile.setAttribute("aria-hidden", "true");
      return tile;
    }));
    progress.textContent = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    if (step.kind === "intro") {
      explanation.replaceChildren(
        element("h3", "", t("เริ่มไล่จากวันแรก", "Start with day 1")),
        element("p", "", t("คำตอบเริ่มต้นทุกวันเป็น 0 และสแตกยังว่างเปล่า เลือกวันปัจจุบันแล้วเปรียบเทียบกับวันที่รออยู่บนสุดของสแตก", "Every answer starts at 0 and the stack is empty. For each current day, compare its temperature with the waiting day at the top of the stack.")),
      );
    } else if (step.kind === "done") {
      explanation.replaceChildren(
        element("h3", "", t("คำนวณครบทุกวันแล้ว", "All days processed")),
        element("p", "", t("วันที่ยังอยู่ในสแตกไม่มีวันที่อุ่นกว่าถัดไป คำตอบของวันเหล่านั้นจึงเป็น 0", "Days left on the stack have no later warmer day, so their answers stay 0.")),
      );
    } else if (step.kind === "pop") {
      explanation.replaceChildren(
        element("h3", "", t(`วันที่ ${step.current + 1} อุ่นกว่าวันที่ ${step.resolvedDay + 1}`, `Day ${step.current + 1} is warmer than day ${step.resolvedDay + 1}`)),
        element("p", "", t(`นำวันที่ ${step.resolvedDay + 1} ออกจากสแตก แล้วบันทึก ${step.current + 1} − ${step.resolvedDay + 1} = ${step.answer[step.resolvedDay]} วัน`, `Pop day ${step.resolvedDay + 1} and record ${step.current + 1} − ${step.resolvedDay + 1} = ${step.answer[step.resolvedDay]} day(s).`)),
      );
    } else {
      explanation.replaceChildren(
        element("h3", "", t(`ประมวลผลวันที่ ${step.current + 1} (${temperatures[step.current]}°)`, `Process day ${step.current + 1} (${temperatures[step.current]}°)`)),
        element("p", "", t("ไม่มีวันที่รออยู่บนสแตกที่เย็นกว่าวันนี้แล้ว จึงเพิ่มวันนี้ลงสแตกเพื่อรอคำตอบ", "No waiting day on the stack is cooler, so push today and wait for a warmer day.")),
      );
    }
    answerLabel.replaceChildren(
      element("span", "dt-readout-label", t("ผลลัพธ์", "Output")),
      element("code", "dt-readout-value", `[${step.answer.join(", ")}]`),
    );
    stackLabel.replaceChildren(
      element("span", "dt-readout-label", t("สแตก · ล่าง → บน", "Stack · bottom → top")),
      element("div", "dt-stack-values", step.stack.length ? step.stack.map((day) => `${day + 1} (${temperatures[day]}°)`).join(" → ") : t("ว่าง", "empty")),
    );
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.disabled = stepIndex === steps.length - 1 && autoTimer === null;
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดอัตโนมัติ", "Stop auto");
  }

  function stopAuto() {
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }
  function finishStatus() {
    const answer = steps.at(-1).answer;
    setStatus(shell, t("คำนวณอุณหภูมิรายวันเสร็จแล้ว", "Daily temperatures are computed."), "success");
    showFeedback(shell, "success", t(`ผลลัพธ์ [${answer.join(", ")}]`, `Answer: [${answer.join(", ")}]`));
  }
  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) { stopAuto(); render(); finishStatus(); }
  }
  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto();
    stepIndex -= 1;
    clearFeedback(shell);
    render();
  }
  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    clearFeedback(shell);
    render();
    finishStatus();
  }
  function toggleAuto() {
    if (autoTimer !== null) { stopAuto(); render(); return; }
    autoTimer = setInterval(nextStep, 650);
    render();
  }
  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มตัวอย่างเดิมใหม่", "Restarted the same example."));
  }
  function newRound() {
    stopAuto();
    const length = randomSize(7, maxDays);
    temperatures = Array.from({ length }, () => randomInteger(5, 35));
    steps = buildSteps();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("สุ่มอุณหภูมิชุดใหม่แล้ว", "Randomized a new temperature sequence."));
  }

  newRound();
}
