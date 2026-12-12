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
const MOVE_DELAY = 420;   // ms ต่อการย้ายค่าหนึ่งตัวระหว่าง back → front
const POP_DELAY = 650;    // ms ค้างค่าที่ถูกนำออกจาก front
const PEEK_DELAY = 550;   // ms ค้างค่าที่มองบน front
const HIGHLIGHT_DELAY = 800;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("คิวโดยใช้กองข้อมูล", "Queue using Stacks"),
    description: t(
      "จำลองคิว (FIFO) ด้วย back และ front สองกอง ดูทีละขั้นว่าค่าย้ายระหว่าง back/front เมื่อ push/pop/peek",
      "Simulate a queue (FIFO) with two stacks, back and front. Watch each step as values move between back and front on push/pop/peek.",
    ),
  });

  let backStack = [];   // รับ push ทั้งหมด
  let frontStack = [];  // ใช้ pop/peek · top คือหน้าคิว
  let logEntries = [];
  let highlight = null;
  let highlightTimer = null;
  let animating = false;
  let sequence = [];
  let sequenceIndex = 0;
  let autoPlaying = false;
  let bannerKind = "";
  let bannerText = "";

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const pushField = labelledInput(t("ค่าที่จะ push (จำนวนเต็ม)", "Value to push (whole number)"), {
    type: "number",
    step: "1",
    placeholder: "42",
  });
  const controls = element("div", "min-stack-controls");
  controls.append(
    pushField.label,
    element(
      "p",
      "module-side-description",
      t(
        "push ลง back stack ทันที · เมื่อ front ว่างแล้วสั่ง pop/peek จะย้ายทุกค่าจาก back ไป front ทีละตัวก่อน",
        "push lands on the back stack · when front is empty, pop/peek move every value from back to front one at a time first.",
      ),
    ),
  );

  const stage = element("div", "min-stack-stage");
  const panels = element("div", "min-stack-panels");

  function stackPanel(title, note, emptyText) {
    const panel = element("section", "min-stack-panel");
    const heading = element("div", "min-stack-panel-heading");
    heading.append(element("h3", "", title), element("span", "min-stack-count", "0"));
    const view = element("div", "min-stack-view");
    view.setAttribute("aria-live", "polite");
    panel.append(heading, view, element("p", "module-side-description", note));
    return { panel, view, count: heading.querySelector(".min-stack-count"), emptyText };
  }

  const backPanel = stackPanel(
    t("back stack (รับ push)", "back stack (push side)"),
    t(
      "top คือค่าที่ push ล่าสุด · ถ้า front ว่าง ก้น back คือหน้าคิว",
      "top is the latest push · if front is empty, the bottom of back is the queue front.",
    ),
    t("back stack ว่าง", "back stack is empty"),
  );
  const frontPanel = stackPanel(
    t("front stack (pop/peek)", "front stack (pop/peek side)"),
    t("top ของ front คือหน้าคิว · ถ้า front ว่าง adjust() จะย้าย back มาเติม · ถ้า front มีค่า adjust() ข้ามการย้าย", "front top is the queue front · if front is empty, adjust() moves back into it · if front has values, adjust() skips the transfer."),
    t("front stack ว่าง", "front stack is empty"),
  );
  panels.append(backPanel.panel, frontPanel.panel);

  const readout = element("div", "min-stack-readout");
  function makeStat(label) {
    const wrap = element("div", "min-stack-stat");
    const value = element("strong", "min-stack-stat-value", "—");
    wrap.append(element("span", "min-stack-stat-label", label), value);
    return { wrap, value };
  }
  const frontStat = makeStat(t("หน้าคิว (front top)", "Queue front (front top)"));
  const backSizeStat = makeStat(t("ขนาด back", "back size"));
  const frontSizeStat = makeStat(t("ขนาด front", "front size"));
  readout.append(frontStat.wrap, backSizeStat.wrap, frontSizeStat.wrap);

  const actionBanner = element("div", "min-stack-action");
  actionBanner.hidden = true;

  const logPanel = element("section", "min-stack-log-panel");
  const logHeading = element("div", "min-stack-log-heading");
  logHeading.append(
    element("h3", "", t("ขั้นตอนล่าสุด", "Recent steps")),
    element("span", "min-stack-log-count", "0"),
  );
  const logList = element("ol", "min-stack-log");
  logPanel.append(logHeading, logList);

  stage.append(panels, readout, actionBanner, logPanel);
  shell.board.append(controls, stage);

  const pushButton = actionButton(t("Push", "Push"), () => { stopAuto(); pushFromInput(); }, "button-primary");
  const popButton = actionButton(t("Pop", "Pop"), () => { stopAuto(); popValue(); }, "button-outline");
  const peekButton = actionButton(t("Peek", "Peek"), () => { stopAuto(); peekValue(); }, "button-outline");
  const emptyButton = actionButton(t("Empty", "Empty"), () => { stopAuto(); checkEmpty(); }, "button-outline");
  const sequenceButton = actionButton(t("เล่นลำดับสุ่ม", "Play random sequence"), toggleAuto, "button-secondary");
  shell.actions.append(pushButton, popButton, peekButton, emptyButton, sequenceButton);

  sidePanel(
    shell.sidebar,
    t("หลักการ", "Idea"),
    t("สองกองจำลองคิว", "Two stacks act as one queue"),
    t(
      "push ลง back stack ทันที · เมื่อ front ว่างและต้อง pop/peek จะสั่ง adjust() ย้ายทุกค่าจาก back ไป front ทีละตัว ทำให้ลำดับกลับด้าน top ของ front จึงเป็นหน้าคิว · ถ้า front มีค่าอยู่ adjust() จะข้ามการย้ายและใช้ top ของ front ได้ทันที · empty ตรวจว่าทั้งสองกองว่างหรือไม่",
      "push lands on the back stack. When front is empty and you pop or peek, adjust() moves every value from back to front one at a time, reversing the order so front top is the queue front. If front already has values, adjust() skips the transfer and pop/peek use front top instantly. empty checks both stacks.",
    ),
  );
  comparePanel(
    shell.sidebar,
    t("ความซับซ้อนเวลา", "Time complexity"),
    t("ต่อการดำเนินการ", "Per operation"),
    "",
    [
      [t("push", "push"), "O(1)", t("เข้า back stack ทันที", "straight onto the back stack")],
      [t("pop / peek", "pop / peek"), t("O(1) เฉลี่ย", "O(1) amortized"), t("แต่ละค่าถูกย้าย back→front ครั้งเดียว · แย่สุด O(n) เมื่อต้องย้ายครั้งแรก", "each value moves back→front once · worst case O(n) on the first transfer")],
      [t("empty", "empty"), "O(1)", t("ตรวจขนาดสองกอง", "check both stack sizes")],
      [t("พื้นที่", "Space"), "O(n)", t("เก็บค่าได้สูงสุด n ค่า", "store at most n values")],
    ],
  );

  function addLog(kind, text) {
    logEntries.unshift({ kind, text });
    if (logEntries.length > 80) logEntries.length = 80;
  }

  function setHighlight(next) {
    highlight = next;
    if (highlightTimer !== null) {
      clearTimeout(highlightTimer);
      highlightTimer = null;
    }
    if (next === null) return;
    highlightTimer = setTimeout(() => {
      highlight = null;
      highlightTimer = null;
      render();
    }, HIGHLIGHT_DELAY);
  }

  function setBanner(kind, text) {
    bannerKind = kind;
    bannerText = text;
  }

  function queueFrontInfo() {
    if (frontStack.length) return { stackName: "front", position: 0 };
    if (backStack.length) return { stackName: "back", position: backStack.length - 1 };
    return null;
  }

  function queueFrontValue() {
    const info = queueFrontInfo();
    if (!info) return null;
    return info.stackName === "front" ? frontStack.at(-1) : backStack[0];
  }

  function stackItem(value, options) {
    const classes = ["min-stack-item"];
    if (options.secondary) classes.push("is-secondary");
    if (options.isTop) classes.push("is-top");
    if (options.isHighlight) classes.push("is-highlight");
    const item = element("div", classes.join(" "));
    item.append(element("strong", "", String(value)));
    const badges = element("span", "min-stack-badges");
    if (options.isTop) badges.append(element("span", "min-stack-badge badge-top", t("top", "top")));
    if (options.isFront) badges.append(element("span", "min-stack-badge badge-min", t("front", "front")));
    item.append(badges);
    return item;
  }

  function isHighlighted(stackName, position, value) {
    if (!highlight) return false;
    if (highlight.kind === "push") return stackName === "back" && position === 0 && value === highlight.value;
    if (highlight.kind === "pop" || highlight.kind === "peek") {
      return stackName === "front" && position === 0 && value === highlight.value;
    }
    if (highlight.kind === "transfer") {
      if (highlight.phase === "leave") return stackName === highlight.from && position === 0 && value === highlight.value;
      if (highlight.phase === "arrive") return stackName === highlight.to && position === 0 && value === highlight.value;
    }
    return false;
  }

  function renderStack(panel, stack, stackName, secondary) {
    panel.count.textContent = String(stack.length);
    if (stack.length === 0) {
      panel.view.replaceChildren(element("div", "min-stack-empty", panel.emptyText));
      return;
    }
    const front = queueFrontInfo();
    const topFirst = [...stack].reverse();
    panel.view.replaceChildren(
      ...topFirst.map((value, position) =>
        stackItem(value, {
          secondary,
          isTop: position === 0,
          isFront: front?.stackName === stackName && front.position === position,
          isHighlight: isHighlighted(stackName, position, value),
        }),
      ),
    );
  }

  function render() {
    const front = queueFrontValue();
    frontStat.value.textContent = front === null ? "—" : String(front);
    backSizeStat.value.textContent = String(backStack.length);
    frontSizeStat.value.textContent = String(frontStack.length);

    renderStack(backPanel, backStack, "back", false);
    renderStack(frontPanel, frontStack, "front", true);

    actionBanner.hidden = !bannerText;
    actionBanner.textContent = bannerText;
    if (bannerKind) actionBanner.dataset.kind = bannerKind;
    else delete actionBanner.dataset.kind;

    logHeading.querySelector(".min-stack-log-count").textContent = String(logEntries.length);
    if (logEntries.length === 0) {
      logList.replaceChildren(element("li", "min-stack-log-empty", t("ยังไม่มีการดำเนินการ", "No operations yet.")));
    } else {
      logList.replaceChildren(
        ...logEntries.slice(0, 40).map((entry) => {
          const item = element("li");
          item.append(
            element("span", `min-stack-log-kind is-${entry.kind}`, entry.kind === "peek" ? "peek" : entry.kind),
            element("span", "", entry.text),
          );
          return item;
        }),
      );
    }
  }

  function pushValue(value) {
    if (animating) return false;
    backStack.push(value);
    setHighlight({ kind: "push", value });
    setBanner("push", t(`ขั้น 1/1 · push(${value}) → back stack`, `Step 1/1 · push(${value}) → back stack`));
    addLog("push", t(`push(${value}) → back stack`, `push(${value}) → back stack`));
    setStatus(
      shell,
      t(`push(${value}) · ขนาด back ${backStack.length}`, `push(${value}) · back size ${backStack.length}`),
    );
    render();
    return true;
  }

  function pushFromInput() {
    if (animating) {
      setStatus(shell, t("รอขั้นตอนก่อนหน้าจบก่อน", "Wait for the current step to finish."), "error");
      return false;
    }
    stopAuto();
    const raw = pushField.input.value.trim();
    const value = Number(raw);
    if (!/^[+-]?\d+$/.test(raw) || !Number.isInteger(value)) {
      pushField.input.setAttribute("aria-invalid", "true");
      setStatus(shell, t("ใส่จำนวนเต็ม", "Enter a whole number."), "error");
      return false;
    }
    pushField.input.removeAttribute("aria-invalid");
    pushField.input.value = "";
    return pushValue(value);
  }

  async function moveOne(fromStack, toStack, fromName, toName, kind, step, total) {
    const value = fromStack.at(-1);
    setHighlight({ kind: "transfer", value, phase: "leave", from: fromName, to: toName });
    setBanner(kind, t(`adjust() · ขั้น ${step}/${total} · ย้าย ${value} จาก ${fromName} → ${toName}`, `adjust() · Step ${step}/${total} · move ${value} from ${fromName} → ${toName}`));
    addLog("transfer", t(`adjust() · ย้าย ${value} จาก ${fromName} → ${toName}`, `adjust() · move ${value} from ${fromName} → ${toName}`));
    render();
    await sleep(MOVE_DELAY * 0.45);
    fromStack.pop();
    setHighlight(null);
    render();
    await sleep(MOVE_DELAY * 0.1);
    toStack.push(value);
    setHighlight({ kind: "transfer", value, phase: "arrive", from: fromName, to: toName });
    render();
    await sleep(MOVE_DELAY * 0.45);
    setHighlight(null);
    render();
  }

  async function popValue() {
    if (animating) {
      setStatus(shell, t("รอขั้นตอนก่อนหน้าจบก่อน", "Wait for the current step to finish."), "error");
      return false;
    }
    if (backStack.length === 0 && frontStack.length === 0) {
      setStatus(shell, t("คิวว่าง จึง pop ไม่ได้", "The queue is empty; nothing to pop."), "error");
      return false;
    }
    animating = true;
    const didTransfer = frontStack.length === 0;
    const total = didTransfer ? backStack.length + 1 : 1;
    let step = 0;
    if (didTransfer) {
      while (backStack.length > 0) {
        step += 1;
        await moveOne(backStack, frontStack, "back", "front", "pop", step, total);
      }
    } else {
      addLog("adjust", t("adjust() · front มีค่าอยู่ จึงไม่ต้องย้าย", "adjust() · front has values, so no transfer."));
    }
    const removed = frontStack.pop();
    step += 1;
    setHighlight({ kind: "pop", value: removed });
    setBanner("pop", t(`ขั้น ${step}/${total} · pop() → นำ ${removed} ออกจาก front`, `Step ${step}/${total} · pop() → removed ${removed} from front`));
    addLog("pop", t(`pop() → นำ ${removed} ออก`, `pop() → removed ${removed}`));
    setStatus(
      shell,
      t(
        `pop() → นำ ${removed} ออก${didTransfer ? " · adjust(): front ว่าง ย้ายทั้งหมด" : " · adjust(): front มีค่าอยู่ ข้ามการย้าย"} · ขนาดคิว ${backStack.length + frontStack.length}`,
        `pop() → removed ${removed}${didTransfer ? " · adjust(): front empty, moved all" : " · adjust(): front has values, skipping transfer"} · queue size ${backStack.length + frontStack.length}`,
      ),
    );
    render();
    await sleep(POP_DELAY);
    setHighlight(null);
    animating = false;
    render();
    return true;
  }

  async function peekValue() {
    if (animating) {
      setStatus(shell, t("รอขั้นตอนก่อนหน้าจบก่อน", "Wait for the current step to finish."), "error");
      return false;
    }
    if (backStack.length === 0 && frontStack.length === 0) {
      setStatus(shell, t("คิวว่าง จึง peek ไม่ได้", "The queue is empty; no front value."), "error");
      return false;
    }
    animating = true;
    const didTransfer = frontStack.length === 0;
    const total = didTransfer ? backStack.length + 1 : 1;
    let step = 0;
    if (didTransfer) {
      while (backStack.length > 0) {
        step += 1;
        await moveOne(backStack, frontStack, "back", "front", "peek", step, total);
      }
    } else {
      addLog("adjust", t("adjust() · front มีค่าอยู่ จึงไม่ต้องย้าย", "adjust() · front has values, so no transfer."));
    }
    const value = frontStack.at(-1);
    step += 1;
    setHighlight({ kind: "peek", value });
    setBanner("peek", t(`ขั้น ${step}/${total} · peek() → ${value}`, `Step ${step}/${total} · peek() → ${value}`));
    addLog("peek", t(`peek() → ${value}`, `peek() → ${value}`));
    setStatus(
      shell,
      t(
        `peek() → ${value} · หน้าคิวคือ ${value}${didTransfer ? " · adjust(): front ว่าง ย้ายทั้งหมด" : " · adjust(): front มีค่าอยู่ ข้ามการย้าย"}`,
        `peek() → ${value} · queue front is ${value}${didTransfer ? " · adjust(): front empty, moved all" : " · adjust(): front has values, skipping transfer"}`,
      ),
    );
    render();
    await sleep(PEEK_DELAY);
    setHighlight(null);
    animating = false;
    render();
    return true;
  }

  function checkEmpty() {
    if (animating) {
      setStatus(shell, t("รอขั้นตอนก่อนหน้าจบก่อน", "Wait for the current step to finish."), "error");
      return false;
    }
    const empty = backStack.length === 0 && frontStack.length === 0;
    setBanner("empty", t(`ขั้น 1/1 · empty() → ${empty ? "คิวว่าง" : `ไม่ว่าง · ขนาด ${backStack.length + frontStack.length}`}`, `Step 1/1 · empty() → ${empty ? "empty" : `not empty · size ${backStack.length + frontStack.length}`}`));
    addLog("empty", t(`empty() → ${empty ? "ว่าง" : "ไม่ว่าง"}`, `empty() → ${empty ? "empty" : "not empty"}`));
    setStatus(
      shell,
      t(empty ? "คิวว่างอยู่" : `คิวไม่ว่าง · ขนาด ${backStack.length + frontStack.length}`, empty ? "The queue is empty." : `The queue is not empty · size ${backStack.length + frontStack.length}`),
      empty ? "success" : "",
    );
    render();
    return true;
  }

  function makeSequence() {
    const ops = [];
    const simulatedBack = [];
    const simulatedFront = [];
    const total = () => simulatedBack.length + simulatedFront.length;
    for (let index = 0; index < RANDOM_SEQUENCE_LENGTH; index += 1) {
      let kind;
      if (index === 0 || total() === 0) {
        kind = "push";
      } else {
        const roll = randomInteger(0, 99);
        if (roll < 45) kind = "push";
        else if (roll < 75) kind = "pop";
        else if (roll < 90) kind = "peek";
        else kind = "empty";
      }
      if (kind === "push") {
        const value = randomInteger(RANDOM_VALUE_MIN, RANDOM_VALUE_MAX);
        ops.push({ kind: "push", value });
        simulatedBack.push(value);
      } else if (kind === "pop") {
        ops.push({ kind: "pop" });
        if (simulatedFront.length === 0) {
          while (simulatedBack.length > 0) simulatedFront.push(simulatedBack.pop());
        }
        simulatedFront.pop();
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
    autoPlaying = false;
    updateSequenceButton();
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      setStatus(shell, t("หยุดเล่นลำดับชั่วคราว", "Auto-play paused."));
      return;
    }
    startAuto();
  }

  async function runSequenceEntry(index) {
    const entry = sequence[index];
    if (entry.kind === "push") pushValue(entry.value);
    else if (entry.kind === "pop") await popValue();
    else if (entry.kind === "peek") await peekValue();
    else if (entry.kind === "empty") checkEmpty();
    setStatus(
      shell,
      t(`ขั้น ${index + 1}/${sequence.length} · ${entry.kind}`, `Step ${index + 1}/${sequence.length} · ${entry.kind}`),
    );
  }

  async function runSequence() {
    for (let index = 0; index < sequence.length; index += 1) {
      if (!autoPlaying) return;
      sequenceIndex = index;
      await runSequenceEntry(index);
    }
    finishAuto();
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
    runSequence();
  }

  function finishAuto() {
    stopAuto();
    showFeedback(shell, "success", t("เล่นลำดับสุ่มครบแล้ว", "Random sequence finished."));
    setStatus(
      shell,
      t(`ลำดับครบ · ขนาดคิว ${backStack.length + frontStack.length} · หน้าคิว ${queueFrontValue() ?? "—"}`, `Sequence complete · queue size ${backStack.length + frontStack.length} · front ${queueFrontValue() ?? "—"}`),
      "success",
    );
  }

  render();
  setStatus(shell, t("เริ่มจากคิวว่าง กรอกเลขแล้วกด Push", "Start with an empty queue. Enter a number and press Push."));
}