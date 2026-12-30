// Sample habits for the mock, dated from the mock's "today" (`now`, a Date).
export function makeSample(now) {
  const t = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const ymd = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const from = ymd(t - 84);
  // f(days ago) says how much was done that day.
  const days = f => Object.fromEntries(Array.from({ length: 84 }, (_, i) => [ymd(t - i), f(i)]).filter(([, v]) => v));
  const quota = (amount, per) => [{ from, amount, per }];
  // f(days ago) answers a question for the last 40 days; undefined skips one.
  const ask = (id, name, type, color, f, more = {}) => ({ id, name, type, color, created: ymd(t - 40), ...more,
    answers: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [ymd(t - i), f(i)]).filter(([, v]) => v !== undefined)) });
  return { data: {
    version: 1,
    settings: {},
    questions: [
      ask("q1", "How was your day?", "range", "yellow", i => i === 9 ? undefined : 1 + (i * 7 + (i >> 2)) % 5, { min: 1, max: 5 }),
      ask("q2", "How do you feel?", "choice", "mint", i => i ? ["o1", "o2", "o3", "o4"][(i * 5 + (i >> 1)) % 4] : undefined, { options: [{ id: "o1", name: "Calm" }, { id: "o2", name: "Happy" }, { id: "o3", name: "Tired" }, { id: "o4", name: "Stressed" }] }),
      ask("q3", "Did you sleep well?", "yesno", "indigo", i => i % 4 !== 2),
      ask("q4", "How long did you sleep?", "number", "blue", i => 6 + (i * 3) % 5 / 2, { unit: "hours" }),
      ask("q6", "What did you do for fun?", "choice", "pink", i => i % 3 === 2 ? undefined : i % 3 ? ["f1", "f3"] : ["f2"], { many: true, options: [{ id: "f1", name: "Games" }, { id: "f2", name: "Music" }, { id: "f3", name: "Friends" }, { id: "f4", name: "Movie" }] }),
      ask("q5", "What went well today?", "text", "orange", i => i % 3 === 1 ? "Finished the book, and had a long walk by the river." : undefined),
    ],
    vacations: [{ id: "v1", from: ymd(t - 45), to: ymd(t - 40), habits: ["h1", "h2", "h3", "h4"] }],
    habits: [
      { id: "h1", name: "Exercise", kind: "build", count: "times", color: "green", created: from, quotas: quota(3, "week"), days: days(i => i >= 40 && i <= 45 ? 0 : [1, 3, 5].includes(i % 7) ? 1 : 0) },
      { id: "h2", name: "Reading", kind: "build", count: "custom", unit: "pages", color: "blue", created: from, last: 20, quotas: quota(100, "week"), days: days(i => i >= 40 && i <= 45 ? 0 : i % 7 === 6 ? 0 : 12 + (i * 7) % 15) },
      { id: "h3", name: "Cook for Myself", kind: "build", count: "times", color: "orange", created: from, quotas: quota(4, "week"), days: days(i => i >= 40 && i <= 45 || i === 16 || i === 18 ? 0 : i % 7 % 2 === 0 ? 1 : 0) },
      { id: "h4", name: "Guitar", kind: "build", count: "time", color: "purple", created: from, last: 30, quotas: quota(120, "week"), days: days(i => i >= 40 && i <= 45 ? 0 : [2, 4, 6].includes(i % 7) ? 45 : 0) },
      { id: "h5", name: "Smoking", kind: "break", count: "times", color: "gray", created: from,
        quotas: [{ from, amount: 5, per: "day" }, { from: ymd(t - 30), amount: 0, per: "day" }], days: days(i => i > 30 ? 2 + i % 4 : i === 12 ? 1 : 0) },
      { id: "h6", name: "Takeout", kind: "break", count: "times", color: "pink", created: from, quotas: quota(2, "week"), days: days(i => i % 7 === 3 || i === 29 || i === 30 ? 1 : 0) },
    ],
  } };
}
