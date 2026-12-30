// Home Screen: small, medium, large. Lock Screen: inline, circular,
// rectangular. The widget's Parameter picks habits by name: one shows it by
// itself, several ("Reading, Smoking") a list of them, none all of them.
//
// Scriptable's widgets can't do anything in place: a tap opens a link. In
// medium and large ones every habit has a + whose link logs it (main.js);
// a small one has room for one link only, so with one habit it's all +.
import { num, progress, progressShort, progressText, periods, streak, dayOf } from "../shared/rules.js";

/** @typedef {import("../shared/types").Habit} Habit */
/** @typedef {{ h: Habit, p: ReturnType<typeof progress>, s: ReturnType<typeof streak> }} Row */

const PALETTE = {
  blue: ["#007AFF", "#0A84FF"], green: ["#34C759", "#30D158"], orange: ["#FF9500", "#FF9F0A"],
  purple: ["#AF52DE", "#BF5AF2"], pink: ["#FF2D55", "#FF375F"], teal: ["#30B0C7", "#40CBE0"],
  yellow: ["#FFCC00", "#FFD60A"], indigo: ["#5856D6", "#5E5CE6"], brown: ["#A2845E", "#AC8E68"],
  mint: ["#00C7BE", "#63E6E2"], red: ["#FF3B30", "#FF453A"], gray: ["#8E8E93", "#98989D"],
};
const dyn = (l, d) => Color.dynamic(new Color(l), new Color(d));
const WC = {
  bg: dyn("#FFFFFF", "#1C1C1E"), label: dyn("#000000", "#FFFFFF"), sec: dyn("#8A8A8E", "#98989F"),
  fill: dyn("#E5E5EA", "#3A3A3C"), orange: dyn("#FF9500", "#FF9F0A"), red: dyn("#FF3B30", "#FF453A"),
  blue: dyn("#007AFF", "#0A84FF"), off: dyn("#C5C5C7", "#545458"),
};
const colorOf = h => { const p = PALETTE[h.color] || PALETTE.gray; return dyn(p[0], p[1]); };

const openURL = () => URLScheme.forRunningScript();
const logURL = h => { const u = openURL(); return `${u}${u.includes("?") ? "&" : "?"}log=${encodeURIComponent(h.id)}`; };

function text(parent, str, size, color, weight = "regular") {
  const t = parent.addText(str);
  t.font = weight === "bold" ? Font.boldRoundedSystemFont(size) : weight === "semibold" ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  if (color) t.textColor = color;
  t.lineLimit = 1; t.minimumScaleFactor = 0.6;
  return t;
}
// Rough width of text in points, on the wide side.
function textW(str, size) {
  let em = 0;
  for (const c of str) em += c === " " ? 0.28 : /[.,:'/]/.test(c) ? 0.34 : /[A-Z]/.test(c) ? 0.7 : /[0-9]/.test(c) ? 0.64 : /[mw]/.test(c) ? 0.88 : 0.57;
  return Math.ceil(em * size) + 2;
}
function symbol(parent, name, size, color) {
  const img = parent.addImage(SFSymbol.named(name).image);
  img.imageSize = new Size(size, size);
  if (color) img.tintColor = color;
  return img;
}
// A bar with fixed widths throughout: stretchy spacers have a minimum width
// on iOS, which would cut a full bar short.
function meter(parent, width, r) {
  const track = parent.addStack();
  track.size = new Size(width, 6); track.cornerRadius = 3; track.backgroundColor = WC.fill;
  const w = r.p.frac > 0 ? Math.min(width, Math.max(6, Math.round(width * r.p.frac))) : 0;
  if (w) {
    const bar = track.addStack();
    bar.size = new Size(w, 6); bar.cornerRadius = 3; bar.backgroundColor = r.p.over ? WC.red : colorOf(r.h);
  }
  if (width - w > 0) track.addSpacer(width - w);
}
function flame(parent, r, size) {
  symbol(parent, "flame.fill", size, r.s.now ? WC.orange : WC.off);
  parent.addSpacer(2);
  text(parent, String(r.s.now), size, r.s.now ? WC.label : WC.sec, "bold");
}
const flameW = (r, size) => size + 2 + textW(String(r.s.now), size);
function plus(parent, r, size) {
  const b = parent.addStack();
  b.size = new Size(size, size); b.cornerRadius = size / 2; b.backgroundColor = WC.fill;
  b.centerAlignContent();
  const icon = Math.round(size * 0.5), side = (size - icon) / 2;
  b.addSpacer(side);
  symbol(b, r.h.timer ? "timer" : "plus", icon, WC.blue);
  b.addSpacer(side);
  return b;
}

// How much is done, in words that fit a small widget.
const progressLine = r => r.p.each ? `${progressShort(r.h, r.p)} · ${num(r.h, r.p.now)}/${num(r.h, r.p.each)}` : progressText(r.h, r.p);

// A habit in a list: dot, name, how much is done, the streak, a bar under
// them, and (if there's room) its +.
function habitRow(parent, r, width, withPlus) {
  const row = parent.addStack(); row.centerAlignContent();
  const W = withPlus ? width - 40 : width, size = withPlus ? 13 : 12;
  const col = row.addStack(); col.layoutVertically(); col.size = new Size(W, 0);
  const line = col.addStack(); line.centerAlignContent(); line.size = new Size(W, 0);
  const short = progressShort(r.h, r.p), shortW = withPlus ? textW(short, 12) + 8 : 0;
  text(line, "●", 9, colorOf(r.h)); line.addSpacer(4);
  const nm = line.addStack(); nm.size = new Size(Math.max(30, W - 14 - 4 - shortW - flameW(r, size)), 0);
  text(nm, r.h.name, size, WC.label, "semibold").minimumScaleFactor = 0.85; nm.addSpacer();
  line.addSpacer();
  if (withPlus) { text(line, short, 12, r.p.over ? WC.red : WC.sec); line.addSpacer(8); }
  flame(line, r, size);
  col.addSpacer(4);
  meter(col, W, r);
  if (withPlus) {
    row.addSpacer(8);
    // The link covers a bit more than the circle.
    const hit = row.addStack(); hit.size = new Size(32, 32); hit.centerAlignContent();
    plus(hit, r, 28);
    hit.url = logURL(r.h);
  }
}

// One habit by itself.
function oneHabit(w, r, width, family) {
  const top = w.addStack(); top.centerAlignContent(); top.size = new Size(width, 0);
  const nm = top.addStack(); nm.size = new Size(width - 34, 0); nm.centerAlignContent();
  text(nm, "●", 10, colorOf(r.h)); nm.addSpacer(5);
  text(nm, r.h.name, 14, WC.label, "semibold").minimumScaleFactor = 0.75; nm.addSpacer();
  top.addSpacer(6);
  const b = plus(top, r, 28);
  if (family !== "small") b.url = logURL(r.h);
  w.addSpacer();
  const mid = w.addStack(); mid.centerAlignContent();
  flame(mid, r, 34);
  const best = r.s.best > r.s.now ? `best ${r.s.best}` : periods(r.s.now, r.s.per).split(" ")[1];
  if (family === "small") text(w, best, 12, WC.sec);
  else { mid.addSpacer(8); text(mid, r.s.best > r.s.now ? `${periods(r.s.now, r.s.per).split(" ")[1]} · ${best}` : best, 13, WC.sec); }
  w.addSpacer();
  text(w, progressLine(r), 12, r.p.over ? WC.red : WC.sec);
  w.addSpacer(5);
  meter(w, width, r);
}

// Home Screen widget sizes in points, by the screen's long side (from
// Apple's guidelines). Unknown screens are scaled from the 390-pt-wide size.
function widgetBox(family) {
  const TABLE = {
    932: [170, 364, 382], 926: [170, 364, 382], 896: [169, 360, 379], 852: [158, 338, 354],
    844: [158, 338, 354], 812: [155, 329, 345], 736: [159, 348, 357], 667: [148, 321, 324], 568: [141, 292, 311],
  };
  let sw = 390, sh = 844;
  try { const z = Device.screenSize(); sw = Math.min(z.width, z.height); sh = Math.max(z.width, z.height); } catch (e) {}
  const [small, medW, largeH] = TABLE[Math.round(sh)] || [158, 338, 354].map(v => Math.floor(v * sw / 390));
  return family === "small" ? { w: small, h: small } : family === "medium" ? { w: medW, h: small } : { w: medW, h: largeH };
}

/** @param {import("../shared/types").Data} data @param {string} family @param {string | null} [param] */
export function buildWidget(data, family, param) {
  const w = new ListWidget(), now = new Date(), today = dayOf(now.getTime());
  w.url = openURL();
  // Ask for a redraw in 15 minutes, or just after midnight if that's sooner.
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5).getTime();
  w.refreshAfterDate = new Date(Math.min(midnight, now.getTime() + 15 * 60000));

  const names = String(param || "").split(",").map(s => s.trim()).filter(Boolean);
  const same = (h, n) => h.name.trim().toLowerCase() === n.toLowerCase();
  const missing = names.find(n => !data.habits.some(h => same(h, n)));
  /** @type {Row[]} */
  const rows = (names.length ? names.map(n => data.habits.find(h => same(h, n))).filter(Boolean) : data.habits)
    .map(h => ({ h, p: progress(data, h, today), s: streak(data, h, today) }));
  const one = names.length === 1 ? rows[0] : null;
  const build = rows.filter(r => r.h.kind === "build"), filled = build.filter(r => r.p.filled).length;
  const problem = missing ? `No habit named “${missing}”` : !rows.length ? "No habits yet" : "";

  // ---- Lock Screen: a tap opens the app
  if (family === "accessoryInline") {
    w.addText(problem || (one ? `${one.h.name} ${progressShort(one.h, one.p)} · 🔥${one.s.now}` : `${filled} of ${build.length} habits filled`));
    return w;
  }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const r = one || null;
    const top = w.addStack(); top.addSpacer(); symbol(top, r ? "flame.fill" : "checkmark", 15); top.addSpacer();
    const t = text(w, problem ? "–" : r ? String(r.s.now) : `${filled}/${build.length}`, 18, null, "bold");
    t.centerAlignText();
    return w;
  }
  if (family === "accessoryRectangular") {
    if (problem) { text(w, problem, 13, null, "semibold").lineLimit = 2; return w; }
    if (one) {
      text(w, one.h.name, 13, null, "semibold");
      text(w, `🔥 ${periods(one.s.now, one.s.per)}`, 17, null, "bold");
      text(w, progressLine(one), 12);
      return w;
    }
    for (const r of rows.slice(0, 3)) {
      const line = w.addStack(); line.centerAlignContent();
      text(line, r.h.name, 13, null, "semibold"); line.addSpacer();
      text(line, `${r.s.now}`, 13, null, "bold"); line.addSpacer(2); symbol(line, "flame.fill", 11);
    }
    return w;
  }

  // ---- Home Screen
  w.backgroundColor = WC.bg;
  w.setPadding(14, 15, 14, 15);
  // Inside the padding, with a little slack so nothing touches the edge.
  const box = widgetBox(family), W = box.w - 30 - 4, H = box.h - 28;
  if (problem) { text(w, problem, 14, WC.label, "semibold").lineLimit = 3; return w; }
  if (one) {
    if (family === "small") w.url = logURL(one.h);
    oneHabit(w, one, W, family);
    return w;
  }
  const small = family === "small", rowH = small ? 27 : 32, gap = small ? 5 : 10;
  const list = rows.slice(0, Math.max(1, Math.floor((H + gap) / (rowH + gap))));
  list.forEach((r, i) => { if (i) w.addSpacer(gap); habitRow(w, r, W, !small); });
  w.addSpacer();
  return w;
}
