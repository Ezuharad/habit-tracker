// icon-color: orange; icon-glyph: fire;
// Habit Tracker 0.3.0 · build 4 · 62fe1e9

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

var styles_default = ':root{--bg:#F2F2F7;--card:#FFF;--label:#000;--sec:rgba(60,60,67,.6);--ter:rgba(60,60,67,.3);\n--sep:rgba(60,60,67,.18);--fill:rgba(120,120,128,.16);--blue:#007AFF;--red:#FF3B30;--green:#34C759;\n--orange:#FF9500;--key:#FFF;--tab:rgba(249,249,249,.92);\n--c-blue:#007AFF;--c-green:#34C759;--c-orange:#FF9500;--c-purple:#AF52DE;--c-pink:#FF2D55;--c-teal:#30B0C7;\n--c-yellow:#FFCC00;--c-indigo:#5856D6;--c-brown:#A2845E;--c-mint:#00C7BE;--c-red:#FF3B30;--c-gray:#8E8E93}\n@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#1C1C1E;--label:#FFF;--sec:rgba(235,235,245,.6);\n--ter:rgba(235,235,245,.3);--sep:rgba(84,84,88,.6);--fill:rgba(120,120,128,.32);--blue:#0A84FF;--red:#FF453A;\n--green:#30D158;--orange:#FF9F0A;--key:#2C2C2E;--tab:rgba(22,22,22,.92);\n--c-blue:#0A84FF;--c-green:#30D158;--c-orange:#FF9F0A;--c-purple:#BF5AF2;--c-pink:#FF375F;--c-teal:#40CBE0;\n--c-yellow:#FFD60A;--c-indigo:#5E5CE6;--c-brown:#AC8E68;--c-mint:#63E6E2;--c-red:#FF453A;--c-gray:#98989D}}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--label);font:17px/1.3 -apple-system,system-ui,"Helvetica Neue",sans-serif;\n-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-text-size-adjust:100%}\ninput{-webkit-user-select:text;user-select:text}\nbutton{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;touch-action:manipulation;cursor:pointer}\n#view{padding:env(safe-area-inset-top) 16px calc(100px + env(safe-area-inset-bottom));min-height:100vh}\n.link{color:var(--blue);font-size:17px;padding:10px 0}\n.link:disabled{color:var(--ter)}\n.bold{font-weight:600}\n.icon{color:var(--blue);width:44px;height:44px;display:grid;place-items:center;margin-right:-10px}\n.icon svg{width:24px;height:24px}\n.large{font-size:34px;font-weight:700;letter-spacing:.3px;margin:0 0 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.title-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}\n.title-row .large{margin:0;min-width:0}\n.title-acts{display:flex;align-items:center;gap:6px;flex:none}\n.hero{background:var(--card);border-radius:14px;padding:16px}\n.hero-label{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;font-weight:600}\n.hero-amt{font-size:40px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.5px;margin:2px 0 0}\n.hero-sub{color:var(--sec);font-size:15px;margin:0 0 12px}\n.neg{color:var(--red)}\n.meter{height:6px;border-radius:3px;background:var(--fill);overflow:hidden}\n.meter i{display:block;height:100%;border-radius:3px;background:var(--green)}\n.meter.over{background:rgba(255,59,48,.28)}\n.list{margin-top:14px;display:flex;flex-direction:column;gap:10px}\n.row{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:14px;padding:12px 14px;min-height:72px;position:relative}\n.row .main{flex:1;min-width:0}\n.name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .meter{margin:7px 0 5px}\n.meta{font-size:13px;color:var(--sec);font-variant-numeric:tabular-nums}\n.amt{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}\n.amt small{display:block;font-size:12px;font-weight:400;color:var(--sec)}\n.amt.green{color:var(--green)}.amt.orange{color:var(--orange)}.amt.red{color:var(--red)}\n.empty{text-align:center;color:var(--sec);padding:36px 20px}\n.empty svg{width:56px;height:56px;color:var(--ter);margin-bottom:8px}\n.empty b{display:block;color:var(--label);font-size:20px;margin-bottom:4px}\n.pill{display:inline-block;margin-top:16px;background:var(--blue);color:#fff;border-radius:22px;padding:11px 22px;font-weight:600}\n.tabbar{position:fixed;left:0;right:0;bottom:0;display:flex;background:var(--tab);\n-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);\nborder-top:.5px solid var(--sep);padding:6px 0 max(env(safe-area-inset-bottom),12px);z-index:20}\n.tabbar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10px;font-weight:500;color:#8E8E93}\n.tabbar button.on{color:var(--blue)}\n.tabbar svg{width:28px;height:28px}\n.group{background:var(--card);border-radius:12px;overflow:hidden}\n.layer{position:fixed;left:0;right:0;top:0;height:100%;z-index:50;display:flex;flex-direction:column;justify-content:flex-end}\n.backdrop{position:absolute;inset:0;background:rgba(0,0,0,.4);opacity:0;transition:opacity .3s}\n.sheet{position:relative;background:var(--bg);border-radius:14px 14px 0 0;padding:6px 16px max(env(safe-area-inset-bottom),16px);\ntransform:translateY(100%);transition:transform .34s cubic-bezier(.2,.9,.25,1);overflow:auto;\nmax-height:calc(100% - env(safe-area-inset-top) - 56px)}\n.layer.kb .sheet{max-height:100%}\n.layer.open .backdrop{opacity:1}.layer.open .sheet{transform:none}\n.layer.closing{pointer-events:none}\n.sheet{overscroll-behavior:contain}\nbody.locked{position:fixed;left:0;right:0;overflow:hidden}\n.grabber{width:36px;height:5px;border-radius:3px;background:var(--ter);margin:0 auto 4px}\n.sheet-head{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:44px}\n.sheet-head .link:last-child{justify-self:end}.sheet-head .link:first-child{justify-self:start}\n.sheet-title{font-weight:600;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}\n.seg{display:flex;background:var(--fill);border-radius:9px;padding:2px;margin:6px 0 0}\n.seg button{flex:1;border-radius:7px;padding:6px;font-size:14px;font-weight:500}\n.seg button.on{background:var(--card);box-shadow:0 3px 8px rgba(0,0,0,.12)}\n.amount{text-align:center;font-size:48px;font-weight:600;font-variant-numeric:tabular-nums;margin:6px 0 0;letter-spacing:-1px}\n.amount.zero{color:var(--ter)}\n.after{text-align:center;color:var(--sec);font-size:15px;min-height:20px;margin-bottom:12px;font-variant-numeric:tabular-nums}\n.keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:4px}\n.keypad button{height:46px;border-radius:10px;background:var(--key);font-size:26px;box-shadow:0 1px 0 rgba(0,0,0,.12)}\n.keypad button:active{background:var(--fill)}\n.layer.kb .keypad{display:none}\n.form{background:var(--card);border-radius:12px;margin-top:8px}\n.form label{display:flex;align-items:center;padding:0 16px;min-height:48px;gap:12px}\n.form label+label{border-top:.5px solid var(--sep)}\n.form input{flex:1;min-width:0;background:none;border:0;outline:none;font:inherit;color:var(--label);text-align:right;padding:12px 0}\n.note{font-size:13px;color:var(--sec);margin:8px 16px 18px}\n.danger-btn{width:100%;background:var(--card);color:var(--red);border-radius:12px;height:50px;margin-bottom:6px}\n.layer.as .sheet{background:transparent;padding:0 8px max(env(safe-area-inset-bottom),8px)}\n.as-group{border-radius:14px;overflow:hidden;margin-bottom:8px;text-align:center;background:var(--card)}\n.as-msg{padding:14px 16px;font-size:13px;color:var(--sec);border-bottom:.5px solid var(--sep)}\n.as-msg b{display:block;font-weight:600;margin-bottom:3px}\n.as-btn{width:100%;height:56px;font-size:20px;color:var(--blue);background:var(--card)}\n.as-btn.danger{color:var(--red)}.as-btn.cancel{font-weight:600;border-radius:14px}\n.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:1px;flex:none}\n.swatches{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;padding:16px}\n.swatch{aspect-ratio:1;border-radius:50%;width:100%}\n.swatch.on{box-shadow:0 0 0 3px var(--card),0 0 0 5.5px var(--label)}\n.form-title{font-size:13px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px;margin:18px 16px 6px}\n.toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;\nbackground:rgba(30,30,30,.92);color:#fff;padding:10px 18px;border-radius:20px;font-size:15px;font-weight:500;\ntransition:all .25s;z-index:60;white-space:nowrap;pointer-events:none}\n.toast.show{opacity:1;transform:translate(-50%,0)}\n.add-btn{width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:50px;margin-top:14px}\n.add-btn:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.set-row{display:flex;align-items:center;gap:10px;width:100%;padding:0 16px;min-height:48px;text-align:left;position:relative}\n.set-row+.set-row::before{content:"";position:absolute;left:16px;right:16px;top:0;height:.5px;background:var(--sep)}\n.set-row span{flex:1}.set-row .val{flex:none;color:var(--sec)}.set-row svg{color:var(--ter);flex:none}\n.set-row .val.accent{color:var(--blue)}\n.pick{display:flex;align-items:center;background:var(--card);border-radius:12px;height:48px;padding:0 16px;position:relative}\n.pick select{flex:1;min-width:0;height:100%;border:0;background:none;font:inherit;font-size:17px;color:var(--label);-webkit-appearance:none;appearance:none;outline:none}\n.pick .chevdown{color:var(--ter);transform:rotate(90deg);display:flex}\n\n/* Habits */\n[hidden]{display:none!important}\n.form-title:first-child{margin-top:4px}\n.title-row+.form-title{margin-top:0}\n.form-title+.list{margin-top:0}\n.row.habit{min-height:80px;cursor:pointer}\n.row.habit:active{background:linear-gradient(var(--fill),var(--fill)),var(--card)}\n.row .meter i{transition:width .3s}\n.habit .meta{display:flex;align-items:center;white-space:pre;overflow:hidden}\n.habit.over .meta{color:var(--red)}\n.ok{color:var(--green);display:inline-flex;margin-right:5px}.ok svg{width:13px;height:13px}\n.palm{display:inline-flex;margin-left:6px;color:var(--c-teal)}.palm svg{width:16px;height:16px}\n.running{color:var(--blue);font-weight:600}\n.streak{flex:none;width:58px;text-align:center;color:var(--ter)}\n.streak div{display:flex;align-items:center;justify-content:center;gap:2px;font-size:20px;font-variant-numeric:tabular-nums}\n.streak svg{width:20px;height:20px}\n.streak small{display:block;font-size:11px;color:var(--sec);white-space:nowrap}\n.core{fill:var(--card);opacity:.55}\n.lit .core{fill:#FFD60A;opacity:1}\n.streak.lit svg,.fl.lit{color:var(--orange)}.streak.lit b{color:var(--label)}\n.toast.with-undo{display:flex;align-items:center;gap:14px;pointer-events:auto;width:max-content}\n.toast span{overflow:hidden;text-overflow:ellipsis}\n.toast button{color:#64B5FF;font-weight:600;flex:none;margin:-10px -18px -10px 0;padding:10px 18px 10px 4px}\n\n/* Jiggling, to rearrange, edit and delete */\n#editBtn{display:none}body.edit #editBtn{display:block}\n.del{display:none;position:absolute;left:-8px;top:-8px;width:26px;height:26px;border-radius:50%;background:#8E8E93;place-items:center;z-index:2;box-shadow:0 1px 4px rgba(0,0,0,.3)}\n.del::after{content:"";position:absolute;inset:-9px}\n.del span{width:11px;height:2.5px;background:#fff;border-radius:2px;display:block}\n.grip{display:none;color:var(--ter);width:22px;flex:none}\nbody.edit .del{display:grid}body.edit .grip{display:block}\nbody.edit .habit{animation:jiggle .25s ease-in-out infinite alternate}\nbody.dragging .habit{animation:none}\nbody.dragging .habit:not(.lifted){transition:transform .22s cubic-bezier(.2,.8,.2,1)}\n.lifted{z-index:5;box-shadow:0 16px 36px rgba(0,0,0,.28)}\n@keyframes jiggle{from{transform:rotate(-.45deg)}to{transform:rotate(.45deg)}}\n\n/* Amounts */\n.act{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;background:var(--card);color:var(--blue);border-radius:12px;height:46px;font-weight:600;margin-bottom:10px}\n.act svg{width:16px;height:16px}\n.act.discard{color:var(--red)}\n.keypad{padding-bottom:2px}\n\n/* Forms */\n.form label span,.hm>span{flex:none}\n.form input::placeholder{color:var(--ter)}\n.form input[type=date]{-webkit-appearance:none;appearance:none;min-height:46px;text-align:right}\n.form input::-webkit-date-and-time-value{text-align:right}\n.form-title+.seg{margin-top:0}\n.seg+.form{margin-top:10px}\n.form label[hidden]+label,.form label[hidden]+label[hidden]+.hm{border-top:0}\n.hm{display:flex;align-items:center;min-height:48px;padding:0 16px;gap:10px}\n.hm>span{flex:1}\n.form .hm label{padding:0;min-height:0;gap:4px;border:0;color:var(--sec)}\n.form .hm input{width:52px;flex:none;background:var(--fill);border-radius:8px;padding:6px 10px}\n.form-btns{margin-top:22px}\n.add-btn.first{margin-top:0}\n.set-row .dot{display:inline-block}\n.check svg{visibility:hidden;color:var(--blue)!important}.check.on svg{visibility:visible}\n.stepper{display:flex;align-items:center;background:var(--fill);border-radius:9px;flex:none}\n.stepper button{width:44px;height:34px;display:grid;place-items:center}\n.set-row .stepper svg{width:17px;height:17px;color:var(--blue)}\n.set-row .stepper button:disabled svg{color:var(--ter)}\n.stepper b{min-width:26px;text-align:center;font-variant-numeric:tabular-nums;font-weight:600}\n\n/* History */\n.month{display:flex;align-items:center;justify-content:space-between;margin:-4px 0 8px}\n.month .icon{margin:0}.month .icon svg{width:20px;height:20px}\n.month .icon:disabled{color:var(--ter)}\n.cal{padding:10px 8px}\n.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}\n.heads{font-size:11px;font-weight:600;color:var(--sec);text-align:center;margin-bottom:4px}\n.cell{height:50px;border-radius:9px;display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:5px;position:relative;font-size:15px;font-variant-numeric:tabular-nums}\n.cell:first-child{grid-column-start:var(--lead)}\n.cell .d{line-height:19px}\n.cell:disabled{color:var(--ter)}\n.cell.today{background:var(--label);color:var(--bg)}\n.cell.away::after{content:"";position:absolute;left:5px;right:5px;bottom:2px;height:2.5px;border-radius:2px;background:var(--c-teal);opacity:.7}\n.cell small{font-size:10.5px;line-height:11px;font-weight:600}\n.cell.did::before{content:"";position:absolute;inset:0;border-radius:9px;background:var(--c);opacity:.28}\n.dots{display:grid;grid-template-columns:repeat(3,7px);gap:2px;justify-content:center}\n.dots i{width:7px;height:7px;border-radius:50%;background:var(--c)}\n.dots i.ring{background:none;border:2px solid var(--c)}\n.chips{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}\n.hchip{display:flex;align-items:center;min-width:0;height:42px;border-radius:10px;padding:0 12px;background:var(--card);font-size:15px;border:1.5px solid transparent}\n.hchip span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hchip .dot{background:var(--c)}.hchip .dot.ring{background:none;border:2.5px solid var(--c)}\n.hchip.on{border-color:var(--blue)}.hchip.off{background:none;border-color:var(--sep);color:var(--sec)}\n.stats{margin-bottom:12px;padding:14px 16px}\n.three{display:grid;grid-template-columns:repeat(3,1fr);margin-top:8px}\n.three b{display:flex;align-items:center;gap:3px;font-size:24px;font-variant-numeric:tabular-nums}\n.three small{font-size:15px;font-weight:500;color:var(--sec);white-space:pre}\n.three span{font-size:13px;color:var(--sec)}\n.fl{display:inline-flex;color:var(--ter)}.fl svg{width:22px;height:22px}\n';

var NAME = "Habit Tracker";
var FOLDER = "HabitTracker";
var VERSION = "0.3.0";
var BUILD = "4 · 62fe1e9";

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
${'(()=>{var _=window.__boot,fe=_.name,St=_.ver,Et=_.build,W=_.launch,r=_.data;r.version=r.version||1;r.habits=r.habits||[];r.vacations=r.vacations||[];r.settings=r.settings||{};for(let t of r.habits)t.days=t.days||{};var pt=()=>r.habits.sort((t,e)=>+(t.kind==="break")-+(e.kind==="break"));pt();var B=null,ot="";window.__wait=function(){if(ot){let e=ot;ot="",completion(e);return}let t=completion;B=t,setTimeout(()=>{B===t&&(B=null,t(""))},2e3)};document.addEventListener("visibilitychange",()=>{if(!document.hidden&&B){let t=B;B=null,t("")}});function E(){let t=JSON.stringify({type:"save",data:r});if(B){let e=B;B=null,e(t)}else ot=t}function T(t){let[e,o,n]=t.split("-").map(Number);return Math.round(Date.UTC(e,o-1,n)/864e5)}var S=t=>new Date(t*864e5).toISOString().slice(0,10);function nt(t){let e=new Date(t);return Math.round(Date.UTC(e.getFullYear(),e.getMonth(),e.getDate())/864e5)}var ft=t=>((t+4)%7+7)%7;function j(t,e,o=0){if(e==="day")return[t,t];if(e==="week"){let i=t-(ft(t)-o+7)%7;return[i,i+6]}let n=new Date(t*864e5),s=n.getUTCFullYear(),a=n.getUTCMonth();return[Math.round(Date.UTC(s,a,1)/864e5),Math.round(Date.UTC(s,a+1,0)/864e5)]}var Tt=t=>Math.round(t*100)/100;function Dt(t,e,o){let n=0;if(o-e>60)for(let s in t.days){let a=T(s);a>=e&&a<=o&&(n+=t.days[s])}else for(let s=e;s<=o;s++)n+=t.days[S(s)]||0;return Tt(n)}function Jt(t,e){let o=t.quotas[0];for(let n of t.quotas)T(n.from)<=e&&(o=n);return o}var O=t=>t.quotas[t.quotas.length-1],z=t=>t.tap??(t.count==="times"?1:0),at=(t,e,o,n)=>t.vacations.some(s=>s.habits.includes(e.id)&&T(s.from)<=n&&T(s.to)>=o),Gt=(t,e,o)=>t.kind==="build"?e>=o:e<=o;function bt(t,e,o){let n=O(e),[s,a]=j(o,n.per,t.settings.weekStart||0),i=Dt(e,s,a);return{total:i,amount:n.amount,per:n.per,start:s,end:a,vacation:at(t,e,s,a),filled:e.kind==="build"&&i>=n.amount,over:e.kind==="break"&&i>n.amount,frac:n.amount>0?Math.min(1,i/n.amount):i>0?1:0}}function Q(t,e,o){let n=O(e).per,s=t.settings.weekStart||0,a=e.quotas.length-1;for(;a>0&&e.quotas[a-1].per===n;)a--;let i=T(e.quotas[a].from);if(a===0)for(let u in e.days)i=Math.min(i,T(u));let b=0,m=0,l=0,L=0;for(let[u,k]=j(i,n,s);u<=o;[u,k]=j(k+1,n,s)){let q=k>=o;if(Gt(e,Dt(e,u,k),Jt(e,k).amount)){if(q&&e.kind==="break")continue;b++,l++,L++,m=Math.max(m,b)}else{if(q&&e.kind==="build"||at(t,e,u,k)||e.kind==="build"&&u<i)continue;b=0,L++}}return{now:b,best:m,good:l,of:L,per:n}}function st(t){let e=Math.floor(t/60),o=Math.round(t%60);return e?o?`${e}h ${o}m`:`${e}h`:`${o}m`}var vt=t=>{let[e,o]=String(Tt(t)).split(".");return e.replace(/\\B(?=(\\d{3})+(?!\\d))/g,",")+(o?"."+o:"")},X=(t,e)=>t.count==="time"?st(e):vt(e),F=(t,e)=>t.count==="time"?st(e):`${vt(e)} ${t.count==="custom"?t.unit:e===1?"time":"times"}`;function ht(t,e){let o=e.per==="day"?"today":`this ${e.per}`,n=t.count==="custom"?` ${t.unit}`:"";return e.amount===0?`${e.total?X(t,e.total)+n:"None"} ${o}`:`${X(t,e.total)} of ${X(t,e.amount)}${n} ${o}`}var it=(t,e)=>`${vt(t)} ${e}${t===1?"":"s"}`,Z=["green","blue","orange","purple","teal","pink","indigo","yellow","mint","red","brown","gray"];var rt=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),g=t=>String(t).replace(/[&<>"\']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"})[e]),U=t=>t.target,h=(t,e=document)=>e.querySelector(t),w=()=>nt(Date.now()),K=(t,e)=>new Date(t*864e5).toLocaleDateString("en-US",{...e,timeZone:"UTC"}),lt=t=>{let e=w();return t===e?"Today":t===e-1?"Yesterday":K(t,{weekday:"short",month:"short",day:"numeric"})};function dt(t){return t=String(t||"").trim().replace(",","."),/^\\d*\\.?\\d+$|^\\d+\\.$/.test(t)?Math.round(parseFloat(t)*100)/100:null}var V=(t,e,o)=>`<svg viewBox="0 0 ${t} ${t}" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round">${o}</svg>`,x={grip:\'<svg viewBox="0 0 22 22" width="22" height="22"><path d="M4 7h14M4 11h14M4 15h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>\',habits:V(28,1.9,\'<path d="M4.5 8l2 2 3.6-4M4.5 19l2 2 3.6-4M14 8.5h9.5M14 19.5h9.5"/>\'),calendar:V(28,1.9,\'<rect x="4" y="5.5" width="20" height="18" rx="3"/><path d="M4 11h20M9.5 3.2v4M18.5 3.2v4M9.5 15.3h.01M14 15.3h.01M18.5 15.3h.01M9.5 19.3h.01M14 19.3h.01"/>\'),flame:\'<svg viewBox="0 0 24 24"><path d="M13.2 1.6C13.600 5 15.400 6.800 17 8.700c1.600 1.900 2.800 3.900 2.800 6.300 0 4.300-3.500 7.400-7.800 7.400S4.200 19.300 4.200 15c0-2.700 1.200-4.800 2.700-6.500.3 1.500 1 2.500 2.100 3C8.700 7.500 10 3.800 13.200 1.600z" fill="currentColor"/><path class="core" d="M12.300 12.200c.3 1.500 1.200 2.200 2 3.200.6.8 1 1.500 1 2.400 0 1.900-1.500 3.100-3.300 3.100s-3.300-1.200-3.300-3.100c0-2.300 2-3.400 3.600-5.600z"/></svg>\',palm:V(24,1.8,\'<path d="M12.500 9.500c-.3 4-1 7.500-2.500 11M12.500 9.500C10.500 6 7 5.500 4.500 8c3 0 5 .3 8 1.500zM12.500 9.500c-3.500-.5-6 1-6.500 4.500 2-2 4-3.500 6.500-4.500zM12.500 9.500c1-3.500 4-5 7-3.300-3 .5-5 1.500-7 3.300zM12.500 9.500c3.500-.5 6.500 1.300 6.500 5-1.700-2.500-3.800-4-6.500-5zM5 20.500h12"/>\'),play:\'<svg viewBox="0 0 24 24"><path d="M7 4.800v14.400c0 .8.9 1.300 1.600.9l11.400-7.200c.6-.4.6-1.400 0-1.800L8.600 3.900C7.900 3.500 7 4 7 4.800z" fill="currentColor"/></svg>\',plus:V(24,2.2,\'<path d="M12 5v14M5 12h14"/>\'),minus:V(24,2.2,\'<path d="M5 12h14"/>\'),back:V(24,2.4,\'<path d="M15 5l-7 7 7 7"/>\'),next:V(24,2.4,\'<path d="M9 5l7 7-7 7"/>\'),gear:\'<svg viewBox="0 0 24 24"><path d="M12 1.8L12.4 1.81L12.8 1.83L13.2 1.87L13.53 2.36L13.7 3.43L13.82 4.43L14.04 4.78L14.32 4.87L14.6 4.96L14.87 5.07L15.14 5.19L15.4 5.32L15.66 5.46L16.07 5.36L16.85 4.73L17.74 4.1L18.31 3.99L18.62 4.24L18.92 4.51L19.21 4.79L19.49 5.08L19.76 5.38L20.01 5.69L19.9 6.26L19.27 7.15L18.64 7.93L18.54 8.34L18.68 8.6L18.81 8.86L18.93 9.13L19.04 9.4L19.13 9.68L19.22 9.96L19.57 10.18L20.57 10.3L21.64 10.47L22.13 10.8L22.17 11.2L22.19 11.6L22.2 12L22.19 12.4L22.17 12.8L22.13 13.2L21.64 13.53L20.57 13.7L19.57 13.82L19.22 14.04L19.13 14.32L19.04 14.6L18.93 14.87L18.81 15.14L18.68 15.4L18.54 15.66L18.64 16.07L19.27 16.85L19.9 17.74L20.01 18.31L19.76 18.62L19.49 18.92L19.21 19.21L18.92 19.49L18.62 19.76L18.31 20.01L17.74 19.9L16.85 19.27L16.07 18.64L15.66 18.54L15.4 18.68L15.14 18.81L14.87 18.93L14.6 19.04L14.32 19.13L14.04 19.22L13.82 19.57L13.7 20.57L13.53 21.64L13.2 22.13L12.8 22.17L12.4 22.19L12 22.2L11.6 22.19L11.2 22.17L10.8 22.13L10.47 21.64L10.3 20.57L10.18 19.57L9.96 19.22L9.68 19.13L9.4 19.04L9.13 18.93L8.86 18.81L8.6 18.68L8.34 18.54L7.93 18.64L7.15 19.27L6.26 19.9L5.69 20.01L5.38 19.76L5.08 19.49L4.79 19.21L4.51 18.92L4.24 18.62L3.99 18.31L4.1 17.74L4.73 16.85L5.36 16.07L5.46 15.66L5.32 15.4L5.19 15.14L5.07 14.87L4.96 14.6L4.87 14.32L4.78 14.04L4.43 13.82L3.43 13.7L2.36 13.53L1.87 13.2L1.83 12.8L1.81 12.4L1.8 12L1.81 11.6L1.83 11.2L1.87 10.8L2.36 10.47L3.43 10.3L4.43 10.18L4.78 9.96L4.87 9.68L4.96 9.4L5.07 9.13L5.19 8.86L5.32 8.6L5.46 8.34L5.36 7.93L4.73 7.15L4.1 6.26L3.99 5.69L4.24 5.38L4.51 5.08L4.79 4.79L5.08 4.51L5.38 4.24L5.69 3.99L6.26 4.1L7.15 4.73L7.93 5.36L8.34 5.46L8.6 5.32L8.86 5.19L9.13 5.07L9.4 4.96L9.68 4.87L9.96 4.78L10.18 4.43L10.3 3.43L10.47 2.36L10.8 1.87L11.2 1.83L11.6 1.81Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>\',tick:\'<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>\',disc:\'<svg viewBox="0 0 8 14" width="8" height="14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>\'};var $={tab:"habits",month:null,only:null,edit:!1},te=h("#view");function I(t){$.edit=t,document.body.classList.toggle("edit",t)}var ct=t=>`<div class="title-row"><h1 class="large">${t}</h1><span class="title-acts"><button class="link bold" data-act="edit" id="editBtn">Done</button><button class="icon" data-act="settings" aria-label="Settings">${x.gear}</button></span></div>`,H=t=>`var(--c-${g(t.color)})`,ut=new Set,At=0;function y(){At=w(),ut.forEach(t=>t()),te.innerHTML=$.tab==="history"?ne():ee(),h("#tabbar").innerHTML=`<button data-act="tab" data-id="habits" class="${$.tab==="habits"?"on":""}">${x.habits}<span>Habits</span></button><button data-act="tab" data-id="history" class="${$.tab==="history"?"on":""}">${x.calendar}<span>History</span></button>`}function qt(){setInterval(()=>{w()!==At&&!document.body.classList.contains("dragging")&&y(),document.querySelectorAll("[data-clock]").forEach(t=>{t.textContent=Ct(Number(t.dataset.clock))})},1e3)}function Ct(t){let e=Math.max(0,Math.floor((Date.now()-t)/1e3)),o=Math.floor(e/3600),n=Math.floor(e/60)%60,s=a=>String(a).padStart(2,"0");return(o?`${o}:${s(n)}`:String(n))+":"+s(e%60)}var J=t=>`${t.name} · ${ht(t,bt(r,t,w()))}`;function ee(){if(!r.habits.length)return ct("Habits")+`<div class="empty">${x.habits}<b>No habits yet</b><button class="pill" data-act="add" data-id="build">New Habit</button></div>`;let t=(e,o)=>{let n=G(e);return n.length?`<div class="form-title">${o}</div><div class="list">${n.map(oe).join("")}</div>`:""};return ct("Habits")+t("build","Build")+t("break","Break")+\'<button class="add-btn" data-act="add" data-id="build">New Habit</button>\'}function oe(t){let e=bt(r,t,w()),o=Q(r,t,w()),n=t.kind==="break"&&e.over?"var(--red)":H(t),s=e.filled?`<span class="ok">${x.tick}</span>`:"";return`\n      <div class="row habit${e.over?" over":""}" role="button" data-act="habit" data-id="${t.id}">\n        <button class="del" data-act="del" data-id="${t.id}" aria-label="Delete ${g(t.name)}"><span></span></button>\n        <div class="main">\n          <div class="name"><span class="dot" style="background:${H(t)}"></span>${g(t.name)}</div>\n          <div class="meter"><i style="width:${(e.frac*100).toFixed(1)}%;background:${n}"></i></div>\n          <div class="meta">${s}${t.timer?`<span class="running" data-clock="${t.timer}">${Ct(t.timer)}</span> · `:""}${g(ht(t,e))}${e.vacation?`<span class="palm" role="img" aria-label="Vacation">${x.palm}</span>`:""}</div>\n        </div>\n        <div class="streak${o.now?" lit":""}" aria-label="Streak: ${it(o.now,o.per)}, best ${o.best}">\n          <div>${x.flame}<b>${o.now}</b></div><small>${o.best>o.now?`best ${o.best}`:it(o.now,o.per).split(" ")[1]}</small></div>\n        <div class="grip">${x.grip}</div>\n      </div>`}function Nt(t){let[e,o]=j($.month??w(),"month");$.month=t<0?e-1:o+1,y()}function ne(){if(!r.habits.length)return ct("History")+`<div class="empty">${x.calendar}<b>No habits yet</b></div>`;let t=w(),[e,o]=j($.month??t,"month"),n=r.settings.weekStart||0,s=C($.only);s||($.only=null);let a=(ft(e)-n+7)%7,i=[0,1,2,3,4,5,6].map(m=>"SMTWTFS"[(m+n)%7]),b="";for(let m=e;m<=o;m++)b+=ae(m,e,t,s);return ct("History")+`\n      <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="Previous month">${x.back}</button>\n        <b>${K(e,{month:"long",year:"numeric"})}</b>\n        <button class="icon" data-act="month" data-id="1" aria-label="Next month"${o>=t?" disabled":""}>${x.next}</button></div>\n      ${s?se(s):""}\n      <div class="group cal">\n        <div class="cal-grid heads">${i.map(m=>`<span>${m}</span>`).join("")}</div>\n        <div class="cal-grid" id="cal" style="--lead:${a+1}">${b}</div>\n      </div>\n      <div class="chips">${r.habits.map(m=>`<button class="hchip${s===m?" on":""}${s&&s!==m?" off":""}" data-act="pick" data-id="${m.id}" aria-pressed="${s===m}">\n        <span class="dot${m.kind==="break"?" ring":""}" style="--c:${H(m)}"></span><span>${g(m.name)}</span></button>`).join("")}</div>`}function ae(t,e,o,n){let s=S(t),a=t-e+1,i=r.habits.filter(u=>u.days[s]&&(!n||u===n)),b=t<=o&&(n?at(r,n,t,t):r.vacations.some(u=>T(u.from)<=t&&T(u.to)>=t)),m=[K(t,{month:"long",day:"numeric"}),...i.map(u=>`${u.name}: ${F(u,u.days[s])}`),...b?["Vacation"]:[]].join(", "),l="",L="";return n?i.length&&(L=` style="--c:${H(n)}"`,l=`<small>${X(n,n.days[s]).replace(" ","<br>")}</small>`):l=`<span class="dots">${i.slice(0,6).map(u=>`<i class="${u.kind==="break"?"ring":""}" style="--c:${H(u)}"></i>`).join("")}</span>`,`<button class="cell${t===o?" today":""}${b?" away":""}${n&&i.length?" did":""}" data-act="day" data-id="${t}"${t>o?" disabled":""} aria-label="${g(m)}"${L}><span class="d">${a}</span>${l}</button>`}function se(t){let e=Q(r,t,w()),o=O(t),n=(s,a)=>`<div><b>${s}</b><span>${a}</span></div>`;return`<section class="hero stats" id="stats">\n        <div class="hero-label">${t.kind==="build"?"At least":"At most"} ${g(F(t,o.amount))} a ${o.per}</div>\n        <div class="three">${n(`<i class="fl${e.now?" lit":""}">${x.flame}</i>${e.now}`,`${it(e.now,e.per).split(" ")[1]} now`)}${n(e.best,"best")}${n(`${e.good}<small> of ${e.of}</small>`,t.kind==="build"?"filled":"kept")}</div>\n      </section>`}var C=t=>r.habits.find(e=>e.id===t),G=t=>r.habits.filter(e=>e.kind===t),Lt=[],mt=[];function gt(t,e,o){let n=C(t);n&&(o>0?n.days[S(e)]=o:delete n.days[S(e)])}function $t(t,e,o){o=Math.max(0,Math.round(o*100)/100);let n=t.days[S(e)]||0;o!==n&&(mt.push({id:t.id,day:e,was:n,now:o}),Lt.length=0,gt(t.id,e,o),E(),y())}var P=(t,e,o)=>$t(t,e,(t.days[S(e)]||0)+o),Ht=t=>{mt.push(t)};function R(){let t=mt.pop();return t?(Lt.push(t),gt(t.id,t.day,t.was),E(),y(),!0):!1}function Yt(){let t=Lt.pop();return t?(mt.push(t),gt(t.id,t.day,t.now),E(),y(),!0):!1}function Bt(t,e,o){let n=O(t),s=w();if(n.amount===e&&n.per===o)return;if(t.quotas.length>1&&T(n.from)===s)t.quotas.pop();else if(t.quotas.length===1&&T(n.from)===s){n.amount=e,n.per=o;return}let a=O(t);(a.amount!==e||a.per!==o)&&t.quotas.push({from:S(s),amount:e,per:o})}var yt=0,ie=()=>{document.querySelectorAll(".layer:not(.closing)").length||(yt=scrollY,document.body.style.top=`-${yt}px`,document.body.classList.add("locked"))},re=()=>{document.querySelectorAll(".layer:not(.closing)").length||(document.body.classList.remove("locked"),document.body.style.top="",scrollTo(0,yt))};function Y(t,e=""){ie(),document.querySelectorAll(".toast").forEach(v=>v.remove());let o=document.createElement("div");o.className="layer "+e,o.innerHTML=`<div class="backdrop"></div><div class="sheet">${e?"":\'<div class="grabber"></div>\'}${t}</div>`,document.body.appendChild(o);let n=h(".sheet",o);requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add("open")));let s=window.visualViewport,a=()=>{s&&(o.style.top=s.offsetTop+"px",o.style.height=s.height+"px",o.classList.toggle("kb",s.height<innerHeight*.8))};s&&(s.addEventListener("resize",a),s.addEventListener("scroll",a));let i=[],b=()=>{i.splice(0).forEach(v=>v()),document.activeElement instanceof HTMLElement&&document.activeElement.blur(),o.classList.remove("open"),o.classList.add("closing"),re(),s&&(s.removeEventListener("resize",a),s.removeEventListener("scroll",a)),setTimeout(()=>o.remove(),320)},m=null,l=null,L=()=>{if(m&&!m()){l&&l();return}b()};h(".backdrop",o).addEventListener("click",L),h(".backdrop",o).addEventListener("touchmove",v=>{v.cancelable&&v.preventDefault()},{passive:!1});let u=null;n.addEventListener("touchstart",v=>{e||v.touches.length>1||(u={x:v.touches[0].clientX,y:v.touches[0].clientY,on:!1,dy:0})},{passive:!0}),n.addEventListener("touchmove",v=>{if(!u)return;let A=v.touches[0],d=A.clientX-u.x,f=A.clientY-u.y;if(!u.on){if(Math.abs(d)<8&&Math.abs(f)<8)return;if(Math.abs(d)>Math.abs(f)||f<0||n.scrollTop>0){u=null;return}u.on=!0,u.y=A.clientY,n.style.transition="none",document.activeElement instanceof HTMLElement&&n.contains(document.activeElement)&&document.activeElement.blur()}u.dy=Math.max(0,A.clientY-u.y),n.style.transform=`translateY(${u.dy}px)`,v.cancelable&&v.preventDefault()},{passive:!1});let k=()=>{if(!u)return;let v=u;u=null,v.on&&(n.style.transition="",n.style.transform="",tt(Date.now()+300),v.dy>110&&L())};return n.addEventListener("touchend",k),n.addEventListener("touchcancel",k),o.dismiss=L,{sheet:n,close:b,live:v=>{ut.add(v),i.push(()=>ut.delete(v))},dismiss:L,guard:(v,A)=>{m=v,l=A}}}function D(t,e){document.querySelectorAll(".toast").forEach(s=>s.remove());let o=document.createElement("div");o.className="toast",o.innerHTML="<span></span>",h("span",o).textContent=t;let n=()=>{o.classList.remove("show"),setTimeout(()=>o.remove(),300)};if(e){let s=document.createElement("button");s.textContent="Undo",s.onclick=()=>{n(),e()},o.classList.add("with-undo"),o.appendChild(s)}document.body.appendChild(o),requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add("show"))),setTimeout(n,e?4500:1600)}function kt(t,e,o,n,s=!0){let{sheet:a,close:i}=Y(`\n      <div class="as-group"><div class="as-msg"><b>${g(t)}</b>${g(e)}</div>\n      <button class="as-btn${s?" danger":""}" id="yes">${g(o)}</button></div>\n      <button class="as-btn cancel" id="no">Cancel</button>`,"as");h("#no",a).onclick=i,h("#yes",a).onclick=()=>{i(),n()}}function et(t,e,{set:o=!1,timer:n=!1}={}){let s=t.count==="time",a=t.count!=="custom",i=t.days[S(e)]||0,b=n?Math.round((Date.now()-t.timer)/6e4):0,m=o?i:n?b:t.last||0,l="",L=!0,u=["1","2","3","4","5","6","7","8","9",a?"":".","0","⌫"],{sheet:k,close:q}=Y(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${g(t.name)}</div>\n        <button class="link bold" id="ok">${o?"Save":"Add"}</button></div>\n      <div class="amount" id="amt"></div>\n      <div class="after">${lt(e)}</div>\n      ${n?\'<button class="act discard" id="discard">Discard Timer</button>\':s&&!o?`<button class="act" id="start">${x.play}<span>Start Timer</span></button>`:""}\n      <div class="keypad">${u.map(p=>p?`<button data-k="${p}" aria-label="${p==="⌫"?"Delete":p}">${p}</button>`:"<span></span>").join("")}</div>`),v=h("#ok",k),A=()=>{let p=h("#amt",k);p.textContent=s?st(m):l.endsWith(".")?`${l} ${t.unit||""}`:F(t,m),p.classList.toggle("zero",!m),v.disabled=!o&&!m};A();let d=p=>{if(L&&(l=p==="⌫"?s?le(m):String(m):"",L=!1),p==="⌫")l=l.slice(0,-1);else if(p==="."){if(a||l.includes("."))return;l=(l||"0")+"."}else{if(s?l.length>=4:l.length>=7||/\\.\\d\\d$/.test(l))return;l=l==="0"?p:l+p}m=s?Number(l.slice(0,-2)||0)*60+Number(l.slice(-2)||0):Number(l||0),A()},f=()=>{if(!v.disabled){if(q(),o){$t(t,e,m);return}t.last=m,n&&delete t.timer,P(t,e,m),D(J(t),R)}};k.addEventListener("click",p=>{let N=p.target.closest("[data-k]");N&&d(N.dataset.k)});let M=p=>{if(!k.isConnected||k.parentElement.classList.contains("closing")){document.removeEventListener("keydown",M);return}p.ctrlKey||p.metaKey||(/^\\d$/.test(p.key)||p.key==="."?d(p.key):p.key==="Backspace"?d("⌫"):p.key==="Enter"&&(p.preventDefault(),f()))};document.addEventListener("keydown",M),h("#cancel",k).onclick=q,v.onclick=f,s&&!o&&!n&&(h("#start",k).onclick=()=>{t.timer=Date.now(),E(),q(),y(),D(`${t.name} timer started`)}),n&&(h("#discard",k).onclick=()=>{delete t.timer,E(),q(),y(),D("Timer discarded")})}var le=t=>t?String(Math.floor(t/60)*100+t%60):"",Ot=t=>et(t,Math.min(nt(t.timer),w()),{timer:!0});function It(t){let{sheet:e,close:o,live:n}=Y(`\n      <div class="sheet-head"><span></span><div class="sheet-title">${lt(t)}</div><button class="link bold" id="done">Done</button></div>\n      <div class="group" id="dayList"></div>`),s=()=>{let a=r.habits.filter(i=>!$.only||i.id===$.only);h("#dayList",e).innerHTML=a.map(i=>{let b=i.days[S(t)]||0,m=`<i class="dot" style="background:${H(i)}"></i>`;return i.count==="times"?`<div class="set-row" data-habit="${i.id}"><span>${m}${g(i.name)}</span>\n            <div class="stepper"><button data-by="-1" aria-label="One less"${b?"":" disabled"}>${x.minus}</button><b>${b}</b><button data-by="1" aria-label="One more">${x.plus}</button></div></div>`:`<button class="set-row" data-habit="${i.id}"><span>${m}${g(i.name)}</span><span class="val">${b?g(F(i,b)):"None"}</span>${x.disc}</button>`}).join("")};s(),n(s),h("#done",e).onclick=o,e.addEventListener("click",a=>{let i=a.target.closest("[data-habit]"),b=a.target.closest("[data-by]"),m=i&&C(i.dataset.habit);m&&(b?P(m,t,Number(b.dataset.by)):m.count!=="times"&&et(m,t,{set:!0}))})}var de=[["build","Build"],["break","Break"]],ce=[["times","Times"],["time","Time"],["custom","Custom"]],ue=[["add","Adds"],["ask","Asks"]],me=[["day","Day"],["week","Week"],["month","Month"]];function wt(t,e="build"){let o=!!t,n=o?O(t):null,s=new Set(r.habits.map(d=>d.color)),a={kind:o?t.kind:e,count:o?t.count:"times",per:n?n.per:"week",tap:!o||z(t)?"add":"ask",color:o?t.color:Z.find(d=>!s.has(d))||Z[r.habits.length%Z.length]},i=o&&(Object.keys(t.days).length>0||!!t.timer),b=(d,f)=>`<div class="seg" data-seg="${d}">${f.map(([M,p])=>`<button data-v="${M}">${p}</button>`).join("")}</div>`,m=(d,f)=>{let M=o&&t.count==="time",p=M&&f!==null;return`<label id="${d}rownum"><span id="${d}name"></span><input id="${d}num" inputmode="decimal" placeholder="0" maxlength="7" autocomplete="off" enterkeyhint="done" value="${f===null||M?"":f}"></label>\n        <div class="hm" id="${d}rowhm"><span>Time</span><label><input id="${d}h" inputmode="numeric" placeholder="0" maxlength="3" autocomplete="off" aria-label="Hours" value="${p?Math.floor(f/60):""}">h</label><label><input id="${d}m" inputmode="numeric" placeholder="0" maxlength="2" autocomplete="off" aria-label="Minutes" value="${p?f%60:""}">m</label></div>`},{sheet:l,close:L}=Y(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${o?"Edit Habit":"New Habit"}</div>\n        <button class="link bold" id="save">${o?"Save":"Add"}</button></div>\n      ${o?"":b("kind",de)}\n      <div class="form">\n        <label><span>Name</span><input id="fname" placeholder="Required" maxlength="40" autocomplete="off" enterkeyhint="next" value="${o?g(t.name):""}"></label>\n      </div>\n      <div class="form-title" id="qtitle"></div>\n      ${i?"":b("count",ce)}\n      <div class="form">\n        <label id="rowunit"><span>Unit</span><input id="funit" placeholder="pages" maxlength="16" autocomplete="off" autocapitalize="none" enterkeyhint="next" value="${o?g(t.unit||""):""}"></label>\n        ${m("q",n?n.amount:null)}\n      </div>\n      <div class="form-title">Every</div>\n      ${b("per",me)}\n      <div class="form-title">A tap</div>\n      ${b("tap",ue)}\n      <div class="form" id="taprows">${m("t",o?z(t)||null:1)}</div>\n      <div class="form-title">Color</div>\n      <div class="group swatches">${Z.map(d=>`<button class="swatch" data-color="${d}" style="background:var(--c-${d})" aria-label="${d}"></button>`).join("")}</div>`),u=d=>h("#"+d,l),k=d=>{let f=N=>u(d+N).value;if(a.count!=="time"){let N=dt(f("num"));return a.count==="times"&&N%1?null:N}let M=dt(f("h")||"0"),p=dt(f("m")||"0");return M===null||p===null||!f("h")&&!f("m")?null:Math.round(M*60+p)},q=()=>{let d=k("q");return a.kind==="build"&&!d?null:d},v=()=>{l.querySelectorAll("[data-seg]").forEach(d=>d.querySelectorAll("button").forEach(f=>f.classList.toggle("on",f.dataset.v===a[d.dataset.seg]))),l.querySelectorAll("[data-color]").forEach(d=>d.classList.toggle("on",d.dataset.color===a.color)),u("qtitle").textContent=a.kind==="build"?"At least":"At most",u("rowunit").hidden=a.count!=="custom";for(let d of["q","t"])u(d+"rownum").hidden=a.count==="time",u(d+"rowhm").hidden=a.count!=="time",u(d+"name").textContent=a.count==="times"?"Times":"Amount";u("taprows").hidden=a.tap==="ask",u("save").disabled=!u("fname").value.trim()||q()===null||a.count==="custom"&&!u("funit").value.trim()||a.tap==="add"&&!k("t")};v(),l.addEventListener("input",v),l.addEventListener("click",d=>{let f=d.target.closest("[data-seg] button"),M=d.target.closest("[data-color]");if(f){let p=f.parentElement.dataset.seg;p==="count"&&a.count!==f.dataset.v&&(a.tap=f.dataset.v==="times"?"add":"ask"),a[p]=f.dataset.v}M&&(a.color=M.dataset.color),(f||M)&&v()}),l.addEventListener("keydown",d=>{if(d.key!=="Enter"||d.target.tagName!=="INPUT")return;d.preventDefault();let f=[...l.querySelectorAll("input")].filter(p=>p.offsetParent),M=f.indexOf(d.target);M<f.length-1?f[M+1].focus():d.target.blur()}),u("cancel").onclick=L;let A=()=>{let d=u("fname").value.trim(),f=q(),M={name:d,color:a.color,count:a.count},p=t;if(p)Object.assign(p,M),Bt(p,f,a.per);else{let N=S(w());p={id:rt(),kind:a.kind,...M,created:N,quotas:[{from:N,amount:f,per:a.per}],days:{}},r.habits.push(p),pt(),$.tab="habits"}a.count==="custom"?p.unit=u("funit").value.trim():delete p.unit,p.tap=a.tap==="add"?k("t"):0,E(),L(),y(),D(o?"Saved":`Added ${d}`)};u("save").onclick=()=>{if(u("save").disabled)return;let d=o&&a.per!==n.per?Q(r,t,w()):null;d&&d.best>0?kt("Start a new streak?",`${t.name}\'s streak counts ${n.per}s. Changing to ${a.per}s starts it over.`,"Change",A):A()}}function Ut(t){kt(`Delete ${t.name}?`,"Its streak and history go too. This can\'t be undone.","Delete Habit",()=>{r.habits=r.habits.filter(e=>e!==t);for(let e of r.vacations)e.habits=e.habits.filter(o=>o!==t.id);r.vacations=r.vacations.filter(e=>e.habits.length),r.habits.length||I(!1),E(),y(),D(`${t.name} deleted`)})}var xt=t=>K(T(t),{month:"short",day:"numeric"}),pe=t=>t.from===t.to?xt(t.from):`${xt(t.from)} – ${xt(t.to)}`;function Vt(){let{sheet:t,close:e,live:o}=Y(`\n      <div class="sheet-head"><span></span><div class="sheet-title">Settings</div><button class="link bold" id="done">Done</button></div>\n      <div id="setbody"></div>`),n=()=>{let s=[...r.vacations].sort((a,i)=>i.from.localeCompare(a.from));h("#setbody",t).innerHTML=`\n      <div class="form-title">Vacations</div>\n      ${s.length?`<div class="group">${s.map(a=>`<button class="set-row" data-vac="${a.id}"><span>${pe(a)}</span><span class="val">${a.habits.length} habit${a.habits.length===1?"":"s"}</span>${x.disc}</button>`).join("")}</div>`:""}\n      ${r.habits.length?`<button class="add-btn${s.length?"":" first"}" id="addvac">Add Vacation</button>`:""}\n      <div class="form-title">Week starts on</div>\n      <div class="seg">${["Sunday","Monday"].map((a,i)=>`<button data-ws="${i}" class="${(r.settings.weekStart||0)===i?"on":""}">${a}</button>`).join("")}</div>\n      <div class="form-title">About</div>\n      <div class="group"><div class="set-row"><span>Version</span><span class="val" id="ver">${g(St)} (${g(Et)})</span></div></div>`};n(),o(n),h("#done",t).onclick=e,t.addEventListener("click",s=>{let a=s.target.closest("[data-ws]"),i=s.target.closest("[data-vac]");a?(r.settings.weekStart=Number(a.dataset.ws),E(),y()):i?Ft(r.vacations.find(b=>b.id===i.dataset.vac)):s.target.closest("#addvac")&&Ft(null)})}function Ft(t){let e=S(w()),o=new Set(t?t.habits:r.habits.filter(l=>l.kind==="build").map(l=>l.id)),{sheet:n,close:s}=Y(`\n      <div class="sheet-head"><button class="link" id="cancel">Cancel</button>\n        <div class="sheet-title">${t?"Vacation":"New Vacation"}</div>\n        <button class="link bold" id="save">${t?"Save":"Add"}</button></div>\n      <div class="form">\n        <label><span>First Day</span><input type="date" id="vfrom" value="${t?t.from:e}"></label>\n        <label><span>Last Day</span><input type="date" id="vto" value="${t?t.to:e}"></label>\n      </div>\n      <div class="form-title">Protects</div>\n      <div class="group">${r.habits.map(l=>`<button class="set-row check" data-h="${l.id}" role="checkbox"><span><i class="dot" style="background:${H(l)}"></i>${g(l.name)}</span>${x.tick}</button>`).join("")}</div>\n      ${t?\'<div class="form-btns"><button class="danger-btn" id="delete">Delete Vacation</button></div>\':""}`),a=h("#vfrom",n),i=h("#vto",n),b=h("#save",n),m=()=>{n.querySelectorAll("[data-h]").forEach(l=>{let L=o.has(l.dataset.h);l.classList.toggle("on",L),l.setAttribute("aria-checked",String(L))}),b.disabled=!a.value||!i.value||i.value<a.value||!o.size};m(),a.addEventListener("input",()=>{a.value&&i.value<a.value&&(i.value=a.value),m()}),i.addEventListener("input",m),n.addEventListener("click",l=>{let L=l.target.closest("[data-h]");L&&(o.delete(L.dataset.h)||o.add(L.dataset.h),m())}),h("#cancel",n).onclick=s,b.onclick=()=>{if(b.disabled)return;let l={from:a.value,to:i.value,habits:r.habits.map(L=>L.id).filter(L=>o.has(L))};t?Object.assign(t,l):r.vacations.push({id:rt(),...l}),E(),s(),y(),D(t?"Saved":"Vacation added")},t&&(h("#delete",n).onclick=()=>{r.vacations=r.vacations.filter(l=>l!==t),E(),s(),y(),D("Vacation deleted")})}var jt=0,tt=t=>{jt=t},Mt={tab:t=>{$.tab!==t&&($.tab=t,$.month=null,I(!1),y(),scrollTo(0,0))},habit:t=>{let e=C(t);e&&($.edit?wt(e):e.timer?Ot(e):z(e)?(P(e,w(),z(e)),D(J(e),R)):et(e,w()))},edit:()=>I(!1),del:t=>Ut(C(t)),add:t=>wt(null,t==="break"?"break":"build"),settings:()=>Vt(),month:t=>Nt(Number(t)),day:t=>{r.habits.length&&It(Number(t))},pick:t=>{$.only=$.only===t?null:t,y()}};function zt(){if(!W)return;let t=W.logged,e=t&&C(t.id);e&&(Ht(t),D(J(e),R)),W.ask&&Mt.habit(W.ask)}function Kt(){document.addEventListener("click",t=>{if(Date.now()<jt){t.preventDefault(),t.stopPropagation();return}if(U(t).closest(".layer"))return;let e=U(t).closest("[data-act]");e?Mt[e.dataset.act]&&Mt[e.dataset.act](e.dataset.id,e):I(!1)},!0)}function Pt(){document.addEventListener("keydown",t=>{let e=[...document.querySelectorAll(".layer:not(.closing)")].pop();if(t.key==="Escape"&&e){e.dismiss();return}if(t.key==="Escape"){I(!1);return}if(U(t).closest("input, select, textarea"))return;let o=t.key.toLowerCase();if((t.ctrlKey||t.metaKey)&&(o==="z"||o==="y")){t.preventDefault();let n=o==="y"||t.shiftKey;(n?Yt():R())&&D(n?"Redone":"Undone")}else if(!e&&$.tab==="history"&&(o==="arrowleft"||o==="arrowright")){let n=h(`[data-act="month"][data-id="${o==="arrowleft"?-1:1}"]`);n&&!n.disabled&&n.click()}})}var c=null;function Xt(){document.addEventListener("touchstart",t=>{if(t.touches.length>1){Rt();return}let e=U(t).closest(".habit");if(!e||U(t).closest(".del"))return;let o=t.touches[0];c={row:e,sx:o.clientX,sy:o.clientY,cy:o.clientY,scroll0:scrollY,active:!1,timer:0},$.edit&&U(t).closest(".grip")?_t():c.timer=setTimeout(()=>{I(!0),_t()},420)},{passive:!0}),document.addEventListener("touchmove",t=>{if(!c)return;let e=t.touches[0];if(!c.active){Math.hypot(e.clientX-c.sx,e.clientY-c.sy)>10&&Rt();return}t.preventDefault(),c.cy=e.clientY,Qt()},{passive:!1}),document.addEventListener("touchend",Wt),document.addEventListener("touchcancel",Wt)}function Rt(){c&&!c.active&&(clearTimeout(c.timer),c=null)}function _t(){let t=[...c.row.parentElement.children];c.rows=t,c.index=c.target=t.indexOf(c.row),c.mids=t.map(e=>{let o=e.getBoundingClientRect();return o.top+scrollY+o.height/2}),c.pitch=t.length>1?c.mids[1]-c.mids[0]:c.row.offsetHeight,c.active=!0,document.body.classList.add("dragging"),c.row.classList.add("lifted"),c.row.style.transform="scale(1.03)",tt(1/0),Zt()}function Qt(){let t=c.cy+scrollY-(c.sy+c.scroll0);c.row.style.transform=`translateY(${t}px) scale(1.03)`;let e=c.mids[c.index]+t,o=c.pitch/2,n=0;c.mids.forEach((s,a)=>{(a<c.index?e>s+o:a>c.index&&e>s-o)&&n++}),c.target=n,c.rows.forEach((s,a)=>{if(a===c.index)return;let i=a>c.index&&a<=n?-c.pitch:a>=n&&a<c.index?c.pitch:0;s.style.transform=i?`translateY(${i}px)`:""})}function Zt(){if(!c||!c.active)return;let t=90,e=innerHeight-140,o=c.cy<t?-Math.ceil((t-c.cy)/8):c.cy>e?Math.ceil((c.cy-e)/8):0;o&&(scrollBy(0,o),Qt()),c.raf=requestAnimationFrame(Zt)}function Wt(){if(c){if(clearTimeout(c.timer),c.active){let{row:t,index:e,target:o,pitch:n,rows:s}=c;cancelAnimationFrame(c.raf),t.style.transition="transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s",t.style.transform=`translateY(${(o-e)*n}px)`,t.classList.remove("lifted"),setTimeout(()=>{if(document.body.classList.remove("dragging"),o!==e){let a=s.map(b=>C(b.dataset.id)),[i]=a.splice(e,1);a.splice(o,0,i),r.habits=i.kind==="build"?[...a,...G("break")]:[...G("build"),...a],E()}y()},200),tt(Date.now()+450)}c=null}}Kt();Pt();Xt();y();qt();zt();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__painted=!0}));})();\n'}<\/script>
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
