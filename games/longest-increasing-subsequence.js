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
  t
} from "./shared.js";

const MIN_RANDOM_LENGTH = 3;
const MAX_LENGTH = 12;
const MAX_ABSOLUTE_VALUE = 999;
const DEFAULT_VALUES = [10, 9, 2, 5, 3, 7, 101, 18];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Longest Increasing Subsequence — ค่อย ๆ หา subsequence", "Longest Increasing Subsequence — build it step by step"),
    description: t(
      "ดูว่าค่าก่อนหน้าต่อเข้ากับตัวเลขปัจจุบันได้หรือไม่ แล้วคำนวณ dp ทีละตำแหน่ง",
      "Check which earlier values can extend the current number, then calculate the DP value one position at a time."
    )
  });

  let values = [...DEFAULT_VALUES];
  let maxLength = 8;
  let valueLimit = 99;
  let dp = [];
  let previous = [];
  let currentIndex = 0;
  let computedCount = 0;
  let lastComputedIndex = null;
  let lastComparisons = [];
  let resultIndices = [];
  let complete = false;

  const sequenceField = labelledInput(t("ตัวเลขคั่นด้วยจุลภาค", "Comma-separated numbers"), {
    value: values.join(", ")
  });
  const sequenceHint = element("p", "lis-input-hint");
  const inputSummary = element("p", "lis-input-summary");
  const sequenceView = element("div", "lis-sequence");
  sequenceView.setAttribute("role", "list");
  sequenceView.setAttribute("aria-label", t("ลำดับตัวเลข", "Input sequence"));

  const stepPanel = element("section", "lis-step-panel");
  const progress = element("p", "lis-progress");
  const stepTitle = element("h3", "lis-step-title");
  const explanation = element("p", "lis-explanation");
  const lastStep = element("p", "lis-last-step");
  const comparisonList = element("div", "lis-comparisons");
  stepPanel.append(progress, stepTitle, explanation, lastStep, comparisonList);

  const dpHeading = element("h3", "lis-section-heading", t("ตาราง dp", "DP table"));
  const dpNote = element("p", "lis-note", t(
    "dp[i] คือความยาวของ subsequence ที่เพิ่มขึ้นซึ่งลงท้ายที่ตำแหน่ง i",
    "dp[i] is the length of the longest increasing subsequence that ends at index i."
  ));
  const dpTable = element("div", "lis-dp-table");

  const answerPanel = element("section", "lis-answer-panel");
  const answerHeading = element("h3", "", t("คำตอบ LIS", "LIS result"));
  const answerSequence = element("div", "lis-answer-sequence");
  const answerNote = element("p", "lis-answer-note");
  answerPanel.append(answerHeading, answerSequence, answerNote);
  answerPanel.hidden = true;

  shell.board.append(
    sequenceField.label,
    sequenceHint,
    inputSummary,
    sequenceView,
    stepPanel,
    dpHeading,
    dpNote,
    dpTable,
    answerPanel
  );

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const applySequenceButton = actionButton(t("ใช้ชุดตัวเลขนี้", "Use this sequence"), applySequence, "button-outline");
  shell.actions.append(nextButton, applySequenceButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก", "Key idea"),
    t("จบที่ตำแหน่ง i", "End at index i"),
    t(
      "ทุกตัวเลขเริ่มเป็น subsequence ความยาว 1 ได้ ถ้าค่าก่อนหน้า nums[j] น้อยกว่า nums[i] ให้ลองต่อด้วย dp[j] + 1 แล้วเลือกค่าที่ยาวที่สุด",
      "Every number can start a subsequence of length 1. If an earlier nums[j] is smaller than nums[i], try extending it with dp[j] + 1 and keep the longest option."
    )
  );

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าการสุ่ม", "Randomization"), t("สุ่มลำดับตัวเลข", "Random sequence"));
  const lengthLimit = labelledInput(t("ความยาวสูงสุด (3–12)", "Maximum length (3–12)"), {
    type: "number",
    value: String(maxLength),
    min: MIN_RANDOM_LENGTH,
    max: MAX_LENGTH,
    step: 1
  });
  const valueLimitField = labelledInput(t("ค่าสัมบูรณ์สูงสุด (1–999)", "Maximum absolute value (1–999)"), {
    type: "number",
    value: String(valueLimit),
    min: 1,
    max: MAX_ABSOLUTE_VALUE,
    step: 1
  });
  const randomHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "สุ่มความยาวตั้งแต่ 3 ถึงเพดานที่ตั้งไว้ และสุ่มค่าตั้งแต่ −เพดาน ถึง +เพดาน",
      "Picks a length from 3 through the selected limit and values from −limit to +limit."
    )
  );
  const randomButton = actionButton(t("สุ่มและเริ่มใหม่", "Randomize and restart"), randomizeSequence, "button-outline");
  settings.append(lengthLimit.label, valueLimitField.label, randomHint, randomButton);

  function formatValues(numbers) {
    return numbers.join(", ");
  }

  function readSequence() {
    const raw = sequenceField.input.value.trim();
    const parts = raw ? raw.split(",").map((part) => part.trim()) : [];
    if (parts.length < 1 || parts.length > MAX_LENGTH || parts.some((part) => !/^-?\d+$/.test(part))) {
      sequenceField.input.setCustomValidity(t(
        `ใส่จำนวนเต็มคั่นด้วยจุลภาค 1–${MAX_LENGTH} ค่า`,
        `Enter 1–${MAX_LENGTH} whole numbers separated by commas.`
      ));
      sequenceField.input.reportValidity();
      return null;
    }

    const parsed = parts.map(Number);
    if (parsed.some((value) => Math.abs(value) > MAX_ABSOLUTE_VALUE)) {
      sequenceField.input.setCustomValidity(t(
        `แต่ละค่าต้องอยู่ระหว่าง −${MAX_ABSOLUTE_VALUE} ถึง ${MAX_ABSOLUTE_VALUE}`,
        `Each value must be between −${MAX_ABSOLUTE_VALUE} and ${MAX_ABSOLUTE_VALUE}.`
      ));
      sequenceField.input.reportValidity();
      return null;
    }

    sequenceField.input.setCustomValidity("");
    return parsed;
  }

  function resetWalkthrough() {
    dp = Array(values.length).fill(null);
    previous = Array(values.length).fill(-1);
    currentIndex = 0;
    computedCount = 0;
    lastComputedIndex = null;
    lastComparisons = [];
    resultIndices = [];
    complete = false;
    sequenceField.input.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("พร้อมแล้ว กดขั้นถัดไปเพื่อเริ่มคำนวณ dp[0]", "Ready. Press Next step to calculate dp[0]."));
    render();
  }

  function finish() {
    let bestIndex = 0;
    for (let index = 1; index < dp.length; index += 1) {
      if (dp[index] > dp[bestIndex]) bestIndex = index;
    }

    for (let index = bestIndex; index !== -1; index = previous[index]) {
      resultIndices.push(index);
    }
    resultIndices.reverse();
    complete = true;
    const message = t(
      `เสร็จแล้ว: ความยาว LIS เท่ากับ ${resultIndices.length}`,
      `Complete: the LIS length is ${resultIndices.length}.`
    );
    setStatus(shell, message, "success");
    showFeedback(shell, "success", message);
  }

  function nextStep() {
    if (complete) return;

    const index = currentIndex;
    let bestLength = 1;
    let bestPrevious = -1;
    const comparisons = [];

    for (let earlier = 0; earlier < index; earlier += 1) {
      const canExtend = values[earlier] < values[index];
      const candidate = canExtend ? dp[earlier] + 1 : null;
      const comparison = { index: earlier, canExtend, candidate, isBest: false };
      comparisons.push(comparison);
      if (candidate !== null && candidate > bestLength) {
        bestLength = candidate;
        bestPrevious = earlier;
      }
    }

    for (const comparison of comparisons) {
      comparison.isBest = comparison.index === bestPrevious;
    }

    dp[index] = bestLength;
    previous[index] = bestPrevious;
    lastComputedIndex = index;
    lastComparisons = comparisons;
    computedCount += 1;
    currentIndex += 1;

    if (currentIndex === values.length) finish();
    else setStatus(shell, t(
      `คำนวณ dp[${index}] = ${bestLength} แล้ว`,
      `Calculated dp[${index}] = ${bestLength}.`
    ));

    render();
  }

  function applySequence() {
    const parsed = readSequence();
    if (!parsed) return;

    values = parsed;
    sequenceField.input.value = formatValues(values);
    resetWalkthrough();
  }

  function randomizeSequence() {
    const parsedLength = lengthLimit.input.valueAsNumber;
    const parsedValueLimit = valueLimitField.input.valueAsNumber;
    if (!Number.isInteger(parsedLength) || parsedLength < MIN_RANDOM_LENGTH || parsedLength > MAX_LENGTH) {
      lengthLimit.input.setCustomValidity(t("เลือกจำนวนเต็มตั้งแต่ 3 ถึง 12", "Choose a whole number from 3 to 12."));
      lengthLimit.input.reportValidity();
      return;
    }
    if (!Number.isInteger(parsedValueLimit) || parsedValueLimit < 1 || parsedValueLimit > MAX_ABSOLUTE_VALUE) {
      valueLimitField.input.setCustomValidity(t("เลือกจำนวนเต็มตั้งแต่ 1 ถึง 999", "Choose a whole number from 1 to 999."));
      valueLimitField.input.reportValidity();
      return;
    }

    lengthLimit.input.setCustomValidity("");
    valueLimitField.input.setCustomValidity("");
    maxLength = parsedLength;
    valueLimit = parsedValueLimit;
    const length = randomInteger(MIN_RANDOM_LENGTH, maxLength);
    values = Array.from({ length }, () => randomInteger(-valueLimit, valueLimit));
    sequenceField.input.value = formatValues(values);
    resetWalkthrough();
  }

  function renderSequence() {
    sequenceView.replaceChildren();
    const resultSet = new Set(resultIndices);
    values.forEach((value, index) => {
      const classes = ["lis-item"];
      if (dp[index] !== null) classes.push("is-processed");
      if (!complete && index === currentIndex) classes.push("is-current");
      if (lastComparisons.some((comparison) => comparison.index === index)) classes.push("is-compared");
      if (complete && resultSet.has(index)) classes.push("is-in-lis");

      const item = element("div", classes.join(" "));
      item.setAttribute("role", "listitem");
      item.setAttribute("aria-label", t(
        `ตำแหน่ง ${index}, ค่า ${value}, ${dp[index] === null ? "ยังไม่คำนวณ" : `dp เท่ากับ ${dp[index]}`}`,
        `Index ${index}, value ${value}, ${dp[index] === null ? "not computed" : `dp is ${dp[index]}`}`
      ));
      item.append(
        element("span", "lis-index", `i=${index}`),
        element("strong", "lis-value", String(value)),
        element("span", "lis-item-dp", dp[index] === null ? "dp —" : `dp ${dp[index]}`)
      );
      sequenceView.append(item);
    });
  }

  function renderComparisons() {
    comparisonList.replaceChildren();
    if (lastComputedIndex === null) {
      comparisonList.append(element("p", "lis-empty-comparisons", t("ยังไม่มีการเปรียบเทียบ", "No comparisons yet.")));
      return;
    }

    if (lastComputedIndex === 0) {
      comparisonList.append(element("p", "lis-empty-comparisons", t(
        "ตำแหน่งแรกไม่มีค่าก่อนหน้าให้เปรียบเทียบ จึงเริ่มด้วย dp[0] = 1",
        "The first position has no earlier values, so it starts with dp[0] = 1."
      )));
      return;
    }

    for (const comparison of lastComparisons) {
      const item = element("div", `lis-comparison${comparison.isBest ? " is-best" : ""}`);
      const result = comparison.canExtend
        ? `dp[${comparison.index}] + 1 = ${comparison.candidate}`
        : t("ข้าม · ไม่เพิ่มขึ้น", "skip · not increasing");
      item.append(
        element("span", "lis-comparison-pair", `nums[${comparison.index}] = ${values[comparison.index]} < ${values[lastComputedIndex]}?`),
        element("strong", "lis-candidate", result)
      );
      comparisonList.append(item);
    }
  }

  function renderDpTable() {
    dpTable.replaceChildren();
    const resultSet = new Set(resultIndices);
    values.forEach((value, index) => {
      const classes = ["lis-dp-cell"];
      if (dp[index] !== null) classes.push("is-complete");
      if (index === lastComputedIndex) classes.push("is-current");
      if (complete && resultSet.has(index)) classes.push("is-in-lis");

      const cell = element("div", classes.join(" "));
      cell.append(
        element("span", "lis-dp-index", `i=${index} · ${value}`),
        element("strong", "lis-dp-value", dp[index] === null ? "—" : `dp ${dp[index]}`),
        element(
          "span",
          "lis-dp-parent",
          dp[index] === null ? "—" : previous[index] === -1 ? t("เริ่มที่นี่", "starts here") : `← i=${previous[index]}`
        )
      );
      dpTable.append(cell);
    });
  }

  function renderStep() {
    progress.textContent = t(
      `คำนวณแล้ว ${computedCount} จาก ${values.length} ตำแหน่ง`,
      `Computed ${computedCount} of ${values.length} positions`
    );
    if (lastComputedIndex === null) {
      stepTitle.textContent = t("เริ่มจากตำแหน่ง 0", "Start at index 0");
      explanation.textContent = t(
        "ตัวเลขทุกตัวเริ่มเป็น subsequence ความยาว 1 ได้ กดขั้นถัดไปเพื่อบันทึก dp[0] = 1",
        "Any single number is an increasing subsequence of length 1. Press Next step to set dp[0] = 1."
      );
      lastStep.textContent = "";
    } else {
      const index = lastComputedIndex;
      stepTitle.textContent = t(
        `ขั้น ${computedCount}: คำนวณ dp[${index}]`,
        `Step ${computedCount}: calculate dp[${index}]`
      );
      lastStep.textContent = index === 0
        ? t("dp[0] = 1 เพราะมีเพียงตัวเลขตัวเดียว", "dp[0] = 1 because this subsequence contains one number.")
        : t(
          `เลือกค่าที่ดีที่สุดสำหรับ ${values[index]}: dp[${index}] = ${dp[index]}${previous[index] === -1 ? " (เริ่มใหม่)" : ` โดยต่อจากตำแหน่ง ${previous[index]}`}`,
          `Best choice for ${values[index]}: dp[${index}] = ${dp[index]}${previous[index] === -1 ? " (start here)" : ` by extending index ${previous[index]}`}.`
        );
    }

    if (complete) {
      stepTitle.textContent = t("คำนวณครบแล้ว", "All positions computed");
      explanation.textContent = t(
        `ตาม previous ย้อนกลับจะได้ subsequence ที่ยาวที่สุด ความยาว ${resultIndices.length}`,
        `Follow the previous links to recover a longest increasing subsequence of length ${resultIndices.length}.`
      );
      inputSummary.textContent = t(
        "คำนวณครบทุกตำแหน่งแล้ว",
        "Every position has been computed."
      );
    } else if (computedCount > 0) {
      inputSummary.textContent = t(
        `ขั้นถัดไป: คำนวณตำแหน่ง ${currentIndex} (ค่า ${values[currentIndex]})`,
        `Next: compute index ${currentIndex} (value ${values[currentIndex]}).`
      );
    } else {
      inputSummary.textContent = t(
        "กดขั้นถัดไปเพื่อเริ่ม walkthrough",
        "Press Next step to begin the walkthrough."
      );
    }

    renderComparisons();
  }

  function renderAnswer() {
    answerPanel.hidden = !complete;
    if (!complete) return;

    answerSequence.replaceChildren(...resultIndices.map((index) => {
      const item = element("span", "lis-answer-item", String(values[index]));
      item.title = t(`ตำแหน่ง ${index}`, `Index ${index}`);
      return item;
    }));
    answerNote.textContent = t(
      `ความยาว ${resultIndices.length} · ตำแหน่งเดิม: ${resultIndices.join(", ")}`,
      `Length ${resultIndices.length} · original indices: ${resultIndices.join(", ")}`
    );
  }

  function render() {
    renderSequence();
    renderStep();
    renderDpTable();
    renderAnswer();
    const inputMatches = sequenceField.input.value.trim() === formatValues(values);
    nextButton.disabled = complete || !inputMatches;
    if (!inputMatches) {
      inputSummary.textContent = t(
        "ชุดตัวเลขถูกแก้ไข กด “ใช้ชุดตัวเลขนี้” เพื่อคำนวณชุดใหม่",
        "The sequence has changed. Choose “Use this sequence” to compute it."
      );
    }
    sequenceHint.textContent = inputMatches
      ? t("แก้รายการแล้วกด “ใช้ชุดตัวเลขนี้” เพื่อเริ่มใหม่", "Edit the list, then choose “Use this sequence” to restart.")
      : t("มีการแก้รายการตัวเลข กด “ใช้ชุดตัวเลขนี้” ก่อนคำนวณต่อ", "The list has changed. Choose “Use this sequence” before continuing.");
  }

  sequenceField.input.addEventListener("input", () => {
    sequenceField.input.setCustomValidity("");
    render();
  });
  lengthLimit.input.addEventListener("input", () => lengthLimit.input.setCustomValidity(""));
  valueLimitField.input.addEventListener("input", () => valueLimitField.input.setCustomValidity(""));

  resetWalkthrough();
}
