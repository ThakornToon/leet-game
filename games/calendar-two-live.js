import { actionButton, createGameShell, element, labelledInput, setStatus, showFeedback, sidePanel, t } from "./shared.js";
export function mount(root) {
  const shell = createGameShell(root, { title: t("ปฏิทินจองเวลาที่ซ้อนได้สอง", "My Calendar II"), description: t("รับช่วงจองใหม่ได้เมื่อไม่ทำให้เวลาใดถูกจองพร้อมกันเกินสองรายการ", "Accept a booking only when it does not create a triple booking.") });
  let bookings = [[10,20],[15,25]], double = [[15,20]], attempt = null;
  const start = labelledInput(t("เวลาเริ่ม", "Start time"), { type:"number", value:20, min:0, max:30 });
  const end = labelledInput(t("เวลาจบ (ไม่รวม)", "End time (exclusive)"), { type:"number", value:30, min:0, max:30 });
  const process = element("div", "calendar-process"), timeline = element("div", "calendar-two-timeline"), labels = element("div", "calendar-booking-labels");
  shell.board.append(start.label, end.label, process, timeline, labels);
  shell.actions.append(actionButton(t("จองช่วงเวลา", "Book"), book, "button-primary"), actionButton(t("ล้างนัด", "Clear bookings"), () => { bookings=[]; double=[]; attempt=null; render(); setStatus(shell,t("ล้างนัดทั้งหมดแล้ว","All bookings cleared.")); }, "button-outline"));
  sidePanel(shell.sidebar, t("เงื่อนไขรับจอง", "Booking rule"), t("ซ้อนได้ไม่เกิน 2 นัด", "At most 2 bookings overlap"), t("คำนวณส่วนตัดกับนัดเดิมก่อน หากส่วนใดทับกับช่วงที่ถูกจองซ้อนอยู่แล้ว จะเกิดนัดที่สามและต้องปฏิเสธ", "Intersect the request with existing bookings first. Any overlap with an already double-booked section creates a third booking and must be rejected."));
  function render() {
    process.textContent = attempt ? attempt.message : t("แถวสีเขียว = นัด · แถวสีส้ม = มีนัดซ้อนสองรายการ", "Green = bookings · amber = already double-booked.");
    timeline.replaceChildren(...Array.from({length:31},(_,i)=>element("span","calendar-tick",String(i))));
    bookings.forEach(([a,b],i)=>{ const bar=element("div","calendar-booking"); bar.style.left=`${a/30*100}%`; bar.style.width=`${(b-a)/30*100}%`; bar.style.top=`${38+(i%4)*19}px`; timeline.append(bar); });
    double.forEach(([a,b])=>{ const bar=element("div","calendar-double"); bar.style.left=`${a/30*100}%`; bar.style.width=`${(b-a)/30*100}%`; timeline.append(bar); });
    if(attempt){const[a,b]=attempt.range;const bar=element("div",`calendar-attempt${attempt.ok?" is-accepted":" is-rejected"}`);bar.style.left=`${a/30*100}%`;bar.style.width=`${(b-a)/30*100}%`;bar.style.top="118px";timeline.append(bar);}
    labels.replaceChildren();
    bookings.forEach(([a,b],i)=>{
      const labelText = "[" + a + ", " + b + ")";
      labels.append(element("span","calendar-label",t("นัด " + (i+1) + " " + labelText,"Booking " + (i+1) + " " + labelText)));
    });
    if(double.length) {
      const doubleText = double.map(([a,b]) => "[" + a + ", " + b + ")").join(", ");
      labels.append(element("span","calendar-label is-double",t("ซ้อนสอง " + doubleText,"Double booked: " + doubleText)));
    }
    if(attempt){const[a,b]=attempt.range;labels.append(element("span",`calendar-label${attempt.ok?" is-accepted":" is-rejected"}`,t(`คำขอ [${a}, ${b})`,`Request [${a}, ${b})`)));}
  }
  function book(){
    const a=start.input.valueAsNumber,b=end.input.valueAsNumber;
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b>30||a>=b){setStatus(shell,t("ใส่จำนวนเต็ม 0–30 และเวลาเริ่มต้องน้อยกว่าเวลาจบ","Enter integers 0–30 with start before end."),"error");return;}
    const conflicts=double.filter(([x,y])=>a<y&&b>x);
    const ok=conflicts.length===0;
    const conflictText = conflicts.map(([x,y]) => "[" + x + ", " + y + ")").join(", ");
    const requestText = "[" + a + ", " + b + ")";
    const message = ok
      ? t("ตรวจ " + requestText + ": ไม่ทับช่วงซ้อนสอง → รับจอง", "Check " + requestText + ": no overlap with a double-booked section → accept")
      : t("ตรวจ " + requestText + ": ทับช่วงซ้อนสอง " + conflictText + " → จะเป็นนัดที่สาม จึงปฏิเสธ", "Check " + requestText + ": overlaps double-booked section " + conflictText + " → triple booking, reject");
    attempt={range:[a,b],ok,message};
    if(ok){const added=[];for(const[x,y]of bookings){const l=Math.max(a,x),r=Math.min(b,y);if(l<r)added.push([l,r]);}double=[...double,...added].sort((x,y)=>x[0]-y[0]);bookings.push([a,b]);bookings.sort((x,y)=>x[0]-y[0]);}
    render();setStatus(shell,ok?t(`รับจอง [${a}, ${b}) แล้ว`,`Booking [${a}, ${b}) accepted.`):t("ปฏิเสธการจองเพื่อป้องกันการซ้อนสามรายการ","Rejected to prevent triple booking."),ok?"success":"error");if(ok)showFeedback(shell,"success",`[${a}, ${b})`);
  }
  render();
}
