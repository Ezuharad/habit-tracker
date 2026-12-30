// New Habit / Edit Habit: name, what it counts, its quota, what a tap does
// (adds a set amount, or asks for one) and colour. Deleting is the ⊖ while
// jiggling, not here.
// Build or Break is picked once, and what it counts can only change while
// nothing has been logged, since it would change what the past means.
import { COLORS, quotaNow, streak, tapAdds, ymd } from "../shared/rules.js";
import { save } from "./bridge.js";
import { data, sortHabits } from "./data.js";
import { $, esc, parseNum, today, uid } from "./helpers.js";
import { setQuota } from "./model.js";
import { render, setEdit, state } from "./render.js";
import { confirm, openSheet, toast } from "./sheets.js";

const KINDS = [["build", "Build"], ["break", "Break"]];
const COUNTS = [["times", "Times"], ["time", "Time"], ["custom", "Custom"]];
const TAPS = [["add", "Adds"], ["ask", "Asks"]];
const PERS = [["day", "Day"], ["week", "Week"], ["month", "Month"]];

/** @param {import("../shared/types").Habit | null} habit null for a new one @param {"build" | "break"} [kind0] */
export function habitForm(habit, kind0 = "build") {
  const editing = !!habit, q = editing ? quotaNow(habit) : null;
  const used = new Set(data.habits.map(h => h.color));
  const v = {
    kind: editing ? habit.kind : kind0,
    count: editing ? habit.count : "times",
    // "3 days a week" is a day's quota here, with the days beside it.
    per: q ? (q.each ? "day" : q.per) : "week",
    tap: !editing || tapAdds(habit) ? "add" : "ask",
    color: editing ? habit.color : COLORS.find(c => !used.has(c)) || COLORS[data.habits.length % COLORS.length],
  };
  const countLocked = editing && (Object.keys(habit.days).length > 0 || !!habit.timer);
  const seg = (key, opts) => `<div class="seg" data-seg="${key}">${opts.map(([k, n]) => `<button data-v="${k}">${n}</button>`).join("")}</div>`;
  // An amount field for each way of counting (only one shows): `id` is "q"
  // for the quota or "t" for what a tap adds.
  const amountRows = (id, n) => {
    const time = editing && habit.count === "time", hasTime = time && n !== null;
    return `<label id="${id}rownum"><span id="${id}name"></span><input id="${id}num" inputmode="decimal" placeholder="0" maxlength="7" autocomplete="off" enterkeyhint="done" value="${n === null || time ? "" : n}"></label>
        <div class="hm" id="${id}rowhm"><span>Time</span><label><input id="${id}h" inputmode="numeric" placeholder="0" maxlength="3" autocomplete="off" aria-label="Hours" value="${hasTime ? Math.floor(n / 60) : ""}">h</label><label><input id="${id}m" inputmode="numeric" placeholder="0" maxlength="2" autocomplete="off" aria-label="Minutes" value="${hasTime ? n % 60 : ""}">m</label></div>`;
  };
  const { sheet, close } = openSheet(`
      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>
        <div class="sheet-title">${editing ? "Edit Habit" : "New Habit"}</div>
        <button class="link bold" id="save">${editing ? "Save" : "Add"}</button></div>
      ${editing ? "" : seg("kind", KINDS)}
      <div class="form">
        <label><span>Name</span><input id="fname" placeholder="Required" maxlength="40" autocomplete="off" enterkeyhint="next" value="${editing ? esc(habit.name) : ""}"></label>
      </div>
      <div class="form-title" id="qtitle"></div>
      ${countLocked ? "" : seg("count", COUNTS)}
      <div class="form">
        <label id="rowunit"><span>Unit</span><input id="funit" placeholder="pages" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${editing ? esc(habit.unit || "") : ""}"></label>
        ${amountRows("q", q ? q.each || q.amount : null)}
      </div>
      <div class="form-title">Every</div>
      ${seg("per", PERS)}
      <div class="form" id="daysrow"><label><span>Days a week</span><input id="qdays" inputmode="numeric" maxlength="1" autocomplete="off" enterkeyhint="done" value="${q && q.each ? q.amount : 7}"></label></div>
      <div class="form-title">A tap</div>
      ${seg("tap", TAPS)}
      <div class="form" id="taprows">${amountRows("t", editing ? tapAdds(habit) || null : 1)}</div>
      <div class="form-title">Color</div>
      <div class="group swatches">${COLORS.map(c => `<button class="swatch" data-color="${c}" style="background:var(--c-${c})" aria-label="${c}"></button>`).join("")}</div>`);
  const f = id => $("#" + id, sheet);
  // The amount typed in the "q" or "t" fields: null if it isn't usable.
  const typed = id => {
    const val = x => f(id + x).value;
    if (v.count !== "time") { const n = parseNum(val("num")); return v.count === "times" && n % 1 ? null : n; }
    const h = parseNum(val("h") || "0"), m = parseNum(val("m") || "0");
    return h === null || m === null || (!val("h") && !val("m")) ? null : Math.round(h * 60 + m);
  };
  // 0 is a fine quota for a habit to break.
  const amount = () => { const n = typed("q"); return v.kind === "build" && !n ? null : n; };
  // Some days of the week: how many (1 to 7), or null if it isn't usable.
  const someDays = () => v.kind === "build" && v.per === "day";
  const days = () => { const n = parseNum(f("qdays").value); return n && n % 1 === 0 && n <= 7 ? n : null; };
  /** The quota as filled in. @returns {Omit<import("../shared/types").Quota, "from">} */
  const quota = () => someDays() && days() < 7 ? { amount: days(), per: "week", each: amount() } : { amount: amount(), per: /** @type {any} */ (v.per) };
  const draw = () => {
    sheet.querySelectorAll("[data-seg]").forEach(s => s.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === v[s.dataset.seg])));
    sheet.querySelectorAll("[data-color]").forEach(b => b.classList.toggle("on", b.dataset.color === v.color));
    f("qtitle").textContent = v.kind === "build" ? "At least" : "At most";
    f("rowunit").hidden = v.count !== "custom";
    for (const id of ["q", "t"]) {
      f(id + "rownum").hidden = v.count === "time";
      f(id + "rowhm").hidden = v.count !== "time";
      f(id + "name").textContent = v.count === "times" ? "Times" : "Amount";
    }
    f("daysrow").hidden = !someDays();
    f("taprows").hidden = v.tap === "ask";
    f("save").disabled = !f("fname").value.trim() || amount() === null || (someDays() && !days()) || (v.count === "custom" && !f("funit").value.trim()) || (v.tap === "add" && !typed("t"));
  };
  draw();
  sheet.addEventListener("input", draw);
  sheet.addEventListener("click", e => {
    const b = e.target.closest("[data-seg] button"), c = e.target.closest("[data-color]");
    if (b) {
      const key = b.parentElement.dataset.seg;
      // Times usually add 1; time and custom units usually ask.
      if (key === "count" && v.count !== b.dataset.v) v.tap = b.dataset.v === "times" ? "add" : "ask";
      v[key] = b.dataset.v;
    }
    if (c) v.color = c.dataset.color;
    if (b || c) draw();
  });
  // Enter moves to the next field, and leaves the last one.
  sheet.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
    e.preventDefault();
    const fields = [...sheet.querySelectorAll("input")].filter(x => x.offsetParent), i = fields.indexOf(e.target);
    if (i < fields.length - 1) fields[i + 1].focus(); else e.target.blur();
  });
  f("cancel").onclick = close;

  const commit = () => {
    const name = f("fname").value.trim();
    const fields = { name, color: v.color, count: /** @type {any} */ (v.count) };
    let h = habit;
    if (h) { Object.assign(h, fields); setQuota(h, quota()); }
    else {
      const from = ymd(today());
      h = { id: uid(), kind: /** @type {any} */ (v.kind), ...fields, created: from, quotas: [{ from, ...quota() }], days: {} };
      data.habits.push(h); sortHabits();
      state.tab = "habits";
    }
    if (v.count === "custom") h.unit = f("funit").value.trim(); else delete h.unit;
    h.tap = v.tap === "add" ? typed("t") : 0;
    save(); close(); render(); toast(editing ? "Saved" : `Added ${name}`);
  };
  f("save").onclick = () => {
    if (f("save").disabled) return;
    const per = quota().per, s = editing && per !== q.per ? streak(data, habit, today()) : null;
    if (s && s.best > 0) confirm("Start a new streak?", `${habit.name}'s streak counts ${q.per}s. Changing to ${per}s starts it over.`, "Change", commit);
    else commit();
  };
}

/** ⊖ while jiggling. @param {import("../shared/types").Habit} habit */
export function deleteHabit(habit) {
  confirm(`Delete ${habit.name}?`, "Its streak and history go too. This can't be undone.", "Delete Habit", () => {
    data.habits = data.habits.filter(x => x !== habit);
    for (const x of data.vacations) x.habits = x.habits.filter(id => id !== habit.id);
    data.vacations = data.vacations.filter(x => x.habits.length);
    if (!data.habits.length) setEdit(false);
    save(); render(); toast(`${habit.name} deleted`);
  });
}
