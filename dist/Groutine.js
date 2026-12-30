// icon-color: orange; icon-glyph: fire;
// Groutine 1.2.0 · build 16 · e5f9bfc
// Includes noble-curves, noble-hashes and noble-post-quantum: MIT License, (c) Paul Miller (paulmillr.com)

var define_RELEASE_KEYS_default = { ed25519: "yENWVE9YvjvTZBSbynW5oKaQGteT47X6T2VhCM7Fum4=", slhdsa: "UU6wqJr6UfLTehemgkBIL8JycBSdi2cDVtiPZw74rMA=" };

var DAY = 864e5;
function dayNum(s) {
  const [y, m, d] = s.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
var ymd = (n) => new Date(n * DAY).toISOString().slice(0, 10);
function dayOf(ts) {
  const d = new Date(ts);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}
var weekday = (n) => ((n + 4) % 7 + 7) % 7;
function periodOf(n, per, weekStart = 0) {
  if (per === "day") return [n, n];
  if (per === "week") {
    const s = n - (weekday(n) - weekStart + 7) % 7;
    return [s, s + 6];
  }
  const d = new Date(n * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth();
  return [Math.round(Date.UTC(y, m, 1) / DAY), Math.round(Date.UTC(y, m + 1, 0) / DAY)];
}
var round = (v) => Math.round(v * 100) / 100;
function totalIn(h, a, b) {
  let t = 0;
  if (b - a > 60) {
    for (const k in h.days) {
      const n = dayNum(k);
      if (n >= a && n <= b) t += h.days[k];
    }
  } else for (let n = a; n <= b; n++) t += h.days[ymd(n)] || 0;
  return round(t);
}
function quotaAt(h, n) {
  let q = h.quotas[0];
  for (const x of h.quotas) if (dayNum(x.from) <= n) q = x;
  return q;
}
function doneIn(h, q, a, b) {
  if (!q.each) return totalIn(h, a, b);
  let days = 0;
  for (let n = a; n <= b; n++) if ((h.days[ymd(n)] || 0) >= q.each) days++;
  return days;
}
var quotaNow = (h) => h.quotas[h.quotas.length - 1];
var tapAdds = (h) => h.tap ?? (h.count === "times" ? 1 : 0);
var onVacation = (data, h, a, b) => data.vacations.some((v) => v.habits.includes(h.id) && dayNum(v.from) <= b && dayNum(v.to) >= a);
var succeeds = (h, total, amount) => h.kind === "build" ? total >= amount : total <= amount;
function progress(data, h, today2) {
  const q = quotaNow(h), [start, end] = periodOf(today2, q.per, data.settings.weekStart || 0);
  const total = doneIn(h, q, start, end), now = h.days[ymd(today2)] || 0;
  const part = q.each && now < q.each ? now / q.each : 0;
  return {
    total,
    amount: q.amount,
    per: q.per,
    start,
    end,
    each: q.each,
    now,
    vacation: onVacation(data, h, start, end),
    filled: h.kind === "build" && total >= q.amount,
    over: h.kind === "break" && total > q.amount,
    frac: q.amount > 0 ? Math.min(1, (total + part) / q.amount) : total > 0 ? 1 : 0
  };
}
function streak(data, h, today2) {
  const per = quotaNow(h).per, ws = data.settings.weekStart || 0;
  let i = h.quotas.length - 1;
  while (i > 0 && h.quotas[i - 1].per === per) i--;
  let first = dayNum(h.quotas[i].from);
  if (i === 0) for (const k in h.days) first = Math.min(first, dayNum(k));
  let now = 0, best = 0, good = 0, of = 0;
  for (let [a, b] = periodOf(first, per, ws); a <= today2; [a, b] = periodOf(b + 1, per, ws)) {
    const current = b >= today2;
    const q = quotaAt(h, b), ok = succeeds(h, doneIn(h, q, a, b), q.amount);
    if (ok) {
      if (current && h.kind === "break") continue;
      now++;
      good++;
      of++;
      best = Math.max(best, now);
    } else {
      if (current && h.kind === "build") continue;
      if (onVacation(data, h, a, b)) continue;
      if (h.kind === "build" && a < first) continue;
      now = 0;
      of++;
    }
  }
  return { now, best, good, of, per };
}
function hm(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? m ? `${h}h ${m}m` : `${h}h` : `${m}m`;
}
var commas = (v) => {
  const [i, d] = String(round(v)).split(".");
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (d ? "." + d : "");
};
var num = (h, v) => h.count === "time" ? hm(v) : commas(v);
var amountText = (h, v) => h.count === "time" ? hm(v) : `${commas(v)} ${h.count === "custom" ? h.unit : v === 1 ? "time" : "times"}`;
function progressText(h, p) {
  const when = p.per === "day" ? "today" : `this ${p.per}`;
  const unit = h.count === "custom" ? ` ${h.unit}` : "";
  if (p.each) return `${p.total} of ${periods(p.amount, "day")} · ${num(h, p.now)} of ${num(h, p.each)}${unit} today`;
  return p.amount === 0 ? `${p.total ? num(h, p.total) + unit : "None"} ${when}` : `${num(h, p.total)} of ${num(h, p.amount)}${unit} ${when}`;
}
var progressShort = (h, p) => p.each ? `${p.total}/${periods(p.amount, "day")}` : p.amount === 0 ? num(h, p.total) : `${num(h, p.total)}/${num(h, p.amount)}`;
var periods = (n, per) => `${commas(n)} ${per}${n === 1 ? "" : "s"}`;

function addDay(h, day, v) {
  const was = h.days[ymd(day)] || 0, now = round(was + v);
  h.days[ymd(day)] = now;
  return { id: h.id, day, was, now };
}
function readAmount(h, s) {
  if (h.count === "time") {
    const m = s.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?$/i);
    if (m && (m[1] || m[2])) return Number(m[1] || 0) * 60 + Number(m[2] || 0);
  }
  if (!/^\d+(?:[.,]\d+)?$/.test(s)) return null;
  const n = round(Number(s.replace(",", ".")));
  return h.count === "custom" || n % 1 === 0 ? n : null;
}
function logText(data, text2, today2) {
  const t = text2.trim().replace(/\s+/g, " "), low = t.toLowerCase();
  const no = (say) => ({ logged: false, say });
  if (!t) return no("Which habit?");
  const h = data.habits.filter((x) => {
    const n = x.name.toLowerCase();
    return low === n || low.startsWith(n + " ");
  }).sort((a, b) => b.name.length - a.name.length)[0];
  if (!h) return no(`No habit named “${t}”`);
  const rest = t.slice(h.name.length).trim();
  const v = rest ? readAmount(h, rest) : tapAdds(h);
  if (v === null) return no(`“${rest}” isn't an amount for ${h.name}`);
  if (!v) return no(rest ? "Nothing to add" : `How much? For example “${h.name} ${h.last ? amountText(h, h.last).split(h.count === "time" ? "\n" : " ")[0] : 10}”`);
  addDay(h, today2, v);
  if (rest) h.last = v;
  return { logged: true, say: `${h.name} · ${progressText(h, progress(data, h, today2))}` };
}

var styles_default = ':root{--bg:#F2F2F7;--card:#FFF;--label:#000;--sec:rgba(60,60,67,.6);--ter:rgba(60,60,67,.3);\n--sep:rgba(60,60,67,.18);--fill:rgba(120,120,128,.16);--blue:#007AFF;--red:#FF3B30;--green:#34C759;\n--orange:#FF9500;--key:#FFF;--tab:rgba(249,249,249,.92);\n--c-blue:#007AFF;--c-green:#34C759;--c-orange:#FF9500;--c-purple:#AF52DE;--c-pink:#FF2D55;--c-teal:#30B0C7;\n--c-yellow:#FFCC00;--c-indigo:#5856D6;--c-brown:#A2845E;--c-mint:#00C7BE;--c-red:#FF3B30;--c-gray:#8E8E93}\n@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#1C1C1E;--label:#FFF;--sec:rgba(235,235,245,.6);\n--ter:rgba(235,235,245,.3);--sep:rgba(84,84,88,.6);--fill:rgba(120,120,128,.32);--blue:#0A84FF;--red:#FF453A;\n--green:#30D158;--orange:#FF9F0A;--key:#2C2C2E;--tab:rgba(22,22,22,.92);\n--c-blue:#0A84FF;--c-green:#30D158;--c-orange:#FF9F0A;--c-purple:#BF5AF2;--c-pink:#FF375F;--c-teal:#40CBE0;\n--c-yellow:#FFD60A;--c-indigo:#5E5CE6;--c-brown:#AC8E68;--c-mint:#63E6E2;--c-red:#FF453A;--c-gray:#98989D}}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--label);font:17px/1.3 -apple-system,system-ui,"Helvetica Neue",sans-serif;\n-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-text-size-adjust:100%}\ninput,textarea{-webkit-user-select:text;user-select:text}\nbutton{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;touch-action:manipulation;cursor:pointer}\n#view{padding:env(safe-area-inset-top) 16px calc(100px + env(safe-area-inset-bottom));min-height:100vh}\n.link{color:var(--blue);font-size:17px;padding:10px 0}\n.link:disabled{color:var(--ter)}\n.bold{font-weight:600}\n.icon{color:var(--blue);width:44px;height:44px;display:grid;place-items:center;margin-right:-10px}\n.icon svg{width:24px;height:24px}\n.large{font-size:34px;font-weight:700;letter-spacing:.3px;margin:0 0 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.title-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}\n.title-row .large{margin:0;min-width:0}\n.title-acts{display:flex;align-items:center;gap:6px;flex:none}\n.hero{background:var(--card);border-radius:14px;padding:16px}\n.hero-label{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;font-weight:600}\n.hero-amt{font-size:40px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.5px;margin:2px 0 0}\n.hero-sub{color:var(--sec);font-size:15px;margin:0 0 12px}\n.neg{color:var(--red)}\n.meter{height:6px;border-radius:3px;background:var(--fill);overflow:hidden}\n.meter i{display:block;height:100%;border-radius:3px;background:var(--green)}\n.meter.over{background:rgba(255,59,48,.28)}\n.list{margin-top:14px;display:flex;flex-direction:column;gap:10px}\n.row{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:14px;padding:12px 14px;min-height:72px;position:relative}\n.row .main{flex:1;min-width:0}\n.name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .meter{margin:7px 0 5px}\n.meta{font-size:13px;color:var(--sec);font-variant-numeric:tabular-nums}\n.amt{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}\n.amt small{display:block;font-size:12px;font-weight:400;color:var(--sec)}\n.amt.green{color:var(--green)}.amt.orange{color:var(--orange)}.amt.red{color:var(--red)}\n.empty{text-align:center;color:var(--sec);padding:36px 20px}\n/* Faded as a whole: a see-through stroke would show darker where lines cross. */\n.empty svg{width:56px;height:56px;color:var(--label);opacity:.25;margin-bottom:8px}\n.empty b{display:block;color:var(--label);font-size:20px;margin-bottom:4px}\n.pill{display:inline-block;margin-top:16px;background:var(--blue);color:#fff;border-radius:22px;padding:11px 22px;font-weight:600}\n.tabbar{position:fixed;left:0;right:0;bottom:0;display:flex;background:var(--tab);\n-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);\nborder-top:.5px solid var(--sep);padding:6px 0 max(env(safe-area-inset-bottom),12px);z-index:20}\n.tabbar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10px;font-weight:500;color:#8E8E93}\n.tabbar button.on{color:var(--blue)}\n.tabbar svg{width:28px;height:28px}\n.group{background:var(--card);border-radius:12px;overflow:hidden}\n.layer{position:fixed;left:0;right:0;top:0;height:100%;z-index:50;display:flex;flex-direction:column;justify-content:flex-end}\n.backdrop{position:absolute;inset:0;background:rgba(0,0,0,.4);opacity:0;transition:opacity .3s}\n.sheet{position:relative;background:var(--bg);border-radius:14px 14px 0 0;padding:6px 16px max(env(safe-area-inset-bottom),16px);\ntransform:translateY(100%);transition:transform .34s cubic-bezier(.2,.9,.25,1);overflow:auto;\nmax-height:calc(100% - env(safe-area-inset-top) - 56px)}\n.layer.kb .sheet{max-height:100%}\n.layer.open .backdrop{opacity:1}.layer.open .sheet{transform:none}\n.layer.closing{pointer-events:none}\n.sheet{overscroll-behavior:contain}\nbody.locked{position:fixed;left:0;right:0;overflow:hidden}\n.grabber{width:36px;height:5px;border-radius:3px;background:var(--ter);margin:0 auto 4px}\n.sheet-head{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:44px}\n.sheet-head .link:last-child{justify-self:end}.sheet-head .link:first-child{justify-self:start}\n.sheet-title{font-weight:600;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}\n.seg{display:flex;background:var(--fill);border-radius:9px;padding:2px;margin:6px 0 0}\n.seg button{flex:1;border-radius:7px;padding:6px;font-size:14px;font-weight:500}\n.seg button.on{background:var(--card);box-shadow:0 3px 8px rgba(0,0,0,.12)}\n.amount{text-align:center;font-size:48px;font-weight:600;font-variant-numeric:tabular-nums;margin:6px 0 0;letter-spacing:-1px}\n.amount.zero{color:var(--ter)}\n.after{text-align:center;color:var(--sec);font-size:15px;min-height:20px;margin-bottom:12px;font-variant-numeric:tabular-nums}\n.keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:4px}\n.keypad button{height:46px;border-radius:10px;background:var(--key);font-size:26px;box-shadow:0 1px 0 rgba(0,0,0,.12)}\n.keypad button:active{background:var(--fill)}\n.layer.kb .keypad{display:none}\n.form{background:var(--card);border-radius:12px;margin-top:8px}\n.form label{display:flex;align-items:center;padding:0 16px;min-height:48px;gap:12px}\n.form label+label{border-top:.5px solid var(--sep)}\n.form input{flex:1;min-width:0;background:none;border:0;outline:none;font:inherit;color:var(--label);text-align:right;padding:12px 0}\n.note{font-size:13px;color:var(--sec);margin:8px 16px 18px}\n.danger-btn{width:100%;background:var(--card);color:var(--red);border-radius:12px;height:50px;margin-bottom:6px}\n.layer.as .sheet{background:transparent;padding:0 8px max(env(safe-area-inset-bottom),8px)}\n.as-group{border-radius:14px;overflow:hidden;margin-bottom:8px;text-align:center;background:var(--card)}\n.as-msg{padding:14px 16px;font-size:13px;color:var(--sec);border-bottom:.5px solid var(--sep)}\n.as-msg b{display:block;font-weight:600;margin-bottom:3px}\n.as-btn{width:100%;height:56px;font-size:20px;color:var(--blue);background:var(--card)}\n.as-btn.danger{color:var(--red)}.as-btn.cancel{font-weight:600;border-radius:14px}\n.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:1px;flex:none}\n.swatches{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;padding:16px}\n.swatch{aspect-ratio:1;border-radius:50%;width:100%}\n.swatch.on{box-shadow:0 0 0 3px var(--card),0 0 0 5.5px var(--label)}\n.form-title{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;margin:18px 16px 6px}\n.toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;\nbackground:rgba(30,30,30,.92);color:#fff;padding:10px 18px;border-radius:20px;font-size:15px;font-weight:500;\ntransition:all .25s;z-index:60;white-space:nowrap;pointer-events:none}\n.toast.show{opacity:1;transform:translate(-50%,0)}\n.add-btn{width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:50px;margin-top:14px}\n.add-btn:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.set-row{display:flex;align-items:center;gap:10px;width:100%;padding:0 16px;min-height:48px;text-align:left;position:relative}\n.set-row+.set-row::before{content:"";position:absolute;left:16px;right:16px;top:0;height:.5px;background:var(--sep)}\n.set-row span{flex:1}.set-row .val{flex:none;color:var(--sec)}.set-row svg{color:var(--ter);flex:none}\n.set-row .val.accent{color:var(--blue)}\n.pick{display:flex;align-items:center;background:var(--card);border-radius:12px;height:48px;padding:0 16px;position:relative}\n.pick select{flex:1;min-width:0;height:100%;border:0;background:none;font:inherit;font-size:17px;color:var(--label);-webkit-appearance:none;appearance:none;outline:none}\n.pick .chevdown{color:var(--ter);transform:rotate(90deg);display:flex}\n\n/* Habits */\n[hidden]{display:none!important}\n.form-title:first-child{margin-top:4px}\n.title-row+.form-title{margin-top:0}\n.form-title+.list{margin-top:0}\n.row.habit{min-height:80px;cursor:pointer}\n.row.habit:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.row .meter i{transition:width .3s}\n.habit .meta{display:flex;align-items:center;white-space:pre;overflow:hidden}\n.habit.over .meta{color:var(--red)}\n.ok{color:var(--green);display:inline-flex;margin-right:5px}.ok svg{width:13px;height:13px}\n.palm{display:inline-flex;margin-left:6px;color:var(--c-teal)}.palm svg{width:16px;height:16px}\n.running{color:var(--blue);font-weight:600}\n.streak{flex:none;width:58px;text-align:center;color:var(--ter)}\n.streak div{display:flex;align-items:center;justify-content:center;gap:2px;font-size:20px;font-variant-numeric:tabular-nums}\n.streak svg{width:20px;height:20px}\n.streak small{display:block;font-size:11px;color:var(--sec);white-space:nowrap}\n.core{fill:var(--card);opacity:.55}\n.lit .core{fill:#FFD60A;opacity:1}\n.streak.lit svg,.fl.lit{color:var(--orange)}.streak.lit b{color:var(--label)}\n.toast.with-undo{display:flex;align-items:center;gap:14px;pointer-events:auto;width:max-content}\n.toast span{overflow:hidden;text-overflow:ellipsis}\n.toast button{color:#64B5FF;font-weight:600;flex:none;margin:-10px -18px -10px 0;padding:10px 18px 10px 4px}\n\n/* Jiggling, to rearrange, edit and delete */\n#editBtn{display:none}body.edit #editBtn{display:block}\n.del{display:none;position:absolute;left:-8px;top:-8px;width:26px;height:26px;border-radius:50%;background:#8E8E93;place-items:center;z-index:2;box-shadow:0 1px 4px rgba(0,0,0,.3)}\n.del::after{content:"";position:absolute;inset:-9px}\n.del span{width:11px;height:2.5px;background:#fff;border-radius:2px;display:block}\n.grip{display:none;color:var(--ter);width:22px;flex:none}\nbody.edit .del{display:grid}body.edit .grip{display:block}\nbody.edit .jig{animation:jiggle .25s ease-in-out infinite alternate}\nbody.dragging .jig{animation:none}\nbody.dragging .jig:not(.lifted){transition:transform .22s cubic-bezier(.2,.8,.2,1)}\n.lifted{z-index:5;box-shadow:0 16px 36px rgba(0,0,0,.28)}\n@keyframes jiggle{from{transform:rotate(-.45deg)}to{transform:rotate(.45deg)}}\n\n/* Amounts */\n.act{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:46px;font-weight:600;margin-bottom:10px}\n.act svg{width:16px;height:16px}\n.act.discard{color:var(--red)}\n.keypad{padding-bottom:2px}\n\n/* Forms */\n.form label span,.hm>span{flex:none}\n.form input::placeholder{color:var(--ter)}\n.form input[type=date]{-webkit-appearance:none;appearance:none;min-height:46px;text-align:right}\n.form input::-webkit-date-and-time-value{text-align:right}\n.form-title+.seg{margin-top:0}\n.seg+.form{margin-top:10px}\n.form label[hidden]+label,.form label[hidden]+label[hidden]+.hm{border-top:0}\n.hm{display:flex;align-items:center;min-height:48px;padding:0 16px;gap:10px}\n.hm>span{flex:1}\n.form .hm label{padding:0;min-height:0;gap:4px;border:0;color:var(--sec)}\n.form .hm input{width:52px;flex:none;background:var(--fill);border-radius:8px;padding:6px 10px}\n.form-btns{margin-top:22px}\n.add-btn.first{margin-top:0}\n.set-row .dot{display:inline-block}\n.check svg{visibility:hidden;color:var(--blue)!important}.check.on svg{visibility:visible}\n.stepper{display:flex;align-items:center;background:var(--fill);border-radius:9px;flex:none}\n.stepper button{width:44px;height:34px;display:grid;place-items:center}\n.set-row .stepper svg{width:17px;height:17px;color:var(--blue)}\n.set-row .stepper button:disabled svg{color:var(--ter)}\n.stepper b{min-width:26px;text-align:center;font-variant-numeric:tabular-nums;font-weight:600}\n\n/* History */\n.month{display:flex;align-items:center;justify-content:space-between;margin:-4px 0 8px}\n.month .icon{margin:0}.month .icon svg{width:20px;height:20px}\n.month .icon:disabled{color:var(--ter)}\n/* One size for every month: six weeks. */\n.cal{padding:10px 8px;min-height:354px}\n.cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr)) 16px;gap:3px}\n.wk{display:grid;place-items:center;color:var(--green)}\n.heads{font-size:11px;font-weight:600;color:var(--sec);text-align:center;margin-bottom:4px}\n.cell{z-index:0;height:50px;border-radius:9px;display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:5px;position:relative;font-size:15px;font-variant-numeric:tabular-nums}\n.cell .d{line-height:19px}\n.cell:disabled{color:var(--ter)}\n.cell.today{background:var(--label);color:var(--bg)}\n.cell.away::after{content:"";position:absolute;left:5px;right:5px;bottom:2px;height:2.5px;border-radius:2px;background:var(--c-teal);opacity:.7}\n.cell small{max-width:100%;padding:0 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;line-height:11px;font-weight:600}\n.cell.did::before{content:"";z-index:-1;position:absolute;inset:0;border-radius:9px;background:var(--c);opacity:var(--o,.28)}\n.dots{display:grid;grid-template-columns:repeat(3,7px);gap:2px;justify-content:center}\n.dots i{width:7px;height:7px;border-radius:50%;background:var(--c)}\n.dots i.ring{background:none;border:2px solid var(--c)}\n.chips{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}\n.hchip{display:flex;align-items:center;min-width:0;height:42px;border-radius:10px;padding:0 12px;background:var(--card);font-size:15px;border:1.5px solid transparent}\n.hchip span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hchip .dot{background:var(--c)}.hchip .dot.ring{background:none;border:2.5px solid var(--c)}\n.hchip.on{border-color:var(--blue)}.hchip.off{background:none;border-color:var(--sep);color:var(--sec)}\n.stats{margin-top:12px;padding:14px 16px}\n.three{display:grid;grid-template-columns:repeat(3,1fr);margin-top:8px}\n.three b{display:flex;align-items:center;gap:3px;font-size:24px;font-variant-numeric:tabular-nums}\n.three small{font-size:15px;font-weight:500;color:var(--sec);white-space:pre}\n.three span{font-size:13px;color:var(--sec)}\n.fl{display:inline-flex;color:var(--ter)}.fl svg{width:22px;height:22px}\n@media (prefers-color-scheme:dark){.seg button.on{background:#636366}}\n/* Long names and units: the name gives way first, then the amount. */\n.set-row .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.set-row .val.cut{max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.amount.long{font-size:26px;line-height:62px;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n\n/* Journal */\n.questions{margin-top:0}\n.question{background:var(--card);border-radius:14px;padding:13px 14px 14px;position:relative}\n.q{display:flex;gap:10px;font-weight:600;margin-bottom:10px;overflow-wrap:anywhere}.q span:first-child{flex:1;min-width:0}\nbody.edit .ans{pointer-events:none}\n.opts{display:flex;gap:6px}\n.opts button{flex:1 1 0;min-width:0;height:38px;border-radius:9px;background:var(--fill);font-size:15px;font-weight:500;font-variant-numeric:tabular-nums}\n.opts.range{gap:4px}\n.opts.choice{flex-wrap:wrap}.opts.choice button{flex:0 1 auto;padding:0 14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.opts button.on{background:var(--blue);color:#fff;font-weight:600}\n.question textarea,.ans.num{display:block;width:100%;background:var(--fill);border:0;border-radius:9px;outline:none;font:inherit;color:var(--label);padding:8px 12px;margin:0}\n.question textarea{resize:none;overflow:hidden;min-height:38px}\n.ans.num{display:flex;align-items:center;gap:8px;padding:0 12px}\n.ans.num input{flex:1;min-width:0;height:38px;background:none;border:0;outline:none;font:inherit;color:inherit;padding:0;border-radius:0}\n.ans.num span{color:var(--sec);flex:none}\n.question textarea:focus,.ans.num:focus-within{box-shadow:0 0 0 2px var(--blue)}\n.form input.wide,.form .opt input{text-align:left}\n.form select{margin-left:auto;min-width:64px;height:46px;border:0;background:none;font:inherit;color:var(--blue);text-align:right;text-align-last:right;-webkit-appearance:none;appearance:none;outline:none}\n.seg+.form{margin-top:10px}\n.rm{width:22px;height:22px;border-radius:50%;background:var(--red);display:grid;place-items:center;flex:none;position:relative}\n.rm::after{content:"";position:absolute;inset:-11px}\n.form .rm span{width:10px;height:2.5px;border-radius:2px;background:#fff;display:block}\n.opt:last-child .rm{visibility:hidden}\n.entry{padding:9px 16px}\n.entry>span{min-width:0}\n.entry small{display:block;font-size:13px;color:var(--sec);overflow-wrap:anywhere}\n.entry .said{display:block;white-space:pre-wrap;overflow-wrap:anywhere}\n.entry .none{color:var(--ter)}\n.sides{margin:0 0 14px}\n.stats .meter i{background:var(--c)}\n.tally{display:grid;grid-template-columns:96px 1fr 26px;align-items:center;gap:10px;margin-top:9px;font-size:15px}\n.tally span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.tally b{text-align:right;font-variant-numeric:tabular-nums}\n.pie{display:flex;align-items:center;gap:22px;margin-top:12px}\n.pie svg{width:116px;height:116px;flex:none}\n.pie path{stroke:var(--card);stroke-width:2;stroke-linejoin:round}\n.key{flex:1;min-width:0;display:grid;gap:7px;font-size:15px}\n.key div{display:flex;align-items:center}\n.key span:nth-child(2){flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.key b{font-variant-numeric:tabular-nums;margin-left:10px}\n.key .zero{color:var(--sec)}\n.box{margin:14px 16px 0;font-size:12px;color:var(--sec);font-variant-numeric:tabular-nums}\n.track{position:relative;height:44px}\n.track>*{position:absolute}\n.track u{top:0;bottom:0;width:1px;margin-left:-.5px;background:var(--sep)}\n.track s{top:12px;height:20px;border:solid var(--c);border-width:0 2px}\n.track s::before{content:"";position:absolute;left:0;right:0;top:9px;height:2px;background:var(--c)}\n.track i{top:5px;height:34px;min-width:2px;border-radius:4px;border:2px solid var(--c);background:var(--card)}\n.track i::before{content:"";position:absolute;inset:0;background:var(--c);opacity:.28}\n.track b{top:5px;height:34px;width:3px;margin-left:-1.5px;background:var(--label)}\n.track em{top:18px;width:8px;height:8px;margin-left:-4px;border-radius:50%;border:2px solid var(--c);background:var(--card)}\n.axis{position:relative;height:18px;margin-top:3px}\n.axis span{position:absolute;transform:translateX(-50%);white-space:nowrap}\n.three>div{min-width:0}\n.three .unit{font-size:13px;font-weight:400;align-self:flex-end;margin-bottom:3px;min-width:0;overflow:hidden;text-overflow:ellipsis}\n.wrote{color:var(--green);display:flex}\n.set-row .val.danger{color:var(--red)}\n.times{display:flex;align-items:center;gap:8px}\n.times input{flex:1 1 0;min-width:0;max-width:112px;height:38px;-webkit-appearance:none;appearance:none;background:var(--fill);border:0;border-radius:9px;outline:none;font:inherit;font-variant-numeric:tabular-nums;color:var(--label);text-align:center;padding:0 6px;margin:0;display:flex;align-items:center;justify-content:center}\n.times input::-webkit-date-and-time-value{text-align:center;margin:0}\n.times input::-webkit-calendar-picker-indicator{display:none}\n.times input:focus{box-shadow:0 0 0 2px var(--blue)}\n.times span{color:var(--sec)}\n.times .total{margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}\n.times button{color:var(--blue);font-weight:600;height:38px;padding:0 4px 0 10px}\n#types button{font-size:13px;padding:6px 0}\n';

var NAME = "Groutine";
var FOLDER = "Groutine";
var VERSION = "1.2.0";
var BUILD = "16 · e5f9bfc";

function buildHTML(d, launch) {
  const boot = JSON.stringify({ data: d, launch, name: NAME, ver: VERSION, build: BUILD }).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<style>${styles_default}</style></head>
<body><main id="view"></main>
<nav class="tabbar" id="tabbar"></nav>
<script>window.__boot = ${boot};<\/script>
<script id="app">
${'(()=>{var ct=window.__boot,kn=ct.name,Qt=ct.ver,Wt=ct.build,ut=ct.launch,p=ct.data;p.version=p.version||1;p.habits=p.habits||[];p.questions=p.questions||[];p.vacations=p.vacations||[];p.settings=p.settings||{};for(let t of p.habits)t.days=t.days||{};for(let t of p.questions)t.answers=t.answers||{};var jt=()=>p.habits.sort((t,e)=>+(t.kind==="break")-+(e.kind==="break"));jt();var _=null,mt=[];window.__wait=function(){if(mt.length){completion(mt.shift());return}let t=completion;_=t,setTimeout(()=>{_===t&&(_=null,t(""))},2e3)};document.addEventListener("visibilitychange",()=>{if(!document.hidden&&_){let t=_;_=null,t("")}});function Xt(t,e=!1){let n=JSON.stringify(t);if(_){let o=_;_=null,o(n);return}if(e){let o=mt.findIndex(s=>s.startsWith(\'{"type":"save"\'));if(o>=0){mt[o]=n;return}}mt.push(n)}var E=()=>Xt({type:"save",data:p},!0),Ht={},qe=0;function Ot(t,e){return new Promise((n,o)=>{let s=++qe;Ht[s]={resolve:n,reject:o},Xt({type:t,id:s,op:e})})}window.__reply=t=>{let e=Ht[t.id];e&&(delete Ht[t.id],t.ok?e.resolve(t.result):e.reject(t.error))};var kt=t=>String(t).padStart(2,"0");function D(t){let[e,n,o]=t.split("-").map(Number);return Math.round(Date.UTC(e,n-1,o)/864e5)}var M=t=>new Date(t*864e5).toISOString().slice(0,10);function xt(t){let e=new Date(t);return Math.round(Date.UTC(e.getFullYear(),e.getMonth(),e.getDate())/864e5)}var It=t=>((t+4)%7+7)%7;function ot(t,e,n=0){if(e==="day")return[t,t];if(e==="week"){let i=t-(It(t)-n+7)%7;return[i,i+6]}let o=new Date(t*864e5),s=o.getUTCFullYear(),a=o.getUTCMonth();return[Math.round(Date.UTC(s,a,1)/864e5),Math.round(Date.UTC(s,a+1,0)/864e5)]}var Gt=t=>Math.round(t*100)/100;function ze(t,e,n){let o=0;if(n-e>60)for(let s in t.days){let a=D(s);a>=e&&a<=n&&(o+=t.days[s])}else for(let s=e;s<=n;s++)o+=t.days[M(s)]||0;return Gt(o)}function Mt(t,e){let n=t.quotas[0];for(let o of t.quotas)D(o.from)<=e&&(n=o);return n}function Bt(t,e,n,o){if(!e.each)return ze(t,n,o);let s=0;for(let a=n;a<=o;a++)(t.days[M(a)]||0)>=e.each&&s++;return s}var R=t=>t.quotas[t.quotas.length-1],at=t=>t.tap??(t.count==="times"?1:0),St=(t,e,n,o)=>t.vacations.some(s=>s.habits.includes(e.id)&&D(s.from)<=o&&D(s.to)>=n),Zt=(t,e,n)=>t.kind==="build"?e>=n:e<=n;function Yt(t,e,n){let o=R(e),[s,a]=ot(n,o.per,t.settings.weekStart||0),i=Bt(e,o,s,a),r=e.days[M(n)]||0,d=o.each&&r<o.each?r/o.each:0;return{total:i,amount:o.amount,per:o.per,start:s,end:a,each:o.each,now:r,vacation:St(t,e,s,a),filled:e.kind==="build"&&i>=o.amount,over:e.kind==="break"&&i>o.amount,frac:o.amount>0?Math.min(1,(i+d)/o.amount):i>0?1:0}}function st(t,e,n){let o=R(e).per,s=t.settings.weekStart||0,a=e.quotas.length-1;for(;a>0&&e.quotas[a-1].per===o;)a--;let i=D(e.quotas[a].from);if(a===0)for(let m in e.days)i=Math.min(i,D(m));let r=0,d=0,l=0,f=0;for(let[m,w]=ot(i,o,s);m<=n;[m,w]=ot(w+1,o,s)){let c=w>=n,b=Mt(e,w);if(Zt(e,Bt(e,b,m,w),b.amount)){if(c&&e.kind==="break")continue;r++,l++,f++,d=Math.max(d,r)}else{if(c&&e.kind==="build"||St(t,e,m,w)||e.kind==="build"&&m<i)continue;r=0,f++}}return{now:r,best:d,good:l,of:f,per:o}}function te(t,e,n,o){let s=Mt(t,n),a=D(t.quotas[0].from);for(let i in t.days)a=Math.min(a,D(i));return s.per!=="week"||n<a||e>o||t.kind==="break"&&n>=o?!1:Zt(t,Bt(t,s,e,n),s.amount)}function U(t){let e=Math.floor(t/60),n=Math.round(t%60);return e?n?`${e}h ${n}m`:`${e}h`:`${n}m`}var Ut=t=>{let[e,n]=String(Gt(t)).split(".");return e.replace(/\\B(?=(\\d{3})+(?!\\d))/g,",")+(n?"."+n:"")},X=(t,e)=>t.count==="time"?U(e):Ut(e),Q=(t,e)=>t.count==="time"?U(e):`${Ut(e)} ${t.count==="custom"?t.unit:e===1?"time":"times"}`,ee=(t,e)=>e.each?`${Q(t,e.each)} a day, ${G(e.amount,"day")} a ${e.per}`:`${Q(t,e.amount)} a ${e.per}`;function Pt(t,e){let n=e.per==="day"?"today":`this ${e.per}`,o=t.count==="custom"?` ${t.unit}`:"";return e.each?`${e.total} of ${G(e.amount,"day")} · ${X(t,e.now)} of ${X(t,e.each)}${o} today`:e.amount===0?`${e.total?X(t,e.total)+o:"None"} ${n}`:`${X(t,e.total)} of ${X(t,e.amount)}${o} ${n}`}var Y=t=>Array.isArray(t)?t:t==null?[]:[t];function ft(t){let e=(Math.round(t)%1440+1440)%1440,n=Math.floor(e/60);return[`${n%12||12}:${kt(e%60)}`,n<12?"AM":"PM"]}var pt=t=>ft(t).join(" "),Tt=t=>{let[e,n]=ft(t);return e.replace(":00","")+n[0].toLowerCase()},W=t=>t.from===void 0||t.to===void 0?null:(t.to-t.from+1440)%1440,Ve=t=>{let e=W(t);return e!==null?`${pt(t.from)} – ${pt(t.to)} · ${U(e)}`:t.from!==void 0?`From ${pt(t.from)}`:`Until ${pt(t.to)}`};function Ke(t){let e=[...t].sort((s,a)=>s-a),n=0,o=-1;return e.forEach((s,a)=>{let i=a?s-e[a-1]:s+1440-e[e.length-1];i>o&&(o=i,n=s)}),t.map(s=>s<n?s+1440:s)}var it=(t,e)=>t.type==="yesno"?e?"Yes":"No":t.type==="choice"?t.options.filter(n=>Y(e).includes(n.id)).map(n=>n.name).join(", "):t.type==="time"?t.span?Ve(e):pt(e):t.type==="number"&&t.unit?`${e} ${t.unit}`:String(e);function ne(t){let e=[...t].sort((r,d)=>r-d),n=r=>{let d=(e.length-1)*r,l=Math.floor(d);return e[l]+((e[l+1]??e[l])-e[l])*(d-l)},o=n(.25),s=n(.75),a=1.5*(s-o),i=e.filter(r=>r>=o-a&&r<=s+a);return{q1:o,median:n(.5),q3:s,from:i[0],to:i[i.length-1],out:e.filter(r=>r<i[0]||r>i[i.length-1])}}function oe(t,e){t===e&&(t-=30,e+=30);let n=[15,30,60,120,180,240,360].find(a=>a>=(e-t)/4)||480,o=Math.floor(t/n),s=Math.ceil(e/n);return Array.from({length:s-o+1},(a,i)=>(o+i)*n)}function ae(t,e){t===e&&(t=Math.max(0,t-1),e+=1);let n=(e-t)/4,o=10**Math.floor(Math.log10(n)),s=[1,2,5,10].map(r=>r*o).find(r=>r>=n*.999),a=Math.floor(t/s+1e-9),i=Math.ceil(e/s-1e-9);return Array.from({length:i-a+1},(r,d)=>Math.round((a+d)*s*1e6)/1e6)}function se(t,e,n){let o=Object.keys(t.answers).filter(r=>D(r)>=e&&D(r)<=n).map(r=>t.answers[r]),s=o.length,a={n:s};if(!s||t.type==="text")return a;if(t.type==="time"){let r=t.span?o.map(W).filter(d=>d!==null):Ke(o.map(Number));return r.length?{n:r.length,avg:Math.round(r.reduce((d,l)=>d+l,0)/r.length),low:Math.min(...r),high:Math.max(...r),nums:r}:a}if(t.type==="range"||t.type==="number"){let r=o.map(Number);return{n:s,avg:Math.round(r.reduce((d,l)=>d+l,0)/s*10)/10,low:Math.min(...r),high:Math.max(...r),nums:r}}let i=o.filter(r=>r===!0).length;return a.counts=t.type==="yesno"?[{key:"true",name:"Yes",days:i},{key:"false",name:"No",days:s-i}]:t.options.map(r=>({key:r.id,name:r.name,gone:r.gone,days:o.filter(d=>Y(d).includes(r.id)).length})).filter(r=>r.days||!r.gone).map(({key:r,name:d,days:l})=>({key:r,name:d,days:l})),a}var G=(t,e)=>`${Ut(t)} ${e}${t===1?"":"s"}`,K=["green","blue","orange","purple","teal","pink","indigo","yellow","mint","red","brown","gray"];var Z=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),v=t=>String(t).replace(/[&<>"\']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"})[e]),P=t=>t.target,$=(t,e=document)=>e.querySelector(t),S=()=>xt(Date.now()),tt=(t,e)=>new Date(t*864e5).toLocaleDateString("en-US",{...e,timeZone:"UTC"}),rt=t=>{let e=S();return t===e?"Today":t===e-1?"Yesterday":tt(t,{weekday:"short",month:"short",day:"numeric"})};function et(t){return t=String(t||"").trim().replace(",","."),/^\\d*\\.?\\d+$|^\\d+\\.$/.test(t)?Math.round(parseFloat(t)*100)/100:null}var J=(t,e,n)=>`<svg viewBox="0 0 ${t} ${t}" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round">${n}</svg>`,x={grip:\'<svg viewBox="0 0 22 22" width="22" height="22"><path d="M4 7h14M4 11h14M4 15h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>\',habits:J(28,1.9,\'<path d="M4.5 8l2 2 3.6-4M4.5 19l2 2 3.6-4M14 8.5h9.5M14 19.5h9.5"/>\'),journal:J(28,1.9,\'<path d="M8 4h13a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 9.500h4M4 14h4M4 18.500h4M12.500 10h6.500M12.500 14.500h6.500"/>\'),lines:J(16,1.8,\'<path d="M3 4.500h10M3 8h10M3 11.500h6"/>\'),calendar:J(28,1.9,\'<rect x="4" y="5.5" width="20" height="18" rx="3"/><path d="M4 11h20M9.5 3.2v4M18.5 3.2v4M9.5 15.3h.01M14 15.3h.01M18.5 15.3h.01M9.5 19.3h.01M14 19.3h.01"/>\'),flame:\'<svg viewBox="0 0 24 24"><path d="M13.2 1.6C13.600 5 15.400 6.800 17 8.700c1.600 1.900 2.800 3.900 2.800 6.300 0 4.300-3.500 7.400-7.800 7.400S4.200 19.300 4.200 15c0-2.700 1.200-4.800 2.700-6.500.3 1.500 1 2.500 2.100 3C8.700 7.500 10 3.800 13.200 1.600z" fill="currentColor"/><path class="core" d="M12.300 12.200c.3 1.500 1.200 2.200 2 3.200.6.8 1 1.500 1 2.400 0 1.900-1.500 3.100-3.300 3.100s-3.300-1.200-3.300-3.100c0-2.300 2-3.400 3.600-5.600z"/></svg>\',palm:J(24,1.8,\'<path d="M12.500 9.500c-.3 4-1 7.500-2.500 11M12.500 9.500C10.500 6 7 5.500 4.500 8c3 0 5 .3 8 1.500zM12.500 9.500c-3.500-.5-6 1-6.500 4.500 2-2 4-3.500 6.500-4.500zM12.500 9.500c1-3.500 4-5 7-3.300-3 .5-5 1.500-7 3.300zM12.500 9.500c3.500-.5 6.500 1.300 6.500 5-1.700-2.500-3.800-4-6.500-5zM5 20.500h12"/>\'),play:\'<svg viewBox="0 0 24 24"><path d="M7 4.800v14.400c0 .8.9 1.300 1.600.9l11.400-7.200c.6-.4.6-1.400 0-1.800L8.600 3.900C7.900 3.500 7 4 7 4.800z" fill="currentColor"/></svg>\',plus:J(24,2.2,\'<path d="M12 5v14M5 12h14"/>\'),minus:J(24,2.2,\'<path d="M5 12h14"/>\'),back:J(24,2.4,\'<path d="M15 5l-7 7 7 7"/>\'),next:J(24,2.4,\'<path d="M9 5l7 7-7 7"/>\'),gear:\'<svg viewBox="0 0 24 24"><path d="M12 1.8L12.4 1.81L12.8 1.83L13.2 1.87L13.53 2.36L13.7 3.43L13.82 4.43L14.04 4.78L14.32 4.87L14.6 4.96L14.87 5.07L15.14 5.19L15.4 5.32L15.66 5.46L16.07 5.36L16.85 4.73L17.74 4.1L18.31 3.99L18.62 4.24L18.92 4.51L19.21 4.79L19.49 5.08L19.76 5.38L20.01 5.69L19.9 6.26L19.27 7.15L18.64 7.93L18.54 8.34L18.68 8.6L18.81 8.86L18.93 9.13L19.04 9.4L19.13 9.68L19.22 9.96L19.57 10.18L20.57 10.3L21.64 10.47L22.13 10.8L22.17 11.2L22.19 11.6L22.2 12L22.19 12.4L22.17 12.8L22.13 13.2L21.64 13.53L20.57 13.7L19.57 13.82L19.22 14.04L19.13 14.32L19.04 14.6L18.93 14.87L18.81 15.14L18.68 15.4L18.54 15.66L18.64 16.07L19.27 16.85L19.9 17.74L20.01 18.31L19.76 18.62L19.49 18.92L19.21 19.21L18.92 19.49L18.62 19.76L18.31 20.01L17.74 19.9L16.85 19.27L16.07 18.64L15.66 18.54L15.4 18.68L15.14 18.81L14.87 18.93L14.6 19.04L14.32 19.13L14.04 19.22L13.82 19.57L13.7 20.57L13.53 21.64L13.2 22.13L12.8 22.17L12.4 22.19L12 22.2L11.6 22.19L11.2 22.17L10.8 22.13L10.47 21.64L10.3 20.57L10.18 19.57L9.96 19.22L9.68 19.13L9.4 19.04L9.13 18.93L8.86 18.81L8.6 18.68L8.34 18.54L7.93 18.64L7.15 19.27L6.26 19.9L5.69 20.01L5.38 19.76L5.08 19.49L4.79 19.21L4.51 18.92L4.24 18.62L3.99 18.31L4.1 17.74L4.73 16.85L5.36 16.07L5.46 15.66L5.32 15.4L5.19 15.14L5.07 14.87L4.96 14.6L4.87 14.32L4.78 14.04L4.43 13.82L3.43 13.7L2.36 13.53L1.87 13.2L1.83 12.8L1.81 12.4L1.8 12L1.81 11.6L1.83 11.2L1.87 10.8L2.36 10.47L3.43 10.3L4.43 10.18L4.78 9.96L4.87 9.68L4.96 9.4L5.07 9.13L5.19 8.86L5.32 8.6L5.46 8.34L5.36 7.93L4.73 7.15L4.1 6.26L3.99 5.69L4.24 5.38L4.51 5.08L4.79 4.79L5.08 4.51L5.38 4.24L5.69 3.99L6.26 4.1L7.15 4.73L7.93 5.36L8.34 5.46L8.6 5.32L8.86 5.19L9.13 5.07L9.4 4.96L9.68 4.87L9.96 4.78L10.18 4.43L10.3 3.43L10.47 2.36L10.8 1.87L11.2 1.83L11.6 1.81Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>\',tick:\'<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>\',disc:\'<svg viewBox="0 0 8 14" width="8" height="14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>\'};function re(t){let[e,n]=ot(y.month??S(),"month");y.month=t<0?e-1:n+1,T()}var _e=[["habits","Habits"],["journal","Journal"]];function le(){let t=y.side==="journal",e=t?p.questions:p.habits,n=nt("History")+`\n      <div class="seg sides">${_e.map(([m,w])=>`<button data-act="side" data-id="${m}" class="${y.side===m?"on":""}">${w}</button>`).join("")}</div>`;if(!e.length)return n+`<div class="empty">${x.calendar}<b>No ${t?"questions":"habits"} yet</b></div>`;let o=S(),[s,a]=ot(y.month??o,"month"),i=p.settings.weekStart||0,r=t?void 0:q(y.only),d=t?F(y.only):void 0;!r&&!d&&(y.only=null);let l=(It(s)-i+7)%7,f="";for(let m=s;m<=a;m++)f+=Ze(m,s,l,o,r,d);if(r)for(let m=s-l,w=1;m<=a;m+=7,w++)te(r,m,m+6,o)&&(f+=`<span class="wk" role="img" aria-label="Week met" style="grid-area:${w}/8">${x.tick}</span>`);return n+`\n      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Previous month">${x.back}</button>\n        <b>${tt(s,{month:"long",year:"numeric"})}</b>\n        <button class="icon" data-act="month" data-id="1" aria-label="Next month"${a>=o?" disabled":""}>${x.next}</button></div>\n      <div class="group cal">\n        <div class="cal-grid heads">${[0,1,2,3,4,5,6].map(m=>`<span>${"SMTWTFS"[(m+i)%7]}</span>`).join("")}</div>\n        <div class="cal-grid" id="cal">${f}</div>\n      </div>\n      <div class="chips">${e.map(m=>Xe(m,"kind"in m&&m.kind==="break")).join("")}</div>\n      ${r?tn(r):d?We(d,s,a):""}`}var Re=5;function ie(t,e=o=>(Math.round(o*100)/100).toLocaleString("en-US"),n=ae){let o=ne(t),s=n(Math.min(...t),Math.max(...t)),a=s[0],i=s[s.length-1]-a,r=f=>`${((f-a)/i*100).toFixed(2)}%`,d=(f,m)=>`left:${r(f)};width:${((m-f)/i*100).toFixed(2)}%`;return`<div class="box" role="img" aria-label="${`Median ${e(o.median)}, middle half ${e(o.q1)} to ${e(o.q3)}, whiskers ${e(o.from)} to ${e(o.to)}${o.out.length?`, outliers ${o.out.map(e).join(", ")}`:""}`}">\n          <div class="track">${s.map(f=>`<u style="left:${r(f)}"></u>`).join("")}<s style="${d(o.from,o.to)}"></s><i style="${d(o.q1,o.q3)}"></i><b style="left:${r(o.median)}"></b>${[...new Set(o.out)].map(f=>`<em style="left:${r(f)}"></em>`).join("")}</div>\n          <div class="axis">${s.map(f=>`<span style="left:${r(f)}">${e(f)}</span>`).join("")}</div>\n        </div>`}var Je=["blue","orange","purple","green","indigo","pink","teal"],Ft=(t,e)=>t.type==="yesno"?e==="true"?I(t):t.color==="gray"?"var(--ter)":"var(--c-gray)":`var(--c-${Je[t.options.findIndex(n=>n.id===e)]||"gray"})`;function Qe(t,e,n){let o=0,s=i=>`${(50+48*Math.sin(i*2*Math.PI)).toFixed(2)} ${(50-48*Math.cos(i*2*Math.PI)).toFixed(2)}`;return`<div class="pie"><svg viewBox="0 0 100 100" aria-hidden="true">${e.filter(i=>i.days).map(i=>{let r=o,d=i.days/n,l=`style="fill:${Ft(t,i.key)}"`;return o+=d,d===1?`<circle cx="50" cy="50" r="48" ${l}/>`:`<path d="M50 50L${s(r)}A48 48 0 ${d>.5?1:0} 1 ${s(o)}Z" ${l}/>`}).join("")}</svg><div class="key">${e.map(i=>`<div${i.days?"":\' class="zero"\'}><span class="dot" style="background:${Ft(t,i.key)}"></span><span>${v(i.name)}</span><b>${i.days}</b></div>`).join("")}</div></div>`}function We(t,e,n){let o=se(t,e,n);if(o.avg===void 0&&!o.counts)return"";let s=l=>l?`<small class="unit">${v(l)}</small>`:"",a=l=>t.type!=="time"?l+s(t.unit):t.span?U(l):ft(l)[0]+s(ft(l)[1]),[i,r]=t.type!=="time"?["lowest","highest"]:t.span?["shortest","longest"]:["earliest","latest"],d=(l,f)=>`<div><b>${l}</b><span>${f}</span></div>`;return`<section class="hero stats" id="stats" style="--c:${I(t)}">\n        <div class="hero-label">${tt(e,{month:"long"})}</div>\n        ${o.counts&&!t.many?Qe(t,o.counts,o.n):o.counts?o.counts.map(l=>`<div class="tally"><span>${v(l.name)}</span><div class="meter"><i style="width:${(l.days/o.n*100).toFixed(1)}%"></i></div><b>${l.days}</b></div>`).join(""):`<div class="three">${d(a(o.avg),"average")}${d(a(o.low),i)}${d(a(o.high),r)}</div>${t.type!=="range"&&o.n>=Re?t.type==="time"?ie(o.nums,t.span?U:Tt,oe):ie(o.nums):""}`}\n      </section>`}var Xe=(t,e=!1)=>`<button class="hchip${y.only===t.id?" on":y.only?" off":""}" data-act="pick" data-id="${t.id}" aria-pressed="${y.only===t.id}">\n        <span class="dot${e?" ring":""}" style="--c:${I(t)}"></span><span>${v(t.name)}</span></button>`,Ge=(t,e)=>t.type==="text"?[x.lines,.28]:t.type==="time"?[t.span?W(e)!==null?U(W(e)).replace(" ","<br>"):Tt(e.from??e.to):Tt(e),.28]:t.type==="range"?[String(e),.12+.5*Math.max(0,Math.min(1,(e-t.min)/(t.max-t.min)))]:t.many?[`${v(it(t,Y(e)[0]))}${Y(e).length>1?`<br>+${Y(e).length-1}`:""}`,.28]:[v(t.type==="number"?String(e):it(t,e)),.28];function Ze(t,e,n,o,s,a){let i=M(t),r=t-e+1,d=y.side==="journal",l=d?[]:p.habits.filter(L=>L.days[i]&&(!s||L===s)),f=d?p.questions.filter(L=>L.answers[i]!==void 0&&(!a||L===a)):[],m=a?a.answers[i]:void 0,w=!d&&t<=o&&(s?St(p,s,t,t):p.vacations.some(L=>D(L.from)<=t&&D(L.to)>=t)),c=[tt(t,{month:"long",day:"numeric"}),...l.map(L=>`${L.name}: ${Q(L,L.days[i])}`),...f.map(L=>`${L.name}: ${it(L,L.answers[i])}`),...w?["Vacation"]:[]].join(", "),b=n+r-1,g="",N=`grid-area:${Math.floor(b/7)+1}/${b%7+1}`;if(a){if(m!==void 0){let[L,B]=Ge(a,m);N+=`;--c:${a.type==="yesno"||a.type==="choice"&&!a.many?Ft(a,String(m)):I(a)};--o:${B.toFixed(2)}`,g=`<small>${L}</small>`}}else s?l.length&&(N+=`;--c:${I(s)}${s.days[i]<(Mt(s,t).each||0)?";--o:.1":""}`,g=`<small>${X(s,s.days[i]).replace(" ","<br>")}</small>`):d?g=f.length?`<span class="wrote">${x.tick}</span>`:"":g=`<span class="dots">${l.slice(0,6).map(L=>`<i class="${L.kind==="break"?"ring":""}" style="--c:${I(L)}"></i>`).join("")}</span>`;return`<button class="cell${t===o?" today":""}${w?" away":""}${m!==void 0||s&&l.length?" did":""}" data-act="day" data-id="${t}"${t>o?" disabled":""} aria-label="${v(c)}" style="${N}"><span class="d">${r}</span>${g}</button>`}function tn(t){let e=st(p,t,S()),n=R(t),o=(s,a)=>`<div><b>${s}</b><span>${a}</span></div>`;return`<section class="hero stats" id="stats">\n        <div class="hero-label">${t.kind==="build"?"At least":"At most"} ${v(ee(t,n))}</div>\n        <div class="three">${o(`<i class="fl${e.now?" lit":""}">${x.flame}</i>${e.now}`,`${G(e.now,e.per).split(" ")[1]} now`)}${o(e.best,"best")}${o(`${e.good}<small> of ${e.of}</small>`,t.kind==="build"?"filled":"kept")}</div>\n      </section>`}function de(t){let e=(y.day??S())+t;y.day=e>=S()?null:e,T()}function ce(){if(!p.questions.length)return nt("Journal")+`<div class="empty">${x.journal}<b>No questions yet</b><button class="pill" data-act="ask">New Question</button></div>`;let t=y.day??S();return nt("Journal")+`\n      <div class="month"><button class="icon" data-act="step" data-id="-1" aria-label="Previous day">${x.back}</button>\n        <b>${rt(t)}</b>\n        <button class="icon" data-act="step" data-id="1" aria-label="Next day"${t>=S()?" disabled":""}>${x.next}</button></div>\n      <div class="list questions">${p.questions.map(e=>en(e,t)).join("")}</div>\n      <button class="add-btn" data-act="ask">New Question</button>`}function en(t,e){return`\n      <div class="question jig" role="group" aria-label="${v(t.name)}" data-act="question" data-id="${t.id}">\n        <button class="del" data-act="delq" data-id="${t.id}" aria-label="Delete ${v(t.name)}"><span></span></button>\n        <div class="q"><span>${v(t.name)}</span><span class="grip">${x.grip}</span></div>\n        ${nn(t,e)}\n      </div>`}function nn(t,e){let n=t.answers[M(e)],o=`data-q="${t.id}" data-day="${e}" aria-label="${v(t.name)}"`;if(t.type==="text")return`<textarea class="ans" rows="1" ${o}>${v(n??"")}</textarea>`;if(t.type==="number")return`<label class="ans num"><input inputmode="decimal" maxlength="9" autocomplete="off" enterkeyhint="done" ${o} value="${n??""}">${t.unit?`<span>${v(t.unit)}</span>`:""}</label>`;if(t.type==="time"){let a=t.span?n||{}:{from:n},i=t.span?W(a):null,r=(l,f)=>`<input type="time" ${o.replace(/aria-label="[^"]*"/,"")} data-part="${l}" aria-label="${v(t.name)}${f}" value="${a[l]===void 0?"":`${kt(Math.floor(a[l]/60))}:${kt(a[l]%60)}`}">`,d=a.from===void 0||t.span&&a.to===void 0;return`<div class="ans times">${r("from",t.span?", start":"")}${t.span?`<span>–</span>${r("to",", end")}`:""}\n      <b class="total">${i===null?"":U(i)}</b>${d&&e===S()?`<button data-act="now" data-id="${t.id}">Now</button>`:""}</div>`}let s=Y(n).map(String);return`<div class="ans opts ${t.type}">${on(t,n).map(([a,i])=>`<button data-act="answer" data-id="${t.id}:${e}:${a}" class="${s.includes(a)?"on":""}" aria-pressed="${s.includes(a)}">${v(i)}</button>`).join("")}</div>`}function on(t,e){if(t.type==="yesno")return[["true","Yes"],["false","No"]];if(t.type==="choice")return t.options.filter(o=>!o.gone||Y(e).includes(o.id)).map(o=>[o.id,o.name]);let n=[];for(let o=t.min;o<=t.max;o++)n.push([String(o),String(o)]);return n}function ue(t){let[e,n,o]=t.split(":"),s=F(e);if(!s)return;if(s.many){let i=Y(s.answers[M(Number(n))]),r=s.options.map(d=>d.id).filter(d=>i.includes(d)!==(d===o));Et(s,Number(n),r.length?r:null);return}let a=s.type==="yesno"?o==="true":s.type==="range"?Number(o):o;Et(s,Number(n),s.answers[M(Number(n))]===a?null:a)}function me(t){let e=F(t);if(!e)return;let n=new Date,o=n.getHours()*60+n.getMinutes(),s=e.answers[M(S())];Et(e,S(),e.span?pe(s,s&&s.from!==void 0?"to":"from",o):o)}function pe(t,e,n){let o={...t,[e]:n};return n===void 0&&delete o[e],o.from===void 0&&o.to===void 0?null:o}function zt(){for(let t of z.querySelectorAll("textarea"))t.style.height="auto",t.style.height=`${t.scrollHeight}px`}function fe(){let t=null,e=0,n=a=>{let i=P(a),r=i.dataset&&F(i.dataset.q);return r?{el:i,q:r,day:Number(i.dataset.day)}:null},o=(a,i)=>a.answers[M(i)]??null,s=({el:a,q:i,day:r})=>{let d=/^(\\d\\d):(\\d\\d)/.exec(a.value),l=d?Number(d[1])*60+Number(d[2]):void 0,f=i.answers[M(r)];if((i.span?(f||{})[a.dataset.part]:f)===l)return;qt(i,r,i.span?pe(f,a.dataset.part,l):l??null);let m=i.answers[M(r)],w=i.span&&m?W(m):null,c=a.closest(".times"),b=i.span?w!==null:!!d;$(".total",c).textContent=w===null?"":U(w),b&&$("button",c)&&$("button",c).remove()};z.addEventListener("focusin",a=>{let i=n(a);i&&(t=o(i.q,i.day))}),z.addEventListener("input",a=>{let i=n(a);if(!i)return;if(i.q.type==="time"){s(i),clearTimeout(e),e=window.setTimeout(E,400);return}let r=i.el.value.trim(),d=i.q.type==="number"?et(r):r;d===null&&r||(qt(i.q,i.day,d===""?null:d),i.q.type==="text"&&zt(),clearTimeout(e),e=window.setTimeout(E,400))}),z.addEventListener("change",a=>{let i=n(a);!i||i.q.type==="time"||(clearTimeout(e),i.q.type==="number"&&(i.el.value=o(i.q,i.day)??""),Nt(i.q,i.day,t),t=o(i.q,i.day),E())}),z.addEventListener("focusout",a=>{let i=n(a);!i||i.q.type!=="time"||(clearTimeout(e),s(i),Nt(i.q,i.day,t),t=o(i.q,i.day),E())}),z.addEventListener("keydown",a=>{a.key==="Enter"&&P(a).tagName==="INPUT"&&P(a).blur()})}var y={tab:"habits",side:"habits",month:null,day:null,only:null,edit:!1},z=$("#view");function V(t){y.edit=t,document.body.classList.toggle("edit",t)}var nt=t=>`<div class="title-row"><h1 class="large">${t}</h1><span class="title-acts"><button class="link bold" data-act="edit" id="editBtn">Done</button><button class="icon" data-act="settings" aria-label="Settings">${x.gear}</button></span></div>`,I=t=>`var(--c-${v(t.color)})`,At=new Set,be=0;function T(){be=S(),At.forEach(t=>t()),z.innerHTML=y.tab==="history"?le():y.tab==="journal"?ce():an(),y.tab==="journal"&&zt(),$("#tabbar").innerHTML=`<button data-act="tab" data-id="habits" class="${y.tab==="habits"?"on":""}">${x.habits}<span>Habits</span></button><button data-act="tab" data-id="history" class="${y.tab==="history"?"on":""}">${x.calendar}<span>History</span></button><button data-act="tab" data-id="journal" class="${y.tab==="journal"?"on":""}">${x.journal}<span>Journal</span></button>`}function he(){setInterval(()=>{S()!==be&&!document.body.classList.contains("dragging")&&T(),document.querySelectorAll("[data-clock]").forEach(t=>{t.textContent=ve(Number(t.dataset.clock))})},1e3)}function ve(t){let e=Math.max(0,Math.floor((Date.now()-t)/1e3)),n=Math.floor(e/3600),o=Math.floor(e/60)%60,s=a=>String(a).padStart(2,"0");return(n?`${n}:${s(o)}`:String(o))+":"+s(e%60)}var bt=t=>`${t.name} · ${Pt(t,Yt(p,t,S()))}`;function an(){if(!p.habits.length)return nt("Habits")+`<div class="empty">${x.habits}<b>No habits yet</b><button class="pill" data-act="add" data-id="build">New Habit</button></div>`;let t=(e,n)=>{let o=ht(e);return o.length?`<div class="form-title">${n}</div><div class="list">${o.map(sn).join("")}</div>`:""};return nt("Habits")+t("build","Build")+t("break","Break")+\'<button class="add-btn" data-act="add" data-id="build">New Habit</button>\'}function sn(t){let e=Yt(p,t,S()),n=st(p,t,S()),o=t.kind==="break"&&e.over?"var(--red)":I(t),s=e.filled?`<span class="ok">${x.tick}</span>`:"";return`\n      <div class="row habit jig${e.over?" over":""}" role="button" data-act="habit" data-id="${t.id}">\n        <button class="del" data-act="del" data-id="${t.id}" aria-label="Delete ${v(t.name)}"><span></span></button>\n        <div class="main">\n          <div class="name"><span class="dot" style="background:${I(t)}"></span>${v(t.name)}</div>\n          <div class="meter"><i style="width:${(e.frac*100).toFixed(1)}%;background:${o}"></i></div>\n          <div class="meta">${s}${t.timer?`<span class="running" data-clock="${t.timer}">${ve(t.timer)}</span> · `:""}${v(Pt(t,e))}${e.vacation?`<span class="palm" role="img" aria-label="Vacation">${x.palm}</span>`:""}</div>\n        </div>\n        <div class="streak${n.now?" lit":""}" aria-label="Streak: ${G(n.now,n.per)}, best ${n.best}">\n          <div>${x.flame}<b>${n.now}</b></div><small>${n.best>n.now?`best ${n.best}`:G(n.now,n.per).split(" ")[1]}</small></div>\n        <div class="grip">${x.grip}</div>\n      </div>`}var q=t=>p.habits.find(e=>e.id===t),F=t=>p.questions.find(e=>e.id===t),ht=t=>p.habits.filter(e=>e.kind===t),Ct=[],vt=[];function yt(t,e,n){let o=F(t);if(o&&o.many&&typeof n=="string"&&(n=[n]),o){n===null||n===""?delete o.answers[M(e)]:o.answers[M(e)]=n;return}let s=q(t);s&&(n>0?s.days[M(e)]=n:delete s.days[M(e)])}function Vt(t,e,n){n=Math.max(0,Math.round(n*100)/100);let o=t.days[M(e)]||0;n!==o&&(vt.push({id:t.id,day:e,was:o,now:n}),Ct.length=0,yt(t.id,e,n),E(),T())}var lt=(t,e,n)=>Vt(t,e,(t.days[M(e)]||0)+n);function Et(t,e,n){let o=t.answers[M(e)]??null;yt(t.id,e,n),Nt(t,e,o),E(),T()}var qt=(t,e,n)=>yt(t.id,e,n);function Nt(t,e,n){let o=t.answers[M(e)]??null;JSON.stringify(o)!==JSON.stringify(n)&&(vt.push({id:t.id,day:e,was:n,now:o}),Ct.length=0)}var ye=t=>{vt.push(t)};function dt(){let t=vt.pop();return t?(Ct.push(t),yt(t.id,t.day,t.was),E(),T(),!0):!1}function $e(){let t=Ct.pop();return t?(vt.push(t),yt(t.id,t.day,t.now),E(),T(),!0):!1}function ge(t,e){let n=a=>a.amount===e.amount&&a.per===e.per&&a.each===e.each,o=R(t),s=S();if(!n(o)){if(D(o.from)===s&&(t.quotas.pop(),!t.quotas.length)){t.quotas.push({from:o.from,...e});return}n(R(t))||t.quotas.push({from:M(s),...e})}}var Kt=0,rn=()=>{document.querySelectorAll(".layer:not(.closing)").length||(Kt=scrollY,document.body.style.top=`-${Kt}px`,document.body.classList.add("locked"))},ln=()=>{document.querySelectorAll(".layer:not(.closing)").length||(document.body.classList.remove("locked"),document.body.style.top="",scrollTo(0,Kt))};function j(t,e=""){rn(),document.querySelectorAll(".toast").forEach(b=>b.remove());let n=document.createElement("div");n.className="layer "+e,n.innerHTML=`<div class="backdrop"></div><div class="sheet">${e?"":\'<div class="grabber"></div>\'}${t}</div>`,document.body.appendChild(n);let o=$(".sheet",n);requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.add("open")));let s=window.visualViewport,a=()=>{s&&(n.style.top=s.offsetTop+"px",n.style.height=s.height+"px",n.classList.toggle("kb",s.height<innerHeight*.8))};s&&(s.addEventListener("resize",a),s.addEventListener("scroll",a));let i=[],r=()=>{i.splice(0).forEach(b=>b()),document.activeElement instanceof HTMLElement&&document.activeElement.blur(),n.classList.remove("open"),n.classList.add("closing"),ln(),s&&(s.removeEventListener("resize",a),s.removeEventListener("scroll",a)),setTimeout(()=>n.remove(),320)},d=null,l=null,f=()=>{if(d&&!d()){l&&l();return}r()};$(".backdrop",n).addEventListener("click",f),$(".backdrop",n).addEventListener("touchmove",b=>{b.cancelable&&b.preventDefault()},{passive:!1});let m=null;o.addEventListener("touchstart",b=>{e||b.touches.length>1||(m={x:b.touches[0].clientX,y:b.touches[0].clientY,on:!1,dy:0})},{passive:!0}),o.addEventListener("touchmove",b=>{if(!m)return;let g=b.touches[0],N=g.clientX-m.x,L=g.clientY-m.y;if(!m.on){if(Math.abs(N)<8&&Math.abs(L)<8)return;if(Math.abs(N)>Math.abs(L)||L<0||o.scrollTop>0){m=null;return}m.on=!0,m.y=g.clientY,o.style.transition="none",document.activeElement instanceof HTMLElement&&o.contains(document.activeElement)&&document.activeElement.blur()}m.dy=Math.max(0,g.clientY-m.y),o.style.transform=`translateY(${m.dy}px)`,b.cancelable&&b.preventDefault()},{passive:!1});let w=()=>{if(!m)return;let b=m;m=null,b.on&&(o.style.transition="",o.style.transform="",gt(Date.now()+300),b.dy>110&&f())};return o.addEventListener("touchend",w),o.addEventListener("touchcancel",w),n.dismiss=f,{sheet:o,close:r,live:b=>{At.add(b),i.push(()=>At.delete(b))},dismiss:f,guard:(b,g)=>{d=b,l=g}}}function H(t,e){document.querySelectorAll(".toast").forEach(s=>s.remove());let n=document.createElement("div");n.className="toast",n.innerHTML="<span></span>",$("span",n).textContent=t;let o=()=>{n.classList.remove("show"),setTimeout(()=>n.remove(),300)};if(e){let s=document.createElement("button");s.textContent="Undo",s.onclick=()=>{o(),e()},n.classList.add("with-undo"),n.appendChild(s)}document.body.appendChild(n),requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.add("show"))),setTimeout(o,e?4500:1600)}function $t(t,e,n,o,s=!0){let{sheet:a,close:i}=j(`\n      <div class="as-group"><div class="as-msg"><b>${v(t)}</b>${v(e)}</div>\n      <button class="as-btn${s?" danger":""}" id="yes">${v(n)}</button></div>\n      <button class="as-btn cancel" id="no">Cancel</button>`,"as");$("#no",a).onclick=i,$("#yes",a).onclick=()=>{i(),o()}}function Lt(t,e,{set:n=!1,timer:o=!1}={}){let s=t.count==="time",a=t.count!=="custom",i=t.days[M(e)]||0,r=o?Math.round((Date.now()-t.timer)/6e4):0,d=n?i:o?r:t.last||0,l="",f=!0,m=["1","2","3","4","5","6","7","8","9",a?"":".","0","⌫"],{sheet:w,close:c}=j(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${v(t.name)}</div>\n        <button class="link bold" id="ok">${n?"Save":"Add"}</button></div>\n      <div class="amount" id="amt"></div>\n      <div class="after">${rt(e)}</div>\n      ${o?\'<button class="act discard" id="discard">Discard Timer</button>\':s&&!n?`<button class="act" id="start">${x.play}<span>Start Timer</span></button>`:""}\n      <div class="keypad">${m.map(u=>u?`<button data-k="${u}" aria-label="${u==="⌫"?"Delete":u}">${u}</button>`:"<span></span>").join("")}</div>`),b=$("#ok",w),g=()=>{let u=$("#amt",w);u.textContent=s?U(d):l.endsWith(".")?`${l} ${t.unit||""}`:Q(t,d),u.classList.toggle("long",u.textContent.length>11),u.classList.toggle("zero",!d),b.disabled=!n&&!d};g();let N=u=>{if(f&&(l=u==="⌫"?s?dn(d):String(d):"",f=!1),u==="⌫")l=l.slice(0,-1);else if(u==="."){if(a||l.includes("."))return;l=(l||"0")+"."}else{if(s?l.length>=4:l.length>=7||/\\.\\d\\d$/.test(l))return;l=l==="0"?u:l+u}d=s?Number(l.slice(0,-2)||0)*60+Number(l.slice(-2)||0):Number(l||0),g()},L=()=>{if(!b.disabled){if(c(),n){Vt(t,e,d);return}t.last=d,o&&delete t.timer,lt(t,e,d),H(bt(t),dt)}};w.addEventListener("click",u=>{let k=u.target.closest("[data-k]");k&&N(k.dataset.k)});let B=u=>{if(!w.isConnected||w.parentElement.classList.contains("closing")){document.removeEventListener("keydown",B);return}u.ctrlKey||u.metaKey||(/^\\d$/.test(u.key)||u.key==="."?N(u.key):u.key==="Backspace"?N("⌫"):u.key==="Enter"&&(u.preventDefault(),L()))};document.addEventListener("keydown",B),$("#cancel",w).onclick=c,b.onclick=L,s&&!n&&!o&&($("#start",w).onclick=()=>{t.timer=Date.now(),E(),c(),T(),H(`${t.name} timer started`)}),o&&($("#discard",w).onclick=()=>{delete t.timer,E(),c(),T(),H("Timer discarded")})}var dn=t=>t?String(Math.floor(t/60)*100+t%60):"",Le=t=>Lt(t,Math.min(xt(t.timer),S()),{timer:!0});function we(t){let e=y.side==="journal",{sheet:n,close:o,live:s}=j(`\n      <div class="sheet-head"><span></span><div class="sheet-title">${rt(t)}</div><button class="link bold" id="done">Done</button></div>\n      <div class="group" id="dayList"></div>\n      <div class="group" id="dayJournal"></div>`),a=()=>{let i=p.habits.filter(d=>!e&&(!y.only||d.id===y.only)),r=p.questions.filter(d=>e&&(!y.only||d.id===y.only));$("#dayList",n).hidden=!i.length,$("#dayJournal",n).innerHTML=r.map(d=>{let l=d.answers[M(t)];return`<button class="set-row entry" data-question="${d.id}"><span><small>${v(d.name)}</small><span class="said${l===void 0?" none":""}">${l===void 0?"None":v(it(d,l))}</span></span>${x.disc}</button>`}).join(""),$("#dayList",n).innerHTML=i.map(d=>{let l=d.days[M(t)]||0,f=`<i class="dot" style="background:${I(d)}"></i>`;return d.count==="times"?`<div class="set-row" data-habit="${d.id}"><span class="nm">${f}${v(d.name)}</span>\n            <div class="stepper"><button data-by="-1" aria-label="One less"${l?"":" disabled"}>${x.minus}</button><b>${l}</b><button data-by="1" aria-label="One more">${x.plus}</button></div></div>`:`<button class="set-row" data-habit="${d.id}"><span class="nm">${f}${v(d.name)}</span><span class="val cut">${l?v(Q(d,l)):"None"}</span>${x.disc}</button>`}).join("")};a(),s(a),$("#done",n).onclick=o,n.addEventListener("click",i=>{let r=i.target.closest("[data-question]");if(r){o(),ke(t,r.dataset.question);return}let d=i.target.closest("[data-habit]"),l=i.target.closest("[data-by]"),f=d&&q(d.dataset.habit);f&&(l?lt(f,t,Number(l.dataset.by)):f.count!=="times"&&Lt(f,t,{set:!0}))})}var cn=[["build","Build"],["break","Break"]],un=[["times","Times"],["time","Time"],["custom","Custom"]],mn=[["add","Adds"],["ask","Asks"]],pn=[["day","Day"],["week","Week"],["month","Month"]];function _t(t,e="build"){let n=!!t,o=n?R(t):null,s=new Set(p.habits.map(u=>u.color)),a={kind:n?t.kind:e,count:n?t.count:"times",per:o?o.each?"day":o.per:"week",tap:!n||at(t)?"add":"ask",color:n?t.color:K.find(u=>!s.has(u))||K[p.habits.length%K.length]},i=n&&(Object.keys(t.days).length>0||!!t.timer),r=(u,k)=>`<div class="seg" data-seg="${u}">${k.map(([A,O])=>`<button data-v="${A}">${O}</button>`).join("")}</div>`,d=(u,k)=>{let A=n&&t.count==="time",O=A&&k!==null;return`<label id="${u}rownum"><span id="${u}name"></span><input id="${u}num" inputmode="decimal" placeholder="0" maxlength="7" autocomplete="off" enterkeyhint="done" value="${k===null||A?"":k}"></label>\n        <div class="hm" id="${u}rowhm"><span>Time</span><label><input id="${u}h" inputmode="numeric" placeholder="0" maxlength="3" autocomplete="off" aria-label="Hours" value="${O?Math.floor(k/60):""}">h</label><label><input id="${u}m" inputmode="numeric" placeholder="0" maxlength="2" autocomplete="off" aria-label="Minutes" value="${O?k%60:""}">m</label></div>`},{sheet:l,close:f}=j(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${n?"Edit Habit":"New Habit"}</div>\n        <button class="link bold" id="save">${n?"Save":"Add"}</button></div>\n      ${n?"":r("kind",cn)}\n      <div class="form">\n        <label><span>Name</span><input id="fname" placeholder="Required" maxlength="40" autocomplete="off" enterkeyhint="next" value="${n?v(t.name):""}"></label>\n      </div>\n      <div class="form-title" id="qtitle"></div>\n      ${i?"":r("count",un)}\n      <div class="form">\n        <label id="rowunit"><span>Unit</span><input id="funit" placeholder="pages" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${n?v(t.unit||""):""}"></label>\n        ${d("q",o?o.each||o.amount:null)}\n      </div>\n      <div class="form-title">Every</div>\n      ${r("per",pn)}\n      <div class="form" id="daysrow"><label><span>Days a week</span><input id="qdays" inputmode="numeric" maxlength="1" autocomplete="off" enterkeyhint="done" value="${o&&o.each?o.amount:7}"></label></div>\n      <div class="form-title">A tap</div>\n      ${r("tap",mn)}\n      <div class="form" id="taprows">${d("t",n?at(t)||null:1)}</div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${K.map(u=>`<button class="swatch" data-color="${u}" style="background:var(--c-${u})" aria-label="${u}"></button>`).join("")}</div>`),m=u=>$("#"+u,l),w=u=>{let k=wt=>m(u+wt).value;if(a.count!=="time"){let wt=et(k("num"));return a.count==="times"&&wt%1?null:wt}let A=et(k("h")||"0"),O=et(k("m")||"0");return A===null||O===null||!k("h")&&!k("m")?null:Math.round(A*60+O)},c=()=>{let u=w("q");return a.kind==="build"&&!u?null:u},b=()=>a.kind==="build"&&a.per==="day",g=()=>{let u=et(m("qdays").value);return u&&u%1===0&&u<=7?u:null},N=()=>b()&&g()<7?{amount:g(),per:"week",each:c()}:{amount:c(),per:a.per},L=()=>{l.querySelectorAll("[data-seg]").forEach(u=>u.querySelectorAll("button").forEach(k=>k.classList.toggle("on",k.dataset.v===a[u.dataset.seg]))),l.querySelectorAll("[data-color]").forEach(u=>u.classList.toggle("on",u.dataset.color===a.color)),m("qtitle").textContent=a.kind==="build"?"At least":"At most",m("rowunit").hidden=a.count!=="custom";for(let u of["q","t"])m(u+"rownum").hidden=a.count==="time",m(u+"rowhm").hidden=a.count!=="time",m(u+"name").textContent=a.count==="times"?"Times":"Amount";m("daysrow").hidden=!b(),m("taprows").hidden=a.tap==="ask",m("save").disabled=!m("fname").value.trim()||c()===null||b()&&!g()||a.count==="custom"&&!m("funit").value.trim()||a.tap==="add"&&!w("t")};L(),l.addEventListener("input",L),l.addEventListener("click",u=>{let k=u.target.closest("[data-seg] button"),A=u.target.closest("[data-color]");if(k){let O=k.parentElement.dataset.seg;O==="count"&&a.count!==k.dataset.v&&(a.tap=k.dataset.v==="times"?"add":"ask"),a[O]=k.dataset.v}A&&(a.color=A.dataset.color),(k||A)&&L()}),l.addEventListener("keydown",u=>{if(u.key!=="Enter"||u.target.tagName!=="INPUT")return;u.preventDefault();let k=[...l.querySelectorAll("input")].filter(O=>O.offsetParent),A=k.indexOf(u.target);A<k.length-1?k[A+1].focus():u.target.blur()}),m("cancel").onclick=f;let B=()=>{let u=m("fname").value.trim(),k={name:u,color:a.color,count:a.count},A=t;if(A)Object.assign(A,k),ge(A,N());else{let O=M(S());A={id:Z(),kind:a.kind,...k,created:O,quotas:[{from:O,...N()}],days:{}},p.habits.push(A),jt(),y.tab="habits"}a.count==="custom"?A.unit=m("funit").value.trim():delete A.unit,A.tap=a.tap==="add"?w("t"):0,E(),f(),T(),H(n?"Saved":`Added ${u}`)};m("save").onclick=()=>{if(m("save").disabled)return;let u=N().per,k=n&&u!==o.per?st(p,t,S()):null;k&&k.best>0?$t("Start a new streak?",`${t.name}\'s streak counts ${o.per}s. Changing to ${u}s starts it over.`,"Change",B):B()}}function xe(t){$t(`Delete ${t.name}?`,"Its streak and history go too. This can\'t be undone.","Delete Habit",()=>{p.habits=p.habits.filter(e=>e!==t);for(let e of p.vacations)e.habits=e.habits.filter(n=>n!==t.id);p.vacations=p.vacations.filter(e=>e.habits.length),p.habits.length||V(!1),E(),T(),H(`${t.name} deleted`)})}var fn=[["range","Range"],["choice","Choice"],["number","Number"],["yesno","Yes/No"],["time","Time"],["text","Text"]],bn=[["one","Pick One"],["many","Pick Several"]],hn=[["one","One Time"],["span","Start and End"]],vn=12;function Rt(t){let e=!!t,n=new Set(p.questions.map(c=>c.color)),o={type:e?t.type:"range",pick:e&&t.many?"many":"one",span:e&&t.span?"span":"one",color:e?t.color:K.find(c=>!n.has(c))||K[p.questions.length%K.length]},s=e&&Object.keys(t.answers).length>0,a=(c,b,g,N,L)=>`<label><span>${b}</span><select id="${c}">${Array.from({length:N-g+1},(B,u)=>g+u).map(B=>`<option${B===L?" selected":""}>${B}</option>`).join("")}</select></label>`,i=(c=null)=>`<label class="opt"><button class="rm" aria-label="Remove option"><span></span></button><input data-opt="${c?c.id:""}" placeholder="Option" maxlength="24" autocomplete="off" enterkeyhint="next" value="${c?v(c.name):""}"></label>`,{sheet:r,close:d}=j(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${e?"Edit Question":"New Question"}</div>\n        <button class="link bold" id="save">${e?"Save":"Add"}</button></div>\n      <div class="form"><label><input id="qtext" class="wide" aria-label="Question" placeholder="Question" maxlength="80" autocomplete="off" enterkeyhint="next" value="${e?v(t.name):""}"></label></div>\n      ${s?"":`<div class="form-title">Answer</div><div class="seg" id="types" data-seg="type">${fn.map(([c,b])=>`<button data-v="${c}">${b}</button>`).join("")}</div>`}\n      <div class="form" data-for="range">${a("min","From",0,1,e?t.min:1)}${a("max","To",2,10,e&&t.max?t.max:5)}</div>\n      ${s&&t.many?"":`<div class="seg" data-for="choice" data-seg="pick">${bn.map(([c,b])=>`<button data-v="${c}">${b}</button>`).join("")}</div>`}\n      <div class="form" data-for="choice" id="options">${(e&&t.options||[]).filter(c=>!c.gone).map(i).join("")}</div>\n      ${s?"":`<div class="seg" data-for="time" data-seg="span">${hn.map(([c,b])=>`<button data-v="${c}">${b}</button>`).join("")}</div>`}\n      <div class="form" data-for="number"><label><span>Unit</span><input id="unit" placeholder="Optional" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="done" value="${e?v(t.unit||""):""}"></label></div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${K.map(c=>`<button class="swatch" data-color="${c}" style="background:var(--c-${c})" aria-label="${c}"></button>`).join("")}</div>`),l=c=>$("#"+c,r),f=()=>[...r.querySelectorAll("[data-opt]")],m=()=>f().map(c=>({id:c.dataset.opt,name:c.value.trim()})).filter(c=>c.name),w=()=>{let c=f();(!c.length||c[c.length-1].value.trim())&&c.length<vn&&l("options").insertAdjacentHTML("beforeend",i()),r.querySelectorAll("[data-for]").forEach(g=>{g.hidden=g.dataset.for!==o.type}),r.querySelectorAll("[data-seg] button").forEach(g=>g.classList.toggle("on",g.dataset.v===o[g.parentElement.dataset.seg])),r.querySelectorAll("[data-color]").forEach(g=>g.classList.toggle("on",g.dataset.color===o.color));let b=m().map(g=>g.name.toLowerCase());l("save").disabled=!l("qtext").value.trim()||o.type==="choice"&&(b.length<2||new Set(b).size<b.length)};w(),r.addEventListener("input",w),r.addEventListener("click",c=>{let b=c.target.closest("[data-seg] button"),g=c.target.closest("[data-color]"),N=c.target.closest(".rm");b&&(o[b.parentElement.dataset.seg]=b.dataset.v),g&&(o.color=g.dataset.color),N&&(c.preventDefault(),N.closest(".opt").remove()),(b||g||N)&&w()}),r.addEventListener("keydown",c=>{if(c.key!=="Enter"||c.target.tagName!=="INPUT")return;c.preventDefault();let b=[...r.querySelectorAll("input")].filter(N=>N.offsetParent),g=b.indexOf(c.target);g<b.length-1?b[g+1].focus():c.target.blur()}),l("cancel").onclick=d,l("save").onclick=()=>{if(l("save").disabled)return;let c=t||{id:Z(),name:"",type:"text",color:"",created:M(S()),answers:{}},b=c.options||[];if(c.name=l("qtext").value.trim(),c.type=o.type,c.color=o.color,delete c.min,delete c.max,delete c.options,delete c.unit,delete c.many,delete c.span,c.type==="range"&&(c.min=Number(l("min").value),c.max=Number(l("max").value)),c.type==="time"&&o.span==="span"&&(c.span=!0),c.type==="number"&&l("unit").value.trim()&&(c.unit=l("unit").value.trim()),c.type==="choice"){let g=m().map(L=>({id:L.id||Z(),name:L.name})),N=new Set(Object.values(c.answers).flatMap(Y));if(o.pick==="many"){c.many=!0;for(let L in c.answers)c.answers[L]=Y(c.answers[L])}c.options=[...g,...b.filter(L=>N.has(L.id)&&!g.some(B=>B.id===L.id)).map(L=>({...L,gone:!0}))]}e||(p.questions.push(c),y.tab="journal"),E(),d(),T(),H(e?"Saved":"Question added")}}function Me(t){$t("Delete this question?",`“${t.name}” and all its answers go. This can\'t be undone.`,"Delete Question",()=>{p.questions=p.questions.filter(e=>e!==t),p.questions.length||V(!1),E(),T(),H("Question deleted")})}var C={state:"idle"},Se=()=>({idle:"",checking:"Checking…",current:"Up to date",error:"Couldn\'t check",available:C.found?`${C.found.version} available`:"",installed:"Reopen to finish",unsigned:"Not signed"})[C.state],Te=()=>`\n      <div class="form-title">About</div>\n      <div class="group">\n        <div class="set-row"><span>Version</span><span class="val" id="version">${v(Qt)} (${v(Wt)})</span></div>\n        <button class="set-row" id="update"><span>Software Update</span><span class="val" id="updval">${Se()}</span>${x.disc}</button>\n      </div>`;function Ee(t){let e=()=>{let o=$("#updval",t);o&&(o.textContent=Se(),o.classList.toggle("accent",C.state==="available"),o.classList.toggle("danger",C.state==="unsigned"))};async function n(){C.state="checking",e();try{C.found=await Ot("update","check"),C.state=C.found.newer?"available":"current"}catch(o){C.state=o&&o.error_code==="UNSIGNED"?"unsigned":"error",C.msg=o&&o.error_message||""}e()}$("#update",t).onclick=()=>{C.state==="checking"||C.state==="installed"||(C.state==="available"?yn(e):C.state==="unsigned"?gn(C.msg):n())},e(),C.state==="idle"&&n()}function yn(t){let e=C.found,{sheet:n,close:o}=j(`\n      <div class="as-group"><div class="as-msg"><b>Update to Groutine ${v(e.version)}?</b>Build ${v(e.build)} · ${v(e.hash)}</div>\n      <button class="as-btn" id="yes">Update</button></div>\n      <button class="as-btn cancel" id="no">Cancel</button>`,"as");$("#no",n).onclick=o,$("#yes",n).onclick=async()=>{o();try{await Ot("update","install"),C.state="installed",t(),setTimeout(()=>$n(e.version),300)}catch(s){C.state="error",t(),setTimeout(()=>Ln(s&&s.error_message||"Something went wrong."),300)}}}function $n(t){let{sheet:e,close:n}=j(`\n      <div class="as-group"><div class="as-msg"><b>Groutine ${v(t)} is installed</b>Close Groutine and open it again to use it.</div></div>\n      <button class="as-btn cancel" id="ok">OK</button>`,"as");$("#ok",e).onclick=n}function gn(t){let{sheet:e,close:n}=j(`\n      <div class="as-group"><div class="as-msg"><b>Update blocked</b>${v(t)}</div></div>\n      <button class="as-btn cancel" id="ok">OK</button>`,"as");$("#ok",e).onclick=n}function Ln(t){let{sheet:e,close:n}=j(`\n      <div class="as-group"><div class="as-msg"><b>Couldn\'t update</b>${v(t)}</div></div>\n      <button class="as-btn cancel" id="ok">OK</button>`,"as");$("#ok",e).onclick=n}var Jt=t=>tt(D(t),{month:"short",day:"numeric"}),wn=t=>t.from===t.to?Jt(t.from):`${Jt(t.from)} – ${Jt(t.to)}`;function Ae(){let{sheet:t,close:e,live:n}=j(`\n      <div class="sheet-head"><span></span><div class="sheet-title">Settings</div><button class="link bold" id="done">Done</button></div>\n      <div id="setbody"></div>`),o=()=>{let s=[...p.vacations].sort((a,i)=>i.from.localeCompare(a.from));$("#setbody",t).innerHTML=`\n      <div class="form-title">Vacations</div>\n      ${s.length?`<div class="group">${s.map(a=>`<button class="set-row" data-vac="${a.id}"><span>${wn(a)}</span><span class="val">${a.habits.length} habit${a.habits.length===1?"":"s"}</span>${x.disc}</button>`).join("")}</div>`:""}\n      ${p.habits.length?`<button class="add-btn${s.length?"":" first"}" id="addvac">Add Vacation</button>`:""}\n      <div class="form-title">Week starts on</div>\n      <div class="seg">${["Sunday","Monday"].map((a,i)=>`<button data-ws="${i}" class="${(p.settings.weekStart||0)===i?"on":""}">${a}</button>`).join("")}</div>${Te()}`,Ee(t)};o(),n(o),$("#done",t).onclick=e,t.addEventListener("click",s=>{let a=s.target.closest("[data-ws]"),i=s.target.closest("[data-vac]");a?(p.settings.weekStart=Number(a.dataset.ws),E(),T()):i?Ne(p.vacations.find(r=>r.id===i.dataset.vac)):s.target.closest("#addvac")&&Ne(null)})}function Ne(t){let e=M(S()),n=new Set(t?t.habits:p.habits.filter(l=>l.kind==="build").map(l=>l.id)),{sheet:o,close:s}=j(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${t?"Vacation":"New Vacation"}</div>\n        <button class="link bold" id="save">${t?"Save":"Add"}</button></div>\n      <div class="form">\n        <label><span>First Day</span><input type="date" id="vfrom" value="${t?t.from:e}"></label>\n        <label><span>Last Day</span><input type="date" id="vto" value="${t?t.to:e}"></label>\n      </div>\n      <div class="form-title">Protects</div>\n      <div class="group">${p.habits.map(l=>`<button class="set-row check" data-h="${l.id}" role="checkbox"><span><i class="dot" style="background:${I(l)}"></i>${v(l.name)}</span>${x.tick}</button>`).join("")}</div>\n      ${t?\'<div class="form-btns"><button class="danger-btn" id="delete">Delete Vacation</button></div>\':""}`),a=$("#vfrom",o),i=$("#vto",o),r=$("#save",o),d=()=>{o.querySelectorAll("[data-h]").forEach(l=>{let f=n.has(l.dataset.h);l.classList.toggle("on",f),l.setAttribute("aria-checked",String(f))}),r.disabled=!a.value||!i.value||i.value<a.value||!n.size};d(),a.addEventListener("input",()=>{a.value&&i.value<a.value&&(i.value=a.value),d()}),i.addEventListener("input",d),o.addEventListener("click",l=>{let f=l.target.closest("[data-h]");f&&(n.delete(f.dataset.h)||n.add(f.dataset.h),d())}),$("#cancel",o).onclick=s,r.onclick=()=>{if(r.disabled)return;let l={from:a.value,to:i.value,habits:p.habits.map(f=>f.id).filter(f=>n.has(f))};t?Object.assign(t,l):p.vacations.push({id:Z(),...l}),E(),s(),T(),H(t?"Saved":"Vacation added")},t&&($("#delete",o).onclick=()=>{p.vacations=p.vacations.filter(l=>l!==t),E(),s(),T(),H("Vacation deleted")})}var De=0,gt=t=>{De=t};function Ce(t){let e=scrollY;z.style.minHeight=`${e+innerHeight}px`,t(),scrollTo(0,e)}function ke(t,e){Dt.tab("journal"),y.day=t>=S()?null:t,T();let n=$(`.question[data-id="${e}"]`);n&&n.scrollIntoView({block:"center"})}var Dt={tab:t=>{y.tab===t&&!(t==="journal"&&y.day!==null)||(y.tab=t,y.month=y.day=null,V(!1),z.style.minHeight="",T(),scrollTo(0,0))},habit:t=>{let e=q(t);e&&(y.edit?_t(e):e.timer?Le(e):at(e)?(lt(e,S(),at(e)),H(bt(e),dt)):Lt(e,S()))},edit:()=>V(!1),del:t=>xe(q(t)),add:t=>_t(null,t==="break"?"break":"build"),settings:()=>Ae(),month:t=>re(Number(t)),day:t=>we(Number(t)),ask:()=>Rt(null),question:t=>{y.edit&&Rt(F(t))},delq:t=>Me(F(t)),answer:t=>ue(t),now:t=>me(t),step:t=>de(Number(t)),side:t=>Ce(()=>{y.side=t,y.only=null,T()}),pick:t=>Ce(()=>{y.only=y.only===t?null:t,T()})};function je(){if(!ut)return;let t=ut.logged,e=t&&q(t.id);e&&(ye(t),H(bt(e),dt)),ut.ask&&Dt.habit(ut.ask)}function He(){document.addEventListener("click",t=>{if(Date.now()<De){t.preventDefault(),t.stopPropagation();return}if(P(t).closest(".layer"))return;let e=P(t).closest("[data-act]");e?Dt[e.dataset.act]&&Dt[e.dataset.act](e.dataset.id,e):V(!1)},!0)}function Oe(){document.addEventListener("keydown",t=>{let e=[...document.querySelectorAll(".layer:not(.closing)")].pop();if(t.key==="Escape"&&e){e.dismiss();return}if(t.key==="Escape"){V(!1);return}if(P(t).closest("input, select, textarea"))return;let n=t.key.toLowerCase();if((t.ctrlKey||t.metaKey)&&(n==="z"||n==="y")){t.preventDefault();let o=n==="y"||t.shiftKey;(o?$e():dt())&&H(o?"Redone":"Undone")}else if(!e&&(n==="arrowleft"||n==="arrowright")){let o=$(`.month [data-id="${n==="arrowleft"?-1:1}"]`);o&&!o.disabled&&o.click()}})}var h=null;function Ue(){document.addEventListener("touchstart",t=>{if(t.touches.length>1){Ie();return}let e=P(t).closest(".jig");if(!e||P(t).closest(".del, input, textarea"))return;let n=t.touches[0];h={row:e,sx:n.clientX,sy:n.clientY,cy:n.clientY,scroll0:scrollY,active:!1,timer:0},y.edit&&P(t).closest(".grip")?Be():h.timer=setTimeout(()=>{V(!0),Be()},420)},{passive:!0}),document.addEventListener("touchmove",t=>{if(!h)return;let e=t.touches[0];if(!h.active){Math.hypot(e.clientX-h.sx,e.clientY-h.sy)>10&&Ie();return}t.preventDefault(),h.cy=e.clientY,Pe()},{passive:!1}),document.addEventListener("touchend",Ye),document.addEventListener("touchcancel",Ye)}function Ie(){h&&!h.active&&(clearTimeout(h.timer),h=null)}function Be(){let t=[...h.row.parentElement.children];h.rows=t,h.index=h.target=t.indexOf(h.row),h.tops=t.map(e=>e.getBoundingClientRect().top+scrollY),h.heights=t.map(e=>e.offsetHeight),h.pitch=h.row.offsetHeight+(t.length>1?h.tops[1]-h.tops[0]-h.heights[0]:0),h.active=!0,document.body.classList.add("dragging"),h.row.classList.add("lifted"),h.row.style.transform="scale(1.03)",gt(1/0),Fe()}function Pe(){let t=h.cy+scrollY-(h.sy+h.scroll0);h.row.style.transform=`translateY(${t}px) scale(1.03)`;let e=h.tops[h.index]+t,n=e+h.heights[h.index],o=0;h.tops.forEach((s,a)=>{let i=s+h.heights[a]/2;(a<h.index?e>i:a>h.index&&n>i)&&o++}),h.target=o,h.rows.forEach((s,a)=>{if(a===h.index)return;let i=a>h.index&&a<=o?-h.pitch:a>=o&&a<h.index?h.pitch:0;s.style.transform=i?`translateY(${i}px)`:""})}function Fe(){if(!h||!h.active)return;let t=90,e=innerHeight-140,n=h.cy<t?-Math.ceil((t-h.cy)/8):h.cy>e?Math.ceil((h.cy-e)/8):0;n&&(scrollBy(0,n),Pe()),h.raf=requestAnimationFrame(Fe)}function Ye(){if(h){if(clearTimeout(h.timer),h.active){let{row:t,index:e,target:n,rows:o,tops:s,heights:a}=h,i=r=>n>e?s[r]+a[r]:s[r];cancelAnimationFrame(h.raf),t.style.transition="transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s",t.style.transform=`translateY(${i(n)-i(e)}px)`,t.classList.remove("lifted"),setTimeout(()=>{if(document.body.classList.remove("dragging"),n!==e){let r=o.map(l=>q(l.dataset.id)||F(l.dataset.id)),[d]=r.splice(e,1);r.splice(n,0,d),"kind"in d?p.habits=d.kind==="build"?[...r,...ht("break")]:[...ht("build"),...r]:p.questions=r,E()}T()},200),gt(Date.now()+450)}h=null}}He();Oe();Ue();fe();T();he();je();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__painted=!0}));})();\n'}<\/script>
</body></html>`;
}

var fm;
try {
  fm = FileManager.iCloud();
  fm.documentsDirectory();
} catch (e) {
  fm = FileManager.local();
}
var DIR = fm.joinPath(fm.documentsDirectory(), FOLDER);
var PATH = fm.joinPath(DIR, "data.json");
var known = null;
var BACKUP = fm.joinPath(DIR, "data-backup.json");
var EMPTY = { version: 1, habits: [], questions: [], vacations: [], settings: {} };
async function loadData(backup = true) {
  if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
  if (fm.fileExists(PATH)) {
    if (fm.isFileStoredIniCloud(PATH)) await fm.downloadFileFromiCloud(PATH);
    const raw = fm.readString(PATH);
    known = raw;
    try {
      const d = JSON.parse(raw);
      if (backup) fm.writeString(BACKUP, raw);
      return { ...EMPTY, ...d };
    } catch (e) {
      fm.writeString(fm.joinPath(DIR, `data-corrupt-${Date.now()}.json`), raw);
    }
  }
  return { ...EMPTY };
}
function saveData(d) {
  const raw = JSON.stringify(d);
  fm.writeString(PATH, raw);
  known = raw;
}
function changedElsewhere() {
  try {
    return known !== null && fm.fileExists(PATH) && fm.readString(PATH) !== known;
  } catch (e) {
    return false;
  }
}

var RELEASES = "https://github.com/Ezuharad/habit-tracker/releases";
var APP_URL = `${RELEASES}/latest/download/Groutine.js`;
var sigUrl = (version) => `${RELEASES}/download/v${version}/Groutine.js.sig`;

var fromNumH = (n) => n / 2 ** 32 | 0;
var fromNumL = (n) => n >>> 0;
function setU64FromNum(view, byteOffset, n, isLE2) {
  const h = fromNumH(n);
  const l = fromNumL(n);
  view.setUint32(byteOffset, isLE2 ? l : h, isLE2);
  view.setUint32(byteOffset + 4, isLE2 ? h : l, isLE2);
}

function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
}
var atitle = (title) => title ? `"${title}" ` : "";
function anumber(n, title = "") {
  if (typeof n !== "number")
    throw new TypeError(atitle(title) + "expected number, got " + typeof n);
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError(atitle(title) + "expected integer >= 0, got " + n);
  return n;
}
function _checkOutputLength(length, title = "outputLen") {
  anumber(length, title);
  if (length >= 2 ** 29)
    throw new RangeError(atitle(title) + "expected fewer than 2^29 bytes");
  return length;
}
function abool(value, title = "") {
  if (typeof value !== "boolean")
    throw new TypeError(atitle(title) + "expected boolean, got type=" + typeof value);
  return value;
}
function abytes(value, length, title = "") {
  if (isBytes(value) && (length === void 0 || value.length === length))
    return value;
  if (length !== void 0)
    anumber(length, "length");
  const bytes = isBytes(value);
  const ofLen = length !== void 0 ? ` of length ${length}` : "";
  const got = bytes ? `length=${value.length}` : `type=${typeof value}`;
  const message = atitle(title) + "expected Uint8Array" + ofLen + ", got " + got;
  if (!bytes)
    throw new TypeError(message);
  throw new RangeError(message);
}
function ahash(h) {
  if (typeof h !== "function" || typeof h.create !== "function")
    throw new TypeError("expected hash wrapped by utils.createHasher");
  if (Object.prototype.hasOwnProperty.call(h, "tupleMode") && h.tupleMode)
    throw new TypeError("expected a byte-stream hash");
  anumber(h.outputLen);
  anumber(h.blockLen);
  if (h.outputLen < 1 || h.blockLen < 1)
    throw new Error("hash blockLen / outputLen must be >= 1");
}
function aexists(instance, checkFinished = true) {
  if (checkFinished !== true && checkFinished !== false)
    throw new TypeError('"checkFinished" expected boolean, got type=' + typeof checkFinished);
  if (instance.destroyed)
    throw new Error("hash was destroyed");
  if (checkFinished && instance.finished)
    throw new Error("digest() was already called");
}
function aoutput(out, instance) {
  abytes(out, void 0, "output");
  const min = instance.outputLen;
  if (!(out.length >= min)) {
    throw new RangeError('"output" expected length >= ' + min);
  }
}
function clean(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
function createView(arr) {
  return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
var hasHexBuiltin = (() => (
  typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
))();
var hexes = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex(bytes) {
  abytes(bytes);
  if (hasHexBuiltin)
    return bytes.toHex();
  const batch = [];
  let hex = "";
  for (const byte of bytes) {
    batch.push(hexes[byte]);
    if (batch.length === 4096) {
      hex += batch.join("");
      batch.length = 0;
    }
  }
  return hex + batch.join("");
}
function asciiToBase16(ch) {
  return ch >= 48 && ch <= 57 ? ch - 48 : ch >= 65 && ch <= 70 ? ch - (65 - 10) : ch >= 97 && ch <= 102 ? ch - (97 - 10) : void 0;
}
function hexToBytes(hex) {
  if (typeof hex !== "string")
    throw new TypeError("hex string expected, got " + typeof hex);
  if (hasHexBuiltin) {
    try {
      return Uint8Array.fromHex(hex);
    } catch (error) {
      if (error instanceof SyntaxError)
        throw new RangeError(error.message);
      throw error;
    }
  }
  const hl = hex.length;
  const al = hl / 2;
  if (hl % 2)
    throw new RangeError("hex string expected, got unpadded hex of length " + hl);
  const array = new Uint8Array(al);
  for (let ai = 0, hi = 0; ai < al; ai++, hi += 2) {
    const n1 = asciiToBase16(hex.charCodeAt(hi));
    const n2 = asciiToBase16(hex.charCodeAt(hi + 1));
    if (n1 === void 0 || n2 === void 0) {
      const char = hex[hi] + hex[hi + 1];
      throw new RangeError('hex string expected, got non-hex character "' + char + '" at index ' + hi);
    }
    array[ai] = n1 * 16 + n2;
  }
  return array;
}
function concatBytes(...arrays) {
  let sum = 0;
  for (let i = 0; i < arrays.length; i++) {
    const a = arrays[i];
    abytes(a);
    sum += a.length;
  }
  const res = new Uint8Array(sum);
  for (let i = 0, pad = 0; i < arrays.length; i++) {
    const a = arrays[i];
    res.set(a, pad);
    pad += a.length;
  }
  return res;
}
function _hashOnce(hash, message) {
  try {
    _checkOutputLength(hash.outputLen);
    return hash.update(message).digest();
  } catch (error) {
    hash.destroy();
    throw error;
  }
}
function _digestOutput(hash) {
  let out;
  try {
    out = new Uint8Array(_checkOutputLength(hash.outputLen));
    hash.digestInto(out);
    return out;
  } catch (error) {
    if (out)
      clean(out);
    hash.destroy();
    throw error;
  }
}
function _wrapShortHash(stateful, maxLen, direct, onlyDefaultOpts = false) {
  const U8_PROTOTYPE = Uint8Array.prototype;
  const GET_PROTOTYPE = Object.getPrototypeOf;
  const IS_VIEW = ArrayBuffer.isView;
  const HAS_OWN = Object.prototype.hasOwnProperty;
  const GET_TAG = Object.getOwnPropertyDescriptor(GET_PROTOTYPE(U8_PROTOTYPE), Symbol.toStringTag).get;
  const oneShot = (msg, opts) => (
    onlyDefaultOpts && opts !== void 0 || !IS_VIEW(msg) || GET_PROTOTYPE(msg) !== U8_PROTOTYPE || GET_TAG.call(msg) !== "Uint8Array" || HAS_OWN.call(msg, "length") || HAS_OWN.call(msg, "buffer") || HAS_OWN.call(msg, "byteOffset") || HAS_OWN.call(msg, "byteLength") || msg.length > maxLen ? stateful(msg, opts) : direct(msg, msg.length)
  );
  return Object.freeze(Object.assign(oneShot, stateful));
}
function _initHasher(hashC, hashCons, info) {
  const tmp = hashCons(void 0);
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.canXOF = tmp.canXOF;
  hashC.create = (opts) => hashCons(opts);
  if (info)
    Object.assign(hashC, info);
  return Object.freeze(hashC);
}
function _createHasher(hashCons, info) {
  const hashC = (msg, opts) => {
    const h = hashCons(opts);
    try {
      return h.update(msg).digest();
    } catch (error) {
      h.destroy();
      throw error;
    }
  };
  return _initHasher(hashC, hashCons, info);
}
function randomBytes(bytesLength = 32) {
  anumber(bytesLength, "bytesLength");
  const cr = typeof globalThis === "object" ? globalThis.crypto : null;
  if (typeof cr?.getRandomValues !== "function")
    throw new Error("crypto.getRandomValues must be defined");
  if (bytesLength > 65536)
    throw new RangeError(`"bytesLength" expected <= 65536, got ${bytesLength}`);
  return cr.getRandomValues(new Uint8Array(bytesLength));
}
var oidNist = (suffix) => ({
  oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, suffix])
});

var HashMD = class {
  blockLen;
  outputLen;
  canXOF = false;
  padOffset;
  isLE;
  buffer;
  view;
  finished = false;
  length = 0;
  pos = 0;
  destroyed = false;
  constructor(blockLen, outputLen, padOffset, isLE2) {
    anumber(blockLen, "blockLen");
    anumber(outputLen, "outputLen");
    anumber(padOffset, "padOffset");
    abool(isLE2, "isLE");
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE2;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView(this.buffer);
  }
  update(data) {
    aexists(this);
    abytes(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    let processed = false;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        if (len - pos < 2 * blockLen && data.byteLength - pos >= blockLen) {
          buffer.set(len === blockLen ? data : data.subarray(pos, pos + blockLen));
          this.process(view, 0);
          buffer.fill(0);
          pos += blockLen;
          processed = true;
          continue;
        }
        const dataView = createView(data);
        for (; blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        processed = true;
        continue;
      }
      buffer.set(pos === 0 && take === len ? data : data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
        processed = true;
      }
    }
    this.length += data.length;
    if (processed)
      this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE: isLE2 } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    buffer.fill(0, pos);
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      buffer.fill(0);
    }
    setU64FromNum(view, blockLen - 8, this.length * 8, isLE2);
    this.process(view, 0);
    this.roundClean();
    const len = this.outputLen;
    const outLen = len / 4;
    const state = this.get();
    if (len % 4 || outLen > state.length)
      throw new Error("invalid outputLen");
    for (let i = 0, p = 0; i < outLen; i++, p += 4) {
      const w = state[i];
      if (isLE2) {
        out[p] = w;
        out[p + 1] = w >>> 8;
        out[p + 2] = w >>> 16;
        out[p + 3] = w >>> 24;
      } else {
        out[p] = w >>> 24;
        out[p + 1] = w >>> 16;
        out[p + 2] = w >>> 8;
        out[p + 3] = w;
      }
    }
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneIntoMeta(to) {
    const { buffer, length, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length;
    to.pos = pos;
    if (pos)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};
function _primeRoots(out, fn, check) {
  let h = 0;
  for (let p = 2, i = 0; i < out.length; p++) {
    let d = 2;
    while (p % d)
      d++;
    if (d === p) {
      const w = fn(p) % 1 * 2 ** 32 | 0;
      out[i++] = w;
      h = (h << 5) - h + w | 0;
    }
  }
  if (h !== check)
    throw new Error("invalid SHA2 constants");
  return out;
}
var SHA256_IV = _primeRoots(
 new Uint32Array(8),
  Math.sqrt,
  -1516613119
);
var SHA512_IV = Uint32Array.from([
  1779033703,
  4089235720,
  3144134277,
  2227873595,
  1013904242,
  4271175723,
  2773480762,
  1595750129,
  1359893119,
  2917565137,
  2600822924,
  725511199,
  528734635,
  4215389547,
  1541459225,
  327033209
]);

var SHA256_K = _primeRoots(
 new Int32Array(64),
  Math.cbrt,
  -366505483
);
var SHA256_W = new Int32Array( new ArrayBuffer(64));
var sha256OneShotBusy = false;
function setBig32(out, pos, word) {
  out[pos] = word >>> 24;
  out[pos + 1] = word >>> 16;
  out[pos + 2] = word >>> 8;
  out[pos + 3] = word;
}
var SHA256_S = new Int32Array(8);
function sha256Compress(S, W) {
  let A = S[0], B = S[1], C = S[2], D = S[3], E = S[4], F = S[5], G = S[6], H = S[7];
  let T1 = 0, T2 = 0;
  for (let i = 0; i < 64; i += 2) {
    const j = i & 15;
    let w0 = W[j];
    if (i >= 16) {
      const W15 = W[j + 1 & 15], W2 = W[j + 14 & 15];
      w0 = (w0 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
      W[j] = w0;
    }
    T1 = ((H + SHA256_K[i] | 0) + w0 | 0) + (G ^ E & (F ^ G)) | 0;
    T1 = T1 + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) | 0;
    T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
    H = G;
    G = F;
    F = E;
    E = D + T1 | 0;
    D = C;
    C = B;
    B = A;
    A = T1 + T2 | 0;
    const j1 = i + 1 & 15;
    let w1 = W[j1];
    if (i >= 16) {
      const W15 = W[j1 + 1 & 15], W2 = W[j1 + 14 & 15];
      w1 = (w1 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j1 + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
      W[j1] = w1;
    }
    T1 = ((H + SHA256_K[i + 1] | 0) + w1 | 0) + (G ^ E & (F ^ G)) | 0;
    T1 = T1 + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) | 0;
    T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
    H = G;
    G = F;
    F = E;
    E = D + T1 | 0;
    D = C;
    C = B;
    B = A;
    A = T1 + T2 | 0;
  }
  S[0] = A + S[0] | 0;
  S[1] = B + S[1] | 0;
  S[2] = C + S[2] | 0;
  S[3] = D + S[3] | 0;
  S[4] = E + S[4] | 0;
  S[5] = F + S[5] | 0;
  S[6] = G + S[6] | 0;
  S[7] = H + S[7] | 0;
}
function sha256OneShotCore(input, len, IV, outputLen, W, S) {
  S.set(IV);
  for (let start = 0; ; start += 64) {
    const blockLen = Math.min(64, Math.max(0, len - start));
    let pos = 0;
    for (; pos + 4 <= blockLen; pos += 4) {
      const offset = start + pos;
      W[pos >>> 2] = input[offset] << 24 | input[offset + 1] << 16 | input[offset + 2] << 8 | input[offset + 3];
    }
    for (let i = pos >>> 2; i < 16; i++)
      W[i] = 0;
    let word = 0;
    let shift = 24;
    for (; pos < blockLen; pos++, shift -= 8)
      word |= input[start + pos] << shift;
    if (len >= start && blockLen < 64)
      W[pos >>> 2] = word | 128 << shift;
    const last = len - start < 56;
    if (last)
      W[15] = len * 8;
    sha256Compress(S, W);
    if (last)
      break;
  }
  const out = new Uint8Array(outputLen);
  for (let pos = 0; pos < outputLen; pos += 4)
    setBig32(out, pos, S[pos >>> 2]);
  return out;
}
function sha256HashOneShot(input, len, IV, outputLen) {
  const shared = !sha256OneShotBusy;
  const W = shared ? SHA256_W : new Int32Array(16);
  const S = shared ? SHA256_S : new Int32Array(8);
  if (shared)
    sha256OneShotBusy = true;
  try {
    return sha256OneShotCore(input, len, IV, outputLen, W, S);
  } finally {
    for (let i = 0; i < 16; i++)
      W[i] = 0;
    for (let i = 0; i < 8; i++)
      S[i] = 0;
    if (shared)
      sha256OneShotBusy = false;
  }
}
function sha256Wrap(stateful, IV) {
  const outputLen = stateful.outputLen;
  return _wrapShortHash(stateful, 119, (input, len) => sha256HashOneShot(input, len, IV, outputLen));
}
var SHA2_32B = class extends HashMD {
  S;
  constructor(outputLen, IV) {
    super(64, outputLen, 8, false);
    const S = new Int32Array(8);
    S.set(IV);
    this.S = S;
  }
  get() {
    return this.S;
  }
  _cloneInto(to) {
    (to ||= new this.constructor()).S.set(this.S);
    return this._cloneIntoMeta(to);
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 4)
      SHA256_W[i] = view.getInt32(offset, false);
    sha256Compress(this.S, SHA256_W);
  }
  roundClean() {
    for (let i = 0; i < 16; i++)
      SHA256_W[i] = 0;
  }
  destroy() {
    this.destroyed = true;
    this.buffer.fill(0);
    for (let i = 0; i < 8; i++)
      this.S[i] = 0;
  }
};
var _SHA256 = class extends SHA2_32B {
  constructor() {
    super(32, SHA256_IV);
  }
};
var SHA512_K = (() => {
  const K = new Uint32Array(160);
  const big = BigInt;
  const _2n4 = big(2);
  const _3n2 = big(3);
  const _2_32n = big(2 ** 32);
  for (let p = 2, i = 0; i < 160; p++) {
    let d = 2;
    while (p % d)
      d++;
    if (d < p)
      continue;
    const n = big(p) << big(192);
    let y = big(Math.ceil(Math.cbrt(p) * 2 ** 40)) << big(24);
    let x;
    do {
      x = y;
      y = (_2n4 * x + n / (x * x)) / _3n2;
    } while (y < x);
    K[i++] = Number(x / _2_32n);
    K[i++] = Number(x % _2_32n);
  }
  return K;
})();
var SHA512_W_H = new Uint32Array(16);
var SHA512_W_L = new Uint32Array(16);
var SHA512_S = new Int32Array(16);
var sha512OneShotBusy = false;
function sha512Compress(S, Wh, Wl) {
  let Ah = S[0] | 0;
  let Al = S[1] | 0;
  let Bh = S[2] | 0;
  let Bl = S[3] | 0;
  let Ch = S[4] | 0;
  let Cl = S[5] | 0;
  let Dh = S[6] | 0;
  let Dl = S[7] | 0;
  let Eh = S[8] | 0;
  let El = S[9] | 0;
  let Fh = S[10] | 0;
  let Fl = S[11] | 0;
  let Gh = S[12] | 0;
  let Gl = S[13] | 0;
  let Hh = S[14] | 0;
  let Hl = S[15] | 0;
  for (let i = 0; i < 80; i++) {
    const j = i & 15;
    if (i >= 16) {
      const xh = Wh[j + 1 & 15];
      const xl = Wl[j + 1 & 15];
      const yh = Wh[j + 14 & 15];
      const yl = Wl[j + 14 & 15];
      const s0h = xh >>> 1 ^ xl << 31 ^ xh >>> 8 ^ xl << 24 ^ xh >>> 7;
      const s0l = xh << 31 ^ xl >>> 1 ^ xh << 24 ^ xl >>> 8 ^ xh << 25 ^ xl >>> 7;
      const s1h = yh >>> 19 ^ yl << 13 ^ yh << 3 ^ yl >>> 29 ^ yh >>> 6;
      const s1l = yh << 13 ^ yl >>> 19 ^ yh >>> 29 ^ yl << 3 ^ yh << 26 ^ yl >>> 6;
      const lo = Wl[j + 9 & 15] + Wl[j] + (s0l >>> 0) + (s1l >>> 0);
      Wh[j] = Wh[j + 9 & 15] + Wh[j] + s0h + s1h + (lo / 2 ** 32 | 0);
      Wl[j] = lo;
    }
    const S1h = Eh >>> 14 ^ El << 18 ^ Eh >>> 18 ^ El << 14 ^ Eh << 23 ^ El >>> 9;
    const S1l = Eh << 18 ^ El >>> 14 ^ Eh << 14 ^ El >>> 18 ^ Eh >>> 9 ^ El << 23;
    const t1l = (Hl >>> 0) + SHA512_K[2 * i + 1] + Wl[j] + ((Gl ^ El & (Fl ^ Gl)) >>> 0) + (S1l >>> 0);
    const T1h = Hh + SHA512_K[2 * i] + Wh[j] + (Gh ^ Eh & (Fh ^ Gh)) + S1h;
    const S0h = Ah >>> 28 ^ Al << 4 ^ Ah << 30 ^ Al >>> 2 ^ Ah << 25 ^ Al >>> 7;
    const S0l = Ah << 4 ^ Al >>> 28 ^ Ah >>> 2 ^ Al << 30 ^ Ah >>> 7 ^ Al << 25;
    const MAJh = Ah & Bh ^ Ch & (Ah ^ Bh);
    const MAJl = Al & Bl ^ Cl & (Al ^ Bl);
    Hh = Gh;
    Hl = Gl;
    Gh = Fh;
    Gl = Fl;
    Fh = Eh;
    Fl = El;
    const el = (Dl >>> 0) + t1l;
    Eh = Dh + T1h + (el / 2 ** 32 | 0) | 0;
    El = el | 0;
    Dh = Ch;
    Dl = Cl;
    Ch = Bh;
    Cl = Bl;
    Bh = Ah;
    Bl = Al;
    const al = t1l + (S0l >>> 0) + (MAJl >>> 0);
    Ah = T1h + S0h + MAJh + (al / 2 ** 32 | 0) | 0;
    Al = al | 0;
  }
  let l = (S[1] >>> 0) + (Al >>> 0);
  S[0] += Ah + (l / 2 ** 32 | 0);
  S[1] = l;
  l = (S[3] >>> 0) + (Bl >>> 0);
  S[2] += Bh + (l / 2 ** 32 | 0);
  S[3] = l;
  l = (S[5] >>> 0) + (Cl >>> 0);
  S[4] += Ch + (l / 2 ** 32 | 0);
  S[5] = l;
  l = (S[7] >>> 0) + (Dl >>> 0);
  S[6] += Dh + (l / 2 ** 32 | 0);
  S[7] = l;
  l = (S[9] >>> 0) + (El >>> 0);
  S[8] += Eh + (l / 2 ** 32 | 0);
  S[9] = l;
  l = (S[11] >>> 0) + (Fl >>> 0);
  S[10] += Fh + (l / 2 ** 32 | 0);
  S[11] = l;
  l = (S[13] >>> 0) + (Gl >>> 0);
  S[12] += Gh + (l / 2 ** 32 | 0);
  S[13] = l;
  l = (S[15] >>> 0) + (Hl >>> 0);
  S[14] += Hh + (l / 2 ** 32 | 0);
  S[15] = l;
}
function sha512PaddedWord(input, len, pos) {
  if (pos + 4 <= len)
    return input[pos] << 24 | input[pos + 1] << 16 | input[pos + 2] << 8 | input[pos + 3];
  let word = 0;
  for (let k = 0; k < 4 && pos + k <= len; k++)
    word |= (pos + k < len ? input[pos + k] : 128) << 24 - 8 * k;
  return word;
}
function sha512OneShotCore(input, len, IV, outputLen, S, Wh, Wl) {
  S.set(IV);
  const end = len < 112 ? 128 : 256;
  for (let block = 0; block < end; block += 128) {
    for (let i = 0; i < 16; i++) {
      Wh[i] = sha512PaddedWord(input, len, block + i * 8);
      Wl[i] = sha512PaddedWord(input, len, block + i * 8 + 4);
    }
    if (block + 128 === end)
      Wl[15] = len * 8;
    sha512Compress(S, Wh, Wl);
  }
  const out = new Uint8Array(outputLen);
  for (let pos = 0; pos < outputLen; pos += 4)
    setBig32(out, pos, S[pos >>> 2]);
  return out;
}
function sha512HashOneShot(input, len, IV, outputLen) {
  const shared = !sha512OneShotBusy;
  const S = shared ? SHA512_S : new Int32Array(16);
  const Wh = shared ? SHA512_W_H : new Uint32Array(16);
  const Wl = shared ? SHA512_W_L : new Uint32Array(16);
  if (shared)
    sha512OneShotBusy = true;
  try {
    return sha512OneShotCore(input, len, IV, outputLen, S, Wh, Wl);
  } finally {
    clean(S, Wh, Wl);
    if (shared)
      sha512OneShotBusy = false;
  }
}
function sha512Wrap(stateful, IV) {
  const outputLen = stateful.outputLen;
  return _wrapShortHash(stateful, 239, (input, len) => sha512HashOneShot(input, len, IV, outputLen));
}
var SHA2_64B = class extends HashMD {
  S;
  constructor(outputLen, IV) {
    super(128, outputLen, 16, false);
    this.S = new Int32Array(IV);
  }
  get() {
    return this.S;
  }
  _cloneInto(to) {
    (to ||= new this.constructor()).S.set(this.S);
    return this._cloneIntoMeta(to);
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 8) {
      SHA512_W_H[i] = view.getUint32(offset);
      SHA512_W_L[i] = view.getUint32(offset + 4);
    }
    sha512Compress(this.S, SHA512_W_H, SHA512_W_L);
  }
  roundClean() {
    clean(SHA512_W_H, SHA512_W_L);
  }
  destroy() {
    this.destroyed = true;
    clean(this.buffer, this.S);
  }
};
var _SHA512 = class extends SHA2_64B {
  constructor() {
    super(64, SHA512_IV);
  }
};
var sha256 = sha256Wrap(
 _createHasher(() => new _SHA256(), oidNist(1)),
  SHA256_IV
);
var sha512 = sha512Wrap(
 _createHasher(() => new _SHA512(), oidNist(3)),
  SHA512_IV
);

function aarray(item, title, inner = () => {
}) {
  if (!Array.isArray(item))
    throw new TypeError(`"${title}" expected array, got type=${typeof item}`);
  for (let i = 0; i < item.length; i++)
    inner(item[i], `${title}[${i}]`);
  return item;
}
var abytes2 = (value, length, title) => abytes(value, length, title);
var anumber2 = anumber;
function aobject(value, title = "object") {
  if (value === null || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value) || Object.prototype.toString.call(value) !== "[object Object]")
    throw new TypeError(title === "object" ? "expected valid options object" : `"${title}" expected object, got type=${typeof value}`);
  return value;
}
var hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function _getOwnOption(options, key) {
  const o = options;
  if (hasOwn(o, key))
    return options[key];
  if (!(key in o))
    return void 0;
  for (let p = Object.getPrototypeOf(o); p !== null; p = Object.getPrototypeOf(p)) {
    if (!hasOwn(p, key))
      continue;
    if (p === Object.prototype)
      return void 0;
    throw new TypeError(`param "${String(key)}" is invalid: expected own property`);
  }
  return void 0;
}
function afunction(value, title) {
  if (typeof value !== "function")
    throw new TypeError(`"${title}" is invalid: expected function, got ${typeof value}`);
  return value;
}
var bytesToHex2 = bytesToHex;
var concatBytes2 = (...arrays) => concatBytes(...arrays);
var hexToBytes2 = (hex) => hexToBytes(hex);
var isBytes2 = isBytes;
var randomBytes2 = (bytesLength) => randomBytes(bytesLength);
var _0n = BigInt(0);
var _1n = BigInt(1);
var atitle2 = (title) => title ? `"${title}" ` : "";
function abool2(value, title = "") {
  if (typeof value !== "boolean")
    throw new TypeError(atitle2(title) + "expected boolean, got type=" + typeof value);
  return value;
}
function abignumber(n) {
  if (typeof n === "bigint") {
    if (!isPosBig(n))
      throw new RangeError("positive bigint expected, got " + n);
  } else
    anumber2(n);
  return n;
}
function asafenumber(value, title = "") {
  if (typeof value !== "number") {
    const prefix = title && `"${title}" `;
    throw new TypeError(prefix + "expected number, got type=" + typeof value);
  }
  if (!Number.isSafeInteger(value)) {
    const prefix = title && `"${title}" `;
    throw new RangeError(prefix + "expected safe integer, got " + value);
  }
}
function hexToNumber(hex) {
  if (typeof hex !== "string")
    throw new TypeError("hex string expected, got " + typeof hex);
  return hex === "" ? _0n : BigInt("0x" + hex);
}
function bytesToNumberBE(bytes) {
  return hexToNumber(bytesToHex(bytes));
}
function bytesToNumberLE(bytes) {
  return hexToNumber(bytesToHex(copyBytes(abytes(bytes)).reverse()));
}
function numberToBytesBE(n, len) {
  anumber(len);
  if (len === 0)
    throw new Error("zero output length is invalid");
  n = abignumber(n);
  const expectedLen = len * 2;
  const hex = n.toString(16);
  if (hex.length > expectedLen)
    throw new RangeError("number is too large");
  return hexToBytes(hex.padStart(expectedLen, "0"));
}
function numberToBytesLE(n, len) {
  return numberToBytesBE(n, len).reverse();
}
function copyBytes(bytes) {
  return Uint8Array.from(abytes2(bytes));
}
function isPosBig(n) {
  return typeof n === "bigint" && _0n <= n;
}
function inRange(n, min, max) {
  return isPosBig(n) && isPosBig(min) && isPosBig(max) && min <= n && n < max;
}
function aInRange(title, n, min, max) {
  if (!inRange(n, min, max))
    throw new RangeError("expected valid " + title + ": " + min + " <= n < " + max + ", got " + n);
}
function bitLen(n) {
  if (n < _0n)
    throw new Error("expected non-negative bigint, got " + n);
  return n === _0n ? 0 : n.toString(2).length;
}
var bitMask = (n) => {
  anumber2(n, "n");
  return (_1n << BigInt(n)) - _1n;
};
function validateObject(object, fields = {}, optFields = {}, title = "object") {
  aobject(object, title);
  aobject(fields, "fields");
  aobject(optFields, "optFields");
  function checkField(fieldName, expectedType, isOpt) {
    const label = title === "object" ? `param "${String(fieldName)}"` : `"${title}.${String(fieldName)}"`;
    let val;
    if (!isOpt && expectedType === "function") {
      val = object[fieldName];
    } else {
      try {
        val = _getOwnOption(object, fieldName);
      } catch {
        throw new TypeError(`${label} is invalid: expected own property`);
      }
    }
    if (isOpt && val === void 0)
      return;
    const current = typeof val;
    if (current !== expectedType || val === null)
      throw new TypeError(`${label} is invalid: expected ${expectedType}, got ${current}`);
  }
  const iter = (f, isOpt) => Object.entries(f).forEach(([k, v]) => checkField(k, v, isOpt));
  iter(fields, false);
  iter(optFields, true);
}

var _0n2 = BigInt(0);
var _1n2 = BigInt(1);
var _2n = BigInt(2);
var _3n = BigInt(3);
var _4n = BigInt(4);
var _5n = BigInt(5);
var _7n = BigInt(7);
var _8n = BigInt(8);
var _9n = BigInt(9);
var _15n = BigInt(15);
var _16n = BigInt(16);
var POW_WINDOWED_MIN = BigInt("0x10000000000000000");
function mod(a, b) {
  if (b <= _0n2)
    throw new Error("mod: expected positive modulus, got " + b);
  const result = a % b;
  return result >= _0n2 ? result : b + result;
}
function pow(num2, power, modulo) {
  if (modulo <= _1n2)
    throw new Error("pow: expected modulus > 1, got " + modulo);
  if (typeof power !== "bigint")
    throw new TypeError("invalid exponent: expected bigint, got " + typeof power);
  if (power < _0n2)
    throw new Error("invalid exponent, negatives unsupported");
  if (power === _0n2)
    return _1n2;
  if (power === _1n2)
    return num2;
  let d = num2 % modulo;
  if (d < _0n2)
    d += modulo;
  if (power < POW_WINDOWED_MIN) {
    let p2 = _1n2;
    while (power > _0n2) {
      if (power & _1n2)
        p2 = p2 * d % modulo;
      d = d * d % modulo;
      power >>= _1n2;
    }
    return p2;
  }
  const digits = [];
  while (power > _0n2) {
    digits.push(Number(power & _15n));
    power >>= _4n;
  }
  const table = new Array(16);
  table[0] = _1n2;
  table[1] = d;
  for (let i = 2; i < 16; i++)
    table[i] = table[i - 1] * d % modulo;
  let p = table[digits[digits.length - 1]];
  for (let w = digits.length - 2; w >= 0; w--) {
    p = p * p % modulo;
    p = p * p % modulo;
    p = p * p % modulo;
    p = p * p % modulo;
    const digit = digits[w];
    if (digit !== 0)
      p = p * table[digit] % modulo;
  }
  return p;
}
function pow2(x, power, modulo) {
  if (modulo <= _1n2)
    throw new Error("pow2: expected modulus > 1, got " + modulo);
  if (power < _0n2)
    throw new Error("pow2: expected non-negative exponent, got " + power);
  let res = x;
  while (power-- > _0n2) {
    res *= res;
    res %= modulo;
  }
  return res;
}
function invert(number, modulo) {
  if (number === _0n2)
    throw new Error("invert: expected non-zero number");
  if (modulo <= _1n2)
    throw new Error("invert: expected modulus > 1, got " + modulo);
  let a = mod(number, modulo);
  let b = modulo;
  let x = _0n2, u = _1n2;
  while (a !== _0n2) {
    const q = b / a;
    const r = b - a * q;
    const m = x - u * q;
    b = a, a = r, x = u, u = m;
  }
  const gcd = b;
  if (gcd !== _1n2)
    throw new Error("invert: does not exist");
  return mod(x, modulo);
}
function assertIsSquare(Fp2, root, n) {
  const F = Fp2;
  if (!F.eql(F.sqr(root), n))
    throw new Error("Cannot find square root");
}
function aoddModulus(order, fnName) {
  if ((order & _1n2) === _0n2)
    throw new Error(fnName + ": expected odd modulus, got " + order);
}
function sqrt3mod4(Fp2, n) {
  const F = Fp2;
  const p1div4 = (F.ORDER + _1n2) / _4n;
  const root = F.pow(n, p1div4);
  assertIsSquare(F, root, n);
  return root;
}
function sqrt5mod8(Fp2, n) {
  const F = Fp2;
  const p5div8 = (F.ORDER - _5n) / _8n;
  const n2 = F.mul(n, _2n);
  const v = F.pow(n2, p5div8);
  const nv = F.mul(n, v);
  const i = F.mul(F.mul(nv, _2n), v);
  const root = F.mul(nv, F.sub(i, F.ONE));
  assertIsSquare(F, root, n);
  return root;
}
function sqrt9mod16(P) {
  const Fp_ = Field(P);
  const tn = tonelliShanks(P);
  const c1 = tn(Fp_, Fp_.neg(Fp_.ONE));
  const c2 = tn(Fp_, c1);
  const c3 = tn(Fp_, Fp_.neg(c1));
  const c4 = (P + _7n) / _16n;
  return ((Fp2, n) => {
    const F = Fp2;
    let tv1 = F.pow(n, c4);
    let tv2 = F.mul(tv1, c1);
    const tv3 = F.mul(tv1, c2);
    const tv4 = F.mul(tv1, c3);
    const e1 = F.eql(F.sqr(tv2), n);
    const e2 = F.eql(F.sqr(tv3), n);
    tv1 = F.cmov(tv1, tv2, e1);
    tv2 = F.cmov(tv4, tv3, e2);
    const e3 = F.eql(F.sqr(tv2), n);
    const root = F.cmov(tv1, tv2, e3);
    assertIsSquare(F, root, n);
    return root;
  });
}
function tonelliShanks(P) {
  if (P < _3n)
    throw new Error("sqrt is not defined for small field");
  aoddModulus(P, "tonelliShanks");
  let Q = P - _1n2;
  let S = 0;
  while (Q % _2n === _0n2) {
    Q /= _2n;
    S++;
  }
  let Z = _2n;
  const _Fp = Field(P);
  while (FpLegendre(_Fp, Z) === 1) {
    if (Z++ > 1e3)
      throw new Error("Cannot find square root: probably non-prime P");
  }
  if (S === 1)
    return sqrt3mod4;
  let cc = _Fp.pow(Z, Q);
  const Q1div2 = (Q + _1n2) / _2n;
  return function tonelliSlow(Fp2, n) {
    const F = Fp2;
    if (F.is0(n))
      return n;
    if (FpLegendre(F, n) !== 1)
      throw new Error("Cannot find square root");
    let M = S;
    let c = F.mul(F.ONE, cc);
    let t = F.pow(n, Q);
    let R = F.pow(n, Q1div2);
    while (!F.eql(t, F.ONE)) {
      if (F.is0(t))
        throw new Error("Cannot find square root: probably non-prime P");
      let i = 1;
      let t_tmp = F.sqr(t);
      while (!F.eql(t_tmp, F.ONE)) {
        i++;
        t_tmp = F.sqr(t_tmp);
        if (i === M)
          throw new Error("Cannot find square root");
      }
      const exponent = _1n2 << BigInt(M - i - 1);
      const b = F.pow(c, exponent);
      M = i;
      c = F.sqr(b);
      t = F.mul(t, c);
      R = F.mul(R, b);
    }
    return R;
  };
}
function FpSqrt(P) {
  aoddModulus(P, "Fp.sqrt");
  if (P % _4n === _3n)
    return sqrt3mod4;
  if (P % _8n === _5n)
    return sqrt5mod8;
  if (P % _16n === _9n)
    return sqrt9mod16(P);
  return tonelliShanks(P);
}
var isNegativeLE = (num2, modulo) => (mod(num2, modulo) & _1n2) === _1n2;
var FIELD_FIELDS = [
  "create",
  "isValid",
  "is0",
  "neg",
  "inv",
  "sqrt",
  "sqr",
  "eql",
  "add",
  "sub",
  "mul",
  "pow",
  "div",
  "addN",
  "subN",
  "mulN",
  "sqrN"
];
function validateField(field) {
  aobject(field, "field");
  if (typeof field.ORDER !== "bigint")
    throw new TypeError('param "ORDER" is invalid: expected bigint, got ' + typeof field.ORDER);
  asafenumber(field.BYTES, "BYTES");
  asafenumber(field.BITS, "BITS");
  for (const name of FIELD_FIELDS)
    afunction(field[name], "field." + name);
  if (field.BYTES < 1 || field.BITS < 1)
    throw new Error("invalid field: expected BYTES/BITS > 0");
  if (field.ORDER <= _1n2)
    throw new Error("invalid field: expected ORDER > 1, got " + field.ORDER);
  return field;
}
function FpInvertBatch(Fp2, nums, passZero = false) {
  validateField(Fp2);
  aarray(nums, "nums");
  abool2(passZero, "passZero");
  const F = Fp2;
  const inverted = new Array(nums.length).fill(passZero ? F.ZERO : void 0);
  const multipliedAcc = nums.reduce((acc, num2, i) => {
    if (F.is0(num2))
      return acc;
    inverted[i] = acc;
    return F.mul(acc, num2);
  }, F.ONE);
  const invertedAcc = F.inv(multipliedAcc);
  nums.reduceRight((acc, num2, i) => {
    if (F.is0(num2))
      return acc;
    inverted[i] = F.mul(acc, inverted[i]);
    return F.mul(acc, num2);
  }, invertedAcc);
  return inverted;
}
function FpLegendre(Fp2, n) {
  validateField(Fp2);
  const F = Fp2;
  aoddModulus(F.ORDER, "FpLegendre");
  const p1mod2 = (F.ORDER - _1n2) / _2n;
  const powered = F.pow(n, p1mod2);
  const yes = F.eql(powered, F.ONE);
  const zero = F.eql(powered, F.ZERO);
  const no = F.eql(powered, F.neg(F.ONE));
  if (!yes && !zero && !no)
    throw new Error("invalid Legendre symbol result");
  return yes ? 1 : zero ? 0 : -1;
}
function nLength(n, nBitLength) {
  if (nBitLength !== void 0)
    anumber2(nBitLength);
  if (n <= _0n2)
    throw new Error("invalid n length: expected positive n, got " + n);
  if (nBitLength !== void 0 && nBitLength < 1)
    throw new Error("invalid n length: expected positive bit length, got " + nBitLength);
  const bits = bitLen(n);
  if (nBitLength !== void 0 && nBitLength < bits)
    throw new Error(`invalid n length: expected nBitLength (${nBitLength}) >= bitLen(n) (${bits})`);
  const _nBitLength = nBitLength !== void 0 ? nBitLength : bits;
  const nByteLength = Math.ceil(_nBitLength / 8);
  return { nBitLength: _nBitLength, nByteLength };
}
var FIELD_SQRT = new WeakMap();
var _Field = class {
  ORDER;
  BITS;
  BYTES;
  isLE;
  ZERO = _0n2;
  ONE = _1n2;
  _lengths;
  _mod;
  constructor(ORDER, opts = {}) {
    if (ORDER <= _1n2)
      throw new Error("invalid field: expected ORDER > 1, got " + ORDER);
    let _nbitLength = void 0;
    this.isLE = false;
    validateObject(opts, {}, {
      BITS: "number",
      sqrt: "function",
      isLE: "boolean",
      allowedLengths: "object",
      modFromBytes: "boolean"
    });
    const BITS = _getOwnOption(opts, "BITS");
    const sqrt = _getOwnOption(opts, "sqrt");
    const isLE2 = _getOwnOption(opts, "isLE");
    const allowedLengths = _getOwnOption(opts, "allowedLengths");
    const modFromBytes = _getOwnOption(opts, "modFromBytes");
    if (typeof BITS === "number")
      _nbitLength = BITS;
    if (typeof sqrt === "function")
      Object.defineProperty(this, "sqrt", { value: sqrt, enumerable: true });
    if (typeof isLE2 === "boolean")
      this.isLE = isLE2;
    if (allowedLengths)
      this._lengths = Object.freeze(allowedLengths.slice());
    if (typeof modFromBytes === "boolean")
      this._mod = modFromBytes;
    const { nBitLength, nByteLength } = nLength(ORDER, _nbitLength);
    if (nByteLength > 2048)
      throw new Error("invalid field: expected ORDER of <= 2048 bytes");
    this.ORDER = ORDER;
    this.BITS = nBitLength;
    this.BYTES = nByteLength;
    Object.freeze(this);
  }
  create(num2) {
    return mod(num2, this.ORDER);
  }
  isValid(num2) {
    if (typeof num2 !== "bigint")
      throw new TypeError("invalid field element: expected bigint, got " + typeof num2);
    return _0n2 <= num2 && num2 < this.ORDER;
  }
  is0(num2) {
    return num2 === _0n2;
  }
  isValidNot0(num2) {
    return !this.is0(num2) && this.isValid(num2);
  }
  isOdd(num2) {
    return (num2 & _1n2) === _1n2;
  }
  neg(num2) {
    return mod(-num2, this.ORDER);
  }
  eql(lhs, rhs) {
    return lhs === rhs;
  }
  sqr(num2) {
    return mod(num2 * num2, this.ORDER);
  }
  add(lhs, rhs) {
    return mod(lhs + rhs, this.ORDER);
  }
  sub(lhs, rhs) {
    return mod(lhs - rhs, this.ORDER);
  }
  mul(lhs, rhs) {
    return mod(lhs * rhs, this.ORDER);
  }
  pow(num2, power) {
    return pow(num2, power, this.ORDER);
  }
  div(lhs, rhs) {
    return mod(lhs * invert(rhs, this.ORDER), this.ORDER);
  }
  sqrN(num2) {
    return num2 * num2;
  }
  addN(lhs, rhs) {
    return lhs + rhs;
  }
  subN(lhs, rhs) {
    return lhs - rhs;
  }
  mulN(lhs, rhs) {
    return lhs * rhs;
  }
  inv(num2) {
    return invert(num2, this.ORDER);
  }
  sqrt(num2) {
    let sqrt = FIELD_SQRT.get(this);
    if (!sqrt)
      FIELD_SQRT.set(this, sqrt = FpSqrt(this.ORDER));
    return sqrt(this, num2);
  }
  toBytes(num2) {
    return this.isLE ? numberToBytesLE(num2, this.BYTES) : numberToBytesBE(num2, this.BYTES);
  }
  fromBytes(bytes, skipValidation = false) {
    abytes2(bytes);
    abool2(skipValidation, "skipValidation");
    const { _lengths: allowedLengths, BYTES, isLE: isLE2, ORDER, _mod: modFromBytes } = this;
    if (allowedLengths) {
      if (bytes.length < 1 || !allowedLengths.includes(bytes.length) || bytes.length > BYTES) {
        throw new Error("Field.fromBytes: expected " + allowedLengths + " bytes, got " + bytes.length);
      }
      const padded = new Uint8Array(BYTES);
      padded.set(bytes, isLE2 ? 0 : padded.length - bytes.length);
      bytes = padded;
    }
    if (bytes.length !== BYTES)
      throw new Error("Field.fromBytes: expected " + BYTES + " bytes, got " + bytes.length);
    let scalar = isLE2 ? bytesToNumberLE(bytes) : bytesToNumberBE(bytes);
    if (modFromBytes)
      scalar = mod(scalar, ORDER);
    if (!skipValidation) {
      if (!this.isValid(scalar))
        throw new Error("invalid field element: outside of range 0..ORDER");
    }
    return scalar;
  }
  invertBatch(lst) {
    return FpInvertBatch(this, lst, true);
  }
  cmov(a, b, condition) {
    abool2(condition, "condition");
    return condition ? b : a;
  }
};
function Field(ORDER, opts = {}) {
  Object.freeze(_Field.prototype);
  return new _Field(ORDER, opts);
}

var _0n3 = BigInt(0);
var _1n3 = BigInt(1);
var _4n2 = BigInt(4);
var BLIND_BYTES = 16;
var BLIND_BITS = 128;
var FW_WINDOW = 5;
var TABLE_BYTES_MAX = (() => 2 ** 31)();
function validatePointCons(Point) {
  const pc = Point;
  if (typeof pc !== "function")
    throw new TypeError('"Point" expected constructor, got type=' + typeof Point);
  afunction(pc.fromAffine, "Point.fromAffine");
  afunction(pc.fromBytes, "Point.fromBytes");
  afunction(pc.fromHex, "Point.fromHex");
  aobject(pc.BASE, "Point.BASE");
  aobject(pc.ZERO, "Point.ZERO");
  validateField(pc.Fp);
  validateField(pc.Fn);
}
function normalizeZ(c, points) {
  validatePointCons(c);
  validateMSMPoints(points, c);
  const invertedZs = FpInvertBatch(c.Fp, points.map((p) => p.Z));
  return points.map((p, i) => c.fromAffine(p.toAffine(invertedZs[i])));
}
function validateW(W, bits, min = 1) {
  anumber2(W, "windowSize");
  if (W < min || W > bits)
    throw new RangeError("invalid window size, expected [" + min + ".." + bits + "], got W=" + W);
}
function validateTableBytes(numPoints, fpBytes) {
  const bytes = numPoints * (4 * fpBytes + 128);
  if (bytes > TABLE_BYTES_MAX)
    throw new RangeError("invalid window size: table would need ~" + Math.ceil(bytes / 2 ** 20) + " MiB, max " + TABLE_BYTES_MAX / 2 ** 20 + " MiB");
}
function probeRandomBytes(randomBytes4, length) {
  if (randomBytes4 === void 0)
    return void 0;
  afunction(randomBytes4, "randomBytes");
  try {
    const probe = randomBytes4(length);
    if (!isBytes2(probe) || probe.length !== length)
      return void 0;
  } catch {
    return void 0;
  }
  return randomBytes4;
}
function validateMSMPoints(points, c) {
  aarray(points, "points");
  points.forEach((p, i) => {
    if (!(p instanceof c))
      throw new Error("invalid point at index " + i);
  });
}
function validateMSMScalars(scalars, field, maxScalar) {
  if (!Array.isArray(scalars))
    throw new Error("array of scalars expected");
  scalars.forEach((s, i) => {
    const ok = maxScalar === void 0 ? field.isValid(s) : isPosBig(s) && s < maxScalar;
    if (!ok)
      throw new Error("invalid scalar at index " + i);
  });
}
var pointWindowSizes = new WeakMap();
function getWindowSize(P) {
  return pointWindowSizes.get(P) || 1;
}
function oddMultiples(p, size) {
  const dbl = p.double();
  const t = [p];
  for (let j = 1; j < size; j++)
    t.push(t[j - 1].add(dbl));
  return t;
}
function wnafDigits(n, W) {
  const size = 2 ** W;
  const half = size / 2;
  const mask = BigInt(size - 1);
  const d = [];
  while (n > _0n3) {
    let w = 0;
    if (n & _1n3) {
      w = Number(n & mask);
      if (w >= half)
        w -= size;
      n -= BigInt(w);
    }
    d.push(w);
    n >>= _1n3;
  }
  return d;
}
function signedWindowDigits(n, W, windows) {
  const size = 2 ** W;
  const half = size / 2;
  const mask = BigInt(size - 1);
  const shiftBy = BigInt(W);
  const d = [];
  for (let w = 0; w < windows; w++) {
    let v = Number(n & mask);
    n >>= shiftBy;
    if (v > half) {
      v -= size;
      n += _1n3;
    }
    d.push(v);
  }
  if (n !== _0n3)
    throw new Error("invalid wnaf");
  return d;
}
function wnafWalk(zero, tables, digits) {
  let max = 0;
  for (const d of digits)
    max = Math.max(max, d.length);
  let acc = zero;
  for (let bit = max - 1; bit >= 0; bit--) {
    if (bit !== max - 1)
      acc = acc.double();
    for (let i = 0; i < digits.length; i++) {
      const w = digits[i][bit];
      if (w) {
        const item = tables[i][Math.abs(w) - 1 >> 1];
        acc = acc.add(w < 0 ? item.negate() : item);
      }
    }
  }
  return acc;
}
var ScalarMultiplier = class {
  Point;
  BASE;
  ZERO;
  randomBytes;
  wnafPrecomputes = new WeakMap();
  baseCanBeBlinded;
  bits;
  constructor(Point, randomBytes4) {
    validatePointCons(Point);
    this.randomBytes = probeRandomBytes(randomBytes4, BLIND_BYTES);
    this.Point = Point;
    this.BASE = Point.BASE;
    this.ZERO = Point.ZERO;
    this.bits = Point.Fn.BITS;
  }
  buildWnafTable(point, W, bits) {
    const windows = Math.ceil(bits / W) + 1;
    const half = 2 ** (W - 1);
    const comp = [];
    let base = point;
    for (let w = 0; w < windows; w++) {
      let acc = base;
      for (let i = 0; i < half; i++) {
        comp.push(acc);
        acc = acc.add(base);
      }
      base = comp[comp.length - 1].double();
    }
    return { W, bits, windows, comp };
  }
  wnafCachedCT(precomputes, n) {
    const { W, windows, comp } = precomputes;
    const half = 2 ** (W - 1);
    const digits = signedWindowDigits(n, W, windows);
    let p = this.ZERO;
    let f = this.BASE;
    for (let w = 0; w < windows; w++) {
      const digit = digits[w];
      const start = w * half;
      const idx = Math.abs(digit) - 1;
      let sel = comp[start];
      for (let i = 1; i < half; i++)
        sel = i === idx ? comp[start + i] : sel;
      const neg = sel.negate();
      if (digit === 0)
        f = f.add(comp[start]);
      else
        p = p.add(digit < 0 ? neg : sel);
    }
    return { p, f };
  }
  getWnafPrecomputes(W, point, bits, transform) {
    let entries = this.wnafPrecomputes.get(point);
    let comp = entries?.find((entry) => entry.W === W && entry.bits === bits);
    if (!comp) {
      comp = this.buildWnafTable(point, W, bits);
      if (typeof transform === "function")
        comp = { ...comp, comp: transform(comp.comp) };
      if (!entries) {
        entries = [];
        this.wnafPrecomputes.set(point, entries);
      }
      entries.push(comp);
    }
    return comp;
  }
  assertPoint(point) {
    if (!(point instanceof this.Point))
      throw new TypeError('"point" expected Point instance, got type=' + typeof point);
  }
  validateMulInput(point, scalar) {
    this.assertPoint(point);
    if (!inRange(scalar, _1n3, this.Point.Fn.ORDER))
      throw new Error("invalid scalar");
  }
  runCT(point, n, bits, transform) {
    const W = getWindowSize(point);
    if (W === 1)
      return this.fixedWindowCT(point, n, bits);
    return this.wnafCachedCT(this.getWnafPrecomputes(W, point, bits, transform), n);
  }
  mulCT(point, scalar, transform) {
    this.validateMulInput(point, scalar);
    return this.runCT(point, scalar, this.bits, transform);
  }
  mulCTBlinded(point, scalar, transform) {
    this.validateMulInput(point, scalar);
    if (this.randomBytes === void 0)
      throw new Error("randomBytes is required for scalar blinding");
    const bits = this.Point.Fn.BITS + BLIND_BITS;
    const blind = this.randomBytes(BLIND_BYTES);
    if (!isBytes2(blind) || blind.length !== BLIND_BYTES)
      throw new Error("randomBytes returned invalid byte array");
    blind[0] = blind[0] & 63 | 128;
    const n = scalar + bytesToNumberBE(blind) * this.Point.Fn.ORDER;
    return this.runCT(point, n, bits, transform);
  }
  fixedWindowCT(point, n, bits) {
    const W = FW_WINDOW;
    const size = 1 << W;
    const mask = bitMask(W);
    const table = new Array(size);
    table[0] = this.ZERO;
    for (let i = 1; i < size; i++)
      table[i] = table[i - 1].add(point);
    const windows = Math.ceil(bits / W);
    let acc = this.ZERO;
    for (let window = windows - 1; window >= 0; window--) {
      if (window !== windows - 1)
        for (let d = 0; d < W; d++)
          acc = acc.double();
      const digit = Number(n >> BigInt(window * W) & mask);
      let sel = table[0];
      for (let i = 1; i < size; i++)
        sel = i === digit ? table[i] : sel;
      acc = acc.add(sel);
    }
    return { p: acc, f: acc };
  }
  shouldBlind(point, cofactor) {
    if (this.randomBytes === void 0)
      return false;
    if (cofactor === _1n3)
      return true;
    if (point !== this.BASE)
      return false;
    if (this.baseCanBeBlinded === void 0)
      this.baseCanBeBlinded = this.mulUnsafe(this.BASE, this.Point.Fn.ORDER).is0();
    return this.baseCanBeBlinded;
  }
  mulSecret(point, scalar, cofactor, transform) {
    return this.shouldBlind(point, cofactor) ? this.mulCTBlinded(point, scalar, transform) : this.mulCT(point, scalar, transform);
  }
  mulUnsafe(point, scalar, transform) {
    this.assertPoint(point);
    if (!isPosBig(scalar))
      throw new Error("invalid scalar");
    const W = getWindowSize(point);
    if (W === 1 || scalar >= this.Point.Fn.ORDER)
      return mulAddUnsafe(this.Point, [point], [scalar], true);
    const precomputes = this.getWnafPrecomputes(W, point, this.bits, transform);
    return this.wnafCachedCT(precomputes, scalar).p;
  }
  setWindowSize(point, W) {
    this.assertPoint(point);
    validateW(W, this.bits);
    const windows = Math.ceil((this.bits + BLIND_BITS) / W) + 1;
    validateTableBytes(windows * 2 ** (W - 1), this.Point.Fp.BYTES);
    pointWindowSizes.set(point, W);
    this.wnafPrecomputes.delete(point);
  }
  hasWindowSize(point) {
    return getWindowSize(point) !== 1;
  }
};
function mulAddUnsafe(c, points, scalars, allowOversized = false) {
  validatePointCons(c);
  validateMSMPoints(points, c);
  abool2(allowOversized, "allowOversized");
  validateMSMScalars(scalars, c.Fn, allowOversized ? c.Fn.ORDER ** _4n2 : void 0);
  if (points.length !== scalars.length)
    throw new Error("arrays of points and scalars must have equal length");
  const tables = points.map((p) => oddMultiples(p, 4));
  const digits = scalars.map((n) => wnafDigits(n, 4));
  return wnafWalk(c.ZERO, tables, digits);
}
function createField(order, field, isLE2) {
  if (field) {
    if (field.ORDER !== order)
      throw new Error("Field.ORDER must match order: Fp == p, Fn == n");
    validateField(field);
    return field;
  } else {
    return Field(order, { isLE: isLE2 });
  }
}
function createCurveFields(type, CURVE, curveOpts = {}, FpFnLE) {
  if (type !== "weierstrass" && type !== "edwards")
    throw new Error('expected curve type "weierstrass" or "edwards"');
  if (FpFnLE === void 0)
    FpFnLE = type === "edwards";
  if (!CURVE || typeof CURVE !== "object")
    throw new Error(`expected valid ${type} CURVE object`);
  validateObject(curveOpts);
  const _b = type === "weierstrass" ? "b" : "d";
  const own = {};
  for (const p of ["p", "n", "h", "Gx", "Gy", "a", _b]) {
    const val = _getOwnOption(CURVE, p);
    if (val !== void 0)
      own[p] = val;
  }
  for (const p of ["p", "n", "h"]) {
    const val = own[p];
    if (!(isPosBig(val) && val !== _0n3))
      throw new Error(`CURVE.${p} must be positive bigint`);
  }
  const Fp2 = createField(own.p, _getOwnOption(curveOpts, "Fp"), FpFnLE);
  const Fn = createField(own.n, _getOwnOption(curveOpts, "Fn"), FpFnLE);
  for (const p of ["Gx", "Gy", "a", _b]) {
    if (!Fp2.isValid(own[p]))
      throw new Error(`CURVE.${p} must be valid field element of CURVE.Fp`);
  }
  CURVE = Object.freeze({ ...CURVE, ...own });
  return { CURVE, Fp: Fp2, Fn };
}
function createKeygen(randomSecretKey, getPublicKey) {
  return function keygen(seed) {
    const secretKey = randomSecretKey(seed);
    return { secretKey, publicKey: getPublicKey(secretKey) };
  };
}

var _0n4 = BigInt(0);
var _1n4 = BigInt(1);
var _2n2 = BigInt(2);
var _4n3 = BigInt(4);
var _8n2 = BigInt(8);
function isEdValidXY(Fp2, CURVE, x, y) {
  const x2 = Fp2.sqr(x);
  const y2 = Fp2.sqr(y);
  const left = Fp2.add(Fp2.mul(CURVE.a, x2), y2);
  const right = Fp2.add(Fp2.ONE, Fp2.mul(CURVE.d, Fp2.mul(x2, y2)));
  return Fp2.eql(left, right);
}
function edwards(params, extraOpts = {}) {
  validateObject(extraOpts, {}, { FpFnLE: "boolean" }, "extraOpts");
  const opts = extraOpts;
  const validated = createCurveFields("edwards", params, opts, _getOwnOption(opts, "FpFnLE"));
  const { Fp: Fp2, Fn } = validated;
  let CURVE = validated.CURVE;
  const { h: cofactor } = CURVE;
  if (FpLegendre(Fp2, CURVE.a) !== 1)
    throw new Error("edwards: CURVE.a must be a square in Fp for complete addition formulas");
  if (FpLegendre(Fp2, CURVE.d) !== -1)
    throw new Error("edwards: CURVE.d must be a non-square in Fp for complete addition formulas");
  validateObject(opts, {}, { uvRatio: "function", randomBytes: "function" });
  const randomBytes4 = _getOwnOption(opts, "randomBytes") ?? randomBytes2;
  const uvRatioOpt = _getOwnOption(opts, "uvRatio");
  const MASK = _2n2 << BigInt(Fp2.BYTES * 8) - _1n4;
  if (!Fp2.isLE)
    throw new RangeError("edwards: Fp must be little-endian");
  if (Fp2.ORDER >= MASK >> _1n4)
    throw new RangeError("edwards: Fp needs a spare top bit for the sign of x, use wider Fp");
  function isOdd(n) {
    if (!Fp2.isOdd)
      throw new Error("Field does not have .isOdd()");
    return Fp2.isOdd(n);
  }
  const uvRatio2 = uvRatioOpt === void 0 ? (u, v) => {
    try {
      return { isValid: true, value: Fp2.sqrt(Fp2.div(u, v)) };
    } catch (e) {
      return { isValid: false, value: _0n4 };
    }
  } : uvRatioOpt;
  if (!isEdValidXY(Fp2, CURVE, CURVE.Gx, CURVE.Gy))
    throw new Error("bad curve params: generator point");
  const mulA = Fp2.eql(CURVE.a, Fp2.neg(Fp2.ONE)) ? (x) => Fp2.neg(x) : Fp2.eql(CURVE.a, Fp2.ONE) ? (x) => x : (x) => Fp2.mul(CURVE.a, x);
  function acoord(title, n, banZero = false) {
    const min = banZero ? _1n4 : _0n4;
    aInRange("coordinate " + title, n, min, Fp2.ORDER);
    return n;
  }
  function aedpoint(other) {
    if (!(other instanceof Point))
      throw new Error("EdwardsPoint expected");
  }
  class Point {
    static BASE = new Point(CURVE.Gx, CURVE.Gy, Fp2.ONE, Fp2.mul(CURVE.Gx, CURVE.Gy));
    static ZERO = new Point(Fp2.ZERO, Fp2.ONE, Fp2.ONE, Fp2.ZERO);
    static Fp = Fp2;
    static Fn = Fn;
    X;
    Y;
    Z;
    T;
    constructor(X, Y, Z, T) {
      this.X = acoord("x", X);
      this.Y = acoord("y", Y);
      this.Z = acoord("z", Z, true);
      this.T = acoord("t", T);
      Object.freeze(this);
    }
    static CURVE() {
      return CURVE;
    }
    static fromAffine(p) {
      if (p instanceof Point)
        throw new Error("extended point not allowed");
      const { x, y } = p || {};
      acoord("x", x);
      acoord("y", y);
      return new Point(x, y, Fp2.ONE, Fp2.mul(x, y));
    }
    static fromBytes(bytes, zip215 = false) {
      const len = Fp2.BYTES;
      const { a, d } = CURVE;
      bytes = copyBytes(abytes2(bytes, len, "point"));
      abool2(zip215, "zip215");
      const normed = copyBytes(bytes);
      const lastByte = bytes[len - 1];
      normed[len - 1] = lastByte & ~128;
      const y = bytesToNumberLE(normed);
      const max = zip215 ? MASK : Fp2.ORDER;
      aInRange("point.y", y, _0n4, max);
      const y2 = Fp2.sqr(y);
      const u = Fp2.sub(y2, Fp2.ONE);
      const v = Fp2.sub(Fp2.mulN(d, y2), a);
      let { isValid, value: x } = uvRatio2(u, v);
      if (!isValid)
        throw new RangeError("bad point: invalid y coordinate");
      const isXOdd = isOdd(x);
      const isLastByteOdd = (lastByte & 128) !== 0;
      if (!zip215 && Fp2.is0(x) && isLastByteOdd)
        throw new RangeError("bad point: x=0 and x_0=1");
      if (isLastByteOdd !== isXOdd)
        x = Fp2.neg(x);
      return Point.fromAffine({ x, y: zip215 ? Fp2.create(y) : y });
    }
    static fromHex(hex, zip215 = false) {
      return Point.fromBytes(hexToBytes2(hex), zip215);
    }
    get x() {
      return this.toAffine().x;
    }
    get y() {
      return this.toAffine().y;
    }
    precompute(windowSize = 6, isLazy = true) {
      abool2(isLazy, "isLazy");
      wnaf.setWindowSize(this, windowSize);
      if (!isLazy)
        this.multiply(_2n2);
      return this;
    }
    assertValidity() {
      const p = this;
      const { a, d } = CURVE;
      if (p.is0())
        throw new RangeError("bad point: ZERO");
      const { X, Y, Z, T } = p;
      const X2 = Fp2.sqr(X);
      const Y2 = Fp2.sqr(Y);
      const Z2 = Fp2.sqr(Z);
      const Z4 = Fp2.sqr(Z2);
      const aX2 = Fp2.mul(X2, a);
      const left = Fp2.mul(Fp2.add(aX2, Y2), Z2);
      const right = Fp2.add(Z4, Fp2.mul(d, Fp2.mul(X2, Y2)));
      if (!Fp2.eql(left, right))
        throw new RangeError("bad point: equation left != right (1)");
      const XY = Fp2.mul(X, Y);
      const ZT = Fp2.mul(Z, T);
      if (!Fp2.eql(XY, ZT))
        throw new RangeError("bad point: equation left != right (2)");
    }
    equals(other) {
      aedpoint(other);
      const { X: X1, Y: Y1, Z: Z1 } = this;
      const { X: X2, Y: Y2, Z: Z2 } = other;
      const X1Z2 = Fp2.mul(X1, Z2);
      const X2Z1 = Fp2.mul(X2, Z1);
      const Y1Z2 = Fp2.mul(Y1, Z2);
      const Y2Z1 = Fp2.mul(Y2, Z1);
      return Fp2.eql(X1Z2, X2Z1) && Fp2.eql(Y1Z2, Y2Z1);
    }
    is0() {
      return this.equals(Point.ZERO);
    }
    negate() {
      return new Point(Fp2.neg(this.X), this.Y, this.Z, Fp2.neg(this.T));
    }
    double() {
      const { X: X1, Y: Y1, Z: Z1 } = this;
      const A = Fp2.sqr(X1);
      const B = Fp2.sqr(Y1);
      const C = Fp2.mul(Fp2.sqr(Z1), _2n2);
      const D = mulA(A);
      const x1y1 = Fp2.addN(X1, Y1);
      const E = Fp2.sub(Fp2.subN(Fp2.sqr(x1y1), A), B);
      const G = Fp2.addN(D, B);
      const F = Fp2.subN(G, C);
      const H = Fp2.subN(D, B);
      const X3 = Fp2.mul(E, F);
      const Y3 = Fp2.mul(G, H);
      const T3 = Fp2.mul(E, H);
      const Z3 = Fp2.mul(F, G);
      return new Point(X3, Y3, Z3, T3);
    }
    add(other) {
      aedpoint(other);
      const { d } = CURVE;
      const { X: X1, Y: Y1, Z: Z1, T: T1 } = this;
      const { X: X2, Y: Y2, Z: Z2, T: T2 } = other;
      const A = Fp2.mul(X1, X2);
      const B = Fp2.mul(Y1, Y2);
      const C = Fp2.mul(Fp2.mulN(T1, d), T2);
      const D = Fp2.mul(Z1, Z2);
      const E = Fp2.sub(Fp2.subN(Fp2.mulN(Fp2.addN(X1, Y1), Fp2.addN(X2, Y2)), A), B);
      const F = Fp2.subN(D, C);
      const G = Fp2.addN(D, C);
      const H = Fp2.sub(B, mulA(A));
      const X3 = Fp2.mul(E, F);
      const Y3 = Fp2.mul(G, H);
      const T3 = Fp2.mul(E, H);
      const Z3 = Fp2.mul(F, G);
      return new Point(X3, Y3, Z3, T3);
    }
    subtract(other) {
      aedpoint(other);
      return this.add(other.negate());
    }
    multiply(scalar) {
      if (!Fn.isValidNot0(scalar))
        throw new RangeError("invalid scalar: expected 1 <= sc < curve.n");
      const { p, f } = wnaf.mulSecret(this, scalar, cofactor, normalize);
      return normalize([p, f])[0];
    }
    multiplyUnsafe(scalar) {
      if (!Fn.isValid(scalar))
        throw new RangeError("invalid scalar: expected 0 <= sc < curve.n");
      if (scalar === _0n4)
        return Point.ZERO;
      if (this.is0() || scalar === _1n4)
        return this;
      return wnaf.mulUnsafe(this, scalar, normalize);
    }
    isSmallOrder() {
      return this.clearCofactor().is0();
    }
    isTorsionFree() {
      return wnaf.mulUnsafe(this, CURVE.n).is0();
    }
    toAffine(invertedZ) {
      const p = this;
      let iz = invertedZ;
      if (iz != null && typeof iz !== "bigint")
        throw new TypeError('"invertedZ" expected bigint, got type=' + typeof iz);
      const { X, Y, Z } = p;
      const is0 = p.is0();
      if (iz == null)
        iz = is0 ? Fp2.create(_8n2) : Fp2.inv(Z);
      const x = Fp2.mul(X, iz);
      const y = Fp2.mul(Y, iz);
      const zz = Fp2.mul(Z, iz);
      if (is0)
        return { x: Fp2.ZERO, y: Fp2.ONE };
      if (!Fp2.eql(zz, Fp2.ONE))
        throw new Error("invZ was invalid");
      return { x, y };
    }
    clearCofactor() {
      if (cofactor === _1n4)
        return this;
      if (cofactor === _2n2)
        return this.double();
      if (cofactor === _4n3)
        return this.double().double();
      if (cofactor === _8n2)
        return this.double().double().double();
      return this.multiplyUnsafe(cofactor);
    }
    toBytes() {
      const { x, y } = this.toAffine();
      const bytes = Fp2.toBytes(y);
      bytes[bytes.length - 1] |= isOdd(x) ? 128 : 0;
      return bytes;
    }
    toHex() {
      return bytesToHex2(this.toBytes());
    }
    toString() {
      return `<Point ${this.is0() ? "ZERO" : this.toHex()}>`;
    }
  }
  const normalize = (points) => normalizeZ(Point, points);
  const wnaf = new ScalarMultiplier(Point, randomBytes4);
  if (wnaf.bits >= 6)
    Point.BASE.precompute(6);
  Object.freeze(Point.prototype);
  Object.freeze(Point);
  return Point;
}
function eddsa(Point, cHash, eddsaOpts = {}) {
  validatePointCons(Point);
  if (typeof cHash !== "function")
    throw new Error('"hash" function param is required');
  const hash = cHash;
  const opts = eddsaOpts;
  validateObject(opts, {}, {
    adjustScalarBytes: "function",
    randomBytes: "function",
    domain: "function",
    prehash: "function",
    zip215: "boolean",
    mapToCurve: "function",
    toMontgomery: "function",
    toMontgomerySecret: "function"
  });
  const prehash = _getOwnOption(opts, "prehash");
  const { BASE, Fp: Fp2, Fn } = Point;
  if (!Fn.isLE)
    throw new RangeError("eddsa: Fn must be little-endian");
  const outputLen = hash.outputLen;
  const expectedLen = 2 * Fp2.BYTES;
  if (outputLen !== void 0) {
    asafenumber(outputLen, "hash.outputLen");
    if (outputLen !== expectedLen)
      throw new Error(`hash.outputLen must be ${expectedLen}, got ${outputLen}`);
  }
  const randomBytes4 = _getOwnOption(opts, "randomBytes") ?? randomBytes2;
  const toMontgomery2 = _getOwnOption(opts, "toMontgomery");
  const toMontgomerySecret2 = _getOwnOption(opts, "toMontgomerySecret");
  const adjustScalarBytesOpt = _getOwnOption(opts, "adjustScalarBytes");
  const adjustScalarBytes2 = adjustScalarBytesOpt === void 0 ? (bytes) => bytes : adjustScalarBytesOpt;
  const domainOpt = _getOwnOption(opts, "domain");
  const domain = domainOpt === void 0 ? (data, ctx, phflag) => {
    abool2(phflag, "phflag");
    if (ctx.length || phflag)
      throw new Error("Contexts/pre-hash are not supported");
    return data;
  } : domainOpt;
  function modN_LE(hash2) {
    return Fn.create(bytesToNumberLE(hash2));
  }
  function getPrivateScalar(key) {
    const len = lengths.secretKey;
    abytes2(key, lengths.secretKey, "secretKey");
    const hashed = abytes2(hash(key), 2 * len, "hashedSecretKey");
    const head = adjustScalarBytes2(hashed.slice(0, len));
    const prefix = hashed.slice(len, 2 * len);
    const scalar = modN_LE(head);
    return { head, prefix, scalar };
  }
  function getExtendedPublicKey(secretKey) {
    const { head, prefix, scalar } = getPrivateScalar(secretKey);
    const point = BASE.multiply(scalar);
    const pointBytes = point.toBytes();
    return { head, prefix, scalar, point, pointBytes };
  }
  function getPublicKey(secretKey) {
    return getExtendedPublicKey(secretKey).pointBytes;
  }
  function hashDomainToScalar(context = Uint8Array.of(), ...msgs) {
    const msg = concatBytes2(...msgs);
    return modN_LE(hash(domain(msg, abytes2(context, void 0, "context"), !!prehash)));
  }
  function sign(msg, secretKey, options = {}) {
    validateObject(options, {}, {}, "options");
    msg = copyBytes(abytes2(msg, void 0, "message"));
    let context = _getOwnOption(options, "context");
    if (context !== void 0)
      context = copyBytes(abytes2(context, void 0, "context"));
    if (prehash)
      msg = prehash(msg);
    const { prefix, scalar, pointBytes } = getExtendedPublicKey(secretKey);
    const r = hashDomainToScalar(context, prefix, msg);
    const R = BASE.multiply(r).toBytes();
    const k = hashDomainToScalar(context, R, pointBytes, msg);
    const s = Fn.create(r + k * scalar);
    if (!Fn.isValid(s))
      throw new Error("sign failed: invalid s");
    const rs = concatBytes2(R, Fn.toBytes(s));
    return abytes2(rs, lengths.signature, "result");
  }
  const verifyOpts = {
    zip215: _getOwnOption(opts, "zip215")
  };
  function verify(sig, msg, publicKey, options = verifyOpts) {
    validateObject(options);
    const context = _getOwnOption(options, "context");
    const zip215Option = _getOwnOption(options, "zip215");
    const zip215 = zip215Option === void 0 ? !!verifyOpts.zip215 : zip215Option;
    const len = lengths.signature;
    sig = copyBytes(abytes2(sig, len, "signature"));
    msg = abytes2(msg, void 0, "message");
    publicKey = copyBytes(abytes2(publicKey, lengths.publicKey, "publicKey"));
    if (zip215 !== void 0)
      abool2(zip215, "zip215");
    domain(Uint8Array.of(), context === void 0 ? Uint8Array.of() : abytes2(context, void 0, "context"), !!prehash);
    if (prehash)
      msg = prehash(msg);
    const mid = len / 2;
    const r = sig.subarray(0, mid);
    const s = bytesToNumberLE(sig.subarray(mid, len));
    let A, R, SB;
    try {
      A = Point.fromBytes(publicKey, zip215);
      R = Point.fromBytes(r, zip215);
      SB = BASE.multiplyUnsafe(s);
    } catch (error) {
      return false;
    }
    if (!zip215 && A.isSmallOrder())
      return false;
    const k = hashDomainToScalar(context, r, publicKey, msg);
    const RkA = R.add(A.multiplyUnsafe(k));
    return RkA.subtract(SB).clearCofactor().is0();
  }
  const _size = Fp2.BYTES;
  const lengths = {
    secretKey: _size,
    publicKey: _size,
    signature: 2 * _size,
    seed: _size
  };
  function randomSecretKey(seed) {
    seed = seed === void 0 ? randomBytes4(lengths.seed) : seed;
    return abytes2(seed, lengths.seed, "seed");
  }
  function isValidSecretKey(key) {
    return isBytes2(key) && key.length === lengths.secretKey;
  }
  function isValidPublicKey(key, zip215) {
    if (zip215 !== void 0)
      abool2(zip215, "zip215");
    try {
      return !!Point.fromBytes(key, zip215 === void 0 ? verifyOpts.zip215 : zip215);
    } catch (error) {
      return false;
    }
  }
  const utils = {
    getExtendedPublicKey,
    randomSecretKey,
    isValidSecretKey,
    isValidPublicKey,
    toMontgomery(publicKey) {
      if (toMontgomery2 === void 0)
        throw new Error("Montgomery conversion is not supported for this curve");
      return toMontgomery2(Point.fromBytes(publicKey));
    },
    toMontgomerySecret(secretKey) {
      if (toMontgomerySecret2 === void 0)
        throw new Error("Montgomery conversion is not supported for this curve");
      return toMontgomerySecret2(secretKey);
    }
  };
  Object.freeze(lengths);
  Object.freeze(utils);
  return Object.freeze({
    keygen: createKeygen(randomSecretKey, getPublicKey),
    getPublicKey,
    sign,
    verify,
    utils,
    Point,
    lengths
  });
}

var _1n5 = BigInt(1);
var _2n3 = BigInt(2);
var _5n2 = BigInt(5);
var _8n3 = BigInt(8);
var ed25519_CURVE_p = BigInt("0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffed");
var ed25519_CURVE = (() => ({
  p: ed25519_CURVE_p,
  n: BigInt("0x1000000000000000000000000000000014def9dea2f79cd65812631a5cf5d3ed"),
  h: _8n3,
  a: BigInt("0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffec"),
  d: BigInt("0x52036cee2b6ffe738cc740797779e89800700a4d4141d8ab75eb4dca135978a3"),
  Gx: BigInt("0x216936d3cd6e53fec0a4e231fdd6dc5c692cc7609525a7b2c9562d608f25d51a"),
  Gy: BigInt("0x6666666666666666666666666666666666666666666666666666666666666658")
}))();
function ed25519_pow_2_252_3(x) {
  const _10n = BigInt(10), _20n = BigInt(20), _40n = BigInt(40), _80n = BigInt(80);
  const P = ed25519_CURVE_p;
  const x2 = x * x % P;
  const b2 = x2 * x % P;
  const b4 = pow2(b2, _2n3, P) * b2 % P;
  const b5 = pow2(b4, _1n5, P) * x % P;
  const b10 = pow2(b5, _5n2, P) * b5 % P;
  const b20 = pow2(b10, _10n, P) * b10 % P;
  const b40 = pow2(b20, _20n, P) * b20 % P;
  const b80 = pow2(b40, _40n, P) * b40 % P;
  const b160 = pow2(b80, _80n, P) * b80 % P;
  const b240 = pow2(b160, _80n, P) * b80 % P;
  const b250 = pow2(b240, _10n, P) * b10 % P;
  const pow_p_5_8 = pow2(b250, _2n3, P) * x % P;
  return { pow_p_5_8, b2 };
}
function adjustScalarBytes(bytes) {
  bytes[0] &= 248;
  bytes[31] &= 127;
  bytes[31] |= 64;
  return bytes;
}
var ED25519_SQRT_M1 = BigInt("19681161376707505956807079304988542015446066515923890162744021073123829784752");
function uvRatio(u, v) {
  const P = ed25519_CURVE_p;
  const v3 = mod(v * v * v, P);
  const v7 = mod(v3 * v3 * v, P);
  const pow3 = ed25519_pow_2_252_3(u * v7).pow_p_5_8;
  let x = mod(u * v3 * pow3, P);
  const vx2 = mod(v * x * x, P);
  const root1 = x;
  const root2 = mod(x * ED25519_SQRT_M1, P);
  const useRoot1 = vx2 === u;
  const useRoot2 = vx2 === mod(-u, P);
  const noRoot = vx2 === mod(-u * ED25519_SQRT_M1, P);
  if (useRoot1)
    x = root1;
  if (useRoot2 || noRoot)
    x = root2;
  if (isNegativeLE(x, P))
    x = mod(-x, P);
  return { isValid: useRoot1 || useRoot2, value: x };
}
var ed25519_Point = edwards(ed25519_CURVE, { uvRatio });
var Fp = (() => ed25519_Point.Fp)();
function toMontgomery(point) {
  const { y } = point;
  return Fp.toBytes(Fp.div(_1n5 + y, _1n5 - y));
}
function toMontgomerySecret(secretKey) {
  const size = ed25519_Point.Fp.BYTES;
  abytes(secretKey, size);
  return adjustScalarBytes(sha512(secretKey.subarray(0, size))).slice(0, size);
}
function ed(opts) {
  return eddsa(ed25519_Point, sha512, Object.assign({ adjustScalarBytes, toMontgomery, toMontgomerySecret, zip215: true }, opts));
}
var ed25519 = ed({});

var _HMAC = class {
  oHash;
  iHash;
  blockLen;
  outputLen;
  canXOF = false;
  finished = false;
  destroyed = false;
  constructor(hash, key) {
    ahash(hash);
    abytes(key, void 0, "key");
    this.iHash = hash.create();
    if (typeof this.iHash.update !== "function")
      throw new Error("expected Hash instance");
    this.blockLen = this.iHash.blockLen;
    this.outputLen = this.iHash.outputLen;
    const blockLen = this.blockLen;
    const pad = new Uint8Array(blockLen);
    let hashedKey;
    let oHash;
    try {
      if (key.length > blockLen) {
        const keyHash = hash.create();
        try {
          hashedKey = new Uint8Array(_checkOutputLength(keyHash.outputLen));
          keyHash.update(key).digestInto(hashedKey);
        } finally {
          keyHash.destroy();
        }
      }
      pad.set(hashedKey ?? key);
      for (let i = 0; i < pad.length; i++)
        pad[i] ^= 54;
      this.iHash.update(pad);
      this.oHash = oHash = hash.create();
      for (let i = 0; i < pad.length; i++)
        pad[i] ^= 54 ^ 92;
      oHash.update(pad);
    } catch (error) {
      this.iHash.destroy();
      oHash?.destroy();
      throw error;
    } finally {
      clean(pad);
      if (hashedKey)
        clean(hashedKey);
    }
  }
  update(buf) {
    aexists(this);
    this.iHash.update(buf);
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const buf = out.subarray(0, this.outputLen);
    this.iHash.digestInto(buf);
    this.oHash.update(buf);
    this.oHash.digestInto(buf);
    this.destroy();
  }
  digest() {
    aexists(this);
    return _digestOutput(this);
  }
  _cloneInto(to) {
    const existing = to;
    to ||= Object.create(Object.getPrototypeOf(this), {});
    const { oHash, iHash, finished, destroyed, blockLen, outputLen, canXOF } = this;
    to = to;
    to.finished = finished;
    to.destroyed = destroyed;
    to.blockLen = blockLen;
    to.outputLen = outputLen;
    to.canXOF = canXOF;
    to.oHash = oHash._cloneInto(existing?.oHash);
    to.iHash = iHash._cloneInto(existing?.iHash);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
  destroy() {
    this.destroyed = true;
    this.oHash.destroy();
    this.iHash.destroy();
  }
};
var hmac = (() => {
  const hmac_ = ((hash, key, message) => _hashOnce(new _HMAC(hash, key), message));
  hmac_.create = (hash, key) => new _HMAC(hash, key);
  return hmac_;
})();

var abytesDoc = abytes;
var randomBytes3 = randomBytes;
function aobject2(value, title = "object") {
  if (value === null || typeof value !== "object" || Array.isArray(value) || Object.prototype.toString.call(value) !== "[object Object]")
    throw new TypeError(title === "object" ? "expected valid options object" : `"${title}" expected object, got type=${typeof value}`);
  return value;
}
function equalBytes(a, b) {
  a = abytes(a);
  b = abytes(b);
  if (a.length !== b.length)
    return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++)
    diff |= a[i] ^ b[i];
  return diff === 0;
}
function validateOpts(opts) {
  if (isBytes(opts))
    throw new TypeError('"opts" expected object, got Uint8Array');
  if (ArrayBuffer.isView(opts))
    throw new TypeError('"opts" expected object, got ArrayBuffer view');
  aobject2(opts, "opts");
}
var hasOwn2 = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function getOwnOption(opts, key) {
  if (hasOwn2(opts, key))
    return opts[key];
  if (!(key in opts))
    return void 0;
  for (let p = Object.getPrototypeOf(opts); p !== null; p = Object.getPrototypeOf(p)) {
    if (!hasOwn2(p, key))
      continue;
    if (p === Object.prototype)
      return void 0;
    throw new TypeError(`"${key}" option must be an own property`);
  }
  return void 0;
}
var VER_OPT_KEYS = Object.freeze([
  "context"
]);
var SIG_OPT_KEYS = Object.freeze([
  "context",
  "extraEntropy"
]);
function checkOptKeys(opts, allowed) {
  validateOpts(opts);
  for (const k of Object.keys(opts)) {
    if (allowed.includes(k))
      continue;
    if (opts[k] === void 0)
      continue;
    throw new TypeError('unexpected option "' + String(k) + '"; expected one of: ' + allowed.join(", "));
  }
  const normalized = Object.create(null);
  for (const k of allowed) {
    const v = getOwnOption(opts, k);
    if (v !== void 0)
      normalized[k] = v;
  }
  return Object.freeze(normalized);
}
function validateVerOpts(opts, allowed = VER_OPT_KEYS) {
  const normalized = checkOptKeys(opts, allowed);
  if (normalized.context !== void 0)
    abytes(normalized.context, void 0, "opts.context");
  return normalized;
}
function validateSigOpts(opts, allowed = SIG_OPT_KEYS) {
  const normalized = checkOptKeys(opts, allowed);
  if (normalized.context !== void 0)
    abytes(normalized.context, void 0, "opts.context");
  if (normalized.extraEntropy !== false && normalized.extraEntropy !== void 0)
    abytes(normalized.extraEntropy, void 0, "opts.extraEntropy");
  return normalized;
}
function cleanBytes(...list) {
  for (const t of list) {
    if (Array.isArray(t))
      for (const b of t)
        b.fill(0);
    else
      t.fill(0);
  }
}
function getMask(bits) {
  anumber(bits, "bits");
  if (bits > 32)
    throw new RangeError('"bits" expected <= 32, got ' + bits);
  return bits === 32 ? 4294967295 : ~(-1 << bits) >>> 0;
}
var EMPTY2 = Uint8Array.of();
function getMessage(msg, ctx = EMPTY2) {
  abytes(msg, void 0, "msg");
  abytes(ctx, void 0, "ctx");
  if (ctx.length > 255)
    throw new RangeError("context should be 255 bytes or less");
  return concatBytes(new Uint8Array([0, ctx.length]), ctx, msg);
}
var oidNistP = Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2]);
var XOF_OID_OUTPUT_LEN = (() => ({
  "060960864801650304020b": 32,
  "060960864801650304020c": 64
}))();
function checkHash(hash, requiredStrength = 0) {
  if (typeof hash !== "function" || typeof hash.create !== "function")
    throw new TypeError('"hash" expected hash function, got type=' + typeof hash);
  ahash(hash);
  anumber(requiredStrength, "requiredStrength");
  const oid = hash.oid;
  abytes(oid, void 0, "hash.oid");
  if (!equalBytes(oid.subarray(0, 10), oidNistP))
    throw new Error('"hash.oid" is invalid: expected NIST hash');
  const xofLen = XOF_OID_OUTPUT_LEN[bytesToHex(oid)];
  if (xofLen !== void 0 && hash.outputLen !== xofLen) {
    throw new Error("Pre-hash XOF output length must be " + xofLen + " bytes for this OID, got: " + hash.outputLen);
  }
  const collisionResistance = hash.outputLen * 8 / 2;
  if (requiredStrength > collisionResistance) {
    throw new Error("Pre-hash security strength too low: " + collisionResistance + ", required: " + requiredStrength);
  }
}
function getMessagePrehash(hash, msg, ctx = EMPTY2) {
  checkHash(hash);
  abytes(msg, void 0, "msg");
  abytes(ctx, void 0, "ctx");
  if (ctx.length > 255)
    throw new RangeError("context should be 255 bytes or less");
  const { outputLen, oid } = hash;
  const hashed = abytes(hash(msg), outputLen, "hash(msg)");
  return concatBytes(new Uint8Array([1, ctx.length]), ctx, oid, hashed);
}

var INTERNAL_SIG_OPT_KEYS = Object.freeze(["extraEntropy"]);
var INTERNAL_VER_OPT_KEYS = Object.freeze([]);
var PARAMS = (() => Object.freeze({
  "128f": Object.freeze({ W: 16, N: 16, H: 66, D: 22, K: 33, A: 6, securityLevel: 128 }),
  "128s": Object.freeze({ W: 16, N: 16, H: 63, D: 7, K: 14, A: 12, securityLevel: 128 }),
  "192f": Object.freeze({ W: 16, N: 24, H: 66, D: 22, K: 33, A: 8, securityLevel: 192 }),
  "192s": Object.freeze({ W: 16, N: 24, H: 63, D: 7, K: 17, A: 14, securityLevel: 192 }),
  "256f": Object.freeze({ W: 16, N: 32, H: 68, D: 17, K: 35, A: 9, securityLevel: 256 }),
  "256s": Object.freeze({ W: 16, N: 32, H: 64, D: 8, K: 22, A: 14, securityLevel: 256 })
}))();
var AddressType = {
  WOTS: 0,
  WOTSPK: 1,
  HASHTREE: 2,
  FORSTREE: 3,
  FORSPK: 4,
  WOTSPRF: 5,
  FORSPRF: 6
};
var base2b = (outLen, b) => {
  const mask = getMask(b);
  return (bytes) => {
    const baseB = new Uint32Array(outLen);
    for (let out = 0, pos = 0, bits = 0, total = 0; out < outLen; out++) {
      while (bits < b) {
        total = total << 8 | bytes[pos++];
        bits += 8;
      }
      bits -= b;
      baseB[out] = total >>> bits & mask;
    }
    return baseB;
  };
};
var _1n6 = BigInt(1);
var _8n4 = BigInt(8);
var _0xffn = BigInt(255);
function getMaskBig(bits) {
  return (_1n6 << BigInt(bits)) - _1n6;
}
function bytesToBigIntBE(bytes, off, len) {
  let n = BigInt(0);
  for (let i = 0; i < len; i++)
    n = n << _8n4 | BigInt(bytes[off + i]);
  return n;
}
function copyN(dst, dstOff, src, srcOff, n) {
  for (let i = 0; i < n; i++)
    dst[dstOff + i] = src[srcOff + i];
}
function gen(opts, hashOpts_) {
  const hashOpts = hashOpts_;
  const { N, W, H, D, K, A, securityLevel } = opts;
  const getContext = hashOpts.getContext(opts);
  if (W !== 16)
    throw new Error("Unsupported Winternitz parameter");
  const WOTS_LOGW = 4;
  const WOTS_LEN1 = 8 * N / WOTS_LOGW;
  const WOTS_LEN2 = 3;
  const TREE_HEIGHT = Math.floor(H / D);
  const WOTS_LEN = WOTS_LEN1 + WOTS_LEN2;
  const WOTS_BYTES = WOTS_LEN * N;
  const AUTH_BYTES = TREE_HEIGHT * N;
  const FORS_TREE_BYTES = (A + 1) * N;
  const FORS_BYTES = K * FORS_TREE_BYTES;
  const HT_LAYER_BYTES = WOTS_BYTES + AUTH_BYTES;
  const SIG_LEN = N + FORS_BYTES + D * HT_LAYER_BYTES;
  const PK_LEN = 2 * N;
  const SK_LEN = 4 * N;
  const SEED_LEN = 3 * N;
  const isComp = hashOpts.isCompressed;
  const ADDR_BYTES = isComp ? 22 : 32;
  const OFFSET_LAYER = isComp ? 0 : 3;
  const OFFSET_TREE = isComp ? 1 : 8;
  const OFFSET_TYPE = isComp ? 9 : 19;
  const OFFSET_KP_ADDR2 = isComp ? 12 : 22;
  const OFFSET_KP_ADDR1 = isComp ? 13 : 23;
  const OFFSET_CHAIN_ADDR = isComp ? 17 : 27;
  const OFFSET_TREE_INDEX = isComp ? 18 : 28;
  const OFFSET_HASH_ADDR = isComp ? 21 : 31;
  const SUBTREE_LEN = OFFSET_TREE + 8;
  const WIDE_KP = TREE_HEIGHT > 8;
  const setTree = (addr, tree) => {
    let t = tree;
    for (let i = 7; i >= 0; i--, t >>= _8n4)
      addr[OFFSET_TREE + i] = Number(t & _0xffn);
  };
  const setIndex = (addr, index) => {
    addr[OFFSET_TREE_INDEX] = index >>> 24;
    addr[OFFSET_TREE_INDEX + 1] = index >>> 16;
    addr[OFFSET_TREE_INDEX + 2] = index >>> 8;
    addr[OFFSET_TREE_INDEX + 3] = index;
  };
  const setKeypair = (addr, kp) => {
    addr[OFFSET_KP_ADDR1] = kp;
    if (WIDE_KP)
      addr[OFFSET_KP_ADDR2] = kp >>> 8;
  };
  const copySubtree = (dst, src) => {
    for (let i = 0; i < SUBTREE_LEN; i++)
      dst[i] = src[i];
  };
  const copyKeypairAddr = (dst, src) => {
    copySubtree(dst, src);
    dst[OFFSET_KP_ADDR1] = src[OFFSET_KP_ADDR1];
    if (WIDE_KP)
      dst[OFFSET_KP_ADDR2] = src[OFFSET_KP_ADDR2];
  };
  const chainLengthsInto = (msg, out) => {
    let csum = 0;
    for (let i = 0, p = 0; i < N; i++) {
      const b = msg[i];
      const hi = b >>> 4;
      const lo = b & 15;
      out[p++] = hi;
      out[p++] = lo;
      csum += 30 - hi - lo;
    }
    out[WOTS_LEN1] = csum >>> 8 & 15;
    out[WOTS_LEN1 + 1] = csum >>> 4 & 15;
    out[WOTS_LEN1 + 2] = csum & 15;
  };
  const messageToIndices = base2b(K, A);
  const TREE_BITS = TREE_HEIGHT * (D - 1);
  const LEAF_BITS = TREE_HEIGHT;
  const MD_BYTES = Math.ceil(A * K / 8);
  const TREE_BYTES = Math.ceil(TREE_BITS / 8);
  const LEAF_BYTES = Math.ceil(TREE_HEIGHT / 8);
  const HASH_MSG_LEN = MD_BYTES + TREE_BYTES + LEAF_BYTES;
  const TREE_MASK = getMaskBig(TREE_BITS);
  const LEAF_MASK = getMask(LEAF_BITS);
  const TREE_HEIGHT_BIG = BigInt(TREE_HEIGHT);
  const hashMessage = (R, pk, msg, context) => {
    const digest = context.Hmsg(R, pk, msg, HASH_MSG_LEN);
    const md = digest.subarray(0, MD_BYTES);
    const tree = bytesToBigIntBE(digest, MD_BYTES, TREE_BYTES) & TREE_MASK;
    const leafIdx = Number(bytesToBigIntBE(digest, MD_BYTES + TREE_BYTES, LEAF_BYTES)) & LEAF_MASK;
    return { tree, leafIdx, md };
  };
  const forsTreehash = (context, leafIdx, idxOffset, treeAddr, leafAddr, stack, current, authOut, authOff, rootOut, rootOff) => {
    const maxIdx = (1 << A) - 1;
    const forsLeafInto = context.forsLeafInto;
    const thash2Into = context.thash2Into;
    for (let idx = 0; ; idx++) {
      const addrOffset = idx + idxOffset;
      setIndex(leafAddr, addrOffset);
      if (forsLeafInto) {
        forsLeafInto(current, N, leafAddr);
      } else {
        leafAddr[OFFSET_TYPE] = AddressType.FORSPRF;
        const prf = context.PRFaddr(leafAddr);
        leafAddr[OFFSET_TYPE] = AddressType.FORSTREE;
        copyN(current, N, context.thash1(prf, leafAddr), 0, N);
      }
      let h = 0;
      for (let i = idx, o = idxOffset, l = leafIdx; ; h++, i >>>= 1, l >>>= 1, o >>>= 1) {
        if (h === A) {
          copyN(rootOut, rootOff, current, N, N);
          return;
        }
        if ((i ^ l) === 1)
          copyN(authOut, authOff + h * N, current, N, N);
        if ((i & 1) === 0 && idx < maxIdx)
          break;
        treeAddr[OFFSET_CHAIN_ADDR] = h + 1;
        setIndex(treeAddr, (i >> 1) + (o >> 1));
        copyN(current, 0, stack, h * N, N);
        if (thash2Into)
          thash2Into(current, N, current, treeAddr);
        else
          copyN(current, N, context.thashN(2, current, treeAddr), 0, N);
      }
      copyN(stack, h * N, current, N, N);
    }
  };
  const merkleSign = (context, wotsAddr, treeAddr, leafIdx, wotsSteps, wotsPk, stack, current, leafAddr, pkAddr, sigWotsOut, sigWotsOff, authOut, authOff, rootOut, rootOff) => {
    treeAddr[OFFSET_TYPE] = AddressType.HASHTREE;
    leafAddr.fill(0);
    copySubtree(leafAddr, wotsAddr);
    pkAddr.fill(0);
    copySubtree(pkAddr, wotsAddr);
    pkAddr[OFFSET_TYPE] = AddressType.WOTSPK;
    const maxIdx = (1 << TREE_HEIGHT) - 1;
    const wotsChainGen = context.wotsChainGen;
    const thash2Into = context.thash2Into;
    for (let idx = 0; ; idx++) {
      const isTarget = idx === leafIdx && sigWotsOut !== null && wotsSteps !== null;
      setKeypair(leafAddr, idx);
      setKeypair(pkAddr, idx);
      if (wotsChainGen) {
        for (let i = 0; i < WOTS_LEN; i++) {
          leafAddr[OFFSET_CHAIN_ADDR] = i;
          wotsChainGen(wotsPk, i * N, isTarget ? sigWotsOut : null, sigWotsOff + i * N, leafAddr, isTarget ? wotsSteps[i] : -1);
        }
      } else {
        for (let i = 0; i < WOTS_LEN; i++) {
          const wotsK = isTarget ? wotsSteps[i] : -1;
          const pkOff = i * N;
          const pk = wotsPk.subarray(pkOff, pkOff + N);
          leafAddr[OFFSET_CHAIN_ADDR] = i;
          leafAddr[OFFSET_HASH_ADDR] = 0;
          leafAddr[OFFSET_TYPE] = AddressType.WOTSPRF;
          pk.set(context.PRFaddr(leafAddr));
          leafAddr[OFFSET_TYPE] = AddressType.WOTS;
          for (let k = 0; ; k++) {
            if (k === wotsK)
              copyN(sigWotsOut, sigWotsOff + pkOff, pk, 0, N);
            if (k === W - 1)
              break;
            leafAddr[OFFSET_HASH_ADDR] = k;
            pk.set(context.thash1(pk, leafAddr));
          }
        }
      }
      copyN(current, N, context.thashN(WOTS_LEN, wotsPk, pkAddr), 0, N);
      let h = 0;
      for (let i = idx, l = leafIdx; ; h++, i >>>= 1, l >>>= 1) {
        if (h === TREE_HEIGHT) {
          copyN(rootOut, rootOff, current, N, N);
          return;
        }
        if (authOut !== null && (i ^ l) === 1)
          copyN(authOut, authOff + h * N, current, N, N);
        if ((i & 1) === 0 && idx < maxIdx)
          break;
        treeAddr[OFFSET_CHAIN_ADDR] = h + 1;
        setIndex(treeAddr, i >> 1);
        copyN(current, 0, stack, h * N, N);
        if (thash2Into)
          thash2Into(current, N, current, treeAddr);
        else
          copyN(current, N, context.thashN(2, current, treeAddr), 0, N);
      }
      copyN(stack, h * N, current, N, N);
    }
  };
  const computeRootInto = (leaf, leafOff, leafIdx, idxOffset, authSrc, authOff, treeHeight, context, addr, buffer, out, outOff) => {
    const thash2Into = context.thash2Into;
    if ((leafIdx & 1) !== 0) {
      copyN(buffer, N, leaf, leafOff, N);
      copyN(buffer, 0, authSrc, authOff, N);
    } else {
      copyN(buffer, 0, leaf, leafOff, N);
      copyN(buffer, N, authSrc, authOff, N);
    }
    leafIdx >>>= 1;
    idxOffset >>>= 1;
    for (let i = 0; i < treeHeight - 1; i++, leafIdx >>>= 1, idxOffset >>>= 1) {
      addr[OFFSET_CHAIN_ADDR] = i + 1;
      setIndex(addr, leafIdx + idxOffset);
      const aOff = authOff + (i + 1) * N;
      if ((leafIdx & 1) !== 0) {
        if (thash2Into)
          thash2Into(buffer, N, buffer, addr);
        else
          copyN(buffer, N, context.thashN(2, buffer, addr), 0, N);
        copyN(buffer, 0, authSrc, aOff, N);
      } else {
        if (thash2Into)
          thash2Into(buffer, 0, buffer, addr);
        else
          copyN(buffer, 0, context.thashN(2, buffer, addr), 0, N);
        copyN(buffer, N, authSrc, aOff, N);
      }
    }
    addr[OFFSET_CHAIN_ADDR] = treeHeight;
    setIndex(addr, leafIdx + idxOffset);
    if (thash2Into)
      thash2Into(out, outOff, buffer, addr);
    else
      copyN(out, outOff, context.thashN(2, buffer, addr), 0, N);
  };
  const internal = Object.freeze({
    info: Object.freeze({ type: "internal-slh-dsa" }),
    lengths: Object.freeze({
      publicKey: PK_LEN,
      secretKey: SK_LEN,
      signature: SIG_LEN,
      seed: SEED_LEN,
      signRand: N
    }),
    keygen(seed) {
      const ownSeed = seed === void 0;
      if (!ownSeed)
        abytesDoc(seed, SEED_LEN, "seed");
      const s = ownSeed ? randomBytes3(SEED_LEN) : seed;
      const secretSeed = s.subarray(0, N);
      const secretPRF = s.subarray(N, 2 * N);
      const publicSeed = s.subarray(2 * N, SEED_LEN);
      const context = getContext(publicSeed, secretSeed);
      const topTreeAddr = new Uint8Array(ADDR_BYTES);
      const wotsAddr = new Uint8Array(ADDR_BYTES);
      const leafAddr = new Uint8Array(ADDR_BYTES);
      const pkAddr = new Uint8Array(ADDR_BYTES);
      const wotsPk = new Uint8Array(WOTS_BYTES);
      const stack = new Uint8Array(AUTH_BYTES);
      const current = new Uint8Array(2 * N);
      try {
        topTreeAddr[OFFSET_LAYER] = D - 1;
        wotsAddr[OFFSET_LAYER] = D - 1;
        const publicKey = new Uint8Array(PK_LEN);
        publicKey.set(publicSeed, 0);
        merkleSign(context, wotsAddr, topTreeAddr, ~0 >>> 0, null, wotsPk, stack, current, leafAddr, pkAddr, null, 0, null, 0, publicKey, N);
        const secretKey = new Uint8Array(SK_LEN);
        secretKey.set(secretSeed, 0);
        secretKey.set(secretPRF, N);
        secretKey.set(publicKey, 2 * N);
        return { publicKey, secretKey };
      } finally {
        context.clean();
        topTreeAddr.fill(0);
        wotsAddr.fill(0);
        leafAddr.fill(0);
        pkAddr.fill(0);
        wotsPk.fill(0);
        stack.fill(0);
        current.fill(0);
        if (ownSeed)
          s.fill(0);
      }
    },
    getPublicKey: (secretKey) => {
      abytesDoc(secretKey, SK_LEN, "secretKey");
      return Uint8Array.from(secretKey.subarray(2 * N, SK_LEN));
    },
    sign: (msg, sk, opts2 = {}) => {
      opts2 = validateSigOpts(opts2, INTERNAL_SIG_OPT_KEYS);
      abytesDoc(sk, SK_LEN, "secretKey");
      const skSeed = sk.subarray(0, N);
      const skPRF = sk.subarray(N, 2 * N);
      const pk = sk.subarray(2 * N, SK_LEN);
      const pkSeed = pk.subarray(0, N);
      const { extraEntropy } = opts2;
      const ownRand = extraEntropy === void 0;
      const random = extraEntropy === false ? pkSeed : ownRand ? randomBytes3(N) : abytesDoc(extraEntropy, N);
      const context = getContext(pkSeed, skSeed);
      const wotsAddr = new Uint8Array(ADDR_BYTES);
      const forsLeaf = new Uint8Array(ADDR_BYTES);
      const forsTreeAddr = new Uint8Array(ADDR_BYTES);
      const forsPkAddr = new Uint8Array(ADDR_BYTES);
      const treeAddr = new Uint8Array(ADDR_BYTES);
      const leafAddr = new Uint8Array(ADDR_BYTES);
      const pkAddr = new Uint8Array(ADDR_BYTES);
      const forsRoots = new Uint8Array(K * N);
      const forsStack = new Uint8Array(A * N);
      const htStack = new Uint8Array(AUTH_BYTES);
      const current = new Uint8Array(2 * N);
      const wotsPk = new Uint8Array(WOTS_BYTES);
      const wotsSteps = new Uint32Array(WOTS_LEN);
      const root = new Uint8Array(N);
      let indices;
      let R;
      try {
        const SIG = new Uint8Array(SIG_LEN);
        R = context.PRFmsg(skPRF, random, msg);
        SIG.set(R, 0);
        let { tree, leafIdx, md } = hashMessage(R, pk, msg, context);
        wotsAddr[OFFSET_TYPE] = AddressType.WOTS;
        setTree(wotsAddr, tree);
        setKeypair(wotsAddr, leafIdx);
        copyKeypairAddr(forsLeaf, wotsAddr);
        copyKeypairAddr(forsTreeAddr, wotsAddr);
        indices = messageToIndices(md);
        let sigOff = N;
        const prfInto = context.prfInto;
        for (let i = 0; i < K; i++) {
          const idxOffset = i << A;
          forsTreeAddr[OFFSET_TYPE] = AddressType.FORSPRF;
          forsTreeAddr[OFFSET_CHAIN_ADDR] = 0;
          setIndex(forsTreeAddr, indices[i] + idxOffset);
          if (prfInto)
            prfInto(SIG, sigOff, forsTreeAddr);
          else
            copyN(SIG, sigOff, context.PRFaddr(forsTreeAddr), 0, N);
          sigOff += N;
          forsTreeAddr[OFFSET_TYPE] = AddressType.FORSTREE;
          forsTreehash(context, indices[i], idxOffset, forsTreeAddr, forsLeaf, forsStack, current, SIG, sigOff, forsRoots, i * N);
          sigOff += A * N;
        }
        copyKeypairAddr(forsPkAddr, wotsAddr);
        forsPkAddr[OFFSET_TYPE] = AddressType.FORSPK;
        root.set(context.thashN(K, forsRoots, forsPkAddr));
        treeAddr[OFFSET_TYPE] = AddressType.HASHTREE;
        for (let i = 0; i < D; i++, tree >>= TREE_HEIGHT_BIG) {
          treeAddr[OFFSET_LAYER] = i;
          setTree(treeAddr, tree);
          copySubtree(wotsAddr, treeAddr);
          setKeypair(wotsAddr, leafIdx);
          chainLengthsInto(root, wotsSteps);
          merkleSign(context, wotsAddr, treeAddr, leafIdx, wotsSteps, wotsPk, htStack, current, leafAddr, pkAddr, SIG, sigOff, SIG, sigOff + WOTS_BYTES, root, 0);
          sigOff += HT_LAYER_BYTES;
          leafIdx = Number(tree & BigInt(LEAF_MASK));
        }
        return SIG;
      } finally {
        context.clean();
        if (R !== void 0)
          R.fill(0);
        if (ownRand)
          random.fill(0);
        if (indices !== void 0)
          indices.fill(0);
        wotsAddr.fill(0);
        forsLeaf.fill(0);
        forsTreeAddr.fill(0);
        forsPkAddr.fill(0);
        treeAddr.fill(0);
        leafAddr.fill(0);
        pkAddr.fill(0);
        forsRoots.fill(0);
        forsStack.fill(0);
        htStack.fill(0);
        current.fill(0);
        wotsPk.fill(0);
        wotsSteps.fill(0);
        root.fill(0);
      }
    },
    verify: (sig, msg, publicKey, opts2 = {}) => {
      validateVerOpts(opts2, INTERNAL_VER_OPT_KEYS);
      abytesDoc(publicKey, PK_LEN, "publicKey");
      abytesDoc(sig, SIG_LEN, "signature");
      const pkSeed = publicKey.subarray(0, N);
      const pubRoot = publicKey.subarray(N, PK_LEN);
      const context = getContext(pkSeed);
      const wotsAddr = new Uint8Array(ADDR_BYTES);
      const forsTreeAddr = new Uint8Array(ADDR_BYTES);
      const forsPkAddr = new Uint8Array(ADDR_BYTES);
      const treeAddr = new Uint8Array(ADDR_BYTES);
      const wotsPkAddr = new Uint8Array(ADDR_BYTES);
      const forsRoots = new Uint8Array(K * N);
      const wotsPk = new Uint8Array(WOTS_BYTES);
      const wotsSteps = new Uint32Array(WOTS_LEN);
      const buffer = new Uint8Array(2 * N);
      const leafBuf = new Uint8Array(N);
      const root = new Uint8Array(N);
      try {
        const random = sig.subarray(0, N);
        let { tree, leafIdx, md } = hashMessage(random, publicKey, msg, context);
        wotsAddr[OFFSET_TYPE] = AddressType.WOTS;
        setTree(wotsAddr, tree);
        setKeypair(wotsAddr, leafIdx);
        copyKeypairAddr(forsTreeAddr, wotsAddr);
        forsTreeAddr[OFFSET_TYPE] = AddressType.FORSTREE;
        const indices = messageToIndices(md);
        const thash1Into = context.thash1Into;
        let sigOff = N;
        for (let i = 0; i < K; i++) {
          const idxOffset = i << A;
          forsTreeAddr[OFFSET_CHAIN_ADDR] = 0;
          setIndex(forsTreeAddr, indices[i] + idxOffset);
          if (thash1Into)
            thash1Into(leafBuf, 0, sig, sigOff, forsTreeAddr);
          else
            copyN(leafBuf, 0, context.thash1(sig.subarray(sigOff, sigOff + N), forsTreeAddr), 0, N);
          sigOff += N;
          computeRootInto(leafBuf, 0, indices[i], idxOffset, sig, sigOff, A, context, forsTreeAddr, buffer, forsRoots, i * N);
          sigOff += A * N;
        }
        copyKeypairAddr(forsPkAddr, wotsAddr);
        forsPkAddr[OFFSET_TYPE] = AddressType.FORSPK;
        root.set(context.thashN(K, forsRoots, forsPkAddr));
        treeAddr[OFFSET_TYPE] = AddressType.HASHTREE;
        wotsPkAddr[OFFSET_TYPE] = AddressType.WOTSPK;
        const wotsChainVer = context.wotsChainVer;
        for (let i = 0; i < D; i++, tree >>= TREE_HEIGHT_BIG) {
          treeAddr[OFFSET_LAYER] = i;
          setTree(treeAddr, tree);
          copySubtree(wotsAddr, treeAddr);
          setKeypair(wotsAddr, leafIdx);
          copyKeypairAddr(wotsPkAddr, wotsAddr);
          chainLengthsInto(root, wotsSteps);
          if (wotsChainVer) {
            for (let j = 0; j < WOTS_LEN; j++) {
              wotsAddr[OFFSET_CHAIN_ADDR] = j;
              wotsChainVer(wotsPk, j * N, sig, sigOff + j * N, wotsAddr, wotsSteps[j]);
            }
          } else {
            for (let j = 0; j < WOTS_LEN; j++) {
              wotsAddr[OFFSET_CHAIN_ADDR] = j;
              const start = wotsSteps[j];
              const pkOff = j * N;
              const out = wotsPk.subarray(pkOff, pkOff + N);
              copyN(wotsPk, pkOff, sig, sigOff + pkOff, N);
              for (let k = start; k < W - 1; k++) {
                wotsAddr[OFFSET_HASH_ADDR] = k;
                out.set(context.thash1(out, wotsAddr));
              }
            }
          }
          sigOff += WOTS_BYTES;
          leafBuf.set(context.thashN(WOTS_LEN, wotsPk, wotsPkAddr));
          computeRootInto(leafBuf, 0, leafIdx, 0, sig, sigOff, TREE_HEIGHT, context, treeAddr, buffer, root, 0);
          sigOff += AUTH_BYTES;
          leafIdx = Number(tree & BigInt(LEAF_MASK));
        }
        return equalBytes(root, pubRoot);
      } finally {
        context.clean();
      }
    }
  });
  return Object.freeze({
    info: Object.freeze({ type: "slh-dsa" }),
    internal,
    securityLevel,
    lengths: internal.lengths,
    keygen: internal.keygen,
    getPublicKey: internal.getPublicKey,
    sign: (msg, secretKey, opts2 = {}) => {
      opts2 = validateSigOpts(opts2);
      const M = getMessage(msg, opts2.context);
      const res = internal.sign(M, secretKey, { extraEntropy: opts2.extraEntropy });
      cleanBytes(M);
      return res;
    },
    verify: (sig, msg, publicKey, opts2 = {}) => {
      opts2 = validateVerOpts(opts2);
      return internal.verify(sig, getMessage(msg, opts2.context), publicKey);
    },
    prehash: (hash) => {
      checkHash(hash, securityLevel);
      const rawHash = hash;
      return Object.freeze({
        info: Object.freeze({ type: "hashslh-dsa" }),
        lengths: internal.lengths,
        keygen: internal.keygen,
        getPublicKey: internal.getPublicKey,
        sign: (msg, secretKey, opts2 = {}) => {
          opts2 = validateSigOpts(opts2);
          const M = getMessagePrehash(rawHash, msg, opts2.context);
          const res = internal.sign(M, secretKey, { extraEntropy: opts2.extraEntropy });
          cleanBytes(M);
          return res;
        },
        verify: (sig, msg, publicKey, opts2 = {}) => {
          opts2 = validateVerOpts(opts2);
          return internal.verify(sig, getMessagePrehash(rawHash, msg, opts2.context), publicKey);
        }
      });
    }
  });
}
function writeWordsBE(dst, dstOff, S, words) {
  for (let i = 0, p = dstOff; i < words; i++, p += 4) {
    const w = S[i];
    dst[p] = w >>> 24;
    dst[p + 1] = w >>> 16;
    dst[p + 2] = w >>> 8;
    dst[p + 3] = w;
  }
}
var FastSHA256 = class extends _SHA256 {
  initS;
  blk;
  blkView;
  prfBlk;
  prfView;
  N;
  words;
  bits1Hi;
  bits1Lo;
  hasSk;
  constructor(pubSeed, N, skSeed) {
    super();
    this.N = N;
    this.words = N >>> 2;
    this.initS = new Int32Array(8);
    this.blk = new Uint8Array(64);
    this.blkView = new DataView(this.blk.buffer);
    this.blk.set(pubSeed, 0);
    this.process(this.blkView, 0);
    this.initS.set(this.S);
    this.roundClean();
    this.blk.fill(0);
    const bits1 = (86 + N) * 8;
    this.bits1Hi = bits1 >>> 8;
    this.bits1Lo = bits1 & 255;
    this.prfBlk = new Uint8Array(64);
    this.prfView = new DataView(this.prfBlk.buffer);
    this.hasSk = skSeed !== void 0;
    if (skSeed !== void 0) {
      this.prfBlk.set(skSeed, 22);
      this.prfBlk[22 + N] = 128;
      this.prfBlk[62] = this.bits1Hi;
      this.prfBlk[63] = this.bits1Lo;
    }
  }
  loadInit() {
    const { S, initS } = this;
    S[0] = initS[0];
    S[1] = initS[1];
    S[2] = initS[2];
    S[3] = initS[3];
    S[4] = initS[4];
    S[5] = initS[5];
    S[6] = initS[6];
    S[7] = initS[7];
    return S;
  }
  compressPrf(addr) {
    if (!this.hasSk)
      throw new Error("No sk seed");
    const { prfBlk, prfView } = this;
    for (let i = 0; i < 22; i++)
      prfBlk[i] = addr[i];
    const S = this.loadInit();
    this.process(prfView, 0);
    this.roundClean();
    return S;
  }
  prfInto(out, outOff, addr) {
    writeWordsBE(out, outOff, this.compressPrf(addr), this.words);
  }
  thash1Into(out, outOff, inp, inpOff, addr) {
    const { blk, blkView, N } = this;
    for (let i = 0; i < 22; i++)
      blk[i] = addr[i];
    for (let i = 0; i < N; i++)
      blk[22 + i] = inp[inpOff + i];
    blk[22 + N] = 128;
    for (let i = 23 + N; i < 62; i++)
      blk[i] = 0;
    blk[62] = this.bits1Hi;
    blk[63] = this.bits1Lo;
    const S = this.loadInit();
    this.process(blkView, 0);
    writeWordsBE(out, outOff, S, this.words);
  }
  thash2Into16(out, outOff, inp, addr) {
    const { blk, blkView } = this;
    for (let i = 0; i < 22; i++)
      blk[i] = addr[i];
    for (let i = 0; i < 32; i++)
      blk[22 + i] = inp[i];
    blk[54] = 128;
    blk[55] = 0;
    blk[56] = 0;
    blk[57] = 0;
    blk[58] = 0;
    blk[59] = 0;
    blk[60] = 0;
    blk[61] = 0;
    blk[62] = 3;
    blk[63] = 176;
    const S = this.loadInit();
    this.process(blkView, 0);
    writeWordsBE(out, outOff, S, 4);
  }
  forsLeafInto(out, outOff, addr) {
    const { blk, blkView, N, words } = this;
    addr[9] = AddressType.FORSPRF;
    const S0 = this.compressPrf(addr);
    for (let i = 0; i < 22; i++)
      blk[i] = addr[i];
    blk[9] = AddressType.FORSTREE;
    writeWordsBE(blk, 22, S0, words);
    blk[22 + N] = 128;
    for (let i = 23 + N; i < 62; i++)
      blk[i] = 0;
    blk[62] = this.bits1Hi;
    blk[63] = this.bits1Lo;
    const S = this.loadInit();
    this.process(blkView, 0);
    writeWordsBE(out, outOff, S, words);
  }
  wotsChainGen(pkOut, pkOff, sigOut, sigOff, addr, sigStep) {
    const { blk, blkView, N, words } = this;
    addr[21] = 0;
    addr[9] = AddressType.WOTSPRF;
    const S0 = this.compressPrf(addr);
    for (let i = 0; i < 22; i++)
      blk[i] = addr[i];
    blk[9] = AddressType.WOTS;
    writeWordsBE(blk, 22, S0, words);
    blk[22 + N] = 128;
    for (let i = 23 + N; i < 62; i++)
      blk[i] = 0;
    blk[62] = this.bits1Hi;
    blk[63] = this.bits1Lo;
    if (sigStep === 0)
      copyN(sigOut, sigOff, blk, 22, N);
    for (let k = 0; k < 15; k++) {
      blk[21] = k;
      const S = this.loadInit();
      this.process(blkView, 0);
      writeWordsBE(blk, 22, S, words);
      if (k + 1 === sigStep)
        copyN(sigOut, sigOff, blk, 22, N);
    }
    copyN(pkOut, pkOff, blk, 22, N);
  }
  wotsChainVer(pkOut, pkOff, sigIn, sigOff, addr, start) {
    const { blk, blkView, N, words } = this;
    for (let i = 0; i < 22; i++)
      blk[i] = addr[i];
    for (let i = 0; i < N; i++)
      blk[22 + i] = sigIn[sigOff + i];
    blk[22 + N] = 128;
    for (let i = 23 + N; i < 62; i++)
      blk[i] = 0;
    blk[62] = this.bits1Hi;
    blk[63] = this.bits1Lo;
    for (let k = start; k < 15; k++) {
      blk[21] = k;
      const S = this.loadInit();
      this.process(blkView, 0);
      writeWordsBE(blk, 22, S, words);
    }
    copyN(pkOut, pkOff, blk, 22, N);
  }
  clean() {
    this.initS.fill(0);
    this.blk.fill(0);
    this.prfBlk.fill(0);
    this.roundClean();
    this.destroy();
  }
};
var genSha = (h1, mkFast512) => (opts) => (pub_seed, sk_seed) => {
  const { N } = opts;
  const fast256 = new FastSHA256(pub_seed, N, sk_seed);
  const fast512 = mkFast512 ? mkFast512(pub_seed, N) : null;
  const h1ps = h1.create().update(pub_seed).update(new Uint8Array(h1.blockLen - N));
  const h1tmp = h1ps.clone();
  const h0out = new Uint8Array(N);
  const h1out = new Uint8Array(h1.outputLen);
  const prfOut = new Uint8Array(N);
  const h1outN = h1out.subarray(0, N);
  const counterB = new Uint8Array(4);
  function mgf1(seed, length, hash) {
    const out = new Uint8Array(Math.ceil(length / hash.outputLen) * hash.outputLen);
    if (length > 2 ** 32)
      throw new Error("mask too long");
    for (let counter = 0, o = out; o.length; counter++) {
      counterB[0] = counter >>> 24;
      counterB[1] = counter >>> 16;
      counterB[2] = counter >>> 8;
      counterB[3] = counter;
      hash.create().update(seed).update(counterB).digestInto(o);
      o = o.subarray(hash.outputLen);
    }
    cleanBytes(out.subarray(length));
    return out.subarray(0, length);
  }
  return {
    PRFaddr: (addr) => {
      fast256.prfInto(prfOut, 0, addr);
      return prfOut;
    },
    prfInto: (out, outOff, addr) => {
      fast256.prfInto(out, outOff, addr);
    },
    PRFmsg: (skPRF, random, msg) => {
      return hmac.create(h1, skPRF).update(random).update(msg).digest().subarray(0, N);
    },
    Hmsg: (R, pk, m, outLen) => {
      const seed = concatBytes(R.subarray(0, N), pk.subarray(0, N), h1.create().update(R.subarray(0, N)).update(pk).update(m).digest());
      return mgf1(seed, outLen, h1);
    },
    thash1: (input, addr) => {
      fast256.thash1Into(h0out, 0, input, 0, addr);
      return h0out;
    },
    thash1Into: (out, outOff, inp, inpOff, addr) => {
      fast256.thash1Into(out, outOff, inp, inpOff, addr);
    },
    thash2Into: fast512 === null ? (out, outOff, inp, addr) => fast256.thash2Into16(out, outOff, inp, addr) : (out, outOff, inp, addr) => fast512.thash2Into(out, outOff, inp, addr),
    forsLeafInto: (out, outOff, addr) => {
      fast256.forsLeafInto(out, outOff, addr);
    },
    wotsChainGen: (pkOut, pkOff, sigOut, sigOff, addr, sigStep) => {
      fast256.wotsChainGen(pkOut, pkOff, sigOut, sigOff, addr, sigStep);
    },
    wotsChainVer: (pkOut, pkOff, sigIn, sigOff, addr, start) => {
      fast256.wotsChainVer(pkOut, pkOff, sigIn, sigOff, addr, start);
    },
    thashN: (blocks, input, addr) => {
      const len = blocks * N;
      h1ps._cloneInto(h1tmp).update(addr).update(input.length === len ? input : input.subarray(0, len)).digestInto(h1out);
      return h1outN;
    },
    clean: () => {
      fast256.clean();
      if (fast512 !== null)
        fast512.clean();
      h1ps.destroy();
      h1tmp.destroy();
      h0out.fill(0);
      h1out.fill(0);
      prfOut.fill(0);
    }
  };
};
var SHA256_SIMPLE = (() => ({
  isCompressed: true,
  getContext: genSha(sha256)
}))();
var slh_dsa_sha2_128s = (() => gen(PARAMS["128s"], SHA256_SIMPLE))();

var STAMP = /^\/\/ Groutine (\d+\.\d+\.\d+) · build (\d+) · ([0-9a-f]{7})$/m;
function readStamp(code) {
  const m = String(code || "").slice(0, 300).match(STAMP);
  return m && { version: m[1], build: Number(m[2]), hash: m[3] };
}
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var B64_INDEX = (() => {
  const t = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();
function fromBase64(s) {
  s = String(s).replace(/=+$/, "");
  if (s.length % 4 === 1) throw new Error("bad base64");
  const out = new Uint8Array(s.length * 3 >> 2);
  let bits = 0, n = 0, o = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i), v = c < 128 ? B64_INDEX[c] : -1;
    if (v < 0) throw new Error("bad base64");
    bits = bits << 6 | v;
    n += 6;
    if (n >= 8) {
      n -= 8;
      out[o++] = bits >> n & 255;
    }
  }
  return out;
}
function utf8Text(b) {
  let s = "";
  for (let i = 0; i < b.length; ) {
    const c = b[i];
    const n = c < 128 ? 0 : c >= 194 && c < 224 ? 1 : c >= 224 && c < 240 ? 2 : c >= 240 && c < 245 ? 3 : -1;
    let cp = n === 0 ? c : n === 1 ? c & 31 : n === 2 ? c & 15 : c & 7, k = 1;
    for (; n > 0 && k <= n && i + k < b.length && (b[i + k] & 192) === 128; k++) cp = cp << 6 | b[i + k] & 63;
    if (n < 0 || k <= n || n === 2 && (cp < 2048 || cp >= 55296 && cp < 57344) || n === 3 && (cp < 65536 || cp > 1114111)) {
      s += "�";
      i += Math.max(1, k);
      continue;
    }
    s += String.fromCodePoint(cp);
    i += n + 1;
  }
  return s;
}
function verifyRelease(bytes, sigText, keys) {
  try {
    const sig = JSON.parse(sigText);
    if (!sig || sig.v !== 1 || typeof sig.ed25519 !== "string" || typeof sig.slhdsa !== "string") return false;
    if (!ed25519.verify(fromBase64(sig.ed25519), bytes, fromBase64(keys.ed25519), { zip215: false })) return false;
    return slh_dsa_sha2_128s.verify(fromBase64(sig.slhdsa), bytes, fromBase64(keys.slhdsa)) === true;
  } catch (e) {
    return false;
  }
}

var KEYS = define_RELEASE_KEYS_default;
var fail = (msg, code = "UPDATE") => ({ error_code: code, error_message: msg });
var fetched = null;
async function download(url) {
  const req = new Request(url);
  req.timeoutInterval = 30;
  let data;
  try {
    data = await req.load();
  } catch (e) {
    throw fail("Couldn't reach GitHub.");
  }
  const status = req.response && req.response.statusCode;
  return { data, status: status || 200 };
}
var UPDATE = {
  async handle(op) {
    if (op === "check") {
      fetched = null;
      const { data, status } = await download(APP_URL);
      if (status !== 200) throw fail(status === 404 ? "No release found." : `GitHub answered ${status}.`);
      const bytes = fromBase64(data.toBase64String());
      const s = readStamp(utf8Text(bytes.subarray(0, 400)));
      if (!s) throw fail("The download isn't a Groutine script.");
      const mine = Number(BUILD.split(" ")[0]);
      const newer = !(s.build <= mine);
      if (newer) {
        const sig = await download(sigUrl(s.version));
        if (sig.status !== 200 && sig.status !== 404) throw fail(`GitHub answered ${sig.status}.`);
        if (sig.status === 404 || !verifyRelease(bytes, utf8Text(fromBase64(sig.data.toBase64String())), KEYS))
          throw fail("The update on GitHub isn't signed with Groutine's key, so it can't be installed. Your copy hasn't changed.", "UNSIGNED");
        fetched = { data, ...s };
      }
      return { version: s.version, build: s.build, hash: s.hash, newer };
    }
    if (op === "install") {
      if (!fetched) throw fail("Check for an update first.");
      const path = fm.joinPath(fm.documentsDirectory(), Script.name() + ".js");
      if (!fm.fileExists(path)) throw fail("Couldn't find this script's file.");
      if (fm.isFileStoredIniCloud(path)) await fm.downloadFileFromiCloud(path);
      if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
      fm.writeString(fm.joinPath(DIR, "script-backup.js"), fm.readString(path));
      fm.write(path, fetched.data);
      return { version: fetched.version, build: fetched.build };
    }
    throw fail(`Unknown request: ${op}`);
  }
};

async function runApp(launch) {
  const wv = new WebView();
  await wv.loadHTML(buildHTML(await loadData(), launch));
  let open = true;
  const closed = wv.present(true).then(() => {
    open = false;
  });
  const pause = (ms) => new Promise((r) => Timer.schedule(ms, false, () => r(null)));
  const GONE = {}, SLOW = {};
  async function probe(js, ms) {
    try {
      return await Promise.race([wv.evaluateJavaScript(js, false), pause(ms).then(() => GONE)]);
    } catch (e) {
      return GONE;
    }
  }
  async function untilPainted() {
    await pause(300);
    for (let i = 0; i < 150 && open; i++) {
      const painted = await probe("window.__painted === true", 2e3);
      if (painted === true) return true;
      if (painted === GONE) return false;
      await pause(100);
    }
    return true;
  }
  async function redraw() {
    try {
      await Promise.race([wv.loadHTML(buildHTML(await loadData(false), launch)), pause(1e4)]);
    } catch (e) {
      console.error(e);
    }
    return untilPainted();
  }
  (async () => {
    let failed = 0;
    while (open && !await untilPainted() && ++failed <= 5) await redraw();
    launch = null;
    failed = 0;
    let pending = null, slow = 0;
    while (open) {
      if (!pending) pending = wv.evaluateJavaScript("__wait()", true).catch(() => GONE);
      let msg = await Promise.race([pending, pause(6e3).then(() => SLOW)]);
      if (!open) break;
      if (msg === SLOW) {
        if (await probe("typeof __wait", 2e3) !== GONE) {
          if (++slow >= 3) {
            pending = null;
            slow = 0;
          }
          continue;
        }
        msg = GONE;
      }
      pending = null;
      slow = 0;
      if (msg === GONE) {
        if (++failed > 5) break;
        while (open && !await redraw() && ++failed <= 5) ;
        continue;
      }
      failed = 0;
      if (changedElsewhere()) {
        await redraw();
        continue;
      }
      if (!msg) continue;
      let m;
      try {
        m = JSON.parse(msg);
      } catch (e) {
        console.error(e);
        continue;
      }
      if (m.type === "save") {
        try {
          saveData(m.data);
        } catch (e) {
          console.error(e);
        }
      } else if (m.type === "update") {
        let reply;
        try {
          reply = { id: m.id, ok: true, result: await UPDATE.handle(m.op) };
        } catch (e) {
          const error = e && e.error_code ? e : { error_code: "SCRIPT", error_message: String(e && e.message || e) };
          reply = { id: m.id, ok: false, error };
        }
        try {
          await wv.evaluateJavaScript(`__reply(${JSON.stringify(reply).replace(/</g, "\\u003c")})`, false);
        } catch (e) {
          console.error(e);
        }
      }
    }
  })();
  await closed;
}

var PALETTE = {
  blue: ["#007AFF", "#0A84FF"],
  green: ["#34C759", "#30D158"],
  orange: ["#FF9500", "#FF9F0A"],
  purple: ["#AF52DE", "#BF5AF2"],
  pink: ["#FF2D55", "#FF375F"],
  teal: ["#30B0C7", "#40CBE0"],
  yellow: ["#FFCC00", "#FFD60A"],
  indigo: ["#5856D6", "#5E5CE6"],
  brown: ["#A2845E", "#AC8E68"],
  mint: ["#00C7BE", "#63E6E2"],
  red: ["#FF3B30", "#FF453A"],
  gray: ["#8E8E93", "#98989D"]
};
var dyn = (l, d) => Color.dynamic(new Color(l), new Color(d));
var WC = {
  bg: dyn("#FFFFFF", "#1C1C1E"),
  label: dyn("#000000", "#FFFFFF"),
  sec: dyn("#8A8A8E", "#98989F"),
  fill: dyn("#E5E5EA", "#3A3A3C"),
  orange: dyn("#FF9500", "#FF9F0A"),
  red: dyn("#FF3B30", "#FF453A"),
  blue: dyn("#007AFF", "#0A84FF"),
  off: dyn("#C5C5C7", "#545458")
};
var colorOf = (h) => {
  const p = PALETTE[h.color] || PALETTE.gray;
  return dyn(p[0], p[1]);
};
var openURL = () => URLScheme.forRunningScript();
var logURL = (h) => {
  const u = openURL();
  return `${u}${u.includes("?") ? "&" : "?"}log=${encodeURIComponent(h.id)}`;
};
function text(parent, str, size, color, weight = "regular") {
  const t = parent.addText(str);
  t.font = weight === "bold" ? Font.boldRoundedSystemFont(size) : weight === "semibold" ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  if (color) t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  return t;
}
function textW(str, size) {
  let em = 0;
  for (const c of str) em += c === " " ? 0.28 : /[.,:'/]/.test(c) ? 0.34 : /[A-Z]/.test(c) ? 0.7 : /[0-9]/.test(c) ? 0.64 : /[mw]/.test(c) ? 0.88 : 0.57;
  return Math.ceil(em * size) + 2;
}
function symbol(parent, name, size, color) {
  const img = parent.addImage(SFSymbol.named(name).image);
  img.imageSize = new Size(size, size);
  if (color) img.tintColor = color;
  return img;
}
function meter(parent, width, r) {
  const track = parent.addStack();
  track.size = new Size(width, 6);
  track.cornerRadius = 3;
  track.backgroundColor = WC.fill;
  const w = r.p.frac > 0 ? Math.min(width, Math.max(6, Math.round(width * r.p.frac))) : 0;
  if (w) {
    const bar = track.addStack();
    bar.size = new Size(w, 6);
    bar.cornerRadius = 3;
    bar.backgroundColor = r.p.over ? WC.red : colorOf(r.h);
  }
  if (width - w > 0) track.addSpacer(width - w);
}
function flame(parent, r, size) {
  symbol(parent, "flame.fill", size, r.s.now ? WC.orange : WC.off);
  parent.addSpacer(2);
  text(parent, String(r.s.now), size, r.s.now ? WC.label : WC.sec, "bold");
}
var flameW = (r, size) => size + 2 + textW(String(r.s.now), size);
function plus(parent, r, size) {
  const b = parent.addStack();
  b.size = new Size(size, size);
  b.cornerRadius = size / 2;
  b.backgroundColor = WC.fill;
  b.centerAlignContent();
  const icon = Math.round(size * 0.5), side = (size - icon) / 2;
  b.addSpacer(side);
  symbol(b, r.h.timer ? "timer" : "plus", icon, WC.blue);
  b.addSpacer(side);
  return b;
}
var progressLine = (r) => r.p.each ? `${progressShort(r.h, r.p)} · ${num(r.h, r.p.now)}/${num(r.h, r.p.each)}` : progressText(r.h, r.p);
function habitRow(parent, r, width, withPlus) {
  const row = parent.addStack();
  row.centerAlignContent();
  const W = withPlus ? width - 40 : width, size = withPlus ? 13 : 12;
  const col = row.addStack();
  col.layoutVertically();
  col.size = new Size(W, 0);
  const line = col.addStack();
  line.centerAlignContent();
  line.size = new Size(W, 0);
  const short = progressShort(r.h, r.p), shortW = withPlus ? textW(short, 12) + 8 : 0;
  text(line, "●", 9, colorOf(r.h));
  line.addSpacer(4);
  const nm = line.addStack();
  nm.size = new Size(Math.max(30, W - 14 - 4 - shortW - flameW(r, size)), 0);
  text(nm, r.h.name, size, WC.label, "semibold").minimumScaleFactor = 0.85;
  nm.addSpacer();
  line.addSpacer();
  if (withPlus) {
    text(line, short, 12, r.p.over ? WC.red : WC.sec);
    line.addSpacer(8);
  }
  flame(line, r, size);
  col.addSpacer(4);
  meter(col, W, r);
  if (withPlus) {
    row.addSpacer(8);
    const hit = row.addStack();
    hit.size = new Size(32, 32);
    hit.centerAlignContent();
    plus(hit, r, 28);
    hit.url = logURL(r.h);
  }
}
function oneHabit(w, r, width, family) {
  const top = w.addStack();
  top.centerAlignContent();
  top.size = new Size(width, 0);
  const nm = top.addStack();
  nm.size = new Size(width - 34, 0);
  nm.centerAlignContent();
  text(nm, "●", 10, colorOf(r.h));
  nm.addSpacer(5);
  text(nm, r.h.name, 14, WC.label, "semibold").minimumScaleFactor = 0.75;
  nm.addSpacer();
  top.addSpacer(6);
  const b = plus(top, r, 28);
  if (family !== "small") b.url = logURL(r.h);
  w.addSpacer();
  const mid = w.addStack();
  mid.centerAlignContent();
  flame(mid, r, 34);
  const best = r.s.best > r.s.now ? `best ${r.s.best}` : periods(r.s.now, r.s.per).split(" ")[1];
  if (family === "small") text(w, best, 12, WC.sec);
  else {
    mid.addSpacer(8);
    text(mid, r.s.best > r.s.now ? `${periods(r.s.now, r.s.per).split(" ")[1]} · ${best}` : best, 13, WC.sec);
  }
  w.addSpacer();
  text(w, progressLine(r), 12, r.p.over ? WC.red : WC.sec);
  w.addSpacer(5);
  meter(w, width, r);
}
function widgetBox(family) {
  const TABLE = {
    932: [170, 364, 382],
    926: [170, 364, 382],
    896: [169, 360, 379],
    852: [158, 338, 354],
    844: [158, 338, 354],
    812: [155, 329, 345],
    736: [159, 348, 357],
    667: [148, 321, 324],
    568: [141, 292, 311]
  };
  let sw = 390, sh = 844;
  try {
    const z = Device.screenSize();
    sw = Math.min(z.width, z.height);
    sh = Math.max(z.width, z.height);
  } catch (e) {
  }
  const [small, medW, largeH] = TABLE[Math.round(sh)] || [158, 338, 354].map((v) => Math.floor(v * sw / 390));
  return family === "small" ? { w: small, h: small } : family === "medium" ? { w: medW, h: small } : { w: medW, h: largeH };
}
function buildWidget(data, family, param) {
  const w = new ListWidget(), now = new Date(), today2 = dayOf(now.getTime());
  w.url = openURL();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5).getTime();
  w.refreshAfterDate = new Date(Math.min(midnight, now.getTime() + 15 * 6e4));
  const names = String(param || "").split(",").map((s) => s.trim()).filter(Boolean);
  const same = (h, n) => h.name.trim().toLowerCase() === n.toLowerCase();
  const missing = names.find((n) => !data.habits.some((h) => same(h, n)));
  const rows = (names.length ? names.map((n) => data.habits.find((h) => same(h, n))).filter(Boolean) : data.habits).map((h) => ({ h, p: progress(data, h, today2), s: streak(data, h, today2) }));
  const one = names.length === 1 ? rows[0] : null;
  const build = rows.filter((r) => r.h.kind === "build"), filled = build.filter((r) => r.p.filled).length;
  const problem = missing ? `No habit named “${missing}”` : !rows.length ? "No habits yet" : "";
  if (family === "accessoryInline") {
    w.addText(problem || (one ? `${one.h.name} ${progressShort(one.h, one.p)} · 🔥${one.s.now}` : `${filled} of ${build.length} habits filled`));
    return w;
  }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const r = one || null;
    const top = w.addStack();
    top.addSpacer();
    symbol(top, r ? "flame.fill" : "checkmark", 15);
    top.addSpacer();
    const t = text(w, problem ? "–" : r ? String(r.s.now) : `${filled}/${build.length}`, 18, null, "bold");
    t.centerAlignText();
    return w;
  }
  if (family === "accessoryRectangular") {
    if (problem) {
      text(w, problem, 13, null, "semibold").lineLimit = 2;
      return w;
    }
    if (one) {
      text(w, one.h.name, 13, null, "semibold");
      text(w, `🔥 ${periods(one.s.now, one.s.per)}`, 17, null, "bold");
      text(w, progressLine(one), 12);
      return w;
    }
    for (const r of rows.slice(0, 3)) {
      const line = w.addStack();
      line.centerAlignContent();
      text(line, r.h.name, 13, null, "semibold");
      line.addSpacer();
      text(line, `${r.s.now}`, 13, null, "bold");
      line.addSpacer(2);
      symbol(line, "flame.fill", 11);
    }
    return w;
  }
  w.backgroundColor = WC.bg;
  w.setPadding(14, 15, 14, 15);
  const box = widgetBox(family), W = box.w - 30 - 4, H = box.h - 28;
  if (problem) {
    text(w, problem, 14, WC.label, "semibold").lineLimit = 3;
    return w;
  }
  if (one) {
    if (family === "small") w.url = logURL(one.h);
    oneHabit(w, one, W, family);
    return w;
  }
  const small = family === "small", rowH = small ? 27 : 32, gap = small ? 5 : 10;
  const list = rows.slice(0, Math.max(1, Math.floor((H + gap) / (rowH + gap))));
  list.forEach((r, i) => {
    if (i) w.addSpacer(gap);
    habitRow(w, r, W, !small);
  });
  w.addSpacer();
  return w;
}

var today = dayOf(Date.now());
if (config.runsInWidget) {
  Script.setWidget(buildWidget(await loadData(false), config.widgetFamily, args.widgetParameter));
} else if (args.shortcutParameter != null || config.runsWithSiri) {
  const data = await loadData(false);
  const r = logText(data, String(args.shortcutParameter ?? ""), today);
  if (r.logged) saveData(data);
  Script.setShortcutOutput(r.say);
} else {
  await runApp(await logLink((args.queryParameters || {}).log));
}
Script.complete();
async function logLink(id) {
  if (!id) return null;
  const data = await loadData(), h = data.habits.find((x) => x.id === id);
  if (!h) return null;
  if (h.timer || !tapAdds(h)) return { ask: id };
  const logged = addDay(h, today, tapAdds(h));
  saveData(data);
  return { logged };
}
