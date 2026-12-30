// Page → Scriptable bridge.
// Messages to the Scriptable side queue up here until it asks for the next
// one (by calling __wait). Only the latest save needs to be kept. With nothing
// to send, the page answers "" after 2 s anyway, so the Scriptable side knows
// it's still alive (see script/main.js).
import { data } from "./data.js";

let waiter = null, waiting = "";
window.__wait = function () {
  if (waiting) { const m = waiting; waiting = ""; completion(m); return; }
  const done = completion;
  waiter = done;
  setTimeout(() => { if (waiter === done) { waiter = null; done(""); } }, 2000);
};
// Back on screen: answer now, so the Scriptable side checks at once whether a
// Shortcut or a widget changed the data meanwhile (script/app.js).
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && waiter) { const w = waiter; waiter = null; w(""); }
});
export function save() {
  const m = JSON.stringify({ type: "save", data });
  if (waiter) { const w = waiter; waiter = null; w(m); } else waiting = m;
}
