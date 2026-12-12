import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, showFeedback, sidePanel, settingsPanel, t } from "./shared.js";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===116)return mountNext(root);if(problem===199)return mountRightView(root);if(problem===226)return mountInvert(root);if(problem===230)return mountKth(root);if(problem===235)return mountLca(root);if(problem===173)return mountIterator(root);return mountPaths(root);}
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
function mountInvert(root){
  const shell=createGameShell(root,{title:t("กลับด้านต้นไม้","Invert Binary Tree"),description:t("สลับลูกซ้ายและขวาของทุกโหนด","Swap the left and right child of every node.")});let inverted=false;const tree=element("div","tree-view");shell.board.append(tree);shell.actions.append(actionButton(t("กลับด้านต้นไม้","Invert tree"),invert,"button-primary"),actionButton(t("เริ่มต้นใหม่","Reset"),()=>{inverted=false;render();},"button-secondary"));sidePanel(shell.sidebar,t("การสลับลูก","Swap children"),t("ทำซ้ำทุกระดับ","Repeat at every level"),t("โหนดทุกตัวแลกตำแหน่งลูกซ้ายและลูกขวาพร้อมกัน","Every node swaps its left and right children."));
  function render(){const rows=inverted?[[1],[3,2],[7,6,5,4]]:[[1],[2,3],[4,5,6,7]];tree.replaceChildren(...rows.map(row=>{const line=element("div","tree-level");row.forEach(v=>line.append(element("span","tree-node",String(v))));return line;}));}
  function invert(){inverted=!inverted;render();setStatus(shell,inverted?t("กลับด้านแล้ว","Tree inverted."):t("กลับสู่ต้นไม้เดิม","Restored original tree."),"success");showFeedback(shell,"success",t("สลับลูกของทุกโหนด","Every node's children were swapped."));}
  render();
}
function mountKth(root){
  const shell=createGameShell(root,{title:t("ค่าอันดับ k ใน BST","Kth Smallest Element in a BST"),description:t("เลือกค่าลำดับ k จากน้อยไปมากในต้นไม้ค้นหา","Select the kth smallest value in the binary search tree.")});const values=[1,2,3,4,5,6,7];const k=randomInteger(2,6);const target=values[k-1];const tree=element("div","tree-view");const prompt=element("p","target-label",t(`หาอันดับที่ ${k}`,`Find rank ${k}`));shell.board.append(prompt,tree);sidePanel(shell.sidebar,t("Inorder ของ BST","BST inorder"),t("ซ้าย-ราก-ขวาได้ค่าจากน้อยไปมาก","Left-root-right gives ascending values"),t("เดินต้นไม้ตาม inorder แล้วนับโหนดที่ k","Traverse inorder and count to node k."));
  function render(){const rows=[[4],[2,6],[1,3,5,7]];tree.replaceChildren(...rows.map(row=>{const line=element("div","tree-level");row.forEach(v=>line.append(actionButton(String(v),()=>choose(v),"tree-node")));return line;}));}
  function choose(v){if(v===target){setStatus(shell,t("เลือกถูกต้อง!","Correct choice!"),"success");showFeedback(shell,"success",t(`อันดับ ${k} คือ ${v}`,`Rank ${k} is ${v}.`));}else setStatus(shell,t(`${v} ไม่ใช่ค่าอันดับ ${k}`,`${v} is not rank ${k}.`),"error");}
  render();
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
function mountLca(root){
  const shell=createGameShell(root,{title:t("บรรพบุรุษร่วมใกล้สุดใน BST","Lowest Common Ancestor of a Binary Search Tree"),description:t("เลือกโหนดที่เป็นบรรพบุรุษร่วมที่อยู่ลึกที่สุดของโหนดสองตัว","Choose the deepest node that is an ancestor of both selected nodes.")});const values=[1,2,3,4,5,6,7];const p=randomInteger(1,3),q=randomInteger(5,7);const answer=p<4&&q>4?4:p>4&&q<4?4:Math.min(p,q)<=4&&Math.max(p,q)>=4?4:p<4?2:6;let selected=null;const tree=element("div","tree-view");const prompt=element("p","target-label",t(`หา LCA ของ ${p} และ ${q}`,`Find the LCA of ${p} and ${q}`));shell.board.append(prompt,tree);shell.actions.append(actionButton(t("ตรวจโหนด","Check node"),check,"button-primary"));sidePanel(shell.sidebar,t("ใช้คุณสมบัติ BST","Use the BST property"),t("ไปซ้ายหรือขวาตามค่า","Go left or right by value"),t("เมื่อค่าเป้าหมายอยู่คนละฝั่ง โหนดปัจจุบันคือบรรพบุรุษร่วม","When the target values split across sides, the current node is their common ancestor."));
  function render(){tree.replaceChildren(...[[4],[2,6],[1,3,5,7]].map(row=>{const line=element("div","tree-level");row.forEach(v=>line.append(actionButton(String(v),()=>{selected=v;render();},`tree-node${selected===v?" is-selected":""}`)));return line;}));}
  function check(){if(selected===answer){setStatus(shell,t("พบ LCA ถูกต้อง!","Correct LCA!"),"success");showFeedback(shell,"success",t(`บรรพบุรุษร่วมคือ ${answer}`,`The lowest common ancestor is ${answer}.`));}else setStatus(shell,t(`โหนด ${selected??"?"} ไม่ใช่คำตอบ`,`${selected??"?"} is not the answer.`),"error");}
  render();
}
