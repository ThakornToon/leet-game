import { actionButton, createGameShell, element, labelledInput, setStatus, showFeedback, sidePanel, t } from "./shared.js";
export function mount(root){
  const shell=createGameShell(root,{title:t("ปฏิทินนับการจองสูงสุด","My Calendar III"),description:t("รับทุกนัดและแสดงจำนวนช่วงเวลาที่มีการจองซ้อนกันมากที่สุด","Accept every booking and show the maximum number of simultaneous bookings.")});
  let bookings=[];const start=labelledInput("Start",{type:"number",value:10});const end=labelledInput("End (exclusive)",{type:"number",value:20});const view=element("div","number-tiles");const peak=element("p","target-label");shell.board.append(start.label,end.label,peak,view);shell.actions.append(actionButton("Book",book,"button-primary"),actionButton(t("เริ่มใหม่","Restart"),()=>{bookings=[];render();},"button-secondary"));sidePanel(shell.sidebar,t("Sweep line","Sweep line"),t("เริ่ม +1 จบ −1","Start +1, end −1"),t("เรียงเหตุการณ์ตามเวลาแล้วหาค่าซ้อนสูงสุด","Sort start and end events by time and find the maximum overlap."));
  function count(){const events=[];for(const [a,b] of bookings)events.push([a,1],[b,-1]);events.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);let active=0,best=0;for(const event of events){active+=event[1];best=Math.max(best,active);}return best;}
  function render(){view.replaceChildren(...bookings.map(([a,b])=>element("span","stat-chip","["+a+", "+b+")")));peak.textContent=t("การจองซ้อนสูงสุด "+count(),"Maximum overlap "+count());}
  function book(){const a=Number(start.input.value),b=Number(end.input.value);if(a>=b)return;bookings.push([a,b]);render();setStatus(shell,t("เพิ่มนัดแล้ว","Booking added."),"success");showFeedback(shell,"success",t("จำนวนซ้อนสูงสุดตอนนี้คือ "+count(),"Current maximum overlap is "+count()+"."));}
  render();
}
