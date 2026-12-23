# Lift design notes

How the interface is built, so later changes stay consistent. Training rules live in `TRAINING.md`.

## Glass

- The page has one fixed layer of coloured light (`body::before`). Its tint follows the tab through `body[data-tab]`.
- **Page cards** are translucent with a bright rim. They do not use `backdrop-filter`, because blurring dozens of scrolling cards stutters on phones.
- **Floating controls** (tab bar, + button, workout pill, rest timer, sheets) do blur what is behind them. Keep it to those.
- Write `-webkit-backdrop-filter` with literal values. Safari does not reliably accept a CSS variable there.
- `html.solid` swaps glass for solid panels. It is set in More → Appearance, and starts on when the device asks for reduced transparency. The choice is kept on the device (`lift.look`), outside backups.

## Colour and type

- Colours, radii and easing are custom properties at the `:root` of `style.css`. Use them instead of new hex values.
- Green is the action colour, with one filled green button per screen. Other actions are plain glass.
- Labels are sentence case. Text is 11 px or larger, apart from chart axes, and at least 4.5:1 against the pixels behind it.
- The calendar's four greens run dark to light and were checked for even steps against the card colour.

## Motion

- `motion.js` holds the sliding selection, tab entrance, sheet drag, scroll-aware header and tab bar, and confetti. It never reads or writes training data.
- A view animates in when it opens, not when it redraws. Logging a set must not replay the entrance.
- Closing a sheet removes its ids at once and animates the leftover, so other code sees it as closed immediately.
- Everything is switched off by `prefers-reduced-motion`.

## Behaviour to keep

- Deletions of a set or food entry show **Undo** for six seconds.
- The rest timer's end time is stored as `lift.rest`, so a reload mid-rest resumes it. It only resumes with a workout in progress. The timer belongs to the set that started it, and stops if that set is un-logged or its workout is replaced.
- Data can change under an open screen through sync, Undo or midnight. Match list items by identity, not position, and never save over a value that was not shown.
- Redraws from Quick add skip a tab that holds unsaved typed values.
- Personal records, rep targets and the training calendar (`records.js`) are calculated from logged sets and never stored.
- Records skip assisted, bodyweight and unconfirmed loads, because those numbers cannot be compared.
- When a script or style changes, raise `?v` in `index.html`, the cache name in `sw.js` and the version in More together.

Check with `node tools/test-glass-ui.cjs`, using the same setup as the other browser tests in `TRAINING.md`.
