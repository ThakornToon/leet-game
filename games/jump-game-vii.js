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
} from "./shared.js?v=230";
import {
  DEFAULT_BOARD,
  LIMITS,
  buildSteps,
  generateRandomProblem,
  parseBooleanAnswer,
} from "./jump-game-vii-core.js?v=1";

const AUTO_DELAY_MS = 650;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Jump Game VII", "Jump Game VII"),
    description: t(
      "เริ่มที่ดัชนี 0 ซึ่งเป็น '0' กระดานสตริง 0/1 นี้ คุณสามารถกระโดดไปข้างหน้าได้ในช่วง minJump–maxJump และต้องลงจอดเฉพาะช่อง '0' จงหาว่าไปถึงดัชนีสุดท้ายได้หรือไม่",
      "Start at index 0, which is '0'. In a binary string you may jump forward within [minJump, maxJump] and may land only on '0'. Determine whether the last index is reachable.",
    ),
  });

  let board = { ...DEFAULT_BOARD };
  let built = buildSteps(board);
  let steps = built.steps;
  let answer = built.answer;
  let stepIndex = 0;
  let autoTimer = null;
  let maxLength = LIMITS.defaultMaxLength;
  let maxMinJump = LIMITS.defaultMaxMinJump;
  let maxMaxJump = LIMITS.defaultMaxMaxJump;

  function statBox(label, value, accent = false) {
    const item = element("div", `gjvi-stat${accent ? " is-accent" : ""}`);
    item.append(element("span", "gjvi-stat-label", label), element("strong", "gjvi-stat-value", value));
    return item;
  }

  function resultItem(label, value, accent = false) {
    const item = element("div", `jvii-result-item${accent ? " is-accent" : ""}`);
    item.append(element("span", "jvii-result-label", label), element("strong", "jvii-result-value", value));
    return item;
  }

  function legendItem(state, label) {
    const item = element("span", "jvii-legend-item");
    item.append(element("span", `jvii-legend-swatch ${state}`), document.createTextNode(label));
    return item;
  }

  function reachText(value) {
    if (value === true) return t("reachable", "reachable");
    if (value === false) return t("not reachable", "not reachable");
    return t("pending", "pending");
  }

  // --- Board ---
  const statsRow = element("div", "gjvi-stats");

  const boardPanel = element("section", "gjvi-panel");
  const boardHead = element("div", "gjvi-panel-head");
  const boardTitle = element("p", "gjvi-panel-title", t("แถว 0/1 และ reachability", "Binary string and reachability"));
  const boardMeta = element("span", "gjvi-board-meta", "");
  boardHead.append(boardTitle, boardMeta);

  const rowsScroll = element("div", "jvii-rows");
  const rowsInner = element("div", "jvii-rows-inner");
  const stringRow = element("div", "jvii-row");
  const stringHead = element("span", "jvii-row-head", "s");
  const stringCells = element("div", "jvii-cells");
  stringCells.dataset.row = "string";
  stringRow.append(stringHead, stringCells);

  const reachRow = element("div", "jvii-row");
  const reachHead = element("span", "jvii-row-head", "reachable");
  const reachCells = element("div", "jvii-reach");
  reachRow.append(reachHead, reachCells);
  rowsInner.append(stringRow, reachRow);
  rowsScroll.append(rowsInner);

  const legend = element("div", "jvii-legend");
  const boardHint = element(
    "p",
    "gjvi-hint",
    t(
      "กดช่อง s[i] เพื่อกระโดดไปขั้นนั้น · ช่วงแหล่ง [L,R] และแหล่ง reachable จะถูกไฮไลต์",
      "Click an s[i] token to jump to its step · the allowed source window and reachable sources are highlighted.",
    ),
  );
  boardPanel.append(boardHead, rowsScroll, legend, boardHint);

  const stepCard = element("section", "gjvi-step-card");
  const progressTrack = element("div", "gjvi-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "gjvi-progress-fill");
  progressTrack.append(progressFill);

  const stepHead = element("div", "gjvi-step-head");
  const stepKicker = element("span", "gjvi-kicker");
  const stepCounter = element("span", "gjvi-step-counter");
  stepHead.append(stepKicker, stepCounter);

  const stepTitle = element("h3", "gjvi-step-title");
  const stepBody = element("p", "gjvi-step-body");
  const windowList = element("div", "jvii-window-list");
  const stepMath = element("p", "gjvi-step-math");
  const resultBox = element("div", "jvii-result-box");
  resultBox.hidden = true;
  stepCard.append(progressTrack, stepHead, stepTitle, stepBody, windowList, stepMath, resultBox);

  const logSection = element("section", "gjvi-log-section");
  const logTitle = element("p", "gjvi-log-title", t("ลำดับขั้น (คลิกเพื่อข้ามไป)", "Steps (click to jump)"));
  const logList = element("div", "gjvi-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, boardPanel, stepCard, logSection);

  // Standard walkthrough buttons (UX_UI_STANDARD.md §3.1)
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

  // Sidebar (stationary, never sticky)
  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("Sliding-window reachability", "Sliding-window reachability"),
    t(
      "reachable[0] = true และสำหรับ i > 0: reachable[i] = s[i] === '0' && มีแหล่ง reachable ในช่วง [i−maxJump, i−minJump] จะต้องลงจอดที่ '0' เท่านั้น คำตอบคือ reachable[n−1]",
      "reachable[0] = true, and for i > 0: reachable[i] = s[i] === '0' && some reachable source lies in [i−maxJump, i−minJump]. You may only land on '0'; the answer is reachable[n−1].",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("เพดานขนาดและช่วงกระโดด", "Size and jump ceilings"),
  );
  const maxLengthField = labelledInput(t(`เพดานความยาว n (${LIMITS.minN}–${LIMITS.maxN})`, `Max length n (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: maxLength,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const maxMinField = labelledInput(t(`เพดาน minJump (${LIMITS.minJump}–${LIMITS.maxMinJump})`, `Max minJump (${LIMITS.minJump}–${LIMITS.maxMinJump})`), {
    type: "number",
    value: maxMinJump,
    min: LIMITS.minJump,
    max: LIMITS.maxMinJump,
    step: 1,
  });
  const maxMaxField = labelledInput(t(`เพดาน maxJump (${LIMITS.minJump}–${LIMITS.maxJump})`, `Max maxJump (${LIMITS.minJump}–${LIMITS.maxJump})`), {
    type: "number",
    value: maxMaxJump,
    min: LIMITS.minJump,
    max: LIMITS.maxJump,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply and restart"), applySettings, "button-outline");
  applyButton.dataset.action = "apply";
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าที่กรอกคือเพดานของการสุ่ม: n = 2..maxLength · minJump = 1..min(maxMinJump, maxMaxJump, n−1) · maxJump = minJump..min(maxMaxJump, n−1) กระดานปัจจุบันแสดงค่าจริง",
      "The values are ceilings for randomization: n = 2..maxLength · minJump = 1..min(maxMinJump, maxMaxJump, n−1) · maxJump = minJump..min(maxMaxJump, n−1). The current board shows the actual values.",
    ),
  );
  const settingsStatus = element("p", "gjvi-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  [maxLengthField.input, maxMinField.input, maxMaxField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySettings();
      }
    });
  });
  settings.append(maxLengthField.label, maxMinField.label, maxMaxField.label, settingsHint, applyButton, settingsStatus);

  const answerCheck = answerPanel(shell, {
    title: t("ผลลัพธ์ (ใช่/ไม่ใช่)", "Result (true/false)"),
    label: t("คำตอบ (true / false / ใช่ / ไม่ใช่)", "Answer (true / false / yes / no)"),
    placeholder: t("true หรือ false", "true or false"),
    variant: "button-outline",
    validate(raw) {
      const parsed = parseBooleanAnswer(raw);
      if (!parsed.ok) {
        return {
          ok: false,
          message:
            parsed.code === "empty"
              ? t("เลือกคำตอบก่อน", "Choose an answer first.")
              : t("ใช้ true/false หรือคำแปลไทยให้ถูกก่อน", "Use true/false or the Thai equivalents first."),
        };
      }
      if (parsed.value !== answer) {
        return {
          ok: false,
          message: t("ยังไม่ใช่ ลองดูช่วงแหล่ง reachable และเงื่อนไข s[i]", "Not yet — check the reachable source window and the s[i] condition."),
        };
      }
      return {
        ok: true,
        message: t(
          `ถูกต้อง! คำตอบคือ ${parsed.value ? "ใช่ (true)" : "ไม่ใช่ (false)"}`,
          `Correct! The answer is ${parsed.value ? "true" : "false"}.`,
        ),
      };
    },
  });

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("Sliding window vs. naive scan", "Sliding window vs. naive scan"),
    t("เกมจำกัด n ที่ 12 เพื่อแสดงขั้นให้ชัด ข้อสอบจริงยอมรับ n ถึง 10⁵", "The game caps n at 12 for readability; the original allows n up to 10⁵."),
    [
      [t("เวลา", "Time"), "O(n)", t("สแกนช่วงแหล่งในแต่ละขั้น (เกม) / sliding window เต็ม O(n)", "Scan the source window per step (game); the full sliding-window/deque solution is O(n).")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("อาเรย์ reachable", "reachable array")],
    ],
  );

  function updateSettingsStatus(note = "") {
    settingsStatus.textContent =
      note ||
      t(
        `เพดาน: n ≤ ${maxLength} · minJump ≤ ${maxMinJump} · maxJump ≤ ${maxMaxJump} · กระดานปัจจุบัน n=${board.s.length} · minJump=${board.minJump} · maxJump=${board.maxJump}`,
        `Ceilings: n ≤ ${maxLength} · minJump ≤ ${maxMinJump} · maxJump ≤ ${maxMaxJump} · current board n=${board.s.length} · minJump=${board.minJump} · maxJump=${board.maxJump}`,
      );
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
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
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
    answerCheck.reset();
    render();
  }

  function randomize() {
    stopAuto();
    const next = generateRandomProblem({ rng: Math.random, maxLength, maxMinJump, maxMaxJump });
    loadBoard(next);
    updateSettingsStatus(
      t(
        `สุ่มใหม่: n=${next.s.length} · minJump=${next.minJump} · maxJump=${next.maxJump} (เพดาน n≤${maxLength} · minJump≤${maxMinJump} · maxJump≤${maxMaxJump})`,
        `Randomized: n=${next.s.length} · minJump=${next.minJump} · maxJump=${next.maxJump} (ceilings n≤${maxLength} · minJump≤${maxMinJump} · maxJump≤${maxMaxJump})`,
      ),
    );
  }

  function applySettings() {
    stopAuto();
    const rawMaxLength = maxLengthField.input.value.trim();
    const rawMaxMin = maxMinField.input.value.trim();
    const rawMaxMax = maxMaxField.input.value.trim();
    const nextMaxLength = Number(rawMaxLength);
    const nextMaxMin = Number(rawMaxMin);
    const nextMaxMax = Number(rawMaxMax);

    const validMaxLength =
      rawMaxLength !== "" && Number.isInteger(nextMaxLength) && nextMaxLength >= LIMITS.minN && nextMaxLength <= LIMITS.maxN;
    const validMaxMin =
      rawMaxMin !== "" && Number.isInteger(nextMaxMin) && nextMaxMin >= LIMITS.minJump && nextMaxMin <= LIMITS.maxMinJump;
    const validMaxMax =
      rawMaxMax !== "" && Number.isInteger(nextMaxMax) && nextMaxMax >= LIMITS.minJump && nextMaxMax <= LIMITS.maxJump;

    maxLengthField.input.setCustomValidity(
      validMaxLength ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minN}–${LIMITS.maxN}`, `Enter a whole number ${LIMITS.minN}–${LIMITS.maxN}.`),
    );
    maxMinField.input.setCustomValidity(
      validMaxMin ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minJump}–${LIMITS.maxMinJump}`, `Enter a whole number ${LIMITS.minJump}–${LIMITS.maxMinJump}.`),
    );
    maxMaxField.input.setCustomValidity(
      validMaxMax ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minJump}–${LIMITS.maxJump}`, `Enter a whole number ${LIMITS.minJump}–${LIMITS.maxJump}.`),
    );

    if (!maxLengthField.input.reportValidity() || !maxMinField.input.reportValidity() || !maxMaxField.input.reportValidity()) {
      settingsStatus.textContent = t(
        "ค่าตั้งค่าไม่ถูกต้อง เก็บกระดานและขั้นเดิมไว้",
        "Invalid settings; the previous board and step were kept.",
      );
      return;
    }

    maxLength = nextMaxLength;
    maxMinJump = nextMaxMin;
    maxMaxJump = nextMaxMax;
    const next = generateRandomProblem({ rng: Math.random, maxLength, maxMinJump, maxMaxJump });
    loadBoard(next);
    updateSettingsStatus(
      t(
        `ใช้ค่าใหม่แล้ว: n=${next.s.length} · minJump=${next.minJump} · maxJump=${next.maxJump} (เพดาน n≤${maxLength} · minJump≤${maxMinJump} · maxJump≤${maxMaxJump})`,
        `Applied: n=${next.s.length} · minJump=${next.minJump} · maxJump=${next.maxJump} (ceilings n≤${maxLength} · minJump≤${maxMinJump} · maxJump≤${maxMaxJump})`,
      ),
    );
  }

  function loadBoard(nextBoard) {
    board = nextBoard;
    built = buildSteps(board);
    steps = built.steps;
    answer = built.answer;
    stepIndex = 0;
    stopAuto();
    answerCheck.reset();
    render();
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    render();
  }

  function clearWrongAnswerMessage() {
    if (answerCheck.isSolved()) return;
    answerCheck.message.hidden = true;
    answerCheck.message.textContent = "";
    delete answerCheck.message.dataset.kind;
    answerCheck.input.removeAttribute("aria-invalid");
  }

  function renderStats(step) {
    const current = step.kind === "intro" ? 0 : step.index;
    const windowSources = step.kind === "index" ? step.windowBefore : "—";
    const reachableCount = step.reachable.filter((value) => value === true).length;
    const answerValue = step.kind === "done" ? (step.answer ? "true" : "false") : "—";
    statsRow.replaceChildren(
      statBox(t("จำนวนช่อง (n)", "Positions (n)"), String(step.n)),
      statBox(t("minJump", "minJump"), String(step.minJump)),
      statBox(t("maxJump", "maxJump"), String(step.maxJump)),
      statBox(t("ดัชนีปัจจุบัน (i)", "Current index (i)"), String(current)),
      statBox(t("แหล่งในหน้าต่าง", "Sources in window"), String(windowSources)),
      statBox(t("จำนวน reachable", "Reachable count"), String(reachableCount)),
      statBox(t("คำตอบ", "Answer"), answerValue, step.kind === "done"),
    );
  }

  function renderBoard(step) {
    const n = step.n;
    stringCells.style.setProperty("--jvii-cols", String(n));
    reachCells.style.setProperty("--jvii-cols", String(n));
    boardMeta.textContent = t(
      `n = ${n} · minJump = ${step.minJump} · maxJump = ${step.maxJump} · เป้าหมายดัชนี ${n - 1}`,
      `n = ${n} · minJump = ${step.minJump} · maxJump = ${step.maxJump} · target index ${n - 1}`,
    );

    stringCells.replaceChildren(
      ...Array.from(step.s, (char, index) => {
        const isStart = index === 0;
        const isTarget = index === n - 1;
        const isCurrent = step.kind === "index" && index === step.index;
        const inWindow = step.kind === "index" && index >= step.allowedStart && index <= step.allowedEnd;
        const isSource = step.kind === "index" && step.sources.includes(index);
        const isWindow = step.kind === "index" && inWindow && !isStart && !isCurrent && !isTarget;
        const isAnswer = step.kind === "done" && isTarget;
        const reached = step.reachable[index];

        const stateClasses = ["jvii-token"];
        if (isStart) stateClasses.push("is-start");
        if (isTarget) stateClasses.push("is-target");
        if (isCurrent) stateClasses.push("is-current");
        if (isWindow) stateClasses.push("is-window");
        if (isSource) stateClasses.push("is-source");
        if (isAnswer) stateClasses.push("is-answer");
        if (reached === true) stateClasses.push("is-reachable");
        else if (reached === false) stateClasses.push("is-unreachable");
        else stateClasses.push("is-pending");

        const badges = [];
        if (isStart) badges.push({ kind: "is-start", label: t("เริ่ม", "start") });
        if (isSource) badges.push({ kind: "is-source", label: t("แหล่ง", "source") });
        if (isCurrent) badges.push({ kind: "is-current", label: t("กำลัง", "now") });
        if (isTarget) badges.push({ kind: "is-target", label: t("ปลาย", "end") });
        if (isWindow && !isSource) badges.push({ kind: "is-window", label: t("ช่วง", "window") });
        if (isAnswer) badges.push({ kind: "is-answer", label: t("คำตอบ", "answer") });

        const roleParts = badges.map((badge) => badge.label);
        const token = element("button", stateClasses.join(" "));
        token.type = "button";
        token.dataset.index = String(index);
        token.setAttribute(
          "aria-label",
          t(
            `ดัชนี ${index} · ตัวอักษร ${char} · ${reachText(reached)}${roleParts.length ? ` · ${roleParts.join(", ")}` : ""}`,
            `Index ${index} · character ${char} · ${reachText(reached)}${roleParts.length ? ` · ${roleParts.join(", ")}` : ""}`,
          ),
        );
        token.append(
          element("span", "jvii-token-index", String(index)),
          element("span", "jvii-token-char", char),
          element(
            "span",
            `jvii-token-status ${reached === true ? "is-reachable" : reached === false ? "is-unreachable" : "is-pending"}`,
            reached === true ? "●" : reached === false ? "×" : "—",
          ),
        );
        if (badges.length) {
          const badgeRow = element("div", "jvii-token-badges");
          for (const badge of badges) badgeRow.append(element("span", `jvii-token-badge ${badge.kind}`, badge.label));
          token.append(badgeRow);
        }
        token.addEventListener("click", () => {
          stopAuto();
          stepIndex = index === 0 ? 0 : index;
          render();
        });
        return token;
      }),
    );

    reachCells.replaceChildren(
      ...step.reachable.map((value, index) => {
        let state = value === true ? "is-reachable" : value === false ? "is-unreachable" : "is-pending";
        if (step.kind === "index" && index === step.index) state += " is-current";
        if (step.kind === "done" && index === n - 1) state += " is-answer";
        const chip = element("div", `jvii-reach-chip ${state}`);
        chip.dataset.index = String(index);
        chip.setAttribute(
          "aria-label",
          t(
            `ดัชนี ${index}: ${reachText(value)}${step.kind === "index" && index === step.index ? " · กำลังคำนวณ" : ""}${step.kind === "done" && index === n - 1 ? " · คำตอบ" : ""}`,
            `Index ${index}: ${reachText(value)}${step.kind === "index" && index === step.index ? " · computing" : ""}${step.kind === "done" && index === n - 1 ? " · answer" : ""}`,
          ),
        );
        chip.textContent = value === true ? "●" : value === false ? "×" : "—";
        return chip;
      }),
    );

    const items = [
      legendItem("is-start", t("เริ่ม", "start")),
      legendItem("is-target", t("ปลาย", "end")),
      legendItem("is-current", t("กำลังคำนวณ", "current")),
      legendItem("is-window", t("ช่วงแหล่ง", "source window")),
      legendItem("is-source", t("แหล่ง reachable", "reachable source")),
      legendItem("is-reachable", t("reachable", "reachable")),
      legendItem("is-unreachable", t("ไม่ถึง", "unreachable")),
      legendItem("is-pending", t("รอคำนวณ", "pending")),
      legendItem("is-answer", t("คำตอบ", "answer")),
    ];
    legend.replaceChildren(...items);
  }

  function renderStepCard(step) {
    const total = steps.length;
    progressFill.style.width = `${total > 1 ? ((stepIndex + 1) / total) * 100 : 100}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));
    stepCounter.textContent = t(`ขั้นที่ ${stepIndex + 1} / ${total}`, `Step ${stepIndex + 1} / ${total}`);

    stepKicker.textContent = "";
    stepTitle.textContent = "";
    stepBody.textContent = "";
    windowList.replaceChildren();
    stepMath.textContent = "";
    resultBox.hidden = true;
    resultBox.replaceChildren();

    if (step.kind === "intro") {
      stepKicker.className = "gjvi-kicker is-intro";
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(
        `s = "${step.s}" · n = ${step.n} · minJump = ${step.minJump} · maxJump = ${step.maxJump}`,
        `s = "${step.s}" · n = ${step.n} · minJump = ${step.minJump} · maxJump = ${step.maxJump}`,
      );
      stepBody.textContent = t(
        `เริ่มที่ดัชนี 0 ซึ่งเป็น '0' ตามโจทย์ · reachable[0] = true · เป้าหมายคือดัชนี ${step.n - 1} · คำตอบจะถูกคำนวณทีละดัชนี 1..${step.n - 1}`,
        `Start at index 0, which is '0' · reachable[0] = true · target index ${step.n - 1} · compute indices 1..${step.n - 1}`,
      );
      stepMath.textContent = "reachable[0] = true\nanswer = reachable[n−1]";
      return;
    }

    if (step.kind === "index") {
      const i = step.index;
      stepKicker.className = "gjvi-kicker is-index";
      stepKicker.textContent = t(
        `ดัชนี i = ${i} · ช่วง [${step.allowedStart}, ${step.allowedEnd}] · window ${step.windowBefore}`,
        `Index i = ${i} · window [${step.allowedStart}, ${step.allowedEnd}] · window ${step.windowBefore}`,
      );
      stepTitle.textContent = `reachable[${i}] = ${step.reachableAfter}`;
      if (step.blockedByOne) {
        stepBody.textContent = t(
          `s[${i}] = '1' → ไม่สามารถลงจอดที่ดัชนี ${i} ได้ · reachable[${i}] = false${step.windowBefore > 0 ? ` (แม้มีแหล่ง reachable ${step.windowBefore} ตัวในช่วง)` : ""}`,
          `s[${i}] = '1' → cannot land on index ${i} · reachable[${i}] = false${step.windowBefore > 0 ? ` (the window still has ${step.windowBefore} reachable source(s))` : ""}`,
        );
      } else if (step.windowBefore > 0) {
        stepBody.textContent = t(
          `s[${i}] = '0' และมีแหล่ง reachable ${step.windowBefore} ตัวในช่วง [${step.allowedStart}, ${step.allowedEnd}] (${step.sources.join(", ")}) · reachable[${i}] = true`,
          `s[${i}] = '0' and ${step.windowBefore} reachable source(s) in [${step.allowedStart}, ${step.allowedEnd}] (${step.sources.join(", ")}) · reachable[${i}] = true`,
        );
      } else {
        stepBody.textContent = t(
          `s[${i}] = '0' แต่ไม่มีแหล่ง reachable ในช่วง [${step.allowedStart}, ${step.allowedEnd}] · reachable[${i}] = false`,
          `s[${i}] = '0' but no reachable source in [${step.allowedStart}, ${step.allowedEnd}] · reachable[${i}] = false`,
        );
      }
      stepMath.textContent = `reachable[${i}] = (s[${i}] === '0') && (window > 0) = ${step.reachableAfter}`;
      if (step.allowedEnd < step.allowedStart) {
        windowList.append(
          element(
            "p",
            "jvii-window-line",
            t(
              `ช่วงแหล่งว่าง: [${step.allowedStart}, ${step.allowedEnd}] (i − minJump < 0) · window 0`,
              `Empty source range: [${step.allowedStart}, ${step.allowedEnd}] (i − minJump < 0) · window 0`,
            ),
          ),
        );
      } else {
        windowList.append(
          element(
            "p",
            "jvii-window-line",
            t(
              `ช่วง [${step.allowedStart}, ${step.allowedEnd}] · แหล่ง reachable: ${step.sources.length ? step.sources.join(", ") : "—"} · window ${step.windowBefore}`,
              `Range [${step.allowedStart}, ${step.allowedEnd}] · reachable sources: ${step.sources.length ? step.sources.join(", ") : "—"} · window ${step.windowBefore}`,
            ),
          ),
        );
      }
      return;
    }

    stepKicker.className = "gjvi-kicker is-done";
    stepKicker.textContent = t("ผลลัพธ์", "Result");
    stepTitle.textContent = t(
      `reachable[${step.n - 1}] = ${step.answer} · คำตอบ ${step.answer ? "ใช่ (true)" : "ไม่ใช่ (false)"}`,
      `reachable[${step.n - 1}] = ${step.answer} · answer ${step.answer ? "true" : "false"}`,
    );
    stepBody.textContent = t(
      `reachable[${step.n - 1}] = ${step.answer} · reachable ${step.reachableCount} ตัว / ไม่ถึง ${step.falseCount} ตัว · เป้าหมาย s[${step.n - 1}] = '${step.targetChar}'`,
      `reachable[${step.n - 1}] = ${step.answer} · ${step.reachableCount} reachable / ${step.falseCount} not reachable · target s[${step.n - 1}] = '${step.targetChar}'`,
    );
    stepMath.textContent = `answer = reachable[${step.n - 1}] = ${step.answer}`;
    resultBox.append(
      element(
        "p",
        "jvii-result-line",
        t(`คำตอบสุดท้าย: ${step.answer ? "ใช่ (true)" : "ไม่ใช่ (false)"}`, `Final answer: ${step.answer ? "true" : "false"}`),
      ),
    );
    const grid = element("div", "jvii-result-grid");
    grid.append(
      resultItem(t("คำตอบ", "Answer"), step.answer ? "ใช่ (true)" : "ไม่ใช่ (false)", true),
      resultItem(t("จำนวน reachable", "Reachable count"), String(step.reachableCount)),
      resultItem(t("ไม่ถึง", "Not reachable"), String(step.falseCount)),
      resultItem(t("ตัวอักษรสุดท้าย", "Final character"), `'${step.targetChar}'`),
    );
    resultBox.append(grid);
    resultBox.hidden = false;
  }

  function renderLog() {
    logList.replaceChildren(
      ...steps.map((step, index) => {
        let label;
        let aria;
        if (index === 0) {
          label = t("เริ่ม", "Start");
          aria = t("ขั้น 1: เริ่มที่ดัชนี 0", "Step 1: start at index 0");
        } else if (step.kind === "index") {
          label = `i=${step.index}`;
          aria = t(
            `ขั้น ${index + 1}: ดัชนี ${step.index} · ช่วง [${step.allowedStart}, ${step.allowedEnd}] · window ${step.windowBefore} · reachable=${step.reachableAfter}`,
            `Step ${index + 1}: index ${step.index} · window [${step.allowedStart}, ${step.allowedEnd}] · window ${step.windowBefore} · reachable=${step.reachableAfter}`,
          );
        } else {
          label = t("ผล", "Result");
          aria = t(`ขั้น ${index + 1}: ผลลัพธ์ · คำตอบ ${step.answer}`, `Step ${index + 1}: result · answer ${step.answer}`);
        }
        const chip = element("button", `gjvi-log-chip${stepIndex === index ? " is-active" : ""}`, label);
        chip.type = "button";
        chip.setAttribute("aria-label", aria);
        chip.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          render();
        });
        return chip;
      }),
    );
  }

  function updateActions() {
    const done = stepIndex === steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done && autoTimer === null;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.toggle("is-active", autoTimer !== null);
  }

  function render() {
    const step = steps[stepIndex];
    renderStats(step);
    renderBoard(step);
    renderStepCard(step);
    renderLog();
    updateActions();
    clearWrongAnswerMessage();

    if (step.kind === "done") {
      setStatus(
        shell,
        t(
          `สรุป: reachable[${step.n - 1}] = ${step.answer} · คำตอบ ${step.answer ? "ใช่ (true)" : "ไม่ใช่ (false)"}`,
          `Result: reachable[${step.n - 1}] = ${step.answer} · answer ${step.answer ? "true" : "false"}`,
        ),
        "success",
      );
      showFeedback(
        shell,
        "success",
        t(
          `สรุป: reachable[${step.n - 1}] = ${step.answer} · คำตอบ ${step.answer ? "ใช่ (true)" : "ไม่ใช่ (false)"}`,
          `Summary: reachable[${step.n - 1}] = ${step.answer} · answer ${step.answer ? "true" : "false"}`,
        ),
      );
    } else if (answerCheck.isSolved()) {
      setStatus(
        shell,
        t(`ตอบถูกแล้ว! คำตอบคือ ${answer ? "ใช่ (true)" : "ไม่ใช่ (false)"}`, `Solved! The answer is ${answer ? "true" : "false"}.`),
        "success",
      );
      showFeedback(
        shell,
        "success",
        t(`ตอบถูกแล้ว! คำตอบคือ ${answer ? "ใช่ (true)" : "ไม่ใช่ (false)"}`, `Already solved! The answer is ${answer ? "true" : "false"}.`),
      );
    } else if (step.kind === "index") {
      setStatus(
        shell,
        t(`กำลังคำนวณ reachable[${step.index}] = ${step.reachableAfter}`, `Computing reachable[${step.index}] = ${step.reachableAfter}`),
      );
      clearFeedback(shell);
    } else {
      setStatus(shell, t("กด “ขั้นถัดไป” เพื่อเริ่มคำนวณ", "Press “Next step” to start computing."));
      clearFeedback(shell);
    }
  }

  const onKeyDown = (event) => {
    if (!shell.main.isConnected) {
      window.removeEventListener("keydown", onKeyDown);
      return;
    }
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  updateSettingsStatus(
    t(
      `กระดานเริ่มต้น: n=${board.s.length} · minJump=${board.minJump} · maxJump=${board.maxJump} (เพดาน n≤${maxLength} · minJump≤${maxMinJump} · maxJump≤${maxMaxJump})`,
      `Initial board: n=${board.s.length} · minJump=${board.minJump} · maxJump=${board.maxJump} (ceilings n≤${maxLength} · minJump≤${maxMinJump} · maxJump≤${maxMaxJump})`,
    ),
  );
  loadBoard(board);
}