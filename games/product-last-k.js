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
import {
  MAX_K,
  MAX_OPERATIONS,
  MAX_VALUE,
  MIN_K,
  MIN_OPERATIONS,
  buildSteps,
  exampleOperations,
  randomOperations,
} from "./product-last-k-core.js";

const AUTO_DELAY_MS = 850;

function countOperations(operations, type) {
  return operations.filter((operation) => operation.type === type).length;
}

function countZeros(operations) {
  return operations.filter((operation) => operation.type === "add" && operation.value === 0).length;
}

function lastZeroPosition(numbers) {
  const index = numbers.lastIndexOf(0);
  return index === -1 ? -1 : index + 1;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ผลคูณของ k ค่าสุดท้าย", "Product of the Last K Numbers"),
    description: t(
      "เพิ่มตัวเลขลงในสตรีม แล้วถามผลคูณของตัวเลข k ตัวล่าสุด ถ้า window มีศูนย์ผลคูณคือ 0 และ prefix จะเริ่มใหม่ที่ศูนย์",
      "Append values to a stream, then query the product of the last k values. A zero resets the prefix and makes any window containing it zero.",
    ),
  });

  let maxOps = MAX_OPERATIONS;
  let maxValue = MAX_VALUE;
  let maxK = MAX_K;
  let operations = exampleOperations();
  let steps = buildSteps(operations);
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;

  const visual = element("div", "plk-visual");

  const opsCard = element("section", "plk-card");
  const opsHead = element("div", "plk-card-head");
  opsHead.append(
    element("p", "section-label", t("ลำดับปัจจุบัน", "Current operations")),
    element("h3", "", t("add และ getProduct", "Adds and queries")),
  );
  const opsMeta = element("div", "plk-meta");
  const opsMetaCount = element("span", "plk-chip", "");
  const opsMetaAdds = element("span", "plk-chip", "");
  const opsMetaQueries = element("span", "plk-chip", "");
  const opsMetaZeros = element("span", "plk-chip", "");
  opsMeta.append(opsMetaCount, opsMetaAdds, opsMetaQueries, opsMetaZeros);
  const opsList = element("div", "plk-ops");
  const opsCaption = element(
    "p",
    "plk-caption",
    t(
      "แต่ละ add เพิ่มค่าลงสตรีม แต่ละ getProduct(k) ถามผลคูณ k ตัวล่าสุด และ k ไม่เกินจำนวนค่าปัจจุบัน",
      "Each add appends a value; each getProduct(k) asks for the product of the last k values, with k no larger than the current length.",
    ),
  );
  opsCard.append(opsHead, opsMeta, opsList, opsCaption);

  const streamCard = element("section", "plk-card");
  const streamHead = element("div", "plk-card-head");
  streamHead.append(
    element("p", "section-label", t("ข้อมูลปัจจุบัน", "Current data")),
    element("h3", "", t("ตัวเลขที่เพิ่มแล้ว", "Numbers added")),
  );
  const streamMeta = element("div", "plk-meta");
  const streamMetaLength = element("span", "plk-chip", "");
  const streamMetaZero = element("span", "plk-chip", "");
  streamMeta.append(streamMetaLength, streamMetaZero);
  const streamBoard = element("div", "plk-stream");
  const streamCaption = element(
    "p",
    "plk-caption",
    t(
      "อ่านจากซ้ายไปขวา ตัวเลขล่าสุดอยู่ขวาสุด เมื่อถามผลคูณ ช่องสีเขียวคือตัวเลขที่นำมาคูณ",
      "Read left to right. The newest number is on the right. Green numbers are included in the query.",
    ),
  );
  streamCard.append(streamHead, streamMeta, streamBoard, streamCaption);

  const prefixCard = element("section", "plk-card");
  const prefixHead = element("div", "plk-card-head");
  prefixHead.append(
    element("p", "section-label", t("ผลลัพธ์", "Result")),
    element("h3", "", t("ผลคูณสะสมตั้งแต่ศูนย์ล่าสุด", "Products since the last zero")),
  );
  const prefixMeta = element("div", "plk-meta");
  const prefixMetaLength = element("span", "plk-chip", "");
  const prefixMetaZero = element("span", "plk-chip", "");
  prefixMeta.append(prefixMetaLength, prefixMetaZero);
  const prefixBoard = element("div", "plk-prefix");
  const prefixCaption = element(
    "p",
    "plk-caption",
    t("prefix[0]=1 · add x (x≠0): push(last × x) · add 0: reset to [1]", "prefix[0]=1 · add x (x≠0): push(last × x) · add 0: reset to [1]"),
  );
  prefixCard.append(prefixHead, prefixMeta, prefixBoard, prefixCaption);

  const operationsDetails = element("details", "plk-details");
  operationsDetails.append(
    element("summary", "", t("ดูคำสั่งทั้งหมด", "View all operations")),
    opsCard,
  );
  const prefixDetails = element("details", "plk-details");
  prefixDetails.append(
    element("summary", "", t("ดูวิธีคำนวณแบบผลคูณสะสม", "View the cumulative product method")),
    prefixCard,
  );
  visual.append(streamCard, operationsDetails, prefixDetails);

  const stepCard = element("section", "plk-step-card");
  const progress = element("div", "plk-progress");
  const progressFill = element("span");
  progress.append(progressFill);
  const kicker = element("p", "plk-kicker", "");
  const stepTitle = element("h3", "plk-step-title", "");
  const stepBody = element("p", "plk-step-body", "");
  const stepMath = element("p", "plk-step-math", "");
  const detail = element("div", "plk-detail", "");
  const stats = element("div", "plk-stats", "");
  stepCard.append(progress, kicker, stepTitle, stepBody, stepMath, detail, stats);

  const layout = element("div", "plk-layout");
  layout.append(visual, stepCard);
  shell.board.append(layout);

  function renderOperations(step) {
    const resultByIndex = new Map(
      steps.filter((candidate) => candidate.kind === "query").map((candidate) => [candidate.index, candidate.result]),
    );

    opsMetaCount.textContent = t(`ดำเนินการ: ${operations.length}`, `Operations: ${operations.length}`);
    opsMetaAdds.textContent = t(`add: ${countOperations(operations, "add")}`, `Adds: ${countOperations(operations, "add")}`);
    opsMetaQueries.textContent = t(
      `getProduct: ${countOperations(operations, "query")}`,
      `Queries: ${countOperations(operations, "query")}`,
    );
    opsMetaZeros.textContent = t(`ศูนย์: ${countZeros(operations)}`, `Zeros: ${countZeros(operations)}`);

    opsList.replaceChildren();
    operations.forEach((operation, index) => {
      const chip = element(
        "div",
        `plk-op-chip ${operation.type === "add" ? "is-add" : "is-query"}${
          operation.type === "add" && operation.value === 0 ? " is-zero" : ""
        }`,
      );
      const label =
        operation.type === "add"
          ? t(`add ${operation.value}`, `add ${operation.value}`)
          : t(`getProduct(${operation.k})`, `getProduct(${operation.k})`);
      chip.append(element("span", "", label));

      if (operation.type === "query" && resultByIndex.get(index) === 0) chip.classList.add("is-zero-result");
      if (step.kind === "intro") {
        if (index === operations.length - 1) chip.classList.add("is-final");
      } else if (step.kind === "done") {
        if (index === operations.length - 1) chip.classList.add("is-current", "is-answer");
        else chip.classList.add("is-done");
      } else {
        if (index === step.index) chip.classList.add("is-current");
        else if (index < step.index) chip.classList.add("is-done");
        if (index === operations.length - 1) chip.classList.add("is-final");
      }

      chip.setAttribute(
        "aria-label",
        t(
          `ขั้น ${index + 1}: ${operation.type === "add" ? `เพิ่ม ${operation.value}` : `ถามผลคูณ ${operation.k} ตัวล่าสุด`}`,
          `Step ${index + 1}: ${operation.type === "add" ? `add ${operation.value}` : `getProduct(${operation.k})`}`,
        ),
      );
      opsList.append(chip);
    });
  }

  function renderStream(step) {
    const numbers = step.numbers;
    const lastZero = lastZeroPosition(numbers);

    streamMetaLength.textContent = t(`จำนวนค่า: ${numbers.length}`, `Values: ${numbers.length}`);
    streamMetaZero.textContent =
      lastZero === -1
        ? t("ศูนย์ล่าสุด: ไม่มี", "Last zero: none")
        : t(`ศูนย์ล่าสุด: ตำแหน่ง ${lastZero}`, `Last zero: position ${lastZero}`);

    streamBoard.replaceChildren();
    if (numbers.length === 0) {
      streamBoard.append(element("p", "plk-empty", t("ยังไม่มีค่าในสตรีม", "The stream is empty.")));
      return;
    }

    let windowStart = -1;
    let addedIndex = -1;
    if (step.kind === "query") windowStart = numbers.length - step.k;
    else if (step.kind === "done") windowStart = numbers.length - step.lastQuery.k;
    else if (step.kind === "add") addedIndex = numbers.length - 1;

    numbers.forEach((value, index) => {
      const chip = element("div", "plk-stream-chip");
      if (value === 0) chip.classList.add("is-zero");
      if (windowStart >= 0 && index >= windowStart) chip.classList.add("is-window");
      if (windowStart >= 0 && index < windowStart) chip.classList.add("is-outside-window");
      if (index === addedIndex) chip.classList.add("is-added");
      if (index === lastZero - 1) chip.classList.add("is-last-zero");

      chip.append(
        element("span", "plk-stream-index", t(`ตัวที่ ${index + 1}`, `#${index + 1}`)),
        element("strong", "", String(value)),
      );
      chip.setAttribute(
        "aria-label",
        t(`ค่าที่ ${index + 1}: ${value}`, `Value ${index + 1}: ${value}`),
      );
      streamBoard.append(chip);
    });
  }

  function renderPrefix(step) {
    const prefix = step.prefix;
    const lastZero = lastZeroPosition(step.numbers);

    prefixMetaLength.textContent = t(`prefix length: ${prefix.length}`, `Prefix length: ${prefix.length}`);
    prefixMetaZero.textContent =
      lastZero === -1
        ? t("ศูนย์ล่าสุด: ไม่มี", "Last zero: none")
        : t(`ศูนย์ล่าสุด: ตำแหน่ง ${lastZero}`, `Last zero: position ${lastZero}`);

    const query = step.kind === "done" ? step.lastQuery : step.kind === "query" ? step : null;

    prefixBoard.replaceChildren();
    prefix.forEach((value, index) => {
      const row = element("div", "plk-prefix-row");
      if (index === 0) row.classList.add("is-base");

      if (step.kind === "add") {
        if (index === prefix.length - 1) row.classList.add("is-current");
        if (step.reset && index === 0) row.classList.add("is-reset");
      } else if (query) {
        if (query.reason === "division") {
          if (index === prefix.length - 1) row.classList.add("is-numerator");
          if (index === prefix.length - query.k - 1) row.classList.add("is-denominator");
        } else if (query.reason === "zero-in-window") {
          row.classList.add("is-zero-window");
        }
      }

      row.append(
        element("span", "plk-prefix-index", String(index)),
        element("strong", "", String(value)),
      );
      prefixBoard.append(row);
    });
  }

  function renderAddDetail(step) {
    if (step.reset) {
      detail.replaceChildren(
        element(
          "div",
          "plk-warning",
          t(
            "ถ้าเลือกช่วงที่มี 0 ผลคูณของช่วงนั้นจะเป็น 0",
            "Any selected range containing 0 has a product of 0.",
          ),
        ),
      );
      return;
    }

    detail.replaceChildren();
  }

  function renderQueryDetail(step) {
    if (step.reason === "too-few") {
      detail.replaceChildren(
        element("div", "plk-warning", t("ตัวเลขไม่พอสำหรับ k ตัว", "There are fewer than k numbers.")),
      );
      return;
    }

    const equation = element("div", "plk-equation");
    step.window.forEach((value, index) => {
      if (index > 0) equation.append(element("span", "plk-operator", "×"));
      equation.append(element("span", `plk-factor${value === 0 ? " is-zero" : ""}`, String(value)));
    });
    equation.append(
      element("span", "plk-operator", "="),
      element("strong", "plk-result", String(step.result)),
    );
    detail.replaceChildren(
      element("div", "plk-block-label", t(`คูณ ${step.k} ตัวล่าสุด`, `Multiply the last ${step.k} numbers`)),
      equation,
    );
    const method = element("details", "plk-details");
    method.append(
      element("summary", "", t("ดูวิธีใช้ผลคูณสะสม", "View the cumulative calculation")),
      element("p", "plk-caption", step.reason === "zero-in-window"
        ? t("ช่วงที่เลือกมี 0 ผลคูณจึงเป็น 0", "The selected numbers include 0, so the product is 0.")
        : t(`ผลคูณสะสมล่าสุด ${step.numerator} ÷ ผลคูณก่อนช่วงที่เลือก ${step.denominator} = ${step.result}`,
            `Latest cumulative product ${step.numerator} ÷ product before the selected range ${step.denominator} = ${step.result}`)),
    );
    detail.append(method);
  }

  function renderDoneDetail(step) {
    const rows = step.operationSteps.map((operationStep) => {
      const row = element("div", "plk-summary-row");
      const label =
        operationStep.kind === "add"
          ? t(`add ${operationStep.value}`, `add ${operationStep.value}`)
          : t(`getProduct(${operationStep.k})`, `getProduct(${operationStep.k})`);
      const note =
        operationStep.kind === "add"
          ? operationStep.reset
            ? t("reset prefix", "reset prefix")
            : t("appended", "appended")
          : operationStep.result === 0
            ? t("0 (zero in window)", "0 (zero in window)")
            : String(operationStep.result);
      row.append(element("span", "", label), element("strong", "", note));
      return row;
    });

    detail.replaceChildren(
      element("div", "plk-block-label", t("สรุปทุกขั้น", "All steps")),
      ...rows,
      element("div", "plk-final-note", t(`คำตอบสุดท้าย: ${step.answer}`, `Final answer: ${step.answer}`)),
    );
  }

  function stat(label, value) {
    const wrap = element("div", "plk-stat");
    wrap.append(element("span", "plk-stat-label", label), element("strong", "", value));
    return wrap;
  }

  function renderStats(step) {
    if (step.kind === "intro") {
      stats.replaceChildren(
        stat(t("จำนวนการดำเนินการ", "Operations"), String(operations.length)),
        stat(t("add", "Adds"), String(countOperations(operations, "add"))),
        stat(t("getProduct", "Queries"), String(countOperations(operations, "query"))),
        stat(t("ศูนย์ใน stream", "Zeros in stream"), String(countZeros(operations))),
      );
      return;
    }

    if (step.kind === "add") {
      stats.replaceChildren(
        stat(t("จำนวนค่าในสตรีม", "Values in stream"), String(step.total)),
        stat(t("prefix length", "Prefix length"), String(step.prefix.length)),
        stat(t("ค่าสุดท้าย", "Last value"), String(step.value)),
        stat(t("reset", "Reset"), step.reset ? t("ใช้", "Yes") : t("ไม่ใช้", "No")),
      );
      return;
    }

    if (step.kind === "query") {
      stats.replaceChildren(
        stat(t("จำนวนค่าในสตรีม", "Values in stream"), String(step.total)),
        stat(t("prefix length", "Prefix length"), String(step.prefix.length)),
        stat(t("k", "k"), String(step.k)),
        stat(t("window มีศูนย์", "Window has zero"), step.zeroInWindow ? t("ใช้", "Yes") : t("ไม่ใช้", "No")),
        stat(t("ผลลัพธ์", "Result"), String(step.result)),
      );
      return;
    }

    stats.replaceChildren(
      stat(t("จำนวนการดำเนินการ", "Operations"), String(operations.length)),
      stat(t("add", "Adds"), String(countOperations(operations, "add"))),
      stat(t("getProduct", "Queries"), String(countOperations(operations, "query"))),
      stat(t("ศูนย์ใน stream", "Zeros in stream"), String(countZeros(operations))),
      stat(t("คำตอบสุดท้าย", "Final answer"), String(step.answer)),
    );
  }

  function renderStep(step) {
    const final = stepIndex === steps.length - 1;
    const progress = steps.length > 1 ? stepIndex / (steps.length - 1) : 0;

    progressFill.style.width = `${progress * 100}%`;
    kicker.textContent = t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`);

    if (step.kind === "intro") {
      stepTitle.textContent = t("เริ่มจากเพิ่มตัวเลข", "Start by adding numbers");
      stepBody.textContent = t(
        "add เพิ่มตัวเลขทางขวา ส่วน getProduct(k) ให้คูณตัวเลข k ตัวจากด้านขวาสุด เช่น getProduct(2) ใช้สองตัวล่าสุด",
        "add puts a number on the right. getProduct(k) multiplies the last k numbers. For example, getProduct(2) uses the two rightmost numbers.",
      );
      stepMath.textContent = t(
        "ตัวเลขล่าสุด → อยู่ขวาสุด",
        "Newest number → rightmost",
      );
      detail.replaceChildren();
      renderStats(step);
      return;
    }

    if (step.kind === "add") {
      stepTitle.textContent = t(`เพิ่ม ${step.value}`, `Add ${step.value}`);
      if (step.reset) {
        stepBody.textContent = t(
          "วาง 0 ต่อท้ายตัวเลขเดิม ตัวเลขนี้จะมีผลเมื่อถูกเลือกมาคูณด้วย",
          "Put 0 at the end of the list. It affects a product when it is included in the selection.",
        );
      } else {
        stepBody.textContent = t(
          `วาง ${step.value} ต่อท้าย ตัวเลขล่าสุดจึงอยู่ขวาสุด`,
          `Put ${step.value} at the end. It is now the newest number.`,
        );
      }
      stepMath.textContent = t(`เพิ่มแล้ว ${step.total} ตัว`, `${step.total} numbers added`);
      renderAddDetail(step);
      renderStats(step);
      return;
    }

    if (step.kind === "query") {
      stepTitle.textContent = t(`หา ${step.k} ตัวล่าสุด · getProduct(${step.k})`, `Last ${step.k} numbers · getProduct(${step.k})`);
      if (step.reason === "zero-in-window") {
        stepBody.textContent = t(
          "ตัวเลขที่เลือกมี 0 อยู่ด้วย เมื่อคูณกับ 0 ผลลัพธ์จะเป็น 0 เสมอ",
          "The selected numbers include 0. Any product containing 0 is 0.",
        );
      } else if (step.reason === "division") {
        stepBody.textContent = t(
          `เลือก ${step.k} ตัวจากขวาสุด แล้วคูณเข้าด้วยกัน`,
          `Take the ${step.k} numbers from the right and multiply them.`,
        );
      } else {
        stepBody.textContent = t(
          `k = ${step.k} มากกว่าจำนวนค่า ${step.total} ดังนั้นไม่มี window ที่ใช้ได้ (กรณีป้องกัน; โจทย์การรับประกัน k <= จำนวนค่า)`,
          `k = ${step.k} is larger than the ${step.total} values, so there is no valid window (defensive case; the problem guarantees k <= length).`,
        );
      }
      stepMath.textContent = t(`ผลคูณ = ${step.result}`, `Product = ${step.result}`);
      renderQueryDetail(step);
      renderStats(step);
      return;
    }

    stepTitle.textContent = t(`คำตอบ: ${step.answer}`, `Answer: ${step.answer}`);
    const query = step.lastQuery;
    const reasonNote =
      query.reason === "zero-in-window"
        ? t("เพราะ window รวมศูนย์ล่าสุด", "because the window includes the latest zero")
        : "";
    stepBody.textContent = t(
      `ขั้นสุดคือ getProduct(${query.k}) ผลลัพธ์คือ ${step.answer} ${reasonNote} และ stream สิ้นสุดที่ [${step.numbers.join(", ")}]`,
      `The final operation is getProduct(${query.k}); its result is ${step.answer} ${reasonNote} and the stream ends with [${step.numbers.join(", ")}].`,
    );
    stepMath.textContent = t(
      `${query.window.join(" × ")} = ${step.answer}`,
      `${query.window.join(" × ")} = ${step.answer}`,
    );
    renderDoneDetail(step);
    renderStats(step);
  }

  function render() {
    const step = steps[stepIndex];
    const final = stepIndex === steps.length - 1;

    renderOperations(step);
    renderStream(step);
    renderPrefix(step);
    renderStep(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = final;
    resultButton.disabled = final;
    autoButton.disabled = final;
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    if (final) {
      answer.input.disabled = false;
      answer.check.disabled = false;
    } else {
      answer.reset();
      answer.input.disabled = true;
      answer.check.disabled = true;
    }

    if (final) {
      setStatus(shell, t(`คำตอบสุดท้ายคือ ${step.answer}`, `The final answer is ${step.answer}.`), "success");
      showFeedback(shell, "success", t(`พบคำตอบสุดท้าย: ${step.answer}`, `Found the final answer: ${step.answer}.`));
    } else {
      setStatus(
        shell,
        stepIndex === 0
          ? t("กดขั้นถัดไปหรือเล่นอัตโนมัติเพื่อเริ่ม", "Press Next step or Auto play to begin.")
          : t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`),
        "",
      );
      clearFeedback(shell);
    }
  }

  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    () => {
      stopAuto();
      if (stepIndex > 0) {
        stepIndex -= 1;
        render();
      }
    },
    "button-outline",
  );
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => {
    stopAuto();
    if (stepIndex < steps.length - 1) {
      stepIndex += 1;
      render();
    }
  }, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => {
    stopAuto();
    if (stepIndex !== steps.length - 1) {
      stepIndex = steps.length - 1;
      render();
    }
  }, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), () => {
    stopAuto();
    stepIndex = 0;
    render();
  }, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");

  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";

  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  const answer = answerPanel(shell, {
    title: t("คำตอบสุดท้าย", "Final answer"),
    label: t("ผลคูณจาก getProduct สุด", "Product from the final getProduct"),
    type: "number",
    min: 0,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่คำตอบ", "Enter the answer") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        return { ok: false, message: t("ใส่จำนวนเต็ม", "Enter a whole number") };
      }
      const expected = steps[steps.length - 1].answer;
      if (parsed !== expected) {
        return {
          ok: false,
          message: t(`ยังไม่ถูก — คำตอบคือ ${expected}`, `Not yet — the answer is ${expected}`),
        };
      }
      return {
        ok: true,
        message: t(`ถูกต้อง! คำตอบคือ ${expected}`, `Correct! The answer is ${expected}`),
      };
    },
  });
  answer.input.disabled = true;
  answer.check.disabled = true;

  const how = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("prefix products ตั้งแต่ศูนย์ล่าสุด", "prefix products since the last zero"),
    t(
      "เก็บผลคูณต่อเนื่องของตัวเลขที่ไม่ใช่ศูนย์ตั้งแต่ศูนย์ล่าสุด เมื่อเจอ 0 ให้รีเซ็ตเป็น [1] แล้วค่อย push ต่อ",
      "Store cumulative products of non-zero values since the last zero; on 0 reset to [1], then continue.",
    ),
  );
  how.append(
    element(
      "div",
      "plk-formula",
      [
        "prefix = [1]",
        "add x: x === 0 ? prefix = [1] : prefix.push(prefix.last × x)",
        "getProduct(k): prefix.length <= k ? 0 : prefix.last / prefix[prefix.length - k - 1]",
      ].join("\n"),
    ),
    element(
      "p",
      "plk-side-note",
      t(
        "ถ้า prefix.length <= k แสดงว่า window ล่าสุดไม่ถึงจุดที่จะผ่านศูนย์ล่าสุด (หรือสั้นกว่า k) ดังนั้นผลคูณเป็น 0 โจทย์การรับประกัน k <= จำนวนค่าใน stream จึงไม่ต้องตอบ -1",
        "If prefix.length <= k, the last-k window reaches the last zero (or the segment is shorter than k), so the product is 0. The problem guarantees k <= stream length, so -1 is not used.",
      ),
    ),
  );

  const howLegend = element("div", "plk-legend");
  howLegend.append(
    legendItem("0", t("ศูนย์/รีเซ็ต", "zero / reset"), "is-zero"),
    legendItem("window", t("window ล่าสุด", "last-k window"), "is-window"),
    legendItem("added", t("ค่าเพิ่มล่าสุด", "newest value"), "is-added"),
    legendItem("num/den", t("prefix ที่ใช้คำนวณ", "prefix used in division"), "is-used"),
    legendItem("reset", t("prefix หลังรีเซ็ต", "prefix after reset"), "is-reset"),
  );
  how.append(howLegend);

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("การหาร prefix ทำให้ query O(1)","prefix division makes queries O(1)"),
    t(
      "ผลคูณ k ตัวล่าสุด = prefix ล่าสุด / prefix ก่อนหน้า k ตัว และ 0 จะรีเซ็ต prefix จึงไม่ต้องคูณใหม่",
      "The product of the last k values is the current prefix divided by the prefix k values back, and 0 resets the prefix so no recomputation is needed.",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("ตัวอย่าง", "Example"),
    t("3,0,2,5,4,8", "3,0,2,5,4,8"),
    t(
      "getProduct(2)=20, getProduct(3)=40, getProduct(4)=0 (มี 0 ใน window), หลัง add 8 แล้ว getProduct(2)=32",
      "getProduct(2)=20, getProduct(3)=40, getProduct(4)=0 (contains 0), then after add 8, getProduct(2)=32.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ทำไม prefix เร็ว", "Why prefix is fast"),
    t(
      "การคูณ k ตัวล่าสุดทีละครั้งใช้ O(k) ต่อ query ส่วน prefix + reset ใช้ O(1) ต่อ add/getProduct และพื้นที่ O(n)",
      "Multiplying the last k values per query costs O(k) per query; prefix plus reset costs O(1) per add/getProduct and O(n) space.",
    ),
    [
      [
        t("คูณทีละตัว", "brute force"),
        t("O(k) ต่อ query", "O(k) per query"),
        t("คูณ k ตัวล่าสุดเมื่อถูกถาม", "Multiply the last k values when queried"),
      ],
      [
        t("prefix + reset", "this approach"),
        t("O(1) ต่อ add/getProduct", "O(1) per add/getProduct"),
        t("เก็บ prefix ตั้งแต่ศูนย์ล่าสุดและใช้การหาร", "Keep the prefix since the last zero and divide"),
      ],
      [
        t("พื้นที่", "space"),
        t("O(n)", "O(n)"),
        t("stream และ prefix ความยาว n", "stream and prefix of length n"),
      ],
    ],
  );

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่า", "Settings"), t("เพดานอินพุต", "Input limits"));
  const opsField = labelledInput(t("เพดานจำนวนการดำเนินการ (4–10)", "Maximum operations (4–10)"), {
    type: "number",
    value: String(maxOps),
    min: String(MIN_OPERATIONS),
    max: String(MAX_OPERATIONS),
    step: "1",
  });
  const valueField = labelledInput(t("เพดานค่า (1–10)", "Maximum value (1–10)"), {
    type: "number",
    value: String(maxValue),
    min: "1",
    max: String(MAX_VALUE),
    step: "1",
  });
  const kField = labelledInput(t("เพดาน k (1–10)", "Maximum k (1–10)"), {
    type: "number",
    value: String(maxK),
    min: String(MIN_K),
    max: String(MAX_K),
    step: "1",
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้เป็นเพดานของการสุ่ม ไม่ใช่ขนาดตายตัว การสุ่มจะสร้าง 4–เพดานการดำเนินการ ค่า 0–เพดานค่า (อาจมี 0) และ k 1–เพดาน k ที่ไม่เกินจำนวนค่าปัจจุบัน; บาง query ตั้งใจให้ window รวมศูนย์เพื่อแสดง 0",
      "These are randomization ceilings, not fixed sizes. Random rounds use 4–max operations, values 0–max value (zeros may appear), and k 1–max k no larger than the current length; some queries intentionally include the last zero to show 0.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(opsField.label, valueField.label, kField.label, settingsHint, applyButton);

  function newRound() {
    stopAuto();
    operations = randomOperations(maxOps, maxValue, maxK);
    steps = buildSteps(operations);
    stepIndex = 0;
    answer.reset();
    answer.input.disabled = true;
    answer.check.disabled = true;
    render();
  }

  function applyLimits() {
    const nextOps = opsField.input.valueAsNumber;
    const nextValue = valueField.input.valueAsNumber;
    const nextK = kField.input.valueAsNumber;

    opsField.input.setCustomValidity(
      Number.isInteger(nextOps) && nextOps >= MIN_OPERATIONS && nextOps <= MAX_OPERATIONS
        ? ""
        : t(`ใส่จำนวนการดำเนินการตั้งแต่ ${MIN_OPERATIONS} ถึง ${MAX_OPERATIONS}`, `Enter operations from ${MIN_OPERATIONS} to ${MAX_OPERATIONS}.`),
    );
    valueField.input.setCustomValidity(
      Number.isInteger(nextValue) && nextValue >= 1 && nextValue <= MAX_VALUE
        ? ""
        : t(`ใส่ค่าตั้งแต่ 1 ถึง ${MAX_VALUE}`, `Enter a value from 1 to ${MAX_VALUE}.`),
    );
    kField.input.setCustomValidity(
      Number.isInteger(nextK) && nextK >= MIN_K && nextK <= MAX_K
        ? ""
        : t(`ใส่ค่า k ตั้งแต่ ${MIN_K} ถึง ${MAX_K}`, `Enter k from ${MIN_K} to ${MAX_K}.`),
    );

    if (!opsField.input.reportValidity() || !valueField.input.reportValidity() || !kField.input.reportValidity()) {
      setStatus(shell, t("ตรวจสอบค่าเพดานอีกครั้ง", "Check the input limits."), "error");
      return;
    }

    maxOps = nextOps;
    maxValue = nextValue;
    maxK = nextK;
    newRound();
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;

    auto = true;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    auto = false;
  }

  function legendItem(symbol, label, className) {
    const item = element("div", "plk-legend-item");
    item.append(element("span", `plk-swatch ${className}`, symbol));
    item.append(element("span", "", label));
    return item;
  }

  render();
}
