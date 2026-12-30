// Quotas and streaks (src/shared/rules.js), without a browser.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const esbuild = require("esbuild");
const { SRC_DIR } = require("../scripts/build");
const { d } = require("./fixtures");

const m = { exports: {} };
new Function("module", "exports", esbuild.buildSync({ entryPoints: [path.join(SRC_DIR, "shared", "rules.js")], bundle: true, format: "cjs", write: false }).outputFiles[0].text)(m, m.exports);
const r = m.exports;

const T = r.dayNum(d(20));   // Friday, Nov 20, 2026
const habit = (kind, amount, per, days, more = {}) => ({ id: "h", name: "x", kind, count: "times", color: "green", created: d(1), quotas: [{ from: d(1), amount, per }], days, ...more });
const data = (h, vacations = [], settings = {}) => ({ version: 1, habits: [h], vacations, settings });
const streak = (h, today = T, v, s) => { const { now, best } = r.streak(data(h, v, s), h, today); return [now, best]; };
const vac = (from, to) => [{ id: "v", from, to, habits: ["h"] }];

test("days and periods, with either first day of the week and month lengths", () => {
  assert.equal(r.ymd(T), "2026-11-20");
  assert.equal(r.weekday(T), 5);
  assert.deepEqual(r.periodOf(T, "week", 0).map(r.ymd), [d(15), d(21)]);
  assert.deepEqual(r.periodOf(T, "week", 1).map(r.ymd), [d(16), d(22)]);
  assert.deepEqual(r.periodOf(r.dayNum(d(15)), "week", 1).map(r.ymd), [d(9), d(15)]);
  assert.deepEqual(r.periodOf(r.dayNum("2028-02-10"), "month").map(r.ymd), ["2028-02-01", "2028-02-29"]);
  assert.equal(r.dayOf(new Date(2026, 10, 20, 23, 59).getTime()), T);
  assert.equal(r.dayOf(new Date(2026, 10, 20, 0, 0).getTime()), T);
});

test("build: weeks in a row; the current week can add but not break", () => {
  const h = habit("build", 2, "week", { [d(2)]: 2, [d(9)]: 1, [d(14)]: 1 });
  assert.deepEqual(streak(h), [2, 2]);
  h.days[d(20)] = 2;
  assert.deepEqual(streak(h), [3, 3], "counts as soon as it's filled");
  delete h.days[d(20)];
  assert.deepEqual(streak(h, T + 2), [0, 2], "the week ended unfilled; the best stays");
});

test("build: the first week, already under way when the habit was added, isn't a miss", () => {
  const h = habit("build", 3, "week", {}, { created: d(12), quotas: [{ from: d(12), amount: 3, per: "week" }] });
  assert.equal(r.streak(data(h), h, T).of, 0);
  assert.equal(r.streak(data(h), h, T + 2).of, 1);
});

test("break: grows when a period ends, breaks at once, and at the quota is fine", () => {
  const quit = habit("break", 0, "day", {}, { created: d(10), quotas: [{ from: d(10), amount: 0, per: "day" }] });
  assert.deepEqual(streak(quit), [10, 10]);
  quit.days[d(20)] = 1;
  assert.deepEqual(streak(quit), [0, 10]);
  assert.deepEqual(streak(quit, T + 1), [0, 10]);
  assert.deepEqual(streak(quit, T + 2), [1, 10]);
  assert.deepEqual(streak(habit("break", 2, "week", { [d(3)]: 2, [d(16)]: 2 })), [2, 2]);
  assert.deepEqual(streak(habit("break", 2, "week", { [d(3)]: 2, [d(16)]: 3 })), [0, 2]);
});

test("vacations: a missed period is skipped, one that went well still counts", () => {
  const h = habit("build", 1, "week", { [d(2)]: 1, [d(17)]: 1 });
  assert.deepEqual(streak(h), [1, 1], "the week of the 8th was missed");
  assert.deepEqual(streak(h, T, vac(d(14), d(14))), [2, 2], "one day of vacation protects its week");
  assert.deepEqual(streak(h, T, vac(d(1), d(21))), [2, 2]);
  assert.deepEqual(streak(h, T, [{ id: "v", from: d(8), to: d(14), habits: ["other"] }]), [1, 1], "only the habits picked");
  const quit = habit("break", 0, "day", { [d(12)]: 1 });
  assert.deepEqual(streak(quit), [7, 11]);
  assert.deepEqual(streak(quit, T, vac(d(12), d(12))), [18, 18]);
});

test("changing the amount leaves earlier periods as they were", () => {
  const h = habit("break", 5, "day", { [d(3)]: 5, [d(10)]: 4 });
  h.quotas.push({ from: d(15), amount: 0, per: "day" });
  assert.deepEqual(streak(h), [19, 19]);
  h.days[d(16)] = 1;
  assert.deepEqual(streak(h), [3, 15]);
  // Within a week, the newest amount counts for all of it.
  const b = habit("build", 5, "week", { [d(16)]: 2 });
  b.quotas.push({ from: d(19), amount: 2, per: "week" });
  assert.deepEqual(streak(b), [1, 1]);
});

test("changing days to weeks starts a new streak", () => {
  const h = habit("build", 1, "day", Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map(n => [d(n), 1])));
  assert.deepEqual(streak(h, T - 2), [17, 17]);
  h.quotas.push({ from: d(18), amount: 3, per: "week" });
  assert.deepEqual(streak(h), [1, 1], "this week has 3 already");
});

test("days filled in from before the habit was added count", () => {
  const h = habit("build", 1, "week", { [d(3)]: 1, [d(10)]: 1 }, { created: d(16), quotas: [{ from: d(16), amount: 1, per: "week" }] });
  assert.deepEqual(streak(h), [2, 2]);
});

test("months and Monday weeks", () => {
  assert.deepEqual(streak(habit("build", 2, "month", { "2026-09-30": 2, "2026-10-01": 1, "2026-10-31": 1 })), [2, 2]);
  const h = habit("build", 1, "week", { [d(8)]: 1, [d(16)]: 1 });
  assert.deepEqual(streak(h), [2, 2]);
  assert.deepEqual(streak(h, T, [], { weekStart: 1 }), [1, 1], "the 8th is a Sunday: the week before");
});

test("words", () => {
  assert.deepEqual([0, 45, 60, 90, 1500].map(r.hm), ["0m", "45m", "1h", "1h 30m", "25h"]);
  assert.equal(r.amountText({ count: "custom", unit: "pages" }, 1234.5), "1,234.5 pages");
  assert.equal(r.amountText({ count: "times" }, 1), "1 time");
  const h = habit("break", 0, "day", {});
  assert.equal(r.progressText(h, r.progress(data(h), h, T)), "None today");
});

test("score: a week or month against the quota, by days or weeks that went well, or only the amount", () => {
  const W = r.periodOf(T, "week"), M = r.periodOf(T, "month");
  const sc = (h, view, [a, b], v) => { const x = r.score(data(h, v), h, view, a, b, T); return [x.state, r.scoreText(h, x)]; };
  assert.deepEqual(sc(habit("build", 3, "week", { [d(16)]: 2 }), "week", W), ["part", "2 of 3 times"]);
  assert.deepEqual(sc(habit("break", 1, "week", { [d(16)]: 2 }), "week", W), ["over", "2 of 1 time"]);
  // Daily, this week: 15–19 are over, today isn't, tomorrow is to come.
  assert.deepEqual(sc(habit("build", 1, "day", { [d(16)]: 1, [d(20)]: 1 }), "week", W), ["part", "2 of 7 days"]);
  assert.deepEqual(sc(habit("break", 0, "day", { [d(16)]: 1 }), "week", W), ["part", "4 of 7 days"]);
  assert.deepEqual(sc(habit("break", 0, "day", {}), "week", [W[0] - 7, W[1] - 7]), ["good", "7 of 7 days"]);
  assert.deepEqual(sc(habit("build", 1, "day", {}), "week", [W[0] - 7, W[1] - 7], vac(d(8), d(14))), ["none", "Vacation"]);
  // Weekly in a month: the weeks ending in November (7, 14, 21, 28).
  assert.deepEqual(sc(habit("build", 1, "week", { [d(3)]: 1, [d(18)]: 1 }), "month", M), ["part", "2 of 4 weeks"]);
  assert.deepEqual(sc(habit("build", 9, "month", { [d(16)]: 2 }), "week", W), ["amount", "2 times"]);
  assert.deepEqual(sc(habit("build", 9, "month", {}), "month", r.periodOf(T - 40, "month")), ["none", "Not added yet"]);
});
