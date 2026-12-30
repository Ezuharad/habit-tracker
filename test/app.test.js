// The app: logging, timers, undo, the form, History and vacations.
// Today is Friday, Nov 20, 2026 (fixtures.js).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { launchBrowser, openApp, sleep, DATA } = require("./harness");
const { d, makeData } = require("./fixtures");

let browser;
before(async () => { browser = await launchBrowser(); });
after(async () => { await browser.close(); });

async function withApp(fn, opts = {}) {
  const app = await openApp(browser, { data: makeData(), ...opts });
  try {
    await fn(app);
    assert.deepEqual(app.errors, [], "page errors");
    assert.equal(app.ctx.scriptError, undefined, "script error");
  } finally { await app.close(); }
}
const settle = () => sleep(420);
const row = (page, id) => page.locator(`.habit[data-id="${id}"]`);
const meta = async (page, id) => (await row(page, id).locator(".meta").innerText()).trim();
const lit = (page, id) => row(page, id).locator(".streak b").innerText();
const keys = async (s, ks) => { for (const k of ks) await s.locator(`[data-k="${k}"]`).click(); };
const by = (saved, id) => saved.habits.find(h => h.id === id);
// Hold a habit until it jiggles, drag it `dy` points, and let go.
async function hold(page, id, dy = 0) {
  const send = (type, y) => page.evaluate(([id, type, y]) => {
    const el = document.querySelector(`.habit[data-id="${id}"]`), b = window.__hold = type === "touchstart" ? el.getBoundingClientRect() : window.__hold;
    const t = new Touch({ identifier: 1, target: el, clientX: 120, clientY: b.top + 30 + y });
    el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === "touchend" ? [] : [t], changedTouches: [t] }));
  }, [id, type, y]);
  await send("touchstart", 0); await sleep(550);
  for (let i = 1; dy && i <= 6; i++) { await send("touchmove", dy * i / 6); await sleep(16); }
  await send("touchend", dy); await sleep(550);
}
const jiggling = page => page.evaluate(() => document.body.classList.contains("edit"));
const order = page => page.$$eval(".habit", els => els.map(e => e.dataset.id).join(" "));
// Hold, then tap: the form.
async function edit(page, id) { if (!await jiggling(page)) await hold(page, id); await row(page, id).locator(".main").click({ force: true }); await settle(); }

test("habits: progress and streaks", () => withApp(async ({ page }) => {
  assert.deepEqual(await page.locator(".form-title").allTextContents(), ["Build", "Break"]);
  assert.equal(await meta(page, "h1"), "2 of 3 this week");
  assert.equal(await meta(page, "h2"), "40 of 100 pages this week");
  assert.equal(await meta(page, "h3"), "1h 45m of 1h 30m this week");
  assert.equal(await meta(page, "h4"), "None today");
  assert.deepEqual(await Promise.all(["h1", "h2", "h3", "h4", "h5"].map(id => lit(page, id))), ["2", "0", "1", "7", "2"]);
  assert.equal(await row(page, "h4").locator("small").innerText(), "best 11");
}));

test("times: a tap adds one; Undo takes it back; Ctrl+Z and Ctrl+Y too", () => withApp(async ({ page, saved, lastToast }) => {
  await row(page, "h1").click();
  assert.equal(await meta(page, "h1"), "3 of 3 this week");
  assert.equal(await lit(page, "h1"), "3");
  assert.equal(by(await saved(), "h1").days[d(20)], 1);
  assert.equal(lastToast(), "Exercise · 3 of 3 this week");
  await sleep(300);
  await page.locator(".toast button").click();
  assert.equal(d(20) in by(await saved(), "h1").days, false);
  await page.keyboard.press("Control+y"); assert.equal(await meta(page, "h1"), "3 of 3 this week");
  await page.keyboard.press("Control+z"); assert.equal(await meta(page, "h1"), "2 of 3 this week");
}));

test("breaking: going over turns red and ends the streak", () => withApp(async ({ page }) => {
  await row(page, "h5").click();
  assert.equal(await meta(page, "h5"), "3 of 2 this week");
  assert.ok(await row(page, "h5").evaluate(e => e.classList.contains("over")));
  assert.equal(await lit(page, "h5"), "0");
}));

test("custom unit: asks for a number, starting from the last one", () => withApp(async ({ page, sheet, saved }) => {
  await row(page, "h2").click(); await settle();
  assert.equal(await sheet().locator("#amt").innerText(), "20 pages");
  assert.equal(await sheet().locator("#start").count(), 0, "no timer");
  await keys(sheet(), "12.5");
  assert.equal(await sheet().locator("#amt").innerText(), "12.5 pages");
  await sheet().locator("#ok").click();
  const h = by(await saved(), "h2");
  assert.equal(h.days[d(20)], 12.5); assert.equal(h.last, 12.5);
}));

test("time: typed like a timer, from the keypad or a keyboard", () => withApp(async ({ page, sheet, saved }) => {
  await row(page, "h3").click(); await settle();
  assert.equal(await sheet().locator("#amt").innerText(), "45m");
  await keys(sheet(), "130");
  assert.equal(await sheet().locator("#amt").innerText(), "1h 30m");
  await page.keyboard.press("Backspace");
  assert.equal(await sheet().locator("#amt").innerText(), "13m");
  await page.keyboard.press("Enter");
  assert.equal(by(await saved(), "h3").days[d(20)], 13);
}));

test("timer: runs on, and tapping again adds, keeps or discards its time", () => withApp(async ({ page, sheet, saved }) => {
  await row(page, "h3").click(); await settle();
  await sheet().locator("#start").click(); await settle();
  assert.ok(by(await saved(), "h3").timer);
  await page.clock.fastForward("25:00"); await sleep(1100);
  assert.match(await row(page, "h3").locator(".running").innerText(), /^25:0\d$/);
  await row(page, "h3").click(); await settle();
  assert.equal(await sheet().locator("#amt").innerText(), "25m");
  await sheet().locator("#cancel").click(); await settle();
  assert.equal(await row(page, "h3").locator(".running").count(), 1, "still running");
  await row(page, "h3").click(); await settle();
  await sheet().locator("#ok").click();
  let h = by(await saved(), "h3");
  assert.equal(h.days[d(20)], 25); assert.equal(h.timer, undefined);
  await settle();
  await row(page, "h3").click(); await settle(); await sheet().locator("#start").click(); await settle();
  await row(page, "h3").click(); await settle(); await sheet().locator("#discard").click();
  h = by(await saved(), "h3");
  assert.equal(h.timer, undefined); assert.equal(h.days[d(20)], 25);
}));

test("a timer left running since yesterday goes on yesterday", () => {
  const data = makeData(); data.habits[2].timer = new Date(2026, 10, 19, 22, 0).getTime();
  return withApp(async ({ page, sheet, saved }) => {
    await row(page, "h3").click(); await settle();
    assert.equal(await sheet().locator(".after").innerText(), "Yesterday");
    await keys(sheet(), "30"); await sheet().locator("#ok").click();
    assert.equal(by(await saved(), "h3").days[d(19)], 75);
  }, { data });
});

test("new habit: a time quota, added after the other habits to build", () => withApp(async ({ page, sheet, saved }) => {
  await page.click('[data-act="add"]'); await settle();
  const s = sheet(), save = s.locator("#save");
  assert.equal(await save.isDisabled(), true);
  await s.locator("#fname").fill("Stretching");
  await s.locator('[data-v="time"]').click();
  assert.equal(await save.isDisabled(), true, "needs a quota");
  await s.locator("#qh").fill("1"); await s.locator("#qm").fill("15");
  await s.locator('[data-v="month"]').click();
  await save.click();
  const h = (await saved()).habits[3];
  assert.deepEqual([h.name, h.kind, h.count, h.quotas], ["Stretching", "build", "time", [{ from: d(20), amount: 75, per: "month" }]]);
  assert.equal(await meta(page, h.id), "0m of 1h 15m this month");
}, { }));

test("new habit: breaking allows 0, building doesn't; custom needs a unit", () => withApp(async ({ page, sheet, saved }) => {
  assert.equal(await page.locator(".empty").count(), 1);
  await page.click('[data-act="add"]'); await settle();
  const s = sheet(), save = s.locator("#save");
  await s.locator("#fname").fill("Soda"); await s.locator("#qnum").fill("0");
  assert.equal(await save.isDisabled(), true);
  await s.locator('[data-v="break"]').click();
  assert.equal(await save.isDisabled(), false);
  await s.locator('[data-v="custom"]').click();
  assert.equal(await save.isDisabled(), true);
  await s.locator("#funit").fill("cans"); await save.click();
  const h = (await saved()).habits[0];
  assert.deepEqual([h.kind, h.unit, h.quotas[0].amount], ["break", "cans", 0]);
}, { data: null }));

test("editing: the quota changes from today, and weeks to days asks first", () => withApp(async ({ page, sheet, saved }) => {
  await edit(page, "h1");
  const s = sheet();
  assert.equal(await s.locator(".sheet-title").innerText(), "Edit Habit");
  assert.equal(d(20) in (((await saved()) || makeData()).habits[0].days), false, "holding doesn't log");
  assert.equal(await s.locator('[data-seg="kind"], [data-seg="count"]').count(), 0);
  await s.locator("#qnum").fill("2"); await s.locator("#save").click(); await settle();
  assert.deepEqual(by(await saved(), "h1").quotas, [{ from: d(1), amount: 3, per: "week" }, { from: d(20), amount: 2, per: "week" }]);
  assert.equal(await lit(page, "h1"), "3");
  await edit(page, "h1");
  await sheet().locator('[data-v="day"]').click(); await sheet().locator("#save").click(); await settle();
  assert.match(await sheet().locator(".as-msg").innerText(), /streak counts weeks/);
  await sheet().locator("#yes").click(); await settle();
  assert.deepEqual(by(await saved(), "h1").quotas.at(-1), { from: d(20), amount: 2, per: "day" });
}));

test("deleting a habit asks first", () => withApp(async ({ page, sheet, saved }) => {
  await hold(page, "h5");
  await row(page, "h5").locator(".del").click({ force: true }); await settle();
  await sheet().locator("#yes").click(); await settle();
  assert.equal(by(await saved(), "h5"), undefined);
  assert.equal(await row(page, "h5").count(), 0);
}));

test("history: marks per day, one habit's streaks, and changing a past day", () => withApp(async ({ page, sheet, saved }) => {
  await page.click('[data-act="tab"][data-id="history"]');
  const cell = n => page.locator("#cal .cell").nth(n - 1);
  assert.equal(await page.locator("#cal .cell").count(), 30);
  assert.equal(await cell(16).locator(".dots i").count(), 2);
  assert.equal(await cell(21).isDisabled(), true);
  assert.equal(await page.locator('[aria-label="Later"]').isDisabled(), true);
  await page.locator(".hchip").first().click();
  assert.deepEqual(await page.locator(".three b").allTextContents(), ["2", "2", "2 of 2"]);
  assert.equal(await cell(10).locator("small").innerText(), "2");
  await cell(19).click(); await settle();
  assert.equal(await sheet().locator(".sheet-title").innerText(), "Yesterday");
  assert.equal(await sheet().locator(".set-row").count(), 1);
  await sheet().locator('[aria-label="One more"]').click();
  assert.equal(by(await saved(), "h1").days[d(19)], 1);
  await sheet().locator("#done").click(); await settle();
  await page.locator(".hchip").first().click();   // all habits again
  await cell(17).click(); await settle();
  await sheet().locator('[data-habit="h2"]').click(); await settle();
  assert.equal(await sheet().locator("#amt").innerText(), "40 pages");
  await keys(sheet(), "0"); await sheet().locator("#ok").click(); await settle();
  assert.equal(d(17) in by(await saved(), "h2").days, false);
  await page.keyboard.press("Escape"); await settle();
  assert.equal(await sheet().count(), 0);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator(".month b").innerText(), "October 2026");
}));

test("vacations: building habits picked at first; a missed week is skipped", () => withApp(async ({ page, sheet, saved }) => {
  // Reading: filled the week of the 1st, missed the week of the 8th.
  assert.equal(await lit(page, "h2"), "0");
  await page.click('[data-act="settings"]'); await settle();
  await sheet().locator("#addvac").click(); await settle();
  assert.equal(await sheet().locator(".check.on").count(), 3);
  await sheet().locator("#vfrom").fill(d(10)); await sheet().locator("#vto").fill(d(9));
  assert.equal(await sheet().locator("#save").isDisabled(), true);
  await sheet().locator("#vto").fill(d(12)); await sheet().locator("#save").click(); await settle();
  const v = (await saved()).vacations[0];
  assert.deepEqual([v.from, v.to, v.habits], [d(10), d(12), ["h1", "h2", "h3"]]);
  assert.match(await sheet().locator("[data-vac]").innerText(), /Nov 10 – Nov 12/);
  await sheet().locator("#done").click(); await settle();
  assert.equal(await lit(page, "h2"), "1");
  await page.click('[data-act="tab"][data-id="history"]');
  assert.equal(await page.locator(".cell.away").count(), 3);
}));

test("a new day arrives while the app is open", () => withApp(async ({ page }) => {
  await row(page, "h4").click();
  assert.equal(await meta(page, "h4"), "1 today");
  await page.clock.fastForward("12:00:05"); await sleep(1200);
  assert.equal(await meta(page, "h4"), "None today");
}));

test("nothing is wider than the screen, with long names and big numbers", () => {
  const data = makeData();
  data.habits[0].name = "Exercise with a very long name indeed ok";
  Object.assign(data.habits[1], { unit: "very long units!", days: { [d(17)]: 1234567 } });
  return withApp(async ({ page }) => {
    for (const tab of ["habits", "history"]) {
      await page.click(`[data-act="tab"][data-id="${tab}"]`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tab);
    }
  }, { data });
});

test("rearranging: hold and drag, only within Build or Break", () => withApp(async ({ page, saved, sheet }) => {
  assert.equal(await order(page), "h1 h2 h3 h4 h5");
  await hold(page, "h1", 190);
  assert.equal(await order(page), "h2 h3 h1 h4 h5");
  assert.deepEqual((await saved()).habits.map(h => h.id), ["h2", "h3", "h1", "h4", "h5"]);
  assert.equal(await jiggling(page), true);
  await hold(page, "h2", 700);
  assert.equal(await order(page), "h3 h1 h2 h4 h5", "stays in its section");
  await hold(page, "h5", -400);
  assert.equal(await order(page), "h3 h1 h2 h5 h4");
  assert.deepEqual((await saved()).habits[0].days, makeData().habits[2].days, "nothing was logged");
  await page.click("#editBtn");
  assert.equal(await jiggling(page), false);
  assert.equal(await sheet().count(), 0);
  await page.click('[data-act="tab"][data-id="history"]');
  assert.deepEqual((await page.locator(".hchip").allInnerTexts()).map(s => s.trim()), ["Guitar", "Exercise", "Reading", "Takeout", "Smoking"]);
}));

test("what a tap does is set per habit: pages add a set amount, times ask", () => withApp(async ({ page, sheet, saved }) => {
  await edit(page, "h2");
  assert.equal(await sheet().locator("#taprows").isVisible(), false, "asks, as before the setting existed");
  await sheet().locator('[data-v="add"]').click();
  assert.equal(await sheet().locator("#save").isDisabled(), true, "needs an amount");
  await sheet().locator("#tnum").fill("5"); await sheet().locator("#save").click(); await settle();
  await edit(page, "h1");
  assert.equal(await sheet().locator("#tnum").inputValue(), "1");
  await sheet().locator('[data-v="ask"]').click(); await sheet().locator("#save").click(); await settle();
  await edit(page, "h3");
  await sheet().locator('[data-v="add"]').click(); await sheet().locator("#tm").fill("15"); await sheet().locator("#save").click(); await settle();
  await page.click("#editBtn");
  await row(page, "h2").click(); await row(page, "h3").click();
  assert.equal(by(await saved(), "h2").days[d(20)], 5);
  assert.equal(by(await saved(), "h3").days[d(20)], 15);
  await row(page, "h1").click(); await settle();
  assert.equal(await sheet().locator('[data-k="."]').count(), 0);
  await keys(sheet(), "3"); assert.equal(await sheet().locator("#amt").innerText(), "3 times");
  await sheet().locator("#ok").click();
  assert.equal(by(await saved(), "h1").days[d(20)], 3);
}));

test("a widget's +: logs, says so with Undo, and isn't repeated if the page is redrawn", () => withApp(async ({ page, ctx, toasts, saved }) => {
  assert.equal(by(ctx.saved, "h1").days[d(20)], 1, "saved before the app shows");
  assert.equal(await meta(page, "h1"), "3 of 3 this week");
  assert.ok(await page.locator(".toast button").isVisible());
  await page.locator(".toast button").click();
  assert.equal(d(20) in by(await saved(), "h1").days, false);
  assert.equal(await meta(page, "h1"), "2 of 3 this week");
}, { query: { log: "h1" } }));

test("a widget's + on a habit that asks opens the keypad; an unknown one just opens the app", async () => {
  await withApp(async ({ page, sheet, ctx }) => {
    await settle();
    assert.equal(await sheet().locator("#amt").innerText(), "20 pages");
    assert.equal(ctx.saved, null);
  }, { query: { log: "h2" } });
  await withApp(async ({ page, sheet }) => { await settle(); assert.equal(await sheet().count(), 0); }, { query: { log: "gone" } });
});

test("logged by a Shortcut while the app is open: the app shows it and doesn't overwrite it", () => withApp(async ({ page, ctx, saved }) => {
  const other = makeData(); other.habits[0].days[d(20)] = 1;
  ctx.files[DATA] = JSON.stringify(other);
  await sleep(3200);
  assert.equal(await meta(page, "h1"), "3 of 3 this week");
  assert.equal(ctx.redraws, 1);
  await row(page, "h5").click();
  const now = await saved();
  assert.equal(by(now, "h1").days[d(20)], 1); assert.equal(by(now, "h5").days[d(20)], 1);
}));

test("history by week: squares for every habit, bars for one, amounts when tapped; the card never moves", () => withApp(async ({ page }) => {
  const box = () => page.locator(".cal").evaluate(e => { const b = e.getBoundingClientRect(); return [b.top, b.height].map(Math.round).join(); });
  await page.click('[data-act="tab"][data-id="history"]');
  const at = await box();
  await page.locator(".hchip").first().click(); assert.equal(await box(), at, "picking a habit");
  await page.click('[aria-label="Earlier"]'); assert.equal(await box(), at, "another month");
  await page.locator(".hchip").first().click();
  await page.click('[data-id="week"]'); assert.equal(await box(), at, "weeks");
  assert.equal(await page.locator(".month b").innerText(), "Oct 11 – Nov 21");
  assert.equal(await page.locator(".sq").count(), 30);
  const sq = (h, i) => page.locator(`.sq[data-id^="${h}:"]`).nth(i);
  const state = async l => (await l.getAttribute("class")).split(" ")[1];
  assert.deepEqual(await Promise.all([3, 4, 5].map(async i => state(sq("h1", i)))), ["good", "good", "part"]);
  assert.equal(await sq("h1", 0).isDisabled(), true, "before the habit");
  await sq("h2", 5).click();
  assert.equal(await page.locator(".readout").textContent(), "ReadingNov 15 – 21: 40 of 100 pages");
  await sq("h4", 4).click();
  assert.equal(await page.locator(".readout").textContent(), "SmokingNov 8 – 14: 6 of 7 days");
  await page.locator(".pname").nth(1).click();
  assert.equal(await box(), at, "bars");
  assert.deepEqual(await page.locator(".bar b").allTextContents(), ["", "", "", "120", "0", "40"]);
  assert.equal(await page.locator(".bar u").count(), 3);
  await page.locator(".bar").nth(3).click();
  assert.equal(await page.locator(".readout").textContent(), "Nov 1 – 7: 120 of 100 pages");
  await page.click('[data-id="month"][data-act="hview"]'); assert.equal(await box(), at, "months");
  assert.equal(await page.locator(".month b").innerText(), "Jun – Nov 2026");
  assert.deepEqual((await page.locator(".bar b").allTextContents()).at(-1), "1/4", "weeks ending in November, to come included");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator(".month b").innerText(), "Dec 2025 – May 2026");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}));

test("history by week: the card is as tall as the calendar with up to seven habits", () => {
  const data = makeData();
  for (const id of ["x1", "x2"]) data.habits.push({ ...data.habits[4], id, name: "Another habit with a long name" });
  return withApp(async ({ page }) => {
    await page.click('[data-act="tab"][data-id="history"]');
    const tall = () => page.locator(".cal").evaluate(e => e.offsetHeight), day = await tall();
    await page.click('[data-id="week"]'); assert.equal(await tall(), day);
    await page.locator(".sq:enabled").last().click(); assert.equal(await tall(), day);
  }, { data });
});

test("long names, units and amounts stay inside the screen in a day, week or amount", () => {
  const data = makeData();
  Object.assign(data.habits[1], { name: "Reading before going to bed", unit: "pages of a book" }); data.habits[1].days[d(18)] = 12345.5;
  return withApp(async ({ page, sheet }) => {
    // Every piece of text shown is within its box's sides.
    const inside = async (sel, what) => assert.deepEqual(await page.$$eval(sel, els => els.flatMap(box => {
      const B = box.getBoundingClientRect();
      return [...box.children].filter(e => { const r = e.getBoundingClientRect(); return r.left < B.left - 1 || r.right > B.right + 1; }).map(e => e.textContent);
    })), [], what);
    await page.click('[data-act="tab"][data-id="history"]');
    await page.locator("#cal .cell").nth(17).click(); await settle();
    await inside("#dayList .set-row", "a day");
    await sheet().locator('[data-habit="h2"]').click(); await settle();
    assert.ok(await sheet().locator("#amt").evaluate(e => e.scrollWidth <= e.clientWidth && e.offsetHeight < 70), "the amount");
    await page.keyboard.press("Escape"); await settle(); await page.keyboard.press("Escape"); await settle();
    await page.click('[data-act="hview"][data-id="week"]');
    await page.locator('.sq[data-id^="h2:"]').last().click(); await inside(".readout", "all habits");
    await page.locator(".hchip").nth(1).click(); await page.locator(".bar").last().click(); await inside(".readout", "one habit");
  }, { data });
});
