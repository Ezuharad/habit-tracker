// The interactive mock (npm run mock, built on ../scriptable-mock) runs the
// app; the mouse taps, and holds to edit.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("child_process");
const path = require("path");
const { launchBrowser, sleep } = require("./harness");

let browser, server, url;
before(async () => {
  server = spawn(process.execPath, [path.join(__dirname, "..", "mock", "server.js")], { env: { ...process.env, PORT: "0" } });
  url = await new Promise((resolve, reject) => {
    let out = "", err = "";
    server.stdout.on("data", x => { out += x; const m = out.match(/http:\/\/localhost:\d+/); if (m) resolve(m[0]); });
    server.stderr.on("data", x => { err += x; });
    server.on("exit", c => reject(new Error("mock server exited " + c + "\n" + err)));
  });
  browser = await launchBrowser();
});
after(async () => { await browser.close(); server.kill(); });

test("mock: sample habits, tapping, and holding to edit, with the mouse", async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } }), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(url);
  const app = page.frameLocator(".app-frame"), first = app.locator(".habit").first();
  await first.waitFor({ timeout: 15000 });
  assert.equal(await app.locator(".habit").count(), 6);
  const before = await first.locator(".meta").innerText();
  await first.click(); await sleep(300);
  assert.notEqual(await first.locator(".meta").innerText(), before);
  const b = await first.boundingBox();
  await page.mouse.move(b.x + 60, b.y + 30); await page.mouse.down(); await sleep(800); await page.mouse.up(); await sleep(500);
  await app.locator("#editBtn").waitFor();
  await page.mouse.click(b.x + 60, b.y + 30); await sleep(500);
  assert.equal(await app.locator(".layer:not(.closing) .sheet-title").innerText(), "Edit Habit");
  assert.deepEqual(errors, []);
  assert.equal(await page.locator("#banner").isVisible(), false, await page.locator("#bannerText").textContent());
  await page.close();
});
