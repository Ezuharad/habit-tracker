// dist/ (the copy Scriptable runs) is up to date and behaves like the source,
// and the page and Scriptable side only share src/shared/.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const { launchBrowser, openApp, runScript, sleep, SCRIPT_PATH, DIST_PATH } = require("./harness");
const { makeData } = require("./fixtures");
const { NAME, build, bundle } = require("../scripts/build");

let browser;
before(async () => { browser = await launchBrowser(); });
after(async () => { await browser.close(); });

test("dist: up to date, with the icon and stamp lines and no comments", () => {
  const dist = fs.readFileSync(DIST_PATH, "utf8");
  assert.equal(dist, build(), "run npm run build");
  const [icon, stamp, licence, ...rest] = dist.split("\n");
  assert.match(icon, /^\/\/ icon-color: \S+; icon-glyph: \S+;$/);
  assert.ok(stamp.startsWith(`// ${NAME} `)); assert.match(stamp, / \d+\.\d+\.\d+ · build \d+ · [0-9a-f]{7}$/);
  assert.match(licence, /MIT License/);
  assert.ok(!rest.some(l => /^\s*\/\//.test(l)));
});

test("dist: widgets and Shortcuts work from it too", async () => {
  assert.ok((await runScript(makeData(), { widget: { family: "large" }, script: DIST_PATH })).widget.kids.length);
  assert.equal((await runScript(makeData(), { shortcut: "Exercise", script: DIST_PATH })).output, "Exercise · 3 of 3 this week");
});

test("build: the page and the Scriptable side only share src/shared/", () => {
  const b = bundle();
  assert.deepEqual(b.page.inputs.filter(f => f.startsWith("src/script/")), []);
  assert.deepEqual(b.inputs.filter(f => f.startsWith("src/page/") && f !== "src/page/styles.css"), []);
});

async function screens(script) {
  const app = await openApp(browser, { data: makeData(), script }), out = {};
  const grab = async k => { await sleep(420); out[k] = await app.page.evaluate(() => {
    const b = document.body.cloneNode(true); b.querySelectorAll("script").forEach(x => x.remove()); return b.innerHTML;
  }); };
  try {
    await grab("habits");
    await app.page.click('[data-act="add"]'); await grab("form");
    await app.page.keyboard.press("Escape"); await sleep(420);
    await app.page.click('[data-act="tab"][data-id="history"]'); await grab("history");
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
  return out;
}
test("dist: screens come out the same as from the source", async () => {
  assert.deepEqual(await screens(DIST_PATH), await screens(SCRIPT_PATH));
});
