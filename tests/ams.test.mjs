import test from "node:test";
import assert from "node:assert/strict";
import {amsDays,amsNumber,amsLocal,amsView} from "../web/ams.mjs";

test("Amsterdam dates follow local midnight across clock changes",()=>{
  assert.deepEqual(amsDays(Date.parse("2026-03-28T23:20Z")),["2026-03-28","2026-03-29","2026-03-30","2026-03-31"]);
  assert.deepEqual(amsDays(Date.parse("2026-10-25T22:55Z")),["2026-10-24","2026-10-25","2026-10-26","2026-10-27"]);
  assert.equal(amsLocal("2026-10-25T00:30Z","2026-10-25"),"02:30 GMT+2");
  assert.equal(amsLocal("2026-10-25T01:30Z","2026-10-25"),"02:30 GMT+1");
  assert.throws(()=>amsLocal("2026-10-25T02:30"),/invalid/);
});
test("Normalize ticket numbers and reject non-flight queries",()=>{
  for(const [raw,number] of [[" kl 1001 ","KL1001"],["U2 123","U2123"],["6E 48","6E48"],["DL 1A","DL1A"]])
    assert.equal(amsNumber(raw),number);
  for(const bad of ["","KLM","*","12345","KL a1","DL 99999","BA2&x","ship"])assert.equal(amsNumber(bad),"");
});
const query={date:"2026-12-31",flight:"XX1"};
const row={flight:"XX001",scheduled:"2026-12-31T22:20Z",arrival:false,states:["GCH","DEL"],
  route:["FRA"],gate:"B3",closes:"2026-12-31T22:58Z",expected:"2026-12-31T23:12Z"};
test("Show local rollover and avoid stale instructions for cancelled or ended trips",()=>{
  const card=amsView(row,query);
  assert.equal(card.highlight,true);
  assert.match(card.status,/Gate changed/);
  assert.deepEqual(card.times,[["Scheduled","23:20 GMT+1"],["Gate","B3"],["Expected departure","2027-01-01 00:12 GMT+1"],["Gate closing estimate","23:58 GMT+1"]]);
  for(const state of ["DIV","CNX"])
    assert.deepEqual(amsView({...row,states:[state]},query).times,[card.times[0]]);
  for(const state of ["DEP","GTD","BRD","GCL"])
    assert.doesNotMatch(JSON.stringify(amsView({...row,states:[state],boarding:"2026-12-31T21:55Z"},query)),/Boarding expected/);
});
test("Arrival, bag estimates and actual landing times stay distinct",()=>{
  const arriving={...row,arrival:true,states:["LND"],actual:"2026-12-31T22:20Z",belt:"2026-12-31T22:45Z"};
  const view=amsView(arriving,query);
  assert.deepEqual(view.times.map(([name])=>name),["Scheduled","Landed","First bags expected"]);
  assert.equal(amsView({...arriving,states:["ARR"]},query).times.length,2);
  assert.equal(amsView({...arriving,states:["DIV"]},query).times.length,1);
  for(const invalid of [{flight:"XX002"},{scheduled:"invalid"},{scheduled:"2027-01-01T01:00Z"},{route:[]},{states:null}])
    assert.throws(()=>amsView({...arriving,...invalid},query),/invalid/);
});
