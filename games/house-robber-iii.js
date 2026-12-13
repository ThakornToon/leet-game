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

const MAX_NODES = 15;
const MAX_VALUE = 100;
const INITIAL_NODES = new Map([
  [1, 3],
  [2, 2],
  [3, 3],
  [5, 3],
  [7, 1],
]);

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("House Robber III — ปล้นบ้านบนต้นไม้", "House Robber III — rob houses on a tree"),
    description: t(
      "เลือกโหนดเพื่อเก็บเงิน โดยห้ามเลือกโหนดที่เป็นพ่อกับลูกพร้อมกัน คำนวณจากใบไม้ย้อนขึ้นมาทีละโหนด",
      "Choose tree nodes to collect money, but never choose both a parent and its child. Compute each node from the leaves upward.",
    ),
  });

  let maxNodes = 10;
  let maxValue = 50;
  let nodes = new Map(INITIAL_NODES);
  let dp = new Map();
  let order = [];
  let steps = [];
  let stepIndex = 0;
  let chosen = new Set();

  const stats = element("div", "hr3-stats");
  const stepCount = stat(t("ขั้น", "Step"), "1 / 1");
  const latestNode = stat(t("โหนดล่าสุด", "Latest node"), "—");
  const answerValue = stat(t("เงินสูงสุด", "Maximum money"), "—");
  stats.append(stepCount.wrap, latestNode.wrap, answerValue.wrap);

  const tree = element("div", "tree-view hr3-tree");
  tree.setAttribute("role", "img");
  tree.setAttribute("aria-label", t("ต้นไม้บ้านและสถานะ DP", "House tree and DP states"));

  const stepCard = element("section", "hr3-step");
  const kicker = element("p", "hr3-kicker");
  const title = element("h3", "");
  const body = element("p", "hr3-body");
  const math = element("div", "hr3-math");
  stepCard.append(kicker, title, body, math);

  const outcome = element("section", "hr3-outcome");
  outcome.hidden = true;
  const outcomeTitle = element("h3", "", t("แผนปล้นที่เลือก", "Robbery plan"));
  const outcomeValues = element("p", "hr3-outcome-values");
  outcome.append(outcomeTitle, outcomeValues);

  shell.board.append(stats, tree, stepCard, outcome);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const restartButton = actionButton(t("เริ่ม walkthrough ใหม่", "Restart walkthrough"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มต้นไม้ใหม่", "New random tree"), makeRandomTree, "button-secondary");
  shell.actions.append(nextButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด DP", "DP idea"),
    t("แยกสถานะปล้น / ไม่ปล้น", "Track rob / skip states"),
    t(
      "rob(node) = เงินของโหนด + skip(ซ้าย) + skip(ขวา) ส่วน skip(node) = max(rob, skip) ของลูกซ้าย + max(rob, skip) ของลูกขวา คำนวณลูกก่อนพ่อ แล้วเริ่มแผนสุดท้ายจากราก",
      "rob(node) = node value + skip(left) + skip(right). skip(node) = max(rob, skip) for the left child plus the same for the right. Compute children before parents, then reconstruct the plan from the root.",
    ),
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนโหนดสูงสุด", "Maximum nodes"),
    min: 1,
    max: MAX_NODES,
    initial: maxNodes,
    onApply: (value) => {
      maxNodes = value;
      makeRandomTree();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่าเงินสูงสุดต่อโหนด", "Maximum money per node"),
    min: 0,
    max: MAX_VALUE,
    initial: maxValue,
    onApply: (value) => {
      maxValue = value;
      makeRandomTree();
    },
  });

  const formulaPanel = sidePanel(
    shell.sidebar,
    t("กติกา", "Rule"),
    t("ห้ามปล้นพ่อกับลูก", "Never rob parent and child"),
    t(
      "ถ้าปล้นโหนดนี้ ต้องข้ามลูกทั้งสองฝั่ง ถ้าข้ามโหนดนี้ ลูกแต่ละฝั่งเลือกสถานะที่ให้เงินมากกว่าได้",
      "If you rob this node, both children must be skipped. If you skip it, each child may use whichever state pays more.",
    ),
  );
  formulaPanel.append(
    element("div", "hr3-formula", "rob(v) = value(v) + skip(left) + skip(right)"),
    element("div", "hr3-formula", "skip(v) = max(rob, skip)(left) + max(rob, skip)(right)"),
  );

  function stat(label, initialValue) {
    const wrap = element("div", "hr3-stat");
    const value = element("strong", "", initialValue);
    wrap.append(element("span", "", label), value);
    return { wrap, value };
  }

  function makeRandomTree() {
    const count = randomInteger(1, maxNodes);
    nodes = randomShape(count);
    for (const id of nodes.keys()) nodes.set(id, randomInteger(0, maxValue));
    restart();
  }

  function randomShape(count) {
    const shape = new Map([[1, 0]]);
    while (shape.size < count) {
      const parents = [...shape.keys()].filter(
        (id) => id <= 7 && (!shape.has(id * 2) || !shape.has(id * 2 + 1)),
      );
      const parent = parents[randomInteger(0, parents.length - 1)];
      const openSides = [0, 1].filter((side) => !shape.has(parent * 2 + side));
      const side = openSides[randomInteger(0, openSides.length - 1)];
      shape.set(parent * 2 + side, 0);
    }
    return shape;
  }

  function restart() {
    dp = new Map();
    chosen = new Set();
    order = postorder(1);
    steps = [
      { kind: "intro" },
      ...order.map((id) => ({ kind: "node", id })),
      { kind: "plan" },
      { kind: "done" },
    ];
    stepIndex = 0;
    outcome.hidden = true;
    clearFeedback(shell);
    render();
    setStatus(shell, t("พร้อมแล้ว กด “ขั้นถัดไป” เพื่อเริ่มคำนวณ", "Ready. Press “Next step” to start computing."));
  }

  function postorder(id) {
    if (!nodes.has(id)) return [];
    return [...postorder(id * 2), ...postorder(id * 2 + 1), id];
  }

  function nextStep() {
    const step = steps[stepIndex];
    if (!step || step.kind === "done") return;

    if (step.kind === "node") calculateNode(step.id);
    if (step.kind === "plan") chosen = reconstructPlan();
    stepIndex += 1;
    render();

    if (steps[stepIndex].kind === "done") {
      const total = totalForPlan();
      const message = t(`ได้มากที่สุด ${total} จาก ${chosen.size} โหนด`, `Maximum ${total} from ${chosen.size} selected nodes.`);
      setStatus(shell, message, "success");
      showFeedback(shell, "success", message);
    } else {
      setStatus(shell, describeStep(steps[stepIndex]).title);
    }
  }

  function calculateNode(id) {
    const left = childState(id * 2);
    const right = childState(id * 2 + 1);
    dp.set(id, {
      rob: nodes.get(id) + left.skip + right.skip,
      skip: Math.max(left.rob, left.skip) + Math.max(right.rob, right.skip),
    });
  }

  function childState(id) {
    if (!nodes.has(id)) return { rob: 0, skip: 0 };
    return dp.get(id);
  }

  function reconstructPlan() {
    const result = new Set();
    function visit(id, parentRobbed = false) {
      if (!nodes.has(id)) return;
      const state = dp.get(id);
      const rob = !parentRobbed && state.rob > state.skip;
      if (rob) result.add(id);
      visit(id * 2, rob);
      visit(id * 2 + 1, rob);
    }
    visit(1);
    return result;
  }

  function totalForPlan() {
    return [...chosen].reduce((sum, id) => sum + nodes.get(id), 0);
  }

  function describeStep(step) {
    if (step.kind === "intro") {
      return {
        kicker: t("เริ่มต้น", "Start"),
        title: t("คำนวณจากใบไม้ขึ้นไป", "Work upward from the leaves"),
        body: t(
          `ต้นไม้นี้มี ${nodes.size} โหนด แต่ละโหนดมีค่าเงินของตัวเอง เริ่มจากโหนดล่างสุดก่อน เพราะค่าของพ่อขึ้นอยู่กับสถานะของลูก`,
          `This tree has ${nodes.size} nodes, each with its own value. Start with the lowest nodes because a parent's states depend on its children.`,
        ),
        formulas: [
          t("rob = เลือกโหนดนี้ → ต้องข้ามลูก", "rob = take this node → children must be skipped"),
          t("skip = ข้ามโหนดนี้ → ลูกเลือกสถานะที่ดีกว่าได้", "skip = skip this node → children may use their better state"),
        ],
      };
    }

    if (step.kind === "node") {
      const id = step.id;
      const left = childState(id * 2);
      const right = childState(id * 2 + 1);
      const robbed = nodes.get(id) + left.skip + right.skip;
      const skipped = Math.max(left.rob, left.skip) + Math.max(right.rob, right.skip);
      return {
        kicker: t(`โหนด ${id} · postorder`, `Node ${id} · postorder`),
        title: t(`ตัดสินใจที่โหนด ${id} ซึ่งมีเงิน ${nodes.get(id)}`, `Decide at node ${id}, worth ${nodes.get(id)}`),
        body: t(
          "ถ้าเลือกโหนดนี้ ต้องข้ามลูกทั้งสอง ถ้าข้ามโหนดนี้ ให้เลือกสถานะที่ดีกว่าของลูกแต่ละฝั่ง",
          "Taking this node means skipping both children. Skipping it lets each child contribute its better state.",
        ),
        formulas: [
          `${t("ปล้น", "rob")} = ${nodes.get(id)} + ${left.skip} + ${right.skip} = ${robbed}`,
          `${t("ไม่ปล้น", "skip")} = max(${left.rob}, ${left.skip}) + max(${right.rob}, ${right.skip}) = ${skipped}`,
        ],
      };
    }

    if (step.kind === "plan") {
      const answer = Math.max(dp.get(1).rob, dp.get(1).skip);
      return {
        kicker: t("สร้างแผน", "Build the plan"),
        title: t("ย้อนจากรากและเลือกสถานะที่ดีที่สุด", "Reconstruct from the root"),
        body: t(
          "ถ้าปล้นพ่อ ลูกต้องข้ามแน่นอน ถ้าไม่ปล้นพ่อ ให้ปล้นลูกเมื่อสถานะ rob ให้ผลมากกว่า skip (กรณีเท่ากันเลือกข้าม)",
          "If a parent is robbed, its child must be skipped. Otherwise, rob a child only when rob beats skip; ties choose skip.",
        ),
        formulas: [`${t("ค่าที่ดีที่สุดที่ราก", "Best value at root")} = max(${dp.get(1).rob}, ${dp.get(1).skip}) = ${answer}`],
      };
    }

    const values = [...chosen].map((id) => nodes.get(id));
    return {
      kicker: t("สรุป", "Summary"),
      title: t(`ปล้นได้สูงสุด ${totalForPlan()}`, `Maximum amount: ${totalForPlan()}`),
      body: t(
        `เลือกโหนด ${[...chosen].join(", ") || "—"} ได้เงิน ${values.join(" + ") || "0"} = ${totalForPlan()} โดยไม่มีคู่พ่อ-ลูก`,
        `Rob nodes ${[...chosen].join(", ") || "—"} for ${values.join(" + ") || "0"} = ${totalForPlan()}, with no parent-child pair.`,
      ),
      formulas: [t("ตรวจแล้วว่าโหนดที่เลือกไม่มีพ่อหรือลูกอยู่ในแผนเดียวกัน", "No selected node has its parent or child in the plan.")],
    };
  }

  function render() {
    const step = steps[stepIndex];
    const copy = describeStep(step);
    kicker.textContent = copy.kicker;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.replaceChildren(...copy.formulas.map((formula) => element("p", "", formula)));

    stepCount.value.textContent = `${stepIndex + 1} / ${steps.length}`;
    const latest = [...dp.keys()].at(-1);
    latestNode.value.textContent = latest === undefined ? "—" : `${latest}: ${dp.get(latest).rob} / ${dp.get(latest).skip}`;
    answerValue.value.textContent = step.kind === "plan" || step.kind === "done"
      ? String(Math.max(dp.get(1).rob, dp.get(1).skip))
      : "—";
    outcome.hidden = step.kind !== "plan" && step.kind !== "done";
    outcomeValues.textContent = `${[...chosen].map((id) => `${nodes.get(id)} (โหนด ${id})`).join(" + ") || "0"} = ${totalForPlan()}`;
    nextButton.disabled = step.kind === "done";
    nextButton.textContent = step.kind === "done"
      ? t("เสร็จแล้ว", "Complete")
      : step.kind === "plan"
        ? t("สร้างแผนปล้น", "Build robbery plan")
        : t("ขั้นถัดไป", "Next step");
    renderTree(step.kind === "node" ? step.id : null);
  }

  function renderTree(currentId) {
    tree.replaceChildren();
    const depth = Math.max(...[...nodes.keys()].map((id) => Math.floor(Math.log2(id))));
    for (let levelIndex = 0; levelIndex <= depth; levelIndex += 1) {
      const firstId = 2 ** levelIndex;
      const count = 2 ** levelIndex;
      const row = element("div", "tree-level tree-grid-row hr3-tree-level");
      row.style.setProperty("--tree-columns", String(count));

      for (let offset = 0; offset < count; offset += 1) {
        const id = firstId + offset;
        const slot = element("div", "hr3-tree-slot");
        if (id > 1) slot.dataset.parent = String(Math.floor(id / 2));
        if (!nodes.has(id)) {
          slot.append(element("span", "tree-node tree-placeholder", "·"));
          row.append(slot);
          continue;
        }

        const node = element("span", "tree-node hr3-node", String(nodes.get(id)));
        node.dataset.treeNode = String(id);
        if (id === currentId) node.classList.add("is-next");
        if (chosen.has(id)) node.classList.add("is-chosen");
        else if ((steps[stepIndex].kind === "plan" || steps[stepIndex].kind === "done") && !chosen.has(id)) {
          node.classList.add("is-skipped");
        }
        const state = dp.get(id);
        const states = element("div", "hr3-node-states");
        states.append(stateChip("rob", state?.rob), stateChip("skip", state?.skip));
        slot.append(node, states, element("span", "hr3-node-index", `#${id}`));
        row.append(slot);
      }
      tree.append(row);
    }
  }

  function stateChip(label, value) {
    const chip = element("span", "hr3-state");
    chip.append(element("span", "", label), element("strong", "", value === undefined ? "—" : String(value)));
    return chip;
  }

  newPuzzle();

  function newPuzzle() {
    nodes = new Map(INITIAL_NODES);
    restart();
  }
}
