import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";
import {
  buildFrogJumpSteps,
  generateRandomStones,
  MAX_RANDOM_GAP,
  MAX_STONES,
  MIN_RANDOM_GAP,
  MIN_STONES,
  parseStonePositions,
} from "./frog-jump-core.js";

const DEFAULT_STONES = [0, 1, 3, 5, 6, 8, 12, 17];
const AUTO_DELAY_MS = 650;

export function mount(root) {
  const shell = createGameShell(root, {
    title: "Frog Jump",
    description: t(
      "ดู BFS สำรวจ state (หิน, ระยะกระโดดล่าสุด) ทีละการกระโดด พร้อมสุ่มกระดานและพาธทดสอบ",
      "Watch BFS explore (stone, last-jump) states one candidate jump at a time, with randomized boards and a test path",
    ),
  });

  let stones = DEFAULT_STONES;
  let steps = buildFrogJumpSteps(stones);
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const settings = element("section", "custom-deal module-settings fj-settings");
  settings.append(
    element("p", "section-label", t("ตั้งค่ากระดาน", "Board settings")),
    element("h2", "", t("ข้อมูลหินและค่าสุ่ม", "Stone data and random settings")),
  );

  const stonesField = labelledInput(
    t("ข้อมูลหิน (เริ่มที่ 0, เรียงเพิ่ม, 2–12 หิน)", "Stone positions (start at 0, sorted, 2–12 stones)"),
    {
      value: stones.join(","),
      placeholder: "0, 1, 3, 5, 6, 8, 12, 17",
      className: "module-input fj-stone-input",
    },
  );
  const countField = labelledInput(
    t("จำนวนหิน (2–12)", "Number of stones (2–12)"),
    { type: "number", value: 8, min: MIN_STONES, max: MAX_STONES, step: 1 },
  );
  const gapField = labelledInput(
    t("ระยะห่างสูงสุด (1–8)", "Maximum gap (1–8)"),
    { type: "number", value: 5, min: MIN_RANDOM_GAP, max: MAX_RANDOM_GAP, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "สุ่มจะใช้จำนวนหินและระยะห่างสูงสุดจากช่องนี้ สร้างหินแรกเป็น 0 และหินถัดไปเป็น 1 เสมอ",
      "Random uses the count and maximum gap here, always starting with stones 0 and 1",
    ),
  );
  const applyButton = actionButton(
    t("ใช้หินใหม่", "Use new stones"),
    applyStones,
    "button-outline",
  );
  settings.append(
    stonesField.label,
    settingsHint,
    countField.label,
    gapField.label,
    applyButton,
  );
  shell.sidebar.append(settings);

  const strategyPanel = sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("BFS + ความจำเลียนแบบ", "BFS + memoization"),
    t(
      "แต่ละ state คือ (ตำแหน่งหิน, ระยะกระโดดล่าสุด) ถ้าเจอ state เดิมไม่ต้องเดินซ้ำ",
      "Each state is (stone position, last jump length); a repeated state does not need to be explored again",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมเร็วขึ้น", "Why it is faster"),
    "",
    [
      [
        t("BFS + state", "BFS + states"),
        t("O(n²)", "O(n²)"),
        t("หิน n ตัว × ระยะ k ที่เป็นไปได้, แต่ละ state ลอง ≤ 3 กระโดด", "n stones × possible k values, with at most 3 jumps per state"),
      ],
      [
        t("DFS ที่ไม่จำ", "Unmemoized DFS"),
        t("แย่กว่า", "Worse"),
        t("อาจเดินซ้ำเส้นทางที่มี state เหมือนกัน", "May revisit paths that share the same state"),
      ],
      [
        t("การจำแนก", "Classification"),
        t("ได้/ไม่ได้", "Yes/no"),
        t("คำตอบสุดท้ายคือพบหินสุดท้ายหรือไม่", "The final answer is whether the last stone is reached"),
      ],
    ],
  );

  const nextButton = actionButton(
    t("ขั้นถัดไป", "Next step"),
    nextStep,
    "button-primary",
  );
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto-play"), toggleAuto, "button-outline");
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomize,
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  shell.actions.classList.add("fj-actions");
  shell.actions.append(nextButton, autoButton, randomButton, restartButton);
  shell.main.insertBefore(shell.actions, shell.board);

  function render() {
    const step = steps[stepIndex];
    const lastIndex = steps.length - 1;
    nextButton.disabled = stepIndex === lastIndex;
    nextButton.textContent = stepIndex === lastIndex ? t("จบ", "Done") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoRunning ? t("หยุดการเล่นอัตโนมัติ", "Stop auto-play") : t("เล่นอัตโนมัติ", "Auto-play");
    autoButton.title = t("เล่นทีละขั้นโดยอัตโนมัติ", "Advance through every step automatically");
    randomButton.title = t("สร้างกระดานใหม่ด้วยค่าที่ตั้งไว้", "Create a new board with the current settings");
    restartButton.title = t("กลับไปขั้นแรกโดยไม่เปลี่ยนข้อมูล", "Return to the first step without changing the data");

    stepCard.replaceChildren();
    stepCard.dataset.stepIndex = String(stepIndex);
    stepCard.dataset.total = String(steps.length);
    stepCard.dataset.kind = step.kind;
    stepCard.dataset.outcome = step.outcome;
    stepCard.dataset.answer = step.answer === null ? "" : String(step.answer);
    stepCard.dataset.frogIndex = String(step.frogIndex);
    stepCard.dataset.targetIndex = step.targetIndex === null ? "" : String(step.targetIndex);
    stepCard.dataset.nextK = step.nextK === null ? "" : String(step.nextK);
    stepCard.dataset.fromIndex = String(step.fromIndex);
    stepCard.dataset.fromK = String(step.fromK);
    stepCard.dataset.targetPosition = step.targetPosition === null ? "" : String(step.targetPosition);

    const kicker = element("p", "fbv-kicker fj-kicker", t("ขั้น", "Step"));
    kicker.textContent = `${kicker.textContent} ${stepIndex + 1} / ${steps.length}`;
    const title = element("h3", "fj-step-title", stepTitle(step));
    const body = element("p", "fbv-body fj-step-body", stepBody(step));
    const math = element("pre", "fbv-math fj-step-math", stepMath(step));
    stepCard.append(kicker, title, body, math);

    if (step.kind === "done") {
      const banner = element(
        "div",
        `fj-answer-banner ${step.answer ? "is-success" : "is-failure"}`,
        step.answer
          ? t("สำเร็จ — กบถึงหินสุดท้าย", "Success — the frog reached the last stone")
          : t("ไม่สำเร็จ — สำรวจครบทุก state ที่ไปถึงได้", "Failure — every reachable state was explored"),
      );
      const path = element(
        "div",
        "fj-done-path",
        step.answer
          ? `${t("เส้นทางทดสอบ", "Test path")}: ${step.successPath.map((index) => `#${index}`).join(" → ")}`
          : t("ยังไม่มีเส้นทางถึงหินสุดท้าย", "No path reaches the last stone"),
      );
      stepCard.append(banner, path);
    } else {
      stepCard.append(renderChoices(step));
    }

    const stats = element("div", "fj-stats");
    const statData = [
      [t("ทดลองกระโดด", "Jumps tried"), String(step.attempts)],
      [t("state ที่พบ", "States found"), String(step.knownStates.length)],
      [t("คิวถัดไป", "Next queue"), String(step.queue.length)],
      [t("กบอยู่ที่", "Frog is at"), String(stones[step.frogIndex] ?? 0)],
    ];
    for (const [label, value] of statData) {
      const stat = element("div", "fj-stat");
      stat.append(element("span", "fj-stat-label", label), element("strong", "", value));
      stats.append(stat);
    }
    stepCard.append(stats);

    landingStatus.replaceChildren(renderLanding(step));
    riverCard.replaceChildren(renderRiverCard(step));
    renderStateTable(step);
    statePanel.replaceChildren(renderStatePanel(step));
    renderLog();
    scrollRiverToActive();
    scrollStateTable();
  }

  function scrollRiverToActive() {
    const riverScroll = riverCard.querySelector(".fj-river-scroll");
    const active = riverCard.querySelector(".is-target, .is-frog, .is-source");
    if (!riverScroll || !active) return;
    const position = active.getBoundingClientRect().left - riverScroll.getBoundingClientRect().left + riverScroll.scrollLeft;
    riverScroll.scrollLeft = Math.max(0, position - (riverScroll.clientWidth - active.offsetWidth) / 2);
  }

  function scrollStateTable() {
    const table = tableCard.querySelector(".fj-state-table");
    const tableScroll = table?.parentElement;
    const active = table?.querySelectorAll(".is-current, .is-target");
    if (!tableScroll || !active || active.length === 0) return;
    const rects = [...active].map((cell) => cell.getBoundingClientRect());
    const minLeft = Math.min(...rects.map((rect) => rect.left));
    const maxRight = Math.max(...rects.map((rect) => rect.right));
    const padding = 12;
    let offset = tableScroll.scrollLeft;
    if (minLeft - offset < padding) offset = minLeft - padding;
    if (maxRight - offset > tableScroll.clientWidth - padding) {
      offset = maxRight - tableScroll.clientWidth + padding;
    }
    const maxOffset = tableScroll.scrollWidth - tableScroll.clientWidth;
    tableScroll.scrollLeft = Math.max(0, Math.min(offset, maxOffset));
  }

  function stepTitle(step) {
    if (step.kind === "intro") {
      return t("เริ่มที่หินตัวแรก — กระโดดแรกต้องเป็น 1 หน่วย", "Start at the first stone — the first jump must be 1 unit");
    }
    if (step.kind === "done") {
      return step.answer
        ? t("ถึงหินสุดท้าย — กบสามารถข้ามแม่น้ำ", "Reached the last stone — the frog can cross the river")
        : t("สำรวจเสร็จโดยไม่ถึงหินสุดท้าย", "Exploration finished without reaching the last stone");
    }
    if (step.outcome === "nonpositive") {
      return t(`k = ${step.nextK} ใช้ไม่ได้ — ต้องมากกว่า 0`, `k = ${step.nextK} is invalid — it must be greater than 0`);
    }
    if (step.outcome === "water") {
      return t(`ลอง k = ${step.nextK}: ตำแหน่ง ${step.targetPosition} ไม่มีหิน`, `Try k = ${step.nextK}: position ${step.targetPosition} has no stone`);
    }
    if (step.outcome === "duplicate") {
      return t(`k = ${step.nextK}: ลงหินได้ แต่ state นี้เคยพบแล้ว`, `k = ${step.nextK}: the stone is reachable, but this state was already seen`);
    }
    if (step.outcome === "finish") {
      return t(`ถึงหินสุดท้ายที่ตำแหน่ง ${step.targetPosition}`, `Reached the last stone at position ${step.targetPosition}`);
    }
    return t(`ลงหินใหม่ที่ตำแหน่ง ${step.targetPosition} ด้วย k = ${step.nextK}`, `Landed on a new stone at position ${step.targetPosition} with k = ${step.nextK}`);
  }

  function stepBody(step) {
    if (step.kind === "intro") {
      return t(
        "กบเริ่มที่หินตำแหน่ง 0 ด้วย k = 0 แตกต่างจากกติการวม เพราะกบต้องกระโดด 1 หน่วยก่อนเสมอ ขั้นตอนนี้จะเริ่ม queue ด้วย state (หิน 0, k = 0)",
        "The frog starts at position 0 with k = 0, which is a starting sentinel rather than a legal jump; the queue begins with state (stone 0, k = 0)",
      );
    }
    if (step.kind === "done") {
      if (step.answer) {
        return t(
          `พบหินสุดท้ายหลังลอง ${step.attempts} ครั้ง เส้นทางทดสอบคือ ${step.successPath.map((index) => stones[index]).join(" → ")}`,
          `Reached the last stone after ${step.attempts} attempts; the test path is ${step.successPath.map((index) => stones[index]).join(" → ")}`,
        );
      }
      return t(
        `คิวว่างแล้วหลังลอง ${step.attempts} ครั้งและพบ ${step.knownStates.length} state ทั้งหมด แต่หินสุดท้ายไม่มีทางเข้าถึง`,
        `The queue is empty after ${step.attempts} attempts and ${step.knownStates.length} known states, but the last stone is unreachable`,
      );
    }
    const targetText = step.outcome === "nonpositive"
      ? t("k ต้องมากกว่า 0 จึงจะไปข้างหน้าได้", "k must be greater than 0 to move forward")
      : step.outcome === "water"
        ? t("ตำแหน่งนั้นเป็นน้ำ ไม่มีหินให้ลง และจึงไม่สร้าง state ใหม่", "That position is water with no stone, so no new state is created")
        : step.outcome === "duplicate"
          ? t("กบลงหินได้ แต่ (หิน, k) นี้เคยค้นแล้ว ดังนั้นทางต่อจากตรงนี้ไม่จําเป็นต้องค้นซ้ำ", "The frog can land, but (stone, k) has been explored, so the same continuation does not need to be searched again")
          : t("กบลงหินได้ และสร้าง state ใหม่ที่จะเข้าคิวเพื่อใช้เป็นจุดเริ่มในการลอง k − 1, k, k + 1", "The frog lands and creates a new state that will try k − 1, k, and k + 1 from here");
    if (step.outcome === "finish") {
      return t(`จากตำแหน่ง ${stones[step.fromIndex]} กระโดด ${step.nextK} หน่วยไปถึงหินสุดท้าย`, `From position ${stones[step.fromIndex]}, a ${step.nextK}-unit jump reaches the last stone`);
    }
    return t(
      `จากหิน #${step.fromIndex} (ตำแหน่ง ${stones[step.fromIndex]}) ลอง k = ${step.nextK} หน่วย: ${targetText}`,
      `From stone #${step.fromIndex} at position ${stones[step.fromIndex]}, try k = ${step.nextK}: ${targetText}`,
    );
  }

  function stepMath(step) {
    if (step.kind === "intro") {
      return `stones = [${stones.join(", ")}]\nstate = (stone #0, k = 0)\nfirst jump = 1`;
    }
    if (step.kind === "done") {
      return step.answer
        ? `canCross = true\nattempts = ${step.attempts}\nstates = ${step.knownStates.length}\npath = ${step.successPath.map((index) => stones[index]).join(" → ")}`
        : `canCross = false\nattempts = ${step.attempts}\nstates = ${step.knownStates.length}\nqueue = empty`;
    }
    const kLine = step.fromK === 0 ? "k: 0 → 1 (first jump)" : `k: ${step.fromK} → ${step.nextK}`;
    const targetLine = `target: ${stones[step.fromIndex]} + ${step.nextK} = ${step.targetPosition}`;
    const stateLine = step.outcome === "duplicate"
      ? `state: (#${step.targetIndex}, k=${step.nextK}) already seen`
      : step.outcome === "nonpositive"
        ? "state: no positive jump"
        : step.outcome === "water"
          ? "state: no stone at target"
          : `state: (#${step.targetIndex}, k=${step.nextK})`;
    return `${kLine}\n${targetLine}\n${stateLine}`;
  }

  function renderChoices(step) {
    const choices = element("div", "fj-choices");
    choices.setAttribute("role", "list");
    choices.setAttribute("aria-label", t("ทางเลือกการกระโดด", "Jump options"));

    const values = step.kind === "jump" ? step.candidates : [1];
    const positionMap = new Map(stones.map((position, index) => [position, index]));

    for (const candidate of values) {
      const targetPosition = stones[step.fromIndex] + candidate;
      const targetIndex = positionMap.get(targetPosition) ?? null;
      const active = step.kind === "jump" && candidate === step.nextK;
      const outcome = active ? step.outcome : "inactive";
      const card = element("div", `fj-candidate is-${outcome}${active ? " is-active" : ""}`);
      card.setAttribute("role", "listitem");
      card.setAttribute(
        "aria-label",
        active
          ? t(`ทางเลือกที่กำลังพิจารณา: k = ${candidate}, ตำแหน่ง ${targetPosition}`, `Candidate under consideration: k = ${candidate}, position ${targetPosition}`)
          : t(`ทางเลือก k = ${candidate}, ตำแหน่ง ${targetPosition}`, `Candidate k = ${candidate}, position ${targetPosition}`),
      );

      const title = element(
        "strong",
        "fj-candidate-k",
        step.fromK === 0
          ? `k = ${candidate} · ${t("กระโดดแรก", "first jump")}`
          : `k = ${candidate}`,
      );
      const change = step.fromK === 0 ? "" : candidate - step.fromK;
      const changeText = change === 0 ? "= k" : change > 0 ? `+${change}` : `−${Math.abs(change)}`;
      const target = element(
        "span",
        "fj-candidate-target",
        `→ ${targetPosition}${targetIndex === null ? ` · ${t("ไม่มีหิน", "no stone")}` : ` · ${t("หิน", "stone")} #${targetIndex}`}`,
      );
      const badge = element(
        "span",
        "fj-candidate-badge",
        !active
          ? t("ยังไม่ลองในขั้นนี้", "not tried in this step")
          : outcome === "nonpositive"
            ? t("ใช้ไม่ได้: k ต้อง > 0", "invalid: k must be > 0")
            : outcome === "water"
              ? t("ตกน้ำ: ไม่มีหิน", "water: no stone")
              : outcome === "duplicate"
                ? t("เคยพบ state นี้แล้ว", "state already seen")
                : outcome === "finish"
                  ? t("ถึงหินสุดท้าย", "reached the last stone")
                  : t("ลงหินใหม่", "lands on a new stone"),
      );
      card.append(title, element("span", "fj-candidate-change", changeText), target, badge);
      choices.append(card);
    }
    return choices;
  }

  function renderLanding(step) {
    const landing = element("div", `fj-landing is-${step.kind === "done" ? (step.answer ? "success" : "failure") : step.outcome}`);
    if (step.kind === "intro") {
      landing.textContent = t("เริ่มที่หิน #0 ตำแหน่ง 0 — ตอนนี้เริ่มลอง k = 1", "Start at stone #0 at position 0 — begin by trying k = 1");
    } else if (step.kind === "done") {
      landing.textContent = step.answer
        ? t(`ถึงหินสุดท้าย #${stones.length - 1} (ตำแหน่ง ${stones.at(-1)})`, `Reached last stone #${stones.length - 1} at position ${stones.at(-1)}`)
        : t(`ยังไม่ถึงหินสุดท้าย #${stones.length - 1} (ตำแหน่ง ${stones.at(-1)})`, `Still have not reached last stone #${stones.length - 1} at position ${stones.at(-1)}`);
    } else if (step.outcome === "nonpositive") {
      landing.textContent = t(`กำลังลอง k = ${step.nextK} (≤ 0): ต้องกระโดดไปข้างหน้าเท่านั้น`, `Trying k = ${step.nextK} (≤ 0): only forward jumps are allowed`);
    } else {
      landing.textContent = step.targetIndex === null
        ? t(`จุดที่ลอง: ตำแหน่ง ${step.targetPosition} — ไม่มีหิน`, `Landing check: position ${step.targetPosition} — no stone`)
        : t(`จุดที่ลอง: หิน #${step.targetIndex} (ตำแหน่ง ${step.targetPosition}) — k = ${step.nextK}`, `Landing check: stone #${step.targetIndex} at position ${step.targetPosition} — k = ${step.nextK}`);
    }
    return landing;
  }

  function renderRiverCard(step) {
    const card = element("section", "fbv-strip-card fj-river-card");
    const head = element("div", "fbv-strip-head");
    head.append(
      element("h3", "fbv-strip-title", t("แม่น้ำและหิน", "River and stones")),
      element("span", "fbv-strip-meta", `${stones.length} ${t("หิน", "stones")} · 0 → ${stones.at(-1)}`),
    );
    const riverScroll = element("div", "fj-river-scroll");
    const river = element("div", "fj-river");
    river.setAttribute("aria-label", t("ภาพภูมิประเทศแม่น้ำ", "River landscape"));
    river.setAttribute("role", "img");

    for (let index = 0; index < stones.length; index += 1) {
      const classes = ["fj-stone"];
      if (index === 0) classes.push("is-start");
      if (index === stones.length - 1) classes.push("is-finish");
      if (step.reachedIndices.includes(index)) classes.push("is-reached");
      if (step.path.includes(index)) classes.push("is-path");
      if (step.kind === "done" && step.answer && step.successPath.includes(index)) classes.push("is-final-path");
      if (step.kind === "jump" && step.fromIndex === index) classes.push("is-source");
      if (step.kind === "jump" && step.targetIndex === index) classes.push("is-target");
      if (step.frogIndex === index) classes.push("is-frog");

      const stone = element("div", classes.join(" "));
      stone.dataset.stoneIndex = String(index);
      stone.setAttribute(
        "aria-label",
        t(`หิน #${index} ตำแหน่ง ${stones[index]}${index === 0 ? " (เริ่ม)" : index === stones.length - 1 ? " (ปลาย)" : ""}`, `Stone #${index} at position ${stones[index]}${index === 0 ? " (start)" : index === stones.length - 1 ? " (finish)" : ""}`),
      );
      stone.append(
        element("span", "fj-stone-index", `#${index}`),
        element("strong", "fj-stone-position", String(stones[index])),
        element("span", "fj-stone-name", index === 0 ? t("เริ่ม", "start") : index === stones.length - 1 ? t("สิ้นสุด", "end") : t("หิน", "stone")),
      );
      if (step.frogIndex === index) {
        const frog = element("span", "fj-frog", "🐸");
        frog.setAttribute("aria-hidden", "true");
        stone.append(frog);
      }
      river.append(stone);
    }

    riverScroll.append(river);
    card.append(head, renderLanding(step), riverScroll);
    return card;
  }

  function renderStatePanel(step) {
    const panel = element("section", "fj-state-panel");
    const head = element("div", "fj-state-head");
    head.append(
      element("h3", "", t("คิว state ถัดไป", "Next states queue")),
      element("span", "fj-state-meta", `${step.queue.length} ${t("state", "states")}`),
    );
    const chips = element("div", "fj-state-chips");
    chips.setAttribute("aria-label", t("คิว state เป็น (หิน, k)", "Queue of (stone, k) states"));
    if (step.queue.length === 0) {
      chips.append(element("span", "fj-state-empty", t("คิวว่าง — ไม่มี state ใหม่", "Queue is empty — no new states")));
    } else {
      for (const state of step.queue) {
        chips.append(element("span", "fj-state-chip", `#${state.index} · k=${state.k}`));
      }
    }
    panel.append(head, chips);
    return panel;
  }

  function renderStateTable(step) {
    tableCard.replaceChildren();
    const maxK = Math.max(1, stones.length - 1);
    const known = new Set(step.knownStates.map((state) => `${state.index},${state.k}`));
    const current = step.kind === "intro" ? { index: 0, k: 0 } : { index: step.fromIndex, k: step.fromK };
    const target = step.kind === "jump"
      ? step.targetIndex !== null
        ? { index: step.targetIndex, k: step.nextK }
        : null
      : step.kind === "done" && step.answer
        ? { index: step.targetIndex, k: step.nextK }
        : null;

    tableCard.dataset.currentState = `${current.index},${current.k}`;
    tableCard.dataset.targetState = target ? `${target.index},${target.k}` : "";

    const head = element("div", "fbv-strip-head");
    head.append(
      element("h3", "fbv-strip-title", t("ตาราง state (หิน × k)", "State table (stone × k)")),
      element("span", "fbv-strip-meta", `${step.knownStates.length} ${t("state", "states")} · k 0–${maxK}`),
    );

    const note = element(
      "p",
      "fj-table-note",
      t(
        `แต่ละแถวคือหิน และแต่ละคอลัมน์คือ k = 0–${maxK} · ✓ คือ state ที่ BFS ค้นพบแล้ว · ● คือ state ปัจจุบัน · เขียวเข้มคือ state เป้า · ช่องว่างยังไม่พบ`,
        `Each row is a stone and each column is k = 0–${maxK} · ✓ means a (stone, k) state found by BFS · ● means the current state · dark green means the target state · blank means not found yet`,
      ),
    );

    const tableScroll = element("div", "fj-table-scroll");
    const table = element("table", "fj-state-table");
    table.style.minWidth = `${110 + (maxK + 1) * 46}px`;
    table.setAttribute("aria-label", t("ตาราง state แยกตามหินและค่า k", "State table by stone and k"));

    const colgroup = document.createElement("colgroup");
    const cornerColumn = element("col", "");
    cornerColumn.style.width = "110px";
    colgroup.append(cornerColumn);
    for (let k = 0; k <= maxK; k += 1) colgroup.append(element("col", ""));
    table.prepend(colgroup);

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    const corner = element("th", "fj-state-corner", t("หิน \\ k", "Stone \\ k"));
    corner.scope = "col";
    headRow.append(corner);
    for (let k = 0; k <= maxK; k += 1) {
      const th = element("th", "", k === 0 ? "k=0" : `k=${k}`);
      th.scope = "col";
      if (k === 0) th.title = t("state เริ่ม (k = 0)", "starting state (k = 0)");
      headRow.append(th);
    }
    thead.append(headRow);

    const tbody = document.createElement("tbody");
    for (let index = 0; index < stones.length; index += 1) {
      const row = element("tr", index === stones.length - 1 ? "is-last-row" : "");
      const rowHeader = element("th", "fj-state-row", `#${index} · ${stones[index]}`);
      rowHeader.scope = "row";
      if (index === stones.length - 1) rowHeader.title = t("หินปลายทาง", "Last stone");
      row.append(rowHeader);

      for (let k = 0; k <= maxK; k += 1) {
        const isCurrent = current.index === index && current.k === k;
        const isTarget = target && target.index === index && target.k === k;
        const seen = known.has(`${index},${k}`);
        let className = "";
        let mark = "";
        let stateLabel;
        if (isCurrent) {
          className = "is-current";
          mark = "●";
          stateLabel = t("state ปัจจุบัน", "current state");
        } else if (isTarget) {
          className = "is-target";
          mark = "✓";
          stateLabel = t("state เป้า", "target state");
        } else if (seen) {
          className = "is-seen";
          mark = "✓";
          stateLabel = t("พบ state แล้ว", "state found");
        } else {
          stateLabel = t("ยังไม่พบ", "not found yet");
        }

        const cell = element("td", className, mark);
        cell.setAttribute(
          "aria-label",
          t(`หิน #${index} k=${k}: ${stateLabel}`, `Stone #${index}, k=${k}: ${stateLabel}`),
        );
        row.append(cell);
      }
      tbody.append(row);
    }

    table.append(thead, tbody);
    tableScroll.append(table);

    const legend = element("div", "fj-table-legend");
    const legendItem = (swatchClass, label) => {
      const item = element("span", "fj-legend-item");
      item.append(element("span", `fj-legend-swatch ${swatchClass}`), document.createTextNode(label));
      return item;
    };
    legend.append(
      legendItem("fj-legend-swatch is-seen", t("พบ state แล้ว", "state found")),
      legendItem("fj-legend-swatch is-current", t("state ปัจจุบัน", "current state")),
      legendItem("fj-legend-swatch is-target", t("state เป้า", "target state")),
      legendItem("fj-legend-swatch is-empty", t("ยังไม่พบ", "not found")),
    );

    tableCard.append(head, note, tableScroll, legend);
  }

  function renderLog() {
    log.replaceChildren();
    for (let index = 0; index <= stepIndex; index += 1) {
      const step = steps[index];
      const item = element("li", `fbv-log-item${index === stepIndex ? " is-current" : ""}`);
      item.append(
        element("span", "fbv-log-index", String(index + 1)),
        element("span", "fbv-log-text", logText(step)),
        element("span", "fbv-log-detail", logDetail(step)),
      );
      log.append(item);
    }
    log.scrollTop = log.scrollHeight;
  }

  function logText(step) {
    if (step.kind === "intro") return t("เริ่มที่หิน #0 ด้วย k = 0", "Start at stone #0 with k = 0");
    if (step.kind === "done") return step.answer ? t("ถึงหินสุดท้าย", "Reached the last stone") : t("สำรวจจนคิวว่าง", "Explore until the queue is empty");
    if (step.outcome === "nonpositive") return t(`ลอง k = ${step.nextK} ซึ่งไม่ถูกต้อง`, `Try k = ${step.nextK}, which is invalid`);
    if (step.outcome === "water") return t(`ตกน้ำที่ตำแหน่ง ${step.targetPosition}`, `Fall into water at position ${step.targetPosition}`);
    if (step.outcome === "duplicate") return t(`เจอ state เดิม: #${step.targetIndex}, k=${step.nextK}`, `Found an existing state: #${step.targetIndex}, k=${step.nextK}`);
    return t(`ลอง k = ${step.nextK} จากตำแหน่ง ${stones[step.fromIndex]}`, `Try k = ${step.nextK} from position ${stones[step.fromIndex]}`);
  }

  function logDetail(step) {
    if (step.kind === "intro") return "k = 0";
    if (step.kind === "done") return `${step.attempts} ${t("ครั้ง", "attempts")}`;
    return step.outcome === "water"
      ? `${step.targetPosition} = ${t("น้ำ", "water")}`
      : step.outcome === "nonpositive"
        ? t("k ต้องมากกว่า 0", "k must be greater than 0")
        : `#${step.targetIndex}, k=${step.nextK}`;
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) return;
    clearFeedback(shell);
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) finishRun();
    else setStatus(shell, `${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length}`);
  }

  function toggleAuto() {
    if (autoRunning) {
      stopAuto();
      render();
      setStatus(shell, t(
        `หยุดการเล่นอัตโนมัติ — ขั้น ${stepIndex + 1} / ${steps.length}`,
        `Auto-play paused — step ${stepIndex + 1} / ${steps.length}`,
      ));
      return;
    }
    if (stepIndex === steps.length - 1) {
      stepIndex = 0;
      clearFeedback(shell);
    }
    setStatus(shell, t("กำลังเล่นอัตโนมัติ…", "Auto-playing…"));
    autoRunning = true;
    autoTimer = window.setInterval(autoTick, AUTO_DELAY_MS);
    render();
    autoTick();
  }

  function autoTick() {
    if (!autoRunning) return;
    if (stepIndex >= steps.length - 1) {
      stopAuto();
      finishRun();
      return;
    }
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) {
      stopAuto();
      finishRun();
      return;
    }
    setStatus(shell, t(
      `กำลังเล่นอัตโนมัติ — ขั้น ${stepIndex + 1} / ${steps.length}`,
      `Auto-playing — step ${stepIndex + 1} / ${steps.length}`,
    ));
  }

  function finishRun() {
    stopAuto();
    render();
    clearFeedback(shell);
    if (steps[stepIndex].answer) {
      const message = t(
        `ข้ามแม่น้ำสำเร็จ — ใช้ ${steps[stepIndex].attempts} ครั้ง และพบ ${steps[stepIndex].knownStates.length} state`,
        `Crossed successfully — ${steps[stepIndex].attempts} attempts and ${steps[stepIndex].knownStates.length} states`,
      );
      showFeedback(shell, "success", message);
      setStatus(shell, message, "success");
    } else {
      const message = t(
        `ไม่มีทางข้ามแม่น้ำ — ลองครบทุก state (${steps[stepIndex].attempts} ครั้ง)`,
        `No crossing exists — all states were tried (${steps[stepIndex].attempts} attempts)`,
      );
      showFeedback(shell, "error", message);
      setStatus(shell, message, "error");
    }
  }

  function restart() {
    stopAuto();
    clearFeedback(shell);
    beginRound(stones, { updateField: true, status: t("เริ่มใหม่ที่ขั้นแรก", "Restarted at the first step") });
  }

  function applyStones() {
    let nextStones;
    try {
      nextStones = parseStonePositions(stonesField.input.value);
    } catch {
      stonesField.input.setCustomValidity(t(
        "ข้อมูลหินต้องมี 2–12 จำนวน เริ่มที่ 0 เป็นจำนวนเต็ม เรียงเพิ่ม และไม่เกิน 2000",
        "Stones must be 2–12 integers starting at 0, strictly increasing, and no greater than 2000",
      ));
      return;
    }
    stopAuto();
    stonesField.input.setCustomValidity("");
    beginRound(nextStones, {
      updateField: false,
      status: t(`ใช้กระดานที่มี ${nextStones.length} หิน`, `Using a board with ${nextStones.length} stones`),
    });
  }

  function randomize() {
    const count = countField.input.valueAsNumber;
    const gap = gapField.input.valueAsNumber;
    const validCount = Number.isInteger(count) && count >= MIN_STONES && count <= MAX_STONES;
    const validGap = Number.isInteger(gap) && gap >= MIN_RANDOM_GAP && gap <= MAX_RANDOM_GAP;
    countField.input.setCustomValidity(validCount ? "" : t("ใส่จำนวนเต็ม 2–12", "Enter a whole number from 2 to 12"));
    gapField.input.setCustomValidity(validGap ? "" : t("ใส่จำนวนเต็ม 1–8", "Enter a whole number from 1 to 8"));
    if (!countField.input.reportValidity() || !gapField.input.reportValidity()) return;

    stopAuto();
    const nextStones = generateRandomStones(count, gap);
    beginRound(nextStones, {
      updateField: true,
      status: t(
        `สุ่มกระดานใหม่: ${nextStones.join(" → ")}`,
        `New random board: ${nextStones.join(" → ")}`,
      ),
    });
  }

  function beginRound(nextStones, { updateField, status }) {
    stones = nextStones.slice();
    steps = buildFrogJumpSteps(stones);
    stepIndex = 0;
    if (updateField) stonesField.input.value = stones.join(",");
    stonesField.input.setCustomValidity("");
    countField.input.setCustomValidity("");
    gapField.input.setCustomValidity("");
    clearFeedback(shell);
    render();
    setStatus(shell, status);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoRunning = false;
  }

  const stepCard = element("section", "fbv-step-card fj-step-card");
  const landingStatus = element("div", "fj-landing-slot");
  const riverCard = element("section", "fj-river-slot");
  const tableCard = element("section", "fbv-strip-card fj-table-card");
  const statePanel = element("section", "fj-state-slot");
  const log = element("ol", "fj-log");

  shell.board.append(
    stepCard,
    landingStatus,
    riverCard,
    tableCard,
    statePanel,
    log,
  );

  beginRound(stones, {
    updateField: true,
    status: t("กดขั้นถัดไปเพื่อดูการลองกระโดดแรก", "Press Next step to see the first jump attempt"),
  });
}
