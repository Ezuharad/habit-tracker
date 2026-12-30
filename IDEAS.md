# Functionality brainstorm

"Decided" is the owner's; everything else is a proposal.

## Decided
- A habit tracker. Each habit is a quota.
- Two kinds: **build** (fill the quota) and **break** (try not to fill it).
- **Habits tab:** add, edit and delete habits.
- **History tab:** habits across a calendar.
- No log of entries: past events rarely need checking or editing.
- Streaks instead of pace, with some way to protect them for vacations.
- First habits: exercising, reading, cooking for myself.

## Proposed details
- **Quota:** a number of times, or an amount with a unit (pages, minutes), per day, week or month.
- **Logging:** tap a habit to add one; hold it to edit.
- **Fixing a mistake:** undo right after a tap; later, tap a day in History to change its count.
- **Streaks:** count periods in a row (weeks, for a weekly quota), not days.
  - Build: grows when the quota is filled. The current period can't break it until it ends.
  - Break: grows when a period ends within the quota. Going over breaks it right away.
- **Vacation:** pick dates, for all habits or some. Periods it touches are skipped: they neither
  grow nor break a streak, unless the quota was filled anyway. Can be set afterwards.
- **Widget:** each habit's bar and streak, or one habit chosen with the Parameter.

## Open questions
1. How is reading counted: times, minutes or pages?
2. Which habits to break?
3. Is vacation enough, or also earned "freezes" that save a missed week by themselves?
4. Name (Gabit?)

## Later
- A timer for habits counted in minutes.
- Logging from Shortcuts: a Home Screen button, an NFC tag, arriving somewhere.
- Filling from Apple Health (workouts), passed along by a Shortcut.
- A reminder when a streak is about to break.

## Limits of Scriptable
- Nothing runs in the background by itself.
- Tapping a widget opens Scriptable; it can't log in place.
- It can't read Apple Health directly, only through a Shortcut.
