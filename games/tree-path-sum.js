import { actionButton, clearFeedback, createGameShell, element, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem = Number(new URLSearchParams(location.search).get("problem"));

export function mount(root) {
  const allPaths = problem === 113;
  const shell = createGameShell(root, {
    title: allPaths ? t("ค้นหาเส้นทางผลรวมทั้งหมด", "Path Sum II") : t("เส้นทางรวมตามเป้า", "Path Sum"),
    description: allPaths ? t("ค้นหาเส้นทางจากรากถึงใบไม้ทุกเส้นทางที่มีผลรวมตรงกับเป้าหมาย", "Find every root-to-leaf path whose values sum to the target.") : t("เลือกเส้นทางจากรากถึงใบไม้ที่มีผลรวมตรงกับเป้าหมาย", "Find a root-to-leaf path whose values sum to the target."),
  });
  const nodes = allPaths
    ? [{ v: 0, p: null }, { v: 1, p: 0 }, { v: 2, p: 0 }, { v: 4, p: 1 }, { v: 5, p: 1 }, { v: 3, p: 2 }, { v: 4, p: 2 }]
    : [{ v: 5, p: null }, { v: 4, p: 0 }, { v: 8, p: 0 }, { v: 11, p: 1 }, { v: 13, p: 2 }, { v: 4, p: 2 }, { v: 7, p: 3 }, { v: 2, p: 3 }, { v: 1, p: 5 }];
  const target = allPaths ? 5 : 22;
  let path = [];
  const found = new Set();
  const tree = element("div", "tree-view");
  const state = element("p", "target-label");
  shell.board.append(tree, state);
  const history = allPaths ? document.createElement("details") : null;
  const historySummary = allPaths ? element("summary") : null;
  const historyList = allPaths ? element("ol", "subset-answer-list") : null;
  if (history) { history.className = "subset-answer-history"; history.append(historySummary, historyList); shell.board.append(history); }
  shell.actions.append(actionButton(t("ย้อนเส้นทาง", "Undo path"), undo, "button-outline"), actionButton(t("เริ่มเส้นทางใหม่", "Clear path"), clear, "button-secondary"));
  sidePanel(shell.sidebar, t("เป้าหมาย", "Target"), t("ผลรวม " + target, "Sum " + target), t("เริ่มที่ราก แล้วเลือกเฉพาะลูกของโหนดปัจจุบันจนถึงใบไม้", "Start at the root and select only children of the current node until reaching a leaf."));
  function levels() { return allPaths ? [[0], [1, 2], [3, 4, 5, 6]] : [[0], [1, 2], [3, 4, 5], [6, 7, 8]]; }
  function render() {
    tree.replaceChildren(...levels().map((level) => {
      const row = element("div", "tree-level");
      level.forEach((id) => {
        const node = nodes[id];
        const button = actionButton(String(node.v), () => visit(id), "tree-node");
        button.disabled = path.includes(id) || (path.length === 0 ? node.p !== null : node.p !== path.at(-1));
        button.classList.toggle("is-selected", path.includes(id));
        row.append(button);
      });
      return row;
    }));
    const sum = path.reduce((total, id) => total + nodes[id].v, 0);
    state.textContent = t("เป้าหมาย " + target + " · เส้นทาง " + (path.map((id) => nodes[id].v).join(" → ") || "ยังไม่เริ่ม") + " · รวม " + sum, "Target " + target + " · path " + (path.map((id) => nodes[id].v).join(" → ") || "not started") + " · sum " + sum);
    if (history) {
      historySummary.textContent = t(`เส้นทางคำตอบที่ส่งแล้ว (${found.size})`, `Submitted matching paths (${found.size})`);
      historyList.replaceChildren(...[...found].map((key) => element("li", "subset-answer-item", key.split(",").map((id) => nodes[Number(id)].v).join(" → "))));
    }
  }
  function visit(id) {
    path.push(id);
    if (!nodes.some((node) => node.p === id)) {
      const sum = path.reduce((total, index) => total + nodes[index].v, 0);
      const key = path.join(",");
      if (sum === target) {
        found.add(key);
        history?.setAttribute("open", "");
        setStatus(shell, t("พบเส้นทางผลรวม " + target, "Found a path summing to " + target + "."), "success");
        if (!allPaths || found.size === 2) showFeedback(shell, "success", allPaths ? t("พบเส้นทางครบทุกแบบแล้ว", "All matching paths found.") : path.map((index) => nodes[index].v).join(" + ") + " = " + target);
      } else setStatus(shell, t("ผลรวม " + sum + " ไม่ตรงเป้า", "Path sum " + sum + " does not match."), "error");
    }
    render();
  }
  function undo() { path.pop(); clearFeedback(shell); render(); }
  function clear() { path = []; clearFeedback(shell); setStatus(shell, t("เริ่มเลือกจากราก", "Choose a path from the root.")); render(); }
  render();
}
