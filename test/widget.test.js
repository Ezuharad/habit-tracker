// Widgets (what they show, their links, nothing spilling out) and logging
// from Shortcuts. The widget's layout is only roughly iOS's.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { launchBrowser, runScript, buildWidget, widgetToHTML } = require("./harness");
const { d, makeData } = require("./fixtures");

let browser;
before(async () => { browser = await launchBrowser(); });
after(async () => { await browser.close(); });

const texts = n => n.k === "text" ? [n.t] : (n.kids || []).flatMap(texts);
const links = n => [...(n.k !== "widget" && n.url ? [n.url] : []), ...(n.kids || []).flatMap(links)];
const LOG = "scriptable:///run/Groutine?log=";

test("widgets: streaks, and a + for each habit in medium and large", async () => {
  const large = await buildWidget(makeData(), "large");
  assert.deepEqual(texts(large).filter(t => t !== "●"), ["Exercise", "2/3", "2", "Reading", "40/100", "0", "Guitar", "1h 45m/1h 30m", "1", "Smoking", "0", "7", "Takeout", "2/2", "2"]);
  assert.deepEqual(links(large), ["h1", "h2", "h3", "h4", "h5"].map(id => LOG + id));
  assert.equal(large.url, "scriptable:///run/Groutine");
  assert.equal(links(await buildWidget(makeData(), "medium")).length, 3);
  const small = await buildWidget(makeData(), "small");
  assert.deepEqual(links(small), [], "small widgets have only one link");
  assert.equal(small.url, "scriptable:///run/Groutine");
});

test("widgets: the Parameter picks one habit, or several in that order", async () => {
  const one = await buildWidget(makeData(), "small", "  smoking ");
  assert.equal(one.url, LOG + "h4", "all of it is the +");
  assert.deepEqual(texts(one), ["●", "Smoking", "7", "best 11", "None today"]);
  assert.deepEqual(links(await buildWidget(makeData(), "medium", "Takeout, exercise")), [LOG + "h5", LOG + "h1"]);
  assert.match(texts(await buildWidget(makeData(), "small", "Nope")).join(), /No habit named “Nope”/);
  assert.match(texts(await buildWidget(null, "medium")).join(), /No habits yet/);
});

test("lock screen widgets: only open the app", async () => {
  for (const family of ["accessoryInline", "accessoryCircular", "accessoryRectangular"]) for (const p of [null, "Exercise", "Nope"]) {
    const w = await buildWidget(makeData(), family, p);
    assert.ok(texts(w).length, family); assert.equal(w.url, "scriptable:///run/Groutine"); assert.deepEqual(links(w), []);
  }
  assert.deepEqual(texts(await buildWidget(makeData(), "accessoryCircular")), ["1/3"]);
});

test("widgets fit on small and standard phones, also with long names and numbers", async () => {
  const page = await browser.newPage();
  const big = makeData();
  big.habits[0].name = "Exercise with a very long name indeed"; big.habits[1].days[d(18)] = 123456;
  big.habits[2].quotas = [{ from: d(1), amount: 3, per: "week", each: 135 }]; big.habits[2].days[d(20)] = 95;   // 2h 15m on 3 days a week
  for (const [sw, sh] of [[375, 812], [390, 844]]) for (const data of [makeData(), big]) for (const family of ["small", "medium", "large"]) for (const h of [null, ...data.habits]) {
    const w = await buildWidget(data, family, h && h.name, { width: sw, height: sh });
    await page.setContent(`<body>${widgetToHTML(w, family, sw)}</body>`);
    const over = await page.evaluate(() => {
      const w = document.querySelector(".widget"), B = w.getBoundingClientRect(), cs = getComputedStyle(w);
      let x = 0, y = 0;
      w.querySelectorAll("*").forEach(e => { const r = e.getBoundingClientRect(); x = Math.max(x, r.right - B.right + parseFloat(cs.paddingRight)); y = Math.max(y, r.bottom - B.bottom + parseFloat(cs.paddingBottom)); });
      return [Math.round(x), Math.round(y)];
    });
    assert.ok(over[0] <= 0 && over[1] <= 0, `${family} ${h ? h.name : "all"} ${sw}: ${over}`);
  }
  await page.close();
});

const say = async (text, data = makeData()) => { const c = await runScript(data, { shortcut: text }); assert.equal(c.html, null, "no app"); return c; };
const done = (c, id) => c.saved && c.saved.habits.find(h => h.id === id).days[d(20)];

test("shortcuts: log what a tap adds, or an amount", async () => {
  let c = await say("exercise");
  assert.equal(c.output, "Exercise · 3 of 3 this week"); assert.equal(done(c, "h1"), 1);
  c = await say("Reading 12.5"); assert.equal(done(c, "h2"), 12.5); assert.equal(c.saved.habits[1].last, 12.5);
  for (const [t, min] of [["Guitar 30", 30], ["guitar 1h 15m", 75], ["Guitar 2h", 120], ["Guitar 5 min", 5]]) assert.equal(done(await say(t), "h3"), min, t);
  const data = makeData(); data.habits[0].name = "Read"; data.habits[4].name = "Read News";
  assert.equal(done(await say("read news", data), "h5"), 1);
});

test("shortcuts: anything unclear is answered, and nothing is saved", async () => {
  for (const [t, re] of [["", /Which habit/], ["Yoga", /No habit named “Yoga”/], ["Reading", /How much\? For example “Reading 20”/], ["Guitar", /“Guitar 45m”/], ["Exercise lots", /isn't an amount/], ["Exercise 1.5", /isn't an amount/], ["Reading 0", /Nothing/]]) {
    const c = await say(t); assert.match(c.output, re, t); assert.equal(c.saved, null, t);
  }
});
