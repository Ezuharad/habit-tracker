// App state, and drawing the current tab and the tab bar.
import { amountText, dayNum, num, onVacation, periodOf, periods, progress, progressText, quotaNow, streak, weekday, ymd } from "../shared/rules.js";
import { data } from "./data.js";
import { $, esc, today, words } from "./helpers.js";
import { I } from "./icons.js";
import { habitById, ofKind } from "./model.js";

/** @typedef {import("../shared/types").Habit} Habit */

// month: a day number in the month History shows (null = this month).
// edit: jiggling, to rearrange, edit and delete habits.
// only: the habit History is narrowed to, or null.
/** @type {{ tab: "habits" | "history", month: number | null, only: string | null, edit: boolean }} */
export const state = { tab: "habits", month: null, only: null, edit: false };
export const view = $("#view");

/** Start or stop the jiggling (nothing is redrawn: a row may be under a finger). @param {boolean} on */
export function setEdit(on) {
  state.edit = on;
  document.body.classList.toggle("edit", on);
}
const title = name => `<div class="title-row"><h1 class="large">${name}</h1><span class="title-acts"><button class="link bold" data-act="edit" id="editBtn">Done</button><button class="icon" data-act="settings" aria-label="Settings">${I.gear}</button></span></div>`;
export const color = h => `var(--c-${esc(h.color)})`;

// Open sheets that show app data refresh themselves after every change.
export const liveSheets = new Set();
let drawnDay = 0;
export function render() {
  drawnDay = today();
  liveSheets.forEach(f => f());
  view.innerHTML = state.tab === "history" ? historyHTML() : habitsHTML();
  $("#tabbar").innerHTML =
    `<button data-act="tab" data-id="habits" class="${state.tab === "habits" ? "on" : ""}">${I.habits}<span>Habits</span></button>` +
    `<button data-act="tab" data-id="history" class="${state.tab === "history" ? "on" : ""}">${I.calendar}<span>History</span></button>`;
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
      <div class="row habit${p.over ? " over" : ""}" role="button" data-act="habit" data-id="${h.id}">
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

// ----------------------------------------------------------------- History
/** Go `by` months back or forward. @param {number} by */
export function monthBy(by) {
  const [a, b] = periodOf(state.month ?? today(), "month");
  state.month = by < 0 ? a - 1 : b + 1;
  render();
}
function historyHTML() {
  if (!data.habits.length) return title("History") + `<div class="empty">${I.calendar}<b>No habits yet</b></div>`;
  const t = today(), [a, b] = periodOf(state.month ?? t, "month"), ws = data.settings.weekStart || 0;
  const only = habitById(state.only); if (!only) state.only = null;
  const lead = (weekday(a) - ws + 7) % 7;
  const names = [0, 1, 2, 3, 4, 5, 6].map(i => "SMTWTFS"[(i + ws) % 7]);
  let cells = "";
  for (let n = a; n <= b; n++) cells += cellHTML(n, a, t, only);
  return title("History") + `
      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Previous month">${I.back}</button>
        <b>${words(a, { month: "long", year: "numeric" })}</b>
        <button class="icon" data-act="month" data-id="1" aria-label="Next month"${b >= t ? " disabled" : ""}>${I.next}</button></div>
      ${only ? statsHTML(only) : ""}
      <div class="group cal">
        <div class="cal-grid heads">${names.map(d => `<span>${d}</span>`).join("")}</div>
        <div class="cal-grid" id="cal" style="--lead:${lead + 1}">${cells}</div>
      </div>
      <div class="chips">${data.habits.map(h => `<button class="hchip${only === h ? " on" : ""}${only && only !== h ? " off" : ""}" data-act="pick" data-id="${h.id}" aria-pressed="${only === h}">
        <span class="dot${h.kind === "break" ? " ring" : ""}" style="--c:${color(h)}"></span><span>${esc(h.name)}</span></button>`).join("")}</div>`;
}
/** @param {number} n @param {number} first the month's first day @param {number} t today @param {Habit | undefined} only */
function cellHTML(n, first, t, only) {
  const key = ymd(n), d = n - first + 1;
  const did = data.habits.filter(h => h.days[key] && (!only || h === only));
  const away = n <= t && (only ? onVacation(data, only, n, n) : data.vacations.some(v => dayNum(v.from) <= n && dayNum(v.to) >= n));
  const label = [words(n, { month: "long", day: "numeric" }), ...did.map(h => `${h.name}: ${amountText(h, h.days[key])}`), ...(away ? ["Vacation"] : [])].join(", ");
  let inside = "", style = "";
  if (only) {
    if (did.length) { style = ` style="--c:${color(only)}"`; inside = `<small>${num(only, only.days[key]).replace(" ", "<br>")}</small>`; }
  } else inside = `<span class="dots">${did.slice(0, 6).map(h => `<i class="${h.kind === "break" ? "ring" : ""}" style="--c:${color(h)}"></i>`).join("")}</span>`;
  return `<button class="cell${n === t ? " today" : ""}${away ? " away" : ""}${only && did.length ? " did" : ""}" data-act="day" data-id="${n}"${n > t ? " disabled" : ""} aria-label="${esc(label)}"${style}><span class="d">${d}</span>${inside}</button>`;
}
/** The picked habit's streaks. @param {Habit} h */
function statsHTML(h) {
  const s = streak(data, h, today()), q = quotaNow(h);
  const stat = (v, name) => `<div><b>${v}</b><span>${name}</span></div>`;
  return `<section class="hero stats" id="stats">
        <div class="hero-label">${h.kind === "build" ? "At least" : "At most"} ${esc(amountText(h, q.amount))} a ${q.per}</div>
        <div class="three">${stat(`<i class="fl${s.now ? " lit" : ""}">${I.flame}</i>${s.now}`, `${periods(s.now, s.per).split(" ")[1]} now`)}${stat(s.best, "best")}${stat(`${s.good}<small> of ${s.of}</small>`, h.kind === "build" ? "filled" : "kept")}</div>
      </section>`;
}
