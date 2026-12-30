// A day in History: how much of each habit was done, to fill in or correct.
import { amountText, ymd } from "../shared/rules.js";
import { openJournal } from "./actions.js";
import { amountSheet } from "./amount-sheet.js";
import { data } from "./data.js";
import { $, dayName, esc } from "./helpers.js";
import { I } from "./icons.js";
import { addTo, habitById } from "./model.js";
import { color, state } from "./render.js";
import { openSheet } from "./sheets.js";

/** @param {number} day */
export function daySheet(day) {
  const { sheet, close, live } = openSheet(`
      <div class="sheet-head"><span></span><div class="sheet-title">${dayName(day)}</div><button class="link bold" id="done">Done</button></div>
      <div class="group" id="dayList"></div>`);
  const draw = () => {
    const habits = data.habits.filter(h => !state.only || h.id === state.only);
    $("#dayList", sheet).innerHTML = habits.map(h => {
      const v = h.days[ymd(day)] || 0, dot = `<i class="dot" style="background:${color(h)}"></i>`;
      return h.count === "times"
        ? `<div class="set-row" data-habit="${h.id}"><span class="nm">${dot}${esc(h.name)}</span>
            <div class="stepper"><button data-by="-1" aria-label="One less"${v ? "" : " disabled"}>${I.minus}</button><b>${v}</b><button data-by="1" aria-label="One more">${I.plus}</button></div></div>`
        : `<button class="set-row" data-habit="${h.id}"><span class="nm">${dot}${esc(h.name)}</span><span class="val cut">${v ? esc(amountText(h, v)) : "None"}</span>${I.disc}</button>`;
    }).join("") + (data.questions.length && !state.only ? `<button class="set-row" id="toJournal"><span class="nm">Journal</span><span class="val">${data.questions.filter(q => ymd(day) in q.answers).length} of ${data.questions.length}</span>${I.disc}</button>` : "");
  };
  draw(); live(draw);
  $("#done", sheet).onclick = close;
  sheet.addEventListener("click", e => {
    if (e.target.closest("#toJournal")) { close(); openJournal(day); return; }
    const row = e.target.closest("[data-habit]"), by = e.target.closest("[data-by]");
    const h = row && habitById(row.dataset.habit); if (!h) return;
    if (by) addTo(h, day, Number(by.dataset.by));
    else if (h.count !== "times") amountSheet(h, day, { set: true });
  });
}
