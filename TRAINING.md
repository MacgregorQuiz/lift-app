# Training in Lift

**Overview** puts today’s lifting decision above the Health date selector. On a training day it shows your next session, the primary muscles, the adjusted set count, time estimate and one specific target. Resume takes precedence when you have a workout in progress. After finishing, you can reopen the summary without accidentally starting another workout. Rest days keep the next plan available under **View workout options**.

**Train → Workout** shows why the session was picked, readiness details, time options and all set targets. Expand a lift to compare its actual previous sets with the suggestion. Preview and Start both use the same preparation function in `training-day.js`, including skipped accessories and shorter sessions. The app refreshes the recommendation when the local date changes, even offline.

**In the gym**, use Edit to distinguish otherwise identical machines by setup, seat or location. **Station busy?** advances to another open exercise and leaves your sets queued. Swapping after starting a lift keeps the logged sets and gives the replacement only the remaining sets. Changing a working weight carries it forward to untouched sets at the same original weight. A planned lighter set keeps its own load.

**Train → Progress** compares the last two matching performances when the latest was in the past 28 days. The exercise, equipment, weight basis, setup and completed set count must match. Total reps show improvement even when your best set is unchanged. Changes in a uniform load appear separately. Review prompts require four comparable sessions without a rep gain at the same loads. Assisted, manual and bodyweight movements are excluded from automatic load records and tonnage. Volume is logged pounds times reps in the recorded weight basis. It cannot tell you how much muscle you’ve gained.

Weekly hard sets are shown against one rotation of core days at your selected length. The comparison excludes optional work from the plan and counts it if you log it. It is a reference for following your own routine. See the [ACSM overview](https://pubmed.ncbi.nlm.nih.gov/41843416/) and [rep versus load progression trial](https://pubmed.ncbi.nlm.nih.gov/38286426/) for background on the training principles.

## Cooper Koo YMCA

Use **Check live** beside Cooper Koo YMCA on Overview or Train. Expand **Busy hours & check-ins** for local history. The published app opens the live listing in Google Maps. Chart setup is available in the local preview only. Regular and holiday hours come from the [centre at 461 Cherry Street](https://www.ymcagta.org/find-a-y/cooper-koo-family-ymca). The Toronto clock uses regular hours. Check the centre page for holiday hours or temporary changes.

- **No key required.** **Check live** opens [Cooper Koo in Google Maps](https://www.google.com/maps/search/?api=1&query=Cooper%20Koo%20Family%20YMCA&query_place_id=ChIJidpEJz7L1IkR95dPoBIlBGI). Scroll to **Popular times**. Google [may show typical or live traffic](https://support.google.com/business/answer/6263531?hl=en) for the entire venue. No public weight-room headcount or camera was verified.
- **Your own observations.** Tap Quiet, Moderate or Busy. Tap the selected rating again to remove it. The chart counts the last 90 days of check-ins in each Toronto hour during regular opening hours. It uses the same weekday as today when that hour has three or more visits on that day of the week. Otherwise it pools weekdays or weekends. A quieter hour needs at least three observations and a majority of Quiet ratings. Missing hours stay blank. No GPS or camera access is requested.
- **In-app Google chart.** Open **Set up in-app Google chart** and use your own [Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key) in this local preview. Google requires signing in and accepting its demo terms. Choose **Load chart from Google** to test it. With **Remember on this device**, the main button becomes **View chart** and opens the chart directly. When offline or after a failed load it returns to the Maps link. Retry the chart via **Google chart settings** when online. Simply viewing a workout never loads Google Maps. Remove the key in **Google chart settings**. Check-ins and the Maps key use separate local storage outside workout exports, AI and Gist sync.

### Chart integration and deployment

The [Places UI Kit component](https://developers.google.com/maps/documentation/javascript/places-ui-kit/place-details#popular-times) renders the chart itself. A loaded chart can contain only historical data. Only Google's own live label indicates a current estimate. Lift sends the place ID and browser key through the Maps JavaScript API. It does not read bar heights, collect images or cache Google responses. The service worker bypasses `gym-chart.html` so a frame navigation cannot overwrite the offline app shell.

The preview isolates the Google script inside an opaque sandbox. This prevents access to Lift storage and also removes the website referrer, so a referrer-restricted production key will not work in this configuration. The public site uses the direct Maps link. To enable a production widget later, host only `gym-chart.html` on a dedicated, trusted HTTPS origin with no Lift data. Limit that copy’s hostname guard to its dedicated hostname and validate the exact parent origin. Point the fixed `chartURL` in `gym-hours.js` to that location. Enable Maps JavaScript API and Places UI Kit, [restrict a browser key to that origin and those APIs](https://developers.google.com/maps/api-security-best-practices), and review billing, terms and privacy disclosures before release. Do not put the key in the repository. Demo keys are for testing only.

The browser suite intercepts the provider. It covers the API request, component selection, absent data, rejected keys, isolated storage and offline startup. Live estimates were also verified in the Cooper Koo preview with a Maps Demo Key in Chrome. Availability can change with the time of day and the amount of data Google has.

## Training settings

Open **Train → Program**, or **More → Training settings**.

- Choose a **Field Guide schedule**: **Upper-Body Focus · 4 Days**, **2 Days**, or **2 + Optional**. Earlier Upper-Body Routine, the two Minimalist plans, Upper / Lower, Push / Pull / Legs, and Full Body remain under Earlier routines & other styles. Each style retains its customized days, exercise IDs, weekly schedule, and session length when you switch away and back.
- Choose a 30-, 45-, or 60-minute guide, or Full. The shorter options cap exercises and sets, favor distinct muscle groups, and trim later sets to approach the guide. They never rewrite the full routine.
- Expand a day under Session preview to see exercises, working sets, rep ranges, prescribed effort, rests, and estimated duration. Estimates include a five-minute warmup, 40 seconds per set, configured rests between sets, and one minute per exercise for transitions. Equipment waits, unilateral exercises, and additional warmups may add time.
- Edit the full routine below the preview. Changes appear in the preview immediately.
- Changes affect the next workout. A session already in progress and completed history are preserved.

Existing saves default to Full so upgrading does not silently change their routines. **All Field Guide profiles and Earlier Upper-Body Routine default to Full**; other newly selected styles default to 45 minutes. Returning to a style restores its saved choice. Use the session-length buttons on Train for a quick adjustment; the choice persists for that style.

## Field Guide plans

Open **Train → Use updated plan** to select the four-day update. Existing selected routines are never silently replaced. In **Program**, use the three Field Guide schedule buttons; all start at Full and preserve their own later edits when switching away and back. Nutrition goals remain unchanged.

The user-provided *Looksmax Field Guide*, pages 16–18 and 35–36, is the primary programming source. Its A/B sessions are printed prescriptions; the four-day layout is a derived redistribution of A+B+C, following its advice to spread the same weekly work before adding sets. The *Clavicular Archive Transcripts* explicitly labels its automatic transcripts unverified and includes conflicting claims. Stable setups, controlled repetitions, sufficient rest and logged progression are retained where consistent with the guide and research; anecdotes do not override the program. Source files and personal details are not embedded in this public app.

| Four-day default | Working sets × reps |
| --- | --- |
| Upper A | Incline dumbbell press 3×6–10; neutral-grip lat pulldown 3×8–12; chest-supported row 2×8–12; cable lateral raise 2×12–20; optional reverse pec deck 2×12–20 |
| Lower A + chest / arms | Leg press 2×8–12; Romanian deadlift 2×8–10; optional incline machine chest press 2×8–12; optional preacher curl 2×10–15 |
| Upper B | Machine chest press 3×8–12; lat pulldown 3×6–10; seated cable row 2×8–12; dumbbell lateral raise 2×12–20 |
| Lower B + back / delts / arms | Goblet squat 2×8–12; seated leg curl 2×10–15; optional single-arm lat pulldown 2×10–15; optional cable lateral raise 2×12–20; optional triceps pushdown 2×10–15 |

That is **5 / 4 / 4 / 5 exercises** and **12 / 8 / 10 / 10 sets**, or **40 sets** if all optional work is included, compared with the earlier 57-set week. C-derived work is marked optional; Exercise options → Skip today removes it only from that workout. The default schedule is Monday, Tuesday, Thursday and Saturday, and can be changed.

**2 Days** uses the guide's A and B on two nonconsecutive days (default Tuesday/Saturday):

- A: incline dumbbell press 3×6–10, neutral-grip lat pulldown 3×8–12, leg press 2×8–12, chest-supported row 2×8–12, cable lateral raise 2×12–20, Romanian deadlift 2×8–10.
- B: machine chest press 3×8–12, lat pulldown 3×6–10, goblet squat 2×8–12, seated cable row 2×8–12, dumbbell lateral raise 2×12–20, seated leg curl 2×10–15.

Each full session has **14 working sets**, with the guide allowing roughly 40–55 minutes. At the default rest settings, **30 min** retains exactly the first three exercises and lateral raise (**10 sets**), without modifying the saved full routine. Customized prescriptions may be further trimmed by the general time-budget algorithm.

**2 + Optional** adds C: incline machine press 2×8–12, single-arm pulldown 2×10–15, cable lateral raise 2×12–20, reverse pec deck 2×12–20, optional preacher curl 2×10–15 and optional pressdown 2×10–15. It starts at the lower end of the source's allowed set ranges: 8 sets without arms, 12 with them. C is manually available on Train and never advances the A/B queue or counts toward the two-core-session goal. Its completed sets and workout remain in history. A/B day names remain stable across the two profiles so the rotation continues when switching; missed days do not reset it.

Start near **2 RIR**, aiming for 1–3 clean reps left. Rest timers begin at **120 seconds for compounds and 90 for smaller lifts**, with extra rest encouraged when needed. For 3×6–10, 10/9/8 means repeat the load; every set reaching 10 with control and at least 2 RIR can justify considering a small increase. The app's targets follow the rules in **How targets are set** below. Actual RIR is never prefilled. Set a repeatable low incline for the incline presses. Confirm unknown machine weight meanings, single-dumbbell logging and setup identifiers before comparing loads; no machine-to-dumbbell conversion is assumed.

Use the first week to establish comfortable repeatable loads, then build reps over several weeks. Add optional work only when core sessions are consistent and recovery permits; reduce it temporarily with repeated poor performance and poor sleep. Protect sleep opportunity, and do not treat wearable readings as a command to lift heavier.

## Earlier Upper-Body Routine

This preserves the earlier supplied routine, including all 23 exercises in their original order, with the original sets and rep ranges. It restores the upper-body work removed by the earlier four-exercise adaptation. Open **Train → Program → Earlier routines & other styles → Earlier Upper-Body Routine**. Keep **Full** selected; choosing a shorter duration explicitly shows a warning that exercises or sets may be omitted. The stored full routine remains intact.

| Day | Original exercises and working sets × reps |
| --- | --- |
| Monday — Upper A, V-taper | Incline dumbbell press 3×6–10; neutral-grip lat pulldown 3×8–12; chest-supported row 2×8–12; cable lateral raise 3×12–20; triceps pushdown 2×10–15 |
| Tuesday — Lower + shoulders | Leg press 3×8–12; Romanian deadlift 3×8–10; seated leg curl 2×10–15; dumbbell lateral raise 3×12–20; hanging knee raise 2×10–15 |
| Thursday — Upper B, Width + arms | Pull-ups or assisted pull-ups 3×6–10; incline machine chest press 3×8–12; seated cable row 2×8–12; reverse pec deck 2×12–20; cable lateral raise 2×12–20; preacher curl 2×8–12 |
| Saturday — Full body, Upper emphasis | Bulgarian split squat 3×8–12; seated leg curl 2×10–15; machine chest press 3×8–12; single-arm lat pulldown 2×10–15; cable lateral raise 3×12–20; hammer curl 2×10–15; cable crunch 2×12–20 |

The days contain **5 / 5 / 6 / 7 exercises** and **13 / 13 / 14 / 17 working sets**. Side delts appear on all four days, chest and back on three days, and lower-body work on two days. The source aims for 40–45 minutes of lifting, with Saturday potentially around 50 minutes or longer. Equipment waits, unilateral movements and additional warmups may extend these guides.

Start around 2 RIR, aiming for 1–3 good reps left as described in the source. Actual RIR remains blank until recorded. Rest about two minutes on compounds and 60–90 seconds on isolation exercises; accessory timers start at 90 seconds and remain editable. Aim for two clean reps in reserve. A missing RIR gets a reminder when increasing the load.

Pull-ups default to bodyweight; the assisted alternative appears in the cue. They use manual load progression even after changing equipment, because assistance is the inverse of resistance. Named assisted/counterweight movements also suppress automatic weight increases. Record assistance in notes and keep equipment setups separate. This exercise-specific restriction is not inherited when swapping to an unrelated exercise.

Selecting this plan preserves saved routines, completed history and any active workout. The prior Minimalist styles remain available as shortened alternatives, not the original prescription.


## How targets are set

Each exercise's target comes from your last matching session: same exercise, equipment, weight basis and named setup. The rule is double progression.

1. **Build reps.** While any set is below the top of the rep range, keep the weight and add one rep to each set. A set logged at 1 rep in reserve keeps its reps instead of adding one.
2. **Then add weight.** Once every planned set reaches the top of the range at one weight, add the exercise's increment and restart at the bottom of the range. A jump over 15% of the weight, such as 2.5 lb on a 15 lb dumbbell, is still suggested, with a note to expect reps near the bottom.
3. **Hold** (repeat last time) when there's a real reason:
   - Health readiness says "keep today easier": poor sleep, low HRV, high resting heart rate, or you already lifted today. Readings from today or yesterday count, because exports arrive a day late.
   - A set fell below the prescribed range with one rep or none left. It repeats once. With reps left, it asks for one more rep at the same weight instead.
   - Recent direct work still marks a muscle as recovering. Reps may build but the weight stays put.
   - Last session had fewer completed sets than planned. A recovery trim lowers that session's plan, so a deliberately shorter session still counts as complete.
   - A set went to failure (0 reps in reserve). Four complete visits in a row with every set at the top of the range still earn more weight.
   - Every set reached the top, but one had only 1 rep in reserve. The weight repeats once, then goes up if you reach the top again.
   - Sets used different weights for the first time. Once two visits share the same steps between sets, such as 140 then 130, each set progresses on its own and the steps are kept.
   - The lift has no external load, or no increment is set.
   - A note mentions pain, a failed rep or not finishing.
   - The movement is assisted or set to manual progression.
4. **Go lighter and rebuild.** The target drops by about 10%, rounded to the exercise's increment and by at least one increment, in any of these cases. If no lighter step exists, such as an empty bar or a bodyweight lift, it keeps the numbers and suggests an easier variation.
   - You missed the rep range two visits running at the same weight without gaining a rep, or three visits running.
   - Four matching visits at the same weight brought no extra reps, and you were not already at the top of the range.
   - Your last matching session was more than four weeks ago.
5. **Reminders, not blocks.** If reps in reserve weren't logged, or the equipment or machine isn't named, the target still progresses and the note says what to check.

Checked by `tools/test-training-coach.cjs` (the rules, plus a simulated lifter who meets misses and resets) and `tools/test-progression.cjs` (eight simulated weeks following the app's own suggestions).

**Warm-ups.** The first big lift gets a full ramp. A later big lift gets one or two lighter sets if nothing has trained that muscle yet. The ramp follows the weight you set for today. Warm-up sets are not logged.

**Weekly review.** Each workout records the required sets it asked for when it started, after any recovery or time adjustments. The review adds those up and points out a muscle only when under three quarters of them were done. Workouts from before this was recorded are not judged.

## Your gym's weights

**More → Your gym's weights** records the dumbbells, plates, bar and EZ bar weight a gym has. A machine or cable station is set from its own **Weights** button during a workout, because stacks differ; it is saved against that exercise's equipment and setup name. The rules are in `gear.js` and the screens in `gym-setup.js`. Everything is saved in `S.settings.gear`, so it is part of backups and sync.

- Nothing changes for equipment that has not been set up.
- An increase picks the weight closest to the exercise's own step, always heavier than last time. A reduction picks the one closest to 10% lighter. If there is none that way, the target holds and says why.
- A past weight that is not on the list becomes the next one down, with a note. It is never rounded up: if nothing lighter exists the weight stays and the note says so. Logged history is never changed.
- With different weights per set, a set already at the end of the list stays there while the others move.
- Dumbbell weights logged as a total are left alone, because a total can mean one dumbbell or two.
- Bodyweight and assisted lifts are left alone: less assistance would make them harder.
- Warm-ups, the − / + buttons, the plate helper and the rep estimates in Records use the same list. Typing any weight still works.
- Saving new weights updates the sets still to do in an open workout. Logged sets and weights you typed stay.

## Swapping a lift

**Busy? Swap** in gym mode, or **••• → Swap exercise**, lists the closest lifts for the same muscle: same movement first, then lifts with history, then different equipment. Each shows its target from your history. Logged sets stay with the first lift and the rest move. A lift with no range of its own takes the range of the one it replaces when both are compound or both are isolation. Lifts for a recovering muscle keep their weight, like planned ones. **Undo** restores the original unless something has been logged or changed since. The program itself does not change. New library lifts should get a movement in `MOVES` in `plus.js`.

## Per-lift targets and guidance

Every workout exercise now shows its working-set count, current rep range, prescribed RIR and rest timer together. Expand **How to approach this lift** for starting-load guidance, exercise-specific setup/form cues, per-side instructions where relevant, rest adjustments and a progression rule. The same guide is available in the program preview. Existing saved routines and active sessions receive this display guidance without resetting their prescriptions or rewriting any history.

The original exercise ranges remain unchanged. For example, incline dumbbell press remains 3×6–10: build clean reps at a consistent load, then consider a small increase after every working set reaches 10 with at least two reps left. This is a practical double-progression rule, not a claim that one rep range or algorithm is uniquely optimal. The existing automatic target engine retains its separate checks; viewing guidance never changes weights or fills actual RIR.

Bodyweight movements use difficulty progression and assisted pull-ups use decreasing assistance, with manual adjustment. Per-side exercises explicitly label their reps. Unknown custom movements and conflicting equipment labels receive general cues rather than an invented detailed technique. The lookup is evaluated from the current exercise and equipment, so swaps and renamed exercises update the guidance. Warmup advice for bodyweight or assisted movements avoids treating assistance as resistance.

**Why these rep and effort targets?** in the plan guide links to the [ACSM 2026 position stand](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/), [proximity-to-failure review](https://pubmed.ncbi.nlm.nih.gov/38970765/), [rest-interval review](https://pmc.ncbi.nlm.nih.gov/articles/PMC11349676/) and [repetition-versus-load progression trial](https://pubmed.ncbi.nlm.nih.gov/38286426/). These support the general programming principles; the exercise cues are practical coaching guidance, not individually trial-validated prescriptions.

## Minimalist hypertrophy

Choose **Minimalist Upper / Lower** for four days (Monday, Tuesday, Thursday, Saturday), or **Minimalist PPL + Upper / Lower** for five days (Monday, Tuesday, Wednesday, Friday, Saturday). PPL means Push / Pull / Legs. Both are starting routines with four exercises per session and two lower-body sessions weekly. The 45-minute selection is a budget, not a required duration or a guarantee.

The four-day starting routine is:

| Day | Working sets × reps |
| --- | --- |
| Upper A | Incline DB press 3×6–12; neutral-grip pulldown 3×6–12; chest-supported machine row 2×6–12; cable lateral raise 3×10–20 |
| Lower A | Leg press 3×6–12; DB Romanian deadlift 2×6–12; machine calf raise 2×10–20; machine preacher curl 2×10–20 |
| Upper B | Neutral-grip pulldown 3×6–12; incline machine press 3×6–12; reverse pec deck 2×10–20; cable lateral raise 3×10–20 |
| Lower B | Hack squat 3×6–12; seated leg curl 3×10–20; cable crunch 2×10–20; rope pushdown 2×10–20 |

Aim for 1–2 reps in reserve (RIR), starting near 2. Actual RIR fields stay blank until logged; the target is not a measurement. Rest defaults within these routines are 120 seconds for compounds and 90 seconds for accessories. Exercise-specific rests drive both estimates and timers. Change **Rest seconds** in the routine editor, or clear it to use the global default. Workout entries retain their prescribed effort, rest and coaching cue, separate from dated user notes.

Build reps at the same load before adding weight. A set logged at 1 RIR holds back a weight increase; a set at 0 RIR holds reps and weight. Different equipment, weight bases or named machines keep separate histories; plate-loaded and stack machines are not assumed interchangeable. See **How targets are set** below.

This shorter version deliberately uses less volume than the pasted five-to-seven-exercise routine. It emphasizes upper chest, lats and shoulders while retaining quad work, a hip hinge and knee flexion across two lower days. It does not claim every muscle receives ten direct sets weekly, guarantee recovery in 48 hours, or prescribe loaded neck exercises. Existing calorie, protein and activity goals are not changed by selecting a training plan.

## Workout data

Completed workouts live in the app state (`sessions`), not this repository. `store.js` writes a device-local mirror and daily restore points using IndexedDB alongside localStorage. Optional **secret GitHub Gist** sync stores an off-device copy if connected in More. A secret Gist is unlisted, not access-controlled private storage: anyone with its link can read it. The repository's health.json is a separate health-metric feed, not the Lift workout log.

Use **More → Backup files → Workouts CSV** to share exercise logs for review, or **Export JSON** for the complete state including saved programs. Checking the repository alone cannot confirm whether a user's device saved a specific workout or whether their Gist sync is connected.

## Exercise history and coaching

Each workout entry now keeps its own notes, equipment, weight basis (such as per hand or total), setup identifier, and original `plannedSetCount`. CSV exports include the notes and setup. Old global notes remain visible as undated reminders; they are not retroactively assigned to past workouts.

History, progression charts, and personal records compare matching exercise names, equipment, weight bases, and setups. Give each machine or cable station a consistent identifier. Confirm equipment suggested by a note before using a target; changing a setup never converts recorded weights between machines, dumbbells, or barbells.

Open **Train → Progress** for on-device training insights. Matching workout history drives progression. A recent easier-day recommendation holds progression. A positive wearable signal cannot earn an increase by itself.

Recovery guidance checks a non-future feed timestamp within 30 hours. It uses today’s readings, or yesterday’s with a label if today has no row. Resting heart rate and HRV each need seven distinct prior readings in 30 days. If standard HRV is absent, Zepp sleep HRV can use its own seven-night baseline. Its wake-day timestamp must also fall within the 30-hour window. A short night or an adverse reading can still trigger an easier day with incomplete data.

Zepp context shows today’s stress so far alongside the average of at least seven prior daily readings when available, BioCharge with its reading time, and weekly load with Zepp’s reported range when available. Missing or stale readings are labelled unavailable. These details help interpret the recommendation and leave the exercise progression rules unchanged.

## Health storage and optional sharing

The app retains up to 365 days of imported Health readings on the device. New workouts capture their health context at the start. Full JSON exports and device restore points include these records. Startup restores the IndexedDB mirror before loading and saving new Health data, so a fresh feed cannot overwrite workouts when localStorage has been lost. The Memory screen reports actual device save results; configured cloud credentials alone do not count as a verified sync.

**More → Health history** controls whether imported Health readings and workout health snapshots enter Gist sync. This is off by default and is a device preference. Connected Gist sync still includes workout logs, notes, body entries, and the rest of the existing app state. Turning Health sharing off stops future inclusion; it does not remove earlier Gist revisions. A filtered cloud restore preserves Health data already stored on the device. Automatic Health downloads do not advance the workout-state modification timestamp; opted-in readings enter the next sync caused by a workout or other edit. This prevents a background feed refresh from winning over a newer workout backup.

**Ask AI coach** is optional. Open it on Overview, Train, Progress or within a lift. Choose a focus and optionally ask your own question. The on-device app prepares your planned, active or just-completed sets, setup names, up to three previous matching sessions per lift and the last three workout logs. At a single lift, the matching history focuses on that lift. The most recent workouts can overlap with these matches.

**Send to Claude** sends that context to Anthropic with your own billed API key. Notes and the latest eight Health days with readiness each have their own unchecked box. Planned set counts may reflect recovery adjustments. The response is displayed as text and cannot edit your program, logs or targets. The in-app provider was mocked for tests. No live in-app call was made.

## Verification

Run the planner, coaching, and storage regression tests with Node:

```sh
node tools/test-workout-plan.cjs
node tools/test-minimalist-plan.cjs
node tools/test-original-plan.cjs
node tools/test-field-guide-plan.cjs
node tools/test-exercise-guidance.cjs
node tools/test-training-coach.cjs
node tools/test-gear.cjs
node tools/test-store.cjs
node tools/test-health-privacy.cjs
```

For browser checks, install Playwright in your development environment, serve this directory, and run the scripts below. These use isolated browser contexts and synthetic data. `CHROMIUM_PATH` can select an existing Chromium executable; otherwise Playwright uses its installed browser. `LIFT_URL` defaults to http://127.0.0.1:8000.

```sh
python -m http.server 8000 --bind 127.0.0.1
# In a second terminal:
node tools/test-training-ui.cjs
node tools/test-minimalist-ui.cjs
node tools/test-original-ui.cjs
node tools/test-field-guide-ui.cjs
node tools/test-lift-guidance-ui.cjs
node tools/test-training-offline.cjs
node tools/test-coaching-ui.cjs
node tools/test-training-day.cjs
node tools/test-gym-hours.cjs
node tools/test-recovery-plan.cjs
node tools/test-progression.cjs
node tools/test-glass-ui.cjs
node tools/test-olympus.cjs
node tools/test-ascent.cjs
node tools/test-swap-gear-ui.cjs
```

The UI test covers legacy saves, switching all three styles, customized routine restoration, reload persistence, preview/start agreement, preserving an active workout, completion, CSV output, and layouts at 320, 390, and 768 pixels. The offline test exercises service-worker installation and starting the complete Field Guide Upper A session without a connection, including its new plan module, targets and optional accessory label.

The coaching UI test covers setup conflicts and confirmation, dated notes, health snapshots, separate equipment charts, explicit AI/Health sharing, filtered cloud payloads, and recovery after losing localStorage. The storage tests exercise localStorage/IndexedDB failures, restore safeguards, unverified sync status, secret-Gist validation, and separation of credentials from backup data.

## Recovery-aware workout selection

Lift ranks core days in `recovery-plan.js`. New sessions use the selected program and time budget.

- **Muscle fatigue.** Only sets logged as done with at least one rep count, and only hard ones (RIR 4 or less, or not recorded). A workout finished with nothing logged is never saved. Each set adds fatigue to its own muscle (direct work). Helper muscles get a smaller share (indirect work): pressing loads triceps and shoulders, pulling loads biceps and rear shoulders, and squats and hinges load glutes. Romanian deadlifts and other hamstring work no longer count toward back, because "Back" here means lats and upper back. Fatigue fades over the muscle's recovery window: about 72 h for chest, back, quads, hamstrings and glutes, 60 h for shoulders, and 48 h for biceps, triceps, calves and abs. Leg-heavy activities such as hockey, running, cycling and skating count as direct work for the legs; rowing and climbing for the back.
- **Direct vs indirect.** Indirect work lowers a muscle's percentage a little, but only direct work can mark a muscle as recovering or remove a set. Every adjustment names its source, for example "Back: 7 hard sets in Upper A, 2 days ago · one set fewer", and the Muscle recovery sheet lists what contributed to each muscle.
- **Picking the day.** Exclude empty and optional days. A session with logged reps today or yesterday blocks the same day and a duplicate exercise list from the automatic pick. The calendar uses the device’s local date and a session’s finish time when available. Among remaining days at least 75% fresh on average, weighted by planned sets, choose the longest waiting and break ties by rotation. If none reach that estimate, suggest rest and show the best remaining option. If every day is blocked, the queue stays visible and repeating requires an explicit choice.
- **Same-day and manual context.** A completed session today holds progression even without Health data. It does not trim unrelated accessories by itself. Today’s manually entered sleep overrides exported sleep for readiness. A newly logged activity contributes immediately.
- **Adjusting the workout.** When a workout starts, any muscle whose direct work leaves it below 60% recovered loses one set on its lifts (never below one set). Optional extras for that muscle are skipped for the day and can be added back with + Exercise. If today's sleep, HRV or resting-heart-rate readiness says "keep today easier", the last set of each isolation lift also comes off.
- **Explanations.** The Train card says why it chose the workout ("Switched for recovery" when it changed the order), the Set targets list shows trimmed and skipped lifts, and **Muscle recovery** shows every muscle's percentage and when it was last worked.

Started a workout by accident? Until you log a set, the top button reads **Cancel** and nothing is saved.

These are practical recovery heuristics, not measurements of muscle damage. You can always start a different day from the Train screen.

## Records and calendar

Progress lists the best estimated one-rep max for each lift and equipment setup. A lift needs a second visit before a best is marked **New**. History starts with a 16-week calendar shaded by completed sets, with other activities outlined. An exercise’s history also shows what its best set suggests at 5, 8, 10 and 12 reps. Those are near-maximal estimates and do not change set targets.

Interface rules are in `DESIGN.md`.
