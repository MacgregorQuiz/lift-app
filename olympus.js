'use strict';
// The game layer: glory, levels, weekly labours and the statue gallery.
// Everything is worked out from logged training, food and sleep, so past history counts, and fixing or
// deleting an entry corrects it. This device alone remembers which statues were unveiled, past goals,
// and the dates of good nights that have aged out of the Health archive.
const Olympus=(()=>{
 const SEEN='lift.olympus', DAY=20; // sets that earn glory in one day
 const GLORY={workout:100,set:5,record:50,train:150,fuel:75,rest:75};
 const RANKS=[[27,'Olympian'],[22,'Titan'],[18,'Demigod'],[14,'Hero'],[11,'Argonaut'],[8,'Champion'],[5,'Hoplite'],[3,'Athlete'],[1,'Mortal']];
 const rank=l=>RANKS.find(r=>l>=r[0])[1];
 const floor=l=>150*l*(l-1); // total glory needed to reach level l
 const levelOf=g=>Math.floor((1+Math.sqrt(1+4*g/150))/2+1e-9);
 const ROMAN=[[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
 const roman=n=>{if(n>89)return String(n);let s='';for(const[v,r]of ROMAN)while(n>=v){s+=r;n-=v}return s};
 // count: which total it reads · at: [unveiled, gilded]
 const GODS=[
  {id:'hermes',name:'Hermes',of:'Messenger, god of athletes',count:'workouts',at:[1,50],deed:n=>n===1?'Finish your first workout':`Train on ${n} days`,lore:'Swift on winged sandals, he watched over every Greek gymnasium. His statue stood where athletes trained.'},
  {id:'nike',name:'Nike',of:'Victory',count:'records',at:[1,150],deed:n=>n===1?'Set your first personal record':`Set ${n} personal records`,lore:'She flew down to crown the winner. At Olympia her marble statue was carved in mid-flight, just about to land.'},
  {id:'demeter',name:'Demeter',of:'Harvest and nourishment',count:'fuel',at:[10,100],deed:n=>`Reach your protein goal on ${n} days`,lore:'Nothing grew without her. Muscle is no different: it is fed before it is built.'},
  {id:'asclepius',name:'Asclepius',of:'Healing',count:'rest',at:[10,100],deed:n=>`Reach your sleep goal on ${n} nights`,lore:'The sick slept in his temples and woke restored. He knew where recovery happens.'},
  {id:'ares',name:'Ares',of:'War and courage',count:'sets',at:[150,2000],deed:n=>`Complete ${fmtN(n)} sets`,lore:'He never sent others to do his fighting. Every set is a small battle you turned up for.'},
  {id:'athena',name:'Athena',of:'Wisdom and discipline',count:'weeks',at:[4,26],deed:n=>`Complete the training labour in ${n} weeks`,lore:'She beat Ares in battle by planning better. Consistency is strategy.'},
  {id:'artemis',name:'Artemis',of:'The hunt',count:'lifts',at:[8,20],deed:n=>`Set records on ${n} different lifts`,lore:'She never missed, because she chose her target first. Hunt them down one lift at a time.'},
  {id:'apollo',name:'Apollo',of:'Light and harmony',count:'workouts',at:[25,150],deed:n=>`Train on ${n} days`,lore:'At Delphi his temple carried two warnings: know yourself, and nothing in excess.'},
  {id:'hephaestus',name:'Hephaestus',of:'Fire and the forge',count:'months',at:[2,12],deed:n=>`Train on 8 or more days a month, for ${n} months`,lore:'Lame from birth, he became the finest maker among the gods. Iron answers to patience.'},
  {id:'poseidon',name:'Poseidon',of:'The sea',count:'back',at:[120,1000],deed:n=>`Complete ${fmtN(n)} back sets`,lore:'With one pull of his trident he raised islands from the sea floor.'},
  {id:'heracles',name:'Heracles',of:'Strength',count:'labours',at:[12,100],deed:n=>`Complete ${n} weekly labours`,lore:'Twelve labours made a mortal into a god. He wears the lion he could not cut, only outlast.'},
  {id:'zeus',name:'Zeus',of:'King of the gods',count:'level',at:[12,25],deed:n=>`Reach level ${n}`,lore:'He sits highest because he climbed there. The last pedestal in the hall is his.'}
 ];
 const src=g=>`statues/${g.id}.webp`;
 // Short lines in our own plain translations: the words, the source, and something worth knowing about them.
 const QUOTES=[
  ['If you add a little to a little, and do it often, soon it will be great.','Hesiod, Works and Days 361','A farmer-poet from around 700 BC, writing about filling a barn. It is also how weight goes on the bar: 5 lb at a time.'],
  ['In front of excellence the gods have put sweat.','Hesiod, Works and Days 289','He goes on to say the path is long and steep at first, then becomes easier once you reach the top.'],
  ['Milo, who had carried the calf, carried the bull.','Quintilian, Institutes of Oratory 1.9','Milo of Croton was the great wrestler of the 500s BC. The story of him lifting a growing calf every day is the oldest picture of progressive overload.'],
  ['Bear up, my heart. You have endured worse than this.','Homer, Odyssey 20.18','Odysseus says this to himself, home in disguise and holding back his anger. Talking yourself through a hard moment is an old skill.'],
  ['No greater glory comes to anyone alive than what they win with their own hands and feet.','Homer, Odyssey 8.147','A young prince says this to invite the exhausted Odysseus to join the games. He then throws the discus further than anyone.'],
  ['Always be the best, and rise above the rest.','Homer, Iliad 6.208','A father’s advice to his son leaving for Troy. It sums up what Homer’s heroes expected of themselves.'],
  ['No great thing is created suddenly, any more than a bunch of grapes or a fig.','Epictetus, Discourses 1.15','Epictetus was born enslaved and became a leading Stoic teacher. If you want a fig, he says, give it time to blossom, fruit and ripen.'],
  ['Every habit and skill grows by its own actions: walking by walking, running by running.','Epictetus, Discourses 2.18','Coaches now call this specificity: your body adapts to exactly what you practise.'],
  ['How long will you wait before you ask the best of yourself?','Epictetus, Handbook 51','The Handbook was a pocket summary made by his student Arrian. Soldiers and statesmen have carried it ever since.'],
  ['We become builders by building, and lyre players by playing the lyre.','Aristotle, Nicomachean Ethics 2.1','His point is that character works the same way. You become disciplined by doing disciplined things.'],
  ['What stands in the way becomes the way.','Marcus Aurelius, Meditations 5.20','A Roman emperor’s private notebook, written partly on campaign. An obstacle, he argues, is material to work with.'],
  ['When you struggle to get up at dawn, remember: I am rising to do human work.','Marcus Aurelius, Meditations 5.1','Even the most powerful man in the world argued with himself about staying under the blankets.'],
  ['Because a thing seems hard for you, do not think it impossible for anyone.','Marcus Aurelius, Meditations 6.19','The second half matters more: if it is possible for a human being, consider it within your reach too.'],
  ['It is not because things are hard that we do not dare. They are hard because we do not dare.','Seneca, Letters 104.26','Seneca was a playwright, a Stoic and adviser to Nero. He wrote these letters late in life to a friend named Lucilius.'],
  ['Without an opponent, courage wastes away.','Seneca, On Providence 2.4','He compares hardship to a wrestler’s training partner. Resistance is what keeps strength alive.'],
  ['There are short, simple exercises that tire the body quickly and save time.','Seneca, Letters 15.4','He suggests running, jumping and swinging weights, then getting back to your day. Short workouts are not a modern idea.'],
  ['Eating alone will not keep a person well. They must also exercise.','Hippocratic writings, Regimen 1.2','Written around 400 BC. The author says food and exercise work in opposite ways and together make health.'],
  ['Exercise and moderation can keep some of our early strength, even in old age.','Cicero, On Old Age 34','Cicero wrote this at 62. Modern research agrees: strength training works at every age.'],
  ['Dripping water hollows out the stone.','Ovid, Letters from Pontus 4.10','Ovid wrote this in exile on the Black Sea. Small force, repeated, beats large force used once.'],
  ['Begun is half done. Dare to be wise. Begin.','Horace, Epistles 1.2','“Dare to be wise” is sapere aude in Latin. Kant later made it the motto of the Enlightenment.'],
  ['Relentless work conquered everything.','Virgil, Georgics 1.145','From a poem about farming. A version of it, Labor omnia vincit, is the state motto of Oklahoma.'],
  ['Endure, and save yourselves for better days.','Virgil, Aeneid 1.207','Aeneas says this to his shipwrecked crew while hiding his own fear. Holding back today can be the strong choice.'],
  ['Learn who you are, and become it.','Pindar, Pythian Odes 2.72','Pindar wrote victory songs for champions of the Greek games. Winners and their families paid him to make the moment last.'],
  ['Character is destiny.','Heraclitus, fragment 119','Three words in Greek. What happens to you follows from what you do repeatedly.'],
  ['Happiness depends on freedom, and freedom depends on courage.','Pericles, in Thucydides 2.43','From his speech for the Athenian dead in 431 BC, one of the most quoted speeches ever given.'],
  ['Neither snow, nor rain, nor heat, nor night stops them from finishing their course.','Herodotus, Histories 8.98','He was describing Persia’s mounted couriers. The line is carved on New York’s old main post office.'],
  ['It is a shame to grow old through neglect, before seeing how strong and beautiful your body could become.','Socrates, in Xenophon, Memorabilia 3.12','Socrates says this to an out-of-shape young friend. Being unfit, he adds, clouds your thinking too.'],
  ['Pray for a sound mind in a sound body.','Juvenal, Satires 10.356','Juvenal was mocking people who pray for wealth and fame. This, he says, is what is actually worth asking for.'],
  ['You were not made to live like brutes, but to follow virtue and knowledge.','Dante, Inferno 26.119','Ulysses rallies his old crew for one last voyage. Dante finished the poem around 1320, at the dawn of the Renaissance.'],
  ['No one comes to fame lying on feathers or under the covers.','Dante, Inferno 24.47','Virgil says this when Dante stops, out of breath, halfway up a climb. Dante gets up and keeps going.'],
  ['Iron rusts from disuse. In the same way, inaction saps the vigour of the mind.','Leonardo da Vinci, Notebooks','Leonardo filled thousands of notebook pages, many in mirror writing, moving between art, anatomy and machines.']
 ];
 const FOR={record:['They can, because they believe they can.','Virgil, Aeneid 5.231','Said of a rowing crew closing on the leader in a boat race. Early success feeds belief, and belief feeds effort.'],
  rest:['Nothing in excess.','Delphi, carved at Apollo’s temple','It stood beside “Know yourself”. The Greeks thought knowing when to stop was part of strength.'],
  unveil:['Fortune favours the bold.','Virgil, Aeneid 10.284','A war cry from Turnus, who goes on to lose. Virgil’s readers would have noticed: boldness still needs judgement.']};
 const quote=(k,day=ymd())=>FOR[k]||QUOTES[Math.round(ymdToT(day)/864e5)%QUOTES.length];
 // Opening the story behind a quote counts once towards wisdom.
 const stories=()=>{const r=load().read;return Array.isArray(r)?[...new Set(r)].filter(x=>ALL.some(q=>q[1]===x)):[]};
 const learn=q=>{const r=stories();if(!r.includes(q[1]))keep({...load(),read:[...r,q[1]]})};
 const quoteHTML=(q,more)=>`<blockquote class="quote"><p>${q[0]}</p><cite>${q[1]}</cite></blockquote>${more?`<p class="lore">${q[2]}</p>`:''}`;
 // ---- between sets: one line in the rest timer, and the story behind it on tap ----
 // The order steps through every quote before any repeats. The place is kept on this device.
 const ALL=[...QUOTES,...Object.values(FOR)], STEP=13;
 const restQuote=()=>ALL[(load().rest||0)*STEP%ALL.length];
 const nextRest=()=>{const v=load();keep({...v,rest:((v.rest||0)+1)%ALL.length});paintRest()};
 function paintRest(){const b=$('#timerQuote'),q=restQuote();b.hidden=false;b.onclick=restSheet;b.innerHTML=`<span><b>${q[1].split(',')[0]}</b> ${q[0]}</span>`;b.setAttribute('aria-label',`${q[0]} ${q[1]}. Read more`)}
 function restSheet(){
  const q=restQuote();learn(q);
  openSheet(`<div class="k" style="text-align:center;margin-bottom:12px">Between sets</div>${quoteHTML(q,true)}<button class="big" id="rqBack"></button><button class="gm-undo" id="rqMore">Another quote</button>`);
  const back=$('#rqBack'), left=()=>{if(!back.isConnected||!back.id)return clearInterval(clock);const t=$('#timer');back.textContent=t.classList.contains('hidden')||t.classList.contains('done')?'Rest is over. Back to it':'Back · '+$('#timerTxt').textContent+' left'}, clock=setInterval(left,250);
  left();back.onclick=closeSheet;$('#rqMore').onclick=()=>{clearInterval(clock);nextRest();restSheet()};
 }

 // ---- what has been earned ----
 const weekOf=d=>ymd(weekStart(ymdToT(d)));
 const add=(m,k,n=1)=>m.set(k,(m.get(k)||0)+n);
 const load=()=>{try{const v=JSON.parse(localStorage.getItem(SEEN));return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch(e){return{}}};
 const keep=v=>{try{localStorage.setItem(SEEN,JSON.stringify(v))}catch(e){}};
 // Each day is judged by the goals that applied then, so aiming higher later never takes anything back.
 function goalsOn(){
  const g=S.goals, today={d:ymd(),lifts:g.lifts,protein:g.protein,sleep:g.sleep}, v=load(), list=Array.isArray(v.goals)?v.goals:[], last=list.at(-1);
  if(!last||['lifts','protein','sleep'].some(k=>last[k]!==today[k])){if(last?.d===today.d&&list.length>1)list.pop();list.push(today);keep({...v,goals:list})}
  return d=>list.findLast(x=>x.d<=d)||list[0];
 }
 // Health keeps a year of nights. Good nights older than that stay counted from this device's own list of dates.
 function goodNights(goal,t){
  const v=load(), old=Array.isArray(v.nights)?v.nights:[], days=(H.days||[]).map(x=>x?.date).filter(Boolean), first=days.length?days.reduce((a,b)=>a<b?a:b):'';
  const now=[...new Set([...days,...Object.keys(S.manual||{})])].filter(d=>{if(d>t)return false;const h=sleepRec(d).hours;return h!==null&&h>=goal(d).sleep-.25});
  const all=[...new Set([...now,...old.filter(d=>d<first)])].sort();
  if(all.join()!==old.join())keep({...v,nights:all});
  return all;
 }
 function compute(){
  const c={workouts:0,records:0,fuel:0,rest:0,sets:0,weeks:0,months:0,back:0,labours:0,level:1}, best=new Map(), helped=new Set(), lifts=new Set(), perDay=new Map(), train=new Map(), fuel=new Map(), rest=new Map(), months=new Map(), now=Date.now(), t=ymd(), goal=goalsOn();
  let glory=0;
  for(const s of (S.sessions||[]).filter(s=>s&&Number.isFinite(+s.date)&&s.date<=now).sort((a,b)=>a.date-b.date)){
   const d=ymd(s.date), top=new Map(), had=perDay.get(d);let n=0,rec=0;
   for(const e of s.entries||[]){
    if(!e||!e.name)continue;
    const done=(e.sets||[]).filter(x=>x&&x.done!==false&&+x.r>0);if(!done.length)continue;
    // Sets past the daily limit count for nothing here, so there is never a reason to pile them on.
    const room=Math.max(0,DAY-(had||0)-n);if(e.muscle==='Back')c.back+=Math.min(room,done.length);
    n+=done.length;
    // the same rule as the records list: matching setup, comparable load, and a first visit is only a baseline
    const k=TrainingCoach.key(e), notes=String(e.notes||e.note||'');
    if(TrainingCoach.suggestion(notes,e))continue;
    if(ExerciseGuidance.isAssistance({...e,notes}))helped.add(k);
    if(helped.has(k)||!TrainingCoach.comparableLoad({...e,notes}))continue;
    const v=Math.max(...done.map(x=>+x.w>0?e1rm(+x.w,+x.r):0));
    if(v>(top.get(k)?.v||0))top.set(k,{v,name:norm(String(e.name))});
   }
   if(!n)continue;
   for(const[k,{v,name}]of top){const b=best.get(k)||0;if(b>0&&v>b+1e-9){rec++;lifts.add(name)}if(v>b)best.set(k,v)}
   const counted=Math.min(n,Math.max(0,DAY-(had||0)));
   c.sets+=counted;c.records+=rec;
   if(had===undefined){c.workouts++;add(train,weekOf(d));add(months,d.slice(0,7))}
   glory+=(had===undefined?GLORY.workout:0)+counted*GLORY.set+Math.min(3,rec)*GLORY.record;
   perDay.set(d,(had||0)+n);
  }
  for(const[d,list]of Object.entries(S.food||{}))if(d<=t&&Array.isArray(list)&&list.length&&list.reduce((a,x)=>a+(+x?.p||0),0)>=goal(d).protein){c.fuel++;add(fuel,weekOf(d))}
  for(const d of goodNights(goal,t)){c.rest++;add(rest,weekOf(d))}
  c.months=[...months.values()].filter(n=>n>=8).length;
  // Three training days is the weekly bar, or fewer when that week's goal was lower.
  const W=weekOf(t), need=w=>Math.max(1,Math.min(3,goal(addDays(w,6)).lifts||3)), bar=need(W);
  const labours=[{k:'train',map:train,need:bar,name:`Train on ${bar} day${bar===1?'':'s'}`},{k:'fuel',map:fuel,need:5,name:'Reach your protein goal on 5 days'},{k:'rest',map:rest,need:5,name:'Reach your sleep goal on 5 nights'}];
  for(const l of labours){const done=[...l.map].filter(([w,n])=>n>=(l.k==='train'?need(w):l.need)).length;c.labours+=done;glory+=done*GLORY[l.k];if(l.k==='train')c.weeks=done;l.have=l.map.get(W)||0;delete l.map}
  c.lifts=lifts.size;c.level=levelOf(glory);
  const gods=GODS.map(g=>{const have=c[g.count],tier=have>=g.at[1]?2:have>=g.at[0]?1:0;return{...g,have,tier}});
  return{glory,level:c.level,rank:rank(c.level),from:floor(c.level),to:floor(c.level+1),c,labours,gods};
 }
 const state=()=>memo('olympus'+ymd(),compute);
 const seen=()=>load().seen||{};
 const mark=gods=>{const v=seen();for(const g of gods)v[g.id]=Math.max(v[g.id]||0,g.tier);keep({...load(),seen:v})};
 const waiting=()=>{const v=seen();return state().gods.filter(g=>g.tier>(v[g.id]||0))};
 // closest statue still to earn, then closest to gild
 const next=st=>{const f=(g,i)=>Math.min(1,g.have/g.at[i]);return st.gods.filter(g=>!g.tier).sort((a,b)=>f(b,0)-f(a,0))[0]||st.gods.filter(g=>g.tier===1).sort((a,b)=>f(b,1)-f(a,1))[0]||null};
 const left=g=>{const goal=g.at[Math.min(1,g.tier)];return `${fmtN(Math.min(g.have,goal))} / ${fmtN(goal)}`};

 // ---- pieces ----
 const bar=(v,label)=>`<div class="bar" role="img" aria-label="${label}"><i style="width:${Math.max(2,Math.min(100,v*100))}%"></i></div>`;
 const pic=(g,cls='')=>`<img class="god ${['raw','','gilt'][g.tier]} ${cls}" src="${src(g)}" width="420" height="525" alt="" decoding="async">`;
 const levelBar=st=>bar((st.glory-st.from)/(st.to-st.from),`${fmtN(st.glory-st.from)} of ${fmtN(st.to-st.from)} glory to level ${st.level+1}`);
 const medal=st=>`<span class="medal" aria-hidden="true">${roman(st.level)}</span>`;
 function card(){
  const st=state(),w=waiting(),n=next(st),show=w[0]||n,me=!w.length&&typeof Ascent!=='undefined'&&Ascent.pic();
  return `<div class="card olym"><button class="olym-go" id="olGo" aria-label="Open ${w.length?'the gallery':'your character'}, level ${st.level}, ${st.rank}">
   ${me?`<span class="niche"><img class="god me" src="${esc(me)}" alt=""></span>`:show?`<span class="niche">${pic(w.length?{...show,tier:0}:show)}</span>`:''}
   <span class="olym-t"><span class="k">Level ${st.level}</span><b class="olym-r">${st.rank}</b>${levelBar(st)}
   <small>${fmtN(st.to-st.glory)} glory to level ${st.level+1}</small>
   ${w.length?`<strong>${w.length===1?'A statue is':w.length+' statues are'} ready to unveil</strong>`:n?`<small>Next: ${n.tier?'gild ':''}${n.name} · ${left(n)}</small>`:'<small>Every statue is gilded</small>'}</span><span class="olym-c" aria-hidden="true">›</span></button>
   <button class="quote-go" id="olQuote" aria-label="Read the story behind this quote">${quoteHTML(quote())}</button></div>`;
 }
 function bindCard(){const b=$('#olGo');if(b)b.onclick=()=>go(waiting().length||typeof Ascent==='undefined'?'olympus':'ascent');
  if($('#olQuote'))$('#olQuote').onclick=()=>{const q=quote();learn(q);openSheet(`<div class="k" style="text-align:center;margin-bottom:12px">Quote of the day</div>${quoteHTML(q,true)}<button class="big" id="qOk">Done</button>`);$('#qOk').onclick=closeSheet}}
 function gallery(){
  const st=state(),w=waiting(),v=seen(),c=st.c,won=st.gods.filter(g=>g.tier).length;
  $('#title').textContent='Olympus';$('#sub').textContent=`${won} of ${GODS.length} statues earned`;
  $('#view').innerHTML=(typeof Ascent==='undefined'?'':segNav([['ascent','Character'],['olympus','Gallery']],'olympus'))+`<div class="card olym-hero" data-day="${ymd()}">${medal(st)}<div class="k">Level ${st.level}</div><div class="hero">${st.rank}</div>
    ${levelBar(st)}<div class="row sp mu sm" style="margin-top:8px"><span>${fmtN(st.glory)} glory</span><span>${fmtN(st.to-st.glory)} to level ${st.level+1}</span></div>
    ${w.length?`<button class="big" id="olUn" style="margin-top:16px">Unveil ${w.length===1?w[0].name:w.length+' statues'}</button>`:''}</div>
   <h2>This week’s labours</h2><div class="card labours">${st.labours.map(l=>{const ok=l.have>=l.need;return`<div class="labour ${ok?'ok':''}"><span class="lab-d" aria-hidden="true">${ok?'✓':''}</span><span><b>${l.name}</b><small>${Math.min(l.have,l.need)} of ${l.need}${ok?' · done':''}</small></span><em>+${GLORY[l.k]}</em></div>`}).join('')}</div>
   <h2>The gallery</h2><div class="hall">${st.gods.map((g,i)=>{const hid=g.tier>(v[g.id]||0),goal=g.at[Math.min(1,g.tier)],shown=hid?{...g,tier:v[g.id]||0}:g;
    return`<button data-god="${i}" class="${hid?'ready':''} t${shown.tier}" aria-label="${g.name}. ${hid?'Ready to unveil':g.tier===2?'Gilded':g.deed(goal)+', '+left(g)}"><span class="niche">${pic(shown)}</span><b>${g.name}</b><small>${hid?'Unveil':g.tier===2?'Gilded':left(g)}</small></button>`}).join('')}</div>
   <div class="card">${quoteHTML(quote(),true)}</div>
   <details class="card"><summary class="k">How glory works</summary><p class="mu sm">Each training day earns ${GLORY.workout}, plus ${GLORY.set} for every completed set up to ${DAY} a day. A personal record earns ${GLORY.record}, for up to three per workout. Weekly labours earn ${GLORY.train} for training and ${GLORY.fuel} each for protein and sleep.</p>
   <p class="mu sm">Sets past ${DAY} a day count for nothing here, statues included, and rest days cost nothing. Each day is judged by the goals you had then. It all comes from your log, so earlier training already counts and corrections are reflected here.</p>
   <p class="mu sm">So far: ${fmtN(c.workouts)} training days, ${fmtN(c.sets)} sets, ${fmtN(c.records)} records.</p></details>`;
  if($('#olUn'))$('#olUn').onclick=()=>unveil(waiting().map(g=>g.id));
  document.querySelectorAll('[data-god]').forEach(b=>b.onclick=()=>{const g=state().gods[b.dataset.god];waiting().some(x=>x.id===g.id)?unveil([g.id]):look(g)});
 }
 function look(g){
  const i=Math.min(1,g.tier),goal=g.at[i];
  openSheet(`<div class="shrine"><span class="niche big-n">${pic(g)}</span></div><div class="k" style="text-align:center">${g.of}</div><h1 style="text-align:center">${g.name}</h1>
   <p class="lore">${g.lore}</p>
   <div class="day-focus"><div class="k">${g.tier===2?'Gilded':g.tier?'To gild this statue':'To earn this statue'}</div><strong>${g.deed(goal)}</strong><small>${left(g)}</small>${bar(g.have/goal,left(g))}</div>
   <button class="big" id="godOk">Done</button>`);
  $('#godOk').onclick=closeSheet;
 }
 // One statue at a time: a shape in the dark, then light. Data can change in between, so each step
 // looks again at what is still earned and waiting.
 function unveil(ids){
  const ready=waiting().filter(g=>ids.includes(g.id));
  if(!ready.length)return go('olympus');
  const g=ready[0],rest=ready.slice(1).map(x=>x.id),gilt=g.tier===2,q=quote(gilt?'record':'unveil');mark([g]);
  const sh=openSheet(`<div class="sky" aria-hidden="true"><div class="rays"></div></div><div class="shrine"><span class="niche big-n">${pic(g,'reveal')}</span></div>
   <div class="rise"><div class="k">${gilt?'Gilded':'Statue earned'}</div><h1>${g.name}</h1><div class="olym-of">${g.of}</div><p class="lore">${g.deed(g.at[g.tier-1])}.</p>${quoteHTML(q)}
   <button class="big" id="unNext">${rest.length?'Next statue':'To the gallery'}</button>${rest.length?`<button class="gm-undo" id="unAll">Unveil the other ${rest.length===1?'one':rest.length} at once</button>`:''}</div>`);
  sh.classList.add('unveil');setTimeout(()=>{if(sh.isConnected&&sh.id)Motion.celebrate()},900);
  const done=()=>go('olympus');
  $('#unNext').onclick=()=>rest.length?unveil(rest):done();
  if($('#unAll'))$('#unAll').onclick=()=>{mark(waiting().filter(x=>rest.includes(x.id)));done()};
  // the page underneath is redrawn, so closing must return focus to the new copy of the button
  if(view==='olympus'||view==='today'){render();Motion.returnTo($(`[data-god="${GODS.findIndex(x=>x.id===g.id)}"]`)||$('#olGo'))}
 }
 // ---- after a workout ----
 const before=()=>({...state(),you:typeof Ascent==='undefined'?null:Ascent.state()});
 function earned(before){
  const st=state(),had=x=>before.gods.find(y=>y.id===x.id).tier,won=waiting().filter(g=>g.tier>had(g));
  return{gain:Math.max(0,st.glory-before.glory),up:st.level>before.level,st,won,record:st.c.records>before.c.records,grew:before.you?Ascent.grown(before.you):[]};
 }
 const earnedHTML=x=>`<div class="earned"><div class="row sp"><span class="earned-g">+${fmtN(x.gain)} <small>glory</small></span><span class="${x.up?'badge':'mu sm'}">${x.up?'Level up · ':''}Level ${x.st.level}, ${x.st.rank}</span></div>${levelBar(x.st)}
  ${x.grew.length?`<ul class="grew">${x.grew.map(g=>`<li>${g}</li>`).join('')}</ul>`:''}${typeof Ascent==='undefined'?'':'<button id="sYou" style="width:100%;margin-top:12px">See your character</button>'}
  ${x.won.length?`<button class="big" id="sUn">Unveil ${x.won.length===1?x.won[0].name:x.won.length+' statues'}</button>`:''}</div>`;
 const bindEarned=x=>{if($('#sYou'))$('#sYou').onclick=()=>{Ascent.greet();go('ascent')};if($('#sUn'))$('#sUn').onclick=()=>unveil(x.won.map(g=>g.id))};
 return{state,before,load,keep,stories,levelBar,card,bindCard,gallery,unveil,waiting,earned,earnedHTML,bindEarned,quote,quoteHTML,nextRest,paintRest,restQuote,levelOf,floor,roman,GODS,QUOTES};
})();
