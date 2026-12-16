import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import {
  MAX_CANDIDATE_NODES,
  MAX_MAIN_NODES,
  MAX_MAX_VALUE,
  MIN_CANDIDATE_NODES,
  MIN_MAIN_NODES,
  MIN_MAX_VALUE,
  generateGame,
  preorder,
} from "./subtree-of-another-tree-core.js?v=1";

const DEFAULT_MAIN_NODES = 8;
const DEFAULT_MAX_VALUE = 40;
const DEFAULT_CANDIDATE_NODES = 5;
const AUTO_DELAY_MS = 900;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ตรวจ subtree ของต้นไม้", "Subtree of Another Tree"),
    description: t(
      "เดินไปที่โหนดแต่ละโหนดในต้นไม้หลัก แล้วเทียบว่ากิ่งที่รากโหนดนั้นเหมือน candidate หรือไม่ — ดูการเทียบทีละคู่และราวที่ต่างกัน",
      "Visit every node of the main tree and test whether the subtree rooted there equals the candidate — compare one pair at a time and spot the first mismatch.",
    ),
  });

  let game = null;
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;
  let resizeTimer = 0;
  let lastGridWidth = -1;
  let answerSolved = false;
  let wasDone = false;
  let preorderIndex = new Map();

  const treesGrid = element("div", "st-trees");
  const mainTree = element("div", "tree-view btp-tree st-tree");
  mainTree.setAttribute("role", "img");
  mainTree.setAttribute("aria-label", t("ต้นไม้หลัก", "Main tree"));
  const candidateTree = element("div", "tree-view btp-tree st-tree");
  candidateTree.setAttribute("role", "img");
  candidateTree.setAttribute("aria-label", t("candidate", "Candidate"));

  const mainPane = element("div", "st-pane");
  mainPane.append(
    element("p", "section-label", t("ต้นไม้หลัก", "Main tree")),
    mainTree,
    element("p", "st-pane-note", ""),
  );
  const candidatePane = element("div", "st-pane");
  candidatePane.append(
    element("p", "section-label", t("Candidate", "Candidate")),
    candidateTree,
    element("p", "st-pane-note", ""),
  );
  treesGrid.append(mainPane, candidatePane);

  const stepCard = element("section", "btp-step-card st-step-card");
  const kicker = element("p", "btp-kicker");
  const title = element("h3", "");
  const body = element("p", "btp-body");
  const math = element("p", "btp-math");
  stepCard.append(kicker, title, body, math);

  const compareCard = element("section", "btp-panel st-compare");
  const compareLabel = element("p", "btp-panel-label", "");
  const compareMeta = element("p", "module-side-description st-compare-meta", "");
  const compareList = element("div", "st-compare-list");
  const verdict = element("p", "st-verdict", "");
  compareCard.append(compareLabel, compareMeta, compareList, verdict);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  const legendItem = (className, th, en) => {
    const item = element("span", "btp-legend-item");
    item.append(element("i", className), element("span", "", t(th, en)));
    return item;
  };
  legend.append(
    legendItem("btp-dot-current", "โหนดที่ลองอยู่", "Node being tried"),
    legendItem("btp-dot-path", "เส้นที่เทียบ", "Compared path"),
    legendItem("btp-dot-completed", "ลองแล้ว", "Already tried"),
    legendItem("btp-dot-explored", "ยังไม่ลอง", "Not tried"),
    legendItem("st-dot-answer", "คำตอบ", "Answer"),
  );

  const log = element("div", "btp-log st-log");
  log.setAttribute("aria-label", t("บันทึกขั้น", "Step log"));

  const board = element("div", "st-board");
  board.append(treesGrid, stepCard, compareCard, stats, legend, log);
  shell.board.append(board);
  shell.main.insertBefore(shell.actions, shell.board);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const randomizeButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomizeParameters,
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  randomizeButton.title = t("สร้างต้นไม้ใหม่ด้วยพารามิเตอร์สุ่ม", "Build a new tree with random parameters");
  restartButton.title = t("เริ่มใหม่บนต้นไม้เดิม", "Restart the same tree");
  shell.actions.append(nextButton, autoButton, randomizeButton, restartButton);

  // Answer: which main node is the subtree root (or "none").
  const answerBox = element("section", "answer-card module-side-panel answer-check-panel");
  answerBox.append(
    element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
    element("h2", "", t("รากของ subtree", "Subtree root")),
  );
  const answerSelect = element("select", "module-select");
  const answerLabel = element("label", "module-field", t("โหนดในต้นไม้หลัก", "Main tree node"));
  answerLabel.append(answerSelect);
  const answerCheck = actionButton(t("ตรวจคำตอบ", "Check answer"), submitAnswer, "button-primary");
  const answerMessage = element("div", "result-message answer-check-message", "");
  answerMessage.hidden = true;
  answerMessage.setAttribute("role", "status");
  answerBox.append(
    answerLabel,
    answerCheck,
    answerMessage,
  );
  shell.sidebar.prepend(answerBox);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("ลองรากของแต่ละโหนด", "Try the subtree at each node"),
    t(
      "for ต้นไม้หลัก (preorder): ถ้า isSame(node, candidate) เป็นจริง ให้ตอบใช่ทันที ถ้าผ่านทุกโหนดแล้วไม่ตรงตอบไม่ใช่",
      "For each main node in preorder: if isSame(node, candidate) is true, answer yes immediately; if every node is tried and none matches, answer no.",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("isSame เทียบค่าและรูปร่างพร้อมกัน", "isSame compares values and shape together"),
    t(
      "ที่แต่ละขั้นเทียบสองโหนด: ค่าต้องเท่ากับและก็ต้องมีโหนดลูกตรงตำแหน่ง ถ้าฝั่งใดฝั่งหนึ่งเป็น null อีกฝั่งมีโหนดจะยกเลิกทันที",
      "At each step two nodes are compared: values must be equal and both children must exist in matching positions. If one side is null and the other has a node, it fails immediately.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมเร็วขึ้น", "Why it is efficient"),
    "",
    [
      [t("ลองแต่ละโหนด", "Each node try"), t("O(n·m)"), t("n โหนดหลัก × เทียบเท่ากับ m โหนดของ candidate ได้")],
      [t("isSame ครั้งหนึ่ง", "One isSame"), t("O(m)"), t("เทียบโหนดของ candidate สูงสุด m โหนด")],
      [t("พื้นที่", "Space"), t("O(m)"), t("เส้นทางการเทียบและสแต็กของการเรียกใช้")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้", "Tree settings"),
    t("พารามิเตอร์ต้นไม้", "Tree parameters"),
  );
  const mainNodesField = labelledInput(t("จำนวนโหนดหลัก (4–12)", "Main nodes (4–12)"), {
    type: "number",
    value: String(DEFAULT_MAIN_NODES),
    min: MIN_MAIN_NODES,
    max: MAX_MAIN_NODES,
    step: 1,
  });
  const maxValueField = labelledInput(t("ค่าสูงสุด (20–99)", "Maximum value (20–99)"), {
    type: "number",
    value: String(DEFAULT_MAX_VALUE),
    min: MIN_MAX_VALUE,
    max: MAX_MAX_VALUE,
    step: 1,
  });
  const candidateNodesField = labelledInput(t("เพดานโหนด candidate (1–7)", "Candidate node ceiling (1–7)"), {
    type: "number",
    value: String(DEFAULT_CANDIDATE_NODES),
    min: MIN_CANDIDATE_NODES,
    max: MAX_CANDIDATE_NODES,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "จำนวนโหนดหลักใช้ตามจริง ส่วนค่าสูงสุดและเพดาน candidate เป็นขอบเขตบน — ค่าที่ป้อนต้องเป็นจำนวนเต็มในช่วง",
      "The main node count is exact; the maximum value and candidate ceiling are upper bounds. Inputs must be whole numbers in range.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and build a new tree"),
    applySettings,
    "button-primary",
  );
  settings.append(
    mainNodesField.label,
    maxValueField.label,
    candidateNodesField.label,
    settingsHint,
    applyButton,
  );
  for (const field of [mainNodesField, maxValueField, candidateNodesField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }

  startNewGame(
    { mainNodes: DEFAULT_MAIN_NODES, maxValue: DEFAULT_MAX_VALUE, candidateNodes: DEFAULT_CANDIDATE_NODES },
    t("เริ่มสำรวจต้นไม้", "Started exploring the tree"),
  );

  let resizeObserver = null;
  const scheduleRender = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  };
  window.addEventListener("resize", scheduleRender);
  resizeObserver = new ResizeObserver(() => {
    const width = treesGrid.clientWidth;
    if (width !== lastGridWidth) {
      lastGridWidth = width;
      scheduleRender();
    }
  });
  resizeObserver.observe(treesGrid);

  function modeLabel(mode) {
    if (mode === "exact") {
      return t("candidate เป็นกิ่งจริงในต้นไม้หลัก", "the candidate is a real branch of the main tree");
    }
    if (mode === "near") {
      return t("candidate คล้ายกิ่งจริงแต่มีค่าผลต่าง", "the candidate looks like a real branch but one value differs");
    }
    return t("candidate เป็นต้นไม้แยกที่ไม่ตรงกัน", "the candidate is a separate tree that does not match");
  }

  function shortModeLabel(mode) {
    if (mode === "exact") return t("เหมือน subtree", "like a subtree");
    if (mode === "near") return t("คล้าย + ผลต่าง", "near miss");
    return t("ต้นไม้แยก", "separate tree");
  }

  function relationText(relation) {
    if (relation === "equal") return t("เท่ากัน", "equal");
    if (relation === "value-differs") return t("ค่าต่าง", "value differs");
    return t("เหลืออยู่เดียว", "one side is null");
  }

  function mismatchText(comparison) {
    if (!comparison) return "";
    if (comparison.relation === "value-differs") {
      return t(
        `ค่า main ${comparison.mainValue} ไม่เท่า sub ${comparison.subValue}`,
        `main ${comparison.mainValue} does not equal sub ${comparison.subValue}`,
      );
    }
    return t(
      "หนึ่งฝั่งเป็น null และอีกฝั่งมีโหนด",
      "one side is null and the other still has a node",
    );
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        kicker: t("เริ่มต้น", "Start"),
        title: t("candidate ต้องตรงกับกิ่งหนึ่งในต้นไม้หลัก", "The candidate must match one branch of the main tree"),
        body: t(
          "เราเดินไปที่โหนดแต่ละโหนดในต้นไม้หลัก (ราก ก่อนซ้าย ก่อนขวา) แล้วเทียบว่ากิ่งที่รากโหนดนั้นเหมือน candidate หรือไม่ เจอตรงกันตอบใช่ ลองทุกโหนดแล้วไม่เจอตอบไม่ใช่",
          "Visit every main node in preorder (root, left, right) and test whether the subtree rooted there equals the candidate. A match means yes; trying every node and finding none means no.",
        ),
        math: `${t(
          `main: ${game.main.nodes.length} โหนด · candidate: ${game.candidate.nodes.length} โหนด`,
          `main: ${game.main.nodes.length} nodes · candidate: ${game.candidate.nodes.length} nodes`,
        )}\nmode: ${modeLabel(game.mode)}\nfor each node in main: isSame(node, candidate)`,
      };
    }

    if (step.kind === "done") {
      return {
        kicker: t("สรุป", "Done"),
        title: step.answer
          ? t(`พบ subtree ที่ราก ${step.answerValue}`, `Found the subtree at root ${step.answerValue}`)
          : t("ไม่พบ subtree ใดตรงกัน", "No subtree matches the candidate"),
        body: step.answer
          ? t(
              `โหนด ${step.answerValue} เป็นรากของกิ่งที่เหมือน candidate ทุกตัว (รอบสุดท้ายเทียบ ${step.lastTry ? step.lastTry.comparisonCount : 0} คู่)`,
              `Node ${step.answerValue} roots a branch identical to the candidate (the final try compared ${step.lastTry ? step.lastTry.comparisonCount : 0} pairs).`,
            )
          : t(
              `ลองทุกโหนดแล้วไม่มีกิ่งไหนตรงกัน candidate — รอบสุดท้ายเทียบ ${step.lastTry ? step.lastTry.comparisonCount : 0} คู่แล้วเจอจุดต่าง`,
              "Every main node was tried and none matched the candidate — the final try compared "
                + (step.lastTry ? step.lastTry.comparisonCount : 0)
                + " pairs and found a difference.",
            ),
        math: `answer: ${step.answer ? step.answerValue : "none"}\ntries: ${step.triedCount} / ${game.main.nodes.length}\ncomparisons: ${step.comparisonCount}`,
      };
    }

    const resultLabel = step.result === "match" ? t("ตรง", "match") : t("ไม่ตรง", "mismatch");
    return {
      kicker: t("ลองโหนด", "Try node"),
      title: t(
        `โหนด ${step.mainValue} (ลองที่ ${step.index + 1} จาก ${game.main.nodes.length})`,
        `Node ${step.mainValue} (try ${step.index + 1} of ${game.main.nodes.length})`,
      ),
      body: t(
        `เทียบกับราก candidate (${step.candidateRootValue}) เริ่มจากค่าแล้วเดินลงมาตามโครงสร้าง ถ้าค่าไม่ตรงหรือรูปร่างต่างกันจะหยุดทันที`,
        "Compare with the candidate root (" + step.candidateRootValue + "); walk values and structure. Stop at the first mismatch.",
      ),
      math: `isSame(main ${step.mainValue}, sub ${step.candidateRootValue})\n${t(
        `เทียบ ${step.comparisonCount} คู่ → ${resultLabel}`,
        `Compared ${step.comparisonCount} pairs → ${resultLabel}`,
      )}${step.mismatch ? `\n${t("จุดแรกที่ต่าง", "First difference")}: ${mismatchText(step.mismatch)}` : ""}`,
    };
  }

  function statusMessage(step) {
    if (step.kind === "done") {
      return step.answer
        ? t(`พบคำตอบ: ราก ${step.answerValue}`, `Answer: root ${step.answerValue}`)
        : t("ไม่พบ subtree ที่ตรงกัน", "No matching subtree");
    }
    if (step.kind === "intro") return t("เริ่มที่รากต้นไม้หลัก", "Started at the main tree root");
    return step.result === "match"
      ? t(`ลองโหนด ${step.mainValue} → พบตรงกัน`, `Tried node ${step.mainValue} → match`)
      : t(`ลองโหนด ${step.mainValue} → ไม่ตรง`, `Tried node ${step.mainValue} → mismatch`);
  }

  function logText(step) {
    if (step.kind === "intro") {
      return t(
        `เริ่ม: ลองโหนด ${step.mainValue} ก่อน`,
        `Start: try node ${step.mainValue} first`,
      );
    }
    if (step.kind === "done") {
      return step.answer
        ? t(`สรุป: พบตรงกันที่ราก ${step.answerValue}`, `Done: found the subtree at root ${step.answerValue}`)
        : t("สรุป: ไม่พบ subtree ใดตรงกัน", "Done: no matching subtree");
    }
    return t(
      `ลองโหนด ${step.mainValue}: ${step.comparisonCount} คู่ → ${step.result === "match" ? "ตรง" : "ไม่ตรง"}`,
      `Node ${step.mainValue}: ${step.comparisonCount} pairs → ${step.result === "match" ? "match" : "mismatch"}`,
    );
  }

  function renderTree(treeView, tree, classify) {
    const leaves = [];
    const visit = (id) => {
      const node = tree.nodes[id];
      if (node.left === null && node.right === null) {
        node.leafIndex = leaves.length;
        leaves.push(id);
        return;
      }
      if (node.left !== null) visit(node.left);
      if (node.right !== null) visit(node.right);
    };
    visit(tree.rootId);

    const assignRange = (id) => {
      const node = tree.nodes[id];
      if (node.left === null && node.right === null) {
        node.firstLeaf = node.leafIndex;
        node.lastLeaf = node.leafIndex;
        return;
      }
      if (node.left !== null) assignRange(node.left);
      if (node.right !== null) assignRange(node.right);
      if (node.left !== null && node.right !== null) {
        node.firstLeaf = Math.min(tree.nodes[node.left].firstLeaf, tree.nodes[node.right].firstLeaf);
        node.lastLeaf = Math.max(tree.nodes[node.left].lastLeaf, tree.nodes[node.right].lastLeaf);
      } else if (node.left !== null) {
        node.firstLeaf = tree.nodes[node.left].firstLeaf;
        node.lastLeaf = tree.nodes[node.left].lastLeaf;
      } else if (node.right !== null) {
        node.firstLeaf = tree.nodes[node.right].firstLeaf;
        node.lastLeaf = tree.nodes[node.right].lastLeaf;
      }
    };
    assignRange(tree.rootId);

    const padX = 24;
    const padY = 40;
    const available = Math.max(150, (treeView.clientWidth || 320) - padX * 2);
    let nodeSize = 46;
    let gapX = 22;
    const treeWidth = (size, gap) => leaves.length * size + (leaves.length - 1) * gap;
    while (nodeSize > 30 && treeWidth(nodeSize, gapX) > available) nodeSize -= 2;
    while (gapX > 8 && treeWidth(nodeSize, gapX) > available) gapX -= 2;
    if (treeWidth(nodeSize, gapX) > available) {
      nodeSize = Math.max(24, Math.floor((available - (leaves.length - 1) * 8) / leaves.length));
      gapX = 8;
    }
    const gapY = 44;
    const contentWidth = leaves.length * nodeSize + (leaves.length - 1) * gapX;
    const offsetX = Math.max(0, (available - contentWidth) / 2);
    const positions = new Map();
    const place = (id) => {
      const node = tree.nodes[id];
      positions.set(id, {
        x: padX + offsetX + nodeSize / 2 + ((node.firstLeaf + node.lastLeaf) / 2) * (nodeSize + gapX),
        y: padY + node.depth * (nodeSize + gapY) + nodeSize / 2,
      });
      if (node.left !== null) place(node.left);
      if (node.right !== null) place(node.right);
    };
    place(tree.rootId);
    const maxDepth = Math.max(0, ...tree.nodes.map((node) => node.depth));
    const height = padY * 2 + maxDepth * (nodeSize + gapY) + nodeSize;

    treeView.style.width = "100%";
    treeView.style.height = `${height}px`;
    treeView.style.position = "relative";
    treeView.style.display = "block";
    treeView.style.setProperty("--btp-node-size", `${nodeSize}px`);
    treeView.scrollLeft = 0;
    treeView.scrollTop = 0;

    const nodes = tree.nodes.map((node) => {
      const className = classify(node.id);
      const nodeEl = element("div", className, String(node.value));
      nodeEl.dataset.treeNode = String(node.id);
      if (node.parent !== null) nodeEl.dataset.parent = String(node.parent);
      nodeEl.style.position = "absolute";
      nodeEl.style.left = `${positions.get(node.id).x}px`;
      nodeEl.style.top = `${positions.get(node.id).y}px`;
      nodeEl.style.transform = "translate(-50%, -50%)";
      nodeEl.style.width = `${nodeSize}px`;
      nodeEl.style.height = `${nodeSize}px`;

      const badge = element(
        "span",
        `btp-node-side ${node.parent === null ? "is-root" : node.side === "left" ? "is-left" : "is-right"}`,
        "",
      );
      badge.dataset.label = node.parent === null ? "•" : node.side === "left" ? "L" : "R";
      badge.setAttribute("aria-hidden", "true");
      nodeEl.append(badge);

      const parentText = node.parent === null
        ? t("ราก", "root")
        : t(
            `ลูก${node.side === "left" ? "ซ้าย" : "ขวา"}ของ ${tree.nodes[node.parent].value}`,
            `${node.side} child of ${tree.nodes[node.parent].value}`,
          );
      nodeEl.setAttribute(
        "aria-label",
        t(`ระดับ ${node.depth + 1} ค่า ${node.value} (${parentText})`, `Level ${node.depth + 1}, value ${node.value} (${parentText})`),
      );
      return nodeEl;
    });

    treeView.replaceChildren(...nodes);
  }

  function mainClass(step, id) {
    if (step.kind === "done") {
      if (id === game.answerNodeId) return "tree-node is-answer";
      if (game.answer && (preorderIndex.get(id) ?? 0) > (preorderIndex.get(game.answerNodeId) ?? 0)) {
        return "tree-node is-explored";
      }
      return "tree-node is-completed";
    }
    if (step.kind === "intro") {
      return id === game.main.rootId ? "tree-node is-current" : "tree-node is-explored";
    }
    if (id === step.mainNodeId) return "tree-node is-current";
    const index = preorderIndex.get(id);
    return index < step.index ? "tree-node is-completed" : "tree-node is-explored";
  }

  function candidateClass(step, id) {
    if (step.kind === "done") {
      if (game.answer) {
        return id === step.lastTry?.candidateRootId ? "tree-node is-answer" : "tree-node is-completed";
      }
      return id === step.lastTry?.candidateRootId ? "tree-node is-current" : "tree-node is-explored";
    }
    if (step.kind === "intro") {
      return id === game.candidate.rootId ? "tree-node is-current" : "tree-node is-explored";
    }
    if (id === step.candidateRootId) return "tree-node is-current";
    const compared = new Set(
      (step.kind === "try" ? step.comparisons : step.lastTry?.comparisons ?? [])
        .map((comparison) => comparison.subId)
        .filter((subId) => subId !== null),
    );
    return compared.has(id) ? "tree-node is-path" : "tree-node is-explored";
  }

  function renderCompare(step) {
    const comparisons = step.kind === "try" ? step.comparisons : step.kind === "done" ? step.lastTry?.comparisons ?? [] : [];
    compareLabel.textContent = t("การเทียบในรอบนี้", "Comparisons in this try");
    compareMeta.textContent = step.kind === "try"
      ? t(`รอบ ${step.index + 1} / ${game.main.nodes.length} · ${comparisons.length} คู่`, `Try ${step.index + 1} / ${game.main.nodes.length} · ${comparisons.length} pairs`)
      : step.kind === "done"
        ? t(`สรุป · ${comparisons.length} คู่ในรอบสุดท้าย`, `Summary · ${comparisons.length} pairs in the final try`)
        : t("ยังไม่เริ่มเทียบ", "Not started yet");

    if (comparisons.length === 0) {
      compareList.replaceChildren(element("p", "st-empty", t("กด ‘ขั้นถัดไป’ เพื่อเริ่มเทียบ", "Press Next step to start comparing.")));
    } else {
      compareList.replaceChildren(
        ...comparisons.map((comparison) => {
          const mismatch = comparison.relation !== "equal";
          const row = element("div", `st-compare-row${mismatch ? " is-mismatch" : ""}`);
          const mainSide = element("span", "st-pair", comparison.mainId === null ? "main —" : `main ${comparison.mainValue}`);
          const versus = element("span", "st-versus", "↔");
          const subSide = element("span", "st-pair", comparison.subId === null ? "sub —" : `sub ${comparison.subValue}`);
          const chip = element("span", "st-chip", relationText(comparison.relation));
          row.append(mainSide, versus, subSide, chip);
          return row;
        }),
      );
    }

    if (step.kind === "intro") {
      verdict.className = "st-verdict";
      verdict.textContent = t(
        "เริ่มจากรากต้นไม้หลัก แล้วลองไปทีละโหนด",
        "Start at the main tree root, then try the nodes one by one.",
      );
    } else if (step.kind === "try" && step.result === "match") {
      verdict.className = "st-verdict is-success";
      verdict.textContent = t(
        `ตรงกันทุกโหนด → ราก subtree คือ main ${step.mainValue}`,
        `All pairs equal → the subtree root is main ${step.mainValue}`,
      );
    } else if (step.kind === "try") {
      verdict.className = "st-verdict is-error";
      verdict.textContent = t(`ไม่ตรง: ${mismatchText(step.mismatch)}`, `No match: ${mismatchText(step.mismatch)}`);
    } else if (step.answer) {
      verdict.className = "st-verdict is-success";
      verdict.textContent = t(
        `พบ subtree ที่ราก main ${step.answerValue} (ลองที่ ${step.triedCount} จาก ${game.main.nodes.length})`,
        `Found the subtree at main ${step.answerValue} (try ${step.triedCount} of ${game.main.nodes.length})`,
      );
    } else {
      verdict.className = "st-verdict is-error";
      verdict.textContent = t(
        `ไม่พบ: ลองทุก ${game.main.nodes.length} โหนดแล้วไม่มีกิ่งไหนตรงกัน`,
        `Not found: all ${game.main.nodes.length} nodes were tried and none matched`,
      );
    }
  }

  function renderStats(step) {
    let tried;
    let comparisons;
    let result;
    if (step.kind === "intro") {
      tried = `0 / ${game.main.nodes.length}`;
      comparisons = "0";
      result = t("รอการลอง", "not tried");
    } else if (step.kind === "try") {
      tried = `${step.index + 1} / ${game.main.nodes.length}`;
      comparisons = String(
        steps.slice(1, step.index + 1).reduce((sum, item) => sum + item.comparisonCount, 0) + step.comparisonCount,
      );
      result = step.result === "match" ? t("พบ!", "found") : t("ไม่ตรง", "mismatch");
    } else {
      tried = `${step.triedCount} / ${game.main.nodes.length}`;
      comparisons = String(step.comparisonCount);
      result = step.answer ? t("พบ", "found") : t("ไม่พบ", "not found");
    }

    const chip = (label, value, modifier = "") => {
      const elementNode = element("div", `stat-chip ${modifier}`.trim());
      elementNode.append(document.createTextNode(`${label} `), element("strong", "", value));
      return elementNode;
    };

    stats.replaceChildren(
      chip(t("โหนดที่ลอง", "Nodes tried"), tried),
      chip(t("คู่ที่เทียบ", "Pairs compared"), comparisons),
      chip(t("ผลลัพธ์", "Result"), result, step.result === "match" || step.answer ? "is-answer" : ""),
      chip(t("รูปแบบ", "Case"), shortModeLabel(game.mode)),
    );
  }

  function renderLog(step) {
    log.replaceChildren(
      ...steps.map((item, index) => {
        const row = element("div", `btp-log-item${index === stepIndex ? " is-current" : ""}`);
        row.append(element("span", "btp-log-index", String(index + 1)), element("span", "", logText(item)));
        return row;
      }),
    );
  }

  function renderAnswer(step) {
    if (step.kind !== "done" || answerSolved) {
      answerCheck.disabled = true;
      answerSelect.disabled = true;
      return;
    }
    answerCheck.disabled = false;
    answerSelect.disabled = false;
  }

  function render() {
    if (!game) return;
    const step = steps[stepIndex];
    const copy = stepCopy(step);

    board.dataset.stepIndex = String(stepIndex);
    board.dataset.stepKind = step.kind;
    board.dataset.comparisonCount = String(step.kind === "intro" ? 0 : step.kind === "try" ? step.comparisonCount : step.lastTry?.comparisonCount ?? 0);
    board.dataset.totalComparisons = String(step.comparisonCount);
    board.dataset.answer = String(game.answer);
    board.dataset.answerNodeId = game.answerNodeId === null ? "none" : String(game.answerNodeId);
    board.dataset.mainNodes = String(game.main.nodes.length);
    board.dataset.candidateNodes = String(game.candidate.nodes.length);

    kicker.textContent = `${copy.kicker} · ${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length}`;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;

    renderTree(mainTree, game.main, (id) => mainClass(step, id));
    renderTree(candidateTree, game.candidate, (id) => candidateClass(step, id));

    const mainTried = new Set(
      steps.slice(1, step.kind === "try" ? stepIndex : steps.length - 1).map((item) => item.mainNodeId),
    );
    const mainPath = new Set(step.kind === "try" ? [step.mainNodeId] : step.answer ? [game.answerNodeId] : [step.lastTry?.mainNodeId].filter(Boolean));
    const candidatePath = new Set(
      (step.kind === "try" ? step.comparisons : step.lastTry?.comparisons ?? [])
        .map((comparison) => comparison.subId)
        .filter((subId) => subId !== null),
    );
    if (step.kind === "intro") mainPath.add(game.main.rootId);

    drawConnections(mainTree, game.main, mainPath, mainTried);
    drawConnections(candidateTree, game.candidate, candidatePath, new Set());

    renderCompare(step);
    renderStats(step);
    renderLog(step);
    renderAnswer(step);

    const isDone = step.kind === "done";
    const justFinished = isDone && !wasDone;
    wasDone = isDone;
    if (isDone && !answerSolved) {
      if (justFinished) {
        showFeedback(
          shell,
          "success",
          t("สำรวจครบทุกโหนดแล้ว — ตรวจคำตอบได้", "All nodes explored — you can check your answer."),
        );
        setStatus(shell, statusMessage(step), "success");
      }
    } else if (!answerSolved) {
      clearFeedback(shell);
      setStatus(shell, statusMessage(step));
    }

    nextButton.disabled = isDone;
    autoButton.disabled = isDone;
    randomizeButton.disabled = false;
    restartButton.disabled = false;
  }

  function drawConnections(treeView, tree, pathChildIds, completedChildIds) {
    treeView.querySelector(".tree-connections")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("tree-connections");
    svg.setAttribute("aria-hidden", "true");
    treeView.prepend(svg);

    const bounds = treeView.getBoundingClientRect();
    const originX = bounds.left + treeView.clientLeft;
    const originY = bounds.top + treeView.clientTop;
    const width = treeView.clientWidth;
    const height = treeView.clientHeight;
    svg.style.width = `${width}px`;
    svg.style.height = `${height}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "none");

    treeView.querySelectorAll(".tree-node").forEach((child) => {
      if (!child.dataset.parent) return;
      const parentId = Number(child.dataset.parent);
      const childId = Number(child.dataset.treeNode);
      const parent = treeView.querySelector(`[data-tree-node="${parentId}"]`);
      if (!parent) return;
      const a = parent.getBoundingClientRect();
      const b = child.getBoundingClientRect();
      const line = document.createElementNS(svg.namespaceURI, "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - originX + treeView.scrollLeft));
      line.setAttribute("y1", String(a.bottom - originY + treeView.scrollTop));
      line.setAttribute("x2", String(b.left + b.width / 2 - originX + treeView.scrollLeft));
      line.setAttribute("y2", String(b.top - originY + treeView.scrollTop));
      if (pathChildIds.has(childId)) line.classList.add("is-path");
      else if (completedChildIds.has(childId)) line.classList.add("is-completed");
      svg.append(line);
    });
  }

  function buildAnswerOptions() {
    answerSelect.replaceChildren();
    const placeholder = element("option", "", t("— เลือก —", "Choose —"));
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.selected = true;
    answerSelect.append(placeholder);
    const none = element("option", "", t("ไม่มี / ไม่พบ", "None / not found"));
    none.value = "none";
    answerSelect.append(none);
    for (const node of game.main.nodes) {
      const option = element("option", "", String(node.value));
      option.value = String(node.id);
      answerSelect.append(option);
    }
  }

  function submitAnswer() {
    if (answerSolved || steps[stepIndex].kind !== "done") return;
    const chosen = answerSelect.value;
    const correct = chosen === (game.answerNodeId === null ? "none" : String(game.answerNodeId));
    if (correct) {
      answerSolved = true;
      answerCheck.disabled = true;
      answerSelect.disabled = true;
      const message = game.answer
        ? t(
            `ถูกต้อง! รากของ subtree คือ ${game.answerValue}`,
            `Correct! The subtree root is ${game.answerValue}.`,
          )
        : t("ถูกต้อง! ไม่มี subtree ที่ตรงกัน", "Correct! No subtree matches the candidate.");
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "success";
      answerMessage.textContent = message;
      showFeedback(shell, "success", message);
      setStatus(shell, message, "success");
    } else {
      const message = t(
        "ยังไม่ถูก — กลับไปดูการเทียบและโหนดที่เป็นรากอีกครั้ง",
        "Not yet — look back at the comparisons and the subtree root.",
      );
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = message;
      setStatus(shell, message, "error");
    }
  }

  function resetProgress(notice = "") {
    stopAuto();
    stepIndex = 0;
    wasDone = false;
    answerSolved = false;
    answerCheck.disabled = true;
    answerSelect.disabled = true;
    answerSelect.value = "";
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    clearFeedback(shell);
    render();
    setStatus(shell, notice || t("เริ่มสำรวจต้นไม้ใหม่", "Started a new tree."));
  }

  function startNewGame(parameters, notice) {
    game = generateGame({ ...parameters, rng: Math.random });
    steps = game.steps;
    preorderIndex = new Map();
    let order = 0;
    const visit = (id) => {
      if (id === null) return;
      preorderIndex.set(id, order);
      order += 1;
      visit(game.main.nodes[id].left);
      visit(game.main.nodes[id].right);
    };
    visit(game.main.rootId);
    buildAnswerOptions();
    resetProgress(notice);
  }

  function applySettings() {
    const nextMainNodes = mainNodesField.input.valueAsNumber;
    const nextMaxValue = maxValueField.input.valueAsNumber;
    const nextCandidateNodes = candidateNodesField.input.valueAsNumber;

    mainNodesField.input.setCustomValidity(
      Number.isInteger(nextMainNodes) && nextMainNodes >= MIN_MAIN_NODES && nextMainNodes <= MAX_MAIN_NODES
        ? ""
        : t(`ใส่จำนวนโหนดหลัก ${MIN_MAIN_NODES}–${MAX_MAIN_NODES}`, `Enter a main node count from ${MIN_MAIN_NODES} to ${MAX_MAIN_NODES}.`),
    );
    maxValueField.input.setCustomValidity(
      Number.isInteger(nextMaxValue) && nextMaxValue >= MIN_MAX_VALUE && nextMaxValue <= MAX_MAX_VALUE
        ? ""
        : t(`ใส่ค่าสูงสุด ${MIN_MAX_VALUE}–${MAX_MAX_VALUE}`, `Enter a maximum value from ${MIN_MAX_VALUE} to ${MAX_MAX_VALUE}.`),
    );
    candidateNodesField.input.setCustomValidity(
      Number.isInteger(nextCandidateNodes) && nextCandidateNodes >= MIN_CANDIDATE_NODES && nextCandidateNodes <= MAX_CANDIDATE_NODES
        ? ""
        : t(`ใส่เพดาน candidate ${MIN_CANDIDATE_NODES}–${MAX_CANDIDATE_NODES}`, `Enter a candidate ceiling from ${MIN_CANDIDATE_NODES} to ${MAX_CANDIDATE_NODES}.`),
    );

    if (!mainNodesField.input.reportValidity() || !maxValueField.input.reportValidity() || !candidateNodesField.input.reportValidity()) {
      setStatus(
        shell,
        t("ค่าที่ป้อนไม่อยู่ในช่วงที่กำหนด ต้นไม้เดิมยังคงใช้อยู่", "Some values are outside the allowed range; the previous tree is still used."),
        "error",
      );
      return;
    }

    stopAuto();
    startNewGame(
      { mainNodes: nextMainNodes, maxValue: nextMaxValue, candidateNodes: nextCandidateNodes },
      t("สร้างต้นไม้ใหม่จากค่าที่ตั้ง", "Built a new tree from the settings."),
    );
  }

  function randomizeParameters() {
    const nextMainNodes = 4 + Math.floor(Math.random() * (MAX_MAIN_NODES - MIN_MAIN_NODES + 1));
    const nextMaxValue = MIN_MAX_VALUE + Math.floor(Math.random() * (MAX_MAX_VALUE - MIN_MAX_VALUE + 1));
    const nextCandidateNodes = MIN_CANDIDATE_NODES + Math.floor(Math.random() * (MAX_CANDIDATE_NODES - MIN_CANDIDATE_NODES + 1));
    mainNodesField.input.value = String(nextMainNodes);
    maxValueField.input.value = String(nextMaxValue);
    candidateNodesField.input.value = String(nextCandidateNodes);
    stopAuto();
    startNewGame(
      { mainNodes: nextMainNodes, maxValue: nextMaxValue, candidateNodes: nextCandidateNodes },
      t(`สุ่มพารามิเตอร์ใหม่: ${nextMainNodes} โหนดหลัก, ค่าสูงสุด ${nextMaxValue}, เพดาน candidate ${nextCandidateNodes}`, `New parameters: ${nextMainNodes} main nodes, max value ${nextMaxValue}, candidate ceiling ${nextCandidateNodes}`),
    );
  }

  function restart() {
    resetProgress(t("เริ่มใหม่บนต้นไม้เดิม", "Restarted the same tree."));
  }

  function nextStep() {
    if (steps[stepIndex].kind === "done") return;
    stopAuto();
    stepIndex += 1;
    render();
  }

  function toggleAuto() {
    if (steps[stepIndex].kind === "done") return;
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    autoButton.textContent = t("หยุดการเล่นอัตโนมัติ", "Stop auto play");
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (steps[stepIndex].kind === "done") stopAuto();
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }
}