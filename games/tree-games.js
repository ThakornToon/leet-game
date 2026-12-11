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
function mountRightView(root){
  const shell=createGameShell(root,{title:t("มุมมองจากด้านขวา","Binary Tree Right Side View"),description:t("เลือกโหนดที่มองเห็นได้จากด้านขวาของต้นไม้ในแต่ละระดับ","Select the node visible from the right side at each level.")});const rows=[[1],[2,3],[4,5,6,7]],expected=[1,3,7];let level=0;const selected=new Set,tree=element("div","tree-view");shell.board.append(tree);shell.actions.append(actionButton(t("เริ่มใหม่","Restart"),()=>{level=0;selected.clear();render();},"button-secondary"));sidePanel(shell.sidebar,t("มองจากด้านขวา","View from the right"),t("เลือกโหนดขวาสุด","Choose the rightmost node"),t("เลือกหนึ่งโหนดในแต่ละระดับ โดยเริ่มจากราก","Select one node per level, starting at the root."));
  function render(){tree.replaceChildren(...rows.map((row,r)=>{const line=element("div","tree-level");row.forEach(v=>line.append(actionButton(String(v),()=>choose(r,v),`tree-node${selected.has(v)?" is-selected":""}`)));return line;}));}
  function choose(r,v){if(r!==level)return;if(v!==expected[level]){setStatus(shell,t("เลือกโหนดขวาสุดของระดับนี้","Choose the rightmost node on this level."),"error");return;}selected.add(v);level++;if(level===rows.length){setStatus(shell,t("มองเห็นครบทุกระดับแล้ว!","You found every visible node!"),"success");showFeedback(shell,"success",expected.join(" → "));}else setStatus(shell,t("ถูกต้อง ไปยังระดับถัดไป","Correct. Move to the next level."),"success");render();}
  render();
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
  const nodesField=labelledInput(t("จำนวนโหนดสูงสุด","Maximum nodes"),{type:"number",value:String(maxNodes),min:3,max:MAX_NODES,step:1});
  const valueField=labelledInput(t("ค่าสูงสุด","Maximum value"),{type:"number",value:String(maxValue),min:3,max:MAX_VALUE,step:1});
  const hint=element("p","module-side-description setting-range",t(
    `เพดานสูงสุด: โหนด 3–${MAX_NODES} · ค่า 3–${MAX_VALUE} · ค่าสูงสุดต้องมากกว่าหรือเท่าจำนวนโหนดสูงสุด`,
    `Hard caps: nodes 3–${MAX_NODES} · values 3–${MAX_VALUE} · maximum value must be at least the maximum node count.`,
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
