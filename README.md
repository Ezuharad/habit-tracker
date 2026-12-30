# Groutine

A habit tracker and journal for [Scriptable](https://scriptable.app) on iPhone, a sibling of [Gudget](https://github.com/Ezuharad/envelope-budget). Each habit has a quota: habits to **build** fill it, habits to **break** stay within it.

- **Habits:** tap one to log it. What a tap does is set for each habit: it adds a set amount, or asks for one (starting from the last). At first, habits that count *times* add one, and ones that count *time* or a *custom unit* (pages, miles) ask. Time can also be timed: Start Timer, then tap the habit again to add the time (or correct or discard it). Hold a habit until they jiggle to rearrange them (within Build or Break), tap one to edit it, or ⊖ to delete it; Done stops.
- **Journal:** your own questions, answered for today (or an earlier day with ‹ ›). Each is answered with a **range** (from 0 or 1, up to 10), a **choice** from your own options (pick one, or pick several), a **number** (with a unit if you like), **yes/no**, a **time** (one time, or a start and an end, with the time between them worked out) or **text**. **Now** fills in the time it is. An end earlier than the start is taken as the next day, so 11:40 PM – 7:05 AM is 7h 25m; answer a night's sleep in the morning, so it's all on one day. Answers save as you go; tap a picked one again to clear it. Hold a question to rearrange, edit or delete, as with habits. How it's answered can't change once there are answers, except from picking one to picking several. An option you remove stays on the days it was picked.
- **Some days a week:** for something like 30 minutes on 3 days a week, set the habit to 30 minutes every **Day** and **Days a week** to 3. A day counts once it has the 30 minutes, and the streak is in weeks.
- **Streaks:** days, weeks or months in a row that went well, as the quota is set. Building: the streak grows once the quota is filled, and an unfilled period only breaks it when it's over. Breaking: it grows at the end of each period within the quota, and going over ends it at once. The best streak is kept. Changing a quota's amount doesn't change earlier periods.
- **History:** a calendar with a dot for each habit done (a ring for habits to break). Tap a habit under it for only that one, with its streaks and a check after each week that met its quota (if it's a weekly one). Tap a day to fill in or correct it. **Journal** at the top switches to a calendar of the journal, with a check on each day you answered anything. Tap a question under it for its answers on the calendar (stronger in color the higher a range was) and the month summed up: average, lowest and highest, with a box and whisker plot for numbers and times (from five answers in the month: the box is the middle half, the line in it the median, and answers far from the rest are circles past the whiskers), a pie of the days for yes/no and pick-one choices (in the calendar's colors), or bars when several can be picked. Tap a day to read its answers, and an answer to change it in the Journal.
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

## Install on the phone

1. On the iPhone, download [the installer](https://github.com/Ezuharad/habit-tracker/releases/latest/download/Install.Groutine.js) and save it in **iCloud Drive → Scriptable**.
2. Run **Install.Groutine** in Scriptable. It downloads the newest release, checks it's signed with the owner's keys, and saves it as the script **Groutine**. Then the installer can be deleted.
3. Open **Groutine**.

**Updating:** Settings → About → Software Update looks for a newer release and installs it when tapped, only if it's signed with the owner's keys. The old copy is kept as `Groutine/script-backup.js`. Close the app and open it again to use the new version.

Data is in `iCloud Drive/Scriptable/Groutine/data.json`, with a backup copy made on each launch. It never leaves iCloud.

## Develop

Requires Node 18+. The mock needs [`scriptable-mock`](https://github.com/Ezuharad/scriptable-mock) next to this folder.

```sh
npm install
npx playwright install chromium   # one time
npm run mock                      # try it at http://localhost:4175
npm test                          # build, type check and tests
npm run sign                      # sign dist/ for a release
npm run screenshots               # every screen, light and dark, in screenshots/
```

In the mock, or with a keyboard: Ctrl+Z and Ctrl+Y undo and redo logging and answers, Escape closes a sheet, the arrow keys change History's month or the Journal's day, and the keypads take typed numbers and Enter.

| | |
|---|---|
| `src/installer/` | The installer |
| `src/shared/` | Quota and streak rules, data model |
| `src/page/` | The app inside the web view |
| `src/script/` | The Scriptable side: files, the web view, widgets, Shortcuts, name and version |
| `scripts/` | Build, comment stripper, screenshots |
| `mock/` | This app's part of the shared interactive mock |

### Releasing

Bump `VERSION` (`src/script/config.js`), `npm test`, `npm run sign`, commit (with `dist/` and its `.sig`), tag `vX.Y.Z` and push with the tag. `.github/workflows/release.yml` checks that the file is built from that commit, matches the tag and is signed, then makes the release that Software Update downloads. Signing works as in [Gudget](https://github.com/Ezuharad/envelope-budget#releasing), with the same keys: they stay on the owner's computer.
