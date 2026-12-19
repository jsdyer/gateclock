const zone="Europe/Amsterdam";
const dateFormat=new Intl.DateTimeFormat("sv-SE",{timeZone:zone,dateStyle:"short"});
const clockFormat=new Intl.DateTimeFormat("en-GB",{
  timeZone:zone,hour:"2-digit",minute:"2-digit",timeZoneName:"shortOffset"
});
const states={
  SCH:"Scheduled",AIR:"Airborne",EXP:"Landing estimate changed",FIR:"In Dutch airspace",
  LND:"Landed",FIB:"First bags expected soon",ARR:"Baggage handling complete",
  DIV:"Diverted",CNX:"Cancelled",TOM:"Expected the following day",DEL:"Delayed",
  WIL:"Wait in lounge",GTO:"Gate open",BRD:"Boarding",GCL:"Gate closing",
  GTD:"Gate closed",DEP:"Departed",GCH:"Gate changed"
};

// Shift calendar days from the local date, including 23- and 25-hour days.
export function amsDays(now){
  const midnight=Date.parse(dateFormat.format(now)+"T00:00:00Z");
  return [-1,0,1,2].map(offset=>new Date(midnight+offset*86400000).toISOString().slice(0,10));
}
export function amsNumber(value){
  const code=value.trim().toUpperCase().replace(/ +/g,"");
  return /^(?=[A-Z0-9]?[A-Z])[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(code)?code:"";
}
export function amsLocal(iso,date){
  const time=Date.parse(iso);
  if(!Number.isFinite(time)||!/(?:Z|[+-]\d\d:\d\d)$/.test(iso))throw new Error("invalid");
  const day=dateFormat.format(time);
  return (day===date?"":day+" ")+clockFormat.format(time);
}
const unpad=code=>code.slice(0,2)+code.slice(2).replace(/^0+(?=\d)/,"");
export function amsView(row,{flight,date}){
  if(!row||typeof row.flight!=="string"||amsNumber(row.flight)!==row.flight||
    unpad(row.flight)!==unpad(flight)||typeof row.arrival!=="boolean"||
    !Array.isArray(row.states)||!Array.isArray(row.route)||!row.route.length||
    !row.route.every(code=>/^[A-Z]{3}$/.test(code))||
    !Number.isFinite(Date.parse(row.scheduled))||dateFormat.format(Date.parse(row.scheduled))!==date)throw new Error("invalid");
  const has=(...codes)=>codes.some(code=>row.states.includes(code));
  const disrupted=has("DIV","CNX");
  const status=row.states.map(code=>Object.hasOwn(states,code)?states[code]:"Status "+code).join(" · ")||"Status unavailable";
  const title=(row.arrival?"Arrival from ":"Departure to ")+row.route.join(" / ");
  const times=[["Scheduled",amsLocal(row.scheduled,date)]];
  const add=(label,time)=>{if(time)times.push([label,amsLocal(time,date)])};
  let note;
  if(disrupted){
    note="Contact the airline before travelling to the airport.";
  }else if(row.arrival){
    if(row.actual)add("Landed",row.actual);
    else if(!has("LND","FIB","ARR"))add("Expected landing",row.expected);
    if(!has("ARR"))add("First bags expected",row.belt);
    note="Allow time after landing for passport control and baggage. Agree on a meeting time with the traveller.";
  }else{
    if(row.gate)times.push(["Gate",row.gate]);
    if(row.actual)add("Left gate",row.actual);
    else if(!has("DEP"))add("Expected departure",row.expected);
    if(!row.actual&&!has("GTD","DEP")){
      if(!has("GCL","BRD"))add("Boarding expected",row.boarding);
      add("Gate closing estimate",row.closes);
    }
    note="Follow the airline’s boarding deadline and airport screens, even when departure is delayed.";
  }
  const updated=row.updated?amsLocal(row.updated):"";
  return {flight:row.flight,title,status,times,note,updated,highlight:disrupted||has("GCH","GCL","GTD")};
}
