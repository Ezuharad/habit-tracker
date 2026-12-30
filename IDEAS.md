# Functionality brainstorm

Proposals, not decisions, except under "Decided".

## Decided
- Quotas to fill are the core idea.

## Leaning toward
- A habit tracker instead of a time tracker (the first idea; see this file's git history).

## Open questions
1. Weekly quotas by default, with daily and monthly as choices?
2. Does extra carry over to the next week, or does every week start empty?
3. Habits to cut down on (limits) as well as quotas to fill?
4. Streaks: none, or counted in weeks filled?
5. Name (Gabit?)

## Proposed first version
- **Habits:** a name, a color and a quota: a number of times, minutes, or an amount with
  its own unit (pages, glasses), per day, week or month.
- **Logging:** tap a habit to add one (or its usual amount); hold for another amount or day.
- **Timer:** for habits counted in minutes. Only the start time is saved.
- **Pace:** the bar fills up, and turns orange when behind an even pace.
- **Log:** every entry, newest first, with edit and Trash.
- **History:** a calendar per habit, and how many weeks were filled.
- **Widget:** the habits' bars, or one habit chosen with the Parameter.

## Later
- Logging from Shortcuts: a Home Screen button, an NFC tag, arriving somewhere.
- Filling from Apple Health (steps, workouts, sleep), passed along by a Shortcut.
- Reminders only when behind pace.
- Pausing a habit (vacation, sick) without it counting as missed.
- Limits: "at most 3 takeouts a week".
- CSV export.

## Limits of Scriptable
- Nothing runs in the background by itself, so timers are worked out from the start time.
- Tapping a widget opens Scriptable; it can't log in place.
- It can't read Apple Health directly, only through a Shortcut.
