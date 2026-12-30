// The History tab: a calendar of what was done each day.
//
// The calendar keeps one size and place whichever month or habit is shown
// (styles.css .cal), so nothing jumps while looking around.
import { amountText, answerText, dayNum, num, onVacation, periodOf, periods, picked, quotaNow, streak, weekMet, weekday, ymd } from "../shared/rules.js";
import { data } from "./data.js";
import { esc, today, words } from "./helpers.js";
import { I } from "./icons.js";
import { habitById, questionById } from "./model.js";
import { color, render, state, title } from "./render.js";

/** @typedef {import("../shared/types").Habit} Habit */

/** Go a month back or forward. @param {number} by */
export function monthBy(by) {
  const [a, b] = periodOf(state.month ?? today(), "month");
  state.month = by < 0 ? a - 1 : b + 1;
  render();
}
export function historyHTML() {
  if (!data.habits.length && !data.questions.length) return title("History") + `<div class="empty">${I.calendar}<b>Nothing yet</b></div>`;
  const t = today(), [a, b] = periodOf(state.month ?? t, "month"), ws = data.settings.weekStart || 0;
  const only = habitById(state.only), asked = questionById(state.only); if (!only && !asked) state.only = null;
  const lead = (weekday(a) - ws + 7) % 7;
  let cells = "";
  for (let n = a; n <= b; n++) cells += cellHTML(n, a, lead, t, only, asked);
  // With one habit picked, a check after each week that met its weekly quota.
  // Its column is always there, so the days stay put.
  if (only) for (let w = a - lead, row = 1; w <= b; w += 7, row++) {
    if (weekMet(only, w, w + 6, t)) cells += `<span class="wk" role="img" aria-label="Week met" style="grid-area:${row}/8">${I.tick}</span>`;
  }
  return title("History") + `
      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Previous month">${I.back}</button>
        <b>${words(a, { month: "long", year: "numeric" })}</b>
        <button class="icon" data-act="month" data-id="1" aria-label="Next month"${b >= t ? " disabled" : ""}>${I.next}</button></div>
      <div class="group cal">
        <div class="cal-grid heads">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span>${"SMTWTFS"[(i + ws) % 7]}</span>`).join("")}</div>
        <div class="cal-grid" id="cal">${cells}</div>
      </div>
      ${data.habits.length ? `<div class="chips">${data.habits.map(h => chipHTML(h, h.kind === "break")).join("")}</div>` : ""}
      ${only ? statsHTML(only) : ""}
      ${data.questions.length ? `<div class="form-title">Journal</div><div class="chips">${data.questions.map(q => chipHTML(q)).join("")}</div>` : ""}`;
}
/** @param {{ id: string, name: string, color: string }} x */
const chipHTML = (x, ring = false) => `<button class="hchip${state.only === x.id ? " on" : state.only ? " off" : ""}" data-act="pick" data-id="${x.id}" aria-pressed="${state.only === x.id}">
        <span class="dot${ring ? " ring" : ""}" style="--c:${color(x)}"></span><span>${esc(x.name)}</span></button>`;
/** A question's answer in a calendar cell, and how strong its colour is. @param {import("../shared/types").Question} q @param {any} v @returns {[string, number]} */
const answerCell = (q, v) => q.type === "text" ? [I.lines, .28]
  : q.type === "range" ? [String(v), .12 + .5 * Math.max(0, Math.min(1, (v - q.min) / (q.max - q.min)))]
  : q.many ? [`${esc(answerText(q, picked(v)[0]))}${picked(v).length > 1 ? `<br>+${picked(v).length - 1}` : ""}`, .28]
  : [esc(q.type === "number" ? String(v) : answerText(q, v)), v === false ? .1 : .28];
/** @param {number} n @param {number} first the month's first day @param {number} lead empty places before it @param {number} t today @param {Habit | undefined} only @param {import("../shared/types").Question | undefined} asked */
function cellHTML(n, first, lead, t, only, asked) {
  const key = ymd(n), d = n - first + 1;
  const did = data.habits.filter(h => !asked && h.days[key] && (!only || h === only));
  const said = asked ? asked.answers[key] : undefined;
  const away = !asked && n <= t && (only ? onVacation(data, only, n, n) : data.vacations.some(v => dayNum(v.from) <= n && dayNum(v.to) >= n));
  const label = [words(n, { month: "long", day: "numeric" }), ...did.map(h => `${h.name}: ${amountText(h, h.days[key])}`), ...(said !== undefined ? [answerText(asked, said)] : []), ...(away ? ["Vacation"] : [])].join(", ");
  const at = lead + d - 1;
  let inside = "", style = `grid-area:${Math.floor(at / 7) + 1}/${at % 7 + 1}`;
  if (asked) {
    if (said !== undefined) { const [text, o] = answerCell(asked, said); style += `;--c:${color(asked)};--o:${o.toFixed(2)}`; inside = `<small>${text}</small>`; }
  } else if (only) {
    if (did.length) { style += `;--c:${color(only)}`; inside = `<small>${num(only, only.days[key]).replace(" ", "<br>")}</small>`; }
  } else inside = `<span class="dots">${did.slice(0, 6).map(h => `<i class="${h.kind === "break" ? "ring" : ""}" style="--c:${color(h)}"></i>`).join("")}</span>`;
  return `<button class="cell${n === t ? " today" : ""}${away ? " away" : ""}${said !== undefined || (only && did.length) ? " did" : ""}" data-act="day" data-id="${n}"${n > t ? " disabled" : ""} aria-label="${esc(label)}" style="${style}"><span class="d">${d}</span>${inside}</button>`;
}
/** The picked habit's streaks, under the habits so picking one moves none of them. @param {Habit} h */
function statsHTML(h) {
  const s = streak(data, h, today()), q = quotaNow(h);
  const stat = (v, name) => `<div><b>${v}</b><span>${name}</span></div>`;
  return `<section class="hero stats" id="stats">
        <div class="hero-label">${h.kind === "build" ? "At least" : "At most"} ${esc(amountText(h, q.amount))} a ${q.per}</div>
        <div class="three">${stat(`<i class="fl${s.now ? " lit" : ""}">${I.flame}</i>${s.now}`, `${periods(s.now, s.per).split(" ")[1]} now`)}${stat(s.best, "best")}${stat(`${s.good}<small> of ${s.of}</small>`, h.kind === "build" ? "filled" : "kept")}</div>
      </section>`;
}
