// Saves screenshots of every screen (light and dark, iPhone 13 mini size) to
// screenshots/, using the mock's sample data.
//
//   npm run screenshots
const fs = require("fs");
const path = require("path");
const { launchBrowser, openApp, sleep } = require("../test/harness");
const { FIXED_NOW } = require("../test/fixtures");

const OUT = path.join(__dirname, "..", "screenshots");

(async () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "mock", "sample-data.js"), "utf8").replace("export function", "return function");
  const makeSample = new Function(src)();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await launchBrowser();
  let count = 0;
  for (const scheme of ["light", "dark"]) {
    const { data } = makeSample(new Date(FIXED_NOW));
    const none = await openApp(browser, { colorScheme: scheme });
    for (const tab of ["habits", "history", "journal"]) {
      await none.page.click(`[data-act="tab"][data-id="${tab}"]`); await sleep(450);
      await none.page.screenshot({ path: path.join(OUT, `0-empty-${tab}-${scheme}.png`) }); console.log(`  ${++count}/54 0-empty-${tab}-${scheme}`);
    }
    await none.page.click('[data-act="ask"]'); await sleep(450); const form = none.sheet();
    await form.locator("#qtext").fill("When did you sleep?"); await form.locator('[data-v="time"]').click(); await form.locator('[data-v="span"]').click(); await sleep(450);
    await none.page.screenshot({ path: path.join(OUT, `13-time-question-${scheme}.png`) }); console.log(`  ${++count}/54 13-time-question-${scheme}`);
    await none.close();
    data.habits[3].timer = FIXED_NOW - 754000;
    const app = await openApp(browser, { data, colorScheme: scheme }), { page, sheet } = app;
    const shot = async name => { await sleep(450); await page.screenshot({ path: path.join(OUT, `${name}-${scheme}.png`) }); console.log(`  ${++count}/54 ${name}-${scheme}`); };
    const shut = async () => { await page.keyboard.press("Escape"); await sleep(420); };
    await shot("1-habits");
    await page.click('.habit[data-id="h6"]'); await shot("2-logged");
    await page.click('.habit[data-id="h2"]'); await shot("3-pages"); await shut();
    await page.click('.habit[data-id="h4"]'); await shot("4-timer"); await shut();
    await page.click('[data-act="add"]'); await sleep(420);
    await sheet().locator("#fname").fill("Stretching"); await sheet().locator('[data-v="time"]').click(); await sheet().locator("#qm").fill("30"); await sheet().locator('[data-v="day"]').click(); await sheet().locator("#qdays").fill("3");
    await shot("5-new-habit"); await shut();
    await page.click('[data-act="tab"][data-id="history"]'); await shot("6-history");
    await page.click('.cell[aria-label^="November 19"]'); await shot("7-day"); await shut();
    await page.click('.hchip[data-id="h4"]'); await shot("8-one-habit");
    await page.click('[data-id="journal"][data-act="side"]'); await shot("11-journal-history");
    await page.click('.cell[aria-label^="November 19"]'); await shot("11-journal-day"); await shut();
    await page.click('.hchip[data-id="q1"]'); await shot("11-one-question");
    const summed = async name => { await page.evaluate(() => scrollTo(0, 9999)); await shot(name); };
    await page.click('.hchip[data-id="q2"]'); await summed("11-pie-choice");
    await page.click('.hchip[data-id="q3"]'); await summed("11-pie-yesno");
    await page.click('.hchip[data-id="q4"]'); await summed("11-box");
    await page.click('.hchip[data-id="q8"]'); await summed("11-time");
    await page.click('.hchip[data-id="q7"]'); await summed("11-span");
    await page.click('.hchip[data-id="q6"]'); await summed("11-several"); await page.click('.hchip[data-id="q6"]');
    await page.click('[data-act="tab"][data-id="journal"]'); await page.click('[aria-label="Previous day"]'); await shot("12-journal"); await page.click('[aria-label="Next day"]'); await page.evaluate(() => scrollTo(0, 330)); await shot("12-journal-times");
    await page.click('[data-act="ask"]'); await sleep(420);
    await sheet().locator("#qtext").fill("What did you eat?"); await sheet().locator('[data-v="choice"]').click(); await sheet().locator('[data-v="many"]').click();
    for (const [i, name] of ["Fruit", "Vegetables", "Sweets"].entries()) await sheet().locator("[data-opt]").nth(i).fill(name);
    await shot("13-new-question"); await shut();
    await page.evaluate(() => document.body.classList.add("edit")); await shot("14-journal-editing"); await page.evaluate(() => document.body.classList.remove("edit"));
    await page.click('[data-act="tab"][data-id="history"]');
    await page.click('[data-act="settings"]'); await sleep(420); await sheet().locator("[data-vac]").click(); await shot("9-vacation");
    await shut(); await shut(); await page.click('[data-act="tab"][data-id="habits"]');
    await page.evaluate(() => document.body.classList.add("edit")); await shot("10-rearranging");
    if (app.errors.length) throw new Error(app.errors.join("\n"));
    await app.close();
  }
  await browser.close();
  console.log(`Saved ${count} screenshots to screenshots/`);
})().catch(e => { console.error(e); process.exit(1); });
