// App state, and drawing the current tab and the tab bar.
import { periods, progress, progressText, streak } from "../shared/rules.js";
import { data } from "./data.js";
import { $, esc, today } from "./helpers.js";
import { historyHTML } from "./history.js";
import { I } from "./icons.js";
import { fitText, journalHTML } from "./journal.js";
import { ofKind } from "./model.js";

/** @typedef {import("../shared/types").Habit} Habit */

// month: a day number in the month History shows (null = this month).
// edit: jiggling, to rearrange, edit and delete habits.
// day: the day the Journal shows (null = today).
// side: which calendar History shows.
// only: the habit or question History is narrowed to, or null.
/** @type {{ tab: "habits" | "journal" | "history", side: "habits" | "journal", month: number | null, day: number | null, only: string | null, edit: boolean }} */
export const state = { tab: "habits", side: "habits", month: null, day: null, only: null, edit: false };
export const view = $("#view");

/** Start or stop the jiggling (nothing is redrawn: a row may be under a finger). @param {boolean} on */
export function setEdit(on) {
  state.edit = on;
  document.body.classList.toggle("edit", on);
}
export const title = name => `<div class="title-row"><h1 class="large">${name}</h1><span class="title-acts"><button class="link bold" data-act="edit" id="editBtn">Done</button><button class="icon" data-act="settings" aria-label="Settings">${I.gear}</button></span></div>`;
export const color = h => `var(--c-${esc(h.color)})`;

// Open sheets that show app data refresh themselves after every change.
export const liveSheets = new Set();
let drawnDay = 0;
export function render() {
  drawnDay = today();
  liveSheets.forEach(f => f());
  view.innerHTML = state.tab === "history" ? historyHTML() : state.tab === "journal" ? journalHTML() : habitsHTML();
  if (state.tab === "journal") fitText();
  $("#tabbar").innerHTML =
    `<button data-act="tab" data-id="habits" class="${state.tab === "habits" ? "on" : ""}">${I.habits}<span>Habits</span></button>` +
    `<button data-act="tab" data-id="history" class="${state.tab === "history" ? "on" : ""}">${I.calendar}<span>History</span></button>` +
    `<button data-act="tab" data-id="journal" class="${state.tab === "journal" ? "on" : ""}">${I.journal}<span>Journal</span></button>`;
}
// Running timers tick, and a new day is drawn when it comes (called once at start).
export function initClock() {
  setInterval(() => {
    if (today() !== drawnDay && !document.body.classList.contains("dragging")) render();
    document.querySelectorAll("[data-clock]").forEach(el => { el.textContent = clock(Number(/** @type {any} */ (el).dataset.clock)); });
  }, 1000);
}
/** Time since `ts`: "4:05" or "1:04:05". @param {number} ts */
export function clock(ts) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000)), h = Math.floor(s / 3600);
  const mm = Math.floor(s / 60) % 60, p = n => String(n).padStart(2, "0");
  return (h ? `${h}:${p(mm)}` : String(mm)) + ":" + p(s % 60);
}
/** What to say after a habit changed: "Cooking · 2 of 3 this week". @param {Habit} h */
export const changed = h => `${h.name} · ${progressText(h, progress(data, h, today()))}`;

// ------------------------------------------------------------------ Habits
function habitsHTML() {
  if (!data.habits.length) return title("Habits") + `<div class="empty">${I.habits}<b>No habits yet</b><button class="pill" data-act="add" data-id="build">New Habit</button></div>`;
  const section = (kind, name) => {
    const list = ofKind(kind);
    return list.length ? `<div class="form-title">${name}</div><div class="list">${list.map(rowHTML).join("")}</div>` : "";
  };
  return title("Habits") + section("build", "Build") + section("break", "Break") + `<button class="add-btn" data-act="add" data-id="build">New Habit</button>`;
}
/** @param {Habit} h */
function rowHTML(h) {
  const p = progress(data, h, today()), s = streak(data, h, today());
  const tone = h.kind === "break" ? (p.over ? "var(--red)" : color(h)) : color(h);
  const mark = p.filled ? `<span class="ok">${I.tick}</span>` : "";
  return `
      <div class="row habit jig${p.over ? " over" : ""}" role="button" data-act="habit" data-id="${h.id}">
        <button class="del" data-act="del" data-id="${h.id}" aria-label="Delete ${esc(h.name)}"><span></span></button>
        <div class="main">
          <div class="name"><span class="dot" style="background:${color(h)}"></span>${esc(h.name)}</div>
          <div class="meter"><i style="width:${(p.frac * 100).toFixed(1)}%;background:${tone}"></i></div>
          <div class="meta">${mark}${h.timer ? `<span class="running" data-clock="${h.timer}">${clock(h.timer)}</span> · ` : ""}${esc(progressText(h, p))}${p.vacation ? `<span class="palm" role="img" aria-label="Vacation">${I.palm}</span>` : ""}</div>
        </div>
        <div class="streak${s.now ? " lit" : ""}" aria-label="Streak: ${periods(s.now, s.per)}, best ${s.best}">
          <div>${I.flame}<b>${s.now}</b></div><small>${s.best > s.now ? `best ${s.best}` : periods(s.now, s.per).split(" ")[1]}</small></div>
        <div class="grip">${I.grip}</div>
      </div>`;
}
