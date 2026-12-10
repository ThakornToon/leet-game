import { actionButton, createGameShell, element, labelledInput, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem = Number(new URLSearchParams(location.search).get("problem"));

export function mount(root) {
  if (problem === 705) return mountSet(root);
  if (problem === 706) return mountMap(root);
  if (problem === 707) return mountList(root);
  if (problem === 715) return mountRanges(root);
  return mountCalendar(root);
}

function mountSet(root) {
  const shell = createGameShell(root, { title: t("ออกแบบ HashSet", "Design HashSet"), description: t("เพิ่ม ลบ และตรวจว่าค่ามีอยู่ในชุดหรือไม่", "Add, remove, and check whether a value exists in the set.") });
  const values = new Set();
  const input = labelledInput(t("ค่า", "Value"), { type: "number", value: 5 });
  const view = element("div", "number-tiles");
  shell.board.append(input.label, view);
  shell.actions.append(
    actionButton(t("Add", "Add"), () => { values.add(Number(input.input.value)); render(); }, "button-outline"),
    actionButton(t("Remove", "Remove"), () => { values.delete(Number(input.input.value)); render(); }, "button-outline"),
    actionButton(t("Contains", "Contains"), contains, "button-primary"),
  );
  sidePanel(shell.sidebar, t("สมาชิก", "Membership"), t("ค่าไม่ซ้ำกัน", "Values are unique"), t("การเพิ่มค่าซ้ำไม่สร้างสมาชิกใหม่", "Adding a duplicate does not create another member."));
  function render() { view.replaceChildren(...[...values].sort((a,b)=>a-b).map((value)=>element("span","stat-chip",String(value)))); }
  function contains() { const has=values.has(Number(input.input.value)); setStatus(shell,has?t("พบค่านี้ในชุด","Value exists in the set."):t("ไม่พบค่านี้ในชุด","Value is not in the set."),has?"success":"error"); if(has)showFeedback(shell,"success",String(input.input.value)); }
  render();
}

function mountMap(root) {
  const shell = createGameShell(root, { title: t("ออกแบบ HashMap", "Design HashMap"), description: t("เพิ่ม แก้ไข ค้นหา และลบคู่ key/value", "Put, update, retrieve, and remove key/value pairs.") });
  const values = new Map(); const key=labelledInput("Key",{value:"name"}); const value=labelledInput("Value",{value:"Ada"}); const view=element("div","number-tiles"); shell.board.append(key.label,value.label,view);
  shell.actions.append(actionButton("Put",put,"button-outline"),actionButton("Get",get,"button-primary"),actionButton("Remove",()=>{values.delete(key.input.value);render();},"button-outline"));
  sidePanel(shell.sidebar,t("คู่ key/value","Key/value pairs"),t("Key เดิมจะถูกแทนค่า","An existing key is overwritten"),t("Map เก็บได้หนึ่งค่าต่อหนึ่ง key","The map stores one value for each key."));
  function render(){view.replaceChildren(...[...values].map(([k,v])=>element("span","stat-chip",k+": "+v)));}
  function put(){values.set(key.input.value,value.input.value);render();}
  function get(){const k=key.input.value;if(!values.has(k)){setStatus(shell,t("ไม่พบ key นี้","Key not found."),"error");return;}setStatus(shell,k+" = "+values.get(k),"success");showFeedback(shell,"success",String(values.get(k)));}
  render();
}

function mountList(root) {
  const shell=createGameShell(root,{title:t("ออกแบบ Linked List","Design Linked List"),description:t("แทรก ลบ และอ่านค่าตามตำแหน่งในลิสต์","Insert, delete, and read values by index in a linked list.")});
  let values=[4,8,12];const index=labelledInput("Index",{type:"number",value:1,min:0});const value=labelledInput("Value",{type:"number",value:9});const view=element("div","number-tiles");shell.board.append(index.label,value.label,view);
  shell.actions.append(actionButton("Insert",insert,"button-primary"),actionButton("Delete",remove,"button-outline"),actionButton("Get",get,"button-outline"));sidePanel(shell.sidebar,t("ตำแหน่งในลิสต์","List indices"),t("แทรกแล้ว index ถัดไปเลื่อน","Later indices shift after insert"),t("แต่ละโหนดเชื่อมไปยังโหนดถัดไป","Each node points to the next node."));
  function render(){view.replaceChildren(...values.map((v,i)=>element("span","stat-chip",i+": "+v+(i<values.length-1?" →":""))));}
  function getIndex(){return Number(index.input.value);}
  function insert(){const i=getIndex();if(!Number.isInteger(i)||i<0||i>values.length){setStatus(shell,t("Index อยู่นอกช่วง","Index is out of range."),"error");return;}values.splice(i,0,Number(value.input.value));render();}
  function remove(){const i=getIndex();if(!Number.isInteger(i)||i<0||i>=values.length){setStatus(shell,t("Index อยู่นอกช่วง","Index is out of range."),"error");return;}const deleted=values.splice(i,1)[0];render();setStatus(shell,t("ลบค่า "+deleted+" แล้ว","Deleted "+deleted+"."));}
  function get(){const i=getIndex();if(i<0||i>=values.length){setStatus(shell,t("Index อยู่นอกช่วง","Index is out of range."),"error");return;}setStatus(shell,t("ค่าที่ index "+i+" คือ "+values[i],"Value at index "+i+" is "+values[i]+"."),"success");}
  render();
}

function mountRanges(root) {
  const shell=createGameShell(root,{title:t("เปิด ปิด และถามช่วง","Range Module"),description:t("เพิ่มช่วงที่เปิด ลบช่วงบางส่วน และตรวจว่าช่วงหนึ่งเปิดครบหรือไม่","Add ranges, remove parts, and query whether a range is fully covered.")});
  let ranges=[];const left=labelledInput("Start",{type:"number",value:10});const right=labelledInput("End (exclusive)",{type:"number",value:20});const view=element("div","number-tiles");shell.board.append(left.label,right.label,view);
  shell.actions.append(actionButton(t("Add range","Add range"),()=>update(true),"button-outline"),actionButton(t("Remove range","Remove range"),()=>update(false),"button-outline"),actionButton(t("Query range","Query range"),query,"button-primary"));
  sidePanel(shell.sidebar,t("ช่วง [start, end)","Range [start, end)"),t("ปลายทางไม่รวมอยู่","End is exclusive"),t("ช่วงที่ทับกันจะถูกรวมเมื่อเพิ่ม และแยกเมื่อเอาส่วนหนึ่งออก","Overlapping ranges merge on add and split when a section is removed."));
  function render(){view.replaceChildren(...ranges.map(([a,b])=>element("span","stat-chip","["+a+", "+b+")")));}
  function update(add){const a=Number(left.input.value),b=Number(right.input.value);if(a>=b)return;if(add){let next=[],merged=[a,b];for(const range of ranges){if(range[1]<merged[0]||range[0]>merged[1])next.push(range);else merged=[Math.min(merged[0],range[0]),Math.max(merged[1],range[1])];}ranges=[...next,merged].sort((x,y)=>x[0]-y[0]);}else{const next=[];for(const [x,y] of ranges){if(y<=a||x>=b)next.push([x,y]);else{if(x<a)next.push([x,a]);if(y>b)next.push([b,y]);}}ranges=next;}render();}
  function query(){const a=Number(left.input.value),b=Number(right.input.value);const covered=ranges.some(([x,y])=>x<=a&&y>=b);setStatus(shell,covered?t("ช่วงนี้เปิดครบ","Range is fully covered."):t("ช่วงนี้ยังมีส่วนที่ปิด","Range is not fully covered."),covered?"success":"error");}
  render();
}

function mountCalendar(root) {
  const shell=createGameShell(root,{title:t("ปฏิทินจองเวลา","My Calendar I"),description:t("จองช่วงเวลาได้เมื่อไม่ทับกับนัดที่มีอยู่","Book a time interval only if it does not overlap an existing booking.")});
  let bookings=[];const start=labelledInput("Start",{type:"number",value:10});const end=labelledInput("End (exclusive)",{type:"number",value:20});const view=element("div","number-tiles");shell.board.append(start.label,end.label,view);
  shell.actions.append(actionButton("Book",book,"button-primary"),actionButton(t("ล้างนัด","Clear bookings"),()=>{bookings=[];render();},"button-secondary"));
  sidePanel(shell.sidebar,t("ช่วงครึ่งเปิด","Half-open intervals"),t("[start, end)","[start, end)"),t("นัดที่จบเวลา 20 และนัดใหม่เริ่มเวลา 20 ไม่ถือว่าทับกัน","A booking ending at 20 does not overlap one starting at 20."));
  function render(){view.replaceChildren(...bookings.map(([a,b])=>element("span","stat-chip","["+a+", "+b+")")));}
  function book(){const a=Number(start.input.value),b=Number(end.input.value);if(a>=b)return;const conflict=bookings.some(([x,y])=>a<y&&b>x);if(conflict){setStatus(shell,t("นัดนี้ทับกับช่วงเดิม จองไม่ได้","This booking overlaps an existing one."),"error");return;}bookings.push([a,b]);bookings.sort((x,y)=>x[0]-y[0]);render();setStatus(shell,t("จองสำเร็จ","Booking accepted."),"success");showFeedback(shell,"success","["+a+", "+b+")");}
  render();
}
