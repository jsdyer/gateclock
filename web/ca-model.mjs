import {duration, readTime} from './model.mjs';
import {maxStep} from './config.mjs';

const minute=60000, day=86400000;
const fmtCache=new Map();
function localFormatter(zone){
  if(!fmtCache.has(zone)) fmtCache.set(zone,new Intl.DateTimeFormat('en-CA',{
    timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }));
  return fmtCache.get(zone);
}

// Some browsers still have a pre-2026 time zone database. The four BC
// airports here stay at UTC−7 from the provincial change on 8 March 2026.
export function localParts(ms,zone){
  const stable=zone==='America/Vancouver' && ms>=Date.UTC(2026,2,8,10);
  const raw=Object.fromEntries(localFormatter(stable?'Etc/GMT+7':zone)
    .formatToParts(ms).map(p=>[p.type,p.value]));
  const date=[raw.year,raw.month,raw.day].join('-');
  const time=raw.hour+':'+raw.minute;
  const offset=Math.round((Date.parse(date+'T'+time+'Z')-Math.floor(ms/minute)*minute)/minute);
  return {date,time,offset};
}
export function dayShift(date,days){
  const t=Date.parse(date+'T00:00Z');
  if(!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(t) ||
    new Date(t).toISOString().slice(0,10)!==date)
    throw Error('Enter a valid local departure date.');
  return new Date(t+days*day).toISOString().slice(0,10);
}
export function instant(date,time,zone){
  const naive=Date.parse(dayShift(date,0)+'T00:00Z')+readTime(time)*minute;
  const offsets=new Set([-1,0,1].map(n=>localParts(naive+n*day,zone).offset));
  const candidates=[...offsets].map(offset=>naive-offset*minute).filter(t=>{
    const local=localParts(t,zone);
    return local.date===date && local.time===time;
  });
  if(!candidates.length)throw Error('That local time is skipped when the clocks change. Check the date and time.');
  if(candidates.length>1)throw Error('That local time occurs twice when the clocks change. Confirm the time with your airline before planning.');
  return candidates[0];
}
export function stamp(ms,zone,relativeTo){
  const p=localParts(ms,zone);
  const diff=(Date.parse(p.date)-Date.parse(relativeTo))/day;
  const suffix=diff>0?' +'+diff+'d':diff<0?' −'+(-diff)+'d':'';
  return p.time+suffix;
}
export function offsetText(offset){
  const pad=n=>String(n).padStart(2,'0');
  return 'UTC'+(offset<0?'−':'+')+pad(Math.floor(Math.abs(offset)/60))+':'+pad(Math.abs(offset)%60);
}
export function queueRange(value,checkpoint){
  const clean=s=>s.toLowerCase().replace(/[–—−]/g,'-').trim().replace(/\s+/g,' ');
  let raw=clean(String(value??''));
  const label=clean(checkpoint||'');
  if(label && raw.startsWith(label+' '))raw=raw.slice(label.length).trim();
  if(!raw || /^(?:not available|n\/a|closed|non disponible)$/.test(raw)){
    throw Error('No wait estimate. Enter a hypothetical number or range to test it. A missing reading cannot be treated as zero.');
  }
  const match=raw.match(/^(\d+)(?:\s*(?:-|to|à)\s*(\d+))?\s*(?:m|min|mins|minute|minutes)?$/);
  if(!match)throw Error('Use just one wait such as 15–20 min or paste the selected checkpoint row. Check that the name matches.');
  const lo=duration(match[1]),hi=duration(match[2]??match[1]);
  if(hi<lo)throw Error('Put the shorter wait first, for example 15–20 min.');
  return [lo,hi];
}
export function ageStatus(checked,now,config){
  if(checked===null)return {state:'estimate'};
  const age=Math.floor((now-checked)/minute);
  if(age<0||age>=config.expiryMinutes)return {state:'expired',age};
  return {state:age>=config.refreshMinutes?'refresh':'recent',age};
}

export function calculate(input,zone){
  const arrivalDate=dayShift(input.date,input.previous?-1:0);
  const start=instant(arrivalDate,input.arrival,zone);
  const departure=instant(input.date,input.flight,zone);
  if(start>departure)throw Error('Arrival is later than departure. Check the previous-day box if arriving the night before.');
  if(departure-start>25*60*minute)throw Error('These times are more than a day apart. Check the dates.');
  const [bag,screen,customs,walk,lead,reserve]=['bag','screen','customs','walk','lead','reserve'].map(k=>duration(input[k]));
  const [low,high]=queueRange(input.wait,input.checkpoint);
  const deadline=departure-lead*minute;
  const bagDone=start+bag*minute;
  const bagDeadline=input.cutoff===''?null:departure-duration(input.cutoff)*minute;
  const bagMargin=bagDeadline===null?null:(bagDeadline-bagDone)/minute;
  const fixed=bag+screen+customs+walk;
  const budget=(deadline-start)/minute-fixed-reserve;
  const gateLow=start+(fixed+low)*minute,gateHigh=start+(fixed+high)*minute;
  const margin=(deadline-gateHigh)/minute;
  const left=margin-reserve;
  const steps=[
    ['Check-in and bags',bag],['Security queue',high],['Personal screening',screen],
    ['Preclearance or other checks',customs],['Walk to the gate',walk]
  ];
  let until=start;
  const route=steps.map(([label,mins])=>{
    until+=mins*minute;
    return {label,mins,until};
  });
  return {start,arrivalDate,departure,deadline,bagDone,bagDeadline,bagMargin,fixed,low,high,
    budget,gateLow,gateHigh,margin,reserve,left,route};
}

export function outcome({margin,left,low,high,bagMargin}){
  if(bagMargin!==null && bagMargin<0)
    return ['late','Bag deadline missed by '+(-bagMargin)+' min'];
  if(margin<0)return ['late',margin+high-low>=0?'The longer wait misses the gate deadline':'Even the short wait misses the gate deadline'];
  if(left<0)return ['tight','Reserve is '+(-left)+' min short at the longer wait'];
  return ['room',left?left+' min beyond your reserve':'Exactly enough for your reserve'];
}
export {maxStep};
