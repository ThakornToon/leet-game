import {
  MAX_K,
  MAX_N,
  MIN_K,
  MIN_N,
  buildSteps,
  randomizeParams,
} from "./knight-probability-core.js";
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

const AUTO_DELAY_MS = 1100;

function formatProbability(value) {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  if (value < 0.0001) return value.toExponential(1);
  return value.toFixed(4).replace(/\.?0+$/, "");
}

function formatPercent(value) {
  return `${(value * 100).toFixed(2)}%`;
}

function movesWord(count) {
  return count === 1 ? t("ก้าว", "move") : t("ก้าว", "moves");
}

function statChip(label, value, isAccent = false) {
  const item = element("div", `kp-stat${isAccent ? " is-accent" : ""}`);
  item.append(element("span", "kp-stat-label", label), element("strong", "kp-stat-value", value));
  return item;
}

function legendItem(kind, text) {
  const item = element("span", "kp-legend-item");
  item.append(element("span", `kp-legend-swatch ${kind}`), element("span", "", text));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Knight Probability in Chessboard", "Knight Probability in Chessboard"),
    description: t(
      "เดินม้า 8 ทิศทางเท่า ๆ กัน K ก้าว แล้วดูความน่าจะเป็นที่ม้ายังอยู่บนกระดาน n × n ทีละขั้น",
      "Move a knight with equal 1/8 probability in each of 8 directions for K moves, and watch the probability that it is still on the n × n board step by step.",
    ),
  });

  let params = { n: 5, k: 3, startRow: 0, startCol: 0 };
  let steps = buildSteps(params);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "kp-stats");

  const stepCard = element("section", "kp-step-card");
  const stepKicker = element("p", "kp-step-kicker", "");
  const stepTitle = element("h3", "kp-step-title", "");
  const stepBody = element("p", "kp-step-body", "");
  const stepMath = element("p", "kp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const stage = element("section", "kp-stage");
  const grid = element("div", "kp-grid");
  grid.setAttribute("role", "img");
  const fallPill = element("div", "kp-fall", "");
  stage.append(grid, fallPill);

  const legend = element("div", "kp-legend");
  legend.append(
    legendItem("is-start", t("จุดเริ่มต้น", "Start cell")),
    legendItem("is-hot", t("ช่องที่ความน่าจะเป็นสูงสุด", "Highest-probability cell")),
    legendItem("is-in", t("ได้รับในก้าวนี้", "Receives probability this move")),
    legendItem("is-empty", t("ไม่มีความน่าจะเป็น", "Zero probability")),
  );

  const logSection = element("section", "kp-log-section");
  const logTitle = element("p", "kp-log-title", t("ขั้นทีละก้าว (คลิกเพื่อข้ามไปขั้นนั้น)", "Step-by-step moves (click to jump)"));
  const logList = element("div", "kp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, stage, legend, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด DP", "DP idea"),
    t("ความน่าจะเป็นที่เหลือบนกระดาน", "Probability remaining on the board"),
    t(
      "เริ่มจากช่องเริ่มต้นด้วย P=1 ทุกก้าว ม้าแต่ละตัวมี 8 ทิศทางเท่า ๆ กัน (1/8) ช่องที่ได้รับมาจากเพื่อนบ้านบนกระดานบวกกันแล้วหาร 8 ส่วนที่ไปนอกกระดานถูกตัดออก",
      "Start with P=1 at the knight's cell. Each move, the 8 knight directions are equally likely (1/8); a cell's new probability is the sum of its on-board neighbors' old probabilities divided by 8, and mass that lands off-board is discarded.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เทียบวิธีคิด", "Compare approaches"),
    t("ใช้ตารางความน่าจะเป็น 2 มิติสลับรอบ ประหยัดกว่าการจำลองเส้นทางทุกเส้น", "A rolling 2D probability table is cheaper than simulating every path."),
    [
      [t("DP ความน่าจะเป็นสลับ", "Rolling probability DP"), "O(k · n²)", t("อัปเดต n² ช่องต่อก้าว", "Updates n² cells per move")],
      [t("ลองทุกเส้นทาง", "Brute-force DFS"), "O(8^k)", t("โตแบบเอกซ์โพเนนเชียล", "Exponential blow-up")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("ความน่าจะเป็นที่ยังอยู่บนกระดาน", "Probability of still being on the board"),
    placeholder: "0.0625",
    type: "number",
    min: 0,
    max: 1,
    step: "0.0001",
    variant: "button-outline",
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่ความน่าจะเป็นที่ยังอยู่บนกระดาน", "Enter the probability still on the board.") };
      }
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) {
        return { ok: false, message: t("ใส่ตัวเลขที่ถูกต้อง", "Enter a valid number.") };
      }
      if (parsed < 0 || parsed > 1) {
        return { ok: false, message: t("ความน่าจะเป็นต้องอยู่ระหว่าง 0 ถึง 1", "Probability must be between 0 and 1.") };
      }
      const expected = steps[steps.length - 1].remaining;
      const tolerance = Math.max(1e-9, expected * 1e-3);
      if (Math.abs(parsed - expected) > tolerance) {
        return {
          ok: false,
          message: t("ยังไม่ตรง ลองดูขั้นผลลัพธ์ให้ครบก่อน", "Not quite. Walk through to the result step first."),
        };
      }
      return {
        ok: true,
        message: t(
          `ถูกต้อง! ความน่าจะเป็นคือ ${formatProbability(expected)} (${formatPercent(expected)})`,
          `Correct! The probability is ${formatProbability(expected)} (${formatPercent(expected)}).`,
        ),
      };
    },
  });

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาดและจุดเริ่ม", "Board & start settings"),
    t("กำหนดขนาดกระดาน จำนวนก้าว และจุดเริ่มต้น", "Set board size, moves, and start"),
  );
  const nField = labelledInput(t(`ขนาดด้าน n (${MIN_N}–${MAX_N})`, `Board side n (${MIN_N}–${MAX_N})`), {
    type: "number",
    value: params.n,
    min: MIN_N,
    max: MAX_N,
    step: 1,
  });
  const kField = labelledInput(t(`จำนวนก้าว k (${MIN_K}–${MAX_K})`, `Number of moves k (${MIN_K}–${MAX_K})`), {
    type: "number",
    value: params.k,
    min: MIN_K,
    max: MAX_K,
    step: 1,
  });
  const startRowField = labelledInput(t("แถวเริ่มต้น", "Start row"), {
    type: "number",
    value: params.startRow,
    min: 0,
    max: params.n - 1,
    step: 1,
  });
  const startColField = labelledInput(t("คอลัมน์เริ่มต้น", "Start column"), {
    type: "number",
    value: params.startCol,
    min: 0,
    max: params.n - 1,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("ปรับค่าแล้วกดใช้จะสร้างโจทย์ใหม่ที่ขั้น 0", "Apply to build a new puzzle at step 0."),
  );
  const applySettingsButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and create new"),
    applySettings,
    "button-outline",
  );
  settings.append(
    nField.label,
    kField.label,
    startRowField.label,
    startColField.label,
    settingsHint,
    applySettingsButton,
  );
  for (const field of [nField, kField, startRowField, startColField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }

  function applySettings() {
    const nextN = nField.input.valueAsNumber;
    const nextK = kField.input.valueAsNumber;
    const nextRow = startRowField.input.valueAsNumber;
    const nextCol = startColField.input.valueAsNumber;

    nField.input.setCustomValidity(
      Number.isInteger(nextN) && nextN >= MIN_N && nextN <= MAX_N
        ? ""
        : t(`ใส่ค่า n ตั้งแต่ ${MIN_N} ถึง ${MAX_N}`, `Enter n from ${MIN_N} to ${MAX_N}.`),
    );
    kField.input.setCustomValidity(
      Number.isInteger(nextK) && nextK >= MIN_K && nextK <= MAX_K
        ? ""
        : t(`ใส่ค่า k ตั้งแต่ ${MIN_K} ถึง ${MAX_K}`, `Enter k from ${MIN_K} to ${MAX_K}.`),
    );
    startRowField.input.setCustomValidity(
      Number.isInteger(nextRow) && nextRow >= 0 && nextRow < nextN
        ? ""
        : t("จุดเริ่มต้นต้องอยู่บนกระดาน", "Start must be on the board."),
    );
    startColField.input.setCustomValidity(
      Number.isInteger(nextCol) && nextCol >= 0 && nextCol < nextN
        ? ""
        : t("จุดเริ่มต้นต้องอยู่บนกระดาน", "Start must be on the board."),
    );

    if (
      !nField.input.reportValidity() ||
      !kField.input.reportValidity() ||
      !startRowField.input.reportValidity() ||
      !startColField.input.reportValidity()
    ) {
      return;
    }

    params = { n: nextN, k: nextK, startRow: nextRow, startCol: nextCol };
    rebuild();
  }

  function rebuild() {
    steps = buildSteps(params);
    stepIndex = 0;
    nField.input.value = String(params.n);
    kField.input.value = String(params.k);
    startRowField.input.value = String(params.startRow);
    startColField.input.value = String(params.startCol);
    startRowField.input.max = String(params.n - 1);
    startColField.input.max = String(params.n - 1);
    answer.reset();
    clearFeedback(shell);
    render();
  }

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
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
    render();
  }

  function previousStep() {
    stopAuto();
    if (stepIndex <= 0) return;
    stepIndex -= 1;
    clearFeedback(shell);
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    clearFeedback(shell);
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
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
    params = randomizeParams();
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statChip(t("ขนาดกระดาน", "Board"), `${step.n} × ${step.n}`),
      statChip(t("ก้าว", "Move"), `${step.move} / ${step.maxMove}`),
      statChip(t("จุดเริ่ม", "Start"), `(${step.startRow}, ${step.startCol})`),
      statChip(t("ยังอยู่บนกระดาน", "Still on board"), formatPercent(step.remaining), true),
      statChip(t("หลุดในก้าวนี้", "Fell off this move"), formatProbability(step.fellOff)),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น · ก้าวที่ 0", "Initial state · Move 0");
      stepTitle.textContent = t("วางม้าที่จุดเริ่มต้น", "Place the knight at the starting cell");
      stepBody.textContent = t(
        `เริ่มที่ (${step.startRow}, ${step.startCol}) ด้วยความน่าจะเป็น 1 (100%) กด "ขั้นถัดไป" เพื่อเคลื่อนที่หนึ่งก้าว`,
        `Start at (${step.startRow}, ${step.startCol}) with probability 1 (100%). Press "Next step" to make one move.`,
      );
      stepMath.textContent = `P_0(${step.startRow},${step.startCol}) = 1 · remaining = 1.0000`;
    } else if (step.kind === "move") {
      stepKicker.textContent = t(`ก้าวที่ ${step.move} / ${step.maxMove}`, `Move ${step.move} / ${step.maxMove}`);
      stepTitle.textContent = t(
        `ก้าวที่ ${step.move}: หลุดกระดาน ${formatProbability(step.fellOff)} · เหลือ ${formatProbability(step.remaining)}`,
        `Move ${step.move}: ${formatProbability(step.fellOff)} off board · ${formatProbability(step.remaining)} remaining`,
      );
      if (step.hot.value > 0) {
        stepBody.textContent = t(
          `ช่อง (${step.hot.row}, ${step.hot.col}) รับจาก ${step.hot.incoming.length} ช่องเพื่อนบ้านบนกระดาน แต่ละช่องมีส่วน 1/8`,
          `Cell (${step.hot.row}, ${step.hot.col}) receives from ${step.hot.incoming.length} on-board neighbors, each contributing 1/8.`,
        );
        stepMath.textContent = `P_${step.move}(${step.hot.row},${step.hot.col}) = (${step.hot.incoming
          .map((item) => formatProbability(item.value))
          .join(" + ")}) / 8 = ${formatProbability(step.hot.value)}`;
      } else {
        stepBody.textContent = t(
          "ไม่มีช่องใดรับความน่าจะเป็นบนกระดาน ทุกเส้นทางจากทุกช่องหลุดออกนอกขอบในก้าวนี้",
          "No cell receives probability on the board; every path from every cell leaves the board this move.",
        );
        stepMath.textContent = "remaining = 0";
      }
    } else {
      stepKicker.textContent = t(`สรุปผลลัพธ์ · ครบ ${step.maxMove} ก้าว`, `Summary · ${step.maxMove} ${movesWord(step.maxMove)} complete`);
      stepTitle.textContent = t(
        `โอกาสที่ม้ายังอยู่บนกระดาน = ${formatProbability(step.remaining)}`,
        `Probability the knight is still on the board = ${formatProbability(step.remaining)}`,
      );
      stepBody.textContent = t(
        `หลุดกระดานรวมคือ 1 − ${formatProbability(step.remaining)} = ${formatProbability(1 - step.remaining)}`,
        `Total fallen off is 1 − ${formatProbability(step.remaining)} = ${formatProbability(1 - step.remaining)}.`,
      );
      stepMath.textContent = `remaining = ${formatProbability(step.remaining)} · ${formatPercent(step.remaining)}`;
    }

    grid.style.setProperty("--kp-cols", String(step.n));
    grid.setAttribute(
      "aria-label",
      t(`กระดาน ${step.n} × ${step.n} หลังก้าวที่ ${step.move}`, `${step.n} by ${step.n} board after move ${step.move}`),
    );
    grid.replaceChildren();
    for (let row = 0; row < step.n; row += 1) {
      for (let col = 0; col < step.n; col += 1) {
        const value = step.next[row][col];
        const isStart = row === step.startRow && col === step.startCol;
        const isHot = step.hot.value > 0 && row === step.hot.row && col === step.hot.col;
        const isIncoming = step.hot.value > 0
          && step.hot.incoming.some((item) => item.row === row && item.col === col);
        const cell = element("div", "kp-cell");
        if (isStart) cell.classList.add("is-start");
        if (isHot) cell.classList.add("is-hot");
        if (isIncoming) cell.classList.add("is-in");
        if (value === 0) cell.classList.add("is-zero");
        if (value > 0 && !isStart) {
          const alpha = Math.min(0.72, 0.1 + value * 4.5);
          cell.style.background = `rgba(79, 140, 111, ${alpha.toFixed(3)})`;
        }
        cell.setAttribute("role", "img");
        cell.setAttribute(
          "aria-label",
          t(
            `แถว ${row} คอลัมน์ ${col} ความน่าจะเป็น ${formatProbability(value)}${isStart ? " จุดเริ่มต้น" : ""}${isHot ? " สูงสุด" : ""}`,
            `row ${row}, column ${col}, probability ${formatProbability(value)}${isStart ? ", start" : ""}${isHot ? ", highest" : ""}`,
          ),
        );
        cell.append(
          element("span", "kp-cell-coord", `${row},${col}`),
          element("strong", "kp-cell-val", formatProbability(value)),
        );
        grid.append(cell);
      }
    }

    fallPill.classList.toggle("is-zero", step.fellOff === 0);
    fallPill.textContent = step.fellOff > 0
      ? t(
        `หลุดกระดานในก้าวนี้: ${formatProbability(step.fellOff)}`,
        `Fell off board this move: ${formatProbability(step.fellOff)}`,
      )
      : t("ไม่มีเส้นทางหลุดกระดานในก้าวนี้", "No paths left the board this move");

    logList.replaceChildren(
      ...steps.map((item, index) => {
        const button = element("button", `kp-log-chip${index === stepIndex ? " is-current" : ""}`);
        button.type = "button";
        button.textContent = index === 0
          ? t("เริ่ม", "Start")
          : index === steps.length - 1
            ? t("ผลลัพธ์", "Result")
            : t(`ก้าว ${item.move}`, `Move ${item.move}`);
        button.addEventListener("click", () => {
          stopAuto();
          clearFeedback(shell);
          stepIndex = index;
          render();
        });
        return button;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(
          `ครบ ${step.maxMove} ก้าว · ความน่าจะเป็นที่เหลือ ${formatProbability(step.remaining)} (${formatPercent(step.remaining)})`,
          `Done (${step.maxMove} ${movesWord(step.maxMove)}) · remaining probability ${formatProbability(step.remaining)} (${formatPercent(step.remaining)})`,
        )
        : t(
          `ก้าวที่ ${step.move} / ${step.maxMove} · เหลือ ${formatProbability(step.remaining)} · หลุดในก้าวนี้ ${formatProbability(step.fellOff)}`,
          `Move ${step.move} / ${step.maxMove} · remaining ${formatProbability(step.remaining)} · fell off this move ${formatProbability(step.fellOff)}`,
        ),
      done ? "success" : "",
    );
  }

  render();
}