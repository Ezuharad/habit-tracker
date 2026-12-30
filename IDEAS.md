# Functionality brainstorm

"Decided" is the owner's; everything else is a proposal.

## Decided
- A habit tracker. Each habit is a quota.
- Two kinds: **build** (fill the quota) and **break** (try not to fill it).
- **Habits tab:** add, edit and delete habits.
- **History tab:** habits across a calendar.
- No log of entries: past events rarely need checking or editing.
- Streaks instead of pace, with some way to protect them for vacations.
- First habits: exercising, reading, cooking for myself. Example to break: smoking.
- Habits count times by default, or a custom unit (pages, minutes) with a number typed in.
- Vacations are the only streak protection; no earned freezes.
- It's a Scriptable app, like Gudget.

## Proposed details
- **Quota:** per day, week or month. A habit to break can have a quota of 0 (quitting).
- **Changing a quota:** applies from the current period on. Past periods keep the quota they had,
  so cutting down step by step (10 a day, then 5, then 0) doesn't rewrite old streaks.
- **Logging:** tap a habit to add one; with a custom unit, a tap asks for the number, starting
  from the last one entered. Hold a habit to edit it.
- **Fixing a mistake:** undo right after a tap; later, tap a day in History to change its count.
- **Streaks:** count periods in a row (weeks, for a weekly quota), not days.
  - Build: grows when the quota is filled. The current period can't break it until it ends.
  - Best streak is kept and shown, so a slip doesn't erase what was achieved.
  - Break: grows when a period ends within the quota. Going over breaks it right away.
- **Vacation:** pick dates and habits (habits to build are picked at first, habits to break aren't). Periods it touches are skipped: they neither
  grow nor break a streak, unless the quota was filled anyway. Can be set afterwards.
- **Widget:** each habit's bar and streak, or one habit chosen with the Parameter.

## Open questions
1. Name (the owner is thinking about it)

## Later
- A timer for habits counted in minutes.
- Logging from Shortcuts: a Home Screen button, an NFC tag, arriving somewhere.
- Filling from Apple Health (workouts), passed along by a Shortcut.
- A reminder when a streak is about to break.

## Limits of Scriptable
- Nothing runs in the background by itself.
- Tapping a widget opens Scriptable; it can't log in place.
- It can't read Apple Health directly, only through a Shortcut.
