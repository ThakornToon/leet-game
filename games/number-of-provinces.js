import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import {
  CONNECTION_LEVELS,
  MAX_CITIES,
  MIN_CITIES,
  countProvinces,
  createAdjacencyMatrix,
} from "./number-of-provinces-core.js";
import { getLanguage } from "../i18n.js";

const NODE_COLORS = 6;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Number of Provinces", "Number of Provinces"),
    description: t(
      "เมืองเชื่อมกันด้วยทางด่วน เมืองสองเมืองอยู่ในจังหวัดเดียวกันถ้าไปถึงกันได้โดยตรงหรือผ่านเมืองอื่น สำรวจทีละเมืองแล้วนับจังหวัด",
      "Cities are connected by roads. Two cities are in the same province if they can reach each other directly or through other cities. Explore city by city and count the provinces.",
    ),
  });

  let cityCount = randomInteger(MIN_CITIES, MAX_CITIES);
  let densityIndex = randomInteger(0, CONNECTION_LEVELS.length - 1);
  let matrix = createAdjacencyMatrix(cityCount, densityIndex);
  let totalProvinces = countProvinces(matrix);
  let provinceOf = Array(cityCount).fill(-1);
  let queue = [];
  let activeProvince = -1;
  let phase = "idle";
  let stepNumber = 0;
  let lastStep = "";
  let autoTimer = null;
  let autoRunning = false;

  const legend = element("div", "province-legend");
  legend.append(
    legendItem("is-unvisited", t("ยังไม่สำรวจ", "Unvisited")),
    legendItem("is-current", t("อยู่ในคิว", "In queue")),
    legendItem("is-done", t("จังหวัดที่สำรวจแล้ว", "Explored province")),
  );

  const graphView = element("div", "province-graph");
  const edgesSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  edgesSvg.classList.add("province-graph-edges");
  edgesSvg.setAttribute("viewBox", "0 0 100 100");
  edgesSvg.setAttribute("preserveAspectRatio", "none");
  edgesSvg.setAttribute("aria-hidden", "true");
  const nodesLayer = element("div", "province-graph-nodes");
  graphView.append(edgesSvg, nodesLayer);

  const matrixScroll = element("div", "matrix-scroll province-matrix-scroll");
  const matrixGrid = element("div", "province-matrix");
  matrixScroll.append(matrixGrid);

  const stepPanel = element("section", "province-step-panel");
  const stepProgress = element("p", "province-step-progress");
  const stepText = element("p", "province-step-text");
  const queueLabel = element("span", "province-queue-label", t("คิว BFS", "BFS queue"));
  const queueRow = element("div", "province-queue");
  stepPanel.append(stepProgress, stepText, queueLabel, queueRow);

  shell.board.append(legend, graphView, matrixScroll, stepPanel);

  const answerPanel = sidePanel(
    shell.sidebar,
    t("ส่งคำตอบ", "Submit your answer"),
    t("มีกี่จังหวัด?", "How many provinces?"),
    t(
      "สำรวจทุกเมืองหรืออ่าน adjacency matrix แล้วส่งจำนวนจังหวัด หรือกด 'อัตโนมัติ' ให้ระบบเดินและส่งคำตอบ",
      "Explore every city or read the adjacency matrix, then submit the province count. Or press Auto to run the walkthrough and submit.",
    ),
  );
  const answerField = labelledInput(t("จำนวนจังหวัด", "Number of provinces"), {
    type: "number",
    min: 1,
    max: String(cityCount),
    value: "",
  });
  const checkButton = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const stats = element("div", "province-stats");
  answerPanel.append(answerField.label, checkButton, stats);
  answerField.input.addEventListener("input", () => answerField.input.setCustomValidity(""));

  const guide = element("section", "module-guide");
  const stepsList = element("ol", "province-steps");
  stepsList.append(
    element("li", "", t("ระบบเริ่มที่เมือง 1 ให้แล้ว กด 'ถัดไป' เพื่อนำเมืองออกจากคิว")),
    element("li", "", t("เมืองปัจจุบันถูกนำออกจากคิว เพื่อนเมืองที่เชื่อมต่อและยังไม่สำรวจเข้าคิว")),
    element("li", "", t("เมื่อคิวว่าง จังหวัดนี้ครบ แล้วกด 'เริ่มจังหวัดถัดไป' หรือเลือกเมืองที่เหลือ")),
    element("li", "", t("เมื่อสำรวจครบทุกเมือง ส่งจำนวนจังหวัด")),
    element("li", "", t("กด 'อัตโนมัติ' ให้ระบบเดินทีละขั้นและส่งคำตอบเมื่อครบ (กดอีกครั้งเพื่อหยุด)", "Press \"Auto\" to run the remaining steps and submit the answer when done (press again to stop).")),
  );
  guide.append(
    element("p", "section-label", t("วิธีทำ", "How it works")),
    element("h3", "", t("BFS ทีละขั้น", "BFS, one step at a time")),
    stepsList,
    element(
      "p",
      "module-side-description",
      t("จังหวัดคือกลุ่มเมืองที่เชื่อมต่อกันทุกคู่ผ่านทางด่วน (connected component) และ adjacency matrix เป็นสมมาตรโดยมีค่า 1 บนแนวทแยง"),
      "A province is a connected component: every city in it can reach every other city through roads. The adjacency matrix is symmetric with 1s on the diagonal.",
    ),
  );
  shell.sidebar.append(guide);
  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("BFS ต่อจังหวัด", "BFS per province"),
    t("ใช้คิวค้นหาเมืองที่อยู่ในจังหวัดเดียวกัน"),
    [
      [t("เวลา", "Time"), "O(n²)", t("ตรวจสอบทุกคู่ในเมทริกซ์", "Every pair in the matrix")],
      [t("พื้นที่", "Space"), "O(n)", t("คิวและอาร์เรย์สถานะ", "Queue and state array")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("จำนวนเมืองและความหนาแน่น", "City count and density"),
  );
  const cityField = labelledInput(
    t(`จำนวนเมือง (${MIN_CITIES}–${MAX_CITIES})`, `Number of cities (${MIN_CITIES}–${MAX_CITIES})`),
    { type: "number", min: MIN_CITIES, max: MAX_CITIES, value: String(cityCount) },
  );
  const densityField = element("label", "module-field", t("ระดับการเชื่อมต่อ", "Connection level"));
  const densitySelect = element("select", "module-select");
  for (const [index, level] of CONNECTION_LEVELS.entries()) {
    const option = element("option", "", t(level.th, level.en));
    option.value = String(index);
    densitySelect.append(option);
  }
  densitySelect.value = String(densityIndex);
  densityField.append(densitySelect);
  const settingHint = element(
    "p",
    "module-side-description setting-range",
    t("แต่ละจังหวัดเชื่อมต่ออยู่แล้ว ระดับนี้ควบคุมจำนวนถนนเพิ่มภายในจังหวัด"),
    "Every province is connected; the level controls the number of extra roads inside each province.",
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and create new"),
    applySettings,
    "button-outline",
  );
  settings.append(cityField.label, densityField, settingHint, applyButton);
  cityField.input.addEventListener("input", () => cityField.input.setCustomValidity(""));

  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const nextProvinceButton = actionButton(
    t("เริ่มจังหวัดถัดไป", "Start next province"),
    startNextProvince,
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), resetProgress, "button-outline");
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomizeParameters,
    "button-outline",
  );
  shell.actions.append(nextButton, autoButton, nextProvinceButton, restartButton, randomButton);

  newPuzzle();

  function newPuzzle() {
    matrix = createAdjacencyMatrix(cityCount, densityIndex);
    totalProvinces = countProvinces(matrix);
    answerField.input.max = String(totalProvinces);
    resetProgress();
  }

  function resetProgress() {
    stopAuto();
    provinceOf = Array(cityCount).fill(-1);
    queue = [];
    activeProvince = -1;
    phase = "idle";
    stepNumber = 0;
    lastStep = "";
    answerField.input.value = "";
    answerField.input.setCustomValidity("");
    clearFeedback(shell);
    startProvince(0, true);
  }

  function startProvince(city, skipAutoStop = false) {
    if (skipAutoStop !== true) stopAuto();
    if (provinceOf[city] !== -1) return;
    const provinceIndex = new Set(provinceOf.filter((province) => province !== -1)).size;
    provinceOf[city] = provinceIndex;
    queue = [city];
    activeProvince = provinceIndex;
    phase = "exploring";
    stepNumber = 1;
    lastStep = t(
      `เริ่มจังหวัด ${provinceIndex + 1}: เมือง ${city + 1} เข้าคิว`,
      `Province ${provinceIndex + 1}: city ${city + 1} is queued.`,
    );
    clearFeedback(shell);
    setStatus(
      shell,
      t(
        `เริ่มจังหวัด ${provinceIndex + 1} ที่เมือง ${city + 1} กด "ถัดไป" เพื่อเริ่ม BFS`,
        `Started province ${provinceIndex + 1} at city ${city + 1}. Press "Next step" to begin BFS.`,
      ),
    );
    render();
  }

  function nextStep(fromAuto = false) {
    if (fromAuto !== true) stopAuto();
    if (phase !== "exploring") return;
    const city = queue.shift();
    const discovered = [];
    const alreadyVisited = [];
    for (let other = 0; other < cityCount; other += 1) {
      if (other === city) continue;
      if (matrix[city][other] !== 1) continue;
      if (provinceOf[other] === -1) {
        provinceOf[other] = provinceOf[city];
        queue.push(other);
        discovered.push(other);
      } else if (provinceOf[other] === provinceOf[city]) {
        alreadyVisited.push(other);
      }
    }
    stepNumber += 1;

    const parts = [t(`นำเมือง ${city + 1} ออกจากคิว`, `Dequeue city ${city + 1}`)];
    if (discovered.length > 0) {
      parts.push(
        t(
          `พบเมือง ${formatCities(discovered)} ที่ยังไม่สำรวจ → เพิ่มเป็นคิว`,
          `Found unvisited cities ${formatCities(discovered)} and enqueue them.`,
        ),
      );
    }
    if (alreadyVisited.length > 0) {
      parts.push(
        t(
          `เมือง ${formatCities(alreadyVisited)} เชื่อมกับจังหวัดนี้แล้ว`,
          `Cities ${formatCities(alreadyVisited)} are already in this province.`,
        ),
      );
    }
    if (discovered.length === 0 && alreadyVisited.length === 0) {
      parts.push(t("ไม่มีเพื่อนที่เชื่อมต่อ", "No connected neighbors."));
    }
    if (queue.length === 0) {
      parts.push(t("คิวว่าง จังหวัดนี้ครบ", "The queue is empty; this province is complete."));
    }
    lastStep = parts.join(" · ");

    if (queue.length === 0) {
      const explored = provinceOf.filter((province) => province !== -1).length;
      if (explored === cityCount) {
        phase = "allComplete";
        activeProvince = -1;
        setStatus(
          shell,
          t(
            `สำรวจครบทุกเมืองแล้ว มี ${totalProvinces} จังหวัด ส่งคำตอบได้เลย`,
            `All cities explored. There are ${totalProvinces} provinces; submit your answer.`,
          ),
          "success",
        );
      } else {
        phase = "provinceComplete";
        const size = provinceOf.filter((province) => province === activeProvince).length;
        setStatus(
          shell,
          t(
            `จังหวัด ${activeProvince + 1} ครบแล้ว (${size} เมือง) กด "เริ่มจังหวัดถัดไป" หรือเลือกเมืองที่เหลือ`,
            `Province ${activeProvince + 1} is complete (${size} cities). Press "Start next province" or choose another city.`,
          ),
        );
      }
    } else {
      setStatus(
        shell,
        t(
          `ขั้น ${stepNumber}: เมืองถัดไปในคิวคือเมือง ${queue[0] + 1}`,
          `Step ${stepNumber}: the next city in the queue is ${queue[0] + 1}.`,
        ),
      );
    }
    clearFeedback(shell);
    render();
  }

  function startNextProvince(fromAuto = false) {
    if (fromAuto !== true) stopAuto();
    const next = provinceOf.indexOf(-1);
    if (next === -1) return;
    startProvince(next, true);
  }

  function stopAuto() {
    autoRunning = false;
    if (autoTimer !== null) {
      window.clearTimeout(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function toggleAuto() {
    if (autoRunning) {
      stopAuto();
      setStatus(shell, t("หยุดการทำงานอัตโนมัติ", "Auto stopped."));
      return;
    }
    if (phase === "allComplete") {
      finishAuto();
      return;
    }
    autoRunning = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    setStatus(
      shell,
      t(
        "กำลังอัตโนมัติ... กด 'หยุดอัตโนมัติ' เพื่อหยุด",
        "Running automatically... Press \"Stop auto\" to halt.",
      ),
    );
    autoTick();
  }

  function autoTick() {
    if (!autoRunning) return;
    if (phase === "allComplete") {
      finishAuto();
      return;
    }
    if (phase === "exploring") {
      nextStep(true);
    } else if (phase === "provinceComplete") {
      const next = provinceOf.indexOf(-1);
      if (next === -1) {
        finishAuto();
        return;
      }
      startNextProvince(true);
    } else if (phase === "idle") {
      startProvince(0, true);
    } else {
      finishAuto();
      return;
    }
    if (!autoRunning) return;
    if (phase === "allComplete") {
      finishAuto();
    } else {
      autoTimer = window.setTimeout(autoTick, 550);
    }
  }

  function finishAuto() {
    autoRunning = false;
    if (autoTimer !== null) {
      window.clearTimeout(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    answerField.input.value = String(totalProvinces);
    answerField.input.dispatchEvent(new Event("input", { bubbles: true }));
    checkAnswer();
  }

  function checkAnswer() {
    stopAuto();
    const raw = answerField.input.value.trim();
    const answer = Number(raw);
    if (raw === "" || !Number.isInteger(answer) || answer < 1 || answer > totalProvinces) {
      answerField.input.setCustomValidity(
        t(`ใส่จำนวนเต็มตั้งแต่ 1 ถึง ${totalProvinces}`, `Enter a whole number from 1 to ${totalProvinces}.`),
      );
      answerField.input.reportValidity();
      return;
    }
    answerField.input.setCustomValidity("");
    if (answer === totalProvinces) {
      setStatus(
        shell,
        t(`ถูกต้อง! มี ${totalProvinces} จังหวัด`, `Correct! There are ${totalProvinces} provinces.`),
        "success",
      );
      showFeedback(
        shell,
        "success",
        t(
          "จังหวัดคือ connected component ทุกเมืองในกลุ่มเดียวกันไปถึงกันได้",
          "A province is a connected component: every city in the group can reach the others.",
        ),
      );
    } else {
      const allExplored = provinceOf.every((province) => province !== -1);
      setStatus(
        shell,
        t("ยังไม่ตรงกับจำนวนจังหวัด ลองเช็กการเชื่อมต่ออีกครั้ง", "Not correct yet. Check the connections again."),
        "error",
      );
      showFeedback(
        shell,
        "error",
        allExplored
          ? t("นับกลุ่มสีในกราฟอีกครั้ง แล้วส่งใหม่", "Count the colored groups in the graph again, then resubmit.")
          : t("ลองสำรวจเมืองที่เหลือก่อน แล้วค่อยส่ง", "Explore the remaining cities first, then resubmit."),
      );
    }
  }

  function applySettings() {
    const nextCities = cityField.input.valueAsNumber;
    const validCities = Number.isInteger(nextCities) && nextCities >= MIN_CITIES && nextCities <= MAX_CITIES;
    cityField.input.setCustomValidity(
      validCities
        ? ""
        : t(`ใส่จำนวนเมืองตั้งแต่ ${MIN_CITIES} ถึง ${MAX_CITIES}`, `Enter a city count from ${MIN_CITIES} to ${MAX_CITIES}.`),
    );
    if (!cityField.input.reportValidity()) {
      setStatus(
        shell,
        t(
          `กรุณาใส่จำนวนเมืองตั้งแต่ ${MIN_CITIES} ถึง ${MAX_CITIES}`,
          `Please enter a city count from ${MIN_CITIES} to ${MAX_CITIES}.`,
        ),
        "error",
      );
      return;
    }
    cityCount = nextCities;
    densityIndex = Number(densitySelect.value);
    newPuzzle();
    setStatus(
      shell,
      t(`สร้างเมือง ${cityCount} ด้วยระดับ ${levelName(densityIndex)}`, `Created ${cityCount} cities at ${levelName(densityIndex)} density.`),
      "success",
    );
  }

  function randomizeParameters() {
    cityCount = randomInteger(MIN_CITIES, MAX_CITIES);
    densityIndex = randomInteger(0, CONNECTION_LEVELS.length - 1);
    cityField.input.value = String(cityCount);
    densitySelect.value = String(densityIndex);
    newPuzzle();
    setStatus(
      shell,
      t(`สุ่มใหม่: ${cityCount} เมือง ระดับ ${levelName(densityIndex)}`, `Randomized: ${cityCount} cities at ${levelName(densityIndex)} density.`),
      "success",
    );
  }

  function levelName(index) {
    const level = CONNECTION_LEVELS[index] ?? CONNECTION_LEVELS[1];
    return getLanguage() === "en" ? level.en : level.th;
  }

  function render() {
    renderGraph();
    renderMatrix();
    renderStepPanel();
    renderStats();
    nextButton.disabled = phase !== "exploring";
    nextProvinceButton.disabled = phase !== "provinceComplete" || !provinceOf.includes(-1);
  }

  function renderGraph() {
    const positions = cityPositions();
    edgesSvg.replaceChildren();
    for (let first = 0; first < cityCount; first += 1) {
      for (let second = first + 1; second < cityCount; second += 1) {
        if (matrix[first][second] !== 1) continue;
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", positions[first].x.toFixed(3));
        line.setAttribute("y1", positions[first].y.toFixed(3));
        line.setAttribute("x2", positions[second].x.toFixed(3));
        line.setAttribute("y2", positions[second].y.toFixed(3));
        line.classList.add("province-edge");
        if (phase === "exploring" && provinceOf[first] === activeProvince && provinceOf[second] === activeProvince) {
          line.classList.add("is-active");
        } else if (provinceOf[first] !== -1 && provinceOf[second] === provinceOf[first]) {
          line.classList.add("is-done");
        }
        edgesSvg.append(line);
      }
    }

    nodesLayer.replaceChildren();
    const canStartCities = phase !== "exploring";
    for (let city = 0; city < cityCount; city += 1) {
      const province = provinceOf[city];
      const classes = ["province-node"];
      if (province === -1) {
        classes.push("is-unvisited");
        if (!canStartCities) classes.push("is-locked");
      } else {
        classes.push(`pv-${province % NODE_COLORS}`);
      }
      if (phase === "exploring" && queue[0] === city) classes.push("is-current");
      else if (phase === "exploring" && queue.includes(city)) classes.push("is-queued");

      const node = element(canStartCities && province === -1 ? "button" : "div", classes.join(" "), String(city + 1));
      node.style.left = `${positions[city].x}%`;
      node.style.top = `${positions[city].y}%`;
      if (province === -1) {
        node.setAttribute(
          "aria-label",
          canStartCities
            ? t(`เมือง ${city + 1} ยังไม่สำรวจ กดเพื่อเริ่มจังหวัด`, `City ${city + 1} is unvisited. Press to start a province.`)
            : t(`เมือง ${city + 1} ยังไม่สำรวจ รอให้จังหวัดปัจจุบันเสร็จ`, `City ${city + 1} is unvisited. Wait for the current province to finish.`),
        );
        if (canStartCities) {
          node.type = "button";
          node.addEventListener("click", () => startProvince(city));
        }
      } else {
        node.setAttribute(
          "aria-label",
          t(`เมือง ${city + 1} อยู่ในจังหวัด ${province + 1}`, `City ${city + 1} is in province ${province + 1}`),
        );
      }
      nodesLayer.append(node);
    }
  }

  function renderMatrix() {
    matrixGrid.style.gridTemplateColumns = `repeat(${cityCount + 1}, 44px)`;
    matrixGrid.replaceChildren();
    const activeCity = phase === "exploring" ? queue[0] : -1;
    matrixGrid.append(element("div", "province-matrix-corner"));
    for (let column = 0; column < cityCount; column += 1) {
      matrixGrid.append(element("div", "province-matrix-label", String(column + 1)));
    }
    for (let row = 0; row < cityCount; row += 1) {
      matrixGrid.append(
        element("div", `province-matrix-label${row === activeCity ? " is-active" : ""}`, String(row + 1)),
      );
      for (let column = 0; column < cityCount; column += 1) {
        const value = matrix[row][column];
        const classes = ["province-matrix-cell"];
        if (value === 1) classes.push("is-one");
        if (row === column) classes.push("is-diagonal");
        if (row === activeCity) classes.push("is-active-row");
        if (column === activeCity) classes.push("is-active-col");
        const cell = element("div", classes.join(" "), String(value));
        cell.setAttribute(
          "aria-label",
          t(
            `เมือง ${row + 1} และเมือง ${column + 1}: ${value === 1 ? "เชื่อมต่อ" : "ไม่เชื่อมต่อ"}`,
            `City ${row + 1} and city ${column + 1}: ${value === 1 ? "connected" : "not connected"}`,
          ),
        );
        matrixGrid.append(cell);
      }
    }
  }

  function renderStepPanel() {
    const found = new Set(provinceOf.filter((province) => province !== -1)).size;
    const explored = provinceOf.filter((province) => province !== -1).length;
    stepProgress.textContent = t(
      `จังหวัดที่ค้นพบ ${found}/${totalProvinces} · สำรวจแล้ว ${explored}/${cityCount} เมือง · ขั้น ${stepNumber}`,
      `Provinces found ${found}/${totalProvinces} · explored ${explored}/${cityCount} cities · step ${stepNumber}`,
    );
    stepText.textContent = lastStep || t("เริ่มสำรวจได้", "Ready to explore.");
    queueRow.replaceChildren();
    if (queue.length === 0) {
      queueRow.append(
        element(
          "span",
          "queue-empty",
          phase === "exploring" ? t("ว่าง", "empty") : t("ว่าง (จังหวัดครบ)", "empty (province complete)"),
        ),
      );
    } else {
      queue.forEach((city, index) => {
        const chip = element("span", `queue-chip${index === 0 && phase === "exploring" ? " is-current" : ""}`, `M${city + 1}`);
        queueRow.append(chip);
      });
    }
  }

  function renderStats() {
    const explored = provinceOf.filter((province) => province !== -1).length;
    const found = new Set(provinceOf.filter((province) => province !== -1)).size;
    stats.replaceChildren(
      statChip(t("สำรวจแล้ว", "Explored"), `${explored}/${cityCount}`),
      statChip(t("จังหวัดที่ค้นพบ", "Provinces found"), `${found}/${totalProvinces}`),
    );
  }

  function cityPositions() {
    return Array.from({ length: cityCount }, (_, index) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * index) / cityCount;
      return {
        x: 50 + 40 * Math.cos(angle),
        y: 50 + 40 * Math.sin(angle),
      };
    });
  }

  function formatCities(cities) {
    return cities.map((city) => city + 1).join(", ");
  }

  function statChip(label, value) {
    const chip = element("span", "stat-chip");
    chip.append(document.createTextNode(`${label} `), element("strong", "", value));
    return chip;
  }

  function legendItem(className, label) {
    const item = element("span", "province-legend-item");
    item.append(element("span", `province-legend-swatch ${className}`));
    item.append(document.createTextNode(label));
    return item;
  }
}