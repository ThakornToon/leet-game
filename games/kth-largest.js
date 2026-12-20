import {
  actionButton,
  clearFeedback,
  compareRow,
  createGameShell,
  element,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js?v=223";

const FIXED_VALUES = [3, 2, 1, 5, 7, 6, 4];
const FIXED_K = 3;

let VALUES = FIXED_VALUES.slice();
let K = FIXED_K;
let ANSWER = kthLargest(VALUES, K);
let STEPS = buildSteps(VALUES, K);
let maxSize = 12;
let maxValue = 9;
let maxK = 5;

function ordinal(value) {
  if (value % 100 >= 11 && value % 100 <= 13) return `${value}th`;
  const suffix = value % 10 === 1 ? "st" : value % 10 === 2 ? "nd" : value % 10 === 3 ? "rd" : "th";
  return `${value}${suffix}`;
}

function kthLargest(values, k) {
  return [...values].sort((first, second) => second - first)[k - 1];
}

function buildSteps(values, k) {
  const answer = kthLargest(values, k);
  const descending = [...values].sort((first, second) => second - first);
  const steps = [
    {
      kind: "intro",
      title: t("หาค่าที่มากเป็นอันดับ k", "Find the kth largest element"),
      body: t(
        `มี array [${values.join(", ")}] และ k = ${k} ต้องการค่าที่มากเป็นอันดับ ${k} ถ้าเรียงจากมากไปน้อยจะได้ [${descending.join(", ")}] ดังนั้นคำตอบคือ ${answer}`,
        `Given [${values.join(", ")}] and k = ${k}, find the ${ordinal(k)} largest. Sorted descending: [${descending.join(", ")}], so the answer is ${answer}.`,
      ),
      math: t(
        `เรียงลดลง: [${descending.join(", ")}]\nค่าที่ ${k} = ${answer}`,
        `Descending: [${descending.join(", ")}]\n${ordinal(k)} largest = ${answer}`,
      ),
    },
    {
      kind: "approach",
      title: t("ใช้ min-heap เก็บ k ค่าที่ใหญ่สุด", "Use a min-heap for the top k"),
      body: t(
        "ให้ heap เก็บค่าที่ใหญ่ที่สุด k ค่าที่เจอ แล้วหัวของ heap เป็นค่าที่เล็กที่สุดในกลุ่มนี้ ถ้าค่าถัดไปมากกว่าหัว เข่าเข้า top k ได้ ดังนั้นแทนที่หัวแล้ว sift down ถ้าไม่มากกว่าข้ามไป",
        "Keep the k largest values seen in a min-heap. Its root is the smallest of those k, so it is the kth largest so far. If a new value is greater than the root, replace it and sift down; otherwise skip it.",
      ),
      math: t("heap.size = k\nroot = min(top k) = kth largest ปัจจุบัน", "heap.size = k\nroot = min(top k) = current kth largest"),
    },
  ];

  const heap = [];

  const snapshot = () => ({
    values: heap.map((entry) => entry.value),
    indices: heap.map((entry) => entry.index),
  });

  const push = (value, index) => {
    heap.push({ value, index });
    let indexInHeap = heap.length - 1;
    while (indexInHeap > 0) {
      const parent = Math.floor((indexInHeap - 1) / 2);
      if (heap[parent].value <= heap[indexInHeap].value) break;
      [heap[parent], heap[indexInHeap]] = [heap[indexInHeap], heap[parent]];
      indexInHeap = parent;
    }
  };

  const siftDown = (start) => {
    let index = start;
    while (true) {
      const left = 2 * index + 1;
      const right = left + 1;
      let smallest = index;
      if (left < heap.length && heap[left].value < heap[smallest].value) smallest = left;
      if (right < heap.length && heap[right].value < heap[smallest].value) smallest = right;
      if (smallest === index) break;
      [heap[index], heap[smallest]] = [heap[smallest], heap[index]];
      index = smallest;
    }
  };

  for (let index = 0; index < k; index += 1) {
    const before = snapshot();
    push(values[index], index);
    const after = snapshot();
    steps.push({
      kind: "init",
      index,
      value: values[index],
      heapBefore: before.values,
      heapIndicesBefore: before.indices,
      heapAfter: after.values,
      heapIndicesAfter: after.indices,
    });
  }

  for (let index = k; index < values.length; index += 1) {
    const root = heap[0].value;
    if (values[index] <= root) {
      const before = snapshot();
      steps.push({
        kind: "skip",
        index,
        value: values[index],
        root,
        heapBefore: before.values,
        heapIndicesBefore: before.indices,
        heapAfter: before.values,
        heapIndicesAfter: before.indices,
      });
    } else {
      const before = snapshot();
      const oldRoot = heap[0].value;
      heap[0] = { value: values[index], index };
      siftDown(0);
      const after = snapshot();
      steps.push({
        kind: "replace",
        index,
        value: values[index],
        oldRoot,
        heapBefore: before.values,
        heapIndicesBefore: before.indices,
        heapAfter: after.values,
        heapIndicesAfter: after.indices,
      });
    }
  }

  const finalHeap = snapshot();
  steps.push({
    kind: "done",
    title: t(`คำตอบ: ${answer}`, `Answer: ${answer}`),
    body: t(
      `เหลือค่าใน heap ${k} ค่า และหัวคือค่าที่เล็กที่สุดในกลุ่มนี้ จึงเป็นค่าที่มากเป็นอันดับ ${k} คือ ${answer}`,
      `The heap has ${k} values and its root is the smallest among them, so it is the ${ordinal(k)} largest: ${answer}.`,
    ),
    math: t(`root = ${answer}\nkth largest = ${answer}`, `root = ${answer}\nkth largest = ${answer}`),
    heapAfter: finalHeap.values,
    heapIndicesAfter: finalHeap.indices,
    answerIndex: finalHeap.indices.find((index) => values[index] === answer) ?? values.indexOf(answer),
  });

  return steps;
}

function stepCopy(step, k) {
  if (step.kind === "init") {
    const first = step.index === 0;
    return {
      title: t(`ใส่ ${step.value} → heap [${step.heapAfter.join(", ")}]`, `Insert ${step.value} → heap [${step.heapAfter.join(", ")}]`),
      body: t(
        first
          ? "ค่าแรกถูกใส่ลง heap ทำให้ heap มีค่าเดียว"
          : `กำลังเติม heap ให้ครบ ${k} ค่า: ก่อนเติม ${step.heapBefore.length} ค่า หลังใส่ ${step.value} เป็น ${step.heapAfter.length} ค่า และเรียง sift up ให้ยังเป็น min-heap`,
        first
          ? "The first value becomes the only item in the heap."
          : `Filling the heap up to ${k} values: before inserting there were ${step.heapBefore.length}, after inserting ${step.value} there are ${step.heapAfter.length}; sift up keeps it a min-heap.`,
      ),
      math: t(
        `heap [${step.heapBefore.join(", ")}] + ${step.value} → [${step.heapAfter.join(", ")}]`,
        `heap [${step.heapBefore.join(", ")}] + ${step.value} → [${step.heapAfter.join(", ")}]`,
      ),
    };
  }

  if (step.kind === "replace") {
    return {
      title: t(`${step.value} > ${step.oldRoot} → แทนหัวและ sift down`, `${step.value} > ${step.oldRoot} → replace root and sift down`),
      body: t(
        `${step.value} มากกว่าหัว heap ${step.oldRoot} จึงเข้าอันดับ top ${k} แทนที่หัวเก่าแล้ว sift down เพื่อฟื้นฟู min-heap: [${step.heapBefore.join(", ")}] → [${step.heapAfter.join(", ")}]`,
        `${step.value} is greater than the heap root ${step.oldRoot}, so it enters the top ${k}. Replace the root and sift down to restore the min-heap: [${step.heapBefore.join(", ")}] → [${step.heapAfter.join(", ")}].`,
      ),
      math: t(
        `${step.value} > ${step.oldRoot} → heap [${step.heapBefore.join(", ")}] → [${step.heapAfter.join(", ")}]`,
        `${step.value} > ${step.oldRoot} → heap [${step.heapBefore.join(", ")}] → [${step.heapAfter.join(", ")}]`,
      ),
    };
  }

  if (step.kind === "skip") {
    return {
      title: t(`${step.value} <= ${step.root} → ข้าม`, `${step.value} <= ${step.root} → skip`),
      body: t(
        `${step.value} ไม่มากกว่าหัว heap ${step.root} ดังนั้นไม่เข้า top ${k} และ heap ไม่เปลี่ยน: [${step.heapAfter.join(", ")}]`,
        `${step.value} is not greater than the heap root ${step.root}, so it does not enter the top ${k} and the heap stays [${step.heapAfter.join(", ")}].`,
      ),
      math: t(
        `${step.value} <= ${step.root} → heap [${step.heapAfter.join(", ")}]`,
        `${step.value} <= ${step.root} → heap [${step.heapAfter.join(", ")}]`,
      ),
    };
  }

  return { title: step.title, body: step.body, math: step.math };
}

function legendDot(className, text) {
  const item = element("span", "kth-legend-item");
  item.append(element("span", `kth-legend-dot ${className}`), element("span", "", text));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("หาค่าที่มากเป็นอันดับ k", "Find the kth largest element"),
    description: t(
      "กำหนด array และ k หาค่าที่มากเป็นอันดับ k โดยไม่ต้องเรียงทั้งชุด โชว์ขั้นการรักษา k ค่าที่ใหญ่สุดด้วย min-heap",
      "Given an array and k, find the kth largest element without sorting everything. Walk through keeping the k largest values in a min-heap.",
    ),
  });

  shell.main.insertBefore(shell.actions, shell.board);

  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  let answerSolved = false;

  const stepCard = element("section", "kth-step-card");
  const kicker = element("p", "kth-kicker");
  const title = element("h3", "");
  const body = element("p", "kth-body");
  const math = element("p", "kth-math");
  stepCard.append(kicker, title, body, math);

  const grid = element("div", "kth-grid");
  const arrayCard = element("div", "kth-card");
  const arrayHead = element("div", "kth-card-head");
  arrayHead.append(
    element("p", "kth-card-title", t("ข้อมูลเข้า", "Input array")),
    element("span", "kth-card-meta", t("อ่านจากซ้ายไปขวา", "Read left to right")),
  );
  const bars = element("div", "kth-bars");
  const arrayLegend = element("div", "kth-legend");
  arrayLegend.append(
    legendDot("is-heap", t("อยู่ใน heap", "in heap")),
    legendDot("is-current", t("กำลังพิจารณา", "checking")),
    legendDot("is-past", t("ผ่านแล้ว / ข้าม", "processed / skipped")),
    legendDot("is-answer", t("คำตอบ", "answer")),
  );
  arrayCard.append(arrayHead, bars, arrayLegend);

  const heapCard = element("div", "kth-card");
  const heapHead = element("div", "kth-card-head");
  const heapMeta = element("span", "kth-card-meta", `k = ${K}`);
  heapHead.append(
    element("p", "kth-card-title", t("min-heap ขนาด k", "min-heap of size k")),
    heapMeta,
  );
  const heapArray = element("div", "kth-heap-array");
  const heapLabel = element(
    "p",
    "kth-heap-label",
    t("ค่าใน heap (หัวอยู่ช่องแรก)", "Heap values (root first)"),
  );
  const heapCaption = element(
    "p",
    "kth-heap-caption",
    t("หัว heap คือค่าที่เล็กที่สุดใน top k", "The heap root is the smallest value in the top k"),
  );
  heapCard.append(heapHead, heapLabel, heapArray, heapCaption);

  const log = element("div", "kth-log");
  grid.append(arrayCard, heapCard);
  const stage = element("div", "kth-stage");
  stage.append(grid, log);
  shell.board.append(stepCard, stage);

  const approach = sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("เก็บ top k ด้วย min-heap", "Keep the top k in a min-heap"),
    t(
      "heap เก็บค่าที่ใหญ่ที่สุด k ค่า และหัวเป็นค่าที่เล็กที่สุดในกลุ่มนี้ หัวจึงเป็น kth largest ที่อัปเดตแล้ว",
      "The heap holds the k largest values seen, and its root is the smallest of them, so the root is the kth largest so far.",
    ),
  );
  approach.append(element("div", "kth-complexity", t("เวลา O(n log k) · พื้นที่ O(k)", "Time O(n log k) · space O(k)")));

  const alternatives = sidePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามขนาด k และเวลาที่มี", "Choose based on k and the time you have"),
  );
  alternatives.append(
    compareRow(
      t("เรียงทั้งแล้วเลือก", "Sort all, then pick"),
      t("O(n log n)", "O(n log n)"),
      t("ง่าย แต่เปลืองถ้า k เล็ก", "Simple, but wasteful when k is small"),
    ),
    compareRow(
      t("min-heap ขนาด k", "Min-heap of size k"),
      t("O(n log k)", "O(n log k)"),
      t("วิธีใน repo: priority_queue min-heap (เก็บ k ตัวแรกแล้วแทนที่ถ้าเจอค่าใหญ่กว่า)", "Repo approach: priority_queue min-heap (keep the first k, replace when a larger value appears)"),
    ),
    compareRow(
      t("quickselect", "Quickselect"),
      t("O(n) average / O(n²) worst", "O(n) average / O(n²) worst"),
      t("เร็วเฉลี่ย but ซับซ้อนกว่า", "Faster on average, but more complex"),
    ),
  );

  const answerCard = element("section", "answer-card module-side-panel answer-check-panel");
  answerCard.append(
    element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
    element("h2", "", t("ค่าคำตอบ", "Answer")),
  );
  const answerText = element("span", "", t(`ค่าที่มากเป็นอันดับ ${K}`, `The ${ordinal(K)} largest value`));
  const answerLabel = element("label", "module-field");
  answerLabel.append(answerText);
  const answerInput = element("input", "module-input");
  answerInput.type = "number";
  answerInput.inputMode = "numeric";
  answerInput.placeholder = t("ใส่ค่าคำตอบ", "Enter the answer");
  answerLabel.append(answerInput);
  const answerCheck = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const answerMessage = element("div", "result-message answer-check-message");
  answerMessage.hidden = true;
  answerMessage.setAttribute("role", "status");
  answerCard.append(answerLabel, answerCheck, answerMessage);
  shell.sidebar.append(answerCard);

  randomSizeLimitControl(shell.sidebar, {
    label: t("ขนาดอาร์เรย์สูงสุด", "Maximum array size"),
    min: 3,
    max: 30,
    initial: 12,
    onApply: (value) => {
      maxSize = value;
      newRound();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่าสูงสุดในอาร์เรย์", "Maximum value in the array"),
    min: 1,
    max: 1000,
    initial: 9,
    onApply: (value) => {
      maxValue = value;
      newRound();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่า k สูงสุด", "Maximum k"),
    min: 1,
    max: 30,
    initial: 5,
    onApply: (value) => {
      maxK = value;
      newRound();
    },
  });

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const randomButton = actionButton(t("สุ่มชุดใหม่", "New array"), newRound, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  shell.actions.append(nextButton, autoButton, randomButton, restartButton);

  function newRound() {
    stopAuto();
    const size = randomInteger(3, maxSize);
    VALUES = Array.from({ length: size }, () => randomInteger(0, maxValue));
    K = randomInteger(1, Math.min(maxK, size));
    ANSWER = kthLargest(VALUES, K);
    STEPS = buildSteps(VALUES, K);
    stepIndex = 0;
    answerSolved = false;
    answerCheck.disabled = false;
    answerInput.disabled = false;
    answerInput.value = "";
    answerInput.placeholder = t("ใส่ค่าคำตอบ", "Enter the answer");
    answerInput.removeAttribute("aria-invalid");
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    answerText.textContent = t(`ค่าที่มากเป็นอันดับ ${K}`, `The ${ordinal(K)} largest value`);
    heapMeta.textContent = `k = ${K}`;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t(`พารามิเตอร์ใหม่: [${VALUES.join(", ")}], k = ${K} → คำตอบ ${ANSWER}`, `New parameters: [${VALUES.join(", ")}], k = ${K} → answer ${ANSWER}`),
    );
  }

  function checkAnswer() {
    if (answerSolved) return;
    const raw = answerInput.value.trim();
    if (!/^\d+$/.test(raw)) {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("ใส่จำนวนเต็มตั้งแต่ 0 ขึ้นไป", "Enter a non-negative whole number.");
      answerInput.setAttribute("aria-invalid", "true");
      setStatus(shell, answerMessage.textContent, "error");
      return;
    }
    const value = Number(raw);
    if (value !== ANSWER) {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("ยังไม่ตรงกับคำตอบ ลองดูขั้นสุดท้าย", "Not the answer yet — check the final step.");
      answerInput.setAttribute("aria-invalid", "true");
      setStatus(shell, answerMessage.textContent, "error");
      return;
    }
    answerSolved = true;
    answerCheck.disabled = true;
    answerInput.disabled = true;
    answerMessage.hidden = false;
    answerMessage.dataset.kind = "success";
    answerMessage.textContent = t(`ถูกต้อง! ค่าที่มากเป็นอันดับ ${K} คือ ${value}`, `Correct! The ${ordinal(K)} largest value is ${value}.`);
    showFeedback(shell, "success", answerMessage.textContent);
    setStatus(shell, answerMessage.textContent, "success");
  }

  answerInput.addEventListener("input", () => {
    answerInput.setCustomValidity("");
    answerInput.removeAttribute("aria-invalid");
    if (!answerSolved) {
      answerMessage.hidden = true;
      answerMessage.textContent = "";
      delete answerMessage.dataset.kind;
    }
  });

  function render() {
    const step = STEPS[stepIndex];
    const stepNo = stepIndex + 1;
    const count = STEPS.length;
    const copy = stepCopy(step, K);
    kicker.textContent = t(`ขั้น ${stepNo} / ${count} · ${step.kind === "done" ? "สรุป" : step.kind}`, `Step ${stepNo} / ${count} · ${step.kind}`);
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;

    renderArray(step);
    renderHeap(step);
    renderLog();
    nextButton.disabled = stepIndex === STEPS.length - 1;
    nextButton.textContent = stepIndex === STEPS.length - 1 ? t("อยู่ที่ขั้นสุดท้าย", "At the last step") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function renderArray(step) {
    const current = step.kind === "init" || step.kind === "skip" || step.kind === "replace" ? step.index : -1;
    const heapIndices = new Set(step.heapIndicesAfter || []);
    const answerIndex = step.kind === "done" ? step.answerIndex : -1;
    bars.replaceChildren(
      ...VALUES.map((value, index) => {
        const classes = ["kth-bar"];
        let state = t("รอ", "pending");
        if (step.kind === "intro" || step.kind === "approach") {
          classes.push(index < K ? " is-initial" : " is-pending");
          state = index < K ? t("ค่าเริ่มต้น", "initial") : t("รอ", "pending");
        } else if (step.kind === "done") {
          classes.push(index === answerIndex ? " is-answer" : " is-past");
          state = index === answerIndex ? t("คำตอบ", "answer") : t("ผ่านแล้ว", "processed");
        } else {
          if (index === current) classes.push(" is-current");
          else if (index < current) classes.push(" is-past");
          else classes.push(" is-pending");
          if (heapIndices.has(index)) classes.push(" is-in-heap");
          if (index === current) {
            state = step.kind === "skip" ? t("ข้าม", "skipped") : step.kind === "replace" ? t("เข้า heap", "in heap") : t("เพิ่มเข้า heap", "inserted");
          } else if (heapIndices.has(index)) {
            state = t("อยู่ใน heap", "in heap");
          } else if (index < current) {
            state = t("ผ่านแล้ว", "processed");
          }
        }
        const bar = element("div", classes.filter(Boolean).join(" "));
        bar.append(
          element("span", "kth-bar-index", String(index + 1)),
          element("strong", "", String(value)),
          element("span", "kth-bar-state", state),
        );
        bar.setAttribute("aria-label", t(`ค่าที่ index ${index + 1} คือ ${value}`, `Value at index ${index + 1} is ${value}`));
        return bar;
      }),
    );
  }

  function renderHeap(step) {
    const heap = step.kind === "intro" || step.kind === "approach" ? [] : step.heapAfter;
    heapArray.replaceChildren(
      ...(heap.length
        ? heap.map((value, index) => element("span", `kth-heap-cell${index === 0 ? " is-root" : ""}`, String(value)))
        : [element("span", "kth-heap-empty", "—")]),
    );
  }

  function renderLog() {
    log.replaceChildren(
      ...STEPS.slice(0, stepIndex + 1).map((step, index) => {
        const item = element("div", `kth-log-item${index === stepIndex ? " is-current" : ""}`);
        item.append(
          element("span", "kth-log-index", String(index + 1)),
          element("span", "", logMessage(step)),
        );
        return item;
      }),
    );
  }

  function logMessage(step) {
    switch (step.kind) {
      case "intro":
        return t(`โจทย์: [${VALUES.join(", ")}], k = ${K}`, `Task: [${VALUES.join(", ")}], k = ${K}`);
      case "approach":
        return t("ใช้ min-heap ขนาด k เก็บ top k", "Use a size-k min-heap for the top k");
      case "init":
        return t(`ใส่ ${step.value} → heap [${step.heapAfter.join(", ")}]`, `Insert ${step.value} → heap [${step.heapAfter.join(", ")}]`);
      case "skip":
        return t(`${step.value} <= ${step.root} → ข้าม`, `${step.value} <= ${step.root} → skip`);
      case "replace":
        return t(`${step.value} > ${step.oldRoot} → แทนและ sift down → heap [${step.heapAfter.join(", ")}]`, `${step.value} > ${step.oldRoot} → replace and sift down → heap [${step.heapAfter.join(", ")}]`);
      case "done":
        return t(`หัว heap = ${ANSWER} → คำตอบ ${ANSWER}`, `Heap root = ${ANSWER} → answer ${ANSWER}`);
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