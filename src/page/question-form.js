// New Question / Edit Question: the question, how it's answered, and colour.
// How it's answered can only change while there are no answers, except that a
// choice of one can become a choice of several.
import { COLORS, picked, ymd } from "../shared/rules.js";
import { save } from "./bridge.js";
import { data } from "./data.js";
import { $, esc, today, uid } from "./helpers.js";
import { render, setEdit, state } from "./render.js";
import { confirm, openSheet, toast } from "./sheets.js";

/** @typedef {import("../shared/types").Question} Question */

const TYPES = [["range", "Range"], ["choice", "Choice"], ["number", "Number"], ["yesno", "Yes/No"], ["time", "Time"], ["text", "Text"]];
const PICKS = [["one", "Pick One"], ["many", "Pick Several"]];
const SPANS = [["one", "One Time"], ["span", "Start and End"]];
const MAX_OPTIONS = 12;

/** @param {Question | null} question null for a new one */
export function questionForm(question) {
  const editing = !!question, taken = new Set(data.questions.map(q => q.color));
  const v = {
    type: editing ? question.type : "range",
    pick: editing && question.many ? "many" : "one",
    span: editing && question.span ? "span" : "one",
    color: editing ? question.color : COLORS.find(c => !taken.has(c)) || COLORS[data.questions.length % COLORS.length],
  };
  const locked = editing && Object.keys(question.answers).length > 0;
  const pick = (id, name, from, to, on) => `<label><span>${name}</span><select id="${id}">${Array.from({ length: to - from + 1 }, (_, i) => from + i).map(n => `<option${n === on ? " selected" : ""}>${n}</option>`).join("")}</select></label>`;
  const option = (o = null) => `<label class="opt"><button class="rm" aria-label="Remove option"><span></span></button><input data-opt="${o ? o.id : ""}" placeholder="Option" maxlength="24" autocomplete="off" enterkeyhint="next" value="${o ? esc(o.name) : ""}"></label>`;
  const { sheet, close } = openSheet(`
      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>
        <div class="sheet-title">${editing ? "Edit Question" : "New Question"}</div>
        <button class="link bold" id="save">${editing ? "Save" : "Add"}</button></div>
      <div class="form"><label><input id="qtext" class="wide" aria-label="Question" placeholder="Question" maxlength="80" autocomplete="off" enterkeyhint="next" value="${editing ? esc(question.name) : ""}"></label></div>
      ${locked ? "" : `<div class="form-title">Answer</div><div class="seg" id="types" data-seg="type">${TYPES.map(([k, n]) => `<button data-v="${k}">${n}</button>`).join("")}</div>`}
      <div class="form" data-for="range">${pick("min", "From", 0, 1, editing ? question.min : 1)}${pick("max", "To", 2, 10, editing && question.max ? question.max : 5)}</div>
      ${locked && question.many ? "" : `<div class="seg" data-for="choice" data-seg="pick">${PICKS.map(([k, n]) => `<button data-v="${k}">${n}</button>`).join("")}</div>`}
      <div class="form" data-for="choice" id="options">${((editing && question.options) || []).filter(o => !o.gone).map(option).join("")}</div>
      ${locked ? "" : `<div class="seg" data-for="time" data-seg="span">${SPANS.map(([k, n]) => `<button data-v="${k}">${n}</button>`).join("")}</div>`}
      <div class="form" data-for="number"><label><span>Unit</span><input id="unit" placeholder="Optional" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="done" value="${editing ? esc(question.unit || "") : ""}"></label></div>
      <div class="form-title">Color</div>
      <div class="group swatches">${COLORS.map(c => `<button class="swatch" data-color="${c}" style="background:var(--c-${c})" aria-label="${c}"></button>`).join("")}</div>`);
  const f = id => $("#" + id, sheet);
  /** @returns {HTMLInputElement[]} */
  const inputs = () => [...sheet.querySelectorAll("[data-opt]")];
  const options = () => inputs().map(x => ({ id: x.dataset.opt, name: x.value.trim() })).filter(o => o.name);
  const draw = () => {
    // There's always one empty option at the end to type in.
    const all = inputs();
    if ((!all.length || all[all.length - 1].value.trim()) && all.length < MAX_OPTIONS) f("options").insertAdjacentHTML("beforeend", option());
    sheet.querySelectorAll("[data-for]").forEach(x => { x.hidden = x.dataset.for !== v.type; });
    sheet.querySelectorAll("[data-seg] button").forEach(b => b.classList.toggle("on", b.dataset.v === v[b.parentElement.dataset.seg]));
    sheet.querySelectorAll("[data-color]").forEach(b => b.classList.toggle("on", b.dataset.color === v.color));
    const names = options().map(o => o.name.toLowerCase());
    f("save").disabled = !f("qtext").value.trim() || (v.type === "choice" && (names.length < 2 || new Set(names).size < names.length));
  };
  draw();
  sheet.addEventListener("input", draw);
  sheet.addEventListener("click", e => {
    const t = e.target.closest("[data-seg] button"), c = e.target.closest("[data-color]"), rm = e.target.closest(".rm");
    if (t) v[t.parentElement.dataset.seg] = t.dataset.v;
    if (c) v.color = c.dataset.color;
    if (rm) { e.preventDefault(); rm.closest(".opt").remove(); }
    if (t || c || rm) draw();
  });
  sheet.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
    e.preventDefault();
    const fields = [...sheet.querySelectorAll("input")].filter(x => x.offsetParent), i = fields.indexOf(e.target);
    if (i < fields.length - 1) fields[i + 1].focus(); else e.target.blur();
  });
  f("cancel").onclick = close;
  f("save").onclick = () => {
    if (f("save").disabled) return;
    /** @type {Question} */
    const q = question || { id: uid(), name: "", type: "text", color: "", created: ymd(today()), answers: {} };
    const old = q.options || [];
    q.name = f("qtext").value.trim(); q.type = /** @type {any} */ (v.type); q.color = v.color;
    delete q.min; delete q.max; delete q.options; delete q.unit; delete q.many; delete q.span;
    if (q.type === "range") { q.min = Number(f("min").value); q.max = Number(f("max").value); }
    if (q.type === "time" && v.span === "span") q.span = true;
    if (q.type === "number" && f("unit").value.trim()) q.unit = f("unit").value.trim();
    if (q.type === "choice") {
      const now = options().map(o => ({ id: o.id || uid(), name: o.name })), used = new Set(Object.values(q.answers).flatMap(picked));
      if (v.pick === "many") {
        q.many = true;
        for (const day in q.answers) q.answers[day] = picked(q.answers[day]);
      }
      // Removed options stay, hidden, for the days they were picked.
      q.options = [...now, ...old.filter(o => used.has(o.id) && !now.some(n => n.id === o.id)).map(o => ({ ...o, gone: true }))];
    }
    if (!editing) { data.questions.push(q); state.tab = "journal"; }
    save(); close(); render(); toast(editing ? "Saved" : "Question added");
  };
}

/** ⊖ while jiggling. @param {Question} question */
export function deleteQuestion(question) {
  confirm("Delete this question?", `“${question.name}” and all its answers go. This can't be undone.`, "Delete Question", () => {
    data.questions = data.questions.filter(x => x !== question);
    if (!data.questions.length) setEdit(false);
    save(); render(); toast("Question deleted");
  });
}
