// Logging a habit from outside the app: a widget's +, or a Shortcut's text.
// No DOM, no Scriptable APIs.
import { amountText, progress, progressText, round, tapAdds, ymd } from "./rules.js";

/** @typedef {import("./types").Habit} Habit */
/** @typedef {import("./types").Data} Data */

/**
 * Add `v` to a day. Returns what changed, for the app's Undo.
 * @param {Habit} h @param {number} day @param {number} v
 */
export function addDay(h, day, v) {
  const was = h.days[ymd(day)] || 0, now = round(was + v);
  h.days[ymd(day)] = now;
  return { id: h.id, day, was, now };
}

// "20", "1.5", "1,5"; for time also "1h 30m", "2h", "45m" (minutes on their
// own). null if it isn't an amount.
function readAmount(h, s) {
  if (h.count === "time") {
    const m = s.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?$/i);
    if (m && (m[1] || m[2])) return Number(m[1] || 0) * 60 + Number(m[2] || 0);
  }
  if (!/^\d+(?:[.,]\d+)?$/.test(s)) return null;
  const n = round(Number(s.replace(",", ".")));
  return h.count === "custom" || n % 1 === 0 ? n : null;
}

/**
 * Log what a Shortcut says: "Exercise" (what a tap adds) or "Reading 20".
 * `say` is the answer for the Shortcut; `logged` whether anything changed.
 * @param {Data} data @param {string} text @param {number} today
 * @returns {{ logged: boolean, say: string }}
 */
export function logText(data, text, today) {
  const t = text.trim().replace(/\s+/g, " "), low = t.toLowerCase();
  const no = say => ({ logged: false, say });
  if (!t) return no("Which habit?");
  // The longest name that fits: "Read 2" could be a habit of its own.
  const h = data.habits.filter(x => { const n = x.name.toLowerCase(); return low === n || low.startsWith(n + " "); })
    .sort((a, b) => b.name.length - a.name.length)[0];
  if (!h) return no(`No habit named “${t}”`);
  const rest = t.slice(h.name.length).trim();
  const v = rest ? readAmount(h, rest) : tapAdds(h);
  if (v === null) return no(`“${rest}” isn't an amount for ${h.name}`);
  if (!v) return no(rest ? "Nothing to add" : `How much? For example “${h.name} ${h.last ? amountText(h, h.last).split(h.count === "time" ? "\n" : " ")[0] : 10}”`);
  addDay(h, today, v);
  if (rest) h.last = v;
  return { logged: true, say: `${h.name} · ${progressText(h, progress(data, h, today))}` };
}
