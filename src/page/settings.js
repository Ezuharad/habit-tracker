// Settings: vacations, the first day of the week, and the version.
import { dayNum, ymd } from "../shared/rules.js";
import { save } from "./bridge.js";
import { BUILD, VER, data } from "./data.js";
import { $, esc, today, uid, words } from "./helpers.js";
import { I } from "./icons.js";
import { color, render } from "./render.js";
import { openSheet, toast } from "./sheets.js";

/** @typedef {import("../shared/types").Vacation} Vacation */

const short = s => words(dayNum(s), { month: "short", day: "numeric" });
const range = v => v.from === v.to ? short(v.from) : `${short(v.from)} – ${short(v.to)}`;

export function settingsSheet() {
  const { sheet, close, live } = openSheet(`
      <div class="sheet-head"><span></span><div class="sheet-title">Settings</div><button class="link bold" id="done">Done</button></div>
      <div id="setbody"></div>`);
  const draw = () => {
    const list = [...data.vacations].sort((a, b) => b.from.localeCompare(a.from));
    $("#setbody", sheet).innerHTML = `
      <div class="form-title">Vacations</div>
      ${list.length ? `<div class="group">${list.map(v => `<button class="set-row" data-vac="${v.id}"><span>${range(v)}</span><span class="val">${v.habits.length} habit${v.habits.length === 1 ? "" : "s"}</span>${I.disc}</button>`).join("")}</div>` : ""}
      ${data.habits.length ? `<button class="add-btn${list.length ? "" : " first"}" id="addvac">Add Vacation</button>` : ""}
      <div class="form-title">Week starts on</div>
      <div class="seg">${["Sunday", "Monday"].map((n, i) => `<button data-ws="${i}" class="${(data.settings.weekStart || 0) === i ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="form-title">About</div>
      <div class="group"><div class="set-row"><span>Version</span><span class="val" id="ver">${esc(VER)} (${esc(BUILD)})</span></div></div>`;
  };
  draw(); live(draw);
  $("#done", sheet).onclick = close;
  sheet.addEventListener("click", e => {
    const ws = e.target.closest("[data-ws]"), vac = e.target.closest("[data-vac]");
    if (ws) { data.settings.weekStart = /** @type {0 | 1} */ (Number(ws.dataset.ws)); save(); render(); }
    else if (vac) vacationForm(data.vacations.find(v => v.id === vac.dataset.vac));
    else if (e.target.closest("#addvac")) vacationForm(null);
  });
}

/** @param {Vacation | null} vac null for a new one */
function vacationForm(vac) {
  const t = ymd(today());
  // Habits to build are picked at first; a trip isn't usually a break from quitting.
  const picked = new Set(vac ? vac.habits : data.habits.filter(h => h.kind === "build").map(h => h.id));
  const { sheet, close } = openSheet(`
      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>
        <div class="sheet-title">${vac ? "Vacation" : "New Vacation"}</div>
        <button class="link bold" id="save">${vac ? "Save" : "Add"}</button></div>
      <div class="form">
        <label><span>First Day</span><input type="date" id="vfrom" value="${vac ? vac.from : t}"></label>
        <label><span>Last Day</span><input type="date" id="vto" value="${vac ? vac.to : t}"></label>
      </div>
      <div class="form-title">Protects</div>
      <div class="group">${data.habits.map(h => `<button class="set-row check" data-h="${h.id}" role="checkbox"><span><i class="dot" style="background:${color(h)}"></i>${esc(h.name)}</span>${I.tick}</button>`).join("")}</div>
      ${vac ? `<div class="form-btns"><button class="danger-btn" id="delete">Delete Vacation</button></div>` : ""}`);
  const from = $("#vfrom", sheet), to = $("#vto", sheet), ok = $("#save", sheet);
  const draw = () => {
    sheet.querySelectorAll("[data-h]").forEach(b => { const on = picked.has(b.dataset.h); b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
    ok.disabled = !from.value || !to.value || to.value < from.value || !picked.size;
  };
  draw();
  // Moving the first day past the last one moves that along.
  from.addEventListener("input", () => { if (from.value && to.value < from.value) to.value = from.value; draw(); });
  to.addEventListener("input", draw);
  sheet.addEventListener("click", e => {
    const b = e.target.closest("[data-h]"); if (!b) return;
    if (!picked.delete(b.dataset.h)) picked.add(b.dataset.h);
    draw();
  });
  $("#cancel", sheet).onclick = close;
  ok.onclick = () => {
    if (ok.disabled) return;
    const fields = { from: from.value, to: to.value, habits: data.habits.map(h => h.id).filter(id => picked.has(id)) };
    if (vac) Object.assign(vac, fields); else data.vacations.push({ id: uid(), ...fields });
    save(); close(); render(); toast(vac ? "Saved" : "Vacation added");
  };
  if (vac) $("#delete", sheet).onclick = () => {
    data.vacations = data.vacations.filter(v => v !== vac);
    save(); close(); render(); toast("Vacation deleted");
  };
}
