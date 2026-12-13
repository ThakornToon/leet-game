import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, settingsPanel, showFeedback, sidePanel, t } from "./shared.js";
const id=Number(new URLSearchParams(location.search).get("problem"));
const configs={208:["Trie Prefix Tree","Add words, then test exact words and prefixes."],225:["Stack using Queues","Push and pop values while a queue holds the stack."],295:["Median from Data Stream","Insert values one at a time and track the current median."],322:["Coin Change","Build the fewest-coin solution for the target amount."],394:["Decode String","Expand nested repeat counts using stack frames."],641:["Circular Deque","Add and remove items at either end of a bounded deque."],703:["Kth Largest in a Stream","Add values and keep the kth largest value visible."],785:["Graph Bipartite","Color adjacent nodes differently and find conflicts."],841:["Keys and Rooms","Collect keys while exploring reachable rooms."],1046:["Last Stone Weight","Smash the two heaviest stones each turn."],1249:["Minimum Remove Parentheses","Remove unmatched parentheses while retaining all letters."]};
const MAX_DECODE_INPUT=200;
const MAX_DECODE_OUTPUT=5000;

function mountDecodeString(root){
  const shell=createGameShell(root,{
    title:t("Decode String — แก้ทีละอักขระ","Decode String — process one character at a time"),
    description:t("ถอดรหัสรูปแบบ k[ข้อความ] โดยใช้ stack เก็บข้อความก่อนหน้าและจำนวนรอบ กดทีละขั้นเพื่อดูการทำงาน","Decode k[encoded] using a stack of previous text and repeat counts. Advance one character at a time to see how it works."),
  });
  let source="3[a2[c]]";
  let cursor=0;
  let current="";
  let repeatCount=0;
  let stack=[];
  let history=[];
  let lastStep=null;
  const input=labelledInput(t(
    `สตริงที่เข้ารหัส (a–z, ตัวเลข, [ ] · ไม่เกิน ${MAX_DECODE_INPUT} ตัว)`,
    `Encoded string (a–z, digits, [ ] · up to ${MAX_DECODE_INPUT} characters)`,
  ),{value:source});
  const progress=element("p","decode-progress");
  const tokens=element("div","decode-tokens");
  tokens.setAttribute("role","list");
  tokens.setAttribute("aria-label",t("อักขระในสตริงที่เข้ารหัส","Characters in encoded string"));
  const explanation=element("section","decode-explanation");
  const currentPanel=element("section","decode-panel");
  const currentTitle=element("h3","",t("ข้อความที่กำลังสร้าง","Text built so far"));
  const currentOutput=element("p","decode-output");
  const pendingCount=element("p","decode-pending");
  currentPanel.append(currentTitle,currentOutput,pendingCount);
  const stackPanel=element("section","decode-panel");
  const stackTitle=element("h3","",t("Stack (ล่าง → บน)","Stack (bottom → top)"));
  const stackView=element("div","decode-stack");
  stackView.setAttribute("role","list");
  stackView.setAttribute("aria-label",t("เฟรมใน stack","Frames in the stack"));
  stackPanel.append(stackTitle,stackView);
  const statePanels=element("div","decode-state");
  statePanels.append(currentPanel,stackPanel);
  const historyTitle=element("h3","",t("ขั้นที่ทำไปแล้ว","Processed steps"));
  const stepHistory=element("div","decode-history");
  shell.board.append(input.label,progress,tokens,explanation,statePanels,historyTitle,stepHistory);
  const nextButton=actionButton(t("อักขระถัดไป","Next character"),nextStep,"button-primary");
  const resetButton=actionButton(t("เริ่มถอดรหัสใหม่","Restart decoding"),restart,"button-outline");
  shell.actions.append(nextButton,resetButton);
  sidePanel(
    shell.sidebar,
    t("วิธีอ่าน stack","How the stack works"),
    t("เก็บบริบทก่อนเข้า [","Save context before ["),
    t(
      "เมื่ออ่านตัวเลขแล้วเจอ [ ให้เก็บข้อความเดิมและจำนวนรอบไว้ใน stack จากนั้นสร้างข้อความด้านใน เมื่อเจอ ] ให้นำข้อความด้านในทำซ้ำแล้วต่อท้ายข้อความที่เก็บไว้",
      "At [, push the previous text and repeat count onto the stack, then build the inner text. At ], repeat that inner text and append it to the saved prefix.",
    ),
  );
  const settings=settingsPanel(shell.sidebar,t("ตั้งค่าการสุ่ม","Randomization"),t("สุ่มสตริงที่ซ้อนกัน","Randomize a nested string"));
  const depthField=labelledInput(t("ความลึกซ้อนสูงสุด (1–3)","Maximum nesting depth (1–3)"),{
    type:"number",value:3,min:1,max:3,step:1,
  });
  const partsField=labelledInput(t("ส่วนข้อความสูงสุดต่อชั้น (1–4)","Maximum text segments per level (1–4)"),{
    type:"number",value:3,min:1,max:4,step:1,
  });
  const repeatField=labelledInput(t("จำนวนทำซ้ำสูงสุด (2–5)","Maximum repeat count (2–5)"),{
    type:"number",value:4,min:2,max:5,step:1,
  });
  const randomHint=element("p","module-side-description setting-range",t(
    "สุ่มรูปแบบที่ถูกต้อง พร้อมมีวงเล็บซ้อนอย่างน้อยหนึ่งชั้น",
    "Generates a valid encoding with at least one level of nested brackets.",
  ));
  const randomButton=actionButton(t("ใช้ค่าและสุ่มสตริง","Apply limits and randomize"),randomize,"button-outline");
  settings.append(depthField.label,partsField.label,repeatField.label,randomHint,randomButton);
  input.input.addEventListener("input",()=>input.input.setCustomValidity(""));
  depthField.input.addEventListener("input",()=>depthField.input.setCustomValidity(""));
  partsField.input.addEventListener("input",()=>partsField.input.setCustomValidity(""));
  repeatField.input.addEventListener("input",()=>repeatField.input.setCustomValidity(""));
  render();
  setStatus(shell,t("เริ่มอ่านจากอักขระตัวแรก","Start at the first character."));

  function validate(value){
    if(!value.length)return {valid:false,message:t("ใส่สตริงที่ต้องการถอดรหัส","Enter a string to decode.")};
    if(value.length>MAX_DECODE_INPUT)return {valid:false,message:t(
      `สตริงต้องยาวไม่เกิน ${MAX_DECODE_INPUT} อักขระ`,
      `The string must be at most ${MAX_DECODE_INPUT} characters.`,
    )};
    if(!/^[a-z0-9[\]]+$/.test(value))return {valid:false,message:t(
      "ใช้ได้เฉพาะ a–z ตัวเลข และวงเล็บ [ ]",
      "Use only a–z, digits, and [ ].",
    )};
    let count=0;
    let decoded="";
    const frames=[];
    for(const character of value){
      if(/\d/.test(character)){
        count=count*10+Number(character);
        if(count>99)return {valid:false,message:t("จำนวนทำซ้ำต้องไม่เกิน 99","Repeat counts cannot exceed 99.")};
      }else if(character==="["){
        if(count===0)return {valid:false,message:t("ตัวเลขทุกชุดต้องตามด้วย [","Each repeat count must be followed by [.")};
        frames.push({prefix:decoded,count});
        decoded="";
        count=0;
      }else if(character==="]"){
        if(count!==0||!frames.length)return {valid:false,message:t("วงเล็บหรือจำนวนทำซ้ำไม่ถูกต้อง","The brackets or repeat count are invalid.")};
        const frame=frames.pop();
        decoded=frame.prefix+decoded.repeat(frame.count);
        if(decoded.length>MAX_DECODE_OUTPUT)return {valid:false,message:t(
          `ข้อความที่ถอดแล้วต้องยาวไม่เกิน ${MAX_DECODE_OUTPUT} อักขระ`,
          `The decoded output must be at most ${MAX_DECODE_OUTPUT} characters.`,
        )};
      }else{
        if(count!==0)return {valid:false,message:t("จำนวนทำซ้ำต้องอยู่หน้าวงเล็บ [","A repeat count must come immediately before [.")};
        decoded+=character;
        if(decoded.length>MAX_DECODE_OUTPUT)return {valid:false,message:t(
          `ข้อความที่ถอดแล้วต้องยาวไม่เกิน ${MAX_DECODE_OUTPUT} อักขระ`,
          `The decoded output must be at most ${MAX_DECODE_OUTPUT} characters.`,
        )};
      }
    }
    if(count!==0||frames.length)return {valid:false,message:t("ยังมีจำนวนทำซ้ำหรือวงเล็บที่ไม่ครบ","A repeat count or bracket is unfinished.")};
    return {valid:true,decoded};
  }

  function resetWalk(){
    cursor=0;
    current="";
    repeatCount=0;
    stack=[];
    history=[];
    lastStep=null;
    clearFeedback(shell);
    render();
    setStatus(shell,t("เริ่มใหม่จากอักขระตัวแรก","Restarted from the first character."));
  }

  function readSource(){
    const value=input.input.value.trim();
    const result=validate(value);
    input.input.setCustomValidity(result.valid?"":result.message);
    if(!result.valid){
      clearFeedback(shell);
      setStatus(shell,result.message,"error");
      input.input.reportValidity();
      return false;
    }
    if(!input.input.reportValidity())return false;
    if(value!==source){
      source=value;
      resetWalk();
    }
    return true;
  }

  function render(){
    progress.textContent=t(
      `อ่านแล้ว ${cursor}/${source.length} อักขระ`,
      `${cursor}/${source.length} characters processed`,
    );
    nextButton.disabled=cursor===source.length;
    tokens.replaceChildren(...[...source].map((character,index)=>{
      const state=index<cursor?"is-processed":index===cursor?"is-current":"";
      const token=element("span",`decode-token ${state}`,character);
      token.setAttribute("role","listitem");
      token.setAttribute("aria-label",t(`ตำแหน่ง ${index}: ${character}`,`Position ${index}: ${character}`));
      return token;
    }));
    currentOutput.textContent=current||t("ว่าง","empty");
    pendingCount.textContent=t(`จำนวนทำซ้ำที่กำลังอ่าน: ${repeatCount||"—"}`,`Repeat count being read: ${repeatCount||"—"}`);
    stackView.replaceChildren(...stack.map((frame,index)=>{
      const item=element("article",`decode-frame${index===stack.length-1?" is-top":""}`);
      item.setAttribute("role","listitem");
      item.append(
        element("span","decode-frame-count",`${frame.count} ×`),
        element("span","decode-frame-prefix",`prefix: ${frame.prefix||"∅"}`),
      );
      return item;
    }));
    if(!stack.length)stackView.append(element("p","decode-empty",t("Stack ว่าง","Stack is empty")));
    renderExplanation();
    stepHistory.replaceChildren(...(history.length
      ?history.map((item)=>element("span","decode-history-item",`${item.index}: ${item.character} · ${item.action}`))
      :[element("span","decode-empty",t("ยังไม่มีขั้นตอน","No steps yet"))]));
  }

  function renderExplanation(){
    if(cursor===source.length){
      explanation.replaceChildren(
        element("p","decode-kicker",t("ถอดรหัสเสร็จแล้ว","Decoding complete")),
        element("h3","",t(`ผลลัพธ์: ${current}`,`Result: ${current}`)),
        element("p","decode-note",t("วงเล็บทุกชั้นถูกนำออก และข้อความด้านในถูกทำซ้ำตามจำนวนที่กำหนด","All bracketed groups have been expanded by their repeat counts.")),
      );
      return;
    }
    if(!lastStep){
      explanation.replaceChildren(
        element("p","decode-kicker",t("เริ่มต้น","Start")),
        element("h3","",t(`อักขระถัดไป: ${source[0]}`,`Next character: ${source[0]}`)),
        element("p","decode-note",t("อ่านจากซ้ายไปขวา ตัวเลขสะสมเป็นจำนวนทำซ้ำ และ [ ] ใช้เปิด/ปิดเฟรมใน stack","Read left to right. Digits build a repeat count, while [ and ] push and pop stack frames.")),
      );
      return;
    }
    explanation.replaceChildren(
      element("p","decode-kicker",t(`ขั้นที่ ${cursor}`,`Step ${cursor}`)),
      element("h3","",lastStep.message),
      element("p","decode-note",lastStep.explanation),
    );
  }

  function nextStep(){
    if(!readSource()||cursor>=source.length)return;
    const character=source[cursor];
    let action;
    let message;
    let explanationText;
    if(/\d/.test(character)){
      repeatCount=repeatCount*10+Number(character);
      action=t(`สะสมจำนวน ${repeatCount}`,`count → ${repeatCount}`);
      message=t(`อ่านเลข ${character} ได้จำนวนทำซ้ำ ${repeatCount}`,`Read digit ${character}; repeat count is ${repeatCount}`);
      explanationText=t("ถ้ามีหลายหลัก ให้อ่านต่อกันเป็นจำนวนเดียวก่อนเจอ [","If the count has multiple digits, keep accumulating them until [.");
    }else if(character==="["){
      const frame={prefix:current,count:repeatCount};
      stack.push(frame);
      current="";
      repeatCount=0;
      action=t(`push ${frame.count}[${frame.prefix||"∅"}]`,`push ${frame.count}[${frame.prefix||"∅"}]`);
      message=t(`เจอ [ จึงเก็บ prefix และจำนวน ${frame.count} รอบไว้ใน stack`,`Found [: push the prefix and repeat count ${frame.count} onto the stack`);
      explanationText=t("เริ่มประกอบข้อความด้านในวงเล็บแยกจาก prefix ที่เก็บไว้","Start building the bracket contents separately from the saved prefix.");
    }else if(character==="]"){
      const frame=stack.pop();
      const inner=current;
      current=frame.prefix+inner.repeat(frame.count);
      action=t(`pop ${frame.count}×${inner}`,`pop ${frame.count}×${inner}`);
      message=t(`เจอ ] จึงทำ "${inner}" ซ้ำ ${frame.count} รอบ`,`Found ]; repeat "${inner}" ${frame.count} times`);
      explanationText=t(
        `นำผลที่ได้มาต่อท้าย prefix "${frame.prefix}" → "${current}"`,
        `Append the repeated text to prefix "${frame.prefix}" → "${current}"`,
      );
    }else{
      current+=character;
      action=t(`ต่อ "${character}"`,`append "${character}"`);
      message=t(`เพิ่มตัวอักษร "${character}" ลงในข้อความปัจจุบัน`,`Append "${character}" to the current text`);
      explanationText=t(`ข้อความที่กำลังสร้างคือ "${current}"`,`The current text is "${current}".`);
    }
    lastStep={index:cursor,character,action,message,explanation:explanationText};
    history.push(lastStep);
    cursor++;
    render();
    if(cursor===source.length){
      const message=t(`ถอดรหัสได้ "${current}"`,`Decoded string: "${current}"`);
      setStatus(shell,message,"success");
      showFeedback(shell,"success",current);
    }else{
      setStatus(shell,lastStep.message);
    }
  }

  function restart(){
    if(!readSource())return;
    resetWalk();
  }

  function randomize(){
    const maxDepth=depthField.input.valueAsNumber;
    const maxParts=partsField.input.valueAsNumber;
    const maxRepeat=repeatField.input.valueAsNumber;
    const validDepth=Number.isInteger(maxDepth)&&maxDepth>=1&&maxDepth<=3;
    const validParts=Number.isInteger(maxParts)&&maxParts>=1&&maxParts<=4;
    const validRepeat=Number.isInteger(maxRepeat)&&maxRepeat>=2&&maxRepeat<=5;
    depthField.input.setCustomValidity(validDepth?"":t("ใส่ความลึกตั้งแต่ 1 ถึง 3","Enter a depth from 1 to 3."));
    partsField.input.setCustomValidity(validParts?"":t("ใส่จำนวนส่วนตั้งแต่ 1 ถึง 4","Enter 1 to 4 text segments."));
    repeatField.input.setCustomValidity(validRepeat?"":t("ใส่จำนวนทำซ้ำตั้งแต่ 2 ถึง 5","Enter a repeat limit from 2 to 5."));
    if(!depthField.input.reportValidity()||!partsField.input.reportValidity()||!repeatField.input.reportValidity())return;
    const depth=randomInteger(1,maxDepth);
    source=generateExpression(0,depth,maxParts,maxRepeat);
    input.input.value=source;
    resetWalk();
    setStatus(shell,t(`สุ่มสตริงใหม่ที่ซ้อนลึก ${depth} ชั้น`,`Randomized a string with nesting depth ${depth}.`));
  }

  function generateExpression(level,depth,maxParts,maxRepeat){
    const count=randomInteger(1,maxParts);
    let expression="";
    for(let index=0;index<count;index++){
      if(level<depth&&index===0){
        const repeat=randomInteger(2,maxRepeat);
        expression+=`${repeat}[${generateExpression(level+1,depth,maxParts,maxRepeat)}]`;
      }else{
        const length=randomInteger(1,3);
        for(let letter=0;letter<length;letter++)expression+="abcdefghijklmnopqrstuvwxyz"[randomInteger(0,25)];
      }
    }
    return expression;
  }
}

function renderGraphView(host, nodes, edges, state, directed=false){const width=720,height=300,view=element("div","interactive-graph-view"),svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","interactive-graph-edges");svg.setAttribute("viewBox",`0 0 ${width} ${height}`);svg.setAttribute("aria-hidden","true");if(directed){const defs=document.createElementNS(svg.namespaceURI,"defs"),marker=document.createElementNS(svg.namespaceURI,"marker"),tip=document.createElementNS(svg.namespaceURI,"path");marker.id="interactive-graph-arrow";marker.setAttribute("viewBox","0 0 10 10");marker.setAttribute("refX","8");marker.setAttribute("refY","5");marker.setAttribute("markerWidth","5");marker.setAttribute("markerHeight","5");marker.setAttribute("orient","auto");tip.setAttribute("d","M 0 0 L 10 5 L 0 10 z");tip.setAttribute("fill","#9baa91");marker.append(tip);defs.append(marker);svg.append(defs);}const positions=new Map(nodes.map((node,index)=>{const angle=-Math.PI/2+2*Math.PI*index/Math.max(1,nodes.length);return [String(node),{x:nodes.length===1?width/2:width/2+Math.cos(angle)*Math.min(235,width*.36),y:nodes.length===1?height/2-15:height/2-15+Math.sin(angle)*72}]}));for(const [from,to] of edges){const a=positions.get(String(from)),b=positions.get(String(to));if(!a||!b)continue;const line=document.createElementNS(svg.namespaceURI,"line");line.setAttribute("x1",String(a.x));line.setAttribute("y1",String(a.y));line.setAttribute("x2",String(b.x));line.setAttribute("y2",String(b.y));if(state.conflicts?.has(`${from}-${to}`)||state.conflicts?.has(`${to}-${from}`))line.classList.add("is-conflict");else if(state.active?.has(String(from))&&state.active?.has(String(to)))line.classList.add("is-active");if(directed)line.setAttribute("marker-end","url(#interactive-graph-arrow)");svg.append(line);}view.append(svg);nodes.forEach(node=>{const key=String(node),position=positions.get(key),item=element("div",`interactive-graph-node${state.color?.get(key)===0?" is-color-a":""}${state.color?.get(key)===1?" is-color-b":""}${state.active?.has(key)?" is-active":""}${state.conflictNodes?.has(key)?" is-conflict":""}`);item.style.left=`${position.x/width*100}%`;item.style.top=`${position.y/height*100}%`;item.textContent=key;view.append(item);});const legend=element("div","interactive-graph-legend");if(state.color){legend.append(element("span","is-color-a-label",t("สีฟ้า: กลุ่ม A","Blue: group A")),element("span","is-color-b-label",t("สีส้ม: กลุ่ม B","Orange: group B")));if(state.conflictNodes?.size)legend.append(element("span","is-conflict-label",t("เส้นแดง: ขัดแย้ง","Red edge: conflict")));}else legend.append(element("span","is-reachable-label",t("สีเขียว: เข้าถึงได้จากห้อง 0","Green: reachable from room 0")),element("span","is-unreachable-label",t("สีเทา: ยังเข้าไม่ถึง","Gray: unreachable")));view.append(legend);host.append(view);}
export function mount(root){if(id===394){mountDecodeString(root);return}const [title,desc]=configs[id]||configs[208];const shell=createGameShell(root,{title:t(title,title),description:t(desc,desc)});const input=labelledInput(t("ข้อมูลเริ่มต้น (คั่นด้วยจุลภาค)","Input values (comma separated)"),{value:defaults()});const output=element("div","number-tiles");shell.board.append(input.label,output);shell.actions.append(actionButton(t("ทำขั้นตอน","Run step"),run,"button-primary"),actionButton(t("เริ่มใหม่","Reset"),()=>{input.input.value=defaults();output.replaceChildren();setStatus(shell,"");},"button-outline"));sidePanel(shell.sidebar,t("แบบจำลอง","Simulation"),t(title,title),t(desc,desc));
function defaults(){return ({208:"cat, car, dog",225:"4, 7, 2",295:"5, 15, 1, 3",322:"1, 2, 5 | 11",394:"3[a2[c]]",641:"4, 7, 2",703:"4, 5, 8, 2 | 3",785:"0-1, 1-2, 2-0, 3-4",841:"0:1,2; 1:3; 2:3; 3:",1046:"2, 7, 4, 1, 8, 1",1249:"lee(t(c)o)de)"})[id]||""}
function run(){output.replaceChildren();const raw=input.input.value.trim();let result="",graphVisual=null;try{switch(id){case 208:{const words=raw.split(",").map(x=>x.trim());const trie={};for(const w of words){let n=trie;for(const c of w)n=n[c]??={};n.$=1;}result=words.map(w=>`${w}: exact ${has(w)?"yes":"no"}, prefix ${has(w.slice(0,-1))?"yes":"no"}`).join(" · ");function has(w){let n=trie;for(const c of w){if(!n[c])return false;n=n[c]}return true}break}case 225:{const q=raw.split(",").map(Number).filter(Number.isFinite);result=`Queue-backed stack: push ${q.join(" → ")} · top ${q.at(-1)} · pop ${q.pop()}`;break}case 295:{const a=raw.split(",").map(Number).filter(Number.isFinite).sort((x,y)=>x-y);result=a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;break}case 322:{const [cs,amt]=raw.split("|");const coins=cs.split(",").map(Number),n=Number(amt),dp=Array(n+1).fill(Infinity);dp[0]=0;for(let x=1;x<=n;x++)for(const c of coins)if(c<=x)dp[x]=Math.min(dp[x],dp[x-c]+1);result=Number.isFinite(dp[n])?`${dp[n]} coins`:"impossible";break}case 394:{let stack=[],num=0,cur="";for(const c of raw){if(/\d/.test(c))num=num*10+Number(c);else if(c==="["){stack.push([cur,num]);cur="";num=0}else if(c==="]"){const [prev,count]=stack.pop();cur=prev+cur.repeat(count)}else cur+=c}result=cur;break}case 641:{const a=raw.split(",").map(Number);result=`deque [${a.join(", ")}] · front ${a[0]} · rear ${a.at(-1)} · pop front ${a.shift()}`;break}case 703:{const [ns,kr]=raw.split("|");const a=ns.split(",").map(Number).sort((x,y)=>y-x),k=Number(kr)||3;result=`k=${k}: ${a[k-1]??"not enough values"}`;break}case 785:{const edges=raw.split(",").map(s=>s.trim().split("-").map(Number)).filter(e=>e.length===2&&e.every(Number.isFinite)),nodes=[...new Set(edges.flat())].sort((a,b)=>a-b),adj=new Map(nodes.map(node=>[node,[]])),color=new Map,conflicts=new Set,conflictNodes=new Set;for(const [a,b]of edges){adj.get(a).push(b);adj.get(b).push(a)}for(const start of nodes)if(!color.has(start)){color.set(start,0);const q=[start];while(q.length){const node=q.shift();for(const next of adj.get(node)){if(!color.has(next)){color.set(next,1-color.get(node));q.push(next)}else if(color.get(next)===color.get(node)){conflicts.add(`${node}-${next}`);conflictNodes.add(String(node));conflictNodes.add(String(next))}}}}result=conflicts.size?"Conflict: an edge joins equal colors":"Bipartite: every edge joins different colors";graphVisual={nodes,edges,state:{color:new Map([...color].map(([k,v])=>[String(k),v])),conflicts,conflictNodes}};break}case 841:{const rooms=raw.split(";").map(s=>s.split(":")[1]?.split(",").filter(Boolean).map(Number)||[]),nodes=rooms.map((_,i)=>i),edges=rooms.flatMap((keys,from)=>keys.map(to=>[from,to])),seen=new Set([0]),q=[0];while(q.length)for(const x of rooms[q.shift()]||[])if(!seen.has(x)){seen.add(x);q.push(x)}result=`Reachable rooms: ${[...seen].sort((a,b)=>a-b).join(", ")}`;graphVisual={nodes,edges,state:{active:new Set([...seen].map(String))},directed:true};break}case 1046:{const a=raw.split(",").map(Number).filter(Number.isFinite);while(a.length>1){a.sort((x,y)=>y-x);const x=a.shift()-a.shift();if(x)a.push(x)}result=`Last stone: ${a[0]||0}`;break}case 1249:{let bal=0,s="";for(const c of raw){if(c==="(" ){bal++;s+=c}else if(c===")"){if(bal){bal--;s+=c}}else s+=c}for(let i=s.length-1;i>=0&&bal;i--)if(s[i]==="("){s=s.slice(0,i)+s.slice(i+1);bal--}result=s;break}}
}catch{result="Check the input format and try again."}output.append(element("span","stat-chip",String(result)));if(graphVisual)renderGraphView(output,graphVisual.nodes,graphVisual.edges,graphVisual.state,graphVisual.directed);renderDpWorksheet(output,id,raw);setStatus(shell,t("ขั้นตอนคำนวณแล้ว","Step computed."),"success");showFeedback(shell,"success",String(result));}}
