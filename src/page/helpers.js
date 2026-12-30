// Small helpers: escaping, looking things up, dates in words.
import { dayOf } from "../shared/rules.js";

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/**
 * The element an event happened on. Typed loosely, like $.
 * @param {Event} e @returns {any}
 */
export const targetOf = e => /** @type {any} */ (e.target);
/**
 * The first element matching `s`, in `r` (default: the whole page).
 * Typed loosely: callers know which kind of element they asked for.
 * @param {string} s @param {ParentNode} [r] @returns {any}
 */
export const $ = (s, r = document) => r.querySelector(s);

export const today = () => dayOf(Date.now());
/** A day number in words, e.g. words(n, { month: "short", day: "numeric" }). @param {number} n @param {Intl.DateTimeFormatOptions} o */
export const words = (n, o) => new Date(n * 86400000).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
/** "Today", "Yesterday" or "Fri, Nov 20". @param {number} n */
export const dayName = n => {
  const t = today();
  return n === t ? "Today" : n === t - 1 ? "Yesterday" : words(n, { weekday: "short", month: "short", day: "numeric" });
};
/** A typed number ("12", "1.5", "1,5"), at most 2 decimals; null if it isn't one. */
export function parseNum(s) {
  s = String(s || "").trim().replace(",", ".");
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? Math.round(parseFloat(s) * 100) / 100 : null;
}
