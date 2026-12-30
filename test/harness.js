// Runs the real Scriptable script outside of iOS.
//
// Scriptable's APIs are replaced with stand-ins, and the app's web page runs
// in headless Chromium via Playwright. Messages between the page and the
// script go through the same evaluateJavaScript bridge the app uses on the
// phone, so saves are exercised for real.

const fs = require("fs");
const { chromium } = require("playwright");
const { FIXED_NOW } = require("./fixtures");
const { bundle, SCRIPT_ENTRY, OUT } = require("../scripts/build");

// The app as the tests run it: bundled fresh from src/ (with comments), or
// the built copy in dist/.
const SCRIPT_PATH = SCRIPT_ENTRY, DIST_PATH = OUT;
let fresh = null;
const readScript = script => script === SCRIPT_PATH ? (fresh = fresh || bundle().code) : fs.readFileSync(script, "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const DATA = "/docs/HabitTracker/data.json";
// iPhone 13 mini, in points.
const MINI = { width: 375, height: 812 };

function launchBrowser() {
  // Set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
  return chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
}

// Install Scriptable stand-ins as globals. Returns the shared state they use.
//   run: how the script was started ({ widget: { family, parameter } }, { shortcut: text } or { query: {…} })
function installScriptable(data, run = {}) {
  const ctx = { saved: null, html: null, page: null, files: {}, output: null, widget: null };
  if (data != null) ctx.files[DATA] = JSON.stringify(data);
  const fm = {
    documentsDirectory: () => "/docs",
    joinPath: (a, b) => a + "/" + b,
    fileExists: p => p in ctx.files,
    createDirectory() {},
    isFileStoredIniCloud: () => false,
    downloadFileFromiCloud: async () => {},
    readString: p => ctx.files[p],
    writeString(p, s) { ctx.files[p] = s; if (p === DATA) ctx.saved = JSON.parse(s); },
  };
  globalThis.FileManager = { iCloud: () => fm, local: () => fm };
  // Short waits are sped up; long ones (the "is the page still there?" checks) run in real time.
  globalThis.Timer = { schedule: (ms, repeat, fn) => setTimeout(fn, ms >= 1000 ? ms : Math.min(ms, 20)) };
  globalThis.Script = { name: () => "app", complete() {}, setWidget(w) { ctx.widget = w; }, setShortcutOutput(v) { ctx.output = v; } };
  globalThis.URLScheme = { forRunningScript: () => "scriptable:///run/Habit%20Tracker" };
  globalThis.Device = { screenSize: () => run.screen || MINI };
  globalThis.config = { runsInWidget: !!run.widget, widgetFamily: run.widget ? run.widget.family : null, runsWithSiri: false };
  globalThis.args = { widgetParameter: run.widget ? run.widget.parameter || null : null, shortcutParameter: run.shortcut ?? null, queryParameters: run.query || {} };
  installWidgetMocks();
  globalThis.WebView = class {
    async loadHTML(h) {
      ctx.html = h;
      if (ctx.page && !ctx.closed) { ctx.redraws = (ctx.redraws || 0) + 1; await ctx.page.setContent(h); }
    }
    present() { return new Promise(() => {}); }   // stays open for the whole test
    async evaluateJavaScript(js, useCallback) {
      while (!ctx.page && !ctx.closed) await sleep(10);
      if (ctx.closed) throw new Error("web view closed");   // ends the script's message loop
      if (useCallback) return ctx.page.evaluate(() => new Promise(r => { window.completion = r; __wait(); }));
      return ctx.page.evaluate(js);
    }
  };
  return ctx;
}

// Minimal ListWidget / WidgetStack / Color stand-ins that record the layout
// tree, so tests can inspect or render it.
function installWidgetMocks() {
  const mk = n => {
    n.kids = []; n.dir = n.dir || "h";
    n.addStack = () => { const s = { k: "stack" }; mk(s); n.kids.push(s); return s; };
    n.addText = t => { const x = { k: "text", t, font: { size: 12 }, centerAlignText() {} }; n.kids.push(x); return x; };
    n.addSpacer = l => n.kids.push({ k: "spacer", l });
    n.addImage = img => { const x = { k: "image", img, imageSize: null }; n.kids.push(x); return x; };
    n.layoutVertically = () => { n.dir = "v"; };
    n.layoutHorizontally = () => { n.dir = "h"; };
    n.centerAlignContent = () => { n.center = true; };
    n.setPadding = (...p) => { n.pad = p; };
    return n;
  };
  globalThis.ListWidget = class { constructor() { this.k = "widget"; this.dir = "v"; mk(this); } };
  globalThis.Color = class {
    constructor(hex, alpha = 1) { this.hex = hex; this.alpha = alpha; }
    static dynamic(light, dark) { return globalThis.__dark ? dark : light; }
    static white() { return new Color("#FFFFFF"); }
  };
  globalThis.SFSymbol = { named: name => ({ image: { symbol: name }, applyFont() {} }) };
  globalThis.Size = class { constructor(w, h) { this.width = w; this.height = h; } };
  globalThis.Font = {
    systemFont: s => ({ size: s, weight: 400 }),
    semiboldSystemFont: s => ({ size: s, weight: 600 }),
    boldRoundedSystemFont: s => ({ size: s, weight: 700 }),
  };
}

// The script sees the fixed "today" while it starts.
function frozen(fn) {
  const RealDate = globalThis.Date;
  globalThis.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(FIXED_NOW); }
    static now() { return FIXED_NOW; }
  };
  const back = () => { globalThis.Date = RealDate; };
  const p = fn(); p.then(back, back);
  return Promise.race([p, sleep(200).then(back).then(() => p)]);
}

// Run the script as a widget, or as a Shortcut; neither shows the app.
async function runScript(data, run) {
  const ctx = installScriptable(data, run);
  await frozen(() => new AsyncFunction(readScript(run.script || SCRIPT_PATH))());
  return ctx;
}
const buildWidget = async (data, family, parameter, screen) => (await runScript(data, { widget: { family, parameter }, screen })).widget;

// Rough HTML rendering of a widget tree (stacks → flexbox), for overflow
// checks and previews. iOS will differ in details.
const WIDGET_SIZES = {
  375: { small: [155, 155], medium: [329, 155], large: [329, 345] },
  390: { small: [158, 158], medium: [338, 158], large: [338, 354] },
};
function widgetToHTML(w, family, screenWidth = 375) {
  const color = c => (c && c.hex ? c.hex : "#000");
  const node = n => {
    if (n.k === "text") {
      return `<span style="font-size:${n.font.size}px;font-weight:${n.font.weight || 400};color:${color(n.textColor)};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:none;max-width:100%">${n.t}</span>`;
    }
    if (n.k === "image") { const z = n.imageSize || { width: 20, height: 20 }; return `<div class="image" data-symbol="${n.img.symbol}" style="flex:none;width:${z.width}px;height:${z.height}px;background:${color(n.tintColor)}"></div>`; }
    // A spacer's length is along its stack (like the mock's renderer), not a square.
    if (n.k === "spacer") return n.l == null ? `<div style="flex:1 1 0"></div>` : `<div style="flex:0 0 ${n.l}px;min-width:0;min-height:0"></div>`;
    const st = ["display:flex", `flex-direction:${n.dir === "v" ? "column" : "row"}`,
      `align-items:${n.dir === "v" ? "flex-start" : "center"}`];
    if (n.size) {
      if (n.size.width > 0) st.push(`width:${n.size.width}px;flex:none`);
      if (n.size.height > 0) st.push(`height:${n.size.height}px`);
    } else if (n.k === "stack") st.push("min-width:0;align-self:stretch");
    if (n.backgroundColor) st.push(`background:${color(n.backgroundColor)}`);
    if (n.cornerRadius) st.push(`border-radius:${n.cornerRadius}px`);
    if (n.spacing) st.push(`gap:${n.spacing}px`);
    if (n.pad) st.push(`padding:${n.pad[0]}px ${n.pad[1]}px ${n.pad[2]}px ${n.pad[3]}px`);
    if (n.k === "widget") {
      const [ww, hh] = WIDGET_SIZES[screenWidth][family];
      st.push(`width:${ww}px;height:${hh}px;box-sizing:border-box;border-radius:22px;background:${color(n.backgroundColor)};font-family:-apple-system,system-ui,sans-serif`);
    }
    return `<div class="${n.k}" style="${st.join(";")}">${n.kids.map(node).join("")}</div>`;
  };
  return node(w);
}

// Start the app and open its page in Chromium.
async function openApp(browser, { data, colorScheme = "light", script = SCRIPT_PATH, now = FIXED_NOW, query } = {}) {
  const ctx = installScriptable(data, { query });
  frozen(() => new AsyncFunction(readScript(script))()).catch(e => ctx.scriptError = e);
  while (!ctx.html && !ctx.scriptError) await sleep(5);
  if (ctx.scriptError) throw ctx.scriptError;

  const page = await browser.newPage({ viewport: MINI, deviceScaleFactor: 2, hasTouch: true, colorScheme });
  await page.clock.install({ time: now });
  const errors = [], toasts = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.exposeFunction("__toast", m => toasts.push(m));
  await page.setContent(ctx.html);
  await page.evaluate(() => {
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
      if (n.classList && n.classList.contains("toast")) __toast(n.querySelector("span").textContent);
    }))).observe(document.body, { childList: true });
  });
  ctx.page = page;          // starts the bridge
  await sleep(150);
  return {
    page, ctx, errors, toasts,
    lastToast: () => toasts[toasts.length - 1],
    // Wait for pending saves to reach the script, then return saved data.
    saved: async () => { await sleep(150); return ctx.saved; },
    sheet: () => page.locator(".layer:not(.closing)").last(),
    close: () => { ctx.closed = true; return page.close(); },
  };
}

module.exports = { SCRIPT_PATH, DIST_PATH, readScript, launchBrowser, openApp, runScript, buildWidget, widgetToHTML, sleep, DATA };
