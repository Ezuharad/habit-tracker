// icon-color: orange; icon-glyph: fire;
// Habit Tracker 0.9.0 · build 12 · eb439fb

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

var styles_default = ':root{--bg:#F2F2F7;--card:#FFF;--label:#000;--sec:rgba(60,60,67,.6);--ter:rgba(60,60,67,.3);\n--sep:rgba(60,60,67,.18);--fill:rgba(120,120,128,.16);--blue:#007AFF;--red:#FF3B30;--green:#34C759;\n--orange:#FF9500;--key:#FFF;--tab:rgba(249,249,249,.92);\n--c-blue:#007AFF;--c-green:#34C759;--c-orange:#FF9500;--c-purple:#AF52DE;--c-pink:#FF2D55;--c-teal:#30B0C7;\n--c-yellow:#FFCC00;--c-indigo:#5856D6;--c-brown:#A2845E;--c-mint:#00C7BE;--c-red:#FF3B30;--c-gray:#8E8E93}\n@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#1C1C1E;--label:#FFF;--sec:rgba(235,235,245,.6);\n--ter:rgba(235,235,245,.3);--sep:rgba(84,84,88,.6);--fill:rgba(120,120,128,.32);--blue:#0A84FF;--red:#FF453A;\n--green:#30D158;--orange:#FF9F0A;--key:#2C2C2E;--tab:rgba(22,22,22,.92);\n--c-blue:#0A84FF;--c-green:#30D158;--c-orange:#FF9F0A;--c-purple:#BF5AF2;--c-pink:#FF375F;--c-teal:#40CBE0;\n--c-yellow:#FFD60A;--c-indigo:#5E5CE6;--c-brown:#AC8E68;--c-mint:#63E6E2;--c-red:#FF453A;--c-gray:#98989D}}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--label);font:17px/1.3 -apple-system,system-ui,"Helvetica Neue",sans-serif;\n-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-text-size-adjust:100%}\ninput,textarea{-webkit-user-select:text;user-select:text}\nbutton{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;touch-action:manipulation;cursor:pointer}\n#view{padding:env(safe-area-inset-top) 16px calc(100px + env(safe-area-inset-bottom));min-height:100vh}\n.link{color:var(--blue);font-size:17px;padding:10px 0}\n.link:disabled{color:var(--ter)}\n.bold{font-weight:600}\n.icon{color:var(--blue);width:44px;height:44px;display:grid;place-items:center;margin-right:-10px}\n.icon svg{width:24px;height:24px}\n.large{font-size:34px;font-weight:700;letter-spacing:.3px;margin:0 0 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.title-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}\n.title-row .large{margin:0;min-width:0}\n.title-acts{display:flex;align-items:center;gap:6px;flex:none}\n.hero{background:var(--card);border-radius:14px;padding:16px}\n.hero-label{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;font-weight:600}\n.hero-amt{font-size:40px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.5px;margin:2px 0 0}\n.hero-sub{color:var(--sec);font-size:15px;margin:0 0 12px}\n.neg{color:var(--red)}\n.meter{height:6px;border-radius:3px;background:var(--fill);overflow:hidden}\n.meter i{display:block;height:100%;border-radius:3px;background:var(--green)}\n.meter.over{background:rgba(255,59,48,.28)}\n.list{margin-top:14px;display:flex;flex-direction:column;gap:10px}\n.row{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:14px;padding:12px 14px;min-height:72px;position:relative}\n.row .main{flex:1;min-width:0}\n.name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .meter{margin:7px 0 5px}\n.meta{font-size:13px;color:var(--sec);font-variant-numeric:tabular-nums}\n.amt{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}\n.amt small{display:block;font-size:12px;font-weight:400;color:var(--sec)}\n.amt.green{color:var(--green)}.amt.orange{color:var(--orange)}.amt.red{color:var(--red)}\n.empty{text-align:center;color:var(--sec);padding:36px 20px}\n.empty svg{width:56px;height:56px;color:var(--ter);margin-bottom:8px}\n.empty b{display:block;color:var(--label);font-size:20px;margin-bottom:4px}\n.pill{display:inline-block;margin-top:16px;background:var(--blue);color:#fff;border-radius:22px;padding:11px 22px;font-weight:600}\n.tabbar{position:fixed;left:0;right:0;bottom:0;display:flex;background:var(--tab);\n-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);\nborder-top:.5px solid var(--sep);padding:6px 0 max(env(safe-area-inset-bottom),12px);z-index:20}\n.tabbar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10px;font-weight:500;color:#8E8E93}\n.tabbar button.on{color:var(--blue)}\n.tabbar svg{width:28px;height:28px}\n.group{background:var(--card);border-radius:12px;overflow:hidden}\n.layer{position:fixed;left:0;right:0;top:0;height:100%;z-index:50;display:flex;flex-direction:column;justify-content:flex-end}\n.backdrop{position:absolute;inset:0;background:rgba(0,0,0,.4);opacity:0;transition:opacity .3s}\n.sheet{position:relative;background:var(--bg);border-radius:14px 14px 0 0;padding:6px 16px max(env(safe-area-inset-bottom),16px);\ntransform:translateY(100%);transition:transform .34s cubic-bezier(.2,.9,.25,1);overflow:auto;\nmax-height:calc(100% - env(safe-area-inset-top) - 56px)}\n.layer.kb .sheet{max-height:100%}\n.layer.open .backdrop{opacity:1}.layer.open .sheet{transform:none}\n.layer.closing{pointer-events:none}\n.sheet{overscroll-behavior:contain}\nbody.locked{position:fixed;left:0;right:0;overflow:hidden}\n.grabber{width:36px;height:5px;border-radius:3px;background:var(--ter);margin:0 auto 4px}\n.sheet-head{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:44px}\n.sheet-head .link:last-child{justify-self:end}.sheet-head .link:first-child{justify-self:start}\n.sheet-title{font-weight:600;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}\n.seg{display:flex;background:var(--fill);border-radius:9px;padding:2px;margin:6px 0 0}\n.seg button{flex:1;border-radius:7px;padding:6px;font-size:14px;font-weight:500}\n.seg button.on{background:var(--card);box-shadow:0 3px 8px rgba(0,0,0,.12)}\n.amount{text-align:center;font-size:48px;font-weight:600;font-variant-numeric:tabular-nums;margin:6px 0 0;letter-spacing:-1px}\n.amount.zero{color:var(--ter)}\n.after{text-align:center;color:var(--sec);font-size:15px;min-height:20px;margin-bottom:12px;font-variant-numeric:tabular-nums}\n.keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:4px}\n.keypad button{height:46px;border-radius:10px;background:var(--key);font-size:26px;box-shadow:0 1px 0 rgba(0,0,0,.12)}\n.keypad button:active{background:var(--fill)}\n.layer.kb .keypad{display:none}\n.form{background:var(--card);border-radius:12px;margin-top:8px}\n.form label{display:flex;align-items:center;padding:0 16px;min-height:48px;gap:12px}\n.form label+label{border-top:.5px solid var(--sep)}\n.form input{flex:1;min-width:0;background:none;border:0;outline:none;font:inherit;color:var(--label);text-align:right;padding:12px 0}\n.note{font-size:13px;color:var(--sec);margin:8px 16px 18px}\n.danger-btn{width:100%;background:var(--card);color:var(--red);border-radius:12px;height:50px;margin-bottom:6px}\n.layer.as .sheet{background:transparent;padding:0 8px max(env(safe-area-inset-bottom),8px)}\n.as-group{border-radius:14px;overflow:hidden;margin-bottom:8px;text-align:center;background:var(--card)}\n.as-msg{padding:14px 16px;font-size:13px;color:var(--sec);border-bottom:.5px solid var(--sep)}\n.as-msg b{display:block;font-weight:600;margin-bottom:3px}\n.as-btn{width:100%;height:56px;font-size:20px;color:var(--blue);background:var(--card)}\n.as-btn.danger{color:var(--red)}.as-btn.cancel{font-weight:600;border-radius:14px}\n.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:1px;flex:none}\n.swatches{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;padding:16px}\n.swatch{aspect-ratio:1;border-radius:50%;width:100%}\n.swatch.on{box-shadow:0 0 0 3px var(--card),0 0 0 5.5px var(--label)}\n.form-title{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;margin:18px 16px 6px}\n.toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;\nbackground:rgba(30,30,30,.92);color:#fff;padding:10px 18px;border-radius:20px;font-size:15px;font-weight:500;\ntransition:all .25s;z-index:60;white-space:nowrap;pointer-events:none}\n.toast.show{opacity:1;transform:translate(-50%,0)}\n.add-btn{width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:50px;margin-top:14px}\n.add-btn:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.set-row{display:flex;align-items:center;gap:10px;width:100%;padding:0 16px;min-height:48px;text-align:left;position:relative}\n.set-row+.set-row::before{content:"";position:absolute;left:16px;right:16px;top:0;height:.5px;background:var(--sep)}\n.set-row span{flex:1}.set-row .val{flex:none;color:var(--sec)}.set-row svg{color:var(--ter);flex:none}\n.set-row .val.accent{color:var(--blue)}\n.pick{display:flex;align-items:center;background:var(--card);border-radius:12px;height:48px;padding:0 16px;position:relative}\n.pick select{flex:1;min-width:0;height:100%;border:0;background:none;font:inherit;font-size:17px;color:var(--label);-webkit-appearance:none;appearance:none;outline:none}\n.pick .chevdown{color:var(--ter);transform:rotate(90deg);display:flex}\n\n/* Habits */\n[hidden]{display:none!important}\n.form-title:first-child{margin-top:4px}\n.title-row+.form-title{margin-top:0}\n.form-title+.list{margin-top:0}\n.row.habit{min-height:80px;cursor:pointer}\n.row.habit:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.row .meter i{transition:width .3s}\n.habit .meta{display:flex;align-items:center;white-space:pre;overflow:hidden}\n.habit.over .meta{color:var(--red)}\n.ok{color:var(--green);display:inline-flex;margin-right:5px}.ok svg{width:13px;height:13px}\n.palm{display:inline-flex;margin-left:6px;color:var(--c-teal)}.palm svg{width:16px;height:16px}\n.running{color:var(--blue);font-weight:600}\n.streak{flex:none;width:58px;text-align:center;color:var(--ter)}\n.streak div{display:flex;align-items:center;justify-content:center;gap:2px;font-size:20px;font-variant-numeric:tabular-nums}\n.streak svg{width:20px;height:20px}\n.streak small{display:block;font-size:11px;color:var(--sec);white-space:nowrap}\n.core{fill:var(--card);opacity:.55}\n.lit .core{fill:#FFD60A;opacity:1}\n.streak.lit svg,.fl.lit{color:var(--orange)}.streak.lit b{color:var(--label)}\n.toast.with-undo{display:flex;align-items:center;gap:14px;pointer-events:auto;width:max-content}\n.toast span{overflow:hidden;text-overflow:ellipsis}\n.toast button{color:#64B5FF;font-weight:600;flex:none;margin:-10px -18px -10px 0;padding:10px 18px 10px 4px}\n\n/* Jiggling, to rearrange, edit and delete */\n#editBtn{display:none}body.edit #editBtn{display:block}\n.del{display:none;position:absolute;left:-8px;top:-8px;width:26px;height:26px;border-radius:50%;background:#8E8E93;place-items:center;z-index:2;box-shadow:0 1px 4px rgba(0,0,0,.3)}\n.del::after{content:"";position:absolute;inset:-9px}\n.del span{width:11px;height:2.5px;background:#fff;border-radius:2px;display:block}\n.grip{display:none;color:var(--ter);width:22px;flex:none}\nbody.edit .del{display:grid}body.edit .grip{display:block}\nbody.edit .jig{animation:jiggle .25s ease-in-out infinite alternate}\nbody.dragging .jig{animation:none}\nbody.dragging .jig:not(.lifted){transition:transform .22s cubic-bezier(.2,.8,.2,1)}\n.lifted{z-index:5;box-shadow:0 16px 36px rgba(0,0,0,.28)}\n@keyframes jiggle{from{transform:rotate(-.45deg)}to{transform:rotate(.45deg)}}\n\n/* Amounts */\n.act{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:46px;font-weight:600;margin-bottom:10px}\n.act svg{width:16px;height:16px}\n.act.discard{color:var(--red)}\n.keypad{padding-bottom:2px}\n\n/* Forms */\n.form label span,.hm>span{flex:none}\n.form input::placeholder{color:var(--ter)}\n.form input[type=date]{-webkit-appearance:none;appearance:none;min-height:46px;text-align:right}\n.form input::-webkit-date-and-time-value{text-align:right}\n.form-title+.seg{margin-top:0}\n.seg+.form{margin-top:10px}\n.form label[hidden]+label,.form label[hidden]+label[hidden]+.hm{border-top:0}\n.hm{display:flex;align-items:center;min-height:48px;padding:0 16px;gap:10px}\n.hm>span{flex:1}\n.form .hm label{padding:0;min-height:0;gap:4px;border:0;color:var(--sec)}\n.form .hm input{width:52px;flex:none;background:var(--fill);border-radius:8px;padding:6px 10px}\n.form-btns{margin-top:22px}\n.add-btn.first{margin-top:0}\n.set-row .dot{display:inline-block}\n.check svg{visibility:hidden;color:var(--blue)!important}.check.on svg{visibility:visible}\n.stepper{display:flex;align-items:center;background:var(--fill);border-radius:9px;flex:none}\n.stepper button{width:44px;height:34px;display:grid;place-items:center}\n.set-row .stepper svg{width:17px;height:17px;color:var(--blue)}\n.set-row .stepper button:disabled svg{color:var(--ter)}\n.stepper b{min-width:26px;text-align:center;font-variant-numeric:tabular-nums;font-weight:600}\n\n/* History */\n.month{display:flex;align-items:center;justify-content:space-between;margin:-4px 0 8px}\n.month .icon{margin:0}.month .icon svg{width:20px;height:20px}\n.month .icon:disabled{color:var(--ter)}\n/* One size for every month: six weeks. */\n.cal{padding:10px 8px;min-height:354px}\n.cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr)) 16px;gap:3px}\n.wk{display:grid;place-items:center;color:var(--green)}\n.heads{font-size:11px;font-weight:600;color:var(--sec);text-align:center;margin-bottom:4px}\n.cell{z-index:0;height:50px;border-radius:9px;display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:5px;position:relative;font-size:15px;font-variant-numeric:tabular-nums}\n.cell .d{line-height:19px}\n.cell:disabled{color:var(--ter)}\n.cell.today{background:var(--label);color:var(--bg)}\n.cell.away::after{content:"";position:absolute;left:5px;right:5px;bottom:2px;height:2.5px;border-radius:2px;background:var(--c-teal);opacity:.7}\n.cell small{max-width:100%;padding:0 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;line-height:11px;font-weight:600}\n.cell.did::before{content:"";z-index:-1;position:absolute;inset:0;border-radius:9px;background:var(--c);opacity:var(--o,.28)}\n.dots{display:grid;grid-template-columns:repeat(3,7px);gap:2px;justify-content:center}\n.dots i{width:7px;height:7px;border-radius:50%;background:var(--c)}\n.dots i.ring{background:none;border:2px solid var(--c)}\n.chips{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}\n.hchip{display:flex;align-items:center;min-width:0;height:42px;border-radius:10px;padding:0 12px;background:var(--card);font-size:15px;border:1.5px solid transparent}\n.hchip span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hchip .dot{background:var(--c)}.hchip .dot.ring{background:none;border:2.5px solid var(--c)}\n.hchip.on{border-color:var(--blue)}.hchip.off{background:none;border-color:var(--sep);color:var(--sec)}\n.stats{margin-top:12px;padding:14px 16px}\n.three{display:grid;grid-template-columns:repeat(3,1fr);margin-top:8px}\n.three b{display:flex;align-items:center;gap:3px;font-size:24px;font-variant-numeric:tabular-nums}\n.three small{font-size:15px;font-weight:500;color:var(--sec);white-space:pre}\n.three span{font-size:13px;color:var(--sec)}\n.fl{display:inline-flex;color:var(--ter)}.fl svg{width:22px;height:22px}\n@media (prefers-color-scheme:dark){.seg button.on{background:#636366}}\n/* Long names and units: the name gives way first, then the amount. */\n.set-row .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.set-row .val.cut{max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.amount.long{font-size:26px;line-height:62px;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n\n/* Journal */\n.questions{margin-top:0}\n.question{background:var(--card);border-radius:14px;padding:13px 14px 14px;position:relative}\n.q{display:flex;gap:10px;font-weight:600;margin-bottom:10px;overflow-wrap:anywhere}.q span:first-child{flex:1;min-width:0}\nbody.edit .ans{pointer-events:none}\n.opts{display:flex;gap:6px}\n.opts button{flex:1 1 0;min-width:0;height:38px;border-radius:9px;background:var(--fill);font-size:15px;font-weight:500;font-variant-numeric:tabular-nums}\n.opts.range{gap:4px}\n.opts.choice{flex-wrap:wrap}.opts.choice button{flex:0 1 auto;padding:0 14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.opts button.on{background:var(--blue);color:#fff;font-weight:600}\n.question textarea,.ans.num{display:block;width:100%;background:var(--fill);border:0;border-radius:9px;outline:none;font:inherit;color:var(--label);padding:8px 12px;margin:0}\n.question textarea{resize:none;overflow:hidden;min-height:38px}\n.ans.num{display:flex;align-items:center;gap:8px;padding:0 12px}\n.ans.num input{flex:1;min-width:0;height:38px;background:none;border:0;outline:none;font:inherit;color:inherit;padding:0;border-radius:0}\n.ans.num span{color:var(--sec);flex:none}\n.question textarea:focus,.ans.num:focus-within{box-shadow:0 0 0 2px var(--blue)}\n.form input.wide,.form .opt input{text-align:left}\n.form select{margin-left:auto;min-width:64px;height:46px;border:0;background:none;font:inherit;color:var(--blue);text-align:right;text-align-last:right;-webkit-appearance:none;appearance:none;outline:none}\n.seg+.form{margin-top:10px}\n.rm{width:22px;height:22px;border-radius:50%;background:var(--red);display:grid;place-items:center;flex:none;position:relative}\n.rm::after{content:"";position:absolute;inset:-11px}\n.form .rm span{width:10px;height:2.5px;border-radius:2px;background:#fff;display:block}\n.opt:last-child .rm{visibility:hidden}\n.entry{padding:9px 16px}\n.entry>span{min-width:0}\n.entry small{display:block;font-size:13px;color:var(--sec);overflow-wrap:anywhere}\n.entry .said{display:block;white-space:pre-wrap;overflow-wrap:anywhere}\n.entry .none{color:var(--ter)}\n.sides{margin:0 0 14px}\n.stats .meter i{background:var(--c)}\n.tally{display:grid;grid-template-columns:96px 1fr 26px;align-items:center;gap:10px;margin-top:9px;font-size:15px}\n.tally span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.tally b{text-align:right;font-variant-numeric:tabular-nums}\n.pie{display:flex;align-items:center;gap:22px;margin-top:12px}\n.pie svg{width:116px;height:116px;flex:none}\n.pie path{stroke:var(--card);stroke-width:2;stroke-linejoin:round}\n.key{flex:1;min-width:0;display:grid;gap:7px;font-size:15px}\n.key div{display:flex;align-items:center}\n.key span:nth-child(2){flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.key b{font-variant-numeric:tabular-nums;margin-left:10px}\n.key .zero{color:var(--sec)}\n.box{margin:14px 16px 0;font-size:12px;color:var(--sec);font-variant-numeric:tabular-nums}\n.med{position:relative;width:max-content;transform:translateX(-50%);font-weight:600;color:var(--label);margin-bottom:3px}\n.med.start{transform:translateX(-14px)}.med.end{transform:translateX(calc(14px - 100%))}\n.track{position:relative;height:44px}\n.track>*{position:absolute}\n.track u{top:0;bottom:0;width:1px;margin-left:-.5px;background:var(--sep)}\n.track s{top:12px;height:20px;border:solid var(--c);border-width:0 2px}\n.track s::before{content:"";position:absolute;left:0;right:0;top:9px;height:2px;background:var(--c)}\n.track i{top:5px;height:34px;min-width:2px;border-radius:4px;border:2px solid var(--c);background:var(--card)}\n.track i::before{content:"";position:absolute;inset:0;background:var(--c);opacity:.28}\n.track b{top:5px;height:34px;width:3px;margin-left:-1.5px;background:var(--label)}\n.track em{top:18px;width:8px;height:8px;margin-left:-4px;border-radius:50%;border:2px solid var(--c);background:var(--card)}\n.axis{position:relative;height:18px;margin-top:3px}\n.axis span{position:absolute;transform:translateX(-50%);white-space:nowrap}\n';

var NAME = "Habit Tracker";
var FOLDER = "HabitTracker";
var VERSION = "0.9.0";
var BUILD = "12 · eb439fb";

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
${'(()=>{var ot=window.__boot,Je=ot.name,It=ot.ver,Ot=ot.build,at=ot.launch,p=ot.data;p.version=p.version||1;p.habits=p.habits||[];p.questions=p.questions||[];p.vacations=p.vacations||[];p.settings=p.settings||{};for(let t of p.habits)t.days=t.days||{};for(let t of p.questions)t.answers=t.answers||{};var Lt=()=>p.habits.sort((t,e)=>+(t.kind==="break")-+(e.kind==="break"));Lt();var U=null,ft="";window.__wait=function(){if(ft){let e=ft;ft="",completion(e);return}let t=completion;U=t,setTimeout(()=>{U===t&&(U=null,t(""))},2e3)};document.addEventListener("visibilitychange",()=>{if(!document.hidden&&U){let t=U;U=null,t("")}});function N(){let t=JSON.stringify({type:"save",data:p});if(U){let e=U;U=null,e(t)}else ft=t}function A(t){let[e,n,o]=t.split("-").map(Number);return Math.round(Date.UTC(e,n-1,o)/864e5)}var T=t=>new Date(t*864e5).toISOString().slice(0,10);function bt(t){let e=new Date(t);return Math.round(Date.UTC(e.getFullYear(),e.getMonth(),e.getDate())/864e5)}var wt=t=>((t+4)%7+7)%7;function _(t,e,n=0){if(e==="day")return[t,t];if(e==="week"){let i=t-(wt(t)-n+7)%7;return[i,i+6]}let o=new Date(t*864e5),s=o.getUTCFullYear(),a=o.getUTCMonth();return[Math.round(Date.UTC(s,a,1)/864e5),Math.round(Date.UTC(s,a+1,0)/864e5)]}var Bt=t=>Math.round(t*100)/100;function kt(t,e,n){let o=0;if(n-e>60)for(let s in t.days){let a=A(s);a>=e&&a<=n&&(o+=t.days[s])}else for(let s=e;s<=n;s++)o+=t.days[T(s)]||0;return Bt(o)}function Yt(t,e){let n=t.quotas[0];for(let o of t.quotas)A(o.from)<=e&&(n=o);return n}var z=t=>t.quotas[t.quotas.length-1],X=t=>t.tap??(t.count==="times"?1:0),ht=(t,e,n,o)=>t.vacations.some(s=>s.habits.includes(e.id)&&A(s.from)<=o&&A(s.to)>=n),Ft=(t,e,n)=>t.kind==="build"?e>=n:e<=n;function xt(t,e,n){let o=z(e),[s,a]=_(n,o.per,t.settings.weekStart||0),i=kt(e,s,a);return{total:i,amount:o.amount,per:o.per,start:s,end:a,vacation:ht(t,e,s,a),filled:e.kind==="build"&&i>=o.amount,over:e.kind==="break"&&i>o.amount,frac:o.amount>0?Math.min(1,i/o.amount):i>0?1:0}}function W(t,e,n){let o=z(e).per,s=t.settings.weekStart||0,a=e.quotas.length-1;for(;a>0&&e.quotas[a-1].per===o;)a--;let i=A(e.quotas[a].from);if(a===0)for(let c in e.days)i=Math.min(i,A(c));let r=0,d=0,l=0,$=0;for(let[c,w]=_(i,o,s);c<=n;[c,w]=_(w+1,o,s)){let u=w>=n;if(Ft(e,kt(e,c,w),Yt(e,w).amount)){if(u&&e.kind==="break")continue;r++,l++,$++,d=Math.max(d,r)}else{if(u&&e.kind==="build"||ht(t,e,c,w)||e.kind==="build"&&c<i)continue;r=0,$++}}return{now:r,best:d,good:l,of:$,per:o}}function Pt(t,e,n,o){let s=Yt(t,n),a=A(t.quotas[0].from);for(let i in t.days)a=Math.min(a,A(i));return s.per!=="week"||n<a||e>o||t.kind==="break"&&n>=o?!1:Ft(t,kt(t,e,n),s.amount)}function vt(t){let e=Math.floor(t/60),n=Math.round(t%60);return e?n?`${e}h ${n}m`:`${e}h`:`${n}m`}var Mt=t=>{let[e,n]=String(Bt(t)).split(".");return e.replace(/\\B(?=(\\d{3})+(?!\\d))/g,",")+(n?"."+n:"")},st=(t,e)=>t.count==="time"?vt(e):Mt(e),K=(t,e)=>t.count==="time"?vt(e):`${Mt(e)} ${t.count==="custom"?t.unit:e===1?"time":"times"}`;function St(t,e){let n=e.per==="day"?"today":`this ${e.per}`,o=t.count==="custom"?` ${t.unit}`:"";return e.amount===0?`${e.total?st(t,e.total)+o:"None"} ${n}`:`${st(t,e.total)} of ${st(t,e.amount)}${o} ${n}`}var C=t=>Array.isArray(t)?t:t==null?[]:[t],Z=(t,e)=>t.type==="yesno"?e?"Yes":"No":t.type==="choice"?t.options.filter(n=>C(e).includes(n.id)).map(n=>n.name).join(", "):t.type==="number"&&t.unit?`${e} ${t.unit}`:String(e);function Ut(t){let e=[...t].sort((r,d)=>r-d),n=r=>{let d=(e.length-1)*r,l=Math.floor(d);return e[l]+((e[l+1]??e[l])-e[l])*(d-l)},o=n(.25),s=n(.75),a=1.5*(s-o),i=e.filter(r=>r>=o-a&&r<=s+a);return{q1:o,median:n(.5),q3:s,from:i[0],to:i[i.length-1],out:e.filter(r=>r<i[0]||r>i[i.length-1])}}function zt(t,e){t===e&&(t=Math.max(0,t-1),e+=1);let n=(e-t)/4,o=10**Math.floor(Math.log10(n)),s=[1,2,5,10].map(r=>r*o).find(r=>r>=n*.999),a=Math.floor(t/s+1e-9),i=Math.ceil(e/s-1e-9);return Array.from({length:i-a+1},(r,d)=>Math.round((a+d)*s*1e6)/1e6)}function Vt(t,e,n){let o=Object.keys(t.answers).filter(r=>A(r)>=e&&A(r)<=n).map(r=>t.answers[r]),s=o.length,a={n:s};if(!s||t.type==="text")return a;if(t.type==="range"||t.type==="number"){let r=o.map(Number);return{n:s,avg:Math.round(r.reduce((d,l)=>d+l,0)/s*10)/10,low:Math.min(...r),high:Math.max(...r),nums:r}}let i=o.filter(r=>r===!0).length;return a.counts=t.type==="yesno"?[{key:"true",name:"Yes",days:i},{key:"false",name:"No",days:s-i}]:t.options.map(r=>({key:r.id,name:r.name,gone:r.gone,days:o.filter(d=>C(d).includes(r.id)).length})).filter(r=>r.days||!r.gone).map(({key:r,name:d,days:l})=>({key:r,name:d,days:l})),a}var it=(t,e)=>`${Mt(t)} ${e}${t===1?"":"s"}`,F=["green","blue","orange","purple","teal","pink","indigo","yellow","mint","red","brown","gray"];var Q=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),g=t=>String(t).replace(/[&<>"\']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"})[e]),H=t=>t.target,k=(t,e=document)=>e.querySelector(t),S=()=>bt(Date.now()),R=(t,e)=>new Date(t*864e5).toLocaleDateString("en-US",{...e,timeZone:"UTC"}),G=t=>{let e=S();return t===e?"Today":t===e-1?"Yesterday":R(t,{weekday:"short",month:"short",day:"numeric"})};function tt(t){return t=String(t||"").trim().replace(",","."),/^\\d*\\.?\\d+$|^\\d+\\.$/.test(t)?Math.round(parseFloat(t)*100)/100:null}var V=(t,e,n)=>`<svg viewBox="0 0 ${t} ${t}" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round">${n}</svg>`,x={grip:\'<svg viewBox="0 0 22 22" width="22" height="22"><path d="M4 7h14M4 11h14M4 15h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>\',habits:V(28,1.9,\'<path d="M4.5 8l2 2 3.6-4M4.5 19l2 2 3.6-4M14 8.5h9.5M14 19.5h9.5"/>\'),journal:V(28,1.9,\'<path d="M8 4h13a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 9.500h4M4 14h4M4 18.500h4M12.500 10h6.500M12.500 14.500h6.500"/>\'),lines:V(16,1.8,\'<path d="M3 4.500h10M3 8h10M3 11.500h6"/>\'),calendar:V(28,1.9,\'<rect x="4" y="5.5" width="20" height="18" rx="3"/><path d="M4 11h20M9.5 3.2v4M18.5 3.2v4M9.5 15.3h.01M14 15.3h.01M18.5 15.3h.01M9.5 19.3h.01M14 19.3h.01"/>\'),flame:\'<svg viewBox="0 0 24 24"><path d="M13.2 1.6C13.600 5 15.400 6.800 17 8.700c1.600 1.900 2.800 3.900 2.800 6.300 0 4.300-3.500 7.400-7.800 7.400S4.200 19.300 4.200 15c0-2.700 1.200-4.800 2.700-6.500.3 1.500 1 2.500 2.100 3C8.700 7.500 10 3.800 13.200 1.600z" fill="currentColor"/><path class="core" d="M12.300 12.200c.3 1.500 1.200 2.200 2 3.200.6.8 1 1.500 1 2.400 0 1.900-1.500 3.100-3.300 3.100s-3.300-1.200-3.300-3.100c0-2.300 2-3.400 3.600-5.600z"/></svg>\',palm:V(24,1.8,\'<path d="M12.500 9.500c-.3 4-1 7.500-2.500 11M12.500 9.500C10.500 6 7 5.500 4.500 8c3 0 5 .3 8 1.500zM12.500 9.500c-3.500-.5-6 1-6.500 4.500 2-2 4-3.500 6.500-4.500zM12.500 9.500c1-3.500 4-5 7-3.300-3 .5-5 1.500-7 3.300zM12.500 9.500c3.500-.5 6.500 1.300 6.500 5-1.700-2.500-3.800-4-6.500-5zM5 20.500h12"/>\'),play:\'<svg viewBox="0 0 24 24"><path d="M7 4.800v14.400c0 .8.9 1.300 1.600.9l11.400-7.200c.6-.4.6-1.400 0-1.800L8.600 3.900C7.900 3.500 7 4 7 4.800z" fill="currentColor"/></svg>\',plus:V(24,2.2,\'<path d="M12 5v14M5 12h14"/>\'),minus:V(24,2.2,\'<path d="M5 12h14"/>\'),back:V(24,2.4,\'<path d="M15 5l-7 7 7 7"/>\'),next:V(24,2.4,\'<path d="M9 5l7 7-7 7"/>\'),gear:\'<svg viewBox="0 0 24 24"><path d="M12 1.8L12.4 1.81L12.8 1.83L13.2 1.87L13.53 2.36L13.7 3.43L13.82 4.43L14.04 4.78L14.32 4.87L14.6 4.96L14.87 5.07L15.14 5.19L15.4 5.32L15.66 5.46L16.07 5.36L16.85 4.73L17.74 4.1L18.31 3.99L18.62 4.24L18.92 4.51L19.21 4.79L19.49 5.08L19.76 5.38L20.01 5.69L19.9 6.26L19.27 7.15L18.64 7.93L18.54 8.34L18.68 8.6L18.81 8.86L18.93 9.13L19.04 9.4L19.13 9.68L19.22 9.96L19.57 10.18L20.57 10.3L21.64 10.47L22.13 10.8L22.17 11.2L22.19 11.6L22.2 12L22.19 12.4L22.17 12.8L22.13 13.2L21.64 13.53L20.57 13.7L19.57 13.82L19.22 14.04L19.13 14.32L19.04 14.6L18.93 14.87L18.81 15.14L18.68 15.4L18.54 15.66L18.64 16.07L19.27 16.85L19.9 17.74L20.01 18.31L19.76 18.62L19.49 18.92L19.21 19.21L18.92 19.49L18.62 19.76L18.31 20.01L17.74 19.9L16.85 19.27L16.07 18.64L15.66 18.54L15.4 18.68L15.14 18.81L14.87 18.93L14.6 19.04L14.32 19.13L14.04 19.22L13.82 19.57L13.7 20.57L13.53 21.64L13.2 22.13L12.8 22.17L12.4 22.19L12 22.2L11.6 22.19L11.2 22.17L10.8 22.13L10.47 21.64L10.3 20.57L10.18 19.57L9.96 19.22L9.68 19.13L9.4 19.04L9.13 18.93L8.86 18.81L8.6 18.68L8.34 18.54L7.93 18.64L7.15 19.27L6.26 19.9L5.69 20.01L5.38 19.76L5.08 19.49L4.79 19.21L4.51 18.92L4.24 18.62L3.99 18.31L4.1 17.74L4.73 16.85L5.36 16.07L5.46 15.66L5.32 15.4L5.19 15.14L5.07 14.87L4.96 14.6L4.87 14.32L4.78 14.04L4.43 13.82L3.43 13.7L2.36 13.53L1.87 13.2L1.83 12.8L1.81 12.4L1.8 12L1.81 11.6L1.83 11.2L1.87 10.8L2.36 10.47L3.43 10.3L4.43 10.18L4.78 9.96L4.87 9.68L4.96 9.4L5.07 9.13L5.19 8.86L5.32 8.6L5.46 8.34L5.36 7.93L4.73 7.15L4.1 6.26L3.99 5.69L4.24 5.38L4.51 5.08L4.79 4.79L5.08 4.51L5.38 4.24L5.69 3.99L6.26 4.1L7.15 4.73L7.93 5.36L8.34 5.46L8.6 5.32L8.86 5.19L9.13 5.07L9.4 4.96L9.68 4.87L9.96 4.78L10.18 4.43L10.3 3.43L10.47 2.36L10.8 1.87L11.2 1.83L11.6 1.81Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>\',tick:\'<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>\',disc:\'<svg viewBox="0 0 8 14" width="8" height="14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>\'};function Kt(t){let[e,n]=_(y.month??S(),"month");y.month=t<0?e-1:n+1,M()}var we=[["habits","Habits"],["journal","Journal"]];function Qt(){let t=y.side==="journal",e=t?p.questions:p.habits,n=J("History")+`\n      <div class="seg sides">${we.map(([c,w])=>`<button data-act="side" data-id="${c}" class="${y.side===c?"on":""}">${w}</button>`).join("")}</div>`;if(!e.length)return n+`<div class="empty">${x.calendar}<b>No ${t?"questions":"habits"} yet</b></div>`;let o=S(),[s,a]=_(y.month??o,"month"),i=p.settings.weekStart||0,r=t?void 0:I(y.only),d=t?O(y.only):void 0;!r&&!d&&(y.only=null);let l=(wt(s)-i+7)%7,$="";for(let c=s;c<=a;c++)$+=Ae(c,s,l,o,r,d);if(r)for(let c=s-l,w=1;c<=a;c+=7,w++)Pt(r,c,c+6,o)&&($+=`<span class="wk" role="img" aria-label="Week met" style="grid-area:${w}/8">${x.tick}</span>`);return n+`\n      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Previous month">${x.back}</button>\n        <b>${R(s,{month:"long",year:"numeric"})}</b>\n        <button class="icon" data-act="month" data-id="1" aria-label="Next month"${a>=o?" disabled":""}>${x.next}</button></div>\n      <div class="group cal">\n        <div class="cal-grid heads">${[0,1,2,3,4,5,6].map(c=>`<span>${"SMTWTFS"[(c+i)%7]}</span>`).join("")}</div>\n        <div class="cal-grid" id="cal">${$}</div>\n      </div>\n      <div class="chips">${e.map(c=>Ee(c,"kind"in c&&c.kind==="break")).join("")}</div>\n      ${r?De(r):d?Te(d,s,a):""}`}var ke=5;function xe(t){let e=Ut(t),n=zt(Math.min(...t),Math.max(...t)),o=n[0],s=n[n.length-1]-o,a=c=>`${((c-o)/s*100).toFixed(2)}%`,i=(c,w)=>`left:${a(c)};width:${((w-c)/s*100).toFixed(2)}%`,r=c=>(Math.round(c*100)/100).toLocaleString("en-US"),d=`Median ${r(e.median)}, middle half ${r(e.q1)} to ${r(e.q3)}, whiskers ${r(e.from)} to ${r(e.to)}${e.out.length?`, outliers ${e.out.map(r).join(", ")}`:""}`,l=(e.median-o)/s,$=l<.15?"start":l>.85?"end":"";return`<div class="box" role="img" aria-label="${d}">\n          <div class="med ${$}" style="left:${a(e.median)}">Median ${r(e.median)}</div>\n          <div class="track">${n.map(c=>`<u style="left:${a(c)}"></u>`).join("")}<s style="${i(e.from,e.to)}"></s><i style="${i(e.q1,e.q3)}"></i><b style="left:${a(e.median)}"></b>${[...new Set(e.out)].map(c=>`<em style="left:${a(c)}"></em>`).join("")}</div>\n          <div class="axis">${n.map(c=>`<span style="left:${a(c)}">${c.toLocaleString("en-US")}</span>`).join("")}</div>\n        </div>`}var Me=["blue","orange","purple","green","indigo","pink","teal"],Tt=(t,e)=>t.type==="yesno"?e==="true"?j(t):t.color==="gray"?"var(--ter)":"var(--c-gray)":`var(--c-${Me[t.options.findIndex(n=>n.id===e)]||"gray"})`;function Se(t,e,n){let o=0,s=i=>`${(50+48*Math.sin(i*2*Math.PI)).toFixed(2)} ${(50-48*Math.cos(i*2*Math.PI)).toFixed(2)}`;return`<div class="pie"><svg viewBox="0 0 100 100" aria-hidden="true">${e.filter(i=>i.days).map(i=>{let r=o,d=i.days/n,l=`style="fill:${Tt(t,i.key)}"`;return o+=d,d===1?`<circle cx="50" cy="50" r="48" ${l}/>`:`<path d="M50 50L${s(r)}A48 48 0 ${d>.5?1:0} 1 ${s(o)}Z" ${l}/>`}).join("")}</svg><div class="key">${e.map(i=>`<div${i.days?"":\' class="zero"\'}><span class="dot" style="background:${Tt(t,i.key)}"></span><span>${g(i.name)}</span><b>${i.days}</b></div>`).join("")}</div></div>`}function Te(t,e,n){let o=Vt(t,e,n);if(o.avg===void 0&&!o.counts)return"";let s=(a,i)=>`<div><b>${a}</b><span>${i}</span></div>`;return`<section class="hero stats" id="stats" style="--c:${j(t)}">\n        <div class="hero-label">${R(e,{month:"long"})}${t.unit?` · ${g(t.unit)}`:""}</div>\n        ${o.counts&&!t.many?Se(t,o.counts,o.n):o.counts?o.counts.map(a=>`<div class="tally"><span>${g(a.name)}</span><div class="meter"><i style="width:${(a.days/o.n*100).toFixed(1)}%"></i></div><b>${a.days}</b></div>`).join(""):`<div class="three">${s(o.avg,"average")}${s(o.low,"lowest")}${s(o.high,"highest")}</div>${t.type==="number"&&o.n>=ke?xe(o.nums):""}`}\n      </section>`}var Ee=(t,e=!1)=>`<button class="hchip${y.only===t.id?" on":y.only?" off":""}" data-act="pick" data-id="${t.id}" aria-pressed="${y.only===t.id}">\n        <span class="dot${e?" ring":""}" style="--c:${j(t)}"></span><span>${g(t.name)}</span></button>`,Ne=(t,e)=>t.type==="text"?[x.lines,.28]:t.type==="range"?[String(e),.12+.5*Math.max(0,Math.min(1,(e-t.min)/(t.max-t.min)))]:t.many?[`${g(Z(t,C(e)[0]))}${C(e).length>1?`<br>+${C(e).length-1}`:""}`,.28]:[g(t.type==="number"?String(e):Z(t,e)),.28];function Ae(t,e,n,o,s,a){let i=T(t),r=t-e+1,d=y.side==="journal",l=d?[]:p.habits.filter(m=>m.days[i]&&(!s||m===s)),$=d?p.questions.filter(m=>m.answers[i]!==void 0&&(!a||m===a)):[],c=a?a.answers[i]:void 0,w=!d&&t<=o&&(s?ht(p,s,t,t):p.vacations.some(m=>A(m.from)<=t&&A(m.to)>=t)),u=[R(t,{month:"long",day:"numeric"}),...l.map(m=>`${m.name}: ${K(m,m.days[i])}`),...$.map(m=>`${m.name}: ${Z(m,m.answers[i])}`),...w?["Vacation"]:[]].join(", "),h=n+r-1,L="",f=`grid-area:${Math.floor(h/7)+1}/${h%7+1}`;if(a){if(c!==void 0){let[m,E]=Ne(a,c);f+=`;--c:${a.type==="yesno"||a.type==="choice"&&!a.many?Tt(a,String(c)):j(a)};--o:${E.toFixed(2)}`,L=`<small>${m}</small>`}}else s?l.length&&(f+=`;--c:${j(s)}`,L=`<small>${st(s,s.days[i]).replace(" ","<br>")}</small>`):L=`<span class="dots">${$.slice(0,6).map(m=>`<i style="--c:${j(m)}"></i>`).join("")}${l.slice(0,6).map(m=>`<i class="${m.kind==="break"?"ring":""}" style="--c:${j(m)}"></i>`).join("")}</span>`;return`<button class="cell${t===o?" today":""}${w?" away":""}${c!==void 0||s&&l.length?" did":""}" data-act="day" data-id="${t}"${t>o?" disabled":""} aria-label="${g(u)}" style="${f}"><span class="d">${r}</span>${L}</button>`}function De(t){let e=W(p,t,S()),n=z(t),o=(s,a)=>`<div><b>${s}</b><span>${a}</span></div>`;return`<section class="hero stats" id="stats">\n        <div class="hero-label">${t.kind==="build"?"At least":"At most"} ${g(K(t,n.amount))} a ${n.per}</div>\n        <div class="three">${o(`<i class="fl${e.now?" lit":""}">${x.flame}</i>${e.now}`,`${it(e.now,e.per).split(" ")[1]} now`)}${o(e.best,"best")}${o(`${e.good}<small> of ${e.of}</small>`,t.kind==="build"?"filled":"kept")}</div>\n      </section>`}function Rt(t){let e=(y.day??S())+t;y.day=e>=S()?null:e,M()}function Jt(){if(!p.questions.length)return J("Journal")+`<div class="empty">${x.journal}<b>No questions yet</b><button class="pill" data-act="ask">New Question</button></div>`;let t=y.day??S();return J("Journal")+`\n      <div class="month"><button class="icon" data-act="step" data-id="-1" aria-label="Previous day">${x.back}</button>\n        <b>${G(t)}</b>\n        <button class="icon" data-act="step" data-id="1" aria-label="Next day"${t>=S()?" disabled":""}>${x.next}</button></div>\n      <div class="list questions">${p.questions.map(e=>je(e,t)).join("")}</div>\n      <button class="add-btn" data-act="ask">New Question</button>`}function je(t,e){return`\n      <div class="question jig" role="group" aria-label="${g(t.name)}" data-act="question" data-id="${t.id}">\n        <button class="del" data-act="delq" data-id="${t.id}" aria-label="Delete ${g(t.name)}"><span></span></button>\n        <div class="q"><span>${g(t.name)}</span><span class="grip">${x.grip}</span></div>\n        ${Ce(t,e)}\n      </div>`}function Ce(t,e){let n=t.answers[T(e)],o=`data-q="${t.id}" data-day="${e}" aria-label="${g(t.name)}"`;if(t.type==="text")return`<textarea class="ans" rows="1" ${o}>${g(n??"")}</textarea>`;if(t.type==="number")return`<label class="ans num"><input inputmode="decimal" maxlength="9" autocomplete="off" enterkeyhint="done" ${o} value="${n??""}">${t.unit?`<span>${g(t.unit)}</span>`:""}</label>`;let s=C(n).map(String);return`<div class="ans opts ${t.type}">${He(t,n).map(([a,i])=>`<button data-act="answer" data-id="${t.id}:${e}:${a}" class="${s.includes(a)?"on":""}" aria-pressed="${s.includes(a)}">${g(i)}</button>`).join("")}</div>`}function He(t,e){if(t.type==="yesno")return[["true","Yes"],["false","No"]];if(t.type==="choice")return t.options.filter(o=>!o.gone||C(e).includes(o.id)).map(o=>[o.id,o.name]);let n=[];for(let o=t.min;o<=t.max;o++)n.push([String(o),String(o)]);return n}function _t(t){let[e,n,o]=t.split(":"),s=O(e);if(!s)return;if(s.many){let i=C(s.answers[T(Number(n))]),r=s.options.map(d=>d.id).filter(d=>i.includes(d)!==(d===o));Et(s,Number(n),r.length?r:null);return}let a=s.type==="yesno"?o==="true":s.type==="range"?Number(o):o;Et(s,Number(n),s.answers[T(Number(n))]===a?null:a)}function Nt(){for(let t of P.querySelectorAll("textarea"))t.style.height="auto",t.style.height=`${t.scrollHeight}px`}function Xt(){let t=null,e=0,n=s=>{let a=H(s),i=a.dataset&&O(a.dataset.q);return i?{el:a,q:i,day:Number(a.dataset.day)}:null},o=(s,a)=>s.answers[T(a)]??null;P.addEventListener("focusin",s=>{let a=n(s);a&&(t=o(a.q,a.day))}),P.addEventListener("input",s=>{let a=n(s);if(!a)return;let i=a.el.value.trim(),r=a.q.type==="number"?tt(i):i;r===null&&i||(Wt(a.q,a.day,r===""?null:r),a.q.type==="text"&&Nt(),clearTimeout(e),e=window.setTimeout(N,400))}),P.addEventListener("change",s=>{let a=n(s);a&&(clearTimeout(e),a.q.type==="number"&&(a.el.value=o(a.q,a.day)??""),At(a.q,a.day,t),t=o(a.q,a.day),N())}),P.addEventListener("keydown",s=>{s.key==="Enter"&&H(s).tagName==="INPUT"&&H(s).blur()})}var y={tab:"habits",side:"habits",month:null,day:null,only:null,edit:!1},P=k("#view");function B(t){y.edit=t,document.body.classList.toggle("edit",t)}var J=t=>`<div class="title-row"><h1 class="large">${t}</h1><span class="title-acts"><button class="link bold" data-act="edit" id="editBtn">Done</button><button class="icon" data-act="settings" aria-label="Settings">${x.gear}</button></span></div>`,j=t=>`var(--c-${g(t.color)})`,yt=new Set,Zt=0;function M(){Zt=S(),yt.forEach(t=>t()),P.innerHTML=y.tab==="history"?Qt():y.tab==="journal"?Jt():qe(),y.tab==="journal"&&Nt(),k("#tabbar").innerHTML=`<button data-act="tab" data-id="habits" class="${y.tab==="habits"?"on":""}">${x.habits}<span>Habits</span></button><button data-act="tab" data-id="history" class="${y.tab==="history"?"on":""}">${x.calendar}<span>History</span></button><button data-act="tab" data-id="journal" class="${y.tab==="journal"?"on":""}">${x.journal}<span>Journal</span></button>`}function Gt(){setInterval(()=>{S()!==Zt&&!document.body.classList.contains("dragging")&&M(),document.querySelectorAll("[data-clock]").forEach(t=>{t.textContent=te(Number(t.dataset.clock))})},1e3)}function te(t){let e=Math.max(0,Math.floor((Date.now()-t)/1e3)),n=Math.floor(e/3600),o=Math.floor(e/60)%60,s=a=>String(a).padStart(2,"0");return(n?`${n}:${s(o)}`:String(o))+":"+s(e%60)}var rt=t=>`${t.name} · ${St(t,xt(p,t,S()))}`;function qe(){if(!p.habits.length)return J("Habits")+`<div class="empty">${x.habits}<b>No habits yet</b><button class="pill" data-act="add" data-id="build">New Habit</button></div>`;let t=(e,n)=>{let o=lt(e);return o.length?`<div class="form-title">${n}</div><div class="list">${o.map(Ie).join("")}</div>`:""};return J("Habits")+t("build","Build")+t("break","Break")+\'<button class="add-btn" data-act="add" data-id="build">New Habit</button>\'}function Ie(t){let e=xt(p,t,S()),n=W(p,t,S()),o=t.kind==="break"&&e.over?"var(--red)":j(t),s=e.filled?`<span class="ok">${x.tick}</span>`:"";return`\n      <div class="row habit jig${e.over?" over":""}" role="button" data-act="habit" data-id="${t.id}">\n        <button class="del" data-act="del" data-id="${t.id}" aria-label="Delete ${g(t.name)}"><span></span></button>\n        <div class="main">\n          <div class="name"><span class="dot" style="background:${j(t)}"></span>${g(t.name)}</div>\n          <div class="meter"><i style="width:${(e.frac*100).toFixed(1)}%;background:${o}"></i></div>\n          <div class="meta">${s}${t.timer?`<span class="running" data-clock="${t.timer}">${te(t.timer)}</span> · `:""}${g(St(t,e))}${e.vacation?`<span class="palm" role="img" aria-label="Vacation">${x.palm}</span>`:""}</div>\n        </div>\n        <div class="streak${n.now?" lit":""}" aria-label="Streak: ${it(n.now,n.per)}, best ${n.best}">\n          <div>${x.flame}<b>${n.now}</b></div><small>${n.best>n.now?`best ${n.best}`:it(n.now,n.per).split(" ")[1]}</small></div>\n        <div class="grip">${x.grip}</div>\n      </div>`}var I=t=>p.habits.find(e=>e.id===t),O=t=>p.questions.find(e=>e.id===t),lt=t=>p.habits.filter(e=>e.kind===t),$t=[],dt=[];function ct(t,e,n){let o=O(t);if(o&&o.many&&typeof n=="string"&&(n=[n]),o){n===null||n===""?delete o.answers[T(e)]:o.answers[T(e)]=n;return}let s=I(t);s&&(n>0?s.days[T(e)]=n:delete s.days[T(e)])}function Dt(t,e,n){n=Math.max(0,Math.round(n*100)/100);let o=t.days[T(e)]||0;n!==o&&(dt.push({id:t.id,day:e,was:o,now:n}),$t.length=0,ct(t.id,e,n),N(),M())}var et=(t,e,n)=>Dt(t,e,(t.days[T(e)]||0)+n);function Et(t,e,n){let o=t.answers[T(e)]??null;ct(t.id,e,n),At(t,e,o),N(),M()}var Wt=(t,e,n)=>ct(t.id,e,n);function At(t,e,n){let o=t.answers[T(e)]??null;o!==n&&(dt.push({id:t.id,day:e,was:n,now:o}),$t.length=0)}var ee=t=>{dt.push(t)};function nt(){let t=dt.pop();return t?($t.push(t),ct(t.id,t.day,t.was),N(),M(),!0):!1}function ne(){let t=$t.pop();return t?(dt.push(t),ct(t.id,t.day,t.now),N(),M(),!0):!1}function oe(t,e,n){let o=z(t),s=S();if(o.amount===e&&o.per===n)return;if(t.quotas.length>1&&A(o.from)===s)t.quotas.pop();else if(t.quotas.length===1&&A(o.from)===s){o.amount=e,o.per=n;return}let a=z(t);(a.amount!==e||a.per!==n)&&t.quotas.push({from:T(s),amount:e,per:n})}var jt=0,Oe=()=>{document.querySelectorAll(".layer:not(.closing)").length||(jt=scrollY,document.body.style.top=`-${jt}px`,document.body.classList.add("locked"))},Be=()=>{document.querySelectorAll(".layer:not(.closing)").length||(document.body.classList.remove("locked"),document.body.style.top="",scrollTo(0,jt))};function q(t,e=""){Oe(),document.querySelectorAll(".toast").forEach(h=>h.remove());let n=document.createElement("div");n.className="layer "+e,n.innerHTML=`<div class="backdrop"></div><div class="sheet">${e?"":\'<div class="grabber"></div>\'}${t}</div>`,document.body.appendChild(n);let o=k(".sheet",n);requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.add("open")));let s=window.visualViewport,a=()=>{s&&(n.style.top=s.offsetTop+"px",n.style.height=s.height+"px",n.classList.toggle("kb",s.height<innerHeight*.8))};s&&(s.addEventListener("resize",a),s.addEventListener("scroll",a));let i=[],r=()=>{i.splice(0).forEach(h=>h()),document.activeElement instanceof HTMLElement&&document.activeElement.blur(),n.classList.remove("open"),n.classList.add("closing"),Be(),s&&(s.removeEventListener("resize",a),s.removeEventListener("scroll",a)),setTimeout(()=>n.remove(),320)},d=null,l=null,$=()=>{if(d&&!d()){l&&l();return}r()};k(".backdrop",n).addEventListener("click",$),k(".backdrop",n).addEventListener("touchmove",h=>{h.cancelable&&h.preventDefault()},{passive:!1});let c=null;o.addEventListener("touchstart",h=>{e||h.touches.length>1||(c={x:h.touches[0].clientX,y:h.touches[0].clientY,on:!1,dy:0})},{passive:!0}),o.addEventListener("touchmove",h=>{if(!c)return;let L=h.touches[0],f=L.clientX-c.x,m=L.clientY-c.y;if(!c.on){if(Math.abs(f)<8&&Math.abs(m)<8)return;if(Math.abs(f)>Math.abs(m)||m<0||o.scrollTop>0){c=null;return}c.on=!0,c.y=L.clientY,o.style.transition="none",document.activeElement instanceof HTMLElement&&o.contains(document.activeElement)&&document.activeElement.blur()}c.dy=Math.max(0,L.clientY-c.y),o.style.transform=`translateY(${c.dy}px)`,h.cancelable&&h.preventDefault()},{passive:!1});let w=()=>{if(!c)return;let h=c;c=null,h.on&&(o.style.transition="",o.style.transform="",mt(Date.now()+300),h.dy>110&&$())};return o.addEventListener("touchend",w),o.addEventListener("touchcancel",w),n.dismiss=$,{sheet:o,close:r,live:h=>{yt.add(h),i.push(()=>yt.delete(h))},dismiss:$,guard:(h,L)=>{d=h,l=L}}}function D(t,e){document.querySelectorAll(".toast").forEach(s=>s.remove());let n=document.createElement("div");n.className="toast",n.innerHTML="<span></span>",k("span",n).textContent=t;let o=()=>{n.classList.remove("show"),setTimeout(()=>n.remove(),300)};if(e){let s=document.createElement("button");s.textContent="Undo",s.onclick=()=>{o(),e()},n.classList.add("with-undo"),n.appendChild(s)}document.body.appendChild(n),requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.add("show"))),setTimeout(o,e?4500:1600)}function ut(t,e,n,o,s=!0){let{sheet:a,close:i}=q(`\n      <div class="as-group"><div class="as-msg"><b>${g(t)}</b>${g(e)}</div>\n      <button class="as-btn${s?" danger":""}" id="yes">${g(n)}</button></div>\n      <button class="as-btn cancel" id="no">Cancel</button>`,"as");k("#no",a).onclick=i,k("#yes",a).onclick=()=>{i(),o()}}function pt(t,e,{set:n=!1,timer:o=!1}={}){let s=t.count==="time",a=t.count!=="custom",i=t.days[T(e)]||0,r=o?Math.round((Date.now()-t.timer)/6e4):0,d=n?i:o?r:t.last||0,l="",$=!0,c=["1","2","3","4","5","6","7","8","9",a?"":".","0","⌫"],{sheet:w,close:u}=q(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${g(t.name)}</div>\n        <button class="link bold" id="ok">${n?"Save":"Add"}</button></div>\n      <div class="amount" id="amt"></div>\n      <div class="after">${G(e)}</div>\n      ${o?\'<button class="act discard" id="discard">Discard Timer</button>\':s&&!n?`<button class="act" id="start">${x.play}<span>Start Timer</span></button>`:""}\n      <div class="keypad">${c.map(v=>v?`<button data-k="${v}" aria-label="${v==="⌫"?"Delete":v}">${v}</button>`:"<span></span>").join("")}</div>`),h=k("#ok",w),L=()=>{let v=k("#amt",w);v.textContent=s?vt(d):l.endsWith(".")?`${l} ${t.unit||""}`:K(t,d),v.classList.toggle("long",v.textContent.length>11),v.classList.toggle("zero",!d),h.disabled=!n&&!d};L();let f=v=>{if($&&(l=v==="⌫"?s?Ye(d):String(d):"",$=!1),v==="⌫")l=l.slice(0,-1);else if(v==="."){if(a||l.includes("."))return;l=(l||"0")+"."}else{if(s?l.length>=4:l.length>=7||/\\.\\d\\d$/.test(l))return;l=l==="0"?v:l+v}d=s?Number(l.slice(0,-2)||0)*60+Number(l.slice(-2)||0):Number(l||0),L()},m=()=>{if(!h.disabled){if(u(),n){Dt(t,e,d);return}t.last=d,o&&delete t.timer,et(t,e,d),D(rt(t),nt)}};w.addEventListener("click",v=>{let Y=v.target.closest("[data-k]");Y&&f(Y.dataset.k)});let E=v=>{if(!w.isConnected||w.parentElement.classList.contains("closing")){document.removeEventListener("keydown",E);return}v.ctrlKey||v.metaKey||(/^\\d$/.test(v.key)||v.key==="."?f(v.key):v.key==="Backspace"?f("⌫"):v.key==="Enter"&&(v.preventDefault(),m()))};document.addEventListener("keydown",E),k("#cancel",w).onclick=u,h.onclick=m,s&&!n&&!o&&(k("#start",w).onclick=()=>{t.timer=Date.now(),N(),u(),M(),D(`${t.name} timer started`)}),o&&(k("#discard",w).onclick=()=>{delete t.timer,N(),u(),M(),D("Timer discarded")})}var Ye=t=>t?String(Math.floor(t/60)*100+t%60):"",ae=t=>pt(t,Math.min(bt(t.timer),S()),{timer:!0});function se(t){let e=y.side==="journal",{sheet:n,close:o,live:s}=q(`\n      <div class="sheet-head"><span></span><div class="sheet-title">${G(t)}</div><button class="link bold" id="done">Done</button></div>\n      <div class="group" id="dayList"></div>\n      <div class="group" id="dayJournal"></div>`),a=()=>{let i=p.habits.filter(d=>!e&&(!y.only||d.id===y.only)),r=p.questions.filter(d=>e&&(!y.only||d.id===y.only));k("#dayList",n).hidden=!i.length,k("#dayJournal",n).innerHTML=r.map(d=>{let l=d.answers[T(t)];return`<button class="set-row entry" data-question="${d.id}"><span><small>${g(d.name)}</small><span class="said${l===void 0?" none":""}">${l===void 0?"None":g(Z(d,l))}</span></span>${x.disc}</button>`}).join(""),k("#dayList",n).innerHTML=i.map(d=>{let l=d.days[T(t)]||0,$=`<i class="dot" style="background:${j(d)}"></i>`;return d.count==="times"?`<div class="set-row" data-habit="${d.id}"><span class="nm">${$}${g(d.name)}</span>\n            <div class="stepper"><button data-by="-1" aria-label="One less"${l?"":" disabled"}>${x.minus}</button><b>${l}</b><button data-by="1" aria-label="One more">${x.plus}</button></div></div>`:`<button class="set-row" data-habit="${d.id}"><span class="nm">${$}${g(d.name)}</span><span class="val cut">${l?g(K(d,l)):"None"}</span>${x.disc}</button>`}).join("")};a(),s(a),k("#done",n).onclick=o,n.addEventListener("click",i=>{let r=i.target.closest("[data-question]");if(r){o(),ie(t,r.dataset.question);return}let d=i.target.closest("[data-habit]"),l=i.target.closest("[data-by]"),$=d&&I(d.dataset.habit);$&&(l?et($,t,Number(l.dataset.by)):$.count!=="times"&&pt($,t,{set:!0}))})}var Fe=[["build","Build"],["break","Break"]],Pe=[["times","Times"],["time","Time"],["custom","Custom"]],Ue=[["add","Adds"],["ask","Asks"]],ze=[["day","Day"],["week","Week"],["month","Month"]];function Ct(t,e="build"){let n=!!t,o=n?z(t):null,s=new Set(p.habits.map(f=>f.color)),a={kind:n?t.kind:e,count:n?t.count:"times",per:o?o.per:"week",tap:!n||X(t)?"add":"ask",color:n?t.color:F.find(f=>!s.has(f))||F[p.habits.length%F.length]},i=n&&(Object.keys(t.days).length>0||!!t.timer),r=(f,m)=>`<div class="seg" data-seg="${f}">${m.map(([E,v])=>`<button data-v="${E}">${v}</button>`).join("")}</div>`,d=(f,m)=>{let E=n&&t.count==="time",v=E&&m!==null;return`<label id="${f}rownum"><span id="${f}name"></span><input id="${f}num" inputmode="decimal" placeholder="0" maxlength="7" autocomplete="off" enterkeyhint="done" value="${m===null||E?"":m}"></label>\n        <div class="hm" id="${f}rowhm"><span>Time</span><label><input id="${f}h" inputmode="numeric" placeholder="0" maxlength="3" autocomplete="off" aria-label="Hours" value="${v?Math.floor(m/60):""}">h</label><label><input id="${f}m" inputmode="numeric" placeholder="0" maxlength="2" autocomplete="off" aria-label="Minutes" value="${v?m%60:""}">m</label></div>`},{sheet:l,close:$}=q(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${n?"Edit Habit":"New Habit"}</div>\n        <button class="link bold" id="save">${n?"Save":"Add"}</button></div>\n      ${n?"":r("kind",Fe)}\n      <div class="form">\n        <label><span>Name</span><input id="fname" placeholder="Required" maxlength="40" autocomplete="off" enterkeyhint="next" value="${n?g(t.name):""}"></label>\n      </div>\n      <div class="form-title" id="qtitle"></div>\n      ${i?"":r("count",Pe)}\n      <div class="form">\n        <label id="rowunit"><span>Unit</span><input id="funit" placeholder="pages" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${n?g(t.unit||""):""}"></label>\n        ${d("q",o?o.amount:null)}\n      </div>\n      <div class="form-title">Every</div>\n      ${r("per",ze)}\n      <div class="form-title">A tap</div>\n      ${r("tap",Ue)}\n      <div class="form" id="taprows">${d("t",n?X(t)||null:1)}</div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${F.map(f=>`<button class="swatch" data-color="${f}" style="background:var(--c-${f})" aria-label="${f}"></button>`).join("")}</div>`),c=f=>k("#"+f,l),w=f=>{let m=Y=>c(f+Y).value;if(a.count!=="time"){let Y=tt(m("num"));return a.count==="times"&&Y%1?null:Y}let E=tt(m("h")||"0"),v=tt(m("m")||"0");return E===null||v===null||!m("h")&&!m("m")?null:Math.round(E*60+v)},u=()=>{let f=w("q");return a.kind==="build"&&!f?null:f},h=()=>{l.querySelectorAll("[data-seg]").forEach(f=>f.querySelectorAll("button").forEach(m=>m.classList.toggle("on",m.dataset.v===a[f.dataset.seg]))),l.querySelectorAll("[data-color]").forEach(f=>f.classList.toggle("on",f.dataset.color===a.color)),c("qtitle").textContent=a.kind==="build"?"At least":"At most",c("rowunit").hidden=a.count!=="custom";for(let f of["q","t"])c(f+"rownum").hidden=a.count==="time",c(f+"rowhm").hidden=a.count!=="time",c(f+"name").textContent=a.count==="times"?"Times":"Amount";c("taprows").hidden=a.tap==="ask",c("save").disabled=!c("fname").value.trim()||u()===null||a.count==="custom"&&!c("funit").value.trim()||a.tap==="add"&&!w("t")};h(),l.addEventListener("input",h),l.addEventListener("click",f=>{let m=f.target.closest("[data-seg] button"),E=f.target.closest("[data-color]");if(m){let v=m.parentElement.dataset.seg;v==="count"&&a.count!==m.dataset.v&&(a.tap=m.dataset.v==="times"?"add":"ask"),a[v]=m.dataset.v}E&&(a.color=E.dataset.color),(m||E)&&h()}),l.addEventListener("keydown",f=>{if(f.key!=="Enter"||f.target.tagName!=="INPUT")return;f.preventDefault();let m=[...l.querySelectorAll("input")].filter(v=>v.offsetParent),E=m.indexOf(f.target);E<m.length-1?m[E+1].focus():f.target.blur()}),c("cancel").onclick=$;let L=()=>{let f=c("fname").value.trim(),m=u(),E={name:f,color:a.color,count:a.count},v=t;if(v)Object.assign(v,E),oe(v,m,a.per);else{let Y=T(S());v={id:Q(),kind:a.kind,...E,created:Y,quotas:[{from:Y,amount:m,per:a.per}],days:{}},p.habits.push(v),Lt(),y.tab="habits"}a.count==="custom"?v.unit=c("funit").value.trim():delete v.unit,v.tap=a.tap==="add"?w("t"):0,N(),$(),M(),D(n?"Saved":`Added ${f}`)};c("save").onclick=()=>{if(c("save").disabled)return;let f=n&&a.per!==o.per?W(p,t,S()):null;f&&f.best>0?ut("Start a new streak?",`${t.name}\'s streak counts ${o.per}s. Changing to ${a.per}s starts it over.`,"Change",L):L()}}function re(t){ut(`Delete ${t.name}?`,"Its streak and history go too. This can\'t be undone.","Delete Habit",()=>{p.habits=p.habits.filter(e=>e!==t);for(let e of p.vacations)e.habits=e.habits.filter(n=>n!==t.id);p.vacations=p.vacations.filter(e=>e.habits.length),p.habits.length||B(!1),N(),M(),D(`${t.name} deleted`)})}var Ve=[["range","Range"],["choice","Choice"],["number","Number"],["yesno","Yes/No"],["text","Text"]],Ke=[["one","Pick One"],["many","Pick Several"]],Qe=12;function Ht(t){let e=!!t,n=new Set(p.questions.map(u=>u.color)),o={type:e?t.type:"range",pick:e&&t.many?"many":"one",color:e?t.color:F.find(u=>!n.has(u))||F[p.questions.length%F.length]},s=e&&Object.keys(t.answers).length>0,a=(u,h,L,f,m)=>`<label><span>${h}</span><select id="${u}">${Array.from({length:f-L+1},(E,v)=>L+v).map(E=>`<option${E===m?" selected":""}>${E}</option>`).join("")}</select></label>`,i=(u=null)=>`<label class="opt"><button class="rm" aria-label="Remove option"><span></span></button><input data-opt="${u?u.id:""}" placeholder="Option" maxlength="24" autocomplete="off" enterkeyhint="next" value="${u?g(u.name):""}"></label>`,{sheet:r,close:d}=q(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${e?"Edit Question":"New Question"}</div>\n        <button class="link bold" id="save">${e?"Save":"Add"}</button></div>\n      <div class="form"><label><input id="qtext" class="wide" aria-label="Question" placeholder="Question" maxlength="80" autocomplete="off" enterkeyhint="next" value="${e?g(t.name):""}"></label></div>\n      ${s?"":`<div class="form-title">Answer</div><div class="seg" id="types" data-seg="type">${Ve.map(([u,h])=>`<button data-v="${u}">${h}</button>`).join("")}</div>`}\n      <div class="form" data-for="range">${a("min","From",0,1,e?t.min:1)}${a("max","To",2,10,e&&t.max?t.max:5)}</div>\n      ${s&&t.many?"":`<div class="seg" data-for="choice" data-seg="pick">${Ke.map(([u,h])=>`<button data-v="${u}">${h}</button>`).join("")}</div>`}\n      <div class="form" data-for="choice" id="options">${(e&&t.options||[]).filter(u=>!u.gone).map(i).join("")}</div>\n      <div class="form" data-for="number"><label><span>Unit</span><input id="unit" placeholder="Optional" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="done" value="${e?g(t.unit||""):""}"></label></div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${F.map(u=>`<button class="swatch" data-color="${u}" style="background:var(--c-${u})" aria-label="${u}"></button>`).join("")}</div>`),l=u=>k("#"+u,r),$=()=>[...r.querySelectorAll("[data-opt]")],c=()=>$().map(u=>({id:u.dataset.opt,name:u.value.trim()})).filter(u=>u.name),w=()=>{let u=$();(!u.length||u[u.length-1].value.trim())&&u.length<Qe&&l("options").insertAdjacentHTML("beforeend",i()),r.querySelectorAll("[data-for]").forEach(L=>{L.hidden=L.dataset.for!==o.type}),r.querySelectorAll("[data-seg] button").forEach(L=>L.classList.toggle("on",L.dataset.v===o[L.parentElement.dataset.seg])),r.querySelectorAll("[data-color]").forEach(L=>L.classList.toggle("on",L.dataset.color===o.color));let h=c().map(L=>L.name.toLowerCase());l("save").disabled=!l("qtext").value.trim()||o.type==="choice"&&(h.length<2||new Set(h).size<h.length)};w(),r.addEventListener("input",w),r.addEventListener("click",u=>{let h=u.target.closest("[data-seg] button"),L=u.target.closest("[data-color]"),f=u.target.closest(".rm");h&&(o[h.parentElement.dataset.seg]=h.dataset.v),L&&(o.color=L.dataset.color),f&&(u.preventDefault(),f.closest(".opt").remove()),(h||L||f)&&w()}),r.addEventListener("keydown",u=>{if(u.key!=="Enter"||u.target.tagName!=="INPUT")return;u.preventDefault();let h=[...r.querySelectorAll("input")].filter(f=>f.offsetParent),L=h.indexOf(u.target);L<h.length-1?h[L+1].focus():u.target.blur()}),l("cancel").onclick=d,l("save").onclick=()=>{if(l("save").disabled)return;let u=t||{id:Q(),name:"",type:"text",color:"",created:T(S()),answers:{}},h=u.options||[];if(u.name=l("qtext").value.trim(),u.type=o.type,u.color=o.color,delete u.min,delete u.max,delete u.options,delete u.unit,delete u.many,u.type==="range"&&(u.min=Number(l("min").value),u.max=Number(l("max").value)),u.type==="number"&&l("unit").value.trim()&&(u.unit=l("unit").value.trim()),u.type==="choice"){let L=c().map(m=>({id:m.id||Q(),name:m.name})),f=new Set(Object.values(u.answers).flatMap(C));if(o.pick==="many"){u.many=!0;for(let m in u.answers)u.answers[m]=C(u.answers[m])}u.options=[...L,...h.filter(m=>f.has(m.id)&&!L.some(E=>E.id===m.id)).map(m=>({...m,gone:!0}))]}e||(p.questions.push(u),y.tab="journal"),N(),d(),M(),D(e?"Saved":"Question added")}}function le(t){ut("Delete this question?",`“${t.name}” and all its answers go. This can\'t be undone.`,"Delete Question",()=>{p.questions=p.questions.filter(e=>e!==t),p.questions.length||B(!1),N(),M(),D("Question deleted")})}var qt=t=>R(A(t),{month:"short",day:"numeric"}),Re=t=>t.from===t.to?qt(t.from):`${qt(t.from)} – ${qt(t.to)}`;function ce(){let{sheet:t,close:e,live:n}=q(`\n      <div class="sheet-head"><span></span><div class="sheet-title">Settings</div><button class="link bold" id="done">Done</button></div>\n      <div id="setbody"></div>`),o=()=>{let s=[...p.vacations].sort((a,i)=>i.from.localeCompare(a.from));k("#setbody",t).innerHTML=`\n      <div class="form-title">Vacations</div>\n      ${s.length?`<div class="group">${s.map(a=>`<button class="set-row" data-vac="${a.id}"><span>${Re(a)}</span><span class="val">${a.habits.length} habit${a.habits.length===1?"":"s"}</span>${x.disc}</button>`).join("")}</div>`:""}\n      ${p.habits.length?`<button class="add-btn${s.length?"":" first"}" id="addvac">Add Vacation</button>`:""}\n      <div class="form-title">Week starts on</div>\n      <div class="seg">${["Sunday","Monday"].map((a,i)=>`<button data-ws="${i}" class="${(p.settings.weekStart||0)===i?"on":""}">${a}</button>`).join("")}</div>\n      <div class="form-title">About</div>\n      <div class="group"><div class="set-row"><span>Version</span><span class="val" id="ver">${g(It)} (${g(Ot)})</span></div></div>`};o(),n(o),k("#done",t).onclick=e,t.addEventListener("click",s=>{let a=s.target.closest("[data-ws]"),i=s.target.closest("[data-vac]");a?(p.settings.weekStart=Number(a.dataset.ws),N(),M()):i?de(p.vacations.find(r=>r.id===i.dataset.vac)):s.target.closest("#addvac")&&de(null)})}function de(t){let e=T(S()),n=new Set(t?t.habits:p.habits.filter(l=>l.kind==="build").map(l=>l.id)),{sheet:o,close:s}=q(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${t?"Vacation":"New Vacation"}</div>\n        <button class="link bold" id="save">${t?"Save":"Add"}</button></div>\n      <div class="form">\n        <label><span>First Day</span><input type="date" id="vfrom" value="${t?t.from:e}"></label>\n        <label><span>Last Day</span><input type="date" id="vto" value="${t?t.to:e}"></label>\n      </div>\n      <div class="form-title">Protects</div>\n      <div class="group">${p.habits.map(l=>`<button class="set-row check" data-h="${l.id}" role="checkbox"><span><i class="dot" style="background:${j(l)}"></i>${g(l.name)}</span>${x.tick}</button>`).join("")}</div>\n      ${t?\'<div class="form-btns"><button class="danger-btn" id="delete">Delete Vacation</button></div>\':""}`),a=k("#vfrom",o),i=k("#vto",o),r=k("#save",o),d=()=>{o.querySelectorAll("[data-h]").forEach(l=>{let $=n.has(l.dataset.h);l.classList.toggle("on",$),l.setAttribute("aria-checked",String($))}),r.disabled=!a.value||!i.value||i.value<a.value||!n.size};d(),a.addEventListener("input",()=>{a.value&&i.value<a.value&&(i.value=a.value),d()}),i.addEventListener("input",d),o.addEventListener("click",l=>{let $=l.target.closest("[data-h]");$&&(n.delete($.dataset.h)||n.add($.dataset.h),d())}),k("#cancel",o).onclick=s,r.onclick=()=>{if(r.disabled)return;let l={from:a.value,to:i.value,habits:p.habits.map($=>$.id).filter($=>n.has($))};t?Object.assign(t,l):p.vacations.push({id:Q(),...l}),N(),s(),M(),D(t?"Saved":"Vacation added")},t&&(k("#delete",o).onclick=()=>{p.vacations=p.vacations.filter(l=>l!==t),N(),s(),M(),D("Vacation deleted")})}var me=0,mt=t=>{me=t};function ue(t){let e=scrollY;P.style.minHeight=`${e+innerHeight}px`,t(),scrollTo(0,e)}function ie(t,e){gt.tab("journal"),y.day=t>=S()?null:t,M();let n=k(`.question[data-id="${e}"]`);n&&n.scrollIntoView({block:"center"})}var gt={tab:t=>{y.tab===t&&!(t==="journal"&&y.day!==null)||(y.tab=t,y.month=y.day=null,B(!1),P.style.minHeight="",M(),scrollTo(0,0))},habit:t=>{let e=I(t);e&&(y.edit?Ct(e):e.timer?ae(e):X(e)?(et(e,S(),X(e)),D(rt(e),nt)):pt(e,S()))},edit:()=>B(!1),del:t=>re(I(t)),add:t=>Ct(null,t==="break"?"break":"build"),settings:()=>ce(),month:t=>Kt(Number(t)),day:t=>se(Number(t)),ask:()=>Ht(null),question:t=>{y.edit&&Ht(O(t))},delq:t=>le(O(t)),answer:t=>_t(t),step:t=>Rt(Number(t)),side:t=>ue(()=>{y.side=t,y.only=null,M()}),pick:t=>ue(()=>{y.only=y.only===t?null:t,M()})};function pe(){if(!at)return;let t=at.logged,e=t&&I(t.id);e&&(ee(t),D(rt(e),nt)),at.ask&&gt.habit(at.ask)}function fe(){document.addEventListener("click",t=>{if(Date.now()<me){t.preventDefault(),t.stopPropagation();return}if(H(t).closest(".layer"))return;let e=H(t).closest("[data-act]");e?gt[e.dataset.act]&&gt[e.dataset.act](e.dataset.id,e):B(!1)},!0)}function be(){document.addEventListener("keydown",t=>{let e=[...document.querySelectorAll(".layer:not(.closing)")].pop();if(t.key==="Escape"&&e){e.dismiss();return}if(t.key==="Escape"){B(!1);return}if(H(t).closest("input, select, textarea"))return;let n=t.key.toLowerCase();if((t.ctrlKey||t.metaKey)&&(n==="z"||n==="y")){t.preventDefault();let o=n==="y"||t.shiftKey;(o?ne():nt())&&D(o?"Redone":"Undone")}else if(!e&&(n==="arrowleft"||n==="arrowright")){let o=k(`.month [data-id="${n==="arrowleft"?-1:1}"]`);o&&!o.disabled&&o.click()}})}var b=null;function $e(){document.addEventListener("touchstart",t=>{if(t.touches.length>1){he();return}let e=H(t).closest(".jig");if(!e||H(t).closest(".del, input, textarea"))return;let n=t.touches[0];b={row:e,sx:n.clientX,sy:n.clientY,cy:n.clientY,scroll0:scrollY,active:!1,timer:0},y.edit&&H(t).closest(".grip")?ve():b.timer=setTimeout(()=>{B(!0),ve()},420)},{passive:!0}),document.addEventListener("touchmove",t=>{if(!b)return;let e=t.touches[0];if(!b.active){Math.hypot(e.clientX-b.sx,e.clientY-b.sy)>10&&he();return}t.preventDefault(),b.cy=e.clientY,ge()},{passive:!1}),document.addEventListener("touchend",ye),document.addEventListener("touchcancel",ye)}function he(){b&&!b.active&&(clearTimeout(b.timer),b=null)}function ve(){let t=[...b.row.parentElement.children];b.rows=t,b.index=b.target=t.indexOf(b.row),b.tops=t.map(e=>e.getBoundingClientRect().top+scrollY),b.heights=t.map(e=>e.offsetHeight),b.pitch=b.row.offsetHeight+(t.length>1?b.tops[1]-b.tops[0]-b.heights[0]:0),b.active=!0,document.body.classList.add("dragging"),b.row.classList.add("lifted"),b.row.style.transform="scale(1.03)",mt(1/0),Le()}function ge(){let t=b.cy+scrollY-(b.sy+b.scroll0);b.row.style.transform=`translateY(${t}px) scale(1.03)`;let e=b.tops[b.index]+t,n=e+b.heights[b.index],o=0;b.tops.forEach((s,a)=>{let i=s+b.heights[a]/2;(a<b.index?e>i:a>b.index&&n>i)&&o++}),b.target=o,b.rows.forEach((s,a)=>{if(a===b.index)return;let i=a>b.index&&a<=o?-b.pitch:a>=o&&a<b.index?b.pitch:0;s.style.transform=i?`translateY(${i}px)`:""})}function Le(){if(!b||!b.active)return;let t=90,e=innerHeight-140,n=b.cy<t?-Math.ceil((t-b.cy)/8):b.cy>e?Math.ceil((b.cy-e)/8):0;n&&(scrollBy(0,n),ge()),b.raf=requestAnimationFrame(Le)}function ye(){if(b){if(clearTimeout(b.timer),b.active){let{row:t,index:e,target:n,rows:o,tops:s,heights:a}=b,i=r=>n>e?s[r]+a[r]:s[r];cancelAnimationFrame(b.raf),t.style.transition="transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s",t.style.transform=`translateY(${i(n)-i(e)}px)`,t.classList.remove("lifted"),setTimeout(()=>{if(document.body.classList.remove("dragging"),n!==e){let r=o.map(l=>I(l.dataset.id)||O(l.dataset.id)),[d]=r.splice(e,1);r.splice(n,0,d),"kind"in d?p.habits=d.kind==="build"?[...r,...lt("break")]:[...lt("build"),...r]:p.questions=r,N()}M()},200),mt(Date.now()+450)}b=null}}fe();be();$e();Xt();M();Gt();pe();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__painted=!0}));})();\n'}<\/script>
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
