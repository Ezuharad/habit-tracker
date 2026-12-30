# Habit tracker — notes for Claude

Runs in **Scriptable** on the owner's iPhone 13 mini. Built the same way as its siblings `../envelope-budget` (Gudget) and `../giftcard-wallet` (Goucher); when in doubt, do what Gudget does. README.md has the features and commands, IDEAS.md what's decided and what's next.

## Workflow for every change
1. Edit `src/`, never `dist/` (`npm run build` makes it; `npm test` runs that and the type check first).
2. `npm test` must pass; add tests for new behaviour. `test/rules.test.js` covers streaks without a browser.
3. `npm run screenshots` and look at the PNGs, light and dark, for anything visual.
4. Bump `VERSION` (`src/script/config.js`) only for changes the owner can see. They aren't a developer: keep explanations plain.

The name is a placeholder: `NAME` and `FOLDER` in `src/script/config.js` (the build reads them), `mock/plugin.js` and the docs. FOLDER must be settled before the app is on a phone.

## Rules
- `src/page/` and `src/script/` never import each other (except `styles.css`); both may use `src/shared/`.
- Target Safari 15, CSS included (it isn't transformed: no `color-mix`).
- Days are `"2026-11-20"` in data and day numbers (`dayNum`) in calculations. Never do date math in milliseconds of local time.
- Every change to what was done goes through `setDay` / `addTo` in `page/model.js`, which feeds undo.
- `streak()` in `shared/rules.js` is worked out from `days` each time, never stored:
  - A period is judged by the quota in effect on its **last** day, so a new amount covers the current period and leaves earlier ones alone.
  - Only the latest run of quotas with the same `per` counts; changing `per` starts over (the form asks first).
  - A vacation skips a period only if it didn't go well.
  - A build habit's first, partial period isn't a miss.
- A habit's `kind` can't be changed; `count` only while nothing is logged (it would change what the past means).
- What a tap does is `habit.tap` (`tapAdds()` in `shared/rules.js`): an amount, 0 = ask, absent = the default for its `count`.
- `data.habits` keeps habits to build before habits to break (`sortHabits`); dragging (`page/drag.js`, from Gudget) reorders within a kind.
- A timer is only its start time (`habit.timer`); its minutes go on the day it started.
- History's Week and Month views (`page/history.js`) are measured by `score()` in `shared/rules.js`, which must agree with `streak()` on what went well. Its bars are progress bars against a quota, not a `ui-charts` chart: that component has no bars over time.
- How the script was started decides what it does (`script/main.js`): widget, Shortcut text (`shared/log.js`), a widget's + (`?log=<id>`), or the app.
- data.json can change while the app is open (a Shortcut). `script/app.js` checks before handling each message from the page and redraws from the file; always write through `saveData`.
- Widgets (`script/widget.js`): links on parts only work in medium and large. Fixed widths, and no padding on fixed-size stacks. Scriptable can't make buttons that act in place, or reload widgets.
- Data model: `src/shared/types.d.ts`. Old files must keep loading (defaults in `page/data.js`).

## The owner's preferences
- No entry log, no pace, no earned streak freezes: they said no to these.
- Hold to jiggle, as in Gudget: drag to rearrange, tap to edit, ⊖ to delete (no Delete in the form), Done to stop.
- No hint text in the UI; warnings before something irreversible are fine.
- iOS look, as in Gudget: large titles with the gear, sheets that swipe down, today as an inverted cell.
- History's card keeps one size and place whatever the view, month or habit picked (six calendar weeks tall); streaks go under the chips so nothing jumps.
- Design for 375 pt wide first. Check dark mode.
