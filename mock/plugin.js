// What the shared Scriptable mock (../scriptable-mock) needs to know about
// this app. See ../scriptable-mock/README.md for everything a plugin can give.
import { makeSample } from "/app/sample-data.js";

export default {
  title: "Groutine",
  dataPath: "Groutine/data.json",
  tile: ["#ffb340", "#ff9500"],
  note: "Data stays in this browser.",
  sampleLabel: "Load sample habits and journal",
  sampleLog: "Loaded sample habits and journal",
  sample: now => makeSample(now),
  empty: () => ({ data: { version: 1, habits: [], questions: [], vacations: [], settings: {} } }),
  // Software Update's pretend release, signed with the test keys by mock/server.js.
  signRelease: async code => {
    const r = await fetch("/sign-release", { method: "POST", body: code });
    return r.ok ? r.text() : null;
  },
  widgets: true,
  widgetParamPlaceholder: "(all habits)",
  widgetParams: d => (d.habits || []).map(h => h.name),
  // What a Shortcut does: run the script with a text, without the app.
  panels: `<div class="card"><h2>Shortcut</h2>
      <form id="shortcut" style="display:flex;gap:8px"><input id="scText" placeholder="Reading 20" autocomplete="off" style="flex:1;min-width:0"><button>Run</button></form>
      <div id="scOut" style="margin-top:8px;min-height:1.3em"></div></div>`,
  init(sim) {
    sim.$("#shortcut").onsubmit = async e => {
      e.preventDefault();
      try { sim.$("#scOut").textContent = await sim.runShortcut(sim.$("#scText").value); }
      catch (err) { sim.showError(String(err)); }
    };
  },
  stats: d => `${(d.habits || []).length} habits · ${(d.questions || []).length} questions · ${(d.vacations || []).length} vacations`,
};
