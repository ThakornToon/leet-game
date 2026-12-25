import {
  actionButton,
  answerPanel,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js?v=229";
import {
  LIMITS,
  buildSteps,
  parseAnswer,
  randomPiles,
} from "./stone-game-iii-core.js?v=1";

const INITIAL_PILES = [1, 2, 3, 7];

function newSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let value = Math.imul(a ^ (a >>> 15), 1 | a);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function stat(label, value) {
  const wrap = element("div", "sgt-stat");
  wrap.append(element("span", "", label), element("strong", "", String(value)));
  return wrap;
}

function chip(value, index, isCurrent, isDone, isMove) {
  const el = element("div", "sgt-pile-chip");
  if (isCurrent) el.classList.add("is-current");
  if (isDone) el.classList.add("is-done");
  if (isMove) el.classList.add("is-move");
  el.append(element("span", "sgt-pile-index", String(index + 1)));
  el.append(element("strong", "", String(value)));
  return el;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game III", "Stone Game III"),
    description: t(
      "Alice เริ่มก่อน มีกองหินเรียงจากซ้ายไปขวา แต่ละครั้งต้องหยิบก้อนหิน 1–3 ก้อนจากด้านซ้ายสุดต่อเนื่องกันเท่านั้น แล้วเทียบคะแนนรวมของสองคน — คำตอบคือ Alice, Bob หรือ Tie",
      "Alice starts with a row of stone piles. On each turn a player takes 1–3 consecutive piles from the left end, then the totals are compared — the answer is Alice, Bob, or Tie.",
    ),
  });

  let n = INITIAL_PILES.length;
  let minValue = LIMITS.minValue;
  let maxValue = LIMITS.maxValue;
  let piles = INITIAL_PILES.slice();
  let steps = buildSteps(piles).steps;
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const board = element("div", "sgt-board");
  const stepCard = element("section", "sgt-step-card");
  const kicker = element("p", "sgt-kicker", "");
  const stepTitle = element("h3", "sgt-step-title", "");
  const stepBody = element("p", "sgt-step-body", "");
  const stepMath = element("p", "sgt-step-math", "");
  const stats = element("div", "sgt-stats", "");
  stepCard.append(kicker, stepTitle, stepBody, stepMath, stats);

  const pilesEl = element("div", "sgt-piles");
  pilesEl.setAttribute("aria-label", t("กองหิน", "Stone piles"));

  const dpPanel = element("section", "sgt-dp-panel");
  const dpHead = element("div", "sgt-dp-head");
  const dpTitle = element("p", "sgt-dp-title", t("ตาราง dp", "dp table"));
  const dpHint = element("p", "sgt-dp-hint", "");
  dpHead.append(dpTitle, dpHint);
  const dpTable = element("div", "sgt-dp-table");
  dpPanel.append(dpHead, dpTable);

  const candidatesPanel = element("section", "sgt-candidates-panel");
  const candidatesHead = element("div", "sgt-candidates-head");
  const candidatesTitle = element("p", "sgt-candidates-title", t("ทางเลือกการหยิบ", "Take options"));
  candidatesHead.append(candidatesTitle);
  const candidatesList = element("div", "sgt-candidates");
  candidatesPanel.append(candidatesHead, candidatesList);

  const movesPanel = element("section", "sgt-moves-panel");
  const movesHead = element("div", "sgt-moves-head");
  const movesTitle = element("p", "sgt-moves-title", t("การเลือกที่ดีที่สุด", "Optimal play"));
  movesHead.append(movesTitle);
  const movesList = element("ol", "sgt-moves");
  movesPanel.append(movesHead, movesList);

  const logPanel = element("section", "sgt-log-panel");
  const logHead = element("div", "sgt-log-head");
  const logTitle = element("p", "sgt-log-title", t("ลำดับขั้น", "Step log"));
  const logCount = element("span", "sgt-log-count", "");
  logHead.append(logTitle, logCount);
  const logList = element("ol", "sgt-log");
  logPanel.append(logHead, logList);

  board.append(stepCard, pilesEl, dpPanel, candidatesPanel, movesPanel, logPanel);
  shell.board.append(board);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("DP จากปลายสุด", "DP from the end"),
    t(
      "dp[i] คือผลต่างคะแนนที่ดีที่สุดของคนเล่นปัจจุบัน (ตัวเอง - คู่แข่ง) จากก้อนตำแหน่ง i ถึงก้อนสุด ถ้าเขาหยิบ k ก้อน (1–3) ได้ sum(i..i+k-1) แล้วคู่แข่งจะเล่นต่อที่ i+k และผลต่างของเขาคือ dp[i+k] ดังนั้น dp[i] = max(sum(i..i+k-1) - dp[i+k]) สำหรับ k = 1–3",
      "dp[i] is the best score difference for the player to move (self - opponent) from index i to the last pile. If they take k piles (1–3), they gain sum(i..i+k-1); the opponent then moves from i+k with difference dp[i+k], so dp[i] = max(sum(i..i+k-1) - dp[i+k]) for k = 1–3.",
    ),
  );
  const guide = element("div", "sgt-guide");
  const guideTitle = element("p", "sgt-guide-title", t("สิ่งที่เปลี่ยนในแต่ละขั้น", "What changes each step"));
  const guideList = element("ul", "sgt-guide-list");
  guideList.append(
    element("li", "", t("dp ถูกคำนวณจากก้อนสุดท้ายกลับไปยัง index 0", "dp is computed from the last pile back to index 0.")),
    element("li", "", t("แต่ละขั้นลอง k = 1, 2, 3 แล้วเลือกค่าสูงสุดของ gain - dp[i+k] (ผลต่างที่ได้)", "At each step try k = 1, 2, 3 and take the largest gain - dp[i+k] (the resulting score difference).")),
    element("li", "", t("ตัวเลขในช่อง dp คือผลต่างคะแนน (ตัวเอง - คู่แข่ง) ไม่ใช่คะแนนรวม และอาจเป็นลบได้", "The numbers in the dp cells are score differences (self - opponent), not total scores, and they can be negative.")),
    element("li", "", t("ที่ขั้น done แผนการเลือกถูกฟื้นจาก dp และแสดงคะแนน Alice/Bob", "At the done step the optimal play is reconstructed from dp and the Alice/Bob scores are shown.")),
    element("li", "", t("ตัวอย่าง [1,2,3,7]: Alice หยิบ 1,2,3 ได้ 6 แล้ว Bob ได้ 7 ทำให้ Bob ชนะ 7–6", "Example [1,2,3,7]: Alice takes 1, 2, 3 for 6, then Bob takes 7, so Bob wins 7–6.")),
  );
  guide.append(guideTitle, guideList);
  shell.sidebar.append(guide);

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่ากระดาน", "Board settings"),
    t("จำนวนก้อนและค่า", "Piles and values"),
  );
  const nField = labelledInput(t(`จำนวนก้อน (${LIMITS.minN}–${LIMITS.maxN})`, `Number of piles (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: n,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const minField = labelledInput(t(`ค่าต่ำสุด (${LIMITS.minValue})`, `Minimum value (${LIMITS.minValue})`), {
    type: "number",
    value: minValue,
    min: LIMITS.minValue,
    max: LIMITS.maxValue,
    step: 1,
  });
  const maxField = labelledInput(t(`ค่าสูงสุด (${LIMITS.maxValue})`, `Maximum value (${LIMITS.maxValue})`), {
    type: "number",
    value: maxValue,
    min: LIMITS.minValue,
    max: LIMITS.maxValue,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าใหม่จะสุ่มให้อยู่ในช่วงที่กำหนด และกระดานใหม่อาจมีผลลัพธ์เป็น Alice, Bob หรือ Tie",
      "A new board is drawn within the chosen range, and its result may be Alice, Bob, or Tie.",
    ),
  );
  const settingsApply = actionButton(
    t("ใช้ขนาดและสร้างกระดานใหม่", "Apply size and create a new board"),
    applySettings,
    "button-outline",
  );
  settings.append(nField.label, minField.label, maxField.label, settingsHint, settingsApply);

  const finalAnswer = steps[steps.length - 1].answer;
  const answer = answerPanel(shell, {
    title: t("ใครชนะ?", "Who wins?"),
    label: t("คำตอบ (Alice / Bob / Tie)", "Answer (Alice / Bob / Tie)"),
    placeholder: t("Alice, Bob หรือ Tie", "Alice, Bob, or Tie"),
    validate(value) {
      const parsed = parseAnswer(value);
      if (!parsed.ok) {
        return {
          ok: false,
          message: parsed.error === "empty"
            ? t("ใส่คำตอบ Alice, Bob หรือ Tie", "Enter Alice, Bob, or Tie")
            : t("ใช้ Alice / Bob / Tie", "Use Alice / Bob / Tie"),
        };
      }
      if (parsed.value !== finalAnswer) {
        return { ok: false, message: t("ยังไม่ถูก — ลองใหม่", "Not yet — try again") };
      }
      return { ok: true, message: t("ถูกต้อง!", "Correct!") };
    },
  });

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  render();

  function loadBoard() {
    piles = randomPiles(n, createRng(newSeed()), minValue, maxValue);
    steps = buildSteps(piles).steps;
    stepIndex = 0;
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
  }

  function startAuto() {
    if (stepIndex >= steps.length - 1) return;
    autoPlaying = true;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
      }
    }, 900);
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      render();
      return;
    }
    startAuto();
    render();
  }

  function go(index) {
    stopAuto();
    stepIndex = Math.max(0, Math.min(steps.length - 1, index));
    render();
  }

  function previousStep() {
    if (stepIndex > 0) go(stepIndex - 1);
  }

  function nextStep() {
    if (stepIndex < steps.length - 1) go(stepIndex + 1);
  }

  function jumpToResult() {
    if (stepIndex === steps.length - 1) return;
    go(steps.length - 1);
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    render();
    setStatus(shell, t("เริ่มใหม่บนกระดานเดิม", "Restarted the same board."));
  }

  function randomize() {
    stopAuto();
    loadBoard();
    answer.reset();
    render();
    setStatus(shell, t("สร้างกระดานใหม่", "Created a new board."), "success");
  }

  function applySettings() {
    const nextN = nField.input.valueAsNumber;
    const nextMin = minField.input.valueAsNumber;
    const nextMax = maxField.input.valueAsNumber;
    const validN = Number.isInteger(nextN) && nextN >= LIMITS.minN && nextN <= LIMITS.maxN;
    const validMin = Number.isInteger(nextMin) && nextMin >= LIMITS.minValue && nextMin <= LIMITS.maxValue;
    const validMax = Number.isInteger(nextMax) && nextMax >= LIMITS.minValue && nextMax <= LIMITS.maxValue;
    const validRange = nextMin <= nextMax;
    nField.input.setCustomValidity(
      validN ? "" : t(`ใส่จำนวนก้อน ${LIMITS.minN}–${LIMITS.maxN}`, `Enter ${LIMITS.minN}–${LIMITS.maxN} piles.`),
    );
    minField.input.setCustomValidity(
      validMin ? "" : t(`ใส่ค่าต่ำสุด ${LIMITS.minValue}–${LIMITS.maxValue}`, `Enter ${LIMITS.minValue}–${LIMITS.maxValue} for the minimum.`),
    );
    maxField.input.setCustomValidity(
      validMax ? "" : t(`ใส่ค่าสูงสุด ${LIMITS.minValue}–${LIMITS.maxValue}`, `Enter ${LIMITS.minValue}–${LIMITS.maxValue} for the maximum.`),
    );
    if (!validN || !validMin || !validMax || !validRange) {
      setStatus(
        shell,
        t(
          `กรุณาใส่จำนวนก้อน ${LIMITS.minN}–${LIMITS.maxN} ค่าต่ำสุด/สูงสุด ${LIMITS.minValue}–${LIMITS.maxValue} และค่าต่ำสุด <= ค่าสูงสุด`,
          `Enter ${LIMITS.minN}–${LIMITS.maxN} piles, min/max values in ${LIMITS.minValue}–${LIMITS.maxValue}, and min <= max.`,
        ),
        "error",
      );
      return;
    }
    n = nextN;
    minValue = nextMin;
    maxValue = nextMax;
    stopAuto();
    loadBoard();
    answer.reset();
    render();
    setStatus(shell, t("ใช้ขนาดใหม่และสร้างกระดานแล้ว", "Applied the new size and created a new board."), "success");
  }

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    const final = stepIndex === total - 1;

    kicker.textContent = step.kind === "intro"
      ? t("เริ่มต้น", "Start")
      : t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`);

    if (step.kind === "intro") {
      stepTitle.textContent = t("อ่านกฎและกระดาน", "Read the rules and the board");
      stepBody.textContent = t(
        `กระดานมี ${n} ก้อนเรียงจากซ้ายไปขวา Alice เล่นก่อน ในแต่ละรอบผู้เล่นต้องหยิบก้อนหิน 1–3 ก้อนจากด้านซ้ายสุดต่อเนื่องกันเท่านั้น (ถ้าเหลือน้อยกว่า 3 ก้อนก็หยิบตามที่เหลือได้) คะแนนของคนหนึ่งคือผลรวมของค่าที่หยิบไป และเมื่อหยิบครบทุกก้อน ฝ่ายที่ได้คะแนนมากกว่าคือชนะ ถ้าเท่ากันคือ Tie ทั้งสองคนพยายามเลือกให้คะแนนตัวเองมากกว่าคู่แข่งมากที่สุด ดังนั้นคำตอบคือใครชนะเมื่อทั้งคู่เลือกดีที่สุด`,
        `The board has ${n} piles in a row from left to right, and Alice moves first. On each turn a player must take 1–3 consecutive piles from the left end only (if fewer than 3 remain, they may take all that remain). A player's score is the sum of the values taken. Once every pile is taken, the player with the higher total wins, or it is a Tie. Both players try to make their own score exceed the opponent's as much as possible, so the answer is who wins when both play optimally.`,
      );
      stepMath.textContent = t(
        "total = sum(piles) · diff = Alice - Bob · dp[i] = max(k = 1–3)(sum(piles[i]..piles[i+k-1]) - dp[i+k])",
        "total = sum(piles) · diff = Alice - Bob · dp[i] = max(k = 1..3)(sum(piles[i]..piles[i+k-1]) - dp[i+k])",
      );
      stats.replaceChildren(
        stat(t("จำนวนก้อน", "Piles"), String(n)),
        stat(t("คะแนนรวม", "Total score"), String(step.total)),
        stat(t("คำตอบ", "Answer"), "—"),
      );
      renderPiles(step);
      renderDp(step);
      renderCandidates(step);
      renderMoves(step);
      renderLog(step, steps, stepIndex, logList);
    } else if (step.kind === "dp") {
      const bestCandidate = step.candidates.find((candidate) => candidate.k === step.bestK);
      stepTitle.textContent = t(
        `คำนวณ dp[${step.index}] จากกอง ${step.index + 1}`,
        `Compute dp[${step.index}] from pile ${step.index + 1}`,
      );
      stepBody.textContent = t(
        `ลองหยิบ 1–3 ก้อน แต่ละทางได้ผลรวมก้อนที่หยิบ แล้วลบ dp ของตำแหน่งที่เหลือไป เลือกค่าสูงสุด ที่ k = ${step.bestK} ได้ ${bestCandidate.value}${step.tie ? " (เท่ากับตัวเลือกที่ดีที่สุดอื่น)" : " (มากที่สุด)"}`,
        `Try taking 1–3 piles. Each option gains the sum of the piles taken and subtracts the dp value at the remaining index; pick the largest. With k = ${step.bestK} the result is ${bestCandidate.value}${step.tie ? ", tied for the best" : ", the largest"}.`,
      );
      stepMath.textContent = t(
        `dp[${step.index}] = max(k = 1–3)(sum(piles[${step.index}]..piles[${step.index}+k-1]) - dp[${step.index}+k])\nเลือก k = ${step.bestK}${step.tie ? " (มีทางเลือกอื่นที่ผลเท่ากัน)" : ""}: gain ${bestCandidate.gain} - dp[${bestCandidate.next}] = ${bestCandidate.value}`,
        `dp[${step.index}] = max(k = 1..3)(sum(piles[${step.index}]..piles[${step.index}+k-1]) - dp[${step.index}+k])\nbest k = ${step.bestK}${step.tie ? " (another option ties)" : ""}: gain ${bestCandidate.gain} - dp[${bestCandidate.next}] = ${bestCandidate.value}`,
      );
      stats.replaceChildren(
        stat(t("ตำแหน่ง i", "Index i"), String(step.index)),
        stat(t("dp[i]", "dp[i]"), String(step.dpAfter[step.index])),
        stat(t("หยิบ k ที่ดีที่สุด", "Best k"), String(step.bestK)),
        stat(t("ตัวเลือก", "Options"), String(step.candidates.length)),
      );
      renderPiles(step);
      renderDp(step);
      renderCandidates(step);
      renderMoves(step);
      renderLog(step, steps, stepIndex, logList);
    } else {
      stepTitle.textContent = t(`ผลลัพธ์: ${step.winner}`, `Result: ${step.winner}`);
      stepBody.textContent = t(
        `dp[0] = ${step.diff} ทำให้ Alice ${step.alice} กับ Bob ${step.bob} คำตอบคือ ${step.winner}`,
        `dp[0] = ${step.diff} gives Alice ${step.alice} and Bob ${step.bob}. The answer is ${step.winner}.`,
      );
      stepMath.textContent = t(`diff = ${step.diff} · total = ${step.total}`, `diff = ${step.diff} · total = ${step.total}`);
      stats.replaceChildren(
        stat(t("diff", "Difference"), String(step.diff)),
        stat(t("คะแนนรวม", "Total score"), String(step.total)),
        stat(t("Alice", "Alice"), String(step.alice)),
        stat(t("Bob", "Bob"), String(step.bob)),
        stat(t("คำตอบ", "Answer"), step.winner),
      );
      renderPiles(step);
      renderDp(step);
      renderCandidates(step);
      renderMoves(step);
      renderLog(step, steps, stepIndex, logList);
    }

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = final;
    resultButton.disabled = final;
    autoButton.disabled = final;
    autoButton.textContent = autoPlaying
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");

    if (final) {
      setStatus(
        shell,
        step.winner === "Tie"
          ? t(`ผลลัพธ์ Tie — คำตอบคือ Tie`, `Result Tie — the answer is Tie`)
          : t(`ผลลัพธ์ ${step.winner} — คำตอบคือ ${step.winner}`, `Result ${step.winner} — the answer is ${step.winner}`),
        "success",
      );
    } else {
      setStatus(shell, t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`));
    }
  }

  function renderPiles(step) {
    pilesEl.replaceChildren();
    const moveIndices = new Set((step.moves || []).map((move) => move.index));
    for (let index = 0; index < n; index += 1) {
      const isCurrent = step.kind !== "intro" && step.kind !== "done" && step.index === index;
      const isDone = step.kind === "done";
      const isMove = moveIndices.has(index);
      pilesEl.append(chip(piles[index], index, isCurrent, isDone, isMove));
    }
  }

  function renderDp(step) {
    dpTable.replaceChildren();
    const values = step.kind === "intro"
      ? Array(n + 1).fill(null)
      : step.kind === "done"
        ? step.dp
        : step.dpAfter;
    for (let index = 0; index <= n; index += 1) {
      const cell = element("div", "sgt-dp-cell");
      const value = values[index];
      cell.append(element("span", "sgt-dp-index", `dp[${index}]`));
      cell.append(element("strong", "", value === null || value === undefined ? "—" : String(value)));
      if (step.kind === "done" && index === 0) cell.classList.add("is-answer");
      else if (step.kind !== "intro" && index === step.index) cell.classList.add("is-current");
      else if (value !== null && value !== undefined) cell.classList.add("is-computed");
      else cell.classList.add("is-pending");
      dpTable.append(cell);
    }
    dpHint.textContent = step.kind === "intro"
      ? t("กดขั้นถัดไปเพื่อเริ่มคำนวณ dp", "Press Next step to start computing dp.")
      : t("ช่องที่ยังไม่ถึงคำนวณคือ —", "Cells not reached yet show —.");
  }

  function renderCandidates(step) {
    candidatesPanel.hidden = step.kind === "done";
    candidatesList.replaceChildren();
    if (step.kind === "intro") {
      candidatesList.append(element("p", "sgt-empty", t(
        "กดขั้นถัดไปเพื่อดูทางเลือก 1–3 ก้อน",
        "Press Next step to see the 1–3 pile options.",
      )));
      return;
    }
    if (step.kind !== "dp") return;
    const bestValue = Math.max(...step.candidates.map((candidate) => candidate.value));
    for (const candidate of step.candidates) {
      const isBest = candidate.value === bestValue;
      const row = element("div", `sgt-candidate${isBest ? " is-best" : ""}`);
      row.append(element("strong", "sgt-candidate-k", `k = ${candidate.k}`));
      row.append(element("span", "sgt-candidate-range", `${t("ก้อน ", "piles ")}${candidate.start + 1}–${candidate.end + 1}`));
      row.append(element("span", "sgt-candidate-gain", t(`gain ${candidate.gain}`, `gain ${candidate.gain}`)));
      row.append(element("span", "sgt-candidate-dp", t(`dp[${candidate.next}] = ${candidate.nextDp}`, `dp[${candidate.next}] = ${candidate.nextDp}`)));
      row.append(element("strong", "sgt-candidate-result", `${t("ผลต่าง ", "diff ")}${candidate.value}`));
      if (isBest) row.append(element("span", "sgt-best-badge", t("เลือก", "best")));
      candidatesList.append(row);
    }
  }

  function renderMoves(step) {
    movesPanel.hidden = step.kind !== "done";
    movesList.replaceChildren();
    if (step.kind !== "done") return;
    for (const move of step.moves) {
      const li = element("li", "sgt-move");
      li.append(element("strong", "", move.player));
      li.append(element("span", "", t(
        move.k === 1 ? "หยิบ 1 ก้อน" : `หยิบ ${move.k} ก้อน`,
        move.k === 1 ? "takes 1 pile" : `takes ${move.k} piles`,
      )));
      li.append(element("span", "", t(`gain ${move.gain}`, `gain ${move.gain}`)));
      li.append(element("span", "", `(${move.index + 1}–${move.next})`));
      movesList.append(li);
    }
  }

  function renderLog(step, allSteps, stepIndex, logList) {
    const labels = {
      intro: t("เริ่มต้น", "Start"),
      dp: t("คำนวณ dp", "Compute dp"),
      done: t("ผลลัพธ์", "Result"),
    };
    logList.replaceChildren();
    for (let index = 0; index <= stepIndex; index += 1) {
      const item = allSteps[index];
      const row = element("li", `sgt-log-row${index === stepIndex ? " is-current" : ""}`);
      row.append(element("span", "sgt-log-index", String(index + 1)));
      row.append(element("strong", "", labels[item.kind] || item.kind));
      if (item.kind === "dp") row.append(element("span", "", `dp[${item.index}] = ${item.dpAfter[item.index]} · k=${item.bestK}`));
      else if (item.kind === "done") row.append(element("span", "", `${item.winner} · diff ${item.diff}`));
      else row.append(element("span", "", `n=${item.n}`));
      logList.append(row);
    }
    logCount.textContent = `${Math.min(stepIndex + 1, allSteps.length)} / ${allSteps.length}`;
  }
}