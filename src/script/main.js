// The habit tracker for Scriptable.
//
// Built from the files in src/ into one script in dist/ (npm run build),
// starting here (the Scriptable side) and at src/page/main.js (the app
// inside the web view). How it was started decides what it does:
//
//   • by a widget: draw it (widget.js)
//   • by a Shortcut with a text ("Exercise", "Reading 20"): log that and
//     answer, without showing the app (shared/log.js)
//   • by a widget's + (a link with ?log=<habit id>): log it, then show the app
//   • otherwise: show the app (app.js)
//
// Data: iCloud Drive/Scriptable/<FOLDER>/data.json (a copy is kept as
// data-backup.json each time the app opens).
import { addDay, logText } from "../shared/log.js";
import { dayOf, tapAdds } from "../shared/rules.js";
import { runApp } from "./app.js";
import { loadData, saveData } from "./storage.js";
import { buildWidget } from "./widget.js";

const today = dayOf(Date.now());

if (config.runsInWidget) {
  Script.setWidget(buildWidget(await loadData(false), config.widgetFamily, args.widgetParameter));
} else if (args.shortcutParameter != null || config.runsWithSiri) {
  const data = await loadData(false);
  const r = logText(data, String(args.shortcutParameter ?? ""), today);
  if (r.logged) saveData(data);
  Script.setShortcutOutput(r.say);
} else {
  await runApp(await logLink((args.queryParameters || {}).log));
}
Script.complete();

// A widget's +. It's logged here rather than by the page, which iOS can shut
// down while the app is still opening. A habit that asks for an amount, or
// whose timer is running, is left to the page.
/** @param {string | undefined} id @returns {Promise<import("../shared/types").Launch | null>} */
async function logLink(id) {
  if (!id) return null;
  const data = await loadData(), h = data.habits.find(x => x.id === id);
  if (!h) return null;
  if (h.timer || !tapAdds(h)) return { ask: id };
  const logged = addDay(h, today, tapAdds(h));
  saveData(data);
  return { logged };
}
