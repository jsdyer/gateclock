import {calculate,stamp,localParts,dayShift,offsetText,ageStatus,outcome,maxStep,queueRange} from './ca-model.mjs';

const $=id=>document.getElementById(id);
const say=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
const config=JSON.parse($('config').textContent);
const airports=new Map(config.airports.map(a=>[a.code,a]));
const samples=new Map(config.examples.map(ex=>[ex.code,ex]));
const airport=()=>airports.get($('airport').value);
const minute=60000;
let checked=null, example=true, delay=15;
const grab=()=>Object.fromEntries(Array.from($('form').elements)
  .filter(e=>e.id && e.type!=='submit' && e.type!=='button')
  .map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]));

for(const a of config.airports)$('airport').add(new Option(a.city+' · '+a.code,a.code));
for(const s of config.examples){
  const button=document.createElement('button');
  button.textContent=s.name;
  button.dataset.code=s.code;
  button.addEventListener('click',()=>load(s.code));
  $('examples').append(button);
}
for(const e of document.querySelectorAll('input[type=number]'))e.max=maxStep;

function airportLinks(a){
  $('source').href='https://www.catsa-acsta.gc.ca/en/airport/'+a.board;
  say('source','Open '+a.code+' wait times at CATSA');
  say('code',a.code);
  $('checkpoint').replaceChildren(...a.checkpoints.map(name=>new Option(name,name)));
  say('local','Every time below is local to '+a.city+'. Use your airline’s scheduled departure date.');
  $('bookmark').href='#'+a.code;
  say('bookmark','Copy '+a.code+' sample link');
  $('weather').hidden=!a.icao;
  $('weather').removeAttribute('href');
  if(a.icao){
    $('weather').href='/flightweather/?airport='+a.icao+'#workspace';
    say('weather','See '+a.icao+' reports in Flight Weather →');
  }
  const traffic={
    YHZ:'halifax-airport',YVR:'vancouver-airport',YYZ:'toronto-pearson',YUL:'montreal-trudeau',
    YYC:'calgary-airport',YEG:'edmonton-airport',YOW:'ottawa-airport',YWG:'winnipeg-airport'
  }[a.code];
  $('traffic').href='/terminalpulse/results/'+(traffic?traffic+'-passenger-traffic':'screened-passenger-rankings')+'/';
  say('traffic',traffic?'Explore '+a.code+' traffic in Terminal Pulse →':'Compare screening volumes in Terminal Pulse →');
}
function load(code){
  const a=airports.get(code)||airports.get(config.examples[0].code);
  const ex=samples.get(a.code)||config.examples[0];
  $('airport').value=a.code;
  airportLinks(a);
  for(const id of Object.keys(grab())){
    if(id==='airport')continue;
    if(id==='date')$(id).value=dayShift(localParts(Date.now(),a.zone).date,1);
    else if(id==='previous')$(id).checked=ex.previous;
    else if(id==='checkpoint')$(id).value=ex.code===a.code?ex[id]:a.checkpoints[0];
    else $(id).value=ex[id];
  }
  checked=null;
  example=true;
  delay=15;
  draw();
}
function checkAge(now,a){
  const {state}=ageStatus(checked,now,config);
  const manual=state==='estimate';
  $('clear').hidden=manual;
  $('age').dataset.state=state;
  const local=manual?null:localParts(checked,a.zone);
  const intro=manual?'':'You checked at '+local.time+' on '+local.date+' local time. ';
  const messages={
    estimate:example?'Fictional queue for practice. Replace it with your own estimate.':'Manual estimate. This page does not retrieve a live queue.',
    recent:'CATSA updates every '+config.refreshMinutes+' minutes. Recheck before relying on a reading.',
    refresh:'A newer reading may be available. Check the board again.',
    expired:'The timestamp expired. Recheck the board or keep this number as a hypothetical wait.'
  };
  say('age',intro+messages[state]);
  return state;
}
function sequence(plan,clock){
  $('steps').replaceChildren();
  for(const {label,mins,until} of [{label:'Terminal arrival',mins:null,until:plan.start},...plan.route]){
    const item=document.createElement('li');
    for(const [tag,value] of [['b',clock(until)],['span',label],['small',mins===null?'Start':mins+' min']]){
      const el=document.createElement(tag);
      el.textContent=value;
      item.append(el);
    }
    $('steps').append(item);
  }
}
function draw(){
  const input=grab(),a=airport(),now=Date.now(),p=localParts(now,a.zone);
  const clock=ms=>stamp(ms,a.zone,input.date);
  say('now',p.time);say('zone',offsetText(p.offset));
  say('here',a.city+' · '+p.date);
  say('route',a.code+' / '+input.checkpoint);
  say('mode',example?'Sample times':'Edited plan');
  say('prompt','Find “'+input.checkpoint+'” in the new tab. Enter only the security wait below.');
  const us=/Transborder|United States/.test(input.checkpoint);
  say('customs-note',us?'This is a U.S. checkpoint. Allow separately for preclearance when it applies.':
    'Confirm any customs or transfer steps for your route.');
  for(const b of document.querySelectorAll('[data-code]'))b.setAttribute('aria-pressed',example&&b.dataset.code===a.code);
  for(const b of document.querySelectorAll('[data-delay]'))b.setAttribute('aria-pressed',+b.dataset.delay===delay);
  const age=checkAge(now,a);
  let plan;
  try{
    if(age==='expired')throw Error('Your recorded wait is out of date. Review the checkpoint reading to resume.');
    if(!input.date||!$('date').validity.valid)throw Error('Choose a departure date from 2000 through 2099.');
    if($('cutoff').validity.badInput)throw Error('Check the bag-drop cutoff in minutes.');
    plan=calculate(input,a.zone);
  }catch(e){
    $('error').hidden=false;
    say('error',e.message);
    say('quick','Check your inputs ↓');
    $('estimate').hidden=$('more').hidden=true;
    return;
  }
  $('error').hidden=true;
  $('estimate').hidden=$('more').hidden=false;
  const {gateLow,gateHigh,low,high,margin,deadline,departure,bagMargin,budget,arrivalDate}=plan;
  const [state,message]=outcome(plan);
  $('verdict').dataset.kind=state;
  say('verdict',message);
  say('scheduled',clock(departure));
  say('deadline',clock(deadline));
  say('gate',clock(gateLow)+(low===high?'':' – '+clock(gateHigh)));
  say('quick','Gate '+$('gate').textContent+' · '+$('mode').textContent+' ↓');
  say('gap','At '+high+' min in line, you reach the gate '+(margin===0?'right at':Math.abs(margin)+' min '+(margin<0?'after':'before'))+' the deadline. You set aside '+plan.reserve+' min in reserve.');
  say('limit',budget<0?'Even without a queue, the plan needs '+(-budget)+' more minutes to protect your reserve.':
    'Queue limit with reserve: '+budget+' min.');
  say('bags',bagMargin===null?'No bag cutoff entered. Check any separate check-in and bag deadlines.':
    'Bag drop at '+clock(plan.bagDone)+' · '+(bagMargin===0?'right at the cutoff.':Math.abs(bagMargin)+' min '+(bagMargin<0?'after':'before')+' the '+clock(plan.bagDeadline)+' cutoff.'));
  $('bags').classList.toggle('missed',bagMargin!==null&&bagMargin<=0);
  const warnings=[];
  if(us&&input.customs==='0')warnings.push('No preclearance time included for this U.S. line.');
  if(localParts(plan.start,a.zone).offset!==localParts(departure,a.zone).offset)
    warnings.push('Clocks change during this plan. Durations show elapsed minutes.');
  if(departure<now)warnings.push('This departure is in the past.');
  else if(checked!==null)warnings.push('This snapshot cannot predict the wait when you join the line.');
  if(age==='refresh')warnings.push('Check the CATSA board for a newer reading.');
  $('warning').hidden=!warnings.length;
  say('warning',warnings.join(' '));
  say('summary',arrivalDate+' · '+(plan.fixed+high)+' min from terminal to gate. Times show the end of each step.');
  sequence(plan,clock);
  const gap=margin-delay;
  say('extra','With '+(high+delay)+' min in line, you arrive at '+clock(gateHigh+delay*minute)+'. '+
    (gap<0?'That misses the gate deadline by '+(-gap)+' min.':gap+' min remain before the deadline. '+
    (gap>=plan.reserve?'Your reserve still fits.':'Your reserve is '+(plan.reserve-gap)+' min short.')));
}

$('form').addEventListener('input',e=>{
  const id=e.target.id;
  if(id==='airport')airportLinks(airport());
  if(id==='airport'||id==='checkpoint')$('wait').value='';
  if(['airport','checkpoint','wait'].includes(id))checked=null;
  example=false;
  draw();
});
$('mark').onclick=()=>{
  try{queueRange($('wait').value,$('checkpoint').value);}
  catch(e){$('wait').focus();draw();return;}
  checked=Date.now();example=false;draw();
};
$('clear').onclick=()=>{checked=null;draw();$('wait').focus();};
$('form').onsubmit=e=>{e.preventDefault();draw();$('result').focus();};
for(const b of document.querySelectorAll('[data-delay]'))b.onclick=()=>{delay=+b.dataset.delay;draw();};
$('print').onclick=()=>{draw();if(!$('more').hidden)window.print();};
$('bookmark').onclick=e=>{
  e.preventDefault();
  const anchor=$('bookmark'),url=anchor.href;
  navigator.clipboard?.writeText(url).then(()=>{
    anchor.textContent='Link copied';
    setTimeout(()=>say('bookmark','Copy '+airport().code+' sample link'),2000);
  }).catch(()=>window.prompt('Copy airport example link',url));
  if(!navigator.clipboard)window.prompt('Copy airport example link',url);
};
function linkedCode(){return location.hash.slice(1).toUpperCase();}
window.addEventListener('hashchange',()=>{if(airports.has(linkedCode()))load(linkedCode());});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();});
window.addEventListener('pageshow',draw);
setInterval(()=>{if(!document.hidden)draw();},30000);
load(linkedCode());
$('workspace').hidden=false;
