// The History tab: a calendar of days, or how each week or month went.
//
// The card in the middle keeps one size and place whichever view, month or
// habit is shown (styles.css .cal), so nothing jumps while looking around.
import { amountText, dayNum, num, onVacation, periodOf, periods, quotaNow, score, scoreText, streak, weekday, ymd } from "../shared/rules.js";
import { data } from "./data.js";
import { esc, today, words } from "./helpers.js";
import { I } from "./icons.js";
import { habitById } from "./model.js";
import { color, render, state, title } from "./render.js";

/** @typedef {import("../shared/types").Habit} Habit */

// Weeks or months shown at a time.
const COLS = 6;

/** Go a month (or a page of weeks or months) back or forward. @param {number} by */
export function monthBy(by) {
  state.sel = null;
  if (state.hview !== "day") state.back = Math.max(0, state.back - by);
  else {
    const [a, b] = periodOf(state.month ?? today(), "month");
    state.month = by < 0 ? a - 1 : b + 1;
  }
  render();
}
export function historyHTML() {
  if (!data.habits.length) return title("History") + `<div class="empty">${I.calendar}<b>No habits yet</b></div>`;
  const only = habitById(state.only); if (!only) state.only = null;
  const v = state.hview === "day" ? daysView(only) : periodsView(state.hview, only);
  return title("History") + `
      <div class="seg hviews">${[["day", "Day"], ["week", "Week"], ["month", "Month"]].map(([k, n]) => `<button data-act="hview" data-id="${k}" class="${state.hview === k ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Earlier">${I.back}</button>
        <b>${v.label}</b>
        <button class="icon" data-act="month" data-id="1" aria-label="Later"${v.latest ? " disabled" : ""}>${I.next}</button></div>
      <div class="group cal">${v.html}</div>
      <div class="chips">${data.habits.map(h => `<button class="hchip${only === h ? " on" : ""}${only && only !== h ? " off" : ""}" data-act="pick" data-id="${h.id}" aria-pressed="${only === h}">
        <span class="dot${h.kind === "break" ? " ring" : ""}" style="--c:${color(h)}"></span><span>${esc(h.name)}</span></button>`).join("")}</div>
      ${only ? statsHTML(only) : ""}`;
}

// -------------------------------------------------------------------- days
/** @param {Habit | undefined} only */
function daysView(only) {
  const t = today(), [a, b] = periodOf(state.month ?? t, "month"), ws = data.settings.weekStart || 0;
  const lead = (weekday(a) - ws + 7) % 7;
  let cells = "";
  for (let n = a; n <= b; n++) cells += cellHTML(n, a, t, only);
  return { label: words(a, { month: "long", year: "numeric" }), latest: b >= t, html: `
        <div class="cal-grid heads">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span>${"SMTWTFS"[(i + ws) % 7]}</span>`).join("")}</div>
        <div class="cal-grid" id="cal" style="--lead:${lead + 1}">${cells}</div>` };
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
/** The picked habit's streaks, under everything so picking one moves nothing. @param {Habit} h */
function statsHTML(h) {
  const s = streak(data, h, today()), q = quotaNow(h);
  const stat = (v, name) => `<div><b>${v}</b><span>${name}</span></div>`;
  return `<section class="hero stats" id="stats">
        <div class="hero-label">${h.kind === "build" ? "At least" : "At most"} ${esc(amountText(h, q.amount))} a ${q.per}</div>
        <div class="three">${stat(`<i class="fl${s.now ? " lit" : ""}">${I.flame}</i>${s.now}`, `${periods(s.now, s.per).split(" ")[1]} now`)}${stat(s.best, "best")}${stat(`${s.good}<small> of ${s.of}</small>`, h.kind === "build" ? "filled" : "kept")}</div>
      </section>`;
}

// --------------------------------------------------------- weeks and months
const md = n => words(n, { month: "short", day: "numeric" });
/** "Nov 9 – 15", "Nov 30 – Dec 6". */
const span = (a, b) => `${md(a)} – ${ymd(a).slice(0, 7) === ymd(b).slice(0, 7) ? words(b, { day: "numeric" }) : md(b)}`;

/** Every habit as a row of squares, or one as bars. @param {"week" | "month"} view @param {Habit | undefined} only */
function periodsView(view, only) {
  const t = today(), ws = data.settings.weekStart || 0;
  /** @type {[number, number][]} */
  const cols = [periodOf(t, view, ws)];
  for (let i = 1; i < COLS * (state.back + 1); i++) cols.unshift(periodOf(cols[0][0] - 1, view, ws));
  cols.splice(COLS);
  const first = cols[0][0], last = cols[COLS - 1][1], year = n => ymd(n).slice(0, 4);
  const label = view === "week" ? span(first, last) + (year(last) === year(t) ? "" : `, ${year(last)}`)
    : `${words(first, { month: "short", ...(year(first) === year(last) ? {} : { year: "numeric" }) })} – ${words(last, { month: "short", year: "numeric" })}`;
  const name = (a, b) => view === "week" ? span(a, b) : words(a, { month: "long", year: "numeric" });
  const head = cols.map(([a]) => `<span>${view === "week" ? md(a) : words(a, { month: "short" })}</span>`).join("");
  const read = h => cols.map(([a, b]) => {
    const r = score(data, h, view, a, b, t);
    return { a, r, now: b >= t, on: !!state.sel && state.sel.id === h.id && state.sel.a === a, say: `${name(a, b)}: ${scoreText(h, r)}${r.vacation && r.how !== "none" && scoreText(h, r) !== "Vacation" ? " · Vacation" : ""}` };
  });
  /** @typedef {ReturnType<typeof read>[number]} Col */
  let said = "";
  const button = (h, /** @type {Col} */ c, cls, inside) => {
    if (c.on) said = `<span class="dot" style="background:${color(h)}"></span>${only ? "" : `<span class="who">${esc(h.name)}</span>`}<span class="said">${esc(c.say)}</span>`;
    return `<button class="${cls} ${c.r.state}${c.now ? " now" : ""}${c.on ? " sel" : ""}${c.r.vacation && c.r.how !== "none" ? " away" : ""}" data-act="period" data-id="${h.id}:${c.a}"${c.r.how === "none" ? " disabled" : ""} aria-label="${esc(`${h.name}, ${c.say}`)}">${inside}</button>`;
  };
  // Rows share the card's height, so up to seven habits fit without it growing.
  const rowH = Math.max(40, Math.min(48, Math.floor(288 / data.habits.length)));
  const html = only ? barsHTML(only, read(only), button, head) : `
        <div class="pgrid heads"><span></span>${head}</div>
        ${data.habits.map(h => `<div class="pgrid" style="--c:${color(h)};height:${rowH}px"><button class="pname" data-act="pick" data-id="${h.id}"><span>${esc(h.name)}</span></button>${
          read(h).map(c => button(h, c, "sq", `<span><i style="height:${Math.round(c.r.frac * 100)}%"></i>${c.r.state === "over" ? I.cross : ""}</span>`)).join("")}</div>`).join("")}`;
  return { label, latest: state.back === 0, html: `<div class="pbody">${html}</div><div class="readout" aria-live="polite">${said}</div>` };
}
// One habit: a bar for each week or month, with a line at the quota (each
// has its own, since quotas change). Bars that count days or weeks that went
// well are measured against all of them.
function barsHTML(h, cols, button, head) {
  const top = Math.max(1, ...cols.map(c => Math.max(c.r.total, c.r.how === "quota" ? c.r.amount : 0)));
  return `<div class="bars" style="--c:${color(h)}">${cols.map(c => {
    const { r } = c, count = r.how === "count";
    const tall = r.how === "none" ? 0 : count ? r.good / (r.of || 1) : r.total / top;
    const line = r.how === "quota" ? r.amount / top : count && r.of ? 1 : null;
    const value = r.how === "none" || (count && !r.of) ? "" : count ? `${r.good}/${r.of}` : num(h, r.total);
    return button(h, c, "bar", `<span class="plot"><i style="height:${(tall * 100).toFixed(1)}%"><b>${value}</b></i>${line === null ? "" : `<u style="bottom:${(line * 100).toFixed(1)}%"></u>`}</span>`);
  }).join("")}</div><div class="bheads heads">${head}</div>`;
}
