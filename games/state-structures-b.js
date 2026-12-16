import { actionButton, clearFeedback, comparePanel, createGameShell, element, labelledInput, randomInteger, setStatus, settingsPanel, showFeedback, sidePanel, t } from "./shared.js";
import { MAX_OPERATIONS, MAX_VALUE, MIN_OPERATIONS, MIN_VALUE, buildMapWalkSteps, randomizeMapSum } from "./map-sum-pairs-core.js?v=387";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===355)return mountTwitter(root);if(problem===384)return mountShuffle(root);if(problem===676)return mountMagic(root);return mountMapSum(root);}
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
function mountMagic(root){
  const shell=createGameShell(root,{title:t("Magic Dictionary","Implement Magic Dictionary"),description:t("ค้นหาคำที่ต่างจากคำในพจนานุกรมเพียงหนึ่งตัวอักษร","Search for a word differing from a dictionary word by exactly one character.")});const words=new Set(["hello","hallo","leetcode"]);const add=labelledInput(t("คำที่จะเพิ่ม","Word to add"));const query=labelledInput(t("คำค้น","Search word"));const list=element("div","number-tiles");shell.board.append(add.label,query.label,list);shell.actions.append(actionButton(t("เพิ่มคำ","Add word"),()=>{if(add.input.value.trim())words.add(add.input.value.trim());render();},"button-outline"),actionButton(t("ค้นหาแบบเปลี่ยนหนึ่งตัว","Search with one changed letter"),search,"button-primary"));sidePanel(shell.sidebar,t("ต่างหนึ่งตำแหน่ง","One position different"),t("ความยาวต้องเท่ากัน","Length must match"),t("นับจำนวนตำแหน่งที่ต่างกัน และต้องเท่ากับหนึ่งพอดี","Count differing positions; the total must be exactly one."));
  function render(){list.replaceChildren(...[...words].sort().map(word=>element("span","stat-chip",word)));}
  function search(){const q=query.input.value.trim();const found=[...words].some(word=>word.length===q.length&&[...word].filter((ch,i)=>ch!==q[i]).length===1);setStatus(shell,found?t("พบคำที่ต่างหนึ่งตัว","Found a one-letter match."):t("ไม่พบคำที่ต่างเพียงหนึ่งตัว","No word differs by exactly one letter."),found?"success":"error");if(found)showFeedback(shell,"success",t("ต่างกันหนึ่งตำแหน่งพอดี","Exactly one position differs."));}
  render();
}
function labelledSelect(labelText, options, value) {
  const label = element("label", "module-field", labelText);
  const select = document.createElement("select");
  select.className = "module-select";
  for (const [optionValue, optionText] of options) {
    const option = document.createElement("option");
    option.value = optionValue;
    option.textContent = optionText;
    select.append(option);
  }
  select.value = value;
  label.append(select);
  return { label, input: select };
}

function mountMapSum(root) {
  const shell = createGameShell(root, {
    title: t("Map Sum Pairs", "Map Sum Pairs"),
    description: t(
      "เพิ่มหรือแทนค่าของคำ แล้วรวมค่าของคำทั้งหมดที่ขึ้นต้นด้วย prefix ที่กำหนด — trie โตตามการ insert และ sum วิ่งบนต้นไม้ทีละตัวอักษร",
      "Add or update word values, then sum the values of all words that start with a prefix. The trie grows on inserts and sum walks it character by character.",
    ),
  });
  const sidebar = shell.sidebar;

  let operationLimit = 7;
  let valueLimit = 9;
  let speed = 700;
  let operations = randomizeMapSum({ operationLimit, valueLimit });
  let steps = buildMapWalkSteps(operations);
  let stepIndex = 0;
  let hasStarted = false;
  let autoTimer = null;

  const stats = element("div", "map-sum-stats");
  const stepNumberStat = makeStat(
    stats,
    t("ขั้นปัจจุบัน", "Current step"),
    element("strong", "map-sum-stat-value", "1"),
  );
  const trieStat = makeStat(
    stats,
    t("โหนดใน trie", "Trie nodes"),
    element("strong", "map-sum-stat-value", "1"),
  );
  const resultsStat = makeStat(
    stats,
    t("ผลรวมที่คำนวณ", "Sums computed"),
    element("strong", "map-sum-stat-value", "0"),
  );

  const stepCard = element("article", "obp-step-card map-sum-step-card");
  const stepKicker = element("p", "obp-step-kicker");
  const stepTitle = element("h3", "");
  const stepBody = element("p", "obp-step-body");
  const stepMath = element("p", "obp-step-math");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const triePanel = element("section", "map-sum-panel map-sum-trie-panel");
  const trieHeading = element("div", "map-sum-panel-heading");
  const trieTitle = element("h3", "", t("โครงสร้าง trie", "Trie structure"));
  const trieCount = element("span", "map-sum-count", "");
  trieHeading.append(trieTitle, trieCount);
  const trieHint = element(
    "p",
    "map-sum-panel-hint",
    t(
      "โครงสร้างเต็มของโจทย์ถูกแสดงไว้เลยนะ โหนดที่สร้างแล้วจะสว่างและแสดง prefix_sum ส่วนโหนดที่ยังไม่สร้างจะองุ่นและแสดง —",
      "The full trie for this scenario is shown right away. Created nodes are lit and show their prefix_sum; nodes that do not exist yet stay dimmed and show —.",
    ),
  );
  const trieHost = element("div", "map-sum-trie");
  trieHost.setAttribute("role", "img");
  trieHost.setAttribute(
    "aria-label",
    t("โครงสร้าง trie ที่สร้างแล้ว พร้อมโหนดที่ยังไม่สร้าง", "Trie with created and not-yet-created nodes"),
  );
  triePanel.append(trieHeading, trieHint, trieHost);

  const valuesPanel = element("section", "map-sum-panel map-sum-values-panel");
  const valuesHeading = element("div", "map-sum-panel-heading");
  const valuesTitle = element("h3", "", t("ค่าใน Map (mp)", "Word values (mp)"));
  const valuesCount = element("span", "map-sum-count", "");
  valuesHeading.append(valuesTitle, valuesCount);
  const valuesHint = element(
    "p",
    "map-sum-panel-hint",
    t(
      "ค่าปัจจุบันต่อ key ใช้คำนวณ delta เมื่อแทนค่าเดิม",
      "Current value per key, used to calculate the insert delta.",
    ),
  );
  const valuesList = element("div", "map-sum-values");
  valuesList.setAttribute("role", "list");
  valuesPanel.append(valuesHeading, valuesHint, valuesList);

  const resultsPanel = element("section", "map-sum-panel");
  const resultsHeading = element("div", "map-sum-panel-heading");
  const resultsTitle = element("h3", "", t("ผลรวมที่คำนวณแล้ว", "Sums computed so far"));
  const resultsCount = element("span", "map-sum-count", "");
  resultsHeading.append(resultsTitle, resultsCount);
  const resultsHint = element(
    "p",
    "map-sum-panel-hint",
    t(
      "เฉพาะคำสั่ง sum ที่จบแล้วจึงจะแสดง",
      "Only completed sum operations appear here.",
    ),
  );
  const resultsList = element("div", "map-sum-results");
  resultsPanel.append(resultsHeading, resultsHint, resultsList);

  const operationsPanel = element("section", "map-sum-operations-panel");
  const operationsHeading = element("div", "map-sum-panel-heading");
  const operationsTitle = element("h3", "", t("ลำดับคำสั่ง", "Operation sequence"));
  operationsHeading.append(operationsTitle);
  const operationsHint = element(
    "p",
    "map-sum-panel-hint",
    t(
      "กดคำสั่งเพื่อกระโดดไปยังจุดนั้น · กด 'เล่นอัตโนมัติ' เพื่อเริ่มเดินขั้น",
      "Select an operation to jump to it. Press Auto play to run the steps.",
    ),
  );
  const operationList = element("div", "map-sum-operation-list");

  shell.board.append(triePanel, stats, stepCard, valuesPanel, resultsPanel, operationsPanel);
  operationsPanel.append(operationsHeading, operationsHint, operationList);

  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    () => {
      stopAuto();
      if (stepIndex > 0) {
        stepIndex -= 1;
        render();
      }
    },
    "button-outline",
  );
  const nextButton = actionButton(
    t("ขั้นถัดไป", "Next step"),
    () => {
      stopAuto();
      if (stepIndex < steps.length - 1) {
        stepIndex += 1;
        render();
      }
    },
    "button-primary",
  );
  const playButton = actionButton(
    t("เล่นอัตโนมัติ", "Auto play"),
    toggleAuto,
    "button-secondary",
  );
  const restartButton = actionButton(
    t("เริ่มใหม่", "Restart"),
    () => {
      stopAuto();
      stepIndex = 0;
      hasStarted = false;
      render();
    },
    "button-outline",
  );
  const randomButton = actionButton(
    t("สุ่มสถานการณ์ใหม่", "New scenario"),
    () => {
      stopAuto();
      operations = randomizeMapSum({ operationLimit, valueLimit });
      steps = buildMapWalkSteps(operations);
      stepIndex = 0;
      hasStarted = false;
      render();
    },
    "button-outline",
  );

  shell.actions.append(previousButton, nextButton, playButton, restartButton, randomButton);

  const operationsField = labelledInput(
    t(`คำสั่งสูงสุด (${MIN_OPERATIONS}–${MAX_OPERATIONS})`, `Maximum commands (${MIN_OPERATIONS}–${MAX_OPERATIONS})`),
    { type: "number", value: operationLimit, min: MIN_OPERATIONS, max: MAX_OPERATIONS, step: 1 },
  );
  const valueField = labelledInput(
    t(`ค่าสูงสุดต่อคำ (${MIN_VALUE}–${MAX_VALUE})`, `Maximum value per word (${MIN_VALUE}–${MAX_VALUE})`),
    { type: "number", value: valueLimit, min: MIN_VALUE, max: MAX_VALUE, step: 1 },
  );
  const speedField = labelledSelect(
    t("ความเร็วการเล่น", "Playback speed"),
    [
      [1100, t("ช้า", "Slow")],
      [700, t("ปกติ", "Normal")],
      [400, t("เร็ว", "Fast")],
    ],
    String(speed),
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ใส่ขอบเขตบนก่อนแล้วกดปุ่มใช้ค่า ค่าที่เลือกจะเป็นเพดานบนของจำนวนคำสั่งและค่าของคำ",
      "Enter upper bounds, then apply. These are the maximum operation count and word value.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const nextOperationLimit = operationsField.input.valueAsNumber;
      const nextValueLimit = valueField.input.valueAsNumber;
      const validOperations =
        Number.isInteger(nextOperationLimit) &&
        nextOperationLimit >= MIN_OPERATIONS &&
        nextOperationLimit <= MAX_OPERATIONS;
      const validValues =
        Number.isInteger(nextValueLimit) &&
        nextValueLimit >= MIN_VALUE &&
        nextValueLimit <= MAX_VALUE;
      operationsField.input.setCustomValidity(
        validOperations
          ? ""
          : t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_OPERATIONS} ถึง ${MAX_OPERATIONS}`, `Enter a whole number from ${MIN_OPERATIONS} to ${MAX_OPERATIONS}.`),
      );
      valueField.input.setCustomValidity(
        validValues
          ? ""
          : t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_VALUE} ถึง ${MAX_VALUE}`, `Enter a whole number from ${MIN_VALUE} to ${MAX_VALUE}.`),
      );
      if (!operationsField.input.reportValidity() || !valueField.input.reportValidity()) return;

      stopAuto();
      operationLimit = nextOperationLimit;
      valueLimit = nextValueLimit;
      speed = Number(speedField.input.value);
      operations = randomizeMapSum({ operationLimit, valueLimit });
      steps = buildMapWalkSteps(operations);
      stepIndex = 0;
      hasStarted = false;
      render();
      setStatus(
        shell,
        t("ใช้ขอบเขตใหม่และสร้างโจทย์","Applied the new bounds and generated a new problem."),
      );
    },
    "button-outline",
  );
  operationsField.input.addEventListener("input", () => operationsField.input.setCustomValidity(""));
  valueField.input.addEventListener("input", () => valueField.input.setCustomValidity(""));
  speedField.input.addEventListener("change", () => {
    speed = Number(speedField.input.value);
    if (autoTimer !== null) {
      stopAuto();
      startAuto();
    }
  });

  const settings = settingsPanel(
    sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดรูปโจทย์", "Choose a problem setup"),
  );
  settings.append(operationsField.label, valueField.label, speedField.label, settingsHint, applyButton);

  sidePanel(
    sidebar,
    t("วิธีเล่น", "How to play"),
    t("Map Sum Pairs", "Map Sum Pairs"),
    t(
      "insert(word, value) สร้างหรืออัปเดตเส้นทางแล้วเพิ่ม delta ให้ prefix_sum ทุกโหนดบนเส้นทาง และ sum(prefix) เดินตาม prefix แล้วอ่าน prefix_sum ที่โหนดปลายทาง หน้านี้ให้กดเล่นเองและหยุดชั่วคราวด้วยปุ่มด้านล่าง",
      "insert creates or updates the path and adds delta to prefix_sum on every node; sum walks the prefix and reads prefix_sum at the final node. You start the walkthrough with the play button and can pause it.",
    ),
  );
  comparePanel(
    sidebar,
    t("วิธีทดแทน", "Alternative"),
    t("ออกแบบด้วย trie", "Design with a trie"),
    t(
      "วิธีสแกน Map ง่ายแต่ sum ต้องสแกนทุกคำ ส่วน trie อ่านผลรวมจาก prefix_sum ที่อยู่ในโหนดได้ทันที",
      "Scanning the Map is simple, but every sum scans all words; a trie reads the result from prefix_sum at the final node.",
    ),
    [
      [
        t("สแกน Map", "scan a Map"),
        t("insert O(1) avg · sum O(N)", "insert O(1) avg · sum O(N)"),
        t("ทุก sum สแกนทุกคำ", "Every sum scans all words."),
      ],
      [
        t("trie", "trie"),
        t("insert O(L) · sum O(L)", "insert O(L) · sum O(L)"),
        t("อัปเดตทุกโหนดบนเส้นทางและใช้พื้นที่ตามตัวอักษร", "Updates every node on the path and uses space per character."),
      ],
    ],
  );

  function makeStat(host, labelText, valueElement) {
    const card = element("div", "map-sum-stat");
    const label = element("span", "map-sum-stat-label", labelText);
    card.append(label, valueElement);
    host.append(card);
    return valueElement;
  }

  function fullTrie() {
    return steps[steps.length - 1].trie;
  }

  function collectNodes(root) {
    const nodes = [];
    (function walk(node, depth, parent) {
      node.depth = depth;
      node.parent = parent;
      nodes.push(node);
      node.children.forEach((child) => walk(child, depth + 1, node));
    })(root, 0, null);
    return nodes;
  }

  function cloneTrie(node) {
    return {
      prefix: node.prefix,
      prefixSum: node.prefixSum,
      terminal: node.terminal,
      word: node.word,
      children: node.children.map(cloneTrie),
    };
  }

  function assignLeaves(root) {
    let leaf = 0;
    (function assign(node) {
      if (node.children.length === 0) {
        node.leaf = leaf;
        node.leafCount = 1;
        leaf += 1;
      } else {
        node.children.forEach(assign);
        node.leafCount = node.children.reduce((sum, child) => sum + child.leafCount, 0);
        node.leaf = node.children[0].leaf;
      }
    })(root);
    return leaf;
  }

  function renderTrie(host, step, fullRoot) {
    const root = cloneTrie(fullRoot);
    const nodes = collectNodes(root);
    const leafCount = assignLeaves(root);

    const currentByPrefix = new Map();
    (function markCurrent(node) {
      currentByPrefix.set(node.prefix, node);
      node.children.forEach(markCurrent);
    })(step.trie);

    const pathPrefixes = new Set((step.path || []).map((node) => node.prefix));
    const currentPrefix = step.prefixSoFar || "";
    let phantom = null;
    if (step.kind === "sum-done" && step.missingAt !== -1 && step.path.length > 0) {
      const lastPrefix = step.path[step.path.length - 1].prefix;
      const lastNode = nodes.find((node) => node.prefix === lastPrefix);
      if (lastNode) {
        phantom = {
          prefix: `${lastPrefix}${step.prefix[step.missingAt]}`,
          char: step.prefix[step.missingAt],
          depth: lastNode.depth + 1,
          parent: lastNode,
          missing: true,
        };
      }
    }

    const layoutLeaves = leafCount + (phantom ? 1 : 0);
    const width = Math.max(320, Math.floor(host.clientWidth) - 2);
    const spacing = width / Math.max(1, layoutLeaves);
    const nodeSize = Math.max(26, Math.min(44, spacing * 0.64));
    const rootSize = nodeSize * 1.4;
    const rowHeight = nodeSize + 26;
    const maxDepth = nodes.reduce((max, node) => Math.max(max, node.depth), 0);
    const viewHeight =
      14 + (maxDepth + 1 + (phantom ? 1 : 0)) * rowHeight + 12;

    host.style.height = `${viewHeight}px`;
    host.replaceChildren();

    const positions = new Map();
    nodes.forEach((node) => {
      const size = node.prefix === "" ? rootSize : nodeSize;
      const centerLeaf = node.leaf + (node.leafCount - 1) / 2;
      positions.set(node.prefix, {
        px: (centerLeaf + 0.5) * spacing,
        py: 14 + node.depth * rowHeight,
        size,
      });
    });
    if (phantom) {
      positions.set(phantom.prefix, {
        px: (leafCount + 0.5) * spacing,
        py: 14 + phantom.depth * rowHeight,
        size: nodeSize,
      });
    }

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ms-trie-edges");
    svg.setAttribute("viewBox", `0 0 ${width} ${viewHeight}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(viewHeight));
    svg.style.width = `${width}px`;
    svg.style.height = `${viewHeight}px`;

    nodes.forEach((node) => {
      if (!node.parent) return;
      const start = positions.get(node.parent.prefix);
      const end = positions.get(node.prefix);
      if (!start || !end) return;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      const classes = ["ms-trie-edge"];
      if (pathPrefixes.has(node.prefix) && pathPrefixes.has(node.parent.prefix)) {
        classes.push("is-path-edge");
      }
      line.setAttribute("class", classes.join(" "));
      line.setAttribute("x1", String(start.px));
      line.setAttribute("y1", String(start.py + start.size / 2));
      line.setAttribute("x2", String(end.px));
      line.setAttribute("y2", String(end.py));
      svg.append(line);
    });

    if (phantom) {
      const start = positions.get(phantom.parent.prefix);
      const end = positions.get(phantom.prefix);
      if (start && end) {
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("class", "ms-trie-edge is-missing-edge");
        line.setAttribute("x1", String(start.px));
        line.setAttribute("y1", String(start.py + start.size / 2));
        line.setAttribute("x2", String(end.px));
        line.setAttribute("y2", String(end.py));
        svg.append(line);
      }
    }

    host.append(svg);

    nodes.forEach((node) => {
      const pos = positions.get(node.prefix);
      if (!pos) return;
      const current = currentByPrefix.get(node.prefix) || null;
      const isCreated = current !== null;
      const isCurrent = currentPrefix !== "" && node.prefix === currentPrefix;
      const isNew = step.kind === "insert-char" && step.created && node.prefix === step.prefixSoFar;
      const isUpdated =
        step.kind === "insert-char" &&
        !step.created &&
        step.before !== step.after &&
        node.prefix === step.prefixSoFar;
      const isResult = step.kind === "sum-done" && step.missingAt === -1 && node.prefix === step.prefix;

      const chip = element("div", "ms-trie-node");
      chip.style.width = `${pos.size}px`;
      chip.style.height = `${node.prefix === "" ? pos.size * 0.78 : pos.size}px`;
      chip.style.left = `${pos.px - pos.size / 2}px`;
      chip.style.top = `${pos.py}px`;
      chip.style.setProperty("--ms-node-size", `${pos.size}px`);

      const classes = ["ms-trie-node"];
      if (node.prefix === "") classes.push("is-root");
      if (!isCreated) classes.push("is-future");
      if (pathPrefixes.has(node.prefix)) classes.push("is-path");
      if (isCurrent) classes.push("is-current");
      if (isNew) classes.push("is-new");
      if (isUpdated) classes.push("is-updated");
      if (isResult) classes.push("is-result");
      if (current && current.terminal) classes.push("is-end");
      chip.className = classes.join(" ");

      const char = element(
        "span",
        "ms-trie-char",
        node.prefix === "" ? "root" : node.prefix.slice(-1),
      );
      const sum = element("span", "ms-trie-sum", isCreated ? String(current.prefixSum) : "—");
      chip.append(char, sum);
      if (current && current.terminal) chip.append(element("span", "ms-trie-check", "✓"));

      const description = isCreated
        ? t(
            `โหนด "${node.prefix || "root"}" prefix_sum ${current.prefixSum}${current.terminal ? ` คำ "${current.word}"` : ""}`,
            `Node "${node.prefix || "root"}" prefix_sum ${current.prefixSum}${current.terminal ? `, word "${current.word}"` : ""}`,
          )
        : t(
            `โหนด "${node.prefix || "root"}" ยังไม่สร้าง (อยู่ในโครงสร้างเต็ม)`,
            `Node "${node.prefix || "root"}": not created yet (shown in the full trie)`,
          );
      chip.setAttribute("role", "img");
      chip.setAttribute("aria-label", description);
      chip.title = description;
      host.append(chip);
    });

    if (phantom) {
      const pos = positions.get(phantom.prefix);
      if (pos) {
        const chip = element("div", "ms-trie-node is-missing");
        chip.style.width = `${pos.size}px`;
        chip.style.height = `${pos.size}px`;
        chip.style.left = `${pos.px - pos.size / 2}px`;
        chip.style.top = `${pos.py}px`;
        chip.style.setProperty("--ms-node-size", `${pos.size}px`);
        chip.append(
          element("span", "ms-trie-char", phantom.char),
          element("span", "ms-trie-sum", "—"),
        );
        chip.setAttribute("role", "img");
        chip.setAttribute(
          "aria-label",
          t(
            `ตัวอักษร '${phantom.char}' ที่ขาดหาย`,
            `missing character '${phantom.char}'`,
          ),
        );
        host.append(chip);
      }
    }
  }

  function renderValues(host, step) {
    if (step.entries.length === 0) {
      host.replaceChildren(
        element("p", "map-sum-empty", t("Map ยังว่างเปล่า", "The Map is still empty.")),
      );
      return;
    }

    host.replaceChildren(
      ...step.entries.map(([word, value]) => {
        const entry = element("li", "map-sum-entry");
        entry.setAttribute("role", "listitem");
        entry.dataset.key = word;
        entry.append(
          element("span", "map-sum-word", word),
          element("strong", "map-sum-value", String(value)),
        );

        let note = "";
        if (
          (step.kind === "insert-char" || step.kind === "insert-done") &&
          word === step.key
        ) {
          entry.classList.add("is-current");
          if (step.isUpdate) {
            entry.classList.add("is-updated");
            note = t(
              `แทนค่าเดิม ${step.previousValue} ด้วย ${step.value}`,
              `Replaced ${step.previousValue} with ${step.value}`,
            );
          } else {
            note = t("คำใหม่", "New word");
          }
        } else if (step.kind === "sum-done") {
          if (step.matches.some(([matched]) => matched === word)) {
            entry.classList.add("is-matched");
          }
        }

        if (note) entry.append(element("span", "map-sum-note", note));
        return entry;
      }),
    );
  }

  function renderResults(host, step) {
    if (step.results.length === 0) {
      host.replaceChildren(
        element("p", "map-sum-empty", t("ยังไม่มีผลรวม", "No sums yet.")),
      );
      return;
    }

    host.replaceChildren(
      ...step.results.map((result, index) => {
        const isLatest = index === step.results.length - 1;
        const card = element(
          "div",
          `map-sum-result${isLatest ? " is-latest" : ""}${result.missingAt !== -1 ? " is-miss" : ""}`,
        );
        const label = element("span", "map-sum-result-prefix", result.prefix);
        const total = element("strong", "map-sum-result-total", String(result.total));
        const matches = element(
          "span",
          "map-sum-result-matches",
          result.matches.length
            ? result.matches.map(([word, value]) => `${word} = ${value}`).join(", ")
            : t("ไม่มีคำที่ตรง", "No matching words"),
        );
        card.append(label, total, matches);
        if (isLatest) {
          card.append(element("span", "map-sum-result-badge", t("ล่าสุด", "latest")));
        }
        return card;
      }),
    );
  }

  function renderOperations(host, step) {
    host.replaceChildren(
      ...operations.map((operation, index) => {
        const button = element("button", "map-sum-operation");
        button.type = "button";
        const state =
          step.processed > index
            ? "complete"
            : step.operationIndex === index && step.processed <= index
              ? "current"
              : "";
        if (state) button.classList.add(`is-${state}`);

        const number = element("span", "map-sum-operation-number", String(index + 1));
        const copy = element("span", "map-sum-operation-copy");
        const kind = element(
          "span",
          "map-sum-operation-kind",
          operation.type === "insert" ? t("insert", "insert") : t("sum", "sum"),
        );
        const payload = element(
          "span",
          "map-sum-operation-payload",
          operation.type === "insert"
            ? `${operation.key} = ${operation.value}`
            : `"${operation.prefix}"`,
        );
        copy.append(kind, payload);
        const status = element(
          "span",
          "map-sum-operation-state",
          state === "current"
            ? t("กำลังดำเนินการ", "In progress")
            : state === "complete"
              ? t("เสร็จสิ้น", "Complete")
              : "",
        );
        button.append(number, copy, status);
        button.addEventListener("click", () => {
          stopAuto();
          const target = steps.findIndex((candidate) => candidate.operationIndex === index);
          if (target !== -1) {
            stepIndex = target;
            render();
          }
        });
        return button;
      }),
    );
  }

  function stepTitleFor(step) {
    if (step.kind === "intro") return t("สถานะเริ่มต้น", "Initial state");
    if (step.kind === "insert-char") {
      return t(
        `insert "${step.key}" = ${step.value} · ตัวอักษร ${step.index + 1}/${step.key.length}`,
        `insert "${step.key}" = ${step.value} · char ${step.index + 1}/${step.key.length}`,
      );
    }
    if (step.kind === "insert-done") return t(`insert "${step.key}" เสร็จสิ้น`, `insert "${step.key}" complete`);
    if (step.kind === "sum-char") {
      return t(`sum "${step.prefix}" · ที่ "${step.prefixSoFar}"`, `sum "${step.prefix}" · at "${step.prefixSoFar}"`);
    }
    if (step.kind === "sum-done") {
      return step.missingAt === -1
        ? t(`sum "${step.prefix}" = ${step.total}`, `sum "${step.prefix}" = ${step.total}`)
        : t(
            `sum "${step.prefix}" = 0 · ไม่พบ "${step.prefix[step.missingAt]}"`,
            `sum "${step.prefix}" = 0 · missing "${step.prefix[step.missingAt]}"`,
          );
    }
    return t("เสร็จสิ้น", "Complete");
  }

  function stepBodyFor(step) {
    if (step.kind === "intro") {
      return t(
        "สถานะจริงยังว่าง (root.prefix_sum = 0, Map ว่าง) แต่โครงสร้างเต็มของโจทย์ถูกแสดงไว้แล้ว; โหนดที่ยังไม่สร้างจะองุ่นและแสดง —",
        "The real state is still empty (root.prefix_sum = 0, Map empty), but the full trie for this scenario is shown; nodes not created yet are dimmed and show —.",
      );
    }
    if (step.kind === "insert-char") {
      const action = step.delta === 0
        ? t(
            `ตัวอักษร '${step.char}' มีอยู่แล้ว แต่ค่าเดิมเท่ากัน จึงไม่มีการเปลี่ยน (${step.before} → ${step.after})`,
            `character '${step.char}' exists with the same value, so prefix_sum stays ${step.before} → ${step.after}`,
          )
        : step.created
          ? t(
              `ตัวอักษร '${step.char}' ยังไม่มีใน trie จึงสร้างโหนดใหม่และเพิ่ม ${step.delta} ให้ prefix_sum (${step.before} → ${step.after})`,
              `character '${step.char}' is missing, so a new node is created and prefix_sum increases by ${step.delta} (${step.before} → ${step.after})`,
            )
          : t(
              `ตัวอักษร '${step.char}' มีอยู่แล้ว เพิ่ม ${step.delta} ให้ prefix_sum (${step.before} → ${step.after})`,
              `character '${step.char}' already exists, so prefix_sum increases by ${step.delta} (${step.before} → ${step.after})`,
            );
      return t(`กำลังเดินใน "${step.key}" ตำราที่ ${step.index + 1}: ${action}`, `Walking "${step.key}", char ${step.index + 1}: ${action}`);
    }
    if (step.kind === "insert-done") {
      if (step.isUpdate && step.delta === 0) {
        return t(
          `"${step.key}" ถูกใส่ค่าใหม่แต่เท่ากับค่าเดิม ${step.value} (delta 0) จึงยังไม่มีการเปลี่ยนแปลง แล้วตั้งเครื่องหมายสิ้นสุดคำ`,
          `"${step.key}" was set to the same value ${step.value} (delta 0), so nothing changed, then marked as a word end.`,
        );
      }
      return step.isUpdate
        ? t(
            `"${step.key}" มีค่าเดิม ${step.previousValue} ถูกแทนด้วย ${step.value} (delta ${step.delta}) แล้วตั้งเครื่องหมายสิ้นสุดคำ`,
            `"${step.key}" had value ${step.previousValue}, replaced with ${step.value} (delta ${step.delta}), then marked as a word end.`,
          )
        : t(
            `เพิ่มคำใหม่ "${step.key} = ${step.value}" แล้วตั้งเครื่องหมายสิ้นสุดคำ`,
            `Added new word "${step.key} = ${step.value}" and marked it as a word end.`,
          );
    }
    if (step.kind === "sum-char") {
      return t(
        `เดินถึง "${step.prefixSoFar}" แล้วอ่าน prefix_sum = ${step.nodePrefixSum}`,
        `Reached "${step.prefixSoFar}" and read prefix_sum ${step.nodePrefixSum}.`,
      );
    }
    if (step.kind === "sum-done") {
      if (step.missingAt !== -1) {
        return t(
          `ไม่พบตัวอักษร '${step.prefix[step.missingAt]}' ที่ index ${step.missingAt} จึงหยุดและคืน 0 ทันที`,
          `Missing character '${step.prefix[step.missingAt]}' at index ${step.missingAt}, so it stops and returns 0 immediately.`,
        );
      }
      const listed = step.matches.length
        ? step.matches.map(([word, value]) => `${word} = ${value}`).join(", ")
        : t("ไม่มีคำที่ตรง", "no matching words");
      return t(
        `เดินถึง "${step.prefix}" แล้วอ่าน prefix_sum = ${step.total} (ตรงกับ ${listed})`,
        `Reached "${step.prefix}" and read prefix_sum ${step.total} (matches: ${listed}).`,
      );
    }
    const latest = step.results[step.results.length - 1];
    return latest
      ? t(`ดำเนินการครบทุกคำสั่ง — ผลรวมล่าสุด ${latest.prefix} = ${latest.total}`, `All operations ran — latest sum ${latest.prefix} = ${latest.total}`)
      : t("ดำเนินการครบทุกคำสั่ง", "All operations are complete.");
  }

  function stepMathFor(step) {
    if (step.kind === "intro") return "root.prefix_sum = 0; mp = {}";
    if (step.kind === "insert-char") {
      const previous = step.isUpdate ? step.previousValue : 0;
      return `delta = ${step.value} − ${previous} = ${step.delta}; "${step.prefixSoFar}": ${step.before} → ${step.after}`;
    }
    if (step.kind === "insert-done") {
      const previous = step.isUpdate ? step.previousValue : 0;
      return `delta = ${step.value} − ${previous} = ${step.delta}; mp["${step.key}"] = ${step.value}`;
    }
    if (step.kind === "sum-char") return `"${step.prefixSoFar}" = ${step.nodePrefixSum}`;
    if (step.kind === "sum-done") {
      if (step.missingAt !== -1) {
        return t(
          `sum("${step.prefix}") = 0 (ขาด '${step.prefix[step.missingAt]}' ที่ index ${step.missingAt})`,
          `sum("${step.prefix}") = 0 (missing '${step.prefix[step.missingAt]}' at index ${step.missingAt})`,
        );
      }
      const visited = step.path.map((node) => `${node.prefix}:${node.prefixSum}`).join(" → ");
      return `sum("${step.prefix}") = ${visited} → ${step.total}`;
    }
    const latest = step.results[step.results.length - 1];
    return latest ? `${latest.prefix} = ${latest.total}` : "No sums";
  }

  function stepStatusFor(step) {
    if (step.kind === "intro") {
      return t(
        "โครงสร้างเต็มถูกแสดงอยู่แล้ว · กด 'เล่นอัตโนมัติ' เพื่อเริ่ม",
        "The full trie is shown. Press Auto play to start.",
      );
    }
    if (step.kind === "insert-char") {
      return t(
        `insert "${step.key}": '${step.char}' ${step.created ? "สร้างใหม่" : "มีอยู่แล้ว"} · ${step.before} → ${step.after}`,
        `insert "${step.key}": '${step.char}' ${step.created ? "created" : "exists"} · ${step.before} → ${step.after}`,
      );
    }
    if (step.kind === "insert-done") {
      return t(`insert "${step.key}" เสร็จสิ้น · ${step.entries.length} คำ`, `insert "${step.key}" complete · ${step.entries.length} words`);
    }
    if (step.kind === "sum-char") {
      return t(`sum "${step.prefix}": ถึง "${step.prefixSoFar}" (${step.nodePrefixSum})`, `sum "${step.prefix}": at "${step.prefixSoFar}" (${step.nodePrefixSum})`);
    }
    if (step.kind === "sum-done") {
      return step.missingAt !== -1
        ? t(`sum "${step.prefix}" = 0 เพราะไม่พบ '${step.prefix[step.missingAt]}'`, `sum "${step.prefix}" = 0 because '${step.prefix[step.missingAt]}' is missing`)
        : t(`sum "${step.prefix}" = ${step.total}`, `sum "${step.prefix}" = ${step.total}`);
    }
    return t("ดำเนินการครบทุกขั้นแล้ว","All steps are complete.");
  }

  function updatePlayButton() {
    const done = stepIndex >= steps.length - 1;
    playButton.textContent = autoTimer
      ? t("หยุดชั่วคราว", "Pause")
      : done
        ? t("เล่นใหม่", "Replay")
        : hasStarted
          ? t("เล่นต่อ", "Resume")
          : t("เล่นอัตโนมัติ", "Auto play");
    playButton.setAttribute("aria-pressed", String(Boolean(autoTimer)));
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    updatePlayButton();
  }

  function startAuto() {
    if (autoTimer !== null) return;
    hasStarted = true;
    if (stepIndex >= steps.length - 1) {
      stepIndex = 0;
      render();
    }
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
    }, speed);
    updatePlayButton();
  }

  function toggleAuto() {
    if (autoTimer !== null) stopAuto();
    else startAuto();
  }

  function render() {
    const step = steps[stepIndex];
    const lastStep = steps[steps.length - 1];
    const totalNodes = lastStep.nodeCount;

    clearFeedback(shell);
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;

    stepNumberStat.textContent = `${stepIndex + 1} / ${steps.length}`;
    trieStat.textContent = String(step.nodeCount);
    resultsStat.textContent = String(step.results.length);
    trieCount.textContent = `${step.nodeCount} / ${totalNodes} ${t("โหนด", "nodes")}`;

    stepKicker.textContent =
      step.kind === "intro"
        ? t(
            `ขั้น ${stepIndex + 1} / ${steps.length} · สถานะเริ่มต้น`,
            `Step ${stepIndex + 1} / ${steps.length} · initial state`,
          )
        : t(
            `ขั้น ${stepIndex + 1} / ${steps.length} · คำสั่ง ${Math.min(step.operationIndex + 1, operations.length)}/${operations.length}`,
            `Step ${stepIndex + 1} / ${steps.length} · operation ${Math.min(step.operationIndex + 1, operations.length)}/${operations.length}`,
          );
    stepTitle.textContent = stepTitleFor(step);
    stepBody.textContent = stepBodyFor(step);
    stepMath.textContent = stepMathFor(step);
    stepCard.dataset.kind = step.kind;

    renderTrie(trieHost, step, fullTrie());
    renderValues(valuesList, step);
    valuesCount.textContent = `${step.entries.length} ${t("คำ", "words")}`;
    renderResults(resultsList, step);
    resultsCount.textContent = String(step.results.length);
    renderOperations(operationList, step);

    if (step.kind === "done") {
      const latest = step.results[step.results.length - 1];
      const summary = latest ? `${latest.prefix} = ${latest.total}` : t("ไม่มีผลรวม", "no sums");
      showFeedback(
        shell,
        "success",
        t(
          `ทำครบทุกขั้นแล้ว — ผลรวมล่าสุด ${summary}`,
          `Completed every step — latest sum ${summary}`,
        ),
      );
      setStatus(
        shell,
        t("ทำครบทุกคำสั่งแล้ว นี่คือผลลัพธ์สุดท้าย","All steps are complete."),
        "success",
      );
    } else {
      setStatus(shell, stepStatusFor(step));
    }

    updatePlayButton();
  }

  render();
}

