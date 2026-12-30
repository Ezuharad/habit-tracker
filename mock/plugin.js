// What the shared Scriptable mock (../scriptable-mock) needs to know about
// this app. See ../scriptable-mock/README.md for everything a plugin can give.
import { makeSample } from "/app/sample-data.js";

export default {
  title: "Habit Tracker",
  dataPath: "HabitTracker/data.json",
  tile: ["#ffb340", "#ff9500"],
  note: "Data stays in this browser.",
  sampleLabel: "Load sample habits",
  sampleLog: "Loaded sample habits",
  sample: now => makeSample(now),
  empty: () => ({ data: { version: 1, habits: [], vacations: [], settings: {} } }),
  stats: d => `${(d.habits || []).length} habits · ${(d.vacations || []).length} vacations`,
};
