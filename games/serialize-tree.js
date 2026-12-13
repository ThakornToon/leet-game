import {
  actionButton,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  settingsPanel,
  t
} from "./shared.js";

const MAX_TREE_NODES = 15;
const INITIAL_TREE = new Map([
  [1, 1],
  [2, 2],
  [3, 3],
  [5, 4]
]);

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Serialize and Deserialize Binary Tree", "Serialize and Deserialize Binary Tree"),
    description: t(
      "แปลงต้นไม้เป็น JSON แบบ level-order ทีละ token แล้วสร้างกลับทีละช่องลูก โดยเก็บตำแหน่ง null ให้โครงสร้างตรงเดิม",
      "Convert a tree to level-order JSON one token at a time, then rebuild it one child slot at a time while preserving null positions."
    )
  });
  shell.status.hidden = true;

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าต้นไม้สุ่ม", "Random tree settings"), t("ต้นไม้สุ่ม", "Random tree"));
  const nodeLimit = labelledInput(t("จำนวนโหนดสูงสุด (3–15)", "Maximum nodes (3–15)"), { type: "number", value: "10" });
  nodeLimit.input.min = "3";
  nodeLimit.input.max = String(MAX_TREE_NODES);
  nodeLimit.input.step = "1";
  const valueLimit = labelledInput(t("ค่าสัมบูรณ์สูงสุด (1–999)", "Maximum absolute value (1–999)"), { type: "number", value: "99" });
  valueLimit.input.min = "1";
  valueLimit.input.max = "999";
  valueLimit.input.step = "1";
  settings.append(nodeLimit.label, valueLimit.label);

  const panels = element("div", "ser-tree-panels");
  const originalPanel = element("section", "ser-tree-panel");
  const originalHeading = element("h3", "", t("ต้นไม้ต้นฉบับ", "Original tree"));
  const originalTree = element("div", "tree-view ser-tree");
  originalPanel.append(originalHeading, originalTree);

  const restoredPanel = element("section", "ser-tree-panel");
  const restoredHeading = element("h3", "", t("ต้นไม้ที่สร้างกลับ", "Rebuilt tree"));
  const restoredTree = element("div", "tree-view ser-tree");
  restoredPanel.append(restoredHeading, restoredTree);
  panels.append(originalPanel, restoredPanel);

  const streamPanel = element("section", "ser-stream-panel");
  const streamHeading = element("h3", "", t("โทเคนที่ serialize แล้ว", "Serialized tokens"));
  const tokenStream = element("div", "ser-token-stream");
  const serializedData = labelledInput(t("ข้อมูล JSON ที่ serialize แล้ว", "Serialized JSON array"), { type: "text", value: "" });
  serializedData.input.autocomplete = "off";
  serializedData.input.spellcheck = false;
  serializedData.input.setAttribute("aria-label", t("ข้อมูล JSON ที่ serialize แล้ว", "Serialized JSON array"));
  streamPanel.append(streamHeading, tokenStream, serializedData.label);

  const stepPanel = element("section", "ser-step-panel");
  const progress = element("div", "ser-progress");
  progress.setAttribute("role", "status");
  progress.setAttribute("aria-live", "polite");
  const stepMessage = element("p", "ser-step-message");
  stepPanel.append(progress, stepMessage);

  const serializeButton = actionButton(t("Serialize โทเคนถัดไป", "Serialize next token"), serializeNext, "button-primary");
  const deserializeButton = actionButton(t("เริ่ม Deserialize", "Start deserialization"), deserializeNext, "button-outline");
  const restartButton = actionButton(t("เริ่ม walkthrough ใหม่", "Restart walkthrough"), resetWalkthrough, "button-outline");
  const randomTreeButton = actionButton(t("สุ่มต้นไม้", "Random tree"), applyRandomSettings, "button-outline");
  shell.board.append(panels, streamPanel, stepPanel);
  shell.actions.classList.add("ser-actions");
  shell.actions.append(serializeButton, deserializeButton, restartButton, randomTreeButton);

  let maxNodes = 10;
  let valueRange = 99;
  let sourceNodes = new Map(INITIAL_TREE);
  let encodeQueue = [];
  let encodedRawTokens = [];
  let encodedTokens = [];
  let encodedNodes = new Set();
  let serializationDone = false;
  let serializedDataEdited = false;
  let lastEncodeMessage = "";

  let restoredNodes = new Map();
  let decodeTokens = [];
  let decodeQueue = [];
  let decodeTokenIndex = 1;
  let decodeSide = 0;
  let decodeSteps = 0;
  let decodeTotal = 0;
  let deserializationStarted = false;
  let deserializationDone = false;
  let decodeFocusIndex = null;
  let highlightedTokenIndex = null;
  let lastDecodeMessage = "";

  function makeRandomTree() {
    const count = randomInteger(3, maxNodes);
    const nodes = new Map([[1, randomTreeValue()]]);

    while (nodes.size < count) {
      const parents = [...nodes.keys()].filter((index) => index <= 7 && (!nodes.has(index * 2) || !nodes.has(index * 2 + 1)));
      const parentIndex = parents[randomInteger(0, parents.length - 1)];
      const availableSides = [0, 1].filter((side) => !nodes.has(parentIndex * 2 + side));
      const side = availableSides[randomInteger(0, availableSides.length - 1)];
      nodes.set(parentIndex * 2 + side, randomTreeValue());
    }

    return nodes;
  }

  function randomTreeValue() {
    return randomInteger(-valueRange, valueRange);
  }

  function resetDecodeState() {
    restoredNodes = new Map();
    decodeTokens = [];
    decodeQueue = [];
    decodeTokenIndex = 1;
    decodeSide = 0;
    decodeSteps = 0;
    decodeTotal = 0;
    deserializationStarted = false;
    deserializationDone = false;
    decodeFocusIndex = null;
    highlightedTokenIndex = null;
    lastDecodeMessage = "";
  }

  function resetWalkthrough() {
    encodeQueue = [{ index: 1, parentIndex: null, side: "root" }];
    encodedRawTokens = [];
    encodedTokens = [];
    encodedNodes = new Set();
    serializationDone = false;
    serializedDataEdited = false;
    lastEncodeMessage = t("พร้อมแล้ว: เริ่มจากราก แล้วไล่ช่องลูกตามลำดับระดับ", "Ready: start with the root, then visit child slots in level order.");
    serializedData.input.value = "";
    serializedData.input.setCustomValidity("");
    resetDecodeState();
    render();
  }

  function treeDepth(nodes) {
    return nodes.size === 0 ? 0 : Math.max(...[...nodes.keys()].map((index) => Math.floor(Math.log2(index))));
  }

  function renderTree(container, nodes, { focusIndex = null, processed = new Set(), kind = "" } = {}) {
    container.replaceChildren();
    container.className = `tree-view ser-tree${kind ? ` ${kind}` : ""}`;

    if (nodes.size === 0) {
      const empty = element("p", "ser-empty-tree", t("ต้นไม้ว่าง", "Empty tree"));
      container.append(empty);
      return;
    }

    const depth = treeDepth(nodes);
    const columns = 2 ** depth;
    container.style.setProperty("--tree-columns", String(columns));

    for (let levelIndex = 0; levelIndex <= depth; levelIndex += 1) {
      const row = element("div", "tree-level tree-grid-row ser-tree-level");
      const firstIndex = 2 ** levelIndex;
      const lastIndex = 2 ** (levelIndex + 1) - 1;
      const span = 2 ** (depth - levelIndex);

      for (let index = firstIndex; index <= lastIndex; index += 1) {
        if (!nodes.has(index)) continue;
        const node = element("span", "tree-node", String(nodes.get(index)));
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

  function renderTokens() {
    tokenStream.replaceChildren();
    let tokens = serializationDone ? encodedTokens : encodedRawTokens;
    if (deserializationStarted) {
      tokens = decodeTokens;
    } else if (serializedDataEdited) {
      let editedTokens;
      try {
        editedTokens = JSON.parse(serializedData.input.value);
      } catch {
        tokenStream.append(element("span", "ser-token-empty", t("JSON ไม่ถูกต้อง", "Invalid JSON")));
        return;
      }
      if (!Array.isArray(editedTokens) || editedTokens.some((token) => token !== null && !Number.isInteger(token))) {
        tokenStream.append(element("span", "ser-token-empty", t("รูปแบบโทเคนไม่ถูกต้อง", "Invalid token format")));
        return;
      }
      tokens = editedTokens;
    }

    if (tokens.length === 0) {
      tokenStream.append(element("span", "ser-token-empty", t("ยังไม่มีโทเคน", "No tokens yet")));
      return;
    }

    tokens.forEach((token, index) => {
      const currentIndex = deserializationStarted ? highlightedTokenIndex : !serializationDone ? tokens.length - 1 : null;
      const chip = element("span", `ser-token${token === null ? " is-null" : ""}${index === currentIndex ? " is-current" : ""}`, token === null ? "null" : String(token));
      tokenStream.append(chip);
    });
  }

  function render() {
    const nextEncodeItem = encodeQueue[0];
    const encodeFocus = nextEncodeItem
      ? nextEncodeItem.index ?? nextEncodeItem.parentIndex
      : null;
    renderTree(originalTree, sourceNodes, {
      focusIndex: encodeFocus,
      processed: encodedNodes
    });
    renderTree(restoredTree, restoredNodes, {
      focusIndex: decodeFocusIndex,
      processed: new Set(restoredNodes.keys()),
      kind: "is-rebuilt-tree"
    });
    renderTokens();

    serializeButton.disabled = serializationDone;
    deserializeButton.disabled = !serializationDone || deserializationDone;
    serializedData.input.disabled = !serializationDone;
    serializeButton.textContent = serializationDone
      ? t("Serialize เสร็จแล้ว", "Serialization complete")
      : t("Serialize โทเคนถัดไป", "Serialize next token");
    deserializeButton.textContent = deserializationDone
      ? t("Deserialize เสร็จแล้ว", "Deserialization complete")
      : deserializationStarted
      ? t("Deserialize ช่องลูกถัดไป", "Deserialize next child slot")
      : t("เริ่ม Deserialize", "Start deserialization");

    if (!serializationDone) {
      progress.textContent = t(
        `Serialize: ${encodedRawTokens.length} จาก ${2 * sourceNodes.size + 1} โทเคน`,
        `Serialize: ${encodedRawTokens.length} of ${2 * sourceNodes.size + 1} tokens`
      );
      stepMessage.textContent = lastEncodeMessage;
    } else if (!deserializationStarted) {
      progress.textContent = t("Serialize เสร็จแล้ว", "Serialization complete");
      stepMessage.textContent = t(
        "ตัดโทเคน null ท้ายข้อมูลออกแล้ว กดเริ่ม Deserialize เพื่อสร้างต้นไม้กลับ",
        "Trailing null tokens were omitted from the final JSON. Start deserialization to rebuild the tree."
      );
    } else {
      progress.textContent = t(
        `Deserialize: ${decodeSteps} จาก ${decodeTotal} ขั้น`,
        `Deserialize: ${decodeSteps} of ${decodeTotal} steps`
      );
      stepMessage.textContent = lastDecodeMessage;
    }
  }

  function serializeNext() {
    if (serializationDone || encodeQueue.length === 0) return;

    const item = encodeQueue.shift();
    const token = item.index === null ? null : sourceNodes.get(item.index);
    encodedRawTokens.push(token);

    if (token === null) {
      const sideText = item.side === "left" ? t("ซ้าย", "left") : t("ขวา", "right");
      lastEncodeMessage = t(
        `ช่องลูก${sideText}ของโหนด ${item.parentIndex} ว่าง ขั้นนี้จึงบันทึก null`,
        `Position ${sideText} of node ${item.parentIndex} is empty, so this step records null.`
      );
    } else {
      encodedNodes.add(item.index);
      lastEncodeMessage = item.parentIndex === null
        ? t(`อ่านค่าราก ${token}`, `Read root value ${token}.`)
        : t(
          `อ่านลูก${item.side === "left" ? "ซ้าย" : "ขวา"}ของโหนด ${item.parentIndex}: ${token}`,
          `Read ${item.side} child of node ${item.parentIndex}: ${token}.`
        );

      const leftIndex = item.index * 2;
      const rightIndex = leftIndex + 1;
      encodeQueue.push(
        { index: sourceNodes.has(leftIndex) ? leftIndex : null, parentIndex: item.index, side: "left" },
        { index: sourceNodes.has(rightIndex) ? rightIndex : null, parentIndex: item.index, side: "right" }
      );
    }

    if (encodeQueue.length === 0) {
      encodedTokens = [...encodedRawTokens];
      while (encodedTokens.length > 1 && encodedTokens[encodedTokens.length - 1] === null) {
        encodedTokens.pop();
      }
      serializedData.input.value = JSON.stringify(encodedTokens);
      serializationDone = true;
      serializedDataEdited = false;
      lastEncodeMessage = t(
        `Serialize เสร็จแล้ว: ${encodedTokens.length} โทเคนรักษารูปทรงต้นไม้เดิมไว้`,
        `Serialization is complete: ${encodedTokens.length} tokens preserve the original tree shape.`
      );
    } else {
      serializedData.input.value = JSON.stringify(encodedRawTokens);
    }

    render();
  }

  function parseSerializedData() {
    serializedData.input.setCustomValidity("");
    let tokens;
    try {
      tokens = JSON.parse(serializedData.input.value);
    } catch {
      serializedData.input.setCustomValidity(t("กรอก JSON array ที่ถูกต้อง เช่น [1,2,3,null,4]", "Enter a valid JSON array, for example [1,2,3,null,4]."));
      serializedData.input.reportValidity();
      return null;
    }

    if (!Array.isArray(tokens) || tokens.length === 0 || tokens.length > 2 * MAX_TREE_NODES + 1) {
      serializedData.input.setCustomValidity(t("ใช้ JSON array ที่ไม่ว่างและมีได้ไม่เกิน 31 ค่า", "Use a non-empty JSON array with at most 31 entries."));
      serializedData.input.reportValidity();
      return null;
    }

    if (tokens.some((token) => token !== null && (!Number.isInteger(token) || Math.abs(token) > 999))) {
      serializedData.input.setCustomValidity(t("แต่ละค่าต้องเป็น null หรือจำนวนเต็มตั้งแต่ -999 ถึง 999", "Each entry must be null or an integer from -999 to 999."));
      serializedData.input.reportValidity();
      return null;
    }

    const normalized = [...tokens];
    while (normalized.length > 1 && normalized[normalized.length - 1] === null) {
      normalized.pop();
    }

    if (normalized[0] === null && normalized.length > 1) {
      serializedData.input.setCustomValidity(t("ต้นไม้ว่างต้องเขียนเป็น [null] เท่านั้น", "An empty tree is represented by [null] only."));
      serializedData.input.reportValidity();
      return null;
    }

    let cursor = 1;
    let pendingParents = normalized[0] === null ? 0 : 1;
    while (pendingParents > 0 && cursor < normalized.length) {
      pendingParents -= 1;
      for (let side = 0; side < 2 && cursor < normalized.length; side += 1) {
        if (normalized[cursor] !== null) pendingParents += 1;
        cursor += 1;
      }
    }

    if (cursor < normalized.length) {
      serializedData.input.setCustomValidity(t("มีค่าที่ไม่สามารถเชื่อมต่อกับต้นไม้ได้", "This array contains entries that cannot belong to the tree."));
      serializedData.input.reportValidity();
      return null;
    }

    return normalized;
  }

  function beginDeserialization() {
    const tokens = parseSerializedData();
    if (!tokens) return;

    serializedData.input.value = JSON.stringify(tokens);
    decodeTokens = tokens;
    restoredNodes = new Map();
    decodeQueue = [];
    decodeTokenIndex = 1;
    decodeSide = 0;
    decodeSteps = 1;
    decodeFocusIndex = null;
    deserializationStarted = true;
    highlightedTokenIndex = 0;

    if (tokens[0] === null) {
      decodeTotal = 1;
      deserializationDone = true;
      lastDecodeMessage = t("โทเคนรากเป็น null จึงได้ต้นไม้ว่าง", "The root token is null, so the rebuilt tree is empty.");
    } else {
      restoredNodes.set(1, tokens[0]);
      decodeQueue = [1];
      decodeFocusIndex = 1;
      decodeTotal = 1 + 2 * tokens.filter((token) => token !== null).length;
      deserializationDone = false;
      lastDecodeMessage = t(`สร้างโหนดราก ${tokens[0]} แล้ว`, `Created root node ${tokens[0]}.`);
    }

    render();
  }

  function deserializeNext() {
    if (!deserializationStarted) {
      beginDeserialization();
      return;
    }
    if (deserializationDone || decodeQueue.length === 0) return;

    const parentIndex = decodeQueue[0];
    const side = decodeSide === 0 ? "left" : "right";
    const childIndex = parentIndex * 2 + decodeSide;
    const hasToken = decodeTokenIndex < decodeTokens.length;
    const token = hasToken ? decodeTokens[decodeTokenIndex] : null;
    highlightedTokenIndex = hasToken ? decodeTokenIndex : null;
    if (hasToken) decodeTokenIndex += 1;
    decodeSteps += 1;
    decodeFocusIndex = token === null ? parentIndex : childIndex;

    if (token === null) {
      lastDecodeMessage = hasToken
        ? t(`โหนด ${parentIndex} ไม่มีลูก${side === "left" ? "ซ้าย" : "ขวา"}: null ระบุตำแหน่งว่างไว้`, `Node ${parentIndex} has no ${side} child: the explicit null keeps its position empty.`)
        : t(`โหนด ${parentIndex} ไม่มีลูก${side === "left" ? "ซ้าย" : "ขวา"}: ค่าท้ายที่ละไว้หมายถึง null`, `Node ${parentIndex} has no ${side} child: the omitted trailing entry also means null.`)
    } else {
      restoredNodes.set(childIndex, token);
      decodeQueue.push(childIndex);
      lastDecodeMessage = t(
        `เพิ่มลูก${side === "left" ? "ซ้าย" : "ขวา"} ${token} ให้โหนด ${parentIndex}`,
        `Attach ${side} child ${token} to node ${parentIndex}.`
      );
    }

    if (decodeSide === 0) {
      decodeSide = 1;
    } else {
      decodeSide = 0;
      decodeQueue.shift();
    }

    if (decodeQueue.length === 0) {
      deserializationDone = true;
      const matchesOriginal = restoredNodes.size === sourceNodes.size
        && [...sourceNodes].every(([index, value]) => restoredNodes.get(index) === value);
      lastDecodeMessage = matchesOriginal
        ? t("Deserialize เสร็จแล้ว: ต้นไม้ที่สร้างกลับตรงกับต้นฉบับ", "Deserialization complete: the rebuilt tree matches the original.")
        : t("Deserialize เสร็จแล้ว: สร้างต้นไม้จาก JSON ที่แก้ไข", "Deserialization complete: the tree was rebuilt from the edited JSON.");
    }

    render();
  }

  function applyRandomSettings() {
    const parsedNodeLimit = Number(nodeLimit.input.value);
    const parsedValueLimit = Number(valueLimit.input.value);
    if (!Number.isInteger(parsedNodeLimit) || parsedNodeLimit < 3 || parsedNodeLimit > MAX_TREE_NODES) {
      nodeLimit.input.setCustomValidity(t("เลือกจำนวนเต็มตั้งแต่ 3 ถึง 15", "Choose a whole number from 3 to 15."));
      nodeLimit.input.reportValidity();
      return;
    }
    if (!Number.isInteger(parsedValueLimit) || parsedValueLimit < 1 || parsedValueLimit > 999) {
      valueLimit.input.setCustomValidity(t("เลือกจำนวนเต็มตั้งแต่ 1 ถึง 999", "Choose a whole number from 1 to 999."));
      valueLimit.input.reportValidity();
      return;
    }

    nodeLimit.input.setCustomValidity("");
    valueLimit.input.setCustomValidity("");
    maxNodes = parsedNodeLimit;
    valueRange = parsedValueLimit;
    sourceNodes = makeRandomTree();
    resetWalkthrough();
  }

  serializedData.input.addEventListener("input", () => {
    serializedData.input.setCustomValidity("");
    serializedDataEdited = true;
    if (deserializationStarted) {
      resetDecodeState();
    }
    render();
  });
  nodeLimit.input.addEventListener("input", () => nodeLimit.input.setCustomValidity(""));
  valueLimit.input.addEventListener("input", () => valueLimit.input.setCustomValidity(""));
  resetWalkthrough();
}
