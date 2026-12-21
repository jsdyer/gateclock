import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculate,queueRange,instant,ageStatus,outcome,localParts,stamp,dayShift,offsetText} from '../web/ca-model.mjs';

const config=JSON.parse(readFileSync(new URL('../web/canada.json',import.meta.url)));
const halifax='America/Halifax', toronto='America/Toronto', vancouver='America/Vancouver';
const date='2026-12-22';
const plan=(changes={},i=0,zone=halifax)=>calculate({...config.examples[i],date,...changes},zone);

test('directory and airport codes describe unique entries and available checkpoints',()=>{
  const ids=new Set();
  for(const a of config.airports){
    assert(!ids.has(a.code));
    ids.add(a.code);
    assert.match(a.code,/^[A-Z]{3}$/);
    if(a.icao)assert.match(a.icao,/^[A-Z]{4}$/);
    assert(a.checkpoints.length);
    assert.equal(localParts(instant(date,'12:30',a.zone),a.zone).time,'12:30');
  }
  for(const ex of config.examples){
    const a=config.airports.find(x=>x.code===ex.code);
    assert(a.checkpoints.includes(ex.checkpoint));
  }
});
test('both ends of the queue survive all steps with reserve separate from physical arrival',()=>{
  const r=plan();
  assert.deepEqual([r.low,r.high,r.fixed,r.left,r.margin,r.budget,r.bagMargin],[15,20,45,5,20,25,25]);
  assert.deepEqual([r.gateLow,r.gateHigh,r.deadline].map(t=>stamp(t,halifax,date)),['09:15','09:20','09:40']);
  assert.equal(r.route.at(-1).until,r.gateHigh);
  assert.equal(outcome(r)[0],'room');
  assert.equal(outcome(plan({wait:'25'}))[1],'Exactly enough for your reserve');
  assert.equal(outcome(plan({wait:'35'}))[0],'tight');
  assert.equal(outcome(plan({wait:'40'}))[0],'tight');
  assert.match(outcome(plan({wait:'40-45'}))[1],/longer wait misses/);
  assert.match(outcome(plan({wait:'46'}))[1],/Even the short/);
  assert.equal(plan({cutoff:''}).bagMargin,null);
  assert.match(outcome(plan({cutoff:'100'}))[1],/Bag deadline missed by 15 min/);
  assert.equal(plan({walk:'60'}).budget,-20);
});
test('transborder preclearance and screening are not counted inside the queue',()=>{
  const r=plan({},1,toronto);
  assert.equal(r.left,-10);
  assert.equal(plan({customs:0},1,toronto).left,25);
});
test('valid typed ranges and one matching CATSA row, never a mismatched checkpoint or missing reading',()=>{
  const cp='T1 - Level 3 Domestic';
  assert.deepEqual(queueRange(cp+'\t0–5\u00a0min',cp),[0,5]);
  assert.deepEqual(queueRange('10 to 15 minutes',cp),[10,15]);
  assert.deepEqual(queueRange('0',cp),[0,0]);
  assert.deepEqual(queueRange('5 à 10 min',cp),[5,10]);
  for(const text of ['PBS 5–10 min','Not available','10-5','5+','-1','0–361 min','0–5 min 10–15 min','','1.5','15-','1e2','<script>0</script>']){
    assert.throws(()=>queueRange(text,cp),text);
  }
  for(const change of [{date:'2026-02-29'},{flight:'25:00'},{lead:-1},{bag:2.5},{cutoff:'-5'},{arrival:'16:00'}])
    assert.throws(()=>plan(change));
});
test('overnight arrival, BC rules and timestamp offsets reflect elapsed time',()=>{
  const r=plan({},2,vancouver);
  assert.equal(r.left,15);
  assert.equal(stamp(r.start,vancouver,date),'23:00 −1d');
  assert.equal(stamp(r.gateHigh,vancouver,date),'23:50 −1d');
  assert.equal(stamp(r.deadline,vancouver,date),'00:25');
  assert.equal(new Date(instant(date,'13:40',vancouver)).toISOString(),'2026-12-22T20:40:00.000Z');
  assert.equal(new Date(instant('2025-12-22','13:40',vancouver)).toISOString(),'2025-12-22T21:40:00.000Z');
  assert.equal(offsetText(localParts(r.departure,'America/St_Johns').offset),'UTC−03:30');
  assert.equal(dayShift('2027-01-01',-1),'2026-12-31');
});
test('skip and fold are rejected and elapsed crossing is accurate',()=>{
  assert.throws(()=>instant('2026-03-08','02:30',toronto),/skipped/);
  assert.throws(()=>instant('2026-11-01','01:30',toronto),/twice/);
  const spring=plan({date:'2026-03-08',arrival:'01:40',flight:'04:00'},0,toronto);
  assert.equal(spring.departure-spring.start,80*60000);
  assert.equal(spring.left,-20);
});
test('a stamped wait changes state on refresh and expiration edges',()=>{
  const c=1000000;
  assert.equal(ageStatus(null,c,config).state,'estimate');
  for(const [age,state] of [[-1,'expired'],[0,'recent'],[2,'refresh'],[15,'expired']])
    assert.equal(ageStatus(c,c+age*60000,config).state,state);
});
