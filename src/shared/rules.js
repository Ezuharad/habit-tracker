// The rules of quotas and streaks, and how amounts are written. No DOM, no
// Scriptable APIs, so a widget can use them too.
//
// Days are "2026-11-20" in the data and whole day numbers in calculations
// (days since 1970-01-01), so clock changes can't shift them.

/** @typedef {import("./types").Habit} Habit */
/** @typedef {import("./types").Data} Data */
/** @typedef {import("./types").Per} Per */

export const pad = n => String(n).padStart(2, "0");
const DAY = 86400000;

/** @param {string} s "2026-11-20" → day number */
export function dayNum(s) {
  const [y, m, d] = s.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
/** Day number → "2026-11-20". @param {number} n */
export const ymd = n => new Date(n * DAY).toISOString().slice(0, 10);
/** The local day a moment falls on. @param {number} ts */
export function dayOf(ts) {
  const d = new Date(ts);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}
/** 0 Sunday … 6 Saturday (1970-01-01 was a Thursday). @param {number} n */
export const weekday = n => (((n + 4) % 7) + 7) % 7;

/**
 * The first and last day of the day, week or month that `n` is in.
 * @param {number} n @param {Per} per @param {number} weekStart @returns {[number, number]}
 */
export function periodOf(n, per, weekStart = 0) {
  if (per === "day") return [n, n];
  if (per === "week") { const s = n - ((weekday(n) - weekStart + 7) % 7); return [s, s + 6]; }
  const d = new Date(n * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth();
  return [Math.round(Date.UTC(y, m, 1) / DAY), Math.round(Date.UTC(y, m + 1, 0) / DAY)];
}

export const round = v => Math.round(v * 100) / 100;
/** How much was done from day `a` to day `b`. @param {Habit} h */
export function totalIn(h, a, b) {
  let t = 0;
  if (b - a > 60) { for (const k in h.days) { const n = dayNum(k); if (n >= a && n <= b) t += h.days[k]; } }
  else for (let n = a; n <= b; n++) t += h.days[ymd(n)] || 0;
  return round(t);
}

/** The quota in effect on day `n` (the first one for days before it). @param {Habit} h */
export function quotaAt(h, n) {
  let q = h.quotas[0];
  for (const x of h.quotas) if (dayNum(x.from) <= n) q = x;
  return q;
}
/** What a quota counts from day `a` to `b`: how much was done, or the days on which enough was. @param {Habit} h @param {import("./types").Quota} q */
export function doneIn(h, q, a, b) {
  if (!q.each) return totalIn(h, a, b);
  let days = 0;
  for (let n = a; n <= b; n++) if ((h.days[ymd(n)] || 0) >= q.each) days++;
  return days;
}
/** @param {Habit} h */
export const quotaNow = h => h.quotas[h.quotas.length - 1];

/** What a tap on the habit adds; 0 if it asks for an amount. @param {Pick<Habit, "tap" | "count">} h */
export const tapAdds = h => h.tap ?? (h.count === "times" ? 1 : 0);

/** Whether a vacation that protects the habit touches these days. @param {Data} data @param {Habit} h */
export const onVacation = (data, h, a, b) =>
  data.vacations.some(v => v.habits.includes(h.id) && dayNum(v.from) <= b && dayNum(v.to) >= a);

/** Whether `total` is a success. @param {Habit} h */
const succeeds = (h, total, amount) => h.kind === "build" ? total >= amount : total <= amount;

/**
 * The current period: how much of the quota is done.
 * @param {Data} data @param {Habit} h @param {number} today
 */
export function progress(data, h, today) {
  const q = quotaNow(h), [start, end] = periodOf(today, q.per, data.settings.weekStart || 0);
  const total = doneIn(h, q, start, end), now = h.days[ymd(today)] || 0;
  // A day under way fills its part of the bar.
  const part = q.each && now < q.each ? now / q.each : 0;
  return {
    total, amount: q.amount, per: q.per, start, end,
    /** What makes a day count, and what today has, if the quota is in days. */
    each: q.each, now,
    vacation: onVacation(data, h, start, end),
    /** build: the quota is filled. */
    filled: h.kind === "build" && total >= q.amount,
    /** break: over the quota. */
    over: h.kind === "break" && total > q.amount,
    frac: q.amount > 0 ? Math.min(1, (total + part) / q.amount) : total > 0 ? 1 : 0,
  };
}

/**
 * The streak: how many periods in a row (days, weeks or months, as the quota
 * is) went well.
 *
 *  • A build habit's current period counts as soon as the quota is filled,
 *    and can't break the streak until it's over.
 *  • A break habit's period counts once it's over; going over the quota
 *    breaks the streak at once.
 *  • A period a vacation touches is skipped if it didn't go well.
 *  • A period is judged by the quota in effect on its last day, so changing
 *    the amount never rewrites earlier periods. Changing between days, weeks
 *    and months starts a new streak: they can't be counted together.
 *
 * `good` of `of` finished periods went well (skipped ones aren't counted,
 * nor a build habit's first one if it began before the habit did).
 *
 * @param {Data} data @param {Habit} h @param {number} today
 * @returns {{ now: number, best: number, good: number, of: number, per: Per }}
 */
export function streak(data, h, today) {
  const per = quotaNow(h).per, ws = data.settings.weekStart || 0;
  let i = h.quotas.length - 1;
  while (i > 0 && h.quotas[i - 1].per === per) i--;
  let first = dayNum(h.quotas[i].from);
  // Days filled in from before the habit was added count too.
  if (i === 0) for (const k in h.days) first = Math.min(first, dayNum(k));
  let now = 0, best = 0, good = 0, of = 0;
  for (let [a, b] = periodOf(first, per, ws); a <= today; [a, b] = periodOf(b + 1, per, ws)) {
    const current = b >= today;
    const q = quotaAt(h, b), ok = succeeds(h, doneIn(h, q, a, b), q.amount);
    if (ok) {
      if (current && h.kind === "break") continue;   // not over yet
      now++; good++; of++;
      best = Math.max(best, now);
    } else {
      if (current && h.kind === "build") continue;   // still time
      if (onVacation(data, h, a, b)) continue;
      if (h.kind === "build" && a < first) continue;
      now = 0; of++;
    }
  }
  return { now, best, good, of, per };
}

/**
 * Whether the week from day `a` to `b` met a weekly quota, for the calendar's
 * check: filled, or over and within the quota for a habit to break.
 * @param {Habit} h @param {number} a @param {number} b @param {number} today
 */
export function weekMet(h, a, b, today) {
  const q = quotaAt(h, b);
  let first = dayNum(h.quotas[0].from);
  for (const k in h.days) first = Math.min(first, dayNum(k));
  if (q.per !== "week" || b < first || a > today || (h.kind === "break" && b >= today)) return false;
  return succeeds(h, doneIn(h, q, a, b), q.amount);
}

// ------------------------------------------------------------------ words
/** "1h 30m", "45m", "2h". @param {number} min */
export function hm(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}
export const commas = v => { const [i, d] = String(round(v)).split("."); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (d ? "." + d : ""); };
/** An amount without its unit ("40", "1h 30m"). @param {Habit} h @param {number} v */
export const num = (h, v) => h.count === "time" ? hm(v) : commas(v);
/** An amount with its unit ("40 pages", "1h 30m", "3 times"). @param {Habit} h @param {number} v */
export const amountText = (h, v) => h.count === "time" ? hm(v) : `${commas(v)} ${h.count === "custom" ? h.unit : v === 1 ? "time" : "times"}`;
/** A quota in words: "100 pages a week", "30m a day, 3 days a week". @param {Habit} h @param {import("./types").Quota} q */
export const quotaText = (h, q) => q.each ? `${amountText(h, q.each)} a day, ${periods(q.amount, "day")} a ${q.per}` : `${amountText(h, q.amount)} a ${q.per}`;
/** "2 of 3 this week", "40 of 100 pages this week", "1h of 2h today", "1 of 3 days · 20m of 30m today". @param {Habit} h */
export function progressText(h, p) {
  const when = p.per === "day" ? "today" : `this ${p.per}`;
  const unit = h.count === "custom" ? ` ${h.unit}` : "";
  if (p.each) return `${p.total} of ${periods(p.amount, "day")} · ${num(h, p.now)} of ${num(h, p.each)}${unit} today`;
  return p.amount === 0 ? `${p.total ? num(h, p.total) + unit : "None"} ${when}` : `${num(h, p.total)} of ${num(h, p.amount)}${unit} ${when}`;
}
/** The same, short, for widgets: "2/3", "1h/2h"; "0" with a quota of 0; "1/3 days". @param {Habit} h */
export const progressShort = (h, p) => p.each ? `${p.total}/${periods(p.amount, "day")}` : p.amount === 0 ? num(h, p.total) : `${num(h, p.total)}/${num(h, p.amount)}`;
/** The ids of the options in a choice's answer, one or several. @param {any} v @returns {string[]} */
export const picked = v => Array.isArray(v) ? v : v === undefined || v === null ? [] : [v];
/** A time of day, from minutes since midnight: ["11:40", "PM"]. @param {number} v @returns {[string, string]} */
export function timeParts(v) {
  const m = ((Math.round(v) % 1440) + 1440) % 1440, h = Math.floor(m / 60);
  return [`${h % 12 || 12}:${pad(m % 60)}`, h < 12 ? "AM" : "PM"];
}
export const timeText = v => timeParts(v).join(" ");
/** The same, short: "11:40p", "7a". @param {number} v */
export const timeShort = v => { const [t, half] = timeParts(v); return t.replace(":00", "") + half[0].toLowerCase(); };
/** The minutes from a span's start to its end; null until it has both. @param {import("./types").Span} s */
export const spanOf = s => s.from === undefined || s.to === undefined ? null : (s.to - s.from + 1440) % 1440;
const spanText = s => { const t = spanOf(s); return t !== null ? `${timeText(s.from)} – ${timeText(s.to)} · ${hm(t)}` : s.from !== undefined ? `From ${timeText(s.from)}` : `Until ${timeText(s.to)}`; };
/**
 * Times of day as numbers that can be averaged and compared: they start after
 * the longest stretch of the day without any, and go past 1440 for ones after
 * midnight, so 11:30 PM and 12:30 AM are an hour apart.
 * @param {number[]} times
 */
export function unroll(times) {
  const s = [...times].sort((a, b) => a - b);
  let start = 0, gap = -1;
  s.forEach((t, i) => { const g = i ? t - s[i - 1] : t + 1440 - s[s.length - 1]; if (g > gap) { gap = g; start = t; } });
  return times.map(t => t < start ? t + 1440 : t);
}
/** A journal answer in words. @param {import("./types").Question} q @param {import("./types").Answer} v */
export const answerText = (q, v) => q.type === "yesno" ? (v ? "Yes" : "No")
  : q.type === "choice" ? q.options.filter(o => picked(v).includes(o.id)).map(o => o.name).join(", ")
  : q.type === "time" ? (q.span ? spanText(v) : timeText(/** @type {number} */ (v)))
  : q.type === "number" && q.unit ? `${v} ${q.unit}` : String(v);
/**
 * A box and whisker plot of some numbers: the middle half and the median, with
 * whiskers to the furthest numbers within 1.5 times the box's width of it;
 * `out` are the ones beyond.
 * @param {number[]} nums
 */
export function boxOf(nums) {
  const s = [...nums].sort((x, y) => x - y);
  const at = p => { const i = (s.length - 1) * p, k = Math.floor(i); return s[k] + ((s[k + 1] ?? s[k]) - s[k]) * (i - k); };
  const q1 = at(.25), q3 = at(.75), reach = 1.5 * (q3 - q1), near = s.filter(x => x >= q1 - reach && x <= q3 + reach);
  return { q1, median: at(.5), q3, from: near[0], to: near[near.length - 1], out: s.filter(x => x < near[0] || x > near[near.length - 1]) };
}
/** Times (in minutes) to mark an axis with, on quarters, halves or whole hours. @param {number} low @param {number} high */
export function timeTicks(low, high) {
  if (low === high) { low -= 30; high += 30; }
  const step = [15, 30, 60, 120, 180, 240, 360].find(x => x >= (high - low) / 4) || 480, a = Math.floor(low / step), b = Math.ceil(high / step);
  return Array.from({ length: b - a + 1 }, (_, i) => (a + i) * step);
}
/** Round numbers to mark an axis with, from at or below `low` to at or above `high`. @param {number} low @param {number} high */
export function ticks(low, high) {
  if (low === high) { low = Math.max(0, low - 1); high += 1; }
  const rough = (high - low) / 4, ten = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 5, 10].map(x => x * ten).find(x => x >= rough * .999);
  const a = Math.floor(low / step + 1e-9), b = Math.ceil(high / step - 1e-9);
  return Array.from({ length: b - a + 1 }, (_, i) => Math.round((a + i) * step * 1e6) / 1e6);
}
/**
 * A question's answers from day `a` to `b`: the average, lowest and highest
 * of numbers, ranges and times (unrolled) or the time between two, or how many days had each option (options since
 * removed only if they were picked then). `n` is the days answered.
 * @param {import("./types").Question} q @param {number} a @param {number} b
 */
export function summary(q, a, b) {
  const all = Object.keys(q.answers).filter(k => dayNum(k) >= a && dayNum(k) <= b).map(k => q.answers[k]), n = all.length;
  /** @type {{ n: number, avg?: number, low?: number, high?: number, nums?: number[], counts?: { key: string, name: string, days: number }[] }} */
  const out = { n };
  if (!n || q.type === "text") return out;
  if (q.type === "time") {
    const nums = q.span ? all.map(spanOf).filter(x => x !== null) : unroll(all.map(Number));
    if (!nums.length) return out;
    return { n: nums.length, avg: Math.round(nums.reduce((x, y) => x + y, 0) / nums.length), low: Math.min(...nums), high: Math.max(...nums), nums };
  }
  if (q.type === "range" || q.type === "number") {
    const nums = all.map(Number);
    return { n, avg: Math.round(nums.reduce((x, y) => x + y, 0) / n * 10) / 10, low: Math.min(...nums), high: Math.max(...nums), nums };
  }
  const yes = all.filter(v => v === true).length;
  out.counts = q.type === "yesno" ? [{ key: "true", name: "Yes", days: yes }, { key: "false", name: "No", days: n - yes }]
    : q.options.map(o => ({ key: o.id, name: o.name, gone: o.gone, days: all.filter(v => picked(v).includes(o.id)).length }))
      .filter(x => x.days || !x.gone).map(({ key, name, days }) => ({ key, name, days }));
  return out;
}
/** "5 weeks", "1 day". @param {number} n @param {Per} per */
export const periods = (n, per) => `${commas(n)} ${per}${n === 1 ? "" : "s"}`;

// Habit colours (CSS variables --c-<name> in page/styles.css).
export const COLORS = ["green", "blue", "orange", "purple", "teal", "pink", "indigo", "yellow", "mint", "red", "brown", "gray"];
