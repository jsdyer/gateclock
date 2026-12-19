import {maxAgeMinutes, maxStep} from "./config.mjs";

const minute = 60000;
const day = 1440;
export function readTime(s){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw new Error("Enter both local times.");
  return +s.slice(0,2)*60 + +s.slice(3);
}
export function duration(n){
  if(!/^\d+$/.test(n) || Number(n)>maxStep) throw new Error("Each estimate needs a whole number from 0 to "+maxStep+" minutes.");
  return Number(n);
}
export function clock(n){
  const days=Math.floor(n/day);
  const pad=x=>String(x).padStart(2,"0");
  return pad(Math.floor(n%day/60))+":"+pad(n%60)+(days?" +"+days+"d":"");
}
export function plan(input){
  const start=readTime(input.arrival);
  const end=readTime(input.deadline)+(input.next ? day : 0);
  if(start>end)throw new Error("The gate deadline is before your arrival. Select next day if you cross midnight.");
  const segments=["bag","queue","screening","walk","reserve"].map(key=>duration(input[key]));
  const [bag,queue,screening,walk,reserve]=segments;
  const gate=start+bag+queue+screening+walk;
  const margin=end-gate;
  return {start,end,gate,margin,reserve,left:margin-reserve,maxQueue:queue+margin-reserve,segments};
}

const formatter=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function epoch(value){
  if(typeof value!=="string" || !/(Z|[+-]\d\d:\d\d)$/.test(value))return NaN;
  return Date.parse(value);
}
export function local(value){
  const ms=epoch(value);
  if(!Number.isFinite(ms))return "";
  const parts=Object.fromEntries(formatter.formatToParts(ms).map(p=>[p.type,p.value]));
  return parts.year+"-"+parts.month+"-"+parts.day+" "+parts.hour+":"+parts.minute;
}
function deadline(scheduled,before){
  const when=epoch(scheduled);
  if(!Number.isFinite(when))throw new Error("Scheduled departure unavailable.");
  return when-duration(before)*minute;
}
export function gateTarget(scheduled,before){
  return local(new Date(deadline(scheduled,before)).toISOString());
}
export function blockReason(entry,now){
  if(/cancel|delet|departed|airborne|took off|gate closed|boarding closed/i.test(entry.status||""))
    return "No gate calculation for this flight status.";
  if(!(epoch(entry.departure)>now))return "The scheduled departure time has passed.";
  return "";
}
export function deadlineMessage(entry,before,now){
  if(blockReason(entry,now)||before==="")return "";
  if(deadline(entry.departure,before)<=now)return "The gate deadline based on the schedule has passed. Check with your airline.";
  return "Gate deadline based on the schedule · "+gateTarget(entry.departure,before)+
    " Stockholm. Enter that local time above and check the day.";
}
export function terminalLabel(value){
  return value ? "Terminal "+String(value).replace(/^(?:terminal\s*|t)(?=\d)/i,"") : "";
}
export function checkpoint(row){
  const label=terminalLabel(row.terminal);
  const digits=label.match(/^Terminal (\d+)$/)?.[1];
  const alreadyNamed=digits && new RegExp("\\b(?:terminal\\s*|t)"+digits+"(?!\\d)","i").test(row.name);
  return [row.name,!alreadyNamed && label,row.fastTrack && !/fast\s*track/i.test(row.name) && "Fast track"].filter(Boolean).join(" · ");
}
export function waitDescription(row,now){
  const age=now-epoch(row.asOf);
  if(!Number.isFinite(age) || age < -minute || age > maxAgeMinutes*minute)return "No recent reading";
  if(row.overflow===true)return "Queue overflow";
  if(row.overflow!==false || !Number.isInteger(row.minutes) || row.minutes<0)return "No estimate";
  return row.minutes+" min";
}
export function daysUTC(now){
  return Array.from({length:7},(_,i)=>new Date(now+(i-1)*day*minute).toISOString().slice(0,10));
}
export function flightsFor(rows,term){
  const clean=s=>String(s).toUpperCase().replace(/\s/g,"");
  return rows.filter(row=>row.flight && local(row.departure) &&
    [row.flight,row.destination].some(field=>clean(field||"").includes(clean(term))))
    .sort((a,b)=>epoch(a.departure)-epoch(b.departure));
}
