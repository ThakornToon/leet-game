import {
  actionButton,
  answerPanel,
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
  randomN,
} from "./stone-game-iv-core.js?v=1";

const INITIAL_N = 17;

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
  const wrap = element("div", "sgv-stat");
  wrap.append(element("span", "", label), element("strong", "", String(value)));
  return wrap;
}

function stateLabel(value) {
  return value === null ? "·" : value ? "W" : "L";
}



export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game IV", "Stone Game IV"),
    description: t(
      "Alice กับ Bob ผลัดกันลบจำนวนหินเป็นกำลังสอง (1, 4, 9, ...) จากกอง n ก้อน คนที่ไม่สามารถเคลื่อนไหวแพ้; Alice เริ่มก่อน และคำตอบคือ Alice ชนะหรือไม่",
      "Alice and Bob alternately remove a positive square number of stones from a pile of n; the player who cannot move loses. Alice starts; answer whether Alice wins.",
    ),
  });

  let n = INITIAL_N;
  let steps = buildSteps(n).steps;
  let currentAnswer = steps[steps.length - 1].answer;
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const board = element("div", "sgv-board");
  const stepCard = element("section", "sgv-step-card");
  const kicker = element("p", "sgv-kicker", "");
  const stepTitle = element("h3", "sgv-step-title", "");
  const stepBody = element("p", "sgv-step-body", "");
  const stepMath = element("p", "sgv-step-math", "");
  const stats = element("div", "sgv-stats", "");
  stepCard.append(kicker, stepTitle, stepBody, stepMath, stats);

  const pilePanel = element("section", "sgv-pile-panel");
  const pileHead = element("div", "sgv-pile-head");
  const pileTitle = element("p", "sgv-pile-title", t("กองหิน", "Stone pile"));
  const pileSummary = element("p", "sgv-pile-summary", "");
  pileHead.append(pileTitle, pileSummary);
  const pileStones = element("div", "sgv-stones");
  pilePanel.append(pileHead, pileStones);

  const dpPanel = element("section", "sgv-dp-panel");
  const dpHead = element("div", "sgv-dp-head");
  const dpTitle = element("p", "sgv-dp-title", t("ตาราง dp", "dp table"));
  const dpHint = element("p", "sgv-dp-hint", "");
  dpHead.append(dpTitle, dpHint);
  const dpScroll = element("div", "sgv-dp-scroll");
  const dpTable = element("div", "sgv-dp-table");
  dpScroll.append(dpTable);
  dpPanel.append(dpHead, dpScroll);

  const candidatesPanel = element("section", "sgv-candidates-panel");
  const candidatesHead = element("div", "sgv-candidates-head");
  const candidatesTitle = element("p", "sgv-candidates-title", t("ตัวเลือกการลบ", "Remove options"));
  candidatesHead.append(candidatesTitle);
  const candidatesList = element("div", "sgv-candidates");
  candidatesPanel.append(candidatesHead, candidatesList);
  const logPanel = element("section", "sgv-log-panel");
  const logHead = element("div", "sgv-log-head");
  const logTitle = element("p", "sgv-log-title", t("ลำดับขั้น", "Step log"));
  const logCount = element("span", "sgv-log-count", "");
  logHead.append(logTitle, logCount);
  const logList = element("ol", "sgv-log");
  logPanel.append(logHead, logList);

  board.append(stepCard, pilePanel, dpPanel, candidatesPanel, logPanel);
  shell.board.append(board);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("DP จาก 0 ไป n", "DP from 0 to n"),
    t(
      "dp[0] = L เพราะไม่มีหินจึงไม่สามารถเคลื่อนไหว สำหรับ i > 0 ให้ลองลบ s = 1, 4, 9, ... ที่ไม่เกิน i ถ้าพบจุดที่ dp[i-s] = L แล้ว dp[i] = W ไม่งั้น dp[i] = L",
      "dp[0] = L because there are no stones and no move. For i > 0, try removing s = 1, 4, 9, ... not exceeding i; if some dp[i-s] = L then dp[i] = W, otherwise dp[i] = L.",
    ),
  );
  const guide = element("section", "sgv-guide");
  const guideTitle = element("p", "sgv-guide-title", t("สิ่งที่เปลี่ยนในแต่ละขั้น", "What changes each step"));
  const guideList = element("ul", "sgv-guide-list");
  guideList.append(
    element("li", "", t("dp[0] เป็นฐาน L และเป็นช่องแรกในตาราง", "dp[0] is the base L and the first table cell.")),
    element("li", "", t("แต่ละขั้น i ลองกำลังสอง s ที่เหลือ <= i แล้วดู dp[i-s]", "Each step i tries squares s with s <= i and reads dp[i-s].")),
    element("li", "", t("W หมายถึงคนถัดไปมีทางชนะ การลบแบบนี้ทำให้คู่แข่งอยู่ในสถานะ L", "W means the current player can force a win; this move leaves the opponent in L.")),
    element("li", "", t("ที่ขั้น done แสดงคำตอบ dp[n]", "At done the answer dp[n] is shown.")),
  );
  guide.append(guideTitle, guideList);
  shell.sidebar.append(guide);

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่ากระดาน", "Board settings"),
    t("จำนวนหินเริ่มต้น", "Starting stones"),
  );
  const nField = labelledInput(t(`จำนวนก้อน (${LIMITS.minN}–${LIMITS.maxN})`, `Number of stones (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: n,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าใหม่อยู่ระหว่าง 1 และ 40 ก้อน และกระดานใหม่อาจเป็น Alice หรือ Bob ที่ชนะ",
      "The new count is between 1 and 40 stones, and the new board may be won by Alice or Bob.",
    ),
  );
  const settingsApply = actionButton(
    t("ใช้จำนวนและสุ่มกระดานใหม่", "Apply count and create a new board"),
    applySettings,
    "button-outline",
  );
  settings.append(nField.label, settingsHint, settingsApply);

  const answer = answerPanel(shell, {
    title: t("Alice ชนะหรือไม่?", "Will Alice win?"),
    label: t("คำตอบ (Yes / No)", "Answer (Yes / No)"),
    placeholder: t("Yes หรือ No", "Yes or No"),
    validate(value) {
      const parsed = parseAnswer(value);
      if (!parsed.ok) {
        return { ok: false, message: t("ตอบ Yes หรือ No", "Answer Yes or No") };
      }
      if (parsed.value !== currentAnswer) {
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

  function loadBoard(nextN) {
    n = nextN;
    steps = buildSteps(n).steps;
    currentAnswer = steps[steps.length - 1].answer;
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
        if (!answer.isSolved()) answer.reset();
        render();
        return;
      }
      if (!answer.isSolved()) answer.reset();
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        if (!answer.isSolved()) answer.reset();
        render();
      }
    }, 800);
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
    if (!answer.isSolved()) answer.reset();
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
    loadBoard(randomN(LIMITS.maxN, createRng(newSeed())));
    answer.reset();
    render();
    setStatus(shell, t("สร้างกระดานใหม่", "Created a new board."), "success");
  }

  function applySettings() {
    const nextN = nField.input.valueAsNumber;
    const valid = Number.isInteger(nextN) && nextN >= LIMITS.minN && nextN <= LIMITS.maxN;
    nField.input.setCustomValidity(
      valid ? "" : t(`ใส่จำนวนก้อน ${LIMITS.minN}–${LIMITS.maxN}`, `Enter ${LIMITS.minN}–${LIMITS.maxN} stones.`),
    );
    if (!valid) {
      setStatus(
        shell,
        t(`กรุณาใส่จำนวนก้อน ${LIMITS.minN}–${LIMITS.maxN}`, `Enter ${LIMITS.minN}–${LIMITS.maxN} stones.`),
        "error",
      );
      return;
    }
    stopAuto();
    loadBoard(nextN);
    answer.reset();
    render();
    setStatus(shell, t("ใช้จำนวนใหม่และสร้างกระดานแล้ว", "Applied the new count and created a new board."), "success");
  }

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    const final = stepIndex === total - 1;

    kicker.textContent = step.kind === "intro"
      ? t("เริ่มต้น", "Start")
      : step.kind === "done"
        ? t("ผลลัพธ์", "Result")
        : t(`ขั้น ${step.i} จาก ${n}`, `Step ${step.i} of ${n}`);

    if (step.kind === "intro") {
      stepTitle.textContent = t("อ่านกฎและกระดาน", "Read the rules and the board");
      stepBody.textContent = t(
        `มี ${n} ก้อน Alice เริ่มก่อน แต่ละคนลบจำนวนหินเป็นกำลังสอง (1, 4, 9, ...) ที่ไม่เกินก้อนที่เหลือ คนที่ไม่เคลื่อนไหวได้แพ้ คำตอบคือ Alice ชนะหรือไม่`,
        `There are ${n} stones. Alice starts; each move removes a square number (1, 4, 9, ...) not exceeding the remaining stones. The player with no move loses. Answer whether Alice wins.`,
      );
      stepMath.textContent = t("dp[0] = L · dp[i] = OR over s ≤ i of NOT dp[i-s] · answer = dp[n]", "dp[0] = L · dp[i] = OR over s ≤ i of NOT dp[i-s] · answer = dp[n]");
      stats.replaceChildren(
        stat(t("จำนวนก้อน", "Stones"), String(n)),
        stat(t("จำนวนกำลังสอง", "Squares"), String(step.squares.length)),
        stat(t("dp[0]", "dp[0]"), "L"),
        stat(t("คำตอบ", "Answer"), "—"),
      );
      renderPiles(step);
      renderDp(step);
      renderCandidates(step);
      renderLog(step, steps, stepIndex, logList);
    } else if (step.kind === "dp") {
      stepTitle.textContent = t(
        `คำนวณ dp[${step.i}] จากกอง ${step.i} ก้อน`,
        `Compute dp[${step.i}] from a pile of ${step.i} stones`,
      );
      stepBody.textContent = t(
        "ลองลบ s = 1, 4, 9, ... ที่ไม่เกิน step.i ถ้า dp[remaining] = L แล้ว dp[i] = W ไม่งั้น L",
        "Try removing s = 1, 4, 9, ... not exceeding i. If dp[remaining] = L then dp[i] = W, otherwise L.",
      );
      stepMath.textContent = t(
        `dp[${step.i}] = OR over s ≤ ${step.i} of NOT dp[${step.i} - s]`,
        `dp[${step.i}] = OR over s ≤ ${step.i} of NOT dp[${step.i} - s]`,
      );
      stats.replaceChildren(
        stat(t("ตำแหน่ง i", "Index i"), String(step.i)),
        stat(t("dp[i]", "dp[i]"), stateLabel(step.dpValue)),
        stat(t("การลบ s ที่ดีที่สุด", "Best s"), step.bestMove === null ? "—" : String(step.bestMove)),
        stat(t("การลบที่ชนะ", "Winning moves"), String(step.winningMoves.length)),
        stat(t("ตัวเลือก", "Options"), String(step.candidates.length)),
      );
      renderPiles(step);
      renderDp(step);
      renderCandidates(step);
      renderLog(step, steps, stepIndex, logList);
    } else {
      stepTitle.textContent = t(
        `ผลลัพธ์: ${step.answer ? "Alice ชนะ" : "Bob ชนะ"}`,
        `Result: ${step.answer ? "Alice wins" : "Bob wins"}`,
      );
      stepBody.textContent = t(
        `dp[${n}] = ${stateLabel(step.dp[n])} ดังนั้น ${step.answer ? "Alice ชนะ" : "Alice แพ้"} คำตอบคือ ${step.answer ? "Yes" : "No"}`,
        `dp[${n}] = ${stateLabel(step.dp[n])}, so ${step.answer ? "Alice wins" : "Alice loses"}. The answer is ${step.answer ? "Yes" : "No"}.`,
      );
      stepMath.textContent = t(`dp[${n}] = ${stateLabel(step.dp[n])} · answer = ${step.answer ? "Yes" : "No"}`, `dp[${n}] = ${stateLabel(step.dp[n])} · answer = ${step.answer ? "Yes" : "No"}`);
      stats.replaceChildren(
        stat(t("จำนวนก้อน", "Stones"), String(n)),
        stat(t("จำนวนกำลังสอง", "Squares"), String(step.squares.length)),
        stat(t("dp[n]", "dp[n]"), stateLabel(step.dp[n])),
        stat(t("คำตอบ", "Answer"), step.answer ? "Yes" : "No"),
        stat(t("ผู้ชนะ", "Winner"), step.winner),
      );
      renderPiles(step);
      renderDp(step);
      renderCandidates(step);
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
        step.answer
          ? t(`ผลลัพธ์: ${step.winner} ชนะ — คำตอบ Yes`, `Result: ${step.winner} wins — answer Yes`)
          : t(`ผลลัพธ์: ${step.winner} แพ้ — คำตอบ No`, `Result: ${step.winner} loses — answer No`),
        "success",
      );
    } else {
      setStatus(shell, t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`));
    }
  }

  function renderPiles(step) {
    const current = step.kind === "dp" ? step.i : step.n;
    const removed = step.n - current;
    pileStones.replaceChildren();
    for (let index = 0; index < step.n; index += 1) {
      const chip = element("div", `sgv-stone${index < current ? " is-filled" : " is-removed"}`);
      chip.append(element("span", "", index < current ? "●" : "○"));
      chip.title = `${index + 1}`;
      pileStones.append(chip);
    }
    pileSummary.textContent = step.kind === "intro"
      ? t(`${step.n} ก้อนเริ่มต้น`, `${step.n} stones to start`)
      : step.kind === "done"
        ? t(`${step.n} ก้อน · ${step.answer ? "Alice ชนะ" : "Alice แพ้"}`, `${step.n} stones · ${step.answer ? "Alice wins" : "Alice loses"}`)
        : t(`เหลือ ${current} ก้อน · ลบ ${removed} ก้อน`, `${current} of ${step.n} stones remain · ${removed} removed`);
  }

  function renderDp(step) {
    dpTable.replaceChildren();
    const values = step.kind === "intro"
      ? step.dpBefore
      : step.kind === "done"
        ? step.dp
        : step.dpAfter;
    dpTable.style.setProperty("--sgv-dp-cols", String(n + 1));
    for (let index = 0; index <= n; index += 1) {
      const cell = element("div", "sgv-dp-cell");
      const value = values[index];
      cell.append(element("span", "sgv-dp-index", `dp[${index}]`));
      cell.append(element("strong", "", stateLabel(value)));
      if (step.kind === "done" && index === n) cell.classList.add("is-answer");
      else if (step.kind === "dp" && index === step.i) cell.classList.add("is-current");
      else if (value !== null) cell.classList.add("is-computed");
      else cell.classList.add("is-pending");
      dpTable.append(cell);
    }
    dpHint.textContent = step.kind === "intro"
      ? t("dp[0] = L เพราะไม่มีหินจึงไม่สามารถเคลื่อนไหว", "dp[0] = L because there are no stones and no move.")
      : step.kind === "done"
        ? t("dp[n] คือคำตอบ: W = คนปัจจุบันชนะ, L = คนปัจจุบันแพ้", "dp[n] is the answer: W = current player wins, L = current player loses.")
        : t("ช่องที่ยังไม่ถึงคือ ·", "Cells not reached yet show ·.");
  }

  function renderCandidates(step) {
    candidatesList.replaceChildren();
    if (step.kind !== "dp") {
      candidatesList.append(element("p", "sgv-empty", t(
        step.kind === "intro" ? "กดขั้นถัดไปเพื่อดูทางเลือก s" : "ดูผลลัพธ์ข้างบน",
        step.kind === "intro" ? "Press Next step to see the square options." : "See the result above.",
      )));
      return;
    }
    for (const candidate of step.candidates) {
      const row = element("div", `sgv-candidate${candidate.best ? " is-best" : ""}`);
      row.append(element("strong", "", `s = ${candidate.square}`));
      row.append(element("span", "", t(`เหลือ ${candidate.next}`, `${candidate.next} left`)));
      row.append(element("span", "", stateLabel(candidate.nextWin)));
      row.append(element("strong", "", candidate.wins ? t("ชนะ", "win") : t("แพ้", "lose")));
      if (candidate.best) row.append(element("span", "sgv-best-badge", t("เลือก", "best")));
      candidatesList.append(row);
    }
  }

  function renderLog(step, allSteps, currentIndex, logList) {
    const labels = {
      intro: t("เริ่มต้น", "Start"),
      dp: t("คำนวณ dp", "Compute dp"),
      done: t("ผลลัพธ์", "Result"),
    };
    logList.replaceChildren();
    for (let index = 0; index <= currentIndex; index += 1) {
      const item = allSteps[index];
      const row = element("li", `sgv-log-row${index === currentIndex ? " is-current" : ""}`);
      row.append(element("span", "sgv-log-index", String(index + 1)));
      row.append(element("strong", "", labels[item.kind] || item.kind));
      if (item.kind === "dp") row.append(element("span", "", `dp[${item.i}] = ${stateLabel(item.dpValue)} · ${item.bestMove === null ? "—" : `s=${item.bestMove}`}`));
      else if (item.kind === "done") row.append(element("span", "", `${item.winner} · ${item.answer ? "ชนะ" : "แพ้"}`));
      else row.append(element("span", "", `n=${item.n}`));
      logList.append(row);
    }
    logCount.textContent = `${Math.min(currentIndex + 1, allSteps.length)} / ${allSteps.length}`;
  }
}