import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import {
  DEFAULT_ALICE,
  DEFAULT_BOB,
  DEFAULT_N,
  LIMITS,
  buildSteps,
  parseAnswer,
  randomizeBoard,
} from "./stone-game-vi-core.js";

const AUTO_DELAY_MS = 900;

function statBox(label, value, accent = false) {
  const item = element("div", `sgvi-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "sgvi-stat-label", label), element("strong", "sgvi-stat-value", String(value)));
  return item;
}

function stoneChip(value, index, state) {
  const chip = element("div", `sgvi-stone is-${state}`);
  const values = element("span", "sgvi-stone-values");
  values.append(
    element("b", "sgvi-stone-a", `A ${value.alice}`),
    element("i", "sgvi-stone-b", `B ${value.bob}`),
  );
  chip.append(
    element("span", "sgvi-stone-index", `#${index}`),
    values,
    element("span", "sgvi-stone-sum", `a+b ${value.alice + value.bob}`),
  );
  chip.setAttribute(
    "aria-label",
    t(
      `ก้อน ${index}: Alice ${value.alice} Bob ${value.bob} รวม ${value.alice + value.bob}`,
      `Stone ${index}: Alice ${value.alice}, Bob ${value.bob}, total ${value.alice + value.bob}`,
    ),
  );
  return chip;
}

function playerClass(player) {
  return player === "Alice" ? "is-alice" : "is-bob";
}

function winnerText(winner) {
  if (winner === "Alice") return t("Alice ชนะ", "Alice wins");
  if (winner === "Bob") return t("Bob ชนะ", "Bob wins");
  return t("เสมอกัน", "Tie");
}

function queueRow(step, pick, rowIndex) {
  const isPast = rowIndex < step.currentK;
  const isCurrent = rowIndex === step.currentK;
  const row = element("div", `sgvi-queue-row${isCurrent ? " is-current" : ""}${isPast ? " is-past" : ""}`);
  const stone = element("span", "sgvi-queue-stone");
  stone.append(element("strong", "", `#${pick.index}`), element("small", "", `A ${pick.alice} · B ${pick.bob}`));
  row.append(
    element("span", "sgvi-queue-rank", String(rowIndex + 1)),
    stone,
    element("span", "sgvi-queue-sum", `a+b ${pick.sum}`),
    element("span", `sgvi-queue-player ${playerClass(pick.player)}`, pick.player),
    element(
      "span",
      "sgvi-queue-scores",
      rowIndex <= step.currentK ? `A ${pick.aliceScore} · B ${pick.bobScore}` : "—",
    ),
  );
  return row;
}

function candidateRow(entry, rank, badgeText, isBest = false) {
  const row = element("div", `sgvi-candidate${isBest ? " is-best" : ""}`);
  row.append(
    element("span", "sgvi-candidate-rank", String(rank)),
    element("strong", "sgvi-candidate-stone", `#${entry.index}`),
    element("span", "sgvi-candidate-values", `A ${entry.alice} · B ${entry.bob}`),
    element("span", "sgvi-candidate-sum", `a+b ${entry.sum}`),
  );
  if (badgeText) row.append(element("span", "sgvi-candidate-badge", badgeText));
  return row;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game VI", "Stone Game VI"),
    description: t(
      "Alice กับ Bob ผลัดกันหยิบหินก้อนหนึ่ง Alice ได้ a[i] และ Bob ได้ b[i] ของก้อนนั้น ทั้งคู่เลือกเพื่อเพิ่มคะแนนของตัวเอง และ Alice เริ่มก่อน คำตอบคือ Alice ชนะหรือไม่",
      "Alice and Bob take turns picking one stone each. Alice gains a[i] and Bob gains b[i] for that stone; both play to maximize their own score, and Alice starts. Answer whether Alice wins.",
    ),
  });

  let maxN = LIMITS.maxN;
  let maxValue = LIMITS.maxValue;
  const initialBoard = { n: DEFAULT_N, alice: [...DEFAULT_ALICE], bob: [...DEFAULT_BOB] };
  const initial = buildSteps(initialBoard);
  let board = initialBoard;
  let steps = initial.steps;
  let currentAnswer = initial.answer;
  let currentWinner = initial.winner;
  let currentTie = initial.tie;
  let stepIndex = 0;
  let autoTimer = null;

  const boardRoot = element("div", "sgvi-board");
  const statsRow = element("div", "sgvi-stats");
  const stonesPanel = element("section", "sgvi-panel");
  const stonesTitle = element("p", "sgvi-panel-title", t("หินแต่ละก้อน", "Stones"));
  const stonesNote = element("p", "sgvi-stones-note", "");
  const stonesRow = element("div", "sgvi-stones");
  stonesPanel.append(stonesTitle, stonesNote, stonesRow);

  const queuePanel = element("section", "sgvi-panel");
  const queueTitle = element("p", "sgvi-panel-title", t("ลำดับหยิบตาม a+b (ลงตัว)", "Pick order by a+b (descending)"));
  const queueNote = element("p", "sgvi-queue-note", "");
  const queueList = element("div", "sgvi-queue");
  queuePanel.append(queueTitle, queueNote, queueList);

  const stepCard = element("section", "sgvi-step-card");
  const kicker = element("p", "sgvi-kicker", "");
  const stepTitle = element("h3", "sgvi-step-title", "");
  const stepBody = element("p", "sgvi-step-body", "");
  const stepMath = element("p", "sgvi-step-math", "");
  const resultBox = element("div", "sgvi-result");
  resultBox.hidden = true;
  const candidates = element("div", "sgvi-candidates");
  const candidatesCaption = element("p", "sgvi-candidates-caption", "");
  stepCard.append(kicker, stepTitle, stepBody, stepMath, resultBox, candidatesCaption, candidates);

  const logSection = element("section", "sgvi-log-section");
  const logTitle = element("p", "sgvi-log-title", t("ลำดับขั้น (คลิกเพื่อข้ามไปขั้นนั้น)", "Steps (click to jump)"));
  const logList = element("div", "sgvi-log");
  logSection.append(logTitle, logList);

  boardRoot.append(statsRow, stonesPanel, queuePanel, stepCard, logSection);
  shell.board.append(boardRoot);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => showStep(stepIndex - 1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => showStep(stepIndex + 1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => showStep(steps.length - 1), "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "Approach"),
    t("เรียงตาม a+b แล้วสลับหยิบ", "Sort by a+b, then alternate"),
    t(
      "การหยิบก้อนที่ i ทำให้ตัวเองได้ a[i] และกันคู่แข่งไม่ให้ b[i] ประโยชน์รวมต่อก้อนจึงเป็น a[i]+b[i] ทั้ง Alice และ Bob ควรหยิบก้อนที่มีค่านี้สูงสุดก่อน เรียงหินตาม a+b ลงตัวแล้ว Alice หยิบตำแหน่ง 1, 3, 5, ... และ Bob หยิบ 2, 4, 6, ...",
      "Taking stone i gives you a[i] and denies the opponent b[i], so its net value is a[i]+b[i]. Both players should take the largest remaining a[i]+b[i]; sort by that value descending and Alice takes positions 1, 3, 5, ... while Bob takes 2, 4, 6, ...",
    ),
  );

  const guide = element("section", "sgvi-guide");
  const guideTitle = element("p", "sgvi-guide-title", t("สิ่งที่ต้องสังเกต", "What to notice"));
  const guideList = element("ul", "sgvi-guide-list");
  guideList.append(
    element("li", "", t("ก้อนหนึ่งให้ Alice a[i] และ Bob b[i] — ค่าใช้ในการตัดสินใจคือผลรวมของทั้งสอง", "A stone gives Alice a[i] and Bob b[i]; the decision uses both values.")),
    element("li", "", t("ก้อนที่มี a+b มากกว่าให้ประโยชน์ต่อคู่แข่งมากกว่า จึงต้องหยิบก่อน", "A larger a+b is a bigger advantage over the opponent, so it is taken first.")),
    element("li", "", t("เมื่อ a+b เท่ากัน การสลับลำดับไม่เปลี่ยนผลต่างคะแนนรวม", "Equal a+b values can be ordered freely without changing the final score difference.")),
  );
  guide.append(guideTitle, guideList);
  shell.sidebar.append(guide);

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เรียงลำดับแล้วสแกน", "Sort then scan"),
    t("เรียงหินตาม a+b ลงตัวและวางแผนการหยิบแบบละก้อน", "Sort the stones by a+b and plan the picks one by one"),
    [
      [t("เวลา", "Time"), "O(n log n)", t("เรียงลำดับ a+b", "sorting a+b")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("ลำดับและการสะสมคะแนน", "order and running scores")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("จำนวนหินและค่าหิน", "Stone count and values"),
  );
  const maxNField = labelledInput(t(`เพดานจำนวนหิน (${LIMITS.minN}–${LIMITS.maxN})`, `Max stones (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: maxN,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const maxValueField = labelledInput(t(`เพดานค่าหิน (${LIMITS.minValue}–${LIMITS.maxValue})`, `Max stone value (${LIMITS.minValue}–${LIMITS.maxValue})`), {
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
      "ค่าที่เลือกใช้เป็นขอบเขตบนของการสุ่ม n = 1 ถูกต้องแต่ Bob ไม่ได้หยิบอะไร ข้อสอบจริงยอมรับ n สูงกว่านี้ แต่เกมจำกัดที่ 10 เพื่อให้ตารางอ่านง่าย",
      "The values are upper bounds for random draws; n = 1 is valid but Bob gets no stone. The original problem allows larger n, but this game caps it at 10 to keep the board readable.",
    ),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  maxNField.input.addEventListener("input", () => maxNField.input.setCustomValidity(""));
  maxValueField.input.addEventListener("input", () => maxValueField.input.setCustomValidity(""));
  settings.append(maxNField.label, maxValueField.label, settingsHint, applyButton);

  const answer = answerPanel(shell, {
    title: t("Alice ชนะหรือไม่?", "Will Alice win?"),
    label: t("ตอบ Yes หรือ No (ถ้าเสมอ ตอบ No)", "Answer Yes or No (answer No on a tie)"),
    placeholder: t("Yes / No", "Yes / No"),
    validate(raw) {
      const parsed = parseAnswer(raw);
      if (!parsed.ok) {
        if (parsed.code === "tie") {
          return { ok: false, message: t("กรณีเสมอ Alice ไม่ชนะ — ตอบ No", "A tie means Alice does not win — answer No.") };
        }
        return { ok: false, message: t("ตอบ Yes หรือ No (หรือ true/false)", "Answer Yes or No (or true/false).") };
      }
      if (parsed.value !== currentAnswer) {
        return { ok: false, message: t("ยังไม่ถูก — ลองดูลำดับหยิบและคะแนนอีกครั้ง", "Not yet — check the pick order and scores again.") };
      }
      return {
        ok: true,
        message: currentWinner === "Alice"
          ? t("ถูกต้อง! Alice ชนะ", "Correct! Alice wins.")
          : currentTie
            ? t("ถูกต้อง! เสมอกัน ดังนั้น Alice ไม่ชนะ", "Correct! It is a tie, so Alice does not win.")
            : t("ถูกต้อง! Bob ชนะ", "Correct! Bob wins."),
      };
    },
  });

  render();

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    if (!answer.isSolved()) answer.reset();
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (!answer.isSolved()) answer.reset();
      if (stepIndex >= steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function showStep(index) {
    stopAuto();
    if (!answer.isSolved()) answer.reset();
    stepIndex = Math.max(0, Math.min(steps.length - 1, index));
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มใหม่บนกระดานเดิม", "Restarted the same board."));
  }

  function randomize() {
    stopAuto();
    loadBoard(randomizeBoard(Math.random, maxN, maxValue));
    setStatus(shell, t("สร้างกระดานใหม่", "Created a new board."), "success");
  }

  function loadBoard(nextBoard) {
    board = nextBoard;
    const next = buildSteps(board);
    steps = next.steps;
    currentAnswer = next.answer;
    currentWinner = next.winner;
    currentTie = next.tie;
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function applySettings() {
    const nextMaxN = maxNField.input.valueAsNumber;
    const nextMaxValue = maxValueField.input.valueAsNumber;
    maxNField.input.setCustomValidity(
      Number.isInteger(nextMaxN) && nextMaxN >= LIMITS.minN && nextMaxN <= LIMITS.maxN
        ? ""
        : t(`ใส่จำนวนเต็ม ${LIMITS.minN}–${LIMITS.maxN}`, `Enter a whole number from ${LIMITS.minN} to ${LIMITS.maxN}.`),
    );
    maxValueField.input.setCustomValidity(
      Number.isInteger(nextMaxValue) && nextMaxValue >= LIMITS.minValue && nextMaxValue <= LIMITS.maxValue
        ? ""
        : t(`ใส่จำนวนเต็ม ${LIMITS.minValue}–${LIMITS.maxValue}`, `Enter a whole number from ${LIMITS.minValue} to ${LIMITS.maxValue}.`),
    );
    if (!maxNField.input.reportValidity() || !maxValueField.input.reportValidity()) {
      setStatus(shell, t("การตั้งค่าไม่ถูก ใช้ค่าเดิมก่อน", "Invalid settings — keeping the current board."), "error");
      return;
    }
    stopAuto();
    maxN = nextMaxN;
    maxValue = nextMaxValue;
    loadBoard(randomizeBoard(Math.random, maxN, maxValue));
    setStatus(shell, t("ใช้การตั้งค่าใหม่และสร้างกระดานแล้ว", "Applied the new settings and created a board."), "success");
  }

  function renderStats(step) {
    const done = step.kind === "done";
    const next = done
      ? t("จบ", "Finished")
      : step.kind === "intro"
        ? t(`ขั้น 1 · ${step.picks[0].player}`, `Step 1 · ${step.picks[0].player}`)
        : t(`ขั้น ${step.rank} · ${step.player}`, `Step ${step.rank} · ${step.player}`);
    statsRow.replaceChildren(
      statBox(t("จำนวนหิน", "Stones"), String(step.n)),
      statBox(t("คะแนน Alice", "Alice score"), String(step.aliceScore)),
      statBox(t("คะแนน Bob", "Bob score"), String(step.bobScore)),
      statBox(t("ถัดไป", "Next"), next, done),
    );
  }

  function renderStones(step) {
    stonesRow.replaceChildren();
    const owners = new Map();
    if (step.kind === "done") {
      for (const pick of step.picks) owners.set(pick.index, pick.player);
    } else if (step.kind === "pick") {
      for (let k = 0; k < step.k; k += 1) owners.set(step.picks[k].index, step.picks[k].player);
      owners.set(step.index, "current");
    }
    for (let index = 0; index < step.n; index += 1) {
      const owner = owners.get(index);
      const state = owner === "Alice" ? "alice" : owner === "Bob" ? "bob" : owner === "current" ? "current" : "available";
      stonesRow.append(stoneChip({ alice: board.alice[index], bob: board.bob[index] }, index, state));
    }
    stonesNote.textContent =
      step.kind === "done"
        ? t(`หยิบครบทุกก้อน · Alice ${step.aliceScore} Bob ${step.bobScore}`, `All stones picked · Alice ${step.aliceScore} Bob ${step.bobScore}`)
        : step.kind === "pick"
          ? t(`กำลังหยิบก้อน #${step.index} (${step.player}) · ก้อนอื่นยังเหลือ`, `Picking stone #${step.index} (${step.player}) · other stones remain`)
          : t("A = ค่า Alice B = ค่า Bob ตัวเลขข้างล่างคือ a+b · กดขั้นถัดไปเพื่อเริ่ม", "A = Alice value, B = Bob value; the number below is a+b. Press Next step to begin.");
  }

  function renderQueue(step) {
    queueList.replaceChildren(...step.order.map((index, rowIndex) => queueRow(step, step.picks[rowIndex], rowIndex)));
    queueNote.textContent =
      step.kind === "done"
        ? t("ครบทุกก้อน · คะแนนสะสมแสดงครบทุกแถว", "All stones placed · running scores are complete")
        : step.kind === "pick"
          ? t(`กำลังหยิบตำแหน่ง ${step.rank} · ก้อน #${step.index}`, `Picking position ${step.rank} · stone #${step.index}`)
          : t("เรียงตาม a+b ลงตัว · Alice ตำแหน่ง 1,3,5,... Bob 2,4,6,...", "Sorted by a+b descending · Alice takes 1,3,5,... Bob takes 2,4,6,...");
  }

  function renderStepCard(step) {
    const done = step.kind === "done";
    resultBox.hidden = !done;
    candidatesCaption.textContent = done
      ? t("ดูลำดับหยิบเต็มด้านบน", "See the full pick order above.")
      : step.kind === "intro"
        ? t("ลำดับเริ่มต้นตาม a+b", "Initial order by a+b")
        : t("หินที่เหลือก่อนหยิบครั้งนี้ เรียงตาม a+b", "Remaining stones before this pick, by a+b");

    if (step.kind === "intro") {
      kicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(`หิน ${step.n} ก้อน — Alice ก่อน`, `${step.n} stones — Alice starts`);
      stepBody.textContent = t(
        "Alice กับ Bob ผลัดกันหยิบหินก้อนหนึ่ง Alice ก่อน เมื่อหยิบก้อนที่ i Alice ได้ a[i] และ Bob ได้ b[i] ของก้อนนั้น ทั้งสองคนเลือกเพื่อเพิ่มคะแนนของตัวเอง Alice ชนะเมื่อคะแนนมากกว่า Bob; ถ้าเสมอกันถือว่า Alice ไม่ชนะ หลักคิดคือการหยิบให้ประโยชน์รวม a+b ต่อคู่แข่ง จึงเรียงหินตาม a+b ลงตัวแล้วสลับหยิบกัน",
        "Alice and Bob take turns picking one stone, Alice first. Alice gains a[i] and Bob gains b[i] for that stone; both play to maximize their own score. Alice wins with a higher score, and a tie means Alice does not win. The key is that a stone is worth a[i]+b[i] against the opponent, so sort by a+b descending and alternate picks.",
      );
      stepMath.textContent = t(
        "เรียงตาม a+b ลงตัว\nAlice: ตำแหน่ง 1, 3, 5, ...\nBob: ตำแหน่ง 2, 4, 6, ...",
        "Sorted by a+b descending\nAlice: positions 1, 3, 5, ...\nBob: positions 2, 4, 6, ...",
      );
      candidates.replaceChildren(
        ...step.order.map((index, rank) => candidateRow(step.picks[rank], rank + 1, rank === 0 ? t("เริ่ม", "start") : "", false)),
      );
      return;
    }

    if (step.kind === "pick") {
      const previous = step.k > 0 ? step.picks[step.k - 1] : null;
      const previousAliceScore = previous ? previous.aliceScore : 0;
      const previousBobScore = previous ? previous.bobScore : 0;
      const opponent = step.player === "Alice" ? "Bob" : "Alice";
      const playerGain = step.player === "Alice" ? step.alice : step.bob;
      const playerScore = step.player === "Alice" ? step.aliceScore : step.bobScore;
      const opponentScore = step.k > 0 ? (opponent === "Alice" ? previousAliceScore : previousBobScore) : 0;
      const opponentNote = step.k > 0 ? t(" (คงเดิม)", " (unchanged)") : t(" (ยังไม่เลือก)", " (not picked yet)");
      kicker.textContent = t(`ขั้น ${step.rank} / ${step.n} · ${step.player}`, `Step ${step.rank} / ${step.n} · ${step.player}`);
      stepTitle.textContent = t(
        `ก้อน #${step.index} — A ${step.alice} / B ${step.bob} · a+b ${step.sum}`,
        `Stone #${step.index} — A ${step.alice} / B ${step.bob} · a+b ${step.sum}`,
      );
      stepBody.textContent = t(
        `${step.player} หิบก้อนนี้เพราะ a+b = ${step.sum} สูงสุดจากหินที่เหลือ ${step.remainingCount + 1} ก้อน ${step.player} ได้ ${step.player === "Alice" ? step.alice : step.bob} แต้ม และกัน ${opponent} ไม่ให้ ${step.player === "Alice" ? step.bob : step.alice} แต้ม${step.k > 0 ? ` สะสม Alice ${step.aliceScore} Bob ${step.bobScore} (ต่าง ${step.difference})` : ""} ไม่ใช่เลือกเฉพาะ ${step.player === "Alice" ? "a" : "b"} สูงสุด เพราะ ${opponent} ได้ ${step.player === "Alice" ? "b" : "a"} ของก้อนนี้ด้วย`,
        `${step.player} picks this stone because a+b = ${step.sum} is the largest among the ${step.remainingCount + 1} remaining stones. ${step.player} gains ${step.player === "Alice" ? step.alice : step.bob} and denies ${opponent} ${step.player === "Alice" ? step.bob : step.alice}.${step.k > 0 ? ` Running Alice ${step.aliceScore}, Bob ${step.bobScore} (difference ${step.difference}).` : ""} Picking only the largest ${step.player === "Alice" ? "a" : "b"} is not enough because ${opponent} gets the ${step.player === "Alice" ? "b" : "a"} value of this stone.`,
      );
      stepMath.textContent = t(
        `a[${step.index}] + b[${step.index}] = ${step.sum}\n${step.player} ${step.k > 0 ? (step.player === "Alice" ? previousAliceScore : previousBobScore) : 0} + ${playerGain} = ${playerScore} · ${opponent} ${opponentScore}${opponentNote}`,
        `a[${step.index}] + b[${step.index}] = ${step.sum}\n${step.player} ${step.k > 0 ? (step.player === "Alice" ? previousAliceScore : previousBobScore) : 0} + ${playerGain} = ${playerScore} · ${opponent} ${opponentScore}${opponentNote}`,
      );
      candidates.replaceChildren(
        ...step.candidateOrder.map(
          (index, rank) =>
            candidateRow(step.picks[step.k + rank], rank + 1, rank === 0 ? t("เลือก", "chosen") : "", rank === 0),
        ),
      );
      return;
    }

    const diff = step.difference;
    kicker.textContent = t("ผลลัพธ์", "Result");
    stepTitle.textContent = t(`Alice ${step.aliceScore} ต่อ Bob ${step.bobScore}`, `Alice ${step.aliceScore} vs Bob ${step.bobScore}`);
    stepBody.textContent = t(
      `${winnerText(step.winner)} ด้วยต่าง ${Math.abs(diff)}${step.tie ? " (คะแนนเท่ากัน)" : ""} Alice ชนะไหม? → ${step.answer} ทุกก้อนให้ประโยชน์รวม a+b ต่อคู่แข่ง การหยิบก้อนที่มากที่สุดทุกครั้งจึงดีที่สุด ถ้า a+b เท่ากันการสลับลำดับไม่เปลี่ยนผลต่าง`,
      `${winnerText(step.winner)} by a margin of ${Math.abs(diff)}${step.tie ? " (tied)" : ""} Does Alice win? → ${step.answer} Every stone is worth a+b against the opponent, so taking the largest each time is best; tied a+b values can be reordered without changing the final difference.`,
    );
    stepMath.textContent = t(
      `Alice ${step.aliceScore} − Bob ${step.bobScore} = ${diff} → ${step.answer}${step.tie ? "\nเสมอ: Alice ไม่ชนะ (false)" : ""}`,
      `Alice ${step.aliceScore} − Bob ${step.bobScore} = ${diff} → ${step.answer}${step.tie ? "\nTie: Alice does not win (false)" : ""}`,
    );

    const resultScores = element("div", "sgvi-result-scores");
    const scoreItem = (label, value) => {
      const item = element("div");
      item.append(element("span", "", label), element("strong", "", String(value)));
      return item;
    };
    resultScores.append(
      scoreItem(t("Alice", "Alice"), step.aliceScore),
      scoreItem(t("Bob", "Bob"), step.bobScore),
      scoreItem(t("ต่าง", "Difference"), Math.abs(diff)),
    );
    resultBox.classList.toggle("is-tie", step.tie);
    resultBox.replaceChildren(
      element("p", "sgvi-result-line", t(`${winnerText(step.winner)} · ${step.aliceScore} ต่อ ${step.bobScore}`, `${winnerText(step.winner)} · ${step.aliceScore} to ${step.bobScore}`)),
      resultScores,
      element("p", "sgvi-result-answer", t(`Alice ชนะไหม? → ${step.answer}`, `Does Alice win? → ${step.answer}`)),
      ...(step.tie
        ? [element("p", "sgvi-result-note", t("คะแนนเท่ากัน Alice ไม่ชนะ → false", "Scores are tied, so Alice does not win → false."))]
        : []),
      element(
        "p",
        "sgvi-result-proof",
        t(
          "เหตุผล: การหยิบก้อน i ให้ประโยชน์ a[i]+b[i] ต่อคู่แข่ง เลือกก้อนที่มากที่สุดทุกครั้งจึงดีที่สุด; ลำดับของก้อนที่มี a+b เท่ากันไม่เปลี่ยนผลต่าง",
          "Why: a stone is worth a[i]+b[i] against the opponent, so taking the largest each time is best; the order of tied a+b values does not change the final difference.",
        ),
      ),
    );
    candidates.replaceChildren(
      element("p", "sgvi-empty", t("ดูลำดับหยิบเต็มและคะแนนสะสมด้านบน", "See the full pick order and running scores above.")),
    );
  }

  function renderLog() {
    logList.replaceChildren(
      ...steps.map((entry, index) => {
        const button = element("button", `sgvi-log-chip${index === stepIndex ? " is-current" : ""}`);
        button.type = "button";
        button.textContent =
          entry.kind === "intro"
            ? t("เริ่ม", "Start")
            : entry.kind === "done"
              ? t("ผล", "Result")
              : t(`ก้อน #${entry.index}`, `Stone #${entry.index}`);
        button.setAttribute(
          "aria-label",
          t(
            `ขั้นที่ ${index + 1}: ${entry.kind === "intro" ? "เริ่มต้น" : entry.kind === "done" ? `ผลลัพธ์ ${winnerText(entry.winner)}` : `หยิบก้อน #${entry.index} โดย ${entry.player}`}`,
            `Step ${index + 1}: ${entry.kind === "intro" ? "start" : entry.kind === "done" ? `result ${winnerText(entry.winner)}` : `${entry.player} picks stone #${entry.index}`}`,
          ),
        );
        button.addEventListener("click", () => showStep(index));
        return button;
      }),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";

    renderStats(step);
    renderStones(step);
    renderQueue(step);
    renderStepCard(step);
    renderLog();

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    setStatus(
      shell,
      done
        ? t(`ผลลัพธ์ · ${winnerText(step.winner)} ${step.aliceScore} ต่อ ${step.bobScore}`, `Result · ${winnerText(step.winner)} ${step.aliceScore} to ${step.bobScore}`)
        : t(
            `ขั้น ${stepIndex + 1} / ${steps.length} · ${step.kind === "intro" ? "เริ่มต้น" : step.kind === "pick" ? `${step.player} หิบก้อน #${step.index}` : "สรุปผล"}`,
            `Step ${stepIndex + 1} / ${steps.length} · ${step.kind === "intro" ? "start" : step.kind === "pick" ? `${step.player} picks stone #${step.index}` : "result"}`,
          ),
      done ? "success" : "",
    );
  }
}