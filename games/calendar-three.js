import { actionButton, createGameShell, element, labelledInput, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";
import { calendarTick, renderCalendarBookings } from "./calendar-timeline.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ปฏิทินนับการจองสูงสุด", "My Calendar III"),
    description: t("รับทุกนัด แล้วหาจำนวนการจองที่ซ้อนกันสูงสุดด้วย sweep line", "Accept every booking and find the maximum overlap with a sweep line."),
  });
  let bookings = [[10,20],[15,25],[18,22]];
  let lastBooking = null;
  const start = labelledInput(t("เวลาเริ่ม", "Start time"), {type:"number", value:20, min:0, max:30});
  const end = labelledInput(t("เวลาจบ (ไม่รวม)", "End time (exclusive)"), {type:"number", value:24, min:0, max:30});
  const peak = element("section", "calendar-three-peak");
  const timeline = element("div", "calendar-two-timeline calendar-three-timeline");
  const labels = element("div", "calendar-booking-labels");
  const process = element("section", "calendar-process calendar-three-process");
  shell.board.append(start.label, end.label, peak, process, timeline, labels);
  shell.actions.append(
    actionButton(t("จองช่วงเวลา", "Book"), book, "button-primary"),
    actionButton(t("เริ่มใหม่", "Restart"), () => { bookings=[]; lastBooking=null; render(); setStatus(shell,t("เริ่มปฏิทินว่างแล้ว","Calendar reset.")); }, "button-outline"),
    actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline"),
  );
  sidePanel(shell.sidebar, t("Sweep line", "Sweep line"), t("เริ่ม +1 · จบ −1", "Start +1 · end −1"), t("เรียง event ตามเวลา แล้วบวกค่าการเปลี่ยนแปลงทีละจุด ช่วงที่ active มากที่สุดคือจำนวนจองสูงสุด จุดจบต้องประมวลผลก่อนจุดเริ่มที่เวลาเดียวกัน เพราะช่วงเป็น [start, end)", "Sort events by time and accumulate changes. The highest active count is the maximum overlap. Process an end before a start at the same time because intervals are [start, end)."));
  function scan() {
    const events=[];
    bookings.forEach(([a,b],i)=>{events.push({time:a,delta:1,booking:i+1});events.push({time:b,delta:-1,booking:i+1});});
    events.sort((x,y)=>x.time-y.time||x.delta-y.delta);
    let active=0,max=0;const segments=[];let previous=null;
    events.forEach((event)=>{if(previous!==null&&previous<event.time&&active>0)segments.push({start:previous,end:event.time,count:active});active+=event.delta;event.activeAfter=active;max=Math.max(max,active);previous=event.time;});
    return {events,max,segments};
  }
  function render() {
    const data=scan();
    peak.replaceChildren(element("span","",t("จำนวนจองซ้อนสูงสุด","Maximum simultaneous bookings")),element("strong","",String(data.max)));
    if(lastBooking){
      process.replaceChildren(element("strong","",t("Sweep line สำหรับนัดล่าสุด","Sweep line for latest booking")));
      data.events.forEach((event,i)=>{const row=element("div",`calendar-three-event${event.booking===bookings.length?" is-latest":""}`);row.append(element("span","",String(i+1)+"."),element("code","",String(event.time)),element("span","",event.delta>0?"+1":"−1"),element("span","",t("active = ","active = ")+event.activeAfter));process.append(row);});
      process.append(element("p","",t("ค่าสูงสุดหลังเพิ่มนัดนี้ = "+data.max,"Maximum overlap after this booking = "+data.max)));
    } else process.textContent=t("หลังจอง ระบบสร้าง event เริ่ม +1 และจบ −1 แล้วสะสม active ตามลำดับเวลา","After booking, the sweep line adds start +1 and end −1 events, then accumulates active counts in time order.");
    timeline.replaceChildren(...Array.from({length:31},(_,i)=>calendarTick(i,30,element)));
    const overlayTop=renderCalendarBookings(timeline,bookings,element);
    data.segments.filter(s=>s.count===data.max).forEach((s)=>{const bar=element("div","calendar-peak-segment");bar.style.left=(s.start/30*100)+"%";bar.style.width=((s.end-s.start)/30*100)+"%";bar.style.top=`${overlayTop}px`;bar.title=t("ซ้อน "+s.count,"Overlap "+s.count);timeline.append(bar);});
    labels.replaceChildren(...bookings.map(([a,b],i)=>element("span",`calendar-label${lastBooking&&i===bookings.length-1?" is-accepted":""}`,t("นัด "+(i+1)+" ["+a+", "+b+")","Booking "+(i+1)+" ["+a+", "+b+")"))));
  }
  function book() {
    const a=start.input.valueAsNumber,b=end.input.valueAsNumber;
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b>30||a>=b){setStatus(shell,t("ใส่จำนวนเต็ม 0–30 และเวลาเริ่มต้องน้อยกว่าเวลาจบ","Enter integers from 0 to 30 with start before end."),"error");return;}
    bookings.push([a,b]);lastBooking=[a,b];
    const data=scan();
    render();setStatus(shell,t("รับนัด ["+a+", "+b+") แล้ว · ซ้อนสูงสุด "+data.max,"Accepted ["+a+", "+b+") · maximum overlap "+data.max),"success");
    showFeedback(shell,"success",t("จำนวนจองซ้อนสูงสุดตอนนี้คือ "+data.max,"Current maximum overlap is "+data.max+"."));
  }
  function randomize() {
    const count = randomInteger(3, 6);
    bookings = Array.from({ length: count }, () => {
      const a = randomInteger(0, 24);
      const b = Math.min(30, a + randomInteger(2, 8));
      return [a, b];
    }).sort((x, y) => x[0] - y[0]);
    lastBooking = bookings.at(-1) || null;
    const ra = randomInteger(0, 24);
    const rb = Math.min(30, ra + randomInteger(2, 8));
    start.input.value = String(ra);
    end.input.value = String(rb);
    render();
    setStatus(shell, t("สุ่มชุดนัดหมายใหม่แล้ว", "Generated a new set of bookings."));
  }
  render();
}
