import test from "node:test";
import assert from "node:assert/strict";
import {samples} from "../web/config.mjs";
import {plan,clock,waitDescription,local,daysUTC,flightsFor,gateTarget,blockReason,deadlineMessage,terminalLabel,checkpoint} from "../web/model.mjs";

test("the reserve is separate from the physical journey",()=>{
  const p=plan(samples[0]);
  assert.equal(clock(p.gate),"09:25");
  assert.equal(p.margin,35);
  assert.equal(p.left,20);
  assert.equal(p.maxQueue,45);
  assert.equal(plan({...samples[0],queue:45}).left,0);
  assert.equal(plan({...samples[0],reserve:60}).gate,p.gate);
});
test("negative time is never turned into a positive budget",()=>{
  assert.equal(plan(samples[1]).margin,-5);
  assert.equal(plan({...samples[1],bag:100}).maxQueue,-95);
});
test("midnight is explicit",()=>{
  const p=plan(samples[2]);
  assert.equal(clock(p.gate),"00:10 +1d");
  assert.equal(p.margin,20);
  assert.equal(clock(p.end),"00:30 +1d");
  assert.throws(()=>plan({...samples[2],next:false}),/next day/);
});
test("custom scenario with unused steps",()=>{
  const custom={arrival:"12:00",deadline:"12:00",bag:0,queue:0,screening:0,walk:0,reserve:0};
  assert.equal(plan(custom).maxQueue,0);
  assert.equal(plan({...custom,deadline:"12:10",queue:"8",walk:2}).margin,0);
});
test("empty, negative, fractional and excessive times are rejected",()=>{
  for(const q of ["",null,"-1",1.2,"a","1e3",361])assert.throws(()=>plan({...samples[0],queue:q}));
  for(const t of ["",null,"24:00","04:60","17:59:01"])assert.throws(()=>plan({...samples[0],arrival:t}));
});
test("timezone and day rollover independent of visitor locale",()=>{
  assert.deepEqual(daysUTC(Date.parse("2026-12-31T23:59Z")),["2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03","2027-01-04","2027-01-05"]);
  assert.equal(local("2026-12-31T23:10Z"),"2027-01-01 00:10");
  assert.equal(local("2026-06-30T22:10Z"),"2026-07-01 00:10");
  assert.equal(local("2026-06-30T22:10"),"");
  assert.equal(gateTarget("2026-12-31T23:10Z",25),"2026-12-31 23:45");
  assert.throws(()=>gateTarget("2026-12-31T23:10Z",""));
  assert.throws(()=>gateTarget(null,10));
});
test("queue overflow, stale, future and missing estimates are suppressed",()=>{
  const a={minutes:0,asOf:"2026-12-31T23:10Z",overflow:false}, now=Date.parse(a.asOf);
  assert.equal(waitDescription(a,now),"0 min");
  assert.equal(waitDescription({...a,overflow:true},now),"Queue overflow");
  assert.equal(waitDescription({...a,minutes:null},now),"No estimate");
  assert.equal(waitDescription({...a,minutes:-1},now),"No estimate");
  for(const t of [now+900001,now-60001])assert.equal(waitDescription(a,t),"No recent reading");
});
test("local search handles unlisted flights and removes invalid schedules",()=>{
  const row={flight:"XY 002",departure:"2026-12-31T23:10Z",destination:"Oslo"};
  const rows=[row,{...row,departure:null}];
  for(const q of ["xy002","OsL",""])assert.deepEqual(flightsFor(rows,q),[row]);
  assert.equal(flightsFor(rows,"London").length,0);
});
test("only future open flights can give a gate deadline",()=>{
  const row={departure:"2026-12-19T09:20:00Z",status:"Estimated 10:35"};
  const now=Date.parse(row.departure)-20*60000;
  for(const status of ["Deleted","Cancelled","Canceled","Departed","Gate closed","Airborne","BOARDING CLOSED"]){
    assert.ok(blockReason({...row,status},now));
    assert.equal(deadlineMessage({...row,status},15,now),"");
  }
  assert.ok(blockReason(row,Date.parse(row.departure)));
  assert.ok(blockReason({...row,departure:null},now));
  assert.equal(blockReason(row,now),"");
  assert.match(deadlineMessage(row,15,now),/2026-12-19 10:05/);
  assert.match(deadlineMessage(row,20,now),/has passed/);
  assert.match(deadlineMessage(row,25,now),/has passed/);
  assert.equal(deadlineMessage(row,"",now),"");
});
test("show each terminal and fast track cue only once",()=>{
  assert.equal(terminalLabel("T5"),"Terminal 5");
  assert.equal(terminalLabel("Terminal 4"),"Terminal 4");
  assert.equal(terminalLabel("2"),"Terminal 2");
  assert.equal(checkpoint({name:"Security Terminal 5F FastTrack",terminal:"T5",fastTrack:true}),"Security Terminal 5F FastTrack");
  assert.equal(checkpoint({name:"North",terminal:"T4",fastTrack:true}),"North · Terminal 4 · Fast track");
  assert.equal(checkpoint({name:"T2 west",terminal:"T2"}),"T2 west");
});
