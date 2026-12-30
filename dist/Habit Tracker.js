// icon-color: orange; icon-glyph: fire;
// Habit Tracker 0.4.1 · build 6 · 9a5af5e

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
var quotaNow = (h) => h.quotas[h.quotas.length - 1];
var tapAdds = (h) => h.tap ?? (h.count === "times" ? 1 : 0);
var onVacation = (data, h, a, b) => data.vacations.some((v) => v.habits.includes(h.id) && dayNum(v.from) <= b && dayNum(v.to) >= a);
var succeeds = (h, total, amount) => h.kind === "build" ? total >= amount : total <= amount;
function progress(data, h, today2) {
  const q = quotaNow(h), [start, end] = periodOf(today2, q.per, data.settings.weekStart || 0);
  const total = totalIn(h, start, end);
  return {
    total,
    amount: q.amount,
    per: q.per,
    start,
    end,
    vacation: onVacation(data, h, start, end),
    filled: h.kind === "build" && total >= q.amount,
    over: h.kind === "break" && total > q.amount,
    frac: q.amount > 0 ? Math.min(1, total / q.amount) : total > 0 ? 1 : 0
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
    const ok = succeeds(h, totalIn(h, a, b), quotaAt(h, b).amount);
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
  return p.amount === 0 ? `${p.total ? num(h, p.total) + unit : "None"} ${when}` : `${num(h, p.total)} of ${num(h, p.amount)}${unit} ${when}`;
}
var progressShort = (h, p) => p.amount === 0 ? num(h, p.total) : `${num(h, p.total)}/${num(h, p.amount)}`;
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

var styles_default = ':root{--bg:#F2F2F7;--card:#FFF;--label:#000;--sec:rgba(60,60,67,.6);--ter:rgba(60,60,67,.3);\n--sep:rgba(60,60,67,.18);--fill:rgba(120,120,128,.16);--blue:#007AFF;--red:#FF3B30;--green:#34C759;\n--orange:#FF9500;--key:#FFF;--tab:rgba(249,249,249,.92);\n--c-blue:#007AFF;--c-green:#34C759;--c-orange:#FF9500;--c-purple:#AF52DE;--c-pink:#FF2D55;--c-teal:#30B0C7;\n--c-yellow:#FFCC00;--c-indigo:#5856D6;--c-brown:#A2845E;--c-mint:#00C7BE;--c-red:#FF3B30;--c-gray:#8E8E93}\n@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#1C1C1E;--label:#FFF;--sec:rgba(235,235,245,.6);\n--ter:rgba(235,235,245,.3);--sep:rgba(84,84,88,.6);--fill:rgba(120,120,128,.32);--blue:#0A84FF;--red:#FF453A;\n--green:#30D158;--orange:#FF9F0A;--key:#2C2C2E;--tab:rgba(22,22,22,.92);\n--c-blue:#0A84FF;--c-green:#30D158;--c-orange:#FF9F0A;--c-purple:#BF5AF2;--c-pink:#FF375F;--c-teal:#40CBE0;\n--c-yellow:#FFD60A;--c-indigo:#5E5CE6;--c-brown:#AC8E68;--c-mint:#63E6E2;--c-red:#FF453A;--c-gray:#98989D}}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--label);font:17px/1.3 -apple-system,system-ui,"Helvetica Neue",sans-serif;\n-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-text-size-adjust:100%}\ninput{-webkit-user-select:text;user-select:text}\nbutton{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;touch-action:manipulation;cursor:pointer}\n#view{padding:env(safe-area-inset-top) 16px calc(100px + env(safe-area-inset-bottom));min-height:100vh}\n.link{color:var(--blue);font-size:17px;padding:10px 0}\n.link:disabled{color:var(--ter)}\n.bold{font-weight:600}\n.icon{color:var(--blue);width:44px;height:44px;display:grid;place-items:center;margin-right:-10px}\n.icon svg{width:24px;height:24px}\n.large{font-size:34px;font-weight:700;letter-spacing:.3px;margin:0 0 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.title-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}\n.title-row .large{margin:0;min-width:0}\n.title-acts{display:flex;align-items:center;gap:6px;flex:none}\n.hero{background:var(--card);border-radius:14px;padding:16px}\n.hero-label{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;font-weight:600}\n.hero-amt{font-size:40px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.5px;margin:2px 0 0}\n.hero-sub{color:var(--sec);font-size:15px;margin:0 0 12px}\n.neg{color:var(--red)}\n.meter{height:6px;border-radius:3px;background:var(--fill);overflow:hidden}\n.meter i{display:block;height:100%;border-radius:3px;background:var(--green)}\n.meter.over{background:rgba(255,59,48,.28)}\n.list{margin-top:14px;display:flex;flex-direction:column;gap:10px}\n.row{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:14px;padding:12px 14px;min-height:72px;position:relative}\n.row .main{flex:1;min-width:0}\n.name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .meter{margin:7px 0 5px}\n.meta{font-size:13px;color:var(--sec);font-variant-numeric:tabular-nums}\n.amt{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}\n.amt small{display:block;font-size:12px;font-weight:400;color:var(--sec)}\n.amt.green{color:var(--green)}.amt.orange{color:var(--orange)}.amt.red{color:var(--red)}\n.empty{text-align:center;color:var(--sec);padding:36px 20px}\n.empty svg{width:56px;height:56px;color:var(--ter);margin-bottom:8px}\n.empty b{display:block;color:var(--label);font-size:20px;margin-bottom:4px}\n.pill{display:inline-block;margin-top:16px;background:var(--blue);color:#fff;border-radius:22px;padding:11px 22px;font-weight:600}\n.tabbar{position:fixed;left:0;right:0;bottom:0;display:flex;background:var(--tab);\n-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);\nborder-top:.5px solid var(--sep);padding:6px 0 max(env(safe-area-inset-bottom),12px);z-index:20}\n.tabbar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10px;font-weight:500;color:#8E8E93}\n.tabbar button.on{color:var(--blue)}\n.tabbar svg{width:28px;height:28px}\n.group{background:var(--card);border-radius:12px;overflow:hidden}\n.layer{position:fixed;left:0;right:0;top:0;height:100%;z-index:50;display:flex;flex-direction:column;justify-content:flex-end}\n.backdrop{position:absolute;inset:0;background:rgba(0,0,0,.4);opacity:0;transition:opacity .3s}\n.sheet{position:relative;background:var(--bg);border-radius:14px 14px 0 0;padding:6px 16px max(env(safe-area-inset-bottom),16px);\ntransform:translateY(100%);transition:transform .34s cubic-bezier(.2,.9,.25,1);overflow:auto;\nmax-height:calc(100% - env(safe-area-inset-top) - 56px)}\n.layer.kb .sheet{max-height:100%}\n.layer.open .backdrop{opacity:1}.layer.open .sheet{transform:none}\n.layer.closing{pointer-events:none}\n.sheet{overscroll-behavior:contain}\nbody.locked{position:fixed;left:0;right:0;overflow:hidden}\n.grabber{width:36px;height:5px;border-radius:3px;background:var(--ter);margin:0 auto 4px}\n.sheet-head{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:44px}\n.sheet-head .link:last-child{justify-self:end}.sheet-head .link:first-child{justify-self:start}\n.sheet-title{font-weight:600;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}\n.seg{display:flex;background:var(--fill);border-radius:9px;padding:2px;margin:6px 0 0}\n.seg button{flex:1;border-radius:7px;padding:6px;font-size:14px;font-weight:500}\n.seg button.on{background:var(--card);box-shadow:0 3px 8px rgba(0,0,0,.12)}\n.amount{text-align:center;font-size:48px;font-weight:600;font-variant-numeric:tabular-nums;margin:6px 0 0;letter-spacing:-1px}\n.amount.zero{color:var(--ter)}\n.after{text-align:center;color:var(--sec);font-size:15px;min-height:20px;margin-bottom:12px;font-variant-numeric:tabular-nums}\n.keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:4px}\n.keypad button{height:46px;border-radius:10px;background:var(--key);font-size:26px;box-shadow:0 1px 0 rgba(0,0,0,.12)}\n.keypad button:active{background:var(--fill)}\n.layer.kb .keypad{display:none}\n.form{background:var(--card);border-radius:12px;margin-top:8px}\n.form label{display:flex;align-items:center;padding:0 16px;min-height:48px;gap:12px}\n.form label+label{border-top:.5px solid var(--sep)}\n.form input{flex:1;min-width:0;background:none;border:0;outline:none;font:inherit;color:var(--label);text-align:right;padding:12px 0}\n.note{font-size:13px;color:var(--sec);margin:8px 16px 18px}\n.danger-btn{width:100%;background:var(--card);color:var(--red);border-radius:12px;height:50px;margin-bottom:6px}\n.layer.as .sheet{background:transparent;padding:0 8px max(env(safe-area-inset-bottom),8px)}\n.as-group{border-radius:14px;overflow:hidden;margin-bottom:8px;text-align:center;background:var(--card)}\n.as-msg{padding:14px 16px;font-size:13px;color:var(--sec);border-bottom:.5px solid var(--sep)}\n.as-msg b{display:block;font-weight:600;margin-bottom:3px}\n.as-btn{width:100%;height:56px;font-size:20px;color:var(--blue);background:var(--card)}\n.as-btn.danger{color:var(--red)}.as-btn.cancel{font-weight:600;border-radius:14px}\n.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:1px;flex:none}\n.swatches{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;padding:16px}\n.swatch{aspect-ratio:1;border-radius:50%;width:100%}\n.swatch.on{box-shadow:0 0 0 3px var(--card),0 0 0 5.5px var(--label)}\n.form-title{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;margin:18px 16px 6px}\n.toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;\nbackground:rgba(30,30,30,.92);color:#fff;padding:10px 18px;border-radius:20px;font-size:15px;font-weight:500;\ntransition:all .25s;z-index:60;white-space:nowrap;pointer-events:none}\n.toast.show{opacity:1;transform:translate(-50%,0)}\n.add-btn{width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:50px;margin-top:14px}\n.add-btn:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.set-row{display:flex;align-items:center;gap:10px;width:100%;padding:0 16px;min-height:48px;text-align:left;position:relative}\n.set-row+.set-row::before{content:"";position:absolute;left:16px;right:16px;top:0;height:.5px;background:var(--sep)}\n.set-row span{flex:1}.set-row .val{flex:none;color:var(--sec)}.set-row svg{color:var(--ter);flex:none}\n.set-row .val.accent{color:var(--blue)}\n.pick{display:flex;align-items:center;background:var(--card);border-radius:12px;height:48px;padding:0 16px;position:relative}\n.pick select{flex:1;min-width:0;height:100%;border:0;background:none;font:inherit;font-size:17px;color:var(--label);-webkit-appearance:none;appearance:none;outline:none}\n.pick .chevdown{color:var(--ter);transform:rotate(90deg);display:flex}\n\n/* Habits */\n[hidden]{display:none!important}\n.form-title:first-child{margin-top:4px}\n.title-row+.form-title{margin-top:0}\n.form-title+.list{margin-top:0}\n.row.habit{min-height:80px;cursor:pointer}\n.row.habit:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.row .meter i{transition:width .3s}\n.habit .meta{display:flex;align-items:center;white-space:pre;overflow:hidden}\n.habit.over .meta{color:var(--red)}\n.ok{color:var(--green);display:inline-flex;margin-right:5px}.ok svg{width:13px;height:13px}\n.palm{display:inline-flex;margin-left:6px;color:var(--c-teal)}.palm svg{width:16px;height:16px}\n.running{color:var(--blue);font-weight:600}\n.streak{flex:none;width:58px;text-align:center;color:var(--ter)}\n.streak div{display:flex;align-items:center;justify-content:center;gap:2px;font-size:20px;font-variant-numeric:tabular-nums}\n.streak svg{width:20px;height:20px}\n.streak small{display:block;font-size:11px;color:var(--sec);white-space:nowrap}\n.core{fill:var(--card);opacity:.55}\n.lit .core{fill:#FFD60A;opacity:1}\n.streak.lit svg,.fl.lit{color:var(--orange)}.streak.lit b{color:var(--label)}\n.toast.with-undo{display:flex;align-items:center;gap:14px;pointer-events:auto;width:max-content}\n.toast span{overflow:hidden;text-overflow:ellipsis}\n.toast button{color:#64B5FF;font-weight:600;flex:none;margin:-10px -18px -10px 0;padding:10px 18px 10px 4px}\n\n/* Jiggling, to rearrange, edit and delete */\n#editBtn{display:none}body.edit #editBtn{display:block}\n.del{display:none;position:absolute;left:-8px;top:-8px;width:26px;height:26px;border-radius:50%;background:#8E8E93;place-items:center;z-index:2;box-shadow:0 1px 4px rgba(0,0,0,.3)}\n.del::after{content:"";position:absolute;inset:-9px}\n.del span{width:11px;height:2.5px;background:#fff;border-radius:2px;display:block}\n.grip{display:none;color:var(--ter);width:22px;flex:none}\nbody.edit .del{display:grid}body.edit .grip{display:block}\nbody.edit .habit{animation:jiggle .25s ease-in-out infinite alternate}\nbody.dragging .habit{animation:none}\nbody.dragging .habit:not(.lifted){transition:transform .22s cubic-bezier(.2,.8,.2,1)}\n.lifted{z-index:5;box-shadow:0 16px 36px rgba(0,0,0,.28)}\n@keyframes jiggle{from{transform:rotate(-.45deg)}to{transform:rotate(.45deg)}}\n\n/* Amounts */\n.act{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:46px;font-weight:600;margin-bottom:10px}\n.act svg{width:16px;height:16px}\n.act.discard{color:var(--red)}\n.keypad{padding-bottom:2px}\n\n/* Forms */\n.form label span,.hm>span{flex:none}\n.form input::placeholder{color:var(--ter)}\n.form input[type=date]{-webkit-appearance:none;appearance:none;min-height:46px;text-align:right}\n.form input::-webkit-date-and-time-value{text-align:right}\n.form-title+.seg{margin-top:0}\n.seg+.form{margin-top:10px}\n.form label[hidden]+label,.form label[hidden]+label[hidden]+.hm{border-top:0}\n.hm{display:flex;align-items:center;min-height:48px;padding:0 16px;gap:10px}\n.hm>span{flex:1}\n.form .hm label{padding:0;min-height:0;gap:4px;border:0;color:var(--sec)}\n.form .hm input{width:52px;flex:none;background:var(--fill);border-radius:8px;padding:6px 10px}\n.form-btns{margin-top:22px}\n.add-btn.first{margin-top:0}\n.set-row .dot{display:inline-block}\n.check svg{visibility:hidden;color:var(--blue)!important}.check.on svg{visibility:visible}\n.stepper{display:flex;align-items:center;background:var(--fill);border-radius:9px;flex:none}\n.stepper button{width:44px;height:34px;display:grid;place-items:center}\n.set-row .stepper svg{width:17px;height:17px;color:var(--blue)}\n.set-row .stepper button:disabled svg{color:var(--ter)}\n.stepper b{min-width:26px;text-align:center;font-variant-numeric:tabular-nums;font-weight:600}\n\n/* History */\n.month{display:flex;align-items:center;justify-content:space-between;margin:0 0 4px}\n.month .icon{margin:0}.month .icon svg{width:20px;height:20px}\n.month .icon:disabled{color:var(--ter)}\n/* One size for every view and month: a calendar of six weeks. */\n.cal{padding:10px 8px;min-height:354px;display:flex;flex-direction:column}\n.hviews{margin:0 0 6px}\n.cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}\n.heads{font-size:11px;font-weight:600;color:var(--sec);text-align:center;margin-bottom:4px}\n.cell{height:50px;border-radius:9px;display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:5px;position:relative;font-size:15px;font-variant-numeric:tabular-nums}\n.cell:first-child{grid-column-start:var(--lead)}\n.cell .d{line-height:19px}\n.cell:disabled{color:var(--ter)}\n.cell.today{background:var(--label);color:var(--bg)}\n.cell.away::after{content:"";position:absolute;left:5px;right:5px;bottom:2px;height:2.5px;border-radius:2px;background:var(--c-teal);opacity:.7}\n.cell small{font-size:10.5px;line-height:11px;font-weight:600}\n.cell.did::before{content:"";position:absolute;inset:0;border-radius:9px;background:var(--c);opacity:.28}\n.dots{display:grid;grid-template-columns:repeat(3,7px);gap:2px;justify-content:center}\n.dots i{width:7px;height:7px;border-radius:50%;background:var(--c)}\n.dots i.ring{background:none;border:2px solid var(--c)}\n.chips{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}\n.hchip{display:flex;align-items:center;min-width:0;height:42px;border-radius:10px;padding:0 12px;background:var(--card);font-size:15px;border:1.5px solid transparent}\n.hchip span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hchip .dot{background:var(--c)}.hchip .dot.ring{background:none;border:2.5px solid var(--c)}\n.hchip.on{border-color:var(--blue)}.hchip.off{background:none;border-color:var(--sep);color:var(--sec)}\n.stats{margin-top:12px;padding:14px 16px}\n.three{display:grid;grid-template-columns:repeat(3,1fr);margin-top:8px}\n.three b{display:flex;align-items:center;gap:3px;font-size:24px;font-variant-numeric:tabular-nums}\n.three small{font-size:15px;font-weight:500;color:var(--sec);white-space:pre}\n.three span{font-size:13px;color:var(--sec)}\n.fl{display:inline-flex;color:var(--ter)}.fl svg{width:22px;height:22px}\n\n/* History by week and month */\n.pbody{flex:1;display:flex;flex-direction:column}\n.pgrid{display:grid;grid-template-columns:92px repeat(6,minmax(0,1fr));align-items:center;flex:none}\n.heads span{white-space:nowrap}\n.pgrid.heads span,.bheads span{font-size:10px}\n.pname{text-align:left;font-size:13px;line-height:15px;font-weight:500;padding:4px 6px;height:100%;display:flex;align-items:center;min-width:0}\n.pname span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;min-width:0;overflow-wrap:anywhere}\n.sq{height:40px;display:grid;place-items:center;position:relative}\n.sq span{width:28px;height:28px;border-radius:8px;background:var(--fill);position:relative;overflow:hidden;display:block}\n.sq i{position:absolute;left:0;right:0;bottom:0;background:var(--c)}\n.sq.part i{opacity:.6}\n.sq.over i{background:var(--red)}\n.sq svg{position:absolute;inset:4px;color:#fff}\n.sq.amount i{background:var(--c-gray);opacity:.5}\n.sq.none span{background:none;border:1.5px solid var(--sep)}\n.sq.now span{box-shadow:0 0 0 1.5px var(--card),0 0 0 3px var(--ter)}\n.sq.sel span,.sq.now.sel span{box-shadow:0 0 0 1.5px var(--card),0 0 0 3.5px var(--label)}\n.sq.away::after,.bar.away::after{content:"";position:absolute;left:50%;width:22px;margin-left:-11px;bottom:0;height:2.5px;border-radius:2px;background:var(--c-teal)}\n.readout{height:26px;padding-top:4px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;font-variant-numeric:tabular-nums}\n.bars{flex:1;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));padding-top:20px}\n.bar{position:relative;display:flex;padding-bottom:6px}\n.plot{flex:1;position:relative;border-bottom:.5px solid var(--sep)}\n.plot i{position:absolute;left:18%;right:18%;bottom:0;min-height:2px;border-radius:5px 5px 0 0;background:var(--c);font-style:normal}\n.bar.none .plot i{display:none}\n.plot b{position:absolute;left:-14px;right:-14px;bottom:100%;margin-bottom:3px;text-align:center;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--label)}\n.bar.part .plot i{background:none}\n.bar.part .plot i::before{content:"";position:absolute;inset:0;border-radius:inherit;background:var(--c);opacity:.45}\n.bar.over .plot i{background:var(--red)}.bar.amount .plot i{background:var(--c-gray)}\n.plot u{position:absolute;left:0;right:0;height:0;border-top:1.5px dashed var(--sec)}\n.bar.sel::before{content:"";position:absolute;inset:-18px 2px 0;border-radius:9px;background:var(--fill)}\n.bheads{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));margin:4px 0 0}\n@media (prefers-color-scheme:dark){.seg button.on{background:#636366}}\n/* Long names and units: the name gives way first, then the amount. */\n.readout .dot{margin-right:6px}\n.readout .who{flex:0 1 auto;min-width:56px;overflow:hidden;text-overflow:ellipsis;margin-right:8px;color:var(--sec)}\n.readout .said{flex:0 0 auto;max-width:calc(100% - 80px);overflow:hidden;text-overflow:ellipsis}\n.readout .dot+.said{max-width:calc(100% - 20px)}\n.set-row .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.set-row .val.cut{max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.amount.long{font-size:26px;line-height:62px;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n';

var NAME = "Habit Tracker";
var FOLDER = "HabitTracker";
var VERSION = "0.4.1";
var BUILD = "6 · 9a5af5e";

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
${'(()=>{var Z=window.__boot,xe=Z.name,Nt=Z.ver,Ht=Z.build,G=Z.launch,c=Z.data;c.version=c.version||1;c.habits=c.habits||[];c.vacations=c.vacations||[];c.settings=c.settings||{};for(let t of c.habits)t.days=t.days||{};var bt=()=>c.habits.sort((t,e)=>+(t.kind==="break")-+(e.kind==="break"));bt();var V=null,st="";window.__wait=function(){if(st){let e=st;st="",completion(e);return}let t=completion;V=t,setTimeout(()=>{V===t&&(V=null,t(""))},2e3)};document.addEventListener("visibilitychange",()=>{if(!document.hidden&&V){let t=V;V=null,t("")}});function D(){let t=JSON.stringify({type:"save",data:c});if(V){let e=V;V=null,e(t)}else st=t}function q(t){let[e,o,n]=t.split("-").map(Number);return Math.round(Date.UTC(e,o-1,n)/864e5)}var E=t=>new Date(t*864e5).toISOString().slice(0,10);function rt(t){let e=new Date(t);return Math.round(Date.UTC(e.getFullYear(),e.getMonth(),e.getDate())/864e5)}var $t=t=>((t+4)%7+7)%7;function O(t,e,o=0){if(e==="day")return[t,t];if(e==="week"){let i=t-($t(t)-o+7)%7;return[i,i+6]}let n=new Date(t*864e5),s=n.getUTCFullYear(),a=n.getUTCMonth();return[Math.round(Date.UTC(s,a,1)/864e5),Math.round(Date.UTC(s,a+1,0)/864e5)]}var Bt=t=>Math.round(t*100)/100;function it(t,e,o){let n=0;if(o-e>60)for(let s in t.days){let a=q(s);a>=e&&a<=o&&(n+=t.days[s])}else for(let s=e;s<=o;s++)n+=t.days[E(s)]||0;return Bt(n)}function vt(t,e){let o=t.quotas[0];for(let n of t.quotas)q(n.from)<=e&&(o=n);return o}var j=t=>t.quotas[t.quotas.length-1],R=t=>t.tap??(t.count==="times"?1:0),P=(t,e,o,n)=>t.vacations.some(s=>s.habits.includes(e.id)&&q(s.from)<=n&&q(s.to)>=o),ht=(t,e,o)=>t.kind==="build"?e>=o:e<=o;function gt(t,e,o){let n=j(e),[s,a]=O(o,n.per,t.settings.weekStart||0),i=it(e,s,a);return{total:i,amount:n.amount,per:n.per,start:s,end:a,vacation:P(t,e,s,a),filled:e.kind==="build"&&i>=n.amount,over:e.kind==="break"&&i>n.amount,frac:n.amount>0?Math.min(1,i/n.amount):i>0?1:0}}function _(t,e,o){let n=j(e).per,s=t.settings.weekStart||0,a=e.quotas.length-1;for(;a>0&&e.quotas[a-1].per===n;)a--;let i=q(e.quotas[a].from);if(a===0)for(let d in e.days)i=Math.min(i,q(d));let p=0,b=0,l=0,$=0;for(let[d,L]=O(i,n,s);d<=o;[d,L]=O(L+1,n,s)){let x=L>=o;if(ht(e,it(e,d,L),vt(e,L).amount)){if(x&&e.kind==="break")continue;p++,l++,$++,b=Math.max(b,p)}else{if(x&&e.kind==="build"||P(t,e,d,L)||e.kind==="build"&&d<i)continue;p=0,$++}}return{now:p,best:b,good:l,of:$,per:n}}var Yt={day:0,week:1,month:2};function Ot(t,e,o,n,s,a){let i=vt(e,s),p=it(e,n,s),b=q(e.quotas[0].from);for(let x in e.days)b=Math.min(b,q(x));let l={total:p,amount:i.amount,per:i.per,good:0,of:0,vacation:P(t,e,n,s)};if(s<b||n>a)return{...l,how:"none",state:"none",frac:0};if(i.per===o){let x=ht(e,p,i.amount);return{...l,how:"quota",state:x?"good":e.kind==="break"?"over":"part",frac:e.kind==="break"?1:Math.min(1,p/i.amount)}}if(Yt[i.per]>Yt[o])return{...l,how:"amount",state:"amount",frac:p>0?1:0};let $=t.settings.weekStart||0,d=0;for(let[x,h]=O(n,i.per,$);h<=s;[x,h]=O(h+1,i.per,$)){if(h<b)continue;let T=ht(e,it(e,x,h),vt(e,h).amount),r=h<a;if(T&&(r||e.kind==="build"&&x<=a))l.good++;else if(!T&&(r||e.kind==="break")){if(P(t,e,x,h)||e.kind==="build"&&x<b)continue;d++}l.of++}let L=l.of?l.good===l.of?"good":e.kind==="break"&&d&&!l.good?"over":"part":"none";return{...l,how:"count",state:L,frac:L==="over"?1:l.of?l.good/l.of:0}}function lt(t){let e=Math.floor(t/60),o=Math.round(t%60);return e?o?`${e}h ${o}m`:`${e}h`:`${o}m`}var yt=t=>{let[e,o]=String(Bt(t)).split(".");return e.replace(/\\B(?=(\\d{3})+(?!\\d))/g,",")+(o?"."+o:"")},z=(t,e)=>t.count==="time"?lt(e):yt(e),B=(t,e)=>t.count==="time"?lt(e):`${yt(e)} ${t.count==="custom"?t.unit:e===1?"time":"times"}`;function Lt(t,e){let o=e.per==="day"?"today":`this ${e.per}`,n=t.count==="custom"?` ${t.unit}`:"";return e.amount===0?`${e.total?z(t,e.total)+n:"None"} ${o}`:`${z(t,e.total)} of ${z(t,e.amount)}${n} ${o}`}var kt=(t,e)=>e.how==="none"?"Not added yet":e.how==="amount"?B(t,e.total):e.how==="count"?e.of?`${e.good} of ${W(e.of,e.per)}`:"Vacation":e.amount===0?e.total?B(t,e.total):"None":`${z(t,e.total)} of ${B(t,e.amount)}`,W=(t,e)=>`${yt(t)} ${e}${t===1?"":"s"}`,J=["green","blue","orange","purple","teal","pink","indigo","yellow","mint","red","brown","gray"];var ct=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),y=t=>String(t).replace(/[&<>"\']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"})[e]),U=t=>t.target,g=(t,e=document)=>e.querySelector(t),M=()=>rt(Date.now()),N=(t,e)=>new Date(t*864e5).toLocaleDateString("en-US",{...e,timeZone:"UTC"}),dt=t=>{let e=M();return t===e?"Today":t===e-1?"Yesterday":N(t,{weekday:"short",month:"short",day:"numeric"})};function ut(t){return t=String(t||"").trim().replace(",","."),/^\\d*\\.?\\d+$|^\\d+\\.$/.test(t)?Math.round(parseFloat(t)*100)/100:null}var K=(t,e,o)=>`<svg viewBox="0 0 ${t} ${t}" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round">${o}</svg>`,S={grip:\'<svg viewBox="0 0 22 22" width="22" height="22"><path d="M4 7h14M4 11h14M4 15h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>\',habits:K(28,1.9,\'<path d="M4.5 8l2 2 3.6-4M4.5 19l2 2 3.6-4M14 8.5h9.5M14 19.5h9.5"/>\'),calendar:K(28,1.9,\'<rect x="4" y="5.5" width="20" height="18" rx="3"/><path d="M4 11h20M9.5 3.2v4M18.5 3.2v4M9.5 15.3h.01M14 15.3h.01M18.5 15.3h.01M9.5 19.3h.01M14 19.3h.01"/>\'),flame:\'<svg viewBox="0 0 24 24"><path d="M13.2 1.6C13.600 5 15.400 6.800 17 8.700c1.600 1.900 2.800 3.900 2.800 6.300 0 4.300-3.500 7.400-7.800 7.400S4.200 19.300 4.200 15c0-2.700 1.200-4.800 2.700-6.500.3 1.500 1 2.500 2.100 3C8.700 7.500 10 3.800 13.200 1.600z" fill="currentColor"/><path class="core" d="M12.300 12.200c.3 1.500 1.200 2.200 2 3.200.6.8 1 1.500 1 2.400 0 1.900-1.500 3.100-3.300 3.100s-3.300-1.200-3.300-3.100c0-2.300 2-3.400 3.600-5.600z"/></svg>\',palm:K(24,1.8,\'<path d="M12.500 9.500c-.3 4-1 7.500-2.500 11M12.500 9.500C10.500 6 7 5.500 4.500 8c3 0 5 .3 8 1.500zM12.500 9.500c-3.500-.5-6 1-6.500 4.500 2-2 4-3.500 6.500-4.500zM12.500 9.500c1-3.500 4-5 7-3.300-3 .5-5 1.500-7 3.300zM12.500 9.500c3.500-.5 6.500 1.300 6.500 5-1.700-2.500-3.800-4-6.500-5zM5 20.500h12"/>\'),play:\'<svg viewBox="0 0 24 24"><path d="M7 4.800v14.400c0 .8.9 1.300 1.600.9l11.400-7.200c.6-.4.6-1.400 0-1.800L8.600 3.900C7.900 3.500 7 4 7 4.800z" fill="currentColor"/></svg>\',plus:K(24,2.2,\'<path d="M12 5v14M5 12h14"/>\'),minus:K(24,2.2,\'<path d="M5 12h14"/>\'),back:K(24,2.4,\'<path d="M15 5l-7 7 7 7"/>\'),next:K(24,2.4,\'<path d="M9 5l7 7-7 7"/>\'),gear:\'<svg viewBox="0 0 24 24"><path d="M12 1.8L12.4 1.81L12.8 1.83L13.2 1.87L13.53 2.36L13.7 3.43L13.82 4.43L14.04 4.78L14.32 4.87L14.6 4.96L14.87 5.07L15.14 5.19L15.4 5.32L15.66 5.46L16.07 5.36L16.85 4.73L17.74 4.1L18.31 3.99L18.62 4.24L18.92 4.51L19.21 4.79L19.49 5.08L19.76 5.38L20.01 5.69L19.9 6.26L19.27 7.15L18.64 7.93L18.54 8.34L18.68 8.6L18.81 8.86L18.93 9.13L19.04 9.4L19.13 9.68L19.22 9.96L19.57 10.18L20.57 10.3L21.64 10.47L22.13 10.8L22.17 11.2L22.19 11.6L22.2 12L22.19 12.4L22.17 12.8L22.13 13.2L21.64 13.53L20.57 13.7L19.57 13.82L19.22 14.04L19.13 14.32L19.04 14.6L18.93 14.87L18.81 15.14L18.68 15.4L18.54 15.66L18.64 16.07L19.27 16.85L19.9 17.74L20.01 18.31L19.76 18.62L19.49 18.92L19.21 19.21L18.92 19.49L18.62 19.76L18.31 20.01L17.74 19.9L16.85 19.27L16.07 18.64L15.66 18.54L15.4 18.68L15.14 18.81L14.87 18.93L14.6 19.04L14.32 19.13L14.04 19.22L13.82 19.57L13.7 20.57L13.53 21.64L13.2 22.13L12.8 22.17L12.4 22.19L12 22.2L11.6 22.19L11.2 22.17L10.8 22.13L10.47 21.64L10.3 20.57L10.18 19.57L9.96 19.22L9.68 19.13L9.4 19.04L9.13 18.93L8.86 18.81L8.6 18.68L8.34 18.54L7.93 18.64L7.15 19.27L6.26 19.9L5.69 20.01L5.38 19.76L5.08 19.49L4.79 19.21L4.51 18.92L4.24 18.62L3.99 18.31L4.1 17.74L4.73 16.85L5.36 16.07L5.46 15.66L5.32 15.4L5.19 15.14L5.07 14.87L4.96 14.6L4.87 14.32L4.78 14.04L4.43 13.82L3.43 13.7L2.36 13.53L1.87 13.2L1.83 12.8L1.81 12.4L1.8 12L1.81 11.6L1.83 11.2L1.87 10.8L2.36 10.47L3.43 10.3L4.43 10.18L4.78 9.96L4.87 9.68L4.96 9.4L5.07 9.13L5.19 8.86L5.32 8.6L5.46 8.34L5.36 7.93L4.73 7.15L4.1 6.26L3.99 5.69L4.24 5.38L4.51 5.08L4.79 4.79L5.08 4.51L5.38 4.24L5.69 3.99L6.26 4.1L7.15 4.73L7.93 5.36L8.34 5.46L8.6 5.32L8.86 5.19L9.13 5.07L9.4 4.96L9.68 4.87L9.96 4.78L10.18 4.43L10.3 3.43L10.47 2.36L10.8 1.87L11.2 1.83L11.6 1.81Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>\',cross:\'<svg viewBox="0 0 16 16"><path d="M4.500 4.500l7 7M11.500 4.500l-7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>\',tick:\'<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>\',disc:\'<svg viewBox="0 0 8 14" width="8" height="14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>\'};var wt=6;function Vt(t){if(v.sel=null,v.hview!=="day")v.back=Math.max(0,v.back-t);else{let[e,o]=O(v.month??M(),"month");v.month=t<0?e-1:o+1}w()}function jt(){if(!c.habits.length)return tt("History")+`<div class="empty">${S.calendar}<b>No habits yet</b></div>`;let t=H(v.only);t||(v.only=null);let e=v.hview==="day"?ce(t):me(v.hview,t);return tt("History")+`\n      <div class="seg hviews">${[["day","Day"],["week","Week"],["month","Month"]].map(([o,n])=>`<button data-act="hview" data-id="${o}" class="${v.hview===o?"on":""}">${n}</button>`).join("")}</div>\n      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Earlier">${S.back}</button>\n        <b>${e.label}</b>\n        <button class="icon" data-act="month" data-id="1" aria-label="Later"${e.latest?" disabled":""}>${S.next}</button></div>\n      <div class="group cal">${e.html}</div>\n      <div class="chips">${c.habits.map(o=>`<button class="hchip${t===o?" on":""}${t&&t!==o?" off":""}" data-act="pick" data-id="${o.id}" aria-pressed="${t===o}">\n        <span class="dot${o.kind==="break"?" ring":""}" style="--c:${A(o)}"></span><span>${y(o.name)}</span></button>`).join("")}</div>\n      ${t?ue(t):""}`}function ce(t){let e=M(),[o,n]=O(v.month??e,"month"),s=c.settings.weekStart||0,a=($t(o)-s+7)%7,i="";for(let p=o;p<=n;p++)i+=de(p,o,e,t);return{label:N(o,{month:"long",year:"numeric"}),latest:n>=e,html:`\n        <div class="cal-grid heads">${[0,1,2,3,4,5,6].map(p=>`<span>${"SMTWTFS"[(p+s)%7]}</span>`).join("")}</div>\n        <div class="cal-grid" id="cal" style="--lead:${a+1}">${i}</div>`}}function de(t,e,o,n){let s=E(t),a=t-e+1,i=c.habits.filter(d=>d.days[s]&&(!n||d===n)),p=t<=o&&(n?P(c,n,t,t):c.vacations.some(d=>q(d.from)<=t&&q(d.to)>=t)),b=[N(t,{month:"long",day:"numeric"}),...i.map(d=>`${d.name}: ${B(d,d.days[s])}`),...p?["Vacation"]:[]].join(", "),l="",$="";return n?i.length&&($=` style="--c:${A(n)}"`,l=`<small>${z(n,n.days[s]).replace(" ","<br>")}</small>`):l=`<span class="dots">${i.slice(0,6).map(d=>`<i class="${d.kind==="break"?"ring":""}" style="--c:${A(d)}"></i>`).join("")}</span>`,`<button class="cell${t===o?" today":""}${p?" away":""}${n&&i.length?" did":""}" data-act="day" data-id="${t}"${t>o?" disabled":""} aria-label="${y(b)}"${$}><span class="d">${a}</span>${l}</button>`}function ue(t){let e=_(c,t,M()),o=j(t),n=(s,a)=>`<div><b>${s}</b><span>${a}</span></div>`;return`<section class="hero stats" id="stats">\n        <div class="hero-label">${t.kind==="build"?"At least":"At most"} ${y(B(t,o.amount))} a ${o.per}</div>\n        <div class="three">${n(`<i class="fl${e.now?" lit":""}">${S.flame}</i>${e.now}`,`${W(e.now,e.per).split(" ")[1]} now`)}${n(e.best,"best")}${n(`${e.good}<small> of ${e.of}</small>`,t.kind==="build"?"filled":"kept")}</div>\n      </section>`}var xt=t=>N(t,{month:"short",day:"numeric"}),It=(t,e)=>`${xt(t)} – ${E(t).slice(0,7)===E(e).slice(0,7)?N(e,{day:"numeric"}):xt(e)}`;function me(t,e){let o=M(),n=c.settings.weekStart||0,s=[O(o,t,n)];for(let r=1;r<wt*(v.back+1);r++)s.unshift(O(s[0][0]-1,t,n));s.splice(wt);let a=s[0][0],i=s[wt-1][1],p=r=>E(r).slice(0,4),b=t==="week"?It(a,i)+(p(i)===p(o)?"":`, ${p(i)}`):`${N(a,{month:"short",...p(a)===p(i)?{}:{year:"numeric"}})} – ${N(i,{month:"short",year:"numeric"})}`,l=(r,u)=>t==="week"?It(r,u):N(r,{month:"long",year:"numeric"}),$=s.map(([r])=>`<span>${t==="week"?xt(r):N(r,{month:"short"})}</span>`).join(""),d=r=>s.map(([u,k])=>{let m=Ot(c,r,t,u,k,o);return{a:u,r:m,now:k>=o,on:!!v.sel&&v.sel.id===r.id&&v.sel.a===u,say:`${l(u,k)}: ${kt(r,m)}${m.vacation&&m.how!=="none"&&kt(r,m)!=="Vacation"?" · Vacation":""}`}}),L="",x=(r,u,k,m)=>(u.on&&(L=`<span class="dot" style="background:${A(r)}"></span>${e?"":`<span class="who">${y(r.name)}</span>`}<span class="said">${y(u.say)}</span>`),`<button class="${k} ${u.r.state}${u.now?" now":""}${u.on?" sel":""}${u.r.vacation&&u.r.how!=="none"?" away":""}" data-act="period" data-id="${r.id}:${u.a}"${u.r.how==="none"?" disabled":""} aria-label="${y(`${r.name}, ${u.say}`)}">${m}</button>`),h=Math.max(40,Math.min(48,Math.floor(288/c.habits.length))),T=e?pe(e,d(e),x,$):`\n        <div class="pgrid heads"><span></span>${$}</div>\n        ${c.habits.map(r=>`<div class="pgrid" style="--c:${A(r)};height:${h}px"><button class="pname" data-act="pick" data-id="${r.id}"><span>${y(r.name)}</span></button>${d(r).map(u=>x(r,u,"sq",`<span><i style="height:${Math.round(u.r.frac*100)}%"></i>${u.r.state==="over"?S.cross:""}</span>`)).join("")}</div>`).join("")}`;return{label:b,latest:v.back===0,html:`<div class="pbody">${T}</div><div class="readout" aria-live="polite">${L}</div>`}}function pe(t,e,o,n){let s=Math.max(1,...e.map(a=>Math.max(a.r.total,a.r.how==="quota"?a.r.amount:0)));return`<div class="bars" style="--c:${A(t)}">${e.map(a=>{let{r:i}=a,p=i.how==="count",b=i.how==="none"?0:p?i.good/(i.of||1):i.total/s,l=i.how==="quota"?i.amount/s:p&&i.of?1:null,$=i.how==="none"||p&&!i.of?"":p?`${i.good}/${i.of}`:z(t,i.total);return o(t,a,"bar",`<span class="plot"><i style="height:${(b*100).toFixed(1)}%"><b>${$}</b></i>${l===null?"":`<u style="bottom:${(l*100).toFixed(1)}%"></u>`}</span>`)}).join("")}</div><div class="bheads heads">${n}</div>`}var v={tab:"habits",hview:"day",month:null,back:0,sel:null,only:null,edit:!1},mt=g("#view");function F(t){v.edit=t,document.body.classList.toggle("edit",t)}var tt=t=>`<div class="title-row"><h1 class="large">${t}</h1><span class="title-acts"><button class="link bold" data-act="edit" id="editBtn">Done</button><button class="icon" data-act="settings" aria-label="Settings">${S.gear}</button></span></div>`,A=t=>`var(--c-${y(t.color)})`,pt=new Set,Ft=0;function w(){Ft=M(),pt.forEach(t=>t()),mt.innerHTML=v.tab==="history"?jt():fe(),g("#tabbar").innerHTML=`<button data-act="tab" data-id="habits" class="${v.tab==="habits"?"on":""}">${S.habits}<span>Habits</span></button><button data-act="tab" data-id="history" class="${v.tab==="history"?"on":""}">${S.calendar}<span>History</span></button>`}function Ut(){setInterval(()=>{M()!==Ft&&!document.body.classList.contains("dragging")&&w(),document.querySelectorAll("[data-clock]").forEach(t=>{t.textContent=zt(Number(t.dataset.clock))})},1e3)}function zt(t){let e=Math.max(0,Math.floor((Date.now()-t)/1e3)),o=Math.floor(e/3600),n=Math.floor(e/60)%60,s=a=>String(a).padStart(2,"0");return(o?`${o}:${s(n)}`:String(n))+":"+s(e%60)}var et=t=>`${t.name} · ${Lt(t,gt(c,t,M()))}`;function fe(){if(!c.habits.length)return tt("Habits")+`<div class="empty">${S.habits}<b>No habits yet</b><button class="pill" data-act="add" data-id="build">New Habit</button></div>`;let t=(e,o)=>{let n=ot(e);return n.length?`<div class="form-title">${o}</div><div class="list">${n.map(be).join("")}</div>`:""};return tt("Habits")+t("build","Build")+t("break","Break")+\'<button class="add-btn" data-act="add" data-id="build">New Habit</button>\'}function be(t){let e=gt(c,t,M()),o=_(c,t,M()),n=t.kind==="break"&&e.over?"var(--red)":A(t),s=e.filled?`<span class="ok">${S.tick}</span>`:"";return`\n      <div class="row habit${e.over?" over":""}" role="button" data-act="habit" data-id="${t.id}">\n        <button class="del" data-act="del" data-id="${t.id}" aria-label="Delete ${y(t.name)}"><span></span></button>\n        <div class="main">\n          <div class="name"><span class="dot" style="background:${A(t)}"></span>${y(t.name)}</div>\n          <div class="meter"><i style="width:${(e.frac*100).toFixed(1)}%;background:${n}"></i></div>\n          <div class="meta">${s}${t.timer?`<span class="running" data-clock="${t.timer}">${zt(t.timer)}</span> · `:""}${y(Lt(t,e))}${e.vacation?`<span class="palm" role="img" aria-label="Vacation">${S.palm}</span>`:""}</div>\n        </div>\n        <div class="streak${o.now?" lit":""}" aria-label="Streak: ${W(o.now,o.per)}, best ${o.best}">\n          <div>${S.flame}<b>${o.now}</b></div><small>${o.best>o.now?`best ${o.best}`:W(o.now,o.per).split(" ")[1]}</small></div>\n        <div class="grip">${S.grip}</div>\n      </div>`}var H=t=>c.habits.find(e=>e.id===t),ot=t=>c.habits.filter(e=>e.kind===t),Mt=[],ft=[];function St(t,e,o){let n=H(t);n&&(o>0?n.days[E(e)]=o:delete n.days[E(e)])}function Et(t,e,o){o=Math.max(0,Math.round(o*100)/100);let n=t.days[E(e)]||0;o!==n&&(ft.push({id:t.id,day:e,was:n,now:o}),Mt.length=0,St(t.id,e,o),D(),w())}var X=(t,e,o)=>Et(t,e,(t.days[E(e)]||0)+o),Kt=t=>{ft.push(t)};function Q(){let t=ft.pop();return t?(Mt.push(t),St(t.id,t.day,t.was),D(),w(),!0):!1}function Pt(){let t=Mt.pop();return t?(ft.push(t),St(t.id,t.day,t.now),D(),w(),!0):!1}function Rt(t,e,o){let n=j(t),s=M();if(n.amount===e&&n.per===o)return;if(t.quotas.length>1&&q(n.from)===s)t.quotas.pop();else if(t.quotas.length===1&&q(n.from)===s){n.amount=e,n.per=o;return}let a=j(t);(a.amount!==e||a.per!==o)&&t.quotas.push({from:E(s),amount:e,per:o})}var Tt=0,ve=()=>{document.querySelectorAll(".layer:not(.closing)").length||(Tt=scrollY,document.body.style.top=`-${Tt}px`,document.body.classList.add("locked"))},he=()=>{document.querySelectorAll(".layer:not(.closing)").length||(document.body.classList.remove("locked"),document.body.style.top="",scrollTo(0,Tt))};function I(t,e=""){ve(),document.querySelectorAll(".toast").forEach(h=>h.remove());let o=document.createElement("div");o.className="layer "+e,o.innerHTML=`<div class="backdrop"></div><div class="sheet">${e?"":\'<div class="grabber"></div>\'}${t}</div>`,document.body.appendChild(o);let n=g(".sheet",o);requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add("open")));let s=window.visualViewport,a=()=>{s&&(o.style.top=s.offsetTop+"px",o.style.height=s.height+"px",o.classList.toggle("kb",s.height<innerHeight*.8))};s&&(s.addEventListener("resize",a),s.addEventListener("scroll",a));let i=[],p=()=>{i.splice(0).forEach(h=>h()),document.activeElement instanceof HTMLElement&&document.activeElement.blur(),o.classList.remove("open"),o.classList.add("closing"),he(),s&&(s.removeEventListener("resize",a),s.removeEventListener("scroll",a)),setTimeout(()=>o.remove(),320)},b=null,l=null,$=()=>{if(b&&!b()){l&&l();return}p()};g(".backdrop",o).addEventListener("click",$),g(".backdrop",o).addEventListener("touchmove",h=>{h.cancelable&&h.preventDefault()},{passive:!1});let d=null;n.addEventListener("touchstart",h=>{e||h.touches.length>1||(d={x:h.touches[0].clientX,y:h.touches[0].clientY,on:!1,dy:0})},{passive:!0}),n.addEventListener("touchmove",h=>{if(!d)return;let T=h.touches[0],r=T.clientX-d.x,u=T.clientY-d.y;if(!d.on){if(Math.abs(r)<8&&Math.abs(u)<8)return;if(Math.abs(r)>Math.abs(u)||u<0||n.scrollTop>0){d=null;return}d.on=!0,d.y=T.clientY,n.style.transition="none",document.activeElement instanceof HTMLElement&&n.contains(document.activeElement)&&document.activeElement.blur()}d.dy=Math.max(0,T.clientY-d.y),n.style.transform=`translateY(${d.dy}px)`,h.cancelable&&h.preventDefault()},{passive:!1});let L=()=>{if(!d)return;let h=d;d=null,h.on&&(n.style.transition="",n.style.transform="",nt(Date.now()+300),h.dy>110&&$())};return n.addEventListener("touchend",L),n.addEventListener("touchcancel",L),o.dismiss=$,{sheet:n,close:p,live:h=>{pt.add(h),i.push(()=>pt.delete(h))},dismiss:$,guard:(h,T)=>{b=h,l=T}}}function C(t,e){document.querySelectorAll(".toast").forEach(s=>s.remove());let o=document.createElement("div");o.className="toast",o.innerHTML="<span></span>",g("span",o).textContent=t;let n=()=>{o.classList.remove("show"),setTimeout(()=>o.remove(),300)};if(e){let s=document.createElement("button");s.textContent="Undo",s.onclick=()=>{n(),e()},o.classList.add("with-undo"),o.appendChild(s)}document.body.appendChild(o),requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add("show"))),setTimeout(n,e?4500:1600)}function Dt(t,e,o,n,s=!0){let{sheet:a,close:i}=I(`\n      <div class="as-group"><div class="as-msg"><b>${y(t)}</b>${y(e)}</div>\n      <button class="as-btn${s?" danger":""}" id="yes">${y(o)}</button></div>\n      <button class="as-btn cancel" id="no">Cancel</button>`,"as");g("#no",a).onclick=i,g("#yes",a).onclick=()=>{i(),n()}}function at(t,e,{set:o=!1,timer:n=!1}={}){let s=t.count==="time",a=t.count!=="custom",i=t.days[E(e)]||0,p=n?Math.round((Date.now()-t.timer)/6e4):0,b=o?i:n?p:t.last||0,l="",$=!0,d=["1","2","3","4","5","6","7","8","9",a?"":".","0","⌫"],{sheet:L,close:x}=I(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${y(t.name)}</div>\n        <button class="link bold" id="ok">${o?"Save":"Add"}</button></div>\n      <div class="amount" id="amt"></div>\n      <div class="after">${dt(e)}</div>\n      ${n?\'<button class="act discard" id="discard">Discard Timer</button>\':s&&!o?`<button class="act" id="start">${S.play}<span>Start Timer</span></button>`:""}\n      <div class="keypad">${d.map(m=>m?`<button data-k="${m}" aria-label="${m==="⌫"?"Delete":m}">${m}</button>`:"<span></span>").join("")}</div>`),h=g("#ok",L),T=()=>{let m=g("#amt",L);m.textContent=s?lt(b):l.endsWith(".")?`${l} ${t.unit||""}`:B(t,b),m.classList.toggle("long",m.textContent.length>11),m.classList.toggle("zero",!b),h.disabled=!o&&!b};T();let r=m=>{if($&&(l=m==="⌫"?s?$e(b):String(b):"",$=!1),m==="⌫")l=l.slice(0,-1);else if(m==="."){if(a||l.includes("."))return;l=(l||"0")+"."}else{if(s?l.length>=4:l.length>=7||/\\.\\d\\d$/.test(l))return;l=l==="0"?m:l+m}b=s?Number(l.slice(0,-2)||0)*60+Number(l.slice(-2)||0):Number(l||0),T()},u=()=>{if(!h.disabled){if(x(),o){Et(t,e,b);return}t.last=b,n&&delete t.timer,X(t,e,b),C(et(t),Q)}};L.addEventListener("click",m=>{let Y=m.target.closest("[data-k]");Y&&r(Y.dataset.k)});let k=m=>{if(!L.isConnected||L.parentElement.classList.contains("closing")){document.removeEventListener("keydown",k);return}m.ctrlKey||m.metaKey||(/^\\d$/.test(m.key)||m.key==="."?r(m.key):m.key==="Backspace"?r("⌫"):m.key==="Enter"&&(m.preventDefault(),u()))};document.addEventListener("keydown",k),g("#cancel",L).onclick=x,h.onclick=u,s&&!o&&!n&&(g("#start",L).onclick=()=>{t.timer=Date.now(),D(),x(),w(),C(`${t.name} timer started`)}),n&&(g("#discard",L).onclick=()=>{delete t.timer,D(),x(),w(),C("Timer discarded")})}var $e=t=>t?String(Math.floor(t/60)*100+t%60):"",_t=t=>at(t,Math.min(rt(t.timer),M()),{timer:!0});function Wt(t){let{sheet:e,close:o,live:n}=I(`\n      <div class="sheet-head"><span></span><div class="sheet-title">${dt(t)}</div><button class="link bold" id="done">Done</button></div>\n      <div class="group" id="dayList"></div>`),s=()=>{let a=c.habits.filter(i=>!v.only||i.id===v.only);g("#dayList",e).innerHTML=a.map(i=>{let p=i.days[E(t)]||0,b=`<i class="dot" style="background:${A(i)}"></i>`;return i.count==="times"?`<div class="set-row" data-habit="${i.id}"><span class="nm">${b}${y(i.name)}</span>\n            <div class="stepper"><button data-by="-1" aria-label="One less"${p?"":" disabled"}>${S.minus}</button><b>${p}</b><button data-by="1" aria-label="One more">${S.plus}</button></div></div>`:`<button class="set-row" data-habit="${i.id}"><span class="nm">${b}${y(i.name)}</span><span class="val cut">${p?y(B(i,p)):"None"}</span>${S.disc}</button>`}).join("")};s(),n(s),g("#done",e).onclick=o,e.addEventListener("click",a=>{let i=a.target.closest("[data-habit]"),p=a.target.closest("[data-by]"),b=i&&H(i.dataset.habit);b&&(p?X(b,t,Number(p.dataset.by)):b.count!=="times"&&at(b,t,{set:!0}))})}var ge=[["build","Build"],["break","Break"]],ye=[["times","Times"],["time","Time"],["custom","Custom"]],Le=[["add","Adds"],["ask","Asks"]],ke=[["day","Day"],["week","Week"],["month","Month"]];function qt(t,e="build"){let o=!!t,n=o?j(t):null,s=new Set(c.habits.map(r=>r.color)),a={kind:o?t.kind:e,count:o?t.count:"times",per:n?n.per:"week",tap:!o||R(t)?"add":"ask",color:o?t.color:J.find(r=>!s.has(r))||J[c.habits.length%J.length]},i=o&&(Object.keys(t.days).length>0||!!t.timer),p=(r,u)=>`<div class="seg" data-seg="${r}">${u.map(([k,m])=>`<button data-v="${k}">${m}</button>`).join("")}</div>`,b=(r,u)=>{let k=o&&t.count==="time",m=k&&u!==null;return`<label id="${r}rownum"><span id="${r}name"></span><input id="${r}num" inputmode="decimal" placeholder="0" maxlength="7" autocomplete="off" enterkeyhint="done" value="${u===null||k?"":u}"></label>\n        <div class="hm" id="${r}rowhm"><span>Time</span><label><input id="${r}h" inputmode="numeric" placeholder="0" maxlength="3" autocomplete="off" aria-label="Hours" value="${m?Math.floor(u/60):""}">h</label><label><input id="${r}m" inputmode="numeric" placeholder="0" maxlength="2" autocomplete="off" aria-label="Minutes" value="${m?u%60:""}">m</label></div>`},{sheet:l,close:$}=I(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${o?"Edit Habit":"New Habit"}</div>\n        <button class="link bold" id="save">${o?"Save":"Add"}</button></div>\n      ${o?"":p("kind",ge)}\n      <div class="form">\n        <label><span>Name</span><input id="fname" placeholder="Required" maxlength="40" autocomplete="off" enterkeyhint="next" value="${o?y(t.name):""}"></label>\n      </div>\n      <div class="form-title" id="qtitle"></div>\n      ${i?"":p("count",ye)}\n      <div class="form">\n        <label id="rowunit"><span>Unit</span><input id="funit" placeholder="pages" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${o?y(t.unit||""):""}"></label>\n        ${b("q",n?n.amount:null)}\n      </div>\n      <div class="form-title">Every</div>\n      ${p("per",ke)}\n      <div class="form-title">A tap</div>\n      ${p("tap",Le)}\n      <div class="form" id="taprows">${b("t",o?R(t)||null:1)}</div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${J.map(r=>`<button class="swatch" data-color="${r}" style="background:var(--c-${r})" aria-label="${r}"></button>`).join("")}</div>`),d=r=>g("#"+r,l),L=r=>{let u=Y=>d(r+Y).value;if(a.count!=="time"){let Y=ut(u("num"));return a.count==="times"&&Y%1?null:Y}let k=ut(u("h")||"0"),m=ut(u("m")||"0");return k===null||m===null||!u("h")&&!u("m")?null:Math.round(k*60+m)},x=()=>{let r=L("q");return a.kind==="build"&&!r?null:r},h=()=>{l.querySelectorAll("[data-seg]").forEach(r=>r.querySelectorAll("button").forEach(u=>u.classList.toggle("on",u.dataset.v===a[r.dataset.seg]))),l.querySelectorAll("[data-color]").forEach(r=>r.classList.toggle("on",r.dataset.color===a.color)),d("qtitle").textContent=a.kind==="build"?"At least":"At most",d("rowunit").hidden=a.count!=="custom";for(let r of["q","t"])d(r+"rownum").hidden=a.count==="time",d(r+"rowhm").hidden=a.count!=="time",d(r+"name").textContent=a.count==="times"?"Times":"Amount";d("taprows").hidden=a.tap==="ask",d("save").disabled=!d("fname").value.trim()||x()===null||a.count==="custom"&&!d("funit").value.trim()||a.tap==="add"&&!L("t")};h(),l.addEventListener("input",h),l.addEventListener("click",r=>{let u=r.target.closest("[data-seg] button"),k=r.target.closest("[data-color]");if(u){let m=u.parentElement.dataset.seg;m==="count"&&a.count!==u.dataset.v&&(a.tap=u.dataset.v==="times"?"add":"ask"),a[m]=u.dataset.v}k&&(a.color=k.dataset.color),(u||k)&&h()}),l.addEventListener("keydown",r=>{if(r.key!=="Enter"||r.target.tagName!=="INPUT")return;r.preventDefault();let u=[...l.querySelectorAll("input")].filter(m=>m.offsetParent),k=u.indexOf(r.target);k<u.length-1?u[k+1].focus():r.target.blur()}),d("cancel").onclick=$;let T=()=>{let r=d("fname").value.trim(),u=x(),k={name:r,color:a.color,count:a.count},m=t;if(m)Object.assign(m,k),Rt(m,u,a.per);else{let Y=E(M());m={id:ct(),kind:a.kind,...k,created:Y,quotas:[{from:Y,amount:u,per:a.per}],days:{}},c.habits.push(m),bt(),v.tab="habits"}a.count==="custom"?m.unit=d("funit").value.trim():delete m.unit,m.tap=a.tap==="add"?L("t"):0,D(),$(),w(),C(o?"Saved":`Added ${r}`)};d("save").onclick=()=>{if(d("save").disabled)return;let r=o&&a.per!==n.per?_(c,t,M()):null;r&&r.best>0?Dt("Start a new streak?",`${t.name}\'s streak counts ${n.per}s. Changing to ${a.per}s starts it over.`,"Change",T):T()}}function Xt(t){Dt(`Delete ${t.name}?`,"Its streak and history go too. This can\'t be undone.","Delete Habit",()=>{c.habits=c.habits.filter(e=>e!==t);for(let e of c.vacations)e.habits=e.habits.filter(o=>o!==t.id);c.vacations=c.vacations.filter(e=>e.habits.length),c.habits.length||F(!1),D(),w(),C(`${t.name} deleted`)})}var At=t=>N(q(t),{month:"short",day:"numeric"}),we=t=>t.from===t.to?At(t.from):`${At(t.from)} – ${At(t.to)}`;function Zt(){let{sheet:t,close:e,live:o}=I(`\n      <div class="sheet-head"><span></span><div class="sheet-title">Settings</div><button class="link bold" id="done">Done</button></div>\n      <div id="setbody"></div>`),n=()=>{let s=[...c.vacations].sort((a,i)=>i.from.localeCompare(a.from));g("#setbody",t).innerHTML=`\n      <div class="form-title">Vacations</div>\n      ${s.length?`<div class="group">${s.map(a=>`<button class="set-row" data-vac="${a.id}"><span>${we(a)}</span><span class="val">${a.habits.length} habit${a.habits.length===1?"":"s"}</span>${S.disc}</button>`).join("")}</div>`:""}\n      ${c.habits.length?`<button class="add-btn${s.length?"":" first"}" id="addvac">Add Vacation</button>`:""}\n      <div class="form-title">Week starts on</div>\n      <div class="seg">${["Sunday","Monday"].map((a,i)=>`<button data-ws="${i}" class="${(c.settings.weekStart||0)===i?"on":""}">${a}</button>`).join("")}</div>\n      <div class="form-title">About</div>\n      <div class="group"><div class="set-row"><span>Version</span><span class="val" id="ver">${y(Nt)} (${y(Ht)})</span></div></div>`};n(),o(n),g("#done",t).onclick=e,t.addEventListener("click",s=>{let a=s.target.closest("[data-ws]"),i=s.target.closest("[data-vac]");a?(c.settings.weekStart=Number(a.dataset.ws),D(),w()):i?Qt(c.vacations.find(p=>p.id===i.dataset.vac)):s.target.closest("#addvac")&&Qt(null)})}function Qt(t){let e=E(M()),o=new Set(t?t.habits:c.habits.filter(l=>l.kind==="build").map(l=>l.id)),{sheet:n,close:s}=I(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${t?"Vacation":"New Vacation"}</div>\n        <button class="link bold" id="save">${t?"Save":"Add"}</button></div>\n      <div class="form">\n        <label><span>First Day</span><input type="date" id="vfrom" value="${t?t.from:e}"></label>\n        <label><span>Last Day</span><input type="date" id="vto" value="${t?t.to:e}"></label>\n      </div>\n      <div class="form-title">Protects</div>\n      <div class="group">${c.habits.map(l=>`<button class="set-row check" data-h="${l.id}" role="checkbox"><span><i class="dot" style="background:${A(l)}"></i>${y(l.name)}</span>${S.tick}</button>`).join("")}</div>\n      ${t?\'<div class="form-btns"><button class="danger-btn" id="delete">Delete Vacation</button></div>\':""}`),a=g("#vfrom",n),i=g("#vto",n),p=g("#save",n),b=()=>{n.querySelectorAll("[data-h]").forEach(l=>{let $=o.has(l.dataset.h);l.classList.toggle("on",$),l.setAttribute("aria-checked",String($))}),p.disabled=!a.value||!i.value||i.value<a.value||!o.size};b(),a.addEventListener("input",()=>{a.value&&i.value<a.value&&(i.value=a.value),b()}),i.addEventListener("input",b),n.addEventListener("click",l=>{let $=l.target.closest("[data-h]");$&&(o.delete($.dataset.h)||o.add($.dataset.h),b())}),g("#cancel",n).onclick=s,p.onclick=()=>{if(p.disabled)return;let l={from:a.value,to:i.value,habits:c.habits.map($=>$.id).filter($=>o.has($))};t?Object.assign(t,l):c.vacations.push({id:ct(),...l}),D(),s(),w(),C(t?"Saved":"Vacation added")},t&&(g("#delete",n).onclick=()=>{c.vacations=c.vacations.filter(l=>l!==t),D(),s(),w(),C("Vacation deleted")})}var Jt=0,nt=t=>{Jt=t};function Gt(t){let e=scrollY;mt.style.minHeight=`${e+innerHeight}px`,t(),scrollTo(0,e)}var Ct={tab:t=>{v.tab!==t&&(v.tab=t,v.month=v.sel=null,v.back=0,F(!1),mt.style.minHeight="",w(),scrollTo(0,0))},habit:t=>{let e=H(t);e&&(v.edit?qt(e):e.timer?_t(e):R(e)?(X(e,M(),R(e)),C(et(e),Q)):at(e,M()))},edit:()=>F(!1),del:t=>Xt(H(t)),add:t=>qt(null,t==="break"?"break":"build"),settings:()=>Zt(),month:t=>Vt(Number(t)),day:t=>{c.habits.length&&Wt(Number(t))},hview:t=>Gt(()=>{v.hview=t,v.month=v.sel=null,v.back=0,w()}),period:t=>{let[e,o]=t.split(":"),n=v.sel;v.sel=n&&n.id===e&&n.a===Number(o)?null:{id:e,a:Number(o)},w()},pick:t=>Gt(()=>{v.only=v.only===t?null:t,v.sel=null,w()})};function te(){if(!G)return;let t=G.logged,e=t&&H(t.id);e&&(Kt(t),C(et(e),Q)),G.ask&&Ct.habit(G.ask)}function ee(){document.addEventListener("click",t=>{if(Date.now()<Jt){t.preventDefault(),t.stopPropagation();return}if(U(t).closest(".layer"))return;let e=U(t).closest("[data-act]");e?Ct[e.dataset.act]&&Ct[e.dataset.act](e.dataset.id,e):F(!1)},!0)}function oe(){document.addEventListener("keydown",t=>{let e=[...document.querySelectorAll(".layer:not(.closing)")].pop();if(t.key==="Escape"&&e){e.dismiss();return}if(t.key==="Escape"){F(!1);return}if(U(t).closest("input, select, textarea"))return;let o=t.key.toLowerCase();if((t.ctrlKey||t.metaKey)&&(o==="z"||o==="y")){t.preventDefault();let n=o==="y"||t.shiftKey;(n?Pt():Q())&&C(n?"Redone":"Undone")}else if(!e&&v.tab==="history"&&(o==="arrowleft"||o==="arrowright")){let n=g(`[data-act="month"][data-id="${o==="arrowleft"?-1:1}"]`);n&&!n.disabled&&n.click()}})}var f=null;function ie(){document.addEventListener("touchstart",t=>{if(t.touches.length>1){ne();return}let e=U(t).closest(".habit");if(!e||U(t).closest(".del"))return;let o=t.touches[0];f={row:e,sx:o.clientX,sy:o.clientY,cy:o.clientY,scroll0:scrollY,active:!1,timer:0},v.edit&&U(t).closest(".grip")?ae():f.timer=setTimeout(()=>{F(!0),ae()},420)},{passive:!0}),document.addEventListener("touchmove",t=>{if(!f)return;let e=t.touches[0];if(!f.active){Math.hypot(e.clientX-f.sx,e.clientY-f.sy)>10&&ne();return}t.preventDefault(),f.cy=e.clientY,re()},{passive:!1}),document.addEventListener("touchend",se),document.addEventListener("touchcancel",se)}function ne(){f&&!f.active&&(clearTimeout(f.timer),f=null)}function ae(){let t=[...f.row.parentElement.children];f.rows=t,f.index=f.target=t.indexOf(f.row),f.mids=t.map(e=>{let o=e.getBoundingClientRect();return o.top+scrollY+o.height/2}),f.pitch=t.length>1?f.mids[1]-f.mids[0]:f.row.offsetHeight,f.active=!0,document.body.classList.add("dragging"),f.row.classList.add("lifted"),f.row.style.transform="scale(1.03)",nt(1/0),le()}function re(){let t=f.cy+scrollY-(f.sy+f.scroll0);f.row.style.transform=`translateY(${t}px) scale(1.03)`;let e=f.mids[f.index]+t,o=f.pitch/2,n=0;f.mids.forEach((s,a)=>{(a<f.index?e>s+o:a>f.index&&e>s-o)&&n++}),f.target=n,f.rows.forEach((s,a)=>{if(a===f.index)return;let i=a>f.index&&a<=n?-f.pitch:a>=n&&a<f.index?f.pitch:0;s.style.transform=i?`translateY(${i}px)`:""})}function le(){if(!f||!f.active)return;let t=90,e=innerHeight-140,o=f.cy<t?-Math.ceil((t-f.cy)/8):f.cy>e?Math.ceil((f.cy-e)/8):0;o&&(scrollBy(0,o),re()),f.raf=requestAnimationFrame(le)}function se(){if(f){if(clearTimeout(f.timer),f.active){let{row:t,index:e,target:o,pitch:n,rows:s}=f;cancelAnimationFrame(f.raf),t.style.transition="transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s",t.style.transform=`translateY(${(o-e)*n}px)`,t.classList.remove("lifted"),setTimeout(()=>{if(document.body.classList.remove("dragging"),o!==e){let a=s.map(p=>H(p.dataset.id)),[i]=a.splice(e,1);a.splice(o,0,i),c.habits=i.kind==="build"?[...a,...ot("break")]:[...ot("build"),...a],D()}w()},200),nt(Date.now()+450)}f=null}}ee();oe();ie();w();Ut();te();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__painted=!0}));})();\n'}<\/script>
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
var EMPTY = { version: 1, habits: [], vacations: [], settings: {} };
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
  text(w, progressText(r.h, r.p), 12, r.p.over ? WC.red : WC.sec);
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
      text(w, progressText(one.h, one.p), 12);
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
