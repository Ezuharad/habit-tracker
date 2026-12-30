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

- Habits can have time quotas too.

## Built (0.1.0)
Habits and History tabs, streaks, vacations, and a timer for time quotas. How it works is in
README.md; the exact rules are in CLAUDE.md. Details chosen while building, open to change:
- Changing a habit between days, weeks and months starts its streak over (it asks first).
- The first week isn't a miss if the habit was added partway through it.
- On vacation, a period that goes well anyway still counts, for both kinds of habit.

Added in 0.2.0, both asked for by the owner: rearranging like Gudget, and what a tap does set per habit.

## Next
- Widget: each habit's bar and streak, or one habit chosen with the Parameter.
- Name (the owner is thinking about it). Change NAME and FOLDER in src/script/config.js, and
  mock/plugin.js, before it goes on a phone.
- Installer, Software Update and releases, like Gudget.

## Later
- Logging from Shortcuts: a Home Screen button, an NFC tag, arriving somewhere.
- Filling from Apple Health (workouts), passed along by a Shortcut.
- A reminder when a streak is about to break.

## Limits of Scriptable
- Nothing runs in the background by itself.
- Tapping a widget opens Scriptable; it can't log in place.
- It can't read Apple Health directly, only through a Shortcut.
