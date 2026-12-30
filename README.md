# Habit Tracker (working name)

A habit tracker for [Scriptable](https://scriptable.app) on iPhone, a sibling of [Gudget](https://github.com/Ezuharad/envelope-budget). Each habit has a quota: habits to **build** fill it, habits to **break** stay within it.

- **Habits:** tap one to log it. What a tap does is set for each habit: it adds a set amount, or asks for one (starting from the last). At first, habits that count *times* add one, and ones that count *time* or a *custom unit* (pages, miles) ask. Time can also be timed: Start Timer, then tap the habit again to add the time (or correct or discard it). Hold a habit until they jiggle to rearrange them (within Build or Break), tap one to edit it, or ⊖ to delete it; Done stops.
- **Streaks:** days, weeks or months in a row that went well, as the quota is set. Building: the streak grows once the quota is filled, and an unfilled period only breaks it when it's over. Breaking: it grows at the end of each period within the quota, and going over ends it at once. The best streak is kept. Changing a quota's amount doesn't change earlier periods.
- **History:** by **Day**, **Week** or **Month**. Day is a calendar with a dot for each habit done (a ring for habits to break). Tap a habit under it for only that one, with its streaks. Tap a day to fill in or correct it. Week and Month show a square for each habit, filled by how much of the quota was done (red: over a quota to stay within), or bars with a line at the quota when one habit is picked; tap one for the amount. A quota for shorter periods is shown as how many went well (5 of 7 days; a week counts in the month it ends in), and one for longer periods as only the amount.
- **Vacations** (Settings): pick the dates and the habits to protect. A period a vacation touches is skipped if it was missed, and still counts if it went well. They can be added afterwards.

## Widgets

Home Screen (small, medium, large) and Lock Screen widgets show each habit's progress and streak. The widget's Parameter picks habits: a name shows that habit by itself, several with commas between them (`Reading, Smoking`) show only those, and nothing shows all of them, as many as fit.

- **Medium and large:** the **+** by a habit opens the app and logs it (with Undo), or asks for the amount if that's what a tap does. Tapping anywhere else only opens the app.
- **Small:** iOS allows one link, so a small widget with one habit logs it when tapped, and one with several opens the app.
- **Lock Screen:** a tap opens the app.

## Logging without opening the app

Scriptable's widgets can't do anything in place, but a Shortcut can run the script in the background. In the Shortcuts app:

1. New shortcut → add Scriptable's **Run Script** action, and pick this script.
2. Set its **Parameter** to a habit's name (`Exercise`), or a name and an amount (`Reading 20`, `Guitar 1h 30m`). Leave **Run In App** off.
3. Optionally add **Show Notification** with the action's result, which says "Exercise · 2 of 3 this week".
4. Put it on the Home Screen with the Shortcuts widget or as an icon, or use it from the Action button, an NFC tag or Siri.

Without an amount it logs what a tap adds; a habit that asks needs the amount. iOS decides when widgets redraw, so they can take a while to show what a Shortcut logged.

There's no installer or Software Update yet. The built script is `dist/Habit Tracker.js`. Data is in `iCloud Drive/Scriptable/HabitTracker/data.json`, with a backup copy made on each launch.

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
| `src/script/` | The Scriptable side: files, the web view, widgets, Shortcuts, name and version |
| `scripts/` | Build, comment stripper, screenshots |
| `mock/` | This app's part of the shared interactive mock |
