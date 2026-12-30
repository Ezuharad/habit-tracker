// Changing the data: how much was done on a day and journal answers (with undo and redo), a
// habit's quota, and the timer.
import { dayNum, quotaNow, ymd } from "../shared/rules.js";
import { save } from "./bridge.js";
import { data } from "./data.js";
import { today } from "./helpers.js";
import { render } from "./render.js";

/** @typedef {import("../shared/types").Habit} Habit */

/** @returns {Habit | undefined} */
export const habitById = id => data.habits.find(h => h.id === id);
/** @returns {import("../shared/types").Question | undefined} */
export const questionById = id => data.questions.find(q => q.id === id);
export const ofKind = kind => data.habits.filter(h => h.kind === kind);

// Changes made since the app was opened: { id, day, was, now }.
const undone = [], done = [];
function put(id, day, v) {
  const q = questionById(id);
  // Undoing an answer from before the question took several.
  if (q && q.many && typeof v === "string") v = [v];
  if (q) { if (v === null || v === "") delete q.answers[ymd(day)]; else q.answers[ymd(day)] = v; return; }
  const h = habitById(id); if (!h) return;
  if (v > 0) h.days[ymd(day)] = v; else delete h.days[ymd(day)];
}
/** Set how much was done on a day. @param {Habit} h @param {number} day @param {number} v */
export function setDay(h, day, v) {
  v = Math.max(0, Math.round(v * 100) / 100);
  const was = h.days[ymd(day)] || 0;
  if (v === was) return;
  done.push({ id: h.id, day, was, now: v }); undone.length = 0;
  put(h.id, day, v);
  save(); render();
}
/** @param {Habit} h */
export const addTo = (h, day, v) => setDay(h, day, (h.days[ymd(day)] || 0) + v);
/** Set a journal answer; null clears it. @param {import("../shared/types").Question} q @param {number} day @param {import("../shared/types").Answer | null} v */
export function setAnswer(q, day, v) {
  const was = q.answers[ymd(day)] ?? null;
  put(q.id, day, v); answered(q, day, was);
  save(); render();
}
/** An answer while it's being typed: neither saved nor undoable until answered(). */
export const typeAnswer = (q, day, v) => put(q.id, day, v);
/** Makes the change from `was` to the answer now one step to undo. */
export function answered(q, day, was) {
  const now = q.answers[ymd(day)] ?? null;
  if (now !== was) { done.push({ id: q.id, day, was, now }); undone.length = 0; }
}
/** A change already made (by a widget's +), so it can be undone. */
export const madeAlready = x => { done.push(x); };
/** Take back the last change, or make it again. False if there's none. */
export function undo() {
  const x = done.pop(); if (!x) return false;
  undone.push(x); put(x.id, x.day, x.was); save(); render(); return true;
}
export function redo() {
  const x = undone.pop(); if (!x) return false;
  done.push(x); put(x.id, x.day, x.now); save(); render(); return true;
}

/**
 * Change a habit's quota from today on. Earlier periods keep the old one
 * (rules.js streak()).
 * @param {Habit} h @param {number} amount @param {import("../shared/types").Per} per
 */
export function setQuota(h, amount, per) {
  const now = quotaNow(h), t = today();
  if (now.amount === amount && now.per === per) return;
  if (h.quotas.length > 1 && dayNum(now.from) === t) h.quotas.pop();   // changed twice today: only the last counts
  else if (h.quotas.length === 1 && dayNum(now.from) === t) { now.amount = amount; now.per = per; return; }
  const last = quotaNow(h);
  if (last.amount !== amount || last.per !== per) h.quotas.push({ from: ymd(t), amount, per });
}
