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

Added in 0.3.0: widgets with a + (it opens the app to log), and logging from Shortcuts without the app.
Not tried on a phone yet: both, and what iOS does when a widget's + is tapped with the app already open.

0.4.0 added History by week and month; the owner had them removed in 0.5.0, for a check after each week.
History no longer moves when a habit is picked.

0.6.0 added the Journal, asked for by the owner: their own questions with range, choice, number, yes/no
or text answers, a tab of its own, and answers on History's calendar.

0.7.0: Choice questions can take several options, and tapping a day in History shows its journal answers.

0.8.0: the owner wanted the journal kept off the habits' calendar, with a calendar of its own (a switch in
History), and the tabs in the order Habits, History, Journal.

1.0.0: named Groutine by the owner, with an installer and Software Update like Gudget's.

1.1.0: "30 minutes, 3 days a week", which the owner couldn't set on the phone.

1.2.0: times in the Journal, one or a start and an end, for tracking sleep.

## Next
- Try it on the phone: widgets, Shortcuts, Software Update.

## Later
- A habit with a time as its goal ("in bed by 11 PM, 5 days a week"); sleep from Apple Health through a Shortcut.
- The same for habits to break ("at most 2 days a week").
- Journal: answering from a Shortcut.
- Filling from Apple Health (workouts), passed along by a Shortcut.
- Starting and stopping timers from Shortcuts ("Guitar start").
- A reminder when a streak is about to break.

## Limits of Scriptable
- Nothing runs in the background by itself.
- Tapping a widget opens Scriptable; it can't log in place.
- It can't read Apple Health directly, only through a Shortcut.
