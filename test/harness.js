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

// iPhone 13 mini, in points.
const MINI = { width: 375, height: 812 };

function launchBrowser() {
  // Set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
  return chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
}

// Install Scriptable stand-ins as globals. Returns the shared state they use.
function installScriptable(data) {
  const ctx = { saved: null, html: null, page: null, files: {} };
  const raw = JSON.stringify(data);
  const fm = {
    documentsDirectory: () => "/docs",
    joinPath: (a, b) => a + "/" + b,
    fileExists: p => p.endsWith("/data.json") ? data != null : p in ctx.files,
    createDirectory() {},
    isFileStoredIniCloud: () => false,
    downloadFileFromiCloud: async () => {},
    readString: () => raw,
    writeString(p, s) { if (p.endsWith("/data.json")) ctx.saved = JSON.parse(s); else ctx.files[p] = s; },
  };
  globalThis.FileManager = { iCloud: () => fm, local: () => fm };
  // Short waits are sped up; long ones (the "is the page still there?" checks) run in real time.
  globalThis.Timer = { schedule: (ms, repeat, fn) => setTimeout(fn, ms >= 1000 ? ms : Math.min(ms, 20)) };
  globalThis.Script = { name: () => "app", complete() {} };
  globalThis.WebView = class {
    async loadHTML(h) { ctx.html = h; }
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

// Start the app and open its page in Chromium.
async function openApp(browser, { data, colorScheme = "light", script = SCRIPT_PATH, now = FIXED_NOW } = {}) {
  const ctx = installScriptable(data);
  new AsyncFunction(readScript(script))().catch(e => ctx.scriptError = e);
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

module.exports = { SCRIPT_PATH, DIST_PATH, readScript, launchBrowser, openApp, sleep };
