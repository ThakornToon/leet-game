import {
  DEFAULT_VALUES,
  LIMITS,
  buildSteps,
  generateRandomProblem,
  parseBooleanAnswer,
} from "./stone-game-ix-core.js?v=2";
import {
  actionButton,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  clearFeedback,
  sidePanel,
  t,
} from "./shared.js?v=230";

const AUTO_DELAY_MS = 1000;

function stoneChip(index, value, residue, state, badge = "", label = "") {
  const classes = ["sgi-stone", `is-r${residue}`, `is-${state}`];
  if (badge) classes.push("has-badge");
  const node = element("div", classes.join(" "));
  node.append(
    element("span", "sgi-stone-index", `#${index}`),
    element("strong", "sgi-stone-value", String(value)),
    element("span", "sgi-stone-residue", String(residue)),
  );
  if (badge) node.append(element("span", "sgi-stone-badge", badge));
  if (label) {
    node.title = label;
    node.setAttribute("aria-label", label);
  }
  return node;
}

function countTile(residue, value, state, maxCount, stateText, fullLabel) {
  const node = element("div", `sgi-count is-r${residue} is-${state}`);
  const head = element("div", "sgi-count-head");
  head.append(element("span", "sgi-count-residue", `${residue} mod 3`));
  head.append(element("span", "sgi-count-state", stateText));
  const shown = value === null || value === undefined ? "—" : String(value);
  const valueNode = element("strong", "sgi-count-value", shown);
  const bar = element("span", "sgi-count-bar");
  const fill = element("i");
  const width = value === null || value === undefined ? 0 : Math.min(100, (value / maxCount) * 100);
  fill.style.width = `${width}%`;
  bar.append(fill);
  node.append(head, valueNode, bar);
  node.title = fullLabel;
  node.setAttribute("aria-label", fullLabel);
  return node;
}

function ruleRow(active, title, detail, badge) {
  const node = element("div", `sgi-rule-row${active ? " is-active" : ""}`);
  const head = element("div", "sgi-rule-head");
  head.append(element("strong", "", title));
  head.append(element("span", "sgi-rule-badge", badge));
  node.append(head, element("p", "sgi-rule-detail", detail));
  return node;
}

function candidateCard(title, detail, state, badge = "") {
  const node = element("div", `sgi-candidate is-${state}`);
  const head = element("div", "sgi-candidate-head");
  head.append(element("strong", "", title));
  if (badge) head.append(element("span", "sgi-candidate-badge", badge));
  node.append(head, element("p", "sgi-candidate-detail", detail));
  return node;
}

function note(text) {
  return element("div", "sgi-note", text);
}

function resultItem(label, value, accent = false) {
  const node = element("div", `sgi-result-item${accent ? " is-accent" : ""}`);
  node.append(element("span", "sgi-result-label", label), element("strong", "sgi-result-value", String(value)));
  return node;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game IX", "Stone Game IX"),
    description: t(
      "Alice และ Bob ผลัดกันหยิบหินหนึ่งก้อนจากแถว (เลือกก้อนไหนก็ได้) ผลรวมของหินที่หยิบไปเพิ่มขึ้นทุกครั้ง ถ้าผลรวมกลายเป็นจำนวนที่หาร 3 ลงตัวคนหยิบจะแพ้ ถ้าหินหมดทั้งหมดและผลรวมไม่หาร 3 Bob ชนะ Alice เริ่มก่อน จงหาว่า Alice ชนะหรือไม่",
      "Alice and Bob take turns removing one stone (any stone). The running total of removed values grows each turn; the player who makes it divisible by 3 loses. If all stones are gone and the total is not divisible by 3, Bob wins. Alice starts; decide whether Alice wins.",
    ),
  });

  let values = [...DEFAULT_VALUES];
  let maxN = LIMITS.defaultMaxN;
  let maxValue = LIMITS.defaultMaxValue;
  let built = buildSteps({ n: values.length, values });
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;
  let correct = false;

  const stonesPanel = element("section", "sgi-panel");
  const stonesTitle = element("p", "sgi-panel-title", t("หิน / Stones", "Stones"));
  const stonesScroll = element("div", "sgi-row-scroll");
  const stonesChips = element("div", "sgi-chips");
  const stonesLegend = element("div", "sgi-legend");
  const stonesSummary = element("p", "sgi-summary");
  stonesScroll.append(stonesChips);
  stonesPanel.append(stonesTitle, stonesScroll, stonesLegend, stonesSummary);

  const countsPanel = element("section", "sgi-panel");
  const countsTitle = element("p", "sgi-panel-title", t("นับตาม modulo 3 / Counts by mod 3", "Counts by mod 3"));
  const countsGrid = element("div", "sgi-counts");
  const countsSummary = element("p", "sgi-summary");
  countsPanel.append(countsTitle, countsGrid, countsSummary);

  const stepCard = element("section", "sgi-step-card");
  const progressTrack = element("div", "sgi-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "sgi-progress-fill");
  progressTrack.append(progressFill);

  const stepHead = element("div", "sgi-step-head");
  const stepKicker = element("span", "sgi-kicker");
  const stepCounter = element("span", "sgi-step-counter");
  stepHead.append(stepKicker, stepCounter);

  const stepTitle = element("h3", "sgi-step-title");
  const stepBody = element("p", "sgi-step-body");
  const stepDetail = element("div", "sgi-step-detail");
  const stepMath = element("div", "sgi-math");
  const rulePanel = element("div", "sgi-rule-panel");
  rulePanel.hidden = true;
  const candidates = element("div", "sgi-candidates");
  candidates.hidden = true;
  const resultBox = element("div", "sgi-result");
  resultBox.hidden = true;

  stepCard.append(
    progressTrack,
    stepHead,
    stepTitle,
    stepBody,
    stepDetail,
    stepMath,
    rulePanel,
    candidates,
    resultBox,
  );

  const logSection = element("section", "sgi-log-section");
  const logTitle = element("p", "sgi-log-title", t("ลำดับขั้น / Steps", "Steps"));
  const logList = element("div", "sgi-log");
  logSection.append(logTitle, logList);

  shell.board.append(stonesPanel, countsPanel, stepCard, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  previousButton.title = t("ย้อนกลับไปขั้นก่อนหน้า", "Go back one step");
  nextButton.title = t("เดินหน้าไปขั้นถัดไป", "Go forward one step");
  autoButton.title = t("เล่นทีละขั้นโดยอัตโนมัติ", "Advance through the steps automatically");
  resultButton.title = t("ข้ามไปขั้นสรุปผล", "Jump to the result step");
  restartButton.title = t("เริ่มใหม่บนกระดานเดิม", "Restart on the current board");
  randomButton.title = t("สร้างกระดานใหม่ด้วยเพดานเดิม", "Generate a new board with the same ceilings");
  shell.actions.classList.add("sgi-actions");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  const approachPanel = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "Approach"),
    t("จำลอง safe move / type 0", "Simulate safe move / type 0"),
    t(
      "นับหินเป็น 3 กลุ่มตาม value % 3\nถ้า c1 = 0 และ c2 = 0 Alice แพ้\nลอง Alice เริ่มด้วย type 1 หรือ 2:\n- ถ้าผลรวมเป็น 1 ให้หยิบ type 1 ถ้ามี, ไม่มีก็ type 0, ไม่มีก็แพ้\n- ถ้าเป็น 2 ให้หยิบ type 2 ถ้ามี, ไม่มีก็ type 0, ไม่มีก็แพ้\nถ้าอย่างน้อยหนึ่งเริ่มทำให้ Alice ชนะ Alice ชนะ ไม่เช่นนั้น Bob ชนะ",
      "Count stones by value mod 3\nIf c1 = 0 and c2 = 0, Alice loses\nTry Alice starting with type 1 or 2:\n- If the sum is 1 take type 1 if available, else type 0, else lose.\n- If 2 take type 2 if available, else type 0, else lose.\nIf at least one start makes Alice win, Alice wins; otherwise Bob wins.",
    ),
  );
  approachPanel.querySelector(".module-side-description")?.style.setProperty("white-space", "pre-line");

  const answerCheck = (() => {
    const panel = element("section", "answer-card module-side-panel answer-check-panel");
    panel.append(
      element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
      element("h2", "", t("Alice ชนะหรือไม่", "Does Alice win?")),
    );

    const field = element("label", "module-field", t("เลือกคำตอบ", "Choose your answer"));
    const select = document.createElement("select");
    select.className = "module-select";
    select.append(
      new Option(t("เลือก...", "Choose..."), ""),
      new Option(t("ใช่", "Yes"), "yes"),
      new Option(t("ไม่ใช่", "No"), "no"),
    );
    field.append(select);

    const check = actionButton(t("ตรวจคำตอบ", "Check answer"), submit, "button-primary");
    const message = element("div", "result-message answer-check-message", "");
    message.hidden = true;
    message.setAttribute("role", "status");
    panel.append(field, check, message);
    shell.sidebar.append(panel);

    function submit() {
      if (correct) return;
      const parsed = parseBooleanAnswer(select.value);
      if (!parsed.ok) {
        const messages = {
          empty: t("เลือกใช่หรือไม่ใช่ก่อนตรวจคำตอบ", "Choose yes or no before checking."),
          invalid: t("เลือกใช่หรือไม่ใช่ให้ถูกต้อง", "Choose a valid yes/no option."),
        };
        message.hidden = false;
        message.dataset.kind = "error";
        message.textContent = messages[parsed.code];
        select.setAttribute("aria-invalid", "true");
        showFeedback(shell, "error", messages[parsed.code]);
        setStatus(shell, messages[parsed.code], "error");
        return;
      }
      const answer = steps.at(-1).answer;
      if (parsed.value !== answer) {
        message.hidden = false;
        message.dataset.kind = "error";
        message.textContent = t("ยังไม่ถูก ลองนับให้ครบแล้วจำลองเริ่มทั้งสองแบบ", "Not yet — count all groups, then simulate both starting types.");
        select.setAttribute("aria-invalid", "true");
        showFeedback(shell, "error", message.textContent);
        setStatus(shell, message.textContent, "error");
        return;
      }
      correct = true;
      check.disabled = true;
      select.disabled = true;
      message.hidden = false;
      message.dataset.kind = "success";
      message.textContent = t(`ถูกต้อง! ${answer ? "Alice ชนะ" : "Bob ชนะ"}`, `Correct! ${answer ? "Alice wins" : "Bob wins"}`);
      showFeedback(shell, "success", message.textContent);
      setStatus(shell, message.textContent, "success");
      render();
    }

    select.addEventListener("change", () => {
      select.removeAttribute("aria-invalid");
      if (!correct) {
        message.hidden = true;
        message.textContent = "";
        delete message.dataset.kind;
      }
    });

    return {
      panel,
      input: select,
      check,
      message,
      isSolved() {
        return correct;
      },
      setLocked(locked) {
        select.disabled = locked || correct;
        check.disabled = locked || correct;
      },
      reset() {
        correct = false;
        check.disabled = false;
        select.disabled = false;
        select.value = "";
        select.removeAttribute("aria-invalid");
        message.hidden = true;
        message.textContent = "";
        delete message.dataset.kind;
        clearFeedback(shell);
      },
    };
  })();

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("O(n) time · O(1) space", "O(n) time · O(1) space"),
    t(
      "นับแต่ละก้อนหนึ่งครั้ง ไม่ต้องจำลำดับการเล่นหรือสถานะของเกม เกมจำกัด n ที่ 12 และค่า 1–99 เพื่ออ่านง่าย; ข้อสอบจริงรับ n ถึง 100000 และค่าถึง 10000",
      "One pass over the stones; no move order or game state is simulated. The game caps n at 12 and values at 1–99 for readability; the original allows n up to 100000 and values up to 10000.",
    ),
    [
      [t("เวลา", "Time"), "O(n)", t("หนึ่งผันผวนนับ", "one counting pass")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("สามตัวนับ", "three counters")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานจำนวนหินและค่า", "Set stone count and value ceilings"),
  );
  const maxNField = labelledInput(t(`เพดานจำนวนหิน (${LIMITS.minN}–${LIMITS.maxN})`, `Max stones (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: maxN,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const maxValueField = labelledInput(t(`เพดานค่าหิน (${LIMITS.minValue}–${LIMITS.maxValue})`, `Max stone value (${LIMITS.minValue}–${LIMITS.maxValue})`), {
    type: "number",
    value: maxValue,
    min: LIMITS.minValue,
    max: LIMITS.maxValue,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ค่าที่กรอกคือเพดาน (n: ${LIMITS.minN}–เพดาน, ค่า: ${LIMITS.minValue}–เพดาน) โจทย์ที่สุ่มอาจเล็กกว่าเพดาน ปุ่ม “สุ่มพารามิเตอร์” ใช้เพดานเดิมจนกว่าจะเปลี่ยน`,
      `The values you enter are ceilings (n: ${LIMITS.minN}–ceiling, value: ${LIMITS.minValue}–ceiling). The generated problem may be smaller than the ceiling. “Randomize parameters” keeps these ceilings until you change them.`,
    ),
  );
  const settingsStatus = element("p", "sgi-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  [maxNField.input, maxValueField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySettings();
      }
    });
  });
  settings.append(maxNField.label, maxValueField.label, settingsHint, applyButton, settingsStatus);

  function updateSettingsStatus(customNote = "") {
    settingsStatus.textContent = customNote || t(
      `เพดานปัจจุบัน: n ≤ ${maxN} · ค่าสูงสุด ${maxValue}`,
      `Current ceilings: n ≤ ${maxN} · max value ${maxValue}`,
    );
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
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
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
    correct = false;
    answerCheck.reset();
    render();
  }

  function randomize(customNote = "") {
    stopAuto();
    const note = typeof customNote === "string" ? customNote : "";
    const next = generateRandomProblem(maxN, maxValue, Math.random);
    values = next.values;
    built = buildSteps({ n: next.n, values });
    steps = built.steps;
    stepIndex = 0;
    correct = false;
    answerCheck.reset();
    const summary = t(
      `สุ่มใหม่: n = ${values.length} · ค่าสูงสุด ${maxValue} · cnt = [${built.counts.join(", ")}]`,
      `Randomized: n = ${values.length} · max value ${maxValue} · counts = [${built.counts.join(", ")}]`,
    );
    updateSettingsStatus(note ? `${note} ${summary}` : summary);
    render();
  }

  function applySettings() {
    stopAuto();
    const rawN = maxNField.input.value.trim();
    const rawValue = maxValueField.input.value.trim();
    const nextMaxN = Number(rawN);
    const nextMaxValue = Number(rawValue);
    const validN = rawN !== "" && Number.isInteger(nextMaxN) && nextMaxN >= LIMITS.minN && nextMaxN <= LIMITS.maxN;
    const validValue =
      rawValue !== "" && Number.isInteger(nextMaxValue) && nextMaxValue >= LIMITS.minValue && nextMaxValue <= LIMITS.maxValue;

    maxNField.input.setCustomValidity(
      validN ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minN}–${LIMITS.maxN}`, `Enter a whole number ${LIMITS.minN}–${LIMITS.maxN}.`),
    );
    maxValueField.input.setCustomValidity(
      validValue
        ? ""
        : t(`ใส่จำนวนเต็ม ${LIMITS.minValue}–${LIMITS.maxValue}`, `Enter a whole number ${LIMITS.minValue}–${LIMITS.maxValue}.`),
    );

    if (!maxNField.input.reportValidity() || !maxValueField.input.reportValidity()) {
      settingsStatus.textContent = t(
        "ยังใช้กระดานเดิมเพราะค่าตั้งไม่ถูกช่วง (ต้องเป็นจำนวนเต็มในช่วงที่กำหนด)",
        "Keeping the current board because the settings are outside the allowed range.",
      );
      return;
    }

    maxN = nextMaxN;
    maxValue = nextMaxValue;
    randomize(
      t(
        `ใช้เพดานใหม่แล้ว: n ≤ ${maxN} · ค่าสูงสุด ${maxValue} ·`,
        `Applied ceilings: n ≤ ${maxN} · max value ${maxValue} ·`,
      ),
    );
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    render();
  }

  function stoneState(residue) {
    if (stepIndex === 0) return "all";
    const step = steps[stepIndex];
    if (step.kind === "count") return residue === step.residue ? "current" : "muted";
    if (step.kind === "parity") return residue === 1 || residue === 2 ? "focus" : "classified";
    if (step.kind === "decide") return residue === 0 ? "classified" : "focus";
    return "classified";
  }

  function stoneBadge(residue, state) {
    if (state === "current") return t("นับ", "count");
    if (state === "focus") return t("ใช้", "used");
    return "";
  }

  function renderStones(step) {
    stonesChips.replaceChildren(
      ...step.values.map((value, index) => {
        const residue = step.residues[index];
        const state = stoneState(residue);
        const badge = stoneBadge(residue, state);
        const label = t(
          `หิน #${index} = ${value} (mod 3 = ${residue}) · ${badge || t("ทุกก้อน", "all stones")}`,
          `Stone #${index} = ${value} (mod 3 = ${residue}) · ${badge || "all stones"}`,
        );
        return stoneChip(index, value, residue, state, badge, label);
      }),
    );

    const legendItem = (stateClass, text) => {
      const item = element("span", `sgi-legend-item ${stateClass}`);
      item.append(element("span", "sgi-legend-swatch"), element("span", "", text));
      return item;
    };
    stonesLegend.replaceChildren(
      legendItem("is-r0", t("0 mod 3", "0 mod 3")),
      legendItem("is-r1", t("1 mod 3", "1 mod 3")),
      legendItem("is-r2", t("2 mod 3", "2 mod 3")),
      legendItem("is-current", t("กำลังนับ", "counting")),
      legendItem("is-focus", t("ใช้ในเงื่อนไข", "used in the rule")),
      legendItem("is-muted", t("ยังไม่นับ/ไม่ใช้", "not counted / not used")),
    );

    stonesSummary.textContent =
      step.kind === "intro"
        ? t(`หิน ${step.n} ก้อน · แต่ละก้อนถูกจัดกลุ่มตาม value % 3`, `${step.n} stones · each is grouped by value % 3`)
        : step.kind === "count"
          ? t(`กลุ่ม ${step.residue}: ${step.count} ก้อน · ก้อนอื่นยังไม่นับ`, `Group ${step.residue}: ${step.count} stones · others not counted yet`)
          : step.kind === "parity"
            ? t(`จำลองเริ่ม type 1/2 · cnt = [${step.c0}, ${step.c1}, ${step.c2}]`, `Simulate start 1/2 · cnt = [${step.c0}, ${step.c1}, ${step.c2}]`)
            : t(`cnt = [${step.counts.join(", ")}]`, `cnt = [${step.counts.join(", ")}]`);
  }

  function renderCounts(step) {
    const maxCount = Math.max(step.finalCounts[0], step.finalCounts[1], step.finalCounts[2], 1);
    const stateFor = (residue) => {
      if (step.kind === "intro") return "pending";
      if (step.kind === "count") return residue === step.residue ? "current" : "pending";
      if (step.kind === "parity") return residue === 1 || residue === 2 ? "current" : "done";
      if (step.kind === "decide") return "current";
      return "done";
    };
    const stateLabel = (state) =>
      state === "pending"
        ? t("รอนับ", "pending")
        : state === "current"
          ? t("กำลังนับ", "counting")
          : t("นับแล้ว", "counted");

    countsGrid.replaceChildren(
      ...[0, 1, 2].map((residue) => {
        const state = stateFor(residue);
        const value = step.counts[residue];
        const shown = value === null || value === undefined ? t("ยังไม่นับ", "not counted") : String(value);
        const fullLabel = t(
          `กลุ่ม ${residue} (mod 3): ${shown} · ${stateLabel(state)}`,
          `Group ${residue} (mod 3): ${value === null || value === undefined ? "not counted" : value} · ${stateLabel(state)}`,
        );
        return countTile(residue, value, state, maxCount, stateLabel(state), fullLabel);
      }),
    );

    countsSummary.textContent =
      step.kind === "intro"
        ? t(`ยังไม่นับ · n = ${step.n}`, `Not counted yet · n = ${step.n}`)
        : step.kind === "count"
          ? t(`กำลังนับกลุ่ม ${step.residue} · ${step.count} ก้อน`, `Counting group ${step.residue} · ${step.count} stones`)
          : step.kind === "parity"
            ? t(`จำลองเริ่ม type 1/2 · cnt0 = ${step.c0}`, `Simulate start 1/2 · cnt0 = ${step.c0}`)
            : t(`cnt = [${step.counts.join(", ")}]`, `cnt = [${step.counts.join(", ")}]`);
  }

  function rulePanelFor(step) {
    rulePanel.replaceChildren();
    const sum1Title = t("sum = 1: หยิบ type 1 ก่อน, ไม่มีก็ type 0, ไม่มีก็แพ้", "sum = 1: take type 1 first, else type 0, else lose");
    const sum2Title = t("sum = 2: หยิบ type 2 ก่อน, ไม่มีก็ type 0, ไม่มีก็แพ้", "sum = 2: take type 2 first, else type 0, else lose");
    const sum1Detail = t(`c1 = ${step.c1} · c0 = ${step.c0}`, `c1 = ${step.c1} · c0 = ${step.c0}`);
    const sum2Detail = t(`c2 = ${step.c2} · c0 = ${step.c0}`, `c2 = ${step.c2} · c0 = ${step.c0}`);
    rulePanel.append(
      ruleRow(true, sum1Title, sum1Detail, t("ใช้กฎนี้", "use this rule")),
      ruleRow(true, sum2Title, sum2Detail, t("ใช้กฎนี้", "use this rule")),
    );
    rulePanel.hidden = false;
  }

  function candidatesFor(step) {
    candidates.replaceChildren();
    const conditionText = t("เริ่ม type 1 หรือ type 2 ทำให้ Alice ชนะ", "starting with type 1 or 2 makes Alice win");
    const aliceDetail = step.aliceWins
      ? t("อย่างน้อยหนึ่งเริ่มทำให้ Alice ชนะ", "at least one start makes Alice win")
      : t("ทั้งสองเริ่มทำให้ Bob ชนะ", "both starts make Bob win");
    const bobDetail = step.aliceWins
      ? t("ทั้งสองเริ่มทำให้ Bob ชนะ", "both starts make Bob win")
      : t("อย่างน้อยหนึ่งเริ่มทำให้ Alice ชนะ", "at least one start makes Alice win");
    candidates.append(
      candidateCard(
        t("Alice ชนะ", "Alice wins"),
        `${conditionText} → ${aliceDetail}`,
        step.aliceWins ? "best" : "loser",
        step.aliceWins ? t("คำตอบ", "answer") : t("ไม่ใช้", "not the answer"),
      ),
      candidateCard(
        t("Bob ชนะ", "Bob wins"),
        `${conditionText} → ${bobDetail}`,
        !step.aliceWins ? "best" : "loser",
        !step.aliceWins ? t("คำตอบ", "answer") : t("ไม่ใช้", "not the answer"),
      ),
    );
    candidates.hidden = false;
  }

  function simulationStartText(start) {
    if (start.reason === "no-first-type") return t("ไม่มี type นี้ ใช้เริ่มไม่ได้", "No stone of this type; cannot start.");
    if (start.aliceWins) return t("Alice ชนะ", "Alice wins");
    if (start.reason === "no-safe-move") {
      return t(`${start.loser} ไม่มีทางเลือกปลอดภัย/ไม่มี type 0 → ${start.loser} แพ้`, `${start.loser} has no safe move/type 0 and loses.`);
    }
    return t("หมดหินแล้ว Bob ชนะ", "All stones are gone; Bob wins.");
  }

  function simulationTrace(start, title) {
    const wrap = element("div", "sgi-simulation");
    wrap.append(element("p", "sgi-simulation-title", title));
    if (!start || start.moves.length === 0) {
      wrap.append(element("p", "sgi-simulation-outcome", simulationStartText(start)));
      return wrap;
    }
    const list = element("ol", "sgi-simulation-list");
    start.moves.forEach((move, index) => {
      const row = element("li", "sgi-simulation-row");
      row.textContent = t(
        `${index + 1}. ${move.player} เลือก type ${move.type} → sum ${move.sumAfter} · เหลือ [${move.remainingAfter.join(", ")}]`,
        `${index + 1}. ${move.player} takes type ${move.type} → sum ${move.sumAfter} · left [${move.remainingAfter.join(", ")}]`,
      );
      list.append(row);
    });
    wrap.append(list);
    wrap.append(element("p", "sgi-simulation-outcome", simulationStartText(start)));
    return wrap;
  }

  function renderStepCard(step) {
    const total = steps.length;
    const pct = total > 1 ? ((stepIndex + 1) / total) * 100 : 100;
    progressFill.style.width = `${pct}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));
    stepCounter.textContent = t(`ขั้นที่ ${stepIndex + 1} / ${total}`, `Step ${stepIndex + 1} / ${total}`);

    stepKicker.className = "sgi-kicker";
    stepTitle.textContent = "";
    stepBody.textContent = "";
    stepDetail.replaceChildren();
    stepMath.textContent = "";
    rulePanel.hidden = true;
    rulePanel.replaceChildren();
    candidates.hidden = true;
    candidates.replaceChildren();
    resultBox.hidden = true;
    resultBox.replaceChildren();

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepKicker.classList.add("is-intro");
      stepTitle.textContent = t(`หิน ${step.n} ก้อน: [${step.values.join(", ")}]`, `${step.n} stones: [${step.values.join(", ")}]`);
      stepBody.textContent = t(
        "Alice และ Bob ผลัดกันหยิบหินหนึ่งก้อนจากแถว (เลือกก้อนไหนก็ได้)\nผลรวมของหินที่หยิบไปเพิ่มขึ้นทุกครั้ง ถ้าผลรวมกลายเป็นจำนวนที่หาร 3 ลงตัวคนหยิบจะแพ้\nถ้าหินหมดทั้งหมดและผลรวมไม่หาร 3 Bob ชนะ\nAlice เริ่มก่อน จงหาว่า Alice ชนะหรือไม่",
        "Alice and Bob take turns removing one stone (any stone).\nThe running total of removed values grows each turn; the player who makes it divisible by 3 loses.\nIf all stones are gone and the total is not divisible by 3, Bob wins.\nAlice starts; decide whether Alice wins.",
      );
      stepMath.textContent = [
        "value % 3 -> group 0 / 1 / 2",
        "total = (total + value) % 3",
        "total === 0 -> remover loses",
        "stones empty && total !== 0 -> Bob wins",
      ].join("\n");
      stepDetail.append(
        element("p", "sgi-step-detail-line", t(
          "เฉพาะค่า modulo 3 ของแต่ละก้อนมีความสำคัญ: 0, 1, หรือ 2 หาค่า modulo 3 แล้วจัดเป็นสามกลุ่ม",
          "Only each stone's value mod 3 matters: 0, 1, or 2. Take each stone mod 3 and group them into three counts.",
        )),
        element("p", "sgi-step-detail-line", t(
          "หยิบก้อนไหนก็ได้ได้ ตำแหน่งหรือลำดับของหินไม่เปลี่ยนผลลัพธ์ เหลือแค่จำนวนในแต่ละกลุ่ม",
          "You may remove any stone, so position and order do not change the outcome; only the three counts remain.",
        )),
        element("p", "sgi-step-detail-line", t(
          "คนหยิบแพ้เมื่อผลรวมเป็น 0 mod 3 หรือเมื่อหินหมดแต่ผลรวมไม่เป็น 0 mod 3 (Bob ชนะ)",
          "The remover loses when the total is 0 mod 3, or when the stones run out with a total that is not 0 mod 3 (Bob wins).",
        )),
        note(t("ไม่ต้องจำลำดับการเล่น ขั้นถัดไปนับกลุ่มแรก", "No move order to track; the next step counts the first group.")),
      );
      return;
    }

    if (step.kind === "count") {
      stepKicker.textContent = t(`นับกลุ่ม ${step.residue} (mod 3)`, `Count group ${step.residue} (mod 3)`);
      stepKicker.classList.add("is-step");
      stepTitle.textContent = t(`${step.count} ก้อนที่ value % 3 = ${step.residue}`, `${step.count} stones with value % 3 = ${step.residue}`);
      stepBody.textContent = t(
        step.residue === 0
          ? "ไฮไลต์หินที่หาร 3 ลงตัว เช่น 3, 6, 9 แล้วจำนวนก้อนในกลุ่มนี้"
          : step.residue === 1
            ? "ไฮไลต์หินที่เหลือ 1 เมื่อหาร 3 เช่น 1, 4, 7 แล้วจำนวนก้อนในกลุ่มนี้"
            : "ไฮไลต์หินที่เหลือ 2 เมื่อหาร 3 เช่น 2, 5, 8 แล้วจำนวนก้อนในกลุ่มนี้",
        step.residue === 0
          ? "Highlight the stones divisible by 3, e.g. 3, 6, 9, and count them."
          : step.residue === 1
            ? "Highlight the stones leaving remainder 1 when divided by 3, e.g. 1, 4, 7, and count them."
            : "Highlight the stones leaving remainder 2 when divided by 3, e.g. 2, 5, 8, and count them.",
      );
      const list = step.indices.length
        ? step.indices.map((index) => `#${index}`).join(", ")
        : t("ไม่มี", "none");
      stepMath.textContent = `cnt[${step.residue}] = ${step.count}\nstones: ${list}`;
      stepDetail.append(
        element("p", "sgi-step-detail-line", t(
          step.count === 0
            ? "ยังไม่มีก้อนในกลุ่มนี้"
            : `กลุ่มนี้มี ${step.count} ก้อน: ${list}`,
          step.count === 0
            ? "This group is empty."
            : `This group has ${step.count} stones: ${list}.`,
        )),
        element("p", "sgi-step-detail-line", t(
          "ก้อนที่เหลือยังไม่นับและถูกทำจางไว้ เพื่อไม่ให้นับซ้ำ",
          "The other stones are not counted yet and are dimmed so they are not counted twice.",
        )),
        element("p", "sgi-step-detail-line", t(
          `นับแล้ว: cnt = [${step.counts.map((value) => value ?? "—").join(", ")}]`,
          `Counted so far: cnt = [${step.counts.map((value) => value ?? "—").join(", ")}]`,
        )),
        note(t(`เหลือกลุ่มที่ต้องนับอีก ${3 - (step.residue + 1)} กลุ่ม`, `${3 - (step.residue + 1)} group(s) left to count.`)),
      );
      return;
    }

    if (step.kind === "parity") {
      stepKicker.textContent = t("จำลองการเล่น", "Simulate");
      stepKicker.classList.add("is-step");
      stepTitle.textContent = t(`เริ่ม type 1 หรือ type 2 · cnt = [${step.c0}, ${step.c1}, ${step.c2}]`, `Start with type 1 or 2 · cnt = [${step.c0}, ${step.c1}, ${step.c2}]`);
      stepBody.textContent = t(
        "นับ c0/c1/c2 แล้วจำลอง:\n- ถ้าผลรวมเป็น 1: หยิบ type 1 ถ้ามี, ไม่มีก็ type 0, ไม่มีก็แพ้\n- ถ้าเป็น 2: หยิบ type 2 ถ้ามี, ไม่มีก็ type 0, ไม่มีก็แพ้\nลองทั้งสองแบบเริ่ม",
        "Count c0/c1/c2, then simulate:\n- If the sum is 1: take type 1 if available, else type 0, else lose.\n- If the sum is 2: take type 2 if available, else type 0, else lose.\nTry both starts.",
      );
      stepMath.textContent = [
        "sum = 1 -> safe type1, else type0, else lose",
        "sum = 2 -> safe type2, else type0, else lose",
        "try start 1 || start 2",
      ].join("\n");
      rulePanelFor(step);
      stepDetail.append(
        element("p", "sgi-step-detail-line", t(`cnt = [${step.c0}, ${step.c1}, ${step.c2}] · n = ${step.n}`, `cnt = [${step.c0}, ${step.c1}, ${step.c2}] · n = ${step.n}`)),
        element("p", "sgi-step-detail-line", t(`เริ่ม type 1: ${simulationStartText(step.start1)}`, `Start type 1: ${simulationStartText(step.start1)}`)),
        element("p", "sgi-step-detail-line", t(`เริ่ม type 2: ${simulationStartText(step.start2)}`, `Start type 2: ${simulationStartText(step.start2)}`)),
        element("p", "sgi-step-detail-line", t("ถ้า c1 = 0 และ c2 = 0 จะไม่มี type 1/2 ใช้เริ่มไม่ได้ -> Alice แพ้", "If c1 = 0 and c2 = 0 there is no type 1/2 to start with -> Alice loses.")),
        note(t("จำลองให้ครบทั้งสองเริ่ม; ขั้นถัดไปเทียบผล", "Simulate both starts; the next step compares the results.")),
      );
      return;
    }

    if (step.kind === "decide") {
      stepKicker.textContent = t("ตัดสิน", "Decide");
      stepKicker.classList.add("is-step");
      stepTitle.textContent = step.aliceWins ? t("Alice ชนะ", "Alice wins") : t("Bob ชนะ", "Bob wins");
      stepBody.textContent = t(
        "ลองเริ่ม type 1\nลองเริ่ม type 2\nถ้าอย่างน้อยหนึ่งเริ่มทำให้ Alice ชนะ -> Alice ชนะ\nถ้าทั้งสองแพ้ -> Bob ชนะ",
        "Try starting with type 1\nTry starting with type 2\nIf at least one start makes Alice win -> Alice wins\nIf both lose -> Bob wins",
      );
      stepMath.textContent = [
        `start1 = ${step.start1.aliceWins ? "Alice wins" : "Bob wins"}`,
        `start2 = ${step.start2.aliceWins ? "Alice wins" : "Bob wins"}`,
        `answer = ${step.aliceWins ? "true" : "false"}`,
      ].join("\n");
      candidatesFor(step);
      stepDetail.append(
        element("p", "sgi-step-detail-line", t(`เริ่ม type 1: ${simulationStartText(step.start1)}`, `Start type 1: ${simulationStartText(step.start1)}`)),
        element("p", "sgi-step-detail-line", t(`เริ่ม type 2: ${simulationStartText(step.start2)}`, `Start type 2: ${simulationStartText(step.start2)}`)),
        element("p", "sgi-step-detail-line", t("ถ้าอย่างน้อยหนึ่งเริ่มทำให้ Alice ชนะ -> Alice ชนะ; ถ้าทั้งสองแพ้ -> Bob ชนะ", "If at least one start makes Alice win -> Alice wins; if both lose -> Bob wins.")),
        note(t(`ชนะด้วยเริ่ม ${step.winningStart === 1 ? "type 1" : step.winningStart === 2 ? "type 2" : "—"} · ผล: ${step.aliceWins ? "Alice ชนะ" : "Bob ชนะ"}`, `Winning start: ${step.winningStart === 1 ? "type 1" : step.winningStart === 2 ? "type 2" : "—"} · Result: ${step.aliceWins ? "Alice wins" : "Bob wins"}`)),
        simulationTrace(step.start1, t("จำลอง: เริ่ม type 1", "Simulate: start type 1")),
        simulationTrace(step.start2, t("จำลอง: เริ่ม type 2", "Simulate: start type 2")),
      );
      return;
    }

    stepKicker.textContent = t("ผลลัพธ์", "Result");
    stepKicker.classList.add("is-done");
    stepTitle.textContent = step.aliceWins ? t("Alice ชนะ", "Alice wins") : t("Bob ชนะ", "Bob wins");
    stepBody.textContent = t(
      `cnt = [${step.c0}, ${step.c1}, ${step.c2}]\nเริ่ม ${step.winningStart === 1 ? "type 1" : step.winningStart === 2 ? "type 2" : "—"}`,
      `cnt = [${step.c0}, ${step.c1}, ${step.c2}]\nstart ${step.winningStart === 1 ? "type 1" : step.winningStart === 2 ? "type 2" : "—"}`,
    );
    stepMath.textContent = [
      `cnt = [${step.c0}, ${step.c1}, ${step.c2}]`,
      `start1 = ${step.start1.aliceWins ? "Alice wins" : "Bob wins"} · start2 = ${step.start2.aliceWins ? "Alice wins" : "Bob wins"}`,
      `winningStart = ${step.winningStart}`,
      `answer = ${step.answer ? "true" : "false"}`,
    ].join("\n");

    const resultGrid = element("div", "sgi-result-grid");
    resultGrid.append(
      resultItem(t("cnt0", "cnt0"), step.c0),
      resultItem(t("cnt1", "cnt1"), step.c1),
      resultItem(t("cnt2", "cnt2"), step.c2),
      resultItem(
        t("เริ่มที่ชนะ", "winning start"),
        step.winningStart === 1 ? "type 1" : step.winningStart === 2 ? "type 2" : "—",
      ),
      resultItem(t("ผล", "result"), step.answer ? "true" : "false", true),
    );
    resultBox.append(
      element("p", "sgi-result-line", step.aliceWins ? t("Alice ชนะ", "Alice wins") : t("Bob ชนะ", "Bob wins")),
      resultGrid,
      element("p", "sgi-result-answer", t(
        `คำตอบ: ${step.answer ? "true" : "false"}`,
        `Answer: ${step.answer ? "true" : "false"}`,
      )),
    );
    resultBox.hidden = false;

    stepDetail.append(
      element("p", "sgi-step-detail-line", t(`cnt0 = ${step.c0} · เริ่ม type 1: ${simulationStartText(step.start1)} · เริ่ม type 2: ${simulationStartText(step.start2)}`, `cnt0 = ${step.c0} · Start type 1: ${simulationStartText(step.start1)} · Start type 2: ${simulationStartText(step.start2)}`)),
      element("p", "sgi-step-detail-line", t(`คำตอบคือ ${step.answer ? "true" : "false"} — Alice ${step.answer ? "ชนะ" : "ไม่ชนะ"}`, `The answer is ${step.answer ? "true" : "false"} — Alice ${step.answer ? "wins" : "does not win"}.`)),
      element("p", "sgi-step-detail-line", t("ถ้าต้องการลองชุดใหม่ ใช้ปุ่ม สุ่มพารามิเตอร์", "To try a new set, press Randomize parameters.")),
    );
  }

  function renderLog() {
    const labels = steps.map((step, index) => {
      if (index === 0) return t("เริ่ม", "Start");
      if (step.kind === "count") return t(`นับ ${step.residue}`, `Count ${step.residue}`);
      if (step.kind === "parity") return t("จำลอง", "simulate");
      if (step.kind === "decide") return t("ตัดสิน", "decide");
      return t("ผล", "result");
    });
    logList.replaceChildren(
      ...steps.map((step, index) => {
        const chip = element("button", `sgi-log-chip${stepIndex === index ? " is-active" : ""}`, labels[index]);
        chip.type = "button";
        chip.setAttribute("aria-label", t(`ขั้นที่ ${index + 1}: ${labels[index]}`, `Step ${index + 1}: ${labels[index]}`));
        chip.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          render();
        });
        return chip;
      }),
    );
  }

  function revealHighlights() {
    document.querySelectorAll(".sgi-row-scroll").forEach((scroller) => {
      const highlight = scroller.querySelector(".sgi-stone.is-current, .sgi-stone.is-focus");
      if (!highlight) {
        scroller.scrollLeft = 0;
        return;
      }
      const scrollerRect = scroller.getBoundingClientRect();
      const chipRect = highlight.getBoundingClientRect();
      if (chipRect.left < scrollerRect.left + 2) {
        scroller.scrollLeft -= scrollerRect.left + 2 - chipRect.left;
      } else if (chipRect.right > scrollerRect.right - 2) {
        scroller.scrollLeft += chipRect.right - (scrollerRect.right - 2);
      }
    });
  }

  function updateActions() {
    const done = stepIndex === steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done && autoTimer === null;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    answerCheck.setLocked(done);
  }

  function render() {
    const step = steps[stepIndex];
    renderStones(step);
    renderCounts(step);
    renderStepCard(step);
    renderLog();
    revealHighlights();
    updateActions();

    if (correct) {
      const final = steps.at(-1);
      const message = t(
        `ตอบถูกต้องแล้ว! ${final.aliceWins ? "Alice ชนะ" : "Bob ชนะ"}`,
        `Already solved! ${final.aliceWins ? "Alice wins" : "Bob wins"}`,
      );
      setStatus(shell, message, "success");
      showFeedback(shell, "success", message);
    } else if (step.kind === "count") {
      setStatus(shell, t(`กำลังนับกลุ่ม ${step.residue} · ${step.count} ก้อน`, `Counting group ${step.residue} · ${step.count} stones`));
      clearFeedback(shell);
    } else if (step.kind === "parity") {
      setStatus(shell, t(`จำลองเริ่ม type 1/2 · cnt0 = ${step.c0}`, `Simulate start 1/2 · cnt0 = ${step.c0}`));
      clearFeedback(shell);
    } else if (step.kind === "decide") {
      setStatus(shell, t("จำลองเสร็จ · " + (step.aliceWins ? "Alice ชนะ" : "Bob ชนะ"), "Simulation complete · " + (step.aliceWins ? "Alice wins" : "Bob wins")));
      clearFeedback(shell);
    } else if (step.kind === "done") {
      const startLabel = step.winningStart === 1 ? "type 1" : step.winningStart === 2 ? "type 2" : "—";
      const message = t(`สรุป: ${step.aliceWins ? "Alice ชนะ" : "Bob ชนะ"} · เริ่ม ${startLabel} · cnt = [${step.c0}, ${step.c1}, ${step.c2}]`, `Summary: ${step.aliceWins ? "Alice wins" : "Bob wins"} · start ${startLabel} · cnt = [${step.c0}, ${step.c1}, ${step.c2}]`);
      setStatus(shell, message, "success");
      showFeedback(shell, "success", message);
    } else {
      setStatus(shell, t("กด “ขั้นถัดไป” เพื่อเริ่มนับ", "Press “Next step” to start counting."));
      clearFeedback(shell);
    }
  }

  const onKeyDown = (event) => {
    if (!shell.main.isConnected) {
      window.removeEventListener("keydown", onKeyDown);
      stopAuto();
      return;
    }
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  updateSettingsStatus();
  render();
}