import {getAll,put,remove,exportAll,restoreAll,openDB} from "./db.js";

const $ = (s,root=document)=>root.querySelector(s);
const $$ = (s,root=document)=>[...root.querySelectorAll(s)];
const todayISO=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const state={page:"home",workspace:"all",tasks:[],habits:[],events:[],notes:[],transactions:[],journalEntries:[],trainingSessions:[],waterLogs:[],activityLogs:[],importantItems:[],routineChecks:[],planDate:todayISO()};
const titles={home:["A little more intentional.","Make room for what matters."],tasks:["Move things forward.","A clear next step is enough."],plan:["Give your time a shape.","Your calendar, notes and plans."],journal:["Make space to reflect.","A quiet place for your thoughts."],insights:["See your progress clearly.","Patterns, not pressure."],athlete:["Your routine, in rhythm.","Build skills. Build strength. Recover well."],finance:["Know where it goes.","A calmer view of your money."],settings:["Make DAYFORM yours.","Your preferences and your data."]};
const uid=()=>crypto.randomUUID?crypto.randomUUID():`df-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const escapeHTML=(s="")=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n)||0);
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2400)}
function scoped(items){return items}
function closeDialog(dialog){
  if(!dialog.open||dialog.classList.contains("closing"))return;
  dialog.classList.add("closing");
  setTimeout(()=>{dialog.close();dialog.classList.remove("closing")},180);
}
function ask({eyebrow="",title,message="",fields=[],confirmLabel="Save",danger=false}){
  const dialog=$("#ask-dialog"),form=$("#ask-form");
  if(dialog.open)return Promise.resolve(null);
  $("#ask-eyebrow").textContent=eyebrow;$("#ask-title").textContent=title;$("#ask-message").textContent=message;$("#ask-message").hidden=!message;
  $("#ask-fields").innerHTML=fields.map(f=>`<div class="field"><label for="ask-${f.name}">${f.label}</label><input id="ask-${f.name}" name="${f.name}" type="${f.type||"text"}" ${f.required?"required":""} ${f.type==="number"?'min="1" max="1440" step="any" inputmode="decimal"':'maxlength="'+(f.max||120)+'"'} placeholder="${f.placeholder||""}"></div>`).join("");
  const submit=$("#ask-submit");submit.textContent=confirmLabel;submit.className=`button ${danger?"danger":"primary"}`;
  form.reset();dialog.returnValue="";dialog.showModal();
  (fields.length?$("input",form):$("#ask-cancel")).focus();
  return new Promise(resolve=>{
    let result=null;
    form.onsubmit=e=>{
      e.preventDefault();
      const blank=fields.map(f=>form.elements[f.name]).find((el,i)=>fields[i].required&&!el.value.trim());
      if(blank){blank.value="";form.reportValidity();return;}
      result=Object.fromEntries(fields.map(f=>[f.name,form.elements[f.name].value.trim()]));closeDialog(dialog);
    };
    $("#ask-cancel").onclick=$("#ask-close").onclick=()=>closeDialog(dialog);
    dialog.addEventListener("close",()=>resolve(result),{once:true});
  });
}
const confirmDelete=()=>ask({eyebrow:"PLEASE CONFIRM",title:"Delete this item?",message:"This can’t be undone.",confirmLabel:"Delete",danger:true});
function replay(el){el.classList.remove("page-enter");void el.offsetWidth;el.classList.add("page-enter");}
function setPage(page){
  if(!titles[page]) page="home";
  if(page===setPage.shown){window.scrollTo({top:0,behavior:"smooth"});return;}
  state.page=page;setPage.shown=page;
  const nav=$$(".mobile-nav-item"),index=nav.findIndex(b=>b.dataset.page===page);
  if(index>=0)$(".mobile-nav").style.setProperty("--i",index);
  $$(".nav-item,.mobile-nav-item").forEach(b=>{const active=b.dataset.page===page;b.classList.toggle("active",active);if(active){b.setAttribute("aria-current","page");b.classList.remove("nav-pop");void b.offsetWidth;b.classList.add("nav-pop");}else{b.removeAttribute("aria-current");b.classList.remove("nav-pop");}});
  $("#page-title").textContent=titles[page][0];$("#page-subtitle").textContent=titles[page][1];
  $("#today-label").textContent=new Intl.DateTimeFormat("en-US",{weekday:"long",month:"long",day:"numeric"}).format(new Date()).toUpperCase();
  render();
  window.scrollTo(0,0);
  replay($("#page-content"));replay($(".page-header"));
}
function taskMarkup(task){
  return `<div class="task-row"><input class="task-check" type="checkbox" data-toggle-task="${escapeHTML(task.id)}" ${task.status==="completed"?"checked":""} aria-label="Mark ${escapeHTML(task.title)} complete"><span class="priority-dot ${task.priority==="high"?"high":""}" aria-hidden="true"></span><span class="task-name ${task.status==="completed"?"done":""}">${escapeHTML(task.title)}${task.dueDate?`<span class="task-meta"> · ${escapeHTML(task.dueDate)}</span>`:""}</span><button class="button ghost small-btn" data-edit-task="${escapeHTML(task.id)}" aria-label="Edit ${escapeHTML(task.title)}">Edit</button></div>`;
}
function empty(title,detail){return `<div class="empty"><strong>${title}</strong>${detail}</div>`}
function home(){
 const today=todayISO(), water=Math.max(0,state.waterLogs.filter(x=>x.date===today).reduce((n,x)=>n+Number(x.bottles||0),0));
 const activities=state.activityLogs.filter(x=>x.date===today), activeMinutes=activities.reduce((n,x)=>n+Number(x.minutes||0),0);
 const planned=state.events.filter(x=>x.date===today), completedRoutine=state.routineChecks.filter(x=>x.date===today&&x.done).length;
 const important=state.importantItems.filter(x=>x.done!==true);
 return `<div class="grid two">
 <div class="card water-card"><div class="card-header"><h2>Water today</h2><span class="pill">Hydration</span></div><div class="water-total"><span class="stat water-count" data-water-count>${water}</span><span class="water-unit">${water===1?"bottle":"bottles"}</span></div><div class="water-controls"><button class="button secondary water-minus" data-action="water-minus" aria-label="Remove one bottle">−</button><button class="button primary water-plus" data-action="water-plus"><span aria-hidden="true">＋</span> Add a bottle</button></div><p class="muted small">Count each bottle of water you drink.</p></div>
 <div class="card"><div class="card-header"><h2>Activity minutes</h2><span class="pill">Today</span></div><div class="stat">${activeMinutes} <span class="muted small">min</span></div><p class="muted small">${activities.length} logged ${activities.length===1?"activity":"activities"} today · Routine check-ins: ${completedRoutine}</p><div class="card-actions"><button class="button secondary" data-action="add-activity">Log activity</button><button class="button ghost" data-page="athlete">Open Routine</button></div></div></div>
 <div class="grid two section-space"><div class="card"><div class="card-header"><h2>Today’s activities</h2><button class="button ghost small-btn" data-page="plan">Open plan</button></div>${planned.length?planned.map(e=>`<div class="setting-row"><div><strong>${escapeHTML(e.title)}</strong><div class="muted small">${escapeHTML(e.time||"Time not set")}</div></div><span class="pill">Plan</span></div>`).join("") : empty("Nothing planned yet","Add an activity in Plan and it will appear here.")}${activities.map(a=>`<div class="setting-row"><div><strong>${escapeHTML(a.title)}</strong><div class="muted small">${a.minutes} min · Completed/logged</div></div><span class="pill">Activity</span></div>`).join("")}</div>
 <div class="card"><div class="card-header"><h2>Important</h2><button class="button ghost small-btn" data-action="add-important">+ Add</button></div>${important.length?important.map(x=>`<div class="setting-row"><label class="checkline"><input type="checkbox" data-important-done="${escapeHTML(x.id)}"><span>${escapeHTML(x.title)}</span></label><button class="button ghost small-btn" data-delete-important="${escapeHTML(x.id)}" aria-label="Delete ${escapeHTML(x.title)}">×</button></div>`).join("") : empty("Nothing marked important","Keep the one or two things you must not forget here.")}</div></div>`;
}
function tasksPage(){
 const items=scoped(state.tasks);
 return `<div class="inline-actions" style="margin-bottom:16px"><button class="button primary" data-action="add-task"><svg class="inline-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>New task</button><span class="pill">${items.filter(t=>t.status!=="completed").length} open</span><span class="pill">${items.filter(t=>t.status==="completed").length} completed</span></div>
 <div class="grid two"><div class="card"><div class="card-header"><h2>To do</h2><span class="pill">${items.filter(t=>t.status!=="completed").length}</span></div>${items.filter(t=>t.status!=="completed").length?`<div class="task-list">${items.filter(t=>t.status!=="completed").map(taskMarkup).join("")}</div>`:empty("Clear runway","No open tasks in this space.")}</div>
 <div class="card"><div class="card-header"><h2>Completed</h2></div>${items.filter(t=>t.status==="completed").length?`<div class="task-list">${items.filter(t=>t.status==="completed").map(taskMarkup).join("")}</div>`:empty("Not yet, and that's okay","Completed tasks will appear here.")}</div></div>
 <div class="card section-space"><div class="card-header"><h2>Habits</h2><button class="button secondary small-btn" data-action="add-habit"><svg class="inline-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add habit</button></div>${scoped(state.habits).length?scoped(state.habits).map(h=>`<div class="setting-row"><span>${escapeHTML(h.title)}</span><button class="button ghost small-btn" data-delete-habit="${escapeHTML(h.id)}">Remove</button></div>`).join(""):empty("Build a gentle routine","Create habits that support the life you want.")}</div>`;
}
function planPage(){
 const selected=state.planDate||todayISO(), events=state.events.filter(x=>x.date===selected).sort((a,b)=>(a.time||"").localeCompare(b.time||""));
 const [yy,mm,dd]=selected.split("-"); const display=`${mm}/${dd}/${yy}`;
 return `<div class="card"><div class="card-header"><h2>Choose a date</h2><span class="pill">Your plan</span></div><div class="form-grid"><div class="field"><label for="plan-date">Calendar</label><input id="plan-date" type="date" value="${selected}"></div><div class="field"><label for="plan-date-text">Or type date (MM/DD/YYYY)</label><input id="plan-date-text" inputmode="numeric" placeholder="MM/DD/YYYY" value="${display}"></div></div></div>
 <div class="card section-space"><div class="card-header"><h2>Activities for ${display}</h2><button class="button primary small-btn" data-action="add-plan-activity" aria-label="Add activity">+ Add</button></div>${events.length?events.map(e=>`<div class="setting-row"><div><strong>${escapeHTML(e.title)}</strong><div class="muted small">${escapeHTML(e.time||"No time set")}${e.details?` · ${escapeHTML(e.details)}`:""}</div></div><button class="button ghost small-btn" data-delete-event="${escapeHTML(e.id)}">Remove</button></div>`).join(""):empty("No activities for this date","Add the activities you want to make time for.")}</div>`;
}
function journalPage(){
 const entries=state.journalEntries.slice().sort((a,b)=>b.date.localeCompare(a.date));
 return `<div class="card"><div class="card-header"><h2>Write a note</h2><span class="pill">Just for you</span></div><form id="journal-form" class="field"><label for="journal-text">Your note</label><textarea id="journal-text" rows="5" maxlength="4000" placeholder="A moment worth remembering, something you learned, or simply how today felt..."></textarea><div class="inline-actions"><select id="journal-mood" aria-label="Mood"><option value="steady">Steady</option><option value="good">Good</option><option value="energized">Energized</option><option value="tired">Tired</option><option value="challenged">Challenged</option></select><button class="button primary" type="submit">Save note</button></div></form></div>
 <div class="card section-space"><div class="card-header"><h2>Saved notes</h2><span class="muted small">${entries.length} ${entries.length===1?"entry":"entries"}</span></div>${entries.length?entries.map(e=>`<div class="setting-row"><div><div class="inline-actions"><span class="pill">${escapeHTML(e.date)}</span><span class="pill">${escapeHTML(e.mood)}</span></div><p class="note-card">${escapeHTML(e.text)}</p></div><button class="button ghost small-btn" data-delete-journal="${escapeHTML(e.id)}">Delete</button></div>`).join(""):empty("No notes yet","Your notes will appear here after you save them.")}</div>`;
}
function insightsPage(){
 const tasks=scoped(state.tasks),done=tasks.filter(t=>t.status==="completed").length,pct=tasks.length?Math.round(done/tasks.length*100):0;
 const tx=scoped(state.transactions),income=tx.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0),expense=tx.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0);
 const sessions=state.trainingSessions.length;
 return `<div class="grid three"><div class="card"><span class="stat-label">Task completion</span><div class="stat">${pct}%</div><div class="metric-bar"><span style="width:${pct}%"></span></div></div><div class="card"><span class="stat-label">Training sessions</span><div class="stat">${sessions}</div><span class="muted small">Recorded sessions</span></div><div class="card"><span class="stat-label">Net cash flow</span><div class="stat">${money(income-expense)}</div><span class="muted small">Based on logged transactions</span></div></div>
 <div class="grid two section-space"><div class="card"><h2>Task overview</h2><div class="progress-meta"><span>Completed</span><span>${done} / ${tasks.length}</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><p class="muted small">Progress is calculated from your saved tasks in the selected space.</p></div><div class="card"><h2>Money overview</h2><div class="setting-row"><span class="muted">Income</span><strong>${money(income)}</strong></div><div class="setting-row"><span class="muted">Expenses</span><strong>${money(expense)}</strong></div><button class="button secondary small-btn" data-page="finance">Open finance</button></div></div>`;
}
function financePage(){
 const tx=scoped(state.transactions),income=tx.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0),expense=tx.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0);
 return `<div class="grid three"><div class="card"><span class="stat-label">Income</span><div class="stat">${money(income)}</div></div><div class="card"><span class="stat-label">Expenses</span><div class="stat">${money(expense)}</div></div><div class="card"><span class="stat-label">Balance</span><div class="stat">${money(income-expense)}</div></div></div>
 <div class="card section-space"><div class="card-header"><h2>Transactions</h2><button class="button primary small-btn" data-action="add-transaction"><svg class="inline-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add transaction</button></div>${tx.length?tx.slice().reverse().map(t=>`<div class="setting-row"><div><strong>${escapeHTML(t.title)}</strong><div class="muted small">${escapeHTML(t.date)} · ${t.type}</div></div><strong>${t.type==="expense"?"−":"+"}${money(t.amount)}</strong></div>`).join(""):empty("No transactions yet","Add income or expenses to understand your cash flow.")}</div>`;
}
function athletePage(){
 const date=todayISO(), weekday=new Date(`${date}T12:00:00`).getDay();
 const days=[
  {name:"Sunday",morning:"Rest",afternoon:"Rest",focus:"Full recovery",kind:"rest"},
  {name:"Monday",morning:"Mobility · 10 min",afternoon:"Badminton lesson",focus:"Mobility and coached badminton",kind:"mobility",pm:"lesson"},
  {name:"Tuesday",morning:"Mobility · 10 min",afternoon:"Badminton lesson",focus:"Mobility and coached badminton",kind:"mobility",pm:"lesson"},
  {name:"Wednesday",morning:"Strength · 25–30 min",afternoon:"Independent badminton · 30–40 min",focus:"Strength and independent technique",kind:"strength",pm:"solo"},
  {name:"Thursday",morning:"Mobility · 10 min",afternoon:"Badminton lesson",focus:"Mobility and coached badminton",kind:"mobility",pm:"lesson"},
  {name:"Friday",morning:"Strength · 25–30 min",afternoon:"Recovery",focus:"Strength and recovery",kind:"strength",pm:"recovery"},
  {name:"Saturday",morning:"Light stretching · 10 min",afternoon:"Badminton lesson",focus:"Light mobility and coached badminton",kind:"light",pm:"lesson"}
 ];
 const today=days[weekday];
 const strength=[
  ["06:00","Warm-up","Gentle warm-up; prepare joints and muscles"],
  ["06:04","Squat","2 × 12 repetitions"],
  ["06:08","Push-up","2 × 8 repetitions; use an easier incline if needed"],
  ["06:12","Reverse lunges","2 × 8 per leg"],
  ["06:17","Plank","2 × 25 seconds"],
  ["06:21","Calf raises","2 × 15 repetitions"],
  ["06:25","Light skipping","2 × 30 seconds"],
  ["06:27","Cool-down","Gentle breathing and comfortable stretching"]
 ];
 const mobility=[
  ["06:00","Arm circles","30 seconds"],
  ["06:01","Shoulder rolls","30 seconds"],
  ["06:02","Cat-cow","2 × 10 repetitions"],
  ["06:04","Cobra stretch","2 × 20 seconds"],
  ["06:06","Hamstring stretch","2 × 20 seconds"],
  ["06:08","Child’s pose","2 × 20 seconds"]
 ];
 const posture=[
  ["Cobra stretch","2 × 20 seconds"],["Cat-cow","2 × 10"],["Child’s pose","2 × 20 seconds"],
  ["Hamstring stretch","2 × 20 seconds"],["Wall posture","2 × 30 seconds"]
 ];
 const solo=[
  ["Warm-up","5 minutes"],["6-point shadow footwork","3 × 45 seconds"],["Split step","2 × 10"],
  ["Short and long serves","5 minutes"],["Clear and drop shot","8 minutes"],["Netting","5 minutes"],["Cool-down","5 minutes"]
 ];
 const morningItems=today.kind==="strength"?strength:today.kind==="mobility"?mobility:today.kind==="light"?[["06:00","Gentle stretching","10 minutes; keep movements comfortable"]]:[];
 const afternoonItems=today.pm==="solo"?solo.map((x,i)=>[`${i===0?"16:00":""}`,x[0],x[1]]):today.pm==="lesson"?[["Afternoon","Badminton lesson","Follow the coach’s session plan; avoid extra hard training"]]:today.pm==="recovery"?[["Afternoon","Recovery","Rest, gentle walking if comfortable, and hydration"]]:[];
 const all=[...morningItems.map((x,i)=>({id:`${date}-morning-${i}`,time:x[0],name:x[1],detail:x[2]})),...afternoonItems.map((x,i)=>({id:`${date}-afternoon-${i}`,time:x[0],name:x[1],detail:x[2]}))];
 const dailyHabits=["Wake up on time","Warm up before exercise","Follow today’s training plan","Attend badminton lesson (if scheduled)","Eat regular, nourishing meals","Drink water regularly","Cool down after training","Get 8–10 hours of sleep"];
 const dailyItems=dailyHabits.map((name,i)=>({id:`${date}-daily-${i}`,time:"",name,detail:"Daily consistency check"}));
 const done=new Set(state.routineChecks.filter(x=>x.date===date&&x.done).map(x=>x.activityId));
 const countDone=all.filter(x=>done.has(x.id)).length+dailyItems.filter(x=>done.has(x.id)).length;
 const total=all.length+dailyItems.length;
 const weekly=days.map((d,i)=>`<div class="weekly-row${i===weekday?" is-today":""}"><div class="weekly-row-copy"><strong>${d.name}${i===weekday?" · Today":""}</strong><span>Morning: ${d.morning}<br>Afternoon: ${d.afternoon}</span></div><span class="pill">${d.kind==="rest"?"Rest":d.kind==="strength"?"Strength":d.kind==="mobility"?"Mobility":"Light"}</span></div>`).join("");
 const meals=[["05:30","Water"],["07:00","Rice, egg, vegetables and milk"],["10:00","Banana or yoghurt"],["12:30","Rice, chicken or fish, vegetables"],["15:00","Bread or banana"],["17:30","Post-training meal"],["19:00","Rice, fish or tempeh, vegetables and fruit"]];
 const routineRows=(items,period)=>items.length?items.map((x,i)=>{const row=Array.isArray(x)?{id:`${date}-${period}-${i}`,time:x[0],name:x[1],detail:x[2]}:x;return `<label class="routine-row${period==="daily"?" no-time":""}"><input type="checkbox" data-routine-check="${row.id}" ${done.has(row.id)?"checked":""}>${period==="daily"?"":`<span class="routine-time${(row.time||"").length>5?" long":""}">${escapeHTML(row.time||"")}</span>`}<span class="routine-copy"><strong>${escapeHTML(row.name||"")}</strong><small>${escapeHTML(row.detail||"")}</small></span></label>`;}).join(""):`<p class="muted small">Rest and recovery are part of the program. No structured training is scheduled.</p>`;
 return `<div class="card hero-card"><div><span class="hero-kicker">ATHLETE ROUTINE · ${today.name.toUpperCase()}</span><h2>${today.focus}</h2><p>Follow the plan for today, not every activity every day. If a coached session is demanding, skip extra training and recover.</p></div><div class="progress-meta"><span>Today's progress</span><strong>${countDone}/${total} completed</strong></div><div class="progress-track"><div class="progress-fill" style="width:${total?countDone/total*100:0}%"></div></div></div>
 <div class="card section-space"><div class="card-header"><h2>Today’s morning plan</h2><span class="pill">06:00–06:30</span></div>${routineRows(morningItems,"morning")}${today.kind==="strength"?'<p class="muted small">Rest 45–60 seconds between sets. Use controlled form; stop if you feel pain, dizziness or unusual fatigue.</p>':today.kind==="mobility"?'<p class="muted small">Move slowly and comfortably. Do not force your range of motion.</p>':""}</div>
 <div class="card section-space"><div class="card-header"><h2>Today’s afternoon plan</h2><span class="pill">${today.pm==="solo"?"30–40 min":today.pm==="lesson"?"Coached session":today.pm==="recovery"?"Recovery":"Rest"}</span></div>${routineRows(afternoonItems,"afternoon")}${today.pm==="solo"?'<p class="muted small">Focus on correct technique, not maximum speed. Keep the session comfortable and stop if you feel pain or dizziness.</p>':""}</div>
 <div class="card section-space"><div class="card-header"><h2>Daily checklist</h2><span class="pill">${dailyItems.filter(x=>done.has(x.id)).length}/${dailyItems.length}</span></div>${routineRows(dailyItems,"daily")}</div>
 <div class="card section-space"><div class="card-header"><h2>Weekly training schedule</h2><span class="pill">7 days</span></div>${weekly}<p class="muted small">If a badminton lesson is especially demanding, reduce additional exercise. Do not do strength training when sore or exhausted.</p></div>
 <div class="card section-space"><div class="card-header"><h2>Posture & flexibility</h2><span class="pill">5–10 min after light training</span></div>${posture.map(x=>`<div class="routine-info-row wide"><strong>${x[0]}</strong><span class="muted small">${x[1]}</span></div>`).join("")}<p class="muted small">Stretching supports flexibility and posture; it does not directly lengthen bones or guarantee extra height.</p></div>
 <div class="card section-space"><div class="card-header"><h2>Daily meal rhythm</h2><span class="pill">Fuel & recovery</span></div>${meals.map(x=>`<div class="routine-info-row"><strong>${x[0]}</strong><span class="muted small">${x[1]}</span></div>`).join("")}<p class="muted small">Do not skip meals or restrict food to build muscle. Include protein, carbohydrates, healthy fats, calcium and vitamin D. Adjust meals with a parent’s guidance.</p></div>
 <div class="card section-space"><div class="card-header"><h2>Sleep schedule</h2><span class="pill">8–10 hours</span></div><div class="routine-info-row"><strong>20:00</strong><span class="muted small">Reduce phone use</span></div><div class="routine-info-row"><strong>20:30</strong><span class="muted small">Get ready for bed</span></div><div class="routine-info-row"><strong>21:00</strong><span class="muted small">Sleep</span></div><div class="routine-info-row"><strong>05:30</strong><span class="muted small">Wake up</span></div></div>
 <div class="card section-space"><div class="card-header"><h2>Three-month development goals</h2><span class="pill">12 weeks</span></div>${[["Month 1","Build a consistent routine and improve basic technique"],["Month 2","Improve shot control, stamina and strength"],["Month 3","Improve footwork consistency, agility and game skills"]].map(x=>`<div class="routine-goal-row"><strong>${x[0]}</strong><span>${x[1]}</span></div>`).join("")}<p class="muted small">Track height every 2–3 months if desired. Growth depends on many factors; focus on healthy development rather than a promised height target.</p><p class="muted small">A parent and badminton coach should supervise training. Stop if pain, dizziness or severe fatigue occurs.</p></div>`;
}
function settingsPage(){
 return `<div class="grid two"><div class="card"><h2>Preferences</h2><div class="setting-row"><div><strong>Appearance</strong><div class="muted small">Minimal dark · reduced motion supported</div></div><span class="pill">Dark</span></div><div class="setting-row"><div><strong>Language</strong><div class="muted small">Interface language</div></div><span class="pill">English</span></div></div>
 <div class="card"><h2>Your data</h2><p class="muted small">Your records are stored locally in this browser. Export a backup regularly. Clearing browser data may erase your records.</p><div class="inline-actions"><button class="button primary" id="export-data">Export JSON backup</button><label class="button secondary" for="import-file" style="cursor:pointer">Restore backup</label><input id="import-file" type="file" accept="application/json,.json" class="sr-only"></div><p class="muted small" id="backup-status" role="status"></p></div></div>
 <div class="card section-space"><h2>About DAYFORM</h2><p class="muted">DAYFORM is an offline-first personal life and performance manager. No account, cloud sync or bank connection is required.</p><span class="pill">Schema v1</span></div>`;
}
function render(){
 const root=$("#page-content");root.setAttribute("aria-busy","true");
 const views={home,tasks:tasksPage,plan:planPage,journal:journalPage,insights:insightsPage,athlete:athletePage,finance:financePage,settings:settingsPage};
 const samePage=root.dataset.view===state.page;
 const focused=samePage?document.activeElement?.dataset?.routineCheck:null;
 const oldWidth=samePage?$(".progress-fill",root)?.style.width:null;
 const draft=samePage?$("#journal-text",root)?.value:null;
 root.classList.remove("page-enter");
 root.innerHTML=views[state.page]();
 root.dataset.view=state.page;
 const fill=$(".progress-fill",root);
 if(fill&&oldWidth){const next=fill.style.width;fill.style.width=oldWidth;void fill.offsetWidth;fill.style.width=next;}
 if(focused)$(`[data-routine-check="${focused}"]`,root)?.focus({preventScroll:true});
 if(draft&&$("#journal-text",root))$("#journal-text",root).value=draft;
 root.setAttribute("aria-busy","false");
}
async function refresh(){
 for(const [key,store] of Object.entries({tasks:"tasks",habits:"habits",habitLogs:"habitLogs",events:"events",notes:"notes",transactions:"transactions",journalEntries:"journalEntries",trainingSessions:"trainingSessions",waterLogs:"waterLogs",activityLogs:"activityLogs",importantItems:"importantItems",routineChecks:"routineChecks"})) state[key]=await getAll(store);
 render();
}
function openTaskDialog(task=null){
 $("#item-form").reset();$("#item-id").value=task?.id||"";$("#item-title").value=task?.title||"";$("#item-details").value=task?.details||"";$("#item-workspace").value=task?.workspace||"personal";$("#item-priority").value=task?.priority||"normal";$("#item-date").value=task?.dueDate||"";$("#dialog-title").textContent=task?"Edit task":"Add a task";$("#form-error").textContent="";$("#item-dialog").showModal();$("#item-title").focus();
}
async function addSimple(store,record,{quiet=false}={}){await put(store,{id:uid(),createdAt:new Date().toISOString(),workspace:"personal",...record});await refresh();if(!quiet)toast("Saved on this device.");}
async function updateBottleCount(delta){
 const today=todayISO();
 const current=state.waterLogs.filter(x=>x.date===today).reduce((n,x)=>n+Number(x.bottles||0),0);
 if(delta<0&&current<=0){toast("Bottle count is already at zero.");return;}
 const next=Math.max(0,current+delta);
 const record={id:uid(),createdAt:new Date().toISOString(),workspace:"personal",date:today,bottles:delta};
 await put("waterLogs",record);state.waterLogs.push(record);
 const counter=$("[data-water-count]");if(counter){counter.classList.remove("is-rolling");counter.textContent=String(next);void counter.offsetWidth;counter.classList.add("is-rolling");}
 const unit=$(".water-unit");if(unit)unit.textContent=next===1?"bottle":"bottles";
 const card=$(".water-card");if(card){card.classList.remove("bottle-celebrate");void card.offsetWidth;card.classList.add("bottle-celebrate");}
 toast(delta>0?"Bottle added.":"Bottle removed.");
}
async function handleAction(action){
 if(action==="add-task") openTaskDialog();
 if(action==="add-habit"){const title=prompt("Habit name");if(title?.trim()) await addSimple("habits",{title:title.trim(),active:true});}
 if(action==="add-event"){const title=prompt("Event name");if(!title?.trim())return;const date=prompt("Date (YYYY-MM-DD)",todayISO());if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)){toast("Please use YYYY-MM-DD.");return;}await addSimple("events",{title:title.trim(),date:date||""});}
 if(action==="add-note"){const text=prompt("Write a quick note");if(text?.trim())await addSimple("notes",{text:text.trim()});}
 if(action==="add-transaction"){const title=prompt("Transaction name");if(!title?.trim())return;const amount=Number(prompt("Amount in IDR"));if(!Number.isFinite(amount)||amount<=0){toast("Enter an amount greater than zero.");return;}const type=confirm("Choose OK for income, Cancel for expense.")?"income":"expense";await addSimple("transactions",{title:title.trim(),amount,type,date:todayISO()});}
 if(action==="log-training"){const category=prompt("Session type: Strength, Badminton, Mobility or Recovery","Badminton");if(!category?.trim())return;const duration=Number(prompt("Duration in minutes","45"));if(!Number.isFinite(duration)||duration<=0||duration>360){toast("Enter a duration between 1 and 360 minutes.");return;}const notes=prompt("Notes (optional)","")||"";await addSimple("trainingSessions",{category:category.trim(),duration,notes,date:todayISO()});}
 if(action==="water-plus"||action==="water-minus"){await updateBottleCount(action==="water-plus"?1:-1);return;}
 if(action==="add-activity"){const v=await ask({eyebrow:"ACTIVITY",title:"Log an activity",fields:[{name:"title",label:"Activity name",placeholder:"Badminton practice",required:true},{name:"minutes",label:"Duration in minutes",type:"number",placeholder:"45",required:true}],confirmLabel:"Log activity"});if(v)await addSimple("activityLogs",{title:v.title,minutes:Number(v.minutes),date:todayISO()});}
 if(action==="add-important"){const v=await ask({eyebrow:"IMPORTANT",title:"What matters today?",fields:[{name:"title",label:"Reminder",placeholder:"Something you must not forget",required:true}]});if(v)await addSimple("importantItems",{title:v.title,done:false});}
 if(action==="add-plan-activity"){const date=state.planDate||todayISO();const v=await ask({eyebrow:"PLAN",title:"Add an activity",fields:[{name:"title",label:"Activity",placeholder:"What will you do?",required:true},{name:"time",label:"Time (optional)",type:"time"},{name:"details",label:"Details (optional)",placeholder:"Add a little context",max:300}],confirmLabel:"Add"});if(v)await addSimple("events",{title:v.title,date,time:v.time,details:v.details});}
}
async function handleClick(e){
 const page=e.target.closest("[data-page]");if(page){setPage(page.dataset.page);return;}
 const action=e.target.closest("[data-action]");if(action){await handleAction(action.dataset.action);return;}
 const edit=e.target.closest("[data-edit-task]");if(edit){const task=state.tasks.find(t=>t.id===edit.dataset.editTask);if(task)openTaskDialog(task);return;}
 const del=e.target.closest("[data-delete-habit],[data-delete-event],[data-delete-note],[data-delete-journal],[data-delete-important]");
 if(del){const attr=["data-delete-habit","data-delete-event","data-delete-note","data-delete-journal","data-delete-important"].find(a=>del.hasAttribute(a));const store={"data-delete-habit":"habits","data-delete-event":"events","data-delete-note":"notes","data-delete-journal":"journalEntries","data-delete-important":"importantItems"}[attr];if(await confirmDelete()){await remove(store,del.getAttribute(attr));await refresh();toast("Item deleted.");}return;}
}
async function bindEvents(){
 document.addEventListener("click",handleClick);
 $("#quick-add").addEventListener("click",()=>openTaskDialog());
 $("#dialog-close").addEventListener("click",()=>closeDialog($("#item-dialog")));
 $("#dialog-cancel").addEventListener("click",()=>closeDialog($("#item-dialog")));
 $$("dialog").forEach(d=>d.addEventListener("cancel",e=>{e.preventDefault();closeDialog(d);}));
 $("#item-form").addEventListener("submit",async e=>{
   e.preventDefault();const title=$("#item-title").value.trim();if(!title){$("#form-error").textContent="Please enter a task title.";return;}
   const id=$("#item-id").value;const old=state.tasks.find(t=>t.id===id);
   const record={...(old||{}),id:id||uid(),title,details:$("#item-details").value.trim(),workspace:$("#item-workspace").value,priority:$("#item-priority").value,dueDate:$("#item-date").value,status:old?.status||"open",createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
   try{await put("tasks",record);closeDialog($("#item-dialog"));await refresh();toast(id?"Task updated.":"Task saved.");}catch(err){$("#form-error").textContent="Could not save this task. Please try again.";}
 });
 $("#page-content").addEventListener("change",async e=>{
   const toggle=e.target.closest("[data-toggle-task]");if(toggle){const task=state.tasks.find(t=>t.id===toggle.dataset.toggleTask);if(task){await put("tasks",{...task,status:toggle.checked?"completed":"open",updatedAt:new Date().toISOString()});await refresh();}}
   const habit=e.target.closest("[data-habit]");if(habit){const id=habit.dataset.habit,existing=state.habitLogs.find(l=>l.habitId===id&&l.date===todayISO());if(habit.checked&&!existing)await addSimple("habitLogs",{habitId:id,date:todayISO()});else if(!habit.checked&&existing){await remove("habitLogs",existing.id);await refresh();}}
   const routine=e.target.closest("[data-routine-check]");if(routine){const id=routine.dataset.routineCheck,existing=state.routineChecks.find(x=>x.activityId===id&&x.date===todayISO());if(routine.checked&&!existing)await addSimple("routineChecks",{activityId:id,date:todayISO(),done:true},{quiet:true});else if(!routine.checked&&existing){await remove("routineChecks",existing.id);await refresh();}}
   const important=e.target.closest("[data-important-done]");if(important){const item=state.importantItems.find(x=>x.id===important.dataset.importantDone);if(item){await put("importantItems",{...item,done:important.checked});await refresh();}}
 });
 $("#page-content").addEventListener("change",e=>{if(e.target.id==="plan-date"&&e.target.value){state.planDate=e.target.value;render();}});
 $("#page-content").addEventListener("change",e=>{if(e.target.id==="plan-date-text"){const v=e.target.value.trim(),m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(!m){toast("Use MM/DD/YYYY.");return;}const month=Number(m[1]),day=Number(m[2]),year=Number(m[3]),d=new Date(year,month-1,day);if(d.getFullYear()!==year||d.getMonth()!==month-1||d.getDate()!==day){toast("That date is not valid.");return;}state.planDate=`${year}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;render();}});
 $("#page-content").addEventListener("submit",async e=>{
   if(e.target.id==="journal-form"){e.preventDefault();const text=$("#journal-text").value.trim();if(!text){toast("Write a few words before saving.");return;}const mood=$("#journal-mood").value;$("#journal-text").value="";await addSimple("journalEntries",{text,mood,date:todayISO()});}
   if(e.target.id==="recovery-form"){e.preventDefault();const sleep=Number($("#recovery-sleep").value);if(!Number.isFinite(sleep)||sleep<0||sleep>16){toast("Enter a valid sleep duration.");return;}await addSimple("recoveryLogs",{sleep,energy:$("#recovery-energy").value,date:todayISO()});}
 });
 document.addEventListener("click",async e=>{if(e.target.closest("#export-data")){try{const payload=await exportAll();const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`dayform-backup-${todayISO()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);const status=$("#backup-status");if(status)status.textContent="Backup exported.";}catch(err){const status=$("#backup-status");if(status)status.textContent="Export failed. Please try again.";}}});
 document.addEventListener("change",async e=>{if(e.target.id!=="import-file")return;const file=e.target.files?.[0];if(!file)return;try{const payload=JSON.parse(await file.text());if(!confirm("Restore this backup? Current DAYFORM data will be replaced. Export a backup first if you need to keep it."))return;await restoreAll(payload);await refresh();const status=$("#backup-status");if(status)status.textContent="Backup restored successfully.";toast("Backup restored.");}catch(err){const status=$("#backup-status");if(status)status.textContent=err.message||"Could not restore this backup.";}finally{e.target.value="";}});
}
async function init(){
 try{await openDB();await bindEvents();await refresh();setPage("home");if("serviceWorker"in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});}
 catch(err){$("#page-content").innerHTML=`<div class="card"><h2>Local storage is unavailable</h2><p class="muted">DAYFORM needs browser storage to save your information. Try a current browser with site storage enabled.</p><p class="muted small">${escapeHTML(err.message)}</p></div>`;}
}
init();