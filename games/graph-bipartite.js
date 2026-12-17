import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const UNCOLORED = 0;
const RED = 1;
const BLUE = -1;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("กราฟ Bipartite หรือไม่?", "Is Graph Bipartite?"),
    description: t(
      "ลองระบายสีโหนดสองสี โดยทุกเส้นเชื่อมต้องต่อโหนดคนละสี แล้วดู BFS ตรวจกราฟทีละขั้น",
      "Color the nodes with two colors so every edge joins different colors, then follow BFS as it checks the graph.",
    ),
  });

  let maxNodes = 9;
  let graph = [];
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const progress = element("p", "ip-progress");
  const explanation = element("section", "ip-step-panel");
  explanation.setAttribute("aria-live", "polite");
  const legend = element("div", "bip-legend");
  legend.append(legendItem("is-red", t("สีแดง", "Red")), legendItem("is-blue", t("สีน้ำเงิน", "Blue")), legendItem("is-uncolored", t("ยังไม่ระบาย", "Uncolored")));
  const graphView = element("div", "bip-graph");
  const statusLabel = element("p", "bip-status");
  const queueLabel = element("p", "bip-queue");
  shell.board.append(progress, explanation, legend, graphView, statusLabel, queueLabel);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("เงื่อนไข Bipartite", "Bipartite condition"),
    t("ทุกเส้นต้องเชื่อมคนละสี", "Every edge joins opposite colors"),
    t(
      "เริ่ม BFS จากแต่ละกลุ่มที่ยังไม่ระบาย สลับสีให้เพื่อนบ้านทุกครั้ง หากพบเส้นเชื่อมระหว่างโหนดสีเดียวกัน จะระบายกราฟด้วยสองสีไม่ได้",
      "Start BFS from each uncolored component and alternate colors across every edge. An edge joining same-colored nodes means the graph cannot be colored with two colors.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนโหนดสูงสุด", "Maximum number of nodes"),
    min: 6,
    max: 12,
    initial: maxNodes,
    onApply: (value) => { maxNodes = value; randomize(); },
  });

  function legendItem(kind, label) {
    const item = element("span", "bip-legend-item");
    item.append(element("span", `bip-swatch ${kind}`), element("span", "", label));
    return item;
  }
  function makeGraph() {
    const count = randomInteger(6, maxNodes);
    const adjacency = Array.from({ length: count }, () => new Set());
    const addEdge = (a, b) => { if (a !== b) { adjacency[a].add(b); adjacency[b].add(a); } };
    const bipartite = Math.random() < 0.5;
    const split = randomInteger(2, count - 2);
    const side = Array.from({ length: count }, (_, i) => i < split ? 0 : 1);
    const left = side.flatMap((group, node) => group === 0 ? [node] : []);
    const right = side.flatMap((group, node) => group === 1 ? [node] : []);
    for (const node of right) addEdge(left[0], node);
    for (const node of left.slice(1)) addEdge(node, right[randomInteger(0, right.length - 1)]);
    for (let a = 0; a < count; a += 1) for (let b = a + 1; b < count; b += 1) {
      if (side[a] !== side[b] && Math.random() < 0.22) addEdge(a, b);
    }
    if (!bipartite) { addEdge(0, 1); addEdge(1, 2); addEdge(2, 0); }
    return adjacency.map((neighbors) => [...neighbors].sort((a, b) => a - b));
  }
  function buildSteps() {
    const colors = Array(graph.length).fill(UNCOLORED);
    const result = [{ kind: "intro", colors: [...colors], queue: [], current: null, edge: null, conflict: null, component: null }];
    let conflict = null;
    let component = 0;
    for (let start = 0; start < graph.length && !conflict; start += 1) {
      if (colors[start] !== UNCOLORED) continue;
      component += 1;
      colors[start] = RED;
      const queue = [start];
      result.push({ kind: "start", colors: [...colors], queue: [...queue], current: start, edge: null, conflict: null, component });
      while (queue.length && !conflict) {
        const node = queue.shift();
        for (const neighbor of graph[node]) {
          if (colors[neighbor] === UNCOLORED) {
            colors[neighbor] = -colors[node];
            queue.push(neighbor);
            result.push({ kind: "edge", colors: [...colors], queue: [...queue], current: node, edge: [node, neighbor], conflict: null, component, added: true });
          } else if (colors[neighbor] === colors[node]) {
            conflict = [node, neighbor];
            result.push({ kind: "edge", colors: [...colors], queue: [...queue], current: node, edge: [node, neighbor], conflict, component, added: false });
            break;
          } else {
            result.push({ kind: "edge", colors: [...colors], queue: [...queue], current: node, edge: [node, neighbor], conflict: null, component, added: false });
          }
        }
      }
    }
    result.push({ kind: "done", colors: [...colors], queue: [], current: null, edge: null, conflict, component });
    return result;
  }
  function render() {
    const step = steps[stepIndex];
    const points = graph.map((_, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / graph.length;
      return { x: 50 + 40 * Math.cos(angle), y: 50 + 40 * Math.sin(angle) };
    });
    graphView.replaceChildren();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    graph.forEach((neighbors, node) => neighbors.filter((other) => other > node).forEach((other) => {
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(points[node].x)); line.setAttribute("y1", String(points[node].y));
      line.setAttribute("x2", String(points[other].x)); line.setAttribute("y2", String(points[other].y));
      line.setAttribute("class", step.edge && ((step.edge[0] === node && step.edge[1] === other) || (step.edge[0] === other && step.edge[1] === node)) ? step.conflict ? "is-conflict" : "is-active" : "");
      svg.append(line);
    }));
    graphView.append(svg);
    graph.forEach((_, node) => {
      const point = points[node];
      const color = step.colors[node];
      const item = element("div", `bip-node${color === RED ? " is-red" : color === BLUE ? " is-blue" : " is-uncolored"}${node === step.current ? " is-current" : ""}${step.conflict?.includes(node) ? " is-conflict" : ""}`);
      item.style.left = `${point.x}%`; item.style.top = `${point.y}%`;
      item.append(element("strong", "", String(node)), element("span", "bip-node-color", color === RED ? "A" : color === BLUE ? "B" : "?"));
      item.setAttribute("aria-label", t(`โหนด ${node + 1}: ${color === RED ? "สีแดง" : color === BLUE ? "สีน้ำเงิน" : "ยังไม่ระบาย"}`, `Node ${node + 1}: ${color === RED ? "red" : color === BLUE ? "blue" : "uncolored"}`));
      graphView.append(item);
    });
    progress.textContent = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    if (step.kind === "intro") {
      explanation.replaceChildren(element("h3", "", t("เริ่ม BFS", "Start BFS")), element("p", "", t("เริ่มจากโหนด 1 ด้วยสี A แล้วสลับสีทุกครั้งที่เดินตามเส้นเชื่อม", "Start at node 1 with color A and alternate colors across each edge.")));
      statusLabel.textContent = t("ตรวจแต่ละกลุ่มที่ยังไม่ระบาย", "Check each uncolored component.");
    } else if (step.kind === "done") {
      const valid = step.conflict === null;
      explanation.replaceChildren(element("h3", "", valid ? t("กราฟนี้เป็น Bipartite", "The graph is bipartite") : t("กราฟนี้ไม่เป็น Bipartite", "The graph is not bipartite")), element("p", "", valid ? t("ทุกเส้นเชื่อมโหนดคนละสีครบแล้ว", "Every edge connects nodes of different colors.") : t(`โหนด ${step.conflict[0] + 1} และ ${step.conflict[1] + 1} เชื่อมกันแต่มีสีเดียวกัน`, `Nodes ${step.conflict[0] + 1} and ${step.conflict[1] + 1} share an edge and the same color.`)));
      statusLabel.textContent = valid ? t(`ตรวจครบ ${graph.length} โหนดใน ${step.component} กลุ่ม`, `Checked ${graph.length} nodes in ${step.component} component(s).`) : t("พบเส้นเชื่อมที่ทำให้สลับสองสีไม่ได้", "Found an edge that prevents a two-coloring.");
    } else if (step.kind === "start") {
      explanation.replaceChildren(element("h3", "", t(`เริ่มกลุ่มที่ ${step.component}`, `Start component ${step.component}`)), element("p", "", t(`โหนด ${step.current + 1} ยังไม่เคยระบาย จึงเริ่มด้วยสี A และใส่ลงคิว`, `Node ${step.current + 1} is uncolored, so assign color A and enqueue it.`)));
      statusLabel.textContent = t("เริ่ม BFS กลุ่มใหม่", "Starting a new BFS component.");
    } else {
      const [from, to] = step.edge;
      const same = step.conflict !== null;
      explanation.replaceChildren(element("h3", "", t(`ตรวจเส้น ${from + 1} — ${to + 1}`, `Check edge ${from + 1} — ${to + 1}`)), element("p", "", same ? t("ทั้งสองโหนดมีสีเดียวกัน จึงขัดกับเงื่อนไข Bipartite", "Both nodes have the same color, which violates the bipartite condition.") : step.added ? t(`ระบายโหนด ${to + 1} เป็นสีตรงข้าม แล้วเพิ่มลงคิว`, `Color node ${to + 1} with the opposite color and enqueue it.`) : t("สีของสองโหนดต่างกัน เส้นนี้ผ่านเงื่อนไข", "The endpoints have different colors, so this edge passes.")));
      statusLabel.textContent = t(`กำลังสำรวจโหนด ${from + 1}`, `Exploring node ${from + 1}.`);
    }
    queueLabel.replaceChildren(element("strong", "", t("คิว BFS: ", "BFS queue: ")), element("span", "", step.queue.length ? step.queue.map((node) => String(node + 1)).join(" → ") : t("ว่าง", "empty")));
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = step.kind === "done";
    resultButton.disabled = step.kind === "done";
    autoButton.disabled = step.kind === "done" && autoTimer === null;
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดอัตโนมัติ", "Stop auto");
  }
  function stopAuto() { if (autoTimer !== null) clearInterval(autoTimer); autoTimer = null; }
  function finish() {
    const valid = steps.at(-1).conflict === null;
    setStatus(shell, valid ? t("กราฟเป็น Bipartite", "Graph is bipartite.") : t("กราฟไม่เป็น Bipartite", "Graph is not bipartite."), valid ? "success" : "error");
    showFeedback(shell, valid ? "success" : "error", valid ? t("ระบายกราฟได้ด้วยสองสี", "The graph can be colored with two colors.") : t("พบเส้นเชื่อมระหว่างโหนดสีเดียวกัน", "An edge joins nodes with the same color."));
  }
  function nextStep() { if (stepIndex < steps.length - 1) { stepIndex += 1; render(); if (steps[stepIndex].kind === "done") { stopAuto(); render(); finish(); } } }
  function previousStep() { if (stepIndex > 0) { stopAuto(); stepIndex -= 1; clearFeedback(shell); render(); } }
  function showResult() { stopAuto(); stepIndex = steps.length - 1; render(); finish(); }
  function toggleAuto() { if (autoTimer !== null) { stopAuto(); render(); return; } autoTimer = setInterval(nextStep, 750); render(); }
  function restart() { stopAuto(); stepIndex = 0; clearFeedback(shell); render(); setStatus(shell, t("เริ่มตรวจกราฟเดิมใหม่", "Restarted the same graph.")); }
  function randomize() { stopAuto(); graph = makeGraph(); steps = buildSteps(); stepIndex = 0; clearFeedback(shell); render(); setStatus(shell, t("สุ่มกราฟใหม่แล้ว", "Randomized a new graph.")); }

  randomize();
}
