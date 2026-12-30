// New Habit / Edit Habit: name, what it counts, its quota and colour.
// Build or Break is picked once, and what it counts can only change while
// nothing has been logged, since it would change what the past means.
import { COLORS, quotaNow, streak, ymd } from "../shared/rules.js";
import { save } from "./bridge.js";
import { data } from "./data.js";
import { $, esc, parseNum, today, uid } from "./helpers.js";
import { setQuota } from "./model.js";
import { render, state } from "./render.js";
import { confirm, openSheet, toast } from "./sheets.js";

const KINDS = [["build", "Build"], ["break", "Break"]];
const COUNTS = [["times", "Times"], ["time", "Time"], ["custom", "Custom"]];
const PERS = [["day", "Day"], ["week", "Week"], ["month", "Month"]];

/** @param {import("../shared/types").Habit | null} habit null for a new one @param {"build" | "break"} [kind0] */
export function habitForm(habit, kind0 = "build") {
  const editing = !!habit, q = editing ? quotaNow(habit) : null;
  const used = new Set(data.habits.map(h => h.color));
  const v = {
    kind: editing ? habit.kind : kind0,
    count: editing ? habit.count : "times",
    per: q ? q.per : "week",
    color: editing ? habit.color : COLORS.find(c => !used.has(c)) || COLORS[data.habits.length % COLORS.length],
  };
  const countLocked = editing && (Object.keys(habit.days).length > 0 || !!habit.timer);
  const seg = (key, opts) => `<div class="seg" data-seg="${key}">${opts.map(([k, n]) => `<button data-v="${k}">${n}</button>`).join("")}</div>`;
  const inTime = q && habit.count === "time";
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
        <label id="rownum"><span id="numname"></span><input id="fnum" inputmode="decimal" placeholder="0" maxlength="7" autocomplete="off" enterkeyhint="done" value="${q ? inTime ? "" : q.amount : ""}"></label>
        <div class="hm" id="rowhm"><span>Time</span><label><input id="fh" inputmode="numeric" placeholder="0" maxlength="3" autocomplete="off" aria-label="Hours" value="${inTime ? Math.floor(q.amount / 60) : ""}">h</label><label><input id="fm" inputmode="numeric" placeholder="0" maxlength="2" autocomplete="off" aria-label="Minutes" value="${inTime ? q.amount % 60 : ""}">m</label></div>
      </div>
      <div class="form-title">Every</div>
      ${seg("per", PERS)}
      <div class="form-title">Color</div>
      <div class="group swatches">${COLORS.map(c => `<button class="swatch" data-color="${c}" style="background:var(--c-${c})" aria-label="${c}"></button>`).join("")}</div>
      ${editing ? `<div class="form-btns"><button class="danger-btn" id="delete">Delete Habit</button></div>` : ""}`);
  const f = id => $("#" + id, sheet);
  // The quota as typed: null if it isn't usable. 0 is fine for a habit to break.
  const amount = () => {
    let n;
    if (v.count === "time") {
      const h = parseNum(f("fh").value || "0"), m = parseNum(f("fm").value || "0");
      n = h === null || m === null || (!f("fh").value && !f("fm").value) ? null : Math.round(h * 60 + m);
    } else n = parseNum(f("fnum").value);
    if (n !== null && v.count === "times" && n % 1) return null;
    return n === null || (v.kind === "build" && n <= 0) ? null : n;
  };
  const draw = () => {
    sheet.querySelectorAll("[data-seg]").forEach(s => s.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === v[s.dataset.seg])));
    sheet.querySelectorAll("[data-color]").forEach(b => b.classList.toggle("on", b.dataset.color === v.color));
    f("qtitle").textContent = v.kind === "build" ? "At least" : "At most";
    f("rowunit").hidden = v.count !== "custom";
    f("rownum").hidden = v.count === "time";
    f("rowhm").hidden = v.count !== "time";
    f("numname").textContent = v.count === "times" ? "Times" : "Amount";
    f("save").disabled = !f("fname").value.trim() || amount() === null || (v.count === "custom" && !f("funit").value.trim());
  };
  draw();
  sheet.addEventListener("input", draw);
  sheet.addEventListener("click", e => {
    const b = e.target.closest("[data-seg] button"), c = e.target.closest("[data-color]");
    if (b) v[b.parentElement.dataset.seg] = b.dataset.v;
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
    const name = f("fname").value.trim(), n = amount();
    const fields = { name, color: v.color, count: /** @type {any} */ (v.count) };
    let h = habit;
    if (h) { Object.assign(h, fields); setQuota(h, n, /** @type {any} */ (v.per)); }
    else {
      const from = ymd(today());
      h = { id: uid(), kind: /** @type {any} */ (v.kind), ...fields, created: from, quotas: [{ from, amount: n, per: /** @type {any} */ (v.per) }], days: {} };
      data.habits.push(h);
      state.tab = "habits";
    }
    if (v.count === "custom") h.unit = f("funit").value.trim(); else delete h.unit;
    save(); close(); render(); toast(editing ? "Saved" : `Added ${name}`);
  };
  f("save").onclick = () => {
    if (f("save").disabled) return;
    const s = editing && v.per !== q.per ? streak(data, habit, today()) : null;
    if (s && s.best > 0) confirm("Start a new streak?", `${habit.name}'s streak counts ${q.per}s. Changing to ${v.per}s starts it over.`, "Change", commit);
    else commit();
  };
  if (editing) f("delete").onclick = () => confirm(`Delete ${habit.name}?`, "Its streak and history go too. This can't be undone.", "Delete Habit", () => {
    data.habits = data.habits.filter(x => x !== habit);
    for (const x of data.vacations) x.habits = x.habits.filter(id => id !== habit.id);
    data.vacations = data.vacations.filter(x => x.habits.length);
    save(); close(); render(); toast(`${habit.name} deleted`);
  });
}
