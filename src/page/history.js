// The History tab: a calendar of the habits done each day, and one of the
// journal's answers.
//
// The calendar keeps one size and place whichever month or habit is shown
// (styles.css .cal), so nothing jumps while looking around.
import { amountText, answerText, boxOf, dayNum, hm, num, onVacation, periodOf, periods, picked, quotaAt, quotaNow, quotaText, spanOf, streak, summary, ticks, timeParts, timeShort, timeTicks, weekMet, weekday, ymd } from "../shared/rules.js";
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
const SIDES = [["habits", "Habits"], ["journal", "Journal"]];
export function historyHTML() {
  const journal = state.side === "journal", items = journal ? data.questions : data.habits;
  const top = title("History") + `
      <div class="seg sides">${SIDES.map(([k, n]) => `<button data-act="side" data-id="${k}" class="${state.side === k ? "on" : ""}">${n}</button>`).join("")}</div>`;
  if (!items.length) return top + `<div class="empty">${I.calendar}<b>No ${journal ? "questions" : "habits"} yet</b></div>`;
  const t = today(), [a, b] = periodOf(state.month ?? t, "month"), ws = data.settings.weekStart || 0;
  const only = journal ? undefined : habitById(state.only), asked = journal ? questionById(state.only) : undefined;
  if (!only && !asked) state.only = null;
  const lead = (weekday(a) - ws + 7) % 7;
  let cells = "";
  for (let n = a; n <= b; n++) cells += cellHTML(n, a, lead, t, only, asked);
  // With one habit picked, a check after each week that met its weekly quota.
  // Its column is always there, so the days stay put.
  if (only) for (let w = a - lead, row = 1; w <= b; w += 7, row++) {
    if (weekMet(only, w, w + 6, t)) cells += `<span class="wk" role="img" aria-label="Week met" style="grid-area:${row}/8">${I.tick}</span>`;
  }
  return top + `
      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Previous month">${I.back}</button>
        <b>${words(a, { month: "long", year: "numeric" })}</b>
        <button class="icon" data-act="month" data-id="1" aria-label="Next month"${b >= t ? " disabled" : ""}>${I.next}</button></div>
      <div class="group cal">
        <div class="cal-grid heads">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span>${"SMTWTFS"[(i + ws) % 7]}</span>`).join("")}</div>
        <div class="cal-grid" id="cal">${cells}</div>
      </div>
      <div class="chips">${items.map(x => chipHTML(x, "kind" in x && x.kind === "break")).join("")}</div>
      ${only ? statsHTML(only) : asked ? summaryHTML(asked, a, b) : ""}`;
}
// Fewer answers than this don't make a box and whisker plot.
const BOX_MIN = 5;
/** A box and whisker plot along an axis. @param {number[]} nums @param {(x: number) => string} [say] @param {typeof ticks} [marked] */
function boxHTML(nums, say = x => (Math.round(x * 100) / 100).toLocaleString("en-US"), marked = ticks) {
  const b = boxOf(nums), marks = marked(Math.min(...nums), Math.max(...nums)), a = marks[0], width = marks[marks.length - 1] - a;
  const at = x => `${((x - a) / width * 100).toFixed(2)}%`, wide = (x, y) => `left:${at(x)};width:${((y - x) / width * 100).toFixed(2)}%`;
  const spoken = `Median ${say(b.median)}, middle half ${say(b.q1)} to ${say(b.q3)}, whiskers ${say(b.from)} to ${say(b.to)}${b.out.length ? `, outliers ${b.out.map(say).join(", ")}` : ""}`;
  return `<div class="box" role="img" aria-label="${spoken}">
          <div class="track">${marks.map(x => `<u style="left:${at(x)}"></u>`).join("")}<s style="${wide(b.from, b.to)}"></s><i style="${wide(b.q1, b.q3)}"></i><b style="left:${at(b.median)}"></b>${[...new Set(b.out)].map(x => `<em style="left:${at(x)}"></em>`).join("")}</div>
          <div class="axis">${marks.map(x => `<span style="left:${at(x)}">${say(x)}</span>`).join("")}</div>
        </div>`;
}
// Options' colours, by their place in the question: an order that keeps
// neighbours apart for colour-blind eyes too. Past the last, gray.
const SLICES = ["blue", "orange", "purple", "green", "indigo", "pink", "teal"];
/** The colour of a yes/no or a pick-one answer, on the pie and the calendar. @param {import("../shared/types").Question} q @param {string} key */
const answerColor = (q, key) => q.type === "yesno" ? (key === "true" ? color(q) : q.color === "gray" ? "var(--ter)" : "var(--c-gray)")
  : `var(--c-${SLICES[q.options.findIndex(o => o.id === key)] || "gray"})`;
/** Answers that exclude each other, as a pie with each one's days beside it. @param {import("../shared/types").Question} q @param {{ key: string, name: string, days: number }[]} counts @param {number} n */
function pieHTML(q, counts, n) {
  let at = 0;
  const point = x => `${(50 + 48 * Math.sin(x * 2 * Math.PI)).toFixed(2)} ${(50 - 48 * Math.cos(x * 2 * Math.PI)).toFixed(2)}`;
  const slices = counts.filter(x => x.days).map(x => {
    const from = at, part = x.days / n, fill = `style="fill:${answerColor(q, x.key)}"`; at += part;
    return part === 1 ? `<circle cx="50" cy="50" r="48" ${fill}/>` : `<path d="M50 50L${point(from)}A48 48 0 ${part > .5 ? 1 : 0} 1 ${point(at)}Z" ${fill}/>`;
  }).join("");
  return `<div class="pie"><svg viewBox="0 0 100 100" aria-hidden="true">${slices}</svg><div class="key">${counts.map(x =>
    `<div${x.days ? "" : ' class="zero"'}><span class="dot" style="background:${answerColor(q, x.key)}"></span><span>${esc(x.name)}</span><b>${x.days}</b></div>`).join("")}</div></div>`;
}
/** The shown month's answers to the picked question, summed up. @param {import("../shared/types").Question} q @param {number} a @param {number} b */
function summaryHTML(q, a, b) {
  const s = summary(q, a, b);
  if (s.avg === undefined && !s.counts) return "";
  const small = x => x ? `<small class="unit">${esc(x)}</small>` : "";
  const say = v => q.type !== "time" ? v + small(q.unit) : q.span ? hm(v) : timeParts(v)[0] + small(timeParts(v)[1]);
  const [low, high] = q.type !== "time" ? ["lowest", "highest"] : q.span ? ["shortest", "longest"] : ["earliest", "latest"];
  const stat = (v, name) => `<div><b>${v}</b><span>${name}</span></div>`;
  return `<section class="hero stats" id="stats" style="--c:${color(q)}">
        <div class="hero-label">${words(a, { month: "long" })}</div>
        ${s.counts && !q.many ? pieHTML(q, s.counts, s.n) : s.counts ? s.counts.map(x => `<div class="tally"><span>${esc(x.name)}</span><div class="meter"><i style="width:${(x.days / s.n * 100).toFixed(1)}%"></i></div><b>${x.days}</b></div>`).join("")
          : `<div class="three">${stat(say(s.avg), "average")}${stat(say(s.low), low)}${stat(say(s.high), high)}</div>${q.type !== "range" && s.n >= BOX_MIN ? q.type === "time" ? boxHTML(s.nums, q.span ? hm : timeShort, timeTicks) : boxHTML(s.nums) : ""}`}
      </section>`;
}
/** @param {{ id: string, name: string, color: string }} x */
const chipHTML = (x, ring = false) => `<button class="hchip${state.only === x.id ? " on" : state.only ? " off" : ""}" data-act="pick" data-id="${x.id}" aria-pressed="${state.only === x.id}">
        <span class="dot${ring ? " ring" : ""}" style="--c:${color(x)}"></span><span>${esc(x.name)}</span></button>`;
/** A question's answer in a calendar cell, and how strong its colour is. @param {import("../shared/types").Question} q @param {any} v @returns {[string, number]} */
const answerCell = (q, v) => q.type === "text" ? [I.lines, .28]
  : q.type === "time" ? [!q.span ? timeShort(v) : spanOf(v) !== null ? hm(spanOf(v)).replace(" ", "<br>") : timeShort(v.from ?? v.to), .28]
  : q.type === "range" ? [String(v), .12 + .5 * Math.max(0, Math.min(1, (v - q.min) / (q.max - q.min)))]
  : q.many ? [`${esc(answerText(q, picked(v)[0]))}${picked(v).length > 1 ? `<br>+${picked(v).length - 1}` : ""}`, .28]
  : [esc(q.type === "number" ? String(v) : answerText(q, v)), .28];
/** @param {number} n @param {number} first the month's first day @param {number} lead empty places before it @param {number} t today @param {Habit | undefined} only @param {import("../shared/types").Question | undefined} asked */
function cellHTML(n, first, lead, t, only, asked) {
  const key = ymd(n), d = n - first + 1;
  const journal = state.side === "journal";
  const did = journal ? [] : data.habits.filter(h => h.days[key] && (!only || h === only));
  const told = journal ? data.questions.filter(q => q.answers[key] !== undefined && (!asked || q === asked)) : [];
  const said = asked ? asked.answers[key] : undefined;
  const away = !journal && n <= t && (only ? onVacation(data, only, n, n) : data.vacations.some(v => dayNum(v.from) <= n && dayNum(v.to) >= n));
  const label = [words(n, { month: "long", day: "numeric" }), ...did.map(h => `${h.name}: ${amountText(h, h.days[key])}`), ...told.map(q => `${q.name}: ${answerText(q, q.answers[key])}`), ...(away ? ["Vacation"] : [])].join(", ");
  const at = lead + d - 1;
  let inside = "", style = `grid-area:${Math.floor(at / 7) + 1}/${at % 7 + 1}`;
  if (asked) {
    if (said !== undefined) { const [text, o] = answerCell(asked, said); style += `;--c:${asked.type === "yesno" || (asked.type === "choice" && !asked.many) ? answerColor(asked, String(said)) : color(asked)};--o:${o.toFixed(2)}`; inside = `<small>${text}</small>`; }
  } else if (only) {
    // Fainter if it wasn't enough for the day to count.
    if (did.length) { style += `;--c:${color(only)}${only.days[key] < (quotaAt(only, n).each || 0) ? ";--o:.1" : ""}`; inside = `<small>${num(only, only.days[key]).replace(" ", "<br>")}</small>`; }
  } else if (journal) inside = told.length ? `<span class="wrote">${I.tick}</span>` : "";
  else inside = `<span class="dots">${did.slice(0, 6).map(h => `<i class="${h.kind === "break" ? "ring" : ""}" style="--c:${color(h)}"></i>`).join("")}</span>`;
  return `<button class="cell${n === t ? " today" : ""}${away ? " away" : ""}${said !== undefined || (only && did.length) ? " did" : ""}" data-act="day" data-id="${n}"${n > t ? " disabled" : ""} aria-label="${esc(label)}" style="${style}"><span class="d">${d}</span>${inside}</button>`;
}
/** The picked habit's streaks, under the habits so picking one moves none of them. @param {Habit} h */
function statsHTML(h) {
  const s = streak(data, h, today()), q = quotaNow(h);
  const stat = (v, name) => `<div><b>${v}</b><span>${name}</span></div>`;
  return `<section class="hero stats" id="stats">
        <div class="hero-label">${h.kind === "build" ? "At least" : "At most"} ${esc(quotaText(h, q))}</div>
        <div class="three">${stat(`<i class="fl${s.now ? " lit" : ""}">${I.flame}</i>${s.now}`, `${periods(s.now, s.per).split(" ")[1]} now`)}${stat(s.best, "best")}${stat(`${s.good}<small> of ${s.of}</small>`, h.kind === "build" ? "filled" : "kept")}</div>
      </section>`;
}
