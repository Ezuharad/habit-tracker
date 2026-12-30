// What the Scriptable side put in the page (see script/page.js), with
// defaults filled in so files from older versions load.
const boot = window.__boot;
export const NAME = boot.name;
export const VER = boot.ver;
export const BUILD = boot.build;
export const LAUNCH = boot.launch;
/** @type {import("../shared/types").Data} */
export const data = boot.data;
data.version = data.version || 1;
data.habits = data.habits || [];
data.questions = data.questions || [];
data.vacations = data.vacations || [];
data.settings = data.settings || {};
for (const h of data.habits) h.days = h.days || {};
for (const q of data.questions) q.answers = q.answers || {};
// Habits to build come first everywhere, then habits to break, each in the
// order they were dragged into.
export const sortHabits = () => data.habits.sort((a, b) => Number(a.kind === "break") - Number(b.kind === "break"));
sortHabits();
