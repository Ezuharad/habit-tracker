// What every tap does (data-act), holding a habit, and the keyboard.
import { data } from "./data.js";
import { amountSheet, timerSheet } from "./amount-sheet.js";
import { daySheet } from "./day-sheet.js";
import { habitForm } from "./habit-form.js";
import { $, targetOf, today } from "./helpers.js";
import { addTo, habitById, redo, undo } from "./model.js";
import { changed, monthBy, render, state } from "./render.js";
import { settingsSheet } from "./settings.js";
import { toast } from "./sheets.js";

// Taps are ignored until this time (just after swiping a sheet away, or
// while a finger that held a habit is still down).
let suppressUntil = 0;
export const suppressTaps = until => { suppressUntil = until; };

export const actions = {
  tab: id => {
    if (state.tab === id) return;
    state.tab = id; state.month = null;
    render(); scrollTo(0, 0);
  },
  habit: id => {
    const h = habitById(id); if (!h) return;
    if (h.timer) timerSheet(h);
    else if (h.count === "times") { addTo(h, today(), 1); toast(changed(h), undo); }
    else amountSheet(h, today());
  },
  add: kind => habitForm(null, kind === "break" ? "break" : "build"),
  settings: () => settingsSheet(),
  month: by => monthBy(Number(by)),
  day: n => { if (data.habits.length) daySheet(Number(n)); },
  pick: id => { state.only = state.only === id ? null : id; render(); },
};

// Every tap goes through here (called once at start). Holding a habit for
// half a second edits it.
export function initTaps() {
  document.addEventListener("click", e => {
    if (Date.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); return; }
    if (targetOf(e).closest(".layer")) return;
    const el = targetOf(e).closest("[data-act]");
    if (el && actions[el.dataset.act]) actions[el.dataset.act](el.dataset.id, el);
  }, true);

  let hold = null;
  const stop = () => { if (hold) clearTimeout(hold.timer); hold = null; };
  document.addEventListener("touchstart", e => {
    stop();
    const el = targetOf(e).closest(".habit");
    if (!el || e.touches.length > 1) return;
    const { clientX: x, clientY: y } = e.touches[0];
    hold = { x, y, held: false, timer: setTimeout(() => {
      hold.held = true;
      suppressTaps(Infinity);
      habitForm(habitById(el.dataset.id));
    }, 500) };
  }, { passive: true });
  document.addEventListener("touchmove", e => {
    if (hold && !hold.held && Math.hypot(e.touches[0].clientX - hold.x, e.touches[0].clientY - hold.y) > 8) stop();
  }, { passive: true });
  const end = () => { if (hold && hold.held) suppressTaps(Date.now() + 300); stop(); };
  document.addEventListener("touchend", end);
  document.addEventListener("touchcancel", end);
}

// For the mock on a computer (or an iPad's keyboard): undo and redo, Escape
// closes the sheet on top, arrows change History's month.
export function initKeys() {
  document.addEventListener("keydown", e => {
    const layer = [.../** @type {any} */ (document.querySelectorAll(".layer:not(.closing)"))].pop();
    if (e.key === "Escape" && layer) { layer.dismiss(); return; }
    if (targetOf(e).closest("input, select, textarea")) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (k === "z" || k === "y")) {
      e.preventDefault();
      const again = k === "y" || e.shiftKey;
      if (again ? redo() : undo()) toast(again ? "Redone" : "Undone");
    } else if (!layer && state.tab === "history" && (k === "arrowleft" || k === "arrowright")) {
      const b = $(`[data-act="month"][data-id="${k === "arrowleft" ? -1 : 1}"]`);
      if (b && !b.disabled) b.click();
    }
  });
}
