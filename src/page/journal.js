// The Journal tab: the user's own questions, answered in place for one day.
import { hm, pad, picked, spanOf, ymd } from "../shared/rules.js";
import { save } from "./bridge.js";
import { data } from "./data.js";
import { $, dayName, esc, parseNum, targetOf, today } from "./helpers.js";
import { I } from "./icons.js";
import { answered, questionById, setAnswer, typeAnswer } from "./model.js";
import { render, state, title, view } from "./render.js";

/** @typedef {import("../shared/types").Question} Question */

/** Go a day back or forward. @param {number} by */
export function dayBy(by) {
  const n = (state.day ?? today()) + by;
  state.day = n >= today() ? null : n;
  render();
}
export function journalHTML() {
  if (!data.questions.length) return title("Journal") + `<div class="empty">${I.journal}<b>No questions yet</b><button class="pill" data-act="ask">New Question</button></div>`;
  const day = state.day ?? today();
  return title("Journal") + `
      <div class="month"><button class="icon" data-act="step" data-id="-1" aria-label="Previous day">${I.back}</button>
        <b>${dayName(day)}</b>
        <button class="icon" data-act="step" data-id="1" aria-label="Next day"${day >= today() ? " disabled" : ""}>${I.next}</button></div>
      <div class="list questions">${data.questions.map(q => cardHTML(q, day)).join("")}</div>
      <button class="add-btn" data-act="ask">New Question</button>`;
}
/** @param {Question} q @param {number} day */
function cardHTML(q, day) {
  return `
      <div class="question jig" role="group" aria-label="${esc(q.name)}" data-act="question" data-id="${q.id}">
        <button class="del" data-act="delq" data-id="${q.id}" aria-label="Delete ${esc(q.name)}"><span></span></button>
        <div class="q"><span>${esc(q.name)}</span><span class="grip">${I.grip}</span></div>
        ${fieldHTML(q, day)}
      </div>`;
}
/** @param {Question} q @param {number} day */
function fieldHTML(q, day) {
  const v = q.answers[ymd(day)], at = `data-q="${q.id}" data-day="${day}" aria-label="${esc(q.name)}"`;
  if (q.type === "text") return `<textarea class="ans" rows="1" ${at}>${esc(v ?? "")}</textarea>`;
  if (q.type === "number") return `<label class="ans num"><input inputmode="decimal" maxlength="9" autocomplete="off" enterkeyhint="done" ${at} value="${v ?? ""}">${q.unit ? `<span>${esc(q.unit)}</span>` : ""}</label>`;
  if (q.type === "time") {
    const s = /** @type {any} */ (q.span ? v || {} : { from: v }), total = q.span ? spanOf(s) : null;
    const input = (part, name) => `<input type="time" ${at.replace(/aria-label="[^"]*"/, "")} data-part="${part}" aria-label="${esc(q.name)}${name}" value="${s[part] === undefined ? "" : `${pad(Math.floor(s[part] / 60))}:${pad(s[part] % 60)}`}">`;
    const open = s.from === undefined || (q.span && s.to === undefined);
    return `<div class="ans times">${input("from", q.span ? ", start" : "")}${q.span ? `<span>–</span>${input("to", ", end")}` : ""}
      <b class="total">${total === null ? "" : hm(total)}</b>${open && day === today() ? `<button data-act="now" data-id="${q.id}">Now</button>` : ""}</div>`;
  }
  const on = picked(v).map(String);
  return `<div class="ans opts ${q.type}">${choices(q, v).map(([k, name]) =>
    `<button data-act="answer" data-id="${q.id}:${day}:${k}" class="${on.includes(k) ? "on" : ""}" aria-pressed="${on.includes(k)}">${esc(name)}</button>`).join("")}</div>`;
}
/** What can be tapped, as [key, name]; an option since removed only where it was picked. @param {Question} q @param {any} v @returns {[string, string][]} */
function choices(q, v) {
  if (q.type === "yesno") return [["true", "Yes"], ["false", "No"]];
  if (q.type === "choice") return q.options.filter(o => !o.gone || picked(v).includes(o.id)).map(o => /** @type {[string, string]} */ ([o.id, o.name]));
  /** @type {[string, string][]} */
  const out = [];
  for (let n = q.min; n <= q.max; n++) out.push([String(n), String(n)]);
  return out;
}
/** A tapped answer; tapping it again clears it. @param {string} key */
export function answer(key) {
  const [id, day, k] = key.split(":"), q = questionById(id); if (!q) return;
  if (q.many) {
    // Kept in the options' order, whichever was tapped first.
    const was = picked(q.answers[ymd(Number(day))]), now = q.options.map(o => o.id).filter(x => was.includes(x) !== (x === k));
    setAnswer(q, Number(day), now.length ? now : null);
    return;
  }
  const v = q.type === "yesno" ? k === "true" : q.type === "range" ? Number(k) : k;
  setAnswer(q, Number(day), q.answers[ymd(Number(day))] === v ? null : v);
}

/** Fills in the time it is: a span's start, then its end. @param {string} id */
export function answerNow(id) {
  const q = questionById(id); if (!q) return;
  const d = new Date(), v = d.getHours() * 60 + d.getMinutes(), was = q.answers[ymd(today())];
  setAnswer(q, today(), q.span ? withPart(was, was && /** @type {any} */ (was).from !== undefined ? "to" : "from", v) : v);
}
/** A span with its start or end changed (undefined: cleared); null when it has neither. */
function withPart(was, part, v) {
  const s = { ...was, [part]: v };
  if (v === undefined) delete s[part];
  return s.from === undefined && s.to === undefined ? null : s;
}

/** Text fields are as tall as what's in them. */
export function fitText() {
  for (const t of view.querySelectorAll("textarea")) { t.style.height = "auto"; t.style.height = `${t.scrollHeight}px`; }
}
// Typed answers are kept while typing (nothing is redrawn, so the keyboard
// stays), and become one step to undo on leaving the field.
export function initJournal() {
  let was = null, timer = 0;
  const field = e => { const el = targetOf(e), q = el.dataset && questionById(el.dataset.q); return q ? { el, q, day: Number(el.dataset.day) } : null; };
  const now = (q, day) => q.answers[ymd(day)] ?? null;
  const time = ({ el, q, day }) => {
    const m = /^(\d\d):(\d\d)/.exec(el.value), v = m ? Number(m[1]) * 60 + Number(m[2]) : undefined, had = q.answers[ymd(day)];
    if ((q.span ? (had || {})[el.dataset.part] : had) === v) return;
    typeAnswer(q, day, q.span ? withPart(had, el.dataset.part, v) : v ?? null);
    const s = q.answers[ymd(day)], total = q.span && s ? spanOf(s) : null, row = el.closest(".times"), done = q.span ? total !== null : !!m;
    $(".total", row).textContent = total === null ? "" : hm(total);
    if (done && $("button", row)) $("button", row).remove();
  };
  view.addEventListener("focusin", e => { const f = field(e); if (f) was = now(f.q, f.day); });
  view.addEventListener("input", e => {
    const f = field(e); if (!f) return;
    if (f.q.type === "time") { time(f); clearTimeout(timer); timer = window.setTimeout(save, 400); return; }
    const s = f.el.value.trim(), n = f.q.type === "number" ? parseNum(s) : s;
    if (n === null && s) return;   // not a number (yet)
    typeAnswer(f.q, f.day, n === "" ? null : n);
    if (f.q.type === "text") fitText();
    clearTimeout(timer); timer = window.setTimeout(save, 400);
  });
  view.addEventListener("change", e => {
    const f = field(e); if (!f || f.q.type === "time") return;
    clearTimeout(timer);
    if (f.q.type === "number") f.el.value = now(f.q, f.day) ?? "";
    answered(f.q, f.day, was); was = now(f.q, f.day);
    save();
  });
  // A time changes with every turn of the wheel, so it's one step to undo on
  // leaving it. (iOS may fill in an empty one on opening without saying so.)
  view.addEventListener("focusout", e => {
    const f = field(e); if (!f || f.q.type !== "time") return;
    clearTimeout(timer);
    time(f); answered(f.q, f.day, was); was = now(f.q, f.day);
    save();
  });
  view.addEventListener("keydown", e => { if (e.key === "Enter" && targetOf(e).tagName === "INPUT") targetOf(e).blur(); });
}
