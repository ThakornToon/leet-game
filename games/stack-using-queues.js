import {
  actionButton,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const RANDOM_VALUE_MIN = 0;
const RANDOM_VALUE_MAX = 99;
const RANDOM_SEQUENCE_LENGTH = 6;
const MOVE_DELAY = 400;   // ms ทั้งหมดต่อการย้ายค่าหนึ่งตัวระหว่างคิว
const POP_DELAY = 700;    // ms ค้างค่าที่ถูกนำออกก่อนสลับคิว
const TOP_DELAY = 500;    // ms ค้างค่ายอดกองก่อนคืนค่ากลับ

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("กองโดยใช้คิว", "Stack using Queues"),
    description: t(
      "จำลองกอง (LIFO) ด้วยคิวสองอัน (FIFO) ดูทีละขั้นว่าค่าเคลื่อนย้ายระหว่างคิวอย่างไรเมื่อ push/pop/top",
      "Simulate a stack (LIFO) with two queues (FIFO). Watch each step as values move between queues on push/pop/top.",
    ),
  });

  let q1 = []; // คิวหลัก: ท้ายคิวคือยอดกอง (หัวคิวอยู่ทางซ้าย)
  let q2 = []; // คิวช่วยระหว่างย้ายค่าออกหรืออ่านยอดกอง
  let logs = [];
  let lastAction = null;
  let highlight = null; // { kind, value, phase, from, to }
  let animating = false;
  let sequence = [];
  let sequenceIndex = 0;
  let autoTimer = null;
  let autoPlaying = false;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ---------- ควบคุม ----------
  const pushInput = element("input", "module-input");
  pushInput.type = "number";
  pushInput.step = "1";
  pushInput.placeholder = "42";
  const pushField = element("label", "module-field", t("ค่าที่จะ push (จำนวนเต็ม)", "Value to push (whole number)"));
  pushField.append(pushInput);

  const controls = element("div", "min-stack-controls");
  controls.append(
    pushField,
    element(
      "p",
      "module-side-description",
      t("ใส่จำนวนเต็มแล้วกด Push ค่าจะต่อท้ายคิวหลัก (ท้ายคิวคือยอดกอง)", "Enter a whole number, then press Push to append to the back of the main queue (the back is the stack top).")
    ),
  );

  // ---------- เวที ----------
  const stage = element("div", "min-stack-stage");
  const panels = element("div", "min-stack-panels");

  function queuePanel(title, note, emptyText) {
    const panel = element("section", "min-stack-panel");
    const heading = element("div", "min-stack-panel-heading");
    heading.append(element("h3", "", title), element("span", "min-stack-count", "0"));
    const view = element("div", "min-stack-view");
    view.setAttribute("aria-live", "polite");
    panel.append(heading, view, element("p", "min-stack-note", note));
    return { panel, view, count: heading.querySelector(".min-stack-count"), emptyText };
  }

  const q1Panel = queuePanel(
    t("คิวหลัก q1 (ยอดกองอยู่ท้ายคิว)", "Main queue q1 (stack top at the back)"),
    t("push ต่อท้ายคิวนี้ · pop ย้ายทุกค่ายกเว้นท้ายไป q2 ทีละตัว แล้วนำท้ายออก แล้วสลับคิว", "Push appends here · pop moves every value except the back to q2 one at a time, removes the back, then swaps the queues."),
    t("คิวหลักว่าง", "Main queue is empty")
  );
  const q2Panel = queuePanel(
    t("คิวช่วย q2 (ระหว่างย้าย)", "Helper queue q2 (mid-transfer)"),
    t("ระหว่าง pop/top ค่าจะถูกย้ายมาทีละตัว แล้วสลับบทบาทกับ q1", "During pop/top values are moved here one at a time, then the queues swap roles."),
    t("คิวช่วยว่าง", "Helper queue is empty")
  );
  panels.append(q1Panel.panel, q2Panel.panel);

  // ---------- สรุปสถานะ ----------
  const readout = element("div", "min-stack-readout");
  function makeStat(label) {
    const wrap = element("div", "min-stack-stat");
    const value = element("strong", "min-stack-stat-value", "—");
    wrap.append(element("span", "min-stack-stat-label", label), value);
    return { wrap, value };
  }
  const topStat = makeStat(t("ยอดกอง (ท้ายคิว q1)", "Top (back of q1)"));
  const sizeStat = makeStat(t("ขนาดกอง", "Stack size"));
  const emptyStat = makeStat(t("กองว่างไหม", "Stack empty?"));
  readout.append(topStat.wrap, sizeStat.wrap, emptyStat.wrap);

  const actionBanner = element("div", "min-stack-action");
  actionBanner.hidden = true;

  const logPanel = element("section", "min-stack-log-panel");
  const logHeading = element("div", "min-stack-log-heading");
  logHeading.append(
    element("h3", "", t("บันทึกขั้นตอนล่าสุด", "Recent steps")),
    element("span", "min-stack-log-count", "0")
  );
  const logList = element("ol", "min-stack-log");
  logPanel.append(logHeading, logList);

  stage.append(panels, readout, actionBanner, logPanel);
  shell.board.append(controls, stage);

  // ---------- ปุ่ม ----------
  const pushButton = actionButton(t("Push", "Push"), () => { stopAuto(); pushFromInput(); }, "button-primary");
  const popButton = actionButton(t("Pop", "Pop"), () => { stopAuto(); popValue(); }, "button-outline");
  const topButton = actionButton(t("Top", "Top"), () => { stopAuto(); topValue(); }, "button-outline");
  const emptyButton = actionButton(t("ตรวจว่าง", "Empty"), () => { stopAuto(); checkEmpty(); }, "button-outline");
  const sequenceButton = actionButton(t("เล่นลำดับสุ่ม", "Play random sequence"), toggleAuto, "button-secondary");
  shell.actions.append(pushButton, popButton, topButton, emptyButton, sequenceButton);

  // ---------- แถบข้าง ----------
  sidePanel(
    shell.sidebar,
    t("หลักการ", "Idea"),
    t("กองด้วยคิวสองอัน", "Stack with two queues"),
    t(
      "push ใส่ค่าท้ายคิว q1 โดยท้ายคิวคือยอดกอง ทำได้ทันที O(1) ส่วน pop ต้องย้ายทุกค่ายกเว้นตัวท้ายจาก q1 ไป q2 ทีละตัว แล้วนำตัวท้ายออก แล้วสลับบทบาทของ q1 กับ q2 top ทำเช่นเดียวกันแต่อ่านค่าตัวท้ายแล้วคืนค่ากลับ empty ตรวจว่า q1 ว่างไหม ดังนั้น pop และ top จึงใช้เวลา O(n) ในกรณีแย่ที่สุด",
      "push appends to the back of q1 (the back is the stack top) in O(1). pop moves every value except the back from q1 to q2 one at a time, removes the back, then swaps the roles of q1 and q2. top does the same but reads the back and restores. empty checks whether q1 is empty. So pop and top are O(n) in the worst case."
    ),
  );
  comparePanel(
    shell.sidebar,
    t("ความซับซ้อนเวลา", "Time complexity"),
    t("ค่า worst-case ต่อการดำเนินการ", "Worst case per operation"),
    "",
    [
      [t("push", "push"), "O(1)", t("ต่อท้ายคิว", "append to queue")],
      [t("pop", "pop"), "O(n)", t("ย้ายน้อยกว่าทั้งหมดออกจาก q1 แล้วสลับคิว", "move all but the back out of q1, then swap queues")],
      [t("top", "top"), "O(n)", t("ย้ายทั้งหมดออกจาก q1 อ่านตัวท้ายแล้วคืนกลับ", "move everything out of q1, read the back, then restore")],
      [t("empty", "empty"), "O(1)", t("ตรวจขนาด q1", "check q1 size")],
      [t("พื้นที่", "Space"), "O(n)", t("เก็บค่าสูงสุด n ค่า", "store at most n values")],
    ],
  );

  // ---------- state & render ----------
  function addLog(kind, value, removed) {
    logs.unshift({ kind, value, removed, size: q1.length });
    if (logs.length > 80) logs.length = 80;
  }

  function highlightItem(queue, sourceName, index, value) {
    if (!highlight) return false;
    const lastIndex = queue.length - 1;
    if (highlight.kind === "push" && sourceName === "q1" && index === lastIndex && value === highlight.value) return true;
    if (highlight.kind === "pop" && sourceName === "q1" && index === 0 && value === highlight.value) return true;
    if (highlight.kind === "top" && sourceName === "q1" && index === 0 && value === highlight.value) return true;
    if (highlight.kind === "transfer") {
      if (highlight.phase === "leave" && highlight.from === sourceName && index === 0 && value === highlight.value) return true;
      if (highlight.phase === "arrive" && highlight.to === sourceName && index === lastIndex && value === highlight.value) return true;
    }
    return false;
  }

  function renderQueue(view, queue, sourceName, isMain) {
    view.replaceChildren();
    if (queue.length === 0) {
      view.append(element("div", "min-stack-empty", sourceName === "q1" ? q1Panel.emptyText : q2Panel.emptyText));
      return;
    }
    const lastIndex = queue.length - 1;
    queue.forEach((value, index) => {
      const isRear = index === lastIndex;
      const cls = ["min-stack-item"];
      if (isMain && isRear) cls.push("is-top");
      if (highlightItem(queue, sourceName, index, value)) cls.push("is-highlight");
      const item = element("div", cls.join(" "));
      item.append(element("strong", "", String(value)));
      const badges = element("span", "min-stack-badges");
      if (index === 0) badges.append(element("span", "min-stack-badge", t("หัว", "front")));
      if (isMain && isRear) badges.append(element("span", "min-stack-badge badge-top", t("ยอด", "top")));
      item.append(badges);
      view.append(item);
    });
  }

  function render() {
    const top = q1.length ? q1.at(-1) : null;
    topStat.value.textContent = top === null ? "—" : String(top);
    sizeStat.value.textContent = String(q1.length);
    emptyStat.value.textContent = q1.length === 0 ? t("ใช่", "Yes") : t("ไม่ใช่", "No");

    q1Panel.count.textContent = String(q1.length);
    q2Panel.count.textContent = String(q2.length);

    renderQueue(q1Panel.view, q1, "q1", true);
    renderQueue(q2Panel.view, q2, "q2", false);

    if (lastAction === null) {
      actionBanner.hidden = true;
      actionBanner.textContent = "";
    } else {
      actionBanner.hidden = false;
      actionBanner.dataset.kind = lastAction.kind;
      if (lastAction.kind === "push") {
        actionBanner.textContent = t(
          `push(${lastAction.value}) · ขนาด ${lastAction.size}`,
          `push(${lastAction.value}) · size ${lastAction.size}`
        );
      } else if (lastAction.kind === "pop") {
        actionBanner.textContent = t(
          `pop() → นำ ${lastAction.removed} ออก · ขนาด ${lastAction.size}`,
          `pop() → removed ${lastAction.removed} · size ${lastAction.size}`
        );
      } else if (lastAction.kind === "top") {
        actionBanner.textContent = t(
          `top() → ${lastAction.value} · ขนาด ${lastAction.size}`,
          `top() → ${lastAction.value} · size ${lastAction.size}`
        );
      } else {
        actionBanner.textContent = lastAction.empty
          ? t("กองว่างอยู่", "The stack is empty.")
          : t(`กองไม่ว่าง · ขนาด ${lastAction.size}`, `The stack is not empty · size ${lastAction.size}`);
      }
    }

    logHeading.querySelector(".min-stack-log-count").textContent = String(logs.length);
    if (logs.length === 0) {
      logList.replaceChildren(element("li", "min-stack-log-empty", t("ยังไม่มีการดำเนินการ", "No operations yet.")));
    } else {
      logList.replaceChildren(
        ...logs.slice(0, 40).map((entry) => {
          const item = element("li");
          const label =
            entry.kind === "push"
              ? `push(${entry.value})`
              : entry.kind === "pop"
                ? `pop() → นำ ${entry.removed} ออก`
                : entry.kind === "top"
                  ? `top() → ${entry.value}`
                  : entry.empty
                    ? "empty() → ว่าง"
                    : "empty() → ไม่ว่าง";
          item.append(
            element("span", `min-stack-log-kind is-${entry.kind}`, entry.kind === "top" ? "top" : entry.kind),
            element("span", "", `${label} · ขนาด ${entry.size}`)
          );
          return item;
        })
      );
    }
  }

  // ---------- การดำเนินการ ----------
  function pushValue(value) {
    q1.push(value);
    highlight = { kind: "push", value };
    render();
    setTimeout(() => {
      highlight = null;
      render();
    }, 700);
    addLog("push", value, null);
    lastAction = { kind: "push", value, size: q1.length };
    setStatus(shell, t(`push(${value}) · ยอดกอง ${q1.at(-1)}`, `push(${value}) · stack top ${q1.at(-1)}`));
  }

  function pushFromInput() {
    stopAuto();
    const raw = pushInput.value.trim();
    const value = Number(raw);
    if (!/^[+-]?\d+$/.test(raw) || !Number.isInteger(value)) {
      pushInput.setAttribute("aria-invalid", "true");
      setStatus(shell, t("ใส่จำนวนเต็ม", "Enter a whole number."), "error");
      return;
    }
    pushInput.removeAttribute("aria-invalid");
    pushInput.value = "";
    pushValue(value);
  }

  async function moveOne(fromQueue, toQueue, fromName, toName) {
    const value = fromQueue[0];
    highlight = { kind: "transfer", value, phase: "leave", from: fromName, to: toName };
    render();
    await sleep(MOVE_DELAY * 0.45);
    fromQueue.shift();
    highlight = null;
    render();
    await sleep(MOVE_DELAY * 0.1);
    toQueue.push(value);
    highlight = { kind: "transfer", value, phase: "arrive", from: fromName, to: toName };
    render();
    await sleep(MOVE_DELAY * 0.45);
    highlight = null;
    render();
  }

  async function popValue() {
    if (animating) return;
    if (q1.length === 0) {
      setStatus(shell, t("กองว่าง จึง pop ไม่ได้", "The stack is empty; nothing to pop."), "error");
      return;
    }
    animating = true;
    while (q1.length > 1) await moveOne(q1, q2, "q1", "q2");
    const removed = q1.shift();
    highlight = { kind: "pop", value: removed };
    render();
    await sleep(POP_DELAY);
    [q1, q2] = [q2, []];
    highlight = null;
    animating = false;
    addLog("pop", null, removed);
    lastAction = { kind: "pop", removed, size: q1.length };
    const top = q1.length ? q1.at(-1) : null;
    setStatus(
      shell,
      t(
        `pop() → นำ ${removed} ออก · ยอดกอง ${top === null ? "—" : top} · ขนาด ${q1.length}`,
        `pop() → removed ${removed} · top ${top === null ? "—" : top} · size ${q1.length}`
      )
    );
    render();
  }

  async function topValue() {
    if (animating) return;
    if (q1.length === 0) {
      setStatus(shell, t("กองว่าง จึง top ไม่ได้", "The stack is empty; no top value."), "error");
      return;
    }
    animating = true;
    let topSeen = null;
    while (q1.length > 0) {
      const value = q1[0];
      if (q1.length === 1) {
        topSeen = value;
        highlight = { kind: "top", value, phase: "leave" };
        render();
        await sleep(MOVE_DELAY * 0.45);
        q1.shift();
        highlight = null;
        render();
        await sleep(MOVE_DELAY * 0.1);
        q2.push(value);
        highlight = { kind: "top", value, phase: "arrive" };
        render();
        await sleep(TOP_DELAY);
        break;
      }
      await moveOne(q1, q2, "q1", "q2");
    }
    [q1, q2] = [q2, []];
    highlight = null;
    animating = false;
    addLog("top", topSeen, null);
    lastAction = { kind: "top", value: topSeen, size: q1.length };
    setStatus(shell, t(`top() → ${topSeen}`, `top() → ${topSeen}`));
    render();
  }

  function checkEmpty() {
    const empty = q1.length === 0;
    addLog("empty", null, null);
    lastAction = { kind: "empty", empty, size: q1.length };
    setStatus(
      shell,
      t(empty ? "กองว่างอยู่" : `กองไม่ว่าง · ขนาด ${q1.length}`, empty ? "The stack is empty." : `The stack is not empty · size ${q1.length}`),
      empty ? "success" : ""
    );
    render();
  }

  // ---------- ลำดับสุ่ม ----------
  function makeSequence() {
    const ops = [];
    const simulated = [];
    for (let index = 0; index < RANDOM_SEQUENCE_LENGTH; index += 1) {
      let kind;
      if (index === 0 || simulated.length === 0) {
        kind = "push";
      } else {
        const roll = randomInteger(0, 99);
        if (roll < 40) kind = "push";
        else if (roll < 65) kind = "pop";
        else if (roll < 85) kind = "top";
        else kind = "empty";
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
    sequenceButton.textContent = autoPlaying ? t("หยุดเล่นลำดับ", "Stop sequence") : t("เล่นลำดับสุ่ม", "Play random sequence");
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
    updateSequenceButton();
  }

  async function runSequenceEntry(index) {
    const entry = sequence[index];
    if (entry.kind === "push") pushValue(entry.value);
    else if (entry.kind === "pop") await popValue();
    else if (entry.kind === "top") await topValue();
    else if (entry.kind === "empty") checkEmpty();
    setStatus(
      shell,
      t(`ขั้น ${index + 1}/${sequence.length} · ${entry.kind === "empty" ? "empty" : entry.kind}`, `Step ${index + 1}/${sequence.length} · ${entry.kind === "empty" ? "empty" : entry.kind}`)
    );
  }

  function startAuto() {
    stopAuto();
    sequence = makeSequence();
    sequenceIndex = 0;
    autoPlaying = true;
    updateSequenceButton();
    setStatus(shell, t(`กำลังเล่นลำดับสุ่ม ${sequence.length} คำสั่ง...`, `Playing a random sequence of ${sequence.length} operations...`));
    (async () => {
      for (let i = 0; i < sequence.length; i += 1) {
        if (!autoPlaying) return;
        sequenceIndex = i;
        await runSequenceEntry(i);
      }
      finishAuto();
    })();
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      setStatus(shell, t("หยุดเล่นลำดับชั่วคราว", "Auto-play paused."));
      return;
    }
    startAuto();
  }

  function finishAuto() {
    stopAuto();
    showFeedback(shell, "success", t("เล่นลำดับสุ่มครบแล้ว", "Random sequence finished."));
    setStatus(
      shell,
      t(`ลำดับครบ · ขนาด ${q1.length} · ยอดกอง ${q1.length ? q1.at(-1) : "—"}`, `Sequence complete · size ${q1.length} · top ${q1.length ? q1.at(-1) : "—"}`),
      "success"
    );
  }

  render();
  setStatus(shell, t("เริ่มจากคิวว่าง กรอกเลขแล้วกด Push", "Start with an empty queue. Enter a number and press Push."));
}
