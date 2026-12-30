// Typing in an amount: added to a day, or (from History) a day's new total.
// Time is typed like a timer (1 3 0 → 1h 30m). It starts from the last amount
// typed in; the first key replaces that. A habit that counts time can start
// its timer here, and tapping it again while the timer runs opens the sheet
// with the time so far, to add, correct or throw away.
import { amountText, dayOf, hm, ymd } from "../shared/rules.js";
import { save } from "./bridge.js";
import { $, dayName, esc, today } from "./helpers.js";
import { I } from "./icons.js";
import { addTo, setDay, undo } from "./model.js";
import { changed, render } from "./render.js";
import { openSheet, toast } from "./sheets.js";

/** @typedef {import("../shared/types").Habit} Habit */

/**
 * @param {Habit} h @param {number} day
 * @param {{ set?: boolean, timer?: boolean }} [opts] set: change the day's total; timer: adding the running timer's time
 */
export function amountSheet(h, day, { set = false, timer = false } = {}) {
  const time = h.count === "time", whole = h.count !== "custom", was = h.days[ymd(day)] || 0;
  const elapsed = timer ? Math.round((Date.now() - h.timer) / 60000) : 0;
  let value = set ? was : timer ? elapsed : h.last || 0;
  let typed = "", fresh = true;   // fresh: the next key replaces what's shown
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", whole ? "" : ".", "0", "⌫"];
  const { sheet, close } = openSheet(`
      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>
        <div class="sheet-title">${esc(h.name)}</div>
        <button class="link bold" id="ok">${set ? "Save" : "Add"}</button></div>
      <div class="amount" id="amt"></div>
      <div class="after">${dayName(day)}</div>
      ${timer ? `<button class="act discard" id="discard">Discard Timer</button>` : time && !set ? `<button class="act" id="start">${I.play}<span>Start Timer</span></button>` : ""}
      <div class="keypad">${keys.map(k => k ? `<button data-k="${k}" aria-label="${k === "⌫" ? "Delete" : k}">${k}</button>` : "<span></span>").join("")}</div>`);
  const ok = $("#ok", sheet);
  const draw = () => {
    const a = $("#amt", sheet);
    a.textContent = time ? hm(value) : typed.endsWith(".") ? `${typed} ${h.unit || ""}` : amountText(h, value);
    a.classList.toggle("long", a.textContent.length > 11);
    a.classList.toggle("zero", !value);
    ok.disabled = !set && !value;
  };
  draw();
  const press = k => {
    if (fresh) { typed = k === "⌫" ? (time ? digits(value) : String(value)) : ""; fresh = false; }
    if (k === "⌫") typed = typed.slice(0, -1);
    else if (k === ".") { if (whole || typed.includes(".")) return; typed = (typed || "0") + "."; }
    else if (time ? typed.length >= 4 : typed.length >= 7 || /\.\d\d$/.test(typed)) return;
    else typed = typed === "0" ? k : typed + k;
    value = time ? Number(typed.slice(0, -2) || 0) * 60 + Number(typed.slice(-2) || 0) : Number(typed || 0);
    draw();
  };
  const commit = () => {
    if (ok.disabled) return;
    close();
    if (set) { setDay(h, day, value); return; }
    h.last = value;
    if (timer) delete h.timer;
    addTo(h, day, value);
    toast(changed(h), undo);
  };
  sheet.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) press(b.dataset.k); });
  // A keyboard types on the keypad.
  const onKey = e => {
    if (!sheet.isConnected || sheet.parentElement.classList.contains("closing")) { document.removeEventListener("keydown", onKey); return; }
    if (e.ctrlKey || e.metaKey) return;
    if (/^\d$/.test(e.key) || e.key === ".") press(e.key);
    else if (e.key === "Backspace") press("⌫");
    else if (e.key === "Enter") { e.preventDefault(); commit(); }
  };
  document.addEventListener("keydown", onKey);
  $("#cancel", sheet).onclick = close;
  ok.onclick = commit;
  if (time && !set && !timer) $("#start", sheet).onclick = () => {
    h.timer = Date.now();
    save(); close(); render(); toast(`${h.name} timer started`);
  };
  if (timer) $("#discard", sheet).onclick = () => {
    delete h.timer;
    save(); close(); render(); toast("Timer discarded");
  };
}
// Minutes as typed: 90 → "130".
const digits = min => min ? String(Math.floor(min / 60) * 100 + (min % 60)) : "";

/** The running timer's time goes on the day it was started. @param {Habit} h */
export const timerSheet = h => amountSheet(h, Math.min(dayOf(h.timer), today()), { timer: true });
