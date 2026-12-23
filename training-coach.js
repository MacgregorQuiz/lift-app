'use strict';
// Explainable training guidance computed on-device. No network or model calls.
const TrainingCoach = (() => {
  const isAssistance = (typeof ExerciseGuidance !== 'undefined' ? ExerciseGuidance : require('./exercise-guidance.js')).isAssistance;
  const equipmentOptions = [
    ['unknown', 'Not specified'], ['dumbbell', 'Dumbbells'], ['barbell', 'Barbell'],
    ['machine', 'Machine'], ['cable', 'Cable'], ['bodyweight', 'Bodyweight']
  ];
  const bases = ['unknown', 'per-hand', 'total', 'stack', 'bodyweight'];
  const defaultBasis = {unknown:'unknown', dumbbell:'per-hand', barbell:'total', machine:'stack', cable:'stack', bodyweight:'bodyweight'};
  const normalize = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const number = value => value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value)) ? Number(value) : null;
  const round = value => Math.round(value * 100) / 100;
  const clone = value => JSON.parse(JSON.stringify(value));
  const dateKey = value => {
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };
  const tokens = {
    dumbbell: /\bdumbbells?\b|\bdb\b/gi,
    barbell: /\bbarbells?\b|\bbb\b|\bez[ -]?bar\b/gi,
    machine: /\bmachine\b|\bsmith\b|\bhammer strength\b/gi,
    cable: /\bcables?\b/gi,
    bodyweight: /\bbody[ -]?weight\b/gi
  };
  function mentions(text) {
    return Object.keys(tokens).filter(key => {tokens[key].lastIndex=0;return tokens[key].test(text)});
  }
  function inferred(name) {
    const n = normalize(name), found = mentions(n);
    // Smith is a machine even if its name includes "barbell".
    if (/\bsmith\b/.test(n)) return 'machine';
    if (found.length === 1) return found[0];
    if (found.length > 1) return 'unknown';
    if (/^(back squat|front squat|romanian deadlift|deadlift|barbell row|bench press|overhead press|ez curl)$/.test(n)) return 'barbell';
    if (/\b(leg press|leg extension|leg curl|lat pulldown|pec deck|hack squat|seated calf raise)\b/.test(n)) return 'machine';
    if (/^(pull[ -]?ups?|chin[ -]?ups?|push[ -]?ups?|plank|hanging leg raise)$/.test(n)) return 'bodyweight';
    return 'unknown';
  }
  function equipment(entry = {}) {
    const selected = normalize(entry.equipment);
    const kind = equipmentOptions.some(([key]) => key === selected) ? selected : inferred(entry.name);
    return {equipment:kind, basis:bases.includes(entry.basis) ? entry.basis : defaultBasis[kind], variant:normalize(entry.variant)};
  }
  function key(entry) {
    const info = equipment(entry);
    return JSON.stringify([normalize(entry.name), info.equipment, info.basis, info.variant]);
  }
  function matchingHistory(sessions = [], entry, beforeId) {
    const identity = key(entry), out = [];
    // When editing history, exclude the session being edited and anything later.
    const before = beforeId!=null && sessions.find(s => s.id === beforeId);
    const cutoff = before ? Number(before.date) : Infinity;
    for (const session of sessions) {
      if ((beforeId!=null && session.id === beforeId) || !Number.isFinite(Number(session.date)) || Number(session.date) > cutoff) continue;
      for (const past of session.entries || []) {
        if (key(past) !== identity || suggestion(past.notes || past.note, past)) continue;
        // A blank added-weight field on a bodyweight exercise means no added
        // load. Never fill in a missing weight for machines or free weights.
        const bodyweight = equipment(past).basis==='bodyweight' && !isAssistance(past);
        const sets = (past.sets || []).filter(set => set.done && number(set.r) > 0)
          .map(set=>bodyweight&&(set.w===''||set.w==null)?{...set,w:0}:set)
          .filter(set=>number(set.w)!==null && number(set.w)>=0);
        if (sets.length) out.push({date:Number(session.date), sid:session.id, sets:clone(sets), notes:String(past.notes || past.note || ''), plannedSetCount:number(past.plannedSetCount), ...equipment(past)});
      }
    }
    return out.sort((a,b) => a.date-b.date);
  }
  function suggestion(note, currentEntry = {}) {
    let text = normalize(note);
    if (!text) return null;
    // Ignore hypothetical changes and questions; the user must choose those explicitly.
    if (/\?|\b(maybe|might|could|consider|next time|try using|switch to)\b/.test(text)) return null;
    // Exclude negative alternatives: "machine, not dumbbells or barbell".
    text = text.replace(/\b(?:not|rather than|instead of)\b[^.;\n]*/g, '');
    const found = mentions(text);
    if (found.length !== 1) return null;
    const kind = found[0], existing = equipment(currentEntry);
    if (kind === existing.equipment) return null;
    return {equipment:kind, basis:defaultBasis[kind], reason:`Your note mentions ${equipmentOptions.find(([key]) => key === kind)[1].toLowerCase()}. Confirm the equipment before comparing weights.`};
  }
  function measuredOn(row, field, now) {
    const stamp = row[field], time = Date.parse(stamp);
    return typeof stamp === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(stamp) &&
      Number.isFinite(time) && time <= now && dateKey(time) === row.date;
  }
  function isZeppSleepHrv(row, now=Date.now()) {
    return Number.isFinite(row.zeppSleepHrvMs) && row.zeppSleepHrvMs>0 &&
      row.zeppSleepHrvMs!==255 && measuredOn(row,'zeppReadinessAt',now);
  }
  // Keep overnight measurements separate from both Apple HRV and daytime averages.
  // The caller supplies distinct prior dates in the relevant 30-day window.
  function hrvSignal(row, prior, now, minimum=7) {
    const primary = number(row.hrv) > 0;
    const key = primary ? 'hrv' : 'zeppSleepHrvMs';
    const usable = d => primary ? number(d.hrv)>0 : isZeppSleepHrv(d,now);
    if (!usable(row)) return null;
    const values = prior.filter(usable).map(d=>number(d[key]));
    const n = values.length, mu = n >= (primary ? minimum : 7) ? values.reduce((a,b)=>a+b,0)/n : null;
    const sd = mu === null ? null : Math.sqrt(values.reduce((sum,v)=>sum+(v-mu)**2,0)/n) || 1;
    return {key,label:primary?'HRV':'Zepp sleep HRV',value:number(row[key]),mu,sd,n};
  }
  function zeppContext(row, prior, now) {
    const details = [], missing = [];
    function current(key, stamp, label, max=100) {
      const v = row[key];
      if (Number.isFinite(v) && v>=0 && v<=max && measuredOn(row,stamp,now)) return v;
      if (v!=null || prior.some(d=>d[key]!=null)) missing.push(label);
      return null;
    }
    const stress = current('zeppStressAvg','zeppStressAt','stress');
    const charge = current('zeppBioCharge','zeppChargeAt','BioCharge');
    const load = current('zeppWeeklyLoad','zeppSportAt','weekly load',Infinity);
    if (stress!==null) {
      const values = prior.filter(d=>measuredOn(d,'zeppStressAt',now)).map(d=>d.zeppStressAvg)
        .filter(v=>Number.isFinite(v) && v>=0 && v<=100);
      const usual = values.length>=7 ? ' (recent daily average '+Math.round(values.reduce((a,b)=>a+b,0)/values.length)+')' : '';
      details.push('Stress so far '+round(stress)+'/100'+usual+'.');
    }
    if (charge!==null) details.push('BioCharge '+round(charge)+'/100 at '+
      new Date(row.zeppChargeAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+'.');
    if (load!==null) {
      const lo = row.zeppLoadOptimalMin, hi = row.zeppLoadOptimalMax;
      const range = Number.isFinite(lo) && lo>=0 && Number.isFinite(hi) && hi>=lo
        ? ' (Zepp range '+round(lo)+'–'+round(hi)+')' : '';
      details.push('Weekly load '+round(load)+range+'.');
    }
    if (missing.length) details.push('Unavailable for today · '+missing.join(', ')+'.');
    return details.length ? ['Zepp · '+details.join(' ')] : [];
  }
  function logged(session) {
    return (session.entries||[]).some(e=>(e.sets||[]).some(s=>s.done!==false && number(s.r)>0));
  }
  function liftTime(session) {
    return Number(session.end || session.date);
  }
  function previousDay(day) {
    const d = new Date(day+'T12:00:00');
    d.setDate(d.getDate()-1);
    return dateKey(d);
  }
  function readiness({days = [], updated, sleepGoal = 8, today, now = Date.now(), sessions = [], manualSleep} = {}) {
    const current = Number(now), day = today || dateKey(current);
    const result = (level, reasons, asOf = null) => ({level, label:{ready:'Progress may fit today',steady:'Keep your usual effort',easy:'Keep today easier',unknown:'Not enough current data'}[level], reasons, asOf});
    const stamp = typeof updated === 'number' ? updated : Date.parse(updated);
    const lifted = sessions.some(s=>liftTime(s)<=current && dateKey(liftTime(s))===day && logged(s));
    const goal = Number.isFinite(Number(sleepGoal)) && Number(sleepGoal)>0 ? Number(sleepGoal) : 8;
    const manual = number(manualSleep)!==null && manualSleep>=0 && manualSleep<=24;
    const flags = [];
    const liftingFlags = lifted ? ['You already logged a lifting workout today.'] : [];
    const easy = (reasons,ref) => ({
      ...result('easy',liftingFlags.concat(flags,reasons),ref),
      trimAccessories:flags.length>0
    });
    const unavailable = reason => {
      if (manual && manualSleep<Math.max(6,goal-1.5)) flags.push('Your logged sleep was below your usual need.');
      return lifted||flags.length ? easy([reason],day) : result('unknown',[reason]);
    };
    if (!Number.isFinite(current) || !day || !Number.isFinite(stamp) || stamp > current || current-stamp > 30*3600000) return unavailable('Health data is missing, stale, or future-dated. No extra load is suggested from it.');
    // Exporters often send a day late. Yesterday's readings still describe last night's recovery
    // well enough to guide today, so fall back to them (labelled), never further.
    const prevDay = previousDay(day);
    let latest = [...days].reverse().find(d => d && d.date === day), lagNote = null;
    if (!latest) { latest = [...days].reverse().find(d => d && d.date === prevDay); if (latest) lagNote = `Using ${prevDay} readings, the newest your exporter has sent.`; }
    if (!latest) return unavailable(`No health readings for ${day} or the day before.`);
    const ref = latest.date;
    const sleep = manual ? Number(manualSleep) : number(latest.sleepHours), rhr = number(latest.restingHR);
    const reasons = lagNote ? [lagNote] : [];
    if (manual) reasons.push('Using sleep you entered today.');
    const prior = [...new Map(days.filter(d => d && d.date < ref && d.date >= dateKey(current-30*86400000)).map(d=>[d.date,d])).values()];
    function baseline(field) {
      const values = prior.map(d=>number(d[field])).filter(n=>n!==null&&n>0);
      return values.length>=7 ? values.reduce((a,b)=>a+b,0)/values.length : null;
    }
    const staleNight = !(number(latest.hrv)>0) && current-Date.parse(latest.zeppReadinessAt)>30*3600000;
    const signal = staleNight ? null : hrvSignal(latest,prior,current);
    const hrv = signal?.value ?? null, hBase = signal?.mu ?? null, rBase=baseline('restingHR');
    if (sleep !== null && sleep >= 0 && sleep <= 24) {
      reasons.push(`Sleep: ${round(sleep)} h against your ${round(goal)} h goal.`);
      if (sleep < Math.max(6,goal-1.5)) flags.push('Sleep was below your usual need.');
    } else reasons.push('Today’s sleep duration is missing.');
    if (hrv !== null && hrv > 0 && hBase !== null) {
      reasons.push(`${signal.label} ${round(hrv)} ms, recent baseline ${round(hBase)} ms.`);
      if (hrv < hBase*.85) flags.push('HRV is below your recent baseline.');
    } else if (signal?.key==='zeppSleepHrvMs') {
      reasons.push(`Zepp sleep HRV ${round(hrv)} ms. Baseline needs 7 prior nights (${signal.n} available).`);
    } else reasons.push('HRV needs today’s reading and at least 7 prior readings from the same source.');
    if (rhr !== null && rhr > 0 && rBase !== null) {
      reasons.push(`Resting heart rate: ${round(rhr)} bpm; recent baseline ${round(rBase)} bpm.`);
      if (rhr > rBase+5 || rhr > rBase*1.1) flags.push('Resting heart rate is above your recent baseline.');
    } else reasons.push('Resting heart rate needs today’s reading and at least 7 prior readings.');
    if (ref===day) reasons.push(...zeppContext(latest,prior,current));
    if (lifted||flags.length) return easy(reasons,ref);
    const complete = sleep !== null && sleep>=0 && sleep<=24 && hrv!==null && hrv>0 && rhr!==null && rhr>0 && hBase!==null && rBase!==null;
    if (!complete) return result('unknown',reasons,ref);
    const ready = sleep>=goal-.5 && hrv>=hBase*.95 && rhr<=rBase+3;
    return result(ready?'ready':'steady',reasons.concat('Wearable trends are training context, not a guarantee that a heavier load is right for you.'),ref);
  }
  function noteCaution(notes) {
    const text = normalize(notes).replace(/\bno (?:pain|discomfort)\b/g,'');
    return /\b(pain|painful|hurt|hurts|injur\w*|dizzy|dizziness|failed|failure|struggl\w*|couldn.t finish|could not finish)\b/.test(text);
  }
  // `loads` (optional, from Gear) lists what the gym can load. Targets then only use weights on that list.
  function recommend(args = {}) {
    const loads = args.loads, t = decide(args);
    if (!loads || !t.last || args.entry.autoLoadProgression===false || ['manual','equipment-review'].includes(t.status) || isAssistance({notes:t.last.notes})) return t;
    const off = t.sets.find(s => s.w>0 && !loads.has(s.w));
    if (!off) return t;
    const fit = loads.fit(off.w);
    const note = `${t.note} Your gym’s list has no ${off.w} lb${fit===null?' or lighter. Use something easier today, and check the list':`, so this uses ${fit} lb`}.`;
    return {...t, note, reason:note, sets:t.sets.map(s => s.w>0 ? {...s,w:loads.fit(s.w)??s.w} : s)};
  }
  function decide({entry, sessions = [], beforeId, health, now = Date.now(), loads} = {}) {
    const count=Math.max(1,Math.min(50,Math.floor(Number(entry.sets)||1)));
    const min=Math.max(1,Math.floor(Number(entry.min)||1)), max=Math.max(min,Math.floor(Number(entry.max)||min));
    const history=matchingHistory(sessions,entry,beforeId), last=history[history.length-1]||null, prior=history[history.length-2];
    const make=(sets,note,status,up=false)=>({sets,note,last,up,status,reason:note});
    if(suggestion(entry.notes||entry.note,entry))return make(Array.from({length:count},()=>({w:'',r:min})),'Your note suggests different equipment. Confirm that setup before using past weights.','equipment-review');
    if(!last)return make(Array.from({length:count},()=>({w:'',r:min})),'No comparable history for this equipment and setup. Choose a comfortable starting weight.','new');
    const previous=last.sets;
    const sets=Array.from({length:count},(_,i)=>{
      const set=previous[i]||previous[previous.length-1];
      return {w:Number(set.w),r:Math.min(max,Math.floor(Number(set.r)))};
    });
    if(noteCaution(entry.notes||entry.note)||noteCaution(last.notes)) return make(sets,'A workout note mentions pain, difficulty, or a failed set. Do not increase automatically; check the note and how you feel.','caution');
    if(entry.autoLoadProgression===false||isAssistance(entry)||isAssistance({notes:last.notes}))return make(sets,'Adjust this exercise manually. More assistance makes the movement easier; no automatic weight increase is suggested.','manual');
    // Double progression: add a rep per set until every planned set reaches the top of the range, then add weight
    // and restart at the bottom. Holds only for real reasons (an easy-recovery day, an unfinished session, a set taken
    // to failure, mixed loads, no external load). Missing RIR or unnamed equipment adds a reminder, not a block.
    const eq=equipment(entry);
    const tips=[];
    if(eq.equipment==='unknown'||eq.basis==='unknown')tips.push('Set this exercise’s equipment (Edit) so future loads stay comparable.');
    else if((eq.equipment==='machine'||eq.equipment==='cable')&&!eq.variant)tips.push('Same machine as last time? Name it (Edit) if your gym has more than one.');
    const tip=s=>tips.length?s+' '+tips.join(' '):s;
    // About 10% off every set, on the weights this lift's increment can reach. A standard bar can't go under 45 lb.
    const inc=number(entry.inc), top=Math.max(...sets.map(s=>s.w));
    const drop=inc>0?Math.max(1,Math.round(top*.1/inc))*inc:0;
    const least=eq.equipment==='barbell'&&eq.basis==='total'&&!/\bez(?:[ -]?bar)?\b/i.test(entry.name)?45:.01;
    const lighter=sets.map(s=>loads?(s.w>0?loads.down(s.w,s.w*.1):null):drop>0&&s.w-drop>=least?round(s.w-drop):null);
    // With a gym list, a set already at its end stays put while the others move.
    const canDrop=loads?lighter.some(w=>w!==null):lighter.every(w=>w!==null);
    // one size for every set, or null when the gym's weights make the steps uneven
    const same=list=>{const d=list.map((w,i)=>w===null?null:round(Math.abs(w-sets[i].w))).filter(v=>v!==null);return d.every(v=>v===d[0])?d[0]:null};
    const rebuild=(why,status,then)=>canDrop?
      make(sets.map((s,i)=>lighter[i]===null?s:{w:lighter[i],r:Math.max(min,s.r)}),`${why} Go ${same(lighter)===null?'one step':same(lighter)+' lb'} lighter ${then}${lighter.includes(null)?` Set ${lighter.flatMap((w,i)=>w===null?[i+1]:[]).join(', ')} is already at your gym’s lightest, so repeat it or use an easier variation.`:''}`,status):
      make(sets,`${why} ${top>0?(inc>0||loads?'There is no lighter step for this lift, so use an easier variation':'Pick a weight about 10% lighter'):'Use an easier variation or stop a few reps earlier'} and build back up.`,status==='history-stale'?status:'hold');
    const age=Number(now)-Number(last.date);
    if(!Number.isFinite(age)||age<0)return make(sets,'The last matching workout has an invalid date. Start with a comfortable weight.','history-stale');
    if(age>28*86400000)return rebuild(`It has been ${Math.round(age/604800000)} weeks since this lift.`,'history-stale','than last time, then build back up. Do extra reps if it feels easy.');
    const recent=health&&health.asOf&&(health.asOf===dateKey(now)||health.asOf===previousDay(dateKey(now)));
    if(recent&&health.level==='easy')return make(sets,'Recovery signals suggest an easier day. Repeat last time’s weights and reps, or go a little lighter.','hold');
    // Missing the range once earns another try. Repeating it without gaining a rep, or three times over, means the weight is too heavy.
    const missed=h=>h.sets.some(s=>Number(s.r)<min);
    // A recovery trim can shorten a visit, so compare only the sets both have.
    const reps=(h,n)=>h.sets.slice(0,n).reduce((sum,s)=>sum+Number(s.r),0);
    const sameLoads=(a,b)=>a.sets.every((s,i)=>!b.sets[i]||Number(s.w)===Number(b.sets[i].w));
    const shared=prior?Math.min(prior.sets.length,last.sets.length):0;
    let misses=0;
    while(misses<history.length&&missed(history[history.length-1-misses])&&sameLoads(history[history.length-1-misses],last))misses++;
    if(misses>=3||(misses===2&&reps(last,shared)<=reps(prior,shared)))return rebuild(`Below ${min} reps ${misses} visits in a row.`,'lighter','and build back up with about two clean reps left.');
    const planned=number(last.plannedSetCount)>0?number(last.plannedSetCount):previous.length;
    if(previous.length<planned)return make(sets,'Last time had fewer completed sets than planned. Complete all the sets at this weight before progressing.','hold');
    const rirOf=s=>number(s.rir);
    // Different weights per set count as a plan (a heavy set, then lighter ones) once two visits share the same steps.
    const mixed=new Set(previous.map(s=>Number(s.w))).size!==1;
    const steps=h=>h.sets.map(s=>round(s.w-h.sets[0].w)).join();
    if(mixed&&!(prior&&steps(prior)===steps(last)))return make(sets,'You used different weights across sets. Repeat them once more if that was the plan, and each set will progress from there.','hold');
    // One more rep on each set below the top, except sets that already had one rep or none in reserve.
    const build=sets.map((s,i)=>{const p=previous[i]||previous[previous.length-1],r=Number(p.r);return{...s,r:Math.min(max,r+(rirOf(p)===0||rirOf(p)===1?0:1))}});
    const gains=build.flatMap((s,i)=>s.r>sets[i].r?[i+1]:[]), on=`set${gains.length>1?'s':''} ${gains.join(', ')}`;
    if(misses){
      if(!gains.length)return make(sets,`Below ${min} reps last time with little left. Repeat it once. If you miss again, the next target gets lighter.`,'hold');
      return make(build,`Below ${min} reps last time. Same weight, one more rep on ${on}. If you miss again, the next target gets lighter.`,'reps');
    }
    if(previous.some(s=>Number(s.r)<max)&&stalled(entry,history))return rebuild('No extra reps in four visits.','lighter','and build back up past your old reps.');
    // Four full visits at the top have earned more weight, even when the last reps were hard.
    const topped=h=>h.sets.length>=(number(h.plannedSetCount)||1)&&h.sets.length===previous.length&&sameLoads(h,last)&&h.sets.every(s=>Number(s.r)>=max);
    const capped=history.length>3&&history.slice(-4).every(topped);
    if(!capped&&previous.some(s=>rirOf(s)===0))return make(sets,'You reached failure last time. Keep the load or reduce it and stop with a couple of clean reps left.','hold');
    if(previous.some(s=>Number(s.r)<max)){
      if(!gains.length)return make(sets,tip('Repeat these reps. Build a little more reserve before pushing higher.'),'hold');
      return make(build,tip(`Same weight${mixed?'s':''}. Try one more rep on ${on} if you can leave about two clean reps in reserve.`),'reps');
    }
    const weight=Math.min(...previous.map(s=>Number(s.w))),increment=inc;
    if(eq.equipment==='bodyweight'||eq.basis==='bodyweight'||!(weight>0))return make(sets,'Top of the range without external load: add reps, slow the lowering, or use a harder variation.','hold');
    if(increment===null||increment<=0)return make(sets,'Set a weight increment (Edit) to get a weight increase suggestion.','hold');
    // The repeat is asked for once: topping out twice at the same weight has earned the increase.
    const again=prior&&topped(prior)&&prior.sets.every(s=>rirOf(s)!==0);
    const tight=previous.some(s=>rirOf(s)===1);
    if(tight&&!again&&!capped)return make(sets,'Top of the range, but at about one rep in reserve. Repeat this weight once more before adding load.','hold');
    if(entry.recovering)return make(sets,'Recent direct work is still high. Keep the same load today and reassess next time.','hold');
    const heavier=sets.map(s=>loads?loads.up(s.w,increment):round(s.w+increment));
    if(heavier.every(w=>w===null))return make(sets,'Top of the range on the heaviest weight in your gym’s list. Add reps, slow the lowering, or use a harder variation.','hold');
    const atEnd=heavier.flatMap((w,i)=>w===null?[i+1]:[]),next=Math.min(...heavier.filter(w=>w!==null)),jump=same(heavier),unlogged=previous.some(s=>rirOf(s)===null),big=heavier.some((w,i)=>w!==null&&w-sets[i].w>sets[i].w*.15);
    const why=`Last time: ${mixed?'':weight+' lb for '}all ${previous.length} sets at ${max}+ reps${capped?', four visits running':tight?', twice running':unlogged?'':', with at least 2 reps in reserve'}. ${mixed?(atEnd.length?`Set${atEnd.length>1?'s':''} ${atEnd.join(', ')} stay${atEnd.length>1?'':'s'} at your gym’s heaviest. Go up one step on the rest`:jump===null?'Go up one step on each set':`Add ${jump} lb to each set`):`Try ${next} lb`}${big?', a big jump for this lift, so expect reps near the bottom of the range':''}.`;
    return make(heavier.map((w,i)=>w===null?sets[i]:{w,r:min}),tip(why+(unlogged?' Reps in reserve weren’t logged, so check the first set feels right.':'')+(health&&health.level==='ready'&&recent?' Recovery supports it.':'')),'increase',true);
  }
  // A counterweight is assistance. Epley also cannot estimate total resistance
  // from added pounds alone on a bodyweight movement.
  function comparableLoad(entry, history=[]) {
    const eq=equipment(entry);
    return entry.autoLoadProgression!==false && eq.equipment!=='bodyweight' && eq.basis!=='bodyweight' &&
      !isAssistance(entry) && !history.some(h=>isAssistance({notes:h.notes}));
  }
  // Compare only complete performances on the same setup. Total reps catch
  // progress across later sets that a best-set estimate can miss.
  function change(entry, older, newer) {
    if (!older || !newer || !comparableLoad(entry,[older,newer])) return null;
    const a=older.sets, b=newer.sets;
    if (!a.length || a.length!==b.length || a.length<older.plannedSetCount || b.length<newer.plannedSetCount) return null;
    if (![...a,...b].every(s=>number(s.w)>0 && number(s.r)>0)) return null;
    const total=sets=>sets.reduce((n,s)=>n+Number(s.r),0);
    if (a.every((s,i)=>Number(s.w)===Number(b[i].w))) {
      return {kind:'reps',delta:total(b)-total(a),before:total(a),after:total(b)};
    }
    const uniform=sets=>sets.every(s=>Number(s.w)===Number(sets[0].w));
    if (!uniform(a)||!uniform(b)) return null;
    return {kind:'load',delta:round(b[0].w-a[0].w),before:Number(a[0].w),after:Number(b[0].w)};
  }
  function stalled(entry, history) {
    const recent=history.slice(-4);
    return recent.length===4 && recent.slice(1).every((h,i)=>{
      const diff=change(entry,recent[i],h);
      return diff?.kind==='reps' && diff.delta<=0;
    });
  }
  return {equipmentOptions,bases,equipment,key,matchingHistory,suggestion,isZeppSleepHrv,hrvSignal,readiness,recommend,logged,liftTime,comparableLoad,change,stalled};
})();
if(typeof module!=='undefined')module.exports=TrainingCoach;
