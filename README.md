# Habit Tracker (working name)

A habit tracker for [Scriptable](https://scriptable.app) on iPhone, a sibling of [Gudget](https://github.com/Ezuharad/envelope-budget). Each habit has a quota: habits to **build** fill it, habits to **break** stay within it.

- **Habits:** tap one to log it. What a tap does is set for each habit: it adds a set amount, or asks for one (starting from the last). At first, habits that count *times* add one, and ones that count *time* or a *custom unit* (pages, miles) ask. Time can also be timed: Start Timer, then tap the habit again to add the time (or correct or discard it). Hold a habit until they jiggle to rearrange them (within Build or Break), tap one to edit it, or ⊖ to delete it; Done stops.
- **Streaks:** days, weeks or months in a row that went well, as the quota is set. Building: the streak grows once the quota is filled, and an unfilled period only breaks it when it's over. Breaking: it grows at the end of each period within the quota, and going over ends it at once. The best streak is kept. Changing a quota's amount doesn't change earlier periods.
- **History:** a calendar with a dot for each habit done (a ring for habits to break). Tap a habit under it for only that one, with its streaks. Tap a day to fill in or correct it.
- **Vacations** (Settings): pick the dates and the habits to protect. A period a vacation touches is skipped if it was missed, and still counts if it went well. They can be added afterwards.

There's no installer, Software Update or widget yet. The built script is `dist/Habit Tracker.js`. Data is in `iCloud Drive/Scriptable/HabitTracker/data.json`, with a backup copy made on each launch.

## Develop

Requires Node 18+. The mock needs [`scriptable-mock`](../scriptable-mock) next to this folder.

```sh
npm install
npx playwright install chromium   # one time
npm run mock                      # try it at http://localhost:4175
npm test                          # build, type check and tests
npm run screenshots               # every screen, light and dark, in screenshots/
```

In the mock, or with a keyboard: Ctrl+Z and Ctrl+Y undo and redo logging, Escape closes a sheet, the arrow keys change History's month, and the keypads take typed numbers and Enter.

| | |
|---|---|
| `src/shared/` | Quota and streak rules, data model |
| `src/page/` | The app inside the web view |
| `src/script/` | The Scriptable side: files, the web view, name and version |
| `scripts/` | Build, comment stripper, screenshots |
| `mock/` | This app's part of the shared interactive mock |
