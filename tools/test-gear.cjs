// The weights a gym has, and targets that only use them. Pure logic, no browser.
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../gear.js'),C=require('../training-coach.js');
const now=new Date(2026,10,21,12).getTime();
const db={name:'Flat DB Press',sets:3,min:8,max:12,inc:5},bar={name:'Bench Press',sets:3,min:6,max:10,inc:5};
const leg={name:'Leg Press',equipment:'machine',basis:'stack',variant:'hoist',sets:3,min:8,max:12,inc:10};
const visit=(e,w,reps,rir=2,back=3)=>({id:'v'+back,date:now-back*864e5,entries:[{...e,plannedSetCount:reps.length,sets:reps.map((r,i)=>({w:Array.isArray(w)?w[i]:w,r,rir,done:true}))}]});
const rec=(e,gear,sessions)=>C.recommend({entry:e,sessions,now,loads:G.loads(e,gear)});
const w=t=>t.sets.map(s=>s.w);

test('increases and reductions land on weights the gym has',()=>{
 const gear={db:[10,20,25,30,40,50]};
 assert.deepEqual(w(rec(db,gear,[visit(db,30,[12,12,12])])),[40,40,40]);
 assert.match(rec(db,gear,[visit(db,30,[12,12,12])]).note,/Try 40 lb, a big jump/);
 const away=rec(db,gear,[visit(db,40,[12,12,12],2,40)]);
 assert.deepEqual(w(away),[30,30,30]);assert.match(away.note,/10 lb lighter/);
 assert.deepEqual(w(rec(db,gear,[visit(db,[40,30,30],[12,12,12],2,3),visit(db,[40,30,30],[12,12,12],2,6)])),[50,40,40]);
});
test('the heaviest and lightest weights hold instead of inventing one',()=>{
 const gear={db:[20,25]};
 const top=rec(db,gear,[visit(db,25,[12,12,12])]);assert.equal(top.status,'hold');assert.deepEqual(w(top),[25,25,25]);assert.match(top.note,/heaviest/);
 const low=rec(db,gear,[visit(db,20,[12,12,12],2,40)]);assert.deepEqual(w(low),[20,20,20]);assert.match(low.note,/no lighter step/);
});
test('a past weight the gym lacks becomes the next one down, and says so',()=>{
 const t=rec(db,{db:[20,25,30]},[visit(db,27.5,[9,9,9])]);assert.deepEqual(w(t),[25,25,25]);assert.match(t.note,/no 27.5 lb, so this uses 25 lb/);
});
test('without a list nothing changes, and other equipment is never affected',()=>{
 const s=[visit(db,30,[12,12,12])],plain=C.recommend({entry:db,sessions:s,now});
 assert.deepEqual(rec(db,undefined,s),plain);assert.deepEqual(rec(db,{plates:[45]},s),plain);assert.deepEqual(rec(db,{db:[]},s),plain);
 for(const e of [{name:'Pull-ups'},{name:'Mystery lift'},{name:'Trap Bar Deadlift',equipment:'barbell'},{...leg,basis:'bodyweight'}])assert.equal(G.loads(e,{db:[5],plates:[45]}),null,e.name);
 const assisted={...leg,name:'Assisted Pull-ups'},gear={machines:{[C.key(assisted)]:{from:10,step:10}}};
 assert.equal(rec(assisted,gear,[visit(assisted,55,[8,8,8])]).sets[0].w,55,'assistance is never rounded down, which would be harder');
});
test('barbell weights come from the bar and plates, fewest plates first',()=>{
 const l=G.rack('bar',{plates:[45,25,10,5]});assert.deepEqual(l.list.slice(0,4),[45,55,65,75]);assert.equal(l.has(60),false);
 assert.equal(rec(bar,{plates:[45,25,10,5]},[visit(bar,135,[10,10,10])]).sets[0].w,145);
 assert.deepEqual(G.side(50,[45,25,10,5]),[45,5]);assert.deepEqual(G.side(50,[25,10]),[25,25]);assert.equal(G.side(12,[45,10,5]),null);
 assert.equal(G.rack('ez',{plates:[5],ez:15}).list[0],15);
 assert.equal(G.loads({name:'Goblet Squat',basis:'total',equipment:'dumbbell'},{db:[10,15]}),null,'one dumbbell or two is not guessed');
 for(const name of ['EZ Curl','EZBar Curl','EZ-Bar Curl','ez bar curl'])assert.equal(G.loads({name,equipment:'barbell',basis:'total'},{plates:[5],ez:15}).list[0],15,name);
 assert.deepEqual(G.side(6.25,[5,1.25]),[5,1.25]);
});
test('a machine keeps its own steps, tied to its setup',()=>{
 const gear={machines:{[C.key(leg)]:{name:'Leg Press',from:10,step:15,top:100}}};
 assert.deepEqual(G.loads(leg,gear).list,[10,25,40,55,70,85,100]);assert.equal(G.loads({...leg,variant:'other'},gear),null);
 assert.equal(rec(leg,gear,[visit(leg,55,[12,12,12])]).sets[0].w,70);
});
test('a target is never raised to reach the list',()=>{
 const gear={db:[20,25,30]};
 for(const s of [visit(db,10,[12,12,12],2,40),visit(db,10,[8,8,8])]){s.entries[0].notes='sharp pain';const t=rec(db,gear,[s]);assert.deepEqual(w(t),[10,10,10]);assert.match(t.note,/no 10 lb or lighter/)}
 assert.deepEqual(w(rec(db,gear,[visit(db,10,[12,12,12],2,40)])),[10,10,10]);
 assert.equal(rec({...db,inc:0},gear,[visit(db,20,[12,12,12])]).status,'hold','an exercise with no step still holds');
});
test('mixed weights: each set moves by its own share, and one at the end of the list does not stop the rest',()=>{
 assert.deepEqual(w(rec(db,{db:[10,15,17.5,20,70,75,80]},[visit(db,[80,20,20],[12,12,12],2,40)])),[70,17.5,17.5]);
 const two=[visit(db,[40,25,25],[12,12,12],2,6),visit(db,[40,25,25],[12,12,12],2,3)],t=rec(db,{db:[20,25,30,35,40]},two);
 assert.equal(t.status,'increase');assert.deepEqual(t.sets.map(s=>[s.w,s.r]),[[40,12],[30,8],[30,8]]);assert.match(t.note,/Set 1 stays/);
});
test('a set with nothing lighter is repeated, not pushed up, and manual lifts are never refitted',()=>{
 const m={...db,min:8,max:12},miss=b=>visit(m,[40,10],[7,5],2,b),t=rec({...m,sets:2},{db:[10,20,30,35,40]},[miss(9),miss(6),miss(3)]);
 assert.equal(t.status,'lighter');assert.deepEqual(t.sets.map(s=>[s.w,s.r]),[[35,8],[10,5]]);assert.match(t.note,/Set 2 is already/);
 const manual={...leg,autoLoadProgression:false},gear={machines:{[C.key(manual)]:{from:10,step:10}}},s=visit(manual,55,[8,8,8]);s.entries[0].notes='pain';
 assert.equal(rec(manual,gear,[s]).sets[0].w,55);
});
test('a machine that starts empty never drops to zero',()=>{
 const gear={machines:{[C.key(leg)]:{from:0,step:10}}};
 assert.deepEqual(w(rec(leg,gear,[visit(leg,10,[10,10,10],2,40)])),[10,10,10]);assert.deepEqual(w(rec(leg,gear,[visit(leg,10,[12,12,12])])),[20,20,20]);
});
test('damaged saved data is ignored',()=>{
 assert.deepEqual(G.clean({db:[{toString:1},[5],true],bar:{},machines:{a:{name:{toString:1},from:[1],step:5}}}).machines,{});
 for(const bad of [null,5,'x',[],{db:'1',plates:7,machines:[]},{db:[-5,'a',null,1e9],machines:{a:null,b:{from:5,step:0},c:{from:50,step:5,top:10}}}]){const g=G.clean(bad);assert.deepEqual([g.db,g.plates,g.machines,g.bar],[[],[],{},45])}
 assert.deepEqual(G.clean({db:['20',5,5,'12.5']}).db,[5,12.5,20]);
});
