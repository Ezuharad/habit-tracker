// Sample habits for the mock, dated from the mock's "today" (`now`, a Date).
export function makeSample(now) {
  const t = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const ymd = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const from = ymd(t - 84);
  // f(days ago) says how much was done that day.
  const days = f => Object.fromEntries(Array.from({ length: 84 }, (_, i) => [ymd(t - i), f(i)]).filter(([, v]) => v));
  const quota = (amount, per) => [{ from, amount, per }];
  return { data: {
    version: 1,
    settings: {},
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
