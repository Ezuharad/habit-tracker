// Hold a habit or a journal question to jiggle, then drag to reorder it (a
// habit within Build or Break), as in Gudget. While jiggling, the grip drags
// at once, a tap edits it and ⊖ deletes it (actions.js).
import { suppressTaps } from "./actions.js";
import { save } from "./bridge.js";
import { data } from "./data.js";
import { targetOf } from "./helpers.js";
import { habitById, ofKind, questionById } from "./model.js";
import { render, setEdit, state } from "./render.js";

let drag = null;
// Called once at start.
export function initDrag() {
  document.addEventListener("touchstart", e => {
    if (e.touches.length > 1) { cancelPress(); return; }
    const row = targetOf(e).closest(".jig");
    if (!row || targetOf(e).closest(".del, input, textarea")) return;
    const t = e.touches[0];
    drag = { row, sx: t.clientX, sy: t.clientY, cy: t.clientY, scroll0: scrollY, active: false, timer: 0 };
    if (state.edit && targetOf(e).closest(".grip")) startDrag();
    else drag.timer = setTimeout(() => { setEdit(true); startDrag(); }, 420);
  }, { passive: true });

  document.addEventListener("touchmove", e => {
    if (!drag) return;
    const t = e.touches[0];
    if (!drag.active) {
      if (Math.hypot(t.clientX - drag.sx, t.clientY - drag.sy) > 10) cancelPress();
      return;
    }
    e.preventDefault();
    drag.cy = t.clientY;
    updateDrag();
  }, { passive: false });

  document.addEventListener("touchend", endPress);
  document.addEventListener("touchcancel", endPress);
}

function cancelPress() { if (drag && !drag.active) { clearTimeout(drag.timer); drag = null; } }

function startDrag() {
  const rows = [...drag.row.parentElement.children];
  drag.rows = rows;
  drag.index = drag.target = rows.indexOf(drag.row);
  // Questions differ in height, so each row's place is kept.
  drag.tops = rows.map(r => r.getBoundingClientRect().top + scrollY);
  drag.heights = rows.map(r => r.offsetHeight);
  drag.pitch = drag.row.offsetHeight + (rows.length > 1 ? drag.tops[1] - drag.tops[0] - drag.heights[0] : 0);
  drag.active = true;
  document.body.classList.add("dragging");
  drag.row.classList.add("lifted");
  drag.row.style.transform = "scale(1.03)";
  suppressTaps(Infinity);
  autoScroll();
}

function updateDrag() {
  const dy = (drag.cy + scrollY) - (drag.sy + drag.scroll0);
  drag.row.style.transform = `translateY(${dy}px) scale(1.03)`;
  const top = drag.tops[drag.index] + dy, bottom = top + drag.heights[drag.index];
  let t = 0;
  // swap once the dragged row's edge reaches the middle of its neighbour
  drag.tops.forEach((y, j) => {
    const mid = y + drag.heights[j] / 2;
    if (j < drag.index ? top > mid : j > drag.index && bottom > mid) t++;
  });
  drag.target = t;
  drag.rows.forEach((r, j) => {
    if (j === drag.index) return;
    const shift = j > drag.index && j <= t ? -drag.pitch : j >= t && j < drag.index ? drag.pitch : 0;
    r.style.transform = shift ? `translateY(${shift}px)` : "";
  });
}

function autoScroll() {
  if (!drag || !drag.active) return;
  const top = 90, bottom = innerHeight - 140;
  const v = drag.cy < top ? -Math.ceil((top - drag.cy) / 8) : drag.cy > bottom ? Math.ceil((drag.cy - bottom) / 8) : 0;
  if (v) { scrollBy(0, v); updateDrag(); }
  drag.raf = requestAnimationFrame(autoScroll);
}

function endPress() {
  if (!drag) return;
  clearTimeout(drag.timer);
  if (drag.active) {
    const { row, index, target, rows, tops, heights } = drag;
    const edge = i => target > index ? tops[i] + heights[i] : tops[i];
    cancelAnimationFrame(drag.raf);
    row.style.transition = "transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s";
    row.style.transform = `translateY(${edge(target) - edge(index)}px)`;
    row.classList.remove("lifted");
    setTimeout(() => {
      document.body.classList.remove("dragging");
      if (target !== index) {
        const list = rows.map(r => habitById(r.dataset.id) || questionById(r.dataset.id)), [moved] = list.splice(index, 1);
        list.splice(target, 0, moved);
        if (!("kind" in moved)) data.questions = list;
        else data.habits = moved.kind === "build" ? [...list, ...ofKind("break")] : [...ofKind("build"), ...list];
        save();
      }
      render();
    }, 200);
    suppressTaps(Date.now() + 450);
  }
  drag = null;
}
