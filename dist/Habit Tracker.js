// icon-color: orange; icon-glyph: fire;
// Habit Tracker 0.5.0 · build 7 · eb11c2d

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

var styles_default = ':root{--bg:#F2F2F7;--card:#FFF;--label:#000;--sec:rgba(60,60,67,.6);--ter:rgba(60,60,67,.3);\n--sep:rgba(60,60,67,.18);--fill:rgba(120,120,128,.16);--blue:#007AFF;--red:#FF3B30;--green:#34C759;\n--orange:#FF9500;--key:#FFF;--tab:rgba(249,249,249,.92);\n--c-blue:#007AFF;--c-green:#34C759;--c-orange:#FF9500;--c-purple:#AF52DE;--c-pink:#FF2D55;--c-teal:#30B0C7;\n--c-yellow:#FFCC00;--c-indigo:#5856D6;--c-brown:#A2845E;--c-mint:#00C7BE;--c-red:#FF3B30;--c-gray:#8E8E93}\n@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#1C1C1E;--label:#FFF;--sec:rgba(235,235,245,.6);\n--ter:rgba(235,235,245,.3);--sep:rgba(84,84,88,.6);--fill:rgba(120,120,128,.32);--blue:#0A84FF;--red:#FF453A;\n--green:#30D158;--orange:#FF9F0A;--key:#2C2C2E;--tab:rgba(22,22,22,.92);\n--c-blue:#0A84FF;--c-green:#30D158;--c-orange:#FF9F0A;--c-purple:#BF5AF2;--c-pink:#FF375F;--c-teal:#40CBE0;\n--c-yellow:#FFD60A;--c-indigo:#5E5CE6;--c-brown:#AC8E68;--c-mint:#63E6E2;--c-red:#FF453A;--c-gray:#98989D}}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--label);font:17px/1.3 -apple-system,system-ui,"Helvetica Neue",sans-serif;\n-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-text-size-adjust:100%}\ninput{-webkit-user-select:text;user-select:text}\nbutton{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;touch-action:manipulation;cursor:pointer}\n#view{padding:env(safe-area-inset-top) 16px calc(100px + env(safe-area-inset-bottom));min-height:100vh}\n.link{color:var(--blue);font-size:17px;padding:10px 0}\n.link:disabled{color:var(--ter)}\n.bold{font-weight:600}\n.icon{color:var(--blue);width:44px;height:44px;display:grid;place-items:center;margin-right:-10px}\n.icon svg{width:24px;height:24px}\n.large{font-size:34px;font-weight:700;letter-spacing:.3px;margin:0 0 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.title-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}\n.title-row .large{margin:0;min-width:0}\n.title-acts{display:flex;align-items:center;gap:6px;flex:none}\n.hero{background:var(--card);border-radius:14px;padding:16px}\n.hero-label{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;font-weight:600}\n.hero-amt{font-size:40px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.5px;margin:2px 0 0}\n.hero-sub{color:var(--sec);font-size:15px;margin:0 0 12px}\n.neg{color:var(--red)}\n.meter{height:6px;border-radius:3px;background:var(--fill);overflow:hidden}\n.meter i{display:block;height:100%;border-radius:3px;background:var(--green)}\n.meter.over{background:rgba(255,59,48,.28)}\n.list{margin-top:14px;display:flex;flex-direction:column;gap:10px}\n.row{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:14px;padding:12px 14px;min-height:72px;position:relative}\n.row .main{flex:1;min-width:0}\n.name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .meter{margin:7px 0 5px}\n.meta{font-size:13px;color:var(--sec);font-variant-numeric:tabular-nums}\n.amt{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}\n.amt small{display:block;font-size:12px;font-weight:400;color:var(--sec)}\n.amt.green{color:var(--green)}.amt.orange{color:var(--orange)}.amt.red{color:var(--red)}\n.empty{text-align:center;color:var(--sec);padding:36px 20px}\n.empty svg{width:56px;height:56px;color:var(--ter);margin-bottom:8px}\n.empty b{display:block;color:var(--label);font-size:20px;margin-bottom:4px}\n.pill{display:inline-block;margin-top:16px;background:var(--blue);color:#fff;border-radius:22px;padding:11px 22px;font-weight:600}\n.tabbar{position:fixed;left:0;right:0;bottom:0;display:flex;background:var(--tab);\n-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);\nborder-top:.5px solid var(--sep);padding:6px 0 max(env(safe-area-inset-bottom),12px);z-index:20}\n.tabbar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10px;font-weight:500;color:#8E8E93}\n.tabbar button.on{color:var(--blue)}\n.tabbar svg{width:28px;height:28px}\n.group{background:var(--card);border-radius:12px;overflow:hidden}\n.layer{position:fixed;left:0;right:0;top:0;height:100%;z-index:50;display:flex;flex-direction:column;justify-content:flex-end}\n.backdrop{position:absolute;inset:0;background:rgba(0,0,0,.4);opacity:0;transition:opacity .3s}\n.sheet{position:relative;background:var(--bg);border-radius:14px 14px 0 0;padding:6px 16px max(env(safe-area-inset-bottom),16px);\ntransform:translateY(100%);transition:transform .34s cubic-bezier(.2,.9,.25,1);overflow:auto;\nmax-height:calc(100% - env(safe-area-inset-top) - 56px)}\n.layer.kb .sheet{max-height:100%}\n.layer.open .backdrop{opacity:1}.layer.open .sheet{transform:none}\n.layer.closing{pointer-events:none}\n.sheet{overscroll-behavior:contain}\nbody.locked{position:fixed;left:0;right:0;overflow:hidden}\n.grabber{width:36px;height:5px;border-radius:3px;background:var(--ter);margin:0 auto 4px}\n.sheet-head{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:44px}\n.sheet-head .link:last-child{justify-self:end}.sheet-head .link:first-child{justify-self:start}\n.sheet-title{font-weight:600;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}\n.seg{display:flex;background:var(--fill);border-radius:9px;padding:2px;margin:6px 0 0}\n.seg button{flex:1;border-radius:7px;padding:6px;font-size:14px;font-weight:500}\n.seg button.on{background:var(--card);box-shadow:0 3px 8px rgba(0,0,0,.12)}\n.amount{text-align:center;font-size:48px;font-weight:600;font-variant-numeric:tabular-nums;margin:6px 0 0;letter-spacing:-1px}\n.amount.zero{color:var(--ter)}\n.after{text-align:center;color:var(--sec);font-size:15px;min-height:20px;margin-bottom:12px;font-variant-numeric:tabular-nums}\n.keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:4px}\n.keypad button{height:46px;border-radius:10px;background:var(--key);font-size:26px;box-shadow:0 1px 0 rgba(0,0,0,.12)}\n.keypad button:active{background:var(--fill)}\n.layer.kb .keypad{display:none}\n.form{background:var(--card);border-radius:12px;margin-top:8px}\n.form label{display:flex;align-items:center;padding:0 16px;min-height:48px;gap:12px}\n.form label+label{border-top:.5px solid var(--sep)}\n.form input{flex:1;min-width:0;background:none;border:0;outline:none;font:inherit;color:var(--label);text-align:right;padding:12px 0}\n.note{font-size:13px;color:var(--sec);margin:8px 16px 18px}\n.danger-btn{width:100%;background:var(--card);color:var(--red);border-radius:12px;height:50px;margin-bottom:6px}\n.layer.as .sheet{background:transparent;padding:0 8px max(env(safe-area-inset-bottom),8px)}\n.as-group{border-radius:14px;overflow:hidden;margin-bottom:8px;text-align:center;background:var(--card)}\n.as-msg{padding:14px 16px;font-size:13px;color:var(--sec);border-bottom:.5px solid var(--sep)}\n.as-msg b{display:block;font-weight:600;margin-bottom:3px}\n.as-btn{width:100%;height:56px;font-size:20px;color:var(--blue);background:var(--card)}\n.as-btn.danger{color:var(--red)}.as-btn.cancel{font-weight:600;border-radius:14px}\n.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:1px;flex:none}\n.swatches{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;padding:16px}\n.swatch{aspect-ratio:1;border-radius:50%;width:100%}\n.swatch.on{box-shadow:0 0 0 3px var(--card),0 0 0 5.5px var(--label)}\n.form-title{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;margin:18px 16px 6px}\n.toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;\nbackground:rgba(30,30,30,.92);color:#fff;padding:10px 18px;border-radius:20px;font-size:15px;font-weight:500;\ntransition:all .25s;z-index:60;white-space:nowrap;pointer-events:none}\n.toast.show{opacity:1;transform:translate(-50%,0)}\n.add-btn{width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:50px;margin-top:14px}\n.add-btn:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.set-row{display:flex;align-items:center;gap:10px;width:100%;padding:0 16px;min-height:48px;text-align:left;position:relative}\n.set-row+.set-row::before{content:"";position:absolute;left:16px;right:16px;top:0;height:.5px;background:var(--sep)}\n.set-row span{flex:1}.set-row .val{flex:none;color:var(--sec)}.set-row svg{color:var(--ter);flex:none}\n.set-row .val.accent{color:var(--blue)}\n.pick{display:flex;align-items:center;background:var(--card);border-radius:12px;height:48px;padding:0 16px;position:relative}\n.pick select{flex:1;min-width:0;height:100%;border:0;background:none;font:inherit;font-size:17px;color:var(--label);-webkit-appearance:none;appearance:none;outline:none}\n.pick .chevdown{color:var(--ter);transform:rotate(90deg);display:flex}\n\n/* Habits */\n[hidden]{display:none!important}\n.form-title:first-child{margin-top:4px}\n.title-row+.form-title{margin-top:0}\n.form-title+.list{margin-top:0}\n.row.habit{min-height:80px;cursor:pointer}\n.row.habit:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.row .meter i{transition:width .3s}\n.habit .meta{display:flex;align-items:center;white-space:pre;overflow:hidden}\n.habit.over .meta{color:var(--red)}\n.ok{color:var(--green);display:inline-flex;margin-right:5px}.ok svg{width:13px;height:13px}\n.palm{display:inline-flex;margin-left:6px;color:var(--c-teal)}.palm svg{width:16px;height:16px}\n.running{color:var(--blue);font-weight:600}\n.streak{flex:none;width:58px;text-align:center;color:var(--ter)}\n.streak div{display:flex;align-items:center;justify-content:center;gap:2px;font-size:20px;font-variant-numeric:tabular-nums}\n.streak svg{width:20px;height:20px}\n.streak small{display:block;font-size:11px;color:var(--sec);white-space:nowrap}\n.core{fill:var(--card);opacity:.55}\n.lit .core{fill:#FFD60A;opacity:1}\n.streak.lit svg,.fl.lit{color:var(--orange)}.streak.lit b{color:var(--label)}\n.toast.with-undo{display:flex;align-items:center;gap:14px;pointer-events:auto;width:max-content}\n.toast span{overflow:hidden;text-overflow:ellipsis}\n.toast button{color:#64B5FF;font-weight:600;flex:none;margin:-10px -18px -10px 0;padding:10px 18px 10px 4px}\n\n/* Jiggling, to rearrange, edit and delete */\n#editBtn{display:none}body.edit #editBtn{display:block}\n.del{display:none;position:absolute;left:-8px;top:-8px;width:26px;height:26px;border-radius:50%;background:#8E8E93;place-items:center;z-index:2;box-shadow:0 1px 4px rgba(0,0,0,.3)}\n.del::after{content:"";position:absolute;inset:-9px}\n.del span{width:11px;height:2.5px;background:#fff;border-radius:2px;display:block}\n.grip{display:none;color:var(--ter);width:22px;flex:none}\nbody.edit .del{display:grid}body.edit .grip{display:block}\nbody.edit .habit{animation:jiggle .25s ease-in-out infinite alternate}\nbody.dragging .habit{animation:none}\nbody.dragging .habit:not(.lifted){transition:transform .22s cubic-bezier(.2,.8,.2,1)}\n.lifted{z-index:5;box-shadow:0 16px 36px rgba(0,0,0,.28)}\n@keyframes jiggle{from{transform:rotate(-.45deg)}to{transform:rotate(.45deg)}}\n\n/* Amounts */\n.act{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:46px;font-weight:600;margin-bottom:10px}\n.act svg{width:16px;height:16px}\n.act.discard{color:var(--red)}\n.keypad{padding-bottom:2px}\n\n/* Forms */\n.form label span,.hm>span{flex:none}\n.form input::placeholder{color:var(--ter)}\n.form input[type=date]{-webkit-appearance:none;appearance:none;min-height:46px;text-align:right}\n.form input::-webkit-date-and-time-value{text-align:right}\n.form-title+.seg{margin-top:0}\n.seg+.form{margin-top:10px}\n.form label[hidden]+label,.form label[hidden]+label[hidden]+.hm{border-top:0}\n.hm{display:flex;align-items:center;min-height:48px;padding:0 16px;gap:10px}\n.hm>span{flex:1}\n.form .hm label{padding:0;min-height:0;gap:4px;border:0;color:var(--sec)}\n.form .hm input{width:52px;flex:none;background:var(--fill);border-radius:8px;padding:6px 10px}\n.form-btns{margin-top:22px}\n.add-btn.first{margin-top:0}\n.set-row .dot{display:inline-block}\n.check svg{visibility:hidden;color:var(--blue)!important}.check.on svg{visibility:visible}\n.stepper{display:flex;align-items:center;background:var(--fill);border-radius:9px;flex:none}\n.stepper button{width:44px;height:34px;display:grid;place-items:center}\n.set-row .stepper svg{width:17px;height:17px;color:var(--blue)}\n.set-row .stepper button:disabled svg{color:var(--ter)}\n.stepper b{min-width:26px;text-align:center;font-variant-numeric:tabular-nums;font-weight:600}\n\n/* History */\n.month{display:flex;align-items:center;justify-content:space-between;margin:-4px 0 8px}\n.month .icon{margin:0}.month .icon svg{width:20px;height:20px}\n.month .icon:disabled{color:var(--ter)}\n/* One size for every month: six weeks. */\n.cal{padding:10px 8px;min-height:354px}\n.cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr)) 16px;gap:3px}\n.wk{display:grid;place-items:center;color:var(--green)}\n.heads{font-size:11px;font-weight:600;color:var(--sec);text-align:center;margin-bottom:4px}\n.cell{height:50px;border-radius:9px;display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:5px;position:relative;font-size:15px;font-variant-numeric:tabular-nums}\n.cell .d{line-height:19px}\n.cell:disabled{color:var(--ter)}\n.cell.today{background:var(--label);color:var(--bg)}\n.cell.away::after{content:"";position:absolute;left:5px;right:5px;bottom:2px;height:2.5px;border-radius:2px;background:var(--c-teal);opacity:.7}\n.cell small{font-size:10.5px;line-height:11px;font-weight:600}\n.cell.did::before{content:"";position:absolute;inset:0;border-radius:9px;background:var(--c);opacity:.28}\n.dots{display:grid;grid-template-columns:repeat(3,7px);gap:2px;justify-content:center}\n.dots i{width:7px;height:7px;border-radius:50%;background:var(--c)}\n.dots i.ring{background:none;border:2px solid var(--c)}\n.chips{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}\n.hchip{display:flex;align-items:center;min-width:0;height:42px;border-radius:10px;padding:0 12px;background:var(--card);font-size:15px;border:1.5px solid transparent}\n.hchip span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hchip .dot{background:var(--c)}.hchip .dot.ring{background:none;border:2.5px solid var(--c)}\n.hchip.on{border-color:var(--blue)}.hchip.off{background:none;border-color:var(--sep);color:var(--sec)}\n.stats{margin-top:12px;padding:14px 16px}\n.three{display:grid;grid-template-columns:repeat(3,1fr);margin-top:8px}\n.three b{display:flex;align-items:center;gap:3px;font-size:24px;font-variant-numeric:tabular-nums}\n.three small{font-size:15px;font-weight:500;color:var(--sec);white-space:pre}\n.three span{font-size:13px;color:var(--sec)}\n.fl{display:inline-flex;color:var(--ter)}.fl svg{width:22px;height:22px}\n@media (prefers-color-scheme:dark){.seg button.on{background:#636366}}\n/* Long names and units: the name gives way first, then the amount. */\n.set-row .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.set-row .val.cut{max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.amount.long{font-size:26px;line-height:62px;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n';

var NAME = "Habit Tracker";
var FOLDER = "HabitTracker";
var VERSION = "0.5.0";
var BUILD = "7 · eb11c2d";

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
${'(()=>{var W=window.__boot,ve=W.name,Tt=W.ver,Dt=W.build,X=W.launch,r=W.data;r.version=r.version||1;r.habits=r.habits||[];r.vacations=r.vacations||[];r.settings=r.settings||{};for(let t of r.habits)t.days=t.days||{};var ft=()=>r.habits.sort((t,e)=>+(t.kind==="break")-+(e.kind==="break"));ft();var B=null,st="";window.__wait=function(){if(st){let e=st;st="",completion(e);return}let t=completion;B=t,setTimeout(()=>{B===t&&(B=null,t(""))},2e3)};document.addEventListener("visibilitychange",()=>{if(!document.hidden&&B){let t=B;B=null,t("")}});function T(){let t=JSON.stringify({type:"save",data:r});if(B){let e=B;B=null,e(t)}else st=t}function D(t){let[e,o,n]=t.split("-").map(Number);return Math.round(Date.UTC(e,o-1,n)/864e5)}var E=t=>new Date(t*864e5).toISOString().slice(0,10);function at(t){let e=new Date(t);return Math.round(Date.UTC(e.getFullYear(),e.getMonth(),e.getDate())/864e5)}var bt=t=>((t+4)%7+7)%7;function j(t,e,o=0){if(e==="day")return[t,t];if(e==="week"){let i=t-(bt(t)-o+7)%7;return[i,i+6]}let n=new Date(t*864e5),a=n.getUTCFullYear(),s=n.getUTCMonth();return[Math.round(Date.UTC(a,s,1)/864e5),Math.round(Date.UTC(a,s+1,0)/864e5)]}var At=t=>Math.round(t*100)/100;function vt(t,e,o){let n=0;if(o-e>60)for(let a in t.days){let s=D(a);s>=e&&s<=o&&(n+=t.days[a])}else for(let a=e;a<=o;a++)n+=t.days[E(a)]||0;return At(n)}function qt(t,e){let o=t.quotas[0];for(let n of t.quotas)D(n.from)<=e&&(o=n);return o}var O=t=>t.quotas[t.quotas.length-1],z=t=>t.tap??(t.count==="times"?1:0),it=(t,e,o,n)=>t.vacations.some(a=>a.habits.includes(e.id)&&D(a.from)<=n&&D(a.to)>=o),Ct=(t,e,o)=>t.kind==="build"?e>=o:e<=o;function ht(t,e,o){let n=O(e),[a,s]=j(o,n.per,t.settings.weekStart||0),i=vt(e,a,s);return{total:i,amount:n.amount,per:n.per,start:a,end:s,vacation:it(t,e,a,s),filled:e.kind==="build"&&i>=n.amount,over:e.kind==="break"&&i>n.amount,frac:n.amount>0?Math.min(1,i/n.amount):i>0?1:0}}function K(t,e,o){let n=O(e).per,a=t.settings.weekStart||0,s=e.quotas.length-1;for(;s>0&&e.quotas[s-1].per===n;)s--;let i=D(e.quotas[s].from);if(s===0)for(let p in e.days)i=Math.min(i,D(p));let c=0,f=0,u=0,L=0;for(let[p,$]=j(i,n,a);p<=o;[p,$]=j($+1,n,a)){let k=$>=o;if(Ct(e,vt(e,p,$),qt(e,$).amount)){if(k&&e.kind==="break")continue;c++,u++,L++,f=Math.max(f,c)}else{if(k&&e.kind==="build"||it(t,e,p,$)||e.kind==="build"&&p<i)continue;c=0,L++}}return{now:c,best:f,good:u,of:L,per:n}}function Nt(t,e,o,n){let a=qt(t,o),s=D(t.quotas[0].from);for(let i in t.days)s=Math.min(s,D(i));return a.per!=="week"||o<s||e>n||t.kind==="break"&&o>=n?!1:Ct(t,vt(t,e,o),a.amount)}function rt(t){let e=Math.floor(t/60),o=Math.round(t%60);return e?o?`${e}h ${o}m`:`${e}h`:`${o}m`}var Lt=t=>{let[e,o]=String(At(t)).split(".");return e.replace(/\\B(?=(\\d{3})+(?!\\d))/g,",")+(o?"."+o:"")},Q=(t,e)=>t.count==="time"?rt(e):Lt(e),F=(t,e)=>t.count==="time"?rt(e):`${Lt(e)} ${t.count==="custom"?t.unit:e===1?"time":"times"}`;function gt(t,e){let o=e.per==="day"?"today":`this ${e.per}`,n=t.count==="custom"?` ${t.unit}`:"";return e.amount===0?`${e.total?Q(t,e.total)+n:"None"} ${o}`:`${Q(t,e.total)} of ${Q(t,e.amount)}${n} ${o}`}var Z=(t,e)=>`${Lt(t)} ${e}${t===1?"":"s"}`,J=["green","blue","orange","purple","teal","pink","indigo","yellow","mint","red","brown","gray"];var lt=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),g=t=>String(t).replace(/[&<>"\']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"})[e]),U=t=>t.target,h=(t,e=document)=>e.querySelector(t),M=()=>at(Date.now()),P=(t,e)=>new Date(t*864e5).toLocaleDateString("en-US",{...e,timeZone:"UTC"}),ct=t=>{let e=M();return t===e?"Today":t===e-1?"Yesterday":P(t,{weekday:"short",month:"short",day:"numeric"})};function dt(t){return t=String(t||"").trim().replace(",","."),/^\\d*\\.?\\d+$|^\\d+\\.$/.test(t)?Math.round(parseFloat(t)*100)/100:null}var V=(t,e,o)=>`<svg viewBox="0 0 ${t} ${t}" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round">${o}</svg>`,w={grip:\'<svg viewBox="0 0 22 22" width="22" height="22"><path d="M4 7h14M4 11h14M4 15h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>\',habits:V(28,1.9,\'<path d="M4.5 8l2 2 3.6-4M4.5 19l2 2 3.6-4M14 8.5h9.5M14 19.5h9.5"/>\'),calendar:V(28,1.9,\'<rect x="4" y="5.5" width="20" height="18" rx="3"/><path d="M4 11h20M9.5 3.2v4M18.5 3.2v4M9.5 15.3h.01M14 15.3h.01M18.5 15.3h.01M9.5 19.3h.01M14 19.3h.01"/>\'),flame:\'<svg viewBox="0 0 24 24"><path d="M13.2 1.6C13.600 5 15.400 6.800 17 8.700c1.600 1.900 2.800 3.900 2.800 6.300 0 4.300-3.500 7.400-7.800 7.400S4.200 19.300 4.200 15c0-2.700 1.200-4.800 2.700-6.500.3 1.500 1 2.500 2.100 3C8.700 7.500 10 3.800 13.200 1.600z" fill="currentColor"/><path class="core" d="M12.300 12.200c.3 1.500 1.200 2.200 2 3.200.6.8 1 1.500 1 2.400 0 1.900-1.500 3.100-3.300 3.100s-3.300-1.200-3.300-3.100c0-2.300 2-3.400 3.600-5.600z"/></svg>\',palm:V(24,1.8,\'<path d="M12.500 9.500c-.3 4-1 7.500-2.500 11M12.500 9.500C10.500 6 7 5.500 4.500 8c3 0 5 .3 8 1.500zM12.500 9.500c-3.500-.5-6 1-6.500 4.500 2-2 4-3.500 6.500-4.500zM12.500 9.500c1-3.500 4-5 7-3.300-3 .5-5 1.500-7 3.300zM12.500 9.500c3.500-.5 6.500 1.300 6.500 5-1.700-2.500-3.800-4-6.500-5zM5 20.500h12"/>\'),play:\'<svg viewBox="0 0 24 24"><path d="M7 4.800v14.400c0 .8.9 1.300 1.600.9l11.400-7.200c.6-.4.6-1.400 0-1.800L8.600 3.900C7.900 3.500 7 4 7 4.800z" fill="currentColor"/></svg>\',plus:V(24,2.2,\'<path d="M12 5v14M5 12h14"/>\'),minus:V(24,2.2,\'<path d="M5 12h14"/>\'),back:V(24,2.4,\'<path d="M15 5l-7 7 7 7"/>\'),next:V(24,2.4,\'<path d="M9 5l7 7-7 7"/>\'),gear:\'<svg viewBox="0 0 24 24"><path d="M12 1.8L12.4 1.81L12.8 1.83L13.2 1.87L13.53 2.36L13.7 3.43L13.82 4.43L14.04 4.78L14.32 4.87L14.6 4.96L14.87 5.07L15.14 5.19L15.4 5.32L15.66 5.46L16.07 5.36L16.85 4.73L17.74 4.1L18.31 3.99L18.62 4.24L18.92 4.51L19.21 4.79L19.49 5.08L19.76 5.38L20.01 5.69L19.9 6.26L19.27 7.15L18.64 7.93L18.54 8.34L18.68 8.6L18.81 8.86L18.93 9.13L19.04 9.4L19.13 9.68L19.22 9.96L19.57 10.18L20.57 10.3L21.64 10.47L22.13 10.8L22.17 11.2L22.19 11.6L22.2 12L22.19 12.4L22.17 12.8L22.13 13.2L21.64 13.53L20.57 13.7L19.57 13.82L19.22 14.04L19.13 14.32L19.04 14.6L18.93 14.87L18.81 15.14L18.68 15.4L18.54 15.66L18.64 16.07L19.27 16.85L19.9 17.74L20.01 18.31L19.76 18.62L19.49 18.92L19.21 19.21L18.92 19.49L18.62 19.76L18.31 20.01L17.74 19.9L16.85 19.27L16.07 18.64L15.66 18.54L15.4 18.68L15.14 18.81L14.87 18.93L14.6 19.04L14.32 19.13L14.04 19.22L13.82 19.57L13.7 20.57L13.53 21.64L13.2 22.13L12.8 22.17L12.4 22.19L12 22.2L11.6 22.19L11.2 22.17L10.8 22.13L10.47 21.64L10.3 20.57L10.18 19.57L9.96 19.22L9.68 19.13L9.4 19.04L9.13 18.93L8.86 18.81L8.6 18.68L8.34 18.54L7.93 18.64L7.15 19.27L6.26 19.9L5.69 20.01L5.38 19.76L5.08 19.49L4.79 19.21L4.51 18.92L4.24 18.62L3.99 18.31L4.1 17.74L4.73 16.85L5.36 16.07L5.46 15.66L5.32 15.4L5.19 15.14L5.07 14.87L4.96 14.6L4.87 14.32L4.78 14.04L4.43 13.82L3.43 13.7L2.36 13.53L1.87 13.2L1.83 12.8L1.81 12.4L1.8 12L1.81 11.6L1.83 11.2L1.87 10.8L2.36 10.47L3.43 10.3L4.43 10.18L4.78 9.96L4.87 9.68L4.96 9.4L5.07 9.13L5.19 8.86L5.32 8.6L5.46 8.34L5.36 7.93L4.73 7.15L4.1 6.26L3.99 5.69L4.24 5.38L4.51 5.08L4.79 4.79L5.08 4.51L5.38 4.24L5.69 3.99L6.26 4.1L7.15 4.73L7.93 5.36L8.34 5.46L8.6 5.32L8.86 5.19L9.13 5.07L9.4 4.96L9.68 4.87L9.96 4.78L10.18 4.43L10.3 3.43L10.47 2.36L10.8 1.87L11.2 1.83L11.6 1.81Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>\',tick:\'<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>\',disc:\'<svg viewBox="0 0 8 14" width="8" height="14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>\'};function Ht(t){let[e,o]=j(y.month??M(),"month");y.month=t<0?e-1:o+1,x()}function Yt(){if(!r.habits.length)return G("History")+`<div class="empty">${w.calendar}<b>No habits yet</b></div>`;let t=M(),[e,o]=j(y.month??t,"month"),n=r.settings.weekStart||0,a=N(y.only);a||(y.only=null);let s=(bt(e)-n+7)%7,i="";for(let c=e;c<=o;c++)i+=ne(c,e,s,t,a);if(a)for(let c=e-s,f=1;c<=o;c+=7,f++)Nt(a,c,c+6,t)&&(i+=`<span class="wk" role="img" aria-label="Week met" style="grid-area:${f}/8">${w.tick}</span>`);return G("History")+`\n      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Previous month">${w.back}</button>\n        <b>${P(e,{month:"long",year:"numeric"})}</b>\n        <button class="icon" data-act="month" data-id="1" aria-label="Next month"${o>=t?" disabled":""}>${w.next}</button></div>\n      <div class="group cal">\n        <div class="cal-grid heads">${[0,1,2,3,4,5,6].map(c=>`<span>${"SMTWTFS"[(c+n)%7]}</span>`).join("")}</div>\n        <div class="cal-grid" id="cal">${i}</div>\n      </div>\n      <div class="chips">${r.habits.map(c=>`<button class="hchip${a===c?" on":""}${a&&a!==c?" off":""}" data-act="pick" data-id="${c.id}" aria-pressed="${a===c}">\n        <span class="dot${c.kind==="break"?" ring":""}" style="--c:${C(c)}"></span><span>${g(c.name)}</span></button>`).join("")}</div>\n      ${a?se(a):""}`}function ne(t,e,o,n,a){let s=E(t),i=t-e+1,c=r.habits.filter(k=>k.days[s]&&(!a||k===a)),f=t<=n&&(a?it(r,a,t,t):r.vacations.some(k=>D(k.from)<=t&&D(k.to)>=t)),u=[P(t,{month:"long",day:"numeric"}),...c.map(k=>`${k.name}: ${F(k,k.days[s])}`),...f?["Vacation"]:[]].join(", "),L=o+i-1,p="",$=`grid-area:${Math.floor(L/7)+1}/${L%7+1}`;return a?c.length&&($+=`;--c:${C(a)}`,p=`<small>${Q(a,a.days[s]).replace(" ","<br>")}</small>`):p=`<span class="dots">${c.slice(0,6).map(k=>`<i class="${k.kind==="break"?"ring":""}" style="--c:${C(k)}"></i>`).join("")}</span>`,`<button class="cell${t===n?" today":""}${f?" away":""}${a&&c.length?" did":""}" data-act="day" data-id="${t}"${t>n?" disabled":""} aria-label="${g(u)}" style="${$}"><span class="d">${i}</span>${p}</button>`}function se(t){let e=K(r,t,M()),o=O(t),n=(a,s)=>`<div><b>${a}</b><span>${s}</span></div>`;return`<section class="hero stats" id="stats">\n        <div class="hero-label">${t.kind==="build"?"At least":"At most"} ${g(F(t,o.amount))} a ${o.per}</div>\n        <div class="three">${n(`<i class="fl${e.now?" lit":""}">${w.flame}</i>${e.now}`,`${Z(e.now,e.per).split(" ")[1]} now`)}${n(e.best,"best")}${n(`${e.good}<small> of ${e.of}</small>`,t.kind==="build"?"filled":"kept")}</div>\n      </section>`}var y={tab:"habits",month:null,only:null,edit:!1},ut=h("#view");function I(t){y.edit=t,document.body.classList.toggle("edit",t)}var G=t=>`<div class="title-row"><h1 class="large">${t}</h1><span class="title-acts"><button class="link bold" data-act="edit" id="editBtn">Done</button><button class="icon" data-act="settings" aria-label="Settings">${w.gear}</button></span></div>`,C=t=>`var(--c-${g(t.color)})`,mt=new Set,Bt=0;function x(){Bt=M(),mt.forEach(t=>t()),ut.innerHTML=y.tab==="history"?Yt():ae(),h("#tabbar").innerHTML=`<button data-act="tab" data-id="habits" class="${y.tab==="habits"?"on":""}">${w.habits}<span>Habits</span></button><button data-act="tab" data-id="history" class="${y.tab==="history"?"on":""}">${w.calendar}<span>History</span></button>`}function Ot(){setInterval(()=>{M()!==Bt&&!document.body.classList.contains("dragging")&&x(),document.querySelectorAll("[data-clock]").forEach(t=>{t.textContent=It(Number(t.dataset.clock))})},1e3)}function It(t){let e=Math.max(0,Math.floor((Date.now()-t)/1e3)),o=Math.floor(e/3600),n=Math.floor(e/60)%60,a=s=>String(s).padStart(2,"0");return(o?`${o}:${a(n)}`:String(n))+":"+a(e%60)}var tt=t=>`${t.name} · ${gt(t,ht(r,t,M()))}`;function ae(){if(!r.habits.length)return G("Habits")+`<div class="empty">${w.habits}<b>No habits yet</b><button class="pill" data-act="add" data-id="build">New Habit</button></div>`;let t=(e,o)=>{let n=et(e);return n.length?`<div class="form-title">${o}</div><div class="list">${n.map(ie).join("")}</div>`:""};return G("Habits")+t("build","Build")+t("break","Break")+\'<button class="add-btn" data-act="add" data-id="build">New Habit</button>\'}function ie(t){let e=ht(r,t,M()),o=K(r,t,M()),n=t.kind==="break"&&e.over?"var(--red)":C(t),a=e.filled?`<span class="ok">${w.tick}</span>`:"";return`\n      <div class="row habit${e.over?" over":""}" role="button" data-act="habit" data-id="${t.id}">\n        <button class="del" data-act="del" data-id="${t.id}" aria-label="Delete ${g(t.name)}"><span></span></button>\n        <div class="main">\n          <div class="name"><span class="dot" style="background:${C(t)}"></span>${g(t.name)}</div>\n          <div class="meter"><i style="width:${(e.frac*100).toFixed(1)}%;background:${n}"></i></div>\n          <div class="meta">${a}${t.timer?`<span class="running" data-clock="${t.timer}">${It(t.timer)}</span> · `:""}${g(gt(t,e))}${e.vacation?`<span class="palm" role="img" aria-label="Vacation">${w.palm}</span>`:""}</div>\n        </div>\n        <div class="streak${o.now?" lit":""}" aria-label="Streak: ${Z(o.now,o.per)}, best ${o.best}">\n          <div>${w.flame}<b>${o.now}</b></div><small>${o.best>o.now?`best ${o.best}`:Z(o.now,o.per).split(" ")[1]}</small></div>\n        <div class="grip">${w.grip}</div>\n      </div>`}var N=t=>r.habits.find(e=>e.id===t),et=t=>r.habits.filter(e=>e.kind===t),$t=[],pt=[];function yt(t,e,o){let n=N(t);n&&(o>0?n.days[E(e)]=o:delete n.days[E(e)])}function kt(t,e,o){o=Math.max(0,Math.round(o*100)/100);let n=t.days[E(e)]||0;o!==n&&(pt.push({id:t.id,day:e,was:n,now:o}),$t.length=0,yt(t.id,e,o),T(),x())}var R=(t,e,o)=>kt(t,e,(t.days[E(e)]||0)+o),Ut=t=>{pt.push(t)};function _(){let t=pt.pop();return t?($t.push(t),yt(t.id,t.day,t.was),T(),x(),!0):!1}function Ft(){let t=$t.pop();return t?(pt.push(t),yt(t.id,t.day,t.now),T(),x(),!0):!1}function Vt(t,e,o){let n=O(t),a=M();if(n.amount===e&&n.per===o)return;if(t.quotas.length>1&&D(n.from)===a)t.quotas.pop();else if(t.quotas.length===1&&D(n.from)===a){n.amount=e,n.per=o;return}let s=O(t);(s.amount!==e||s.per!==o)&&t.quotas.push({from:E(a),amount:e,per:o})}var wt=0,re=()=>{document.querySelectorAll(".layer:not(.closing)").length||(wt=scrollY,document.body.style.top=`-${wt}px`,document.body.classList.add("locked"))},le=()=>{document.querySelectorAll(".layer:not(.closing)").length||(document.body.classList.remove("locked"),document.body.style.top="",scrollTo(0,wt))};function Y(t,e=""){re(),document.querySelectorAll(".toast").forEach(v=>v.remove());let o=document.createElement("div");o.className="layer "+e,o.innerHTML=`<div class="backdrop"></div><div class="sheet">${e?"":\'<div class="grabber"></div>\'}${t}</div>`,document.body.appendChild(o);let n=h(".sheet",o);requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add("open")));let a=window.visualViewport,s=()=>{a&&(o.style.top=a.offsetTop+"px",o.style.height=a.height+"px",o.classList.toggle("kb",a.height<innerHeight*.8))};a&&(a.addEventListener("resize",s),a.addEventListener("scroll",s));let i=[],c=()=>{i.splice(0).forEach(v=>v()),document.activeElement instanceof HTMLElement&&document.activeElement.blur(),o.classList.remove("open"),o.classList.add("closing"),le(),a&&(a.removeEventListener("resize",s),a.removeEventListener("scroll",s)),setTimeout(()=>o.remove(),320)},f=null,u=null,L=()=>{if(f&&!f()){u&&u();return}c()};h(".backdrop",o).addEventListener("click",L),h(".backdrop",o).addEventListener("touchmove",v=>{v.cancelable&&v.preventDefault()},{passive:!1});let p=null;n.addEventListener("touchstart",v=>{e||v.touches.length>1||(p={x:v.touches[0].clientX,y:v.touches[0].clientY,on:!1,dy:0})},{passive:!0}),n.addEventListener("touchmove",v=>{if(!p)return;let q=v.touches[0],l=q.clientX-p.x,b=q.clientY-p.y;if(!p.on){if(Math.abs(l)<8&&Math.abs(b)<8)return;if(Math.abs(l)>Math.abs(b)||b<0||n.scrollTop>0){p=null;return}p.on=!0,p.y=q.clientY,n.style.transition="none",document.activeElement instanceof HTMLElement&&n.contains(document.activeElement)&&document.activeElement.blur()}p.dy=Math.max(0,q.clientY-p.y),n.style.transform=`translateY(${p.dy}px)`,v.cancelable&&v.preventDefault()},{passive:!1});let $=()=>{if(!p)return;let v=p;p=null,v.on&&(n.style.transition="",n.style.transform="",ot(Date.now()+300),v.dy>110&&L())};return n.addEventListener("touchend",$),n.addEventListener("touchcancel",$),o.dismiss=L,{sheet:n,close:c,live:v=>{mt.add(v),i.push(()=>mt.delete(v))},dismiss:L,guard:(v,q)=>{f=v,u=q}}}function A(t,e){document.querySelectorAll(".toast").forEach(a=>a.remove());let o=document.createElement("div");o.className="toast",o.innerHTML="<span></span>",h("span",o).textContent=t;let n=()=>{o.classList.remove("show"),setTimeout(()=>o.remove(),300)};if(e){let a=document.createElement("button");a.textContent="Undo",a.onclick=()=>{n(),e()},o.classList.add("with-undo"),o.appendChild(a)}document.body.appendChild(o),requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add("show"))),setTimeout(n,e?4500:1600)}function xt(t,e,o,n,a=!0){let{sheet:s,close:i}=Y(`\n      <div class="as-group"><div class="as-msg"><b>${g(t)}</b>${g(e)}</div>\n      <button class="as-btn${a?" danger":""}" id="yes">${g(o)}</button></div>\n      <button class="as-btn cancel" id="no">Cancel</button>`,"as");h("#no",s).onclick=i,h("#yes",s).onclick=()=>{i(),n()}}function nt(t,e,{set:o=!1,timer:n=!1}={}){let a=t.count==="time",s=t.count!=="custom",i=t.days[E(e)]||0,c=n?Math.round((Date.now()-t.timer)/6e4):0,f=o?i:n?c:t.last||0,u="",L=!0,p=["1","2","3","4","5","6","7","8","9",s?"":".","0","⌫"],{sheet:$,close:k}=Y(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${g(t.name)}</div>\n        <button class="link bold" id="ok">${o?"Save":"Add"}</button></div>\n      <div class="amount" id="amt"></div>\n      <div class="after">${ct(e)}</div>\n      ${n?\'<button class="act discard" id="discard">Discard Timer</button>\':a&&!o?`<button class="act" id="start">${w.play}<span>Start Timer</span></button>`:""}\n      <div class="keypad">${p.map(m=>m?`<button data-k="${m}" aria-label="${m==="⌫"?"Delete":m}">${m}</button>`:"<span></span>").join("")}</div>`),v=h("#ok",$),q=()=>{let m=h("#amt",$);m.textContent=a?rt(f):u.endsWith(".")?`${u} ${t.unit||""}`:F(t,f),m.classList.toggle("long",m.textContent.length>11),m.classList.toggle("zero",!f),v.disabled=!o&&!f};q();let l=m=>{if(L&&(u=m==="⌫"?a?ce(f):String(f):"",L=!1),m==="⌫")u=u.slice(0,-1);else if(m==="."){if(s||u.includes("."))return;u=(u||"0")+"."}else{if(a?u.length>=4:u.length>=7||/\\.\\d\\d$/.test(u))return;u=u==="0"?m:u+m}f=a?Number(u.slice(0,-2)||0)*60+Number(u.slice(-2)||0):Number(u||0),q()},b=()=>{if(!v.disabled){if(k(),o){kt(t,e,f);return}t.last=f,n&&delete t.timer,R(t,e,f),A(tt(t),_)}};$.addEventListener("click",m=>{let H=m.target.closest("[data-k]");H&&l(H.dataset.k)});let S=m=>{if(!$.isConnected||$.parentElement.classList.contains("closing")){document.removeEventListener("keydown",S);return}m.ctrlKey||m.metaKey||(/^\\d$/.test(m.key)||m.key==="."?l(m.key):m.key==="Backspace"?l("⌫"):m.key==="Enter"&&(m.preventDefault(),b()))};document.addEventListener("keydown",S),h("#cancel",$).onclick=k,v.onclick=b,a&&!o&&!n&&(h("#start",$).onclick=()=>{t.timer=Date.now(),T(),k(),x(),A(`${t.name} timer started`)}),n&&(h("#discard",$).onclick=()=>{delete t.timer,T(),k(),x(),A("Timer discarded")})}var ce=t=>t?String(Math.floor(t/60)*100+t%60):"",jt=t=>nt(t,Math.min(at(t.timer),M()),{timer:!0});function zt(t){let{sheet:e,close:o,live:n}=Y(`\n      <div class="sheet-head"><span></span><div class="sheet-title">${ct(t)}</div><button class="link bold" id="done">Done</button></div>\n      <div class="group" id="dayList"></div>`),a=()=>{let s=r.habits.filter(i=>!y.only||i.id===y.only);h("#dayList",e).innerHTML=s.map(i=>{let c=i.days[E(t)]||0,f=`<i class="dot" style="background:${C(i)}"></i>`;return i.count==="times"?`<div class="set-row" data-habit="${i.id}"><span class="nm">${f}${g(i.name)}</span>\n            <div class="stepper"><button data-by="-1" aria-label="One less"${c?"":" disabled"}>${w.minus}</button><b>${c}</b><button data-by="1" aria-label="One more">${w.plus}</button></div></div>`:`<button class="set-row" data-habit="${i.id}"><span class="nm">${f}${g(i.name)}</span><span class="val cut">${c?g(F(i,c)):"None"}</span>${w.disc}</button>`}).join("")};a(),n(a),h("#done",e).onclick=o,e.addEventListener("click",s=>{let i=s.target.closest("[data-habit]"),c=s.target.closest("[data-by]"),f=i&&N(i.dataset.habit);f&&(c?R(f,t,Number(c.dataset.by)):f.count!=="times"&&nt(f,t,{set:!0}))})}var de=[["build","Build"],["break","Break"]],ue=[["times","Times"],["time","Time"],["custom","Custom"]],me=[["add","Adds"],["ask","Asks"]],pe=[["day","Day"],["week","Week"],["month","Month"]];function Mt(t,e="build"){let o=!!t,n=o?O(t):null,a=new Set(r.habits.map(l=>l.color)),s={kind:o?t.kind:e,count:o?t.count:"times",per:n?n.per:"week",tap:!o||z(t)?"add":"ask",color:o?t.color:J.find(l=>!a.has(l))||J[r.habits.length%J.length]},i=o&&(Object.keys(t.days).length>0||!!t.timer),c=(l,b)=>`<div class="seg" data-seg="${l}">${b.map(([S,m])=>`<button data-v="${S}">${m}</button>`).join("")}</div>`,f=(l,b)=>{let S=o&&t.count==="time",m=S&&b!==null;return`<label id="${l}rownum"><span id="${l}name"></span><input id="${l}num" inputmode="decimal" placeholder="0" maxlength="7" autocomplete="off" enterkeyhint="done" value="${b===null||S?"":b}"></label>\n        <div class="hm" id="${l}rowhm"><span>Time</span><label><input id="${l}h" inputmode="numeric" placeholder="0" maxlength="3" autocomplete="off" aria-label="Hours" value="${m?Math.floor(b/60):""}">h</label><label><input id="${l}m" inputmode="numeric" placeholder="0" maxlength="2" autocomplete="off" aria-label="Minutes" value="${m?b%60:""}">m</label></div>`},{sheet:u,close:L}=Y(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${o?"Edit Habit":"New Habit"}</div>\n        <button class="link bold" id="save">${o?"Save":"Add"}</button></div>\n      ${o?"":c("kind",de)}\n      <div class="form">\n        <label><span>Name</span><input id="fname" placeholder="Required" maxlength="40" autocomplete="off" enterkeyhint="next" value="${o?g(t.name):""}"></label>\n      </div>\n      <div class="form-title" id="qtitle"></div>\n      ${i?"":c("count",ue)}\n      <div class="form">\n        <label id="rowunit"><span>Unit</span><input id="funit" placeholder="pages" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${o?g(t.unit||""):""}"></label>\n        ${f("q",n?n.amount:null)}\n      </div>\n      <div class="form-title">Every</div>\n      ${c("per",pe)}\n      <div class="form-title">A tap</div>\n      ${c("tap",me)}\n      <div class="form" id="taprows">${f("t",o?z(t)||null:1)}</div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${J.map(l=>`<button class="swatch" data-color="${l}" style="background:var(--c-${l})" aria-label="${l}"></button>`).join("")}</div>`),p=l=>h("#"+l,u),$=l=>{let b=H=>p(l+H).value;if(s.count!=="time"){let H=dt(b("num"));return s.count==="times"&&H%1?null:H}let S=dt(b("h")||"0"),m=dt(b("m")||"0");return S===null||m===null||!b("h")&&!b("m")?null:Math.round(S*60+m)},k=()=>{let l=$("q");return s.kind==="build"&&!l?null:l},v=()=>{u.querySelectorAll("[data-seg]").forEach(l=>l.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===s[l.dataset.seg]))),u.querySelectorAll("[data-color]").forEach(l=>l.classList.toggle("on",l.dataset.color===s.color)),p("qtitle").textContent=s.kind==="build"?"At least":"At most",p("rowunit").hidden=s.count!=="custom";for(let l of["q","t"])p(l+"rownum").hidden=s.count==="time",p(l+"rowhm").hidden=s.count!=="time",p(l+"name").textContent=s.count==="times"?"Times":"Amount";p("taprows").hidden=s.tap==="ask",p("save").disabled=!p("fname").value.trim()||k()===null||s.count==="custom"&&!p("funit").value.trim()||s.tap==="add"&&!$("t")};v(),u.addEventListener("input",v),u.addEventListener("click",l=>{let b=l.target.closest("[data-seg] button"),S=l.target.closest("[data-color]");if(b){let m=b.parentElement.dataset.seg;m==="count"&&s.count!==b.dataset.v&&(s.tap=b.dataset.v==="times"?"add":"ask"),s[m]=b.dataset.v}S&&(s.color=S.dataset.color),(b||S)&&v()}),u.addEventListener("keydown",l=>{if(l.key!=="Enter"||l.target.tagName!=="INPUT")return;l.preventDefault();let b=[...u.querySelectorAll("input")].filter(m=>m.offsetParent),S=b.indexOf(l.target);S<b.length-1?b[S+1].focus():l.target.blur()}),p("cancel").onclick=L;let q=()=>{let l=p("fname").value.trim(),b=k(),S={name:l,color:s.color,count:s.count},m=t;if(m)Object.assign(m,S),Vt(m,b,s.per);else{let H=E(M());m={id:lt(),kind:s.kind,...S,created:H,quotas:[{from:H,amount:b,per:s.per}],days:{}},r.habits.push(m),ft(),y.tab="habits"}s.count==="custom"?m.unit=p("funit").value.trim():delete m.unit,m.tap=s.tap==="add"?$("t"):0,T(),L(),x(),A(o?"Saved":`Added ${l}`)};p("save").onclick=()=>{if(p("save").disabled)return;let l=o&&s.per!==n.per?K(r,t,M()):null;l&&l.best>0?xt("Start a new streak?",`${t.name}\'s streak counts ${n.per}s. Changing to ${s.per}s starts it over.`,"Change",q):q()}}function Kt(t){xt(`Delete ${t.name}?`,"Its streak and history go too. This can\'t be undone.","Delete Habit",()=>{r.habits=r.habits.filter(e=>e!==t);for(let e of r.vacations)e.habits=e.habits.filter(o=>o!==t.id);r.vacations=r.vacations.filter(e=>e.habits.length),r.habits.length||I(!1),T(),x(),A(`${t.name} deleted`)})}var St=t=>P(D(t),{month:"short",day:"numeric"}),fe=t=>t.from===t.to?St(t.from):`${St(t.from)} – ${St(t.to)}`;function Rt(){let{sheet:t,close:e,live:o}=Y(`\n      <div class="sheet-head"><span></span><div class="sheet-title">Settings</div><button class="link bold" id="done">Done</button></div>\n      <div id="setbody"></div>`),n=()=>{let a=[...r.vacations].sort((s,i)=>i.from.localeCompare(s.from));h("#setbody",t).innerHTML=`\n      <div class="form-title">Vacations</div>\n      ${a.length?`<div class="group">${a.map(s=>`<button class="set-row" data-vac="${s.id}"><span>${fe(s)}</span><span class="val">${s.habits.length} habit${s.habits.length===1?"":"s"}</span>${w.disc}</button>`).join("")}</div>`:""}\n      ${r.habits.length?`<button class="add-btn${a.length?"":" first"}" id="addvac">Add Vacation</button>`:""}\n      <div class="form-title">Week starts on</div>\n      <div class="seg">${["Sunday","Monday"].map((s,i)=>`<button data-ws="${i}" class="${(r.settings.weekStart||0)===i?"on":""}">${s}</button>`).join("")}</div>\n      <div class="form-title">About</div>\n      <div class="group"><div class="set-row"><span>Version</span><span class="val" id="ver">${g(Tt)} (${g(Dt)})</span></div></div>`};n(),o(n),h("#done",t).onclick=e,t.addEventListener("click",a=>{let s=a.target.closest("[data-ws]"),i=a.target.closest("[data-vac]");s?(r.settings.weekStart=Number(s.dataset.ws),T(),x()):i?Pt(r.vacations.find(c=>c.id===i.dataset.vac)):a.target.closest("#addvac")&&Pt(null)})}function Pt(t){let e=E(M()),o=new Set(t?t.habits:r.habits.filter(u=>u.kind==="build").map(u=>u.id)),{sheet:n,close:a}=Y(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${t?"Vacation":"New Vacation"}</div>\n        <button class="link bold" id="save">${t?"Save":"Add"}</button></div>\n      <div class="form">\n        <label><span>First Day</span><input type="date" id="vfrom" value="${t?t.from:e}"></label>\n        <label><span>Last Day</span><input type="date" id="vto" value="${t?t.to:e}"></label>\n      </div>\n      <div class="form-title">Protects</div>\n      <div class="group">${r.habits.map(u=>`<button class="set-row check" data-h="${u.id}" role="checkbox"><span><i class="dot" style="background:${C(u)}"></i>${g(u.name)}</span>${w.tick}</button>`).join("")}</div>\n      ${t?\'<div class="form-btns"><button class="danger-btn" id="delete">Delete Vacation</button></div>\':""}`),s=h("#vfrom",n),i=h("#vto",n),c=h("#save",n),f=()=>{n.querySelectorAll("[data-h]").forEach(u=>{let L=o.has(u.dataset.h);u.classList.toggle("on",L),u.setAttribute("aria-checked",String(L))}),c.disabled=!s.value||!i.value||i.value<s.value||!o.size};f(),s.addEventListener("input",()=>{s.value&&i.value<s.value&&(i.value=s.value),f()}),i.addEventListener("input",f),n.addEventListener("click",u=>{let L=u.target.closest("[data-h]");L&&(o.delete(L.dataset.h)||o.add(L.dataset.h),f())}),h("#cancel",n).onclick=a,c.onclick=()=>{if(c.disabled)return;let u={from:s.value,to:i.value,habits:r.habits.map(L=>L.id).filter(L=>o.has(L))};t?Object.assign(t,u):r.vacations.push({id:lt(),...u}),T(),a(),x(),A(t?"Saved":"Vacation added")},t&&(h("#delete",n).onclick=()=>{r.vacations=r.vacations.filter(u=>u!==t),T(),a(),x(),A("Vacation deleted")})}var _t=0,ot=t=>{_t=t};function be(t){let e=scrollY;ut.style.minHeight=`${e+innerHeight}px`,t(),scrollTo(0,e)}var Et={tab:t=>{y.tab!==t&&(y.tab=t,y.month=null,I(!1),ut.style.minHeight="",x(),scrollTo(0,0))},habit:t=>{let e=N(t);e&&(y.edit?Mt(e):e.timer?jt(e):z(e)?(R(e,M(),z(e)),A(tt(e),_)):nt(e,M()))},edit:()=>I(!1),del:t=>Kt(N(t)),add:t=>Mt(null,t==="break"?"break":"build"),settings:()=>Rt(),month:t=>Ht(Number(t)),day:t=>{r.habits.length&&zt(Number(t))},pick:t=>be(()=>{y.only=y.only===t?null:t,x()})};function Wt(){if(!X)return;let t=X.logged,e=t&&N(t.id);e&&(Ut(t),A(tt(e),_)),X.ask&&Et.habit(X.ask)}function Xt(){document.addEventListener("click",t=>{if(Date.now()<_t){t.preventDefault(),t.stopPropagation();return}if(U(t).closest(".layer"))return;let e=U(t).closest("[data-act]");e?Et[e.dataset.act]&&Et[e.dataset.act](e.dataset.id,e):I(!1)},!0)}function Qt(){document.addEventListener("keydown",t=>{let e=[...document.querySelectorAll(".layer:not(.closing)")].pop();if(t.key==="Escape"&&e){e.dismiss();return}if(t.key==="Escape"){I(!1);return}if(U(t).closest("input, select, textarea"))return;let o=t.key.toLowerCase();if((t.ctrlKey||t.metaKey)&&(o==="z"||o==="y")){t.preventDefault();let n=o==="y"||t.shiftKey;(n?Ft():_())&&A(n?"Redone":"Undone")}else if(!e&&y.tab==="history"&&(o==="arrowleft"||o==="arrowright")){let n=h(`[data-act="month"][data-id="${o==="arrowleft"?-1:1}"]`);n&&!n.disabled&&n.click()}})}var d=null;function te(){document.addEventListener("touchstart",t=>{if(t.touches.length>1){Zt();return}let e=U(t).closest(".habit");if(!e||U(t).closest(".del"))return;let o=t.touches[0];d={row:e,sx:o.clientX,sy:o.clientY,cy:o.clientY,scroll0:scrollY,active:!1,timer:0},y.edit&&U(t).closest(".grip")?Jt():d.timer=setTimeout(()=>{I(!0),Jt()},420)},{passive:!0}),document.addEventListener("touchmove",t=>{if(!d)return;let e=t.touches[0];if(!d.active){Math.hypot(e.clientX-d.sx,e.clientY-d.sy)>10&&Zt();return}t.preventDefault(),d.cy=e.clientY,ee()},{passive:!1}),document.addEventListener("touchend",Gt),document.addEventListener("touchcancel",Gt)}function Zt(){d&&!d.active&&(clearTimeout(d.timer),d=null)}function Jt(){let t=[...d.row.parentElement.children];d.rows=t,d.index=d.target=t.indexOf(d.row),d.mids=t.map(e=>{let o=e.getBoundingClientRect();return o.top+scrollY+o.height/2}),d.pitch=t.length>1?d.mids[1]-d.mids[0]:d.row.offsetHeight,d.active=!0,document.body.classList.add("dragging"),d.row.classList.add("lifted"),d.row.style.transform="scale(1.03)",ot(1/0),oe()}function ee(){let t=d.cy+scrollY-(d.sy+d.scroll0);d.row.style.transform=`translateY(${t}px) scale(1.03)`;let e=d.mids[d.index]+t,o=d.pitch/2,n=0;d.mids.forEach((a,s)=>{(s<d.index?e>a+o:s>d.index&&e>a-o)&&n++}),d.target=n,d.rows.forEach((a,s)=>{if(s===d.index)return;let i=s>d.index&&s<=n?-d.pitch:s>=n&&s<d.index?d.pitch:0;a.style.transform=i?`translateY(${i}px)`:""})}function oe(){if(!d||!d.active)return;let t=90,e=innerHeight-140,o=d.cy<t?-Math.ceil((t-d.cy)/8):d.cy>e?Math.ceil((d.cy-e)/8):0;o&&(scrollBy(0,o),ee()),d.raf=requestAnimationFrame(oe)}function Gt(){if(d){if(clearTimeout(d.timer),d.active){let{row:t,index:e,target:o,pitch:n,rows:a}=d;cancelAnimationFrame(d.raf),t.style.transition="transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s",t.style.transform=`translateY(${(o-e)*n}px)`,t.classList.remove("lifted"),setTimeout(()=>{if(document.body.classList.remove("dragging"),o!==e){let s=a.map(c=>N(c.dataset.id)),[i]=s.splice(e,1);s.splice(o,0,i),r.habits=i.kind==="build"?[...s,...et("break")]:[...et("build"),...s],T()}x()},200),ot(Date.now()+450)}d=null}}Xt();Qt();te();x();Ot();Wt();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__painted=!0}));})();\n'}<\/script>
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
