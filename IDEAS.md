# Functionality brainstorm

Proposals, not decisions. Move things to "Decided" as they're settled.

## Decided
- (nothing yet)

## Open questions
1. What is it for: balancing life, billable work, or habits?
2. Track the whole day (gaps matter), or only chosen activities?
3. Budgets per week, per day, or a choice for each activity?
4. One timer at a time, or can activities overlap?

## Proposed first version
- **Activities:** a name, a color and an optional time budget. Each is either a limit
  ("at most 5h of games") or a goal ("at least 4h of exercise"), with a bar and pace color.
- **Timer:** tap an activity to start it, tap another to switch, tap again to stop.
  Only the start time is saved, so it stays right while the app is closed.
- **Log:** every entry, newest first. Add by hand, edit, split, delete to Trash.
- **Forgotten timers:** a notification after a set length, and "when did you really stop?"
- **History:** totals by week and month, a calendar, and a breakdown by activity.
- **Widget:** the running activity with a live clock, plus what's left this week.

## Later
- Starting and stopping from Shortcuts: NFC tag, arriving somewhere, a Focus turning on.
- An Inbox of calendar events to sort into activities (Gudget's bank import, for time).
- Remembered events: "Standup" always goes to Work.
- Gaps: untracked stretches of the day, to fill in.
- CSV export.

## Limits of Scriptable
- Nothing runs in the background, so timers are worked out from the saved start time.
- Widget buttons can't act in place: tapping a widget opens Scriptable.
- No Live Activities or Dynamic Island.
- It can't read Screen Time.
