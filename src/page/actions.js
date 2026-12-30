// What every tap does (data-act), and the keyboard.
import { tapAdds } from "../shared/rules.js";
import { LAUNCH, data } from "./data.js";
import { amountSheet, timerSheet } from "./amount-sheet.js";
import { daySheet } from "./day-sheet.js";
import { deleteHabit, habitForm } from "./habit-form.js";
import { $, targetOf, today } from "./helpers.js";
import { answer, answerNow, dayBy } from "./journal.js";
import { addTo, habitById, madeAlready, questionById, redo, undo } from "./model.js";
import { monthBy } from "./history.js";
import { deleteQuestion, questionForm } from "./question-form.js";
import { changed, render, setEdit, state, view } from "./render.js";
import { settingsSheet } from "./settings.js";
import { toast } from "./sheets.js";

// Taps are ignored until this time (just after swiping a sheet away, or
// while a habit is being dragged: drag.js).
let suppressUntil = 0;
export const suppressTaps = until => { suppressUntil = until; };

// Keeps the page scrolled where it is, even if it gets shorter (until the
// tab changes).
function inPlace(fn) {
  const y = scrollY;
  view.style.minHeight = `${y + innerHeight}px`;
  fn();
  scrollTo(0, y);
}
/** The Journal on a day, at a question. @param {number} day @param {string} id */
export function openJournal(day, id) {
  actions.tab("journal");
  state.day = day >= today() ? null : day;
  render();
  const q = $(`.question[data-id="${id}"]`);
  if (q) q.scrollIntoView({ block: "center" });
}
export const actions = {
  tab: id => {
    if (state.tab === id && !(id === "journal" && state.day !== null)) return;   // Journal again: back to today
    state.tab = id; state.month = state.day = null; setEdit(false); view.style.minHeight = "";
    render(); scrollTo(0, 0);
  },
  habit: id => {
    const h = habitById(id); if (!h) return;
    if (state.edit) habitForm(h);
    else if (h.timer) timerSheet(h);
    else if (tapAdds(h)) { addTo(h, today(), tapAdds(h)); toast(changed(h), undo); }
    else amountSheet(h, today());
  },
  edit: () => setEdit(false),
  del: id => deleteHabit(habitById(id)),
  add: kind => habitForm(null, kind === "break" ? "break" : "build"),
  settings: () => settingsSheet(),
  month: by => monthBy(Number(by)),
  day: n => daySheet(Number(n)),
  ask: () => questionForm(null),
  question: id => { if (state.edit) questionForm(questionById(id)); },
  delq: id => deleteQuestion(questionById(id)),
  answer: key => answer(key),
  now: id => answerNow(id),
  step: by => dayBy(Number(by)),
  side: id => inPlace(() => { state.side = id; state.only = null; render(); }),
  pick: id => inPlace(() => { state.only = state.only === id ? null : id; render(); }),
};

// Opened by a widget's +: say what it logged, or ask (called once at start).
export function initLaunch() {
  if (!LAUNCH) return;
  const x = LAUNCH.logged, h = x && habitById(x.id);
  if (h) { madeAlready(x); toast(changed(h), undo); }
  if (LAUNCH.ask) actions.habit(LAUNCH.ask);
}

// Every tap goes through here (called once at start).
export function initTaps() {
  document.addEventListener("click", e => {
    if (Date.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); return; }
    if (targetOf(e).closest(".layer")) return;
    const el = targetOf(e).closest("[data-act]");
    if (!el) setEdit(false);   // a tap elsewhere stops the jiggling
    else if (actions[el.dataset.act]) actions[el.dataset.act](el.dataset.id, el);
  }, true);
}

// For the mock on a computer (or an iPad's keyboard): undo and redo, Escape
// closes the sheet on top, arrows change History's month or the Journal's day.
export function initKeys() {
  document.addEventListener("keydown", e => {
    const layer = [.../** @type {any} */ (document.querySelectorAll(".layer:not(.closing)"))].pop();
    if (e.key === "Escape" && layer) { layer.dismiss(); return; }
    if (e.key === "Escape") { setEdit(false); return; }
    if (targetOf(e).closest("input, select, textarea")) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (k === "z" || k === "y")) {
      e.preventDefault();
      const again = k === "y" || e.shiftKey;
      if (again ? redo() : undo()) toast(again ? "Redone" : "Undone");
    } else if (!layer && (k === "arrowleft" || k === "arrowright")) {
      const b = $(`.month [data-id="${k === "arrowleft" ? -1 : 1}"]`);
      if (b && !b.disabled) b.click();
    }
  });
}
