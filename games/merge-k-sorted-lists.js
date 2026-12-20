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

let LISTS = [[1, 4, 5], [1, 3, 4], [2, 6]];
let MERGED = [1, 1, 2, 3, 4, 4, 5, 6];
let LABELS = LISTS.map((_, index) => `L${index}`);
let maxLists = 4;
let maxListSize = 4;
let maxValue = 9;

function compareEntries(first, second) {
  return first.value - second.value || first.list - second.list || first.index - second.index;
}

function siftUp(heap, index) {
  while (index > 0) {
    const parent = Math.floor((index - 1) / 2);
    if (compareEntries(heap[parent], heap[index]) <= 0) break;
    [heap[parent], heap[index]] = [heap[index], heap[parent]];
    index = parent;
  }
}

function siftDown(heap, index) {
  while (true) {
    const left = 2 * index + 1;
    const right = left + 1;
    let smallest = index;
    if (left < heap.length && compareEntries(heap[left], heap[smallest]) < 0) smallest = left;
    if (right < heap.length && compareEntries(heap[right], heap[smallest]) < 0) smallest = right;
    if (smallest === index) break;
    [heap[index], heap[smallest]] = [heap[smallest], heap[index]];
    index = smallest;
  }
}

function snapshot(heap) {
  return heap.map((entry) => ({ ...entry }));
}

function buildSteps() {
  const steps = [
    {
      kind: "intro",
      title: t("รวม k ลิสต์ที่เรียงแล้ว", "Merge k sorted lists"),
      body: t(
        `มี ${LISTS.length} ลิสต์ที่เรียงอยู่แล้ว: ${LISTS.map((list, index) => `${LABELS[index]}: [${list.join(", ")}]`).join("  |  ")} ถ้าดึงค่าที่เล็กที่สุดจากหัวทุกลิสต์ไปเรื่อย ๆ จะได้ [${MERGED.join(", ")}]`,
        `There are ${LISTS.length} already-sorted lists: ${LISTS.map((list, index) => `${LABELS[index]}: [${list.join(", ")}]`).join("  |  ")}. Repeatedly taking the smallest head gives [${MERGED.join(", ")}].`,
      ),
      math: t(`${LISTS.map((list, index) => `L${index}: [${list.join(", ")}]`).join(" | ")} — ผลลัพธ์: [${MERGED.join(", ")}]`, `${LISTS.map((list, index) => `L${index}: [${list.join(", ")}]`).join(" | ")} — output: [${MERGED.join(", ")}]`),
      heapBefore: [],
      heapAfter: [],
      pointersBefore: LISTS.map(() => 0),
      pointersAfter: LISTS.map(() => 0),
      outputBefore: [],
      outputAfter: [],
    },
    {
      kind: "approach",
      title: t("ใช้ min-heap กับหัวของลิสต์", "Use a min-heap of list heads"),
      body: t(
        "เทหัวของลิสต์ทุกลิสต์เข้า min-heap แล้วดึงหัวที่เล็กที่สุดออกมาใส่ผลลัพธ์ หลังจากดึงแล้ว เลือกลิสต์เดิมแล้วผลัดหัวถัดไปเข้า heap ถ้าลิสต์นั้นหมดก็ไม่ต้องเท่าใด ๆ ทำซ้ำจน heap ว่าง",
        "Put the head of every list in a min-heap, pop the smallest head into the output, then advance that list and push its next node. Repeat until the heap is empty.",
      ),
      math: t("heap = หัวของลิสต์ทุกตัว\npop min → append → advance/push", "heap = all list heads\npop min → append → advance/push"),
      heapBefore: [],
      heapAfter: [],
      pointersBefore: LISTS.map(() => 0),
      pointersAfter: LISTS.map(() => 0),
      outputBefore: [],
      outputAfter: [],
    },
  ];

  const heap = [];
  let nextId = 1;
  const pointers = LISTS.map(() => 0);
  const output = [];

  const push = (entry) => {
    const node = { ...entry, id: nextId };
    nextId += 1;
    heap.push(node);
    siftUp(heap, heap.length - 1);
    return node;
  };

  const pop = () => {
    const root = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      siftDown(heap, 0);
    }
    return root;
  };

  LISTS.forEach((list, index) => {
    if (list.length > 0) push({ value: list[0], list: index, index: 0 });
  });

  steps.push({
    kind: "init",
    lists: LISTS,
    heapBefore: [],
    heapAfter: snapshot(heap),
    pointersBefore: LISTS.map(() => 0),
    pointersAfter: [...pointers],
    outputBefore: [],
    outputAfter: [],
  });

  while (heap.length > 0) {
    const heapBefore = snapshot(heap);
    const pointersBefore = [...pointers];
    const outputBefore = [...output];
    const popped = pop();
    output.push(popped.value);
    pointers[popped.list] += 1;

    let pushed = null;
    const nextIndex = pointers[popped.list];
    if (nextIndex < LISTS[popped.list].length) {
      pushed = push({ value: LISTS[popped.list][nextIndex], list: popped.list, index: nextIndex });
    }

    steps.push({
      kind: "merge",
      lists: LISTS,
      heapBefore,
      heapAfter: snapshot(heap),
      pointersBefore,
      pointersAfter: [...pointers],
      outputBefore,
      outputAfter: [...output],
      popped,
      pushed,
    });
  }

  steps.push({
    kind: "done",
    lists: LISTS,
    heapBefore: [],
    heapAfter: [],
    pointersBefore: LISTS.map((list) => list.length),
    pointersAfter: LISTS.map((list) => list.length),
    outputBefore: MERGED.slice(0, -1),
    outputAfter: MERGED.slice(),
    popped: null,
    pushed: null,
  });

  return steps;
}

let STEPS = buildSteps();

function makeLists() {
  const count = randomInteger(2, Math.max(2, maxLists));
  const length = randomInteger(2, Math.max(2, maxListSize));
  const ceiling = Math.max(1, maxValue);
  return Array.from({ length: count }, () =>
    Array.from({ length }, () => randomInteger(1, ceiling)).sort((first, second) => first - second),
  );
}

function legendDot(className, text) {
  const item = element("span", "mk-legend-item");
  item.append(element("span", `mk-legend-dot ${className}`), element("span", "", text));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Merge k Sorted Lists", "Merge k Sorted Lists"),
    description: t(
      "รวมลิสต์ที่เรียงแล้ว k ลำดับให้เป็นลำดับเดียวที่เรียงกัน โดยใช้ min-heap ดึงหัวที่เล็กที่สุดออกมาทีละตัว",
      "Merge k sorted lists into one sorted list using a min-heap of list heads.",
    ),
  });

  shell.main.insertBefore(shell.actions, shell.board);

  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  let answerSolved = false;

  function newRound() {
    stopAuto();
    LISTS = makeLists();
    MERGED = LISTS.flat().sort((first, second) => first - second);
    LABELS = LISTS.map((_, index) => `L${index}`);
    STEPS = buildSteps();
    stepIndex = 0;
    answerSolved = false;
    answerCheck.disabled = false;
    answerInput.disabled = false;
    answerInput.value = "";
    answerInput.placeholder = t("ใส่ลำดับที่รวมแล้ว", "Enter the merged order");
    answerInput.removeAttribute("aria-invalid");
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    clearFeedback(shell);
    render();
    const summary = LISTS.map((list, index) => `${LABELS[index]}: [${list.join(", ")}]`).join(" | ");
    setStatus(shell, t(`พารามิเตอร์ใหม่: ${summary}`, `New parameters: ${summary}`));
  }

  const stepCard = element("section", "mk-step-card");
  const kicker = element("p", "mk-kicker");
  const title = element("h3", "");
  const body = element("p", "mk-body");
  const math = element("p", "mk-math");
  stepCard.append(kicker, title, body, math);

  const listsCard = element("section", "mk-card");
  const listsHead = element("div", "mk-card-head");
  listsHead.append(
    element("p", "mk-card-title", t("ลิสต์ที่เรียงแล้ว", "Sorted lists")),
    element("span", "mk-card-meta", t("ช่องที่กำลังอ่านอยู่สีสด", "The active position is highlighted")),
  );
  const lists = element("div", "mk-lists");
  listsCard.append(listsHead, lists);

  const bottomGrid = element("div", "mk-bottom-grid");
  const heapCard = element("section", "mk-card");
  const heapHead = element("div", "mk-card-head");
  heapHead.append(
    element("p", "mk-card-title", t("min-heap ของหัว", "Min-heap of heads")),
    element("span", "mk-card-meta", t("เล็กอยู่ข้างหน้า", "Smallest first")),
  );
  const heap = element("div", "mk-heap");
  heapCard.append(heapHead, heap);

  const outputCard = element("section", "mk-card");
  const outputHead = element("div", "mk-card-head");
  outputHead.append(
    element("p", "mk-card-title", t("ผลลัพธ์ที่ต่อไว้", "Merged output")),
    element("span", "mk-card-meta", t("เพิ่มทีละค่า", "One value at a time")),
  );
  const output = element("div", "mk-output");
  outputCard.append(outputHead, output);

  const log = element("div", "mk-log");
  const stage = element("div", "mk-stage");
  bottomGrid.append(heapCard, outputCard);
  stage.append(stepCard, listsCard, bottomGrid, log);
  shell.board.append(stage);

  const approach = sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("min-heap กับหัวของลิสต์", "Min-heap of list heads"),
    t(
      "heap เก็บหัวของลิสต์ทุกตัว ดึงค่าที่เล็กที่สุดออกมา แล้วผลัดหัวถัดไปของลิสต์นั้นเข้าไป ทำให้ไม่ต้องเรียงข้อมูลทั้งหมดก่อน",
      "The heap holds the current head of every list. Pop the smallest, append it, then advance that list and push its next head.",
    ),
  );
  approach.append(element("div", "mk-complexity", t("เวลา O(N log k) · พื้นที่ O(k)", "Time O(N log k) · space O(k)")));

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามจำนวนลิสต์ k และเวลาที่มี", "Choose based on k and the time you have"),
    [
      [
        t("min-heap กับหัวลิสต์", "Min-heap of list heads"),
        t("O(N log k)", "O(N log k)"),
        t("วิธีที่ใช้ในเกม: เหมาะเมื่อ k เล็กและ N ใหญ่", "Used in this game: good when k is small and N is large"),
      ],
      [
        t("ผสานคู่แบบ divide-and-conquer", "Divide-and-conquer pairwise merge"),
        t("O(N log k)", "O(N log k)"),
        t("วิธีใน repo (C): ผสานคู่แบบแบ่งครึ่ง; ถ้าใช้อาร์เรย์ต้องมีพื้นที่ชั่วคราวเพิ่ม", "Repo approach (C): divide-and-conquer pairwise merge; array-based versions need extra temporary memory"),
      ],
      [
        t("สแกนหัวทุกลิสต์ทีละขั้น", "Scan every head each step"),
        t("O(N·k)", "O(N·k)"),
        t("เข้าใจง่ายที่สุด แต่ช้าเมื่อ k ใหญ่", "Easiest to follow, but slow when k is large"),
      ],
      [
        t("รวบรวมค่าทั้งหมดแล้วเรียง", "Collect all values, then sort"),
        t("O(N log N)", "O(N log N)"),
        t("วิธีใน repo (C++): เก็บค่าจากทุกลิสต์แล้ว sort แล้วสร้างลิสต์ใหม่", "Repo approach (C++): collect all values, sort, then rebuild the list"),
      ],
    ],
  );

  const related = sidePanel(
    shell.sidebar,
    t("ข้อคล้ายกัน", "Similar problems"),
    t("การดึงข้อมูลที่เล็กที่สุด", "Repeated minimum extraction"),
    t(
      "ข้อนี้ใช้ heap แบบเดียวกับ Kth Largest แต่จุดสนใจคือการ advance ทุกลิสต์ไม่ใช่การเก็บ top k",
      "This uses the same heap idea as Kth Largest, but the focus is advancing all lists rather than keeping a top-k.",
    ),
  );
  const relatedList = element("ul", "mk-related");
  relatedList.append(
    element("li", "", t("#215 Kth Largest — min-heap เก็บค่าที่ใหญ่สุด k ค่า", "#215 Kth Largest — a min-heap keeps the top k")),
    element("li", "", t("#56 Merge Intervals — เรียงก่อนแล้วสแกน", "#56 Merge Intervals — sort, then scan")),
  );
  related.append(relatedList);

  const answerCard = element("section", "answer-card module-side-panel answer-check-panel");
  answerCard.append(
    element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
    element("h2", "", t("ลำดับที่รวมแล้ว", "Merged order")),
  );
  const answerText = element("span", "", t("ใส่ค่าทั้งหมดเรียงจากเล็กไปใหญ่", "Enter all values in ascending order"));
  const answerLabel = element("label", "module-field");
  answerLabel.append(answerText);
  const answerInput = element("input", "module-input");
  answerInput.type = "text";
  answerInput.inputMode = "numeric";
  answerInput.placeholder = t("ใส่ลำดับที่รวมแล้ว", "Enter the merged order");
  answerLabel.append(answerInput);
  const answerCheck = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const answerMessage = element("div", "result-message answer-check-message");
  answerMessage.hidden = true;
  answerMessage.setAttribute("role", "status");
  answerCard.append(answerLabel, answerCheck, answerMessage);
  shell.sidebar.append(answerCard);

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนลิสต์สูงสุด", "Maximum number of lists"),
    min: 2,
    max: 6,
    initial: 4,
    onApply: (value) => {
      maxLists = value;
      newRound();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวของลิสต์สูงสุด", "Maximum list length"),
    min: 2,
    max: 8,
    initial: 4,
    onApply: (value) => {
      maxListSize = value;
      newRound();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่าสูงสุดในลิสต์", "Maximum value in the lists"),
    min: 1,
    max: 999,
    initial: 9,
    onApply: (value) => {
      maxValue = value;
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
    const actual = raw.split(/[\s,]+/).filter(Boolean).map(Number);
    const valid = raw.length > 0 && actual.length === MERGED.length && actual.every((value, index) => value === MERGED[index]);
    if (!valid) {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("ยังไม่ตรงลำดับที่รวมแล้ว ลองดูขั้นสุดท้าย", "Not the merged order yet — check the final step.");
      answerInput.setAttribute("aria-invalid", "true");
      setStatus(shell, answerMessage.textContent, "error");
      return;
    }
    answerSolved = true;
    answerCheck.disabled = true;
    answerInput.disabled = true;
    answerMessage.hidden = false;
    answerMessage.dataset.kind = "success";
    answerMessage.textContent = t(`ถูกต้อง! ลำดับที่รวมแล้วคือ [${MERGED.join(", ")}]`, `Correct! The merged order is [${MERGED.join(", ")}].`);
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

    renderLists(step);
    renderHeap(step);
    renderOutput(step);
    renderLog();
    nextButton.disabled = stepIndex === STEPS.length - 1;
    nextButton.textContent = stepIndex === STEPS.length - 1 ? t("อยู่ที่ขั้นสุดท้าย", "At the last step") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function renderLists(step) {
    const pointers = step.pointersAfter || LISTS.map((list) => list.length);
    lists.replaceChildren(
      ...LISTS.map((list, listIndex) => {
        const row = element("div", "mk-list-row");
        const label = element("span", "mk-list-label", LABELS[listIndex]);
        const chips = element("div", "mk-list-chips");
        chips.append(
          ...list.map((value, valueIndex) => {
            const classes = ["mk-chip"];
            if (valueIndex < pointers[listIndex]) classes.push("is-done");
            else if (valueIndex === pointers[listIndex]) classes.push("is-front");
            else classes.push("is-future");
            if (pointers[listIndex] >= list.length) classes.push("is-exhausted");
            const chip = element("span", classes.join(" "), String(value));
            chip.setAttribute("aria-label", t(`${LABELS[listIndex]} ค่า ${value} ตำแหน่ง ${valueIndex + 1}`, `${LABELS[listIndex]} value ${value} at position ${valueIndex + 1}`));
            return chip;
          }),
        );
        if (pointers[listIndex] >= list.length) chips.append(element("span", "mk-done-label", t("ครบ", "done")));
        row.append(label, chips);
        return row;
      }),
    );
  }

  function renderHeap(step) {
    const entries = step.kind === "done" ? [] : step.heapAfter;
    const addedId = step.pushed?.id ?? null;
    heap.replaceChildren(
      ...(entries.length
        ? entries.map((entry, index) => {
            const classes = ["mk-heap-chip"];
            if (index === 0) classes.push("is-root");
            if (entry.id === addedId) classes.push("is-added");
            const chip = element("span", classes.join(" "), `${entry.value} · ${LABELS[entry.list]}`);
            chip.setAttribute("aria-label", t(`heap ค่า ${entry.value} จาก ${LABELS[entry.list]}`, `heap value ${entry.value} from ${LABELS[entry.list]}`));
            return chip;
          })
        : [element("span", "mk-empty", t("heap ว่าง", "heap is empty"))]),
    );
  }

  function renderOutput(step) {
    const values = step.outputAfter || [];
    output.replaceChildren(
      ...values.map((value, index) => {
        const classes = ["mk-output-chip"];
        if (index === values.length - 1) classes.push("is-latest");
        return element("span", classes.join(" "), String(value));
      }),
    );
    if (values.length === 0) output.append(element("span", "mk-empty", t("ยังไม่มีค่า", "no values yet")));
  }

  function renderLog() {
    log.replaceChildren(
      ...STEPS.slice(0, stepIndex + 1).map((step, index) => {
        const item = element("div", `mk-log-item${index === stepIndex ? " is-current" : ""}`);
        item.append(element("span", "mk-log-index", String(index + 1)), element("span", "", logMessage(step)));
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
          title: t("รวม k ลิสต์ที่เรียงแล้ว", "Merge k sorted lists"),
          body: t(
            `มี ${LISTS.length} ลิสต์: ${LISTS.map((list, index) => `${LABELS[index]}: [${list.join(", ")}]`).join(" | ")} ต้องการรวมเป็น [${MERGED.join(", ")}]`,
            `${LISTS.length} sorted lists: ${LISTS.map((list, index) => `${LABELS[index]}: [${list.join(", ")}]`).join(" | ")}. Merge them into [${MERGED.join(", ")}].`,
          ),
          math: t(`ผลลัพธ์: [${MERGED.join(", ")}]`, `output: [${MERGED.join(", ")}]`),
        };
      case "approach":
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · strategy`, `Step ${stepNo} / ${count} · Strategy`),
          title: t("ใช้ min-heap ดึงหัวที่เล็กที่สุด", "Use a min-heap of heads"),
          body: t(
            "heap เก็บหัวของลิสต์ทุกตัว ดึงหัวที่เล็กที่สุดออกมาใส่ผลลัพธ์ แล้วเทหัวถัดไปของลิสต์นั้นเข้า heap ทำซ้ำจน heap ว่าง",
            "The heap holds every list head. Pop the smallest, append it, push the next head from that list, and repeat until the heap is empty.",
          ),
          math: t("pop min → append → advance/push", "pop min → append → advance/push"),
        };
      case "init":
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · init`, `Step ${stepNo} / ${count} · Init`),
          title: t("เทหัวทุกลิสต์เข้า heap", "Seed the heap with all heads"),
          body: t(
            `แต่ละลิสต์มีค่าปลายทาง ${LISTS.map((list, index) => `${LABELS[index]}: ${list[0]}`).join(", ")} เท่าทุกค่าเข้า heap ตอนนี้หัวที่เล็กที่สุดคือ ${Math.min(...LISTS.map((list) => list[0]))}`,
            `The current heads are ${LISTS.map((list, index) => `${LABELS[index]}: ${list[0]}`).join(", ")}. After seeding, the smallest head is ${Math.min(...LISTS.map((list) => list[0]))}.`,
          ),
          math: t(`heap: [${step.heapAfter.map((entry) => entry.value).join(", ")}]`, `heap: [${step.heapAfter.map((entry) => entry.value).join(", ")}]`),
        };
      case "merge": {
        const popped = step.popped;
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · merge`, `Step ${stepNo} / ${count} · Merge`),
          title: t(`ดึง ${popped.value} จาก ${LABELS[popped.list]}`, `Pop ${popped.value} from ${LABELS[popped.list]}`),
          body: t(
            `${popped.value} เป็นค่าที่เล็กที่สุดในหัวทุกลิสต์ ต่อค่านี้ลงผลลัพธ์ แล้วผลัด ${LABELS[popped.list]} ไปที่ค่าถัดไป${pushedText(step)}`,
            `${popped.value} is the smallest head. Append it, then advance ${LABELS[popped.list]} and push its next value.${pushedText(step)}`,
          ),
          math: t(`heap: [${step.heapBefore.map((entry) => entry.value).join(", ")}]\n→ [${step.heapAfter.map((entry) => entry.value).join(", ")}]\noutput: [${step.outputAfter.join(", ")}]`, `heap: [${step.heapBefore.map((entry) => entry.value).join(", ")}]\n→ [${step.heapAfter.map((entry) => entry.value).join(", ")}]\noutput: [${step.outputAfter.join(", ")}]`),
        };
      }
      case "done":
        return {
          kicker: t(`ขั้น ${stepNo} / ${count} · สรุป`, `Step ${stepNo} / ${count} · Done`),
          title: t(`ได้ลำดับ: [${MERGED.join(", ")}]`, `Merged: [${MERGED.join(", ")}]`),
          body: t(
            "heap ว่างแล้วและต่อค่าทุกค่าไว้ครบ ลำดับนี้คือการรวมที่เรียงกันของลิสต์ทั้งหมด",
            "The heap is empty and every value has been appended. This is the fully merged sorted order.",
          ),
          math: t(`output: [${MERGED.join(", ")}]`, `output: [${MERGED.join(", ")}]`),
        };
      default:
        return { kicker: "", title: "", body: "", math: "" };
    }
  }

  function pushedText(step) {
    if (step.pushed) {
      return t(
        ` แล้วเทค่า ${step.pushed.value} จาก ${LABELS[step.pushed.list]} กลับเข้า heap`,
        ` and pushed ${step.pushed.value} from ${LABELS[step.pushed.list]} back into the heap`,
      );
    }
    return t(" และลิสต์นั้นหมด", " and that list is exhausted");
  }

  function logMessage(step) {
    switch (step.kind) {
      case "intro":
        return t(`โจทย์: ${LISTS.map((list, index) => `${LABELS[index]}: [${list.join(", ")}]`).join(" | ")}`, `Task: ${LISTS.map((list, index) => `${LABELS[index]}: [${list.join(", ")}]`).join(" | ")}`);
      case "approach":
        return t("ใช้ min-heap ดึงหัวที่เล็กที่สุด", "Use a min-heap of heads");
      case "init":
        return t(`เทหัวทุกลิสต์ → heap [${step.heapAfter.map((entry) => entry.value).join(", ")}]`, `Seed heads → heap [${step.heapAfter.map((entry) => entry.value).join(", ")}]`);
      case "merge": {
        const pushed = step.pushed ? `; push ${step.pushed.value} (${LABELS[step.pushed.list]})` : "; list exhausted";
        return t(`pop ${step.popped.value} (${LABELS[step.popped.list]}) → append${pushed}`, `pop ${step.popped.value} (${LABELS[step.popped.list]}) → append${pushed}`);
      }
      case "done":
        return t(`heap ว่าง → output [${MERGED.join(", ")}]`, `heap empty → output [${MERGED.join(", ")}]`);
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
