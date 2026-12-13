import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, settingsPanel, showFeedback, sidePanel, t } from "./shared.js";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===355)return mountTwitter(root);if(problem===384)return mountShuffle(root);if(problem===460)return mountLfu(root);if(problem===676)return mountMagic(root);return mountMapSum(root);}
function mountTwitter(root){
  const MIN_USERS=2;
  const MAX_USERS=6;
  const MIN_OPERATIONS=7;
  const MAX_OPERATIONS=16;
  const shell=createGameShell(root,{
    title:t("จำลอง Twitter","Design Twitter"),
    description:t("เดินทีละคำสั่งเพื่อดูว่าโพสต์ การติดตาม และการเลิกติดตามเปลี่ยนฟีดของผู้ใช้อย่างไร","Step through each command to see how posting, following, and unfollowing change a user's feed."),
  });
  let userCount=2;
  let operations=createScenario(2,7);
  let cursor=0;
  let follows=new Map();
  let posts=[];
  let nextTweetId=1;
  let lastOperation=null;
  let lastFeed=null;
  const operationList=element("div","tw-operations");
  operationList.setAttribute("role","list");
  operationList.setAttribute("aria-label",t("ลำดับคำสั่ง","Operation sequence"));
  const progress=element("p","tw-progress");
  const stepPanel=element("section","tw-step-panel");
  const usersView=element("div","tw-users");
  usersView.setAttribute("role","list");
  usersView.setAttribute("aria-label",t("ผู้ใช้และบัญชีที่ติดตาม","Users and followed accounts"));
  const timeline=element("div","tw-timeline");
  const feed=element("div","tw-feed");
  const operationHeading=element("h3","",t("ลำดับคำสั่ง","Operation sequence"));
  const composer=element("section","tw-composer");
  composer.append(
    element("h3","",t("เพิ่มคำสั่งเอง","Add your own operations")),
  );
  const userField=labelledInput(t("ผู้ใช้ปัจจุบัน","Current user"),{
    type:"number",value:1,min:1,max:MAX_USERS,step:1,
  });
  const postField=labelledInput(t("ข้อความโพสต์","Post text"),{placeholder:t("เขียนข้อความสั้น ๆ","Write a short post")});
  const composerButtons=element("div","tw-composer-actions");
  composerButtons.append(
    actionButton(t("สลับผู้ใช้","Switch user"),switchUser,"button-outline"),
    actionButton(t("เพิ่มคำสั่งโพสต์","Queue post"),queuePost,"button-primary"),
    actionButton(t("เพิ่มคำสั่งติดตาม","Queue follow"),()=>queueFollow("follow"),"button-outline"),
    actionButton(t("เพิ่มคำสั่งเลิกติดตาม","Queue unfollow"),()=>queueFollow("unfollow"),"button-outline"),
  );
  composer.append(userField.label,postField.label,composerButtons);
  const usersHeading=element("h3","",t("แผนภาพความสัมพันธ์ผู้ใช้","User follow graph"));
  const postsHeading=element("h3","",t("โพสต์ทั้งหมด","All posts"));
  const feedHeading=element("h3","",t("ฟีดที่คำสั่งล่าสุดขอ","Most recently requested feed"));
  shell.board.append(operationHeading,operationList,progress,stepPanel,composer,usersHeading,usersView,postsHeading,timeline,feedHeading,feed);
  const nextButton=actionButton(t("ทำขั้นถัดไป","Run next step"),nextStep,"button-primary");
  const resetButton=actionButton(t("เริ่มลำดับใหม่","Restart sequence"),reset,"button-outline");
  shell.actions.append(nextButton,resetButton);
  sidePanel(
    shell.sidebar,
    t("ฟีดข่าวส่วนตัว","Personal news feed"),
    t("ตัวเอง + คนที่ติดตาม","Self + followed users"),
    t("getNewsFeed รวมโพสต์ของผู้ใช้เองและบัญชีที่ติดตาม เรียงจากใหม่ไปเก่า และคืนได้ไม่เกิน 10 โพสต์","getNewsFeed combines your own posts and posts from followed accounts, newest first, and returns at most 10 tweets."),
  );
  const settings=settingsPanel(shell.sidebar,t("ตั้งค่าการสุ่ม","Randomization"),t("สุ่มจำนวนผู้ใช้และคำสั่ง","Randomize users and operations"));
  const usersField=labelledInput(t(`จำนวนผู้ใช้สูงสุด (${MIN_USERS}–${MAX_USERS})`,`Maximum users (${MIN_USERS}–${MAX_USERS})`),{
    type:"number",value:4,min:MIN_USERS,max:MAX_USERS,step:1,
  });
  const operationsField=labelledInput(t(`จำนวนคำสั่งสูงสุด (${MIN_OPERATIONS}–${MAX_OPERATIONS})`,`Maximum operations (${MIN_OPERATIONS}–${MAX_OPERATIONS})`),{
    type:"number",value:12,min:MIN_OPERATIONS,max:MAX_OPERATIONS,step:1,
  });
  const randomHint=element("p","module-side-description setting-range",t(
    "สุ่มจำนวนจริงตั้งแต่ 2 ถึงเพดานผู้ใช้ และ 7 ถึงเพดานคำสั่ง",
    "Randomizes the actual scenario from 2 through the user limit and 7 through the operation limit.",
  ));
  const randomButton=actionButton(t("ใช้เพดานและสุ่มใหม่","Apply limits and randomize"),randomize,"button-outline");
  settings.append(usersField.label,operationsField.label,randomHint,randomButton);
  usersField.input.addEventListener("input",()=>usersField.input.setCustomValidity(""));
  operationsField.input.addEventListener("input",()=>operationsField.input.setCustomValidity(""));
  userField.input.addEventListener("input",()=>userField.input.setCustomValidity(""));
  postField.input.addEventListener("input",()=>postField.input.setCustomValidity(""));
  reset();

  function createScenario(count,operationCount){
    const scenario=[
      {type:"post",user:1,text:t("สวัสดีทุกคน","Hello everyone")},
      {type:"post",user:2,text:t("เริ่มวันใหม่แล้ว","Starting a new day")},
      {type:"follow",user:1,target:2},
      {type:"post",user:2,text:t("มีเรื่องมาเล่า","Here's an update")},
      {type:"feed",user:1},
      {type:"unfollow",user:1,target:2},
      {type:"feed",user:1},
    ];
    const users=Array.from({length:count},(_,index)=>index+1);
    const otherFor=(user)=>users.filter((candidate)=>candidate!==user)[randomInteger(0,count-2)];
    while(scenario.length<operationCount){
      const user=users[randomInteger(0,count-1)];
      const kind=randomInteger(0,3);
      if(kind===0)scenario.push({type:"post",user,text:t(`โพสต์ตัวอย่าง ${scenario.length+1}`,`Sample post ${scenario.length+1}`)});
      else if(kind===1)scenario.push({type:"follow",user,target:otherFor(user)});
      else if(kind===2)scenario.push({type:"unfollow",user,target:otherFor(user)});
      else scenario.push({type:"feed",user});
    }
    return scenario;
  }

  function operationText(operation){
    if(operation.type==="post")return t(`โพสต์โดย @${operation.user}`,`Post by @${operation.user}`);
    if(operation.type==="follow")return t(`@${operation.user} ติดตาม @${operation.target}`,`@${operation.user} follows @${operation.target}`);
    if(operation.type==="unfollow")return t(`@${operation.user} เลิกติดตาม @${operation.target}`,`@${operation.user} unfollows @${operation.target}`);
    return t(`อ่านฟีดของ @${operation.user}`,`Read @${operation.user}'s feed`);
  }

  function selectedUser(){
    const user=userField.input.valueAsNumber;
    const valid=Number.isInteger(user)&&user>=1&&user<=userCount;
    userField.input.max=String(userCount);
    userField.input.setCustomValidity(valid?"":t(
      `เลือกผู้ใช้ตั้งแต่ 1 ถึง ${userCount}`,
      `Choose a user from 1 to ${userCount}.`,
    ));
    if(!userField.input.reportValidity())return null;
    return user;
  }

  function switchUser(){
    const user=selectedUser();
    if(user===null)return;
    userField.input.value=String(user%userCount+1);
  }

  function queuePost(){
    const user=selectedUser();
    if(user===null)return;
    const text=postField.input.value.trim();
    postField.input.setCustomValidity(text?"":t("ใส่ข้อความก่อนเพิ่มคำสั่งโพสต์","Enter text before queuing a post."));
    if(!postField.input.reportValidity())return;
    operations.push({type:"post",user,text});
    postField.input.value="";
    render();
    setStatus(shell,t(`เพิ่มคำสั่งโพสต์ของ @${user} ไว้ท้ายลำดับ`,`Queued a post by @${user}.`));
  }

  function queueFollow(type){
    const user=selectedUser();
    if(user===null)return;
    const target=user%userCount+1;
    operations.push({type,user,target});
    render();
    setStatus(shell,t(
      `เพิ่มคำสั่ง${type==="follow"?"ติดตาม":"เลิกติดตาม"} @${target} ไว้ท้ายลำดับ`,
      `Queued ${type==="follow"?"follow":"unfollow"} for @${target}.`,
    ));
  }

  function render(){
    operationList.replaceChildren(...operations.map((operation,index)=>{
      const state=index<cursor?"is-complete":index===cursor?"is-current":"";
      const item=element("div",`tw-operation ${state}`);
      item.setAttribute("role","listitem");
      item.append(
        element("span","tw-operation-number",String(index+1)),
        element("span","tw-operation-label",operationText(operation)),
      );
      return item;
    }));
    progress.textContent=t(
      `ทำแล้ว ${cursor}/${operations.length} คำสั่ง`,
      `${cursor}/${operations.length} operations complete`,
    );
    nextButton.disabled=cursor===operations.length;
    renderStep();
    renderUsers();
    renderPosts();
    renderFeed();
  }

  function renderStep(){
    if(!lastOperation){
      stepPanel.replaceChildren(
        element("p","tw-step-kicker",t("เริ่มต้น","Start")),
        element("h3","",t("ยังไม่มีโพสต์หรือความสัมพันธ์","No posts or follow relationships yet")),
        element("p","tw-step-note",t("ทำขั้นถัดไปเพื่อเพิ่มข้อมูลหนึ่งคำสั่ง แล้วสังเกตการเปลี่ยนแปลงด้านล่าง","Run the next step to apply one operation, then inspect the changes below.")),
      );
      return;
    }
    stepPanel.replaceChildren(
      element("p","tw-step-kicker",t(`ผลจากขั้นที่ ${cursor}`,`Result of step ${cursor}`)),
      element("h3","",lastOperation.message),
      element("p","tw-step-note",lastOperation.explanation),
    );
  }

  function renderUsers(){
    usersView.replaceChildren(...Array.from({length:userCount},(_,index)=>{
      const user=index+1;
      const card=element("article",`tw-user${lastOperation?.user===user?" is-current":""}`);
      card.setAttribute("role","listitem");
      card.append(element("strong","tw-user-name",`@${user}`));
      const following=follows.get(user);
      const targets=[...following].sort((a,b)=>a-b);
      const followingView=element("div","tw-following");
      followingView.append(...(targets.length
        ?targets.map((target)=>element("span","tw-follow-chip",`@${target}`))
        :[element("span","tw-follow-empty",t("ยังไม่มีใคร","Nobody yet"))]));
      card.append(
        element("span","tw-user-caption",t("กำลังติดตาม","Following")),
        followingView,
      );
      return card;
    }));
  }

  function renderPosts(){
    const newest=[...posts].sort((a,b)=>b.id-a.id);
    timeline.replaceChildren(...(newest.length
      ?newest.map((item)=>postCard(item))
      :[element("p","tw-empty",t("ยังไม่มีโพสต์","No posts yet"))]));
  }

  function renderFeed(){
    if(!lastFeed){
      feed.replaceChildren(element("p","tw-empty",t("ฟีดจะแสดงเมื่อทำคำสั่ง getNewsFeed","The feed appears after a getNewsFeed operation.")));
      return;
    }
    feed.replaceChildren(element("p","tw-feed-owner",t(`ผลลัพธ์ของ @${lastFeed.user}`,`Results for @${lastFeed.user}`)),...(lastFeed.posts.length
      ?lastFeed.posts.map((item)=>postCard(item))
      :[element("p","tw-empty",t("ไม่มีโพสต์ที่เข้าเงื่อนไข","No matching posts"))]));
  }

  function postCard(item){
    const card=element("article","tw-post");
    card.append(
      element("span","tw-post-author",`@${item.user}`),
      element("span","tw-post-id",`#${item.id}`),
      element("p","tw-post-text",item.text),
    );
    return card;
  }

  function nextStep(){
    if(cursor>=operations.length)return;
    const operation=operations[cursor];
    let message;
    let explanation;
    if(operation.type==="post"){
      const tweet={id:nextTweetId++,user:operation.user,text:operation.text};
      posts.push(tweet);
      message=t(`@${operation.user} โพสต์ #${tweet.id}`,`@${operation.user} posted #${tweet.id}`);
      explanation=t("บันทึกข้อความพร้อมผู้เขียนและลำดับเวลา ฟีดจะนำโพสต์นี้ไปเรียงตามเวลา","Store the tweet with its author and timestamp; feeds can order it by recency.");
    }else if(operation.type==="follow"){
      const alreadyFollowing=follows.get(operation.user).has(operation.target);
      follows.get(operation.user).add(operation.target);
      message=alreadyFollowing
        ?t(`@${operation.user} ติดตาม @${operation.target} อยู่แล้ว`,`@${operation.user} already follows @${operation.target}`)
        :t(`@${operation.user} เริ่มติดตาม @${operation.target}`,`@${operation.user} now follows @${operation.target}`);
      explanation=alreadyFollowing
        ?t("เซต follows มีบัญชีนี้อยู่แล้ว การเพิ่มซ้ำจึงไม่เปลี่ยนสถานะ","The account is already in the follows set, so adding it again changes nothing.")
        :t("เพิ่มบัญชีในชุด follows ของผู้ใช้ โพสต์ของบัญชีนั้นจะปรากฏเมื่อเรียกฟีด","Add the account to the user's follows set. Their posts become eligible for the feed.");
    }else if(operation.type==="unfollow"){
      const wasFollowing=follows.get(operation.user).has(operation.target);
      follows.get(operation.user).delete(operation.target);
      message=wasFollowing
        ?t(`@${operation.user} เลิกติดตาม @${operation.target}`,`@${operation.user} unfollowed @${operation.target}`)
        :t(`@${operation.user} ไม่ได้ติดตาม @${operation.target} อยู่แล้ว`,`@${operation.user} was not following @${operation.target}`);
      explanation=wasFollowing
        ?t("ลบบัญชีออกจากชุด follows โพสต์ใหม่ของบัญชีนั้นจะไม่ถูกรวมในฟีด","Remove the account from follows; their posts are excluded from future feed queries.")
        :t("บัญชีนี้ไม่อยู่ในชุด follows อยู่แล้ว สถานะจึงไม่เปลี่ยน","The account is already absent from follows, so the state stays the same.");
    }else{
      const visible=posts.filter((item)=>item.user===operation.user||follows.get(operation.user).has(item.user))
        .sort((a,b)=>b.id-a.id)
        .slice(0,10);
      lastFeed={user:operation.user,posts:visible};
      message=t(`getNewsFeed(@${operation.user}) คืน ${visible.length} โพสต์`,`getNewsFeed(@${operation.user}) returns ${visible.length} posts`);
      explanation=t("รวมโพสต์ของตัวเองกับผู้ใช้ที่ติดตาม เรียงใหม่ไปเก่า แล้วเลือกไม่เกิน 10 รายการ","Combine own and followed users' posts, sort newest first, and take at most 10.");
    }
    lastOperation={...operation,message,explanation};
    cursor++;
    render();
    setStatus(shell,message,cursor===operations.length?"success":"");
    if(cursor===operations.length)showFeedback(shell,"success",t("จบลำดับคำสั่งแล้ว","Operation sequence complete."));
  }

  function reset(){
    cursor=0;
    follows=new Map(Array.from({length:userCount},(_,index)=>[index+1,new Set()]));
    posts=[];
    nextTweetId=1;
    lastOperation=null;
    lastFeed=null;
    clearFeedback(shell);
    render();
    setStatus(shell,t("เริ่มลำดับใหม่จากสถานะว่าง","Sequence restarted from an empty state."));
  }

  function randomize(){
    const maxUsers=usersField.input.valueAsNumber;
    const maxOperations=operationsField.input.valueAsNumber;
    const validUsers=Number.isInteger(maxUsers)&&maxUsers>=MIN_USERS&&maxUsers<=MAX_USERS;
    const validOperations=Number.isInteger(maxOperations)&&maxOperations>=MIN_OPERATIONS&&maxOperations<=MAX_OPERATIONS;
    usersField.input.setCustomValidity(validUsers?"":t(
      `ใส่จำนวนเต็มตั้งแต่ ${MIN_USERS} ถึง ${MAX_USERS}`,
      `Enter an integer from ${MIN_USERS} to ${MAX_USERS}.`,
    ));
    operationsField.input.setCustomValidity(validOperations?"":t(
      `ใส่จำนวนเต็มตั้งแต่ ${MIN_OPERATIONS} ถึง ${MAX_OPERATIONS}`,
      `Enter an integer from ${MIN_OPERATIONS} to ${MAX_OPERATIONS}.`,
    ));
    if(!usersField.input.reportValidity()||!operationsField.input.reportValidity())return;
    userCount=randomInteger(MIN_USERS,maxUsers);
    userField.input.max=String(userCount);
    userField.input.value="1";
    userField.input.setCustomValidity("");
    operations=createScenario(userCount,randomInteger(MIN_OPERATIONS,maxOperations));
    reset();
  }
}
function mountShuffle(root){
  const MIN_LENGTH=2;
  const MAX_LENGTH=12;
  const MIN_MAGNITUDE=6;
  const MAX_MAGNITUDE=50;
  const shell=createGameShell(root,{
    title:t("สับอาร์เรย์","Shuffle an Array"),
    description:t("ใช้ Fisher–Yates สุ่มตำแหน่งจากช่วงที่ยังไม่ล็อก แล้วสลับทีละขั้น","Use Fisher–Yates to choose a position from the unfixed range and swap one step at a time."),
  });
  let original=[6,-2,1,8,3,9,4];
  let values=[...original];
  let nextIndex=values.length-1;
  let swaps=[];
  let currentSwap=null;
  const originalView=element("div","shuffle-original");
  const arrayView=element("div","shuffle-array");
  const progress=element("p","shuffle-progress");
  const explanation=element("section","shuffle-explanation");
  const history=element("div","shuffle-history");
  const originalHeading=element("h3","",t("อาร์เรย์ต้นฉบับ","Original array"));
  const arrayHeading=element("h3","",t("อาร์เรย์ที่กำลังสับ","Array being shuffled"));
  const historyHeading=element("h3","",t("ประวัติการสลับ","Swap history"));
  shell.board.append(originalHeading,originalView,arrayHeading,progress,arrayView,explanation,historyHeading,history);
  const nextButton=actionButton(t("สลับขั้นถัดไป","Next swap"),nextStep,"button-primary");
  const shuffleButton=actionButton(t("สับให้เสร็จ","Shuffle all"),shuffleAll,"button-secondary");
  const resetButton=actionButton(t("คืนอาร์เรย์ต้นฉบับ","Reset to original"),reset,"button-outline");
  shell.actions.append(nextButton,shuffleButton,resetButton);
  sidePanel(
    shell.sidebar,
    t("Fisher–Yates","Fisher–Yates"),
    t("ล็อกค่าจากขวาไปซ้าย","Fix values from right to left"),
    t(
      "ที่ดัชนี i สุ่ม j ตั้งแต่ 0 ถึง i แล้วสลับ A[i] กับ A[j] เมื่อจบแต่ละขั้น ค่าทางขวาจะไม่ถูกสุ่มซ้ำอีก",
      "At index i, choose j uniformly from 0 through i and swap A[i] with A[j]. Once a step ends, the value at the right is fixed and will not be chosen again.",
    ),
  );
  const settings=settingsPanel(shell.sidebar,t("ตั้งค่าการสุ่ม","Randomization"),t("สุ่มอาร์เรย์ใหม่","Randomize a new array"));
  const lengthLimitField=labelledInput(t(`ความยาวสูงสุด (${MIN_LENGTH}–${MAX_LENGTH})`,`Maximum array length (${MIN_LENGTH}–${MAX_LENGTH})`),{
    type:"number",value:9,min:MIN_LENGTH,max:MAX_LENGTH,step:1,
  });
  const magnitudeField=labelledInput(t(`ช่วงค่าสูงสุด (${MIN_MAGNITUDE}–${MAX_MAGNITUDE})`,`Maximum value magnitude (${MIN_MAGNITUDE}–${MAX_MAGNITUDE})`),{
    type:"number",value:15,min:MIN_MAGNITUDE,max:MAX_MAGNITUDE,step:1,
  });
  const randomHint=element("p","module-side-description setting-range",t(
    "สุ่มความยาวตั้งแต่ 2 ถึงเพดาน และเลือกจำนวนเต็มไม่ซ้ำจาก −ช่วง ถึง +ช่วง",
    "Randomizes the length from 2 through the limit and samples unique integers from −range to +range.",
  ));
  const randomButton=actionButton(t("ใช้ค่าและสุ่มอาร์เรย์","Apply and randomize array"),randomize,"button-outline");
  settings.append(lengthLimitField.label,magnitudeField.label,randomHint,randomButton);
  lengthLimitField.input.addEventListener("input",()=>lengthLimitField.input.setCustomValidity(""));
  magnitudeField.input.addEventListener("input",()=>magnitudeField.input.setCustomValidity(""));
  render();
  setStatus(shell,t("เริ่มที่ i = n−1 แล้วสุ่ม j ในช่วง 0 ถึง i","Start at i = n−1, then choose j from 0 through i."));

  function isComplete(){
    return nextIndex<=0;
  }

  function renderArray(container,array,isOriginal=false){
    container.replaceChildren(...array.map((value,index)=>{
      if(isOriginal){
        const cell=element("span","shuffle-original-value",`${index}: ${value}`);
        return cell;
      }
      const state=isComplete()
        ?"is-fixed"
        :index>nextIndex
          ?"is-fixed"
          :index===nextIndex
            ?"is-active"
            :"";
      const isSwap=currentSwap&&(index===currentSwap.i||index===currentSwap.j);
      const cell=element("div",`shuffle-cell ${state}${isSwap?" is-swapped":""}`);
      cell.setAttribute("aria-label",t(
        `ดัชนี ${index}, ค่า ${value}${index>nextIndex||isComplete()?", ล็อกแล้ว":index===nextIndex?", กำลังสุ่ม":""}`,
        `Index ${index}, value ${value}${index>nextIndex||isComplete()?", fixed":index===nextIndex?", active":""}`,
      ));
      cell.append(element("span","shuffle-index",`i=${index}`),element("strong","shuffle-value",String(value)));
      if(isSwap)cell.append(element("span","shuffle-swap-mark",t("สลับ","swap")));
      return cell;
    }));
  }

  function render(){
    renderArray(originalView,original,true);
    renderArray(arrayView,values);
    progress.textContent=t(
      `ทำแล้ว ${swaps.length}/${original.length-1} ครั้ง · ${isComplete()?"ล็อกครบทุกตำแหน่ง":`ตำแหน่งถัดไป i = ${nextIndex}`}`,
      `${swaps.length}/${original.length-1} swaps · ${isComplete()?"all positions fixed":`next index i = ${nextIndex}`}`,
    );
    nextButton.disabled=isComplete();
    renderExplanation();
    history.replaceChildren(...(swaps.length
      ?swaps.map((swap,index)=>element("span","shuffle-history-item",`${index+1}. A[${swap.i}] ↔ A[${swap.j}]`))
      :[element("span","shuffle-history-empty",t("ยังไม่มีการสลับ","No swaps yet"))]));
  }

  function renderExplanation(){
    if(!currentSwap){
      explanation.replaceChildren(
        element("p","shuffle-kicker",t("เริ่มต้น","Start")),
        element("h3","",t(`i = ${nextIndex}`,`i = ${nextIndex}`)),
        element("p","shuffle-note",t(
          `สุ่ม j ตั้งแต่ 0 ถึง ${nextIndex} แล้วสลับค่าที่ดัชนี i กับ j`,
          `Choose j uniformly from 0 through ${nextIndex}, then swap the values at i and j.`,
        )),
      );
      return;
    }
    const finished=isComplete();
    explanation.replaceChildren(
      element("p","shuffle-kicker",finished?t("สับครบแล้ว","Shuffle complete"):t(`ขั้น ${swaps.length} จาก ${original.length-1}`,`Step ${swaps.length} of ${original.length-1}`)),
      element("h3","",t(
        `สุ่ม j = ${currentSwap.j} · สลับ A[${currentSwap.i}] กับ A[${currentSwap.j}]`,
        `Choose j = ${currentSwap.j} · swap A[${currentSwap.i}] with A[${currentSwap.j}]`,
      )),
      element("p","shuffle-equation",`${currentSwap.beforeI} ↔ ${currentSwap.beforeJ}  →  ${currentSwap.afterI} ↔ ${currentSwap.afterJ}`),
      element("p","shuffle-note",finished
        ?t("ทุกตำแหน่งถูกกำหนดเพียงครั้งเดียว จึงได้ permutation แบบสุ่ม","Every position was fixed exactly once, producing a uniformly shuffled permutation.")
        :t(`ล็อกตำแหน่ง ${currentSwap.i} แล้ว เหลือช่วง 0 ถึง ${nextIndex} ให้สุ่มต่อ`,`Index ${currentSwap.i} is fixed; continue with the remaining range 0 through ${nextIndex}.`)),
    );
  }

  function applyNextSwap(){
    if(isComplete())return false;
    const i=nextIndex;
    const j=randomInteger(0,i);
    const beforeI=values[i];
    const beforeJ=values[j];
    [values[i],values[j]]=[values[j],values[i]];
    const swap={i,j,beforeI,beforeJ,afterI:values[i],afterJ:values[j]};
    swaps.push(swap);
    currentSwap=swap;
    nextIndex--;
    return true;
  }

  function nextStep(){
    if(!applyNextSwap())return;
    render();
    if(isComplete()){
      setStatus(shell,t("สับครบแล้ว ได้อาร์เรย์ใหม่หนึ่ง permutation","Shuffle complete: produced a new permutation."),"success");
      showFeedback(shell,"success",t("สับครบทุกขั้นแล้ว","All Fisher–Yates steps are complete."));
    }else{
      setStatus(shell,t(
        `สลับ A[${currentSwap.i}] กับ A[${currentSwap.j}] แล้ว`,
        `Swapped A[${currentSwap.i}] with A[${currentSwap.j}].`,
      ));
    }
  }

  function shuffleAll(){
    resetState();
    while(applyNextSwap()){}
    render();
    setStatus(shell,t("สับครบแล้ว ได้อาร์เรย์ใหม่หนึ่ง permutation","Shuffle complete: produced a new permutation."),"success");
    showFeedback(shell,"success",t("สับครบทุกขั้นแล้ว","All Fisher–Yates steps are complete."));
  }

  function resetState(){
    values=[...original];
    nextIndex=values.length-1;
    swaps=[];
    currentSwap=null;
    clearFeedback(shell);
  }

  function reset(){
    resetState();
    render();
    setStatus(shell,t("คืนอาร์เรย์ต้นฉบับแล้ว","Restored the original array."));
  }

  function randomize(){
    const maxLength=lengthLimitField.input.valueAsNumber;
    const magnitude=magnitudeField.input.valueAsNumber;
    const validLength=Number.isInteger(maxLength)&&maxLength>=MIN_LENGTH&&maxLength<=MAX_LENGTH;
    const validMagnitude=Number.isInteger(magnitude)&&magnitude>=MIN_MAGNITUDE&&magnitude<=MAX_MAGNITUDE;
    lengthLimitField.input.setCustomValidity(validLength?"":t(
      `ใส่ความยาวจำนวนเต็มตั้งแต่ ${MIN_LENGTH} ถึง ${MAX_LENGTH}`,
      `Enter an integer length from ${MIN_LENGTH} to ${MAX_LENGTH}.`,
    ));
    magnitudeField.input.setCustomValidity(validMagnitude?"":t(
      `ใส่ช่วงจำนวนเต็มตั้งแต่ ${MIN_MAGNITUDE} ถึง ${MAX_MAGNITUDE}`,
      `Enter an integer magnitude from ${MIN_MAGNITUDE} to ${MAX_MAGNITUDE}.`,
    ));
    if(!lengthLimitField.input.reportValidity()||!magnitudeField.input.reportValidity())return;
    const length=randomInteger(MIN_LENGTH,maxLength);
    const pool=Array.from({length:magnitude*2+1},(_,index)=>index-magnitude);
    for(let index=0;index<length;index++){
      const chosen=randomInteger(index,pool.length-1);
      [pool[index],pool[chosen]]=[pool[chosen],pool[index]];
    }
    original=pool.slice(0,length);
    resetState();
    render();
    setStatus(shell,t(`สุ่มอาร์เรย์ใหม่ ${length} ค่าแล้ว`,`Randomized a new array with ${length} values.`));
  }
}
function mountLfu(root){
  const shell=createGameShell(root,{title:t("LFU Cache","LFU Cache"),description:t("เพิ่มค่าและเข้าถึง key เมื่อเต็มแล้วจะนำ key ที่มีความถี่ใช้น้อยที่สุดออก","Add values and access keys. When full, evict the least frequently used key.")});const capacity=3;let cache=new Map(),clock=0;const key=labelledInput(t("Key","Key"),{value:"a"});const value=labelledInput(t("Value","Value"),{value:"1"});const view=element("div","number-tiles");shell.board.append(key.label,value.label,view);shell.actions.append(actionButton(t("Put","Put"),put,"button-primary"),actionButton(t("Get","Get"),get,"button-outline"),actionButton(t("เริ่มใหม่","Reset"),()=>{cache=new Map();clock=0;render();},"button-secondary"));sidePanel(shell.sidebar,t("Frequency","Frequency"),t("ความถี่ต่ำสุดถูกนำออก","Lowest frequency is evicted"),t("ถ้าความถี่เท่ากัน ให้นำ key ที่ไม่ถูกใช้มานานที่สุดออก","When frequencies tie, evict the least recently used key."));
  function render(){view.replaceChildren(...[...cache].map(([k,item])=>element("span","stat-chip",`${k}:${item.value} · f${item.freq}`)));}
  function put(){const k=key.input.value.trim(),v=value.input.value;if(!k)return;if(cache.has(k)){const item=cache.get(k);item.value=v;item.freq++;item.time=clock++;}else{if(cache.size===capacity){const victim=[...cache].sort((a,b)=>a[1].freq-b[1].freq||a[1].time-b[1].time)[0][0];cache.delete(victim);setStatus(shell,t(`นำ ${victim} ออกจาก cache`,`Evicted ${victim}.`));}cache.set(k,{value:v,freq:1,time:clock++});}render();}
  function get(){const k=key.input.value.trim();if(!cache.has(k)){setStatus(shell,t("ไม่พบ key นี้","Key not found."),"error");return;}const item=cache.get(k);item.freq++;item.time=clock++;setStatus(shell,t(`ค่า ${k} คือ ${item.value}`,`Value for ${k} is ${item.value}.`),"success");render();}
  render();
}
function mountMagic(root){
  const shell=createGameShell(root,{title:t("Magic Dictionary","Implement Magic Dictionary"),description:t("ค้นหาคำที่ต่างจากคำในพจนานุกรมเพียงหนึ่งตัวอักษร","Search for a word differing from a dictionary word by exactly one character.")});const words=new Set(["hello","hallo","leetcode"]);const add=labelledInput(t("คำที่จะเพิ่ม","Word to add"));const query=labelledInput(t("คำค้น","Search word"));const list=element("div","number-tiles");shell.board.append(add.label,query.label,list);shell.actions.append(actionButton(t("เพิ่มคำ","Add word"),()=>{if(add.input.value.trim())words.add(add.input.value.trim());render();},"button-outline"),actionButton(t("ค้นหาแบบเปลี่ยนหนึ่งตัว","Search with one changed letter"),search,"button-primary"));sidePanel(shell.sidebar,t("ต่างหนึ่งตำแหน่ง","One position different"),t("ความยาวต้องเท่ากัน","Length must match"),t("นับจำนวนตำแหน่งที่ต่างกัน และต้องเท่ากับหนึ่งพอดี","Count differing positions; the total must be exactly one."));
  function render(){list.replaceChildren(...[...words].sort().map(word=>element("span","stat-chip",word)));}
  function search(){const q=query.input.value.trim();const found=[...words].some(word=>word.length===q.length&&[...word].filter((ch,i)=>ch!==q[i]).length===1);setStatus(shell,found?t("พบคำที่ต่างหนึ่งตัว","Found a one-letter match."):t("ไม่พบคำที่ต่างเพียงหนึ่งตัว","No word differs by exactly one letter."),found?"success":"error");if(found)showFeedback(shell,"success",t("ต่างกันหนึ่งตำแหน่งพอดี","Exactly one position differs."));}
  render();
}
function mountMapSum(root){
  const shell=createGameShell(root,{title:t("Map Sum Pairs","Map Sum Pairs"),description:t("เพิ่มหรือแทนค่าของคำ แล้วหาผลรวมค่าของคำที่มี prefix เดียวกัน","Insert or update word values, then sum values sharing a prefix.")});const map=new Map([["apple",3],["app",2]]);const word=labelledInput(t("Word","Word"),{value:"apple"});const value=labelledInput(t("Value","Value"),{type:"number",value:3});const prefix=labelledInput(t("Prefix to sum","Prefix to sum"),{value:"ap"});const list=element("div","number-tiles");shell.board.append(word.label,value.label,prefix.label,list);shell.actions.append(actionButton(t("บันทึกคำ","Insert word"),insert,"button-outline"),actionButton(t("รวม prefix","Sum prefix"),sum,"button-primary"));sidePanel(shell.sidebar,t("คำนำหน้า","Prefix"),t("รวมทุกคำที่ขึ้นต้นเหมือนกัน","Sum words with the same start"),t("การเพิ่มคำเดิมอีกครั้งจะแทนค่าก่อนหน้า ไม่ได้นำมาบวกเพิ่ม","Inserting the same word again replaces its previous value rather than adding to it."));
  function render(){list.replaceChildren(...[...map].map(([k,v])=>element("span","stat-chip",`${k}: ${v}`)));}
  function insert(){const k=word.input.value.trim(),v=Number(value.input.value);if(k&&Number.isFinite(v)){map.set(k,v);render();setStatus(shell,t("บันทึกค่าแล้ว","Value stored."));}}
  function sum(){const p=prefix.input.value;const total=[...map].filter(([k])=>k.startsWith(p)).reduce((s,[,v])=>s+v,0);setStatus(shell,t(`ผลรวม ${p} = ${total}`,`Sum for ${p} = ${total}.`),"success");showFeedback(shell,"success",String(total));}
  render();
}
