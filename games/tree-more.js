import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, settingsPanel, showFeedback, sidePanel, t } from "./shared.js";
import {
  MAX_CHILDREN,
  MAX_NODE_COUNT,
  MIN_CHILDREN,
  MIN_NODE_COUNT,
  buildNaryLevelOrderSteps,
  generateNaryTree,
} from "./nary-tree-level-order-core.js";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===429)return mountNary(root);return mountDelete(root);}
function mountNary(root){
  const shell=createGameShell(root,{
    title:t("เดิน N-ary tree ทีละชั้น","N-ary Tree Level Order Traversal"),
    description:t(
      "ดูคิว BFS ทีละโหนด: หยิบจากหน้าคิว เก็บค่าในระดับปัจจุบัน แล้วนำลูกทุกตัวต่อท้ายคิว",
      "Follow BFS one node at a time: dequeue it, add its value to the current level, then enqueue all of its children.",
    ),
  });
  let nodeCount=9;
  let maxChildren=3;
  let nodes=[];
  let steps=[];
  let stepIndex=0;
  let autoTimer=null;

  const tree=element("div","tree-view nary-bfs-tree");
  tree.setAttribute("role","tree");
  tree.setAttribute("aria-label",t("ต้นไม้ N-ary","N-ary tree"));
  const stepCard=element("section","nary-step-card");
  const progress=element("p","nary-step-progress");
  const stepTitle=element("h3","nary-step-title");
  const stepBody=element("p","nary-step-description");
  const stepStats=element("div","nary-step-stats");
  stepCard.append(progress,stepTitle,stepBody,stepStats);

  const panels=element("div","nary-bfs-panels");
  const queuePanel=element("section","nary-bfs-panel");
  const queueTitle=element("h3","",t("คิว FIFO","FIFO queue"));
  const queueHint=element("p","nary-panel-hint",t("หน้าคิวอยู่ทางซ้าย · ลูกใหม่เข้าท้ายคิว","Queue front is on the left · new children join at the back."));
  const queueView=element("div","nary-queue");
  queueView.setAttribute("aria-live","polite");
  queuePanel.append(queueTitle,queueHint,queueView);
  const levelPanel=element("section","nary-bfs-panel");
  const currentLevelTitle=element("h3","",t("ระดับที่กำลังอ่าน","Current level"));
  const currentLevel=element("div","nary-level-values");
  levelPanel.append(currentLevelTitle,currentLevel);
  panels.append(queuePanel,levelPanel);

  const answerPanel=element("section","nary-answer-panel");
  const answerTitle=element("h3","",t("ผลลัพธ์ level order","Level-order result"));
  const answers=element("div","nary-level-results");
  answerPanel.append(answerTitle,answers);
  shell.board.append(tree,stepCard,panels,answerPanel);

  const previousButton=actionButton(t("ย้อนหนึ่งขั้น","Previous step"),previousStep,"button-outline");
  const nextButton=actionButton(t("ประมวลผลโหนดถัดไป","Process next node"),nextStep,"button-primary");
  const autoButton=actionButton(t("เล่นอัตโนมัติ","Auto play"),toggleAuto,"button-outline");
  const restartButton=actionButton(t("เริ่มใหม่","Restart"),restart,"button-outline");
  const randomButton=actionButton(t("สุ่มพารามิเตอร์","Randomize parameters"),randomizeParameters,"button-secondary");
  shell.actions.append(previousButton,nextButton,autoButton,restartButton,randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด","Approach"),
    t("คิวทำให้ครบทีละระดับ","The queue completes one level at a time"),
    t(
      "ก่อนเริ่มระดับใหม่ บันทึกจำนวนโหนดที่อยู่ในคิวไว้ เมื่อประมวลผลครบจำนวนนั้น ค่าที่เก็บได้คือหนึ่งแถวของคำตอบ ลูกที่พบจะรออยู่ในคิวสำหรับระดับถัดไป",
      "At the start of each level, count the nodes already in the queue. Once those nodes are processed, their values form one answer row; their children wait in the queue for the next level.",
    ),
  );

  const settings=settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม","Randomization"),
    t("ขนาดและจำนวนกิ่งของต้นไม้","Tree size and branching"),
  );
  const nodeCountField=labelledInput(
    t(`จำนวนโหนด (${MIN_NODE_COUNT}–${MAX_NODE_COUNT})`,`Node count (${MIN_NODE_COUNT}–${MAX_NODE_COUNT})`),
    {type:"number",value:nodeCount,min:MIN_NODE_COUNT,max:MAX_NODE_COUNT,step:1},
  );
  const maxChildrenField=labelledInput(
    t(`จำนวนลูกสูงสุดต่อโหนด (${MIN_CHILDREN}–${MAX_CHILDREN})`,`Maximum children per node (${MIN_CHILDREN}–${MAX_CHILDREN})`),
    {type:"number",value:maxChildren,min:MIN_CHILDREN,max:MAX_CHILDREN,step:1},
  );
  const settingsHint=element(
    "p",
    "module-side-description setting-range",
    t("ปรับจำนวนโหนดและจำนวนกิ่ง แล้วสร้างต้นไม้แบบสุ่มใหม่ได้","Set the node count and maximum branching, then generate a random tree."),
  );
  const applySettingsButton=actionButton(t("ใช้ค่าและสร้างต้นไม้","Apply and build tree"),applySettings,"button-outline");
  settings.append(nodeCountField.label,maxChildrenField.label,settingsHint,applySettingsButton);
  nodeCountField.input.addEventListener("input",()=>nodeCountField.input.setCustomValidity(""));
  maxChildrenField.input.addEventListener("input",()=>maxChildrenField.input.setCustomValidity(""));

  buildRandomTree();
  window.addEventListener("resize",render);
  render();

  function nodeMap(){return new Map(nodes.map(node=>[node.id,node]));}

  function setRangeValidity(field,value,min,max,label){
    const valid=Number.isInteger(value)&&value>=min&&value<=max;
    field.input.setCustomValidity(
      valid?"":t(`ใส่${label}เป็นจำนวนเต็ม ${min}–${max}`,`Enter ${label} as a whole number from ${min} to ${max}.`),
    );
    return valid;
  }

  function applySettings(){
    const nextNodeCount=nodeCountField.input.valueAsNumber;
    const nextMaxChildren=maxChildrenField.input.valueAsNumber;
    const validNodeCount=setRangeValidity(nodeCountField,nextNodeCount,MIN_NODE_COUNT,MAX_NODE_COUNT,t("จำนวนโหนด","node count"));
    const validMaxChildren=setRangeValidity(maxChildrenField,nextMaxChildren,MIN_CHILDREN,MAX_CHILDREN,t("จำนวนลูกสูงสุด","maximum children"));
    if(!validNodeCount||!validMaxChildren){
      nodeCountField.input.reportValidity();
      maxChildrenField.input.reportValidity();
      return;
    }
    nodeCount=nextNodeCount;
    maxChildren=nextMaxChildren;
    buildRandomTree();
    restart();
  }

  function buildRandomTree(){
    nodes=generateNaryTree({nodeCount,maxChildren});
    steps=buildNaryLevelOrderSteps(nodes);
  }

  function randomizeParameters(){
    nodeCount=randomInteger(MIN_NODE_COUNT,MAX_NODE_COUNT);
    maxChildren=randomInteger(MIN_CHILDREN,MAX_CHILDREN);
    nodeCountField.input.value=String(nodeCount);
    maxChildrenField.input.value=String(maxChildren);
    buildRandomTree();
    restart();
  }

  function layoutPositions(byId){
    const positions=new Map();
    let leafIndex=0;
    function assign(node){
      if(node.children.length===0){
        const index=leafIndex++;
        positions.set(node.id,[index,index]);
        return [index,index];
      }
      let first=null;
      let last=null;
      for(const childId of node.children){
        const [start,end]=assign(byId.get(childId));
        if(first===null)first=start;
        last=end;
      }
      positions.set(node.id,[first,last]);
      return [first,last];
    }
    assign(byId.get(1));
    return {positions,columnCount:Math.max(1,leafIndex)};
  }

  function stepCopy(step){
    if(step.kind==="intro"){
      const root=nodes.find(node=>node.parentId===null);
      return [
        t("เริ่ม BFS ที่ราก","Start BFS at the root"),
        t(`ใส่ราก ${root.value} ลงคิวก่อน แล้วประมวลผลจากหน้าคิว`,`Enqueue root ${root.value}, then process from the front of the queue.`),
      ];
    }
    if(step.kind==="done"){
      return [
        t("ประมวลผลครบทุกโหนด","All nodes processed"),
        t(`คิวว่างแล้ว ผลลัพธ์มี ${step.levels.length} ระดับ`,`The queue is empty. The result contains ${step.levels.length} levels.`),
      ];
    }
    const children=step.enqueued.map(child=>child.value);
    const actionTh=`หยิบ ${step.node.value} ออกจากหน้าคิว${children.length?` แล้วต่อท้ายด้วยลูก ${children.join(", ")}`:" ไม่มีลูกให้เพิ่ม"}`;
    const actionEn=`Dequeue ${step.node.value}${children.length?` and enqueue children ${children.join(", ")}`:"; it has no children to enqueue"}.`;
    if(step.completedLevel){
      return [
        t(`จบระดับ ${step.level+1}`,`Level ${step.level+1} complete`),
        t(`${actionTh} · ได้ผลของระดับนี้ [${step.completedLevel.join(", ")}]`,`${actionEn} This level is [${step.completedLevel.join(", ")}].`),
      ];
    }
    return [
      t(`ประมวลผลโหนด ${step.node.value}`,`Process node ${step.node.value}`),
      t(`${actionTh} · เก็บระดับนี้ [${step.currentLevel.join(", ")}]`,`${actionEn} Current level values: [${step.currentLevel.join(", ")}].`),
    ];
  }

  function stat(label,value){
    const item=element("div","nary-stat");
    item.append(element("span","nary-stat-label",label),element("strong","",String(value)));
    return item;
  }

  function render(){
    const step=steps[stepIndex];
    const byId=nodeMap();
    const levelNodes=Array.from({length:Math.max(...nodes.map(node=>node.level))+1},()=>[]);
    for(const node of nodes)levelNodes[node.level].push(node);
    const {positions,columnCount}=layoutPositions(byId);
    const processedIds=new Set(
      steps.slice(1,stepIndex+1).filter(item=>item.kind==="visit").map(item=>item.node.id),
    );
    const currentId=step.node?.id;
    const queueSet=new Set(step.queue);
    const frontId=step.queue[0];
    const nodeSize=Math.max(18,Math.min(48,(tree.clientWidth-16)/columnCount));
    tree.style.setProperty("--tree-columns",String(columnCount));
    tree.style.setProperty("--node-size",`${nodeSize}px`);
    tree.replaceChildren(...levelNodes.map((level,index)=>{
      const row=element("div","tree-level tree-nary-row");
      row.setAttribute("role","group");
      row.setAttribute("aria-label",t(`ระดับ ${index+1}`,`Level ${index+1}`));
      for(const node of level){
        const classes=["tree-node"];
        if(processedIds.has(node.id))classes.push("is-processed");
        if(queueSet.has(node.id))classes.push("is-queued");
        if(node.id===frontId)classes.push("is-next");
        if(node.id===currentId)classes.push("is-current");
        const item=element("span",classes.join(" "),String(node.value));
        item.dataset.treeNode=String(node.id);
        item.setAttribute("role","treeitem");
        item.setAttribute("aria-level",String(node.level+1));
        item.setAttribute("aria-label",t(`ระดับ ${node.level+1} โหนด ${node.value}`,`Level ${node.level+1}, node ${node.value}`));
        const [start,end]=positions.get(node.id);
        item.style.gridColumn=`${start+1} / span ${end-start+1}`;
        item.style.fontSize=`${Math.max(9,Math.min(16,nodeSize*0.34))}px`;
        if(node.parentId!==null)item.dataset.parent=String(node.parentId);
        row.append(item);
      }
      return row;
    }));

    progress.textContent=t(`ขั้นที่ ${stepIndex+1} จาก ${steps.length}`,`Step ${stepIndex+1} of ${steps.length}`);
    const [title,description]=stepCopy(step);
    stepTitle.textContent=title;
    stepBody.textContent=description;
    stepStats.replaceChildren(
      stat(t("ประมวลผลแล้ว","Processed"),step.processedCount),
      stat(t("คิวรอ","In queue"),step.queue.length),
      stat(
        step.kind==="done"?t("ระดับทั้งหมด","Levels total"):t("ระดับปัจจุบัน","Current level"),
        step.kind==="done"?step.level:step.level+1,
      ),
    );
    queueView.replaceChildren();
    if(step.queue.length===0){
      queueView.append(element("span","nary-queue-empty",t("คิวว่าง","Queue empty")));
    }else{
      step.queue.forEach((id,index)=>{
        const queued=byId.get(id);
        queueView.append(element(
          "span",
          `nary-queue-chip${index===0?" is-front":""}`,
          `${index===0?"← ":""}${queued.value}`,
        ));
      });
    }
    currentLevelTitle.textContent=step.kind==="done"
      ?t("ระดับสุดท้ายที่อ่านเสร็จ","Last completed level")
      :step.completedLevel
        ?t(`ระดับ ${step.level+1} ที่เพิ่งเสร็จ`,`Level ${step.level+1} just completed`)
        :t(`ค่าที่อ่านในระดับ ${step.level+1}`,`Values read at level ${step.level+1}`);
    const currentValues=step.kind==="done"
      ?step.levels.at(-1)??[]
      :step.completedLevel??step.currentLevel;
    currentLevel.replaceChildren(
      ...(currentValues.length
        ?currentValues.map(value=>element("span","nary-level-chip",String(value)))
        :[element("span","nary-level-empty",t("ยังไม่มีค่า","No values yet"))]),
    );
    answers.replaceChildren(...step.levels.map((values,index)=>{
      const row=element("div","nary-result-row");
      row.append(element("span","nary-result-level",t(`ระดับ ${index+1}`,`Level ${index+1}`)));
      row.append(element("span","nary-result-values",`[${values.join(", ")}]`));
      return row;
    }));
    answerPanel.hidden=step.levels.length===0;

    previousButton.disabled=stepIndex===0;
    nextButton.disabled=step.kind==="done";
    autoButton.disabled=step.kind==="done";
    autoButton.textContent=autoTimer===null?t("เล่นอัตโนมัติ","Auto play"):t("หยุดเล่นอัตโนมัติ","Stop autoplay");
    if(step.kind==="done"){
      setStatus(shell,t("เดินครบทุกระดับแล้ว!","All levels traversed!"),"success");
      showFeedback(shell,"success",step.levels.map(values=>`[${values.join(", ")}]`).join(" · "));
    }else{
      clearFeedback(shell);
      setStatus(shell,t(
        step.kind==="intro"?"พร้อมเริ่มจากราก":`อ่านแล้ว ${step.processedCount}/${nodes.length} โหนด`,
        step.kind==="intro"?"Ready to start at the root":`Processed ${step.processedCount}/${nodes.length} nodes`,
      ));
    }
  }

  function stopAuto(){
    if(autoTimer!==null){
      clearInterval(autoTimer);
      autoTimer=null;
    }
  }

  function previousStep(){
    stopAuto();
    stepIndex=Math.max(0,stepIndex-1);
    render();
  }

  function nextStep(){
    stopAuto();
    stepIndex=Math.min(steps.length-1,stepIndex+1);
    render();
  }

  function toggleAuto(){
    if(autoTimer!==null){
      stopAuto();
      render();
      return;
    }
    autoTimer=setInterval(()=>{
      if(stepIndex>=steps.length-1){
        stopAuto();
        render();
        return;
      }
      stepIndex+=1;
      if(stepIndex===steps.length-1)stopAuto();
      render();
    },850);
    render();
  }

  function restart(){
    stopAuto();
    stepIndex=0;
    clearFeedback(shell);
    render();
  }
}
function mountDelete(root){
  const shell=createGameShell(root,{title:t("ลบโหนดใน BST","Delete Node in a BST"),description:t("ลบค่า 3 แล้วรักษาคุณสมบัติการค้นหาของต้นไม้","Delete value 3 while preserving the binary search tree property.")});let deleted=false;const tree=element("div","tree-view");shell.board.append(tree);shell.actions.append(actionButton(t("ลบโหนด 3","Delete node 3"),remove,"button-primary"),actionButton(t("เริ่มใหม่","Restart"),reset,"button-secondary"));sidePanel(shell.sidebar,t("ลบแล้วจัดต้นไม้","Delete and preserve order"),t("แทนด้วย inorder successor","Replace with the inorder successor"),t("โหนด 3 มีลูกสองตัว จึงแทนด้วยค่า 4 แล้วนำโหนด 4 เดิมออก","Node 3 has two children, so replace it with 4 and remove the original 4 node."));
  function render(){const rows=deleted?[[5],[4,7],[2,"·",6,8]]:[[5],[3,7],[2,4,6,8]];tree.replaceChildren(...rows.map(row=>{const line=element("div","tree-level");row.forEach(v=>line.append(element("span",`tree-node${v==="·"?" tree-placeholder":""}${deleted&&v===4?" is-selected":""}`,String(v))));return line;}));}
  function remove(){if(!deleted){deleted=true;setStatus(shell,t("ลบโหนดแล้ว ลำดับ BST ยังเรียงอยู่","Node removed; BST order is preserved."),"success");showFeedback(shell,"success",t("ค่า 3 ถูกแทนด้วย inorder successor คือ 4","Value 3 was replaced by its inorder successor, 4."));}else setStatus(shell,t("โหนดนี้ถูกลบไปแล้ว","This node is already deleted."));render();}
  function reset(){deleted=false;render();}render();
}
