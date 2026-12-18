import {
  actionButton,
  answerPanel,
  clearFeedback,
  createGameShell,
  element,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_ROUTES = 2;
const MAX_ROUTES = 8;
const MIN_STOPS = 3;
const MAX_STOPS = 12;

// BFS expands bus routes one level at a time; each level adds one bus.
function mountBusRoutes(root) {
  const group = (tagName, className, ...children) => {
    const node = element(tagName, className);
    node.append(...children);
    return node;
  };
  const shell = createGameShell(root, {
    title: t("เปลี่ยนสายรถให้น้อยที่สุด", "Bus Routes"),
    description: t(
      "หาเส้นทางที่ใช้รถน้อยที่สุดด้วย BFS เริ่มจากทุกสายที่ผ่านต้นทาง แล้วสำรวจสายที่เชื่อมกันผ่านป้ายร่วม",
      "Find the fewest buses with BFS. Start from every route serving the source, then explore routes connected through shared stops.",
    ),
  });

  let stopCount = 6;
  let routes = [];
  let start = 0;
  let goal = 0;
  let queue = [];
  let visitedStops = new Set();
  let visitedRoutes = new Set();
  let current = null;
  let currentRoute = null;
  let stopIndex = 0;
  let candidateRouteIndex = 0;
  let currentCandidates = [];
  let phase = "pop";
  let routesLeftInLevel = 0;
  let levelSnapshots = [];
  let stepMessage = "";
  let activeCandidateRoute = null;
  let solved = false;
  let buses = 1;

  const board = element("div", "bus-route-board");
  const graphPanel = element("section", "bus-graph-panel");
  const graphHeading = element("h3", "", t("แผนภาพกราฟ: ป้าย ↔ สายรถ", "Graph: stops ↔ routes"));
  const graphHint = element("p", "", t("เส้นเชื่อมหมายถึงสายรถผ่านป้ายนั้น · สีเขียวคือสายที่ BFS พบแล้ว", "An edge means the route serves that stop · green routes have been visited by BFS."));
  const graph = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  graph.setAttribute("class", "bus-graph");
  graph.setAttribute("role", "img");
  graphPanel.append(graphHeading, graphHint, graph);
  const processPanel = element("section", "bus-process-panel");
  const processHeading = element("h3", "", t("กำลังทำอะไรในขั้นนี้", "What happens in this step"));
  const processDetail = element("p", "", "");
  const statePanel = element("section", "bus-state-panel");
  const queueState = element("div", "bus-state-card");
  const mapState = element("div", "bus-state-card");
  const visitedState = element("div", "bus-state-card");
  statePanel.append(queueState, mapState, visitedState);
  processPanel.append(processHeading, processDetail, statePanel);
  const queueView = element("div", "bus-queue");
  const queueLabel = element("p", "module-side-description");
  const routeLegend = element("div", "bus-legend");
  const controls = element("div", "bus-controls");

  const stopField = element("label", "module-field");
  stopField.append(element("span", "", t("จำนวนป้าย (3–12)", "Number of stops (3–12)")));
  const stopInput = element("input", "module-input");
  stopInput.type = "number";
  stopInput.min = String(MIN_STOPS);
  stopInput.max = String(MAX_STOPS);
  stopInput.step = "1";
  stopInput.value = String(stopCount);
  stopField.append(stopInput);
  stopInput.addEventListener("input", () => stopInput.setCustomValidity(""));

  const routeField = element("label", "module-field");
  routeField.append(element("span", "", t("จำนวนสายรถ (2–8)", "Number of routes (2–8)")));
  const routeInput = element("input", "module-input");
  routeInput.type = "number";
  routeInput.min = String(MIN_ROUTES);
  routeInput.max = String(MAX_ROUTES);
  routeInput.step = "1";
  routeInput.value = String(MIN_ROUTES);
  routeField.append(routeInput);
  routeInput.addEventListener("input", () => routeInput.setCustomValidity(""));

  const applyButton = actionButton(t("ใช้ค่าใหม่", "Apply new setup"), applySetup, "button-outline");
  controls.append(stopField, routeField, applyButton);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const clearButton = actionButton(t("ล้างการค้นหา", "Clear search"), clearSearch, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  const previousLevelButton = actionButton(t("ชั้นก่อนหน้า", "Previous level"), previousLevel, "button-outline");

  shell.board.append(controls, graphPanel, processPanel, board, queueLabel, queueView, routeLegend);
  shell.actions.append(previousLevelButton, nextButton, autoButton, clearButton, randomButton);

  let answerCount = 0;

  const answerPanelRef = answerPanel(shell, {
    title: t("จำนวนสายรถที่ใช้", "Number of buses used"),
    label: t("สายรถ (จำนวน)", "Buses (count)"),
    placeholder: "3",
    min: 0,
    max: stopCount,
    validate: (raw) => {
      if (!solved) {
        return { ok: false, message: t("ยังไม่ถึงปลายทาง ลองขั้นถัดไปให้ครบ", "Not at the goal yet. Finish the BFS steps first.") };
      }
      const value = Number(raw);
      if (!Number.isFinite(value)) return { ok: false, message: t("กรอกจำนวนเป็นตัวเลข", "Enter the count as a number.") };
      if (value === answerCount) {
        return { ok: true, message: t(`ถูกต้อง! ใช้ ${answerCount} สายรถ`, `Correct! ${answerCount} buses.`) };
      }
      return { ok: false, message: t(`คำตอบคือ ${answerCount} สายรถ`, `The answer is ${answerCount} buses.`) };
    },
  });

  sidePanel(
    shell.sidebar,
    t("คิดแบบ BFS", "Think in BFS"),
    t("BFS ทีละจำนวนรถ", "BFS by number of buses"),
    t(
      "สร้างแผนที่ป้าย → สายรถ แล้วเริ่มคิวจากทุกสายที่ผ่านต้นทาง แต่ละชั้นของ BFS คือการขึ้นรถเพิ่มอีกหนึ่งคัน",
      "Build a stop → routes map and seed the queue with routes serving the source. Each BFS level adds one bus.",
    ),
  );

  function buildRoutes(count, stops) {
    // A route is a contiguous run of stops; runs overlap so the graph is
    // connected and the shortest path stays small. Never more routes than
    // stops, and never a route shorter than 2 stops.
    const usable = Math.min(count, stops - 1);
    const generated = [];
    const last = stops - 1;
    const step = Math.max(1, Math.floor((last + 1) / usable));
    for (let i = 0; i < usable; i += 1) {
      const from = Math.min(last - 1, i * step);
      const to = Math.min(last, from + step + 1);
      const route = [];
      for (let s = from; s <= to; s += 1) route.push(s);
      if (route.length < 2) route.push(Math.min(last, from + 1));
      generated.push(route);
    }
    // Guarantee connectivity: the first route always contains the start (0).
    generated[0] = Array.from(new Set([0, ...generated[0]])).sort((a, b) => a - b);
    // Guarantee the goal is reachable: ensure some route covers the last stop.
    if (!generated.some((route) => route.includes(last))) {
      const tail = generated[generated.length - 1];
      generated[generated.length - 1] = Array.from(new Set([last, ...tail])).sort((a, b) => a - b);
    }
    return generated.map((stopsArr, index) => ({ id: index, stops: stopsArr }));
  }

  let autoTimer = null;

  function captureLevel() {
    return {
      queue: [...queue],
      visitedStops: [...visitedStops],
      visitedRoutes: [...visitedRoutes],
      current,
      currentRoute,
      stopIndex,
      candidateRouteIndex,
      currentCandidates: [...currentCandidates],
      phase,
      routesLeftInLevel,
      stepMessage,
      activeCandidateRoute,
      solved,
      buses,
    };
  }

  function restoreLevel(snapshot) {
    queue = [...snapshot.queue];
    visitedStops = new Set(snapshot.visitedStops);
    visitedRoutes = new Set(snapshot.visitedRoutes);
    current = snapshot.current;
    currentRoute = snapshot.currentRoute;
    stopIndex = snapshot.stopIndex;
    candidateRouteIndex = snapshot.candidateRouteIndex;
    currentCandidates = [...snapshot.currentCandidates];
    phase = snapshot.phase;
    routesLeftInLevel = snapshot.routesLeftInLevel;
    stepMessage = snapshot.stepMessage;
    activeCandidateRoute = snapshot.activeCandidateRoute;
    solved = snapshot.solved;
    buses = snapshot.buses;
  }

  function previousLevel() {
    if (levelSnapshots.length <= 1) return;
    if (autoTimer) window.clearInterval(autoTimer);
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    levelSnapshots.pop();
    restoreLevel(levelSnapshots[levelSnapshots.length - 1]);
    clearFeedback(shell);
    setStatus(shell, t(`ย้อนกลับมาที่ชั้นรถ ${buses}`, `Returned to the ${buses}-bus level.`));
    render();
  }

  function regenerate() {
    if (autoTimer) window.clearInterval(autoTimer);
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    stopCount = Math.min(MAX_STOPS, Math.max(MIN_STOPS, Number(stopInput.value) || 6));
    routes = buildRoutes(Math.min(MAX_ROUTES, Math.max(MIN_ROUTES, Number(routeInput.value) || 3)), stopCount);
    start = 0;
    goal = stopCount - 1;
    resetSearch();
  }

  function applySetup() {
    const stops = stopInput.valueAsNumber;
    const count = routeInput.valueAsNumber;
    const validStops = Number.isInteger(stops) && stops >= MIN_STOPS && stops <= MAX_STOPS;
    const validRoutes = Number.isInteger(count) && count >= MIN_ROUTES && count <= MAX_ROUTES;
    stopInput.setCustomValidity(validStops ? "" : t(`ใส่จำนวนป้าย ${MIN_STOPS}–${MAX_STOPS}`, `Enter ${MIN_STOPS}–${MAX_STOPS} stops.`));
    routeInput.setCustomValidity(validRoutes ? "" : t(`ใส่จำนวนสาย ${MIN_ROUTES}–${MAX_ROUTES}`, `Enter ${MIN_ROUTES}–${MAX_ROUTES} routes.`));
    if (!stopInput.reportValidity() || !routeInput.reportValidity()) return;
    stopCount = stops;
    routes = buildRoutes(count, stops);
    start = 0;
    goal = stopCount - 1;
    resetSearch();
  }

  function resetSearch() {
    queue = [];
    visitedStops = new Set();
    visitedRoutes = new Set();
    current = null;
    currentRoute = null;
    stopIndex = 0;
    candidateRouteIndex = 0;
    phase = "pop";
    stepMessage = t("เริ่มจากทุกสายที่ผ่านป้ายต้นทาง", "Seed the queue with routes serving the source.");
    activeCandidateRoute = null;
    solved = false;
    buses = 1;
    levelSnapshots = [];
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    clearFeedback(shell);
    visitedStops.add(start);
    for (const route of routes) {
      if (route.stops.includes(start)) {
        queue.push(route.id);
        visitedRoutes.add(route.id);
      }
    }
    routesLeftInLevel = queue.length;
    levelSnapshots.push(captureLevel());
    render();
  }

  function randomize() {
    stopCount = Math.min(MAX_STOPS, 4 + Math.floor(Math.random() * (MAX_STOPS - 4 + 1)));
    stopInput.value = String(stopCount);
    routes = buildRoutes(
      Math.min(MAX_ROUTES, 3 + Math.floor(Math.random() * (MAX_ROUTES - 3 + 1))),
      stopCount,
    );
    routeInput.value = String(routes.length);
    start = 0;
    goal = stopCount - 1;
    resetSearch();
    setStatus(
      shell,
      t(`สุ่มใหม่: ${stopCount} ป้าย, ${routes.length} สายรถ`, `Randomized: ${stopCount} stops, ${routes.length} routes.`),
    );
  }

  function clearSearch() {
    resetSearch();
    setStatus(shell, t("ล้างการค้นหาแล้ว กดขั้นถัดไปเพื่อเริ่ม BFS", "Search cleared. Press Next step to start BFS."));
  }

  function nextStep() {
    if (solved) return;
    if (phase === "pop" && queue.length === 0) {
      setStatus(shell, t("คิวว่างแล้วและยังไม่ถึงปลายทาง ค้นหาไม่พบเส้นทาง", "Queue empty and goal not reached; no route exists."), "error");
      return;
    }
    if (phase === "pop") {
      currentRoute = queue.shift();
      stopIndex = 0;
      current = null;
      phase = "inspect-stop";
      activeCandidateRoute = null;
      stepMessage = t(`ดึงสาย ${currentRoute + 1} ออกจากคิว (queue.pop)`, `Remove Route ${currentRoute + 1} from the queue (queue.pop).`);
    } else if (phase === "inspect-stop") {
      const route = routes[currentRoute];
      current = route.stops[stopIndex];
      visitedStops.add(current);
      activeCandidateRoute = null;
      if (current === goal) {
        solved = true;
        answerCount = buses;
        stepMessage = t(`พบป้ายปลายทาง ${goal + 1} บนสาย ${currentRoute + 1} จึงคืนค่า ${buses}`, `Found destination stop ${goal + 1} on Route ${currentRoute + 1}; return ${buses}.`);
        setStatus(shell, t(`ถึงปลายทางด้วย ${buses} สายรถ`, `Reached the goal in ${buses} buses.`), "success");
        showFeedback(shell, "success", t(`คำตอบคือ ${buses} สายรถ`, `The answer is ${buses} buses.`));
        render();
        return;
      }
      candidateRouteIndex = 0;
      currentCandidates = routes.filter((candidate) => candidate.stops.includes(current));
      phase = "scan-route";
      stepMessage = t(`ตรวจป้าย ${current + 1} บนสาย ${currentRoute + 1}`, `Inspect stop ${current + 1} on Route ${currentRoute + 1}.`);
    } else if (phase === "scan-route") {
      const nextRoute = currentCandidates[candidateRouteIndex];
      candidateRouteIndex += 1;
      activeCandidateRoute = nextRoute.id;
      if (visitedRoutes.has(nextRoute.id)) {
        stepMessage = t(`ป้าย ${current + 1} เชื่อมกับสาย ${nextRoute.id + 1} แต่เคยพบแล้ว ข้าม`, `Stop ${current + 1} connects to Route ${nextRoute.id + 1}, already visited; skip it.`);
      } else {
        visitedRoutes.add(nextRoute.id);
        queue.push(nextRoute.id);
        stepMessage = t(`พบสาย ${nextRoute.id + 1} ที่ผ่านป้าย ${current + 1} ทำเครื่องหมาย visited แล้วใส่คิว`, `Found Route ${nextRoute.id + 1} at stop ${current + 1}; mark visited and enqueue it.`);
      }
      if (candidateRouteIndex >= currentCandidates.length) phase = "finish-stop";
    } else if (phase === "finish-stop") {
      const route = routes[currentRoute];
      stopIndex += 1;
      if (stopIndex < route.stops.length) {
        phase = "inspect-stop";
        stepMessage = t(`จบการตรวจป้าย ${current + 1} แล้ว ไปป้ายถัดไปในสายเดิม`, `Finished stop ${current + 1}; move to the next stop on this route.`);
      } else {
        routesLeftInLevel -= 1;
        if (routesLeftInLevel > 0) {
          phase = "pop";
          stepMessage = t(`จบสาย ${currentRoute + 1}; ยังมี ${routesLeftInLevel} สายในชั้นรถ ${buses} รอสำรวจ`, `Finished Route ${currentRoute + 1}; ${routesLeftInLevel} routes remain in the ${buses}-bus level.`);
        } else if (queue.length > 0) {
          buses += 1;
          routesLeftInLevel = queue.length;
          phase = "pop";
          stepMessage = t(`จบชั้นนี้แล้ว คิวที่เหลือคือการขึ้นรถคันที่ ${buses}`, `Level complete; the queued routes require bus ${buses}.`);
          levelSnapshots.push(captureLevel());
        } else {
          stepMessage = t("คิวหมดและไม่พบปลายทาง", "Queue is empty; destination is unreachable.");
          setStatus(shell, stepMessage, "error");
          render();
          return;
        }
      }
    }
    setStatus(shell, stepMessage);
    render();
  }

  function toggleAuto() {
    if (autoTimer) {
      window.clearInterval(autoTimer);
      autoTimer = null;
      autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
      return;
    }
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = window.setInterval(() => {
      if (solved) {
        window.clearInterval(autoTimer);
        autoTimer = null;
        autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
        return;
      }
      nextStep();
    }, 1400);
  }

  function render() {
    renderGraph();
    board.replaceChildren(
      ...routes.map((route, index) => {
        const chip = element("div", `bus-chip${visitedRoutes.has(route.id) ? " is-visited" : ""}`);
        const header = element("div", "bus-chip-head", t(`สาย ${index + 1}`, `Route ${index + 1}`));
        const row = element("div", "bus-chip-row");
        chip.append(header, row);
        route.stops.forEach((stop) => {
          const node = element("span", `bus-stop${stop === start ? " is-start" : ""}${stop === goal ? " is-goal" : ""}${stop === current ? " is-current" : ""}`, String(stop + 1));
          row.append(node);
        });
        chip.append(row);
        return chip;
      }),
    );

    queueLabel.textContent = t(`คิวสายรถ · รอ ${queue.length} สาย · กำลังค้นหาชั้นรถ ${buses}`, `Route queue · ${queue.length} waiting · exploring bus level ${buses}`);
    previousLevelButton.disabled = levelSnapshots.length <= 1;
    queueView.replaceChildren(
      ...queue.map((route) => element("span", "stat-chip", t(`สาย ${route + 1}`, `Route ${route + 1}`))),
    );
    queueView.className = "bus-queue";

    routeLegend.replaceChildren(
      element("span", "", t(`ป้ายที่เข้าถึงได้ ${visitedStops.size} / ${stopCount}`, `Reachable stops ${visitedStops.size} / ${stopCount}`)),
      element("span", "", t(`สายที่ขึ้นแล้ว ${visitedRoutes.size} / ${routes.length}`, `Routes used ${visitedRoutes.size} / ${routes.length}`)),
    );
    processDetail.textContent = stepMessage;
    const mapRows = Array.from({ length: stopCount }, (_, stop) => {
      const linkedRoutes = routes.filter((route) => route.stops.includes(stop));
      return group(
        "div",
        `bus-map-row${stop === current ? " is-current" : ""}`,
        element("span", "bus-map-stop", t(`ป้าย ${stop + 1}`, `Stop ${stop + 1}`)),
        element("span", "bus-map-arrow", "→"),
        element("span", "bus-map-routes", linkedRoutes.map((route) => t(`สาย ${route.id + 1}`, `R${route.id + 1}`)).join(", ")),
      );
    });
    queueState.replaceChildren(
      element("strong", "bus-state-title", t(`คิว · รถคันที่ ${buses}`, `Queue · bus ${buses}`)),
      element("p", "bus-state-caption", t("สายที่รอสำรวจตามลำดับ", "Routes waiting to be explored, in order")),
      group("div", "bus-state-values", ...queue.map((route, index) => element("span", `bus-state-token${index === 0 ? " is-next" : ""}`, t(`สาย ${route + 1}`, `R${route + 1}`)))),
    );
    mapState.replaceChildren(
      element("strong", "bus-state-title", "stopToRoutes"),
      element("p", "bus-state-caption", t("สายรถที่ผ่านแต่ละป้าย", "Routes serving each stop")),
      group("div", "bus-map-list", ...mapRows),
    );
    const visitedStopTokens = [...visitedStops].sort((a, b) => a - b).map((stop) => element("span", `bus-state-token${stop === current ? " is-active" : ""}`, t(`ป้าย ${stop + 1}`, `S${stop + 1}`)));
    const visitedRouteTokens = [...visitedRoutes].sort((a, b) => a - b).map((route) => element("span", `bus-state-token${route === currentRoute ? " is-active" : ""}`, t(`สาย ${route + 1}`, `R${route + 1}`)));
    visitedState.replaceChildren(
      element("strong", "bus-state-title", "visited"),
      element("p", "bus-state-caption", t("ป้ายและสายรถที่พบแล้ว", "Stops and routes already discovered")),
      element("strong", "bus-state-subtitle", t(`ป้าย (${visitedStops.size})`, `Stops (${visitedStops.size})`)),
      group("div", "bus-state-values", ...visitedStopTokens),
      element("strong", "bus-state-subtitle", t(`สายรถ (${visitedRoutes.size})`, `Routes (${visitedRoutes.size})`)),
      group("div", "bus-state-values", ...visitedRouteTokens),
    );
  }

  function renderGraph() {
    const ns = "http://www.w3.org/2000/svg";
    const height = Math.max(250, stopCount * 42, routes.length * 48);
    const stopX = 150;
    const routeX = 520;
    const stopY = (index) => 28 + index * (height - 56) / Math.max(1, stopCount - 1);
    const routeY = (index) => 28 + index * (height - 56) / Math.max(1, routes.length - 1);
    graph.setAttribute("viewBox", `0 0 700 ${height}`);
    graph.setAttribute("aria-label", t("กราฟเชื่อมป้ายทางซ้ายกับสายรถทางขวา", "Bipartite graph connecting stops on the left to routes on the right"));
    graph.replaceChildren();

    const stopTitle = document.createElementNS(ns, "text");
    stopTitle.setAttribute("x", "80");
    stopTitle.setAttribute("y", "18");
    stopTitle.setAttribute("class", "bus-graph-column-title");
    stopTitle.textContent = t("ป้าย", "STOPS");
    graph.append(stopTitle);
    const routeTitle = document.createElementNS(ns, "text");
    routeTitle.setAttribute("x", String(routeX - 35));
    routeTitle.setAttribute("y", "18");
    routeTitle.setAttribute("class", "bus-graph-column-title");
    routeTitle.textContent = t("สายรถ", "ROUTES");
    graph.append(routeTitle);

    routes.forEach((route) => {
      route.stops.forEach((stop) => {
        const edge = document.createElementNS(ns, "line");
        edge.setAttribute("x1", String(stopX + 14));
        edge.setAttribute("y1", String(stopY(stop)));
        edge.setAttribute("x2", String(routeX - 52));
        edge.setAttribute("y2", String(routeY(route.id)));
        edge.setAttribute("class", `bus-graph-edge${visitedRoutes.has(route.id) ? " is-visited" : ""}${route.id === currentRoute && stop === current ? " is-current" : ""}${route.id === activeCandidateRoute && stop === current ? " is-checking" : ""}`);
        graph.append(edge);
      });
    });

    for (let stop = 0; stop < stopCount; stop += 1) {
      const node = document.createElementNS(ns, "g");
      node.setAttribute("class", `bus-graph-stop${stop === start ? " is-start" : ""}${stop === goal ? " is-goal" : ""}${visitedStops.has(stop) ? " is-reached" : ""}${stop === current ? " is-current" : ""}`);
      const circle = document.createElementNS(ns, "circle");
      circle.setAttribute("cx", String(stopX));
      circle.setAttribute("cy", String(stopY(stop)));
      circle.setAttribute("r", "14");
      const label = document.createElementNS(ns, "text");
      label.setAttribute("x", String(stopX));
      label.setAttribute("y", String(stopY(stop) + 4));
      label.textContent = String(stop + 1);
      node.append(circle, label);
      graph.append(node);
    }

    routes.forEach((route) => {
      const node = document.createElementNS(ns, "g");
      const isQueued = queue.includes(route.id);
      node.setAttribute("class", `bus-graph-route${visitedRoutes.has(route.id) ? " is-visited" : ""}${isQueued ? " is-queued" : ""}${route.id === currentRoute ? " is-current" : ""}${route.id === activeCandidateRoute ? " is-checking" : ""}`);
      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", String(routeX - 52));
      rect.setAttribute("y", String(routeY(route.id) - 15));
      rect.setAttribute("width", "104");
      rect.setAttribute("height", "30");
      rect.setAttribute("rx", "10");
      const label = document.createElementNS(ns, "text");
      label.setAttribute("x", String(routeX));
      label.setAttribute("y", String(routeY(route.id) + 4));
      label.textContent = t(`สาย ${route.id + 1}`, `Route ${route.id + 1}`);
      node.append(rect, label);
      graph.append(node);
    });
  }

  regenerate();
}

export function mount(root) {
  mountBusRoutes(root);
}
