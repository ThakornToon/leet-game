import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ปีนบันไดด้วยค่าใช้จ่ายต่ำสุด", "Min Cost Climbing Stairs"),
    description: t(
      "เลือกเริ่มจากขั้น 0 หรือ 1 แล้วจ่ายค่าใช้จ่ายของขั้นที่เหยียบ เพื่อหาค่าใช้จ่ายต่ำสุดในการไปถึงยอด",
      "Start from step 0 or 1, paying the cost of each step you land on, and find the minimum cost to reach the top.",
    ),
  });

  let maxSteps = 16;
  let costs = [];
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const progress = element("p", "ip-progress");
  const explanation = element("section", "ip-step-panel");
  explanation.setAttribute("aria-live", "polite");
  const stairHeading = element("h3", "", t("ค่าใช้จ่ายของแต่ละขั้น", "Cost of each step"));
  const stairRow = element("div", "mccs-row");
  const dpHeading = element("h3", "", t("ค่าใช้จ่ายต่ำสุดเพื่อมาถึงขั้นนั้น", "Minimum cost to reach each step"));
  const dpRow = element("div", "mccs-row");
  const answer = element("div", "mccs-answer");
  shell.board.append(progress, explanation, stairHeading, stairRow, dpHeading, dpRow, answer);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด DP", "DP idea"),
    t("บันทึกต้นทุนต่ำสุดของแต่ละขั้น", "Track the cheapest cost to each step"),
    t(
      "dp[i] คือค่าใช้จ่ายต่ำสุดเมื่อลงที่ขั้น i: ต้องจ่าย cost[i] และมาจากขั้น i−1 หรือ i−2 ที่มีค่าใช้จ่ายต่ำกว่า ยอดบันไดอยู่เลยขั้นสุดท้ายไป จึงเลือกมาจากสองขั้นสุดท้ายได้โดยไม่จ่าย cost เพิ่ม",
      "dp[i] is the minimum cost to land on step i: pay cost[i] and come from the cheaper of steps i−1 or i−2. The top is beyond the last step, so finish from either of the last two steps without paying another cost.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนขั้นสูงสุด", "Maximum number of steps"),
    min: 6,
    max: 30,
    initial: maxSteps,
    onApply: (value) => { maxSteps = value; newRound(); },
  });

  function buildSteps() {
    const dp = Array(costs.length).fill(null);
    const result = [{ kind: "intro", current: null, dp: [...dp] }];
    dp[0] = costs[0];
    dp[1] = costs[1];
    result.push({ kind: "base", current: [0, 1], dp: [...dp] });
    for (let i = 2; i < costs.length; i += 1) {
      dp[i] = costs[i] + Math.min(dp[i - 1], dp[i - 2]);
      result.push({ kind: "compute", current: i, dp: [...dp] });
    }
    const total = Math.min(dp.at(-1), dp.at(-2));
    result.push({ kind: "done", current: null, dp: [...dp], total, from: dp.at(-1) <= dp.at(-2) ? costs.length - 1 : costs.length - 2 });
    return result;
  }

  function render() {
    const step = steps[stepIndex];
    progress.textContent = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    stairRow.replaceChildren(...costs.map((cost, i) => {
      const item = element("div", `mccs-cell${step.current === i || (Array.isArray(step.current) && step.current.includes(i)) ? " is-current" : ""}`);
      item.append(element("span", "mccs-index", t(`ขั้น ${i}`, `Step ${i}`)), element("strong", "mccs-value", String(cost)));
      item.setAttribute("aria-label", t(`ขั้น ${i} ค่าใช้จ่าย ${cost}`, `Step ${i}, cost ${cost}`));
      return item;
    }));
    dpRow.replaceChildren(...step.dp.map((value, i) => {
      const current = step.current === i || (Array.isArray(step.current) && step.current.includes(i));
      const item = element("div", `mccs-cell${current ? " is-current" : ""}${step.kind === "done" && i >= costs.length - 2 ? " is-finish-choice" : ""}`);
      item.append(element("span", "mccs-index", `dp[${i}]`), element("strong", "mccs-value", value === null ? "—" : String(value)));
      return item;
    }));

    if (step.kind === "intro") {
      explanation.replaceChildren(
        element("h3", "", t("ดูค่าใช้จ่ายก่อนเริ่ม", "Review the costs first")),
        element("p", "", t("เริ่มต้นได้ที่ขั้น 0 หรือ 1 และจ่ายค่าของขั้นที่เหยียบ เป้าหมายคือไปถึงยอดด้วยค่าใช้จ่ายรวมน้อยที่สุด", "You may start on step 0 or 1 and pay the cost of the step you land on. Reach the top with the lowest total cost.")),
      );
    } else if (step.kind === "base") {
      explanation.replaceChildren(
        element("h3", "", t("กำหนดค่าเริ่มต้น", "Set the base cases")),
        element("p", "", t(`dp[0] = cost[0] = ${costs[0]} และ dp[1] = cost[1] = ${costs[1]}`, `dp[0] = cost[0] = ${costs[0]} and dp[1] = cost[1] = ${costs[1]}`)),
      );
    } else if (step.kind === "compute") {
      const i = step.current;
      explanation.replaceChildren(
        element("h3", "", t(`คำนวณขั้น ${i}`, `Compute step ${i}`)),
        element("p", "", `dp[${i}] = cost[${i}] + min(dp[${i - 1}], dp[${i - 2}])`),
        element("p", "mccs-equation", `dp[${i}] = ${costs[i]} + min(${step.dp[i - 1]}, ${step.dp[i - 2]}) = ${step.dp[i]}`),
      );
    } else {
      const last = costs.length - 1;
      explanation.replaceChildren(
        element("h3", "", t("เลือกก้าวจากสองขั้นสุดท้ายไปถึงยอด", "Take the cheaper final step to the top")),
        element("p", "mccs-equation", `min(dp[${last - 1}], dp[${last}]) = min(${step.dp[last - 1]}, ${step.dp[last]}) = ${step.total}`),
        element("p", "", t(`ต้นทุนต่ำสุดคือ ${step.total} โดยมาจากขั้น ${step.from}`, `Minimum total cost is ${step.total}, coming from step ${step.from}.`)),
      );
    }
    answer.replaceChildren(
      element("span", "mccs-answer-label", t("ต้นทุนถึงยอด", "Minimum cost to top")),
      element("strong", "", step.kind === "done" ? String(step.total) : "—"),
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
    const total = steps.at(-1).total;
    setStatus(shell, t(`คำนวณเสร็จแล้ว ค่าใช้จ่ายต่ำสุดคือ ${total}`, `Complete. Minimum cost is ${total}.`), "success");
    showFeedback(shell, "success", t(`ค่าใช้จ่ายต่ำสุดเพื่อถึงยอด: ${total}`, `Minimum cost to reach the top: ${total}`));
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
    autoTimer = setInterval(nextStep, 900);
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
    const length = randomSize(6, maxSteps);
    costs = Array.from({ length }, () => randomInteger(1, 20));
    steps = buildSteps();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("สุ่มค่าใช้จ่ายชุดใหม่แล้ว", "Randomized a new set of step costs."));
  }

  newRound();
}
