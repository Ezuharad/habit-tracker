// Sample data for tests and screenshots, relative to a fixed "today".

// Friday, November 20, 2026, noon (local time). Its week is Sun 15 – Sat 21.
const FIXED_NOW = new Date(2026, 10, 20, 12, 0, 0).getTime();
const d = (day, month = 11) => `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

function makeData() {
  const habit = (id, name, kind, count, color, amount, per, days, more = {}) =>
    ({ id, name, kind, count, color, created: d(1), quotas: [{ from: d(1), amount, per }], days, ...more });
  return {
    version: 1,
    habits: [
      // Weeks: Nov 1–7: 3, 8–14: 3, this one: 2 of 3.
      habit("h1", "Exercise", "build", "times", "green", 3, "week", { [d(2)]: 1, [d(4)]: 1, [d(6)]: 1, [d(9)]: 1, [d(10)]: 2, [d(16)]: 1, [d(18)]: 1 }),
      habit("h2", "Reading", "build", "custom", "blue", 100, "week", { [d(3)]: 120, [d(17)]: 40 }, { unit: "pages", last: 20 }),
      // Filled this week.
      habit("h3", "Guitar", "build", "time", "purple", 90, "week", { [d(15)]: 60, [d(19)]: 45 }, { last: 45 }),
      // A slip on the 12th: clean 13–19.
      habit("h4", "Smoking", "break", "times", "gray", 0, "day", { [d(12)]: 2 }),
      habit("h5", "Takeout", "break", "times", "pink", 2, "week", { [d(16)]: 1, [d(19)]: 1 }),
    ],
    vacations: [],
    settings: {},
  };
}
module.exports = { FIXED_NOW, d, makeData };
