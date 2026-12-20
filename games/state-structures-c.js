import { calendarTick } from "./calendar-timeline.js";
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
  const shell = createGameShell(root, { title: t("ออกแบบ HashSet", "Design HashSet"), description: t("จำลอง add, remove และ contains พร้อมติดตาม bucket ที่ hash map ค่า", "Simulate add, remove, and contains while tracking the bucket each value hashes to.") });
  const primeChoices = [5, 7, 11, 13, 17];
  let bucketCount = 7;
  let buckets = Array.from({ length: bucketCount }, () => new Set());
  const input = labelledInput(t("ค่าจำนวนเต็ม (0–99)", "Integer value (0–99)"), { type: "number", value: 5, min: 0, max: 99, step: 1 });
  const view = element("div", "hashset-visual");
  const caption = element("p", "module-description");
  const operation = element("section", "hashset-operation");
  shell.board.append(input.label, caption, operation, view);
  shell.actions.append(
    actionButton(t("เพิ่ม (Add)", "Add"), () => operate("add"), "button-outline"),
    actionButton(t("ลบ (Remove)", "Remove"), () => operate("remove"), "button-outline"),
    actionButton(t("ตรวจสมาชิก (Contains)", "Contains"), () => operate("contains"), "button-primary"),
    actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline"),
  );
  const setting = labelledInput(t("จำนวน bucket ที่ต้องการ", "Desired bucket count"), { type: "number", value: bucketCount, min: 2, max: 97, step: 1 });
  const applyBucketCount = actionButton(t("ตรวจและใช้จำนวน bucket", "Validate and apply bucket count"), applyPrimeCount, "button-outline");
  shell.sidebar.append(setting.label, applyBucketCount, element("p", "module-description", t("กรอกจำนวนเต็มตั้งแต่ 2 ถึง 97 ระบบจะตรวจว่าเป็นจำนวนเฉพาะก่อนปรับตาราง bucket", "Enter an integer from 2 to 97. The game checks primality before resizing the buckets.")));
  sidePanel(shell.sidebar, t("เหตุผลที่เลือกจำนวนเฉพาะ", "Why use a prime count?"), t("hash(x) = x mod p", "hash(x) = x mod p"), t("ถ้าค่า key เพิ่มทีละ d และ d หารจำนวน bucket ลงตัว ลำดับจะวนอยู่เพียงบาง bucket เช่น p = 8, key 0, 8, 16 จะชนที่ bucket 0 ทั้งหมด แต่เมื่อ p เป็นจำนวนเฉพาะ รูปแบบที่มีตัวหารร่วมกับขนาดตารางจะเกิดยากขึ้น จึงช่วยกระจาย key แบบมีรูปแบบได้ดีขึ้น ทั้งนี้จำนวนเฉพาะไม่ได้รับประกันว่าจะไม่มีการชนกัน", "If keys advance by d and d divides the bucket count, they visit only a subset of buckets; for example, with p = 8, keys 0, 8, and 16 all land in bucket 0. A prime p makes this kind of shared-factor pattern less likely, helping distribute patterned keys. Primes do not eliminate collisions."));
  function readValue() {
    const value = input.input.valueAsNumber;
    const valid = Number.isInteger(value) && value >= 0 && value <= 99;
    input.input.setCustomValidity(valid ? "" : t("ใส่จำนวนเต็มตั้งแต่ 0 ถึง 99", "Enter an integer from 0 to 99."));
    if (!valid) input.input.reportValidity();
    return valid ? value : null;
  }
  function isPrime(number) {
    if (number < 2) return false;
    for (let divisor = 2; divisor * divisor <= number; divisor += 1) if (number % divisor === 0) return false;
    return true;
  }
  function applyPrimeCount() {
    const candidate = setting.input.valueAsNumber;
    if (!Number.isInteger(candidate) || candidate < 2 || candidate > 97 || !isPrime(candidate)) {
      setting.input.setCustomValidity(t("ต้องเป็นจำนวนเฉพาะตั้งแต่ 2 ถึง 97", "Enter a prime number from 2 to 97."));
      setting.input.reportValidity();
      setStatus(shell, t("ยังไม่เปลี่ยนจำนวน bucket: ค่าที่กรอกไม่ใช่จำนวนเฉพาะในช่วงที่กำหนด", "Bucket count unchanged: the value is not a prime in the allowed range."), "error");
      return;
    }
    setting.input.setCustomValidity("");
    bucketCount = candidate;
    buckets = Array.from({ length: bucketCount }, () => new Set());
    render();
    setStatus(shell, t(`ตั้งค่า ${bucketCount} bucket แล้ว`, `Applied ${bucketCount} buckets.`), "success");
  }
  function operate(operation) {
    const value = readValue(); if (value === null) return;
    const bucketIndex = value % bucketCount;
    const bucket = buckets[bucketIndex];
    const existed = bucket.has(value);
    if (operation === "add") bucket.add(value);
    if (operation === "remove") bucket.delete(value);
    render(value);
    const message = operation === "contains" ? (existed ? t(`พบ ${value} ใน bucket ${bucketIndex}`, `${value} exists in bucket ${bucketIndex}.`) : t(`ไม่พบ ${value} ในชุด`, `${value} is not in the set.`)) : operation === "add" ? (existed ? t(`${value} มีอยู่แล้ว ชุดจึงไม่เปลี่ยน`, `${value} already exists; the set is unchanged.`) : t(`เพิ่ม ${value} ใน bucket ${bucketIndex} แล้ว`, `Added ${value} to bucket ${bucketIndex}.`)) : (existed ? t(`ลบ ${value} แล้ว`, `Removed ${value}.`) : t(`ไม่มี ${value} ให้ลบ`, `${value} was not present.`));
    setStatus(shell, message, operation === "contains" && !existed ? "error" : "success");
  }
  function render(active = null) {
    operation.replaceChildren();
    caption.textContent = t(`จำนวน bucket p = ${bucketCount} เป็นจำนวนเฉพาะ · hash(x) = x mod ${bucketCount}`, `Bucket count p = ${bucketCount} is prime · hash(x) = x mod ${bucketCount}`);
    if (active !== null) {
      operation.append(element("span", "hashset-value", String(active)), element("span", "hashset-arrow", "→"), element("span", "hashset-formula", `${active} mod ${bucketCount} = ${active % bucketCount}`), element("span", "hashset-arrow", "→"), element("span", "hashset-destination", `${t("Bucket", "Bucket")} ${active % bucketCount}`));
    } else operation.append(element("span", "hashset-formula", t("ค่าที่เลือก → hash → bucket", "Selected value → hash → bucket")));
    view.replaceChildren(...buckets.map((bucket, index) => {
      const row = element("section", `hashset-bucket${active !== null && active % bucketCount === index ? " is-current" : ""}`);
      row.append(element("strong", "hashset-index", `B${index}`), element("span", "hashset-brace", "{"));
      const members = element("div", "hashset-members");
      const sorted = [...bucket].sort((a,b)=>a-b);
      members.replaceChildren(...(sorted.length ? sorted.map((value) => element("span", `hashset-member${value === active ? " is-active" : ""}`, String(value))) : [element("span", "hashset-empty", "∅")]));
      row.append(members, element("span", "hashset-brace", "}"));
      return row;
    }));
  }
  function randomize() {
    setting.input.value = String(bucketCount);
    buckets = Array.from({ length: bucketCount }, () => new Set());
    const count = 4 + Math.floor(Math.random() * 5);
    while (buckets.flatMap((bucket) => [...bucket]).length < count) {
      const value = Math.floor(Math.random() * 100); buckets[value % 7].add(value);
    }
    input.input.value = String(Math.floor(Math.random() * 100));
    render(readValue());
    setStatus(shell, t(`สุ่มชุดข้อมูลใหม่แล้ว โดยใช้ ${bucketCount} bucket (จำนวนเฉพาะ)`, `New data generated with ${bucketCount} buckets (prime).`));
  }
  render();
}

function mountMap(root) {
  const shell = createGameShell(root, { title: t("ออกแบบ HashMap", "Design HashMap"), description: t("จำลอง put, get และ remove พร้อมติดตาม hash ของ key และการจัดเก็บคู่ key/value ใน bucket", "Simulate put, get, and remove while tracing a key's hash and its key/value bucket.") });
  let bucketCount = 7;
  let buckets = Array.from({ length: bucketCount }, () => new Map());
  const key = labelledInput(t("Key (จำนวนเต็ม 0–99)", "Key (integer 0–99)"), { type: "number", value: 12, min: 0, max: 99, step: 1 });
  const value = labelledInput(t("Value", "Value"), { value: "Ada" });
  const view = element("div", "hashset-visual");
  const caption = element("p", "module-description");
  const operation = element("section", "hashset-operation");
  shell.board.append(key.label, value.label, caption, operation, view);
  shell.actions.append(actionButton(t("เพิ่ม/อัปเดต (Put)", "Put / update"), () => run("put"), "button-outline"), actionButton(t("ค้นหา (Get)", "Get"), () => run("get"), "button-primary"), actionButton(t("ลบ (Remove)", "Remove"), () => run("remove"), "button-outline"), actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline"));
  const countInput = labelledInput(t("จำนวน bucket ที่ต้องการ", "Desired bucket count"), { type: "number", value: bucketCount, min: 2, max: 97, step: 1 });
  shell.sidebar.append(countInput.label, actionButton(t("ตรวจและใช้จำนวน bucket", "Validate and apply bucket count"), applyCount, "button-outline"), element("p", "module-description", t("จำนวนเต็ม 2–97 และต้องเป็นจำนวนเฉพาะ", "Enter an integer from 2 to 97; it must be prime.")));
  sidePanel(shell.sidebar, t("เหตุผลที่ใช้จำนวนเฉพาะ", "Why use a prime bucket count?"), t("bucket = key mod p", "bucket = key mod p"), t("ถ้า key เพิ่มทีละ d และ d หารจำนวน bucket ลงตัว จะกระจุกในบาง bucket เช่น p = 8 ทำให้ 0, 8, 16 ลง bucket 0 ทั้งหมด เมื่อ p เป็นจำนวนเฉพาะจึงช่วยลดรูปแบบชนจากตัวหารร่วม และกระจาย key แบบมีรูปแบบได้ดีขึ้น แต่ไม่ได้ป้องกันการชนกันทุกกรณี; separate chaining เก็บหลายคู่ใน bucket เดียวได้", "If keys advance by d and d divides the bucket count, they cluster in only some buckets; with p = 8, keys 0, 8, and 16 all land in bucket 0. A prime p helps avoid these shared-factor patterns and spread patterned keys, but cannot prevent every collision. Separate chaining stores multiple pairs in one bucket."));
  function prime(n) { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }
  function applyCount() {
    const n = countInput.input.valueAsNumber;
    if (!Number.isInteger(n) || n < 2 || n > 97 || !prime(n)) { countInput.input.setCustomValidity(t("ต้องเป็นจำนวนเฉพาะตั้งแต่ 2 ถึง 97", "Enter a prime number from 2 to 97.")); countInput.input.reportValidity(); setStatus(shell, t("จำนวน bucket ต้องเป็นจำนวนเฉพาะ", "Bucket count must be prime."), "error"); return; }
    countInput.input.setCustomValidity(""); bucketCount = n; buckets = Array.from({ length: n }, () => new Map()); render(); setStatus(shell, t(`ใช้ ${n} bucket แล้ว`, `Applied ${n} buckets.`), "success");
  }
  function run(op) {
    const k = key.input.valueAsNumber;
    if (!Number.isInteger(k) || k < 0 || k > 99) { key.input.setCustomValidity(t("ใส่ key จำนวนเต็มตั้งแต่ 0 ถึง 99", "Enter an integer key from 0 to 99.")); key.input.reportValidity(); return; }
    key.input.setCustomValidity(""); const index = k % bucketCount; const bucket = buckets[index]; const existed = bucket.has(k);
    if (op === "put") bucket.set(k, value.input.value);
    if (op === "remove") bucket.delete(k);
    render(k);
    const message = op === "get" ? (existed ? t(`พบ key ${k} → ${bucket.get(k)}`, `Found key ${k} → ${bucket.get(k)}.`) : t(`ไม่พบ key ${k}`, `Key ${k} was not found.`)) : op === "put" ? t(existed ? `อัปเดต key ${k} ใน bucket ${index}` : `เพิ่มคู่ (${k}, ${value.input.value}) ใน bucket ${index}`, existed ? `Updated key ${k} in bucket ${index}.` : `Inserted (${k}, ${value.input.value}) in bucket ${index}.`) : t(existed ? `ลบ key ${k} จาก bucket ${index} แล้ว` : `ไม่พบ key ${k} ที่จะลบ`, existed ? `Removed key ${k} from bucket ${index}.` : `Key ${k} was not present.`);
    setStatus(shell, message, op === "get" && !existed ? "error" : "success"); if (op === "get" && existed) showFeedback(shell, "success", String(bucket.get(k)));
  }
  function render(active = null) {
    caption.textContent = t(`p = ${bucketCount} เป็นจำนวนเฉพาะ · hash(key) = key mod ${bucketCount}`, `p = ${bucketCount} is prime · hash(key) = key mod ${bucketCount}`);
    operation.replaceChildren(active === null ? element("span", "hashset-formula", t("key → hash → bucket → value", "key → hash → bucket → value")) : element("span", "hashset-value", String(active)), ...(active === null ? [] : [element("span", "hashset-arrow", "→"), element("span", "hashset-formula", `${active} mod ${bucketCount} = ${active % bucketCount}`), element("span", "hashset-arrow", "→"), element("span", "hashset-destination", `B${active % bucketCount}`)]));
    view.replaceChildren(...buckets.map((bucket, i) => { const row = element("section", `hashset-bucket${active !== null && active % bucketCount === i ? " is-current" : ""}`); row.append(element("strong", "hashset-index", `B${i}`), element("span", "hashset-brace", "{")); const pairs = element("div", "hashset-members"); const entries = [...bucket]; pairs.replaceChildren(...(entries.length ? entries.map(([k,v]) => element("span", `hashset-member${k === active ? " is-active" : ""}`, `(${k}, ${v})`)) : [element("span", "hashset-empty", "∅")])); row.append(pairs, element("span", "hashset-brace", "}")); return row; }));
  }
  function randomize() { buckets = Array.from({ length: bucketCount }, () => new Map()); for (let k = 0; k < 8; k++) buckets[Math.floor(Math.random() * 100) % bucketCount].set(Math.floor(Math.random() * 100), `v${k}`); key.input.value = String(Math.floor(Math.random() * 100)); value.input.value = `v${Math.floor(Math.random() * 100)}`; render(key.input.valueAsNumber); setStatus(shell, t("สร้างข้อมูลสุ่มชุดใหม่แล้ว", "Generated a new randomized dataset.")); }
  render();
}

function mountList(root) {
  const shell = createGameShell(root, { title: t("ออกแบบ Linked List", "Design Linked List"), description: t("แทรก ลบ และอ่านค่าตามตำแหน่ง พร้อมดูการเชื่อม next ของแต่ละโหนด", "Insert, delete, and read by index while viewing each node's next pointer.") });
  let values = [4, 8, 12];
  let activeIndex = null;
  const index = labelledInput(t("Index", "Index"), { type: "number", value: 1, min: 0, step: 1 });
  const value = labelledInput(t("ค่าใหม่", "New value"), { type: "number", value: 9, step: 1 });
  const view = element("div", "linked-list-visual");
  const explanation = element("p", "linked-list-explanation");
  shell.board.append(index.label, value.label, explanation, view);
  shell.actions.append(actionButton(t("แทรก (Insert)", "Insert"), insert, "button-primary"), actionButton(t("ลบ (Delete)", "Delete"), remove, "button-outline"), actionButton(t("อ่านค่า (Get)", "Get"), get, "button-outline"));
  sidePanel(shell.sidebar, t("การเข้าถึงตาม index", "Access by index"), t("เริ่มจาก head แล้วเดิน next", "Start at head and follow next"), t("การอ่านตำแหน่ง i ต้องเดินผ่าน i ลิงก์ ใช้เวลา O(n) ต่างจาก array ที่เข้าถึง index ได้ทันที", "Reading index i follows i links and takes O(n), unlike direct array indexing."));
  function getIndex() { return index.input.valueAsNumber; }
  function validIndex(allowEnd = false) { const i = getIndex(); const valid = Number.isInteger(i) && i >= 0 && i < values.length + (allowEnd ? 1 : 0); index.input.setCustomValidity(valid ? "" : t(allowEnd ? `ใส่ index ตั้งแต่ 0 ถึง ${values.length}` : `ใส่ index ตั้งแต่ 0 ถึง ${Math.max(0, values.length - 1)}`, allowEnd ? `Enter an index from 0 to ${values.length}.` : `Enter an index from 0 to ${Math.max(0, values.length - 1)}.`)); if (!valid) index.input.reportValidity(); return valid ? i : null; }
  function render() {
    view.replaceChildren(...values.map((v, i) => {
      const group = element("div", `linked-list-item${i === activeIndex ? " is-current" : ""}`);
      const node = element("div", "linked-list-node");
      node.append(element("span", "linked-list-index", `index ${i}`), element("strong", "linked-list-value", String(v)), element("span", "linked-list-pointer", i < values.length - 1 ? "next →" : "next → null"));
      group.append(node);
      if (i < values.length - 1) group.append(element("span", "linked-list-arrow", "⟶"));
      return group;
    }));
    if (!values.length) view.append(element("p", "linked-list-empty", t("ลิสต์ว่าง · head → null", "Empty list · head → null")));
    explanation.textContent = activeIndex === null ? t("head ชี้ไปยังโหนดแรก; แต่ละโหนดเก็บค่าและ pointer ไปยังโหนดถัดไป", "head points to the first node; each node stores a value and a pointer to the next node.") : t(`กำลังดู index ${activeIndex}: เข้าถึงโดยเริ่มที่ head แล้วตาม next ${activeIndex} ครั้ง`, `At index ${activeIndex}: start at head and follow next ${activeIndex} time(s).`);
  }
  function insert() { const i = validIndex(true); if (i === null) return; const v = value.input.valueAsNumber; if (!Number.isInteger(v)) { value.input.setCustomValidity(t("ใส่จำนวนเต็ม", "Enter an integer.")); value.input.reportValidity(); return; } values.splice(i, 0, v); activeIndex = i; render(); setStatus(shell, t(`แทรก ${v} ที่ index ${i}; โหนดหลังจากนั้นเลื่อนหนึ่งตำแหน่ง`, `Inserted ${v} at index ${i}; later nodes shift by one.`), "success"); }
  function remove() { const i = validIndex(); if (i === null) return; const [deleted] = values.splice(i, 1); activeIndex = Math.min(i, values.length - 1); render(); setStatus(shell, t(`ลบ ${deleted} ที่ index ${i}; เชื่อมโหนดก่อนหน้าไปยังโหนดถัดไป`, `Removed ${deleted} at index ${i}; the previous node now links to the next.`), "success"); }
  function get() { const i = validIndex(); if (i === null) return; activeIndex = i; render(); setStatus(shell, t(`head → ${values.slice(0, i + 1).join(" → ")} · ค่า index ${i} คือ ${values[i]}`, `head → ${values.slice(0, i + 1).join(" → ")} · index ${i} contains ${values[i]}.`), "success"); }
  render();
}

function mountRanges(root) {
  const shell=createGameShell(root,{title:t("Range Module","Range Module"),description:t("เพิ่มช่วงที่เปิด ลบช่วงบางส่วน และตรวจว่าช่วงหนึ่งเปิดครบหรือไม่ โดยดูภาพเส้นจำนวน","Add and remove intervals, then check coverage on a number line.")});
  let ranges=[[2,8],[12,18]], queryResult=null, processNote="";
  const left=labelledInput(t("จุดเริ่ม (รวมอยู่)","Start (inclusive)"),{type:"number",value:6});const right=labelledInput(t("จุดจบ (ไม่รวม)","End (exclusive)"),{type:"number",value:14});
  const view=element("div","range-module-visual"), queryBand=element("div","range-module-query");
  const processView=element("section","range-process");
  shell.board.append(left.label,right.label,element("p","module-description",t("ช่วงเป็น [start, end): จุดเริ่มรวมอยู่ แต่จุดจบไม่รวมอยู่","Intervals are [start, end): start is included, end is excluded.")),processView,queryBand,view);
  shell.actions.append(actionButton(t("เพิ่มช่วง","Add range"),()=>update(true),"button-outline"),actionButton(t("ลบช่วง","Remove range"),()=>update(false),"button-outline"),actionButton(t("ตรวจช่วง","Query range"),query,"button-primary"));
  sidePanel(shell.sidebar,t("Range Module","Range Module"),t("ช่วงที่ทับหรือแตะกันจะถูกรวม","Overlapping or adjacent ranges merge"),t("การเพิ่มช่วงรวมช่วงที่ทับ/แตะกัน ส่วนการลบจะตัดช่วงและอาจเหลือสองด้าน","Adding merges overlapping or adjacent intervals. Removing cuts them and may leave two pieces."));
  function readRange(){const a=left.input.valueAsNumber,b=right.input.valueAsNumber;const valid=Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b<=20&&a<b;left.input.setCustomValidity(valid?"":t("ใช้จำนวนเต็ม 0–20 และ start ต้องน้อยกว่า end","Use integers 0–20 with start less than end."));right.input.setCustomValidity(valid?"":t("ใช้จำนวนเต็ม 0–20 และ end ต้องมากกว่า start","Use integers 0–20 with end greater than start."));if(!valid){left.input.reportValidity();right.input.reportValidity();return null;}return[a,b];}
  function render(){processView.textContent=processNote||t("กดเพิ่มหรือลบเพื่อดูการเปลี่ยนช่วงทีละส่วน","Add or remove a range to see each transformation step.");queryBand.replaceChildren(element("strong","",t("ช่วงที่ตรวจ","Query")),element("span","range-interval-chip",`[${left.input.value}, ${right.input.value})`),element("span","",queryResult===null?t("เลือกการทำงาน","Choose an operation"):queryResult?t("✓ ครอบคลุม","✓ Covered"):t("✕ ไม่ครอบคลุม","✕ Not covered")));view.replaceChildren(...[...Array(21)].map((_,i)=>{const tick=element("div","range-tick");tick.append(element("small","",String(i)),element("span","range-tick-mark","│"));return tick;}),...ranges.map(([a,b])=>{const bar=element("div","range-bar");bar.style.left=`${a/20*100}%`;bar.style.width=`${(b-a)/20*100}%`;bar.append(element("strong","",`[${a}, ${b})`));return bar;}));}
  function update(add){const r=readRange();if(!r)return;queryResult=null;const[a,b]=r;const before=ranges.map(([x,y])=>`[${x}, ${y})`).join(" ∪ ")||"∅";if(add){let merged=[a,b],next=[],absorbed=[];for(const[x,y]of ranges){if(y<merged[0]||x>merged[1])next.push([x,y]);else{absorbed.push(`[${x}, ${y})`);merged=[Math.min(merged[0],x),Math.max(merged[1],y)];}}ranges=[...next,merged].sort((x,y)=>x[0]-y[0]);processNote=t(`1) เริ่มด้วย [${a}, ${b})\n2) ตรวจช่วงที่ทับ/แตะ: ${absorbed.join(", ")||"ไม่มี"}\n3) รวมขอบเขตเป็น [${merged[0]}, ${merged[1]})\n4) ผล: ${ranges.map(([x,y])=>`[${x}, ${y})`).join(" ∪ ")}`,`1) Start with [${a}, ${b})\n2) Merge overlapping/touching: ${absorbed.join(", ")||"none"}\n3) Expand to [${merged[0]}, ${merged[1]})\n4) Result: ${ranges.map(([x,y])=>`[${x}, ${y})`).join(" ∪ ")}`);setStatus(shell,t(`เพิ่ม [${a}, ${b}) แล้วรวมช่วงที่ทับ/แตะกัน`, `Added [${a}, ${b}) and merged overlapping/adjacent ranges.`),"success");}else{const next=[],cuts=[];for(const[x,y]of ranges){if(y<=a||x>=b)next.push([x,y]);else{const pieces=[];if(x<a){next.push([x,a]);pieces.push(`[${x}, ${a})`);}if(y>b){next.push([b,y]);pieces.push(`[${b}, ${y})`);}cuts.push(`[${x}, ${y}) → ${pieces.join(" ∪ ")||"∅"}`);}}ranges=next;processNote=t(`1) ก่อนลบ: ${before}\n2) ตัดส่วนที่ทับ [${a}, ${b}): ${cuts.join("; ")||"ไม่มีช่วงทับ"}\n3) ผล: ${ranges.map(([x,y])=>`[${x}, ${y})`).join(" ∪ ")||"∅"}`,`1) Before: ${before}\n2) Cut overlap with [${a}, ${b}): ${cuts.join("; ")||"no overlap"}\n3) Result: ${ranges.map(([x,y])=>`[${x}, ${y})`).join(" ∪ ")||"∅"}`);setStatus(shell,t(`ตัดช่วง [${a}, ${b}) ออกจากชุด`, `Removed interval [${a}, ${b}).`),"success");}render();}
  function query(){const r=readRange();if(!r)return;const[a,b]=r;queryResult=ranges.some(([x,y])=>x<=a&&y>=b);render();setStatus(shell,queryResult?t(`ช่วง [${a}, ${b}) เปิดครบ`,`[${a}, ${b}) is fully covered.`):t(`ช่วง [${a}, ${b}) ยังเปิดไม่ครบ`,`[${a}, ${b}) is not fully covered.`),queryResult?"success":"error");}
  render();
}

function mountCalendar(root) {
  const shell=createGameShell(root,{title:t("ปฏิทินจองเวลา I","My Calendar I"),description:t("รับจองช่วงเวลาเมื่อไม่ทับกับนัดที่ยืนยันแล้ว แสดงการตรวจทับบนเส้นเวลา","Accept a booking only when it does not overlap existing bookings; inspect the timeline check.")});
  let bookings=[[9,11],[14,16]],attempt=null,conflicts=[];
  const start=labelledInput(t("เวลาเริ่ม","Start time"),{type:"number",value:11,min:0,max:24});const end=labelledInput(t("เวลาจบ (ไม่รวม)","End time (exclusive)"),{type:"number",value:14,min:0,max:24});
  const timeline=element("div","calendar-timeline"),labels=element("div","calendar-booking-labels"),process=element("div","calendar-process");shell.board.append(start.label,end.label,process,timeline,labels);
  shell.actions.append(actionButton(t("จองช่วงเวลา","Book"),book,"button-primary"),actionButton(t("ล้างนัด","Clear bookings"),()=>{bookings=[];attempt=null;conflicts=[];render();setStatus(shell,t("ล้างนัดทั้งหมดแล้ว","All bookings cleared."));},"button-outline"));
  sidePanel(shell.sidebar,t("กฎการจอง","Booking rule"),t("ช่วงเวลา [start, end)","Interval [start, end)"),t("มีการทับเมื่อ start ใหม่ < end เดิม และ end ใหม่ > start เดิม ดังนั้นช่วงที่ต่อกันพอดีจองได้","Overlap occurs when newStart < oldEnd and newEnd > oldStart. Touching endpoints are allowed."));
  function render(){process.textContent=attempt?attempt.message:t("นัดที่ยืนยันจะแสดงบนเส้นเวลา 0–24","Confirmed bookings appear on the 0–24 timeline.");timeline.replaceChildren(...Array.from({length:25},(_,i)=>{const tick=calendarTick(i,24,element);return tick;}),...bookings.map(([a,b],i)=>{const bar=element("div","calendar-booking");bar.style.left=`${a/24*100}%`;bar.style.width=`${(b-a)/24*100}%`;bar.setAttribute("aria-label",t(`นัด ${i+1}: [${a}, ${b})`,`Booking ${i+1}: [${a}, ${b})`));return bar;}));if(attempt){const [a,b]=attempt.range;const bar=element("div",`calendar-attempt${attempt.ok?" is-accepted":" is-rejected"}`);bar.style.left=`${a/24*100}%`;bar.style.width=`${(b-a)/24*100}%`;bar.setAttribute("aria-label",t(`ช่วงทดลองจอง [${a}, ${b})`,`Booking attempt [${a}, ${b})`));timeline.append(bar);}labels.replaceChildren();bookings.forEach(([a,b],i)=>labels.append(element("span","calendar-label",t(`นัด ${i+1} [${a}, ${b})`,`Booking ${i+1} [${a}, ${b})`))));if(attempt){const[a,b]=attempt.range;labels.append(element("span",`calendar-label${attempt.ok?" is-accepted":" is-rejected"}`,t(`กำลังลอง [${a}, ${b})`,`Attempt [${a}, ${b})`)));}}
  function book(){const a=start.input.valueAsNumber,b=end.input.valueAsNumber;const valid=Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b<=24&&a<b;if(!valid){setStatus(shell,t("ใส่เวลาเป็นจำนวนเต็ม 0–24 และเวลาเริ่มต้องน้อยกว่าเวลาจบ","Enter integer times from 0 to 24, with start before end."),"error");return;}conflicts=bookings.filter(([x,y])=>a<y&&b>x);const ok=conflicts.length===0;const check=conflicts.map(([x,y])=>`[${x}, ${y})`).join(", ")||t("ไม่มีช่วงที่ทับ","none");attempt={range:[a,b],ok,message:t(`ตรวจ [${a}, ${b}): ${conflicts.length?`ทับกับ ${check} → ปฏิเสธการจอง`:`ไม่ทับกับนัดเดิม → รับจอง`}`,`Check [${a}, ${b}): ${conflicts.length?`overlaps ${check} → reject`:`no overlap → accept`}`)};if(ok){bookings.push([a,b]);bookings.sort((x,y)=>x[0]-y[0]);}render();setStatus(shell,ok?t(`รับจอง [${a}, ${b}) แล้ว`,`Booking [${a}, ${b}) accepted.`):t(`จองไม่ได้: ช่วงเวลาทับกับนัดเดิม`,`Booking rejected: time overlaps an existing event.`),ok?"success":"error");if(ok)showFeedback(shell,"success",`[${a}, ${b})`);}
  render();
}
