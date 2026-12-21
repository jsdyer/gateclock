import {samples,maxStep,timeoutMs,worker,amsDisplayMinutes} from "./config.mjs";
import {amsDays,amsNumber,amsLocal,amsView} from "./ams.mjs";
import {plan,clock,local,blockReason,deadlineMessage,terminalLabel,checkpoint,waitDescription,daysUTC,flightsFor} from "./model.mjs";

const $=key=>document.getElementById(key);
function node(tag,text){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  return n;
}
const stages={
  bag:"Check-in & bag drop", queue:"Security queue", screening:"Screening",
  walk:"Walk & other stops", reserve:"Extra time to keep"
};
let currentPlan;
function describeTiming(margin, left) {
  const deadline=margin<0?-margin+" min late":margin===0?"At the deadline":margin+" min early";
  return deadline+(left>=0?" · "+left+" min beyond reserve":" · "+(-left)+" min short of plan");
}
function compareWait(){
  if(!currentPlan)return;
  const value=document.querySelector('[data-delay][aria-pressed="true"]').dataset.delay;
  const {segments,gate,margin,left}=currentPlan;
  const queue=segments[1];
  const difference=value==="none" ? -queue : Number(value);
  $("trial").textContent=(queue+difference)+" min queue → gate at "+clock(gate+difference);
  $("trial-result").textContent=describeTiming(margin-difference,left-difference);
  $("trial-result").classList.toggle("fail",left<difference);
}
for (const button of document.querySelectorAll("[data-delay]")) {
  button.onclick=()=>{
    document.querySelectorAll("[data-delay]").forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
    compareWait();
  };
}
function render(preset){
  const fields=Object.fromEntries(["arrival","deadline",...Object.keys(stages)].map(k=>[k,$(k).value]));
  fields.next=$("next").checked;
  $("mode").textContent=preset?"Example · "+preset.name:"Your scenario";
  document.querySelectorAll("[data-sample]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.sample===preset?.id)));
  let result;
  try{result=plan(fields)}
  catch(e){
    document.querySelector(".compare-link").hidden=true;
    currentPlan=undefined;
    $("figures").hidden=$("details").hidden=true;
    $("carry").textContent=$("error").textContent=e.message;
    return;
  }
  const {start,end,gate,margin,reserve,left,maxQueue,segments}=result;
  $("figures").hidden=$("details").hidden=false;
  $("error").textContent="";
  $("gate").textContent=clock(gate);
  $("finish").textContent=clock(end);
  $("gate").classList.toggle("rollover", gate>=1440);
  $("finish").classList.toggle("rollover", end>=1440);
  const timing=margin<0?-margin+" min late":margin===0?"At the deadline":margin+" min early";
  $("result").textContent=describeTiming(margin,left);
  $("journey").textContent=(gate-start)+" min to gate";
  $("result").className=left<0?"short":"";
  $("carry").textContent="Gate "+clock(gate)+" · "+timing;
  $("steps").replaceChildren();
  $("strip").replaceChildren();
  let t=start;
  const parts=[...segments,Math.max(0,left)];
  const names=[...Object.values(stages),"Beyond reserve"];
  parts.forEach((m,i)=>{
    t+=m;
    if(!m)return;
    const item=node("li");
    const swatch=node("i");
    swatch.className="stage"+i;
    item.append(swatch,node("span",names[i]),node("b",m+" min"),node("span",clock(t)));
    $("steps").append(item);
    const block=swatch.cloneNode();
    block.style.flexGrow=m;
    $("strip").append(block);
  });
  $("limit").textContent=maxQueue>=0?
    "A queue of up to "+maxQueue+" min fits your "+reserve+" min reserve.":
    "Even with no queue, you would need "+(-maxQueue)+" more min to keep your reserve.";
  document.querySelector(".compare-link").hidden=false;
  currentPlan=result;
  compareWait();
}
for(const [id,name] of Object.entries(stages)){
  const label=node("label",name);
  const input=node("input");
  Object.assign(input,{type:"number",inputMode:"numeric",min:"0",max:String(maxStep),step:"1",id,required:true});
  label.append(input);
  $("estimates").append(label);
}
for(const preset of samples){
  const b=node("button",preset.name);
  b.dataset.sample=preset.id;
  b.onclick=()=>{
    for(const key of ["arrival","deadline",...Object.keys(stages)])$(key).value=preset[key];
    $("next").checked=preset.next;
    render(preset);
  };
  $("examples").append(b);
}
document.querySelector(".controls").oninput=()=>render();
document.querySelector("[data-sample]").click();

let departures=[],waits=[],filtered=[];
function showFlight(){
  const entry=filtered[$("selected").value];
  const now=Date.now();
  const reason=entry && blockReason(entry,now);
  $("target").hidden=!entry || !!reason;
  const text=entry ? [entry.flight,entry.destination,"Scheduled "+local(entry.departure),
    local(entry.projected) && "Estimated "+local(entry.projected),terminalLabel(entry.terminal),
    entry.gate && "Gate "+entry.gate,entry.status,reason].filter(Boolean).join(" · ") : "No matching departures.";
  if($("flight").textContent!==text)$("flight").textContent=text;
  let message="";
  if(!$("target").hidden){
    try{message=deadlineMessage(entry,$("before").value,now)}
    catch(e){message=e.message}
  }
  if($("computed").textContent!==message)$("computed").textContent=message;
}
function filter(){
  filtered=flightsFor(departures,$("term").value);
  $("selected").replaceChildren();
  filtered.forEach((row,i)=>$("selected").add(new Option([local(row.departure),row.flight,row.destination,row.status].filter(Boolean).join(" · "),i)));
  const now=Date.now(), upcoming=filtered.findIndex(row=>!blockReason(row,now));
  // Keep the chronological list searchable even when the entire day is over.
  $("selected").selectedIndex=upcoming>=0 ? upcoming : filtered.length-1;
  $("selected").disabled=!filtered.length;
  $("before").value="";
  showFlight();
}
function drawWaits(){
  $("queues").replaceChildren();
  for(const row of waits){
    const li=node("li");
    li.append(node("b",checkpoint(row)),
      node("strong",waitDescription(row,Date.now())),node("small",local(row.asOf)+" Stockholm"));
    $("queues").append(li);
  }
}
$("before").max=maxStep;
$("before").oninput=showFlight;
$("term").oninput=filter;
$("selected").onchange=()=>{$("before").value="";showFlight()};
for(const [index,day] of daysUTC(Date.now()).entries())$("day").add(new Option(day+(index===1?" · today":""),day,false,index===1));
$("day").onchange=()=>{$("board").hidden=true;waits=[]};
function refreshTimes(){
  if($("board").hidden || document.hidden)return;
  if(waits.length)drawWaits();
  if(filtered.length)showFlight();
}
setInterval(refreshTimes,15000);
document.addEventListener("visibilitychange",refreshTimes);
const messages={
  missing:"Connection pending. The Swedavia key is missing.",
  rejected:"Swedavia rejected the API credentials.",
  invalid:"Swedavia returned unreadable data.",
  quota:"Swedavia quota reached. Try again later.",
  limited:"Lookup limit reached. Try again later.",
  bad_request:"Date unavailable. Reload the page for current dates.",
};
async function load(path,status,draw){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  $(status).className="";
  $(status).textContent="Checking…";
  try{
    const query=new URLSearchParams({airport:"ARN"});
    if(path==="departures")query.set("date",$("day").value);
    const response=await fetch(worker+"/"+path+"?"+query,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});
    const body=await response.json();
    if(!response.ok)throw new Error(body?.error?.code||"upstream");
    if(!Array.isArray(body.results)||!body.results.length||!local(body.fetchedAt))throw new Error("invalid");
    const detail=draw(body.results);
    $(status).textContent=detail+" · Retrieved "+local(body.fetchedAt)+" Stockholm"+(body.truncated?" · Partial list. Check official departures for missing flights.":"");
  }catch(err){
    $(status).className="fail";
    $(status).textContent=(path==="airports"?"Airport information: ":"")+
      (Object.hasOwn(messages,err.message)?messages[err.message]:"Swedavia unavailable. Use the official links or try again later.");
  }finally{clearTimeout(timer)}
}
$("lookup").onclick=async()=>{
  $("lookup").disabled=$("day").disabled=true;
  $("board").hidden=false;
  $("find").hidden=true;
  $("term").value="";
  departures=filtered=waits=[];
  drawWaits();
  await Promise.all([
    load("airports","airportStatus",rows=>{
      const airport=rows.find(x=>x.code==="ARN");
      if(!airport?.name)throw new Error("invalid");
      return airport.name;
    }),
    load("departures","flightStatus",rows=>{
      departures=flightsFor(rows,"");
      if(!departures.length)throw new Error("invalid");
      filter();
      $("find").hidden=false;
      return departures.length+" departure records";
    }),
    load("wait","queueStatus",rows=>{
      if(!rows.every(x=>x.name && local(x.asOf)))throw new Error("invalid");
      waits=rows;
      drawWaits();
      return "Current estimates";
    })
  ]);
  $("lookup").disabled=$("day").disabled=false;
};

const amsMessages={
  missing:"Schiphol lookup is not configured.",
  rejected:"Schiphol rejected the API credentials.",
  quota:"Schiphol quota reached. Try again later.",
  limited:"Lookup limit reached. Try again later.",
  denied:"Use the flight lookup on CoolCode.ca.",
  bad_request:"Check the flight number and scheduled Amsterdam date.",
  invalid:"Schiphol returned inconsistent flight details.",
  expired:"This result has expired. Check the flight again."
};
let pending,expires=0,expiryTimer;
function resetAms(message=""){
  pending?.abort();
  pending=undefined;
  clearTimeout(expiryTimer);
  expires=0;
  $("amsStatus").textContent=message;
  $("amsStatus").className="";
  $("amsCheck").disabled=false;
  $("amsResults").replaceChildren();
}
function refreshAms(){
  if(expires&&Date.now()>=expires)resetAms(amsMessages.expired);
  const days=amsDays(Date.now());
  const select=$("amsDay");
  if(select.options[1]?.value===days[1])return;
  const previous=select.value;
  if(previous&&!days.includes(previous))resetAms("The date range changed. Confirm the new date before checking.");
  select.replaceChildren();
  const selected=days.includes(previous)?previous:days[1];
  days.forEach((day,i)=>select.add(new Option(day+(i===1?" · today":""),day,false,day===selected)));
}
function amsCard({flight,title,status,times,note,updated,highlight}){
  const card=node("article"),heading=node("h3"),list=node("dl");
  heading.append(node("b",flight),title);
  const state=node("p");
  state.append(node("strong",status));
  if(highlight)state.className="fail";
  for(const [label,time] of times){
    const entry=node("div");
    entry.append(node("dt",label),node("dd",time));
    list.append(entry);
  }
  card.append(heading,state,list,node("p",note));
  if(updated){
    const sourceTime=node("p","Flight record updated "+updated);
    sourceTime.className="note";
    card.append(sourceTime);
  }
  return card;
}
$("amsForm").oninput=()=>resetAms();
$("amsForm").onsubmit=async event=>{
  event.preventDefault();
  resetAms();
  const date=$("amsDay").value,flight=amsNumber($("amsFlight").value);
  refreshAms();
  if(date!==$("amsDay").value)return;
  if(!flight){
    $("amsStatus").className="fail";
    $("amsStatus").textContent="Use the two-character airline code and flight number, for example KL 1001.";
    $("amsFlight").focus();
    return;
  }
  const controller=pending=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  $("amsCheck").disabled=true;
  $("amsStatus").textContent="Checking Schiphol…";
  try{
    const query=new URLSearchParams({flight,date});
    const response=await fetch(worker+"/schiphol?"+query,{
      signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store"
    });
    const body=await response.json();
    if(pending!==controller)return;
    if(!response.ok)throw new Error(body?.error?.code||"upstream");
    if(!Array.isArray(body.results)||body.results.length>4)throw new Error("invalid");
    const checked=amsLocal(body.fetchedAt);
    const age=Date.now()-Date.parse(body.fetchedAt);
    const lifetime=amsDisplayMinutes*60000-Math.max(0,age);
    if(lifetime<=0||age < -60000)throw new Error("expired");
    const cards=body.results.map(row=>amsCard(amsView(row,{flight,date})));
    $("amsResults").replaceChildren(...cards);
    $("amsStatus").textContent=(cards.length?
      "Schiphol · Checked "+checked+(body.truncated?" · Partial list. Check the airport links for more.":""):
      "No match for "+flight+" on "+date+". Check the operating airline’s flight number and scheduled date.");
    expires=Date.now()+lifetime;
    expiryTimer=setTimeout(refreshAms,lifetime);
  }catch(error){
    if(pending!==controller)return;
    $("amsStatus").className="fail";
    $("amsStatus").textContent=(Object.hasOwn(amsMessages,error.message)?amsMessages[error.message]:
      "Schiphol lookup unavailable.")+" See the official airport links below.";
  }finally{
    clearTimeout(timer);
    if(pending===controller){pending=undefined;$("amsCheck").disabled=false}
  }
};
refreshAms();
document.addEventListener("visibilitychange",refreshAms);
window.addEventListener("pagehide",()=>{resetAms();$("amsFlight").value=""});
