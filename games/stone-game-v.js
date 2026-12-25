import {
  DEFAULT_VALUES,
  MAX_N,
  MAX_VALUE,
  MIN_N,
  MIN_VALUE,
  buildStoneGameSteps,
  randomizeBoard,
  parseScore,
} from "./stone-game-v-core.js";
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
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 1000;

function statBox(label, value, accent = false) {
  const item = element("div", `sgv-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "sgv-stat-label", label), element("strong", "sgv-stat-value", value));
  return item;
}

function stoneChip(value, index, state) {
  const chip = element("div", `sgv-stone is-${state}`);
  chip.append(
    element("span", "sgv-stone-index", String(index)),
    element("strong", "sgv-stone-value", String(value)),
  );
  return chip;
}

function legendItem(state, label) {
  const item = element("span", `sgv-legend-item is-${state}`);
  item.append(element("span", "sgv-legend-swatch"), element("span", "sgv-legend-label", label));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game V", "Stone Game V"),
    description: t(
      "Alice แบ่งแถวหินเป็นสองส่วน Bob ทิ้งฝั่งที่ผลรวมมากกว่า (ถ้าเท่ากัน Alice เลือกได้) และได้คะแนนตามฝั่งที่เหลือ วนต่อจนเหลือหินก้อนเดียว จงหาคะแนนรวมสูงสุดของ Alice",
      "Alice splits the row into two non-empty parts, Bob discards the higher-sum side (Alice chooses on a tie), and Alice scores the kept side. Repeat until one stone remains; maximize Alice's total.",
    ),
  });

  let values = [...DEFAULT_VALUES];
  let maxN = MAX_N;
  let maxValue = MAX_VALUE;
  let steps = buildStoneGameSteps(values);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "sgv-stats");
  const stonePanel = element("section", "sgv-stone-panel");
  const stoneTitle = element("p", "sgv-panel-title", t("แถวหินปัจจุบัน", "Current row"));
  const stoneChips = element("div", "sgv-stones");
  const stoneLegend = element("div", "sgv-stone-legend");
  const stoneSummary = element("div", "sgv-stone-summary");
  stonePanel.append(stoneTitle, stoneChips, stoneLegend, stoneSummary);

  const originalPanel = element("section", "sgv-stone-panel is-original");
  const originalTitle = element("p", "sgv-panel-title", t("กองหินดั้งเดิม", "Original row"));
  const originalChips = element("div", "sgv-stones sgv-original-stones");
  const originalNote = element("p", "sgv-original-note");
  originalPanel.append(originalTitle, originalChips, originalNote);

  const tableScroll = element("div", "sgv-table-scroll");
  const table = element("div", "sgv-table");
  const tableCaption = element("div", "sgv-table-caption");
  tableScroll.append(table);

  const stepCard = element("section", "sgv-step-card");
  const stepKicker = element("p", "sgv-kicker");
  const stepTitle = element("h3", "sgv-step-title");
  const stepBody = element("p", "sgv-step-body");
  const candidateList = element("div", "sgv-candidates");
  const stepMath = element("p", "sgv-step-math");
  stepCard.append(stepKicker, stepTitle, stepBody, candidateList, stepMath);

  const pathPanel = element("section", "sgv-path-panel");
  const pathTitle = element("p", "sgv-panel-title", t("เส้นทางที่ดีที่สุด", "Best path"));
  const pathList = element("div", "sgv-path-list");
  const pathSummary = element("div", "sgv-path-summary");
  pathPanel.append(pathTitle, pathList, pathSummary);
  pathPanel.hidden = true;

  const logSection = element("section", "sgv-log-section");
  const logTitle = element("p", "sgv-log-title", t("ลำดับขั้น (คลิกเพื่อข้ามไปขั้นนั้น)", "Steps (click to jump)"));
  const logList = element("div", "sgv-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, originalPanel, stonePanel, tableScroll, tableCaption, stepCard, pathPanel, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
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
    t("แนวคิด", "Approach"),
    t("แบ่งแล้วเลือกฝั่งที่เหลือ", "Split, then keep the remaining side"),
    t(
      "ในแต่ละรอบ Alice แบ่งช่วงปัจจุบันเป็นซ้ายและขวาที่ไม่ว่าง Bob ทิ้งฝั่งที่ผลรวมมากกว่า ถ้าเท่ากัน Alice เลือกได้ Alice ได้คะแนนตามฝั่งที่เหลือ แล้วเล่นต่อกับช่วงนั้น ใช้ DP ช่วง: dp[i][j] คือคะแนนสูงสุดจาก [i,j] ลองทุก k เปรียบเทียบ keptSum + dp[kept] และเลือกจุดแบ่งที่ดีที่สุด",
      "Each round Alice splits the current interval into non-empty left and right rows. Bob discards the higher-sum side; on a tie Alice chooses. Alice scores the kept side and plays on with it. Use interval DP: dp[i][j] is Alice's best score on [i,j]; try every k, compare keptSum + dp[kept], and choose the best split.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ตาราง DP n x n", "n x n DP table"),
    t("n = จำนวนหิน", "n = number of stones"),
    [
      [t("เวลา", "Time"), "O(n^3)", t("ช่วง x จุดแบ่ง", "intervals x splits")],
      [t("หน่วยความจำ", "Space"), "O(n^2)", t("ตาราง dp", "the dp table")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("จำนวนหินและค่าหิน", "Stone count and values"),
  );
  const maxNField = labelledInput(t(`เพดานจำนวนหิน (${MIN_N}–${MAX_N})`, `Max stones (${MIN_N}–${MAX_N})`), {
    type: "number",
    value: maxN,
    min: MIN_N,
    max: MAX_N,
    step: 1,
  });
  const maxValueField = labelledInput(t(`เพดานค่าหิน (${MIN_VALUE}–${MAX_VALUE})`, `Max stone value (${MIN_VALUE}–${MAX_VALUE})`), {
    type: "number",
    value: maxValue,
    min: MIN_VALUE,
    max: MAX_VALUE,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply & restart"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description",
    t(
      "ค่าที่เลือกใช้เป็นขอบเขตบนของการสุ่ม n = 1 ถูกต้องและให้คะแนน 0 ข้อสอบจริงยอมรับ n ถึง 500 แต่เกมนี้จำกัดที่ 12 เพื่อให้ตารางอ่านง่าย",
      "The values are upper bounds for random draws; n = 1 is valid and scores 0. The original problem allows n up to 500, but this game caps it at 12 to keep the table readable.",
    ),
  );
  maxNField.input.addEventListener("input", () => maxNField.input.setCustomValidity(""));
  maxValueField.input.addEventListener("input", () => maxValueField.input.setCustomValidity(""));
  settings.append(maxNField.label, maxValueField.label, settingsHint, applyButton);

  const answerCheck = answerPanel(shell, {
    title: t("คะแนนสูงสุดของ Alice", "Alice's maximum score"),
    label: t("คะแนนรวมของ Alice (จำนวนเต็ม)", "Alice's total score (whole number)"),
    placeholder: t("เช่น 18", "e.g. 18"),
    type: "number",
    min: 0,
    max: 1000000,
    step: 1,
    validate(raw) {
      const total = steps.at(-1).total;
      const parsed = parseScore(raw, total);
      if (!parsed.ok) {
        const messages = {
          empty: t("ใส่คะแนนจำนวนเต็มให้ถูกก่อน", "Enter a whole number first."),
          integer: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use a whole number only."),
          range: t(`คะแนนต้องอยู่ระหว่าง 0 และ ${total}`, `The score must be between 0 and ${total}.`),
        };
        return { ok: false, message: messages[parsed.code] };
      }
      const answer = steps.at(-1).answer;
      if (parsed.value !== answer) {
        return {
          ok: false,
          message: t("ยังไม่ใช่คะแนนสูงสุด ลองดูตารางและเส้นทางอีกครั้ง", "Not the maximum score yet — check the table and the path."),
        };
      }
      return {
        ok: true,
        message: t(`คะแนนสูงสุดคือ ${answer} — ตอบถูกต้อง!`, `The maximum score is ${answer} — correct!`),
      };
    },
  });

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
      return;
    }
    if (stepIndex >= steps.length - 1) {
      stepIndex = 0;
      answerCheck.reset();
      clearFeedback(shell);
    }
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (steps[stepIndex].kind !== "done") clearFeedback(shell);
      render();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
    render();
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    if (steps[stepIndex].kind !== "done") clearFeedback(shell);
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    if (!answerCheck.isSolved()) clearFeedback(shell);
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answerCheck.reset();
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    const board = randomizeBoard(Math.random, maxN, maxValue);
    values = board.values;
    rebuild();
  }

  function rebuild() {
    steps = buildStoneGameSteps(values);
    stepIndex = 0;
    answerCheck.reset();
    clearFeedback(shell);
    render();
  }

  function applySettings() {
    const nextMaxN = maxNField.input.valueAsNumber;
    const nextMaxValue = maxValueField.input.valueAsNumber;
    maxNField.input.setCustomValidity(
      Number.isInteger(nextMaxN) && nextMaxN >= MIN_N && nextMaxN <= MAX_N
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_N}–${MAX_N}`, `Enter a whole number from ${MIN_N} to ${MAX_N}.`),
    );
    maxValueField.input.setCustomValidity(
      Number.isInteger(nextMaxValue) && nextMaxValue >= MIN_VALUE && nextMaxValue <= MAX_VALUE
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_VALUE}–${MAX_VALUE}`, `Enter a whole number from ${MIN_VALUE} to ${MAX_VALUE}.`),
    );
    if (!maxNField.input.reportValidity() || !maxValueField.input.reportValidity()) {
      setStatus(shell, t("การตั้งค่าไม่ถูก ใช้ค่าเดิมก่อน", "Invalid settings — keeping the current board."), "error");
      return;
    }
    stopAuto();
    maxN = nextMaxN;
    maxValue = nextMaxValue;
    const board = randomizeBoard(Math.random, maxN, maxValue);
    values = board.values;
    rebuild();
  }

  function renderStone(step) {
    stonePanel.dataset.kind = step.kind;
    stoneChips.replaceChildren();
    stoneLegend.replaceChildren();

    if (step.kind === "intro") {
      for (let index = 0; index < step.n; index += 1) {
        stoneChips.append(stoneChip(step.values[index], index, "plain"));
      }
      stoneLegend.append(legendItem("plain", t("หินในแถว", "Stone in the row")));
      stoneSummary.textContent = t(
        `ทั้งแถว ${step.n} ก้อน · ผลรวม ${step.total} · ยังไม่เริ่มแบ่ง`,
        `Full row: ${step.n} stones · total ${step.total} · no split yet`,
      );
      return;
    }

    if (step.kind === "cell") {
      if (step.base) {
        stoneChips.append(stoneChip(step.values[step.i], step.i, "kept"));
        stoneLegend.append(legendItem("kept", t("เหลือหิน 1 ก้อน", "One stone left")));
        stoneSummary.textContent = t(
          `ช่วง [${step.i}, ${step.i}] · เหลือหิน 1 ก้อน · dp = 0`,
          `Interval [${step.i}, ${step.i}] · one stone left · dp = 0`,
        );
        return;
      }

      const best = step.splits.find((split) => split.k === step.bestK);
      const leftChips = [];
      const rightChips = [];
      for (let index = step.i; index <= best.k; index += 1) {
        let state = best.keptSide === "left" ? "kept" : "discarded";
        if (best.sumsEqual) state = best.chosenSide === "left" ? "kept" : "alternative";
        leftChips.push(stoneChip(step.values[index], index, state));
      }
      for (let index = best.k + 1; index <= step.j; index += 1) {
        let state = best.keptSide === "right" ? "kept" : "discarded";
        if (best.sumsEqual) state = best.chosenSide === "right" ? "kept" : "alternative";
        rightChips.push(stoneChip(step.values[index], index, state));
      }
      const divider = element("div", "sgv-stone-divider", `k=${best.k}`);
      stoneChips.append(...leftChips, divider, ...rightChips);
      stoneLegend.append(
        legendItem("kept", t("เก็บ (kept)", "Kept")),
        legendItem("discarded", t("ทิ้ง (discarded)", "Discarded")),
      );
      if (best.sumsEqual) stoneLegend.append(legendItem("alternative", t("ทางเลือก (alternative)", "Alternative")));

      const action = best.sumsEqual
        ? t("ผลรวมเท่ากัน Alice เลือกฝั่งที่ให้คะแนนมากกว่า", "The sums tie, so Alice chooses the side with the better score")
        : best.keptSide === "left"
          ? t("Bob ทิ้งขวา Alice เก็บซ้าย", "Bob discards the right, Alice keeps the left")
          : t("Bob ทิ้งซ้าย Alice เก็บขวา", "Bob discards the left, Alice keeps the right");
      stoneSummary.textContent = t(
        `ช่วง [${step.i}, ${step.j}] · แบ่ง k=${best.k} · ซ้าย ${best.leftSum} ขวบ ${best.rightSum} · ${action} · เก็บ ${best.keptSum} + dp[${best.next[0]}][${best.next[1]}] = ${best.score}`,
        `Interval [${step.i}, ${step.j}] · cut k=${best.k} · left ${best.leftSum}, right ${best.rightSum} · ${action} · keep ${best.keptSum} + dp[${best.next[0]}][${best.next[1]}] = ${best.score}`,
      );
      return;
    }

    const finalIndex = step.path.length > 0 ? step.path.at(-1).next[0] : 0;
    for (let index = 0; index < step.n; index += 1) {
      stoneChips.append(stoneChip(step.values[index], index, index === finalIndex ? "final" : "discarded"));
    }
    stoneLegend.append(
      legendItem("discarded", t("ทิ้ง (discarded)", "Discarded")),
      legendItem("final", t("เหลือในตอนสิ้นสุด (final)", "Final stone")),
    );
    stoneSummary.textContent = t(
      step.rounds === 0
        ? `เริ่มด้วยหิน 1 ก้อนที่ตำแหน่ง ${finalIndex} · ไม่มีการแบ่ง · คะแนน 0`
        : `ทั้งแถว ${step.n} ก้อน · ทิ้ง ${step.n - 1} ก้อน · เหลือหินที่ตำแหน่ง ${finalIndex} · คะแนนรวม ${step.answer} จาก ${step.rounds} รอบ`,
      step.rounds === 0
        ? `Started with one stone at position ${finalIndex} · no splits · score 0`
        : `Full row: ${step.n} stones · ${step.n - 1} discarded · final stone at ${finalIndex} · total ${step.answer} from ${step.rounds} round(s)`,
    );
  }

  function renderOriginal(step) {
    const finalIndex = step.kind === "done" && step.path.length > 0 ? step.path.at(-1).next[0] : 0;
    const range = step.kind === "intro" ? [0, step.n - 1] : step.kind === "cell" ? [step.i, step.j] : [finalIndex, finalIndex];
    const [start, end] = range;
    originalChips.replaceChildren();
    for (let index = 0; index < step.n; index += 1) {
      originalChips.append(stoneChip(step.values[index], index, index >= start && index <= end ? "in-range" : "outside"));
    }
    originalNote.textContent = t(
      step.kind === "intro"
        ? `ทั้งแถว [0, ${step.n - 1}] · ค่าเดิมทุกก้อน`
        : step.kind === "cell"
          ? `ช่วงที่เหลือ [${start}, ${end}] ถูกไฮไลต์ · ค่าเดิมทุกก้อน`
          : `หินสุดท้ายอยู่ตำแหน่ง ${finalIndex} · ค่าเดิมทุกก้อน`,
      step.kind === "intro"
        ? `Whole row [0, ${step.n - 1}] · original values`
        : step.kind === "cell"
          ? `Current range [${start}, ${end}] highlighted · original values`
          : `Final stone at ${finalIndex} · original values`,
    );
  }

  function renderTable(step) {
    const size = step.n;
    const valueAt = (row, column) =>
      step.kind === "done" ? step.dp[row][column] : step.tableAfter[row][column];
    const bestSplit = step.kind === "cell" ? step.splits.find((split) => split.k === step.bestK) : null;
    const used = new Set();
    const alternative = new Set();
    if (bestSplit) {
      used.add(`${bestSplit.next[0]},${bestSplit.next[1]}`);
      if (bestSplit.sumsEqual) {
        const other = bestSplit.chosenSide === "left" ? [bestSplit.k + 1, step.j] : [step.i, bestSplit.k];
        alternative.add(`${other[0]},${other[1]}`);
      }
    }
    const pathIntervals = new Set(
      (step.kind === "done" ? step.path : []).map((round) => `${round.i},${round.j}`),
    );

    table.style.setProperty("--sgv-cols", String(size + 1));
    const nodes = [element("div", "sgv-corner", "")];
    for (let column = 0; column < size; column += 1) nodes.push(element("div", "sgv-head", String(column)));

    for (let row = 0; row < size; row += 1) {
      nodes.push(element("div", "sgv-rowhead", String(row)));
      for (let column = 0; column < size; column += 1) {
        let classes = "sgv-cell";
        let text = "";
        let state = null;

        if (step.kind === "cell") {
          if (row === step.i && column === step.j) state = "current";
          else if (used.has(`${row},${column}`)) state = "used";
          else if (alternative.has(`${row},${column}`)) state = "alternative";
          else if (row === column) state = "diagonal";
          else if (row > column) state = "empty";
          else if (column - row === 1) state = "base";
          else if (column - row <= step.length) state = "value";
          else state = "pending";
        } else {
          if (row === column) state = "diagonal";
          else if (row > column) state = "empty";
          else if (step.kind === "intro") state = column - row === 1 ? "base" : "pending";
          else if (column - row === 1) state = "base";
          else if (row === 0 && column === size - 1) state = "answer";
          else if (pathIntervals.has(`${row},${column}`)) state = "path";
          else state = "value";
        }

        if (state === "diagonal") {
          classes += " is-diagonal";
          text = "0";
        } else if (state === "empty") {
          classes += " is-empty";
        } else if (state === "base") {
          classes += " is-base";
          text = "0";
        } else if (state === "pending") {
          classes += " is-pending";
          text = "–";
        } else {
          text = String(valueAt(row, column));
          if (state === "current") classes += " is-current";
          else if (state === "used") classes += " is-used";
          else if (state === "alternative") classes += " is-alternative";
          else if (state === "answer") classes += " is-answer";
          else if (state === "path") classes += " is-path";
        }
        nodes.push(element("div", classes, text));
      }
    }
    table.replaceChildren(...nodes);
    tableCaption.textContent = t(
      `ดัชนี:ค่า — ${step.values.map((value, index) => `${index}:${value}`).join(" · ")}`,
      `index:value — ${step.values.map((value, index) => `${index}:${value}`).join(" · ")}`,
    );
  }

  function candidateRow(step, split) {
    const isBest = split.isBest;
    const isPicked = split.k === step.bestK;
    const row = element("div", "sgv-candidate");
    if (isBest) row.classList.add("is-best");
    if (isPicked) row.classList.add("is-picked");
    if (isBest && !isPicked) row.classList.add("is-tied");

    const head = element("div", "sgv-candidate-head");
    head.append(
      element("span", "sgv-candidate-k", `k=${split.k}`),
      element("span", "sgv-candidate-sep", " · "),
      element("span", "sgv-candidate-pos", t(`ระหว่าง ${split.k} กับ ${split.k + 1}`, `between ${split.k} and ${split.k + 1}`)),
    );

    const details = element("div", "sgv-candidate-details");
    if (split.sumsEqual) {
      const leftChoice = element("div", `sgv-choice${split.chosenSide === "left" ? " is-chosen" : ""}`);
      leftChoice.append(
        element("span", "sgv-choice-label", t("เลือกซ้าย", "Keep left")),
        element("span", "sgv-choice-expr", `${split.leftSum} + dp[${step.i}][${split.k}]`),
        element("strong", "sgv-choice-value", String(split.leftScore)),
      );
      const rightChoice = element("div", `sgv-choice${split.chosenSide === "right" ? " is-chosen" : ""}`);
      rightChoice.append(
        element("span", "sgv-choice-label", t("เลือกขวา", "Keep right")),
        element("span", "sgv-choice-expr", `${split.rightSum} + dp[${split.k + 1}][${step.j}]`),
        element("strong", "sgv-choice-value", String(split.rightScore)),
      );
      details.append(leftChoice, rightChoice);
      if (split.choiceTie) {
        details.append(element("span", "sgv-choice-tie", t("สองทางให้คะแนนเท่ากัน", "Both choices score the same")));
      }
    } else {
      const kept = element("div", `sgv-choice${split.keptSide === "left" ? " is-chosen" : ""}`);
      kept.append(
        element("span", "sgv-choice-label", split.keptSide === "left" ? t("เก็บซ้าย", "Keep left") : t("เก็บขวา", "Keep right")),
        element(
          "span",
          "sgv-choice-expr",
          split.keptSide === "left"
            ? `${split.leftSum} + dp[${step.i}][${split.k}]`
            : `${split.rightSum} + dp[${split.k + 1}][${step.j}]`,
        ),
        element("strong", "sgv-choice-value", String(split.score)),
      );
      const discarded = element("div", "sgv-choice is-discarded");
      discarded.append(
        element("span", "sgv-choice-label", split.discardedSide === "left" ? t("ทิ้งซ้าย", "Discard left") : t("ทิ้งขวา", "Discard right")),
        element("span", "sgv-choice-expr", String(split[split.discardedSide === "left" ? "leftSum" : "rightSum"])),
        element("strong", "sgv-choice-value", ""),
      );
      details.append(kept, discarded);
    }

    const total = element("div", "sgv-candidate-total", String(split.score));
    const badge = element("span", "sgv-candidate-badge");
    if (isPicked) badge.textContent = t("เลือก", "chosen");
    else if (isBest) badge.textContent = t("เท่ากัน", "tied");
    else if (split.sumsEqual) badge.textContent = t("Alice เลือก", "Alice chooses");
    else badge.textContent = "";
    if (split.choiceTie) badge.textContent = t("สองทางเท่ากัน", "choice tie");

    row.append(head, details, total, badge);
    return row;
  }

  function renderStepCard(step) {
    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(`หิน ${step.n} ก้อน: ${step.values.join(", ")}`, `${step.n} stones: ${step.values.join(", ")}`);
      stepBody.textContent = t(
        "Alice แบ่งแถวเป็นสองส่วนที่ไม่ว่าง Bob ทิ้งฝั่งที่ผลรวมมากกว่า ถ้าเท่ากัน Alice เลือกได้ และ Alice ได้คะแนนตามฝั่งที่เหลือ วนต่อจนเหลือหิน 1 ก้อน เริ่มด้วยคะแนน 0 จงหาคะแนนรวมสูงสุดของ Alice",
        "Alice splits the row into two non-empty parts. Bob discards the higher-sum side; on a tie Alice chooses. Alice scores the kept side, and the game repeats with the remaining row until one stone is left. Alice starts at 0; maximize her total.",
      );
      stepMath.textContent = "dp[i][j] = max over k of (keptSum + dp[kept])\ndp[i][i] = 0";
      candidateList.replaceChildren();
      return;
    }

    if (step.kind === "cell") {
      stepKicker.textContent = t(
        `ขั้น ${stepIndex} · ช่วง [${step.i}, ${step.j}] · ความยาว ${step.length}`,
        `Step ${stepIndex} · interval [${step.i}, ${step.j}] · length ${step.length}`,
      );
      if (step.base) {
        stepTitle.textContent = t("ฐาน: เหลือหิน 1 ก้อน", "Base: one stone left");
        stepBody.textContent = t(
          "หินก้อนเดิมไม่สามารถแบ่งได้ dp[i][i] = 0 และไม่มีคะแนนเพิ่ม",
          "A single stone cannot be split, so dp[i][i] = 0 and no score is added.",
        );
        stepMath.textContent = `dp[${step.i}][${step.j}] = 0`;
        candidateList.replaceChildren();
        return;
      }

      const best = step.splits.find((split) => split.k === step.bestK);
      stepTitle.textContent = t(
        `ช่วง [${step.i}, ${step.j}] ค่า ${step.values.slice(step.i, step.j + 1).join(", ")} — เลือกจุดแบ่งที่ดีที่สุด`,
        `Interval [${step.i}, ${step.j}] = ${step.values.slice(step.i, step.j + 1).join(", ")} — choose the best split`,
      );
      stepBody.textContent = t(
        `เทียบจุดแบ่ง k=${step.bestK}: ซ้าย ${best.leftSum} ขวบ ${best.rightSum} · ${best.sumsEqual ? "ผลรวมเท่ากัน Alice เลือกฝั่งที่ให้ผลดีกว่า" : best.keptSide === "left" ? "Bob ทิ้งขวา Alice เก็บซ้าย" : "Bob ทิ้งซ้าย Alice เก็บขวา"} · เก็บ ${best.keptSum} + dp[${best.next[0]}][${best.next[1]}] = ${best.score} · เลือก k=${step.bestK}${step.tied.length > 1 ? ` (ซ้ายสุดของ ${step.tied.length} จุดที่เท่ากัน)` : ""}`,
        `Compare k=${step.bestK}: left ${best.leftSum}, right ${best.rightSum} · ${best.sumsEqual ? "the sums tie, so Alice chooses the side with the better future" : best.keptSide === "left" ? "Bob discards the right, Alice keeps the left" : "Bob discards the left, Alice keeps the right"} · keep ${best.keptSum} + dp[${best.next[0]}][${best.next[1]}] = ${best.score} · chosen k=${step.bestK}${step.tied.length > 1 ? ` (leftmost of ${step.tied.length} tied splits)` : ""}`,
      );
      candidateList.replaceChildren(...step.splits.map((split) => candidateRow(step, split)));

      const expressions = step.splits.map((split) =>
        split.sumsEqual
          ? `max(${split.leftSum} + dp[${step.i}][${split.k}], ${split.rightSum} + dp[${split.k + 1}][${step.j}])`
          : split.keptSide === "left"
            ? `${split.leftSum} + dp[${step.i}][${split.k}]`
            : `${split.rightSum} + dp[${split.k + 1}][${step.j}]`,
      );
      stepMath.textContent = `dp[${step.i}][${step.j}] = max(${expressions.join(", ")}) = ${step.bestValue}`;
      if (step.tied.length > 1) {
        stepMath.textContent += ` · ${t(
          `เลือก k=${step.bestK} (ซ้ายสุดของ ${step.tied.length} จุดที่เท่ากัน)`,
          `using k=${step.bestK} (leftmost of ${step.tied.length} tied splits)`,
        )}`;
      }
      return;
    }

    stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
    stepTitle.textContent = t(`คะแนนสูงสุดของ Alice = ${step.answer}`, `Alice's maximum score = ${step.answer}`);
    if (step.rounds === 0) {
      stepBody.textContent = t(
        "เริ่มด้วยหิน 1 ก้อน ไม่มีการแบ่งและไม่มีคะแนนเพิ่ม คำตอบคือ 0",
        "Started with one stone; there are no splits and no score, so the answer is 0.",
      );
      stepMath.textContent = "dp[0][0] = 0";
    } else {
      stepBody.textContent = t(
        `ช่วงทั้งแถว [0, ${step.n - 1}] ให้คะแนนรวมสูงสุด ${step.answer} จาก ${step.rounds} รอบ ผลรวมของฝั่งที่เก็บคือ ${step.path.map((round) => round.keptSum).join(" + ")} = ${step.answer}`,
        `The whole row [0, ${step.n - 1}] has maximum score ${step.answer} in ${step.rounds} round(s); the kept sums add up: ${step.path.map((round) => round.keptSum).join(" + ")} = ${step.answer}.`,
      );
      stepMath.textContent = `dp[0][${step.n - 1}] = ${step.answer}\n${step.path.map((round) => round.keptSum).join(" + ")} = ${step.answer}`;
    }
    showFeedback(shell, "success", t(`สรุป · คะแนนสูงสุดของ Alice คือ ${step.answer}`, `Result · Alice's maximum score is ${step.answer}`));
  }

  function renderPath(step) {
    pathPanel.hidden = step.kind !== "done";
    if (step.kind !== "done") {
      pathList.replaceChildren();
      pathSummary.replaceChildren();
      return;
    }
    if (step.rounds === 0) {
      pathList.replaceChildren(
        element("p", "sgv-path-empty", t("เริ่มด้วยหิน 1 ก้อน ไม่มีการแบ่ง คะแนน 0", "Started with one stone; no splits, score 0.")),
      );
      pathSummary.replaceChildren();
      return;
    }
    pathList.replaceChildren(
      ...step.path.map((round) => {
        const row = element("div", "sgv-path-row");
        const head = element("div", "sgv-path-head");
        head.append(
          element("span", "sgv-path-round", t(`รอบ ${round.round}`, `Round ${round.round}`)),
          element("span", "sgv-path-interval", t(`ช่วง [${round.i}, ${round.j}] · k=${round.k}`, `Interval [${round.i}, ${round.j}] · k=${round.k}`)),
          element("span", "sgv-path-sums", t(`ซ้าย ${round.leftSum} · ขวบ ${round.rightSum}`, `Left ${round.leftSum} · right ${round.rightSum}`)),
        );
        const body = element("div", "sgv-path-body");
        body.append(
          element("span", "sgv-path-kept", t(`เก็บ ${round.keptSide === "left" ? "ซ้าย" : "ขวา"} ${round.keptSum}`, `Keep ${round.keptSide === "left" ? "left" : "right"} ${round.keptSum}`)),
          element("span", "sgv-path-cumulative", t(`สะสม ${round.cumulative}`, `Running ${round.cumulative}`)),
          element("span", "sgv-path-remaining", t(`เหลือ [${round.next[0]}, ${round.next[1]}]`, `Remaining [${round.next[0]}, ${round.next[1]}]`)),
        );
        row.append(head, body);
        return row;
      }),
    );
    pathSummary.replaceChildren(
      element(
        "strong",
        "sgv-path-total",
        t(`ผลรวมทั้งหมด = ${step.path.map((round) => round.keptSum).join(" + ")} = ${step.answer}`, `Total = ${step.path.map((round) => round.keptSum).join(" + ")} = ${step.answer}`),
      ),
    );
  }

  function renderLog() {
    logList.replaceChildren(
      ...steps.map((entry, index) => {
        const button = element("button", `sgv-log-chip${index === stepIndex ? " is-current" : ""}`);
        button.type = "button";
        button.textContent =
          entry.kind === "intro"
            ? t("เริ่ม", "Start")
            : entry.kind === "done"
              ? t("สรุป", "Result")
              : entry.base
                ? `[${entry.i},${entry.i}] base`
                : `[${entry.i},${entry.j}] k=${entry.bestK} → ${entry.bestValue}`;
        button.setAttribute(
          "aria-label",
          t(
            `ขั้นที่ ${index + 1}: ${entry.kind === "intro" ? "เริ่มต้น" : entry.kind === "done" ? `คะแนนสูงสุด ${entry.answer}` : entry.base ? `ฐาน [${entry.i},${entry.i}]` : `ช่วง [${entry.i},${entry.j}] ตัด k=${entry.bestK} ได้ ${entry.bestValue}`}`,
            `Step ${index + 1}: ${entry.kind === "intro" ? "start" : entry.kind === "done" ? `maximum score ${entry.answer}` : entry.base ? `base [${entry.i},${entry.i}]` : `interval [${entry.i},${entry.j}] cut k=${entry.bestK} scores ${entry.bestValue}`}`,
          ),
        );
        button.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          if (!answerCheck.isSolved()) clearFeedback(shell);
          render();
        });
        return button;
      }),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";

    statsRow.replaceChildren(
      statBox(t("จำนวนหิน", "Stones"), String(step.n)),
      statBox(t("ผลรวมค่าหิน", "Total value"), String(step.total)),
      statBox(
        done ? t("คะแนนสูงสุด", "Maximum score") : step.kind === "intro" ? t("คะแนนปัจจุบัน", "Current score") : t("dp ของช่วงนี้", "dp for this interval"),
        step.kind === "intro" ? "—" : done ? String(step.answer) : String(step.bestValue),
        done,
      ),
      statBox(
        t("ช่วงปัจจุบัน", "Current interval"),
        step.kind === "intro" ? t("ทั้งแถว", "Whole row") : done ? `[0, ${step.n - 1}]` : `[${step.i}, ${step.j}] · L${step.length}`,
      ),
    );

    renderStone(step);
    renderOriginal(step);
    renderTable(step);
    renderStepCard(step);
    renderPath(step);
    renderLog();

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`สรุป · คะแนนสูงสุดของ Alice ${step.answer}`, `Result · Alice's maximum score ${step.answer}`)
        : step.kind === "intro"
          ? t(`ขั้น 0 / ${steps.length - 1} · เริ่มต้น`, `Step 0 / ${steps.length - 1} · start`)
          : t(`ขั้น ${stepIndex} / ${steps.length - 1} · ช่วง [${step.i}, ${step.j}]`, `Step ${stepIndex} / ${steps.length - 1} · interval [${step.i}, ${step.j}]`),
      done ? "success" : "",
    );
  }

  render();
}