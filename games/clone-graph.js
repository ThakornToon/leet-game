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

const MIN_NODES = 4;
const MAX_NODES = 12;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("โคลนกราฟ", "Clone Graph"),
    description: t(
      "สำรวจกราฟทีละโหนดแล้วดูว่าสำเนาคัดลอกโหนดและเส้นเชื่อมตรงกับต้นฉบับ กราฟถูกสุ่มใหม่ทุกครั้ง",
      "Explore each node and watch the clone copy nodes and edges. The graph is re-randomized every time.",
    ),
  });

  let nodeCount = randomInteger(MIN_NODES, MAX_NODES);
  let graph = randomGraph(nodeCount);
  let queue = [0];
  let visited = new Set();
  let cloned = new Set();
  let copiedEdges = new Set();
  let current = null;

  const legend = element("div", "clone-graph-legend");
  const unseenLegend = element("span", "clone-legend-item");
  unseenLegend.append(element("span", "clone-legend-line"), t("ยังไม่คัดลอก", "unseen"));
  const copiedLegend = element("span", "clone-legend-item");
  copiedLegend.append(element("span", "clone-legend-line is-copied"), t("คัดลอกแล้ว", "copied"));
  legend.append(unseenLegend, copiedLegend);

  const view = element("div", "clone-graph-view");
  const status = element("p", "target-label");
  shell.board.append(legend, view, status);

  const randomButton = actionButton(
    t("สุ่มกราฟใหม่", "Random graph"),
    randomNewGraph,
    "button-outline",
  );
  const visitButton = actionButton(
    t("เยี่ยมโหนดถัดไป", "Visit next node"),
    visit,
    "button-primary",
  );
  const restartButton = actionButton(
    t("เริ่มใหม่", "Restart"),
    resetProgress,
    "button-secondary",
  );
  shell.actions.append(randomButton, visitButton, restartButton);

  sidePanel(
    shell.sidebar,
    t("BFS", "BFS"),
    t("คิวเก็บโหนดที่รอสำรวจ", "Queue stores nodes to explore"),
    t(
      "ติดตามคิวและสังเกตว่าเส้นเชื่อมถูกคัดลอกเมื่อพบโหนดทั้งสองฝั่ง",
      "Follow the queue and watch each edge copy when both ends are discovered.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่ากราฟ", "Graph settings"),
    t("ขนาดและรูปร่าง", "Size and shape"),
  );
  const sizeField = labelledInput(
    t(
      `จำนวนโหนด (${MIN_NODES}–${MAX_NODES})`,
      `Number of nodes (${MIN_NODES}–${MAX_NODES})`,
    ),
    { type: "number", value: String(nodeCount), min: MIN_NODES, max: MAX_NODES, step: 1 },
  );
  sizeField.input.addEventListener("input", () => sizeField.input.setCustomValidity(""));
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างกราฟใหม่", "Apply and create graph"),
    () => {
      const value = sizeField.input.valueAsNumber;
      sizeField.input.setCustomValidity(
        Number.isInteger(value) && value >= MIN_NODES && value <= MAX_NODES
          ? ""
          : t(
              `ใส่จำนวนเต็มตั้งแต่ ${MIN_NODES} ถึง ${MAX_NODES}`,
              `Enter a whole number from ${MIN_NODES} to ${MAX_NODES}.`,
            ),
      );
      if (!sizeField.input.reportValidity()) return;
      nodeCount = value;
      graph = randomGraph(nodeCount);
      resetProgress();
      setStatus(
        shell,
        t(`สร้างกราฟใหม่ ${nodeCount} โหนด`, `Created a new graph with ${nodeCount} nodes.`),
        "success",
      );
    },
    "button-primary",
  );
  settings.append(
    sizeField.label,
    element(
      "p",
      "module-side-description",
      t("กราฟเชื่อมต่อกันเสมอ และโครงสร้าง/ขนาดจะถูกสุ่มใหม่", "The graph is always connected, and its size/shape is re-randomized."),
    ),
    applyButton,
  );

  function randomGraph(size) {
    const next = Array.from({ length: size }, () => []);
    const addEdge = (a, b) => {
      if (a === b || next[a].includes(b)) return false;
      next[a].push(b);
      next[b].push(a);
      return true;
    };

    // Random spanning tree: always connected, with a random path/star/branched shape.
    const order = Array.from({ length: size }, (_, index) => index);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swapIndex = randomInteger(0, index);
      [order[index], order[swapIndex]] = [order[swapIndex], order[index]];
    }
    for (let index = 1; index < order.length; index += 1) {
      addEdge(order[index], order[randomInteger(0, index - 1)]);
    }

    // Add random chords for cycles/density; zero extras leaves a tree.
    let extras = randomInteger(0, Math.max(1, Math.floor(size / 2)));
    let attempts = 0;
    while (extras > 0 && attempts < size * 40) {
      attempts += 1;
      const a = randomInteger(0, size - 1);
      const b = randomInteger(0, size - 1);
      if (addEdge(a, b)) extras -= 1;
    }

    next.forEach((neighbors) => neighbors.sort((a, b) => a - b));
    return next;
  }

  function randomNewGraph() {
    nodeCount = randomInteger(MIN_NODES, MAX_NODES);
    sizeField.input.value = String(nodeCount);
    sizeField.input.setCustomValidity("");
    graph = randomGraph(nodeCount);
    resetProgress();
    setStatus(
      shell,
      t(`สุ่มกราฟใหม่ ${nodeCount} โหนด`, `Random graph with ${nodeCount} nodes.`),
      "success",
    );
  }

  function resetProgress() {
    queue = [0];
    visited = new Set();
    cloned = new Set();
    copiedEdges = new Set();
    current = null;
    clearFeedback(shell);
    render();
  }

  function render() {
    view.replaceChildren(
      ...graph.map((_, id) => {
        const card = element(
          "div",
          `graph-node graph-node-${id}${cloned.has(id) ? " is-selected" : ""}${current === id ? " is-current" : ""}`,
        );
        card.dataset.node = String(id);
        card.title = cloned.has(id)
          ? t("คัดลอกแล้ว", "cloned")
          : t("ยังไม่พบ", "unseen");
        card.append(
          element("strong", "", String(id)),
          element("small", "", cloned.has(id) ? t("พบ", "found") : t("?", "?")),
        );
        return card;
      }),
    );
    layoutNodes();
    drawEdges();
    status.textContent = t(
      `คิว: [${queue.join(", ")}] · คัดลอก ${cloned.size}/${graph.length} โหนด · ${copiedEdges.size} เส้น`,
      `Queue: [${queue.join(", ")}] · cloned ${cloned.size}/${graph.length} nodes · ${copiedEdges.size} edges`,
    );
  }

  function layoutNodes() {
    const rect = view.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const shortSide = Math.min(rect.width, rect.height);
    const cardSize = Math.max(48, Math.min(92, shortSide * 0.16));
    const radius = shortSide / 2 - Math.max(20, cardSize * 0.62);
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const nodes = view.querySelectorAll(".graph-node");
    if (nodes.length !== graph.length) return;
    graph.forEach((_, id) => {
      const angle = -Math.PI / 2 + (id / graph.length) * Math.PI * 2;
      const node = nodes[id];
      node.style.left = `${cx + Math.cos(angle) * radius}px`;
      node.style.top = `${cy + Math.sin(angle) * radius}px`;
    });
  }

  function nodeCenter(id, bounds) {
    const node = view.querySelector(`[data-node="${id}"]`);
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2 - bounds.left,
      y: rect.top + rect.height / 2 - bounds.top,
    };
  }

  function edgePath(source, target, index) {
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const length = Math.hypot(dx, dy) || 1;
    const normalX = -dy / length;
    const normalY = dx / length;
    const bend = (index % 2 === 0 ? 1 : -1) * length * 0.09;
    const controlX = (source.x + target.x) / 2 + normalX * bend;
    const controlY = (source.y + target.y) / 2 + normalY * bend;
    return `M ${source.x} ${source.y} Q ${controlX} ${controlY} ${target.x} ${target.y}`;
  }

  function drawEdges() {
    view.querySelector(".clone-graph-edges")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "clone-graph-edges");
    svg.setAttribute("aria-hidden", "true");
    view.prepend(svg);
    const bounds = view.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
    let index = 0;
    for (let source = 0; source < graph.length; source += 1) {
      for (const target of graph[source]) {
        if (source >= target) continue;
        const sourcePoint = nodeCenter(source, bounds);
        const targetPoint = nodeCenter(target, bounds);
        if (!sourcePoint || !targetPoint) continue;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", edgePath(sourcePoint, targetPoint, index));
        if (copiedEdges.has(`${source}-${target}`)) path.classList.add("is-copied");
        svg.append(path);
        index += 1;
      }
    }
  }

  const redrawGraph = () => {
    layoutNodes();
    drawEdges();
  };

  const scheduleRedraw = () => {
    redrawGraph();
    requestAnimationFrame(redrawGraph);
    setTimeout(redrawGraph, 0);
  };

  const resizeObserver = new ResizeObserver(() => {
    if (view.isConnected) scheduleRedraw();
  });
  resizeObserver.observe(view);
  window.addEventListener("resize", () => {
    if (view.isConnected) scheduleRedraw();
  });

  function visit() {
    if (!queue.length) return;
    const node = queue.shift();
    current = node;
    visited.add(node);
    cloned.add(node);
    for (const neighbor of graph[node]) {
      if (cloned.has(neighbor)) {
        copiedEdges.add([node, neighbor].sort((a, b) => a - b).join("-"));
      }
      if (!visited.has(neighbor) && !queue.includes(neighbor)) queue.push(neighbor);
    }
    render();
    if (visited.size === graph.length) {
      setStatus(shell, t("สำรวจครบทุกโหนดแล้ว!", "All nodes explored!"), "success");
      showFeedback(
        shell,
        "success",
        t("โหนดและเส้นเชื่อมถูกคัดลอกครบแล้ว", "Every node and edge has been copied."),
      );
    }
  }

  resetProgress();
}