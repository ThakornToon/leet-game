import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js?v=230";
import { applyStickyActionBar } from "./sticky-actions.js?v=16";
import { LIMITS, buildSteps, generateProblem, parseAnswer } from "./server-load-core.js?v=5";

const AUTO_DELAY_MS = 1100;
const INITIAL_PROBLEM = {
  servers: 3,
  arrival: [1, 2, 3, 4, 5],
  load: [5, 2, 3, 3, 3],
};

function statBox(label, value, accent = false) {
  const item = element("div", `sl-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "sl-stat-label", label), element("strong", "sl-stat-value", value));
  return item;
}

function dataChip(label, value, index, current) {
  const chip = element("span", `sl-data-chip${current ? " is-current" : ""}`, String(value));
  chip.setAttribute(
    "aria-label",
    t(
      `${label}[${index + 1}] = ${value}${current ? " (กำลังดู)" : ""}`,
      `${label}[${index + 1}] = ${value}${current ? " (current)" : ""}`,
    ),
  );
  return chip;
}

function busyTimes(step) {
  return step.busyUntil ?? step.busyAfter ?? new Array(step.servers).fill(0);
}

function serverCard(server, step) {
  const count = (step.counts ?? step.countsAfter)?.[server] ?? 0;
  const busy = busyTimes(step)[server];
  const current = step.kind === "request";
  const preferred = current && step.preferred === server;
  const assigned = current && step.assigned === server;
  const leader = step.kind === "done" && count === step.max;
  const classes = ["sl-server"];
  if (preferred) classes.push("is-preferred");
  if (assigned) classes.push("is-assigned");
  if (leader) classes.push("is-leader");
  const state = busy > 0
    ? t(`ไม่ว่างถึง t=${busy}`, `busy until t=${busy}`)
    : t("ว่าง", "free");

  const card = element("div", classes.join(" "));
  card.append(
    element("span", "sl-server-id", `S${server}`),
    element("strong", "sl-server-count", String(count)),
    element("span", "sl-server-state", state),
  );
  card.setAttribute(
    "aria-label",
    t(
      `เซิร์ฟเวอร์ S${server} จำนวน ${count} งาน ${busy > 0 ? `ไม่ว่างถึง t=${busy}` : "ว่าง"}`,
      `Server S${server}: ${count} requests, ${busy > 0 ? `busy until t=${busy}` : "free"}`,
    ),
  );
  return card;
}

function scanRow(entry, chosen, dropped) {
  const classes = ["sl-scan-row"];
  if (entry.free) classes.push("is-free");
  else classes.push("is-busy");
  if (chosen) classes.push("is-chosen");
  if (dropped) classes.push("is-dropped");

  const row = element("div", classes.join(" "));
  row.append(
    element("span", "sl-scan-server", `S${entry.server}`),
    element("span", "sl-scan-busy", t(
      `busy until ${entry.busyUntil}`,
      `busy until ${entry.busyUntil}`,
    )),
    element("span", "sl-scan-state", entry.free ? t("ว่าง", "free") : t("ไม่ว่าง", "busy")),
  );
  row.setAttribute(
    "aria-label",
    t(
      `S${entry.server} busy until ${entry.busyUntil}, ${entry.free ? "ว่าง" : "ไม่ว่าง"}${chosen ? " เลือก" : ""}`,
      `S${entry.server} busy until ${entry.busyUntil}, ${entry.free ? "free" : "busy"}${chosen ? ", chosen" : ""}`,
    ),
  );
  return row;
}

function countRow(server, count, max) {
  const row = element("div", `sl-count-row${count === max ? " is-leader" : ""}`);
  const bar = element("div", "sl-count-bar");
  const fill = element("span");
  fill.style.width = `${max > 0 ? (count / max) * 100 : 0}%`;
  bar.append(fill);
  row.append(
    element("span", "sl-count-server", `S${server}`),
    bar,
    element("strong", "sl-count-value", String(count)),
  );
  return row;
}

function logRow(entry, index, isCurrent) {
  const done = entry.kind === "done";
  const dropped = entry.kind === "request" && entry.dropped;
  const classes = ["sl-log-row"];
  if (isCurrent) classes.push("is-current");
  if (dropped) classes.push("is-dropped");
  if (done) classes.push("is-result");

  const row = element("button", classes.join(" "));
  row.type = "button";
  const time = done ? t("สรุป", "result") : `t=${entry.arrival} · +${entry.load}`;
  const result = done
    ? t("busiest", "busiest")
    : dropped
      ? t("ยกเลิก", "dropped")
      : `→ S${entry.assigned}`;
  const count = done
    ? `max ${entry.max}`
    : entry.kind === "request"
      ? entry.dropped
        ? ""
        : `S${entry.assigned}: ${entry.countsAfter[entry.assigned]}`
      : "";

  row.append(
    element("span", "sl-log-index", entry.kind === "request" ? String(entry.index) : String(index + 1)),
    element("span", "sl-log-time", time),
    element("span", "sl-log-result", result),
    element("span", "sl-log-count", count),
  );
  row.setAttribute(
    "aria-label",
    t(
      done
        ? `ขั้น ${index + 1}: สรุป busiest ${entry.busiest.join(", ")}`
        : dropped
          ? `ขั้น ${index + 1}: คำขอ ${entry.index} ถูกยกเลิก`
          : `ขั้น ${index + 1}: คำขอ ${entry.index} ส่งไปที่ S${entry.assigned}`,
      done
        ? `Step ${index + 1}: result busiest ${entry.busiest.join(", ")}`
        : dropped
          ? `Step ${index + 1}: request ${entry.index} dropped`
          : `Step ${index + 1}: request ${entry.index} assigned to S${entry.assigned}`,
    ),
  );
  return row;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Find Servers That Handled Most Number of Requests", "Find Servers That Handled Most Number of Requests"),
    description: t(
      "มี k เซิร์ฟเวอร์และคำขอแต่ละรายการที่เข้าที่เวลา one และต้องใช้เวลา load การแจกเริ่มที่ server i % k ถ้าไม่ว่างไล่server ถัดไปแบบวงกลม ถ้าทุกคนไม่ว่างจะยกเลิก งานที่รับสำเร็จจะนับในเซิร์ฟเวอร์นั้น แล้วบอกเซิร์ฟเวอร์ที่ดูแลได้มากที่สุด",
      "There are k servers and requests that arrive at a time and take a load. Each request starts at server i % k, scans forward (wrapping) for a free server, and is dropped if all are busy. Count the handled requests per server and return the busiest server(s).",
    ),
  });

  let problem = INITIAL_PROBLEM;
  let built = buildSteps(problem);
  let stepIndex = 0;
  let autoTimer = null;
  let autoPlaying = false;
  let maxServers = LIMITS.maxServers;
  let maxRequests = LIMITS.maxRequests;
  let maxLoad = LIMITS.maxLoad;
  let answerTarget = built.answer;

  const board = element("div", "sl-board");
  const dataSection = element("section", "sl-data");
  const dataTitle = element(
    "p",
    "sl-data-title",
    t("ข้อมูลนำเข้า · arrival / load", "Input data · arrival / load"),
  );
  const dataArrivalLabel = element("span", "sl-data-label", "arrival");
  const dataArrival = element("div", "sl-data-values");
  const dataLoadLabel = element("span", "sl-data-label", "load");
  const dataLoad = element("div", "sl-data-values");
  const dataArrivalRow = element("div", "sl-data-row");
  const dataLoadRow = element("div", "sl-data-row");
  dataArrivalRow.append(dataArrivalLabel, dataArrival);
  dataLoadRow.append(dataLoadLabel, dataLoad);
  dataSection.append(dataTitle, dataArrivalRow, dataLoadRow);

  const statsRow = element("div", "sl-stats");
  const serversRow = element("div", "sl-servers");
  const timeline = element("div", "sl-timeline");
  const stepCard = element("section", "sl-step-card");
  const stepKicker = element("p", "sl-kicker", "");
  const stepTitle = element("h3", "sl-step-title", "");
  const stepBody = element("p", "sl-step-body", "");
  const stepDetail = element("div", "sl-detail");
  const stepMath = element("p", "sl-step-math", "");
  const stepIdeas = element("ol", "sl-ideas");
  stepCard.append(stepKicker, stepTitle, stepBody, stepDetail, stepMath, stepIdeas);

  const logSection = element("section", "sl-log-section");
  const logTitle = element(
    "p",
    "sl-log-title",
    t("บันทึกคำขอ (คลิกเพื่อข้ามไปขั้นนั้น)", "Request log (click to jump)"),
  );
  const logList = element("div", "sl-log");
  logSection.append(logTitle, logList);

  board.append(dataSection, statsRow, serversRow, timeline, stepCard, logSection);
  shell.board.append(board);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("แจกงานตาม i % k แล้วนับผลลัพธ์", "Assign by i % k and count the results"),
    t(
      "คำขอที่ i เริ่มเช็คที่ server i % k ก่อน ถ้าไม่ว่างให้ลอง server ถัดไปเรื่อย ๆ และวนกลับมาที่ 0 ถ้าหลายคนว่างจะเลือกคนแรกที่ว่าง ถ้าไม่มีใครว่างต้องยกเลิกคำขอนี้ นับจำนวนงานที่แต่ละเซิร์ฟเวอร์รับสำเร็จ แล้วเลือกเซิร์ฟเวอร์ที่มีจำนวนสูงสุด (ถ้าเท่ากันให้รวมทุกคนที่เท่ากัน)",
      "Request i first tries server i % k; if it is busy, keep trying the next server and wrap around to 0. The first free server handles it, and the request is dropped when every server is busy. Count handled requests per server, then return the server(s) with the maximum count.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("การจำลองแบบไล่ลำดับ", "Sequential simulation"),
    t("k เซิร์ฟเวอร์ และ n คำขอ", "k servers and n requests"),
    [
      [t("เวลา (เกมนี้)", "Time (this game)"), `O(n·k)`, t("เช็คเซิร์ฟเวอร์ทุกครั้ง", "check servers for each request")],
      [t("เวลา (optimal)", "Time (optimal)"), `O(n log n)`, t("ใช้ heap/ordered set", "use a heap/ordered set")],
      [t("หน่วยความจำ", "Space"), `O(n + k)`, t("นับงานและคิวว่าง", "counts and availability")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("เซิร์ฟเวอร์ที่ busiest", "Busiest server(s)"),
    label: t(
      "ใส่ ID เซิร์ฟเวอร์ที่ busiest คั่นด้วย comma หรือช่องว่าง (เช่น 0, 2)",
      "Enter the busiest server IDs, separated by commas or spaces (e.g. 0, 2)",
    ),
    placeholder: t("เช่น 1", "e.g. 1"),
    validate(raw) {
      const parsed = parseAnswer(raw, answerTarget, problem.servers);
      if (parsed.ok) {
        return {
          ok: true,
          message: t(
            `ถูกต้อง! ${answerTarget.map((server) => `S${server}`).join(", ")} busiest ด้วย ${built.max} ครั้ง`,
            `Correct! ${answerTarget.map((server) => `S${server}`).join(", ")} are busiest with ${built.max} requests.`,
          ),
        };
      }
      const messages = {
        empty: t("ใส่รายชื่อเซิร์ฟเวอร์ก่อนตรวจ", "Enter the server list before checking."),
        integer: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use whole numbers only."),
        range: t(`ID ต้องอยู่ระหว่าง 0 ถึง ${problem.servers - 1}`, `IDs must be between 0 and ${problem.servers - 1}.`),
        duplicate: t("อย่าใส่เซิร์ฟเวอร์ซ้ำ", "Do not repeat a server."),
        mismatch: t("ยังไม่ใช่ชุดเซิร์ฟเวอร์ที่ busiest ลองนับจากตารางอีกครั้ง", "Not the busiest set yet — count again from the table."),
      };
      return { ok: false, message: messages[parsed.code] ?? messages.mismatch };
    },
  });

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ขอบเขตการสุ่ม", "Random bounds"),
  );
  const serversField = labelledInput(
    t(`เพดานเซิร์ฟเวอร์ (${LIMITS.minServers}–${LIMITS.maxServers})`, `Max servers (${LIMITS.minServers}–${LIMITS.maxServers})`),
    { type: "number", value: maxServers, min: LIMITS.minServers, max: LIMITS.maxServers, step: 1 },
  );
  const requestsField = labelledInput(
    t(`เพดานจำนวนคำขอ (${LIMITS.minRequests}–${LIMITS.maxRequests})`, `Max requests (${LIMITS.minRequests}–${LIMITS.maxRequests})`),
    { type: "number", value: maxRequests, min: LIMITS.minRequests, max: LIMITS.maxRequests, step: 1 },
  );
  const loadField = labelledInput(
    t(`เพดานภาระงาน (${LIMITS.minLoad}–${LIMITS.maxLoad})`, `Max load (${LIMITS.minLoad}–${LIMITS.maxLoad})`),
    { type: "number", value: maxLoad, min: LIMITS.minLoad, max: LIMITS.maxLoad, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหลือเป็นขอบเขตบนของการสุ่ม และโจทย์ใหม่จะถูกสร้างเมื่อกดใช้ค่า",
      "These are upper bounds for the randomized values; a new problem is created when you apply them.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const values = [
        { input: serversField.input, min: LIMITS.minServers, max: LIMITS.maxServers },
        { input: requestsField.input, min: LIMITS.minRequests, max: LIMITS.maxRequests },
        { input: loadField.input, min: LIMITS.minLoad, max: LIMITS.maxLoad },
      ];
      let valid = true;
      for (const { input, min, max } of values) {
        const value = input.valueAsNumber;
        const ok = Number.isInteger(value) && value >= min && value <= max;
        input.setCustomValidity(ok ? "" : t(`ใส่จำนวนเต็มตั้งแต่ ${min} ถึง ${max}`, `Enter a whole number from ${min} to ${max}.`));
        if (!ok) valid = false;
      }
      if (!valid || !values.every(({ input }) => input.reportValidity())) {
        setStatus(
          shell,
          t("ค่าตั้งค่าไม่ถูกต้อง ใช้ค่าเดิมก่อน", "Invalid settings — keeping the current board."),
          "error",
        );
        return;
      }
      maxServers = serversField.input.valueAsNumber;
      maxRequests = requestsField.input.valueAsNumber;
      maxLoad = loadField.input.valueAsNumber;
      randomize();
      setStatus(
        shell,
        t("ตั้งค่าใหม่และสร้างโจทย์", "Settings applied and a new problem created."),
        "success",
      );
    },
    "button-outline",
  );
  for (const field of [serversField, requestsField, loadField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }
  settings.append(serversField.label, requestsField.label, loadField.label, settingsHint, applyButton);

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    delete autoButton.dataset.active;
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex === built.steps.length - 1) {
      stepIndex = 0;
      render();
    }
    autoPlaying = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.dataset.active = "true";
    autoTimer = window.setInterval(() => {
      if (stepIndex >= built.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= built.steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
    render();
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(built.steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    if (next !== built.steps.length - 1) clearFeedback(shell);
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = built.steps.length - 1;
    if (!answer.isSolved()) clearFeedback(shell);
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    problem = generateProblem(Math.random, { maxServers, maxRequests, maxLoad });
    built = buildSteps(problem);
    stepIndex = 0;
    answerTarget = built.answer;
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(shell, t("สร้างโจทย์ใหม่", "New problem generated."), "info");
  }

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
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);
  applyStickyActionBar(root, 1606);

  function renderData() {
    const current = built.steps[stepIndex];
    const currentIndex = current.kind === "request" ? current.index - 1 : -1;
    dataArrival.replaceChildren(
      ...problem.arrival.map((value, index) => dataChip("arrival", value, index, index === currentIndex)),
    );
    dataLoad.replaceChildren(
      ...problem.load.map((value, index) => dataChip("load", value, index, index === currentIndex)),
    );
  }

  function renderStats(step) {
    statsRow.replaceChildren(
      statBox(t("จำนวนเซิร์ฟเวอร์", "Servers"), String(step.servers)),
      statBox(t("จำนวนคำขอ", "Requests"), String(step.total)),
      statBox(t("รับสำเร็จ", "Handled"), String(step.handledCount)),
      statBox(t("ถูกยกเลิก", "Dropped"), String(step.droppedCount), step.droppedCount > 0),
    );
  }

  function renderServers(step) {
    const nodes = [];
    for (let server = 0; server < step.servers; server += 1) nodes.push(serverCard(server, step));
    serversRow.replaceChildren(...nodes);
  }

  function renderTimeline(step) {
    const busyUntil = busyTimes(step);
    const maxTime = Math.max(1, ...(step.kind === "request" ? [step.arrival] : step.arrival), ...busyUntil);
    const lanes = [];

    for (let server = 0; server < step.servers; server += 1) {
      const lane = element("div", "sl-lane");
      lane.append(element("span", "sl-lane-label", `S${server}`));
      const track = element("div", "sl-lane-track");
      track.setAttribute("role", "img");
      track.setAttribute(
        "aria-label",
        t(
          `เซิร์ฟเวอร์ S${server}: ${step.intervals[server].length} งาน`,
          `Server S${server}: ${step.intervals[server].length} requests`,
        ),
      );
      for (const interval of step.intervals[server]) {
        const bar = element("div", "sl-bar");
        bar.style.left = `${(interval.start / maxTime) * 100}%`;
        bar.style.width = `${Math.max(1, ((interval.end - interval.start) / maxTime) * 100)}%`;
        if (
          step.kind === "request"
          && step.handled
          && step.handled.server === server
          && step.handled.start === interval.start
          && step.handled.end === interval.end
        ) bar.classList.add("is-current");
        bar.setAttribute(
          "aria-label",
          t(
            `งาน S${server} จาก t=${interval.start} ถึง t=${interval.end}`,
            `Request on S${server} from t=${interval.start} to t=${interval.end}`,
          ),
        );
        track.append(bar);
      }
      lane.append(track);
      lanes.push(lane);
    }

    if (step.droppedTimes.length > 0) {
      const lane = element("div", "sl-lane is-drop-lane");
      lane.append(element("span", "sl-lane-label", t("ยกเลิก", "drop")));
      const track = element("div", "sl-lane-track");
      for (const time of step.droppedTimes) {
        const marker = element("span", "sl-drop-marker");
        marker.style.left = `${(time / maxTime) * 100}%`;
        marker.setAttribute(
          "aria-label",
          t(`คำขอถูกยกเลิกที่ t=${time}`, `Dropped request at t=${time}`),
        );
        track.append(marker);
      }
      lane.append(track);
      lanes.push(lane);
    }

    const ruler = element("div", "sl-ruler");
    ruler.append(element("span", "", "0"), element("span", "", String(maxTime)));
    timeline.replaceChildren(ruler, ...lanes);
    timeline.setAttribute(
      "aria-label",
      t(
        "ไทม์ไลน์การทำงานของเซิร์ฟเวอร์",
        "Server workload timeline",
      ),
    );
  }

  function renderStepCard(step) {
    stepCard.dataset.kind = step.kind;
    stepCard.dataset.step = String(stepIndex);

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t("ทำความรู้จักโจทย์", "Understand the problem");
      stepBody.textContent = t(
        `มี ${step.servers} เซิร์ฟเวอร์ S0–S${step.servers - 1} และ ${step.total} คำขอ คำขอแต่ละรายการเข้าที่เวลา one และต้องใช้เวลา load การแจกเริ่มที่ server i % k ถ้าไม่ว่างไล่server ถัดไปแบบวงกลม ถ้าทุกคนไม่ว่างจะยกเลิก งานที่รับสำเร็จจะนับในเซิร์ฟเวอร์นั้น แล้วสุดท้ายบอกเซิร์ฟเวอร์ที่มีจำนวนงานสูงสุด`,
        `There are ${step.servers} servers S0–S${step.servers - 1} and ${step.total} requests. Each request arrives at a time and takes a load. Assignment starts at server i % k, scans forward with wrap-around, and drops the request if every server is busy. Handled requests are counted per server, and the busiest server(s) are the answer.`,
      );
      stepMath.textContent = t(
        `k = ${step.servers}\nrequests = ${step.total}\ndropped (in this example) = ${step.totalDropped}`,
        `k = ${step.servers}\nrequests = ${step.total}\ndropped (in this example) = ${step.totalDropped}`,
      );
      stepIdeas.replaceChildren(
        element("li", "", t("คำขอที่ i เริ่มเช็คที่ server i % k", `Request i starts at server i % k`)),
        element("li", "", t("ถ้าไม่ว่าง ให้ไล่server ถัดไปและวนกลับมาที่ 0", "If busy, try the next server and wrap around to 0")),
        element("li", "", t("ถ้าทุกคนไม่ว่าง งานนี้จะถูกยกเลิก", "If all are busy, the request is dropped")),
        element("li", "", t("busiest คือเซิร์ฟเวอร์ที่มีจำนวนงานสูงสุด (ถ้าเท่ากันให้รวมทุกคน)", "Busiest means the highest count (include ties)")),
      );
      stepDetail.replaceChildren();
      return;
    }

    if (step.kind === "request") {
      stepKicker.textContent = t(
        `ขั้น ${step.index + 1} / ${step.total + 2} · คำขอที่ ${step.index} / ${step.total}`,
        `Step ${step.index + 1} / ${step.total + 2} · request ${step.index} / ${step.total}`,
      );
      stepTitle.textContent = step.dropped
        ? t(`คำขอที่ ${step.index} ถูกยกเลิก`, `Request ${step.index} dropped`)
        : t(`ส่งไปยัง S${step.assigned}`, `Assigned to S${step.assigned}`);
      stepBody.textContent = step.dropped
        ? t(
            `ถึง t=${step.arrival} (ต้องใช้เวลา ${step.load}) ทุกเซิร์ฟเวอร์ยังไม่ว่าง จึงไม่มีใครรับงาน และคำขอนี้ถูกยกเลิก`,
            `At t=${step.arrival} (needs ${step.load}) every server is still busy, so no one can take it and the request is dropped.`,
          )
        : t(
            `ถึง t=${step.arrival} (ต้องใช้เวลา ${step.load}) เริ่มเช็คที่ S${step.preferred} แล้วเจอ S${step.assigned} ว่าง → มอบให้ S${step.assigned} (จะทำงานถึง t=${step.arrival + step.load})`,
            `At t=${step.arrival} (needs ${step.load}), start checking at S${step.preferred} and find S${step.assigned} free → assign it to S${step.assigned} (it works until t=${step.arrival + step.load}).`,
          );

      const chosen = step.assigned;
      const scanLimit = step.dropped
        ? step.scan.length
        : step.scan.findIndex((entry) => entry.server === chosen) + 1;
      const rows = step.scan.slice(0, scanLimit).map((entry) => scanRow(entry, chosen !== -1 && entry.server === chosen, false));
      stepDetail.replaceChildren(
        element("p", "sl-detail-label", t("การเช็คทีละ server", "Checking each server")),
        ...rows,
      );
      if (step.dropped) {
        stepDetail.append(element(
          "p",
          "sl-note",
          t("ทุกเซิร์ฟเวอร์ไม่ว่าง จึงยกเลิกคำขอนี้", "Every server is busy, so this request is dropped."),
        ));
      }
      stepMath.textContent = t(
        `t=${step.arrival} · load=${step.load}\npreferred = ${step.index - 1} % ${step.servers} = ${step.preferred}\n${step.dropped
          ? `S0–S${step.servers - 1} busy until > ${step.arrival} → drop`
          : `S${step.preferred} busy until ${step.scan[0].busyUntil} ${step.scan[0].free ? "≤" : ">"} ${step.arrival} → assign S${step.assigned}`}\ncounts: ${step.countsBefore.map((count, server) => `S${server} ${count}`).join("  ")} → ${step.countsAfter.map((count, server) => `S${server} ${count}`).join("  ")}`,
        `t=${step.arrival} · load=${step.load}\npreferred = ${step.index - 1} % ${step.servers} = ${step.preferred}\n${step.dropped
          ? `S0–S${step.servers - 1} busy until > ${step.arrival} → drop`
          : `S${step.preferred} busy until ${step.scan[0].busyUntil} ${step.scan[0].free ? "≤" : ">"} ${step.arrival} → assign S${step.assigned}`}\ncounts: ${step.countsBefore.map((count, server) => `S${server} ${count}`).join("  ")} → ${step.countsAfter.map((count, server) => `S${server} ${count}`).join("  ")}`,
      );
      stepIdeas.replaceChildren(
        element("li", "", t("เริ่มเช็คที่ i % k ก่อน", "Start at i % k")),
        element("li", "", t("เลือก server ว่างคนแรกที่เจอ", "Pick the first free server encountered")),
        element("li", "", t("ถ้าไม่มีใครว่างให้ยกเลิกคำขอนี้", "Drop it if nobody is free")),
      );
      return;
    }

    stepKicker.textContent = t("สรุปผล", "Result");
    stepTitle.textContent = step.busiest.length === 1
      ? t(`S${step.busiest[0]} เป็นเซิร์ฟเวอร์ที่ busiest`, `S${step.busiest[0]} is the busiest server`)
      : t(`เซิร์ฟเวอร์ ${step.busiest.map((server) => `S${server}`).join(", ")} เป็น busiest`, `Servers ${step.busiest.map((server) => `S${server}`).join(", ")} are busiest`);
    stepBody.textContent = t(
      `รับงานสำเร็จ ${step.handledCount} จาก ${step.total} รายการ (ยกเลิก ${step.droppedCount}) และค่าสูงสุดคือ ${step.max} ครั้ง เซิร์ฟเวอร์ ${step.busiest.map((server) => `S${server}`).join(", ")} มี ${step.max} งาน จึงเป็นคำตอบ`,
      `Handled ${step.handledCount} of ${step.total} requests (${step.droppedCount} dropped), and the maximum is ${step.max}. Server(s) ${step.busiest.map((server) => `S${server}`).join(", ")} have ${step.max} requests, so that is the answer.`,
    );
    stepDetail.replaceChildren(
      element("p", "sl-detail-label", t("จำนวนงานของแต่ละเซิร์ฟเวอร์", "Requests per server")),
      ...step.counts.map((count, server) => countRow(server, count, step.max)),
    );
    stepMath.textContent = t(
      `counts: ${step.counts.map((count, server) => `S${server}: ${count}`).join("  ")}\nmax = ${step.max}\nanswer = ${step.busiest.join(", ")}`,
      `counts: ${step.counts.map((count, server) => `S${server}: ${count}`).join("  ")}\nmax = ${step.max}\nanswer = ${step.busiest.join(", ")}`,
    );
    stepIdeas.replaceChildren(
      element("li", "", t("ตอบ ID เซิร์ฟเวอร์ที่ busiest ทั้งหมด", "Enter every busiest server ID")),
      element("li", "", t("ถ้าเท่ากันสูงสุดให้รวมทุกคน", "Include all servers tied for the maximum")),
      element("li", "", t("ระบบยอมให้ใส่ลำดับใดก็ได้", "Any order is accepted")),
    );
  }

  function renderLog() {
    const rows = built.steps
      .map((entry, index) => (entry.kind === "intro" ? null : logRow(entry, index, index === stepIndex)))
      .filter(Boolean);
    logList.replaceChildren(...rows);
  }

  function render() {
    const step = built.steps[stepIndex];
    const done = stepIndex === built.steps.length - 1;

    renderData();
    renderStats(step);
    renderServers(step);
    renderTimeline(step);
    renderStepCard(step);
    renderLog();

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    if (done) {
      setStatus(
        shell,
        t(
          `สรุป · สูงสุด ${step.max} ครั้งที่ ${step.busiest.map((server) => `S${server}`).join(", ")} · คำตอบ = ${step.busiest.join(", ")}`,
          `Result · max ${step.max} at ${step.busiest.map((server) => `S${server}`).join(", ")} · answer = ${step.busiest.join(", ")}`,
        ),
        "success",
      );
    } else if (step.kind === "intro") {
      setStatus(
        shell,
        t(
          `k=${step.servers} · ${step.total} คำขอ · ${step.totalDropped} รายการจะถูกยกเลิก · กด "ขั้นถัดไป" เริ่ม`,
          `k=${step.servers} · ${step.total} requests · ${step.totalDropped} will be dropped · press "Next step" to begin`,
        ),
        "info",
      );
    } else {
      setStatus(
        shell,
        t(
          `ขั้น ${step.index + 1} / ${built.steps.length} · คำขอที่ ${step.index} · t=${step.arrival} → ${step.dropped ? "ยกเลิก" : `S${step.assigned}`}`,
          `Step ${step.index + 1} / ${built.steps.length} · request ${step.index} · t=${step.arrival} → ${step.dropped ? "dropped" : `S${step.assigned}`}`,
        ),
        "info",
      );
    }

    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    if (autoTimer !== null) autoButton.dataset.active = "true";
    else delete autoButton.dataset.active;
  }

  render();
}