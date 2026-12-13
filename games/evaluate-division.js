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
  t,
} from "./shared.js";

const MIN_VARIABLES = 3;
const MAX_VARIABLES = 6;
const MIN_QUERIES = 2;
const MAX_QUERIES = 6;
const MIN_RATIO = 2;
const MAX_RATIO = 6;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("คำนวณอัตราส่วน", "Evaluate Division"),
    description: t(
      "เดินตามเส้นเชื่อมอัตราส่วนในกราฟเพื่อหาค่าของคำถามทีละขั้น",
      "Follow ratio edges through a graph to answer each query step by step.",
    ),
  });
  let variables = ["a", "b", "c", "d"];
  let equations = [
    { from: "a", to: "b", value: 2 },
    { from: "b", to: "c", value: 3 },
    { from: "c", to: "d", value: 4 },
  ];
  let queries = [["a", "d"], ["d", "a"], ["b", "d"], ["a", "x"], ["c", "c"]];
  let graph = buildGraph(variables, equations);
  let selected = 0;
  let trace = [];
  let cursor = 0;
  let currentEvent = null;

  const graphHeading = element("h3", "", t("กราฟสมการ", "Equation graph"));
  const view = element("div", "evaluate-division-graph");
  const equationList = element("div", "ratio-equations");
  const queryHeading = element("h3", "", t("เลือกคำถาม", "Choose a query"));
  const queryButtons = element("div", "number-tiles ratio-queries");
  const progress = element("p", "ratio-progress");
  const explanation = element("section", "ratio-step");
  const statePanels = element("div", "ratio-state");
  const queuePanel = element("section", "ratio-state-card");
  const visitedPanel = element("section", "ratio-state-card");
  const pathPanel = element("section", "ratio-state-card");
  const queueView = element("div", "ratio-list");
  const visitedView = element("div", "ratio-list");
  const pathView = element("p", "ratio-path-value");
  const resultView = element("p", "ratio-result");
  queuePanel.append(
    element("h3", "", t("คิวที่รอตรวจ", "Queue")),
    queueView,
  );
  visitedPanel.append(
    element("h3", "", t("ตัวแปรที่พบแล้ว", "Visited variables")),
    visitedView,
  );
  pathPanel.append(
    element("h3", "", t("เส้นทางและผลคูณ", "Path and product")),
    pathView,
    resultView,
  );
  statePanels.append(queuePanel, visitedPanel, pathPanel);
  const historyHeading = element("h3", "", t("ขั้นตอนที่ผ่านไป", "Steps so far"));
  const historyView = element("div", "ratio-history");
  shell.board.append(
    graphHeading,
    view,
    equationList,
    queryHeading,
    queryButtons,
    progress,
    explanation,
    statePanels,
    historyHeading,
    historyView,
  );

  const nextButton = actionButton(t("ขั้นถัดไป","Next step"), nextStep, "button-primary");
  const restartButton = actionButton(t("เริ่มคำถามใหม่","Restart query"), restart, "button-outline");
  shell.actions.append(nextButton, restartButton);
  sidePanel(
    shell.sidebar,
    t("คูณค่าตามเส้นทาง", "Multiply along a path"),
    t("กลับทิศให้กลับเศษส่วน", "Reverse edges use reciprocals"),
    t(
      "ถ้า a/b = 2 จะได้ b/a = 1/2 เมื่อเดินย้อนเส้น ส่วนตัวแปรที่ไม่อยู่ในกราฟจะได้ -1",
      "If a/b = 2, then b/a = 1/2 when traversing backward. A variable outside the graph gives -1.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("สุ่มกราฟและคำถาม", "Randomize graph and queries"),
  );
  const variableLimit = labelledInput(
    t("จำนวนตัวแปรสูงสุด (3–6)", "Maximum variables (3–6)"),
    { type: "number", value: MAX_VARIABLES, min: MIN_VARIABLES, max: MAX_VARIABLES, step: 1 },
  );
  const queryLimit = labelledInput(
    t("จำนวนคำถามสูงสุด (2–6)", "Maximum queries (2–6)"),
    { type: "number", value: MAX_QUERIES, min: MIN_QUERIES, max: MAX_QUERIES, step: 1 },
  );
  const ratioLimit = labelledInput(
    t("ค่าอัตราส่วนสูงสุด (2–6)", "Maximum edge ratio (2–6)"),
    { type: "number", value: MAX_RATIO, min: MIN_RATIO, max: MAX_RATIO, step: 1 },
  );
  const randomHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "กราฟเชื่อมถึงกัน พร้อมคำถามย้อนเส้นทาง และอาจมีกรณีตัวแปรเดิมหรือตัวแปรที่ไม่พบ",
      "Generates a connected graph with reverse queries, plus identity or unknown-variable cases when possible.",
    ),
  );
  const randomButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply limits and randomize"),
    randomize,
    "button-outline",
  );
  settings.append(
    variableLimit.label,
    queryLimit.label,
    ratioLimit.label,
    randomHint,
    randomButton,
  );
  for (const field of [variableLimit, queryLimit, ratioLimit]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }

  const resizeObserver = new ResizeObserver(() => {
    if (view.isConnected) renderGraph();
  });
  resizeObserver.observe(view);
  prepareQuery();

  function buildGraph(names, relations) {
    const result = Object.fromEntries(names.map((name) => [name, []]));
    for (const equation of relations) {
      result[equation.from].push({ to: equation.to, weight: equation.value });
      result[equation.to].push({ to: equation.from, weight: 1 / equation.value });
    }
    return result;
  }

  function formatRatio(value) {
    if (Number.isInteger(value)) return String(value);
    return String(Number(value.toPrecision(5)));
  }

  function formatWeight(value) {
    const reciprocal = 1 / value;
    if (value < 1 && Number.isInteger(reciprocal)) return `1/${reciprocal}`;
    return formatRatio(value);
  }

  function buildTrace(start, end) {
    const events = [];
    if (!graph[start] || !graph[end]) {
      events.push({
        kind: "missing",
        title: t("ตัวแปรไม่มีในกราฟ","Variable missing"),
        message: t(
          `ไม่พบตัวแปร ${!graph[start] ? start : end} ในกราฟ จึงตอบ -1`,
          `${!graph[start] ? start : end} is not in the graph, so the answer is -1.`,
        ),
        queue: [],
        visited: [],
        path: [],
        value: null,
        answer: -1,
      });
      return events;
    }
    if (start === end) {
      events.push({
        kind: "identity",
        title: t("ตัวแปรเดียวกัน","Same variable"),
        message: t(
          `${start} / ${end} เป็นตัวแปรเดียวกัน จึงมีค่าเท่ากับ 1`,
          `${start} / ${end} is the same variable, so its value is 1.`,
        ),
        queue: [],
        visited: [start],
        path: [start],
        value: 1,
        answer: 1,
      });
      return events;
    }

    const queue = [{ node: start, value: 1, path: [start] }];
    const visited = new Set([start]);
    events.push({
      kind: "start",
      title: t("เริ่มค้นหา","Start search"),
      message: t(
        `เริ่มที่ ${start} และกำหนดผลคูณเริ่มต้นเป็น 1`,
        `Start at ${start} with an accumulated ratio of 1.`,
      ),
      queue: [...queue],
      visited: [...visited],
      currentNode: start,
      path: [start],
      value: 1,
    });

    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      const pending = queue.slice(head + 1);
      events.push({
        kind: "dequeue",
        title: t(`นำ ${current.node} ออกจากคิว`,`Dequeue ${current.node}`),
        message: t(
          `นำ ${current.node} มาตรวจ โดยเส้นทางถึงจุดนี้มีผลคูณ ${formatRatio(current.value)}`,
          `Check ${current.node}; the path so far has product ${formatRatio(current.value)}.`,
        ),
        queue: [...pending],
        visited: [...visited],
        currentNode: current.node,
        path: current.path,
        value: current.value,
      });

      for (const edge of graph[current.node]) {
        const activeEdge = { from: current.node, to: edge.to };
        if (visited.has(edge.to)) {
          events.push({
            kind: "skip",
            title: t(`ข้าม ${edge.to} ที่พบแล้ว`,`Skip visited ${edge.to}`),
            message: t(
              `${edge.to} ถูกพบแล้ว จึงข้ามเพื่อไม่วนซ้ำ`,
              `${edge.to} was already visited, so skip it to avoid a loop.`,
            ),
            queue: [...pending],
            visited: [...visited],
            currentNode: current.node,
            candidateNode: edge.to,
            activeEdge,
            path: current.path,
            value: current.value,
          });
          continue;
        }

        visited.add(edge.to);
        const next = {
          node: edge.to,
          value: current.value * edge.weight,
          path: [...current.path, edge.to],
        };
        const relation = `${current.node}/${edge.to} = ${formatWeight(edge.weight)}`;
        if (edge.to === end) {
          events.push({
            kind: "found",
            title: t(`พบ ${end}!`,`Found ${end}!`),
            message: t(
              `เดินตาม ${relation} แล้วคูณ ${formatRatio(current.value)} × ${formatWeight(edge.weight)} = ${formatRatio(next.value)} จึงได้คำตอบ`,
              `Follow ${relation}; multiply ${formatRatio(current.value)} × ${formatWeight(edge.weight)} = ${formatRatio(next.value)}.`,
            ),
            queue: [...pending],
            visited: [...visited],
            currentNode: current.node,
            candidateNode: edge.to,
            activeEdge,
            path: next.path,
            value: next.value,
            answer: next.value,
          });
          return events;
        }

        queue.push(next);
        events.push({
          kind: "discover",
          title: t(`เพิ่ม ${edge.to} เข้าคิว`,`Enqueue ${edge.to}`),
          message: t(
            `เดินตาม ${relation} แล้วคูณ ${formatRatio(current.value)} × ${formatWeight(edge.weight)} = ${formatRatio(next.value)} จากนั้นเพิ่ม ${edge.to} เข้าคิว`,
            `Follow ${relation}; multiply ${formatRatio(current.value)} × ${formatWeight(edge.weight)} = ${formatRatio(next.value)}, then enqueue ${edge.to}.`,
          ),
          queue: [...queue.slice(head + 1)],
          visited: [...visited],
          currentNode: current.node,
          candidateNode: edge.to,
          activeEdge,
          path: next.path,
          value: next.value,
        });
      }
    }

    events.push({
      kind: "unreachable",
      title: t("ไม่พบเส้นทาง","No path found"),
      message: t(
        `ตรวจคิวครบแล้วแต่ไปไม่ถึง ${end} จึงตอบ -1`,
        `The queue is exhausted without reaching ${end}, so the answer is -1.`,
      ),
      queue: [],
      visited: [...visited],
      path: [],
      value: null,
      answer: -1,
    });
    return events;
  }

  function prepareQuery() {
    const [start, end] = queries[selected];
    trace = buildTrace(start, end);
    cursor = 0;
    currentEvent = null;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t(
        `คำถาม ${start}/${end}: กด “ขั้นถัดไป” เพื่อเริ่มค้นหา`,
        `Query ${start}/${end}: press “Next step” to start searching.`,
      ),
    );
  }

  function renderGraph() {
    const positions = graphPositions();
    const maxDepth = Math.max(...[...positions.byName.values()].map((position) => position.depth));
    view.style.minHeight = `${Math.max(136, (maxDepth + 1) * 58 + 28)}px`;
    const state = currentEvent || {};
    const path = state.path || [];
    const startEnd = queries[selected];
    view.replaceChildren(...variables.map((name, index) => {
      const classes = ["ratio-node"];
      if ((state.visited || []).includes(name)) classes.push("is-visited");
      if (state.currentNode === name) classes.push("is-current");
      if (state.candidateNode === name) classes.push("is-candidate");
      if (path.includes(name)) classes.push("is-path");
      if (startEnd.includes(name)) classes.push("is-query");
      const node = element("div", classes.join(" "), name);
      node.dataset.node = name;
      const position = positions.byName.get(name);
      const left = positions.leafCount === 1
        ? 50
        : 12 + (position.x / (positions.leafCount - 1)) * 76;
      node.style.left = `${left}%`;
      node.style.top = `${position.depth * 58 + 26}px`;
      return node;
    }));

    const rect = view.getBoundingClientRect();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("ratio-edges");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);
    for (const equation of equations) {
      const fromNode = view.querySelector(`[data-node="${equation.from}"]`);
      const toNode = view.querySelector(`[data-node="${equation.to}"]`);
      const fromRect = fromNode.getBoundingClientRect();
      const toRect = toNode.getBoundingClientRect();
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(fromRect.left + fromRect.width / 2 - rect.left));
      line.setAttribute("y1", String(fromRect.top + fromRect.height / 2 - rect.top));
      line.setAttribute("x2", String(toRect.left + toRect.width / 2 - rect.left));
      line.setAttribute("y2", String(toRect.top + toRect.height / 2 - rect.top));
      const isActive = state.activeEdge && (
        (state.activeEdge.from === equation.from && state.activeEdge.to === equation.to)
        || (state.activeEdge.from === equation.to && state.activeEdge.to === equation.from)
      );
      if (isActive) line.classList.add(state.kind === "skip" ? "is-skipped" : "is-active");
      const fromIndex = path.indexOf(equation.from);
      const toIndex = path.indexOf(equation.to);
      const isPathEdge = fromIndex >= 0 && toIndex >= 0 && Math.abs(fromIndex - toIndex) === 1;
      if (isPathEdge) {
        line.classList.add("is-path");
      }
      svg.append(line);

      const label = element(
        "span",
        `ratio-edge-label${isActive ? (state.kind === "skip" ? " is-skipped" : " is-active") : ""}`,
        isActive && state.kind === "skip"
          ? t("พบแล้ว", "visited")
          : `× ${formatWeight(isPathEdge && toIndex < fromIndex ? 1 / equation.value : equation.value)}`,
      );
      label.setAttribute(
        "aria-label",
        isActive && state.kind === "skip"
          ? t(
            `${state.activeEdge.to} ถูกพบแล้ว จึงข้ามเส้นนี้`,
            `${state.activeEdge.to} was visited, so this edge is skipped`,
          )
          : isPathEdge
          ? t(
            `ตัวคูณเส้นทาง ${path[fromIndex]} ไป ${path[toIndex]}: ${formatWeight(toIndex > fromIndex ? equation.value : 1 / equation.value)}`,
            `Path multiplier ${path[fromIndex]} to ${path[toIndex]}: ${formatWeight(toIndex > fromIndex ? equation.value : 1 / equation.value)}`,
          )
          : `${equation.from}/${equation.to} = ${formatRatio(equation.value)}`,
      );
      label.style.left = `${(fromRect.left + fromRect.width / 2 + toRect.left + toRect.width / 2) / 2 - rect.left}px`;
      label.style.top = `${(fromRect.top + fromRect.height / 2 + toRect.top + toRect.height / 2) / 2 - rect.top}px`;
      view.append(label);
    }
    view.prepend(svg);
  }

  function graphPositions() {
    const children = Object.fromEntries(variables.map((name) => [name, []]));
    for (const equation of equations) children[equation.from].push(equation.to);
    const positions = new Map();
    let leafCount = 0;
    function place(name, depth) {
      const descendants = children[name];
      if (!descendants.length) {
        const x = leafCount++;
        positions.set(name, { x, depth });
        return { min: x, max: x };
      }
      const spans = descendants.map((child) => place(child, depth + 1));
      const min = spans[0].min;
      const max = spans[spans.length - 1].max;
      positions.set(name, { x: (min + max) / 2, depth });
      return { min, max };
    }
    place(variables[0], 0);
    return { byName: positions, leafCount };
  }

  function render() {
    const [start, end] = queries[selected];
    const state = currentEvent || {};
    renderGraph();
    equationList.replaceChildren(...equations.map((equation) => {
      const item = element("div", "ratio-equation");
      const forward = element("div", "ratio-equation-main");
      forward.append(
        element("span", "", `${equation.from}/${equation.to} =`),
        element("strong", "ratio-equation-weight", formatRatio(equation.value)),
      );
      item.append(
        forward,
        element(
          "p",
          "ratio-equation-reverse",
          t(
            `ย้อนทาง ${equation.to}/${equation.from} = ${formatWeight(1 / equation.value)}`,
            `Reverse ${equation.to}/${equation.from} = ${formatWeight(1 / equation.value)}`,
          ),
        ),
      );
      return item;
    }));
    queryButtons.replaceChildren(...queries.map(([from, to], index) => actionButton(
      `${from} / ${to}`,
      () => {
        selected = index;
        prepareQuery();
      },
      `choice-tile${selected === index ? " is-selected" : ""}`,
    )));
    nextButton.disabled = cursor >= trace.length;
    progress.textContent = t(
      `คำถาม ${start}/${end} · ขั้น ${cursor}/${trace.length}`,
      `Query ${start}/${end} · Step ${cursor}/${trace.length}`,
    );

    if (!currentEvent) {
      explanation.replaceChildren(
        element("p", "ratio-step-kicker", t("พร้อมเริ่ม","Ready")),
        element("h3", "", t(`หาค่า ${start}/${end}` ,`Find ${start}/${end}`)),
        element(
          "p",
          "ratio-step-note",
          t(
            `เริ่มจาก ${start} ด้วยผลคูณ 1 แล้วสำรวจเส้นเชื่อมทีละเส้น`,
            `Start at ${start} with product 1, then explore one edge at a time.`,
          ),
        ),
      );
    } else {
      explanation.replaceChildren(
        element("p", "ratio-step-kicker", currentEvent.title),
        element("h3", "", currentEvent.message),
        element(
          "p",
          "ratio-step-note",
          t(
            "ค่าบนเส้นลูกศรย้อนทิศจะเป็นส่วนกลับของสมการที่แสดงบนกราฟ",
            "Traversing an equation backward uses its reciprocal.",
          ),
        ),
      );
    }

    queueView.replaceChildren(...(state.queue || []).map((item) => element(
      "span",
      "ratio-chip",
      `${item.node} · ${formatRatio(item.value)}`,
    )));
    if (!(state.queue || []).length) {
      queueView.append(element("p", "ratio-empty", t("คิวว่าง","Queue is empty")));
    }
    visitedView.replaceChildren(...(state.visited || []).map((name) => element("span", "ratio-chip", name)));
    if (!(state.visited || []).length) {
      visitedView.append(element("p", "ratio-empty", t("ยังไม่มี","None yet")));
    }
    pathView.textContent = state.path?.length
      ? state.path.join(" → ")
      : t("ยังไม่มีเส้นทาง","No path yet");
    resultView.textContent = state.answer === undefined
      ? t("คำตอบ: ยังไม่พบ","Answer: pending")
      : `${start}/${end} = ${state.answer === -1 ? "-1" : formatRatio(state.answer)}`;

    historyView.replaceChildren(...(cursor
      ? trace.slice(0, cursor).map((step, index) => element(
        "span",
        `ratio-history-step${index === cursor - 1 ? " is-current" : ""}`,
        `${index + 1}. ${step.title}`,
      ))
      : [element("p", "ratio-empty", t("ยังไม่มีขั้นตอน","No steps yet"))]));
  }

  function nextStep() {
    if (cursor >= trace.length) return;
    currentEvent = trace[cursor];
    cursor++;
    render();
    if (currentEvent.answer !== undefined) {
      if (currentEvent.answer === -1) {
        setStatus(shell, currentEvent.message, "error");
      } else {
        setStatus(shell, currentEvent.message, "success");
        showFeedback(shell, "success", `${queries[selected][0]}/${queries[selected][1]} = ${formatRatio(currentEvent.answer)}`);
      }
    } else {
      setStatus(shell, currentEvent.message);
    }
  }

  function restart() {
    prepareQuery();
  }

  function randomize() {
    const maxVariables = variableLimit.input.valueAsNumber;
    const maxQueries = queryLimit.input.valueAsNumber;
    const maxRatio = ratioLimit.input.valueAsNumber;
    const settings = [
      {
        field: variableLimit,
        valid: Number.isInteger(maxVariables) && maxVariables >= MIN_VARIABLES && maxVariables <= MAX_VARIABLES,
        message: t("เลือกตัวแปรสูงสุดระหว่าง 3 ถึง 6","Choose a maximum of 3 to 6 variables."),
      },
      {
        field: queryLimit,
        valid: Number.isInteger(maxQueries) && maxQueries >= MIN_QUERIES && maxQueries <= MAX_QUERIES,
        message: t("เลือกคำถามสูงสุดระหว่าง 2 ถึง 6","Choose a maximum of 2 to 6 queries."),
      },
      {
        field: ratioLimit,
        valid: Number.isInteger(maxRatio) && maxRatio >= MIN_RATIO && maxRatio <= MAX_RATIO,
        message: t("เลือกอัตราส่วนสูงสุดระหว่าง 2 ถึง 6","Choose a maximum ratio from 2 to 6."),
      },
    ];
    for (const setting of settings) {
      setting.field.input.setCustomValidity(setting.valid ? "" : setting.message);
    }
    const invalid = settings.find((setting) => !setting.valid);
    if (invalid) {
      clearFeedback(shell);
      setStatus(shell, invalid.message, "error");
      invalid.field.input.reportValidity();
      return;
    }

    const variableCount = randomInteger(MIN_VARIABLES, maxVariables);
    const queryCount = randomInteger(MIN_QUERIES, maxQueries);
    variables = Array.from({ length: variableCount }, (_, index) => String.fromCharCode(97 + index));
    equations = [];
    for (let index = 1; index < variables.length; index++) {
      const parent = variables[randomInteger(0, index - 1)];
      equations.push({
        from: parent,
        to: variables[index],
        value: randomInteger(MIN_RATIO, maxRatio),
      });
    }
    graph = buildGraph(variables, equations);
    queries = [[variables[0], variables[variables.length - 1]], [variables[variables.length - 1], variables[0]]];
    if (queryCount >= 3) queries.push(["x", variables[randomInteger(0, variables.length - 1)]]);
    if (queryCount >= 4) {
      const identity = variables[randomInteger(0, variables.length - 1)];
      queries.push([identity, identity]);
    }
    while (queries.length < queryCount) {
      queries.push([
        variables[randomInteger(0, variables.length - 1)],
        variables[randomInteger(0, variables.length - 1)],
      ]);
    }
    selected = 0;
    prepareQuery();
    setStatus(
      shell,
      t(
        `สุ่มกราฟ ${variableCount} ตัวแปร พร้อม ${queryCount} คำถาม`,
        `Randomized ${variableCount} variables and ${queryCount} queries.`,
      ),
    );
  }
}
