import {
  actionButton,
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
} from "./shared.js?v=223";
import {
  STREAM_LIMITS,
  buildStreamSteps,
  generateInstance,
} from "./kth-largest-stream-core.js?v=1";

const SAMPLE = Object.freeze({
  k: 3,
  initialValues: Object.freeze([4, 5, 8, 2]),
  addValues: Object.freeze([3, 5, 10, 9, 4]),
});
const AUTO_DELAY = 700;

function heapValues(heap) {
  return `[${heap.map((item) => item.value).join(", ")}]`;
}

function operationLabel(operation) {
  if (!operation) return "";
  return operation.phase === "initial" ? "constructor" : `add #${operation.index + 1}`;
}

function ordinal(value) {
  if (value % 100 >= 11 && value % 100 <= 13) return `${value}th`;
  const suffix = value % 10 === 1 ? "st" : value % 10 === 2 ? "nd" : value % 10 === 3 ? "rd" : "th";
  return `${value}${suffix}`;
}

function stepCopy(step, instance) {
  const { k } = instance;
  const operation = step.operation;
  const label = operationLabel(operation);

  if (step.kind === "intro") {
    return {
      title: t("สร้าง KthLargest แล้วเตรียมรับค่าจาก stream", "Create KthLargest and prepare for the stream"),
      body: t(
        `เริ่มจาก heap ว่าง แล้วอ่าน nums ใน constructor ทีละค่า จากนั้นเรียก add() อีก ${instance.addValues.length} ครั้ง เก็บเฉพาะค่าที่ใหญ่สุดไม่เกิน ${k} ค่าไว้ใน min-heap`,
        `Start with an empty heap, read the constructor's nums one by one, then make ${instance.addValues.length} add() calls. Keep at most the ${k} largest values in a min-heap.`,
      ),
      math: t(
        `k = ${k}\nconstructor nums = [${instance.initialValues.join(", ")}]\nadd calls = [${instance.addValues.join(", ")}]`,
        `k = ${k}\nconstructor nums = [${instance.initialValues.join(", ")}]\nadd calls = [${instance.addValues.join(", ")}]`,
      ),
    };
  }

  if (step.kind === "push") {
    const justFilled = step.heapAfter.length === k && step.heapBefore.length === k - 1;
    return {
      title: t(`${label}: push(${operation.value})`, `${label}: push(${operation.value})`),
      body: t(
        justFilled
          ? `heap มี ${step.heapBefore.length} ค่า จึงรับค่าใหม่ได้ทันที หลัง push และ sift up จะครบ k = ${k} ค่า หัว heap คือ ${step.currentAnswer}`
          : `heap ยังมีไม่ครบ ${k} ค่า จึง push ${operation.value} แล้ว sift up โดยไม่ต้องนำค่าออก ตอนนี้มี ${step.heapAfter.length} ค่า`,
        justFilled
          ? `The heap had ${step.heapBefore.length} values, so the new value fits. After push and sift up it reaches k = ${k}; the root is ${step.currentAnswer}.`
          : `The heap has fewer than ${k} values, so push ${operation.value} and sift up without removing anything. It now has ${step.heapAfter.length} values.`,
      ),
      math: t(
        `size: ${step.heapBefore.length} → ${step.heapAfter.length}\nheap: ${heapValues(step.heapBefore)} → ${heapValues(step.heapAfter)}${operation.phase === "add" ? `\nadd() returns ${step.currentAnswer}` : ""}`,
        `size: ${step.heapBefore.length} → ${step.heapAfter.length}\nheap: ${heapValues(step.heapBefore)} → ${heapValues(step.heapAfter)}${operation.phase === "add" ? `\nadd() returns ${step.currentAnswer}` : ""}`,
      ),
    };
  }

  if (step.kind === "skip") {
    return {
      title: t(
        `${label}: ${operation.value} ≤ ${step.rootBefore} → ข้าม`,
        `${label}: ${operation.value} ≤ ${step.rootBefore} → skip`,
      ),
      body: t(
        operation.phase === "add"
          ? `heap เต็มและค่าใหม่ไม่มากกว่าหัว ${step.rootBefore} จึงไม่เข้ากลุ่ม k ค่าที่ใหญ่สุด heap ไม่เปลี่ยน และ add() คืน ${step.currentAnswer}`
          : `heap เต็มและค่าใหม่ไม่มากกว่าหัว ${step.rootBefore} จึงไม่เข้ากลุ่ม k ค่าที่ใหญ่สุด heap ไม่เปลี่ยน แล้ว constructor อ่านค่าถัดไป`,
        operation.phase === "add"
          ? `The heap is full and the new value is no greater than root ${step.rootBefore}, so it is not in the top k. The heap stays unchanged and add() returns ${step.currentAnswer}.`
          : `The heap is full and the new value is no greater than root ${step.rootBefore}, so it is not in the top k. The heap stays unchanged and the constructor continues.`,
      ),
      math: t(
        `${operation.value} ≤ root(${step.rootBefore})\nheap = ${heapValues(step.heapAfter)}${operation.phase === "add" ? `\nadd() returns ${step.currentAnswer}` : "\nconstructor has no return value"}`,
        `${operation.value} ≤ root(${step.rootBefore})\nheap = ${heapValues(step.heapAfter)}${operation.phase === "add" ? `\nadd() returns ${step.currentAnswer}` : "\nconstructor has no return value"}`,
      ),
    };
  }

  if (step.kind === "pop") {
    return {
      title: t(
        `${label}: ${operation.value} > ${step.rootBefore} → pop()`,
        `${label}: ${operation.value} > ${step.rootBefore} → pop()`,
      ),
      body: t(
        `ค่าใหม่มากกว่าหัว heap จึงต้องเข้า top ${k} นำหัวเดิม ${step.removed.value} ออกก่อน เหลือ ${step.heapAfter.length} ค่า แล้วขั้นถัดไปจะ push ${operation.value}`,
        `The new value is greater than the heap root, so it belongs in the top ${k}. Pop the old root ${step.removed.value}, leaving ${step.heapAfter.length} values; the next step pushes ${operation.value}.`,
      ),
      math: t(
        `pop() → ${step.removed.value}\nheap: ${heapValues(step.heapBefore)} → ${heapValues(step.heapAfter)}`,
        `pop() → ${step.removed.value}\nheap: ${heapValues(step.heapBefore)} → ${heapValues(step.heapAfter)}`,
      ),
    };
  }

  if (step.kind === "replace") {
    return {
      title: t(
        `${label}: push(${operation.value}) → หัวใหม่ ${step.currentAnswer}`,
        `${label}: push(${operation.value}) → new root ${step.currentAnswer}`,
      ),
      body: t(
        operation.phase === "add"
          ? `push ${operation.value} แล้ว sift up ให้คุณสมบัติ min-heap กลับมา heap ครบ ${k} ค่าและหัวคือ ${step.currentAnswer} ดังนั้น add() คืน ${step.currentAnswer}`
          : `push ${operation.value} แล้ว sift up ให้คุณสมบัติ min-heap กลับมา heap ครบ ${k} ค่าและหัวคือ ${step.currentAnswer} จากนั้น constructor อ่านค่าถัดไป`,
        operation.phase === "add"
          ? `Push ${operation.value} and sift up to restore the min-heap. It has ${k} values with root ${step.currentAnswer}, so add() returns ${step.currentAnswer}.`
          : `Push ${operation.value} and sift up to restore the min-heap. It has ${k} values with root ${step.currentAnswer}; the constructor then continues.`,
      ),
      math: t(
        `push(${operation.value})\nheap: ${heapValues(step.heapBefore)} → ${heapValues(step.heapAfter)}${operation.phase === "add" ? `\nadd() returns ${step.currentAnswer}` : ""}`,
        `push(${operation.value})\nheap: ${heapValues(step.heapBefore)} → ${heapValues(step.heapAfter)}${operation.phase === "add" ? `\nadd() returns ${step.currentAnswer}` : ""}`,
      ),
    };
  }

  if (step.kind === "ready") {
    return {
      title: t("constructor เสร็จแล้ว พร้อมเรียก add()", "Constructor complete; ready for add()"),
      body: t(
        `ประมวลผล nums ครบ ${instance.initialValues.length} ค่าแล้ว heap เหลือเฉพาะตัวแทนของกลุ่มค่าที่ใหญ่สุดไม่เกิน ${k} ค่า ผลลัพธ์ของ add() จะปรากฏทีละค่าจากขั้นนี้`,
        `All ${instance.initialValues.length} constructor values are processed. The heap retains at most ${k} of the largest values. add() results will now appear one at a time.`,
      ),
      math: t(
        `heap = ${heapValues(step.heap)}\nheap.size = ${step.heap.length} / ${k}\nadd() results = []`,
        `heap = ${heapValues(step.heap)}\nheap.size = ${step.heap.length} / ${k}\nadd() results = []`,
      ),
    };
  }

  return {
    title: t("อ่านผลลัพธ์จากหัว min-heap", "Read the result from the min-heap root"),
    body: t(
      `เรียก add() ครบ ${instance.addValues.length} ครั้งแล้ว ทุกคำตอบคือค่าหัว heap หลังการเรียกแต่ละครั้ง โดยไม่ต้องเรียงข้อมูลทั้ง stream ซ้ำ`,
      `All ${instance.addValues.length} add() calls are complete. Every answer was read from the heap root after that call, without re-sorting the entire stream.`,
    ),
    math: t(
      `add() results = [${step.answers.join(", ")}]\nfinal heap = ${heapValues(step.heap)}\nfinal root = ${step.currentAnswer}`,
      `add() results = [${step.answers.join(", ")}]\nfinal heap = ${heapValues(step.heap)}\nfinal root = ${step.currentAnswer}`,
    ),
  };
}

function kindLabel(kind) {
  const labels = {
    intro: ["เริ่มต้น", "Start"],
    push: ["push", "push"],
    skip: ["เปรียบเทียบและข้าม", "Compare and skip"],
    pop: ["pop หัวเดิม", "Pop old root"],
    replace: ["push ค่าใหม่", "Push new value"],
    ready: ["constructor เสร็จ", "Constructor ready"],
    done: ["สรุปผล", "Result"],
  };
  const [thai, english] = labels[kind] || labels.intro;
  return t(thai, english);
}

function legendDot(className, text) {
  const item = element("span", "kth-legend-item");
  item.append(element("span", `kth-legend-dot ${className}`), element("span", "", text));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Kth Largest Element in a Stream — min-heap ทีละขั้น", "Kth Largest Element in a Stream — min-heap step by step"),
    description: t(
      "สร้าง KthLargest จาก nums แล้วเรียก add() ทีละค่า ดูการ push, pop และข้ามค่าเพื่อให้หัว min-heap เป็นค่าที่มากเป็นอันดับ k เสมอ",
      "Build KthLargest from nums, then call add() one value at a time. Watch push, pop, and skip decisions keep the kth largest value at the min-heap root.",
    ),
  });
  shell.board.classList.add("kth-stream-board");
  shell.board.dataset.kthStreamMounted = "true";

  let instance = {
    k: SAMPLE.k,
    initialValues: [...SAMPLE.initialValues],
    addValues: [...SAMPLE.addValues],
  };
  let steps = buildStreamSteps(instance).steps;
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  // Keep the active randomization limits aligned with the settings fields and
  // generateInstance() contract so the main Randomize button works immediately.
  let limits = { maxK: 3, maxInitial: 4, maxAdds: 5, maxValue: 99 };

  const stepCard = element("section", "kth-step-card kth-stream-step");
  const kicker = element("p", "kth-kicker");
  const title = element("h3");
  const body = element("p", "kth-body");
  const math = element("p", "kth-math");
  stepCard.append(kicker, title, body, math);

  const grid = element("div", "kth-grid");
  const streamCard = element("section", "kth-card");
  const streamHead = element("div", "kth-card-head");
  streamHead.append(
    element("p", "kth-card-title", t("ข้อมูลที่ไหลเข้ามา", "Incoming stream")),
    element("span", "kth-card-meta", t("อ่านจากซ้ายไปขวา", "Read left to right")),
  );
  const initialGroup = element("section", "kth-stream-group");
  const initialLabel = element("p", "kth-heap-label", t("constructor · nums", "constructor · nums"));
  const initialBars = element("div", "kth-bars kth-stream-values");
  initialGroup.append(initialLabel, initialBars);
  const addGroup = element("section", "kth-stream-group");
  const addLabel = element("p", "kth-heap-label", t("การเรียก add(val)", "add(val) calls"));
  const addBars = element("div", "kth-bars kth-stream-values");
  addGroup.append(addLabel, addBars);
  const legend = element("div", "kth-legend");
  legend.append(
    legendDot("is-current", t("กำลังพิจารณา", "current")),
    legendDot("is-heap", t("อยู่ใน heap", "in heap")),
    legendDot("is-past", t("ประมวลผลแล้ว", "processed")),
  );
  streamCard.append(streamHead, initialGroup, addGroup, legend);

  const heapCard = element("section", "kth-card");
  const heapHead = element("div", "kth-card-head");
  const heapMeta = element("span", "kth-card-meta");
  heapHead.append(element("p", "kth-card-title", t("min-heap ขนาดไม่เกิน k", "min-heap with at most k values")), heapMeta);
  const heapTree = element("div", "median-heap-tree is-min-heap kth-stream-tree");
  heapTree.setAttribute("role", "img");
  const heapArrayLabel = element("p", "kth-heap-label", t("heap array · index 0 คือหัว", "heap array · index 0 is the root"));
  const heapArray = element("div", "kth-heap-array");
  const heapCaption = element("p", "kth-heap-caption");
  heapCard.append(heapHead, heapTree, heapArrayLabel, heapArray, heapCaption);
  grid.append(streamCard, heapCard);

  const resultCard = element("section", "kth-card kth-stream-results");
  const resultHead = element("div", "kth-card-head");
  resultHead.append(
    element("p", "kth-card-title", t("ผลลัพธ์ของ add() ตามลำดับ", "add() results in call order")),
    element("span", "kth-card-meta", t("ค่าอนาคตแสดงเป็น ?", "Future results appear as ?")),
  );
  const stats = element("div", "nary-step-stats");
  const answerList = element("ol", "subset-answer-list kth-answer-list");
  answerList.setAttribute("aria-label", t("คำตอบของ add() ที่เปิดเผยแล้ว", "Revealed add() answers"));
  resultCard.append(resultHead, stats, answerList);

  const logCard = element("section", "kth-card");
  const logHead = element("div", "kth-card-head");
  const logMeta = element("span", "kth-card-meta");
  logHead.append(element("p", "kth-card-title", t("บันทึกทีละขั้น", "Step-by-step log")), logMeta);
  const log = element("div", "kth-log");
  logCard.append(logHead, log);
  const stage = element("div", "kth-stage");
  stage.append(grid, resultCard, logCard);
  shell.board.append(stepCard, stage);

  sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก", "Key idea"),
    t("เก็บ top k ด้วย min-heap", "Keep the top k in a min-heap"),
    t(
      "ถ้า heap ยังไม่ครบ k ให้ push ถ้าเต็มและค่าใหม่ไม่มากกว่าหัวให้ข้าม แต่ถ้ามากกว่าหัวให้ pop หัวเดิมแล้ว push ค่าใหม่ หัวจึงเป็นค่าที่มากเป็นอันดับ k ของข้อมูลที่เคยเห็น",
      "Push until the heap has k values. When full, skip a value no greater than the root; otherwise pop the root and push the new value. The root is the kth largest value seen so far.",
    ),
  );
  const invariant = sidePanel(
    shell.sidebar,
    t("เงื่อนไขที่ต้องคงไว้", "Invariant"),
    t("หัว heap คือคำตอบ", "The heap root is the answer"),
  );
  invariant.append(element("div", "median-formula", t(
    "heap.size ≤ k\nheap[0] = ค่าที่เล็กสุดใน top k\nadd(val) คืน heap[0] เมื่อ heap เต็ม",
    "heap.size ≤ k\nheap[0] = smallest value in the top k\nadd(val) returns heap[0] when full",
  )));
  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("จำกัดงานด้วย k", "Bound the work by k"),
    t("n คือจำนวนค่าเริ่มต้นใน constructor", "n is the number of constructor values"),
    [
      [t("constructor", "constructor"), "O(n log k)", t("ประมวลผล nums ทีละค่า", "Process each constructor value")],
      [t("add(val) หนึ่งครั้ง", "One add(val) call"), "O(log k)", t("อย่างมาก pop หนึ่งครั้งและ push หนึ่งครั้ง", "At most one pop and one push")],
      [t("พื้นที่", "Space"), "O(k)", t("heap เก็บไม่เกิน k ค่า", "The heap stores at most k values")],
    ],
  );

  const randomization = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานพารามิเตอร์", "Set parameter ceilings"),
  );
  const fields = {};
  for (const [name, thai, english] of [
    ["maxK", "ค่า k สูงสุด", "Maximum k"],
    ["maxInitial", "จำนวนค่าเริ่มต้นสูงสุด", "Maximum initial values"],
    ["maxAdds", "จำนวนครั้ง add() สูงสุด", "Maximum add() calls"],
    ["maxValue", "ค่าสัมบูรณ์สูงสุดของข้อมูล", "Maximum absolute input value"],
  ]) {
    const range = STREAM_LIMITS[name];
    fields[name] = labelledInput(
      t(`${thai} (${range.min}–${range.max})`, `${english} (${range.min}–${range.max})`),
      { type: "number", value: limits[name], min: range.min, max: range.max, step: 1 },
    );
    fields[name].input.dataset.setting = name;
    fields[name].input.addEventListener("input", () => fields[name].input.setCustomValidity(""));
    randomization.append(fields[name].label);
  }
  const randomHint = element("p", "module-side-description setting-range", t(
    "สุ่มจำนวนค่าเริ่มต้นและ add() ตั้งแต่ 1 ถึงเพดาน โดย k ไม่เกินจำนวนค่าเริ่มต้นที่สุ่มได้ + 1 และข้อมูลอยู่ระหว่าง −เพดาน ถึง +เพดาน",
    "Draws initial/add counts from 1 to their ceilings. k is capped at the generated initial count + 1, and values range from −ceiling to +ceiling.",
  ));
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  randomization.append(randomHint, applyButton);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.title = t("ย้อนกลับหนึ่งขั้นโดยใช้ข้อมูลชุดเดิม", "Go back one step on the same data");
  nextButton.title = t("ประมวลผลการ push, pop หรือข้ามค่าถัดไป", "Process the next push, pop, or skip");
  autoButton.title = t("ดูครบทุกขั้นอัตโนมัติจนถึงผลลัพธ์", "Walk through every step to the result");
  resultButton.title = t("ข้ามไปดูผลลัพธ์ของ add() ทั้งหมด", "Jump to all add() results");
  restartButton.title = t("กลับขั้นแรกโดยไม่สุ่มข้อมูลใหม่", "Return to the first step without regenerating data");
  randomButton.title = t("สร้าง k, nums และ add() ชุดใหม่ตามเพดานที่ใช้ไว้", "Generate new k, nums, and add() values using the applied ceilings");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  function currentStep() {
    return steps[stepIndex];
  }

  function renderStream(container, values, phase, processed, step) {
    const heapIds = new Set(step.heap.map((item) => item.id));
    container.replaceChildren(...values.map((value, index) => {
      const id = `${phase}-${index}`;
      const current = step.operation?.id === id;
      const inHeap = heapIds.has(id);
      const complete = index < processed;
      const classes = ["kth-bar", complete ? "is-past" : "is-pending"];
      if (current) classes.push("is-current");
      if (inHeap) classes.push("is-in-heap");
      let state = t("รอ", "pending");
      if (current) {
        state = step.kind === "skip"
          ? t("ข้าม", "skipped")
          : step.kind === "pop"
            ? t("รอ push", "waiting to push")
            : t("กำลังใช้", "current");
      } else if (inHeap) {
        state = t("อยู่ใน heap", "in heap");
      } else if (complete) {
        state = t("ประมวลผลแล้ว", "processed");
      }
      const bar = element("div", classes.join(" "));
      bar.dataset.streamId = id;
      bar.append(
        element("span", "kth-bar-index", phase === "initial" ? `nums[${index}]` : `add ${index + 1}`),
        element("strong", "", String(value)),
        element("span", "kth-bar-state", state),
      );
      bar.setAttribute("aria-label", t(
        `${phase === "initial" ? `nums[${index}]` : `add ครั้งที่ ${index + 1}`}: ${value} · ${state}`,
        `${phase === "initial" ? `nums[${index}]` : `add call ${index + 1}`}: ${value} · ${state}`,
      ));
      return bar;
    }));
  }

  function renderHeap(step) {
    heapMeta.textContent = t(`ขนาด ${step.heap.length} / ${instance.k}`, `Size ${step.heap.length} / ${instance.k}`);
    heapTree.setAttribute("aria-label", t(
      step.heap.length ? `min-heap ${heapValues(step.heap)} หัวคือ ${step.heap[0].value}` : "min-heap ว่าง",
      step.heap.length ? `min-heap ${heapValues(step.heap)} with root ${step.heap[0].value}` : "empty min-heap",
    ));
    heapTree.replaceChildren();
    if (step.heap.length === 0) {
      heapTree.append(element("span", "median-heap-empty", t("heap ว่าง", "Empty heap")));
    } else {
      const depth = Math.ceil(Math.log2(step.heap.length + 1));
      for (let level = 0; level < depth; level += 1) {
        const start = 2 ** level - 1;
        const end = Math.min(2 ** (level + 1) - 1, step.heap.length);
        const row = element("div", "median-heap-level");
        row.style.gridTemplateColumns = `repeat(${2 ** level}, minmax(0, 1fr))`;
        for (let index = start; index < end; index += 1) {
          const item = step.heap[index];
          const node = element("span", `median-heap-node${index === 0 ? " is-root" : ""}`, String(item.value));
          node.dataset.heapId = item.id;
          node.setAttribute("aria-label", t(`heap[${index}] = ${item.value}`, `heap[${index}] = ${item.value}`));
          row.append(node);
        }
        heapTree.append(row);
      }
    }
    heapArray.replaceChildren(...(step.heap.length
      ? step.heap.map((item, index) => {
          const cell = element("span", `kth-heap-cell${index === 0 ? " is-root" : ""}`, String(item.value));
          cell.dataset.heapId = item.id;
          cell.title = `heap[${index}]`;
          return cell;
        })
      : [element("span", "kth-heap-empty", "—")]));
    heapCaption.textContent = step.heap.length < instance.k
      ? t(`ยังไม่ครบ k = ${instance.k} จึง push ค่าถัดไปได้โดยไม่ pop`, `Below k = ${instance.k}, so the next value can be pushed without a pop.`)
      : t(`หัว heap = ${step.heap[0].value} คือค่าที่มากเป็นอันดับ ${instance.k} ของข้อมูลที่ประมวลผลแล้ว`, `Heap root = ${step.heap[0].value}, the ${ordinal(instance.k)} largest value processed so far.`);
  }

  function renderResults(step) {
    const statData = [
      [t("ขนาด heap", "Heap size"), `${step.heap.length}/${instance.k}`],
      [t("หัว heap", "Heap root"), step.currentAnswer === null ? "—" : String(step.currentAnswer)],
      [t("add() ที่ตอบแล้ว", "add() answered"), `${step.answers.length}/${instance.addValues.length}`],
    ];
    stats.replaceChildren(...statData.map(([label, value]) => {
      const stat = element("div", "nary-stat");
      stat.append(element("span", "nary-stat-label", label), element("strong", "", value));
      return stat;
    }));
    answerList.replaceChildren(...instance.addValues.map((_, index) => {
      const revealed = index < step.answers.length;
      const latest = revealed && index === step.answers.length - 1;
      const item = element("li", `subset-answer-item${revealed ? "" : " is-pending"}${latest ? " is-latest" : ""}`);
      item.dataset.answerIndex = String(index);
      item.textContent = t(
        `add ${index + 1} = ${revealed ? step.answers[index] : "?"}`,
        `add ${index + 1} = ${revealed ? step.answers[index] : "?"}`,
      );
      return item;
    }));
  }

  function logMessage(step) {
    if (step.kind === "intro") {
      return t(`กำหนด k = ${instance.k} · heap = []`, `Set k = ${instance.k} · heap = []`);
    }
    if (step.kind === "ready") {
      return t(`constructor เสร็จ · heap = ${heapValues(step.heap)}`, `Constructor ready · heap = ${heapValues(step.heap)}`);
    }
    if (step.kind === "done") {
      return t(`ผลลัพธ์ add() = [${step.answers.join(", ")}]`, `add() results = [${step.answers.join(", ")}]`);
    }
    if (step.kind === "push") {
      return t(`${operationLabel(step.operation)}: push(${step.operation.value}) → ${heapValues(step.heapAfter)}`, `${operationLabel(step.operation)}: push(${step.operation.value}) → ${heapValues(step.heapAfter)}`);
    }
    if (step.kind === "skip") {
      return t(`${operationLabel(step.operation)}: ${step.operation.value} ≤ ${step.rootBefore} → ข้าม`, `${operationLabel(step.operation)}: ${step.operation.value} ≤ ${step.rootBefore} → skip`);
    }
    if (step.kind === "pop") {
      return t(`${operationLabel(step.operation)}: pop() → ${step.removed.value}`, `${operationLabel(step.operation)}: pop() → ${step.removed.value}`);
    }
    return t(
      `${operationLabel(step.operation)}: push(${step.operation.value}) → หัว ${step.currentAnswer}`,
      `${operationLabel(step.operation)}: push(${step.operation.value}) → root ${step.currentAnswer}`,
    );
  }

  function render() {
    const step = currentStep();
    const copy = stepCopy(step, instance);
    shell.board.dataset.stepKind = step.kind;
    shell.board.dataset.stepIndex = String(stepIndex);
    shell.board.dataset.stepTotal = String(steps.length);
    kicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${steps.length} · ${kindLabel(step.kind)}`,
      `Step ${stepIndex + 1} / ${steps.length} · ${kindLabel(step.kind)}`,
    );
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;
    renderStream(initialBars, instance.initialValues, "initial", step.processedInitial, step);
    renderStream(addBars, instance.addValues, "add", step.processedAdds, step);
    renderHeap(step);
    renderResults(step);
    logMeta.textContent = t(`${stepIndex + 1} รายการที่มองเห็น`, `${stepIndex + 1} visible entries`);
    log.replaceChildren(...steps.slice(0, stepIndex + 1).map((item, index) => {
      const row = element("div", `kth-log-item${index === stepIndex ? " is-current" : ""}`);
      row.dataset.stepKind = item.kind;
      row.append(element("span", "kth-log-index", String(index + 1)), element("span", "", logMessage(item)));
      return row;
    }));
    log.scrollTop = log.scrollHeight;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function showStep(message = "") {
    const step = currentStep();
    render();
    if (step.kind === "done") {
      const doneMessage = t(
        `เสร็จแล้ว · ผลลัพธ์ add() = [${step.answers.join(", ")}]`,
        `Complete · add() results = [${step.answers.join(", ")}]`,
      );
      setStatus(shell, doneMessage, "success");
      showFeedback(shell, "success", t(
        `ครบ ${instance.addValues.length} ครั้ง: [${step.answers.join(", ")}] · หัว heap สุดท้ายคือ ${step.currentAnswer}`,
        `All ${instance.addValues.length} calls: [${step.answers.join(", ")}] · the final heap root is ${step.currentAnswer}`,
      ));
      return;
    }
    clearFeedback(shell);
    setStatus(shell, message || t(
      `ขั้น ${stepIndex + 1} จาก ${steps.length} · ${stepCopy(step, instance).title}`,
      `Step ${stepIndex + 1} of ${steps.length} · ${stepCopy(step, instance).title}`,
    ));
  }

  function stopAuto(redraw = true) {
    autoPlaying = false;
    if (autoTimer !== null) clearTimeout(autoTimer);
    autoTimer = null;
    if (redraw) render();
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto(false);
    stepIndex -= 1;
    showStep();
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto(false);
    stepIndex += 1;
    showStep();
  }

  function showResult() {
    stopAuto(false);
    stepIndex = steps.length - 1;
    showStep();
  }

  function restart() {
    stopAuto(false);
    stepIndex = 0;
    showStep(t("เริ่มใหม่จากขั้นแรกด้วย k, nums และ add() ชุดเดิม", "Restarted at the first step with the same k, nums, and add() values."));
  }

  function autoTick() {
    if (!autoPlaying) return;
    stepIndex += 1;
    if (stepIndex >= steps.length - 1) {
      stepIndex = steps.length - 1;
      stopAuto(false);
    }
    showStep();
    if (autoPlaying) autoTimer = setTimeout(autoTick, AUTO_DELAY);
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      setStatus(shell, t("หยุดเล่นอัตโนมัติแล้ว สามารถกดขั้นถัดไปต่อได้", "Auto play stopped. You can continue with Next step."));
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    autoPlaying = true;
    showStep(t("กำลังเล่นอัตโนมัติ…", "Auto playing…"));
    autoTimer = setTimeout(autoTick, AUTO_DELAY);
  }

  function loadRound(nextInstance, message) {
    stopAuto(false);
    instance = {
      k: nextInstance.k,
      initialValues: [...nextInstance.initialValues],
      addValues: [...nextInstance.addValues],
    };
    steps = buildStreamSteps(instance).steps;
    stepIndex = 0;
    shell.board.dataset.instance = JSON.stringify(instance);
    showStep(message);
  }

  function randomize() {
    const nextInstance = generateInstance(limits);
    loadRound(nextInstance, t(
      `สุ่มพารามิเตอร์ใหม่แล้ว: k = ${nextInstance.k} · nums ${nextInstance.initialValues.length} ค่า · add() ${nextInstance.addValues.length} ครั้ง`,
      `Randomized parameters: k = ${nextInstance.k} · ${nextInstance.initialValues.length} nums · ${nextInstance.addValues.length} add() calls.`,
    ));
  }

  function applySettings() {
    const candidates = Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.input.valueAsNumber]));
    const valid = {};
    for (const [name, value] of Object.entries(candidates)) {
      const range = STREAM_LIMITS[name];
      valid[name] = Number.isInteger(value) && value >= range.min && value <= range.max;
      fields[name].input.setCustomValidity(valid[name] ? "" : t(
        `ใส่จำนวนเต็ม ${range.min}–${range.max}`,
        `Enter a whole number from ${range.min} to ${range.max}.`,
      ));
    }
    const reports = Object.values(fields).map((field) => field.input.reportValidity());
    if (reports.some((report) => !report)) {
      setStatus(shell, t(
        "ยังไม่ได้สุ่มใหม่: ตรวจช่องที่ไม่ถูกต้อง โดยทุกช่องต้องเป็นจำนวนเต็มในช่วงที่กำกับไว้",
        "No new data was generated: check the highlighted fields. Every value must be a whole number within its labeled range.",
      ), "error");
      return;
    }
    limits = candidates;
    randomize();
  }

  loadRound(instance, t(
    "เริ่มจาก heap ว่าง กดขั้นถัดไปเพื่ออ่าน nums ใน constructor",
    "Start with an empty heap. Press Next step to process the constructor's nums.",
  ));
}
