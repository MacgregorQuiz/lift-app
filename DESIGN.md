# Lift design notes

How the interface is built, so later changes stay consistent. Training rules live in `TRAINING.md`.

## Glass

- The page has one fixed layer of coloured light (`body::before`). Its tint follows the tab through `body[data-tab]`.
- **Page cards** are translucent with a bright rim. They do not use `backdrop-filter`, because blurring dozens of scrolling cards stutters on phones.
- **Floating controls** (tab bar, + button, workout pill, rest timer, sheets) do blur what is behind them. Keep it to those.
- Write `-webkit-backdrop-filter` with literal values. Safari does not reliably accept a CSS variable there.
- `html.solid` swaps glass for solid panels. It is set in More → Appearance, and starts on when the device asks for reduced transparency. The choice is kept on the device (`lift.look`), outside backups.

## The look: a gilded gallery

- Dark umber, gold leaf, ivory marble, lapis. Each tab has its own fresco tint and patron emblem (`--sigil`): Apollo, Ares, Athena, Asclepius, Hermes.
- Titles use the Palatino stack (`--disp`). Numbers, labels and body text stay in the system sans so they read fast mid-set.
- The meander under the header, the marble veins and the emblems are inline SVG in `style.css`. Keep them faint: they sit behind text.

## Colour and type

- Colours, radii and easing are custom properties at the `:root` of `style.css`. Use them instead of new hex values.
- Gold is the action colour, with one filled gold button per screen. Other actions are plain glass.
- Status: laurel is good, amber warns, vermilion is bad. Amethyst is sleep and lapis is activity.
- Chart series are gold `#c0902f`, red `#cc4b50`, lapis `#4f7fdc`, laurel `#7fa650`, in that order, checked for colour-blind separation on the dark panels. They are fills: text beside them uses the text colours.
- Canvas charts draw through `ChartTouch.fit`, in CSS pixels at the size shown, so labels never stretch or blur. Do not give a chart canvas a fixed `width` or `height` attribute.
- Labels are sentence case. Text is 11 px or larger, apart from chart axes, and at least 4.5:1 against the pixels behind it.
- The calendar's four golds run dark to light and were checked for even steps against the card colour.

## Motion

- `motion.js` holds the sliding selection, tab entrance, sheet drag, scroll-aware header and tab bar, and confetti. It never reads or writes training data.
- A view animates in when it opens, not when it redraws. Logging a set must not replay the entrance.
- Closing a sheet removes its ids at once and animates the leftover, so other code sees it as closed immediately.
- Everything is switched off by `prefers-reduced-motion`.

## Olympus

- `olympus.js` holds glory, levels, weekly labours, quotes and the statue gallery. All of it is calculated from logged data and never stored. `lift.olympus` on the device, outside backups, remembers three things: unveiled statues, past goals (so a day is judged by the goal it had), and the dates of good nights that have aged out of the one-year Health archive.
- It is an extra. Other scripts reach it through `game()`, so a missing or failing `olympus.js` never blocks training or saving.
- It rewards showing up, eating and sleeping. One workout bonus and 20 sets a day count, for statues as well as glory, and three records a workout earn glory. Never reward tonnage or extra volume, or penalise rest or a missed day.
- The weekly training bar is three days, or that week's goal if lower. A workout belongs to the day it started, as in History and the calendar.
- Records follow the same rules as the records list: same setup, comparable load, no assistance.
- One quote sits inside the rest timer while it runs, two lines at most, so it never moves the Log button on its own. Tapping it opens the full quote, its lesson and the time left. Every quote is shown before any repeats.
- Quotes are our own short renderings, each with a work and passage and one line worth learning. Do not add a line without a checked source.
- Statues are original. `tools/sculpt-statues.cjs` sculpts and renders them; locked and gilded states are CSS filters on the same image.

## Behaviour to keep

- Deletions of a set or food entry show **Undo** for six seconds.
- The rest timer's end time is stored as `lift.rest`, so a reload mid-rest resumes it. It only resumes with a workout in progress. The timer belongs to the set that started it, and stops if that set is un-logged or its workout is replaced.
- Data can change under an open screen through sync, Undo or midnight. Match list items by identity, not position, and never save over a value that was not shown.
- Redraws from Quick add skip a tab that holds unsaved typed values.
- Personal records, rep targets and the training calendar (`records.js`) are calculated from logged sets and never stored.
- Records skip assisted, bodyweight and unconfirmed loads, because those numbers cannot be compared.
- When a script or style changes, raise `?v` in `index.html`, the cache name in `sw.js` and the version in More together.

Check with `node tools/test-glass-ui.cjs`, using the same setup as the other browser tests in `TRAINING.md`.

## Ascent: the character

`ascent.js` decides what the character looks like, `figure-mesh.js` sculpts it from maths in a worker, and `figure.js` poses, lights and draws it with WebGL2. There are no libraries, models or downloads.

- Everything comes from logged data. Muscles come from completed sets (at most ten a muscle a week, inside Olympus's daily limit, with helper muscles sharing as in `Recovery.HELP`), looks from sleep and protein, wealth from strong habit days and prepped meals, wisdom from training weeks, records and quote stories opened.
- Earned things never shrink. Only posture and light follow the last 14 days, and only areas that are being tracked count towards that. Never add a penalty for planned rest.
- It is a game, not a body image. Never use weight, body fat or measurements, and never comment on the user's real body.
- Every visual change has a named unlock in `TRAITS`, so the page can say what comes next. If you change one, change the other.
- The page must be complete without 3D: every number is in text, and the stage says when WebGL2 is missing.
- Drawing stops when the canvas is off the page or the app is hidden. With reduced motion the figure holds still and moves only when asked.
- `lift.hero.face` (skin, hair, beard) and `lift.hero.pic` (the Overview picture) stay on the device, outside backups. Strong habit days settle into `lift.olympus` after a week, and opened stories are kept there too.

Check with `node tools/test-ascent.cjs`.
