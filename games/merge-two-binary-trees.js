import {
  MAX_DEPTH,
  MIN_DEPTH,
  buildMergeSteps,
  randomizeTrees,
  toLevels,
} from "./merge-two-binary-trees-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 1000;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Merge Two Binary Trees", "Merge Two Binary Trees"),
    description: t(
      "ซ้อนทับต้นไม้สองต้นทีละโหนด ถ้าตำแหน่งเดียวกันมีทั้งสองต้นให้นำค่ามาบวกกัน ถ้ามีเพียงต้นเดียวให้ยกค่านั้นมาเลย",
      "Overlay two binary trees node by node: sum overlapping values, or carry over the existing node when only one tree has it.",
    ),
  });

  let depth = 3;
  let treeA = [1, 3, 2, 5, null, null, null];
  let treeB = [2, 1, 3, null, 4, null, 7];
  let steps = buildMergeSteps(treeA, treeB);
  let stepIndex = 0;
  let autoTimer = null;

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const treesGrid = element("div", "mtbt-trees");
  const panelA = element("section", "mtbt-tree-panel");
  const panelB = element("section", "mtbt-tree-panel");
  const panelMerged = element("section", "mtbt-tree-panel is-merged");

  const labelA = element("p", "section-label", t("ต้นไม้ A", "Tree A"));
  const labelB = element("p", "section-label", t("ต้นไม้ B", "Tree B"));
  const labelMerged = element("p", "section-label", t("ต้นไม้ผลลัพธ์ (A + B)", "Merged tree (A + B)"));

  const viewA = element("div", "tree-view");
  const viewB = element("div", "tree-view");
  const viewMerged = element("div", "tree-view");

  panelA.append(labelA, viewA);
  panelB.append(labelB, viewB);
  panelMerged.append(labelMerged, viewMerged);
  treesGrid.append(panelA, panelB, panelMerged);

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการรวม (คลิกเพื่อข้ามไปขั้นนั้น)", "Merge steps (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(stepCard, treesGrid, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("ซ้อนตำแหน่งแล้วเดิน Preorder", "Overlay positions with Preorder DFS"),
    t(
      "เปรียบเทียบทีละตำแหน่งเดียวกัน: ถ้ามีทั้ง A และ B ให้สร้างโหนดค่า A+B แล้วเดินลูกซ้ายและขวาต่อ ถ้าว่างทั้งคู่ก็หยุด",
      "At each matching position: if both A and B exist, create A+B and recurse left and right; if one is null, carry over the other.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("DFS บนโหนดที่ทับซ้อน", "DFS over overlapping nodes"),
    t("เยี่ยมเฉพาะตำแหน่งที่มีโหนดอย่างน้อยหนึ่งต้น", "Visits only positions present in at least one tree."),
    [
      [t("เวลา", "Time"), "O(min(N, M))", t("เดินเฉพาะช่วงที่ต้นไม้ทับซ้อน", "Bounded by overlapping nodes")],
      [t("หน่วยความจำ", "Space"), "O(H)", t("ความลึกของต้นไม้ผลลัพธ์", "Recursion stack depth")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดความลึกสูงสุดของต้นไม้", "Set maximum tree depth"),
  );
  const depthField = labelledInput(t(`ความลึก (${MIN_DEPTH}–${MAX_DEPTH})`, `Depth (${MIN_DEPTH}–${MAX_DEPTH})`), {
    type: "number",
    value: depth,
    min: MIN_DEPTH,
    max: MAX_DEPTH,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มต้นไม้ใหม่", "Apply size & randomize"), applySettings, "button-outline");
  depthField.input.addEventListener("input", () => depthField.input.setCustomValidity(""));
  settings.append(depthField.label, applyButton);

  function applySettings() {
    const d = depthField.input.valueAsNumber;
    depthField.input.setCustomValidity(Number.isInteger(d) && d >= MIN_DEPTH && d <= MAX_DEPTH ? "" : t(`ใส่ ${MIN_DEPTH}–${MAX_DEPTH}`, `Enter ${MIN_DEPTH}–${MAX_DEPTH}`));
    if (!depthField.input.reportValidity()) return;
    stopAuto();
    depth = d;
    const next = randomizeTrees(depth);
    treeA = next.treeA;
    treeB = next.treeB;
    rebuild();
  }

  function rebuild() {
    steps = buildMergeSteps(treeA, treeB);
    stepIndex = 0;
    depthField.input.value = String(depth);
    clearFeedback(shell);
    render();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
    render();
  }

  function previousStep() {
    stopAuto();
    if (stepIndex <= 0) return;
    stepIndex -= 1;
    clearFeedback(shell);
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    const next = randomizeTrees(depth);
    treeA = next.treeA;
    treeB = next.treeB;
    rebuild();
  }

  function renderTreeView(container, arr, activeIndex, visitedSet) {
    const levels = toLevels(arr, depth);
    container.replaceChildren(
      ...levels.map((row, d) => {
        const line = element("div", "tree-level");
        const base = 2 ** d - 1;
        row.forEach((val, offset) => {
          const idx = base + offset;
          const isNull = val === null;
          const isCurrent = idx === activeIndex;
          const isVisited = visitedSet.has(idx);
          const node = element(
            "span",
            `tree-node${isNull ? " tree-placeholder" : ""}${isVisited && !isNull ? " is-selected" : ""}${isCurrent && !isNull ? " is-next" : ""}`,
            isNull ? "·" : String(val),
          );
          line.append(node);
        });
        return line;
      }),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const visited = new Set(steps.slice(1, stepIndex + 1).map((s) => s.index));

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t("เตรียมรวมต้นไม้ A และ B ทีละโหนด", "Ready to merge Tree A and Tree B node by node");
      stepBody.textContent = t(
        `มีตำแหน่งที่ต้องรวมทั้งหมด ${steps.length - 1} โหนด กด "ขั้นถัดไป" เพื่อเริ่มจากราก`,
        `${steps.length - 1} node positions to merge. Press "Next step" to start at the root.`,
      );
      stepMath.textContent = "merged = []";
    } else {
      stepKicker.textContent = done
        ? t(`สรุปผลลัพธ์ · ขั้นที่ ${stepIndex} / ${steps.length - 1}`, `Complete · Step ${stepIndex} / ${steps.length - 1}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1}`, `Step ${stepIndex} / ${steps.length - 1}`);

      if (step.mode === "both") {
        stepTitle.textContent = t(`รวมโหนด: ${step.a} + ${step.b} = ${step.result}`, `Merge node: ${step.a} + ${step.b} = ${step.result}`);
        stepBody.textContent = t("มีโหนดทั้งใน A และ B จึงนำค่ามาบวกกัน", "Both Tree A and Tree B have a node here, so add their values.");
        stepMath.textContent = `A[${step.index}] (${step.a}) + B[${step.index}] (${step.b}) = ${step.result}`;
      } else if (step.mode === "leftOnly") {
        stepTitle.textContent = t(`ยกค่าจากต้นไม้ A: ${step.a}`, `Carry over from Tree A: ${step.a}`);
        stepBody.textContent = t("ต้นไม้ B ไม่มีโหนดในตำแหน่งนี้ จึงใช้ค่าจาก A", "Tree B is empty here, so keep the node from Tree A.");
        stepMath.textContent = `A[${step.index}] (${step.a}) + null = ${step.result}`;
      } else {
        stepTitle.textContent = t(`ยกค่าจากต้นไม้ B: ${step.b}`, `Carry over from Tree B: ${step.b}`);
        stepBody.textContent = t("ต้นไม้ A ไม่มีโหนดในตำแหน่งนี้ จึงใช้ค่าจาก B", "Tree A is empty here, so keep the node from Tree B.");
        stepMath.textContent = `null + B[${step.index}] (${step.b}) = ${step.result}`;
      }

      if (done) {
        showFeedback(shell, "success", t("รวมต้นไม้ทั้งสองต้นครบทุกโหนดเรียบร้อยแล้ว", "Both trees have been merged completely."));
      }
    }

    renderTreeView(viewA, treeA, step.index, visited);
    renderTreeView(viewB, treeB, step.index, visited);
    renderTreeView(viewMerged, step.mergedSnapshot, step.index, visited);

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent =
          idx === 0
            ? t("เริ่ม", "Start")
            : `${s.a ?? "·"}+${s.b ?? "·"}=${s.result}`;
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          render();
        });
        return btn;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t("รวมต้นไม้ครบทุกโหนดแล้ว!", "All nodes merged!")
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1}`, `Step ${stepIndex} / ${steps.length - 1}`),
      done ? "success" : "",
    );
  }

  render();
}
