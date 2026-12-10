import { actionButton, createGameShell, element, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, { title: t("คำนวณอัตราส่วน", "Evaluate Division"), description: t("เดินตามเส้นเชื่อมอัตราส่วนในกราฟเพื่อหาค่าของคำถาม", "Follow ratio edges through the graph to answer each query.") });
  const graph = { a: [["b", 2]], b: [["a", .5], ["c", 3]], c: [["b", 1 / 3], ["d", 4]], d: [["c", .25]] };
  const queries = [["a", "d"], ["d", "a"], ["b", "d"], ["a", "x"]];
  let selected = 0;
  let activePath = [];
  const view = element("div", "evaluate-division-graph");
  const buttons = element("div", "number-tiles");
  const result = element("p", "target-label", t("เลือกคำถามเพื่อดูเส้นทาง", "Choose a query to see its path."));
  shell.board.append(view, buttons, result);
  shell.actions.append(actionButton(t("คำนวณอัตราส่วน", "Evaluate"), evaluate, "button-primary"));
  sidePanel(shell.sidebar, t("คูณค่าตามเส้นทาง", "Multiply along a path"), t("กลับทิศให้กลับเศษส่วน", "Reverse edges use reciprocals"), t("ถ้า a/b = 2 จะได้ b/a = 1/2 เมื่อเดินย้อนเส้น", "If a/b = 2, then b/a = 1/2 when traversing the edge backward."));

  function ratio(start, end) {
    if (start === end) return { value: 1, path: [start] };
    if (!graph[start] || !graph[end]) return { value: -1, path: [] };
    const queue = [[start, 1, [start]]];
    const seen = new Set([start]);
    for (let i = 0; i < queue.length; i++) {
      const [node, value, path] = queue[i];
      for (const [next, weight] of graph[node]) {
        if (next === end) return { value: value * weight, path: [...path, next] };
        if (!seen.has(next)) { seen.add(next); queue.push([next, value * weight, [...path, next]]); }
      }
    }
    return { value: -1, path: [] };
  }

  function render() {
    const [start, end] = queries[selected];
    view.replaceChildren(...Object.keys(graph).map((name, index) => {
      const node = element("div", `ratio-node${activePath.includes(name) ? " is-active" : ""}`, name);
      node.dataset.node = name;
      node.style.gridColumn = String(index * 2 + 1);
      return node;
    }));
    const rect = view.getBoundingClientRect();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("ratio-edges"); svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);
    for (const [from, neighbors] of Object.entries(graph)) for (const [to, weight] of neighbors) {
      if (from > to) continue;
      const a = view.querySelector(`[data-node="${from}"]`).getBoundingClientRect();
      const b = view.querySelector(`[data-node="${to}"]`).getBoundingClientRect();
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - rect.left)); line.setAttribute("y1", String(a.top + a.height / 2 - rect.top));
      line.setAttribute("x2", String(b.left + b.width / 2 - rect.left)); line.setAttribute("y2", String(b.top + b.height / 2 - rect.top));
      if (activePath.includes(from) && activePath.includes(to) && Math.abs(activePath.indexOf(from) - activePath.indexOf(to)) === 1) line.classList.add("is-active");
      svg.append(line);
      const label = element("span", "ratio-edge-label", `${from}/${to} = ${weight}`);
      label.style.left = `${(a.left + a.width / 2 + b.left + b.width / 2) / 2 - rect.left}px`;
      label.style.top = `${(a.top + b.top) / 2 - rect.top - 28}px`;
      view.append(label);
    }
    view.prepend(svg);
    buttons.replaceChildren(...queries.map(([a, b], i) => actionButton(`${a} / ${b}`, () => { selected = i; activePath = ratio(a, b).path; result.textContent = t(`เส้นทาง: ${activePath.length ? activePath.join(" → ") : "ไม่มีเส้นทาง"}`, `Path: ${activePath.length ? activePath.join(" → ") : "No path"}`); render(); }, `choice-tile${selected === i ? " is-selected" : ""}`)));
  }

  function evaluate() {
    const [a, b] = queries[selected];
    const answer = ratio(a, b); activePath = answer.path; render();
    result.textContent = `${a}/${b} = ${answer.value}`;
    setStatus(shell, answer.value === -1 ? t("ไม่มีเส้นทางเชื่อมถึงกัน", "No connecting path exists.") : t("คำนวณได้แล้ว", "Ratio evaluated."), answer.value === -1 ? "error" : "success");
    if (answer.value !== -1) showFeedback(shell, "success", t("คูณอัตราส่วนไปตามเส้นทาง", "Multiply ratios along the path."));
  }
  const resizeObserver = new ResizeObserver(() => { if (view.isConnected) render(); });
  resizeObserver.observe(view);
  render();
}
