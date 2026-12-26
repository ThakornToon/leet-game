import {
  DEFAULT_N,
  MAX_N,
  MIN_N,
  buildGeneratedArraySteps,
  randomizeGeneratedN,
} from "./get-max-generated-core.js?v=2";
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
} from "./shared.js?v=230";

const AUTO_DELAY_MS = 850;
const SVG_NS = "http://www.w3.org/2000/svg";

function statBox(label, value, accent = false) {
  const item = element("div", `gmg-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "gmg-stat-label", label), element("strong", "gmg-stat-value", value));
  return item;
}

function legendItem(swatchClass, label, symbol = "") {
  const item = element("span", "gmg-legend-item");
  const swatch = element("i", `gmg-swatch ${swatchClass}`, symbol);
  swatch.setAttribute("aria-hidden", "true");
  item.append(swatch, document.createTextNode(label));
  return item;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("หาค่าสูงสุดในอาเรย์ที่สร้างขึ้น", "Get Maximum in Generated Array"),
    description: t(
      "สร้างอาเรย์ nums[0..n] ตามกติกา nums[2k] = nums[k] และ nums[2k+1] = nums[k] + nums[k+1] แล้วติดตามค่าสูงสุดทีละช่อง",
      "Generate nums[0..n] using nums[2k] = nums[k] and nums[2k+1] = nums[k] + nums[k+1], tracking the maximum value step by step.",
    ),
  });

  let maxN = MAX_N;
  let n = DEFAULT_N;
  let steps = buildGeneratedArraySteps(n);
  let stepIndex = 0;
  let autoTimer = null;
  let resizeObserver = null;
  let overlayRaf = 0;

  // --- Main board ---
  const board = element("div", "gmg-board");

  const progressTrack = element("div", "gmg-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "gmg-progress-fill");
  progressTrack.append(progressFill);

  const stepCard = element("section", "gmg-step-card");
  const stepHead = element("div", "gmg-step-head");
  const stepKicker = element("span", "gmg-step-kicker", "");
  const stepCounter = element("span", "gmg-step-counter", "");
  stepHead.append(stepKicker, stepCounter);
  const stepTitle = element("h3", "gmg-step-title", "");
  const stepBody = element("p", "gmg-step-body", "");
  const stepMath = element("p", "gmg-step-math", "");
  const stepMaxRow = element("p", "gmg-step-max", "");
  stepCard.append(progressTrack, stepHead, stepTitle, stepBody, stepMath, stepMaxRow);

  const statsRow = element("div", "gmg-stats");

  const arrayCard = element("section", "gmg-array-card");
  const arrayHead = element("div", "gmg-array-head");
  const arrayTitle = element("h3", "gmg-card-title", t("อาเรย์ nums[0..n]", "Array nums[0..n]"));
  const arrayMeta = element("span", "gmg-array-meta", "");
  arrayHead.append(arrayTitle, arrayMeta);

  const legend = element("div", "gmg-legend");
  legend.append(
    legendItem("is-parent", t("ช่องต้นทาง", "Source")),
    legendItem("is-current", t("กำลังคำนวณ", "Current")),
    legendItem("is-max", t("ค่าสูงสุด", "Max"), "★"),
    legendItem("is-empty", t("ยังไม่คำนวณ", "Pending"), "·"),
  );

  const arrayWrap = element("div", "gmg-array-wrap");
  const arrayRow = element("div", "gmg-array-row");
  arrayRow.setAttribute("role", "group");
  arrayRow.setAttribute("aria-label", t("ค่าในอาเรย์ nums", "Values in array nums"));
  const arrayOverlay = svgEl("svg", {
    class: "gmg-array-overlay",
    "aria-hidden": "true",
    focusable: "false",
  });
  arrayWrap.append(arrayRow, arrayOverlay);

  const arrayHint = element(
    "p",
    "gmg-hint",
    t(
      "คลิกที่ช่องที่มีค่าแล้ว (i ≥ 2) เพื่อกระโดดไปขั้นที่คำนวณช่องนั้น",
      "Click any generated cell (i ≥ 2) to jump directly to its step.",
    ),
  );
  arrayCard.append(arrayHead, legend, arrayWrap, arrayHint);

  const logSection = element("section", "gmg-log-section");
  const logTitle = element(
    "p",
    "gmg-log-title",
    t("ลำดับดัชนี (คลิกเพื่อข้ามไปขั้นนั้น)", "Index history (click to jump)"),
  );
  const logList = element("div", "gmg-log-list");
  logSection.append(logTitle, logList);

  board.append(stepCard, statsRow, arrayCard, logSection);
  shell.board.append(board);

  // --- Standard walkthrough actions (UX_UI_STANDARD.md §3.1) ---
  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  // --- Sidebar (stationary, never sticky) ---
  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("สร้างค่าตามดัชนีคู่และคี่", "Parity-based recurrence"),
    t(
      "เริ่มจาก nums[0]=0, nums[1]=1 จากนั้นเติมตำแหน่ง i=2..n โดยอ้างอิงจากตำแหน่ง k = ⌊i/2⌋ (และ k+1 เมื่อ i เป็นคี่) พร้อมอัปเดตค่าสูงสุดทุกขั้น",
      "Initialize nums[0]=0, nums[1]=1, then fill i=2..n from k = ⌊i/2⌋ (and k+1 when i is odd) while tracking the running maximum.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานค่า n", "Set upper bound for n"),
  );
  const maxNField = labelledInput(
    t(`เพดานค่า n (${MIN_N}–${MAX_N})`, `Upper bound for n (${MIN_N}–${MAX_N})`),
    { type: "number", value: maxN, min: MIN_N, max: MAX_N, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ค่าที่กรอกคือขอบเขตบนของการสุ่ม (ช่วงจริง ${MIN_N} ถึงเพดาน) ทั้งปุ่ม “ใช้ค่าและสุ่มใหม่” และ “สุ่มพารามิเตอร์” จะใช้เพดานนี้จนกว่าคุณจะเปลี่ยนค่า`,
      `The value is an upper bound (randomized between ${MIN_N} and this ceiling). Both “Apply and randomize” and “Randomize parameters” keep this ceiling until you change it.`,
    ),
  );
  const settingsStatus = element("p", "gmg-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  const applySettingsButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    applySettings,
    "button-outline",
  );
  settings.append(maxNField.label, settingsHint, applySettingsButton, settingsStatus);

  maxNField.input.addEventListener("input", () => maxNField.input.setCustomValidity(""));
  maxNField.input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applySettings();
    }
  });

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("คำนวณทีละช่อง 1 รอบ", "Linear DP pass"),
    t("แต่ละดัชนีคำนวณได้ใน O(1) จากช่องก่อนหน้า", "Each index takes O(1) from earlier entries."),
    [
      [t("เวลา", "Time"), "O(n)", t("วนลูป i = 2..n", "Loop i = 2..n")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("อาเรย์ nums ขนาด n+1", "Array of size n+1")],
    ],
  );

  // --- Helpers ---
  function updateSettingsStatus(customNote = "") {
    settingsStatus.textContent = customNote || t(
      `เพดานปัจจุบัน: ≤ ${maxN} · ค่า n ตอนนี้: ${n}`,
      `Current ceiling: ≤ ${maxN} · active n: ${n}`,
    );
  }

  function rebuild(note = "") {
    steps = buildGeneratedArraySteps(n);
    stepIndex = 0;
    clearFeedback(shell);
    updateSettingsStatus(note);
    render();
  }

  function applySettings() {
    const rawValue = maxNField.input.value.trim();
    const nextMaxN = Number(rawValue);
    const valid =
      rawValue !== "" &&
      Number.isInteger(nextMaxN) &&
      nextMaxN >= MIN_N &&
      nextMaxN <= MAX_N;

    maxNField.input.setCustomValidity(
      valid
        ? ""
        : t(
          `ใส่จำนวนเต็มตั้งแต่ ${MIN_N} ถึง ${MAX_N}`,
          `Enter a whole number from ${MIN_N} to ${MAX_N}.`,
        ),
    );
    if (!maxNField.input.reportValidity()) return;

    stopAuto();
    maxN = nextMaxN;
    const prevN = n;
    n = randomizeGeneratedN(maxN, n);
    const note = prevN === n
      ? t(
        `ตั้งเพดาน ≤ ${maxN} แล้ว · ค่า n = ${n}`,
        `Ceiling set to ≤ ${maxN} · n = ${n}`,
      )
      : t(
        `สุ่มใหม่แล้ว: n = ${n} (เดิม ${prevN}, เพดาน ≤ ${maxN})`,
        `Randomized: n = ${n} (was ${prevN}, ceiling ≤ ${maxN})`,
      );
    rebuild(note);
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
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    clearFeedback(shell);
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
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
    const prevN = n;
    n = randomizeGeneratedN(maxN, n);
    const note = prevN === n
      ? t(
        `เพดาน ≤ ${maxN} มีค่าเดียวคือ n = ${n}`,
        `Ceiling ≤ ${maxN} only allows n = ${n}`,
      )
      : t(
        `สุ่มใหม่แล้ว: n = ${n} (เดิม ${prevN}, เพดาน ≤ ${maxN})`,
        `Randomized: n = ${n} (was ${prevN}, ceiling ≤ ${maxN})`,
      );
    rebuild(note);
  }

  function drawArrows(step) {
    if (!arrayWrap.isConnected) return;
    const wrapRect = arrayWrap.getBoundingClientRect();
    if (wrapRect.width === 0 || wrapRect.height === 0) return;

    arrayOverlay.setAttribute("viewBox", `0 0 ${wrapRect.width} ${wrapRect.height}`);
    arrayOverlay.setAttribute("width", String(wrapRect.width));
    arrayOverlay.setAttribute("height", String(wrapRect.height));
    arrayOverlay.replaceChildren();

    if (step.kind !== "gen") return;
    const targetNode = arrayRow.querySelector(`[data-index="${step.i}"]`);
    if (!targetNode) return;

    const defs = svgEl("defs");
    const marker = svgEl("marker", {
      id: "gmg-arrow-head",
      viewBox: "0 0 10 10",
      refX: "8",
      refY: "5",
      markerWidth: "6",
      markerHeight: "6",
      orient: "auto",
    });
    marker.append(svgEl("path", { d: "M 0 1.5 L 8.5 5 L 0 8.5 z", class: "gmg-arrow-marker" }));
    defs.append(marker);
    arrayOverlay.append(defs);

    const tRect = targetNode.getBoundingClientRect();
    const tx = tRect.left + tRect.width / 2 - wrapRect.left;
    const ty = tRect.top - wrapRect.top + 2;

    step.parents.forEach((pIdx, order) => {
      const parentNode = arrayRow.querySelector(`[data-index="${pIdx}"]`);
      if (!parentNode) return;
      const pRect = parentNode.getBoundingClientRect();
      const px = pRect.left + pRect.width / 2 - wrapRect.left;
      const py = pRect.top - wrapRect.top + 2;
      const endX = tx + (step.parents.length === 2 ? (order === 0 ? -6 : 6) : 0);
      const lift = Math.min(34, Math.max(18, Math.abs(endX - px) * 0.14 + Math.abs(ty - py) * 0.12));
      const c1x = px;
      const c1y = Math.min(py, ty) - lift;
      const c2x = endX;
      const c2y = Math.min(py, ty) - lift;
      const path = svgEl("path", {
        d: `M ${px} ${py} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${endX} ${ty}`,
        class: "gmg-arrow-line",
        "marker-end": "url(#gmg-arrow-head)",
      });
      arrayOverlay.append(path);
    });
  }

  function scheduleArrows(step) {
    if (overlayRaf) cancelAnimationFrame(overlayRaf);
    overlayRaf = requestAnimationFrame(() => {
      overlayRaf = 0;
      drawArrows(step);
    });
  }

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    const done = stepIndex === total - 1;
    const percentage = total > 1 ? ((stepIndex + 1) / total) * 100 : 100;

    progressFill.style.width = `${percentage}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));

    stepCounter.textContent = t(
      `ขั้นที่ ${stepIndex + 1} / ${total}`,
      `Step ${stepIndex + 1} / ${total}`,
    );

    statsRow.replaceChildren(
      statBox(t("ค่า n", "n"), String(n)),
      statBox(t("เพดานสุ่ม", "Ceiling"), `≤ ${maxN}`),
      statBox(t("ดัชนี i", "Index i"), step.i >= 0 ? String(step.i) : "—"),
      statBox(t("ค่า nums[i]", "nums[i]"), step.kind === "gen" ? String(step.val) : "—"),
      statBox(t("ค่าสูงสุด (Max)", "Max value"), String(step.maxVal), done || step.isNewMax),
    );

    arrayMeta.textContent = t(
      `ยาว ${n + 1} ช่อง · สุ่มในช่วง ${MIN_N}–${maxN}`,
      `Length ${n + 1} · random range ${MIN_N}–${maxN}`,
    );

    if (step.kind === "intro") {
      stepKicker.className = "gmg-step-kicker is-intro";
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(
        `ตั้งค่าเริ่มต้น nums[0] = 0, nums[1] = 1 (n = ${n})`,
        `Initialized nums[0] = 0, nums[1] = 1 (n = ${n})`,
      );
      stepBody.textContent = t(
        `กด “ขั้นถัดไป” เพื่อคำนวณ nums[2] ถึง nums[${n}] ทีละช่องตามกติกาเลขคู่และเลขคี่`,
        `Press “Next step” to compute nums[2] through nums[${n}] using the even/odd index rules.`,
      );
      stepMath.textContent = "nums[0] = 0,  nums[1] = 1";
      stepMaxRow.className = "gmg-step-max";
      stepMaxRow.textContent = t(
        `ค่าสูงสุดเริ่มต้น: max = ${step.maxVal} (จาก nums[1])`,
        `Initial maximum: max = ${step.maxVal} (from nums[1])`,
      );
    } else if (step.kind === "gen") {
      const { half, isEven, i, val, prevMaxVal, maxVal, isNewMax } = step;
      stepKicker.className = `gmg-step-kicker ${isEven ? "is-even" : "is-odd"}`;
      stepKicker.textContent = isEven
        ? t(`i = ${i} (เลขคู่: 2×${half})`, `i = ${i} (even: 2×${half})`)
        : t(`i = ${i} (เลขคี่: 2×${half}+1)`, `i = ${i} (odd: 2×${half}+1)`);
      stepTitle.textContent = `nums[${i}] = ${val}`;
      stepBody.textContent = isEven
        ? t(
          `i = ${i} เป็นเลขคู่ จึงคัดลอกค่าจากช่องต้นทาง nums[${half}] มาใส่โดยตรง`,
          `i = ${i} is even, so copy directly from source cell nums[${half}].`,
        )
        : t(
          `i = ${i} เป็นเลขคี่ จึงนำช่องต้นทางสองช่อง nums[${half}] + nums[${half + 1}] มาบวกกัน`,
          `i = ${i} is odd, so add source cells nums[${half}] + nums[${half + 1}].`,
        );
      stepMath.textContent = isEven
        ? `nums[${i}] = nums[${half}] = ${val}`
        : `nums[${i}] = nums[${half}] + nums[${half + 1}] = ${step.nums[half]} + ${step.nums[half + 1]} = ${val}`;
      stepMaxRow.className = `gmg-step-max${isNewMax ? " is-new-max" : ""}`;
      stepMaxRow.textContent = isNewMax
        ? t(
          `อัปเดตค่าสูงสุดใหม่! max(${prevMaxVal}, ${val}) = ${maxVal}`,
          `New maximum! max(${prevMaxVal}, ${val}) = ${maxVal}`,
        )
        : t(
          `ค่าสูงสุดคงเดิม: max(${prevMaxVal}, ${val}) = ${maxVal}`,
          `Maximum unchanged: max(${prevMaxVal}, ${val}) = ${maxVal}`,
        );
    } else {
      const idxText = step.maxIndices.map((idx) => `nums[${idx}]`).join(", ");
      stepKicker.className = "gmg-step-kicker is-done";
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(
        `ค่าสูงสุดในอาเรย์คือ ${step.maxVal}`,
        `Maximum value in the array is ${step.maxVal}`,
      );
      stepBody.textContent = t(
        `สร้างครบทั้ง ${n + 1} ช่องแล้ว ค่าสูงสุดพบที่ตำแหน่ง ${idxText}`,
        `All ${n + 1} entries are filled. The maximum occurs at ${idxText}.`,
      );
      stepMath.textContent = `max(nums[0..${n}]) = ${step.maxVal}`;
      stepMaxRow.className = "gmg-step-max is-new-max";
      stepMaxRow.textContent = t(
        `คำตอบ: ${step.maxVal}`,
        `Answer: ${step.maxVal}`,
      );
      showFeedback(
        shell,
        "success",
        t(
          `สรุป: ค่าสูงสุดของอาเรย์ (n = ${n}) คือ ${step.maxVal}`,
          `Summary: maximum value for n = ${n} is ${step.maxVal}.`,
        ),
      );
    }

    const fragment = document.createDocumentFragment();
    step.nums.forEach((v, idx) => {
      const isCurrent = step.kind === "gen" && idx === step.i;
      const isParent = step.kind === "gen" && step.parents.includes(idx);
      const isMax = v !== null && (done || step.kind !== "intro") && step.maxIndices.includes(idx);
      const isGenerated = idx >= 2 && v !== null;

      const classes = ["gmg-slot"];
      if (v === null) classes.push("is-empty");
      if (isParent) classes.push("is-parent");
      if (isCurrent) classes.push("is-current");
      if (isMax && (done || isCurrent || idx === 1)) classes.push("is-max");

      const slot = element(isGenerated ? "button" : "div", classes.join(" "));
      slot.dataset.index = String(idx);
      if (isGenerated) {
        slot.type = "button";
        const jumpIdx = idx - 1;
        slot.addEventListener("click", () => {
          stopAuto();
          stepIndex = jumpIdx;
          clearFeedback(shell);
          render();
        });
      }

      if (isMax && (done || v === step.maxVal)) {
        slot.append(element("span", "gmg-slot-star", "★"));
      }
      slot.append(
        element("strong", "gmg-slot-val", v === null ? "·" : String(v)),
        element("span", "gmg-slot-idx", `[${idx}]`),
      );
      const label = v === null
        ? t(`nums[${idx}] ยังไม่คำนวณ`, `nums[${idx}] not computed yet`)
        : t(
          `nums[${idx}] = ${v}${isParent ? " (ช่องต้นทาง)" : ""}${isCurrent ? " (กำลังคำนวณ)" : ""}${v === step.maxVal ? " (ค่าสูงสุด)" : ""}`,
          `nums[${idx}] = ${v}${isParent ? " (source)" : ""}${isCurrent ? " (current)" : ""}${v === step.maxVal ? " (maximum)" : ""}`,
        );
      slot.setAttribute("aria-label", label);
      slot.title = label;
      fragment.append(slot);
    });
    arrayRow.replaceChildren(fragment);

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element(
          "button",
          `gmg-log-chip${idx === stepIndex ? " is-current" : ""}${s.isNewMax ? " is-new-max" : ""}`,
        );
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "gen") btn.textContent = `[${s.i}]=${s.val}`;
        else btn.textContent = t("สรุป", "Result");
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          if (idx < steps.length - 1) clearFeedback(shell);
          render();
        });
        return btn;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done && autoTimer === null;
    autoButton.textContent = autoTimer !== null
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");

    setStatus(
      shell,
      done
        ? t(`สรุปเสร็จสิ้น · ค่าสูงสุด = ${step.maxVal} (n = ${n})`, `Done · Max = ${step.maxVal} (n = ${n})`)
        : t(`ขั้นที่ ${stepIndex + 1} / ${total} · n = ${n} (เพดาน ≤ ${maxN}) · Max: ${step.maxVal}`, `Step ${stepIndex + 1} / ${total} · n = ${n} (ceiling ≤ ${maxN}) · Max: ${step.maxVal}`),
      done ? "success" : "",
    );

    scheduleArrows(step);
  }

  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(() => {
      if (!shell.main.isConnected) {
        resizeObserver.disconnect();
        return;
      }
      scheduleArrows(steps[stepIndex]);
    });
    resizeObserver.observe(arrayWrap);
  }

  const onKeyDown = (event) => {
    if (!shell.main.isConnected) {
      window.removeEventListener("keydown", onKeyDown);
      resizeObserver?.disconnect();
      stopAuto();
      return;
    }
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      nextStep();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      previousStep();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  updateSettingsStatus();
  render();
}
