// The app: logging, timers, undo, the form, History and vacations.
// Today is Friday, Nov 20, 2026 (fixtures.js).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { launchBrowser, openApp, sleep, DATA, SCRIPT_FILE, signed } = require("./harness");
const { newReleaseKeys } = require("../src/shared/verify.js");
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
  assert.equal(await page.locator('[aria-label="Next month"]').isDisabled(), true);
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

test("history: a check after each week that met a weekly quota, and the calendar never moves", () => withApp(async ({ page }) => {
  const box = () => page.locator(".cal").evaluate(e => { const b = e.getBoundingClientRect(), c = e.querySelector(".cell").getBoundingClientRect(); return [b.top, b.height, c.width].map(Math.round).join(); });
  const checks = () => page.$$eval(".wk", els => els.map(e => e.style.gridRowStart).join());
  await page.click('[data-act="tab"][data-id="history"]');
  const at = await box();
  assert.equal(await checks(), "");
  await page.locator(".hchip").nth(0).click(); assert.equal(await checks(), "1,2"); assert.equal(await box(), at);
  await page.locator(".hchip").nth(1).click(); assert.equal(await checks(), "1");
  await page.locator(".hchip").nth(3).click(); assert.equal(await checks(), "", "a daily habit");
  await page.locator(".hchip").nth(4).click(); assert.equal(await checks(), "1,2", "breaking: not until the week is over");
  await page.click('[aria-label="Previous month"]'); assert.equal((await box()).split(",").slice(0, 2).join(), at.split(",").slice(0, 2).join());
  assert.equal(await checks(), "", "before the habit");
}));

test("long names, units and amounts stay inside the screen", () => {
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
  }, { data });
});

const QUESTIONS = () => [
  { id: "q1", name: "Mood", type: "range", min: 1, max: 5, color: "yellow", created: d(1), answers: { [d(18)]: 5 } },
  { id: "q2", name: "Feeling", type: "choice", options: [{ id: "a", name: "Calm" }, { id: "b", name: "Tired" }, { id: "c", name: "Happy" }], color: "mint", created: d(1), answers: { [d(18)]: "b" } },
  { id: "q3", name: "Slept well?", type: "yesno", color: "indigo", created: d(1), answers: { [d(18)]: false } },
  { id: "q4", name: "Sleep", type: "number", unit: "hours", color: "blue", created: d(1), answers: {} },
  { id: "q5", name: "What went well?", type: "text", color: "orange", created: d(1), answers: { [d(18)]: "A <walk> & \"tea\"" } },
];
const withJournal = fn => withApp(async app => { await app.page.click('[data-act="tab"][data-id="journal"]'); await fn(app); }, { data: { ...makeData(), questions: QUESTIONS() } });
const card = (page, id) => page.locator(`.question[data-id="${id}"]`);
const tap = (page, id, name) => card(page, id).getByRole("button", { name, exact: true }).click();
const answers = async saved => Object.fromEntries((await saved()).questions.map(q => [q.id, q.answers[d(20)]]));

test("journal: every type is answered, cleared, undone and saved", () => withJournal(async ({ page, saved }) => {
  await tap(page, "q1", "4"); await tap(page, "q2", "Happy"); await tap(page, "q3", "No");
  await card(page, "q4").locator("input").fill("7,5");
  await card(page, "q5").locator("textarea").fill("Line one\nLine two");   // straight from field to field
  await page.locator(".question textarea").blur(); await settle();
  assert.deepEqual(await answers(saved), { q1: 4, q2: "c", q3: false, q4: 7.5, q5: "Line one\nLine two" });
  assert.equal(await card(page, "q4").locator("input").inputValue(), "7.5");
  assert.ok(await card(page, "q5").locator("textarea").evaluate(e => e.scrollHeight <= e.offsetHeight + 1 && e.offsetHeight > 50), "grows");
  await page.keyboard.press("Control+z"); assert.equal(await card(page, "q5").locator("textarea").inputValue(), "");
  await page.keyboard.press("Control+y"); assert.equal(await card(page, "q5").locator("textarea").inputValue(), "Line one\nLine two");
  await tap(page, "q3", "No"); await card(page, "q4").locator("input").fill(""); await page.locator("input").blur(); await settle();
  const a = await answers(saved); assert.equal(a.q3, undefined); assert.equal(a.q4, undefined);
}));

test("journal: typing is saved before leaving the field, and what isn't a number is put back", () => withJournal(async ({ page, saved }) => {
  const input = card(page, "q4").locator("input");
  await input.fill("8"); await sleep(900);
  assert.equal((await answers(saved)).q4, 8);
  await input.fill("8x"); await input.blur(); await settle();
  assert.equal(await input.inputValue(), "8");
}));

test("journal: earlier days, from the arrows and from History", () => withJournal(async ({ page, saved, sheet }) => {
  const day = () => page.locator(".month b").innerText();
  assert.equal(await day(), "Today"); assert.equal(await page.locator('[aria-label="Next day"]').isDisabled(), true);
  await page.keyboard.press("ArrowLeft"); assert.equal(await day(), "Yesterday");
  await page.click('[aria-label="Previous day"]');
  assert.equal(await page.locator(".opts button.on").allTextContents().then(x => x.join()), "5,Tired,No");
  assert.equal(await page.locator("textarea").inputValue(), 'A <walk> & "tea"');
  await tap(page, "q1", "2"); await settle();
  assert.equal((await saved()).questions[0].answers[d(18)], 2);
  await page.click('[data-act="tab"][data-id="journal"]'); assert.equal(await day(), "Today");
  await page.click('[data-act="tab"][data-id="history"]');
  const box = () => page.locator(".cal").evaluate(e => [e.offsetTop, e.offsetHeight].join()), at = await box(), cell = page.locator("#cal .cell").nth(17);
  const entries = () => sheet().locator(".entry").allInnerTexts().then(x => x.map(t => t.replace(/\n+/, ": ")));
  assert.equal(await page.locator(".hchip").count(), 5, "only habits");
  await cell.click(); await settle();
  assert.equal(await sheet().locator("[data-habit]").count(), 5); assert.deepEqual(await entries(), []);
  await page.keyboard.press("Escape"); await settle();
  await page.click('[data-act="side"][data-id="journal"]'); assert.equal(await box(), at);
  assert.equal(await cell.locator(".wrote").count(), 1); assert.equal(await page.locator(".wrote").count(), 1, "a check on the day journaled"); assert.equal(await page.locator(".dots").count(), 0);
  await page.locator('.hchip[data-id="q2"]').click(); assert.equal(await box(), at);
  assert.equal(await cell.locator("small").innerText(), "Tired"); assert.equal(await page.locator(".cell.did").count(), 1);
  assert.deepEqual(await page.locator(".key > div").allInnerTexts().then(x => x.map(t => t.replace(/\s+/g, " "))), ["Calm 0", "Tired 1", "Happy 0"]);
  assert.equal(await page.locator(".pie circle").count(), 1, "all one answer: a whole circle");
  const fill = (sel, prop, before) => page.locator(sel).first().evaluate((e, [p, b]) => getComputedStyle(e, b)[p], [prop, before]);
  assert.equal(await fill(".pie circle", "fill"), await fill(".cell.did", "backgroundColor", "::before"), "the calendar's color is the pie's");
  await cell.click(); await settle();
  assert.deepEqual(await entries(), ["Feeling: Tired"], "only the picked question");
  await page.keyboard.press("Escape"); await settle(); await page.locator('.hchip[data-id="q1"]').click();
  assert.deepEqual(await page.locator(".three b").allInnerTexts(), ["2", "2", "2"]);
  await page.locator('.hchip[data-id="q1"]').click();
  await cell.click(); await settle();
  assert.deepEqual(await entries(), ["Mood: 2", "Feeling: Tired", "Slept well?: No", "Sleep: None", 'What went well?: A <walk> & "tea"']);
  assert.equal(await sheet().locator("[data-habit]").count(), 0);
  await sheet().locator('[data-question="q5"]').click(); await settle();
  assert.equal(await day(), "Wed, Nov 18");
  assert.ok(await card(page, "q5").evaluate(e => { const b = e.getBoundingClientRect(); return b.top > 0 && b.bottom < innerHeight; }), "in view");
}));

test("journal: add a question, edit its options, delete it", () => withApp(async ({ page, saved, sheet }) => {
  await page.click('[data-act="tab"][data-id="journal"]'); await page.click(".pill"); await settle();
  const s = sheet(), ok = s.locator("#save"), opt = i => s.locator("[data-opt]").nth(i);
  assert.equal(await ok.isDisabled(), true);
  await s.locator("#qtext").fill("Weather?"); assert.equal(await ok.isDisabled(), false, "a range needs nothing else");
  await s.locator('[data-v="choice"]').click(); assert.equal(await ok.isDisabled(), true);
  await opt(0).fill("Sun"); await opt(1).fill("sun"); assert.equal(await ok.isDisabled(), true, "the same twice");
  await opt(1).fill("Rain"); await opt(2).fill("Snow"); await ok.click(); await settle();
  let q = (await saved()).questions[0];
  assert.deepEqual([q.name, q.type, q.options.map(o => o.name)], ["Weather?", "choice", ["Sun", "Rain", "Snow"]]);
  await tap(page, q.id, "Rain");
  await page.evaluate(() => { document.body.classList.add("edit"); });
  const touch = (type) => page.evaluate(type => { const el = document.querySelector(".q"), b = el.getBoundingClientRect(), t = new Touch({ identifier: 1, target: el, clientX: 60, clientY: b.top + 5 }); el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === "touchend" ? [] : [t], changedTouches: [t] })); }, type);
  await touch("touchstart"); await sleep(550); await touch("touchend"); await sleep(550);
  await page.locator(".question").click({ force: true, position: { x: 60, y: 20 } }); await settle();
  assert.equal(await sheet().locator("#types").count(), 0, "the type is locked");
  await sheet().locator(".rm").nth(1).click(); await sheet().locator("[data-opt]").nth(0).fill("Sunny"); await sheet().locator("#save").click(); await settle();
  q = (await saved()).questions[0];
  assert.deepEqual(q.options.map(o => [o.name, !!o.gone]), [["Sunny", false], ["Snow", false], ["Rain", true]]);
  assert.equal(await page.locator(".opts button.on").innerText(), "Rain");
  await page.locator(".question .del").click({ force: true }); await settle(); await sheet().locator("#yes").click(); await settle();
  assert.deepEqual((await saved()).questions, []);
}));

test("journal: questions of different heights are dragged into a new order", () => withJournal(async ({ page, saved }) => {
  const send = (type, dy) => page.evaluate(([type, dy]) => {
    const el = window.__q = window.__q || document.querySelector('.question[data-id="q5"] .q'); window.__y = window.__y ?? el.getBoundingClientRect().top + 5;
    const t = new Touch({ identifier: 1, target: el, clientX: 60, clientY: window.__y + dy });
    el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === "touchend" ? [] : [t], changedTouches: [t] }));
  }, [type, dy]);
  await send("touchstart", 0); await sleep(550);
  for (let i = 1; i <= 6; i++) { await send("touchmove", -200 * i / 6); await sleep(16); }
  await send("touchend", -200); await sleep(550);
  assert.equal((await saved()).questions.map(q => q.id).join(), "q1,q2,q5,q3,q4");
}));

test("journal: a choice can take several options, and one with answers can change to that", () => withJournal(async ({ page, saved, sheet }) => {
  await page.evaluate(() => document.body.classList.add("edit"));
  const el = '.question[data-id="q2"] .q';
  for (const type of ["touchstart", "touchend"]) { await page.evaluate(([s, type]) => { const el = document.querySelector(s), b = el.getBoundingClientRect(), t = new Touch({ identifier: 1, target: el, clientX: 60, clientY: b.top + 5 }); el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === "touchend" ? [] : [t], changedTouches: [t] })); }, [el, type]); await sleep(550); }
  await page.locator(el).click({ force: true }); await settle();
  await sheet().locator('[data-v="many"]').click(); await sheet().locator("#save").click(); await settle();
  let q = (await saved()).questions[1];
  assert.equal(q.many, true); assert.deepEqual(q.answers[d(18)], ["b"]);
  await page.locator("#editBtn").click();
  await tap(page, "q2", "Happy"); await tap(page, "q2", "Calm"); await settle();
  assert.deepEqual((await answers(saved)).q2, ["a", "c"], "in the options' order");
  assert.equal(await card(page, "q2").locator("button.on").count(), 2);
  await page.click('[data-act="tab"][data-id="history"]'); await page.click('[data-act="side"][data-id="journal"]'); await page.locator('.hchip[data-id="q2"]').click();
  assert.equal(await page.locator(".cell.today small").innerText(), "Calm\n+1");
  assert.equal(await page.locator(".pie").count(), 0); assert.equal(await page.locator(".tally").count(), 3, "several: bars");
  await page.locator(".cell.today").click(); await settle();
  assert.equal(await sheet().locator(".said").innerText(), "Calm, Happy");
  await sheet().locator(".entry").click(); await settle();
  await tap(page, "q2", "Happy"); await tap(page, "q2", "Calm"); await settle();
  assert.equal((await answers(saved)).q2, undefined);
  await page.keyboard.press("Control+z"); assert.equal(await card(page, "q2").locator("button.on").innerText(), "Calm");
}));

test("journal: a month of numbers is a box and whisker plot, from five answers on", () => {
  const questions = QUESTIONS(); questions[3].answers = { [d(2)]: 6000, [d(3)]: 7000, [d(4)]: 8000, [d(5)]: 9000 };
  return withApp(async ({ page }) => {
    await page.click('[data-act="tab"][data-id="journal"]');
    await page.click('[data-act="tab"][data-id="history"]'); await page.click('[data-act="side"][data-id="journal"]'); await page.locator('.hchip[data-id="q4"]').click();
    assert.equal(await page.locator(".three").count(), 1); assert.equal(await page.locator(".box").count(), 0);
    await page.click('[data-act="tab"][data-id="journal"]'); await card(page, "q4").locator("input").fill("99999.5"); await page.locator("input").blur();
    await page.click('[data-act="tab"][data-id="history"]');
    assert.equal(await page.locator(".box").getAttribute("aria-label"), "Median 8,000, middle half 7,000 to 9,000, whiskers 6,000 to 9,000, outliers 99,999.5");
    assert.equal(await page.locator(".track em").count(), 1);
    assert.equal(await page.locator(".hero-label").textContent(), "November");
    assert.deepEqual(await page.locator(".three .unit").allTextContents(), ["hours", "hours", "hours"]);
    const outside = await page.$$eval("#stats *", els => els.filter(e => { const b = e.getBoundingClientRect(), s = document.querySelector("#stats").getBoundingClientRect(); return b.left < s.left || b.right > s.right; }).length);
    assert.equal(outside, 0, "inside the card");
  }, { data: { ...makeData(), questions } });
});

const release = (version, build, extra = "") => ({ code: `// icon-color: orange; icon-glyph: fire;\n// Groutine ${version} · build ${build} · abcdef1\n${extra}` });
const openAbout = async (page, sheet, want) => { await page.click('[data-act="settings"]'); const v = sheet().locator("#updval"); await v.filter({ hasText: want }).waitFor({ timeout: 20000 }); return v; };
const newCode = release("9.9.9", 99999, "new code").code;

test("software update: up to date, or couldn't check", async () => {
  await withApp(async ({ page, sheet, ctx }) => {
    await openAbout(page, sheet, "Up to date");
    assert.deepEqual(ctx.requested, ["https://github.com/Ezuharad/habit-tracker/releases/latest/download/Groutine.js"]);
    // Redrawing the sheet keeps the answer.
    await sheet().locator('[data-ws="1"]').click(); assert.equal(await sheet().locator("#updval").innerText(), "Up to date");
  }, { release: release("0.1.0", 1) });
  for (const r of [null, { status: 404, code: "Not Found" }, { code: "<html>not a script</html>" }, signed(newCode.replace("Groutine", "Gudget"))])
    await withApp(({ page, sheet }) => openAbout(page, sheet, "Couldn't check"), { release: r });
});

test("software update: a newer build is installed over the script, keeping a backup and the data", () => withApp(async ({ page, sheet, ctx, saved }) => {
  await openAbout(page, sheet, "9.9.9 available");
  await sheet().locator("#update").click(); await settle();
  await sheet().locator("#yes").click();
  await page.getByText("Groutine 9.9.9 is installed").waitFor(); await settle();
  assert.equal(ctx.files[SCRIPT_FILE], newCode);
  assert.equal(ctx.files["/docs/Groutine/script-backup.js"], "// the script as installed");
  assert.ok(ctx.requested.includes("https://github.com/Ezuharad/habit-tracker/releases/download/v9.9.9/Groutine.js.sig"));
  await sheet().locator("#ok").click(); await settle(); await page.keyboard.press("Escape"); await settle();
  await row(page, "h1").click(); assert.equal(by(await saved(), "h1").days[d(20)], 1, "logging still works");
}, { release: signed(newCode) }));

test("software update: a newer build that isn't signed with the owner's keys is blocked", async () => {
  const other = newReleaseKeys().secret, good = signed(newCode);
  for (const r of [{ code: newCode }, { code: newCode + "evil()", sig: good.sig }, signed(newCode, other),
    { code: newCode, sig: JSON.stringify({ ...JSON.parse(good.sig), slhdsa: JSON.parse(signed(newCode, other).sig).slhdsa }) }])
    await withApp(async ({ page, sheet, ctx }) => {
      await openAbout(page, sheet, "Not signed");
      await sheet().locator("#update").click(); await settle();
      assert.match(await sheet().locator(".as-msg").innerText(), /Update blocked/);
      assert.equal(ctx.files[SCRIPT_FILE], "// the script as installed");
    }, { release: r });
});

test("days a week: set in the form, logged, and shown in History", () => withApp(async ({ page, saved, sheet }) => {
  await page.click('[data-act="add"]'); await settle();
  const s = sheet(), days = s.locator("#qdays"), ok = s.locator("#save");
  assert.equal(await days.isVisible(), false, "a week's quota");
  await s.locator("#fname").fill("Run"); await s.locator('[data-v="time"]').click(); await s.locator("#qm").fill("30");
  await s.locator('[data-v="day"]').click(); assert.equal(await days.inputValue(), "7");
  await s.locator('[data-v="break"]').click(); assert.equal(await days.isVisible(), false); await s.locator('[data-v="build"]').click();
  for (const bad of ["", "0", "8"]) { await days.fill(bad); assert.equal(await ok.isDisabled(), true, `"${bad}"`); }
  await days.fill("3"); await ok.click(); await settle();
  let h = (await saved()).habits.find(x => x.name === "Run");
  assert.deepEqual(h.quotas, [{ from: d(20), amount: 3, per: "week", each: 30 }]);
  assert.equal(await meta(page, h.id), "0 of 3 days · 0m of 30m today");
  await row(page, h.id).click(); await settle(); await keys(sheet(), ["2", "0"]); await sheet().locator("#ok").click(); await settle();
  assert.equal(await meta(page, h.id), "0 of 3 days · 20m of 30m today");
  await row(page, h.id).click(); await settle(); await keys(sheet(), ["1", "0"]); await sheet().locator("#ok").click(); await settle();
  assert.equal(await meta(page, h.id), "1 of 3 days · 30m of 30m today");
  await page.click('[data-act="tab"][data-id="history"]'); await page.locator(`.hchip[data-id="${h.id}"]`).click();
  assert.equal(await page.locator("#stats .hero-label").textContent(), "At least 30m a day, 3 days a week");
  await page.click('[data-act="tab"][data-id="habits"]');
  // Editing shows it the same way; all 7 days is a plain daily quota.
  await edit(page, h.id);
  assert.deepEqual([await sheet().locator("#qm").inputValue(), await sheet().locator("#qdays").inputValue(), await sheet().locator('[data-seg="per"] .on').innerText()], ["30", "3", "Day"]);
  await sheet().locator("#qdays").fill("7"); await sheet().locator("#save").click(); await settle();
  h = (await saved()).habits.find(x => x.name === "Run");
  assert.deepEqual(h.quotas, [{ from: d(20), amount: 30, per: "day" }]);
}));

test("journal: a time, and a start and end with the time between", () => withApp(async ({ page, saved, sheet }) => {
  await page.click('[data-act="tab"][data-id="journal"]');
  const add = async (name, span) => {
    await page.click('[data-act="ask"]'); await settle(); const s = sheet();
    await s.locator("#qtext").fill(name); await s.locator('[data-v="time"]').click();
    if (span) await s.locator('[data-v="span"]').click();
    await s.locator("#save").click(); await settle();
    return (await saved()).questions.at(-1).id;
  };
  const one = await add("Up at?"), span = await add("Sleep", true);
  // It's noon.
  await card(page, one).getByRole("button", { name: "Now" }).click(); await settle();
  assert.equal((await answers(saved))[one], 720); assert.equal(await card(page, one).locator("input").inputValue(), "12:00");
  assert.equal(await card(page, one).getByRole("button", { name: "Now" }).count(), 0);
  const from = card(page, span).locator("input").nth(0), to = card(page, span).locator("input").nth(1), total = card(page, span).locator(".total");
  await from.fill("23:40"); assert.equal(await total.innerText(), "");
  await to.fill("07:05"); assert.equal(await total.innerText(), "7h 25m", "without leaving the field");
  await to.blur(); await settle();
  assert.deepEqual((await answers(saved))[span], { from: 1420, to: 425 });
  await page.keyboard.press("Control+z"); assert.equal(await to.inputValue(), ""); assert.equal(await from.inputValue(), "23:40");
  await card(page, span).getByRole("button", { name: "Now" }).click(); assert.equal(await total.innerText(), "12h 20m", "Now fills the end");
  await from.fill(""); await to.fill(""); await to.blur(); await settle(); assert.equal((await answers(saved))[span], undefined, "cleared");
}));

test("journal: a month of times in History, with midnight in the middle", () => {
  const T = [1410, 1435, 5, 25, 1420, 0], q = (id, more, f) => ({ id, name: id, type: "time", color: "blue", created: d(1), ...more, answers: Object.fromEntries(T.map((t, i) => [d(i + 2), f(t)])) });
  return withApp(async ({ page, sheet }) => {
    await page.click('[data-act="tab"][data-id="history"]'); await page.click('[data-act="side"][data-id="journal"]');
    const figures = async () => (await page.locator(".three > div").allInnerTexts()).map(t => t.replace(/\s+/g, " "));
    const fits = async () => assert.equal(await page.$$eval("#stats *", els => els.filter(e => { const b = e.getBoundingClientRect(), s = document.querySelector("#stats").getBoundingClientRect(); return b.left < s.left || b.right > s.right || (e.matches("b") && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 5); }).length), 0);
    await page.locator('.hchip[data-id="bed"]').click();
    assert.deepEqual(await figures(), ["11:56 PM average", "11:30 PM earliest", "12:25 AM latest"]); await fits();
    assert.match(await page.locator(".box").getAttribute("aria-label"), /^Median 11:5\dp/);
    assert.equal(await page.locator("#cal .cell").nth(1).locator("small").innerText(), "11:30p");
    await page.locator('.hchip[data-id="sleep"]').click();
    assert.deepEqual(await figures(), ["10h 4m average", "9h 35m shortest", "10h 30m longest"]); await fits();
    await page.locator("#cal .cell").nth(1).click(); await settle();
    assert.equal(await sheet().locator(".said").innerText(), "11:30 PM – 10:00 AM · 10h 30m");
  }, { data: { ...makeData(), questions: [q("bed", {}, t => t), q("sleep", { span: true }, t => ({ from: t, to: 600 }))] } });
});

test("new question: every type has room to spare on a narrow phone", () => withApp(async ({ page, sheet }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.click('[data-act="tab"][data-id="journal"]'); await page.click('[data-act="ask"]'); await settle();
  const spare = await sheet().locator("#types button").evaluateAll(els => els.map(b => { const r = document.createRange(); r.selectNodeContents(b); return b.getBoundingClientRect().width - r.getBoundingClientRect().width; }));
  assert.equal(spare.length, 6); assert.ok(Math.min(...spare) >= 24, spare.join());
}));
