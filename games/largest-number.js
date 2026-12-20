import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js?v=223";

let NUMBERS = [3, 30, 34, 5, 9];
let RESULT = "9534330";
let maxCount = 6;
let maxNumber = 99;

const concat = (first, second) => `${first}${second}`;

const comesBefore = (first, second) => concat(first, second) > concat(second, first);

function largestNumber(values) {
  const ordered = [...values].sort((first, second) => {
    const left = concat(first, second);
    const right = concat(second, first);
    return left === right ? 0 : left > right ? -1 : 1;
  });
  const joined = ordered.join("");
  const trimmed = joined.replace(/^0+/, "");
  return trimmed === "" ? "0" : trimmed;
}

function buildSteps() {
  const steps = [
    {
      kind: "intro",
      numbers: NUMBERS,
      sorted: [],
      comparisons: [],
      insertAt: 0,
      result: "",
      title: t("สร้างจำนวนใหญ่สุดจากตัวเลข", "Largest number"),
      body: t(
        `มีตัวเลข [${NUMBERS.join(", ")}] ถ้าเรียงแบบปกติจะได้ [${[...NUMBERS].sort((a, b) => b - a).join(", ")}] แต่การต่อกันของสายสตริงอาจให้ผลต่างกัน คำตอบสุดท้ายคือ ${RESULT}`,
        `Given [${NUMBERS.join(", ")}], plain descending order gives [${[...NUMBERS].sort((a, b) => b - a).join(", ")}], but concatenated order can differ. The final answer is ${RESULT}.`,
      ),
      math: t(`อินพุต: [${NUMBERS.join(", ")}]\nผลลัพธ์: ${RESULT}`, `input: [${NUMBERS.join(", ")}]\nresult: ${RESULT}`),
    },
    {
      kind: "approach",
      numbers: NUMBERS,
      sorted: [],
      comparisons: [],
      insertAt: 0,
      result: "",
      title: t("เรียงด้วย comparator การต่อกัน", "Sort with a concatenation comparator"),
      body: t(
        "สำหรับจำนวนสองจำนวน a และ b ให้เทียบ a+b กับ b+a เป็นสตริง ถ้า a+b > b+a ให้ a อยู่ก่อน b ใช้ลำดับนี้เรียงทุกตัวแล้วต่อกัน ถ้าทุกตัวเป็น 0 ให้ตอบ 0 แทน",
        "For two numbers a and b, compare the strings a+b and b+a. If a+b is larger, a comes first. Sort all numbers with this rule, then join them; if every number is zero, return 0.",
      ),
      math: t("a before b ⇔ a+b > b+a\njoin(sorted) → result", "a before b ⇔ a+b > b+a\njoin(sorted) → result"),
    },
  ];

  const sorted = [];
  for (const value of NUMBERS) {
    const before = sorted.slice();
    const comparisons = [];
    let insertAt = sorted.length;
    for (let index = sorted.length - 1; index >= 0; index -= 1) {
      const other = sorted[index];
      const beforeFlag = comesBefore(value, other);
      comparisons.push({ value, other, before: beforeFlag, ab: concat(value, other), ba: concat(other, value) });
      if (beforeFlag) insertAt = index;
      else break;
    }
    sorted.splice(insertAt, 0, value);
    steps.push({
      kind: "insert",
      numbers: NUMBERS,
      value,
      before,
      after: sorted.slice(),
      sorted: sorted.slice(),
      comparisons,
      insertAt,
      result: "",
    });
  }

  steps.push({
    kind: "join",
    numbers: NUMBERS,
    sorted: sorted.slice(),
    comparisons: [],
    insertAt: sorted.length,
    result: RESULT,
    title: t("ต่อสายสตริง", "Join the strings"),
    body: t(
      `ลำดับที่เรียงแล้วคือ [${sorted.join(", ")}] ต่อกันเป็นสตริงจะได้ ${RESULT}`,
      `The sorted order is [${sorted.join(", ")}]; joining it gives ${RESULT}.`,
    ),
    math: t(`[${sorted.join(", ")}].join("") → ${RESULT}`, `[${sorted.join(", ")}].join("") → ${RESULT}`),
  });

  steps.push({
    kind: "done",
    numbers: NUMBERS,
    sorted: sorted.slice(),
    comparisons: [],
    insertAt: sorted.length,
    result: RESULT,
    title: t(`คำตอบ: ${RESULT}`, `Answer: ${RESULT}`),
    body: t(
      "ตัวเลขทุกตัวถูกเรียงด้วยกฎการต่อกันแล้ว และต่อเข้าด้วยกันจนได้จำนวนใหญ่สุด",
      "Every number is ordered by the concatenation rule, and the final string is the largest possible number.",
    ),
    math: t(`result = ${RESULT}`, `result = ${RESULT}`),
  });

  return steps;
}

let STEPS = buildSteps();

function makeNumbers() {
  const count = randomInteger(3, Math.max(3, maxCount));
  const ceiling = Math.max(0, maxNumber);
  const values = Array.from({ length: count }, (_, index) => {
    if (index === 0 && ceiling >= 10) return randomInteger(10, ceiling);
    return randomInteger(0, ceiling);
  });
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapAt = randomInteger(0, index);
    [values[index], values[swapAt]] = [values[swapAt], values[index]];
  }
  return values;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Largest Number", "Largest Number"),
    description: t(
      "เรียงตัวเลขด้วยกฎการต่อกันของสายสตริงแล้วต่อให้ได้จำนวนใหญ่สุด",
      "Sort numbers by concatenated string order, then join them into the largest number.",
    ),
  });

  shell.main.insertBefore(shell.actions, shell.board);

  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  let answerSolved = false;

  function newRound() {
    stopAuto();
    NUMBERS = makeNumbers();
    RESULT = largestNumber(NUMBERS);
    STEPS = buildSteps();
    stepIndex = 0;
    answerSolved = false;
    answerCheck.disabled = false;
    answerInput.disabled = false;
    answerInput.value = "";
    answerInput.placeholder = t("ใส่คำตอบเป็นสตริง", "Enter the answer as a string");
    answerInput.removeAttribute("aria-invalid");
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    clearFeedback(shell);
    render();
    setStatus(shell, t(`พารามิเตอร์ใหม่: [${NUMBERS.join(", ")}] → ${RESULT}`, `New parameters: [${NUMBERS.join(", ")}] → ${RESULT}`));
  }

  const stepCard = element("section", "ln-step-card");
  const kicker = element("p", "ln-kicker");
  const title = element("h3", "");
  const body = element("p", "ln-body");
  const math = element("p", "ln-math");
  stepCard.append(kicker, title, body, math);

  const topGrid = element("div", "ln-top-grid");
  const inputCard = element("section", "ln-card");
  const inputHead = element("div", "ln-card-head");
  inputHead.append(
    element("p", "ln-card-title", t("ตัวเลขป้อนเข้า", "Input numbers")),
    element("span", "ln-card-meta", t("ค่าที่กำลังใส่จะถูกไฮไลต์", "The value being inserted is highlighted")),
  );
  const input = element("div", "ln-chips");
  inputCard.append(inputHead, input);

  const sortCard = element("section", "ln-card");
  const sortHead = element("div", "ln-card-head");
  sortHead.append(
    element("p", "ln-card-title", t("ลำดับที่เรียงแล้ว", "Sorted order")),
    element("span", "ln-card-meta", t("แสดตำแหน่งวาง", "Shows the insertion slot")),
  );
  const sorted = element("div", "ln-chips");
  sortCard.append(sortHead, sorted);

  const compareCard = element("section", "ln-card");
  const compareHead = element("div", "ln-card-head");
  compareHead.append(
    element("p", "ln-card-title", t("การเทียบ comparator", "Comparator comparisons")),
    element("span", "ln-card-meta", t("a+b เทียบ b+a", "Compare a+b with b+a")),
  );
  const comparisons = element("div", "ln-comparisons");
  compareCard.append(compareHead, comparisons);

  const outputCard = element("section", "ln-card ln-output-card");
  const outputHead = element("div", "ln-card-head");
  outputHead.append(
    element("p", "ln-card-title", t("ผลลัพธ์", "Result")),
    element("span", "ln-card-meta", t("ต่อจากลำดับที่เรียงแล้ว", "Joined from the sorted order")),
  );
  const output = element("div", "ln-output");
  outputCard.append(outputHead, output);

  const log = element("div", "ln-log");
  const stage = element("div", "ln-stage");
  topGrid.append(inputCard, sortCard, compareCard);
  stage.append(stepCard, topGrid, outputCard, log);
  shell.board.append(stage);

  const approach = sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("เรียงด้วย comparator การต่อกัน", "Sort by concatenation"),
    t(
      "อย่าเรียงตามตัวเลขแทนกันเสมอให้เทียบสตริงต่อกัน: ถ้า a+b > b+a แล้ว a ควรมาก่อน b หลังเรียงเสร็จให้ต่อทุกตัว",
      "Do not compare numeric values alone. Compare the concatenations a+b and b+a; if a+b is larger, a comes first. Join after sorting.",
    ),
  );
  approach.append(element("div", "ln-complexity", t("เวลา O(n log n · การเทียบสตริง) · พื้นที่ O(n)", "Time O(n log n · string comparisons) · space O(n)")));

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามจำนวนตัวเลขและเวลาที่มี", "Choose based on the number of values and time"),
    [
      [
        t("เรียงด้วย comparator การต่อกัน", "Sort with a concatenation comparator"),
        t("O(n log n · การเทียบสตริง)", "O(n log n · string comparisons)"),
        t("วิธีใน repo: sort ด้วย comparator a+b > b+a", "Repo approach: sort with the a+b > b+a comparator"),
      ],
      [
        t("เรียงแบบ insertion/selection ด้วย comparator เดิม", "Insertion/selection sort with the same comparator"),
        t("O(n² · การเทียบสตริง)", "O(n² · string comparisons)"),
        t("โค้ดสั้น/ง่ายกว่า แต่ช้าเมื่อ n ใหญ่", "Shorter/simpler, but slower when n is large"),
      ],
      [
        t("สันธรรมดาทุกแบบแล้วเลือกค่าที่มากที่สุด", "Try every permutation and pick the largest"),
        t("O(n! · n)", "O(n! · n)"),
        t("ถูกต้องแต่ชามาก ใช้แค่ n เล็กมากเพื่อตรวจสอบ", "Correct but very slow; only practical for tiny n to verify"),
      ],
    ],
  );

  const related = sidePanel(
    shell.sidebar,
    t("ข้อคล้ายกัน", "Similar problems"),
    t("เรียงด้วยกฎเฉพาะ", "Custom comparator sorting"),
    t(
      "ข้อนี้ใช้ sorting แบบมี comparator ไม่ใช่การเรียงตัวเลขตามค่า; #75 ใช้ partition สำหรับค่าจำนวนน้อย ส่วน #56 ใช้เรียงตามช่วง",
      "This needs custom comparator sorting rather than numeric ordering; #75 uses partitioning for a small value set, and #56 sorts intervals.",
    ),
  );
  const relatedList = element("ul", "ln-related");
  relatedList.append(
    element("li", "", t("#75 Sort Colors — เรียงด้วย partition สำหรับ 0/1/2", "#75 Sort Colors — partition for 0/1/2")),
    element("li", "", t("#56 Merge Intervals — เรียงตาม start แล้ว merge", "#56 Merge Intervals — sort by start, then merge")),
  );
  related.append(relatedList);

  const answerCard = element("section", "answer-card module-side-panel answer-check-panel");
  answerCard.append(
    element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
    element("h2", "", t("สตริงคำตอบ", "Answer string")),
  );
  const answerText = element("span", "", t("ใส่จำนวนใหญ่สุดเป็นสตริง", "Enter the largest number as a string"));
  const answerLabel = element("label", "module-field");
  answerLabel.append(answerText);
  const answerInput = element("input", "module-input");
  answerInput.type = "text";
  answerInput.inputMode = "text";
  answerInput.placeholder = t("ใส่คำตอบเป็นสตริง", "Enter the answer as a string");
  answerLabel.append(answerInput);
  const answerCheck = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const answerMessage = element("div", "result-message answer-check-message");
  answerMessage.hidden = true;
  answerMessage.setAttribute("role", "status");
  answerCard.append(answerLabel, answerCheck, answerMessage);
  shell.sidebar.append(answerCard);

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนตัวเลขสูงสุด", "Maximum number count"),
    min: 3,
    max: 10,
    initial: 6,
    onApply: (value) => {
      maxCount = value;
      newRound();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่าสูงสุดของตัวเลข", "Maximum number value"),
    min: 0,
    max: 999,
    initial: 99,
    onApply: (value) => {
      maxNumber = value;
      newRound();
    },
  });

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์ใหม่", "New parameters"), newRound, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  shell.actions.append(nextButton, autoButton, randomButton, restartButton);

  function checkAnswer() {
    if (answerSolved) return;
    const raw = answerInput.value.trim();
    const actual = raw.replace(/\s+/g, "");
    if (!actual || actual !== RESULT) {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("ยังไม่ตรงคำตอบ ลองดูขั้น join หรือขั้นสุดท้าย", "Not the answer yet — check the join or final step.");
      answerInput.setAttribute("aria-invalid", "true");
      setStatus(shell, answerMessage.textContent, "error");
      return;
    }
    answerSolved = true;
    answerCheck.disabled = true;
    answerInput.disabled = true;
    answerMessage.hidden = false;
    answerMessage.dataset.kind = "success";
    answerMessage.textContent = t(`ถูกต้อง! คำตอบคือ ${RESULT}`, `Correct! The answer is ${RESULT}.`);
    showFeedback(shell, "success", answerMessage.textContent);
    setStatus(shell, answerMessage.textContent, "success");
  }

  answerInput.addEventListener("input", () => {
    answerInput.removeAttribute("aria-invalid");
    if (!answerSolved) {
      answerMessage.hidden = true;
      answerMessage.textContent = "";
      delete answerMessage.dataset.kind;
    }
  });

  function render() {
    const step = STEPS[stepIndex];
    const copy = stepContent(step);
    kicker.textContent = copy.kicker;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;

    renderInput(step);
    renderSorted(step);
    renderComparisons(step);
    renderOutput(step);
    renderLog();
    nextButton.disabled = stepIndex === STEPS.length - 1;
    nextButton.textContent = stepIndex === STEPS.length - 1 ? t("อยู่ที่ขั้นสุดท้าย", "At the last step") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function renderInput(step) {
    const current = step.kind === "insert" ? step.value : null;
    input.replaceChildren(
      ...step.numbers.map((value) => {
        const classes = ["ln-chip"];
        if (value === current) classes.push("is-current");
        return element("span", classes.join(" "), String(value));
      }),
    );
  }

  function renderSorted(step) {
    const values = step.kind === "insert" ? step.before || [] : (step.sorted || []);
    const slot = step.kind === "insert" ? step.insertAt : null;
    const chips = values.map((value, index) => element("span", "ln-chip is-sorted", String(value)));
    if (step.kind === "insert") {
      chips.splice(slot, 0, element("span", "ln-chip is-slot", "+"));
    }
    sorted.replaceChildren(
      ...chips,
      ...(step.kind === "insert" ? [element("span", "ln-chip is-current", String(step.value))] : []),
    );
  }

  function renderComparisons(step) {
    if (step.kind !== "insert") {
      comparisons.replaceChildren(
        element("div", "ln-compare-empty", t(
          step.kind === "join" || step.kind === "done"
            ? `เรียงเสร็จแล้ว: [${step.sorted.join(", ")}] → ${step.result}`
            : "กดขั้นถัดไปเพื่อเริ่มเทียบ",
          step.kind === "join" || step.kind === "done"
            ? `Sorted: [${step.sorted.join(", ")}] → ${step.result}`
            : "Press next step to start comparing.",
        )),
      );
      return;
    }

    comparisons.replaceChildren(
      ...step.comparisons.map((comparison) => {
        const row = element("div", "ln-compare-row");
        const main = element("div");
        main.append(
          element("strong", "", `${comparison.value} vs ${comparison.other}`),
          element("span", "", `${concat(comparison.value, comparison.other)} vs ${concat(comparison.other, comparison.value)}`),
        );
        const result = element("span", `ln-verdict ${comparison.before ? "is-before" : "is-after"}`, comparison.before
          ? t(`${comparison.value} ก่อน ${comparison.other}`, `${comparison.value} before ${comparison.other}`)
          : t(`${comparison.other} ก่อน ${comparison.value}`, `${comparison.other} before ${comparison.value}`));
        row.append(main, result);
        return row;
      }),
    );
  }

  function renderOutput(step) {
    if (step.kind === "join" || step.kind === "done") {
      output.replaceChildren(element("span", "ln-result", step.result));
      return;
    }
    const partial = (step.sorted || []).join("");
    output.replaceChildren(
      element("span", "ln-output-label", t("ผลลัพธ์ชั่วช่วง", "Partial result")),
      element("span", "ln-partial", partial || "—"),
    );
  }

  function renderLog() {
    log.replaceChildren(
      ...STEPS.slice(0, stepIndex + 1).map((step, index) => {
        const item = element("div", `ln-log-item${index === stepIndex ? " is-current" : ""}`);
        item.append(element("span", "ln-log-index", String(index + 1)), element("span", "", logMessage(step)));
        return item;
      }),
    );
  }

  function stepContent(step) {
    const stepNo = stepIndex + 1;
    const count = STEPS.length;
    switch (step.kind) {
      case "intro":
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · โจทย์`, `Step ${stepNo} / ${count} · Problem`),
          title: t("สร้างจำนวนใหญ่สุดจากตัวเลข", "Largest number"),
          body: t(
            `มี [${NUMBERS.join(", ")}] ต้องเรียงให้ต่อกันแล้วได้สตริงใหญ่สุด คำตอบคือ ${RESULT}`,
            `Given [${NUMBERS.join(", ")}], order the numbers so their concatenation is as large as possible. The answer is ${RESULT}.`,
          ),
          math: t(`อินพุต: [${NUMBERS.join(", ")}]\nผลลัพธ์: ${RESULT}`, `input: [${NUMBERS.join(", ")}]\nresult: ${RESULT}`),
        };
      case "approach":
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · strategy`, `Step ${stepNo} / ${count} · Strategy`),
          title: t("เรียงด้วย a+b เทียบ b+a", "Sort by a+b vs b+a"),
          body: t(
            "ถ้า a+b > b+a ให้ a อยู่ก่อน b ใช้ comparator นี้เรียงทุกตัว แล้วต่อเป็นสตริง ถ้าทุกค่าเป็น 0 ให้ตอบ 0",
            "If a+b is larger than b+a, a comes first. Sort with this comparator, then join; if all values are zero, return 0.",
          ),
          math: t("a before b ⇔ a+b > b+a", "a before b ⇔ a+b > b+a"),
        };
      case "insert": {
        const comparisons = step.comparisons.map((comparison) => (
          `${comparison.value}+${comparison.other}: ${comparison.ab} vs ${comparison.ba} → ${comparison.before ? `${comparison.value} ก่อน` : `${comparison.other} ก่อน`}`
        )).join("\n");
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · insert`, `Step ${stepNo} / ${count} · Insert`),
          title: t(`ใส่ ${step.value} ที่ตำแหน่ง ${step.insertAt + 1}`, `Insert ${step.value} at position ${step.insertAt + 1}`),
          body: t(
            `เทียบ ${step.value} กับค่าที่อยู่ข้างหน้าในลำดับที่เรียงแล้ว แล้วเลื่องค่าที่ควรอยู่หลัง ${step.value} ทั้งหมดไปทางขวา ตำแหน่งวางคือ ${step.insertAt + 1}`,
            `Compare ${step.value} with the sorted prefix, shift the values that should come after it, and insert at position ${step.insertAt + 1}.`,
          ),
          math: t(`${comparisons}\ninsert ${step.value} → [${step.after.join(", ")}]`, `${comparisons}\ninsert ${step.value} → [${step.after.join(", ")}]`),
        };
      }
      case "join":
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · join`, `Step ${stepNo} / ${count} · Join`),
          title: t("ต่อลำดับที่เรียงแล้ว", "Join the sorted order"),
          body: t(
            `ลำดับ [${step.sorted.join(", ")}] ต่อกันเป็นสตริงจะได้ ${step.result}`,
            `The order [${step.sorted.join(", ")}] joins to ${step.result}.`,
          ),
          math: t(`[${step.sorted.join(", ")}].join("") → ${step.result}`, `[${step.sorted.join(", ")}].join("") → ${step.result}`),
        };
      case "done":
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · สรุป`, `Step ${stepNo} / ${count} · Done`),
          title: t(`คำตอบ: ${step.result}`, `Answer: ${step.result}`),
          body: t("เรียงด้วย comparator การต่อกันเรียบร้อยและต่อผลลัพธ์ครบแล้ว", "The concatenation ordering is complete and the result is joined."),
          math: t(`result = ${step.result}`, `result = ${step.result}`),
        };
      default:
        return { kicker: "", title: "", body: "", math: "" };
    }
  }

  function logMessage(step) {
    switch (step.kind) {
      case "intro":
        return t(`โจทย์: [${NUMBERS.join(", ")}] → ${RESULT}`, `Task: [${NUMBERS.join(", ")}] → ${RESULT}`);
      case "approach":
        return t("เรียงด้วย a+b > b+a", "Sort by a+b > b+a");
      case "insert":
        return t(`ใส่ ${step.value} → [${step.after.join(", ")}]`, `Insert ${step.value} → [${step.after.join(", ")}]`);
      case "join":
        return t(`[${step.sorted.join(", ")}].join("") → ${step.result}`, `[${step.sorted.join(", ")}].join("") → ${step.result}`);
      case "done":
        return t(`คำตอบ: ${step.result}`, `Answer: ${step.result}`);
      default:
        return "";
    }
  }

  function nextStep() {
    if (stepIndex >= STEPS.length - 1) return;
    stopAuto();
    stepIndex += 1;
    render();
    setStatus(shell, t(`ไปที่ขั้น ${stepIndex + 1} จาก ${STEPS.length}`, `Step ${stepIndex + 1} of ${STEPS.length}.`));
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answerSolved = false;
    answerCheck.disabled = false;
    answerInput.disabled = false;
    answerInput.value = "";
    answerInput.removeAttribute("aria-invalid");
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มที่ขั้นแรก กดขั้นถัดไปเพื่อดูวิธีแก้", "Back to the first step. Press Next step."));
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      setStatus(shell, t("หยุดการเดินอัตโนมัติ", "Auto-play paused."));
      return;
    }
    if (stepIndex >= STEPS.length - 1) stepIndex = 0;
    startAuto();
    setStatus(shell, t("กำลังเดินอัตโนมัติ...", "Playing auto..."));
  }

  function startAuto() {
    stopAuto();
    autoPlaying = true;
    render();
    autoTimer = setInterval(() => {
      if (stepIndex >= STEPS.length - 1) {
        stopAuto();
        setStatus(shell, t("เดินทุกขั้นแล้ว", "Walked every step."));
        return;
      }
      stepIndex += 1;
      render();
    }, 1500);
  }

  function stopAuto() {
    autoPlaying = false;
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }

  render();
}