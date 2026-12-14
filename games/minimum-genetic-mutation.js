import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";
import {
  GENE_LENGTH,
  MAX_BANK_SIZE,
  MAX_MUTATIONS,
  MIN_BANK_SIZE,
  MIN_MUTATIONS,
  buildMutationSteps,
  generateMutationExample,
} from "./minimum-genetic-mutation-core.js";

const AUTO_DELAY_MS = 850;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("การกลายพันธุ์ของยีนที่สั้นที่สุด", "Minimum Genetic Mutation"),
    description: t(
      "ดู BFS สำรวจธนาคารยีนทีละชุด: เปลี่ยนได้ทีละตำแหน่ง และเพิ่มเข้าคิวเฉพาะยีนที่อยู่ในธนาคาร",
      "Watch BFS explore the gene bank: change one position at a time and enqueue only genes present in the bank.",
    ),
  });
  let bankSize = 8;
  let mutationDistance = 3;
  let example = null;
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const geneBank = element("div", "mg-gene-bank");
  geneBank.setAttribute("role", "grid");
  geneBank.setAttribute("aria-label", t("ยีนเริ่มต้นและธนาคารยีน", "Start gene and gene bank"));
  const legend = element("div", "mg-legend");
  legend.append(
    legendItem("is-start", t("ยีนต้นทาง", "Start gene")),
    legendItem("is-target", t("ยีนเป้าหมาย", "Target gene")),
    legendItem("is-queued", t("อยู่ในคิว", "In queue")),
    legendItem("is-visited", t("ค้นแล้ว", "Visited")),
  );
  const stepCard = element("section", "mg-step-card");
  const progress = element("p", "mg-progress");
  const stepTitle = element("h3", "mg-step-title");
  const stepDescription = element("p", "mg-step-description");
  const stepStats = element("div", "mg-step-stats");
  stepCard.append(progress, stepTitle, stepDescription, stepStats);

  const panels = element("div", "mg-panels");
  const queuePanel = element("section", "mg-panel");
  queuePanel.append(
    element("h3", "", t("คิว BFS · หน้าอยู่ซ้าย", "BFS queue · front is on the left")),
    element("p", "mg-hint", t("ยีนใหม่เข้าท้ายคิว", "New genes join the back of the queue.")),
  );
  const queue = element("div", "mg-queue");
  queue.setAttribute("aria-live", "polite");
  queuePanel.append(queue);

  const pathPanel = element("section", "mg-panel");
  const pathTitle = element("h3", "", t("เส้นทางที่พบ", "Path found so far"));
  const path = element("div", "mg-path");
  pathPanel.append(pathTitle, path);
  panels.append(queuePanel, pathPanel);

  const movesPanel = element("section", "mg-panel");
  movesPanel.append(element("h3", "", t("เพื่อนบ้านที่ค้นพบ", "New bank neighbors")));
  const moves = element("div", "mg-moves");
  movesPanel.append(moves);

  const resultPanel = element("section", "mg-result");
  const resultTitle = element("h3", "", t("ผลลัพธ์", "Result"));
  const resultText = element("p", "mg-result-text");
  resultPanel.append(resultTitle, resultText);
  resultPanel.hidden = true;

  shell.board.append(legend, geneBank, stepCard, panels, movesPanel, resultPanel);

  const previousButton = actionButton(t("ย้อนหนึ่งขั้น", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const restartButton = actionButton(t("เริ่ม BFS ใหม่", "Restart BFS"), restart, "button-outline");
  const newExampleButton = actionButton(t("สุ่มตัวอย่างใหม่", "New random example"), newExample, "button-secondary");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-secondary");
  shell.actions.append(previousButton, nextButton, autoButton, restartButton, newExampleButton, randomizeButton);

  sidePanel(
    shell.sidebar,
    t("กติกาการกลายพันธุ์", "Mutation rules"),
    t("เปลี่ยนได้ครั้งละหนึ่งตำแหน่ง", "Change one position at a time"),
    t(
      "จากยีนปัจจุบัน ลองแทน A/C/G/T ทีละตำแหน่ง แต่จะเดินต่อได้เมื่อยีนใหม่อยู่ใน bank และยังไม่เคยเข้าคิว",
      "From the current gene, try replacing one A/C/G/T at a time. Continue only when the new gene is in the bank and has not been queued before.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ขนาด bank และระยะเป้าหมาย", "Bank size and target distance"),
  );
  const bankField = labelledInput(
    t(`จำนวนยีนใน bank (${MIN_BANK_SIZE}–${MAX_BANK_SIZE})`, `Gene bank size (${MIN_BANK_SIZE}–${MAX_BANK_SIZE})`),
    { type: "number", value: bankSize, min: MIN_BANK_SIZE, max: MAX_BANK_SIZE, step: 1 },
  );
  const distanceField = labelledInput(
    t(`จำนวน mutation ขั้นต่ำ (${MIN_MUTATIONS}–${MAX_MUTATIONS})`, `Minimum mutation distance (${MIN_MUTATIONS}–${MAX_MUTATIONS})`),
    { type: "number", value: mutationDistance, min: MIN_MUTATIONS, max: MAX_MUTATIONS, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ยีนทุกชุดยาว ${GENE_LENGTH} ตัวอักษร และสุ่มให้มีเส้นทางถึงเป้าหมายตามระยะที่เลือก`,
      `Every gene has ${GENE_LENGTH} characters; generated examples include a route with the selected distance.`,
    ),
  );
  const applySettingsButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(bankField.label, distanceField.label, settingsHint, applySettingsButton);
  bankField.input.addEventListener("input", () => bankField.input.setCustomValidity(""));
  distanceField.input.addEventListener("input", () => distanceField.input.setCustomValidity(""));

  newExample();

  function setRangeValidity(field, value, min, max, label) {
    const valid = Number.isInteger(value) && value >= min && value <= max;
    field.input.setCustomValidity(
      valid ? "" : t(`ใส่${label}เป็นจำนวนเต็ม ${min}–${max}`, `Enter ${label} as a whole number from ${min} to ${max}.`),
    );
    return valid;
  }

  function applySettings() {
    const nextBankSize = bankField.input.valueAsNumber;
    const nextDistance = distanceField.input.valueAsNumber;
    const validBankSize = setRangeValidity(bankField, nextBankSize, MIN_BANK_SIZE, MAX_BANK_SIZE, t("จำนวนยีน", "gene count"));
    const validDistance = setRangeValidity(distanceField, nextDistance, MIN_MUTATIONS, MAX_MUTATIONS, t("ระยะ mutation", "mutation distance"));
    if (!validBankSize || !validDistance) {
      bankField.input.reportValidity();
      distanceField.input.reportValidity();
      return;
    }
    bankSize = nextBankSize;
    mutationDistance = nextDistance;
    newExample();
  }

  function newExample() {
    stopAuto();
    example = generateMutationExample({ bankSize, distance: mutationDistance });
    steps = buildMutationSteps(example.start, example.end, example.bank);
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomizeParameters() {
    bankSize = randomInteger(MIN_BANK_SIZE, MAX_BANK_SIZE);
    mutationDistance = randomInteger(MIN_MUTATIONS, MAX_MUTATIONS);
    bankField.input.value = String(bankSize);
    distanceField.input.value = String(mutationDistance);
    newExample();
  }

  function geneSequence(gene, highlightPosition = -1) {
    const sequence = element("span", "mg-sequence");
    for (let index = 0; index < gene.length; index += 1) {
      const nucleotide = gene[index];
      sequence.append(element(
        "span",
        `mg-base base-${nucleotide.toLowerCase()}${index === highlightPosition ? " is-changed" : ""}`,
        nucleotide,
      ));
    }
    return sequence;
  }

  function legendItem(className, label) {
    const item = element("span", "mg-legend-item");
    item.append(element("span", `mg-legend-swatch ${className}`), document.createTextNode(label));
    return item;
  }

  function geneCard(gene, label, classes, highlightPosition = -1) {
    const card = element("div", `mg-gene-card ${classes}`);
    card.setAttribute("role", "gridcell");
    card.setAttribute("aria-label", `${label}: ${gene}`);
    card.append(element("span", "mg-gene-label", label), geneSequence(gene, highlightPosition));
    return card;
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return [
        t("เริ่มจากยีนต้นทาง", "Start at the source gene"),
        t(
          `ใส่ ${example.start} ลงคิวก่อน แล้วค้นหายีนข้างเคียงที่เปลี่ยนเพียงหนึ่งตำแหน่ง`,
          `Enqueue ${example.start}, then look for bank genes that differ in exactly one position.`,
        ),
      ];
    }
    if (step.kind === "found") {
      return [
        t("ถึงยีนเป้าหมายแล้ว", "Target gene reached"),
        t(
          `พบเส้นทาง ${step.distance} mutation จาก ${example.start} ไป ${example.end}`,
          `Found a path of ${step.distance} mutations from ${example.start} to ${example.end}.`,
        ),
      ];
    }
    if (step.kind === "unreachable") {
      return [
        t("ไม่มีเส้นทางไปยังเป้าหมาย", "Target is unreachable"),
        t("คิวหมดแล้ว และยังไม่พบยีนเป้าหมายใน bank", "The queue is empty and no route to the target was found in the bank."),
      ];
    }
    const changes = step.neighbors.filter((neighbor) => neighbor.status === "discovered");
    const mutations = changes.map((neighbor) => t(
      `${neighbor.gene} (ตำแหน่ง ${neighbor.position + 1}: ${neighbor.from}→${neighbor.to})`,
      `${neighbor.gene} (position ${neighbor.position + 1}: ${neighbor.from}→${neighbor.to})`,
    ));
    return [
      t(`ขยายจาก ${step.current}`, `Expand ${step.current}`),
      t(
        mutations.length
          ? `เพิ่ม ${mutations.join(" · ")} เข้าท้ายคิว; ข้าม ${step.notInBankCount} ยีนที่ไม่มีใน bank และ ${step.alreadyVisitedCount} ยีนที่พบแล้ว`
          : `ไม่พบยีนใหม่; ข้าม ${step.notInBankCount} ยีนที่ไม่มีใน bank และ ${step.alreadyVisitedCount} ยีนที่พบแล้ว`,
        mutations.length
          ? `Enqueue ${mutations.join(" · ")}; skip ${step.notInBankCount} genes outside the bank and ${step.alreadyVisitedCount} already-seen genes.`
          : `No new genes; skip ${step.notInBankCount} genes outside the bank and ${step.alreadyVisitedCount} already-seen genes.`,
      ),
    ];
  }

  function stat(label, value) {
    const item = element("div", "mg-stat");
    item.append(element("span", "mg-stat-label", label), element("strong", "", String(value)));
    return item;
  }

  function render() {
    const step = steps[stepIndex];
    const visited = new Set(step.visited);
    const queued = new Set(step.queue);
    const currentNeighbors = step.neighbors.filter((neighbor) => neighbor.status === "discovered");
    const changedAt = new Map(currentNeighbors.map((neighbor) => [neighbor.gene, neighbor.position]));
    const geneEntries = [
      { gene: example.start, label: t("เริ่ม", "START"), extra: "is-start" },
      ...example.bank.map((gene) => ({
        gene,
        label: gene === example.end ? t("เป้าหมาย · BANK", "TARGET · BANK") : t("BANK", "BANK"),
        extra: gene === example.end ? "is-target" : "",
      })),
    ];
    geneBank.replaceChildren(...geneEntries.map(({ gene, label, extra }) => {
      const classes = [];
      if (visited.has(gene)) classes.push("is-visited");
      if (queued.has(gene)) classes.push("is-queued");
      if (gene === step.current) classes.push("is-current");
      return geneCard(gene, label, `${extra} ${classes.join(" ")}`, changedAt.get(gene) ?? -1);
    }));

    progress.textContent = t(`ขั้นที่ ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    const [title, description] = stepCopy(step);
    stepTitle.textContent = title;
    stepDescription.textContent = description;
    stepStats.replaceChildren(
      stat(t("ยีนที่พบแล้ว", "Genes visited"), step.visited.length),
      stat(t("คิวรอ", "Queue"), step.queue.length),
      stat(t("mutation จากต้นทาง", "Mutations from start"), step.distance < 0 ? "—" : step.distance),
    );

    queue.replaceChildren();
    if (step.queue.length === 0) {
      queue.append(element("span", "mg-empty", t("คิวว่าง", "Queue empty")));
    } else {
      step.queue.forEach((gene, index) => {
        queue.append(geneSequence(gene));
        if (index === 0) queue.lastElementChild.classList.add("is-front");
      });
    }

    pathTitle.textContent = step.kind === "found"
      ? t("เส้นทางสั้นที่สุด", "Shortest path")
      : t("เส้นทางจากต้นทางถึงโหนดปัจจุบัน", "Path from start to current gene");
    path.replaceChildren();
    if (step.path.length === 0) {
      path.append(element("span", "mg-empty", t("ยังไม่มีเส้นทาง", "No path found")));
    } else {
      step.path.forEach((gene, index) => {
        const pathItem = element("div", "mg-path-item");
        pathItem.append(geneSequence(gene));
        if (index < step.path.length - 1) {
          const nextGene = step.path[index + 1];
          const changedPosition = [...gene].findIndex((nucleotide, position) => nucleotide !== nextGene[position]);
          pathItem.append(element("span", "mg-path-arrow", `→ ${changedPosition + 1}`));
        }
        path.append(pathItem);
      });
    }

    moves.replaceChildren();
    if (currentNeighbors.length === 0) {
      moves.append(element("span", "mg-empty", t("ขั้นนี้ไม่พบยีนใหม่ใน bank", "No new bank genes found in this step.")));
    } else {
      currentNeighbors.forEach((neighbor) => {
        const move = element("div", "mg-move");
        move.append(
          geneSequence(step.current, neighbor.position),
          element("span", "mg-move-arrow", "→"),
          geneSequence(neighbor.gene, neighbor.position),
          element("span", "mg-move-note", t(
            `ตำแหน่ง ${neighbor.position + 1}`,
            `position ${neighbor.position + 1}`,
          )),
        );
        moves.append(move);
      });
    }

    resultPanel.hidden = step.kind !== "found" && step.kind !== "unreachable";
    if (step.kind === "found") {
      resultText.textContent = t(
        `ขั้นต่ำ ${step.distance} ครั้ง · ${step.path.join(" → ")}`,
        `Minimum ${step.distance} mutations · ${step.path.join(" → ")}`,
      );
      setStatus(shell, t("พบเส้นทาง mutation ที่สั้นที่สุดแล้ว","Shortest mutation path found."), "success");
      showFeedback(shell, "success", t(`ใช้ ${step.distance} mutation`, `${step.distance} mutation(s)`));
    } else if (step.kind === "unreachable") {
      resultText.textContent = t("ไปไม่ถึงเป้าหมายจาก gene bank นี้","The target cannot be reached with this gene bank.");
      setStatus(shell, t("ค้นหาครบแล้วแต่ไม่พบเป้าหมาย","Search finished without reaching the target."), "error");
      showFeedback(shell, "error", resultText.textContent);
    } else {
      clearFeedback(shell);
      setStatus(shell, step.kind === "intro"
        ? t("พร้อมเริ่ม BFS จากยีนต้นทาง","Ready to start BFS at the source gene")
        : t(`ขยาย ${step.current} แล้ว · พบ ${step.neighbors.filter((neighbor) => neighbor.status === "discovered").length} ยีนใหม่`,
          `Expanded ${step.current} · found ${step.neighbors.filter((neighbor) => neighbor.status === "discovered").length} new gene(s)`));
    }

    const complete = step.kind === "found" || step.kind === "unreachable";
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = complete;
    autoButton.disabled = complete;
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดเล่นอัตโนมัติ", "Stop autoplay");
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function previousStep() {
    stopAuto();
    stepIndex = Math.max(0, stepIndex - 1);
    render();
  }

  function nextStep() {
    stopAuto();
    stepIndex = Math.min(steps.length - 1, stepIndex + 1);
    render();
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex === steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }
}
