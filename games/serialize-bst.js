import {
  actionButton,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import {
  MAX_BST_NODES,
  MAX_BST_VALUE_RANGE,
  MIN_BST_NODES,
  MIN_BST_VALUE_RANGE,
  buildBstWalkthrough,
  generateBst,
} from "./serialize-bst-core.js";

const AUTO_DELAY_MS = 850;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Serialize และ Deserialize BST", "Serialize and Deserialize BST"),
    description: t(
      "ดูการบันทึก BST แบบ preorder และการสร้างกลับทีละค่า โดยไม่ต้องบันทึก null",
      "Watch a BST serialize in preorder and rebuild one value at a time, without storing null markers.",
    ),
  });
  let nodeCount = 8;
  let valueRange = 40;
  let sourceNodes = generateBst({ nodeCount, valueRange });
  let steps = buildBstWalkthrough(sourceNodes);
  let stepIndex = 0;
  let autoTimer = null;

  const panels = element("div", "ser-tree-panels sdb-tree-panels");
  const originalPanel = element("section", "ser-tree-panel");
  const originalHeading = element("h3", "", t("BST ต้นฉบับ", "Original BST"));
  const originalTree = element("div", "tree-view ser-tree sdb-tree");
  originalPanel.append(originalHeading, originalTree);

  const rebuiltPanel = element("section", "ser-tree-panel");
  const rebuiltHeading = element("h3", "", t("ต้นไม้ที่สร้างกลับ", "Rebuilt BST"));
  const rebuiltTree = element("div", "tree-view ser-tree sdb-tree");
  rebuiltPanel.append(rebuiltHeading, rebuiltTree);
  panels.append(originalPanel, rebuiltPanel);

  const streamPanel = element("section", "ser-stream-panel sdb-stream-panel");
  const streamHeading = element("h3", "", t("ข้อมูลที่ serialize", "Serialized preorder data"));
  const streamValue = element("code", "sdb-serialized-value");
  const tokenStream = element("div", "ser-token-stream");
  streamPanel.append(streamHeading, streamValue, tokenStream);

  const stepPanel = element("section", "ser-step-panel sdb-step-panel");
  const progress = element("p", "ser-progress");
  const phaseLabel = element("span", "sdb-phase-label");
  const stepTitle = element("h3", "sdb-step-title");
  const stepMessage = element("p", "ser-step-message");
  const stepDetails = element("div", "sdb-step-details");
  stepPanel.append(progress, phaseLabel, stepTitle, stepMessage, stepDetails);

  const resultPanel = element("section", "sdb-result-panel");
  const resultTitle = element("h3", "", t("สร้างกลับสำเร็จ", "Reconstruction complete"));
  const resultMessage = element("p", "sdb-result-message");
  resultPanel.append(resultTitle, resultMessage);
  resultPanel.hidden = true;

  shell.board.append(panels, streamPanel, stepPanel, resultPanel);

  const previousButton = actionButton(t("ย้อนหนึ่งขั้น", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const restartButton = actionButton(t("เริ่ม walkthrough ใหม่", "Restart walkthrough"), restart, "button-outline");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-secondary");
  shell.actions.classList.add("sdb-actions");
  shell.actions.append(previousButton, nextButton, autoButton, restartButton, randomizeButton);

  sidePanel(
    shell.sidebar,
    t("ไอเดียหลัก", "Core idea"),
    t("ขอบเขต BST ช่วยกู้คืนตำแหน่ง", "BST bounds restore each position"),
    t(
      "Serialize เดินแบบ root → left → right และบันทึกเฉพาะค่า ส่วน Deserialize ใช้ขอบเขต (ต่ำกว่า, สูงกว่า) ของแต่ละตำแหน่ง ถ้าค่าถัดไปอยู่นอกขอบเขต จะเว้นตำแหน่งนั้นโดยไม่กินโทเคน",
      "Serialization records values in root → left → right order. During deserialization, each child has strict lower and upper bounds. If the next value is outside those bounds, leave that slot empty without consuming the token.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้สุ่ม", "Random tree settings"),
    t("จำนวนโหนดและช่วงค่า", "Node count and value range"),
  );
  settings.classList.add("sdb-settings");
  const countField = labelledInput(
    t(`จำนวนโหนด (${MIN_BST_NODES}–${MAX_BST_NODES})`, `Node count (${MIN_BST_NODES}–${MAX_BST_NODES})`),
    { type: "number", value: nodeCount, min: MIN_BST_NODES, max: MAX_BST_NODES, step: 1 },
  );
  const rangeField = labelledInput(
    t(`ค่าสัมบูรณ์สูงสุด (${MIN_BST_VALUE_RANGE}–${MAX_BST_VALUE_RANGE})`, `Maximum absolute value (${MIN_BST_VALUE_RANGE}–${MAX_BST_VALUE_RANGE})`),
    { type: "number", value: valueRange, min: MIN_BST_VALUE_RANGE, max: MAX_BST_VALUE_RANGE, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("ตัวเลขไม่ซ้ำและต้นไม้จะคงรูปแบบ BST", "Values are unique and the generated tree always satisfies BST ordering."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่ม BST", "Apply and generate BST"), applySettings, "button-outline");
  settings.append(countField.label, rangeField.label, settingsHint, applyButton);
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  rangeField.input.addEventListener("input", () => rangeField.input.setCustomValidity(""));

  render();

  function applySettings() {
    const nextCount = countField.input.valueAsNumber;
    const nextRange = rangeField.input.valueAsNumber;
    const countValid = Number.isInteger(nextCount) && nextCount >= MIN_BST_NODES && nextCount <= MAX_BST_NODES;
    const rangeValid = Number.isInteger(nextRange) && nextRange >= MIN_BST_VALUE_RANGE && nextRange <= MAX_BST_VALUE_RANGE;
    countField.input.setCustomValidity(
      countValid ? "" : t(`เลือกจำนวนเต็ม ${MIN_BST_NODES}–${MAX_BST_NODES}`, `Choose a whole number from ${MIN_BST_NODES} to ${MAX_BST_NODES}.`),
    );
    rangeField.input.setCustomValidity(
      rangeValid ? "" : t(`เลือกจำนวนเต็ม ${MIN_BST_VALUE_RANGE}–${MAX_BST_VALUE_RANGE}`, `Choose a whole number from ${MIN_BST_VALUE_RANGE} to ${MAX_BST_VALUE_RANGE}.`),
    );
    if (!countValid || !rangeValid) {
      if (!countValid) countField.input.reportValidity();
      else rangeField.input.reportValidity();
      return;
    }
    nodeCount = nextCount;
    valueRange = nextRange;
    newExample();
  }

  function randomizeParameters() {
    nodeCount = randomInteger(MIN_BST_NODES, MAX_BST_NODES);
    valueRange = randomInteger(MIN_BST_VALUE_RANGE, MAX_BST_VALUE_RANGE);
    countField.input.value = String(nodeCount);
    rangeField.input.value = String(valueRange);
    countField.input.setCustomValidity("");
    rangeField.input.setCustomValidity("");
    newExample();
  }

  function newExample() {
    stopAuto();
    sourceNodes = generateBst({ nodeCount, valueRange });
    steps = buildBstWalkthrough(sourceNodes);
    stepIndex = 0;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    render();
  }

  function formatBound(value) {
    if (value === -Infinity) return "−∞";
    if (value === Infinity) return "+∞";
    return String(value);
  }

  function copyForStep(step) {
    if (step.phase === "serialize") {
      if (step.kind === "intro") {
        return [
          t("เริ่มที่ราก", "Start at the root"),
          t(
            "Preorder อ่านรากก่อน แล้วเดิน subtree ซ้ายและขวา ค่าที่อ่านจะกลายเป็นโทเคนเรียงตามลำดับ",
            "Preorder visits the root first, then the left and right subtrees. Each visited value becomes the next token.",
          ),
        ];
      }
      if (step.kind === "done") {
        return [
          t("Serialize เสร็จแล้ว", "Serialization complete"),
          t(
            `ได้ข้อมูล ${step.encodedValues.length} ค่า โดยไม่ต้องบันทึก null: ${step.encodedValues.join(", ")}`,
            `The ${step.encodedValues.length} values are enough; no null markers are needed: ${step.encodedValues.join(", ")}.`,
          ),
        ];
      }
      return [
        t(`อ่านโหนด ${step.value}`, `Read node ${step.value}`),
        t(
          `เพิ่ม ${step.value} เป็นโทเคนที่ ${step.tokenIndex + 1} ตามลำดับ root → left → right`,
          `Append ${step.value} as token ${step.tokenIndex + 1} in root → left → right order.`,
        ),
      ];
    }

    if (step.phase === "done") {
      return [
        t("กู้คืนต้นไม้ครบแล้ว", "Tree rebuilt"),
        t(
          "ใช้ขอบเขต BST วางค่าทุกตัวกลับตำแหน่งเดิมได้ครบ",
          "BST value bounds placed every token back in its original position.",
        ),
      ];
    }
    if (step.kind === "intro") {
      return [
        t("เริ่มอ่านข้อมูลกลับ", "Start rebuilding"),
        t(
          "เริ่มด้วยขอบเขต (−∞, +∞) อ่านโทเคนถัดไปเป็นราก แล้วจำกัดขอบเขตใหม่เมื่อเดินลงซ้ายหรือขวา",
          "Start with bounds (−∞, +∞). Read the next token as the root, then tighten the bounds when exploring left or right.",
        ),
      ];
    }
    if (step.kind === "create") {
      const location = step.parentIndex === null
        ? t("ราก", "root")
        : t(`ลูก${step.side === "left" ? "ซ้าย" : "ขวา"}ของ ${step.parentIndex}`, `${step.side} child of ${step.parentIndex}`);
      return [
        t(`สร้างโหนด ${step.value}`, `Create node ${step.value}`),
        t(
          `โทเคน ${step.value} อยู่ในขอบเขต (${formatBound(step.lower)}, ${formatBound(step.upper)}) จึงวางเป็น${location}`,
          `Token ${step.value} fits bounds (${formatBound(step.lower)}, ${formatBound(step.upper)}), so place it as the ${location}.`,
        ),
      ];
    }
    if (!step.hasToken) {
      return [
        t("ตำแหน่งนี้ว่าง", "This position is empty"),
        t(
          "ไม่มีโทเคนเหลือแล้ว จึงเว้นช่องนี้ไว้ (ข้อมูล preorder ละ null ท้ายรายการได้)",
          "No tokens remain, so leave this child slot empty; trailing nulls are omitted.",
        ),
      ];
    }
    const side = step.parentIndex === null
      ? t("ราก", "root")
      : t(`ลูก${step.side === "left" ? "ซ้าย" : "ขวา"}ของ ${step.parentIndex}`, `${step.side} child of ${step.parentIndex}`);
    return [
      t(`ข้ามช่อง${side}`, `Skip the ${side} slot`),
      t(
        `ค่า ${step.value} อยู่นอกขอบเขต (${formatBound(step.lower)}, ${formatBound(step.upper)}) จึงเว้นช่องนี้และเก็บโทเคนไว้ลองตำแหน่งถัดไป`,
        `Value ${step.value} is outside (${formatBound(step.lower)}, ${formatBound(step.upper)}). Leave this slot empty and keep the token for the next position.`,
      ),
    ];
  }

  function renderTree(container, nodes, { focusIndex = null, processed = new Set() } = {}) {
    container.replaceChildren();
    container.className = "tree-view ser-tree sdb-tree";
    if (nodes.size === 0) {
      container.append(element("p", "ser-empty-tree", t("ยังไม่มีโหนด", "No nodes yet")));
      return;
    }

    const depth = Math.max(...[...nodes.keys()].map((index) => Math.floor(Math.log2(index))));
    container.style.setProperty("--tree-columns", String(2 ** depth));
    for (let levelIndex = 0; levelIndex <= depth; levelIndex += 1) {
      const row = element("div", "tree-level tree-grid-row ser-tree-level");
      const firstIndex = 2 ** levelIndex;
      const lastIndex = 2 ** (levelIndex + 1) - 1;
      const span = 2 ** (depth - levelIndex);
      for (let index = firstIndex; index <= lastIndex; index += 1) {
        if (!nodes.has(index)) continue;
        const node = element("span", "tree-node sdb-node", String(nodes.get(index)));
        node.dataset.treeNode = String(index);
        if (index !== 1) node.dataset.parent = String(Math.floor(index / 2));
        node.style.gridColumn = `${(index - firstIndex) * span + 1} / span ${span}`;
        if (processed.has(index)) node.classList.add("is-processed");
        if (index === focusIndex) node.classList.add("is-next");
        row.append(node);
      }
      container.append(row);
    }
  }

  function renderTokenStream(step) {
    const values = step.encodedValues;
    const activeToken = step.phase === "deserialize" && step.kind !== "intro"
      ? step.tokenIndex
      : null;
    tokenStream.replaceChildren(...values.map((value, index) => {
      const isCurrent = index === activeToken;
      return element("span", `ser-token${isCurrent ? " is-current" : ""}`, String(value));
    }));
    streamValue.textContent = values.length === 0
      ? t("ยังไม่มีข้อมูล", "No data yet")
      : values.join(", ");
  }

  function render() {
    const step = steps[stepIndex];
    const isSerializing = step.phase === "serialize";
    const sourceProcessed = isSerializing ? step.encodedNodes : new Set(sourceNodes.keys());
    const sourceFocus = isSerializing ? step.sourceFocus : null;
    const restoredNodes = step.restoredNodes ?? new Map();
    renderTree(originalTree, sourceNodes, { focusIndex: sourceFocus, processed: sourceProcessed });
    renderTree(rebuiltTree, restoredNodes, {
      focusIndex: step.phase === "deserialize" ? step.focusIndex : null,
      processed: new Set(restoredNodes.keys()),
    });
    renderTokenStream(step);

    originalHeading.textContent = isSerializing
      ? t("BST ต้นฉบับ · เดิน Preorder", "Original BST · preorder walk")
      : t("BST ต้นฉบับ", "Original BST");
    rebuiltHeading.textContent = step.phase === "serialize"
      ? t("ต้นไม้ที่สร้างกลับ · รอ Deserialize", "Rebuilt BST · waiting to deserialize")
      : t("ต้นไม้ที่สร้างกลับ", "Rebuilt BST");
    streamHeading.textContent = isSerializing
      ? t("โทเคน Preorder ที่อ่านได้", "Preorder tokens collected")
      : t("ข้อมูลที่ใช้ Deserialize", "Tokens used for deserialization");

    progress.textContent = t(`ขั้นที่ ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    phaseLabel.textContent = isSerializing
      ? t("ช่วงที่ 1 · Serialize", "Phase 1 · Serialize")
      : step.phase === "done"
      ? t("เสร็จสมบูรณ์", "Complete")
      : t("ช่วงที่ 2 · Deserialize", "Phase 2 · Deserialize");
    const [title, message] = copyForStep(step);
    stepTitle.textContent = title;
    stepMessage.textContent = message;

    stepDetails.replaceChildren();
    if (step.phase === "deserialize" && step.kind !== "intro") {
      const bounds = element(
        "span",
        "sdb-bound-chip",
        `(${formatBound(step.lower)}, ${formatBound(step.upper)})`,
      );
      const tokenPosition = step.tokenIndex === null
        ? t("ไม่มีโทเคนเหลือ", "No token remains")
        : t(`โทเคนที่ ${step.tokenIndex + 1}`, `Token ${step.tokenIndex + 1}`);
      stepDetails.append(bounds, element("span", "sdb-bound-caption", tokenPosition));
    } else if (isSerializing) {
      stepDetails.append(element(
        "span",
        "sdb-bound-caption",
        t(`อ่านแล้ว ${step.encodedValues.length} / ${sourceNodes.size} ค่า`, `${step.encodedValues.length} / ${sourceNodes.size} values read`),
      ));
    }

    resultPanel.hidden = step.phase !== "done";
    if (step.phase === "done") {
      resultMessage.textContent = t(
        `กู้คืน BST สำเร็จ · ${sourceNodes.size} โหนด · ข้อมูล: ${step.encodedValues.join(", ")}`,
        `BST rebuilt successfully · ${sourceNodes.size} nodes · data: ${step.encodedValues.join(", ")}`,
      );
      setStatus(shell, t("Serialize และ Deserialize ครบแล้ว", "Serialization and deserialization complete"), "success");
    } else {
      setStatus(shell, isSerializing
        ? t("กำลังบันทึกค่าแบบ root → left → right", "Recording values in root → left → right order")
        : t("กำลังใช้ขอบเขต BST วางโทเคน", "Using BST bounds to place each token"));
    }

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = step.phase === "done";
    autoButton.disabled = step.phase === "done";
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดเล่นอัตโนมัติ", "Stop autoplay");
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function previousStep() {
    stopAuto();
    stepIndex = Math.max(0, stepIndex - 1);
    render();
  }

  function nextStep() {
    stopAuto();
    stepIndex = Math.min(steps.length - 1, stepIndex + 1);
    render();
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex === steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    render();
  }
}
