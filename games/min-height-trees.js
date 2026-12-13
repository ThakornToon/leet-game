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
  t
} from "./shared.js";

const MIN_RANDOM_NODES = 4;
const MAX_NODES = 16;
const DEFAULT_EDGES = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5]];
const DEFAULT_NODE_COUNT = 6;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("หารากต้นไม้สูงต่ำสุด", "Minimum Height Trees"),
    description: t(
      "ตัดใบไม้ของต้นไม้พร้อมกันทีละรอบ จากขอบนอกเข้าหาศูนย์กลาง แล้วดูว่ารากใดทำให้ความสูงต่ำที่สุด",
      "Remove all current leaves together, round by round, to find the center nodes that produce minimum-height trees."
    )
  });

  let nodeCount = DEFAULT_NODE_COUNT;
  let maximumNodes = 12;
  let edges = DEFAULT_EDGES.map(([a, b]) => [a, b]);
  let adjacency = [];
  let remaining = new Set();
  let round = 0;
  let history = [];
  let centers = [];
  let complete = false;
  let result = null;

  const legend = element("div", "mht-legend");
  const leafLegend = element("span", "mht-legend-item");
  leafLegend.append(element("span", "mht-legend-dot is-leaf"), t("ใบไม้ที่ตัดรอบนี้", "leaves to remove"));
  const removedLegend = element("span", "mht-legend-item");
  removedLegend.append(element("span", "mht-legend-dot is-removed"), t("ถูกตัดแล้ว", "removed"));
  const centerLegend = element("span", "mht-legend-item");
  centerLegend.append(element("span", "mht-legend-dot is-center"), t("ศูนย์กลาง", "center"));
  legend.append(leafLegend, removedLegend, centerLegend);

  const graphScroll = element("div", "mht-graph-scroll");
  const graph = element("div", "mht-graph");
  graphScroll.append(graph);

  const roundHeading = element("h3", "mht-heading", t("รอบการตัดใบไม้", "Leaf-removal rounds"));
  const roundTableScroll = element("div", "mht-round-table-scroll");
  const roundTable = document.createElement("table");
  roundTable.className = "mht-round-table";
  const tableHead = document.createElement("thead");
  const tableHeader = document.createElement("tr");
  [
    t("รอบ", "Round"),
    t("ใบไม้ที่พบ", "Leaves found"),
    t("โหนดที่เหลือ", "Remaining nodes")
  ].forEach((text) => {
    const header = document.createElement("th");
    header.scope = "col";
    header.textContent = text;
    tableHeader.append(header);
  });
  tableHead.append(tableHeader);
  const tableBody = document.createElement("tbody");
  roundTable.append(tableHead, tableBody);
  roundTableScroll.append(roundTable);

  const stepPanel = element("section", "mht-step-panel");
  const progress = element("p", "mht-progress");
  const stepTitle = element("h3", "mht-step-title");
  const stepText = element("p", "mht-step-text");
  const stepPanelList = element("p", "mht-step-list");
  stepPanel.append(progress, stepTitle, stepText, stepPanelList);

  const answerPanel = element("section", "mht-answer-panel");
  const answerHeading = element("h3", "", t("รากที่ทำให้ต้นไม้เตี้ยที่สุด", "Minimum-height roots"));
  const answerDescription = element("p", "mht-answer-description");
  const answerCenters = element("div", "mht-answer-centers");
  answerPanel.append(answerHeading, answerDescription, answerCenters);
  answerPanel.hidden = true;

  shell.board.append(legend, graphScroll, roundHeading, roundTableScroll, stepPanel, answerPanel);

  const nextButton = actionButton(t("ตัดใบไม้รอบถัดไป", "Peel next layer"), peelNextLayer, "button-primary");
  const randomButton = actionButton(t("สุ่มต้นไม้ใหม่", "Randomize tree"), randomizeTree, "button-secondary");
  const resetButton = actionButton(t("เริ่มตัวอย่างใหม่", "Reset example"), resetExample, "button-outline");
  shell.actions.append(nextButton, randomButton, resetButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก", "Key idea"),
    t("ศูนย์กลางเป็นรากที่ดีที่สุด", "The center gives the minimum height"),
    t(
      "ใบไม้มี degree 1 ตัดใบไม้ทุกใบในรอบเดียว แล้วคำนวณ degree ใหม่ ต้นไม้ที่เหลือจะหดเข้าหาศูนย์กลาง เมื่อเหลือ 1 หรือ 2 โหนด โหนดเหล่านั้นคือคำตอบ",
      "A leaf has degree 1. Remove all current leaves at once, then recalculate degrees. The tree shrinks toward its center; when 1 or 2 nodes remain, they are the answers."
    )
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ขนาดต้นไม้", "Tree size")
  );
  const maximumNodesField = labelledInput(t("จำนวนโหนดสูงสุด (4–16)", "Maximum nodes (4–16)"), {
    type: "number",
    value: String(maximumNodes),
    min: MIN_RANDOM_NODES,
    max: MAX_NODES,
    step: 1
  });
  const randomHint = element("p", "module-side-description setting-range", t(
    "สุ่มต้นไม้ที่เชื่อมต่อกัน มีโหนดตั้งแต่ 4 ถึงเพดานที่กำหนด",
    "Creates a connected random tree with 4 through the selected maximum number of nodes."
  ));
  const applyMaximumButton = actionButton(t("ใช้เพดานและสุ่มใหม่", "Apply limit and randomize"), () => {
    const value = maximumNodesField.input.valueAsNumber;
    maximumNodesField.input.setCustomValidity(
      Number.isInteger(value) && value >= MIN_RANDOM_NODES && value <= MAX_NODES
        ? ""
        : t(`เลือกจำนวนเต็มตั้งแต่ ${MIN_RANDOM_NODES} ถึง ${MAX_NODES}`, `Choose a whole number from ${MIN_RANDOM_NODES} to ${MAX_NODES}.`)
    );
    if (!maximumNodesField.input.reportValidity()) return;
    maximumNodes = value;
    randomizeTree();
  }, "button-outline");
  maximumNodesField.input.addEventListener("input", () => maximumNodesField.input.setCustomValidity(""));
  settings.append(maximumNodesField.label, randomHint, applyMaximumButton);

  function makeRandomTree(size) {
    if (size === 1) return [];
    const code = Array.from({ length: Math.max(0, size - 2) }, () => randomInteger(0, size - 1));
    const degrees = Array(size).fill(1);
    code.forEach((node) => {
      degrees[node] += 1;
    });

    const generatedEdges = [];
    for (const node of code) {
      const leaf = degrees.findIndex((degree) => degree === 1);
      generatedEdges.push([leaf, node]);
      degrees[leaf] -= 1;
      degrees[node] -= 1;
    }

    const finalLeaves = degrees.flatMap((degree, node) => degree === 1 ? [node] : []);
    generatedEdges.push([finalLeaves[0], finalLeaves[1]]);
    return generatedEdges;
  }

  function makeAdjacency() {
    adjacency = Array.from({ length: nodeCount }, () => []);
    for (const [a, b] of edges) {
      adjacency[a].push(b);
      adjacency[b].push(a);
    }
  }

  function degree(node) {
    return adjacency[node].filter((neighbor) => remaining.has(neighbor)).length;
  }

  function findLeaves() {
    return [...remaining].filter((node) => degree(node) === 1).sort((a, b) => a - b);
  }

  function layoutGraph() {
    const children = Array.from({ length: nodeCount }, () => []);
    const parents = Array(nodeCount).fill(-1);
    const depths = Array(nodeCount).fill(0);
    const queue = [0];
    parents[0] = 0;
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const node = queue[cursor];
      for (const neighbor of adjacency[node]) {
        if (parents[neighbor] !== -1) continue;
        parents[neighbor] = node;
        depths[neighbor] = depths[node] + 1;
        children[node].push(neighbor);
        queue.push(neighbor);
      }
    }

    let leafPosition = 0;
    const horizontalPositions = Array(nodeCount).fill(0);
    function place(node) {
      if (children[node].length === 0) {
        horizontalPositions[node] = leafPosition;
        leafPosition += 1;
        return horizontalPositions[node];
      }
      const childPositions = children[node].map(place);
      horizontalPositions[node] = (childPositions[0] + childPositions.at(-1)) / 2;
      return horizontalPositions[node];
    }
    place(0);

    const margin = 52;
    const horizontalGap = 76;
    const verticalGap = 92;
    const contentWidth = Math.max(520, (leafPosition - 1) * horizontalGap + margin * 2);
    const width = Math.max(contentWidth, graphScroll.clientWidth);
    const horizontalOffset = (width - contentWidth) / 2;
    const maxDepth = Math.max(...depths);
    const height = Math.max(180, maxDepth * verticalGap + margin * 2);
    const positions = Array.from({ length: nodeCount }, (_, node) => ({
      x: leafPosition === 1
        ? width / 2
        : horizontalOffset + margin + horizontalPositions[node] * horizontalGap,
      y: margin + depths[node] * verticalGap
    }));
    return { positions, width, height };
  }

  function renderGraph() {
    const { positions, width, height } = layoutGraph();
    graph.style.width = `${width}px`;
    graph.style.height = `${height}px`;
    graph.replaceChildren();

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "mht-edges");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("aria-hidden", "true");
    for (const [a, b] of edges) {
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(positions[a].x));
      line.setAttribute("y1", String(positions[a].y));
      line.setAttribute("x2", String(positions[b].x));
      line.setAttribute("y2", String(positions[b].y));
      line.setAttribute("class", remaining.has(a) && remaining.has(b) ? "is-active" : "is-removed");
      line.dataset.edge = `${a},${b}`;
      svg.append(line);
    }
    graph.append(svg);

    const leaves = new Set(complete ? [] : findLeaves());
    const centerSet = new Set(centers);
    for (let node = 0; node < nodeCount; node += 1) {
      const isRemaining = remaining.has(node);
      const classes = ["mht-node"];
      if (!isRemaining) classes.push("is-removed");
      if (leaves.has(node)) classes.push("is-leaf");
      if (centerSet.has(node)) classes.push("is-center");
      const item = element("div", classes.join(" "), String(node));
      item.setAttribute("role", "img");
      item.setAttribute("aria-label", t(
        `โหนด ${node} degree ${isRemaining ? degree(node) : 0}${leaves.has(node) ? " เป็นใบไม้รอบนี้" : ""}${centerSet.has(node) ? " เป็นศูนย์กลาง" : ""}`,
        `Node ${node}, degree ${isRemaining ? degree(node) : 0}${leaves.has(node) ? ", current leaf" : ""}${centerSet.has(node) ? ", tree center" : ""}`
      ));
      item.dataset.node = String(node);
      item.style.left = `${positions[node].x}px`;
      item.style.top = `${positions[node].y}px`;
      graph.append(item);
    }
  }

  function renderHistory() {
    tableBody.replaceChildren(...history.map((entry) => {
      const row = document.createElement("tr");
      if (entry.round === round && round > 0) row.classList.add("is-latest");
      const values = [
        entry.round === 0 ? t("เริ่ม", "Start") : String(entry.round),
        `[${entry.leaves.join(", ")}]`,
        `[${entry.remaining.join(", ")}]`
      ];
      values.forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      });
      return row;
    }));
  }

  function heightFrom(rootNode) {
    const distances = Array(nodeCount).fill(-1);
    const queue = [rootNode];
    distances[rootNode] = 0;
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const node = queue[cursor];
      for (const neighbor of adjacency[node]) {
        if (distances[neighbor] !== -1) continue;
        distances[neighbor] = distances[node] + 1;
        queue.push(neighbor);
      }
    }
    return Math.max(...distances);
  }

  function finish() {
    centers = [...remaining].sort((a, b) => a - b);
    complete = true;
    result = centers.map((node) => ({ node, height: heightFrom(node) }));
    const height = result[0]?.height ?? 0;
    setStatus(shell, t(
      `พบศูนย์กลาง ${centers.join(", ")} · ความสูงต่ำสุด ${height}`,
      `Found center${centers.length === 1 ? "" : "s"} ${centers.join(", ")} · minimum height ${height}`
    ), "success");
    showFeedback(shell, "success", t(
      `รากที่เหมาะสม: [${centers.join(", ")}]`,
      `Minimum-height roots: [${centers.join(", ")}]`
    ));
  }

  function resetWalkthrough() {
    remaining = new Set(Array.from({ length: nodeCount }, (_, node) => node));
    round = 0;
    history = [{ round: 0, leaves: findLeaves(), remaining: [...remaining] }];
    centers = [];
    complete = false;
    result = null;
    answerPanel.hidden = true;
    clearFeedback(shell);
    if (remaining.size <= 2) finish();
    else setStatus(shell, t(
      "เริ่มจากโหนดทั้งหมด ดูใบไม้ที่มี degree 1 แล้วตัดออกพร้อมกัน",
      "Start with every node. Find all degree-1 leaves and remove them together."
    ));
    render();
  }

  function peelNextLayer() {
    if (complete) return;
    const leaves = findLeaves();
    if (leaves.length === 0) return;
    leaves.forEach((node) => remaining.delete(node));
    round += 1;
    history.push({
      round,
      leaves,
      remaining: [...remaining].sort((a, b) => a - b)
    });

    if (remaining.size <= 2) {
      finish();
    } else {
      setStatus(shell, t(
        `รอบ ${round}: ตัดใบไม้ [${leaves.join(", ")}] เหลือ ${remaining.size} โหนด`,
        `Round ${round}: removed leaves [${leaves.join(", ")}], ${remaining.size} nodes remain.`
      ));
    }
    render();
  }

  function randomizeTree() {
    nodeCount = randomInteger(MIN_RANDOM_NODES, maximumNodes);
    edges = makeRandomTree(nodeCount);
    resetTree();
  }

  function resetTree() {
    makeAdjacency();
    resetWalkthrough();
  }

  function resetExample() {
    nodeCount = DEFAULT_NODE_COUNT;
    edges = DEFAULT_EDGES.map(([a, b]) => [a, b]);
    maximumNodesField.input.setCustomValidity("");
    resetTree();
  }

  function renderAnswer() {
    answerPanel.hidden = !result;
    if (!result) return;
    const minimumHeight = result[0]?.height ?? 0;
    answerDescription.textContent = t(
      `ต้นไม้มีความสูงต่ำสุด ${minimumHeight} เมื่อเลือกศูนย์กลางเป็นราก`,
      `Rooting the tree at a center gives the minimum height of ${minimumHeight}.`
    );
    answerCenters.replaceChildren(...result.map(({ node, height }) => {
      const card = element("div", "mht-center-card");
      card.append(
        element("strong", "mht-center-node", `root ${node}`),
        element("span", "mht-center-height", t(`ความสูง ${height}`, `height ${height}`))
      );
      return card;
    }));
  }

  function renderStep() {
    const leaves = complete ? centers : findLeaves();
    progress.textContent = t(
      `รอบ ${round} · เหลือ ${remaining.size} จาก ${nodeCount} โหนด`,
      `Round ${round} · ${remaining.size} of ${nodeCount} nodes remain`
    );
    if (complete) {
      stepTitle.textContent = t("เหลือศูนย์กลางแล้ว", "The center nodes remain");
      stepText.textContent = t(
        "เมื่อเหลือไม่เกินสองโหนด การตัดใบไม้เพิ่มจะทำให้ลบศูนย์กลางทิ้ง จึงหยุดและใช้โหนดที่เหลือเป็นรากคำตอบ",
        "Stop when at most two nodes remain; another peel would remove the center. The remaining node or nodes are the answer."
      );
      stepPanelList.textContent = t(
        `ศูนย์กลาง: [${centers.join(", ")}]`,
        `Centers: [${centers.join(", ")}]`
      );
      return;
    }

    stepTitle.textContent = t(
      round === 0 ? "เริ่มต้น: หาใบไม้รอบแรก" : `จบรอบ ${round}: หาใบไม้รอบถัดไป`,
      round === 0 ? "Start: find the first leaves" : `After round ${round}: find the next leaves`
    );
    stepText.textContent = t(
      "ใบไม้คือโหนดที่เหลือเส้นเชื่อมอยู่เพียงหนึ่งเส้น ตัดทุกใบไม้ในรอบเดียวเพื่อไม่ให้เอนเอียงไปด้านใดด้านหนึ่ง",
      "A leaf has exactly one edge in the remaining tree. Remove all current leaves together so the tree shrinks evenly."
    );
    stepPanelList.textContent = t(
      `ใบไม้ที่ตัดได้: [${leaves.join(", ")}]`,
      `Leaves ready to remove: [${leaves.join(", ")}]`
    );
  }

  function render() {
    renderGraph();
    renderHistory();
    renderStep();
    renderAnswer();
    nextButton.disabled = complete;
    nextButton.textContent = complete
      ? t("พบศูนย์กลางแล้ว", "Centers found")
      : t(`ตัดใบไม้รอบที่ ${round + 1}`, `Peel round ${round + 1}`);
  }

  resetTree();
}
