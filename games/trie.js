import {
  actionButton,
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

function isPrefixOfAny(prefix, words) {
  return words.some((word) => word.startsWith(prefix));
}

function falseSearch(words) {
  const outside = WORD_POOL.filter((word) => !words.includes(word));
  if (outside.length > 0) return outside[randomInteger(0, outside.length - 1)];
  const base = words[randomInteger(0, words.length - 1)];
  return `${base.slice(0, -1)}${String.fromCharCode(97 + randomInteger(0, 25))}`;
}

function truePrefix(words) {
  const word = words[randomInteger(0, words.length - 1)];
  if (word.length === 1) return word;
  return word.slice(0, randomInteger(1, word.length - 1));
}

function falsePrefix(words) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const length = randomInteger(1, 3);
    let candidate = "";
    for (let index = 0; index < length; index += 1) {
      candidate += String.fromCharCode(97 + randomInteger(0, 25));
    }
    if (!isPrefixOfAny(candidate, words)) return candidate;
  }
  return "z";
}

function makeQueries(words, queryLimit) {
  const queries = [];
  for (let index = 0; index < queryLimit; index += 1) {
    const useSearch = queryLimit === 1 ? Math.random() < 0.5 : index % 2 === 0;
    const word = useSearch
      ? (Math.random() < 0.5 ? words[randomInteger(0, words.length - 1)] : falseSearch(words))
      : (Math.random() < 0.5 ? truePrefix(words) : falsePrefix(words));
    queries.push({ type: useSearch ? "search" : "startsWith", word });
  }
  return queries;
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

function legendRow(dotClass, text) {
  const row = element("div", "trie-legend-row");
  row.append(element("i", `trie-dot ${dotClass}`), element("span", "", text));
  return row;
}

export function mount(container) {
  const shell = createGameShell(container, {
    title: t("ต้นไม้คำ (Trie)", "Implement Trie (Prefix Tree)"),
    description: t(
      "ใส่คำทีละตัวอักษร แล้วค้นหาแบบตรงคำหรือคำนำหน้า ดูทีละขั้น",
      "Insert words character by character, then search exact words and prefixes, one step at a time.",
    ),
  });

  let wordCount = 4;
  let queryCount = 2;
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

  const bottomCard = element("section", "trie-bottom-card");
  const resultsBlock = element("div", "trie-results");
  resultsBlock.hidden = true;
  const logWrap = element("div", "trie-log-wrap");
  const logTitle = element("p", "trie-log-title", t("ลำดับขั้นล่าสุด", "Recent steps"));
  const logList = element("ol", "trie-log");
  logList.setAttribute("aria-label", t("ลำดับขั้นล่าสุด", "Recent steps"));
  logWrap.append(logTitle, logList);
  bottomCard.append(resultsBlock, logWrap);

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
  const queriesLabel = element("p", "trie-data-label", t("คำค้น", "Queries"));
  const queryList = element("div", "trie-query-list");
  queriesBlock.append(queriesLabel, queryList);
  dataGrid.append(wordsBlock, queriesBlock);
  dataCard.append(dataHead, dataGrid);

  shell.board.append(topCard, dataCard, trieView, bottomCard);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), step, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), reset, "button-outline");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newScenario, "button-outline");
  shell.actions.append(nextButton, autoButton, restartButton, randomizeButton);
  shell.main.insertBefore(shell.actions, shell.board);

  const idea = sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("Trie เก็บคำทีละตัวอักษร", "A trie stores words character by character"),
    t(
      "แต่ละโหนดแทนหนึ่งตัวอักษร โหนดสิ้นสุดคำแสดงว่ามีคำเต็มอยู่ในต้นไม้ search ต้องไปถึงปลายคำและตรวจสอบ isEnd ส่วน startsWith ต้องมีเส้นทางคำนำหน้าเท่านั้น",
      "Each node represents one character. An end-node marks a complete word. Search must reach the end and check isEnd; startsWith only needs the prefix path.",
    ),
  );
  const steps = element("ol", "rv-steps");
  steps.append(
    element("li", "", t("ใส่คำ: เริ่มที่ราก แล้วหา/สร้างโหนดสำหรับแต่ละตัวอักษร", "Insert: start at the root and find or create a node for each character.")),
    element("li", "", t("search: เดินจนครบคำ ถ้าไม่พบตัวอักษรเป็น false ถ้าถึงปลายต้องเช็ก isEnd", "Search: follow the word; a missing character is false, and the final node must be an end-node.")),
    element("li", "", t("startsWith: เดินจนครบคำนำหน้า ไม่ต้องเช็กว่าเป็นคำเต็ม", "startsWith: follow the prefix; it does not need to be a complete word.")),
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
    legendRow("trie-dot-is-current", t("โหนดที่กำลังอยู่", "current node")),
    legendRow("trie-dot-is-new", t("โหนดที่สร้างใหม่", "new node")),
    legendRow("trie-dot-is-end", t("สิ้นสุดคำ", "word end")),
    legendRow("trie-dot-is-missing", t("ตัวอักษรที่ขาด", "missing character")),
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
  const queryField = labelledInput(t("จำนวนคำค้น (1–4)", "Number of queries (1–4)"), {
    type: "number",
    value: String(queryCount),
    min: 1,
    max: 4,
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
    t("กดใช้ค่าเพื่อสุ่มคำและคำค้นใหม่", "Press Apply to generate new words and queries."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(wordField.label, queryField.label, speedField.label, hint, applyButton);

  speedField.input.addEventListener("change", () => {
    speed = Number(speedField.input.value);
    if (autoTimer) {
      stopAuto();
      startAuto();
    }
  });

  function describeOperation(op) {
    if (op.type === "insert") return t(`insert "${op.word}"`, `insert "${op.word}"`);
    if (op.type === "search") return t(`search "${op.word}"`, `search "${op.word}"`);
    return t(`startsWith "${op.word}"`, `startsWith "${op.word}"`);
  }

  function summaryText() {
    return t(
      `มี ${wordSet.size} คำ · ${realNodeCount} โหนด (ไม่นับ root) · ${operations.length} คำสั่ง`,
      `${wordSet.size} words · ${realNodeCount} nodes (excluding root) · ${operations.length} operations`,
    );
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

    const shown = phase === "running" ? path : completedPath;
    const shownIds = new Set(shown.map((node) => node.id));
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
      if (shownIds.has(node.id)) classes.push("is-path");
      if (phase !== "running" && shownIds.has(node.id)) classes.push("is-completed");
      if (phase === "running" && node === currentNode && !node.isRoot) classes.push("is-current");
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

  function renderTop() {
    const done = phase === "done";
    const current = operations[Math.min(opIndex, operations.length - 1)];
    kicker.textContent = done
      ? t(`เสร็จสิ้น · ${operations.length}/${operations.length} คำสั่ง`, `Done · ${operations.length}/${operations.length} operations`)
      : phase === "awaiting"
        ? t(`กำลังเตรียมคำสั่ง ${opIndex + 1}/${operations.length}`, `Next operation ${opIndex + 1}/${operations.length}`)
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
      [...current.word].forEach((char, index) => {
        const chip = element("span", "trie-char", char);
        if (phase === "running" && index < charIndex) chip.classList.add("is-done");
        else if (phase === "running" && index === charIndex) chip.classList.add("is-current");
        progress.append(chip);
      });
    }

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

    if (done) {
      message.textContent = t(`เสร็จสิ้นทุกคำสั่ง · ${summaryText()}`, `Finished all operations · ${summaryText()}`);
      message.dataset.kind = "success";
    } else if (phase === "awaiting" && lastResult) {
      const missing = lastResult.missingChar ? t(` (ไม่พบ '${lastResult.missingChar}')`, ` (missing '${lastResult.missingChar}')`) : "";
      message.textContent = t(
        `เสร็จสิ้น ${describeOperation(lastResult.op)} = ${lastResult.success ? "true" : "false"}${missing} · กดถัดไปสำหรับ "${operations[opIndex].word}"`,
        `Finished ${describeOperation(lastResult.op)} = ${lastResult.success ? "true" : "false"}${missing} · Press Next for "${operations[opIndex].word}"`,
      );
      message.dataset.kind = lastResult.success ? "success" : "error";
    } else {
      message.textContent = lastStepText || t("กดถัดไปเพื่อเริ่ม", "Press Next to begin.");
      delete message.dataset.kind;
    }

    stats.replaceChildren(
      statChip(t("โหนด", "nodes"), String(realNodeCount)),
      statChip(t("คำ", "words"), String(wordSet.size)),
      statChip(t("ขั้น", "steps"), `${stepCount}/${totalSteps}`),
      statChip(t("คำสั่ง", "ops"), `${results.length}/${operations.length}`),
    );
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
        .filter(({ op }) => op.type !== "insert")
        .map(({ op, index }) => {
          const result = results.find((item) => item.op === op);
          const row = element("div", "trie-query-row");
          const badge = element("span", "trie-query-badge", op.type);
          const word = element("span", "trie-query-word", op.word);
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
      `${scenario.words.length} words · ${scenario.queries.length} queries · ${operations.length} operations`,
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
        const note = element(
          "strong",
          "",
          result.missingChar
            ? t(`ไม่พบ '${result.missingChar}'`, `missing '${result.missingChar}'`)
            : result.success
              ? t("สำเร็จ", "ok")
              : t("ไม่ตรง", "not matched"),
        );
        row.append(label, note);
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
    renderData();
    renderTrie();
    renderLog();
    renderResults();
    renderControls();
  }

  function completeOperation(success, missingChar = null) {
    const op = operations[opIndex];
    lastResult = { op, success, missingChar };
    completedPath = [...path];
    createdNodes = new Set();
    results.push({ op, success, missingChar });
    if (opIndex === operations.length - 1) {
      phase = "done";
      const summary = summaryText();
      setStatus(shell, t(`เสร็จสิ้น · ${summary}`, `Finished · ${summary}`), "success");
      showFeedback(shell, "success", summary);
    } else {
      phase = "awaiting";
      opIndex += 1;
      charIndex = 0;
      const missing = missingChar ? t(` (ไม่พบ '${missingChar}')`, ` (missing '${missingChar}')`) : "";
      setStatus(
        shell,
        t(
          `เสร็จสิ้น ${describeOperation(op)} = ${success ? "true" : "false"}${missing} · กดถัดไปสำหรับ "${operations[opIndex].word}"`,
          `Finished ${describeOperation(op)} = ${success ? "true" : "false"}${missing} · Press Next for "${operations[opIndex].word}"`,
        ),
        "success",
      );
    }
  }

  function step() {
    if (phase === "done") return;
    if (phase === "awaiting") {
      phase = "running";
      path = [root];
      currentNode = root;
      createdNodes = new Set();
      displayPhantom = null;
    }
    if (opIndex >= operations.length) {
      phase = "done";
      render();
      return;
    }
    const op = operations[opIndex];
    if (charIndex >= op.word.length) {
      completeOperation(true);
      return;
    }

    const char = op.word[charIndex];
    const isLast = charIndex === op.word.length - 1;

    if (op.type === "insert") {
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
          ? t(`insert "${op.word}": สร้าง '${char}' แล้วปิดคำ ✓`, `insert "${op.word}": created '${char}' and completed the word ✓`)
          : t(`insert "${op.word}": มีในต้นไม้อยู่แล้ว ปิดคำ ✓`, `insert "${op.word}": already present, completed the word ✓`);
        completeOperation(true);
      } else {
        lastStepText = created
          ? t(`insert "${op.word}": อ่าน '${char}' แล้วสร้างโหนดใหม่`, `insert "${op.word}": read '${char}' and created a new node`)
          : t(`insert "${op.word}": อ่าน '${char}' ซึ่งมีอยู่แล้ว`, `insert "${op.word}": read '${char}', node already exists`);
      }
    } else {
      const child = currentNode.children.get(char);
      if (!child) {
        const phantom = {
          id: nodeSequence,
          char,
          parent: currentNode,
          children: new Map(),
          isEnd: false,
          depth: currentNode.depth + 1,
          missing: true,
        };
        nodeSequence += 1;
        displayPhantom = phantom;
        path = [...path, phantom];
        currentNode = phantom;
        charIndex += 1;
        lastStepText = t(`${describeOperation(op)}: ไม่พบ '${char}' → false`, `${describeOperation(op)}: missing '${char}' → false`);
        completeOperation(false, char);
      } else {
        path = [...path, child];
        currentNode = child;
        charIndex += 1;
        if (isLast) {
          const success = op.type === "search" ? child.isEnd : true;
          lastStepText = success
            ? t(`${describeOperation(op)}: พบทั้งหมด → true`, `${describeOperation(op)}: found → true`)
            : t(`${describeOperation(op)}: ถึงปลายแต่ไม่ใช่คำสิ้นสุด → false`, `${describeOperation(op)}: reached the end but it is not a word → false`);
          completeOperation(success);
        } else {
          lastStepText = t(`${describeOperation(op)}: อ่าน '${char}'`, `${describeOperation(op)}: read '${char}'`);
        }
      }
    }

    stepCount += 1;
    log.unshift({ n: stepCount, text: lastStepText });
    if (log.length > 6) log.pop();
    setStatus(shell, lastStepText);
    render();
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

  function reset() {
    stopAuto();
    nodeSequence = 1;
    realNodeCount = 0;
    wordSet = new Set();
    root = { id: 0, char: "", parent: null, children: new Map(), isEnd: false, depth: 0, isRoot: true };
    currentNode = root;
    opIndex = 0;
    charIndex = 0;
    phase = "running";
    path = [root];
    completedPath = [];
    createdNodes = new Set();
    displayPhantom = null;
    lastResult = null;
    lastStepText = t("กดถัดไปเพื่อเริ่มใส่คำแรก", "Press Next to insert the first word.");
    stepCount = 0;
    results = [];
    log = [];
    setStatus(shell, lastStepText);
    render();
  }

  function buildTrie(words) {
    const trie = {};
    for (const word of words) {
      let node = trie;
      for (const char of word) {
        node[char] = node[char] || {};
        node = node[char];
      }
      node.$ = true;
    }
    return trie;
  }

  function plannedSteps(operation, trie) {
    if (operation.type === "insert") return operation.word.length;
    let node = trie;
    let count = 0;
    for (const char of operation.word) {
      count += 1;
      if (!node[char]) return count;
      node = node[char];
    }
    return count;
  }

  function newScenario() {
    const words = sampleWords(wordCount);
    scenario = { words, queries: makeQueries(words, queryCount) };
    operations = [
      ...shuffle(words).map((word) => ({ type: "insert", word })),
      ...scenario.queries,
    ];
    const finalTrie = buildTrie(words);
    totalSteps = operations.reduce((sum, operation) => sum + plannedSteps(operation, finalTrie), 0);
    reset();
    setStatus(
      shell,
      t(`สุ่มสถานการณ์ใหม่: ${words.length} คำ · ${scenario.queries.length} คำค้น`, `New scenario: ${words.length} words · ${scenario.queries.length} queries`),
      "info",
    );
  }

  function applySettings() {
    const nextWords = Number(wordField.input.value);
    const nextQueries = Number(queryField.input.value);
    const validWords = Number.isInteger(nextWords) && nextWords >= 3 && nextWords <= 8;
    const validQueries = Number.isInteger(nextQueries) && nextQueries >= 1 && nextQueries <= 4;
    wordField.input.setCustomValidity(validWords ? "" : t("ใส่จำนวนคำ 3–8", "Enter 3–8 words."));
    queryField.input.setCustomValidity(validQueries ? "" : t("ใส่จำนวนคำค้น 1–4", "Enter 1–4 queries."));
    if (!wordField.input.reportValidity() || !queryField.input.reportValidity()) return;
    wordCount = nextWords;
    queryCount = nextQueries;
    speed = Number(speedField.input.value);
    newScenario();
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  });

  newScenario();
}