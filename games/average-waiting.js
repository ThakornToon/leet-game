import {
  DEFAULT_CUSTOMERS,
  MAX_CUSTOMERS,
  MIN_CUSTOMERS,
  buildAverageWaitingSteps,
  randomizeCustomers,
} from "./average-waiting-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 850;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Average Waiting Time", "Average Waiting Time"),
    description: t(
      "เชฟทำอาหารให้ลูกค้าทีละคนตามลำดับคิว คำนวณเวลาเริ่มทำ เวลาเสร็จ และเวลารอของลูกค้าแต่ละคนเพื่อหาเวลารอเฉลี่ย",
      "A single chef serves customers in order. Track start time, finish time, and waiting time per customer to compute the average.",
    ),
  });

  let custCount = DEFAULT_CUSTOMERS;
  let customers = [
    [1, 2],
    [2, 5],
    [4, 3],
  ];
  let steps = buildAverageWaitingSteps(customers);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const queueCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับลูกค้า (คลิกเพื่อข้ามไปขั้นนั้น)", "Customer history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, queueCard, logSection);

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
    t("ติดตามเวลาว่างของเชฟ", "Track chef availability time"),
    t(
      "เชฟเริ่มทำอาหารให้ลูกค้าได้เมื่อถึงเวลา max(chefTime, arrival) และเสร็จที่ finish = start + prep เวลารอคือ finish - arrival",
      "The chef starts at max(chefTime, arrival) and finishes at start + prep. Waiting time is finish - arrival.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกนคิวลูกค้า 1 รอบ", "Single-pass simulation"),
    t("คำนวณเวลาเชฟและสะสมเวลารอทีละคน", "Update chefTime and totalWait per customer."),
    [
      [t("เวลา", "Time"), "O(N)", t("N = จำนวนลูกค้า", "N = number of customers")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("ตัวแปร chefTime และ totalWait", "Constant counters")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนลูกค้า", "Customer count"),
    min: MIN_CUSTOMERS,
    max: MAX_CUSTOMERS,
    initial: custCount,
    onApply(nextCount) {
      stopAuto();
      custCount = nextCount;
      customers = randomizeCustomers(custCount);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildAverageWaitingSteps(customers);
    stepIndex = 0;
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
    clearFeedback(shell);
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
    customers = randomizeCustomers(custCount);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ลูกค้าที่บริการแล้ว", "Served"), `${step.records.length} / ${customers.length}`),
      statBox(t("เวลาเชฟล่าสุด", "Chef time"), String(step.chefTime)),
      statBox(t("เวลารอรวม", "Total wait"), String(step.totalWait)),
      statBox(t("เวลารอเฉลี่ย", "Average wait"), step.records.length > 0 ? step.average.toFixed(2) : "-", done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`มีลูกค้า ${customers.length} คนรอคิว`, `${customers.length} customers in queue`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อคำนวณเวลารอของลูกค้าทีละคน`,
        `Press "Next step" to serve each customer in order.`,
      );
      stepMath.textContent = customers.map(([a, p], i) => `C${i + 1}:[มา=${a}, ทำ=${p}]`).join("  |  ");
    } else if (step.kind === "serve") {
      stepKicker.textContent = t(`ลูกค้า C${step.custIdx + 1}`, `Customer C${step.custIdx + 1}`);
      stepTitle.textContent = t(
        `มาถึง t=${step.arrival}, เริ่ม t=${step.start}, เสร็จ t=${step.finish} (รอ ${step.wait})`,
        `Arrived t=${step.arrival}, started t=${step.start}, finished t=${step.finish} (wait ${step.wait})`,
      );
      stepBody.textContent = t(
        `เวลารอรวม = ${step.totalWait} (เฉลี่ย ${step.average.toFixed(2)})`,
        `Cumulative wait = ${step.totalWait} (avg ${step.average.toFixed(2)}).`,
      );
      stepMath.textContent = `start = max(${step.start}, ${step.arrival}),  finish = ${step.start} + ${step.prep} = ${step.finish},  wait = ${step.finish} - ${step.arrival} = ${step.wait}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(
        `เวลารอเฉลี่ยทั้งหมด = ${step.average.toFixed(5).replace(/\.?0+$/, "")}`,
        `Final average waiting time = ${step.average.toFixed(5).replace(/\.?0+$/, "")}`,
      );
      stepBody.textContent = t(
        `เวลารอรวม ${step.totalWait} หารด้วยลูกค้า ${customers.length} คน`,
        `Total wait ${step.totalWait} divided by ${customers.length} customers.`,
      );
      stepMath.textContent = `${step.totalWait} / ${customers.length} = ${step.average.toFixed(5).replace(/\.?0+$/, "")}`;
      showFeedback(
        shell,
        "success",
        t(`เวลารอเฉลี่ย: ${step.average.toFixed(2)}`, `Average wait: ${step.average.toFixed(2)}`),
      );
    }

    const list = element("div", "awt-list");
    customers.forEach(([arrival, prep], idx) => {
      const rec = step.records[idx];
      const isCurrent = step.kind === "serve" && step.custIdx === idx;
      const row = element("div", `awt-row${isCurrent ? " is-current" : ""}${rec && !isCurrent ? " is-done" : ""}`);
      row.append(
        element("strong", "", `C${idx + 1}`),
        element("span", "", t(`มา ${arrival} · ทำ ${prep}`, `arr ${arrival} · prep ${prep}`)),
        element("span", "awt-wait", rec ? t(`เสร็จ ${rec.finish} · รอ ${rec.wait}`, `done ${rec.finish} · wait ${rec.wait}`) : t("รอคิว", "queued")),
      );
      list.append(row);
    });
    queueCard.replaceChildren(
      element("h3", "cp-section-title", t("คิวลูกค้าและเวลาเสร็จ", "Customer queue & completion")),
      list,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "serve") btn.textContent = `C${s.custIdx + 1}:รอ ${s.wait}`;
        else btn.textContent = t("สรุป", "Result");
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          clearFeedback(shell);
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
        ? t(`เวลารอเฉลี่ย ${step.average.toFixed(2)}`, `Average wait: ${step.average.toFixed(2)}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · เวลารอรวม ${step.totalWait}`, `Step ${stepIndex} / ${steps.length - 1} · Total wait: ${step.totalWait}`),
      done ? "success" : "",
    );
  }

  render();
}
