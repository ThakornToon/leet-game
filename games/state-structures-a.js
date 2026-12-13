import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, labelledInput, randomInteger, randomSizeLimitControl, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===211)return mountWordDictionary(root);if(problem===303)return mountRangeSum(root);if(problem===304)return mountRangeSum2D(root);return mountIntervals(root);}
function mountWordDictionary(root){
  const shell=createGameShell(root,{title:t("เพิ่มและค้นหาคำ","Design Add and Search Words Data Structure"),description:t("เพิ่มคำลงในพจนานุกรม แล้วค้นหาโดยใช้ . แทนตัวอักษรหนึ่งตัว","Add words to the dictionary, then search using . as a wildcard for one letter.")});const words=new Set(["bad","dad","mad"]);const add=labelledInput(t("คำที่จะเพิ่ม","Word to add"));const query=labelledInput(t("คำค้น","Search word"));const list=element("div","number-tiles");shell.board.append(add.label,query.label,list);shell.actions.append(actionButton(t("เพิ่มคำ","Add word"),()=>{const value=add.input.value.trim();if(value){words.add(value);add.input.value="";render();setStatus(shell,t("เพิ่มคำแล้ว","Word added."));}},"button-outline"),actionButton(t("ค้นหา","Search"),search,"button-primary"));sidePanel(shell.sidebar,t("Wildcard จุด","Dot wildcard"),t(". แทนตัวอักษรเดียว",". matches one letter"),t("ค้นหาคำโดยเปรียบเทียบความยาวเท่ากันและตรวจแต่ละตำแหน่ง","Match words of equal length and compare each position."));
  function render(){list.replaceChildren(...[...words].sort().map(word=>element("span","stat-chip",word)));}
  function search(){const pattern=query.input.value.trim();const regex=new RegExp("^"+pattern.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/\\\./g,".")+"$");const found=[...words].some(word=>regex.test(word));setStatus(shell,found?t("พบคำที่ตรงกัน","A matching word was found."):t("ไม่พบคำที่ตรงกัน","No matching word found."),found?"success":"error");if(found)showFeedback(shell,"success",t("ตรงกับพจนานุกรม","It matches the dictionary."));}
  render();
}
function mountRangeSum(root){
  const shell=createGameShell(root,{
    title:t("ผลรวมช่วงตัวเลข","Range Sum Query - Immutable"),
    description:t(
      "สร้าง prefix sum ทีละขั้น แล้วเลือกช่วงเพื่อหาผลรวมด้วยการลบเพียงครั้งเดียว",
      "Build prefix sums one step at a time, then answer a range query with one subtraction."
    ),
  });
  const defaultValues=[-2,0,3,-5,2,-1];
  let maxLength=8;
  let valueLimit=12;
  let values=[...defaultValues];
  let prefix=[0];
  let builtThrough=0;
  let left=null;
  let right=null;
  let queryResult=null;
  let lastStepMessage=t("เริ่มด้วย prefix[0] = 0 ซึ่งเป็นผลรวมก่อนสมาชิกตัวแรก","Start with prefix[0] = 0, the sum before the first value.");

  const arrayHeading=element("h3","rs-section-heading",t("อาร์เรย์ต้นฉบับ","Original array"));
  const arrayView=element("div","rs-array");
  const prefixHeading=element("h3","rs-section-heading",t("ตาราง Prefix Sum","Prefix Sum table"));
  const prefixNote=element("p","rs-note",t(
    "prefix[k] คือผลรวมของตำแหน่ง 0 ถึง k−1 · prefix[0] เป็นค่าเริ่มต้น 0",
    "prefix[k] sums indices 0 through k−1 · prefix[0] is the starting value 0."
  ));
  const prefixView=element("div","rs-prefix");
  const stepPanel=element("section","rs-step-panel");
  const progress=element("p","rs-progress");
  const stepMessage=element("p","rs-step-message");
  stepPanel.append(progress,stepMessage);
  const queryPanel=element("section","rs-query-panel");
  const queryHeading=element("h3","",t("ถามผลรวมช่วง","Range query"));
  const queryInfo=element("p","rs-query-info");
  const formula=element("p","rs-formula");
  queryPanel.append(queryHeading,queryInfo,formula);
  shell.board.append(arrayHeading,arrayView,prefixHeading,prefixNote,prefixView,stepPanel,queryPanel);

  sidePanel(
    shell.sidebar,
    t("ไอเดียหลัก","Key idea"),
    t("ผลรวมช่วงด้วย prefix","Range sum from prefixes"),
    t(
      "เก็บผลรวมสะสมไว้ก่อน: prefix[k] = nums[0] + … + nums[k−1] เมื่อเลือกช่วง [left, right] ใช้ prefix[right+1] − prefix[left] โดยไม่ต้องบวกทุกช่องซ้ำ",
      "Store running totals: prefix[k] = nums[0] + … + nums[k−1]. For [left, right], subtract prefix[left] from prefix[right+1] instead of adding the range again."
    )
  );
  const settings=settingsPanel(shell.sidebar,t("ตั้งค่าการสุ่ม","Randomization"),t("สุ่มอาร์เรย์","Random array"));
  const lengthLimit=labelledInput(t("ความยาวสูงสุด (3–12)","Maximum length (3–12)"),{
    type:"number",value:String(maxLength),min:3,max:12,step:1,
  });
  const valueLimitField=labelledInput(t("ค่าสัมบูรณ์สูงสุด (1–50)","Maximum absolute value (1–50)"),{
    type:"number",value:String(valueLimit),min:1,max:50,step:1,
  });
  const randomHint=element("p","module-side-description setting-range",t(
    "สุ่มความยาวตั้งแต่ 3 ถึงเพดานที่ตั้งไว้ และสุ่มค่าตั้งแต่ −เพดานถึง +เพดาน",
    "Randomizes length from 3 through the selected limit and values from −limit to +limit."
  ));
  const randomButton=actionButton(t("สุ่มอาร์เรย์ใหม่","Randomize array"),randomize,"button-outline");
  settings.append(lengthLimit.label,valueLimitField.label,randomHint,randomButton);

  const nextButton=actionButton(t("สร้าง Prefix ถัดไป","Build next prefix"),buildNextPrefix,"button-primary");
  const queryButton=actionButton(t("คำนวณผลรวมช่วง","Calculate range sum"),calculateRange,"button-outline");
  const restartButton=actionButton(t("เริ่ม Prefix ใหม่","Restart prefixes"),restart,"button-outline");
  shell.actions.append(nextButton,queryButton,restartButton);

  function resetWalkthrough(){
    prefix=[0];
    builtThrough=0;
    left=null;
    right=null;
    queryResult=null;
    lastStepMessage=t("เริ่มด้วย prefix[0] = 0 ซึ่งเป็นผลรวมก่อนสมาชิกตัวแรก","Start with prefix[0] = 0, the sum before the first value.");
    clearFeedback(shell);
    setStatus(shell,lastStepMessage);
    render();
  }

  function buildNextPrefix(){
    if(builtThrough>=values.length)return;
    const index=builtThrough;
    const previousSum=prefix[index];
    const nextSum=previousSum+values[index];
    prefix.push(nextSum);
    builtThrough+=1;
    queryResult=null;
    lastStepMessage=t(
      `prefix[${index+1}] = prefix[${index}] + nums[${index}] = ${previousSum} + (${values[index]}) = ${nextSum}`,
      `prefix[${index+1}] = prefix[${index}] + nums[${index}] = ${previousSum} + (${values[index]}) = ${nextSum}`
    );
    if(builtThrough===values.length){
      lastStepMessage+=t(" · สร้างครบแล้ว เลือกตำแหน่งสองจุดเพื่อถามผลรวม"," · Prefixes are ready. Select two endpoints to query a range.");
    }
    setStatus(shell,lastStepMessage,builtThrough===values.length?"success":"");
    render();
  }

  function selectEndpoint(index){
    if(builtThrough<values.length)return;
    if(left===null||right!==null){
      left=index;
      right=null;
      queryResult=null;
      clearFeedback(shell);
      lastStepMessage=t(`เลือกจุดเริ่ม ${index} แล้ว เลือกจุดจบ`,`Start index ${index} selected. Choose an end point.`);
    }else{
      right=index;
      if(left>right)[left,right]=[right,left];
      queryResult=null;
      clearFeedback(shell);
      lastStepMessage=t(`เลือกช่วง [${left}, ${right}] แล้ว กดคำนวณผลรวมช่วง`,`Range [${left}, ${right}] selected. Calculate its sum.`);
    }
    setStatus(shell,lastStepMessage);
    render();
  }

  function calculateRange(){
    if(left===null||right===null||builtThrough!==values.length)return;
    const startPrefix=prefix[left];
    const endPrefix=prefix[right+1];
    const sum=endPrefix-startPrefix;
    queryResult={left,right,startPrefix,endPrefix,sum};
    lastStepMessage=t(
      `หาผลรวมด้วย prefix[${right+1}] ลบ prefix[${left}]`,
      `Subtract prefix[${left}] from prefix[${right+1}] to get the range sum.`
    );
    setStatus(shell,lastStepMessage,"success");
    showFeedback(shell,"success",lastStepMessage);
    render();
  }

  function randomize(){
    const parsedLength=lengthLimit.input.valueAsNumber;
    const parsedLimit=valueLimitField.input.valueAsNumber;
    if(!Number.isInteger(parsedLength)||parsedLength<3||parsedLength>12){
      lengthLimit.input.setCustomValidity(t("เลือกจำนวนเต็มตั้งแต่ 3 ถึง 12","Choose a whole number from 3 to 12."));
      lengthLimit.input.reportValidity();
      return;
    }
    if(!Number.isInteger(parsedLimit)||parsedLimit<1||parsedLimit>50){
      valueLimitField.input.setCustomValidity(t("เลือกจำนวนเต็มตั้งแต่ 1 ถึง 50","Choose a whole number from 1 to 50."));
      valueLimitField.input.reportValidity();
      return;
    }
    lengthLimit.input.setCustomValidity("");
    valueLimitField.input.setCustomValidity("");
    maxLength=parsedLength;
    valueLimit=parsedLimit;
    values=Array.from({length:randomInteger(3,maxLength)},()=>randomInteger(-valueLimit,valueLimit));
    resetWalkthrough();
  }

  function restart(){resetWalkthrough();}

  function renderArray(){
    arrayView.replaceChildren();
    values.forEach((value,index)=>{
      const classes=["rs-array-cell"];
      if(index<builtThrough)classes.push("is-prefixed");
      if(index===builtThrough&&builtThrough<values.length)classes.push("is-next");
      if(left!==null&&right!==null&&index>=left&&index<=right)classes.push("is-in-range");
      if(index===left)classes.push("is-left");
      if(index===right)classes.push("is-right");
      const cell=actionButton("",()=>selectEndpoint(index),"button-outline");
      cell.classList.add(...classes);
      cell.disabled=builtThrough<values.length;
      cell.setAttribute("aria-label",t(
        `ตำแหน่ง ${index} ค่า ${value}${index===left?" จุดเริ่ม":""}${index===right?" จุดจบ":""}`,
        `Index ${index}, value ${value}${index===left?", start":""}${index===right?", end":""}`
      ));
      cell.append(element("span","rs-index",`i=${index}`),element("strong","rs-value",String(value)));
      arrayView.append(cell);
    });
  }

  function renderPrefix(){
    prefixView.replaceChildren();
    for(let index=0;index<=values.length;index++){
      const classes=["rs-prefix-cell"];
      if(index<prefix.length)classes.push("is-built");
      if(index===prefix.length&&builtThrough<values.length)classes.push("is-next");
      if(queryResult&&index===left)classes.push("is-range-start");
      if(queryResult&&index===right+1)classes.push("is-range-end");
      const cell=element("div",classes.join(" "));
      cell.append(
        element("span","rs-index",`prefix[${index}]`),
        element("strong","rs-value",index<prefix.length?String(prefix[index]):"—")
      );
      prefixView.append(cell);
    }
  }

  function render(){
    renderArray();
    renderPrefix();
    progress.textContent=t(
      `สร้างแล้ว ${builtThrough} จาก ${values.length} ค่า`,
      `Built ${builtThrough} of ${values.length} prefix values`
    );
    stepMessage.textContent=lastStepMessage;
    nextButton.disabled=builtThrough===values.length;
    queryButton.disabled=builtThrough!==values.length||left===null||right===null||queryResult!==null;

    if(builtThrough<values.length){
      queryInfo.textContent=t("สร้าง Prefix Sum ให้ครบก่อน แล้วค่อยเลือกช่วง","Build all prefix sums before selecting a range.");
    }else if(left===null){
      queryInfo.textContent=t("คลิกตัวเลขสองตำแหน่งเพื่อเลือกช่วงรวม","Click two values to select an inclusive range.");
    }else if(right===null){
      queryInfo.textContent=t(`เลือกจุดเริ่ม ${left} แล้ว เลือกจุดจบ`,`Start ${left} selected. Choose an end point.`);
    }else{
      queryInfo.textContent=t(`ช่วงที่เลือก: [${left}, ${right}]`,`Selected range: [${left}, ${right}]`);
    }

    formula.hidden=!queryResult;
    if(queryResult){
      formula.textContent=`prefix[${queryResult.right+1}] − prefix[${queryResult.left}] = ${queryResult.endPrefix} − (${queryResult.startPrefix}) = ${queryResult.sum}`;
    }
  }

  lengthLimit.input.addEventListener("input",()=>lengthLimit.input.setCustomValidity(""));
  valueLimitField.input.addEventListener("input",()=>valueLimitField.input.setCustomValidity(""));
  resetWalkthrough();
}
function mountRangeSum2D(root){
  const shell=createGameShell(root,{title:t("ผลรวมกรอบในเมทริกซ์","Range Sum Query 2D - Immutable"),description:t("เลือกมุมตรงข้ามสองมุม แล้วหาผลรวมค่าภายในกรอบ","Choose opposite corners and find the sum inside the rectangle.")});let rows=5,cols=5,grid;function makeGrid(){grid=Array.from({length:rows},()=>Array.from({length:cols},()=>randomInteger(-4,9)));}makeGrid();let corners=[];const board=element("div","path-count-grid");const info=element("p","target-label");shell.board.append(board,info);shell.actions.append(actionButton(t("ตรวจผลรวม","Check sum"),check,"button-primary"),actionButton(t("สุ่มเมทริกซ์ใหม่","New matrix"),reset,"button-secondary"));sidePanel(shell.sidebar,t("Prefix sum 2D","2D prefix sum"),t("ใช้ผลรวมสะสมของแถวและคอลัมน์","Use accumulated row and column sums"),t("เลือกกรอบสี่เหลี่ยมเพื่อคำนวณผลรวมโดยไม่บวกทุกช่องใหม่","Select a rectangle and compute its sum without re-adding every cell."));gridDimensionsControl(shell.sidebar,{rows,cols,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;reset();}});
  function render(){board.style.setProperty("--path-cols",cols);board.replaceChildren(...grid.flatMap((row,r)=>row.map((v,c)=>actionButton(String(v),()=>{corners=corners.length<2?[...corners,[r,c]]:[[...corners[1]],[r,c]];render();},`matrix-cell${corners.some(([rr,cc])=>rr===r&&cc===c)?" is-selected":""}`))));info.textContent=t(corners.length===2?`กรอบ [${corners[0]}] ถึง [${corners[1]}]`:"เลือกมุมสองจุด",corners.length===2?`Rectangle [${corners[0]}] to [${corners[1]}]`:"Select two corners");}
  function check(){if(corners.length!==2)return;const r1=Math.min(corners[0][0],corners[1][0]),r2=Math.max(corners[0][0],corners[1][0]),c1=Math.min(corners[0][1],corners[1][1]),c2=Math.max(corners[0][1],corners[1][1]);let sum=0;for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)sum+=grid[r][c];setStatus(shell,t(`ผลรวมกรอบคือ ${sum}`,`Rectangle sum is ${sum}.`),"success");showFeedback(shell,"success",t(`${(r2-r1+1)*(c2-c1+1)} ช่อง`,` ${(r2-r1+1)*(c2-c1+1)} cells`));}
  function reset(){makeGrid();corners=[];clearFeedback(shell);render();}reset();
}
function mountIntervals(root){
  const shell=createGameShell(root,{title:t("รวมเลขเป็นช่วงต่อเนื่อง","Data Stream as Disjoint Intervals"),description:t("รับตัวเลขทีละตัวและสรุปค่าที่เห็นเป็นช่วงไม่ทับกัน","Receive values one at a time and summarize them as disjoint intervals.")});let stream=[1,3,7,2,6,9,8];let cursor=0;let values=new Set();const output=element("div","number-tiles");shell.board.append(output);shell.actions.append(actionButton(t("เพิ่มเลขถัดไป","Add next value"),next,"button-primary"),actionButton(t("เพิ่มค่ากำหนดเอง","Add custom value"),custom,"button-outline"),actionButton(t("เริ่มใหม่","Restart"),reset,"button-secondary"));const field=labelledInput(t("เลขที่เพิ่ม","Value to add"),{type:"number",value:5});shell.sidebar.append(field.label);sidePanel(shell.sidebar,t("จัดช่วง","Build intervals"),t("รวมค่าที่ติดกัน","Merge consecutive values"),t("เมื่อเพิ่มค่าแล้ว ให้รวมกับช่วงก่อนหน้าหรือถัดไปถ้าติดกัน","When a value arrives, merge it with adjacent intervals if they touch."));
  function intervals(){const sorted=[...values].sort((a,b)=>a-b);const result=[];for(const value of sorted){const last=result.at(-1);if(last&&value===last[1]+1)last[1]=value;else result.push([value,value]);}return result;}
  function render(){const ranges=intervals();output.replaceChildren(...ranges.map(([a,b])=>element("span","stat-chip",a===b?String(a):`${a}–${b}`)));setStatus(shell,t(`รับแล้ว ${cursor}/${stream.length} ค่า`,`${cursor}/${stream.length} values received`));}
  function next(){if(cursor<stream.length)values.add(stream[cursor++]);render();if(cursor===stream.length)setStatus(shell,t("รับครบทุกค่าแล้ว","All stream values received."),"success");}
  function custom(){const value=Number(field.input.value);if(Number.isInteger(value)){values.add(value);render();}}
  function reset(){cursor=0;values=new Set();render();}render();
}
