import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, settingsPanel, showFeedback, sidePanel, t } from "./shared.js";

const MIN_SIZE=2;
const MAX_SIZE=12;
const MIN_GAP=1;
const MAX_GAP=15;

export function mount(root){
  const shell=createGameShell(root,{
    title:t("ค่าที่ k ในเมทริกซ์เรียง","Kth Smallest Element in a Sorted Matrix"),
    description:t("ค้นหาค่าที่ k จากน้อยไปมาก โดยดึงค่าที่น้อยที่สุดจากแถวที่ยังเหลือทีละค่า","Find the kth smallest value by repeatedly extracting the smallest remaining value from the sorted rows."),
  });
  let size=5;
  let rank=11;
  let gapLimit=9;
  let matrix=makeMatrix(size,gapLimit);
  let heap=[];
  let extracted=[];
  let lastStep=null;
  const sizeField=labelledInput(t(`ขนาดเมทริกซ์ (${MIN_SIZE}–${MAX_SIZE})`,`Matrix size (${MIN_SIZE}–${MAX_SIZE})`),{
    type:"number",value:size,min:MIN_SIZE,max:MAX_SIZE,step:1,
  });
  const rankField=labelledInput(t("อันดับ k","Rank k"),{type:"number",value:rank,min:1,max:size*size,step:1});
  const progress=element("p","ksm-progress");
  const explanation=element("section","ksm-explanation");
  const heapHeading=element("h3","",t("Min-heap: แถวแรกของแต่ละแถว","Min-heap: row frontiers"));
  const heapNote=element("p","ksm-note",t("ช่องแรกคือ root ซึ่งมีค่าน้อยที่สุด ส่วนช่องอื่นเรียงตามกติกา heap","The first item is the root, the smallest value. Other items follow the heap invariant, not full sort order."));
  const heapView=element("div","ksm-heap");
  heapView.setAttribute("role","list");
  heapView.setAttribute("aria-label",t("สมาชิกใน min-heap","Min-heap entries"));
  const extractedHeading=element("h3","",t("ค่าที่ดึงออกมาแล้ว","Extracted values"));
  const extractedView=element("div","ksm-extracted");
  const matrixHeading=element("h3","",t("เมทริกซ์","Matrix"));
  const board=element("div","ksm-matrix");
  board.setAttribute("role","grid");
  board.setAttribute("aria-label",t("เมทริกซ์เรียงจากซ้ายไปขวาและบนลงล่าง","Matrix sorted left-to-right and top-to-bottom"));
  const matrixViewport=element("div","ksm-matrix-viewport");
  matrixViewport.append(board);
  shell.board.append(
    sizeField.label,rankField.label,progress,explanation,
    heapHeading,heapNote,heapView,extractedHeading,extractedView,matrixHeading,matrixViewport,
  );
  const nextButton=actionButton(t("ดึงค่าน้อยสุด (ขั้นถัดไป)","Extract minimum (next step)"),nextStep,"button-primary");
  const restartButton=actionButton(t("เริ่มค้นหาใหม่","Restart search"),restart,"button-outline");
  shell.actions.append(nextButton,restartButton);
  sidePanel(
    shell.sidebar,
    t("ไอเดียหลัก","Key idea"),
    t("รวมแถวที่เรียงแล้วด้วย min-heap","Merge sorted rows with a min-heap"),
    t(
      "ใส่ค่าต้นแถวทุกแถวลง heap แล้วดึง root ออกทีละค่า หลังดึงออกให้ใส่ค่าถัดไปจากแถวนั้น อันดับที่ k ที่ดึงออกมาคือคำตอบ",
      "Put the first value of every row in the heap. Extract its root, then add the next value from that row. The kth extracted value is the answer.",
    ),
  );
  const settings=settingsPanel(shell.sidebar,t("ตั้งค่าการสุ่ม","Randomization"),t("สุ่มเมทริกซ์และอันดับ","Randomize matrix and rank"));
  const sizeLimitField=labelledInput(t(`ขนาดสุ่มสูงสุด (${MIN_SIZE+1}–${MAX_SIZE})`,`Maximum random size (${MIN_SIZE+1}–${MAX_SIZE})`),{
    type:"number",value:8,min:MIN_SIZE+1,max:MAX_SIZE,step:1,
  });
  const gapField=labelledInput(t(`ผลต่างระหว่างค่า (1–${MAX_GAP})`,`Maximum value gap (1–${MAX_GAP})`),{
    type:"number",value:gapLimit,min:MIN_GAP,max:MAX_GAP,step:1,
  });
  const randomHint=element("p","module-side-description setting-range",t(
    "สุ่มขนาดตั้งแต่ 3 ถึงเพดาน สุ่มช่องว่างระหว่างค่า และเลือก k ตั้งแต่ 1 ถึง n²",
    "Randomizes size from 3 through the limit, value gaps, and k from 1 through n².",
  ));
  const randomButton=actionButton(t("ใช้เพดานและสุ่มใหม่","Apply limits and randomize"),randomize,"button-outline");
  settings.append(sizeLimitField.label,gapField.label,randomHint,randomButton);
  sizeField.input.addEventListener("input",()=>{
    sizeField.input.setCustomValidity("");
    const nextSize=sizeField.input.valueAsNumber;
    if(Number.isInteger(nextSize)&&nextSize>=MIN_SIZE&&nextSize<=MAX_SIZE)rankField.input.max=String(nextSize*nextSize);
  });
  rankField.input.addEventListener("input",()=>rankField.input.setCustomValidity(""));
  sizeLimitField.input.addEventListener("input",()=>sizeLimitField.input.setCustomValidity(""));
  gapField.input.addEventListener("input",()=>gapField.input.setCustomValidity(""));
  resetSearch();

  function makeMatrix(n,maxGap){
    const result=Array.from({length:n},()=>Array(n).fill(0));
    result[0][0]=randomInteger(-20,20);
    for(let row=0;row<n;row++){
      for(let col=0;col<n;col++){
        if(row===0&&col===0)continue;
        const above=row>0?result[row-1][col]:-Infinity;
        const left=col>0?result[row][col-1]:-Infinity;
        result[row][col]=Math.max(above,left)+randomInteger(MIN_GAP,maxGap);
      }
    }
    return result;
  }

  function compare(a,b){
    return a.value-b.value||a.row-b.row||a.col-b.col;
  }

  function heapPush(node){
    heap.push(node);
    let index=heap.length-1;
    while(index>0){
      const parent=Math.floor((index-1)/2);
      if(compare(heap[parent],heap[index])<=0)break;
      [heap[parent],heap[index]]=[heap[index],heap[parent]];
      index=parent;
    }
  }

  function heapPop(){
    const minimum=heap[0];
    const last=heap.pop();
    if(heap.length){
      heap[0]=last;
      let index=0;
      while(true){
        const left=index*2+1;
        const right=left+1;
        let smallest=index;
        if(left<heap.length&&compare(heap[left],heap[smallest])<0)smallest=left;
        if(right<heap.length&&compare(heap[right],heap[smallest])<0)smallest=right;
        if(smallest===index)break;
        [heap[index],heap[smallest]]=[heap[smallest],heap[index]];
        index=smallest;
      }
    }
    return minimum;
  }

  function resetSearch(){
    heap=[];
    extracted=[];
    lastStep=null;
    for(let row=0;row<size;row++)heapPush({value:matrix[row][0],row,col:0});
    clearFeedback(shell);
    setStatus(shell,t("ใส่ค่าต้นแถวทั้ง n แถวลง heap แล้ว เริ่มดึงค่าน้อยสุดได้เลย","The first value from each of the n rows is in the heap. Start extracting the minimum."));
    render();
  }

  function render(){
    progress.textContent=t(
      `ดึงแล้ว ${extracted.length}/${rank} ค่า · หาอันดับที่ ${rank}`,
      `${extracted.length}/${rank} values extracted · finding rank ${rank}`,
    );
    nextButton.disabled=extracted.length===rank;
    renderExplanation();
    heapView.replaceChildren(...heap.map((node,index)=>{
      const entry=element("div",`ksm-heap-entry${index===0?" is-minimum":""}`);
      entry.setAttribute("role","listitem");
      entry.setAttribute("aria-label",t(
        `${index===0?"ค่าน้อยสุด ":""}${node.value} จากแถว ${node.row+1}, คอลัมน์ ${node.col+1}`,
        `${index===0?"Minimum: ":""}${node.value} from row ${node.row+1}, column ${node.col+1}`,
      ));
      entry.append(element("strong","",String(node.value)),element("span","ksm-coordinate",`r${node.row+1}, c${node.col+1}`));
      return entry;
    }));
    extractedView.replaceChildren(...(extracted.length
      ?extracted.map((node,index)=>element("span","ksm-extracted-value",`${index+1}: ${node.value}`))
      :[element("span","ksm-empty",t("ยังไม่มีค่า","No values yet"))]));
    board.style.setProperty("--ksm-size",String(size));
    board.replaceChildren(...matrix.flatMap((row,rowIndex)=>row.map((value,colIndex)=>{
      const rankIndex=extracted.findIndex((node)=>node.row===rowIndex&&node.col===colIndex);
      const isMinimum=heap[0]?.row===rowIndex&&heap[0]?.col===colIndex;
      const cell=element("div",`ksm-cell${rankIndex>=0?" is-extracted":""}${isMinimum?" is-minimum":""}${lastStep?.row===rowIndex&&lastStep?.col===colIndex?" is-current":""}`);
      cell.setAttribute("role","gridcell");
      cell.setAttribute("aria-label",t(
        `แถว ${rowIndex+1} คอลัมน์ ${colIndex+1} ค่า ${value}${rankIndex>=0?`, ลำดับที่ ${rankIndex+1}`:isMinimum?", ค่าน้อยสุดถัดไป":""}`,
        `Row ${rowIndex+1}, column ${colIndex+1}, value ${value}${rankIndex>=0?`, rank ${rankIndex+1}`:isMinimum?", next minimum":""}`,
      ));
      cell.append(element("strong","ksm-cell-value",String(value)));
      if(rankIndex>=0)cell.append(element("span","ksm-cell-rank",`#${rankIndex+1}`));
      else if(isMinimum)cell.append(element("span","ksm-cell-rank",t("ถัดไป","next")));
      return cell;
    })));
  }

  function renderExplanation(){
    if(!lastStep){
      explanation.replaceChildren(
        element("p","ksm-kicker",t("เริ่มต้น","Start")),
        element("h3","",t(`heap root = ${heap[0]?.value}`,`heap root = ${heap[0]?.value}`)),
        element("p","ksm-note",t(
          "แต่ละแถวเรียงจากน้อยไปมาก ดังนั้นค่าถัดไปของแถวจะไม่น้อยกว่าค่าที่อยู่ใน heap แล้ว",
          "Each row is sorted, so its next value cannot be smaller than the value already in the heap.",
        )),
      );
    }else if(extracted.length===rank){
      explanation.replaceChildren(
        element("p","ksm-kicker",t("เจออันดับที่ต้องการแล้ว","Found the requested rank")),
        element("h3","",t(`อันดับที่ ${rank} คือ ${lastStep.value}`,`The ${rank}${ordinalSuffix(rank)} smallest value is ${lastStep.value}`)),
        element("p","ksm-note",t(
          `ดึงค่าที่น้อยที่สุดออกมา ${rank} ครั้ง ค่าสุดท้ายที่ดึงออกมาคือคำตอบ`,
          `After extracting the minimum ${rank} times, the last extracted value is the answer.`,
        )),
      );
    }else{
      explanation.replaceChildren(
        element("p","ksm-kicker",t(`ขั้นที่ ${extracted.length} จาก ${rank}`,`Step ${extracted.length} of ${rank}`)),
        element("h3","",t(`ดึง ${lastStep.value} จากแถว ${lastStep.row+1}`,`Extract ${lastStep.value} from row ${lastStep.row+1}`)),
        element("p","ksm-equation",lastStep.nextValue===null
          ?t(`แถวนั้นจบแล้ว · heap ใหม่มี ${heap.length} ค่า`,`That row is exhausted · the heap now has ${heap.length} values`)
          :t(`เพิ่มค่าถัดไป ${lastStep.nextValue} จากแถว ${lastStep.row+1} เข้า heap`,`Push the next value ${lastStep.nextValue} from row ${lastStep.row+1} into the heap`)),
        element("p","ksm-note",t(
          `จึงได้ค่าลำดับที่ ${extracted.length} เป็น ${lastStep.value} · root ถัดไปคือ ${heap[0]?.value}`,
          `This is value ${extracted.length} in sorted order: ${lastStep.value} · the next root is ${heap[0]?.value}.`,
        )),
      );
    }
  }

  function readParameters(){
    const nextSize=sizeField.input.valueAsNumber;
    const nextRank=rankField.input.valueAsNumber;
    const validSize=Number.isInteger(nextSize)&&nextSize>=MIN_SIZE&&nextSize<=MAX_SIZE;
    const validRank=Number.isInteger(nextRank)&&nextRank>=1&&nextRank<=nextSize*nextSize;
    sizeField.input.setCustomValidity(validSize?"":t(
      `ใส่ขนาดจำนวนเต็มตั้งแต่ ${MIN_SIZE} ถึง ${MAX_SIZE}`,
      `Enter an integer size from ${MIN_SIZE} to ${MAX_SIZE}.`,
    ));
    rankField.input.setCustomValidity(validRank?"":t(
      `ใส่ k ตั้งแต่ 1 ถึง ${Number.isInteger(nextSize)?nextSize*nextSize:"n²"}`,
      `Enter k from 1 to ${Number.isInteger(nextSize)?nextSize*nextSize:"n²"}.`,
    ));
    if(!sizeField.input.reportValidity()||!rankField.input.reportValidity())return false;
    if(nextSize!==size){
      size=nextSize;
      matrix=makeMatrix(size,gapLimit);
      rank=nextRank;
      rankField.input.max=String(size*size);
      resetSearch();
    }else if(nextRank!==rank){
      rank=nextRank;
      resetSearch();
    }
    return true;
  }

  function nextStep(){
    if(!readParameters()||extracted.length>=rank)return;
    const minimum=heapPop();
    const nextCol=minimum.col+1;
    let nextValue=null;
    if(nextCol<size){
      nextValue=matrix[minimum.row][nextCol];
      heapPush({value:nextValue,row:minimum.row,col:nextCol});
    }
    extracted.push(minimum);
    lastStep={...minimum,nextValue};
    render();
    if(extracted.length===rank){
      const message=t(`พบค่าลำดับที่ ${rank}: ${minimum.value}`,`Found rank ${rank}: ${minimum.value}`);
      setStatus(shell,message,"success");
      showFeedback(shell,"success",message);
    }else{
      setStatus(shell,t(
        `ดึง ${minimum.value} แล้ว ค่า heap ที่น้อยสุดถัดไปคือ ${heap[0]?.value}`,
        `Extracted ${minimum.value}; next heap minimum is ${heap[0]?.value}.`,
      ));
    }
  }

  function restart(){
    if(!readParameters())return;
    resetSearch();
  }

  function randomize(){
    const maxSize=sizeLimitField.input.valueAsNumber;
    const maxGap=gapField.input.valueAsNumber;
    const validSize=Number.isInteger(maxSize)&&maxSize>=MIN_SIZE+1&&maxSize<=MAX_SIZE;
    const validGap=Number.isInteger(maxGap)&&maxGap>=MIN_GAP&&maxGap<=MAX_GAP;
    sizeLimitField.input.setCustomValidity(validSize?"":t(
      `ใส่ขนาดจำนวนเต็มตั้งแต่ ${MIN_SIZE+1} ถึง ${MAX_SIZE}`,
      `Enter an integer size from ${MIN_SIZE+1} to ${MAX_SIZE}.`,
    ));
    gapField.input.setCustomValidity(validGap?"":t(
      `ใส่ผลต่างจำนวนเต็มตั้งแต่ ${MIN_GAP} ถึง ${MAX_GAP}`,
      `Enter an integer gap from ${MIN_GAP} to ${MAX_GAP}.`,
    ));
    if(!sizeLimitField.input.reportValidity()||!gapField.input.reportValidity())return;
    size=randomInteger(MIN_SIZE+1,maxSize);
    gapLimit=maxGap;
    rank=randomInteger(1,size*size);
    matrix=makeMatrix(size,gapLimit);
    sizeField.input.value=String(size);
    rankField.input.max=String(size*size);
    rankField.input.value=String(rank);
    resetSearch();
  }
}

function ordinalSuffix(value){
  if(value%100>=11&&value%100<=13)return "th";
  if(value%10===1)return "st";
  if(value%10===2)return "nd";
  if(value%10===3)return "rd";
  return "th";
}
