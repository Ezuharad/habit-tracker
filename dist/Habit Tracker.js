// icon-color: orange; icon-glyph: fire;
// Habit Tracker 0.7.0 · build 9 · 8fa9d16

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

var styles_default = ':root{--bg:#F2F2F7;--card:#FFF;--label:#000;--sec:rgba(60,60,67,.6);--ter:rgba(60,60,67,.3);\n--sep:rgba(60,60,67,.18);--fill:rgba(120,120,128,.16);--blue:#007AFF;--red:#FF3B30;--green:#34C759;\n--orange:#FF9500;--key:#FFF;--tab:rgba(249,249,249,.92);\n--c-blue:#007AFF;--c-green:#34C759;--c-orange:#FF9500;--c-purple:#AF52DE;--c-pink:#FF2D55;--c-teal:#30B0C7;\n--c-yellow:#FFCC00;--c-indigo:#5856D6;--c-brown:#A2845E;--c-mint:#00C7BE;--c-red:#FF3B30;--c-gray:#8E8E93}\n@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#1C1C1E;--label:#FFF;--sec:rgba(235,235,245,.6);\n--ter:rgba(235,235,245,.3);--sep:rgba(84,84,88,.6);--fill:rgba(120,120,128,.32);--blue:#0A84FF;--red:#FF453A;\n--green:#30D158;--orange:#FF9F0A;--key:#2C2C2E;--tab:rgba(22,22,22,.92);\n--c-blue:#0A84FF;--c-green:#30D158;--c-orange:#FF9F0A;--c-purple:#BF5AF2;--c-pink:#FF375F;--c-teal:#40CBE0;\n--c-yellow:#FFD60A;--c-indigo:#5E5CE6;--c-brown:#AC8E68;--c-mint:#63E6E2;--c-red:#FF453A;--c-gray:#98989D}}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--label);font:17px/1.3 -apple-system,system-ui,"Helvetica Neue",sans-serif;\n-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-text-size-adjust:100%}\ninput,textarea{-webkit-user-select:text;user-select:text}\nbutton{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;touch-action:manipulation;cursor:pointer}\n#view{padding:env(safe-area-inset-top) 16px calc(100px + env(safe-area-inset-bottom));min-height:100vh}\n.link{color:var(--blue);font-size:17px;padding:10px 0}\n.link:disabled{color:var(--ter)}\n.bold{font-weight:600}\n.icon{color:var(--blue);width:44px;height:44px;display:grid;place-items:center;margin-right:-10px}\n.icon svg{width:24px;height:24px}\n.large{font-size:34px;font-weight:700;letter-spacing:.3px;margin:0 0 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.title-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}\n.title-row .large{margin:0;min-width:0}\n.title-acts{display:flex;align-items:center;gap:6px;flex:none}\n.hero{background:var(--card);border-radius:14px;padding:16px}\n.hero-label{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;font-weight:600}\n.hero-amt{font-size:40px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.5px;margin:2px 0 0}\n.hero-sub{color:var(--sec);font-size:15px;margin:0 0 12px}\n.neg{color:var(--red)}\n.meter{height:6px;border-radius:3px;background:var(--fill);overflow:hidden}\n.meter i{display:block;height:100%;border-radius:3px;background:var(--green)}\n.meter.over{background:rgba(255,59,48,.28)}\n.list{margin-top:14px;display:flex;flex-direction:column;gap:10px}\n.row{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:14px;padding:12px 14px;min-height:72px;position:relative}\n.row .main{flex:1;min-width:0}\n.name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .meter{margin:7px 0 5px}\n.meta{font-size:13px;color:var(--sec);font-variant-numeric:tabular-nums}\n.amt{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}\n.amt small{display:block;font-size:12px;font-weight:400;color:var(--sec)}\n.amt.green{color:var(--green)}.amt.orange{color:var(--orange)}.amt.red{color:var(--red)}\n.empty{text-align:center;color:var(--sec);padding:36px 20px}\n.empty svg{width:56px;height:56px;color:var(--ter);margin-bottom:8px}\n.empty b{display:block;color:var(--label);font-size:20px;margin-bottom:4px}\n.pill{display:inline-block;margin-top:16px;background:var(--blue);color:#fff;border-radius:22px;padding:11px 22px;font-weight:600}\n.tabbar{position:fixed;left:0;right:0;bottom:0;display:flex;background:var(--tab);\n-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);\nborder-top:.5px solid var(--sep);padding:6px 0 max(env(safe-area-inset-bottom),12px);z-index:20}\n.tabbar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10px;font-weight:500;color:#8E8E93}\n.tabbar button.on{color:var(--blue)}\n.tabbar svg{width:28px;height:28px}\n.group{background:var(--card);border-radius:12px;overflow:hidden}\n.layer{position:fixed;left:0;right:0;top:0;height:100%;z-index:50;display:flex;flex-direction:column;justify-content:flex-end}\n.backdrop{position:absolute;inset:0;background:rgba(0,0,0,.4);opacity:0;transition:opacity .3s}\n.sheet{position:relative;background:var(--bg);border-radius:14px 14px 0 0;padding:6px 16px max(env(safe-area-inset-bottom),16px);\ntransform:translateY(100%);transition:transform .34s cubic-bezier(.2,.9,.25,1);overflow:auto;\nmax-height:calc(100% - env(safe-area-inset-top) - 56px)}\n.layer.kb .sheet{max-height:100%}\n.layer.open .backdrop{opacity:1}.layer.open .sheet{transform:none}\n.layer.closing{pointer-events:none}\n.sheet{overscroll-behavior:contain}\nbody.locked{position:fixed;left:0;right:0;overflow:hidden}\n.grabber{width:36px;height:5px;border-radius:3px;background:var(--ter);margin:0 auto 4px}\n.sheet-head{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:44px}\n.sheet-head .link:last-child{justify-self:end}.sheet-head .link:first-child{justify-self:start}\n.sheet-title{font-weight:600;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}\n.seg{display:flex;background:var(--fill);border-radius:9px;padding:2px;margin:6px 0 0}\n.seg button{flex:1;border-radius:7px;padding:6px;font-size:14px;font-weight:500}\n.seg button.on{background:var(--card);box-shadow:0 3px 8px rgba(0,0,0,.12)}\n.amount{text-align:center;font-size:48px;font-weight:600;font-variant-numeric:tabular-nums;margin:6px 0 0;letter-spacing:-1px}\n.amount.zero{color:var(--ter)}\n.after{text-align:center;color:var(--sec);font-size:15px;min-height:20px;margin-bottom:12px;font-variant-numeric:tabular-nums}\n.keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:4px}\n.keypad button{height:46px;border-radius:10px;background:var(--key);font-size:26px;box-shadow:0 1px 0 rgba(0,0,0,.12)}\n.keypad button:active{background:var(--fill)}\n.layer.kb .keypad{display:none}\n.form{background:var(--card);border-radius:12px;margin-top:8px}\n.form label{display:flex;align-items:center;padding:0 16px;min-height:48px;gap:12px}\n.form label+label{border-top:.5px solid var(--sep)}\n.form input{flex:1;min-width:0;background:none;border:0;outline:none;font:inherit;color:var(--label);text-align:right;padding:12px 0}\n.note{font-size:13px;color:var(--sec);margin:8px 16px 18px}\n.danger-btn{width:100%;background:var(--card);color:var(--red);border-radius:12px;height:50px;margin-bottom:6px}\n.layer.as .sheet{background:transparent;padding:0 8px max(env(safe-area-inset-bottom),8px)}\n.as-group{border-radius:14px;overflow:hidden;margin-bottom:8px;text-align:center;background:var(--card)}\n.as-msg{padding:14px 16px;font-size:13px;color:var(--sec);border-bottom:.5px solid var(--sep)}\n.as-msg b{display:block;font-weight:600;margin-bottom:3px}\n.as-btn{width:100%;height:56px;font-size:20px;color:var(--blue);background:var(--card)}\n.as-btn.danger{color:var(--red)}.as-btn.cancel{font-weight:600;border-radius:14px}\n.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:1px;flex:none}\n.swatches{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;padding:16px}\n.swatch{aspect-ratio:1;border-radius:50%;width:100%}\n.swatch.on{box-shadow:0 0 0 3px var(--card),0 0 0 5.5px var(--label)}\n.form-title{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;margin:18px 16px 6px}\n.toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;\nbackground:rgba(30,30,30,.92);color:#fff;padding:10px 18px;border-radius:20px;font-size:15px;font-weight:500;\ntransition:all .25s;z-index:60;white-space:nowrap;pointer-events:none}\n.toast.show{opacity:1;transform:translate(-50%,0)}\n.add-btn{width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:50px;margin-top:14px}\n.add-btn:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.set-row{display:flex;align-items:center;gap:10px;width:100%;padding:0 16px;min-height:48px;text-align:left;position:relative}\n.set-row+.set-row::before{content:"";position:absolute;left:16px;right:16px;top:0;height:.5px;background:var(--sep)}\n.set-row span{flex:1}.set-row .val{flex:none;color:var(--sec)}.set-row svg{color:var(--ter);flex:none}\n.set-row .val.accent{color:var(--blue)}\n.pick{display:flex;align-items:center;background:var(--card);border-radius:12px;height:48px;padding:0 16px;position:relative}\n.pick select{flex:1;min-width:0;height:100%;border:0;background:none;font:inherit;font-size:17px;color:var(--label);-webkit-appearance:none;appearance:none;outline:none}\n.pick .chevdown{color:var(--ter);transform:rotate(90deg);display:flex}\n\n/* Habits */\n[hidden]{display:none!important}\n.form-title:first-child{margin-top:4px}\n.title-row+.form-title{margin-top:0}\n.form-title+.list{margin-top:0}\n.row.habit{min-height:80px;cursor:pointer}\n.row.habit:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.row .meter i{transition:width .3s}\n.habit .meta{display:flex;align-items:center;white-space:pre;overflow:hidden}\n.habit.over .meta{color:var(--red)}\n.ok{color:var(--green);display:inline-flex;margin-right:5px}.ok svg{width:13px;height:13px}\n.palm{display:inline-flex;margin-left:6px;color:var(--c-teal)}.palm svg{width:16px;height:16px}\n.running{color:var(--blue);font-weight:600}\n.streak{flex:none;width:58px;text-align:center;color:var(--ter)}\n.streak div{display:flex;align-items:center;justify-content:center;gap:2px;font-size:20px;font-variant-numeric:tabular-nums}\n.streak svg{width:20px;height:20px}\n.streak small{display:block;font-size:11px;color:var(--sec);white-space:nowrap}\n.core{fill:var(--card);opacity:.55}\n.lit .core{fill:#FFD60A;opacity:1}\n.streak.lit svg,.fl.lit{color:var(--orange)}.streak.lit b{color:var(--label)}\n.toast.with-undo{display:flex;align-items:center;gap:14px;pointer-events:auto;width:max-content}\n.toast span{overflow:hidden;text-overflow:ellipsis}\n.toast button{color:#64B5FF;font-weight:600;flex:none;margin:-10px -18px -10px 0;padding:10px 18px 10px 4px}\n\n/* Jiggling, to rearrange, edit and delete */\n#editBtn{display:none}body.edit #editBtn{display:block}\n.del{display:none;position:absolute;left:-8px;top:-8px;width:26px;height:26px;border-radius:50%;background:#8E8E93;place-items:center;z-index:2;box-shadow:0 1px 4px rgba(0,0,0,.3)}\n.del::after{content:"";position:absolute;inset:-9px}\n.del span{width:11px;height:2.5px;background:#fff;border-radius:2px;display:block}\n.grip{display:none;color:var(--ter);width:22px;flex:none}\nbody.edit .del{display:grid}body.edit .grip{display:block}\nbody.edit .jig{animation:jiggle .25s ease-in-out infinite alternate}\nbody.dragging .jig{animation:none}\nbody.dragging .jig:not(.lifted){transition:transform .22s cubic-bezier(.2,.8,.2,1)}\n.lifted{z-index:5;box-shadow:0 16px 36px rgba(0,0,0,.28)}\n@keyframes jiggle{from{transform:rotate(-.45deg)}to{transform:rotate(.45deg)}}\n\n/* Amounts */\n.act{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:46px;font-weight:600;margin-bottom:10px}\n.act svg{width:16px;height:16px}\n.act.discard{color:var(--red)}\n.keypad{padding-bottom:2px}\n\n/* Forms */\n.form label span,.hm>span{flex:none}\n.form input::placeholder{color:var(--ter)}\n.form input[type=date]{-webkit-appearance:none;appearance:none;min-height:46px;text-align:right}\n.form input::-webkit-date-and-time-value{text-align:right}\n.form-title+.seg{margin-top:0}\n.seg+.form{margin-top:10px}\n.form label[hidden]+label,.form label[hidden]+label[hidden]+.hm{border-top:0}\n.hm{display:flex;align-items:center;min-height:48px;padding:0 16px;gap:10px}\n.hm>span{flex:1}\n.form .hm label{padding:0;min-height:0;gap:4px;border:0;color:var(--sec)}\n.form .hm input{width:52px;flex:none;background:var(--fill);border-radius:8px;padding:6px 10px}\n.form-btns{margin-top:22px}\n.add-btn.first{margin-top:0}\n.set-row .dot{display:inline-block}\n.check svg{visibility:hidden;color:var(--blue)!important}.check.on svg{visibility:visible}\n.stepper{display:flex;align-items:center;background:var(--fill);border-radius:9px;flex:none}\n.stepper button{width:44px;height:34px;display:grid;place-items:center}\n.set-row .stepper svg{width:17px;height:17px;color:var(--blue)}\n.set-row .stepper button:disabled svg{color:var(--ter)}\n.stepper b{min-width:26px;text-align:center;font-variant-numeric:tabular-nums;font-weight:600}\n\n/* History */\n.month{display:flex;align-items:center;justify-content:space-between;margin:-4px 0 8px}\n.month .icon{margin:0}.month .icon svg{width:20px;height:20px}\n.month .icon:disabled{color:var(--ter)}\n/* One size for every month: six weeks. */\n.cal{padding:10px 8px;min-height:354px}\n.cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr)) 16px;gap:3px}\n.wk{display:grid;place-items:center;color:var(--green)}\n.heads{font-size:11px;font-weight:600;color:var(--sec);text-align:center;margin-bottom:4px}\n.cell{z-index:0;height:50px;border-radius:9px;display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:5px;position:relative;font-size:15px;font-variant-numeric:tabular-nums}\n.cell .d{line-height:19px}\n.cell:disabled{color:var(--ter)}\n.cell.today{background:var(--label);color:var(--bg)}\n.cell.away::after{content:"";position:absolute;left:5px;right:5px;bottom:2px;height:2.5px;border-radius:2px;background:var(--c-teal);opacity:.7}\n.cell small{max-width:100%;padding:0 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;line-height:11px;font-weight:600}\n.cell.did::before{content:"";z-index:-1;position:absolute;inset:0;border-radius:9px;background:var(--c);opacity:var(--o,.28)}\n.dots{display:grid;grid-template-columns:repeat(3,7px);gap:2px;justify-content:center}\n.dots i{width:7px;height:7px;border-radius:50%;background:var(--c)}\n.dots i.ring{background:none;border:2px solid var(--c)}\n.chips{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}\n.hchip{display:flex;align-items:center;min-width:0;height:42px;border-radius:10px;padding:0 12px;background:var(--card);font-size:15px;border:1.5px solid transparent}\n.hchip span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hchip .dot{background:var(--c)}.hchip .dot.ring{background:none;border:2.5px solid var(--c)}\n.hchip.on{border-color:var(--blue)}.hchip.off{background:none;border-color:var(--sep);color:var(--sec)}\n.stats{margin-top:12px;padding:14px 16px}\n.three{display:grid;grid-template-columns:repeat(3,1fr);margin-top:8px}\n.three b{display:flex;align-items:center;gap:3px;font-size:24px;font-variant-numeric:tabular-nums}\n.three small{font-size:15px;font-weight:500;color:var(--sec);white-space:pre}\n.three span{font-size:13px;color:var(--sec)}\n.fl{display:inline-flex;color:var(--ter)}.fl svg{width:22px;height:22px}\n@media (prefers-color-scheme:dark){.seg button.on{background:#636366}}\n/* Long names and units: the name gives way first, then the amount. */\n.set-row .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.set-row .val.cut{max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.amount.long{font-size:26px;line-height:62px;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n\n/* Journal */\n.questions{margin-top:0}\n.question{background:var(--card);border-radius:14px;padding:13px 14px 14px;position:relative}\n.q{display:flex;gap:10px;font-weight:600;margin-bottom:10px;overflow-wrap:anywhere}.q span:first-child{flex:1;min-width:0}\nbody.edit .ans{pointer-events:none}\n.opts{display:flex;gap:6px}\n.opts button{flex:1 1 0;min-width:0;height:38px;border-radius:9px;background:var(--fill);font-size:15px;font-weight:500;font-variant-numeric:tabular-nums}\n.opts.range{gap:4px}\n.opts.choice{flex-wrap:wrap}.opts.choice button{flex:0 1 auto;padding:0 14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.opts button.on{background:var(--blue);color:#fff;font-weight:600}\n.question textarea,.ans.num{display:block;width:100%;background:var(--fill);border:0;border-radius:9px;outline:none;font:inherit;color:var(--label);padding:8px 12px;margin:0}\n.question textarea{resize:none;overflow:hidden;min-height:38px}\n.ans.num{display:flex;align-items:center;gap:8px;padding:0 12px}\n.ans.num input{flex:1;min-width:0;height:38px;background:none;border:0;outline:none;font:inherit;color:inherit;padding:0;border-radius:0}\n.ans.num span{color:var(--sec);flex:none}\n.question textarea:focus,.ans.num:focus-within{box-shadow:0 0 0 2px var(--blue)}\n.form input.wide,.form .opt input{text-align:left}\n.form select{margin-left:auto;min-width:64px;height:46px;border:0;background:none;font:inherit;color:var(--blue);text-align:right;text-align-last:right;-webkit-appearance:none;appearance:none;outline:none}\n.seg+.form{margin-top:10px}\n.rm{width:22px;height:22px;border-radius:50%;background:var(--red);display:grid;place-items:center;flex:none;position:relative}\n.rm::after{content:"";position:absolute;inset:-11px}\n.form .rm span{width:10px;height:2.5px;border-radius:2px;background:#fff;display:block}\n.opt:last-child .rm{visibility:hidden}\n.entry{padding:9px 16px}\n.entry>span{min-width:0}\n.entry small{display:block;font-size:13px;color:var(--sec);overflow-wrap:anywhere}\n.entry .said{display:block;white-space:pre-wrap;overflow-wrap:anywhere}\n.entry .none{color:var(--ter)}\n';

var NAME = "Habit Tracker";
var FOLDER = "HabitTracker";
var VERSION = "0.7.0";
var BUILD = "9 · 8fa9d16";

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
${'(()=>{var ot=window.__boot,Ye=ot.name,jt=ot.ver,Ot=ot.build,at=ot.launch,c=ot.data;c.version=c.version||1;c.habits=c.habits||[];c.questions=c.questions||[];c.vacations=c.vacations||[];c.settings=c.settings||{};for(let t of c.habits)t.days=t.days||{};for(let t of c.questions)t.answers=t.answers||{};var Lt=()=>c.habits.sort((t,e)=>+(t.kind==="break")-+(e.kind==="break"));Lt();var U=null,ft="";window.__wait=function(){if(ft){let e=ft;ft="",completion(e);return}let t=completion;U=t,setTimeout(()=>{U===t&&(U=null,t(""))},2e3)};document.addEventListener("visibilitychange",()=>{if(!document.hidden&&U){let t=U;U=null,t("")}});function N(){let t=JSON.stringify({type:"save",data:c});if(U){let e=U;U=null,e(t)}else ft=t}function q(t){let[e,n,o]=t.split("-").map(Number);return Math.round(Date.UTC(e,n-1,o)/864e5)}var T=t=>new Date(t*864e5).toISOString().slice(0,10);function bt(t){let e=new Date(t);return Math.round(Date.UTC(e.getFullYear(),e.getMonth(),e.getDate())/864e5)}var wt=t=>((t+4)%7+7)%7;function J(t,e,n=0){if(e==="day")return[t,t];if(e==="week"){let l=t-(wt(t)-n+7)%7;return[l,l+6]}let o=new Date(t*864e5),s=o.getUTCFullYear(),a=o.getUTCMonth();return[Math.round(Date.UTC(s,a,1)/864e5),Math.round(Date.UTC(s,a+1,0)/864e5)]}var Bt=t=>Math.round(t*100)/100;function kt(t,e,n){let o=0;if(n-e>60)for(let s in t.days){let a=q(s);a>=e&&a<=n&&(o+=t.days[s])}else for(let s=e;s<=n;s++)o+=t.days[T(s)]||0;return Bt(o)}function Yt(t,e){let n=t.quotas[0];for(let o of t.quotas)q(o.from)<=e&&(n=o);return n}var z=t=>t.quotas[t.quotas.length-1],_=t=>t.tap??(t.count==="times"?1:0),ht=(t,e,n,o)=>t.vacations.some(s=>s.habits.includes(e.id)&&q(s.from)<=o&&q(s.to)>=n),It=(t,e,n)=>t.kind==="build"?e>=n:e<=n;function xt(t,e,n){let o=z(e),[s,a]=J(n,o.per,t.settings.weekStart||0),l=kt(e,s,a);return{total:l,amount:o.amount,per:o.per,start:s,end:a,vacation:ht(t,e,s,a),filled:e.kind==="build"&&l>=o.amount,over:e.kind==="break"&&l>o.amount,frac:o.amount>0?Math.min(1,l/o.amount):l>0?1:0}}function W(t,e,n){let o=z(e).per,s=t.settings.weekStart||0,a=e.quotas.length-1;for(;a>0&&e.quotas[a-1].per===o;)a--;let l=q(e.quotas[a].from);if(a===0)for(let y in e.days)l=Math.min(l,q(y));let d=0,u=0,i=0,k=0;for(let[y,S]=J(l,o,s);y<=n;[y,S]=J(S+1,o,s)){let r=S>=n;if(It(e,kt(e,y,S),Yt(e,S).amount)){if(r&&e.kind==="break")continue;d++,i++,k++,u=Math.max(u,d)}else{if(r&&e.kind==="build"||ht(t,e,y,S)||e.kind==="build"&&y<l)continue;d=0,k++}}return{now:d,best:u,good:i,of:k,per:o}}function Ft(t,e,n,o){let s=Yt(t,n),a=q(t.quotas[0].from);for(let l in t.days)a=Math.min(a,q(l));return s.per!=="week"||n<a||e>o||t.kind==="break"&&n>=o?!1:It(t,kt(t,e,n),s.amount)}function vt(t){let e=Math.floor(t/60),n=Math.round(t%60);return e?n?`${e}h ${n}m`:`${e}h`:`${n}m`}var Mt=t=>{let[e,n]=String(Bt(t)).split(".");return e.replace(/\\B(?=(\\d{3})+(?!\\d))/g,",")+(n?"."+n:"")},st=(t,e)=>t.count==="time"?vt(e):Mt(e),Q=(t,e)=>t.count==="time"?vt(e):`${Mt(e)} ${t.count==="custom"?t.unit:e===1?"time":"times"}`;function St(t,e){let n=e.per==="day"?"today":`this ${e.per}`,o=t.count==="custom"?` ${t.unit}`:"";return e.amount===0?`${e.total?st(t,e.total)+o:"None"} ${n}`:`${st(t,e.total)} of ${st(t,e.amount)}${o} ${n}`}var D=t=>Array.isArray(t)?t:t==null?[]:[t],X=(t,e)=>t.type==="yesno"?e?"Yes":"No":t.type==="choice"?t.options.filter(n=>D(e).includes(n.id)).map(n=>n.name).join(", "):t.type==="number"&&t.unit?`${e} ${t.unit}`:String(e),it=(t,e)=>`${Mt(t)} ${e}${t===1?"":"s"}`,F=["green","blue","orange","purple","teal","pink","indigo","yellow","mint","red","brown","gray"];var R=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),$=t=>String(t).replace(/[&<>"\']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"})[e]),C=t=>t.target,L=(t,e=document)=>e.querySelector(t),x=()=>bt(Date.now()),Z=(t,e)=>new Date(t*864e5).toLocaleDateString("en-US",{...e,timeZone:"UTC"}),G=t=>{let e=x();return t===e?"Today":t===e-1?"Yesterday":Z(t,{weekday:"short",month:"short",day:"numeric"})};function tt(t){return t=String(t||"").trim().replace(",","."),/^\\d*\\.?\\d+$|^\\d+\\.$/.test(t)?Math.round(parseFloat(t)*100)/100:null}var V=(t,e,n)=>`<svg viewBox="0 0 ${t} ${t}" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round">${n}</svg>`,w={grip:\'<svg viewBox="0 0 22 22" width="22" height="22"><path d="M4 7h14M4 11h14M4 15h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>\',habits:V(28,1.9,\'<path d="M4.5 8l2 2 3.6-4M4.5 19l2 2 3.6-4M14 8.5h9.5M14 19.5h9.5"/>\'),journal:V(28,1.9,\'<path d="M8 4h13a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 9.500h4M4 14h4M4 18.500h4M12.500 10h6.500M12.500 14.500h6.500"/>\'),lines:V(16,1.8,\'<path d="M3 4.500h10M3 8h10M3 11.500h6"/>\'),calendar:V(28,1.9,\'<rect x="4" y="5.5" width="20" height="18" rx="3"/><path d="M4 11h20M9.5 3.2v4M18.5 3.2v4M9.5 15.3h.01M14 15.3h.01M18.5 15.3h.01M9.5 19.3h.01M14 19.3h.01"/>\'),flame:\'<svg viewBox="0 0 24 24"><path d="M13.2 1.6C13.600 5 15.400 6.800 17 8.700c1.600 1.900 2.800 3.900 2.800 6.300 0 4.300-3.500 7.400-7.800 7.400S4.200 19.300 4.200 15c0-2.700 1.200-4.800 2.700-6.500.3 1.500 1 2.500 2.100 3C8.700 7.500 10 3.800 13.200 1.600z" fill="currentColor"/><path class="core" d="M12.300 12.200c.3 1.500 1.200 2.200 2 3.200.6.8 1 1.500 1 2.400 0 1.900-1.500 3.100-3.300 3.100s-3.300-1.200-3.300-3.100c0-2.300 2-3.400 3.600-5.600z"/></svg>\',palm:V(24,1.8,\'<path d="M12.500 9.500c-.3 4-1 7.500-2.500 11M12.500 9.500C10.500 6 7 5.500 4.500 8c3 0 5 .3 8 1.500zM12.500 9.500c-3.500-.5-6 1-6.500 4.500 2-2 4-3.500 6.500-4.500zM12.500 9.500c1-3.500 4-5 7-3.300-3 .5-5 1.500-7 3.300zM12.500 9.500c3.500-.5 6.500 1.300 6.500 5-1.700-2.500-3.800-4-6.500-5zM5 20.500h12"/>\'),play:\'<svg viewBox="0 0 24 24"><path d="M7 4.800v14.400c0 .8.9 1.300 1.600.9l11.400-7.200c.6-.4.6-1.400 0-1.800L8.600 3.900C7.900 3.500 7 4 7 4.800z" fill="currentColor"/></svg>\',plus:V(24,2.2,\'<path d="M12 5v14M5 12h14"/>\'),minus:V(24,2.2,\'<path d="M5 12h14"/>\'),back:V(24,2.4,\'<path d="M15 5l-7 7 7 7"/>\'),next:V(24,2.4,\'<path d="M9 5l7 7-7 7"/>\'),gear:\'<svg viewBox="0 0 24 24"><path d="M12 1.8L12.4 1.81L12.8 1.83L13.2 1.87L13.53 2.36L13.7 3.43L13.82 4.43L14.04 4.78L14.32 4.87L14.6 4.96L14.87 5.07L15.14 5.19L15.4 5.32L15.66 5.46L16.07 5.36L16.85 4.73L17.74 4.1L18.31 3.99L18.62 4.24L18.92 4.51L19.21 4.79L19.49 5.08L19.76 5.38L20.01 5.69L19.9 6.26L19.27 7.15L18.64 7.93L18.54 8.34L18.68 8.6L18.81 8.86L18.93 9.13L19.04 9.4L19.13 9.68L19.22 9.96L19.57 10.18L20.57 10.3L21.64 10.47L22.13 10.8L22.17 11.2L22.19 11.6L22.2 12L22.19 12.4L22.17 12.8L22.13 13.2L21.64 13.53L20.57 13.7L19.57 13.82L19.22 14.04L19.13 14.32L19.04 14.6L18.93 14.87L18.81 15.14L18.68 15.4L18.54 15.66L18.64 16.07L19.27 16.85L19.9 17.74L20.01 18.31L19.76 18.62L19.49 18.92L19.21 19.21L18.92 19.49L18.62 19.76L18.31 20.01L17.74 19.9L16.85 19.27L16.07 18.64L15.66 18.54L15.4 18.68L15.14 18.81L14.87 18.93L14.6 19.04L14.32 19.13L14.04 19.22L13.82 19.57L13.7 20.57L13.53 21.64L13.2 22.13L12.8 22.17L12.4 22.19L12 22.2L11.6 22.19L11.2 22.17L10.8 22.13L10.47 21.64L10.3 20.57L10.18 19.57L9.96 19.22L9.68 19.13L9.4 19.04L9.13 18.93L8.86 18.81L8.6 18.68L8.34 18.54L7.93 18.64L7.15 19.27L6.26 19.9L5.69 20.01L5.38 19.76L5.08 19.49L4.79 19.21L4.51 18.92L4.24 18.62L3.99 18.31L4.1 17.74L4.73 16.85L5.36 16.07L5.46 15.66L5.32 15.4L5.19 15.14L5.07 14.87L4.96 14.6L4.87 14.32L4.78 14.04L4.43 13.82L3.43 13.7L2.36 13.53L1.87 13.2L1.83 12.8L1.81 12.4L1.8 12L1.81 11.6L1.83 11.2L1.87 10.8L2.36 10.47L3.43 10.3L4.43 10.18L4.78 9.96L4.87 9.68L4.96 9.4L5.07 9.13L5.19 8.86L5.32 8.6L5.46 8.34L5.36 7.93L4.73 7.15L4.1 6.26L3.99 5.69L4.24 5.38L4.51 5.08L4.79 4.79L5.08 4.51L5.38 4.24L5.69 3.99L6.26 4.1L7.15 4.73L7.93 5.36L8.34 5.46L8.6 5.32L8.86 5.19L9.13 5.07L9.4 4.96L9.68 4.87L9.96 4.78L10.18 4.43L10.3 3.43L10.47 2.36L10.8 1.87L11.2 1.83L11.6 1.81Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>\',tick:\'<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>\',disc:\'<svg viewBox="0 0 8 14" width="8" height="14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>\'};function Ut(t){let[e,n]=J(g.month??x(),"month");g.month=t<0?e-1:n+1,M()}function zt(){if(!c.habits.length&&!c.questions.length)return K("History")+`<div class="empty">${w.calendar}<b>Nothing yet</b></div>`;let t=x(),[e,n]=J(g.month??t,"month"),o=c.settings.weekStart||0,s=O(g.only),a=B(g.only);!s&&!a&&(g.only=null);let l=(wt(e)-o+7)%7,d="";for(let u=e;u<=n;u++)d+=ge(u,e,l,t,s,a);if(s)for(let u=e-l,i=1;u<=n;u+=7,i++)Ft(s,u,u+6,t)&&(d+=`<span class="wk" role="img" aria-label="Week met" style="grid-area:${i}/8">${w.tick}</span>`);return K("History")+`\n      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Previous month">${w.back}</button>\n        <b>${Z(e,{month:"long",year:"numeric"})}</b>\n        <button class="icon" data-act="month" data-id="1" aria-label="Next month"${n>=t?" disabled":""}>${w.next}</button></div>\n      <div class="group cal">\n        <div class="cal-grid heads">${[0,1,2,3,4,5,6].map(u=>`<span>${"SMTWTFS"[(u+o)%7]}</span>`).join("")}</div>\n        <div class="cal-grid" id="cal">${d}</div>\n      </div>\n      ${c.habits.length?`<div class="chips">${c.habits.map(u=>Pt(u,u.kind==="break")).join("")}</div>`:""}\n      ${s?$e(s):""}\n      ${c.questions.length?`<div class="form-title">Journal</div><div class="chips">${c.questions.map(u=>Pt(u)).join("")}</div>`:""}`}var Pt=(t,e=!1)=>`<button class="hchip${g.only===t.id?" on":g.only?" off":""}" data-act="pick" data-id="${t.id}" aria-pressed="${g.only===t.id}">\n        <span class="dot${e?" ring":""}" style="--c:${H(t)}"></span><span>${$(t.name)}</span></button>`,ye=(t,e)=>t.type==="text"?[w.lines,.28]:t.type==="range"?[String(e),.12+.5*Math.max(0,Math.min(1,(e-t.min)/(t.max-t.min)))]:t.many?[`${$(X(t,D(e)[0]))}${D(e).length>1?`<br>+${D(e).length-1}`:""}`,.28]:[$(t.type==="number"?String(e):X(t,e)),e===!1?.1:.28];function ge(t,e,n,o,s,a){let l=T(t),d=t-e+1,u=c.habits.filter(b=>!a&&b.days[l]&&(!s||b===s)),i=a?a.answers[l]:void 0,k=!a&&t<=o&&(s?ht(c,s,t,t):c.vacations.some(b=>q(b.from)<=t&&q(b.to)>=t)),y=[Z(t,{month:"long",day:"numeric"}),...u.map(b=>`${b.name}: ${Q(b,b.days[l])}`),...i!==void 0?[X(a,i)]:[],...k?["Vacation"]:[]].join(", "),S=n+d-1,r="",f=`grid-area:${Math.floor(S/7)+1}/${S%7+1}`;if(a){if(i!==void 0){let[b,m]=ye(a,i);f+=`;--c:${H(a)};--o:${m.toFixed(2)}`,r=`<small>${b}</small>`}}else s?u.length&&(f+=`;--c:${H(s)}`,r=`<small>${st(s,s.days[l]).replace(" ","<br>")}</small>`):r=`<span class="dots">${u.slice(0,6).map(b=>`<i class="${b.kind==="break"?"ring":""}" style="--c:${H(b)}"></i>`).join("")}</span>`;return`<button class="cell${t===o?" today":""}${k?" away":""}${i!==void 0||s&&u.length?" did":""}" data-act="day" data-id="${t}"${t>o?" disabled":""} aria-label="${$(y)}" style="${f}"><span class="d">${d}</span>${r}</button>`}function $e(t){let e=W(c,t,x()),n=z(t),o=(s,a)=>`<div><b>${s}</b><span>${a}</span></div>`;return`<section class="hero stats" id="stats">\n        <div class="hero-label">${t.kind==="build"?"At least":"At most"} ${$(Q(t,n.amount))} a ${n.per}</div>\n        <div class="three">${o(`<i class="fl${e.now?" lit":""}">${w.flame}</i>${e.now}`,`${it(e.now,e.per).split(" ")[1]} now`)}${o(e.best,"best")}${o(`${e.good}<small> of ${e.of}</small>`,t.kind==="build"?"filled":"kept")}</div>\n      </section>`}function Vt(t){let e=(g.day??x())+t;g.day=e>=x()?null:e,M()}function Kt(){if(!c.questions.length)return K("Journal")+`<div class="empty">${w.journal}<b>No questions yet</b><button class="pill" data-act="ask">New Question</button></div>`;let t=g.day??x();return K("Journal")+`\n      <div class="month"><button class="icon" data-act="step" data-id="-1" aria-label="Previous day">${w.back}</button>\n        <b>${G(t)}</b>\n        <button class="icon" data-act="step" data-id="1" aria-label="Next day"${t>=x()?" disabled":""}>${w.next}</button></div>\n      <div class="list questions">${c.questions.map(e=>Le(e,t)).join("")}</div>\n      <button class="add-btn" data-act="ask">New Question</button>`}function Le(t,e){return`\n      <div class="question jig" role="group" aria-label="${$(t.name)}" data-act="question" data-id="${t.id}">\n        <button class="del" data-act="delq" data-id="${t.id}" aria-label="Delete ${$(t.name)}"><span></span></button>\n        <div class="q"><span>${$(t.name)}</span><span class="grip">${w.grip}</span></div>\n        ${we(t,e)}\n      </div>`}function we(t,e){let n=t.answers[T(e)],o=`data-q="${t.id}" data-day="${e}" aria-label="${$(t.name)}"`;if(t.type==="text")return`<textarea class="ans" rows="1" ${o}>${$(n??"")}</textarea>`;if(t.type==="number")return`<label class="ans num"><input inputmode="decimal" maxlength="9" autocomplete="off" enterkeyhint="done" ${o} value="${n??""}">${t.unit?`<span>${$(t.unit)}</span>`:""}</label>`;let s=D(n).map(String);return`<div class="ans opts ${t.type}">${ke(t,n).map(([a,l])=>`<button data-act="answer" data-id="${t.id}:${e}:${a}" class="${s.includes(a)?"on":""}" aria-pressed="${s.includes(a)}">${$(l)}</button>`).join("")}</div>`}function ke(t,e){if(t.type==="yesno")return[["true","Yes"],["false","No"]];if(t.type==="choice")return t.options.filter(o=>!o.gone||D(e).includes(o.id)).map(o=>[o.id,o.name]);let n=[];for(let o=t.min;o<=t.max;o++)n.push([String(o),String(o)]);return n}function Qt(t){let[e,n,o]=t.split(":"),s=B(e);if(!s)return;if(s.many){let l=D(s.answers[T(Number(n))]),d=s.options.map(u=>u.id).filter(u=>l.includes(u)!==(u===o));Tt(s,Number(n),d.length?d:null);return}let a=s.type==="yesno"?o==="true":s.type==="range"?Number(o):o;Tt(s,Number(n),s.answers[T(Number(n))]===a?null:a)}function Et(){for(let t of P.querySelectorAll("textarea"))t.style.height="auto",t.style.height=`${t.scrollHeight}px`}function Rt(){let t=null,e=0,n=s=>{let a=C(s),l=a.dataset&&B(a.dataset.q);return l?{el:a,q:l,day:Number(a.dataset.day)}:null},o=(s,a)=>s.answers[T(a)]??null;P.addEventListener("focusin",s=>{let a=n(s);a&&(t=o(a.q,a.day))}),P.addEventListener("input",s=>{let a=n(s);if(!a)return;let l=a.el.value.trim(),d=a.q.type==="number"?tt(l):l;d===null&&l||(Jt(a.q,a.day,d===""?null:d),a.q.type==="text"&&Et(),clearTimeout(e),e=window.setTimeout(N,400))}),P.addEventListener("change",s=>{let a=n(s);a&&(clearTimeout(e),a.q.type==="number"&&(a.el.value=o(a.q,a.day)??""),Nt(a.q,a.day,t),t=o(a.q,a.day),N())}),P.addEventListener("keydown",s=>{s.key==="Enter"&&C(s).tagName==="INPUT"&&C(s).blur()})}var g={tab:"habits",month:null,day:null,only:null,edit:!1},P=L("#view");function Y(t){g.edit=t,document.body.classList.toggle("edit",t)}var K=t=>`<div class="title-row"><h1 class="large">${t}</h1><span class="title-acts"><button class="link bold" data-act="edit" id="editBtn">Done</button><button class="icon" data-act="settings" aria-label="Settings">${w.gear}</button></span></div>`,H=t=>`var(--c-${$(t.color)})`,yt=new Set,_t=0;function M(){_t=x(),yt.forEach(t=>t()),P.innerHTML=g.tab==="history"?zt():g.tab==="journal"?Kt():xe(),g.tab==="journal"&&Et(),L("#tabbar").innerHTML=`<button data-act="tab" data-id="habits" class="${g.tab==="habits"?"on":""}">${w.habits}<span>Habits</span></button><button data-act="tab" data-id="journal" class="${g.tab==="journal"?"on":""}">${w.journal}<span>Journal</span></button><button data-act="tab" data-id="history" class="${g.tab==="history"?"on":""}">${w.calendar}<span>History</span></button>`}function Wt(){setInterval(()=>{x()!==_t&&!document.body.classList.contains("dragging")&&M(),document.querySelectorAll("[data-clock]").forEach(t=>{t.textContent=Xt(Number(t.dataset.clock))})},1e3)}function Xt(t){let e=Math.max(0,Math.floor((Date.now()-t)/1e3)),n=Math.floor(e/3600),o=Math.floor(e/60)%60,s=a=>String(a).padStart(2,"0");return(n?`${n}:${s(o)}`:String(o))+":"+s(e%60)}var rt=t=>`${t.name} · ${St(t,xt(c,t,x()))}`;function xe(){if(!c.habits.length)return K("Habits")+`<div class="empty">${w.habits}<b>No habits yet</b><button class="pill" data-act="add" data-id="build">New Habit</button></div>`;let t=(e,n)=>{let o=lt(e);return o.length?`<div class="form-title">${n}</div><div class="list">${o.map(Me).join("")}</div>`:""};return K("Habits")+t("build","Build")+t("break","Break")+\'<button class="add-btn" data-act="add" data-id="build">New Habit</button>\'}function Me(t){let e=xt(c,t,x()),n=W(c,t,x()),o=t.kind==="break"&&e.over?"var(--red)":H(t),s=e.filled?`<span class="ok">${w.tick}</span>`:"";return`\n      <div class="row habit jig${e.over?" over":""}" role="button" data-act="habit" data-id="${t.id}">\n        <button class="del" data-act="del" data-id="${t.id}" aria-label="Delete ${$(t.name)}"><span></span></button>\n        <div class="main">\n          <div class="name"><span class="dot" style="background:${H(t)}"></span>${$(t.name)}</div>\n          <div class="meter"><i style="width:${(e.frac*100).toFixed(1)}%;background:${o}"></i></div>\n          <div class="meta">${s}${t.timer?`<span class="running" data-clock="${t.timer}">${Xt(t.timer)}</span> · `:""}${$(St(t,e))}${e.vacation?`<span class="palm" role="img" aria-label="Vacation">${w.palm}</span>`:""}</div>\n        </div>\n        <div class="streak${n.now?" lit":""}" aria-label="Streak: ${it(n.now,n.per)}, best ${n.best}">\n          <div>${w.flame}<b>${n.now}</b></div><small>${n.best>n.now?`best ${n.best}`:it(n.now,n.per).split(" ")[1]}</small></div>\n        <div class="grip">${w.grip}</div>\n      </div>`}var O=t=>c.habits.find(e=>e.id===t),B=t=>c.questions.find(e=>e.id===t),lt=t=>c.habits.filter(e=>e.kind===t),gt=[],dt=[];function ct(t,e,n){let o=B(t);if(o&&o.many&&typeof n=="string"&&(n=[n]),o){n===null||n===""?delete o.answers[T(e)]:o.answers[T(e)]=n;return}let s=O(t);s&&(n>0?s.days[T(e)]=n:delete s.days[T(e)])}function At(t,e,n){n=Math.max(0,Math.round(n*100)/100);let o=t.days[T(e)]||0;n!==o&&(dt.push({id:t.id,day:e,was:o,now:n}),gt.length=0,ct(t.id,e,n),N(),M())}var et=(t,e,n)=>At(t,e,(t.days[T(e)]||0)+n);function Tt(t,e,n){let o=t.answers[T(e)]??null;ct(t.id,e,n),Nt(t,e,o),N(),M()}var Jt=(t,e,n)=>ct(t.id,e,n);function Nt(t,e,n){let o=t.answers[T(e)]??null;o!==n&&(dt.push({id:t.id,day:e,was:n,now:o}),gt.length=0)}var Zt=t=>{dt.push(t)};function nt(){let t=dt.pop();return t?(gt.push(t),ct(t.id,t.day,t.was),N(),M(),!0):!1}function Gt(){let t=gt.pop();return t?(dt.push(t),ct(t.id,t.day,t.now),N(),M(),!0):!1}function te(t,e,n){let o=z(t),s=x();if(o.amount===e&&o.per===n)return;if(t.quotas.length>1&&q(o.from)===s)t.quotas.pop();else if(t.quotas.length===1&&q(o.from)===s){o.amount=e,o.per=n;return}let a=z(t);(a.amount!==e||a.per!==n)&&t.quotas.push({from:T(s),amount:e,per:n})}var qt=0,Se=()=>{document.querySelectorAll(".layer:not(.closing)").length||(qt=scrollY,document.body.style.top=`-${qt}px`,document.body.classList.add("locked"))},Te=()=>{document.querySelectorAll(".layer:not(.closing)").length||(document.body.classList.remove("locked"),document.body.style.top="",scrollTo(0,qt))};function j(t,e=""){Se(),document.querySelectorAll(".toast").forEach(f=>f.remove());let n=document.createElement("div");n.className="layer "+e,n.innerHTML=`<div class="backdrop"></div><div class="sheet">${e?"":\'<div class="grabber"></div>\'}${t}</div>`,document.body.appendChild(n);let o=L(".sheet",n);requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.add("open")));let s=window.visualViewport,a=()=>{s&&(n.style.top=s.offsetTop+"px",n.style.height=s.height+"px",n.classList.toggle("kb",s.height<innerHeight*.8))};s&&(s.addEventListener("resize",a),s.addEventListener("scroll",a));let l=[],d=()=>{l.splice(0).forEach(f=>f()),document.activeElement instanceof HTMLElement&&document.activeElement.blur(),n.classList.remove("open"),n.classList.add("closing"),Te(),s&&(s.removeEventListener("resize",a),s.removeEventListener("scroll",a)),setTimeout(()=>n.remove(),320)},u=null,i=null,k=()=>{if(u&&!u()){i&&i();return}d()};L(".backdrop",n).addEventListener("click",k),L(".backdrop",n).addEventListener("touchmove",f=>{f.cancelable&&f.preventDefault()},{passive:!1});let y=null;o.addEventListener("touchstart",f=>{e||f.touches.length>1||(y={x:f.touches[0].clientX,y:f.touches[0].clientY,on:!1,dy:0})},{passive:!0}),o.addEventListener("touchmove",f=>{if(!y)return;let b=f.touches[0],m=b.clientX-y.x,v=b.clientY-y.y;if(!y.on){if(Math.abs(m)<8&&Math.abs(v)<8)return;if(Math.abs(m)>Math.abs(v)||v<0||o.scrollTop>0){y=null;return}y.on=!0,y.y=b.clientY,o.style.transition="none",document.activeElement instanceof HTMLElement&&o.contains(document.activeElement)&&document.activeElement.blur()}y.dy=Math.max(0,b.clientY-y.y),o.style.transform=`translateY(${y.dy}px)`,f.cancelable&&f.preventDefault()},{passive:!1});let S=()=>{if(!y)return;let f=y;y=null,f.on&&(o.style.transition="",o.style.transform="",mt(Date.now()+300),f.dy>110&&k())};return o.addEventListener("touchend",S),o.addEventListener("touchcancel",S),n.dismiss=k,{sheet:o,close:d,live:f=>{yt.add(f),l.push(()=>yt.delete(f))},dismiss:k,guard:(f,b)=>{u=f,i=b}}}function A(t,e){document.querySelectorAll(".toast").forEach(s=>s.remove());let n=document.createElement("div");n.className="toast",n.innerHTML="<span></span>",L("span",n).textContent=t;let o=()=>{n.classList.remove("show"),setTimeout(()=>n.remove(),300)};if(e){let s=document.createElement("button");s.textContent="Undo",s.onclick=()=>{o(),e()},n.classList.add("with-undo"),n.appendChild(s)}document.body.appendChild(n),requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.add("show"))),setTimeout(o,e?4500:1600)}function ut(t,e,n,o,s=!0){let{sheet:a,close:l}=j(`\n      <div class="as-group"><div class="as-msg"><b>${$(t)}</b>${$(e)}</div>\n      <button class="as-btn${s?" danger":""}" id="yes">${$(n)}</button></div>\n      <button class="as-btn cancel" id="no">Cancel</button>`,"as");L("#no",a).onclick=l,L("#yes",a).onclick=()=>{l(),o()}}function pt(t,e,{set:n=!1,timer:o=!1}={}){let s=t.count==="time",a=t.count!=="custom",l=t.days[T(e)]||0,d=o?Math.round((Date.now()-t.timer)/6e4):0,u=n?l:o?d:t.last||0,i="",k=!0,y=["1","2","3","4","5","6","7","8","9",a?"":".","0","⌫"],{sheet:S,close:r}=j(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${$(t.name)}</div>\n        <button class="link bold" id="ok">${n?"Save":"Add"}</button></div>\n      <div class="amount" id="amt"></div>\n      <div class="after">${G(e)}</div>\n      ${o?\'<button class="act discard" id="discard">Discard Timer</button>\':s&&!n?`<button class="act" id="start">${w.play}<span>Start Timer</span></button>`:""}\n      <div class="keypad">${y.map(h=>h?`<button data-k="${h}" aria-label="${h==="⌫"?"Delete":h}">${h}</button>`:"<span></span>").join("")}</div>`),f=L("#ok",S),b=()=>{let h=L("#amt",S);h.textContent=s?vt(u):i.endsWith(".")?`${i} ${t.unit||""}`:Q(t,u),h.classList.toggle("long",h.textContent.length>11),h.classList.toggle("zero",!u),f.disabled=!n&&!u};b();let m=h=>{if(k&&(i=h==="⌫"?s?Ee(u):String(u):"",k=!1),h==="⌫")i=i.slice(0,-1);else if(h==="."){if(a||i.includes("."))return;i=(i||"0")+"."}else{if(s?i.length>=4:i.length>=7||/\\.\\d\\d$/.test(i))return;i=i==="0"?h:i+h}u=s?Number(i.slice(0,-2)||0)*60+Number(i.slice(-2)||0):Number(i||0),b()},v=()=>{if(!f.disabled){if(r(),n){At(t,e,u);return}t.last=u,o&&delete t.timer,et(t,e,u),A(rt(t),nt)}};S.addEventListener("click",h=>{let I=h.target.closest("[data-k]");I&&m(I.dataset.k)});let E=h=>{if(!S.isConnected||S.parentElement.classList.contains("closing")){document.removeEventListener("keydown",E);return}h.ctrlKey||h.metaKey||(/^\\d$/.test(h.key)||h.key==="."?m(h.key):h.key==="Backspace"?m("⌫"):h.key==="Enter"&&(h.preventDefault(),v()))};document.addEventListener("keydown",E),L("#cancel",S).onclick=r,f.onclick=v,s&&!n&&!o&&(L("#start",S).onclick=()=>{t.timer=Date.now(),N(),r(),M(),A(`${t.name} timer started`)}),o&&(L("#discard",S).onclick=()=>{delete t.timer,N(),r(),M(),A("Timer discarded")})}var Ee=t=>t?String(Math.floor(t/60)*100+t%60):"",ee=t=>pt(t,Math.min(bt(t.timer),x()),{timer:!0});function ne(t){let{sheet:e,close:n,live:o}=j(`\n      <div class="sheet-head"><span></span><div class="sheet-title">${G(t)}</div><button class="link bold" id="done">Done</button></div>\n      <div class="group" id="dayList"></div>\n      <div class="form-title" id="dayTitle">Journal</div>\n      <div class="group" id="dayJournal"></div>`),s=()=>{let a=c.habits.filter(d=>!g.only||d.id===g.only),l=c.questions.filter(d=>!g.only||d.id===g.only);L("#dayList",e).hidden=!a.length,L("#dayTitle",e).hidden=!a.length||!l.length,L("#dayJournal",e).innerHTML=l.map(d=>{let u=d.answers[T(t)];return`<button class="set-row entry" data-question="${d.id}"><span><small>${$(d.name)}</small><span class="said${u===void 0?" none":""}">${u===void 0?"None":$(X(d,u))}</span></span>${w.disc}</button>`}).join(""),L("#dayList",e).innerHTML=a.map(d=>{let u=d.days[T(t)]||0,i=`<i class="dot" style="background:${H(d)}"></i>`;return d.count==="times"?`<div class="set-row" data-habit="${d.id}"><span class="nm">${i}${$(d.name)}</span>\n            <div class="stepper"><button data-by="-1" aria-label="One less"${u?"":" disabled"}>${w.minus}</button><b>${u}</b><button data-by="1" aria-label="One more">${w.plus}</button></div></div>`:`<button class="set-row" data-habit="${d.id}"><span class="nm">${i}${$(d.name)}</span><span class="val cut">${u?$(Q(d,u)):"None"}</span>${w.disc}</button>`}).join("")};s(),o(s),L("#done",e).onclick=n,e.addEventListener("click",a=>{let l=a.target.closest("[data-question]");if(l){n(),oe(t,l.dataset.question);return}let d=a.target.closest("[data-habit]"),u=a.target.closest("[data-by]"),i=d&&O(d.dataset.habit);i&&(u?et(i,t,Number(u.dataset.by)):i.count!=="times"&&pt(i,t,{set:!0}))})}var Ne=[["build","Build"],["break","Break"]],Ae=[["times","Times"],["time","Time"],["custom","Custom"]],qe=[["add","Adds"],["ask","Asks"]],De=[["day","Day"],["week","Week"],["month","Month"]];function Dt(t,e="build"){let n=!!t,o=n?z(t):null,s=new Set(c.habits.map(m=>m.color)),a={kind:n?t.kind:e,count:n?t.count:"times",per:o?o.per:"week",tap:!n||_(t)?"add":"ask",color:n?t.color:F.find(m=>!s.has(m))||F[c.habits.length%F.length]},l=n&&(Object.keys(t.days).length>0||!!t.timer),d=(m,v)=>`<div class="seg" data-seg="${m}">${v.map(([E,h])=>`<button data-v="${E}">${h}</button>`).join("")}</div>`,u=(m,v)=>{let E=n&&t.count==="time",h=E&&v!==null;return`<label id="${m}rownum"><span id="${m}name"></span><input id="${m}num" inputmode="decimal" placeholder="0" maxlength="7" autocomplete="off" enterkeyhint="done" value="${v===null||E?"":v}"></label>\n        <div class="hm" id="${m}rowhm"><span>Time</span><label><input id="${m}h" inputmode="numeric" placeholder="0" maxlength="3" autocomplete="off" aria-label="Hours" value="${h?Math.floor(v/60):""}">h</label><label><input id="${m}m" inputmode="numeric" placeholder="0" maxlength="2" autocomplete="off" aria-label="Minutes" value="${h?v%60:""}">m</label></div>`},{sheet:i,close:k}=j(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${n?"Edit Habit":"New Habit"}</div>\n        <button class="link bold" id="save">${n?"Save":"Add"}</button></div>\n      ${n?"":d("kind",Ne)}\n      <div class="form">\n        <label><span>Name</span><input id="fname" placeholder="Required" maxlength="40" autocomplete="off" enterkeyhint="next" value="${n?$(t.name):""}"></label>\n      </div>\n      <div class="form-title" id="qtitle"></div>\n      ${l?"":d("count",Ae)}\n      <div class="form">\n        <label id="rowunit"><span>Unit</span><input id="funit" placeholder="pages" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${n?$(t.unit||""):""}"></label>\n        ${u("q",o?o.amount:null)}\n      </div>\n      <div class="form-title">Every</div>\n      ${d("per",De)}\n      <div class="form-title">A tap</div>\n      ${d("tap",qe)}\n      <div class="form" id="taprows">${u("t",n?_(t)||null:1)}</div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${F.map(m=>`<button class="swatch" data-color="${m}" style="background:var(--c-${m})" aria-label="${m}"></button>`).join("")}</div>`),y=m=>L("#"+m,i),S=m=>{let v=I=>y(m+I).value;if(a.count!=="time"){let I=tt(v("num"));return a.count==="times"&&I%1?null:I}let E=tt(v("h")||"0"),h=tt(v("m")||"0");return E===null||h===null||!v("h")&&!v("m")?null:Math.round(E*60+h)},r=()=>{let m=S("q");return a.kind==="build"&&!m?null:m},f=()=>{i.querySelectorAll("[data-seg]").forEach(m=>m.querySelectorAll("button").forEach(v=>v.classList.toggle("on",v.dataset.v===a[m.dataset.seg]))),i.querySelectorAll("[data-color]").forEach(m=>m.classList.toggle("on",m.dataset.color===a.color)),y("qtitle").textContent=a.kind==="build"?"At least":"At most",y("rowunit").hidden=a.count!=="custom";for(let m of["q","t"])y(m+"rownum").hidden=a.count==="time",y(m+"rowhm").hidden=a.count!=="time",y(m+"name").textContent=a.count==="times"?"Times":"Amount";y("taprows").hidden=a.tap==="ask",y("save").disabled=!y("fname").value.trim()||r()===null||a.count==="custom"&&!y("funit").value.trim()||a.tap==="add"&&!S("t")};f(),i.addEventListener("input",f),i.addEventListener("click",m=>{let v=m.target.closest("[data-seg] button"),E=m.target.closest("[data-color]");if(v){let h=v.parentElement.dataset.seg;h==="count"&&a.count!==v.dataset.v&&(a.tap=v.dataset.v==="times"?"add":"ask"),a[h]=v.dataset.v}E&&(a.color=E.dataset.color),(v||E)&&f()}),i.addEventListener("keydown",m=>{if(m.key!=="Enter"||m.target.tagName!=="INPUT")return;m.preventDefault();let v=[...i.querySelectorAll("input")].filter(h=>h.offsetParent),E=v.indexOf(m.target);E<v.length-1?v[E+1].focus():m.target.blur()}),y("cancel").onclick=k;let b=()=>{let m=y("fname").value.trim(),v=r(),E={name:m,color:a.color,count:a.count},h=t;if(h)Object.assign(h,E),te(h,v,a.per);else{let I=T(x());h={id:R(),kind:a.kind,...E,created:I,quotas:[{from:I,amount:v,per:a.per}],days:{}},c.habits.push(h),Lt(),g.tab="habits"}a.count==="custom"?h.unit=y("funit").value.trim():delete h.unit,h.tap=a.tap==="add"?S("t"):0,N(),k(),M(),A(n?"Saved":`Added ${m}`)};y("save").onclick=()=>{if(y("save").disabled)return;let m=n&&a.per!==o.per?W(c,t,x()):null;m&&m.best>0?ut("Start a new streak?",`${t.name}\'s streak counts ${o.per}s. Changing to ${a.per}s starts it over.`,"Change",b):b()}}function ae(t){ut(`Delete ${t.name}?`,"Its streak and history go too. This can\'t be undone.","Delete Habit",()=>{c.habits=c.habits.filter(e=>e!==t);for(let e of c.vacations)e.habits=e.habits.filter(n=>n!==t.id);c.vacations=c.vacations.filter(e=>e.habits.length),c.habits.length||Y(!1),N(),M(),A(`${t.name} deleted`)})}var Ce=[["range","Range"],["choice","Choice"],["number","Number"],["yesno","Yes/No"],["text","Text"]],He=[["one","Pick One"],["many","Pick Several"]],je=12;function Ct(t){let e=!!t,n=new Set(c.questions.map(r=>r.color)),o={type:e?t.type:"range",pick:e&&t.many?"many":"one",color:e?t.color:F.find(r=>!n.has(r))||F[c.questions.length%F.length]},s=e&&Object.keys(t.answers).length>0,a=(r,f,b,m,v)=>`<label><span>${f}</span><select id="${r}">${Array.from({length:m-b+1},(E,h)=>b+h).map(E=>`<option${E===v?" selected":""}>${E}</option>`).join("")}</select></label>`,l=(r=null)=>`<label class="opt"><button class="rm" aria-label="Remove option"><span></span></button><input data-opt="${r?r.id:""}" placeholder="Option" maxlength="24" autocomplete="off" enterkeyhint="next" value="${r?$(r.name):""}"></label>`,{sheet:d,close:u}=j(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${e?"Edit Question":"New Question"}</div>\n        <button class="link bold" id="save">${e?"Save":"Add"}</button></div>\n      <div class="form"><label><input id="qtext" class="wide" aria-label="Question" placeholder="Question" maxlength="80" autocomplete="off" enterkeyhint="next" value="${e?$(t.name):""}"></label></div>\n      ${s?"":`<div class="form-title">Answer</div><div class="seg" id="types" data-seg="type">${Ce.map(([r,f])=>`<button data-v="${r}">${f}</button>`).join("")}</div>`}\n      <div class="form" data-for="range">${a("min","From",0,1,e?t.min:1)}${a("max","To",2,10,e&&t.max?t.max:5)}</div>\n      ${s&&t.many?"":`<div class="seg" data-for="choice" data-seg="pick">${He.map(([r,f])=>`<button data-v="${r}">${f}</button>`).join("")}</div>`}\n      <div class="form" data-for="choice" id="options">${(e&&t.options||[]).filter(r=>!r.gone).map(l).join("")}</div>\n      <div class="form" data-for="number"><label><span>Unit</span><input id="unit" placeholder="Optional" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="done" value="${e?$(t.unit||""):""}"></label></div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${F.map(r=>`<button class="swatch" data-color="${r}" style="background:var(--c-${r})" aria-label="${r}"></button>`).join("")}</div>`),i=r=>L("#"+r,d),k=()=>[...d.querySelectorAll("[data-opt]")],y=()=>k().map(r=>({id:r.dataset.opt,name:r.value.trim()})).filter(r=>r.name),S=()=>{let r=k();(!r.length||r[r.length-1].value.trim())&&r.length<je&&i("options").insertAdjacentHTML("beforeend",l()),d.querySelectorAll("[data-for]").forEach(b=>{b.hidden=b.dataset.for!==o.type}),d.querySelectorAll("[data-seg] button").forEach(b=>b.classList.toggle("on",b.dataset.v===o[b.parentElement.dataset.seg])),d.querySelectorAll("[data-color]").forEach(b=>b.classList.toggle("on",b.dataset.color===o.color));let f=y().map(b=>b.name.toLowerCase());i("save").disabled=!i("qtext").value.trim()||o.type==="choice"&&(f.length<2||new Set(f).size<f.length)};S(),d.addEventListener("input",S),d.addEventListener("click",r=>{let f=r.target.closest("[data-seg] button"),b=r.target.closest("[data-color]"),m=r.target.closest(".rm");f&&(o[f.parentElement.dataset.seg]=f.dataset.v),b&&(o.color=b.dataset.color),m&&(r.preventDefault(),m.closest(".opt").remove()),(f||b||m)&&S()}),d.addEventListener("keydown",r=>{if(r.key!=="Enter"||r.target.tagName!=="INPUT")return;r.preventDefault();let f=[...d.querySelectorAll("input")].filter(m=>m.offsetParent),b=f.indexOf(r.target);b<f.length-1?f[b+1].focus():r.target.blur()}),i("cancel").onclick=u,i("save").onclick=()=>{if(i("save").disabled)return;let r=t||{id:R(),name:"",type:"text",color:"",created:T(x()),answers:{}},f=r.options||[];if(r.name=i("qtext").value.trim(),r.type=o.type,r.color=o.color,delete r.min,delete r.max,delete r.options,delete r.unit,delete r.many,r.type==="range"&&(r.min=Number(i("min").value),r.max=Number(i("max").value)),r.type==="number"&&i("unit").value.trim()&&(r.unit=i("unit").value.trim()),r.type==="choice"){let b=y().map(v=>({id:v.id||R(),name:v.name})),m=new Set(Object.values(r.answers).flatMap(D));if(o.pick==="many"){r.many=!0;for(let v in r.answers)r.answers[v]=D(r.answers[v])}r.options=[...b,...f.filter(v=>m.has(v.id)&&!b.some(E=>E.id===v.id)).map(v=>({...v,gone:!0}))]}e||(c.questions.push(r),g.tab="journal"),N(),u(),M(),A(e?"Saved":"Question added")}}function se(t){ut("Delete this question?",`“${t.name}” and all its answers go. This can\'t be undone.`,"Delete Question",()=>{c.questions=c.questions.filter(e=>e!==t),c.questions.length||Y(!1),N(),M(),A("Question deleted")})}var Ht=t=>Z(q(t),{month:"short",day:"numeric"}),Oe=t=>t.from===t.to?Ht(t.from):`${Ht(t.from)} – ${Ht(t.to)}`;function re(){let{sheet:t,close:e,live:n}=j(`\n      <div class="sheet-head"><span></span><div class="sheet-title">Settings</div><button class="link bold" id="done">Done</button></div>\n      <div id="setbody"></div>`),o=()=>{let s=[...c.vacations].sort((a,l)=>l.from.localeCompare(a.from));L("#setbody",t).innerHTML=`\n      <div class="form-title">Vacations</div>\n      ${s.length?`<div class="group">${s.map(a=>`<button class="set-row" data-vac="${a.id}"><span>${Oe(a)}</span><span class="val">${a.habits.length} habit${a.habits.length===1?"":"s"}</span>${w.disc}</button>`).join("")}</div>`:""}\n      ${c.habits.length?`<button class="add-btn${s.length?"":" first"}" id="addvac">Add Vacation</button>`:""}\n      <div class="form-title">Week starts on</div>\n      <div class="seg">${["Sunday","Monday"].map((a,l)=>`<button data-ws="${l}" class="${(c.settings.weekStart||0)===l?"on":""}">${a}</button>`).join("")}</div>\n      <div class="form-title">About</div>\n      <div class="group"><div class="set-row"><span>Version</span><span class="val" id="ver">${$(jt)} (${$(Ot)})</span></div></div>`};o(),n(o),L("#done",t).onclick=e,t.addEventListener("click",s=>{let a=s.target.closest("[data-ws]"),l=s.target.closest("[data-vac]");a?(c.settings.weekStart=Number(a.dataset.ws),N(),M()):l?ie(c.vacations.find(d=>d.id===l.dataset.vac)):s.target.closest("#addvac")&&ie(null)})}function ie(t){let e=T(x()),n=new Set(t?t.habits:c.habits.filter(i=>i.kind==="build").map(i=>i.id)),{sheet:o,close:s}=j(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${t?"Vacation":"New Vacation"}</div>\n        <button class="link bold" id="save">${t?"Save":"Add"}</button></div>\n      <div class="form">\n        <label><span>First Day</span><input type="date" id="vfrom" value="${t?t.from:e}"></label>\n        <label><span>Last Day</span><input type="date" id="vto" value="${t?t.to:e}"></label>\n      </div>\n      <div class="form-title">Protects</div>\n      <div class="group">${c.habits.map(i=>`<button class="set-row check" data-h="${i.id}" role="checkbox"><span><i class="dot" style="background:${H(i)}"></i>${$(i.name)}</span>${w.tick}</button>`).join("")}</div>\n      ${t?\'<div class="form-btns"><button class="danger-btn" id="delete">Delete Vacation</button></div>\':""}`),a=L("#vfrom",o),l=L("#vto",o),d=L("#save",o),u=()=>{o.querySelectorAll("[data-h]").forEach(i=>{let k=n.has(i.dataset.h);i.classList.toggle("on",k),i.setAttribute("aria-checked",String(k))}),d.disabled=!a.value||!l.value||l.value<a.value||!n.size};u(),a.addEventListener("input",()=>{a.value&&l.value<a.value&&(l.value=a.value),u()}),l.addEventListener("input",u),o.addEventListener("click",i=>{let k=i.target.closest("[data-h]");k&&(n.delete(k.dataset.h)||n.add(k.dataset.h),u())}),L("#cancel",o).onclick=s,d.onclick=()=>{if(d.disabled)return;let i={from:a.value,to:l.value,habits:c.habits.map(k=>k.id).filter(k=>n.has(k))};t?Object.assign(t,i):c.vacations.push({id:R(),...i}),N(),s(),M(),A(t?"Saved":"Vacation added")},t&&(L("#delete",o).onclick=()=>{c.vacations=c.vacations.filter(i=>i!==t),N(),s(),M(),A("Vacation deleted")})}var le=0,mt=t=>{le=t};function Be(t){let e=scrollY;P.style.minHeight=`${e+innerHeight}px`,t(),scrollTo(0,e)}function oe(t,e){$t.tab("journal"),g.day=t>=x()?null:t,M();let n=L(`.question[data-id="${e}"]`);n&&n.scrollIntoView({block:"center"})}var $t={tab:t=>{g.tab===t&&!(t==="journal"&&g.day!==null)||(g.tab=t,g.month=g.day=null,Y(!1),P.style.minHeight="",M(),scrollTo(0,0))},habit:t=>{let e=O(t);e&&(g.edit?Dt(e):e.timer?ee(e):_(e)?(et(e,x(),_(e)),A(rt(e),nt)):pt(e,x()))},edit:()=>Y(!1),del:t=>ae(O(t)),add:t=>Dt(null,t==="break"?"break":"build"),settings:()=>re(),month:t=>Ut(Number(t)),day:t=>ne(Number(t)),ask:()=>Ct(null),question:t=>{g.edit&&Ct(B(t))},delq:t=>se(B(t)),answer:t=>Qt(t),step:t=>Vt(Number(t)),pick:t=>Be(()=>{g.only=g.only===t?null:t,M()})};function de(){if(!at)return;let t=at.logged,e=t&&O(t.id);e&&(Zt(t),A(rt(e),nt)),at.ask&&$t.habit(at.ask)}function ce(){document.addEventListener("click",t=>{if(Date.now()<le){t.preventDefault(),t.stopPropagation();return}if(C(t).closest(".layer"))return;let e=C(t).closest("[data-act]");e?$t[e.dataset.act]&&$t[e.dataset.act](e.dataset.id,e):Y(!1)},!0)}function ue(){document.addEventListener("keydown",t=>{let e=[...document.querySelectorAll(".layer:not(.closing)")].pop();if(t.key==="Escape"&&e){e.dismiss();return}if(t.key==="Escape"){Y(!1);return}if(C(t).closest("input, select, textarea"))return;let n=t.key.toLowerCase();if((t.ctrlKey||t.metaKey)&&(n==="z"||n==="y")){t.preventDefault();let o=n==="y"||t.shiftKey;(o?Gt():nt())&&A(o?"Redone":"Undone")}else if(!e&&(n==="arrowleft"||n==="arrowright")){let o=L(`.month [data-id="${n==="arrowleft"?-1:1}"]`);o&&!o.disabled&&o.click()}})}var p=null;function be(){document.addEventListener("touchstart",t=>{if(t.touches.length>1){me();return}let e=C(t).closest(".jig");if(!e||C(t).closest(".del, input, textarea"))return;let n=t.touches[0];p={row:e,sx:n.clientX,sy:n.clientY,cy:n.clientY,scroll0:scrollY,active:!1,timer:0},g.edit&&C(t).closest(".grip")?pe():p.timer=setTimeout(()=>{Y(!0),pe()},420)},{passive:!0}),document.addEventListener("touchmove",t=>{if(!p)return;let e=t.touches[0];if(!p.active){Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>10&&me();return}t.preventDefault(),p.cy=e.clientY,he()},{passive:!1}),document.addEventListener("touchend",fe),document.addEventListener("touchcancel",fe)}function me(){p&&!p.active&&(clearTimeout(p.timer),p=null)}function pe(){let t=[...p.row.parentElement.children];p.rows=t,p.index=p.target=t.indexOf(p.row),p.tops=t.map(e=>e.getBoundingClientRect().top+scrollY),p.heights=t.map(e=>e.offsetHeight),p.pitch=p.row.offsetHeight+(t.length>1?p.tops[1]-p.tops[0]-p.heights[0]:0),p.active=!0,document.body.classList.add("dragging"),p.row.classList.add("lifted"),p.row.style.transform="scale(1.03)",mt(1/0),ve()}function he(){let t=p.cy+scrollY-(p.sy+p.scroll0);p.row.style.transform=`translateY(${t}px) scale(1.03)`;let e=p.tops[p.index]+t,n=e+p.heights[p.index],o=0;p.tops.forEach((s,a)=>{let l=s+p.heights[a]/2;(a<p.index?e>l:a>p.index&&n>l)&&o++}),p.target=o,p.rows.forEach((s,a)=>{if(a===p.index)return;let l=a>p.index&&a<=o?-p.pitch:a>=o&&a<p.index?p.pitch:0;s.style.transform=l?`translateY(${l}px)`:""})}function ve(){if(!p||!p.active)return;let t=90,e=innerHeight-140,n=p.cy<t?-Math.ceil((t-p.cy)/8):p.cy>e?Math.ceil((p.cy-e)/8):0;n&&(scrollBy(0,n),he()),p.raf=requestAnimationFrame(ve)}function fe(){if(p){if(clearTimeout(p.timer),p.active){let{row:t,index:e,target:n,rows:o,tops:s,heights:a}=p,l=d=>n>e?s[d]+a[d]:s[d];cancelAnimationFrame(p.raf),t.style.transition="transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s",t.style.transform=`translateY(${l(n)-l(e)}px)`,t.classList.remove("lifted"),setTimeout(()=>{if(document.body.classList.remove("dragging"),n!==e){let d=o.map(i=>O(i.dataset.id)||B(i.dataset.id)),[u]=d.splice(e,1);d.splice(n,0,u),"kind"in u?c.habits=u.kind==="build"?[...d,...lt("break")]:[...lt("build"),...d]:c.questions=d,N()}M()},200),mt(Date.now()+450)}p=null}}ce();ue();be();Rt();M();Wt();de();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__painted=!0}));})();\n'}<\/script>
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
