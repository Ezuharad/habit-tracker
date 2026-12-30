// Sample habits and journal for the mock, dated from the mock's "today" (`now`, a Date).
export function makeSample(now) {
  const t = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const ymd = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const from = ymd(t - 84);
  // f(days ago) says how much was done that day.
  const days = f => Object.fromEntries(Array.from({ length: 84 }, (_, i) => [ymd(t - i), f(i)]).filter(([, v]) => v));
  const quota = (amount, per) => [{ from, amount, per }];
  // The journal, 12 weeks of it. The days hang together: a short night makes a
  // worse day, and a good day has more in it. dice(i, k) is a fixed "random"
  // number from 0 to 1, so the sample is the same every time.
  const dice = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const slept = i => 5 + Math.round((dice(i, 1) + dice(i, 2)) * 4) / 2;
  const mood = i => Math.max(1, Math.min(5, Math.round(slept(i) - 4.6 + dice(i, 3) * 2.4)));
  const skipped = i => i > 0 && dice(i, 4) < .08;
  const oneOf = (list, i, k) => list[Math.floor(dice(i, k) * list.length)];
  const fun = i => ["f1", "f2", "f3", "f4", "f5"].filter((_, n) => dice(i, 10 + n) < mood(i) * .11);
  const notes = [
    ["Got through the day, and went to bed early.", "Rain all day, but the soup turned out well.", "A friend called at just the right time."],
    ["Finished a chapter I'd been putting off.", "Cooked something new and it was actually good.", "Finally learned the bridge of that song.", "Quiet morning with coffee and no phone."],
    ["Long walk by the river, then dinner with friends.", "Ran farther than last week!\nLegs are sore, but worth it.", "Everyone laughed at my terrible joke.", "Finished the book. The ending was perfect."],
  ];
  const up = i => 390 + Math.round(dice(i, 20) * 15) * 5, bed = i => (up(i) - slept(i) * 60 + 1440) % 1440;
  // Today only has the morning's answers.
  const ask = (id, name, type, color, f, more = {}, today = false) => ({ id, name, type, color, created: from, ...more,
    answers: Object.fromEntries(Array.from({ length: 84 }, (_, i) => [ymd(t - i), skipped(i) || (i === 0 && !today) ? undefined : f(i)]).filter(([, v]) => v !== undefined)) });
  const options = (key, names) => ({ options: names.map((name, i) => ({ id: `${key}${i + 1}`, name })) });
  return { data: {
    version: 1,
    settings: {},
    questions: [
      ask("q1", "How was your day?", "range", "yellow", mood, { min: 1, max: 5 }),
      ask("q2", "How do you feel?", "choice", "mint", i => mood(i) >= 4 ? oneOf(["o1", "o2", "o2"], i, 5) : mood(i) === 3 ? oneOf(["o1", "o1", "o3"], i, 5) : oneOf(["o3", "o3", "o4"], i, 5), options("o", ["Calm", "Happy", "Tired", "Stressed"])),
      ask("q3", "Did you sleep well?", "yesno", "indigo", i => slept(i) >= 7, {}, true),
      ask("q4", "How long did you sleep?", "number", "blue", slept, { unit: "hours" }, true),
      ask("q7", "When did you sleep?", "time", "purple", i => ({ from: bed(i), to: up(i) }), { span: true }, true),
      ask("q8", "When was dinner?", "time", "green", i => 1080 + Math.round(dice(i, 21) * 18) * 5),
      ask("q6", "What did you do for fun?", "choice", "pink", i => fun(i).length ? fun(i) : undefined, { many: true, ...options("f", ["Games", "Music", "Friends", "Movie", "Hiking"]) }),
      ask("q5", "What went well today?", "text", "orange", i => dice(i, 6) < .6 ? oneOf(notes[mood(i) >= 4 ? 2 : mood(i) === 3 ? 1 : 0], i, 7) : undefined),
    ],
    vacations: [{ id: "v1", from: ymd(t - 45), to: ymd(t - 40), habits: ["h1", "h2", "h3", "h4"] }],
    habits: [
      { id: "h1", name: "Exercise", kind: "build", count: "times", color: "green", created: from, quotas: quota(3, "week"), days: days(i => i >= 40 && i <= 45 ? 0 : [1, 3, 5].includes(i % 7) ? 1 : 0) },
      { id: "h2", name: "Reading", kind: "build", count: "custom", unit: "pages", color: "blue", created: from, last: 20, quotas: quota(100, "week"), days: days(i => i >= 40 && i <= 45 ? 0 : i % 7 === 6 ? 0 : 12 + (i * 7) % 15) },
      { id: "h3", name: "Cook for Myself", kind: "build", count: "times", color: "orange", created: from, quotas: quota(4, "week"), days: days(i => i >= 40 && i <= 45 || i === 16 || i === 18 ? 0 : i % 7 % 2 === 0 ? 1 : 0) },
      { id: "h4", name: "Guitar", kind: "build", count: "time", color: "purple", created: from, last: 30, quotas: [{ from, amount: 3, per: "week", each: 30 }], days: days(i => i >= 40 && i <= 45 ? 0 : [2, 4, 6].includes(i % 7) ? 45 : 0) },
      { id: "h5", name: "Smoking", kind: "break", count: "times", color: "gray", created: from,
        quotas: [{ from, amount: 5, per: "day" }, { from: ymd(t - 30), amount: 0, per: "day" }], days: days(i => i > 30 ? 2 + i % 4 : i === 12 ? 1 : 0) },
      { id: "h6", name: "Takeout", kind: "break", count: "times", color: "pink", created: from, quotas: quota(2, "week"), days: days(i => i % 7 === 3 || i === 29 || i === 30 ? 1 : 0) },
    ],
  } };
}
