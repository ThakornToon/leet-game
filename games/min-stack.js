import {
  actionButton,
  createGameShell,
  element,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const RANDOM_VALUE_MIN = -9;
const RANDOM_VALUE_MAX = 20;
const RANDOM_SEQUENCE_LENGTH = 6;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("กองที่รู้ค่าต่ำสุด", "Min Stack"),
    description: t(
      "push/pop/top/getMin แล้วดูกองหลักและ min stack ข้างกัน พร้อม log ค่าต่ำสุดหลังแต่ละขั้น",
      "Push, pop, read the top, and get the minimum while seeing the main stack and min stack side by side.",
    ),
  });

  let stack = [];
  let minStack = [];
  let logEntries = [];
  let sequence = [];
  let sequenceIndex = 0;
  let autoTimer = null;
  let autoPlaying = false;
  let highlight = null;
  let highlightTimer = null;
  let lastAction = null;

  const input = element("input", "module-input");
  input.type = "number";
  input.step = "1";
  input.placeholder = "7";
  const inputField = element("label", "module-field", t("ค่าที่จะ push (จำนวนเต็ม)", "Value to push (whole number)"));
  inputField.append(input);
  const inputHint = element(
    "p",
    "module-side-description",
    t("ใส่จำนวนเต็มได้ทุกค่า (ไม่มีขีดจำกัด) แล้วกด Push", "Enter any whole number (no range limit), then press Push."),
  );
  const controls = element("div", "min-stack-controls");
  controls.append(inputField, inputHint);

  const stage = element("div", "min-stack-stage");
  const panels = element("div", "min-stack-panels");
  const mainPanel = element("section", "min-stack-panel");
  const mainHeading = element("div", "min-stack-panel-heading");
  const mainTitle = element("h3", "", t("Stack (หลัก)", "Main stack"));
  const mainCount = element("span", "min-stack-count", "0");
  mainHeading.append(mainTitle, mainCount);
  const mainView = element("div", "min-stack-view");
  mainView.setAttribute("aria-live", "polite");
  mainPanel.append(
    mainHeading,
    mainView,
    element(
      "p",
      "min-stack-note",
      t("last in, first out · top อยู่ด้านบน", "Last in, first out · top is at the top"),
    ),
  );

  const minPanel = element("section", "min-stack-panel");
  const minHeading = element("div", "min-stack-panel-heading");
  const minTitle = element("h3", "", t("Min stack (ช่วย)", "Min stack (helper)"));
  const minCount = element("span", "min-stack-count", "0");
  minHeading.append(minTitle, minCount);
  const minView = element("div", "min-stack-view");
  minView.setAttribute("aria-live", "polite");
  minPanel.append(
    minHeading,
    minView,
    element(
      "p",
      "min-stack-note",
      t("เก็บค่าต่ำสุดสะสม · top คือค่าต่ำสุดปัจจุบัน", "Tracks the running minimum · top is the current minimum"),
    ),
  );

  panels.append(mainPanel, minPanel);

  const readout = element("div", "min-stack-readout");
  function makeStat(label) {
    const wrap = element("div", "min-stack-stat");
    const value = element("strong", "min-stack-stat-value", "—");
    wrap.append(element("span", "min-stack-stat-label", label), value);
    return { wrap, value };
  }
  const topStat = makeStat(t("บนสุด", "Top"));
  const minStat = makeStat(t("ต่ำสุด", "Min"));
  const sizeStat = makeStat(t("ขนาด", "Size"));
  readout.append(topStat.wrap, minStat.wrap, sizeStat.wrap);

  const actionBanner = element("div", "min-stack-action");
  actionBanner.hidden = true;

  const logPanel = element("section", "min-stack-log-panel");
  const logHeading = element("div", "min-stack-log-heading");
  const logTitle = element("h3", "", t("ขั้นตอนล่าสุด", "Recent operations"));
  const logCount = element("span", "min-stack-log-count", "0");
  logHeading.append(logTitle, logCount);
  const logList = element("ol", "min-stack-log");
  logPanel.append(logHeading, logList);

  stage.append(panels, readout, actionBanner, logPanel);
  shell.board.append(controls, stage);

  const pushButton = actionButton(
    t("Push", "Push"),
    () => {
      stopAuto();
      pushFromInput();
    },
    "button-primary",
  );
  const popButton = actionButton(t("Pop", "Pop"), () => {
    stopAuto();
    popValue();
  }, "button-outline");
  const topButton = actionButton(t("Top", "Top"), () => {
    stopAuto();
    topValue();
  }, "button-outline");
  const minButton = actionButton(t("Get min", "Get min"), () => {
    stopAuto();
    getMinValue();
  }, "button-outline");
  const sequenceButton = actionButton(t("เล่นลำดับสุ่ม", "Play random sequence"), toggleAuto, "button-secondary");
  shell.actions.append(pushButton, popButton, topButton, minButton, sequenceButton);

  sidePanel(
    shell.sidebar,
    t("หลักการ", "Idea"),
    t("สองกองช่วยการคำนวณ", "Two stacks make the minimum O(1)"),
    t(
      "กองหลักเก็บค่าทั้งหมด ส่วน min stack เก็บค่าต่ำสุดสะสมเมื่อ push แต่ละตัว เมื่อ pop ค่าที่ออกเท่ากับ top ของ min stack ก็ pop ด้วย getMin จึงอ่านค่าที่อยู่บนสุดของ min stack ได้ทันที",
      "The main stack holds all values; the min stack holds the running minimum after each push. Pop both when the removed value equals the min-stack top, so getMin stays O(1).",
    ),
  );

  function addLog(kind, value, removed, min, size) {
    logEntries.unshift({ kind, value, removed, min, size });
    if (logEntries.length > 80) logEntries.length = 80;
  }

  function setHighlight(next) {
    highlight = next;
    if (highlightTimer !== null) clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => {
      highlight = null;
      highlightTimer = null;
      render();
    }, 900);
  }

  function pushValue(value) {
    stack.push(value);
    minStack.push(Math.min(value, minStack.length ? minStack.at(-1) : Infinity));
    addLog("push", value, null, minStack.at(-1), stack.length);
    lastAction = { kind: "push", value, min: minStack.at(-1) };
    setHighlight({ kind: "push", value });
    render();
    setStatus(
      shell,
      t(`push(${value}) · ค่าต่ำสุด ${minStack.at(-1)}`, `push(${value}) · minimum ${minStack.at(-1)}`),
    );
    return true;
  }

  function popValue() {
    if (stack.length === 0) {
      setStatus(shell, t("กองว่าง จึง pop ไม่ได้", "The stack is empty; nothing to pop."), "error");
      return false;
    }
    const removed = stack.pop();
    minStack.pop();
    addLog("pop", null, removed, minStack.length ? minStack.at(-1) : null, stack.length);
    lastAction = { kind: "pop", removed, min: minStack.length ? minStack.at(-1) : null };
    setHighlight({ kind: "pop", removed });
    render();
    setStatus(
      shell,
      t(
        `pop() · นำ ${removed} ออก${minStack.length ? ` · ค่าต่ำสุด ${minStack.at(-1)}` : " · กองว่าง"}`,
        `pop() · removed ${removed}${minStack.length ? ` · minimum ${minStack.at(-1)}` : " · empty"}`,
      ),
    );
    return true;
  }

  function topValue() {
    if (stack.length === 0) {
      setStatus(shell, t("กองว่าง จึง top ไม่ได้", "The stack is empty; no top value."), "error");
      return false;
    }
    const value = stack.at(-1);
    addLog("top", value, null, minStack.at(-1), stack.length);
    lastAction = { kind: "top", value, min: minStack.at(-1) };
    setHighlight({ kind: "top", value });
    render();
    setStatus(
      shell,
      t(`top() → ${value} · ค่าต่ำสุด ${minStack.at(-1)}`, `top() → ${value} · minimum ${minStack.at(-1)}`),
    );
    return true;
  }

  function getMinValue() {
    if (minStack.length === 0) {
      setStatus(shell, t("กองว่าง จึง getMin ไม่ได้", "The stack is empty; no minimum."), "error");
      return false;
    }
    const value = minStack.at(-1);
    addLog("min", value, null, value, stack.length);
    lastAction = { kind: "min", value, min: value };
    setHighlight({ kind: "min", value });
    render();
    setStatus(
      shell,
      t(`getMin() → ${value} · ค่าต่ำสุด ${value}`, `getMin() → ${value} · minimum ${value}`),
    );
    return true;
  }

  function pushFromInput() {
    const raw = input.value.trim();
    const value = Number(raw);
    if (!/^[+-]?\d+$/.test(raw) || !Number.isInteger(value)) {
      input.setAttribute("aria-invalid", "true");
      setStatus(shell, t("ใส่จำนวนเต็ม", "Enter a whole number."), "error");
      return;
    }
    input.removeAttribute("aria-invalid");
    pushValue(value);
  }

  function makeSequence() {
    const ops = [];
    const simulated = [];
    for (let index = 0; index < RANDOM_SEQUENCE_LENGTH; index += 1) {
      let kind;
      if (index === 0) {
        kind = "push";
      } else {
        const roll = randomInteger(0, 99);
        if (simulated.length === 0 || roll < 38) kind = "push";
        else if (roll < 63) kind = "pop";
        else if (roll < 81) kind = "top";
        else kind = "min";
      }
      if (kind === "push") {
        const value = randomInteger(RANDOM_VALUE_MIN, RANDOM_VALUE_MAX);
        ops.push({ kind: "push", value });
        simulated.push(value);
      } else if (kind === "pop") {
        ops.push({ kind: "pop" });
        simulated.pop();
      } else {
        ops.push({ kind });
      }
    }
    return ops;
  }

  function updateSequenceButton() {
    sequenceButton.textContent = autoPlaying
      ? t("หยุดเล่นลำดับ", "Stop sequence")
      : t("เล่นลำดับสุ่ม", "Play random sequence");
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
    updateSequenceButton();
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      setStatus(shell, t("หยุดการเล่นลำดับอัตโนมัติ", "Auto-play paused."));
      return;
    }
    startAuto();
  }

  function startAuto() {
    stopAuto();
    sequence = makeSequence();
    sequenceIndex = 0;
    autoPlaying = true;
    updateSequenceButton();
    setStatus(
      shell,
      t(`กำลังเล่นลำดับสุ่ม ${sequence.length} คำสั่ง...`, `Playing a random sequence of ${sequence.length} operations...`),
    );
    runSequenceEntry(0);
    autoTimer = setInterval(() => {
      sequenceIndex += 1;
      if (sequenceIndex >= sequence.length) {
        finishAuto();
        return;
      }
      runSequenceEntry(sequenceIndex);
    }, 950);
  }

  function runSequenceEntry(index) {
    const entry = sequence[index];
    runOperation(entry);
    setStatus(
      shell,
      t(`ขั้น ${index + 1}/${sequence.length} · ${entry.kind}`, `Step ${index + 1}/${sequence.length} · ${entry.kind}`),
    );
    if (index === sequence.length - 1) finishAuto();
  }

  function finishAuto() {
    stopAuto();
    showFeedback(shell, "success", t("เล่นลำดับสุ่มครบแล้ว", "Random sequence finished."));
    setStatus(
      shell,
      t(
        `ลำดับครบ · ${stack.length} ค่า · ค่าต่ำสุด ${minStack.length ? minStack.at(-1) : "—"}`,
        `Sequence complete · ${stack.length} values · minimum ${minStack.length ? minStack.at(-1) : "—"}`,
      ),
      "success",
    );
  }

  function runOperation(entry) {
    if (entry.kind === "push") pushValue(entry.value);
    else if (entry.kind === "pop") popValue();
    else if (entry.kind === "top") topValue();
    else if (entry.kind === "min") getMinValue();
  }

  function stackItem(value, options) {
    const classes = ["min-stack-item"];
    if (options.secondary) classes.push("is-secondary");
    if (options.isTop) classes.push("is-top");
    if (options.isMin) classes.push("is-min");
    if (options.isHighlight) classes.push("is-highlight");
    const item = element("div", classes.join(" "));
    item.append(element("strong", "", String(value)));
    const badges = element("span", "min-stack-badges");
    if (options.isTop) badges.append(element("span", "min-stack-badge badge-top", t("top", "top")));
    if (options.isMin && options.showMinBadge) {
      badges.append(element("span", "min-stack-badge badge-min", t("min", "min")));
    }
    item.append(badges);
    return item;
  }

  function highlightMain(position, value, min) {
    if (!highlight) return false;
    if (highlight.kind === "push" || highlight.kind === "top") return position === 0 && value === stack.at(-1);
    if (highlight.kind === "pop") return position === 0 || value === min;
    if (highlight.kind === "min") return value === min;
    return false;
  }

  function highlightMin(position, value, min) {
    if (!highlight) return false;
    if (highlight.kind === "top" || highlight.kind === "min") return position === 0 && value === min;
    if (highlight.kind === "push") return position === 0 && value === min;
    if (highlight.kind === "pop") return position === 0;
    return false;
  }

  function render() {
    const min = minStack.length ? minStack.at(-1) : null;
    const top = stack.length ? stack.at(-1) : null;
    topStat.value.textContent = top === null || top === undefined ? "—" : String(top);
    minStat.value.textContent = min === null ? "—" : String(min);
    sizeStat.value.textContent = String(stack.length);
    mainCount.textContent = String(stack.length);
    minCount.textContent = String(minStack.length);

    if (stack.length === 0) {
      mainView.replaceChildren(element("div", "min-stack-empty", t("กองว่าง", "Stack is empty")));
    } else {
      const topFirst = [...stack].reverse();
      mainView.replaceChildren(
        ...topFirst.map((value, position) =>
          stackItem(value, {
            isTop: position === 0,
            isMin: value === min,
            showMinBadge: true,
            isHighlight: highlightMain(position, value, min),
          }),
        ),
      );
    }

    if (minStack.length === 0) {
      minView.replaceChildren(element("div", "min-stack-empty", t("min stack ว่าง", "Min stack is empty")));
    } else {
      const topFirst = [...minStack].reverse();
      minView.replaceChildren(
        ...topFirst.map((value, position) =>
          stackItem(value, {
            isTop: position === 0,
            isMin: true,
            secondary: true,
            showMinBadge: true,
            isHighlight: highlightMin(position, value, min),
          }),
        ),
      );
    }

    if (lastAction === null) {
      actionBanner.hidden = true;
      actionBanner.textContent = "";
    } else {
      actionBanner.hidden = false;
      actionBanner.dataset.kind = lastAction.kind;
      const minText = lastAction.min === null ? "—" : String(lastAction.min);
      if (lastAction.kind === "push") {
        actionBanner.textContent = t(
          `push(${lastAction.value}) · min ${minText}`,
          `push(${lastAction.value}) · min ${minText}`,
        );
      } else if (lastAction.kind === "pop") {
        actionBanner.textContent = t(
          `pop() · นำ ${lastAction.removed} ออก · min ${minText}`,
          `pop() · removed ${lastAction.removed} · min ${minText}`,
        );
      } else if (lastAction.kind === "top") {
        actionBanner.textContent = t(
          `top() → ${lastAction.value} · min ${minText}`,
          `top() → ${lastAction.value} · min ${minText}`,
        );
      } else {
        actionBanner.textContent = t(
          `getMin() → ${lastAction.value} · min ${minText}`,
          `getMin() → ${lastAction.value} · min ${minText}`,
        );
      }
    }

    logCount.textContent = String(logEntries.length);
    if (logEntries.length === 0) {
      logList.replaceChildren(element("li", "min-stack-log-empty", t("ยังไม่มีการดำเนินการ", "No operations yet.")));
    } else {
      logList.replaceChildren(
        ...logEntries.slice(0, 40).map((entry) => {
          const minText = entry.min === null ? "—" : String(entry.min);
          const sizeText = String(entry.size);
          const label =
            entry.kind === "push"
              ? `push(${entry.value})`
              : entry.kind === "pop"
                ? `pop() · นำ ${entry.removed} ออก`
                : entry.kind === "top"
                  ? `top() → ${entry.value}`
                  : `→ ${entry.value}`;
          const item = element("li");
          item.append(
            element("span", `min-stack-log-kind is-${entry.kind}`, entry.kind === "min" ? "getMin" : entry.kind),
            element("span", "", `${label} · min ${minText} · size ${sizeText}`),
          );
          return item;
        }),
      );
    }
  }

  render();
  setStatus(
    shell,
    t("เริ่มจากกองว่าง กรอกเลขแล้วกด Push", "Starting empty. Enter a number and press Push."),
  );
}