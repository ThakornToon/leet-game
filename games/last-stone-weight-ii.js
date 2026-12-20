import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_VALUES = 2;
const MAX_VALUES = 8;
const MIN_VALUE = 1;
const MAX_VALUE = 12;
const AUTO_DELAY_MS = 1200;
const DEFAULT_VALUES = [2, 7, 4, 1, 8, 1];

function parseValues(raw) {
  const parts = String(raw ?? "")
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (parts.length === 0) return { ok: false, error: "empty" };
  if (parts.length < MIN_VALUES) return { ok: false, error: "tooFew" };
  if (parts.length > MAX_VALUES) return { ok: false, error: "tooMany" };
  const values = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return { ok: false, error: "notInteger" };
    const value = Number(part);
    if (value < MIN_VALUE || value > MAX_VALUE) return { ok: false, error: "outOfRange" };
    values.push(value);
  }
  return { ok: true, values };
}

function errorMessage(error) {
  switch (error) {
    case "tooMany":
      return t(`ใส่ไม่เกิน ${MAX_VALUES} ตัว`, `Enter at most ${MAX_VALUES} values.`);
    case "notInteger":
      return t("ใช้เฉพาะจำนวนเต็มบวกเท่านั้น", "Use positive whole numbers only.");
    case "outOfRange":
      return t(`แต่ละตัวต้องอยู่ระหว่าง ${MIN_VALUE} และ ${MAX_VALUE}`, `Each value must be between ${MIN_VALUE} and ${MAX_VALUE}.`);
    case "tooFew":
      return t(`ใส่อย่างน้อย ${MIN_VALUES} ตัว`, `Enter at least ${MIN_VALUES} values.`);
    default:
      return t("ข้อมูลไม่ถูกต้อง", "Invalid input.");
  }
}

function computeRows(values) {
  const total = values.reduce((sum, value) => sum + value, 0);
  const target = Math.floor(total / 2);
  const rows = [Array(target + 1).fill(false)];
  rows[0][0] = true;
  for (const value of values) {
    const previous = rows[rows.length - 1];
    const current = Array(target + 1).fill(false);
    for (let sum = 0; sum <= target; sum += 1) {
      let reachable = previous[sum] === true;
      if (!reachable && sum >= value && previous[sum - value] === true) reachable = true;
      current[sum] = reachable;
    }
    rows.push(current);
  }
  return { total, target, rows };
}

function answerSubset(rows, values, target) {
  if (!rows[rows.length - 1][target]) return null;
  const chosen = [];
  let remaining = target;
  for (let index = rows.length - 1; index > 0; index -= 1) {
    const value = values[index - 1];
    const without = rows[index - 1];
    if (remaining >= value && rows[index][remaining] === true && !without[remaining]) {
      chosen.push(index - 1);
      remaining -= value;
    }
  }
  return chosen.reverse();
}

function subsetForSum(rows, values, sum) {
  if (sum <= 0) return [];
  if (!rows[rows.length - 1][sum]) return null;
  const chosen = [];
  let remaining = sum;
  for (let index = rows.length - 1; index > 0; index -= 1) {
    const value = values[index - 1];
    const without = rows[index - 1];
    if (remaining >= value && rows[index][remaining] === true && !without[remaining]) {
      chosen.push(index - 1);
      remaining -= value;
    }
  }
  return remaining === 0 ? chosen.reverse() : null;
}

function complementIndices(values, indices) {
  const chosen = new Set(indices);
  return values.map((_, index) => index).filter((index) => !chosen.has(index));
}

function buildSteps(values) {
  const { total, target, rows } = computeRows(values);
  const reachable = (row) => {
    const result = [];
    for (let sum = 0; sum <= target; sum += 1) if (row[sum] === true) result.push(sum);
    return result;
  };
  const sums = (index) => reachable(rows[index]);

  const steps = [
    {
      kind: "intro",
      index: -1,
      value: null,
      total,
      target,
      before: sums(0),
      after: sums(0),
      newSums: [],
      targetReachable: false,
      answer: null,
      groupIndices: null,
      otherIndices: null,
      reason: null,
    },
  ];

  for (let index = 0; index < values.length; index += 1) {
    const before = sums(index);
    const after = sums(index + 1);
    steps.push({
      kind: "item",
      index,
      value: values[index],
      total,
      target,
      before,
      after,
      newSums: after.filter((sum) => !before.includes(sum)),
      targetReachable: rows[index + 1][target] === true,
      answer: null,
      groupIndices: null,
      otherIndices: null,
      reason: null,
    });
  }

  const finalRow = rows[rows.length - 1];
  const reachableTarget = finalRow[target] === true;
  // The largest reachable sum at or below total/2; the answer is total - 2*this.
  let bestS = target;
  while (bestS > 0 && finalRow[bestS] !== true) bestS -= 1;
  const groupIndices = reachableTarget ? answerSubset(rows, values, target) : null;
  steps.push({
    kind: "done",
    index: -1,
    value: null,
    total,
    target,
    before: sums(values.length),
    after: sums(values.length),
    newSums: [],
    targetReachable: reachableTarget,
    answer: reachableTarget,
    groupIndices,
    otherIndices: reachableTarget ? complementIndices(values, groupIndices) : null,
    bestS,
    bestIndices: subsetForSum(rows, values, bestS),
    difference: total - 2 * bestS,
    reason: reachableTarget ? null : "notEqual",
  });
  return steps;
}

function randomValues() {
  const count = randomInteger(MIN_VALUES, Math.min(MAX_VALUES, 7));
  const values = Array.from({ length: count - 1 }, () => randomInteger(MIN_VALUE, MAX_VALUE));
  const parity = values.reduce((sum, value) => sum + value, 0) % 2;
  const candidates = [];
  for (let value = MIN_VALUE; value <= MAX_VALUE; value += 1) {
    if (value % 2 === parity) candidates.push(value);
  }
  values.push(candidates[randomInteger(0, candidates.length - 1)]);
  return values;
}

function renderValues(container, values, highlight = null) {
  container.replaceChildren(
    ...values.map((value, index) => {
      const chip = element("span", `lsw-chip${highlight && highlight.includes(index) ? " is-picked" : ""}`, String(value));
      chip.setAttribute("aria-label", t(`ตัวเลขที่ ${index + 1}: ${value}`, `Value ${index + 1}: ${value}`));
      return chip;
    }),
  );
}

function renderSums(container, sums, target) {
  container.replaceChildren(
    ...sums.map((sum) => {
      const chip = element("span", `lsw-sum-chip${sum === target ? " is-target" : ""}`, String(sum));
      return chip;
    }),
  );
}

function renderTable(container, rows, target, highlightRow) {
  container.replaceChildren();
  const header = element("div", "lsw-table-row");
  header.append(element("span", "lsw-table-label", t("ขั้น / ผลรวม", "Step / sum")));
  for (let sum = 0; sum <= target; sum += 1) {
    header.append(element("span", "lsw-table-heading", String(sum)));
  }
  container.append(header);
  rows.slice(0, highlightRow + 1).forEach((row, rowIndex) => {
    const rowEl = element("div", `lsw-table-row${rowIndex === highlightRow ? " is-highlight" : ""}`);
    const label = element("span", "lsw-table-label", String(rowIndex));
    rowEl.append(label);
    row.forEach((cell, sum) => {
      const cellEl = element("span", `lsw-cell${cell ? " is-on" : ""}${sum === target ? " is-target" : ""}`);
      cellEl.textContent = cell ? "✓" : "·";
    cellEl.setAttribute("aria-label", t(`ผลรวม ${sum}: ${cell ? "ทำได้" : "ยังทำไม่ได้"}`, `sum ${sum}: ${cell ? "reachable" : "not reachable"}`));
      rowEl.append(cellEl);
    });
    container.append(rowEl);
  });
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Last Stone Weight II — แบ่งหินให้ต่างกันน้อยที่สุด", "Last Stone Weight II — split stones for the smallest difference"),
    description: t(
      "แบ่งหินทั้งหมดเป็นสองกองให้ผลต่างของน้ำหนักน้อยที่สุด (นี่คือคำตอบของโจทย์) ดูว่าผลรวมไหนทำได้โดย DP ทีละตัว แล้วเห็นว่ากองไหนได้ส่วนเท่าไร",
      "Split all stones into two piles so their weight difference is as small as possible (that is the answer). Watch which sums are reachable with a 1D DP, then see each pile's weight.",
    ),
  });

  let values = [...DEFAULT_VALUES];
  let steps = buildSteps(values);
  let stepIndex = 0;
  let autoTimer = null;

  const board = element("div", "lsw-board");

  const valuesField = labelledInput(
    t(`รายการตัวเลข (${MIN_VALUES}–${MAX_VALUES} ตัว, ค่า ${MIN_VALUE}–${MAX_VALUE})`, `Values (${MIN_VALUES}–${MAX_VALUES} values, ${MIN_VALUE}–${MAX_VALUE})`),
    { value: values.join(", "), placeholder: "2, 7, 4, 1, 8, 1" },
  );
  board.append(valuesField.label);

  const useButton = actionButton(t("ใช้รายการนี้", "Use this list"), () => {
    const parsed = parseValues(valuesField.input.value);
    if (!parsed.ok) {
      values = [...DEFAULT_VALUES];
      valuesField.input.value = values.join(", ");
      setStatus(shell, errorMessage(parsed.error), "error");
      return;
    }
    values = parsed.values;
    resetWalk();
  }, "button-outline");
  board.append(useButton);

  const setup = element("div", "lsw-setup");
  const chips = element("div", "lsw-chips");
  const meta = element("p", "lsw-meta");
  setup.append(chips, meta);
  board.append(setup);

  const stepCard = element("section", "lsw-step");
  const kicker = element("p", "lsw-kicker");
  const title = element("h3", "lsw-title");
  const body = element("p", "lsw-body");
  const math = element("p", "lsw-math");
  stepCard.append(kicker, title, body, math);
  board.append(stepCard);

  const sumsSection = element("section", "lsw-panel");
  sumsSection.append(
    element("p", "lsw-panel-label", t("ผลรวมที่ทำได้", "Reachable sums")),
    element("p", "lsw-panel-note", t("สีเขียว = ทำได้ · ตัวที่เป็นเป้าหมาย มีเส้นขอบ", "Green = reachable · the target sum has an outline")),
    element("div", "lsw-sums"),
  );
  board.append(sumsSection);

  const tableSection = element("section", "lsw-panel");
  tableSection.append(
    element("p", "lsw-panel-label", t("ตาราง DP", "DP table")),
    element("p", "lsw-panel-note", t("แถว = ขั้นที่เพิ่มหิน · คอลัมน์ = ผลรวม · ✓ ทำได้ · · ยังทำไม่ได้ · แถวสีเหลืองคือขั้นปัจจุบัน", "Rows = stones processed · columns = sums · ✓ reachable · · unreachable · yellow marks the current step")),
    element("div", "lsw-table"),
  );
  board.append(tableSection);

  const resultPanel = element("section", "lsw-result");
  const resultBody = element("div", "lsw-result-body");
  resultPanel.append(resultBody);
  resultPanel.hidden = true;
  board.append(resultPanel);

  shell.board.append(board, element("p", "lsw-status"));

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีทำ", "How it works"),
    t("ถามว่าผลรวม s ทำได้หรือไม่", "Ask which sums are reachable"),
    t(
      "dp[s] บอกว่าใช้ตัวเลขที่ผ่านมาจัดเป็น s ได้หรือไม่ เมื่อเพิ่มตัวเลข x จะทำให้ s ทำได้ถ้า s−x ทำได้ก่อนหน้า คำตอบคือ s ที่มากที่สุดไม่เกิน total / 2 ที่ทำได้",
      "dp[s] says whether the numbers so far can be arranged to sum to s. Adding x makes s reachable when s−x was reachable before. The answer is the largest reachable s not exceeding total/2.",
    ),
  );

  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("ทำไมต้องแบ่งเป็นสองกอง", "Why split into two piles")),
    element(
      "h3",
      "",
      t("ผลต่างสองคอง = |รวม − 2 × สอง|", "The difference is |total − 2 × group|"),
    ),
    element(
      "p",
      "",
      t("ถ้าหยิบกองหนึ่งมา s กองอื่นจะเป็น total − s ผลต่างจึงเป็น total − 2s ดังนั้น s ที่ใกล้ total/2 ที่สุดจะทำให้ผลต่างน้อยที่สุด", "One pile sums to s and the other to total − s, so the difference is total − 2s. The s closest to total/2 gives the smallest difference."),
    ),
    element("h3", "", t("DP แค่ถามว่า \"ทำได้\"", "The DP only asks \"is it reachable?\"")),
    element(
      "p",
      "",
      t("เราไม่ต้องรู้ว่าใช้ตัวเลขไหน แค่รู้ว่ามีชุดที่รวมเป็น s ได้ จึงใช้ตาราง 1 แถวต่อผลรวม", "We do not need to know which stones are used — only whether some subset sums to s — so a single reachable/blocked row per sum is enough."),
    ),
  );
  shell.sidebar.append(guide);

  const settings = element("section", "module-settings");
  settings.append(
    element("p", "section-label", t("ตั้งค่าการสุ่ม", "Randomization")),
    element("h2", "", t("จำนวนหินเริ่มต้น", "Starting stones")),
  );
  const countField = labelledInput(t(`จำนวนหิน (${MIN_VALUES}–${MAX_VALUES})`, `Number of stones (${MIN_VALUES}–${MAX_VALUES})`), {
    type: "number",
    value: 6,
    min: MIN_VALUES,
    max: MAX_VALUES,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มหินใหม่", "Apply and randomize stones"), () => {
    const count = countField.input.valueAsNumber;
    const valid = Number.isInteger(count) && count >= MIN_VALUES && count <= MAX_VALUES;
    countField.input.setCustomValidity(
      valid ? "" : t(`ใส่จำนวนเต็ม ${MIN_VALUES}–${MAX_VALUES}`, `Enter a whole number from ${MIN_VALUES} to ${MAX_VALUES}.`),
    );
    if (!countField.input.reportValidity()) return;
    values = randomValues();
    valuesField.input.value = values.join(", ");
    resetWalk();
  }, "button-outline");
  settings.append(
    countField.label,
    element("p", "module-side-description setting-range", t(`น้ำหนักแต่ละก้อนสุ่ม ${MIN_VALUE}–${MAX_VALUE}`, `Each stone is randomized from ${MIN_VALUE} to ${MAX_VALUE}.`)),
    applyButton,
  );
  shell.sidebar.append(settings);

  valuesField.input.addEventListener("input", () => {
    valuesField.input.setCustomValidity("");
    const parsed = parseValues(valuesField.input.value);
    if (!parsed.ok) {
      valuesField.input.setAttribute("aria-invalid", "true");
      setStatus(shell, errorMessage(parsed.error), "error");
      return;
    }
    valuesField.input.removeAttribute("aria-invalid");
    values = parsed.values;
    resetWalk();
  });

  render();
  setStatus(shell, t("กด \"ขั้นถัดไป\" เพื่อดู DP ทีละตัว", 'Press "Next step" to watch the DP one stone at a time.'));

  function resetWalk() {
    stopAuto();
    steps = buildSteps(values);
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t(`เตรียม ${values.length} ก้อนเรียบร้อย กด "ขั้นถัดไป" เพื่อเริ่ม`, `Prepared ${values.length} stones. Press "Next step" to begin.`));
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    clearFeedback(shell);
    render();
    setStatus(shell, t(`ขั้น ${stepIndex} / ${steps.length}`, `Step ${stepIndex} / ${steps.length}`), "");
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    clearFeedback(shell);
    render();
    setStatus(shell, t(`ขั้นสุดท้าย: น้ำหนักต่างกัน ${resultDifference()}`, `Final step: weight difference ${resultDifference()}`), "success");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    clearFeedback(shell);
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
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
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function randomize() {
    stopAuto();
    values = randomValues();
    valuesField.input.value = values.join(", ");
    resetWalk();
  }

  function restart() {
    valuesField.input.value = values.join(", ");
    resetWalk();
  }

  function resultDifference() {
    const step = steps[steps.length - 1];
    if (step.kind !== "done" || !step.answer || !step.groupIndices) return "—";
    const groupSum = step.groupIndices.reduce((sum, index) => sum + values[index], 0);
    return Math.abs(step.total - 2 * groupSum);
  }

  function render() {
    const step = steps[stepIndex];
    const isDone = step.kind === "done";

    renderValues(chips, values, isDone ? step.groupIndices : null);
    meta.textContent = isDone
      ? t(`รวมทั้งหมด ${step.total} · เป้าหมาย ${step.target}`, `Total ${step.total} · target ${step.target}`)
      : t(`รวมทั้งหมด ${step.total} · เป้าหมาย ${step.target}`, `Total ${step.total} · target ${step.target}`);

    renderSums(
      sumsSection.querySelector(".lsw-sums"),
      step.after,
      step.target,
    );

    renderTable(
      tableSection.querySelector(".lsw-table"),
      computeRows(values).rows,
      step.target,
      Math.min(stepIndex, computeRows(values).rows.length - 1),
    );

    if (step.kind === "intro") {
      kicker.textContent = t("เริ่มต้น", "Start");
      title.textContent = t(`${values.length} ก้อน รวมทั้ง ${step.total}`, `${values.length} stones, total ${step.total}`);
      body.textContent = t(
        "DP จะเพิ่มตัวเลขทีละตัว แล้วถามว่าผลรวมแต่ละค่าทำได้หรือไม่",
        "The DP adds one stone at a time and asks whether each sum is reachable.",
      );
      math.textContent = t(`เป้าหมาย = floor(${step.total} / 2) = ${step.target}`, `target = floor(${step.total} / 2) = ${step.target}`);
      clearFeedback(shell);
    } else if (step.kind === "item") {
      kicker.textContent = t(`เพิ่มตัวเลขที่ ${step.index + 1}`, `Adding value ${step.index + 1}`);
      title.textContent = t(`ใส่ ${step.value}`, `Add ${step.value}`);
      body.textContent = t(
        step.newSums.length
          ? `ตัวเลขนี้ทำให้ผลรวมใหม่ทำได้ ${step.newSums.join(", ")}`
          : "ตัวเลขนี้ไม่ได้สร้างผลรวมใหม่",
        `This value makes these new sums reachable: ${step.newSums.join(", ")}.`,
      );
      math.textContent = step.newSums.length
        ? step.newSums.map((sum) => `${sum} = (${sum - step.value}) + ${step.value}`).join("\n")
        : t(`ไม่มี s ใหม่ที่ได้จาก ${step.value}`, `No new sum comes from ${step.value}.`);
      showFeedback(
        shell,
        "success",
        step.targetReachable
          ? t(`เป้าหมาย ${step.target} ทำได้แล้ว`, `The target ${step.target} is reachable now.`)
          : t(`ยังถึงเป้าหมาย ${step.target} ไม่`, `The target ${step.target} is not reachable yet.`),
      );
    } else {
      kicker.textContent = t("สรุปผลลัพธ์", "Final result");
      if (step.answer && step.groupIndices) {
        const groupSum = step.groupIndices.reduce((sum, index) => sum + values[index], 0);
        const otherSum = step.total - groupSum;
        title.textContent = t(`น้ำหนักต่างกัน ${Math.abs(step.total - 2 * groupSum)}`, `Weight difference ${Math.abs(step.total - 2 * groupSum)}`);
        body.textContent = t(
          `กองแรก ${groupSum} กองอื่น ${otherSum} — นี่คือการแบ่งที่ดีที่สุด`,
          `Pile A is ${groupSum} and pile B is ${otherSum} — this split is optimal.`,
        );
        math.textContent = `${groupSum} + ${otherSum} = ${step.total} → |${step.total} − 2×${groupSum}| = ${Math.abs(step.total - 2 * groupSum)}`;
        resultPanel.hidden = false;
        resultBody.replaceChildren(
          element("p", "lsw-result-line", t(`กอง A: ${values.filter((_, index) => step.groupIndices.includes(index)).join(" + ")} = ${groupSum}`, `Pile A: ${step.groupIndices.map((index) => values[index]).join(" + ")} = ${groupSum}`)),
          element("p", "lsw-result-line", t(`กอง B: ${values.filter((_, index) => step.otherIndices.includes(index)).join(" + ")} = ${otherSum}`, `Pile B: ${step.otherIndices.map((index) => values[index]).join(" + ")} = ${otherSum}`)),
          element("p", "lsw-result-line lsw-result-answer", t(`ผลต่างน้อยที่สุด = ${Math.abs(step.total - 2 * groupSum)}`, `Minimum difference = ${Math.abs(step.total - 2 * groupSum)}`)),
        );
        showFeedback(shell, "success", t(`คำตอบ: น้ำหนักต่างกัน ${Math.abs(step.total - 2 * groupSum)}`, `Answer: minimum difference ${Math.abs(step.total - 2 * groupSum)}.`));
      } else {
        const bestSum = step.bestS;
        const otherSum = step.total - bestSum;
        const difference = step.difference;
        title.textContent = t(`น้ำหนักต่างกัน ${difference}`, `Weight difference ${difference}`);
        body.textContent = t(
          `ผลรวม ${step.total} ทำให้แบ่งเท่ากันไม่ได้ แต่ s = ${bestSum} ทำได้ จึงแบ่งได้ ${bestSum} กับ ${otherSum} ซึ่งให้ผลต่าง ${difference}`,
          `The total ${step.total} cannot be split equally, but s = ${bestSum} is reachable, giving ${bestSum} and ${otherSum} with a difference of ${difference}.`,
        );
        math.textContent = `${bestSum} + ${otherSum} = ${step.total} → |${step.total} − 2×${bestSum}| = ${difference}`;
        resultPanel.hidden = false;
        resultBody.replaceChildren(
          element("p", "lsw-result-line", t(`กอง A (ใกล้ครบที่สุด): ${step.bestIndices ? step.bestIndices.map((index) => values[index]).join(" + ") : "—"} = ${bestSum}`, `Nearest pile (largest reachable s): ${bestSum}`)),
          element("p", "lsw-result-line", t(`กอง B: ${otherSum}`, `Other pile: ${otherSum}`)),
          element("p", "lsw-result-line lsw-result-answer", t(`ผลต่างน้อยที่สุด = ${difference}`, `Minimum difference = ${difference}`)),
        );
        showFeedback(shell, "success", t(`คำตอบ: น้ำหนักต่างกัน ${difference}`, `Answer: minimum difference ${difference}.`));
      }
    }

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    resultButton.disabled = stepIndex === steps.length - 1;
  }
}
