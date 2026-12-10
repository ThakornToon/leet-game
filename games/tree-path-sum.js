import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, randomSizeLimitControl, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem = Number(new URLSearchParams(location.search).get("problem"));

export function mount(root) {
  const allPaths = problem === 113;
  const shell = createGameShell(root, {
    title: allPaths ? t("ค้นหาเส้นทางผลรวมทั้งหมด", "Path Sum II") : t("เส้นทางรวมตามเป้า", "Path Sum"),
    description: allPaths ? t("หาเส้นทางจากรากถึงใบไม้ทุกเส้นทางที่รวมได้ตามเป้า", "Find every root-to-leaf path that matches the target.") : t("หาเส้นทางจากรากถึงใบไม้ที่รวมได้ตามเป้า", "Find a root-to-leaf path that matches the target."),
  });
  let nodes = [], path = [], target = 0, maxNodes = 31, centerTreeOnRender = true;
  const found = new Set();
  const scroller = element("div", "path-sum-scroll");
  const tree = element("div", "tree-view path-sum-tree");
  const state = element("p", "target-label");
  scroller.append(tree); shell.board.append(scroller, state);
  const history = allPaths ? document.createElement("details") : null;
  const historySummary = allPaths ? element("summary") : null;
  const historyList = allPaths ? element("ol", "subset-answer-list") : null;
  if (history) { history.className = "subset-answer-history"; history.append(historySummary, historyList); shell.board.append(history); }
  shell.actions.append(actionButton(t("ย้อนเส้นทาง", "Undo path"), undo, "button-outline"), actionButton(t("สุ่มต้นไม้ใหม่", "New tree"), reset, "button-secondary"));
  const targetPanel = sidePanel(shell.sidebar, t("เป้าหมาย", "Target"), "", t("เลือกเส้นทางจากรากไปถึงใบไม้ แล้วรวมค่าทุกโหนด", "Choose a root-to-leaf path and add every node."));
  const targetField = labelledInput(t("ผลรวมเป้าหมาย", "Target sum"), { type: "number", min: 0, value: 0 });
  targetPanel.append(targetField.label, actionButton(t("ใช้เป้าหมาย", "Apply target"), applyTarget, "button-outline"));
  randomSizeLimitControl(shell.sidebar, { label: t("จำนวนโหนดสูงสุด", "Maximum node count"), min: 7, max: 31, onApply: value => { maxNodes = value; reset(); } });

  function childrenOf(id) { return nodes.map((node, index) => node.p === id ? index : -1).filter(index => index >= 0); }
  function leafPaths(id = 0, prefix = []) {
    const next = [...prefix, id], children = childrenOf(id);
    return children.length ? children.flatMap(child => leafPaths(child, next)) : [next];
  }
  function matchingPaths() { return leafPaths().filter(candidate => candidate.reduce((sum, id) => sum + nodes[id].v, 0) === target).map(candidate => candidate.join(",")); }
  function render() {
    const maxLevel = Math.max(...nodes.map((_, id) => Math.floor(Math.log2(id + 1))));
    const columns = 2 ** maxLevel;
    tree.style.setProperty("--tree-columns", String(columns));
    tree.replaceChildren(...nodes.map((node, id) => {
      const level = Math.floor(Math.log2(id + 1)), position = id - (2 ** level - 1), span = 2 ** (maxLevel - level);
      const button = actionButton(String(node.v), () => visit(id), "tree-node");
      button.style.gridColumn = `${position * span + 1} / span ${span}`; button.style.gridRow = String(level + 1);
      button.disabled = path.includes(id) || (path.length === 0 ? node.p !== null : node.p !== path.at(-1));
      button.classList.toggle("is-selected", path.includes(id)); button.dataset.node = String(id);
      return button;
    }));
    drawConnections();
    if (centerTreeOnRender) {
      scroller.scrollLeft = Math.max(0, (tree.scrollWidth - scroller.clientWidth) / 2);
      centerTreeOnRender = false;
    }
    const sum = path.reduce((total, id) => total + nodes[id].v, 0);
    state.textContent = t(`เป้าหมาย ${target} · เส้นทาง ${path.map(id => nodes[id].v).join(" → ") || "ยังไม่เริ่ม"} · รวม ${sum}`, `Target ${target} · path ${path.map(id => nodes[id].v).join(" → ") || "not started"} · sum ${sum}`);
    if (history) {
      historySummary.textContent = t(`พบแล้ว ${found.size}/${matchingPaths().length} เส้นทาง`, `Found ${found.size}/${matchingPaths().length} paths`);
      historyList.replaceChildren(...[...found].map(key => element("li", "subset-answer-item", key.split(",").map(id => nodes[Number(id)].v).join(" → "))));
    }
  }
  function drawConnections() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tree-connections"); svg.setAttribute("aria-hidden", "true"); tree.prepend(svg);
    const width = tree.scrollWidth, height = tree.scrollHeight, bounds = tree.getBoundingClientRect();
    svg.style.width = `${width}px`; svg.style.height = `${height}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`); svg.setAttribute("preserveAspectRatio", "none");
    nodes.forEach((node, id) => {
      if (node.p === null) return;
      const parent = tree.querySelector(`[data-node="${node.p}"]`)?.getBoundingClientRect(), child = tree.querySelector(`[data-node="${id}"]`)?.getBoundingClientRect();
      if (!parent || !child) return;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(parent.left + parent.width / 2 - bounds.left + tree.scrollLeft)); line.setAttribute("y1", String(parent.top + parent.height / 2 - bounds.top + tree.scrollTop));
      line.setAttribute("x2", String(child.left + child.width / 2 - bounds.left + tree.scrollLeft)); line.setAttribute("y2", String(child.top + child.height / 2 - bounds.top + tree.scrollTop));
      if (path.includes(node.p) && path.includes(id)) line.classList.add("is-path");
      svg.append(line);
    });
  }
  function visit(id) {
    path.push(id);
    const isLeaf = childrenOf(id).length === 0;
    if (isLeaf) {
      const matches = path.reduce((sum, nodeId) => sum + nodes[nodeId].v, 0) === target;
      if (matches) {
        found.add(path.join(",")); history?.setAttribute("open", "");
        setStatus(shell, t(`พบเส้นทางผลรวม ${target}`, `Found a path summing to ${target}.`), "success");
        if (!allPaths || found.size === matchingPaths().length) showFeedback(shell, "success", allPaths ? t("พบครบทุกเส้นทางแล้ว", "All matching paths found.") : path.map(nodeId => nodes[nodeId].v).join(" + ") + " = " + target);
      } else setStatus(shell, t("ผลรวมไม่ตรงเป้า ลองเส้นทางอื่น", "That path does not match. Try another route."), "error");
    }
    render();
  }
  function undo() { path.pop(); clearFeedback(shell); render(); }
  function applyTarget() {
    const value = targetField.input.valueAsNumber;
    if (!Number.isInteger(value) || value < 0) { targetField.input.setCustomValidity(t("ใส่จำนวนเต็มตั้งแต่ 0 ขึ้นไป", "Enter a whole number of 0 or more.")); targetField.input.reportValidity(); return; }
    targetField.input.setCustomValidity(""); target = value; path = []; found.clear(); clearFeedback(shell);
    targetPanel.querySelector("h2").textContent = t(`ผลรวม ${target}`, `Sum ${target}`);
    setStatus(shell, matchingPaths().length ? t("เลือกเส้นทางจากราก", "Choose a path from the root.") : t("ไม่มีเส้นทางที่ตรงเป้าหมายนี้", "No path matches this target."), matchingPaths().length ? "info" : "error"); render();
  }
  function reset() {
    centerTreeOnRender = true;
    const count = randomInteger(Math.max(7, Math.ceil(maxNodes / 2)), maxNodes);
    nodes = Array.from({ length: count }, (_, id) => ({ v: randomInteger(1, 9), p: id === 0 ? null : Math.floor((id - 1) / 2) }));
    path = []; found.clear(); clearFeedback(shell);
    const candidate = leafPaths().at(randomInteger(0, leafPaths().length - 1)); target = candidate.reduce((sum, id) => sum + nodes[id].v, 0);
    targetField.input.value = String(target); targetPanel.querySelector("h2").textContent = t(`ผลรวม ${target}`, `Sum ${target}`); setStatus(shell, t("เลือกเส้นทางจากราก", "Choose a path from the root.")); render();
  }
  reset();
}
