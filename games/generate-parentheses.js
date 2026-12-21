import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_PAIRS = 1;
const MAX_PAIRS = 8;
const ANSWER_STORAGE_KEY = "leet-game-generate-parentheses-submissions-v1";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("สร้างวงเล็บที่ถูกต้อง", "Generate valid parentheses"),
    description: t(
      "กำหนดจำนวนคู่ n แล้วลองเติมวงเล็บทีละตัว โดยรักษาให้ทุกคู่ปิดได้ถูกต้อง",
      "Choose n and generate every distinct balanced-parentheses combination.",
    ),
  });
  let pairs = 3;
  let sequence = "";
  let storageWarning = "";
  const { answers: submittedAnswers, warning } = loadSubmittedAnswers();
  storageWarning = warning;
  const prompt = element("p", "target-label");
  const display = element("p", "choice-tile");
  display.style.minHeight = "70px";
  display.style.fontSize = "30px";
  display.setAttribute("aria-live", "polite");
  const controls = element("div", "number-tiles");
  const coveragePanel = element("section", "module-guide parentheses-coverage-panel");
  const coverageStatus = element("p", "parentheses-coverage-status");
  const historyDetails = document.createElement("details");
  historyDetails.className = "subset-answer-history";
  const historySummary = element("summary");
  const historyList = element("div", "subset-answer-list");
  historyDetails.append(historySummary, historyList);
  coveragePanel.append(
    element("p", "section-label", t("ติดตามชุดคำตอบ", "Combination coverage")),
    coverageStatus,
    historyDetails,
  );
  const openButton = actionButton("(", () => append("("), "choice-tile");
  const closeButton = actionButton(")", () => append(")"), "choice-tile");
  const undoButton = actionButton(t("ย้อนกลับ", "Undo"), undo, "button-outline");
  const checkButton = actionButton(t("ส่งคำตอบ", "Submit"), checkAnswer, "button-primary");
  const nextAnswerButton = actionButton(
    t("ลองคำตอบถัดไป (n เดิม)", "Try another answer (same n)"),
    resetSequence,
    "button-secondary",
  );
  const randomizePairsButton = actionButton(
    t("สุ่มจำนวนคู่ใหม่", "Randomize pair count"),
    randomizePairs,
    "button-outline",
  );
  shell.board.append(prompt, display, controls, coveragePanel);
  controls.append(openButton, closeButton);
  shell.actions.append(undoButton, checkButton, nextAnswerButton, randomizePairsButton);
  sidePanel(
    shell.sidebar,
    t("กติกา", "Rules"),
    t("รักษาวงเล็บให้สมดุล", "Keep parentheses balanced"),
    t(
      "สร้างลำดับที่ไม่ซ้ำสำหรับ n ที่เลือก ระบบจะบันทึกคำตอบและนับจำนวนแบบที่ยังขาด",
      "Build distinct sequences for the selected n. Submitted answers are saved and counted against all combinations.",
    ),
  );
  const pairSettings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าโจทย์", "Challenge setup"),
    t("เลือกจำนวนคู่ n", "Choose pair count n"),
  );
  const pairCountField = labelledInput(
    t(`จำนวนคู่ (${MIN_PAIRS}–${MAX_PAIRS})`, `Pair count (${MIN_PAIRS}–${MAX_PAIRS})`),
    { type: "number", value: pairs, min: MIN_PAIRS, max: MAX_PAIRS, step: 1 },
  );
  const applyPairCountButton = actionButton(
    t("ใช้จำนวนคู่นี้", "Apply pair count"),
    applyPairCount,
    "button-outline",
  );
  pairCountField.input.addEventListener("input", () => pairCountField.input.setCustomValidity(""));
  pairSettings.append(
    pairCountField.label,
    element(
      "p",
      "module-side-description setting-range",
      t(
        `ปุ่มสุ่มใช้ช่วง ${MIN_PAIRS}–${MAX_PAIRS} คู่เดียวกัน`,
        `The randomize button uses the same ${MIN_PAIRS}–${MAX_PAIRS} pair range.`,
      ),
    ),
    applyPairCountButton,
  );

  function counts() {
    return {
      opened: [...sequence].filter((char) => char === "(").length,
      closed: [...sequence].filter((char) => char === ")").length,
    };
  }

  function render() {
    const { opened, closed } = counts();
    prompt.textContent = t(`สร้างลำดับที่มีวงเล็บ ${pairs} คู่ (${sequence.length}/${pairs * 2})`, `Build a sequence with ${pairs} pairs (${sequence.length}/${pairs * 2})`);
    display.textContent = sequence || t("เริ่มเติมวงเล็บ", "Add a parenthesis to begin");
    openButton.disabled = opened >= pairs || sequence.length >= pairs * 2;
    closeButton.disabled = closed >= opened || sequence.length >= pairs * 2;
    undoButton.disabled = sequence.length === 0;
    checkButton.disabled = sequence.length !== pairs * 2;
  }

  function renderCoverage(renderAnswers = false) {
    const answers = submittedAnswers.get(pairs) ?? new Set();
    const total = combinationCount(pairs);
    const complete = answers.size === total;
    coverageStatus.textContent = complete
      ? t(`n = ${pairs}: ครบทั้ง ${total} รูปแบบแล้ว`, `n = ${pairs}: all ${total} combinations covered.`)
      : t(`n = ${pairs}: บันทึก ${answers.size} / ${total} รูปแบบ (เหลือ ${total - answers.size})`, `n = ${pairs}: ${answers.size} / ${total} combinations recorded (${total - answers.size} remaining).`);
    coverageStatus.dataset.kind = complete ? "success" : "";
    historySummary.textContent = t(
      `คำตอบที่บันทึก (${answers.size}/${total})`,
      `Saved answers (${answers.size}/${total})`,
    );
    if (renderAnswers) {
      historyList.replaceChildren(
        ...[...answers].map((answer) => element("span", "subset-answer-item", answer)),
      );
    }
  }

  function append(char) {
    if (sequence.length >= pairs * 2) return;
    const { opened, closed } = counts();
    if (char === "(" && opened < pairs) sequence += char;
    else if (char === ")" && closed < opened) sequence += char;
    else return;
    clearFeedback(shell);
    setStatus(shell, t("เติมลำดับต่อได้เลย เมื่อครบแล้วกดส่งคำตอบ", "Continue building the sequence. Submit when all positions are filled."));
    render();
  }

  function applyPairCount() {
    const value = pairCountField.input.valueAsNumber;
    pairCountField.input.setCustomValidity(
      Number.isInteger(value) && value >= MIN_PAIRS && value <= MAX_PAIRS
        ? ""
        : t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_PAIRS} ถึง ${MAX_PAIRS}`, `Enter a whole number from ${MIN_PAIRS} to ${MAX_PAIRS}.`),
    );
    if (!pairCountField.input.reportValidity()) return;
    pairs = value;
    pairCountField.input.value = String(value);
    resetSequence();
    renderCoverage(true);
  }

  function randomizePairs() {
    pairs = randomInteger(MIN_PAIRS, MAX_PAIRS);
    pairCountField.input.value = String(pairs);
    resetSequence();
    renderCoverage(true);
  }

  function resetSequence() {
    sequence = "";
    clearFeedback(shell);
    setStatus(shell, t("เติมวงเล็บทีละตัวให้ครบทุกคู่", "Add parentheses one at a time until every pair is complete."));
    render();
  }

  function undo() {
    if (!sequence) return;
    sequence = sequence.slice(0, -1);
    clearFeedback(shell);
    setStatus(shell, t("นำวงเล็บตัวล่าสุดออกแล้ว", "Removed the last parenthesis."));
    render();
  }

  function checkAnswer() {
    if (sequence.length !== pairs * 2) return;
    if (!isValidSequence(sequence, pairs)) {
      setStatus(shell, t("ลำดับนี้ยังไม่ถูกต้อง", "This sequence is not valid yet."), "error");
      showFeedback(shell, "error", t("ตรวจว่าปิดวงเล็บหลังจากเปิด และปิดครบทุกคู่", "Make sure every closing parenthesis follows an opening one and every pair is closed."));
      return;
    }

    let answers = submittedAnswers.get(pairs);
    if (!answers) {
      answers = new Set();
      submittedAnswers.set(pairs, answers);
    }
    const alreadySubmitted = answers.has(sequence);
    if (!alreadySubmitted) {
      answers.add(sequence);
      historyList.append(element("span", "subset-answer-item", sequence));
      saveSubmittedAnswers();
    }
    renderCoverage();
    const total = combinationCount(pairs);
    if (storageWarning) {
      setStatus(shell, storageWarning, "error");
      showFeedback(shell, "error", t(
        `รับคำตอบ ${sequence} แล้ว แต่บันทึกลงในเครื่องไม่สำเร็จ`,
        `Accepted ${sequence}, but could not save it on this device.`,
      ));
    } else if (answers.size === total) {
      setStatus(shell, t(`ครบทุก ${total} รูปแบบสำหรับ n = ${pairs} แล้ว`, `All ${total} combinations for n = ${pairs} are covered.`), "success");
      showFeedback(shell, "success", t(
        `สร้างครบทุก combination สำหรับ n = ${pairs}`,
        `You covered every combination for n = ${pairs}.`,
      ));
    } else if (alreadySubmitted) {
      setStatus(shell, t(`คำตอบนี้บันทึกแล้ว (${answers.size}/${total})`, `This answer is already saved (${answers.size}/${total}).`), "success");
      showFeedback(shell, "success", t(
        `${sequence} เป็นคำตอบที่เคยส่งแล้ว`,
        `${sequence} was already submitted.`,
      ));
    } else {
      setStatus(shell, t(`บันทึกคำตอบแล้ว ${answers.size}/${total} รูปแบบ`, `Answer saved: ${answers.size}/${total} combinations.`), "success");
      showFeedback(shell, "success", t(
        `บันทึก ${sequence} แล้ว`,
        `Saved ${sequence}.`,
      ));
    }
  }

  function saveSubmittedAnswers() {
    try {
      localStorage.setItem(
        ANSWER_STORAGE_KEY,
        JSON.stringify(Object.fromEntries(
          [...submittedAnswers].map(([pairCount, answers]) => [pairCount, [...answers]]),
        )),
      );
      storageWarning = "";
    } catch {
      storageWarning = t(
        "บันทึกคำตอบในเครื่องไม่สำเร็จ คำตอบจะอยู่ถึงเมื่อปิดหน้านี้",
        "Could not save answers on this device. They will remain only until this page is closed.",
      );
    }
  }

  function combinationCount(pairCount) {
    let count = 1;
    for (let index = 0; index < pairCount; index += 1) {
      count = (count * 2 * (2 * index + 1)) / (index + 2);
    }
    return count;
  }

  function isValidSequence(value, pairCount) {
    if (value.length !== pairCount * 2) return false;
    let balance = 0;
    for (const char of value) {
      if (char === "(") balance += 1;
      else if (char === ")") balance -= 1;
      else return false;
      if (balance < 0) return false;
    }
    return balance === 0;
  }

  function loadSubmittedAnswers() {
    let raw;
    try {
      raw = localStorage.getItem(ANSWER_STORAGE_KEY);
    } catch {
      return {
        answers: new Map(),
        warning: t(
          "อ่านประวัติคำตอบจากเครื่องไม่ได้ คำตอบใหม่จะอยู่ถึงเมื่อปิดหน้านี้",
          "Could not read saved answers. New answers will remain only until this page is closed.",
        ),
      };
    }
    if (!raw) return { answers: new Map(), warning: "" };

    let stored;
    try {
      stored = JSON.parse(raw);
    } catch {
      return {
        answers: new Map(),
        warning: t(
          "ประวัติคำตอบเสียหาย จึงเริ่มบันทึกชุดใหม่",
          "Saved answer history is corrupted; starting a new record.",
        ),
      };
    }
    if (typeof stored !== "object" || stored === null || Array.isArray(stored)) {
      return {
        answers: new Map(),
        warning: t(
          "รูปแบบประวัติคำตอบไม่ถูกต้อง จึงเริ่มบันทึกชุดใหม่",
          "Saved answer history has an invalid format; starting a new record.",
        ),
      };
    }

    const answers = new Map();
    for (const [key, values] of Object.entries(stored)) {
      const pairCount = Number(key);
      if (
        !Number.isInteger(pairCount)
        || pairCount < MIN_PAIRS
        || pairCount > MAX_PAIRS
        || !Array.isArray(values)
        || values.some((value) => typeof value !== "string" || !isValidSequence(value, pairCount))
      ) {
        return {
          answers: new Map(),
          warning: t(
            "พบข้อมูลคำตอบที่ไม่ถูกต้อง จึงเริ่มบันทึกชุดใหม่",
            "Invalid saved answers were found; starting a new record.",
          ),
        };
      }
      answers.set(pairCount, new Set(values));
    }
    return { answers, warning: "" };
  }

  setStatus(
    shell,
    storageWarning || t("เติมวงเล็บเปิดและปิดทีละตัว", "Add opening and closing parentheses one at a time."),
    storageWarning ? "error" : "",
  );
  render();
  renderCoverage(true);
}
