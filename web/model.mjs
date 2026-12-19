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
export function gateTarget(scheduled,before){
  const when=epoch(scheduled);
  if(!Number.isFinite(when))throw new Error("Scheduled departure unavailable.");
  return local(new Date(when-duration(before)*minute).toISOString());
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
