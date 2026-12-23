'use strict';
// The weights your gym really has. Everything here is optional: until a kind of equipment is set up,
// its targets and buttons keep using the exercise's own step.
// Saved in S.settings.gear = {db:[lb per hand], bar, ez, plates:[lb], machines:{setup key:{name,from,step,top}}}.
const Gear=(()=>{
 const TC=typeof TrainingCoach!=='undefined'?TrainingCoach:require('./training-coach.js');
 const PLATES=[45,35,25,10,5,2.5,1.25];
 const SIZES=[...Array(10)].map((_,i)=>2.5*(i+1)).concat([...Array(20)].map((_,i)=>30+5*i));
 const round=v=>Math.round(v*100)/100;
 const num=v=>typeof v==='number'||(typeof v==='string'&&v.trim())?Number(v):NaN;
 const lb=(v,max=2000)=>{const n=num(v);return Number.isFinite(n)&&n>0&&n<=max?round(n):null};
 const sizes=list=>[...new Set((Array.isArray(list)?list:[]).map(v=>lb(v,300)).filter(Boolean))].sort((a,b)=>a-b);
 // saved data can come from an old backup or a hand-edited file, so nothing in it is trusted
 function clean(raw){
  const g=raw&&typeof raw==='object'?raw:{}, machines={};
  for(const[k,m]of Object.entries(g.machines&&typeof g.machines==='object'?g.machines:{})){
   const step=lb(m?.step,200), from=num(m?.from), top=lb(m?.top);
   if(!step||!Number.isFinite(from)||from<0||from>2000||(top&&top<from))continue;
   machines[k]={name:typeof m.name==='string'?m.name:'',from:round(from),step,top};
  }
  return{db:sizes(g.db),bar:lb(g.bar,100)||45,ez:lb(g.ez,100)||20,plates:PLATES.filter(p=>sizes(g.plates).includes(p)),machines};
 }
 // the fewest plates for one side, or null when it can't be made
 const UNIT=1.25, SIDE=400/UNIT, tables=new Map();
 function table(plates){
  const key=plates.join();if(tables.has(key))return tables.get(key);
  const best=Array(SIDE+1).fill(null);best[0]={n:0};
  for(let i=1;i<=SIDE;i++)for(const p of plates){const from=best[i-p/UNIT];if(from&&(!best[i]||from.n+1<best[i].n))best[i]={n:from.n+1,p}}
  tables.set(key,best);return best;
 }
 function side(weight,plates){
  const t=table(plates);let i=weight/UNIT;if(!Number.isInteger(i)||!t[i])return null;
  const out=[];while(i>0){out.push(t[i].p);i-=t[i].p/UNIT}
  return out.sort((a,b)=>b-a);
 }
 // questions the rest of the app asks about a sorted list of loadable weights
 function over(list){
  if(!list.length)return null;
  const closest=(to,from)=>from.length?from.reduce((a,b)=>Math.abs(b-to)<Math.abs(a-to)?b:a):null;
  return{list,
   has:w=>list.some(v=>Math.abs(v-w)<.001),
   // about `by` heavier or lighter, always a real change, or null when there is nothing that way
   up:(w,by=0)=>closest(w+by,list.filter(v=>v>w+.001)),
   // (an empty machine isn't a training weight, so targets never fall to 0)
   down:(w,by=0)=>closest(w-by,list.filter(v=>v>0&&v<w-.001)),
   // the same weight if the gym has it, otherwise the next one down. Never heavier: null when there is none.
   fit:w=>list.filter(v=>v>0&&v<=w+.001).at(-1)??null,
   close:w=>closest(w,list)};
 }
 const memo=new Map();
 const cached=(key,make)=>{if(!memo.has(key)){if(memo.size>60)memo.clear();memo.set(key,over(make()))}return memo.get(key)};
 const isEZ=name=>/\bez(?:[ -]?bar)?\b/i.test(String(name||''));
 // kinds: 'db' per hand, 'bar', 'ez'
 function rack(kind,raw){
  const g=clean(raw);
  if(kind==='db')return g.db.length?cached('db'+g.db,()=>g.db):null;
  if(!g.plates.length)return null;
  const bar=kind==='ez'?g.ez:g.bar;
  return cached(`bar${bar}|${g.plates}`,()=>table(g.plates).flatMap((v,i)=>v?[round(bar+2*i*UNIT)]:[]));
 }
 // how this exercise's logged weight is loaded, or '' when a gym list can't describe it
 function kind(entry){
  const{equipment:q,basis}=TC.equipment(entry), n=String(entry.name||'');
  if(q==='dumbbell')return basis==='per-hand'?'db':''; // a total could be one dumbbell or two
  if(q==='barbell')return basis!=='total'||/\b(trap|hex|smith|safety|swiss)\b/i.test(n)?'':isEZ(n)?'ez':'bar';
  return(q==='machine'||q==='cable')&&basis!=='bodyweight'?'machine':'';
 }
 function loads(entry,raw){
  const k=kind(entry);if(!k||!raw)return null;
  if(k!=='machine')return rack(k,raw);
  const m=clean(raw).machines[TC.key(entry)];if(!m)return null;
  return cached(`m${m.from}|${m.step}|${m.top}`,()=>{const out=[];for(let i=0,v=m.from;i<=400&&v<=(m.top||2000)+.001;v=round(m.from+ ++i*m.step))out.push(v);return out});
 }
 return{PLATES,SIZES,isEZ,clean,side,rack,kind,loads};
})();
if(typeof module!=='undefined')module.exports=Gear;
