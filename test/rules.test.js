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

test("weekMet: only weekly quotas, by the quota at the time, and breaking only once the week is over", () => {
  const W = r.periodOf(T, "week"), last = W.map(n => n - 7), met = (h, w) => r.weekMet(h, w[0], w[1], T);
  assert.equal(met(habit("build", 1, "week", { [d(16)]: 1 }), W), true);
  assert.equal(met(habit("build", 2, "week", { [d(16)]: 1 }), W), false);
  assert.equal(met(habit("build", 1, "day", { [d(16)]: 1 }), W), false);
  const b = habit("break", 1, "week", { [d(10)]: 1 });
  assert.equal(met(b, W), false); assert.equal(met(b, last), true);
  assert.equal(met(b, W.map(n => n - 28)), false, "before the habit");
  b.quotas.push({ from: d(15), amount: 0, per: "week" }); assert.equal(met(b, last), true);
});

test("answerText: every type in words", () => {
  const q = (type, more) => ({ type, ...more });
  assert.equal(r.answerText(q("range", { min: 1, max: 5 }), 4), "4");
  assert.equal(r.answerText(q("number", { unit: "hours" }), 7.5), "7.5 hours");
  assert.equal(r.answerText(q("yesno"), false), "No");
  assert.equal(r.answerText(q("choice", { options: [{ id: "a", name: "Calm", gone: true }] }), "a"), "Calm");
});

test("summary: a question's answers within some days", () => {
  const a = r.dayNum(d(1)), b = r.dayNum(d(30)), sum = q => r.summary(q, a, b);
  assert.deepEqual(sum({ type: "number", answers: { [d(2)]: 7, [d(3)]: 8, [d(4)]: 8, "2026-10-31": 1 } }), { n: 3, avg: 7.7, low: 7, high: 8, nums: [7, 8, 8] });
  assert.deepEqual(sum({ type: "yesno", answers: { [d(2)]: true, [d(3)]: false, [d(4)]: true } }).counts.map(x => [x.name, x.days]), [["Yes", 2], ["No", 1]]);
  const options = [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C", gone: true }, { id: "e", name: "E", gone: true }];
  assert.deepEqual(sum({ type: "choice", many: true, options, answers: { [d(2)]: ["a", "c"], [d(3)]: ["a"] } }).counts.map(x => [x.name, x.days]), [["A", 2], ["B", 0], ["C", 1]]);
  assert.deepEqual(sum({ type: "text", answers: { [d(2)]: "x" } }), { n: 1 });
  assert.deepEqual(sum({ type: "range", min: 1, max: 5, answers: {} }), { n: 0 });
});

test("boxOf and ticks: the box and whisker plot of a month's numbers", () => {
  assert.deepEqual(r.boxOf([5, 1, 3, 2, 4]), { q1: 2, median: 3, q3: 4, from: 1, to: 5, out: [] });
  assert.deepEqual(r.boxOf([1, 2, 3, 4, 30]), { q1: 2, median: 3, q3: 4, from: 1, to: 4, out: [30] });
  assert.deepEqual(r.boxOf([7, 7, 7, 7, 7]), { q1: 7, median: 7, q3: 7, from: 7, to: 7, out: [] });
  assert.deepEqual(r.ticks(5.5, 8.5), [5, 6, 7, 8, 9]);
  assert.deepEqual(r.ticks(0, 1), [0, .5, 1]);
  assert.deepEqual(r.ticks(7, 7), [6, 6.5, 7, 7.5, 8]);
  assert.deepEqual(r.ticks(3200, 12345.5), [0, 5000, 10000, 15000]);
});

test("days a week: a day counts once it has enough, and the weeks make the streak", () => {
  const h = habit("build", 3, "week", { [d(2)]: 30, [d(4)]: 45, [d(6)]: 30, [d(9)]: 90, [d(10)]: 29, [d(16)]: 30, [d(18)]: 30, [d(20)]: 15 },
    { count: "time", quotas: [{ from: d(1), amount: 3, per: "week", each: 30 }] });
  assert.deepEqual(streak(h), [0, 1], "90 minutes in one day is one day, and 29 isn't enough");
  const p = r.progress(data(h), h, T);
  assert.equal(r.progressText(h, p), "2 of 3 days · 15m of 30m today"); assert.equal(r.progressShort(h, p), "2/3 days");
  assert.equal(p.filled, false); assert.equal(p.frac.toFixed(3), "0.833");
  h.days[d(20)] = 30; assert.deepEqual(streak(h), [1, 1]); assert.equal(r.progress(data(h), h, T).filled, true);
  assert.equal(r.weekMet(h, r.dayNum(d(1)), r.dayNum(d(7)), T), true); assert.equal(r.weekMet(h, r.dayNum(d(8)), r.dayNum(d(14)), T), false);
  assert.equal(r.quotaText(h, h.quotas[0]), "30m a day, 3 days a week");
  // Weeks before the change keep their own quota.
  h.quotas.unshift({ from: d(1), amount: 100, per: "week" }); h.quotas[1].from = d(15);
  assert.deepEqual(streak(h), [3, 3], "105m, 119m, then 3 days");
});

test("times: around midnight, spans, and their marks", () => {
  assert.deepEqual([0, 425, 720, 1420, 1500].map(r.timeText), ["12:00 AM", "7:05 AM", "12:00 PM", "11:40 PM", "1:00 AM"]);
  assert.deepEqual([0, 420, 1420].map(r.timeShort), ["12a", "7a", "11:40p"]);
  assert.equal(r.spanOf({ from: 1420, to: 425 }), 445); assert.equal(r.spanOf({ from: 540, to: 600 }), 60); assert.equal(r.spanOf({ from: 5 }), null);
  assert.deepEqual(r.unroll([1410, 30]), [1410, 1470]); assert.deepEqual(r.unroll([420, 400]), [420, 400]); assert.deepEqual(r.unroll([600]), [600]);
  const a = r.dayNum(d(1)), b = r.dayNum(d(30)), sum = (answers, more) => r.summary({ type: "time", ...more, answers }, a, b);
  assert.equal(r.timeText(sum({ [d(2)]: 1410, [d(3)]: 30 }).avg), "12:00 AM");
  const s = sum({ [d(2)]: { from: 1420, to: 425 }, [d(3)]: { from: 0, to: 455 }, [d(4)]: { from: 1400 } }, { span: true });
  assert.deepEqual([s.n, s.avg, s.low, s.high], [2, 450, 445, 455]);
  assert.deepEqual(sum({ [d(4)]: { from: 1400 } }, { span: true }).avg, undefined);
  assert.equal(r.answerText({ type: "time", span: true }, { from: 1420, to: 425 }), "11:40 PM – 7:05 AM · 7h 25m");
  assert.equal(r.answerText({ type: "time", span: true }, { to: 425 }), "Until 7:05 AM"); assert.equal(r.answerText({ type: "time" }, 0), "12:00 AM");
  assert.deepEqual(r.timeTicks(1385, 1475), [1380, 1410, 1440, 1470, 1500]); assert.deepEqual(r.timeTicks(420, 420), [390, 405, 420, 435, 450]);
});
