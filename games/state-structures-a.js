import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, labelledInput, randomInteger, randomSizeLimitControl, setStatus, settingsPanel, showFeedback, sidePanel, t } from "./shared.js";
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
  const shell=createGameShell(root,{
    title:t("ผลรวมกรอบในเมทริกซ์","Range Sum Query 2D - Immutable"),
    description:t(
      "สร้างตาราง prefix sum ทีละช่อง แล้วใช้ผลรวมสะสมสี่มุมตอบคำถามกรอบ",
      "Build the 2D prefix table one cell at a time, then answer a rectangle query from its four corners."
    ),
  });
  let rows=5;
  let cols=5;
  let valueLimit=9;
  let grid=[
    [3,0,1,4,2],
    [5,6,3,2,1],
    [1,2,0,1,5],
    [4,1,0,1,7],
    [1,0,3,0,5],
  ];
  let prefix=[];
  let builtCount=0;
  let firstCorner=null;
  let secondCorner=null;
  let queryResult=null;
  let lastStepMessage="";

  const matrixHeading=element("h3","rs2-heading",t("เมทริกซ์ต้นฉบับ","Original matrix"));
  const matrixView=element("div","rs2-matrix");
  const prefixHeading=element("h3","rs2-heading",t("ตาราง 2D Prefix Sum","2D Prefix Sum table"));
  const prefixNote=element("p","rs2-note",t(
    "prefix[r][c] คือผลรวมของเมทริกซ์ตั้งแต่ (0,0) ถึง (r−1,c−1) · แถวแรกและคอลัมน์แรกเป็น 0",
    "prefix[r][c] sums the matrix from (0,0) through (r−1,c−1) · the first row and column are 0."
  ));
  const prefixScroll=element("div","rs2-prefix-scroll");
  const prefixView=element("div","rs2-prefix-grid");
  prefixScroll.append(prefixView);
  const stepPanel=element("section","rs2-step-panel");
  const progress=element("p","rs2-progress");
  const stepMessage=element("p","rs2-step-message");
  stepPanel.append(progress,stepMessage);
  const queryPanel=element("section","rs2-query-panel");
  const queryHeading=element("h3","",t("ถามผลรวมกรอบ","Rectangle query"));
  const queryInfo=element("p","rs2-query-info");
  const formula=element("p","rs2-formula");
  queryPanel.append(queryHeading,queryInfo,formula);
  shell.board.append(matrixHeading,matrixView,prefixHeading,prefixNote,prefixScroll,stepPanel,queryPanel);

  sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก","Key idea"),
    t("ผลรวมจาก prefix สี่มุม","Four-corner prefix sum"),
    t(
      "สำหรับกรอบ [r1,c1] ถึง [r2,c2] ใช้ prefix[r2+1][c2+1] − prefix[r1][c2+1] − prefix[r2+1][c1] + prefix[r1][c1] เพื่อหักส่วนเกินที่ซ้ำออก",
      "For [r1,c1] through [r2,c2], use prefix[r2+1][c2+1] − prefix[r1][c2+1] − prefix[r2+1][c1] + prefix[r1][c1] to remove the extra areas."
    )
  );
  gridDimensionsControl(shell.sidebar,{
    rows,
    cols,
    minRows:2,
    maxRows:8,
    minCols:2,
    maxCols:8,
    onApply:(nextRows,nextCols)=>{
      rows=nextRows;
      cols=nextCols;
      randomizeMatrix();
    },
  });
  randomSizeLimitControl(shell.sidebar,{
    label:t("ค่าสัมบูรณ์สูงสุดของเซลล์","Maximum absolute cell value"),
    min:1,
    max:50,
    initial:valueLimit,
    onApply:(limit)=>{
      valueLimit=limit;
      randomizeMatrix();
    },
  });

  const nextButton=actionButton(t("สร้าง Prefix ช่องถัดไป","Build next prefix cell"),buildNextPrefix,"button-primary");
  const queryButton=actionButton(t("คำนวณผลรวมกรอบ","Calculate rectangle sum"),calculateRectangle,"button-outline");
  const restartButton=actionButton(t("เริ่ม Prefix ใหม่","Restart prefixes"),restart,"button-outline");
  const randomButton=actionButton(t("สุ่มเมทริกซ์ใหม่","Random matrix"),randomizeMatrix,"button-secondary");
  shell.actions.append(nextButton,queryButton,restartButton,randomButton);

  function initializePrefix(){
    prefix=Array.from({length:rows+1},(_,row)=>Array.from({length:cols+1},(_,col)=>row===0||col===0?0:null));
    builtCount=0;
    firstCorner=null;
    secondCorner=null;
    queryResult=null;
    lastStepMessage=t(
      "เริ่มจากแถวและคอลัมน์ศูนย์ ซึ่งมีค่าเป็น 0 เพื่อให้สูตรคำนวณขอบเมทริกซ์ได้ง่าย",
      "Start with the zero row and column. They make the prefix formula work at the matrix edges."
    );
    clearFeedback(shell);
    setStatus(shell,lastStepMessage);
    render();
  }

  function randomizeMatrix(){
    grid=Array.from({length:rows},()=>Array.from({length:cols},()=>randomInteger(-valueLimit,valueLimit)));
    initializePrefix();
  }

  function restart(){initializePrefix();}

  function buildNextPrefix(){
    if(builtCount>=rows*cols)return;
    const row=Math.floor(builtCount/cols);
    const col=builtCount%cols;
    const top=prefix[row][col+1];
    const left=prefix[row+1][col];
    const overlap=prefix[row][col];
    const value=grid[row][col];
    const total=value+top+left-overlap;
    prefix[row+1][col+1]=total;
    builtCount+=1;
    queryResult=null;
    lastStepMessage=t(
      `prefix[${row+1}][${col+1}] = nums[${row}][${col}] + prefix[${row}][${col+1}] + prefix[${row+1}][${col}] − prefix[${row}][${col}] = ${value} + (${top}) + (${left}) − (${overlap}) = ${total}`,
      `prefix[${row+1}][${col+1}] = nums[${row}][${col}] + prefix[${row}][${col+1}] + prefix[${row+1}][${col}] − prefix[${row}][${col}] = ${value} + (${top}) + (${left}) − (${overlap}) = ${total}`
    );
    if(builtCount===rows*cols){
      lastStepMessage+=t(" · สร้างครบแล้ว เลือกมุมตรงข้ามสองมุมเพื่อถามผลรวม"," · Prefixes are ready. Select two opposite corners to query a rectangle.");
    }
    setStatus(shell,lastStepMessage,builtCount===rows*cols?"success":"");
    render();
  }

  function selectCorner(row,col){
    if(builtCount<rows*cols)return;
    if(!firstCorner||secondCorner){
      firstCorner={row,col};
      secondCorner=null;
      queryResult=null;
      clearFeedback(shell);
      lastStepMessage=t(`เลือกมุม (${row}, ${col}) แล้ว เลือกมุมตรงข้าม`,`Corner (${row}, ${col}) selected. Choose the opposite corner.`);
    }else{
      secondCorner={row,col};
      queryResult=null;
      clearFeedback(shell);
      lastStepMessage=t(
        `เลือกมุม (${row}, ${col}) แล้ว กดคำนวณผลรวมกรอบ`,
        `Corner (${row}, ${col}) selected. Calculate the rectangle sum.`
      );
    }
    setStatus(shell,lastStepMessage);
    render();
  }

  function normalizedRectangle(){
    if(!firstCorner||!secondCorner)return null;
    return {
      top:Math.min(firstCorner.row,secondCorner.row),
      left:Math.min(firstCorner.col,secondCorner.col),
      bottom:Math.max(firstCorner.row,secondCorner.row),
      right:Math.max(firstCorner.col,secondCorner.col),
    };
  }

  function calculateRectangle(){
    if(builtCount!==rows*cols)return;
    const rectangle=normalizedRectangle();
    if(!rectangle)return;
    const {top,left,bottom,right}=rectangle;
    const bottomRight=prefix[bottom+1][right+1];
    const above=prefix[top][right+1];
    const leftArea=prefix[bottom+1][left];
    const overlap=prefix[top][left];
    const sum=bottomRight-above-leftArea+overlap;
    queryResult={...rectangle,bottomRight,above,leftArea,overlap,sum};
    lastStepMessage=t("ใช้ prefix สี่มุม บวกพื้นที่ทับซ้อนกลับหนึ่งครั้ง","Combine the four prefix corners, adding the overlap back once.");
    setStatus(shell,lastStepMessage,"success");
    showFeedback(shell,"success",t(
      `ผลรวมกรอบคือ ${sum}`,
      `Rectangle sum is ${sum}.`
    ));
    render();
  }

  function renderMatrix(){
    matrixView.style.setProperty("--rs2-cols",String(cols));
    matrixView.replaceChildren();
    const rectangle=normalizedRectangle();
    for(let row=0;row<rows;row++){
      for(let col=0;col<cols;col++){
        const classes=["rs2-cell"];
        if(builtCount>row*cols+col)classes.push("is-built");
        if(builtCount<rows*cols&&builtCount===row*cols+col)classes.push("is-next");
        if(rectangle&&row>=rectangle.top&&row<=rectangle.bottom&&col>=rectangle.left&&col<=rectangle.right)classes.push("is-in-range");
        if(firstCorner?.row===row&&firstCorner?.col===col)classes.push("is-first-corner");
        if(secondCorner?.row===row&&secondCorner?.col===col)classes.push("is-second-corner");
        const cell=actionButton("",()=>selectCorner(row,col),"button-outline");
        cell.classList.add(...classes);
        cell.disabled=builtCount<rows*cols;
        cell.setAttribute("aria-label",t(
          `แถว ${row} คอลัมน์ ${col} ค่า ${grid[row][col]}`,
          `Row ${row}, column ${col}, value ${grid[row][col]}`
        ));
        cell.append(element("span","rs2-index",`[${row},${col}]`),element("strong","rs2-value",String(grid[row][col])));
        matrixView.append(cell);
      }
    }
  }

  function renderPrefix(){
    prefixView.style.setProperty("--rs2-prefix-cols",String(cols+1));
    prefixView.replaceChildren();
    for(let row=0;row<=rows;row++){
      for(let col=0;col<=cols;col++){
        const classes=["rs2-prefix-cell"];
        const value=prefix[row][col];
        if(value!==null)classes.push("is-built");
        if(queryResult){
          if(row===queryResult.bottom+1&&col===queryResult.right+1)classes.push("is-bottom-right");
          if(row===queryResult.top&&col===queryResult.right+1)classes.push("is-above");
          if(row===queryResult.bottom+1&&col===queryResult.left)classes.push("is-left-area");
          if(row===queryResult.top&&col===queryResult.left)classes.push("is-overlap");
        }
        const cell=element("div",classes.join(" "));
        cell.append(
          element("span","rs2-index",`p[${row}][${col}]`),
          element("strong","rs2-value",value===null?"—":String(value))
        );
        prefixView.append(cell);
      }
    }
  }

  function render(){
    renderMatrix();
    renderPrefix();
    progress.textContent=t(
      `สร้างแล้ว ${builtCount} จาก ${rows*cols} ช่อง`,
      `Built ${builtCount} of ${rows*cols} prefix cells`
    );
    stepMessage.textContent=lastStepMessage;
    nextButton.disabled=builtCount===rows*cols;
    queryButton.disabled=builtCount!==rows*cols||!secondCorner||queryResult!==null;

    if(builtCount<rows*cols){
      queryInfo.textContent=t("สร้างตาราง Prefix ให้ครบก่อน แล้วค่อยเลือกมุมกรอบ","Build the prefix table before selecting rectangle corners.");
    }else if(!firstCorner){
      queryInfo.textContent=t("เลือกมุมตรงข้ามสองมุมในเมทริกซ์","Select two opposite corners in the matrix.");
    }else if(!secondCorner){
      queryInfo.textContent=t(`เลือกมุมแรก (${firstCorner.row}, ${firstCorner.col}) แล้ว เลือกมุมที่สอง`,`First corner (${firstCorner.row}, ${firstCorner.col}) selected. Choose the second corner.`);
    }else{
      const rectangle=normalizedRectangle();
      queryInfo.textContent=t(
        `กรอบที่เลือก: [${rectangle.top}, ${rectangle.left}] ถึง [${rectangle.bottom}, ${rectangle.right}]`,
        `Selected rectangle: [${rectangle.top}, ${rectangle.left}] through [${rectangle.bottom}, ${rectangle.right}]`
      );
    }

    formula.hidden=!queryResult;
    if(queryResult){
      formula.textContent=`prefix[${queryResult.bottom+1}][${queryResult.right+1}] − prefix[${queryResult.top}][${queryResult.right+1}] − prefix[${queryResult.bottom+1}][${queryResult.left}] + prefix[${queryResult.top}][${queryResult.left}] = ${queryResult.bottomRight} − (${queryResult.above}) − (${queryResult.leftArea}) + (${queryResult.overlap}) = ${queryResult.sum}`;
    }
  }

  initializePrefix();
}
function mountIntervals(root){
  const MIN_STREAM_LENGTH=3;
  const MAX_STREAM_LENGTH=20;
  const MAX_VALUE_MAGNITUDE=30;
  const shell=createGameShell(root,{
    title:t("รวมเลขเป็นช่วงต่อเนื่อง","Data Stream as Disjoint Intervals"),
    description:t("รับตัวเลขทีละตัว แล้วดูว่าค่าใหม่สร้าง ขยาย หรือเชื่อมช่วงที่ติดกันอย่างไร","Add one number at a time and see whether it creates, extends, or joins adjacent intervals."),
  });
  let stream=[1,3,7,2,6,4,5,3];
  let cursor=0;
  let values=new Set();
  let lastAction=null;
  let maxStreamLength=12;
  let valueLimit=12;
  const streamView=element("div","dsi-stream");
  const progress=element("p","dsi-progress");
  const intervalsView=element("div","dsi-intervals");
  intervalsView.setAttribute("role","list");
  intervalsView.setAttribute("aria-label",t("ช่วงตัวเลขที่ไม่ทับกัน","Disjoint number intervals"));
  const stepPanel=element("section","dsi-step-panel");
  const streamHeading=element("h3","",t("ลำดับข้อมูล","Incoming stream"));
  const intervalsHeading=element("h3","",t("ช่วงที่สรุปได้","Summary intervals"));
  shell.board.append(streamHeading,streamView,progress,intervalsHeading,intervalsView,stepPanel);
  const field=labelledInput(t(`เพิ่มค่าเอง (${ -MAX_VALUE_MAGNITUDE} ถึง ${MAX_VALUE_MAGNITUDE})`,`Add custom value (${ -MAX_VALUE_MAGNITUDE} to ${MAX_VALUE_MAGNITUDE})`),{
    type:"number",value:5,min:-MAX_VALUE_MAGNITUDE,max:MAX_VALUE_MAGNITUDE,step:1,
  });
  shell.board.append(field.label);
  const nextButton=actionButton(t("เพิ่มค่าถัดไป","Add next value"),next,"button-primary");
  shell.actions.append(
    nextButton,
    actionButton(t("เพิ่มค่าที่กรอก","Add custom value"),custom,"button-outline"),
    actionButton(t("เริ่มใหม่","Restart"),reset,"button-secondary"),
  );
  sidePanel(
    shell.sidebar,
    t("ทำไมช่วงถึงรวมกัน","Why intervals merge"),
    t("เช็กเพื่อนบ้านก่อนและหลัง","Check the neighbors"),
    t("ถ้าค่า x มี x−1 หรือ x+1 อยู่แล้ว จะขยายหรือเชื่อมช่วงเดิม ถ้ามีอยู่แล้วจะไม่เปลี่ยนช่วง","If x−1 or x+1 is already present, extend or join an interval. Adding a duplicate leaves the intervals unchanged."),
  );
  const settings=settingsPanel(shell.sidebar,t("ตั้งค่าการสุ่ม","Randomization"),t("สุ่มลำดับข้อมูล","Random stream"));
  const countField=labelledInput(t(`จำนวนค่าสูงสุด (${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH})`,`Maximum stream length (${MIN_STREAM_LENGTH}–${MAX_STREAM_LENGTH})`),{
    type:"number",value:maxStreamLength,min:MIN_STREAM_LENGTH,max:MAX_STREAM_LENGTH,step:1,
  });
  const limitField=labelledInput(t(`ค่าสุ่มอยู่ระหว่าง −x ถึง x (1–${MAX_VALUE_MAGNITUDE})`,`Random values range from −x to x (1–${MAX_VALUE_MAGNITUDE})`),{
    type:"number",value:valueLimit,min:1,max:MAX_VALUE_MAGNITUDE,step:1,
  });
  const settingHint=element("p","module-side-description setting-range",t("สุ่มจำนวนข้อมูลไม่เกินเพดาน และสุ่มค่าติดลบหรือบวกในช่วงที่เลือก","Randomizes up to the selected number of values within the chosen positive and negative range."));
  const randomButton=actionButton(t("ใช้ค่าและสุ่มใหม่","Apply and randomize"),randomize,"button-outline");
  settings.append(countField.label,limitField.label,settingHint,randomButton);
  countField.input.addEventListener("input",()=>countField.input.setCustomValidity(""));
  limitField.input.addEventListener("input",()=>limitField.input.setCustomValidity(""));
  render();

  function getIntervals(){
    const sorted=[...values].sort((a,b)=>a-b);
    const result=[];
    for(const value of sorted){
      const last=result.at(-1);
      if(last&&value===last[1]+1)last[1]=value;
      else result.push([value,value]);
    }
    return result;
  }

  function render(){
    streamView.replaceChildren(...stream.map((value,index)=>{
      const state=index<cursor?"is-processed":index===cursor?"is-next":"";
      const token=element("span",`dsi-token ${state}`,String(value));
      token.setAttribute("aria-label",t(
        `${value}${index<cursor?" เพิ่มแล้ว":index===cursor?" ค่าถัดไป":" รออยู่"}`,
        `${value}${index<cursor?" added":index===cursor?" next":" waiting"}`,
      ));
      return token;
    }));
    progress.textContent=t(
      `เพิ่มจากสตรีมแล้ว ${cursor}/${stream.length} ค่า · มีค่าที่ไม่ซ้ำ ${values.size} ค่า`,
      `${cursor}/${stream.length} stream values added · ${values.size} distinct values`,
    );
    const ranges=getIntervals();
    intervalsView.replaceChildren();
    if(!ranges.length){
      const empty=element("p","dsi-empty",t("ยังไม่มีช่วง — เพิ่มค่าตัวแรกเพื่อเริ่ม","No intervals yet — add the first value to begin."));
      empty.setAttribute("role","listitem");
      intervalsView.append(empty);
    }
    for(const [start,end] of ranges){
      const interval=element("div",`dsi-interval${lastAction&&lastAction.value>=start&&lastAction.value<=end?" is-current":""}`);
      interval.setAttribute("role","listitem");
      interval.setAttribute("aria-label",t(
        start===end?`ช่วง ${start}`:`ช่วง ${start} ถึง ${end}`,
        start===end?`Interval ${start}`:`Interval ${start} through ${end}`,
      ));
      interval.append(element("span","dsi-bracket","["),element("span","dsi-endpoint",String(start)));
      if(start!==end){
        interval.append(element("span","dsi-range-line",""));
        interval.append(element("span","dsi-endpoint",String(end)));
      }
      interval.append(element("span","dsi-bracket","]"));
      intervalsView.append(interval);
    }
    stepPanel.replaceChildren(
      element("p","dsi-step-kicker",lastAction?t("ผลจากการเพิ่มค่าล่าสุด","Latest insertion"):t("เริ่มต้น","Start")),
      element("h3","",lastAction?lastAction.message:t("เซตว่างพร้อมรับค่า","The set is empty and ready for values")),
      element("p","dsi-step-note",lastAction
        ?t(`เพิ่ม ${lastAction.value}${lastAction.source==="custom"?" (ค่าที่กรอก)":" จากสตรีม"} แล้วแสดงช่วงใหม่ด้านบน`,`Added ${lastAction.value}${lastAction.source==="custom"?" (custom value)":" from the stream"}; the updated intervals are shown above.`)
        :t("กดเพิ่มค่าถัดไปเพื่อดูทีละขั้นว่าช่วงเปลี่ยนอย่างไร","Press Add next value to watch the intervals change one step at a time.")),
    );
    nextButton.disabled=cursor===stream.length;
  }

  function insert(value,source){
    const before=getIntervals();
    const duplicate=values.has(value);
    if(!duplicate)values.add(value);
    const after=getIntervals();
    let message;
    if(duplicate){
      message=t(`${value} มีอยู่แล้ว — ช่วงไม่เปลี่ยน`,`${value} is already present — intervals stay the same`);
    }else{
      const leftRange=before.find(([,end])=>end===value-1);
      const rightRange=before.find(([start])=>start===value+1);
      if(leftRange&&rightRange){
        const merged=after.find(([start,end])=>start===leftRange[0]&&end===rightRange[1]);
        message=t(
          `${value} เชื่อม [${leftRange[0]}, ${leftRange[1]}] กับ [${rightRange[0]}, ${rightRange[1]}] เป็น [${merged[0]}, ${merged[1]}]`,
          `${value} bridges [${leftRange[0]}, ${leftRange[1]}] and [${rightRange[0]}, ${rightRange[1]}] into [${merged[0]}, ${merged[1]}]`,
        );
      }else if(leftRange){
        message=t(
          `${value} ต่อช่วง [${leftRange[0]}, ${leftRange[1]}] เป็น [${leftRange[0]}, ${value}]`,
          `${value} extends [${leftRange[0]}, ${leftRange[1]}] to [${leftRange[0]}, ${value}]`,
        );
      }else if(rightRange){
        message=t(
          `${value} ต่อช่วง [${rightRange[0]}, ${rightRange[1]}] เป็น [${value}, ${rightRange[1]}]`,
          `${value} extends [${rightRange[0]}, ${rightRange[1]}] to [${value}, ${rightRange[1]}]`,
        );
      }else{
        message=t(`${value} เริ่มช่วงใหม่ [${value}, ${value}]`,`${value} starts a new interval [${value}, ${value}]`);
      }
    }
    lastAction={value,source,message};
    render();
    setStatus(shell,message,duplicate?"":"success");
  }

  function next(){
    if(cursor>=stream.length)return;
    insert(stream[cursor++],"stream");
    if(cursor===stream.length)setStatus(shell,t("เพิ่มค่าจากสตรีมครบแล้ว","All stream values have been added."),"success");
  }

  function custom(){
    const value=field.input.valueAsNumber;
    const valid=Number.isInteger(value)&&value>=-MAX_VALUE_MAGNITUDE&&value<=MAX_VALUE_MAGNITUDE;
    field.input.setCustomValidity(valid?"":t(
      `ใส่จำนวนเต็มตั้งแต่ ${-MAX_VALUE_MAGNITUDE} ถึง ${MAX_VALUE_MAGNITUDE}`,
      `Enter an integer from ${-MAX_VALUE_MAGNITUDE} to ${MAX_VALUE_MAGNITUDE}.`,
    ));
    if(!field.input.reportValidity())return;
    insert(value,"custom");
  }

  function reset(){
    cursor=0;
    values=new Set();
    lastAction=null;
    clearFeedback(shell);
    render();
    setStatus(shell,t("เริ่มใหม่แล้ว เพิ่มค่าถัดไปเพื่อดูการรวมช่วง","Restarted. Add the next value to watch the intervals merge."));
  }

  function randomize(){
    const count=countField.input.valueAsNumber;
    const limit=limitField.input.valueAsNumber;
    const validCount=Number.isInteger(count)&&count>=MIN_STREAM_LENGTH&&count<=MAX_STREAM_LENGTH;
    const validLimit=Number.isInteger(limit)&&limit>=1&&limit<=MAX_VALUE_MAGNITUDE;
    countField.input.setCustomValidity(validCount?"":t(
      `ใส่จำนวนเต็มตั้งแต่ ${MIN_STREAM_LENGTH} ถึง ${MAX_STREAM_LENGTH}`,
      `Enter an integer from ${MIN_STREAM_LENGTH} to ${MAX_STREAM_LENGTH}.`,
    ));
    limitField.input.setCustomValidity(validLimit?"":t(
      `ใส่จำนวนเต็มตั้งแต่ 1 ถึง ${MAX_VALUE_MAGNITUDE}`,
      `Enter an integer from 1 to ${MAX_VALUE_MAGNITUDE}.`,
    ));
    if(!countField.input.reportValidity()||!limitField.input.reportValidity())return;
    maxStreamLength=count;
    valueLimit=limit;
    stream=Array.from({length:randomInteger(MIN_STREAM_LENGTH,maxStreamLength)},()=>randomInteger(-valueLimit,valueLimit));
    reset();
  }
}
