import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, showFeedback, sidePanel, settingsPanel, t } from "./shared.js";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===116)return mountNext(root);if(problem===199)return mountRightView(root);if(problem===235)return mountLca(root);if(problem===173)return mountIterator(root);return mountPaths(root);}
function mountNext(root){
  const shell=createGameShell(root,{title:t("เชื่อมโหนดระดับเดียวกัน","Populating Next Right Pointers in Each Node"),description:t("เชื่อมแต่ละโหนดไปยังโหนดถัดไปทางขวาในระดับเดียวกัน","Connect each node to the next node to its right on the same level.")});let connected=0,depth=3;const tree=element("div","tree-view traversal-tree next-tree");const controls=element("label","next-depth-control");controls.append(element("span","",t("จำนวนระดับ","Tree depth")));const select=document.createElement("select");select.setAttribute("aria-label",t("จำนวนระดับ","Tree depth"));for(let n=2;n<=5;n++){const option=document.createElement("option");option.value=String(n);option.textContent=t(`${n} ระดับ`,`${n} levels`);if(n===depth)option.selected=true;select.append(option);}select.addEventListener("change",()=>{depth=Number(select.value);connected=0;render();});controls.append(select);shell.board.append(controls,tree);shell.actions.append(actionButton(t("เชื่อมระดับถัดไป","Connect next level"),connect,"button-primary"),actionButton(t("เริ่มใหม่","Restart"),()=>{connected=0;render();},"button-secondary"));sidePanel(shell.sidebar,t("Next pointers","Next pointers"),t("เส้นลูกศรสีเขียวแสดง next","Green arrows show next pointers"),t("โหนดขวาสุดของแต่ละระดับชี้ไปยัง null","The rightmost node on each level points to null."));
  function render(){const count=2**depth-1;tree.style.setProperty("--tree-columns",String(count));tree.style.setProperty("--tree-depth",String(depth));tree.style.setProperty("--node-size",`${Math.max(28,Math.min(52,992/count))}px`);tree.replaceChildren();for(let level=0;level<depth;level++){const width=2**(depth-level-1);for(let index=0;index<2**level;index++){const value=2**level+index,node=element("span","tree-node",String(value));node.style.gridColumn=String((2*index+1)*width);node.style.gridRow=String(level+1);node.dataset.value=String(value);tree.append(node);}}drawConnections(count);setStatus(shell,t(`เชื่อมแล้ว ${connected}/${depth} ระดับ`,`Connected ${connected}/${depth} levels`));}
  function drawConnections(count){const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","tree-connections next-connections");svg.setAttribute("aria-hidden","true");tree.prepend(svg);const bounds=tree.getBoundingClientRect();if(!bounds.width)return;const width=Math.max(tree.scrollWidth,bounds.width),height=Math.max(tree.scrollHeight,bounds.height);svg.setAttribute("viewBox",`0 0 ${width} ${height}`);svg.setAttribute("width",String(width));svg.setAttribute("height",String(height));for(let value=2;value<=count;value++){const parent=tree.querySelector(`[data-value="${Math.floor(value/2)}"]`),child=tree.querySelector(`[data-value="${value}"]`);if(!parent||!child)continue;const a=parent.getBoundingClientRect(),b=child.getBoundingClientRect(),line=document.createElementNS(svg.namespaceURI,"line");line.setAttribute("class","tree-edge");line.setAttribute("x1",String(a.left+a.width/2-bounds.left+tree.scrollLeft));line.setAttribute("y1",String(a.bottom-bounds.top+tree.scrollTop));line.setAttribute("x2",String(b.left+b.width/2-bounds.left+tree.scrollLeft));line.setAttribute("y2",String(b.top-bounds.top+tree.scrollTop));svg.append(line);}for(let level=0;level<connected;level++){const first=2**level,last=2**(level+1)-1;for(let value=first;value<last;value++){const a=tree.querySelector(`[data-value="${value}"]`)?.getBoundingClientRect(),b=tree.querySelector(`[data-value="${value+1}"]`)?.getBoundingClientRect();if(!a||!b)continue;const line=document.createElementNS(svg.namespaceURI,"line");line.setAttribute("class","next-edge");line.setAttribute("x1",String(a.right-bounds.left+tree.scrollLeft));line.setAttribute("y1",String(a.top+a.height/2-bounds.top+tree.scrollTop));line.setAttribute("x2",String(b.left-bounds.left+tree.scrollLeft));line.setAttribute("y2",String(b.top+b.height/2-bounds.top+tree.scrollTop));line.setAttribute("marker-end","url(#next-arrowhead)");svg.append(line);}const lastNode=tree.querySelector(`[data-value="${last}"]`)?.getBoundingClientRect();if(lastNode){const label=document.createElementNS(svg.namespaceURI,"text");label.setAttribute("class","next-null-label");label.setAttribute("x",String(lastNode.right-bounds.left+tree.scrollLeft+8));label.setAttribute("y",String(lastNode.top+lastNode.height/2-bounds.top+tree.scrollTop+4));label.textContent="null";svg.append(label);}}const defs=document.createElementNS(svg.namespaceURI,"defs"),marker=document.createElementNS(svg.namespaceURI,"marker");marker.id="next-arrowhead";marker.setAttribute("viewBox","0 0 10 10");marker.setAttribute("refX","8");marker.setAttribute("refY","5");marker.setAttribute("markerWidth","5");marker.setAttribute("markerHeight","5");marker.setAttribute("orient","auto-start-reverse");const tip=document.createElementNS(svg.namespaceURI,"path");tip.setAttribute("d","M 0 0 L 10 5 L 0 10 z");tip.setAttribute("fill","#355b45");marker.append(tip);defs.append(marker);svg.prepend(defs);}
  function connect(){if(connected<depth)connected++;if(connected===depth){setStatus(shell,t("เชื่อมครบทุกระดับแล้ว!","All levels are connected!"),"success");showFeedback(shell,"success",t("โหนดขวาสุดของแต่ละระดับชี้เป็น null","The rightmost node on each level points to null."));}render();}
  render();
}
function labelledSelect(labelText, options, value) {
  const label = element("label", "module-field", labelText);
  const select = document.createElement("select");
  select.className = "module-select";
  for (const [optionValue, optionText] of options) {
    const option = document.createElement("option");
    option.value = optionValue;
    option.textContent = optionText;
    select.append(option);
  }
  select.value = value;
  label.append(select);
  return { label, input: select };
}

function legendItem(className, text) {
  const item = element("span", "rv-legend-item");
  item.append(element("i", `rv-dot ${className}`), element("span", "", text));
  return item;
}

function shuffle(values) {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
  }
  return values;
}

function mountRightView(root) {
  const MIN_DEPTH = 3;
  const MAX_DEPTH = 5;
  const shell = createGameShell(root, {
    title: t("มุมมองจากด้านขวา", "Binary Tree Right Side View"),
    description: t(
      "เดินทั้งต้นไม้ด้วย BFS ทีละระดับ แล้วบันทึกโหนดขวาสุดของแต่ละระดับไว้",
      "BFS the tree level by level and record the rightmost node of each level.",
    ),
  });

  let depth = 4;
  let valueMode = "sequential";
  let speed = 700;
  let nodes = new Map();
  let levels = [];
  let levelSizes = [];
  let queue = [];
  let processed = new Set();
  let processedPerLevel = [];
  let result = [];
  let visibleValues = new Set();
  let log = [];
  let stepCount = 0;
  let finished = false;
  let autoTimer = null;

  const tree = element("div", "tree-view rv-tree");
  const resultCard = element("div", "rv-result-card");
  const resultLabel = element("span", "rv-result-label", t("มุมมองจากด้านขวา", "Right side view"));
  const resultChips = element("div", "rv-result-chips");
  resultCard.append(resultLabel, resultChips);

  const treeColumn = element("div", "rv-tree-column");
  treeColumn.append(tree);

  const queueCard = element("aside", "rv-queue-card");
  const queueHead = element("div", "rv-queue-head");
  const queueTitle = element("span", "", t("คิว BFS", "BFS queue"));
  const queueCount = element("strong", "rv-queue-count", "0");
  queueHead.append(queueTitle, queueCount);
  const queueList = element("div", "rv-queue-list");
  queueList.setAttribute("aria-live", "polite");
  const queueHint = element(
    "p",
    "rv-queue-hint",
    t("หน้าของคิวคือโหนดที่จะถูกประมวลผลต่อไป", "The front of the queue is the next node to process."),
  );
  const logList = element("ol", "rv-log");
  logList.setAttribute("aria-label", t("ลำดับขั้นล่าสุด", "Recent steps"));
  const legend = element("div", "rv-legend");
  legend.append(
    legendItem("rv-dot-visible", t("ขวาสุดของระดับ", "rightmost in level")),
    legendItem("rv-dot-queued", t("อยู่ในคิว", "waiting in queue")),
    legendItem("rv-dot-current", t("ถัดไป", "next up")),
  );
  const queueMain = element("div", "rv-queue-main");
  queueMain.append(queueHead, queueList, queueHint, legend);

  const queueLogWrap = element("div", "rv-queue-log-wrap");
  queueLogWrap.append(
    element("p", "rv-queue-log-title", t("ลำดับขั้นล่าสุด", "Recent steps")),
    logList,
  );

  queueCard.append(queueMain, queueLogWrap);
  shell.board.append(resultCard, treeColumn, queueCard);

  const nextButton = actionButton(
    t("ถัดไป: โหนดถัดไป", "Next: next node"),
    () => {
      stopAuto();
      step();
    },
    "button-primary",
  );
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Autoplay"), toggleAuto, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), reset, "button-secondary");
  shell.actions.append(nextButton, autoButton, restartButton);

  const idea = sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("BFS ทีละระดับ", "BFS level by level"),
    t(
      "คิวเก็บโหนดที่ยังไม่ประมวลผล โหนดตัวสุดท้ายที่ถูกนำออกจากคิวในแต่ละระดับคือโหนดขวาที่มองเห็นได้",
      "The queue holds unprocessed nodes. The last node removed from a level is the rightmost visible node.",
    ),
  );
  const steps = element("ol", "rv-steps");
  steps.append(
    element("li", "", t("หยิบโหนดหน้าคิวออกมาและประมวลผล", "Dequeue the front node and process it.")),
    element("li", "", t("ถ้าเป็นโหนดตัวสุดท้ายของระดับ ให้บันทึกค่าเข้าไปในผลลัพธ์", "If it is the last node of its level, append its value to the result.")),
    element("li", "", t("ใส่ลูกซ้ายและลูกขวาลงท้ายคิว (ถ้ามี)", "Enqueue its left and right children (if any).")),
  );
  idea.append(steps);
  const complexity = element(
    "p",
    "rv-complexity",
    t("เวลา O(n) · คิวสูงสุด O(w) เมื่อ w คือความกว้างของระดับที่ widest", "Time O(n) · queue O(w), where w is the width of the widest level."),
  );
  idea.append(complexity);

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่า", "Settings"), t("ปรับต้นไม้และความเร็ว", "Adjust the tree and speed"));
  const depthField = labelledInput(t("จำนวนระดับ (3–5)", "Tree depth (3–5)"), {
    type: "number",
    value: String(depth),
    min: MIN_DEPTH,
    max: MAX_DEPTH,
    step: 1,
  });
  const modeField = labelledSelect(
    t("วิธีกำหนดค่า", "Value assignment"),
    [
      ["sequential", t("เรียง 1 ถึง N", "Sequential 1..N")],
      ["random", t("สุ่มไม่ซ้ำ", "Random distinct")],
    ],
    valueMode,
  );
  const speedField = labelledSelect(
    t("ความเร็วเล่นอัตโนมัติ", "Autoplay speed"),
    [
      [1200, t("ช้า", "Slow")],
      [700, t("ปกติ", "Normal")],
      [350, t("เร็ว", "Fast")],
    ],
    String(speed),
  );
  const hint = element(
    "p",
    "module-side-description setting-range",
    t("เปลี่ยนค่าแล้วกดใช้ จะสร้างต้นไม้ใหม่และเริ่มเดินใหม่", "Change a value and press Apply to rebuild the tree and restart the walk."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสร้างต้นไม้ใหม่", "Apply and rebuild"), applySettings, "button-primary");
  settings.append(depthField.label, modeField.label, speedField.label, hint, applyButton);

  speedField.input.addEventListener("change", () => {
    speed = Number(speedField.input.value);
    if (autoTimer) {
      stopAuto();
      startAuto();
    }
  });

  function buildTree() {
    nodes = new Map();
    levels = [];
    let nextId = 1;
    for (let level = 0; level < depth; level += 1) {
      const count = 2 ** level;
      const ids = Array.from({ length: count }, (_, index) => nextId + index);
      nextId += count;
      levels.push(ids);
    }

    const placement = [];
    levels.forEach((ids, level) => ids.forEach((id, index) => placement.push({ id, level, index })));
    const values = Array.from({ length: placement.length }, (_, index) => index + 1);
    if (valueMode === "random") shuffle(values);
    placement.forEach((item, index) => {
      nodes.set(item.id, { id: item.id, value: values[index], level: item.level, left: null, right: null });
    });

    for (const node of nodes.values()) {
      node.left = node.id * 2 <= nodes.size ? nodes.get(node.id * 2) : null;
      node.right = node.id * 2 + 1 <= nodes.size ? nodes.get(node.id * 2 + 1) : null;
    }
    levelSizes = levels.map((ids) => ids.length);
  }

  function reset() {
    queue = [1];
    processed = new Set();
    processedPerLevel = new Array(depth).fill(0);
    result = [];
    visibleValues = new Set();
    log = [];
    stepCount = 0;
    finished = false;
    stopAuto();
    setStatus(shell, t("กดถัดไปเพื่อเริ่มเดินจากราก", "Press Next to start at the root."));
    render();
  }

  function fitTree() {
    const columns = 2 ** (depth - 1);
    const gap = 4;
    const usable = Math.max(240, tree.clientWidth - 16 - (columns - 1) * gap);
    const nodeSize = Math.max(22, Math.min(52, usable / columns));
    tree.style.setProperty("--tree-columns", String(columns));
    tree.style.setProperty("--node-size", `${nodeSize}px`);
  }

  function drawConnections() {
    tree.querySelector(".tree-connections")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tree-connections");
    svg.setAttribute("aria-hidden", "true");
    svg.style.width = "100%";
    svg.style.height = "100%";
    tree.prepend(svg);
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
    svg.setAttribute("preserveAspectRatio", "none");
    const positions = new Map();
    tree.querySelectorAll(".tree-node").forEach((node) => {
      const rect = node.getBoundingClientRect();
      positions.set(node.dataset.id, {
        x: rect.left - bounds.left,
        y: rect.top - bounds.top,
        w: rect.width,
        h: rect.height,
      });
    });
    for (const node of nodes.values()) {
      for (const childId of [node.left?.id, node.right?.id]) {
        if (!childId) continue;
        const parent = positions.get(String(node.id));
        const child = positions.get(String(childId));
        if (!parent || !child) continue;
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("class", "tree-edge");
        line.setAttribute("x1", String(parent.x + parent.w / 2));
        line.setAttribute("y1", String(parent.y + parent.h));
        line.setAttribute("x2", String(child.x + child.w / 2));
        line.setAttribute("y2", String(child.y));
        svg.append(line);
      }
    }
  }

  function render() {
    fitTree();
    const rows = levels.map((ids) => {
      const row = element("div", "tree-level tree-grid-row");
      ids.forEach((id, index) => {
        const node = nodes.get(id);
        const span = 2 ** (depth - 1 - node.level);
        const chip = element("span", "tree-node", String(node.value));
        chip.style.gridColumn = `${index * span + 1} / span ${span}`;
        chip.dataset.id = String(id);
        chip.dataset.value = String(node.value);
        chip.setAttribute("role", "img");
        chip.setAttribute(
          "aria-label",
          t(`โหนด ${node.value} ระดับ ${node.level + 1}`, `Node ${node.value} at level ${node.level + 1}`),
        );
        chip.classList.toggle("is-processed", processed.has(id));
        chip.classList.toggle("is-visible", visibleValues.has(node.value));
        chip.classList.toggle("is-queued", queue.includes(id));
        chip.classList.toggle("is-current", !finished && queue[0] === id);
        row.append(chip);
      });
      return row;
    });
    tree.replaceChildren(...rows);
    drawConnections();
    renderQueue();
    renderResult();
    renderLog();
    renderControls();
  }

  function renderQueue() {
    queueCount.textContent = String(queue.length);
    if (!queue.length) {
      queueList.replaceChildren(
        element("span", "rv-queue-empty", t("ว่างเปล่า — เดินครบทุกโหนดแล้ว", "Empty — all nodes processed.")),
      );
      return;
    }
    queueList.replaceChildren(
      ...queue.map((id, index) => {
        const chip = element("span", `rv-queue-chip${index === 0 ? " is-front" : ""}`, String(nodes.get(id).value));
        chip.title = t(`ระดับ ${nodes.get(id).level + 1}`, `Level ${nodes.get(id).level + 1}`);
        return chip;
      }),
    );
  }

  function renderResult() {
    if (!result.length) {
      resultChips.replaceChildren(
        element("span", "rv-result-empty", t("ยังไม่มีโหนดที่มองเห็น", "No visible node yet.")),
      );
      return;
    }
    resultChips.replaceChildren(...result.map((value) => element("span", "rv-result-chip", String(value))));
  }

  function renderLog() {
    logList.replaceChildren(...log.map((entry) => element("li", "", `${entry.n}. ${entry.text}`)));
  }

  function renderControls() {
    const nextValue = queue[0] ? nodes.get(queue[0]).value : null;
    nextButton.disabled = finished || !queue.length;
    nextButton.textContent = finished
      ? t("ครบแล้ว", "Done")
      : t(`ถัดไป: ${nextValue ?? "—"}`, `Next: ${nextValue ?? "—"}`);
    autoButton.disabled = finished;
    autoButton.classList.toggle("is-active", Boolean(autoTimer));
    autoButton.textContent = autoTimer ? t("หยุดเล่น", "Stop autoplay") : t("เล่นอัตโนมัติ", "Autoplay");
  }

  function step() {
    if (finished || !queue.length) return;
    const id = queue.shift();
    const node = nodes.get(id);
    processed.add(id);
    processedPerLevel[node.level] += 1;

    const children = [node.left, node.right].filter(Boolean);
    for (const child of children) queue.push(child.id);

    const isLast = processedPerLevel[node.level] === levelSizes[node.level];
    let text;
    if (isLast) {
      visibleValues.add(node.value);
      result.push(node.value);
      text = t(
        `ระดับ ${node.level + 1}: ${node.value} เป็นโหนดขวาสุด → บันทึกผลลัพธ์`,
        `Level ${node.level + 1}: ${node.value} is the rightmost node → recorded.`,
      );
    } else {
      text = t(`ระดับ ${node.level + 1}: ประมวลผล ${node.value}`, `Level ${node.level + 1}: processed ${node.value}.`);
    }
    if (children.length) {
      text += t(
        ` · ใส่ลูก ${children.map((child) => child.value).join(", ")} ลงคิว`,
        ` · enqueued children ${children.map((child) => child.value).join(", ")}.`,
      );
    } else {
      text += t(" · ไม่มีลูก", " · no children.");
    }

    log.unshift({ n: (stepCount += 1), text });
    if (log.length > 5) log.pop();

    if (queue.length === 0) {
      finished = true;
      stopAuto();
      setStatus(
        shell,
        t(
          `เดินครบทุกโหนดแล้ว · มุมมองขวาคือ ${result.join(" → ")}`,
          `Finished all nodes · right side view is ${result.join(" → ")}`,
        ),
        "success",
      );
      showFeedback(shell, "success", result.join(" → "));
    } else {
      setStatus(shell, text);
    }
    render();
  }

  function toggleAuto() {
    if (autoTimer) stopAuto();
    else startAuto();
  }

  function startAuto() {
    if (finished || !queue.length) return;
    stopAuto();
    autoTimer = setInterval(() => {
      if (finished || !queue.length) {
        stopAuto();
        return;
      }
      step();
    }, speed);
    renderControls();
  }

  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    renderControls();
  }

  function applySettings() {
    const nextDepth = Number(depthField.input.value);
    const valid = Number.isInteger(nextDepth) && nextDepth >= MIN_DEPTH && nextDepth <= MAX_DEPTH;
    depthField.input.setCustomValidity(
      valid
        ? ""
        : t(`ใส่จำนวนระดับจาก ${MIN_DEPTH} ถึง ${MAX_DEPTH}`, `Enter a depth from ${MIN_DEPTH} to ${MAX_DEPTH}.`),
    );
    if (!depthField.input.reportValidity()) return;
    depth = nextDepth;
    valueMode = modeField.input.value;
    buildTree();
    reset();
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      fitTree();
      drawConnections();
    }, 120);
  });

  buildTree();
  reset();
}
function mountPaths(root){
  const shell=createGameShell(root,{title:t("สร้างเส้นทางรากถึงใบ","Binary Tree Paths"),description:t("บันทึกเส้นทางจากรากไปยังใบไม้ให้ครบทุกเส้น","Record every path from the root to a leaf.")});const nodes=[{v:1,p:null},{v:2,p:0},{v:3,p:0},{v:4,p:1},{v:5,p:1},{v:6,p:2},{v:7,p:2}];const rows=[[0],[1,2],[3,4,5,6]];let path=[];const saved=new Set();const tree=element("div","tree-view");const summary=element("p","target-label");const history=document.createElement("details");history.className="subset-answer-history";const historySummary=element("summary");const historyList=element("ol","subset-answer-list");history.append(historySummary,historyList);shell.board.append(tree,summary,history);shell.actions.append(actionButton(t("ย้อนกลับ","Undo"),()=>{path.pop();render();},"button-outline"),actionButton(t("เริ่มเส้นทางใหม่","Clear path"),()=>{path=[];render();},"button-secondary"));sidePanel(shell.sidebar,t("เดินทีละกิ่ง","Trace one branch"),t("เริ่มรากและจบที่ใบ","Start at root, end at a leaf"),t("บันทึกเส้นทางหนึ่งเส้นแล้วเริ่มเดินอีกครั้งเพื่อหาเส้นทางอื่น","Save one path, then start again to find another."));
  function render(){tree.replaceChildren(...rows.map(row=>{const line=element("div","tree-level");row.forEach(id=>{const node=nodes[id];const b=actionButton(String(node.v),()=>visit(id),"tree-node");const prefix=path.concat(id).join(",");const alreadySaved=[...saved].some(answer=>answer===prefix||answer.startsWith(prefix+","));b.disabled=alreadySaved||(path.length===0?node.p!==null:node.p!==path.at(-1));line.append(b);});return line;}));summary.textContent=t(`บันทึก ${saved.size}/4 เส้นทาง · ปัจจุบัน ${path.map(i=>nodes[i].v).join(" → ")}`,`${saved.size}/4 paths saved · current ${path.map(i=>nodes[i].v).join(" → ")}`);historySummary.textContent=t(`เส้นทางที่ส่งแล้ว (${saved.size})`,`Submitted paths (${saved.size})`);historyList.replaceChildren(...[...saved].map(key=>element("li","subset-answer-item",key.split(",").map(id=>nodes[Number(id)].v).join(" → "))));}
  function visit(id){path.push(id);if(!nodes.some(node=>node.p===id)){saved.add(path.join(","));history.open=true;setStatus(shell,t("บันทึกเส้นทางแล้ว","Path saved."));path=[];if(saved.size===4){setStatus(shell,t("ครบทุกเส้นทางแล้ว!","Every path is complete!"),"success");showFeedback(shell,"success",t("พบ 4 เส้นทางจากรากถึงใบไม้","Found all four root-to-leaf paths."));}}render();}
  render();
}
function mountIterator(root){
  const MAX_NODES = 10;
  const MAX_VALUE = 200;
  let maxNodes = 7;
  let maxValue = 50;
  let rootNode = null;
  let inorder = [];
  let index = 0;

  const shell=createGameShell(root,{title:t("ตัววน BST","Binary Search Tree Iterator"),description:t("กด Next เพื่อรับค่าถัดไปจาก BST ตามลำดับน้อยไปมาก","Press Next to return BST values in ascending order.")});
  const tree=element("div","tree-view traversal-tree");
  const output=element("p","target-label");
  shell.board.append(tree,output);
  const nextButton=actionButton(t("Next","Next"),next,"button-primary");
  const restartButton=actionButton(t("เริ่มใหม่","Restart"),()=>{index=0;clearFeedback(shell);render();setStatus(shell,t("เริ่มลำดับใหม่","Started over."));},"button-secondary");
  const newTreeButton=actionButton(t("สุ่มต้นไม้","New tree"),newTree,"button-outline");
  shell.actions.append(nextButton,restartButton,newTreeButton);

  sidePanel(shell.sidebar,t("ตัววน BST","BST iterator"),t("Inorder จากน้อยไปมาก","Inorder from smallest to largest"),t("ตัววนคืนค่าทีละตัวโดยใช้ stack ความสูงต้นไม้ ซึ่งใช้ O(h) หน่วยความจำ","The iterator returns one value at a time using a stack proportional to the tree height, O(h) extra space."));

  const settings=settingsPanel(shell.sidebar,t("ตั้งค่า","Settings"),t("พารามิเตอร์ต้นไม้","Tree parameters"));
  const nodesField=labelledInput(t("จำนวนโหนดสูงสุด (3–10)","Maximum nodes (3–10)"),{type:"number",value:String(maxNodes),min:3,max:MAX_NODES,step:1});
  const valueField=labelledInput(t("ค่าสูงสุด (3–200)","Maximum value (3–200)"),{type:"number",value:String(maxValue),min:3,max:MAX_VALUE,step:1});
  const hint=element("p","module-side-description setting-range",t(
    "ค่าสูงสุดต้องมากกว่าหรือเท่าจำนวนโหนดสูงสุด",
    "Maximum value must be at least the maximum node count.",
  ));
  const applyButton=actionButton(t("ใช้ค่าและสุ่มใหม่","Apply and randomize"),applySettings,"button-primary");
  settings.append(nodesField.label,valueField.label,hint,applyButton);

  function buildBst(sorted){
    function build(lo,hi){
      if(lo>hi)return null;
      const mid=lo+Math.floor((hi-lo)/2);
      const offset=randomInteger(-1,1);
      const index=Math.min(hi,Math.max(lo,mid+offset));
      return {value:sorted[index],left:build(lo,index-1),right:build(index+1,hi)};
    }
    return build(0,sorted.length-1);
  }

  function collectRows(node){
    const entries=[];
    let order=0;
    let maxDepth=0;
    let nextId=1;
    function walk(current,depth,parent){
      if(!current)return;
      walk(current.left,depth+1,current);
      entries.push({id:nextId++,node:current,depth,column:order++,parent});
      maxDepth=Math.max(maxDepth,depth);
      walk(current.right,depth+1,current);
    }
    walk(node,0,null);
    const columns=Math.max(1,entries.length);
    const rows=Array.from({length:maxDepth+1},()=>Array(columns).fill(null));
    for(const entry of entries)rows[entry.depth][entry.column]=entry;
    return {rows,columns,entries};
  }

  function drawConnections(entries){
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("class","tree-connections");
    svg.setAttribute("aria-hidden","true");
    tree.prepend(svg);
    const bounds=tree.getBoundingClientRect();
    if(!bounds.width)return;
    svg.setAttribute("viewBox",`0 0 ${bounds.width} ${bounds.height}`);
    svg.setAttribute("preserveAspectRatio","none");
    const byNode=new Map(entries.map((entry)=>[entry.node,entry]));
    for(const entry of entries){
      if(!entry.parent)continue;
      const parent=byNode.get(entry.parent);
      const parentNode=tree.querySelector(`[data-id="${parent.id}"]`);
      const childNode=tree.querySelector(`[data-id="${entry.id}"]`);
      if(!parentNode||!childNode)continue;
      const a=parentNode.getBoundingClientRect();
      const b=childNode.getBoundingClientRect();
      const line=document.createElementNS("http://www.w3.org/2000/svg","line");
      line.setAttribute("class","tree-edge");
      line.setAttribute("x1",String(a.left+a.width/2-bounds.left));
      line.setAttribute("y1",String(a.top+a.height/2-bounds.top));
      line.setAttribute("x2",String(b.left+b.width/2-bounds.left));
      line.setAttribute("y2",String(b.top+b.height/2-bounds.top));
      svg.append(line);
    }
  }

  function render(){
    const {rows,columns,entries}=collectRows(rootNode);
    const available=Math.max(220,tree.clientWidth - 24);
    const nodeSize=Math.max(24,Math.min(52,(available - (columns - 1) * 8) / columns));
    tree.style.setProperty("--tree-columns",String(columns));
    tree.style.setProperty("--node-size",`${nodeSize}px`);
    tree.replaceChildren(...rows.map(row=>{
      const line=element("div","tree-level tree-grid-row");
      row.forEach(entry=>{
        if(!entry){
          line.append(element("span","tree-node tree-placeholder","·"));
          return;
        }
        const value=entry.node.value;
        const visited=inorder.indexOf(value)<index;
        const isNext=index<inorder.length&&inorder[index]===value;
        const node=element("span",`tree-node${visited?" is-selected":""}${isNext?" is-next":""}`,String(value));
        node.dataset.id=String(entry.id);
        line.append(node);
      });
      return line;
    }));
    drawConnections(entries);
    const nextValue=index<inorder.length?inorder[index]:null;
    output.textContent=t(
      `อ่านแล้ว ${index}/${inorder.length} ค่า · ถัดไป ${nextValue===null?"—":nextValue} · ล่าสุด ${index?inorder[index-1]:"—"}`,
      `${index}/${inorder.length} values read · next ${nextValue===null?"—":nextValue} · latest ${index?inorder[index-1]:"—"}`,
    );
    nextButton.disabled=nextValue===null;
    nextButton.textContent=nextValue===null?t("ครบแล้ว","Complete"):t(`ถัดไป: ${nextValue}`,`Next: ${nextValue}`);
  }

  function newTree(){
    const count=randomInteger(3,maxNodes);
    const pool=Array.from({length:maxValue},(_,i)=>i+1);
    for(let i=0;i<count;i+=1){
      const j=i+randomInteger(0,pool.length-1-i);
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    inorder=pool.slice(0,count).sort((a,b)=>a-b);
    rootNode=buildBst(inorder);
    index=0;
    clearFeedback(shell);
    render();
    setStatus(shell,t(`สร้าง BST ใหม่: ${count} โหนด · ค่า ${inorder[0]}–${inorder.at(-1)}`,`New BST: ${count} nodes · values ${inorder[0]}–${inorder.at(-1)}`));
  }

  function applySettings(){
    const nextNodes=nodesField.input.valueAsNumber;
    const nextValue=valueField.input.valueAsNumber;
    const valid=Number.isInteger(nextNodes)&&nextNodes>=3&&nextNodes<=MAX_NODES&&Number.isInteger(nextValue)&&nextValue>=3&&nextValue<=MAX_VALUE&&nextValue>=nextNodes;
    nodesField.input.setCustomValidity(valid?"":t(`จำนวนโหนดต้องเป็นจำนวนเต็ม 3–${MAX_NODES}`,`Nodes must be a whole number from 3 to ${MAX_NODES}.`));
    valueField.input.setCustomValidity(valid?"":t(`ค่าสูงสุดต้องเป็นจำนวนเต็ม 3–${MAX_VALUE} และมากกว่าหรือเท่าจำนวนโหนดสูงสุด`,`Maximum value must be a whole number from 3 to ${MAX_VALUE} and at least the maximum node count.`));
    if(!nodesField.input.reportValidity()||!valueField.input.reportValidity())return;
    maxNodes=nextNodes;
    maxValue=nextValue;
    newTree();
  }

  function next(){
    if(index>=inorder.length)return;
    index+=1;
    if(index===inorder.length){
      setStatus(shell,t("อ่านครบทุกค่าแล้ว","All values have been read."),"success");
      showFeedback(shell,"success",inorder.join(" → "));
    }
    render();
  }

  newTree();
}
function mountLca(root) {
  const shell = createGameShell(root, {
    title: t("บรรพบุรุษร่วมใกล้สุดใน BST", "Lowest Common Ancestor of a Binary Search Tree"),
    description: t(
      "เริ่มจากรากแล้วเดินลงไปทีละขั้น เทียบค่า p กับ q กับค่าปัจจุบัน จนพบจุดที่ทั้งสองอยู่คนละฝั่ง",
      "Start at the root and walk down one step at a time, comparing p and q with the current node until they split across different sides.",
    ),
  });

  const AUTO_DELAY = 1600;

  let nodeCount = 8;
  let minValue = 5;
  let maxValue = 46;
  let maxDepth = 4;

  let rootNode = null;
  let pValue = 0;
  let qValue = 0;
  let steps = [];
  let stepIndex = 0;
  let entries = [];
  let autoTimer = null;
  let lastRenderedWidth = 0;

  const tree = element("div", "tree-view traversal-tree lca-tree");
  const stepCard = element("section", "lca-step-card");
  const stepKicker = element("p", "lca-kicker");
  const stepTitle = element("h3", "");
  const stepBody = element("p", "lca-body");
  const stepMath = element("p", "lca-math");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const legend = element("div", "lca-legend");
  legend.append(
    legendItem("lca-dot-p", t("p (เป้าหมาย 1)", "p (target 1)")),
    legendItem("lca-dot-q", t("q (เป้าหมาย 2)", "q (target 2)")),
    legendItem("lca-dot-path", t("เส้นทางที่เดิน", "Path walked")),
    legendItem("lca-dot-current", t("โหนดปัจจุบัน", "Current node")),
    legendItem("lca-dot-answer", t("LCA", "LCA")),
  );

  const stepDetails = element("details", "lca-step-details");
  const stepSummary = element("summary");
  stepSummary.textContent = t("ดูทุกขั้น — คลิกเพื่อกระโดด", "See all steps — click to jump");
  const stepList = element("div", "lca-step-list");
  stepDetails.append(stepSummary, stepList);

  shell.board.append(tree, stepCard, legend, stepDetails);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Play auto"), toggleAuto, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const newButton = actionButton(t("ตัวอย่างใหม่", "New example"), newTree, "button-secondary");
  shell.actions.append(nextButton, autoButton, restartButton, newButton);
  shell.main.insertBefore(shell.actions, shell.board);

  sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("ใช้คุณสมบัติของ BST", "Use the BST property"),
    t(
      "ใน BST ค่าที่อยู่ทางซ้ายของโหนดเล็กกว่า และค่าทางขวาใหญ่กว่า ถ้า p และ q อยู่คนละฝั่งของโหนดปัจจุบัน โหนดนั้นคือบรรพบุรุษร่วมที่ลึกที่สุด",
      "In a BST, values to the left are smaller and values to the right are larger. If p and q lie on different sides of the current node, that node is the lowest common ancestor.",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("ข้อควรระวัง", "Watch out"),
    t("LCA ไม่ใช่ค่ากลาง", "LCA is not the middle value"),
    t(
      "p อาจเป็นบรรพบุรุษของ q ได้เช่นกัน คำตอบคือโหนดที่ลึกที่สุดที่ยังเป็นบรรพบุรุษของทั้งสอง ไม่ใช่ค่าที่อยู่ตรงกลางระหว่าง p และ q",
      "p can be an ancestor of q. The answer is the deepest node that is still an ancestor of both, not the value halfway between p and q.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ปรับพารามิเตอร์ของต้นไม้", "Tune the tree parameters"),
  );
  const countField = labelledInput(t("จำนวนโหนด (5–10)", "Node count (5–10)"), {
    type: "number",
    value: String(nodeCount),
    min: 5,
    max: 10,
    step: 1,
  });
  const minField = labelledInput(t("ค่าต่ำสุด (0–99)", "Minimum value (0–99)"), {
    type: "number",
    value: String(minValue),
    min: 0,
    max: 99,
    step: 1,
  });
  const maxField = labelledInput(t("ค่าสูงสุด (0–99)", "Maximum value (0–99)"), {
    type: "number",
    value: String(maxValue),
    min: 0,
    max: 99,
    step: 1,
  });
  const depthField = labelledInput(t("ความลึกสูงสุด (3–5)", "Maximum depth (3–5)"), {
    type: "number",
    value: String(maxDepth),
    min: 3,
    max: 5,
    step: 1,
  });
  const settingsFields = [countField, minField, maxField, depthField];
  settingsFields.forEach((field) => {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  });

  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-secondary");
  settings.append(
    countField.label,
    minField.label,
    maxField.label,
    depthField.label,
    element(
      "p",
      "setting-range",
      t(
        "ค่าทุกโหนดไม่ซ้ำกัน · ช่วงค่าต้องมีตัวเลขต่างกันอย่างน้อยเท่าจำนวนโหนด",
        "Values are unique · the range needs at least as many distinct values as nodes.",
      ),
    ),
    applyButton,
    randomizeButton,
  );

  function applySettings() {
    const count = countField.input.valueAsNumber;
    const min = minField.input.valueAsNumber;
    const max = maxField.input.valueAsNumber;
    const depth = depthField.input.valueAsNumber;
    let valid = true;
    const invalidate = (field, message) => {
      field.input.setCustomValidity(message);
      valid = false;
    };
    if (!Number.isInteger(count) || count < 5 || count > 10) {
      invalidate(countField, t("ใส่จำนวนเต็ม 5 ถึง 10", "Enter a whole number from 5 to 10."));
    }
    if (!Number.isInteger(min) || min < 0 || min > 99) {
      invalidate(minField, t("ใส่จำนวนเต็ม 0 ถึง 99", "Enter a whole number from 0 to 99."));
    }
    if (!Number.isInteger(max) || max < 0 || max > 99) {
      invalidate(maxField, t("ใส่จำนวนเต็ม 0 ถึง 99", "Enter a whole number from 0 to 99."));
    }
    if (!Number.isInteger(depth) || depth < 3 || depth > 5) {
      invalidate(depthField, t("ใส่จำนวนเต็ม 3 ถึง 5", "Enter a whole number from 3 to 5."));
    }
    if (valid && max - min + 1 < count) {
      invalidate(maxField, t(`ช่วงค่าต้องมีตัวเลขต่างกันอย่างน้อย ${count} ค่า`, `The range needs at least ${count} distinct values.`));
    }
    const reportsValid = settingsFields.every((field) => field.input.reportValidity());
    if (!valid || !reportsValid) return;
    nodeCount = count;
    minValue = min;
    maxValue = max;
    maxDepth = depth;
    newTree();
  }

  function randomizeParameters() {
    nodeCount = randomInteger(5, 10);
    maxDepth = randomInteger(3, 5);
    minValue = randomInteger(0, 40);
    maxValue = Math.min(99, minValue + nodeCount + randomInteger(4, 30));
    if (maxValue - minValue + 1 < nodeCount) maxValue = Math.min(99, minValue + nodeCount + 4);
    countField.input.value = String(nodeCount);
    minField.input.value = String(minValue);
    maxField.input.value = String(maxValue);
    depthField.input.value = String(maxDepth);
    settingsFields.forEach((field) => field.input.setCustomValidity(""));
    newTree();
  }

  function legendItem(className, text) {
    const item = element("span", "lca-legend-item");
    item.append(element("i", `lca-dot ${className}`), element("span", "", text));
    return item;
  }

  function shuffled(values) {
    const copy = values.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapWith = randomInteger(0, index);
      [copy[index], copy[swapWith]] = [copy[swapWith], copy[index]];
    }
    return copy;
  }

  function buildBst(values) {
    const root = { value: values[0], left: null, right: null };
    for (let index = 1; index < values.length; index += 1) {
      let node = root;
      while (true) {
        if (values[index] < node.value) {
          if (!node.left) {
            node.left = { value: values[index], left: null, right: null };
            break;
          }
          node = node.left;
        } else if (!node.right) {
          node.right = { value: values[index], left: null, right: null };
          break;
        } else {
          node = node.right;
        }
      }
    }
    return root;
  }

  function collectLayout(node) {
    const result = [];
    let column = 0;
    let maxDepth = 0;
    let nextId = 1;
    (function walk(current, depth, parent) {
      if (!current) return;
      walk(current.left, depth + 1, current);
      result.push({ id: nextId++, node: current, depth, column: column++, parent });
      maxDepth = Math.max(maxDepth, depth);
      walk(current.right, depth + 1, current);
    })(node, 0, null);
    return { entries: result, maxDepth, columns: result.length };
  }

  function pathTo(node, target) {
    const path = [];
    while (node) {
      path.push(node);
      if (node.value === target) return path;
      node = target < node.value ? node.left : node.right;
    }
    return path;
  }

  function buildSteps(root, p, q) {
    const steps = [];
    let current = root;
    const path = [];

    steps.push({
      kind: "intro",
      currentNode: null,
      rootNode: root,
      path: [],
      title: t("เริ่มจากราก", "Start at the root"),
      body: t(
        `มีโหนดเป้าหมายสองตัว คือ p = ${p} และ q = ${q} ทั้งสองอยู่ในต้นไม้ เริ่มจากรากแล้วเทียบค่าทุกครั้ง: ถ้าค่าทั้งสองเล็กกว่าค่าปัจจุบัน ให้ไปทางซ้าย ถ้าทั้งสองใหญ่กว่า ให้ไปทางขวา ถ้าไม่เป็นเช่นนั้น แปลว่ามันอยู่คนละฝั่ง และโหนดปัจจุบันคือคำตอบ`,
        `There are two target nodes, p = ${p} and q = ${q}, both in this tree. Start at the root and compare at every step: if both are smaller than the current node, go left; if both are larger, go right; otherwise they split across different sides, and the current node is the answer.`,
      ),
      math: `root = ${root.value} · p = ${p} · q = ${q}`,
    });

    while (current) {
      path.push(current);
      const atP = current.value === p;
      const atQ = current.value === q;
      let kind;
      let action;
      let title;
      let body;
      let math;

      if (atP || atQ) {
        kind = "answer";
        action = "answer";
        title = t("พบอีกตัวหนึ่งอยู่ใต้โหนดนี้", "One target is this node");
        body = t(
          `ปัจจุบันคือ ${current.value} ซึ่งเป็น ${atP ? "p" : "q"} และอีกตัวหนึ่งอยู่ในต้นไม้ย่อยของมัน ดังนั้นโหนดนี้เป็นบรรพบุรุษของอีกตัวหนึ่ง และโหนดล่างลงของมันไม่สามารถเป็นบรรพบุรุษของมันเองได้ จึงเป็น LCA ที่ลึกที่สุด`,
          `The current node ${current.value} is ${atP ? "p" : "q"}, and the other target is inside its subtree. It is therefore an ancestor of the other target, and no descendant of it can be an ancestor of itself, making it the lowest common ancestor.`,
        );
        math = `${current.value} เป็น ${atP ? "p" : "q"} และอีกตัวอยู่ใน subtree → LCA = ${current.value}`;
      } else if (p < current.value && q < current.value) {
        kind = "move";
        action = "left";
        title = t("ทั้งสองอยู่ทางซ้าย", "Both go left");
        body = t(
          `p = ${p} < ${current.value} และ q = ${q} < ${current.value} ดังนั้นทั้งสองต้องอยู่ในต้นไม้ย่อยทางซ้าย จึงไปต่อที่ลูกซ้าย`,
          `p = ${p} < ${current.value} and q = ${q} < ${current.value}, so both targets are in the left subtree. Move to the left child.`,
        );
        math = `${p} < ${current.value} และ ${q} < ${current.value} → ไปทางซ้าย`;
      } else if (p > current.value && q > current.value) {
        kind = "move";
        action = "right";
        title = t("ทั้งสองอยู่ทางขวา", "Both go right");
        body = t(
          `p = ${p} > ${current.value} และ q = ${q} > ${current.value} ดังนั้นทั้งสองต้องอยู่ในต้นไม้ย่อยทางขวา จึงไปต่อที่ลูกขวา`,
          `p = ${p} > ${current.value} and q = ${q} > ${current.value}, so both targets are in the right subtree. Move to the right child.`,
        );
        math = `${p} > ${current.value} และ ${q} > ${current.value} → ไปทางขวา`;
      } else {
        kind = "answer";
        action = "answer";
        title = t("พบจุดที่แยกฝั่ง", "The targets split");
        const pSide = p < current.value ? "ซ้าย" : "ขวา";
        const qSide = q < current.value ? "ซ้าย" : "ขวา";
        const pSideEn = p < current.value ? "left" : "right";
        const qSideEn = q < current.value ? "left" : "right";
        const lostByLeft = q < current.value ? "q" : "p";
        const lostByRight = q < current.value ? "p" : "q";
        body = t(
          `ปัจจุบันคือ ${current.value} โดย p = ${p} อยู่ทาง${pSide}และ q = ${q} อยู่ทาง${qSide} ถ้าลงไปซ้าย ${lostByLeft} จะหายไป ถ้าลงไปขวา ${lostByRight} จะหายไป ดังนั้นไม่มีโหนดล่างลงของ ${current.value} ที่เป็นบรรพบุรุษของทั้งสองได้ ${current.value} จึงเป็น LCA`,
          `The current node is ${current.value}, with p = ${p} to the ${pSideEn} and q = ${q} to the ${qSideEn}. Going left would lose ${lostByLeft} and going right would lose ${lostByRight}, so no descendant of ${current.value} can be an ancestor of both. ${current.value} is the LCA.`,
        );
        math = `p และ q อยู่คนละฝั่งของ ${current.value} → LCA = ${current.value}`;
      }

      steps.push({ kind, action, currentNode: current, path: [...path], title, body, math, lca: kind === "answer" ? current.value : null });
      if (action === "answer") break;
      current = action === "left" ? current.left : current.right;
    }

    const lca = steps[steps.length - 1].currentNode;
    steps.push({
      kind: "verify",
      currentNode: lca,
      path: [...path],
      lca: lca.value,
      title: t("สรุป: เส้นทางจาก LCA ไปทั้งสองตัว", "Summary: paths from the LCA"),
      body: t(
        `จาก LCA ${lca.value} ไป p คือ ${pathTo(root, p).map((node) => node.value).join(" → ")} และไป q คือ ${pathTo(root, q).map((node) => node.value).join(" → ")} ทุกโหนดที่อยู่ล่างลงของ ${lca.value} จะอยู่ฝ่ายเดียวของ p หรือ q เท่านั้น จึงไม่มีโหนดล่างลงใดเป็นบรรพบุรุษร่วมได้อีก`,
        `From the LCA ${lca.value}, the path to p is ${pathTo(root, p).map((node) => node.value).join(" → ")} and the path to q is ${pathTo(root, q).map((node) => node.value).join(" → ")}. Every descendant of ${lca.value} lies on one side of p or q, so no lower node can be a common ancestor.`,
      ),
      math: `LCA = ${lca.value} · p = ${p} · q = ${q}`,
      pathToP: pathTo(root, p),
      pathToQ: pathTo(root, q),
    });

    return steps;
  }

  function poolValues() {
    return Array.from({ length: maxValue - minValue + 1 }, (_, index) => minValue + index);
  }

  function buildBalanced(sortedValues) {
    if (!sortedValues.length) return null;
    const mid = Math.floor(sortedValues.length / 2);
    return {
      value: sortedValues[mid],
      left: buildBalanced(sortedValues.slice(0, mid)),
      right: buildBalanced(sortedValues.slice(mid + 1)),
    };
  }

  function pickExample(root, relaxed = false) {
    const { entries } = collectLayout(root);
    const pairs = [];
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        pairs.push(
          randomInteger(0, 1) === 0
            ? [entries[i].node, entries[j].node]
            : [entries[j].node, entries[i].node],
        );
      }
    }

    const splits = [];
    const ancestors = [];
    for (const [a, b] of shuffled(pairs)) {
      const candidateSteps = buildSteps(root, a.value, b.value);
      const moves = candidateSteps.filter((step) => step.kind === "move").length;
      if (!relaxed && moves > 4) continue;
      const answer = candidateSteps.find((step) => step.kind === "answer");
      const item = { a, b, steps: candidateSteps };
      const isAncestor = answer.currentNode.value === a.value || answer.currentNode.value === b.value;
      if (isAncestor) {
        if (relaxed || (moves >= 2 && moves <= 4)) ancestors.push(item);
      } else if (relaxed || (moves >= 1 && moves <= 4)) {
        splits.push(item);
      }
    }

    const candidatePool = splits.length && randomInteger(0, 99) < 90 ? splits : ancestors;
    if (!candidatePool.length) return null;
    const chosen = candidatePool[randomInteger(0, candidatePool.length - 1)];
    return { pValue: chosen.a.value, qValue: chosen.b.value, steps: chosen.steps };
  }

  function createInstance() {
    for (let attempt = 0; attempt < 300; attempt += 1) {
      const values = shuffled(poolValues()).slice(0, nodeCount);
      const root = buildBst(values);
      const { entries } = collectLayout(root);
      if (Math.max(...entries.map((entry) => entry.depth)) > maxDepth) continue;
      const chosen = pickExample(root);
      if (chosen) return { root, ...chosen };
    }

    const values = poolValues().slice(0, nodeCount).sort((a, b) => a - b);
    const fallbackRoot = buildBalanced(values);
    const chosen = pickExample(fallbackRoot, true);
    if (chosen) return { root: fallbackRoot, ...chosen };
    return {
      root: fallbackRoot,
      pValue: values[0],
      qValue: values[values.length - 1],
      steps: buildSteps(fallbackRoot, values[0], values[values.length - 1]),
    };
  }

  function shortTitle(step) {
    if (step.kind === "intro") return t("เริ่มจากราก", "Start at root");
    if (step.kind === "verify") return t("สรุป", "Summary");
    if (step.kind === "answer") return t("พบ LCA", "Found LCA");
    return step.action === "left" ? t("ไปซ้าย", "Go left") : t("ไปขวา", "Go right");
  }

  function buildStepList() {
    stepList.replaceChildren();
    steps.forEach((step, index) => {
      const button = actionButton(
        `${index + 1} · ${shortTitle(step)}`,
        () => {
          stopAuto();
          stepIndex = index;
          paint();
          if (index === steps.length - 1) finish();
          else setStatus(shell, t(`อยู่ที่ขั้น ${index + 1}`, `At step ${index + 1}.`), "");
        },
        "button-outline lca-step-jump",
      );
      stepList.append(button);
    });
  }

  function renderTree() {
    const layout = collectLayout(rootNode);
    entries = layout.entries;
    lastRenderedWidth = tree.clientWidth;
    const available = Math.max(220, tree.clientWidth - 28);
    const gap = 8;
    const nodeSize = Math.max(26, Math.min(54, (available - (layout.columns - 1) * gap) / layout.columns));
    tree.style.setProperty("--node-size", `${nodeSize}px`);
    tree.style.setProperty("--tree-columns", String(layout.columns));

    const rowsByDepth = Array.from({ length: layout.maxDepth + 1 }, () => new Map());
    for (const entry of entries) rowsByDepth[entry.depth].set(entry.column, entry);

    const rows = [];
    for (let depth = 0; depth <= layout.maxDepth; depth += 1) {
      const row = element("div", "tree-level lca-row");
      for (let column = 0; column < layout.columns; column += 1) {
        const entry = rowsByDepth[depth].get(column);
        if (!entry) {
          row.append(element("span", "tree-node tree-placeholder", "·"));
          continue;
        }
        const node = element("span", "tree-node lca-node", String(entry.node.value));
        node.dataset.treeNode = String(entry.id);
        entry.element = node;
        row.append(node);
      }
      rows.push(row);
    }
    tree.replaceChildren(...rows);
    drawConnections();
  }

  function drawConnections() {
    let svg = tree.querySelector(".tree-connections");
    if (!svg) {
      svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "tree-connections lca-connections");
      svg.setAttribute("aria-hidden", "true");
      tree.prepend(svg);
    }
    svg.replaceChildren();

    const step = steps[stepIndex];
    const pathNodes = new Set(step.path.map((node) => node));
    const branchNodes = new Set();
    if (step.kind === "verify") {
      const pIndex = step.pathToP.indexOf(step.currentNode);
      const qIndex = step.pathToQ.indexOf(step.currentNode);
      for (const node of step.pathToP.slice(pIndex + 1)) branchNodes.add(node);
      for (const node of step.pathToQ.slice(qIndex + 1)) branchNodes.add(node);
    }

    const bounds = tree.getBoundingClientRect();
    const width = Math.max(tree.scrollWidth, bounds.width);
    const height = Math.max(tree.scrollHeight, bounds.height);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));

    for (const entry of entries) {
      if (!entry.parent) continue;
      const parent = entries.find((candidate) => candidate.node === entry.parent);
      if (!parent) continue;
      const a = parent.element.getBoundingClientRect();
      const b = entry.element.getBoundingClientRect();
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - bounds.left + tree.scrollLeft));
      line.setAttribute("y1", String(a.bottom - bounds.top + tree.scrollTop));
      line.setAttribute("x2", String(b.left + b.width / 2 - bounds.left + tree.scrollLeft));
      line.setAttribute("y2", String(b.top - bounds.top + tree.scrollTop));
      if (pathNodes.has(entry.node)) line.classList.add("is-path");
      if (branchNodes.has(entry.node)) line.classList.add("is-branch");
      svg.append(line);
    }
  }

  function paint() {
    const step = steps[stepIndex];
    stepKicker.textContent =
      step.kind === "verify"
        ? t("สรุป", "Summary")
        : t(`ขั้น ${stepIndex + 1}/${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    stepTitle.textContent = step.title;
    stepBody.textContent = step.body;
    stepMath.textContent = step.math;

    stepList.querySelectorAll(".lca-step-jump").forEach((button, index) => {
      const active = index === stepIndex;
      button.classList.toggle("is-current", active);
      if (active) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });

    for (const entry of entries) {
      const classes = ["tree-node", "lca-node"];
      if (step.path.includes(entry.node)) classes.push("is-visited");
      if ((step.kind === "intro" && entry.node === step.rootNode) || (step.kind === "move" && entry.node === step.currentNode)) {
        classes.push("is-current");
      }
      if ((step.kind === "answer" || step.kind === "verify") && entry.node.value === step.lca) classes.push("is-answer");
      if (entry.node.value === pValue) classes.push("is-p");
      if (entry.node.value === qValue) classes.push("is-q");
      entry.element.className = classes.join(" ");
      entry.element.replaceChildren(String(entry.node.value));
      if (entry.node.value === pValue) entry.element.append(element("span", "lca-badge lca-badge-p", "p"));
      if (entry.node.value === qValue) entry.element.append(element("span", "lca-badge lca-badge-q", "q"));
      if ((step.kind === "answer" || step.kind === "verify") && entry.node.value === step.lca) {
        entry.element.append(element("span", "lca-badge lca-badge-answer", "LCA"));
      }
    }
    drawConnections();
  }

  function finish() {
    setStatus(shell, t("ถึงขั้นสรุปแล้ว", "Reached the summary."), "success");
    showFeedback(shell, "success", t(`LCA คือ ${steps[stepIndex].lca}`, `The LCA is ${steps[stepIndex].lca}.`));
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    if (autoTimer) stopAuto();
    stepIndex += 1;
    paint();
    if (stepIndex === steps.length - 1) finish();
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      return;
    }
    if (stepIndex === steps.length - 1) stepIndex = 0;
    autoButton.textContent = t("หยุดเล่น", "Stop auto");
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        return;
      }
      stepIndex += 1;
      paint();
      if (stepIndex === steps.length - 1) {
        stopAuto();
        finish();
      }
    }, AUTO_DELAY);
  }

  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Play auto");
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    paint();
    setStatus(shell, t("เริ่มใหม่จากราก", "Restart from the root."), "");
  }

  function newTree() {
    stopAuto();
    const instance = createInstance();
    rootNode = instance.root;
    pValue = instance.pValue;
    qValue = instance.qValue;
    steps = instance.steps;
    stepIndex = 0;
    clearFeedback(shell);
    buildStepList();
    renderTree();
    paint();
    setStatus(
      shell,
      t(
        `ตัวอย่างใหม่: ${nodeCount} โหนด · ${steps.length} ขั้น · p = ${pValue} · q = ${qValue}`,
        `New example: ${nodeCount} nodes · ${steps.length} steps · p = ${pValue} · q = ${qValue}`,
      ),
      "",
    );
  }

  newTree();
  requestAnimationFrame(() => {
    renderTree();
    paint();
  });

  let resizeTimer = null;
  const scheduleLayout = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (tree.clientWidth === lastRenderedWidth) return;
      renderTree();
      paint();
    }, 120);
  };
  window.addEventListener("resize", scheduleLayout);
  if ("ResizeObserver" in window) new ResizeObserver(scheduleLayout).observe(tree);
}
