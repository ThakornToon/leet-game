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
  settingsPanel,
  t,
} from "./shared.js";

const WORD_POOL = [
  "car", "care", "card", "cars", "cargo",
  "cat", "cats", "catalog", "cattle",
  "do", "dog", "doggy", "dot", "double",
  "run", "runner", "running", "rung",
  "app", "apple", "apply",
  "fast", "fate", "fat", "favor",
  "test", "tester", "testing", "toast",
  "bed", "bee", "beef", "beet",
];

const FAMILIES = [
  ["car", "care", "card", "cars", "cargo"],
  ["cat", "cats", "catalog", "cattle"],
  ["do", "dog", "doggy", "dot", "double"],
  ["run", "runner", "running", "rung"],
  ["app", "apple", "apply"],
  ["fast", "fate", "fat", "favor"],
  ["test", "tester", "testing", "toast"],
  ["bed", "bee", "beef", "beet"],
];

function shuffle(values) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInteger(0, index);
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function sampleWords(count) {
  const family = shuffle(FAMILIES[randomInteger(0, FAMILIES.length - 1)]);
  const chosen = new Set(family.slice(0, Math.min(2, count)));
  let guard = 0;
  while (chosen.size < count && guard < 200) {
    chosen.add(WORD_POOL[randomInteger(0, WORD_POOL.length - 1)]);
    guard += 1;
  }
  return shuffle([...chosen]).slice(0, count);
}

function makeRoot() {
  return { id: 0, char: "", parent: null, children: new Map(), isEnd: false, depth: 0, isRoot: true };
}

function buildTrieNodes(words) {
  const root = makeRoot();
  let sequence = 1;
  for (const word of words) {
    let node = root;
    for (const char of word) {
      let child = node.children.get(char);
      if (!child) {
        child = { id: sequence, char, parent: node, children: new Map(), isEnd: false, depth: node.depth + 1 };
        sequence += 1;
        node.children.set(char, child);
      }
      node = child;
    }
    node.isEnd = true;
  }
  return root;
}

function evalTrie(root, pattern) {
  let frontier = [root];
  let steps = 0;
  for (const char of pattern) {
    steps += 1;
    const next = [];
    for (const node of frontier) {
      if (char === ".") {
        for (const child of node.children.values()) next.push(child);
      } else {
        const child = node.children.get(char);
        if (child) next.push(child);
      }
    }
    const seen = new Set();
    frontier = next.filter((node) => !seen.has(node.id) && seen.add(node.id));
    if (frontier.length === 0) return { steps, success: false, early: true };
  }
  return { steps, success: frontier.some((node) => node.isEnd), early: false };
}

function missingFirstLetter(root) {
  const used = new Set(root.children.keys());
  for (let index = 0; index < 26; index += 1) {
    const char = String.fromCharCode(97 + index);
    if (!used.has(char)) return char;
  }
  return "z";
}

function falseNoPathPattern(root, words) {
  const missing = missingFirstLetter(root);
  const base = words[randomInteger(0, words.length - 1)];
  return `${missing}${base}`;
}

function falseNoEndPattern(root, words) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const word = words[randomInteger(0, words.length - 1)];
    if (word.length < 2) continue;
    const prefix = word.slice(0, randomInteger(1, word.length - 1));
    if (words.includes(prefix)) continue;
    const result = evalTrie(root, prefix);
    if (!result.success && !result.early) return prefix;
  }
  return falseNoPathPattern(root, words);
}

function trueDottedPattern(root, words, maxDots) {
  if (maxDots <= 0) return words[randomInteger(0, words.length - 1)];
  const word = words[randomInteger(0, words.length - 1)];
  const positions = shuffle(Array.from({ length: word.length }, (_, index) => index)).slice(0, randomInteger(1, Math.min(maxDots, word.length)));
  const chars = [...word];
  positions.forEach((index) => {
    chars[index] = ".";
  });
  return chars.join("");
}

function makeSearchPatterns(words, queryCount, maxDots) {
  const root = buildTrieNodes(words);
  const patterns = [];
  const used = new Set();

  function addTrue(candidate) {
    if (used.has(candidate)) return false;
    if (!evalTrie(root, candidate).success) return false;
    used.add(candidate);
    patterns.push(candidate);
    return true;
  }

  function addFalse(candidate) {
    if (used.has(candidate)) return false;
    if (evalTrie(root, candidate).success) return false;
    used.add(candidate);
    patterns.push(candidate);
    return true;
  }

  const curated = [];
  if (queryCount >= 3) {
    curated.push(maxDots > 0 ? { type: "trueDotted" } : { type: "trueLiteral" });
    curated.push({ type: "falseNoEnd" });
    curated.push({ type: "falseNoPath" });
  } else if (queryCount === 2) {
    curated.push(maxDots > 0 ? { type: "trueDotted" } : { type: "trueLiteral" });
    curated.push({ type: "falseNoEnd" });
  } else {
    const firstTrue = Math.random() < (maxDots > 0 ? 0.6 : 0.5);
    curated.push(
      firstTrue
        ? maxDots > 0
          ? { type: "trueDotted" }
          : { type: "trueLiteral" }
        : Math.random() < 0.5
          ? { type: "falseNoEnd" }
          : { type: "falseNoPath" },
    );
  }

  while (curated.length < queryCount) {
    const trueChance = maxDots > 0 ? 0.55 : 0.5;
    curated.push(
      Math.random() < trueChance
        ? maxDots > 0 && Math.random() < 0.5
          ? { type: "trueDotted" }
          : { type: "trueLiteral" }
        : Math.random() < 0.5
          ? { type: "falseNoEnd" }
          : { type: "falseNoPath" },
    );
  }

  for (const kind of curated) {
    let placed = false;
    for (let attempt = 0; attempt < 120 && !placed; attempt += 1) {
      let candidate;
      if (kind.type === "trueDotted") candidate = trueDottedPattern(root, words, maxDots);
      else if (kind.type === "trueLiteral") candidate = words[randomInteger(0, words.length - 1)];
      else if (kind.type === "falseNoEnd") candidate = falseNoEndPattern(root, words);
      else candidate = falseNoPathPattern(root, words);
      placed = kind.type.startsWith("true") ? addTrue(candidate) : addFalse(candidate);
    }
    if (!placed) {
      for (let attempt = 0; attempt < 120 && !placed; attempt += 1) {
        const candidate = Math.random() < 0.5
          ? words[randomInteger(0, words.length - 1)]
          : falseNoPathPattern(root, words);
        placed = kind.type.startsWith("true") ? addTrue(candidate) : addFalse(candidate);
      }
    }
  }

  while (patterns.length < queryCount) {
    const wantTrue = Math.random() < 0.55;
    let placed = false;
    for (let attempt = 0; attempt < 120 && !placed; attempt += 1) {
      const candidate = wantTrue
        ? maxDots > 0 && Math.random() < 0.5
          ? trueDottedPattern(root, words, maxDots)
          : words[randomInteger(0, words.length - 1)]
        : Math.random() < 0.5
          ? falseNoEndPattern(root, words)
          : falseNoPathPattern(root, words);
      placed = wantTrue ? addTrue(candidate) : addFalse(candidate);
    }
    if (!placed) break;
  }

  return patterns.slice(0, queryCount);
}

function describeOperation(op) {
  if (op.type === "insert") return t(`addWord "${op.word}"`, `addWord "${op.word}"`);
  return t(`searchWord "${op.word}"`, `searchWord "${op.word}"`);
}

function reasonText(reason) {
  if (reason === "no-path") return t("frontier ว่าง (ขาดตัวอักษร)", "frontier empty (missing char)");
  if (reason === "no-end") return t("ถึงปลายแต่ไม่มี isEnd", "reached the end, no isEnd");
  return "";
}

function pathString(node) {
  if (node.isRoot) return "root";
  const chars = [];
  let current = node;
  while (current && !current.isRoot) {
    chars.unshift(current.char);
    current = current.parent;
  }
  return chars.join("");
}

function collectAncestors(node, target) {
  let current = node;
  while (current) {
    target.add(current.id);
    current = current.parent;
  }
}

function patternElement(pattern) {
  const span = element("span", "trie-query-word trie-query-pattern");
  for (const char of pattern) {
    span.append(element("span", char === "." ? "trie-query-char is-dot" : "trie-query-char", char));
  }
  return span;
}

function labelledSelect(labelText, options, value) {
  const label = element("label", "module-field", labelText);
  const select = document.createElement("select");
  select.className = "module-select";
  for (const [optionValue, optionText] of options) {
    const option = document.createElement("option");
    option.value = optionValue;
    option.textContent = optionText;
    select.append(option);
  }
  select.value = value;
  label.append(select);
  return { label, input: select };
}

export function mount(container) {
  const shell = createGameShell(container, {
    title: t("พจนานุกรมแบบ wildcard", "Design Add and Search Words Data Structure"),
    description: t(
      "เพิ่มคำลงใน trie แล้วค้นหาได้ทั้งตัวอักษรปกติและ . ซึ่งแทนหนึ่งตัวอักษรใดก็ได้ ดูทีละขั้นและเห็นเซตโ่นที่เป็นไปได้",
      "Add words to a trie, then search with literals and . as a single-letter wildcard. Follow one step at a time and watch the frontier of possible nodes.",
    ),
  });

  let wordCount = 4;
  let queryCount = 3;
  let maxDots = 2;
  let speed = 700;
  let scenario = { words: [], queries: [] };
  let operations = [];
  let results = [];
  let opIndex = 0;
  let charIndex = 0;
  let phase = "running";
  let path = [];
  let completedPath = [];
  let currentNode = null;
  let createdNodes = new Set();
  let displayPhantom = null;
  let frontier = [];
  let displayFrontier = [];
  let searchPos = 0;
  let lastResult = null;
  let lastStepText = "";
  let stepCount = 0;
  let totalSteps = 0;
  let wordSet = new Set();
  let realNodeCount = 0;
  let nodeSequence = 0;
  let root = null;
  let autoTimer = null;
  let log = [];

  const trieView = element("div", "trie-view");
  const edgesSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  edgesSvg.setAttribute("class", "trie-edges");
  edgesSvg.setAttribute("aria-hidden", "true");
  trieView.append(edgesSvg);

  const topCard = element("section", "trie-top-card");
  const topRow = element("div", "trie-top-row");
  const opCopy = element("div", "trie-operation");
  const kicker = element("p", "trie-kicker", "");
  const opTitle = element("p", "trie-op-title", "");
  const progress = element("div", "trie-progress");
  const pathRow = element("div", "trie-path-row");
  const pathLabel = element("span", "trie-path-label", t("เส้นทาง", "Path"));
  const pathChips = element("div", "trie-path-chips");
  const message = element("p", "trie-message", "");
  const stats = element("div", "trie-stats", "");

  opCopy.append(kicker, opTitle, progress);
  pathRow.append(pathLabel, pathChips);
  topRow.append(opCopy, stats);
  topCard.append(topRow, pathRow, message);

  const dataCard = element("section", "trie-data-card");
  const dataHead = element("div", "trie-data-head");
  const dataTitle = element("h3", "trie-data-title", t("ชุดข้อมูล", "Dataset"));
  const dataMeta = element("span", "trie-data-meta", "");
  dataHead.append(dataTitle, dataMeta);
  const dataGrid = element("div", "trie-data-grid");
  const wordsBlock = element("div", "trie-data-block");
  const wordsLabel = element("p", "trie-data-label", t("คำใน Trie (ลำดับใส่)", "Words in trie (insert order)"));
  const wordChips = element("div", "trie-word-chips");
  wordsBlock.append(wordsLabel, wordChips);
  const queriesBlock = element("div", "trie-data-block");
  const queriesLabel = element("p", "trie-data-label", t("คำค้น ( . = ตัวอักษรใดก็ได้ )", "Searches (. = any one letter)"));
  const queryList = element("div", "trie-query-list");
  queriesBlock.append(queriesLabel, queryList);
  dataGrid.append(wordsBlock, queriesBlock);
  dataCard.append(dataHead, dataGrid);

  const frontierCard = element("section", "trie-frontier-card");
  const frontierHead = element("div", "trie-frontier-head");
  const frontierTitle = element("h3", "trie-frontier-title", t("Frontier / เซตที่เป็นไปได้", "Frontier / possible nodes"));
  const frontierMeta = element("span", "trie-frontier-meta", "");
  frontierHead.append(frontierTitle, frontierMeta);
  const frontierBody = element("div", "trie-frontier-body");
  frontierCard.append(frontierHead, frontierBody);

  const bottomCard = element("section", "trie-bottom-card");
  const resultsBlock = element("div", "trie-results");
  resultsBlock.hidden = true;
  const logWrap = element("div", "trie-log-wrap");
  const logTitle = element("p", "trie-log-title", t("ลำดับขั้นล่าสุด", "Recent steps"));
  const logList = element("ol", "trie-log");
  logList.setAttribute("aria-label", t("ลำดับขั้นล่าสุด", "Recent steps"));
  logWrap.append(logTitle, logList);
  bottomCard.append(resultsBlock, logWrap);

  shell.board.append(topCard, dataCard, frontierCard, trieView, bottomCard);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), step, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), reset, "button-outline");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newScenario, "button-outline");
  shell.actions.append(nextButton, autoButton, restartButton, randomizeButton);
  shell.main.insertBefore(shell.actions, shell.board);

  const idea = sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("เพิ่มคือสร้างเส้นทาง ค้นหาคือรักษ์เซตเส้นทางที่เป็นไปได้", "Adding builds one path; searching keeps a frontier of possible paths"),
    t(
      "addWord เดินจากรากแล้วสร้างโหนดที่ขาด searchWord ติดตามตัวอักษรทีละตัว . ขยายจากโหนดปัจจุบันไปทุก child ถ้า frontier ว่างจะ false และเมื่อเดินครบคำต้องพบอย่างน้อยหนึ่งโหนดที่เป็นจุดสิ้นสุดคำ",
      "addWord walks from the root and creates missing nodes. searchWord follows the pattern one character at a time; . expands every child of the current node. An empty frontier means false, and the full pattern must end on at least one end-node.",
    ),
  );
  const steps = element("ol", "rv-steps");
  steps.append(
    element("li", "", t("เพิ่มคำ: สร้างหรือใช้โหนดที่มีอยู่สำหรับแต่ละตัวอักษร", "Insert: create or reuse a node for each character.")),
    element("li", "", t("ค้นหา: เก็บโหนดที่เป็นไปได้ทุกตัว (. ขายเป็นทุก child)", "Search: keep every possible node; . branches to all children.")),
    element("li", "", t("ถ้า frontier ว่าง = false ถ้าเดินครบคำต้องเจอ isEnd อย่างน้อยหนึ่งโหนด", "Empty frontier = false; after the last character, at least one node must be an end.")),
  );
  idea.append(steps);

  const legendPanel = sidePanel(
    shell.sidebar,
    t("สัญลักษณ์", "Legend"),
    t("อ่านสถานะบนต้นไม้", "Reading the tree"),
    t("สีแสดงบทบาทของโหนดในขั้นปัจจุบัน", "Colors show the role of each node in the current step."),
  );
  const legendRows = element("div", "trie-legend");
  legendRows.append(
    legendRow("trie-dot-is-current", t("โหนด frontier / กำลังอยู่", "frontier / current node")),
    legendRow("trie-dot-is-new", t("โหนดที่สร้างใหม่", "new node")),
    legendRow("trie-dot-is-end", t("สิ้นสุดคำ", "word end")),
    legendRow("trie-dot-is-missing", t("ตัวอักษรที่ขาด / ก้อนที่ตาย", "missing character / dead branch")),
    legendRow("trie-dot-is-idle", t("โหนดอื่น ๆ", "other nodes")),
  );
  legendPanel.append(legendRows);

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่า", "Settings"), t("ปรับสถานการณ์และความเร็ว", "Adjust the scenario and speed"));
  const wordField = labelledInput(t("จำนวนคำ (3–8)", "Number of words (3–8)"), {
    type: "number",
    value: String(wordCount),
    min: 3,
    max: 8,
    step: 1,
  });
  const queryField = labelledInput(t("จำนวนคำค้น (1–4)", "Number of searches (1–4)"), {
    type: "number",
    value: String(queryCount),
    min: 1,
    max: 4,
    step: 1,
  });
  const dotField = labelledInput(t("จุด . สูงสุดต่อการค้น (0–3)", "Max dots per search (0–3)"), {
    type: "number",
    value: String(maxDots),
    min: 0,
    max: 3,
    step: 1,
  });
  const speedField = labelledSelect(
    t("ความเร็วเล่นอัตโนมัติ", "Autoplay speed"),
    [
      [1200, t("ช้า", "Slow")],
      [700, t("ปกติ", "Normal")],
      [350, t("เร็ว", "Fast")],
    ],
    String(speed),
  );
  const hint = element(
    "p",
    "module-side-description setting-range",
    t("กดใช้ค่าเพื่อสุ่มคำ คำค้น และจุด . ใหม่", "Press Apply to randomize words, searches, and dots."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-primary");
  settings.append(wordField.label, queryField.label, dotField.label, speedField.label, hint, applyButton);

  speedField.input.addEventListener("change", () => {
    speed = Number(speedField.input.value);
    if (autoTimer) {
      stopAuto();
      startAuto();
    }
  });

  function displayOperation() {
    if (phase === "running") return operations[opIndex];
    return lastResult?.op ?? operations[Math.min(opIndex, operations.length - 1)];
  }

  function summaryText() {
    const trueCount = results.filter((result) => result.success).length;
    return t(
      `${wordSet.size} คำ · ${realNodeCount} โหนด (ไม่นับ root) · ${operations.length} คำสั่ง · true ${trueCount}`,
      `${wordSet.size} words · ${realNodeCount} nodes (excluding root) · ${operations.length} operations · ${trueCount} true`,
    );
  }

  function prepareOperation() {
    const op = operations[opIndex];
    path = [root];
    currentNode = root;
    createdNodes = new Set();
    displayPhantom = null;
    if (op.type === "insert") {
      frontier = [];
      searchPos = 0;
      displayFrontier = [];
    } else {
      frontier = [root];
      searchPos = 0;
      displayFrontier = [root];
    }
  }

  function recordStep() {
    stepCount += 1;
    log.unshift({ n: stepCount, text: lastStepText });
    if (log.length > 6) log.pop();
    setStatus(shell, lastStepText);
  }

  function stepInsert(op) {
    const char = op.word[charIndex];
    const isLast = charIndex === op.word.length - 1;
    const parent = currentNode;
    let child = parent.children.get(char);
    let created = false;
    if (!child) {
      child = { id: nodeSequence, char, parent, children: new Map(), isEnd: false, depth: parent.depth + 1 };
      nodeSequence += 1;
      realNodeCount += 1;
      parent.children.set(char, child);
      created = true;
      createdNodes.add(child.id);
    }
    path = [...path, child];
    currentNode = child;
    charIndex += 1;

    if (isLast) {
      child.isEnd = true;
      wordSet.add(op.word);
      lastStepText = created
        ? t(`addWord "${op.word}": สร้าง '${char}' แล้วปิดคำ ✓`, `addWord "${op.word}": created '${char}' and completed the word ✓`)
        : t(`addWord "${op.word}": มีในต้นไม้อยู่แล้ว ปิดคำ ✓`, `addWord "${op.word}": already present, completed the word ✓`);
    } else {
      lastStepText = created
        ? t(`addWord "${op.word}": อ่าน '${char}' แล้วสร้างโหนดใหม่`, `addWord "${op.word}": read '${char}' and created a new node`)
        : t(`addWord "${op.word}": อ่าน '${char}' ซึ่งมีอยู่แล้ว`, `addWord "${op.word}": read '${char}', node already exists`);
    }
    recordStep();
    if (isLast) completeOperation(true, null);
    render();
  }

  function stepSearch(op) {
    displayPhantom = null;
    const char = op.word[searchPos];
    const next = [];
    let deadCount = 0;
    let missingNode = null;
    let missingChar = null;

    for (const node of frontier) {
      if (char === ".") {
        for (const child of node.children.values()) next.push(child);
      } else {
        const child = node.children.get(char);
        if (child) next.push(child);
        else {
          deadCount += 1;
          if (!missingNode) {
            missingNode = node;
            missingChar = char;
          }
        }
      }
    }

    const seen = new Set();
    const unique = next.filter((node) => !seen.has(node.id) && seen.add(node.id));
    searchPos += 1;

    if (unique.length === 0) {
      displayFrontier = frontier;
      if (missingNode) {
        displayPhantom = {
          id: nodeSequence,
          char: missingChar,
          parent: missingNode,
          children: new Map(),
          isEnd: false,
          depth: missingNode.depth + 1,
          missing: true,
        };
        nodeSequence += 1;
      }
      frontier = [];
      lastStepText = t(
        `${describeOperation(op)}: '${char}' ไม่มีใน ${deadCount} ก้อน → frontier ว่าง → false`,
        `${describeOperation(op)}: '${char}' missing in ${deadCount} branch(es) → frontier empty → false`,
      );
      recordStep();
      completeOperation(false, "no-path");
      render();
      return;
    }

    if (searchPos === op.word.length) {
      const success = unique.some((node) => node.isEnd);
      frontier = unique;
      displayFrontier = unique;
      lastStepText = success
        ? t(`${describeOperation(op)}: ปลายสุดมี isEnd → true`, `${describeOperation(op)}: final frontier has isEnd → true`)
        : t(`${describeOperation(op)}: ปลายสุดไม่มี isEnd → false`, `${describeOperation(op)}: final frontier has no isEnd → false`);
      recordStep();
      completeOperation(success, success ? null : "no-end");
      render();
      return;
    }

    frontier = unique;
    displayFrontier = unique;
    if (deadCount > 0) {
      displayPhantom = {
        id: nodeSequence,
        char: missingChar,
        parent: missingNode,
        children: new Map(),
        isEnd: false,
        depth: missingNode.depth + 1,
        missing: true,
      };
      nodeSequence += 1;
      lastStepText = t(
        `${describeOperation(op)}: '${char}' → ${unique.length} โหนด, ${deadCount} ก้อนขาด '${char}'`,
        `${describeOperation(op)}: '${char}' → ${unique.length} node(s), ${deadCount} branch(es) missing '${char}'`,
      );
    } else {
      lastStepText = char === "."
        ? t(`${describeOperation(op)}: '.' ขายเป็น ${unique.length} โหนด`, `${describeOperation(op)}: '.' expands to ${unique.length} node(s)`)
        : t(`${describeOperation(op)}: '${char}' → ${unique.length} โหนด`, `${describeOperation(op)}: '${char}' → ${unique.length} node(s)`);
    }
    recordStep();
    render();
  }

  function completeOperation(success, falseReason) {
    const op = operations[opIndex];
    const missingChar = falseReason === "no-path" ? displayPhantom?.char ?? null : null;
    lastResult = { op, success, falseReason, missingChar };
    if (op.type === "insert") {
      completedPath = [...path];
      createdNodes = new Set();
      displayPhantom = null;
    }
    results.push({ op, success, falseReason, missingChar });
    if (opIndex === operations.length - 1) {
      phase = "done";
      const summary = summaryText();
      setStatus(shell, t(`เสร็จสิ้น · ${summary}`, `Finished · ${summary}`), "success");
      showFeedback(shell, "success", summary);
    } else {
      phase = "awaiting";
      opIndex += 1;
      charIndex = 0;
      prepareOperation();
      const reason = falseReason ? ` · ${reasonText(falseReason)}` : "";
      setStatus(
        shell,
        t(
          `เสร็จสิ้น ${describeOperation(op)} = ${success ? "true" : "false"}${reason} · กดถัดไปสำหรับ "${operations[opIndex].word}"`,
          `Finished ${describeOperation(op)} = ${success ? "true" : "false"}${reason} · Press Next for "${operations[opIndex].word}"`,
        ),
        success ? "success" : "info",
      );
    }
  }

  function step() {
    if (phase === "done") return;
    if (phase === "awaiting") {
      phase = "running";
      prepareOperation();
    }
    if (opIndex >= operations.length) {
      phase = "done";
      render();
      return;
    }
    const op = operations[opIndex];
    if (op.type === "insert") stepInsert(op);
    else stepSearch(op);
  }

  function renderTop() {
    const done = phase === "done";
    const current = operations[Math.min(opIndex, operations.length - 1)];
    const displayOp = displayOperation();
    const runningSearch = phase === "running" && current.type === "search";
    const searchDisplay = displayOp.type === "search";

    kicker.textContent = done
      ? t(`เสร็จสิ้น · ${operations.length}/${operations.length} คำสั่ง`, `Done · ${operations.length}/${operations.length} operations`)
      : phase === "awaiting"
        ? t(`กำลังเตรียมคำสั่ง ${opIndex + 1}/${operations.length}`, `Next operation ${opIndex + 1}/${operations.length}`)
        : runningSearch
          ? t(`คำสั่ง ${opIndex + 1}/${operations.length} · ตัวอักษร ${searchPos + 1}/${current.word.length} · frontier ${frontier.length}`, `Operation ${opIndex + 1}/${operations.length} · char ${searchPos + 1}/${current.word.length} · frontier ${frontier.length}`)
          : t(`คำสั่ง ${opIndex + 1}/${operations.length} · ตัวอักษร ${charIndex + 1}/${current.word.length}`, `Operation ${opIndex + 1}/${operations.length} · char ${charIndex + 1}/${current.word.length}`);

    opTitle.textContent = done
      ? t("ทุกคำสั่งเสร็จสิ้น", "All operations complete")
      : phase === "awaiting"
        ? `${describeOperation(current)} · ${t("รอผลลัพธ์", "awaiting result")}`
        : describeOperation(current);

    progress.replaceChildren();
    if (done) {
      progress.append(element("span", "trie-char is-done", "✓"));
    } else {
      const progressOp = phase === "awaiting" ? operations[opIndex] : current;
      [...progressOp.word].forEach((char, index) => {
        const chip = element("span", "trie-char", char);
        if (progressOp.type === "search") chip.classList.add("is-wildcard");
        if (phase === "running") {
          if (progressOp.type === "insert") {
            if (index < charIndex) chip.classList.add("is-done");
            else if (index === charIndex) chip.classList.add("is-current");
          } else if (index < searchPos) chip.classList.add("is-done");
          else if (index === searchPos) chip.classList.add("is-current");
        }
        progress.append(chip);
      });
    }

    if (searchDisplay) {
      const nodes = phase === "running" ? frontier : displayFrontier;
      pathLabel.textContent = t("Frontier / เซตที่เป็นไปได้", "Frontier / possible nodes");
      pathChips.replaceChildren(
        element("span", "trie-path-chip", `${nodes.length} ${t("โหนด", "nodes")}`),
        element("span", "trie-path-arrow", "→"),
        element("span", "trie-path-chip", t(`เหลือ "${displayOp.word.slice(searchPos)}"`, `remaining "${displayOp.word.slice(searchPos)}"`)),
      );
    } else {
      pathLabel.textContent = t("เส้นทาง / Path", "Path");
      const shownPath = done || phase === "awaiting" ? completedPath : path;
      pathChips.replaceChildren(element("span", "trie-path-chip is-root", "root"));
      shownPath.slice(1).forEach((node) => {
        pathChips.append(element("span", "trie-path-arrow", "→"));
        const chip = element("span", "trie-path-chip", node.char);
        if (node.missing) chip.classList.add("is-missing");
        else if (node.isEnd) chip.classList.add("is-end");
        if (phase === "running" && node === currentNode) chip.classList.add("is-current");
        pathChips.append(chip);
      });
    }

    if (done) {
      message.textContent = t(`เสร็จสิ้นทุกคำสั่ง · ${summaryText()}`, `Finished all operations · ${summaryText()}`);
      message.dataset.kind = "success";
    } else if (phase === "awaiting" && lastResult) {
      const reason = lastResult.falseReason ? ` · ${reasonText(lastResult.falseReason)}` : "";
      message.textContent = t(
        `เสร็จสิ้น ${describeOperation(lastResult.op)} = ${lastResult.success ? "true" : "false"}${reason} · กดถัดไปสำหรับ "${operations[opIndex].word}"`,
        `Finished ${describeOperation(lastResult.op)} = ${lastResult.success ? "true" : "false"}${reason} · Press Next for "${operations[opIndex].word}"`,
      );
      message.dataset.kind = lastResult.success ? "success" : "error";
    } else {
      message.textContent = lastStepText || t("กดถัดไปเพื่อเริ่ม", "Press Next to begin.");
      delete message.dataset.kind;
    }

    const chips = [
      statChip(t("โหนด", "nodes"), String(realNodeCount)),
      statChip(t("คำ", "words"), String(wordSet.size)),
      statChip(t("ขั้น", "steps"), `${stepCount}/${totalSteps}`),
      statChip(t("คำสั่ง", "ops"), `${results.length}/${operations.length}`),
    ];
    if (runningSearch) chips.push(statChip(t("frontier", "frontier"), String(frontier.length)));
    stats.replaceChildren(...chips);
  }

  function renderFrontierCard() {
    const active = displayOperation();
    const isSearch = active.type === "search";
    const nodes = isSearch ? displayFrontier : [];
    const suffix = isSearch ? active.word.slice(phase === "running" ? searchPos : active.word.length) : "";

    if (isSearch) {
      if (phase === "running") {
        frontierMeta.textContent = t(`${nodes.length} โหนด · เหลือ "${suffix}"`, `${nodes.length} nodes · remaining "${suffix}"`);
      } else if (lastResult) {
        const missingChar = lastResult.missingChar ?? displayPhantom?.char ?? "?";
        const reason = lastResult.falseReason === "no-path"
          ? t(`frontier ว่าง (ขาด '${missingChar}')`, `frontier empty (missing '${missingChar}')`)
          : reasonText(lastResult.falseReason);
        frontierMeta.textContent = t(
          `ผลลัพธ์ ${lastResult.success ? "true" : "false"} · ${reason}`,
          `result ${lastResult.success ? "true" : "false"} · ${reason}`,
        );
      } else {
        frontierMeta.textContent = "";
      }
    } else {
      frontierMeta.textContent = t("โหมดใส่คำ: เดินเส้นทางเดียว", "Insert mode: follow one path");
    }

    frontierBody.replaceChildren();
    if (!isSearch) {
      frontierBody.append(
        element(
          "p",
          "trie-frontier-note",
          t("กำลังใส่คำ — frontier ว่างเพราะยังเดินเส้นทางเดียว (ดู Path ด้านบน)", "Inserting a word — there is no frontier because the trie follows one path (see Path above)."),
        ),
      );
      return;
    }
    if (nodes.length === 0) {
      frontierBody.append(element("p", "trie-frontier-empty", t("frontier ว่าง → ไม่มีเส้นทางที่ตรง (false)", "frontier empty → no matching path (false)")));
      return;
    }
    const list = element("div", "trie-frontier-list");
    nodes.forEach((node) => {
      const chip = element("span", "trie-frontier-node", node.isRoot ? "root" : pathString(node));
      if (node.isEnd) chip.classList.add("is-end");
      list.append(chip);
    });
    frontierBody.append(list);
    if (phase !== "running" && lastResult) {
      frontierBody.append(
        element(
          "p",
          `trie-frontier-result ${lastResult.success ? "is-true" : "is-false"}`,
          lastResult.success ? t("ผลลัพธ์ true", "result true") : t("ผลลัพธ์ false", "result false"),
        ),
      );
    }
  }

  function renderData() {
    wordChips.replaceChildren(
      ...operations
        .map((op, index) => ({ op, index }))
        .filter(({ op }) => op.type === "insert")
        .map(({ op, index }) => {
          const chip = element("span", "trie-word-chip", op.word);
          if (results.some((result) => result.op === op)) chip.classList.add("is-done");
          if ((phase === "running" || phase === "awaiting") && index === opIndex) chip.classList.add("is-current");
          return chip;
        }),
    );

    queryList.replaceChildren(
      ...operations
        .map((op, index) => ({ op, index }))
        .filter(({ op }) => op.type === "search")
        .map(({ op, index }) => {
          const result = results.find((item) => item.op === op);
          const row = element("div", "trie-query-row");
          const badge = element("span", "trie-query-badge", "searchWord");
          const word = patternElement(op.word);
          const status = element("span", "trie-query-status");
          if (result) {
            status.textContent = result.success ? "✓" : "✗";
            status.classList.add(result.success ? "is-true" : "is-false");
            row.classList.add("is-done");
          } else if ((phase === "running" || phase === "awaiting") && index === opIndex) {
            status.classList.add("is-pending");
            row.classList.add("is-current");
          }
          row.append(badge, word, status);
          return row;
        }),
    );

    dataMeta.textContent = t(
      `${scenario.words.length} คำ · ${scenario.queries.length} คำค้น · ${operations.length} คำสั่ง`,
      `${scenario.words.length} words · ${scenario.queries.length} searches · ${operations.length} operations`,
    );
  }

  function renderResults() {
    if (phase !== "done") {
      resultsBlock.hidden = true;
      resultsBlock.replaceChildren();
      return;
    }
    resultsBlock.hidden = false;
    resultsBlock.replaceChildren(
      element("p", "trie-results-title", t("ผลลัพธ์ทั้งหมด", "All results")),
      ...results.map((result) => {
        const row = element("div", `trie-result${result.success ? " is-true" : " is-false"}`);
        const label = element("span", "", `${describeOperation(result.op)} = ${result.success ? "true" : "false"}`);
        let note = "";
        if (result.op.type === "insert") note = t("เพิ่มคำแล้ว", "word added");
        else if (result.success) note = t("พบที่จุดสิ้นสุดคำ", "found at an end node");
        else if (result.falseReason === "no-path") note = t("frontier ว่าง (ขาดตัวอักษร)", "frontier empty (missing char)");
        else note = t("ถึงปลายแต่ไม่มี isEnd", "reached the end, no isEnd");
        row.append(label, element("strong", "", note));
        return row;
      }),
    );
  }

  function renderLog() {
    logList.replaceChildren(...log.map((entry) => element("li", "", `${entry.n}. ${entry.text}`)));
  }

  function renderControls() {
    nextButton.disabled = phase === "done";
    nextButton.textContent = phase === "done" ? t("ครบแล้ว", "Done") : t("ขั้นถัดไป", "Next step");
    autoButton.disabled = phase === "done";
    autoButton.classList.toggle("is-active", Boolean(autoTimer));
    autoButton.textContent = autoTimer ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    renderTop();
    renderFrontierCard();
    renderData();
    renderTrie();
    renderLog();
    renderResults();
    renderControls();
  }

  function buildLayout() {
    const all = [];
    let leaf = 0;
    const childrenOf = (node) => {
      const kids = [...node.children.values()];
      return displayPhantom && node === displayPhantom.parent ? [...kids, displayPhantom] : kids;
    };
    function walk(node) {
      const kids = childrenOf(node);
      if (kids.length === 0) {
        node.leaf = leaf;
        node.leafCount = 1;
        leaf += 1;
      } else {
        kids.forEach(walk);
        node.leafCount = kids.reduce((sum, kid) => sum + kid.leafCount, 0);
      }
      all.push(node);
    }
    walk(root);
    const assign = (node) => {
      const kids = childrenOf(node);
      if (kids.length === 0) {
        node.x = node.leaf + 0.5;
      } else {
        kids.forEach(assign);
        node.x = (kids[0].x + kids[kids.length - 1].x) / 2;
      }
    };
    assign(root);
    return { all, byId: new Map(all.map((node) => [node.id, node])), totalLeaves: leaf };
  }

  function renderTrie() {
    const layout = buildLayout();
    const width = Math.max(280, trieView.clientWidth - 4);
    const spacing = width / Math.max(1, layout.totalLeaves);
    const nodeSize = Math.max(22, Math.min(44, spacing * 0.72));
    const rowHeight = nodeSize + 24;
    const top = 12;
    const maxDepth = layout.all.reduce((max, node) => Math.max(max, node.depth), 0);
    const viewHeight = top + (maxDepth + 1) * rowHeight + 10;
    trieView.style.height = `${viewHeight}px`;

    layout.all.forEach((node) => {
      node.px = node.x * spacing;
      node.py = top + node.depth * rowHeight;
    });

    edgesSvg.setAttribute("viewBox", `0 0 ${width} ${viewHeight}`);
    edgesSvg.setAttribute("width", String(width));
    edgesSvg.setAttribute("height", String(viewHeight));
    edgesSvg.style.width = `${width}px`;
    edgesSvg.style.height = `${viewHeight}px`;
    edgesSvg.replaceChildren();

    const searchDisplay = displayOperation().type === "search";
    const shownIds = new Set();
    if (searchDisplay) {
      displayFrontier.forEach((node) => collectAncestors(node, shownIds));
      if (displayPhantom) collectAncestors(displayPhantom, shownIds);
    } else {
      (phase === "running" ? path : completedPath).forEach((node) => shownIds.add(node.id));
    }

    for (const node of layout.all) {
      if (!node.parent) continue;
      const parent = layout.byId.get(node.parent.id);
      if (!parent) continue;
      const startY = parent.isRoot ? parent.py + nodeSize / 2 : parent.py + nodeSize;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      const classes = ["trie-edge"];
      if (node.missing) classes.push("is-missing-edge");
      else if (shownIds.has(node.id) && shownIds.has(node.parent.id)) classes.push("is-path-edge");
      line.setAttribute("class", classes.join(" "));
      line.setAttribute("x1", String(parent.px));
      line.setAttribute("y1", String(startY));
      line.setAttribute("x2", String(node.px));
      line.setAttribute("y2", String(node.py));
      edgesSvg.append(line);
    }

    trieView.replaceChildren(edgesSvg);
    for (const node of layout.all) {
      const chip = element("div", "trie-node");
      chip.textContent = node.isRoot ? "root" : node.char;
      chip.style.left = `${node.px - (node.isRoot ? nodeSize * 1.35 : nodeSize) / 2}px`;
      chip.style.top = `${node.py + (node.isRoot ? (nodeSize - nodeSize * 0.9) / 2 : 0)}px`;
      chip.style.setProperty("--node-size", `${nodeSize}px`);
      const classes = ["trie-node"];
      if (node.isRoot) classes.push("is-root");
      if (node.isEnd) classes.push("is-end");
      if (phase === "running" && createdNodes.has(node.id)) classes.push("is-new");
      if (searchDisplay) {
        if (displayFrontier.some((frontierNode) => frontierNode.id === node.id)) classes.push("is-current");
        else if (shownIds.has(node.id)) classes.push("is-path");
      } else {
        if (shownIds.has(node.id)) classes.push(phase === "running" ? "is-path" : "is-completed");
        if (phase === "running" && node === currentNode && !node.isRoot) classes.push("is-current");
      }
      if (node.missing) classes.push("is-missing");
      chip.className = classes.join(" ");
      chip.setAttribute("role", "img");
      chip.setAttribute(
        "aria-label",
        node.missing
          ? t(`ตัวอักษร '${node.char}' ที่ไม่มี`, `missing character '${node.char}'`)
          : node.isRoot
            ? t("ราก", "root")
            : t(`โหนด '${node.char}'`, `node '${node.char}'`),
      );
      trieView.append(chip);
    }
  }

  function statChip(label, value) {
    const chip = element("span", "stat-chip");
    chip.append(element("strong", "", String(value)), element("span", "", label));
    return chip;
  }

  function legendRow(dotClass, text) {
    const row = element("div", "trie-legend-row");
    row.append(element("i", `trie-dot ${dotClass}`), element("span", "", text));
    return row;
  }

  function reset() {
    stopAuto();
    nodeSequence = 1;
    realNodeCount = 0;
    wordSet = new Set();
    root = makeRoot();
    currentNode = root;
    opIndex = 0;
    charIndex = 0;
    phase = "running";
    path = [root];
    completedPath = [];
    createdNodes = new Set();
    displayPhantom = null;
    frontier = [];
    displayFrontier = [];
    searchPos = 0;
    lastResult = null;
    lastStepText = t("กดถัดไปเพื่อเริ่มใส่คำแรก", "Press Next to insert the first word.");
    stepCount = 0;
    results = [];
    log = [];
    setStatus(shell, lastStepText);
    render();
  }

  function newScenario() {
    const words = sampleWords(wordCount);
    scenario = { words, queries: makeSearchPatterns(words, queryCount, maxDots) };
    operations = [
      ...shuffle(words).map((word) => ({ type: "insert", word })),
      ...scenario.queries.map((word) => ({ type: "search", word })),
    ];
    const finalRoot = buildTrieNodes(words);
    totalSteps = operations.reduce(
      (sum, operation) => sum + (operation.type === "insert" ? operation.word.length : evalTrie(finalRoot, operation.word).steps),
      0,
    );
    reset();
    setStatus(
      shell,
      t(`สุ่มสถานการณ์ใหม่: ${words.length} คำ · ${scenario.queries.length} คำค้น`, `New scenario: ${words.length} words · ${scenario.queries.length} searches`),
      "info",
    );
  }

  function applySettings() {
    const nextWords = Number(wordField.input.value);
    const nextQueries = Number(queryField.input.value);
    const nextDots = Number(dotField.input.value);
    const validWords = Number.isInteger(nextWords) && nextWords >= 3 && nextWords <= 8;
    const validQueries = Number.isInteger(nextQueries) && nextQueries >= 1 && nextQueries <= 4;
    const validDots = Number.isInteger(nextDots) && nextDots >= 0 && nextDots <= 3;
    wordField.input.setCustomValidity(validWords ? "" : t("ใส่จำนวนคำ 3–8", "Enter 3–8 words."));
    queryField.input.setCustomValidity(validQueries ? "" : t("ใส่จำนวนคำค้น 1–4", "Enter 1–4 searches."));
    dotField.input.setCustomValidity(validDots ? "" : t("ใส่จำนวนจุด 0–3", "Enter 0–3 dots."));
    if (!wordField.input.reportValidity() || !queryField.input.reportValidity() || !dotField.input.reportValidity()) return;
    wordCount = nextWords;
    queryCount = nextQueries;
    maxDots = nextDots;
    speed = Number(speedField.input.value);
    newScenario();
  }

  function startAuto() {
    if (phase === "done") return;
    stopAuto();
    autoTimer = setInterval(() => {
      if (phase === "done") {
        stopAuto();
        return;
      }
      step();
    }, speed);
    renderControls();
  }

  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    renderControls();
  }

  function toggleAuto() {
    if (autoTimer) stopAuto();
    else startAuto();
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  });

  newScenario();
}