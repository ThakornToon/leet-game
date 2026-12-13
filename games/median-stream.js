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

const MIN_STREAM_LENGTH = 3;
const MAX_STREAM_LENGTH = 20;
const MIN_VALUE_LIMIT = 1;
const MAX_VALUE_LIMIT = 999;
const SAMPLE_VALUES = [5, 15, 1, 3, 8, 7, 9];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Find Median from Data Stream — เดินทีละค่า", "Find Median from Data Stream — step through values"),
    description: t(
      "ใส่ค่าทีละตัวลงใน max-heap ฝั่งล่างและ min-heap ฝั่งบน แล้วอ่าน median จากหัว heap",
      "Insert values one at a time into a lower max-heap and upper min-heap, then read the median from their roots.",
    ),
  });

  let values = [...SAMPLE_VALUES];
  let inserted = 0;
  let lower = [];
  let upper = [];
  let median = null;
  let lastExplanation = "";
  let minimumLength = 5;
  let maximumLength = 10;
  let valueLimit = 99;

  const streamField = labelledInput(
    t("ลำดับตัวเลข (คั่นด้วยจุลภาค)","Number stream (comma separated)"),
    { value: values.join(", ") },
  );
  const progress = element("p", "median-progress");
  const streamView = element("div", "median-stream");
  const heapsView = element("div", "median-heaps");
  const medianView = element("section", "median-result");
  const explanation = element("section", "median-explanation");
  shell.board.append(streamField.label, progress, streamView, heapsView, medianView, explanation);

  const loadButton = actionButton(t("ใช้ลำดับนี้","Load this stream"), loadStream, "button-outline");
  const nextButton = actionButton(t("เพิ่มค่าถัดไป","Insert next value"), insertNext, "button-primary");
  const restartButton = actionButton(t("เริ่มสตรีมใหม่","Restart stream"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มสตรีมใหม่","New random stream"), randomizeStream, "button-secondary");
  shell.actions.append(loadButton, nextButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด","Key idea"),
    t("แบ่งข้อมูลเป็นสองครึ่ง","Split the values in two"),
    t(
      "max-heap ฝั่งล่างเก็บครึ่งที่น้อยกว่าและให้ค่าสูงสุดอยู่ที่หัว ส่วน min-heap ฝั่งบนเก็บครึ่งที่มากกว่าและให้ค่าต่ำสุดอยู่ที่หัว ขนาด heap ต่างกันได้ไม่เกิน 1",
      "The lower max-heap stores the smaller half, with its largest value at the root. The upper min-heap stores the larger half, with its smallest value at the root. Their sizes differ by at most one.",
    ),
  );
  const formulaPanel = sidePanel(
    shell.sidebar,
    t("อ่าน median","Read the median"),
    t("ดูหัวของ heap","Use the heap roots"),
    "",
  );
  formulaPanel.append(element(
    "div",
    "median-formula",
    t(
      "จำนวนค่าเป็นคี่ → หัว max-heap\nจำนวนค่าเป็นคู่ → (หัว max-heap + หัว min-heap) ÷ 2",
      "Odd count → max-heap root\nEven count → (max-heap root + min-heap root) ÷ 2",
    ),
  ));

  const randomization = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม","Randomization"),
    t("ความยาวสตรีมและช่วงค่า","Stream length and value range"),
  );
  const minLengthField = labelledInput(t(`จำนวนค่าต่ำสุด (${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH})`,`Minimum values (${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH})`), {
    type: "number", value: minimumLength, min: MIN_STREAM_LENGTH, max: MAX_STREAM_LENGTH, step: 1,
  });
  const maxLengthField = labelledInput(t(`จำนวนค่าสูงสุด (${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH})`,`Maximum values (${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH})`), {
    type: "number", value: maximumLength, min: MIN_STREAM_LENGTH, max: MAX_STREAM_LENGTH, step: 1,
  });
  const limitField = labelledInput(t(`ค่าสัมบูรณ์สูงสุด (${MIN_VALUE_LIMIT}–${MAX_VALUE_LIMIT})`,`Maximum absolute value (${MIN_VALUE_LIMIT}–${MAX_VALUE_LIMIT})`), {
    type: "number", value: valueLimit, min: MIN_VALUE_LIMIT, max: MAX_VALUE_LIMIT, step: 1,
  });
  const randomHint = element(
    "p",
    "module-side-description setting-range",
    t("สุ่มจำนวนค่าตามช่วงที่เลือก โดยค่าที่สร้างอยู่ระหว่าง −เพดาน ถึง +เพดาน","Generates the selected number of values between −limit and +limit."),
  );
  const applyRandom = actionButton(t("ใช้ค่าและสุ่มสตรีม","Apply and randomize"), applyRandomSettings, "button-outline");
  randomization.append(minLengthField.label, maxLengthField.label, limitField.label, randomHint, applyRandom);
  minLengthField.input.addEventListener("input", () => minLengthField.input.setCustomValidity(""));
  maxLengthField.input.addEventListener("input", () => maxLengthField.input.setCustomValidity(""));
  limitField.input.addEventListener("input", () => limitField.input.setCustomValidity(""));
  streamField.input.addEventListener("input", () => {
    streamField.input.setCustomValidity("");
    setStatus(shell, t("แก้ลำดับแล้ว กด “ใช้ลำดับนี้” เพื่อเริ่มคำนวณใหม่","Stream edited. Press “Load this stream” to apply it."));
  });

  function isMaxHeap(heap) {
    return heap === lower;
  }

  function comesBefore(parent, child, maxHeap) {
    return maxHeap ? parent >= child : parent <= child;
  }

  function pushHeap(heap, value) {
    const maxHeap = isMaxHeap(heap);
    heap.push(value);
    let index = heap.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (comesBefore(heap[parent], heap[index], maxHeap)) break;
      [heap[parent], heap[index]] = [heap[index], heap[parent]];
      index = parent;
    }
  }

  function popHeap(heap) {
    if (heap.length === 0) return undefined;
    const maxHeap = isMaxHeap(heap);
    const rootValue = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        let best = index;
        if (left < heap.length && !comesBefore(heap[best], heap[left], maxHeap)) best = left;
        if (right < heap.length && !comesBefore(heap[best], heap[right], maxHeap)) best = right;
        if (best === index) break;
        [heap[index], heap[best]] = [heap[best], heap[index]];
        index = best;
      }
    }
    return rootValue;
  }

  function getMedian() {
    if (lower.length > upper.length) return lower[0];
    return (lower[0] + upper[0]) / 2;
  }

  function renderHeap(container, valuesInHeap, title, kind) {
    const card = element("section", "median-heap-card");
    const heading = element("h3", "", title);
    const rootNote = element(
      "p",
      "median-heap-note",
      valuesInHeap.length ? t(`หัว heap = ${valuesInHeap[0]}`, `Heap root = ${valuesInHeap[0]}`) : t("ยังไม่มีค่า","Empty"),
    );
    const tree = element("div", `median-heap-tree ${kind}`);
    if (valuesInHeap.length === 0) {
      tree.append(element("span", "median-heap-empty", "—"));
    } else {
      const depth = Math.ceil(Math.log2(valuesInHeap.length + 1));
      for (let level = 0; level < depth; level += 1) {
        const start = 2 ** level - 1;
        const end = Math.min(2 ** (level + 1) - 1, valuesInHeap.length);
        const row = element("div", "median-heap-level");
        row.style.gridTemplateColumns = `repeat(${2 ** level}, minmax(0, 1fr))`;
        for (let index = start; index < end; index += 1) {
          const node = element("span", `median-heap-node${index === 0 ? " is-root" : ""}`, String(valuesInHeap[index]));
          node.style.gridColumnStart = String(index - start + 1);
          row.append(node);
        }
        tree.append(row);
      }
    }
    card.append(heading, rootNote, tree);
    container.append(card);
  }

  function render() {
    const complete = inserted === values.length;
    progress.textContent = t(
      `เพิ่มแล้ว ${inserted} จาก ${values.length} ค่า`,
      `Inserted ${inserted} of ${values.length} values`,
    );
    streamView.replaceChildren();
    values.forEach((value, index) => {
      const state = index < inserted ? "is-processed" : index === inserted ? "is-next" : "";
      streamView.append(element("span", `median-stream-value ${state}`, String(value)));
    });

    heapsView.replaceChildren();
    renderHeap(heapsView, lower, t("ครึ่งล่าง · max-heap","Lower half · max-heap"), "is-max-heap");
    renderHeap(heapsView, upper, t("ครึ่งบน · min-heap","Upper half · min-heap"), "is-min-heap");

    medianView.replaceChildren(
      element("p", "section-label", t("median ปัจจุบัน","Current median")),
      element("strong", "median-value", median === null ? "—" : String(median)),
      element("p", "median-balance", t(
        `ครึ่งล่าง ${lower.length} ค่า · ครึ่งบน ${upper.length} ค่า`,
        `Lower ${lower.length} · upper ${upper.length}`,
      )),
    );

    explanation.replaceChildren();
    if (inserted === 0) {
      explanation.append(
        element("h3", "", t("เริ่มจาก heap ว่าง","Start with empty heaps")),
        element("p", "", t(
          "กด “เพิ่มค่าถัดไป” เพื่อใส่ค่าแรกลงครึ่งล่าง จากนั้นจัดสมดุลให้สอง heap มีขนาดใกล้กัน",
          "Press “Insert next value” to put the first value in the lower half, then balance the heaps so their sizes stay close.",
        )),
      );
    } else {
      explanation.append(
        element("p", "median-step-kicker", complete
          ? t("สตรีมครบแล้ว","Stream complete")
          : t(`ขั้น ${inserted} จาก ${values.length}`, `Step ${inserted} of ${values.length}`)),
        element("h3", "", lastExplanation),
        element("p", "", t(
          "ตรวจว่า heap ล่างมีขนาดเท่ากับ heap บนหรือมากกว่า 1 ค่า และค่าทุกตัวในครึ่งล่างไม่มากกว่าครึ่งบน",
          "The lower heap has the same number of values as the upper heap, or one extra; every lower-half value is no greater than every upper-half value.",
        )),
      );
    }
    nextButton.disabled = complete;
    if (complete) {
      setStatus(shell, t(`median สุดท้าย = ${median}`, `Final median = ${median}`), "success");
      showFeedback(shell, "success", t(
        `อ่าน median จาก heap ทั้งสองได้ ${median}`,
        `Read the median from the two heaps: ${median}`,
      ));
    }
  }

  function resetWalk() {
    inserted = 0;
    lower = [];
    upper = [];
    median = null;
    lastExplanation = "";
    clearFeedback(shell);
    setStatus(shell, t("พร้อมอ่านสตรีม กดเพิ่มค่าทีละตัว","Ready to read the stream. Insert one value at a time."));
    render();
  }

  function insertNext() {
    if (inserted >= values.length) return;
    const value = values[inserted];
    const lowerRootBefore = lower[0];
    if (lower.length === 0 || value <= lower[0]) {
      pushHeap(lower, value);
      lastExplanation = t(
        `ใส่ ${value} ใน max-heap ฝั่งล่าง${lowerRootBefore === undefined ? "" : ` เพราะไม่มากกว่าหัว ${lowerRootBefore}`}`,
        `Insert ${value} into the lower max-heap${lowerRootBefore === undefined ? "" : ` because it is no greater than root ${lowerRootBefore}`}`,
      );
    } else {
      pushHeap(upper, value);
      lastExplanation = t(
        `ใส่ ${value} ใน min-heap ฝั่งบน เพราะมากกว่าหัวฝั่งล่าง ${lower[0]}`,
        `Insert ${value} into the upper min-heap because it is greater than lower root ${lower[0]}`,
      );
    }

    if (lower.length > upper.length + 1) {
      const moved = popHeap(lower);
      pushHeap(upper, moved);
      lastExplanation += t(` · ย้าย ${moved} จากล่างขึ้นบนเพื่อปรับสมดุล`,` · move ${moved} from lower to upper to rebalance`);
    } else if (upper.length > lower.length) {
      const moved = popHeap(upper);
      pushHeap(lower, moved);
      lastExplanation += t(` · ย้าย ${moved} จากบนลงล่างเพื่อปรับสมดุล`,` · move ${moved} from upper to lower to rebalance`);
    }

    inserted += 1;
    median = getMedian();
    render();
    if (inserted < values.length) {
      setStatus(shell, t(
        `เพิ่ม ${value} แล้ว · median ปัจจุบัน ${median}`,
        `Inserted ${value} · current median ${median}`,
      ));
    }
  }

  function parseStream() {
    const raw = streamField.input.value.trim();
    const parts = raw.split(",");
    const parsed = parts.map((part) => part.trim() === "" ? NaN : Number(part.trim()));
    const valid = parsed.length >= 1 &&
      parsed.length <= MAX_STREAM_LENGTH &&
      parsed.every((value) => Number.isInteger(value) && value >= -MAX_VALUE_LIMIT && value <= MAX_VALUE_LIMIT);
    streamField.input.setCustomValidity(valid ? "" : t(
      `ใส่จำนวนเต็ม 1–${MAX_STREAM_LENGTH} ค่า โดยแต่ละค่าอยู่ระหว่าง −${MAX_VALUE_LIMIT} ถึง ${MAX_VALUE_LIMIT}`,
      `Enter 1–${MAX_STREAM_LENGTH} integers, each from −${MAX_VALUE_LIMIT} to ${MAX_VALUE_LIMIT}.`,
    ));
    if (!streamField.input.reportValidity()) return null;
    return parsed;
  }

  function loadStream() {
    const parsed = parseStream();
    if (!parsed) return;
    values = parsed;
    resetWalk();
  }

  function restart() {
    streamField.input.value = values.join(", ");
    resetWalk();
  }

  function randomizeStream() {
    const length = randomInteger(minimumLength, maximumLength);
    values = Array.from({ length }, () => randomInteger(-valueLimit, valueLimit));
    streamField.input.value = values.join(", ");
    resetWalk();
  }

  function applyRandomSettings() {
    const minLength = minLengthField.input.valueAsNumber;
    const maxLength = maxLengthField.input.valueAsNumber;
    const limit = limitField.input.valueAsNumber;
    const validMin = Number.isInteger(minLength) && minLength >= MIN_STREAM_LENGTH && minLength <= MAX_STREAM_LENGTH;
    const validMax = Number.isInteger(maxLength) && maxLength >= MIN_STREAM_LENGTH && maxLength <= MAX_STREAM_LENGTH;
    const validLimit = Number.isInteger(limit) && limit >= MIN_VALUE_LIMIT && limit <= MAX_VALUE_LIMIT;
    minLengthField.input.setCustomValidity(validMin && minLength <= maxLength ? "" : t(
      `ใส่จำนวน ${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH} และต้องไม่มากกว่าค่าสูงสุด`,
      `Enter ${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH}, no greater than the maximum.`,
    ));
    maxLengthField.input.setCustomValidity(validMax && maxLength >= minLength ? "" : t(
      `ใส่จำนวน ${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH} และต้องไม่น้อยกว่าค่าต่ำสุด`,
      `Enter ${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH}, no less than the minimum.`,
    ));
    limitField.input.setCustomValidity(validLimit ? "" : t(
      `ใส่จำนวนเต็ม ${MIN_VALUE_LIMIT}–${MAX_VALUE_LIMIT}`,
      `Enter a whole number from ${MIN_VALUE_LIMIT} to ${MAX_VALUE_LIMIT}.`,
    ));
    const minValid = minLengthField.input.reportValidity();
    const maxValid = maxLengthField.input.reportValidity();
    const limitValid = limitField.input.reportValidity();
    if (!minValid || !maxValid || !limitValid) return;
    minimumLength = minLength;
    maximumLength = maxLength;
    valueLimit = limit;
    randomizeStream();
  }

  resetWalk();
}
