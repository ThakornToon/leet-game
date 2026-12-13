import {actionButton,clearFeedback,createGameShell,element,labelledInput,randomInteger,setStatus,showFeedback,sidePanel,settingsPanel,renderDpWorksheet,t} from "./shared.js";
const id=Number(new URLSearchParams(location.search).get("problem"));
const names={122:"Best Time to Buy and Sell Stock II",123:"Best Time to Buy and Sell Stock III",188:"Best Time to Buy and Sell Stock IV",309:"Best Time to Buy and Sell Stock with Cooldown",714:"Best Time to Buy and Sell Stock with Transaction Fee",198:"House Robber",213:"House Robber II",279:"Perfect Squares",300:"Longest Increasing Subsequence",343:"Integer Break",377:"Combination Sum IV",416:"Partition Equal Subset Sum",494:"Target Sum",518:"Coin Change II",746:"Min Cost Climbing Stairs",877:"Stone Game",1025:"Divisor Game",1049:"Last Stone Weight II",1155:"Dice Roll Target Sum",1510:"Stone Game IV",486:"Predict the Winner"};
const MIN_SQUARES_TARGET=1;
const MAX_SQUARES_TARGET=50;

function mountPerfectSquares(root){
  const shell=createGameShell(root,{
    title:t("Perfect Squares — ค่อย ๆ เติมตาราง DP","Perfect Squares — build the DP table"),
    description:t("หาจำนวนกำลังสองสมบูรณ์ให้น้อยที่สุดที่บวกกันได้ n กดขั้นถัดไปเพื่อดูวิธีคำนวณทีละยอด","Find the fewest perfect squares that sum to n. Press Next step to see how each total is calculated."),
  });
  let target=12;
  let computed=0;
  let dp=[];
  let chosenSquare=[];
  let currentChoices=[];
  const targetField=labelledInput(t(`เป้าหมาย n (${MIN_SQUARES_TARGET}–${MAX_SQUARES_TARGET})`,`Target n (${MIN_SQUARES_TARGET}–${MAX_SQUARES_TARGET})`),{
    type:"number",value:target,min:MIN_SQUARES_TARGET,max:MAX_SQUARES_TARGET,step:1,
  });
  const progress=element("p","ps-progress");
  const explanation=element("section","ps-explanation");
  const tableTitle=element("h3","",t("ตารางคำตอบย่อย","Subproblem table"));
  const tableNote=element("p","ps-note",t("แต่ละช่องบอกจำนวนกำลังสองน้อยที่สุดที่รวมได้ยอดนั้น · — คือยังไม่คำนวณ","Each cell shows the fewest squares needed for that total · — means not calculated yet."));
  const table=element("div","ps-dp-grid");
  table.setAttribute("role","list");
  table.setAttribute("aria-label",t("ตารางจำนวนกำลังสองขั้นต่ำ","Minimum-square-count table"));
  shell.board.append(targetField.label,progress,explanation,tableTitle,tableNote,table);

  const nextButton=actionButton(t("ขั้นถัดไป","Next step"),nextStep,"button-primary");
  const resetButton=actionButton(t("เริ่มคำนวณใหม่","Restart"),restartWalk,"button-outline");
  shell.actions.append(nextButton,resetButton);
  sidePanel(
    shell.sidebar,
    t("ไอเดียหลัก","Key idea"),
    t("ลองเติมยอดทีละ 1","Build one total at a time"),
    t("สำหรับยอด i ให้ลองลบกำลังสองทุกค่า แล้วบวก 1 ช่องที่เหลือเป็นยอดย่อยที่เคยคำนวณแล้ว เลือกจำนวนช่องที่น้อยที่สุด","For total i, try subtracting each square and add one square. The remainder is a previously solved total; keep the option using the fewest squares."),
  );
  const settings=settingsPanel(shell.sidebar,t("ตั้งค่าการสุ่ม","Randomization"),t("เพดานเป้าหมาย n","Target limit n"));
  const limitField=labelledInput(t(`สุ่ม n ได้ถึง (${MIN_SQUARES_TARGET}–${MAX_SQUARES_TARGET})`,`Random n up to (${MIN_SQUARES_TARGET}–${MAX_SQUARES_TARGET})`),{
    type:"number",value:30,min:MIN_SQUARES_TARGET,max:MAX_SQUARES_TARGET,step:1,
  });
  const settingHint=element("p","module-side-description setting-range",t("กดปุ่มเพื่อสุ่มเป้าหมายตั้งแต่ 1 ถึงเพดานที่กำหนด","Randomizes a target from 1 through the selected limit."));
  const randomButton=actionButton(t("ใช้เพดานและสุ่ม n","Apply limit and randomize n"),randomizeTarget,"button-outline");
  settings.append(limitField.label,settingHint,randomButton);
  targetField.input.addEventListener("input",()=>{
    targetField.input.setCustomValidity("");
    const value=targetField.input.valueAsNumber;
    if(Number.isInteger(value)&&value>=MIN_SQUARES_TARGET&&value<=MAX_SQUARES_TARGET){
      target=value;
      resetWalk();
    }
  });
  limitField.input.addEventListener("input",()=>limitField.input.setCustomValidity(""));
  resetWalk();

  function resetWalk(){
    computed=0;
    dp=Array(target+1).fill(Infinity);
    dp[0]=0;
    chosenSquare=Array(target+1).fill(0);
    currentChoices=[];
    clearFeedback(shell);
    setStatus(shell,t("เริ่มที่ฐาน dp[0] = 0 แล้วกดขั้นถัดไป","Start from the base case dp[0] = 0, then press Next step."));
    render();
  }

  function render(){
    progress.textContent=t(`คำนวณแล้ว ${computed} จาก ${target} ยอด`,`Computed ${computed} of ${target} totals`);
    nextButton.disabled=computed===target;
    explanation.replaceChildren();
    if(computed===target){
      const parts=[];
      for(let remaining=target;remaining>0;remaining-=chosenSquare[remaining]**2) parts.push(chosenSquare[remaining]**2);
      explanation.append(
        element("p","ps-step-kicker",t("เสร็จแล้ว","Complete")),
        element("h3","",t(`คำตอบ: ${dp[target]} ช่อง`,`Answer: ${dp[target]} squares`)),
        element("p","ps-equation",`${target} = ${parts.join(" + ")}`),
        element("p","ps-note",t("จำนวนช่องนี้น้อยที่สุด เพราะทุกยอดย่อยเลือกค่าที่น้อยที่สุดไว้แล้ว","This uses the fewest squares because every smaller total already stores its minimum.")),
      );
    }else if(computed===0){
      explanation.append(
        element("p","ps-step-kicker",t("เริ่มต้น","Start")),
        element("h3","",t("ฐานของตาราง: dp[0] = 0","Base case: dp[0] = 0")),
        element("p","ps-note",t("ยอด 0 ใช้ 0 ช่อง จากนั้นค่อยคำนวณยอด 1, 2, 3… ทีละยอด","Total 0 needs 0 squares. Next, calculate totals 1, 2, 3… one at a time.")),
      );
    }else{
      explanation.append(
        element("p","ps-step-kicker",t(`ขั้น ${computed} จาก ${target}`,`Step ${computed} of ${target}`)),
        element("h3","",t(`คำนวณยอด ${computed}: เลือกกำลังสองที่ใช้รวมน้อยที่สุด`,`Calculate total ${computed}: choose the fewest squares`)),
        element("p","ps-equation",`dp[${computed}] = min(dp[${computed} − square²] + 1)`),
      );
      const choices=element("div","ps-choices");
      for(const choice of currentChoices){
        const label=`${choice.square**2}: dp[${computed-choice.square**2}] + 1 = ${choice.count}`;
        choices.append(element("span",`ps-choice${choice.count===dp[computed]?" is-best":""}`,label));
      }
      explanation.append(choices,element("p","ps-note",t(`เลือกค่าน้อยที่สุด: dp[${computed}] = ${dp[computed]}`,`Choose the smallest candidate: dp[${computed}] = ${dp[computed]}`)));
    }
    table.replaceChildren();
    for(let i=0;i<=target;i++){
      const cell=element("div",`ps-cell${i===computed&&computed>0?" is-current":""}${i<=computed?" is-complete":""}`);
      cell.setAttribute("role","listitem");
      cell.setAttribute("aria-label",t(`ยอด ${i}: ${i<=computed?dp[i]:"ยังไม่คำนวณ"}`,`Total ${i}: ${i<=computed?dp[i]:"not calculated"}`));
      cell.append(element("span","ps-cell-total",String(i)),element("strong","ps-cell-value",i<=computed?String(dp[i]):"—"));
      table.append(cell);
    }
  }

  function nextStep(){
    const value=targetField.input.valueAsNumber;
    const valid=Number.isInteger(value)&&value>=MIN_SQUARES_TARGET&&value<=MAX_SQUARES_TARGET;
    targetField.input.setCustomValidity(valid?"":t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_SQUARES_TARGET} ถึง ${MAX_SQUARES_TARGET}`,`Enter a whole number from ${MIN_SQUARES_TARGET} to ${MAX_SQUARES_TARGET}.`));
    if(!targetField.input.reportValidity()) return;
    if(value!==target){target=value;resetWalk();}
    if(computed>=target) return;
    const total=computed+1;
    let best=Infinity;
    let squareChoice=0;
    currentChoices=[];
    for(let square=1;square*square<=total;square++){
      const squareValue=square*square;
      const count=dp[total-squareValue]+1;
      currentChoices.push({square,count});
      if(count<best){best=count;squareChoice=square;}
    }
    dp[total]=best;
    chosenSquare[total]=squareChoice;
    computed=total;
    render();
    if(computed===target){
      const message=t(`เสร็จแล้ว: ใช้กำลังสอง ${dp[target]} ช่อง`,`Complete: ${dp[target]} perfect squares`);
      setStatus(shell,message,"success");
      showFeedback(shell,"success",message);
    }else{
      setStatus(shell,t(`คำนวณ dp[${total}] = ${dp[total]} แล้ว`,`Calculated dp[${total}] = ${dp[total]}.`));
    }
  }

  function restartWalk(){
    const value=targetField.input.valueAsNumber;
    const valid=Number.isInteger(value)&&value>=MIN_SQUARES_TARGET&&value<=MAX_SQUARES_TARGET;
    targetField.input.setCustomValidity(valid?"":t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_SQUARES_TARGET} ถึง ${MAX_SQUARES_TARGET}`,`Enter a whole number from ${MIN_SQUARES_TARGET} to ${MAX_SQUARES_TARGET}.`));
    if(!targetField.input.reportValidity()) return;
    target=value;
    resetWalk();
  }

  function randomizeTarget(){
    const value=limitField.input.valueAsNumber;
    const valid=Number.isInteger(value)&&value>=MIN_SQUARES_TARGET&&value<=MAX_SQUARES_TARGET;
    limitField.input.setCustomValidity(valid?"":t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_SQUARES_TARGET} ถึง ${MAX_SQUARES_TARGET}`,`Enter a whole number from ${MIN_SQUARES_TARGET} to ${MAX_SQUARES_TARGET}.`));
    if(!limitField.input.reportValidity()) return;
    target=randomInteger(MIN_SQUARES_TARGET,value);
    targetField.input.value=String(target);
    resetWalk();
  }
}

export function mount(root){if(id===279){mountPerfectSquares(root);return}const title=names[id];const shell=createGameShell(root,{title,description:t("แก้ข้อมูลแล้วคำนวณแผนหรือผลลัพธ์ที่ดีที่สุด","Edit the values and compute the optimal plan or outcome.")});const input=labelledInput(t("ตัวเลข (คั่นด้วยจุลภาค; เพิ่มพารามิเตอร์หลัง |)","Numbers (comma separated; optional parameters after |)"),{value:sample()});const out=element("div","number-tiles");shell.board.append(input.label,out);shell.actions.append(actionButton(t("คำนวณแผน","Compute plan"),run,"button-primary"),actionButton(t("คืนค่าเริ่มต้น","Reset"),()=>{input.input.value=sample();out.replaceChildren()},"button-outline"));sidePanel(shell.sidebar,t("กลยุทธ์","Strategy"),title,t("ลองปรับข้อมูลเพื่อดูการตัดสินใจที่เปลี่ยนไป","Change the values to see how the decisions change."));
function sample(){return ({122:"7,1,5,3,6,4",123:"3,3,5,0,0,3,1,4",188:"2,4,1 | 2",309:"1,2,3,0,2",714:"1,3,2,8,4,9 | 2",198:"2,7,9,3,1",213:"2,3,2",279:"12",300:"10,9,2,5,3,7,101,18",343:"10",377:"1,2,3 | 4",416:"1,5,11,5",494:"1,1,1,1,1 | 3",518:"1,2,5 | 5",746:"10,15,20",877:"5,3,4,5",1025:"8",1049:"2,7,4,1,8,1",1155:"2,6,7 | 3",1510:"17",486:"1,5,2"})[id]||""}
function run(){out.replaceChildren();let s=input.input.value.trim(),v="";try{let [list,param]=s.split("|"),a=list.split(",").map(Number);switch(id){case 122:case 123:case 188:case 309:case 714:{const fee=id===714?Number(param)||0:0;if(id===309){let hold=-Infinity,sold=-Infinity,rest=0;for(const price of a){const h=Math.max(hold,rest-price),z=hold+price,r=Math.max(rest,sold);hold=h;sold=z;rest=r}v=`Maximum profit: ${Math.max(rest,sold)}`;break}const k=id===122||id===714?Math.floor(a.length/2):id===123?2:Number(param)||2;let cash=Array(k+1).fill(0),hold=Array(k+1).fill(-Infinity);for(const price of a){const nc=cash.slice(),nh=hold.slice();for(let j=1;j<=k;j++){nh[j]=Math.max(hold[j],cash[j-1]-price);nc[j]=Math.max(cash[j],hold[j]+price-fee)}cash=nc;hold=nh}v=`Maximum profit: ${Math.max(...cash)}`;break}case 198:case 213:{const rob=x=>{let p=0,q=0;for(const n of x)[p,q]=[q,Math.max(q,p+n)];return q};v=`Maximum take: ${id===198?rob(a):Math.max(rob(a.slice(0,-1)),rob(a.slice(1)))}`;break}case 279:{let dp=Array(a[0]+1).fill(Infinity);dp[0]=0;for(let i=1;i<dp.length;i++)for(let j=1;j*j<=i;j++)dp[i]=Math.min(dp[i],dp[i-j*j]+1);v=`Minimum squares: ${dp.at(-1)}`;break}case 300:{let d=[];for(const x of a){let i=d.findIndex(y=>y>=x);if(i<0)d.push(x);else d[i]=x}v=`LIS length: ${d.length}`;break}case 343:{let n=a[0],dp=Array(n+1).fill(0);for(let i=2;i<=n;i++)for(let j=1;j<i;j++)dp[i]=Math.max(dp[i],j*(i-j),j*dp[i-j]);v=`Maximum product: ${dp[n]}`;break}case 377:{let [nums,target]=s.split("|");let cs=nums.split(",").map(Number),d=Array(Number(target)+1).fill(0);d[0]=1;for(let i=1;i<d.length;i++)for(const c of cs)if(c<=i)d[i]+=d[i-c];v=`Ordered combinations: ${d.at(-1)}`;break}case 416:{let target=a.reduce((x,y)=>x+y,0);if(target%2){v="Cannot split equally";break}target/=2;let d=Array(target+1).fill(false);d[0]=true;for(const x of a)for(let j=target;j>=x;j--)d[j] ||= d[j-x];v=d[target]?"Equal partition exists":"No equal partition";break}case 494:{let target=Number(param),d=new Map([[0,1]]);for(const x of a){let n=new Map;for(const [sum,c]of d){n.set(sum+x,(n.get(sum+x)||0)+c);n.set(sum-x,(n.get(sum-x)||0)+c)}d=n}v=`Ways: ${d.get(target)||0}`;break}case 518:{let [coins,target]=s.split("|");let cs=coins.split(",").map(Number),d=Array(Number(target)+1).fill(0);d[0]=1;for(const c of cs)for(let i=c;i<d.length;i++)d[i]+=d[i-c];v=`Coin combinations: ${d.at(-1)}`;break}case 746:{let d=[0,0];for(let i=2;i<a.length;i++)d[i]=Math.min(d[i-1]+a[i-1],d[i-2]+a[i-2]);v=`Minimum cost: ${Math.min(d[a.length-1],d[a.length-2])}`;break}case 877:v=a.length%2===0?"First player wins with optimal play":"Compare scores with the minimax table";break;case 1025:v=a[0]%2===0?"First player can force a win":"First player loses with optimal play";break;case 1049:{let sum=a.reduce((x,y)=>x+y,0),m=Math.floor(sum/2),d=Array(m+1).fill(false);d[0]=true;for(const x of a)for(let j=m;j>=x;j--)d[j] ||= d[j-x];let x=m;while(x&&!d[x])x--;v=`Smallest remaining weight: ${sum-2*x}`;break}case 1155:{let [dice,faces,target]=list.split(",").map(Number);target=Number(param);let d=Array(target+1).fill(0);d[0]=1;for(let n=0;n<dice;n++){let q=Array(target+1).fill(0);for(let x=1;x<=target;x++)for(let f=1;f<=faces&&f<=x;f++)q[x]+=d[x-f];d=q}v=`Ways to reach target: ${d[target]}`;break}case 1510:{let n=a[0],win=Array(n+1).fill(false);for(let i=1;i<=n;i++)for(let j=1;j*j<=i;j++)if(!win[i-j*j]){win[i]=true;break}v=win[n]?"First player has a winning move":"No winning move";break}case 486:{let d=a.map(x=>[x]);for(let len=2;len<=a.length;len++)for(let i=0;i+len<=a.length;i++){let j=i+len-1;d[i][j]=Math.max(a[i]-d[i+1][j],a[j]-d[i][j-1])}v=d[0][a.length-1]>=0?"First player can tie or win":"Second player wins";break}}}catch{v="Check the values and parameters."}out.append(element("span","stat-chip",String(v)));renderDpWorksheet(out,id,s);setStatus(shell,t("คำนวณเสร็จแล้ว","Computed."),"success");showFeedback(shell,"success",String(v))}}
