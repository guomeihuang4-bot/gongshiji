/* =====================================================================
   算法层：工资周期 / 各工种独立结算
   ===================================================================== */

/** 工资周期（全局一个周期设置） */
function cycleRange(y, m) {
  const sd = clamp(Math.round(state.cycleStartDay || 1), 1, 28);
  let start, end;
  if (sd === 1) {
    // 自然月：1 号到月底
    start = new Date(y, m, 1);
    end = new Date(y, m + 1, 0);
  } else {
    // 非自然月：本月 sd 号 ～ 下月 sd-1 号（例如 2号 - 下月1号）
    start = new Date(y, m, sd);
    end = new Date(y, m + 1, sd - 1);
  }
  const dates = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard++ < 40) {
    dates.push(ymd(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  const natural = sd === 1;
  const label = natural
    ? `${y}年${m + 1}月`
    : `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日 - ${end.getMonth() + 1}月${end.getDate()}日`;
  return { start, end, dates, natural, label, y, m, sd };
}

/** 某一天属于哪个月份的工资周期（返回 {y, m}） */
function showTodayCycle() {
  const {y, m} = cycleMonthOf(todayKey());
  month = new Date(y, m, 1);
}
function cycleMonthOf(k) {
  const d = parseD(k);
  const sd = clamp(Math.round(state.cycleStartDay || 1), 1, 28);
  let y = d.getFullYear(), m = d.getMonth();
  if (sd > 1 && d.getDate() < sd) {
    const p = new Date(y, m - 1, 1);
    y = p.getFullYear(); m = p.getMonth();
  }
  return { y, m };
}

/** 周期内应出勤天数（按计薪日期类型） */
function payDaysInCycle(cyc, kind) {
  kind = kind || state.active;
  let n = 0;
  for (const k of cyc.dates) if (!isOffDay(k, kind)) n++;
  return n;
}

/** 正式工小时工资（按周期算；自定义优先） */
function hourlyRateFor(kind, cyc) {
  const s = state.data[kind || 'regular'].settings;
  if (s.hourlyRate && s.hourlyRate > 0) return s.hourlyRate;
  const div = s.daysPerMonth * s.hoursPerDay;
  return div > 0 ? s.baseSalary / div : 0;
}


/** 单日所属自然月的周期 */
function cycleOfDay(k) {
  const {y, m} = cycleMonthOf(k);
  return cycleRange(y, m);
}

/** 单日时薪（按该日所在自然月） */
function hourlyRateOfDay(k) {
  return rateOf(ruleOf(state.data.regular.records[k]));
}

/** 当前查看月份对应的周期（编辑器计算提示用） */
function currentCycle() {
  return cycleRange(month.getFullYear(), month.getMonth());
}

/* ---------------- 单日工资 ---------------- */
// 按记录保留工价。月薪取周期中最早一笔的标准，逐日计算加班。
function ruleOf(rec) { return rec?.payRule || state.data.regular.settings; }
function editRule(){return ruleOf(state.data.regular.records[editingKey]||state.data.regular.plans?.[editingKey]);}
function snapshot(s){
  const {baseSalary,daysPerMonth,hoursPerDay,hourlyRate,mulWeekday,mulWeekend,mulHoliday}=s;
  return {baseSalary,daysPerMonth,hoursPerDay,hourlyRate,mulWeekday,mulWeekend,mulHoliday};
}
function freezeOld(book){
  const w=book.data.regular, conflicts=[];
  function freeze(k,v){
    if(!v || v.payRule)return;
    const rule=v.payRule=snapshot(w.settings);
    const implicit=v.regularHours==null;
    if(WORK_SHIFTS.includes(v.shift) && implicit)v.regularHours=isRest(k)?0:Math.min(rule.hoursPerDay,24-v.otHours);
    const h=v.regularHours ?? (isRest(k)?0:rule.hoursPerDay);
    if(h+v.otHours>24+1e-8 && v.regularHours!=null)throw Error(k+' 总工时超过24小时');
    if(h>rule.hoursPerDay || h+v.otHours>24+1e-8 || implicit && h+v.otHours===24 && h<rule.hoursPerDay && !isRest(k)){
      rule.hoursPerDay=Math.max(.5,v.regularHours ?? (24-v.otHours));
      if(v.regularHours==null)v.regularHours=24-v.otHours;
      conflicts.push(k);
    }
  }
  function isRest(k){return book.overrides[k]?book.overrides[k]!=='workday':autoType(k)!=='workday';}
  for(const rows of [w.records,w.plans||{}])for(const [k,v] of Object.entries(rows))freeze(k,v);
  for(const c of w.lastBatch?.changes||[])for(const v of [...c.before,...c.after])freeze(c.k,v);
  return [...new Set(conflicts)];
}
function rateOf(s){return s.hourlyRate || s.baseSalary/(s.daysPerMonth*s.hoursPerDay);}
function normalOf(k,v){return v.regularHours ?? (isOffDay(k)?0:ruleOf(v).hoursPerDay);}
function absenceRate(k,v,cyc){
  const c=cyc||cycleOfDay(k);
  if(!monthPeek("regular",c.y+"-"+pad(c.m+1)).prorate)return rateOf(ruleOf(v));
  const s=ruleOf(c.dates.map(d=>state.data.regular.records[d]).find(Boolean)||v);
  return s.baseSalary/Math.max(1,payDaysInCycle(c,'regular'))/ruleOf(v).hoursPerDay;
}
function fullDayHours() { return state.data.regular.settings.hoursPerDay; }

/** 加班倍率档位：wd=平时 / we=周末 / hd=节假日 */
const OT_KEYS = ['wd', 'we', 'hd'];
const OT_LABEL = { wd: '平时', we: '休息日', hd: '节假日' };
const OT_MULKEY = { wd: 'mulWeekday', we: 'mulWeekend', hd: 'mulHoliday' };

/** 某档在正式工设置里的倍率 */
function otMul(key, s) {
  s = s || state.data.regular.settings;
  return num(s[OT_MULKEY[key]], 1, 0, 10);
}

/** 某天的法定档位（由日类型决定） */
function legalOtKey(k) {
  const t = overtimeDateType(k);
  return t === 'holiday' ? 'hd' : t === 'weekend' ? 'we' : 'wd';
}

/** 把一条记录的加班拆成分段 [{key,h,mul}]；未拆分时整天按法定档 */
function otPartsOf(k, rec) {
  if (!rec) return [];
  const ot = num(rec.otHours, 0, 0, 24);
  if (ot <= 0) return [];
  const s=ruleOf(rec);
  if (Array.isArray(rec.otSplit)) {
    const parts = [];
    OT_KEYS.forEach((key, i) => {
      const h = num(rec.otSplit[i], 0, 0, 24);
      if (h > 0) parts.push({ key, h, mul: otMul(key, s) });
    });
    return parts;
  }
  const key = legalOtKey(k);
  return [{ key, h: ot, mul: otMul(key, s) }];
}

/** 正式工当天的加班费（按实际拆分） */
function regularDayOtPay(k, rec) {
  if (!rec) return 0;
  const hr = rateOf(ruleOf(rec));
  return round2(sum(otPartsOf(k, rec).map(p => p.h * p.mul)) * hr);
}

// 正班留空按日期类型确定默认值。
function regularHoursError(normal, overtime, full = fullDayHours()) {
  const hours = normal ?? full;
  if (hours > full) return `正班最多 ${full} 小时，请将超出的 ${Number((hours - full).toPrecision(12))} 小时填入加班`;
  if (hours + overtime > 24 + 1e-8) return '正班和加班合计不能超过 24 小时';
  return '';
}

function regularShortHours(rec,k) {
  return isOffDay(k)?0:Math.max(0,ruleOf(rec).hoursPerDay-normalOf(k,rec));
}

/** 正式工当天除底薪外的增减（加班费 / 缺勤扣款 / 事假扣款） */
function regularDayWage(k, rec, cyc) {
  if (!rec) return 0;
  if (rec.shift === '休息' || rec.shift === '病假') return 0;
  const hr = absenceRate(k,rec,cyc);
  if (rec.shift === '事假') {
    return isOffDay(k, 'regular') ? 0 : -round2(ruleOf(rec).hoursPerDay * hr);
  }
  const short = regularShortHours(rec,k);
  return round2(regularDayOtPay(k, rec) - short * hr);
}

// 临时工统一按天四舍五入到分。消除乘法在半分附近产生的浮点尾差。
function tempDayCents(rec, rate = rec?.rate) {
  if (!rec || rec.shift === '休息') return 0;
  const cents = num(rec.hours, 0, 0, 24) * num(rate, 0, 0, 1e6) * 100;
  return Math.round(Number(cents.toPrecision(15)));
}
function tempDayWage(rec) { return tempDayCents(rec) / 100; }

// 单价可能包含厘。保留原单价精度，合计金额仍按分显示。
function unitPrice(value) {
  const n = Number(value) || 0;
  return n === round2(n) ? money(n) : '¥' + String(n);
}
function pieceAverage(st) {
  if (!st.count) return '0';
  return st.averageRate.toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:6, useGrouping:false});
}

/** 计件当天工资 */
function pieceDayWage(rec) {
  if (!rec || !Array.isArray(rec.items)) return 0;
  return round2(sum(rec.items.map(it => num(it.qty, 0, 0, 1e6) * num(it.rate, 0, 0, 1e6))));
}

function pieceDayQty(rec) {
  if (!rec || !Array.isArray(rec.items)) return 0;
  return round2(sum(rec.items.map(it => num(it.qty, 0, 0, 1e6))));
}

function hasSiteWork(rec) {
  if (rec.type !== 'work' || rec.unit === 'rest') return false;
  return (rec.unit === 'day' ? rec.units : rec.hours) > 0 || rec.otHours > 0 || rec.pkgQty > 0;
}

/** 工地当天「干活」收入（点工 + 小时 + 包工 + 加班）；借支/结算单独统计 */
function siteDayWage(rec) {
  if (!rec || rec.type !== 'work' || rec.unit === 'rest') return 0;
  let v = 0;
  if (rec.unit === 'day') v += num(rec.units, 0, 0, 30) * num(rec.dayRate, 0, 0, 1e6);
  else if (rec.unit === 'hour') v += num(rec.hours, 0, 0, 24) * num(rec.hourRate, 0, 0, 1e6);
  v += num(rec.pkgQty, 0, 0, 1e6) * num(rec.pkgRate, 0, 0, 1e6);
  v += num(rec.otHours, 0, 0, 24) * num(rec.otRate, 0, 0, 1e6);
  return round2(v);
}

/** 通用单日金额（用于日历与明细显示） */
function dayWage(k, rec, kind, cyc) {
  kind = kind || state.active;
  if (!rec) return 0;
  if (kind === 'regular') return regularDayWage(k, rec, cyc);
  if (kind === 'temp') return tempDayWage(rec);
  if (kind === 'free') return rec.amount;
  if (kind === 'piece') return pieceDayWage(rec);
  return siteDayWage(rec);
}

/** 单日描述（明细列表用） */
function dayDesc(rec, kind,k) {
  kind = kind || state.active;
  if (!rec) return '未记录';
  if (kind === 'free') return '自定义金额';
  if (kind === 'regular') {
    if (!WORK_SHIFTS.includes(rec.shift)) return rec.shift;
    const short = k?regularShortHours(rec,k):0;
    let s = rec.shift + ' · 加班 ' + num(rec.otHours, 0, 0, 24) + ' 小时';
    if (Array.isArray(rec.otSplit)) {
      const txt = OT_KEYS.map((key, i) => rec.otSplit[i] > 0 ? OT_LABEL[key] + round2(rec.otSplit[i]) + 'h' : '').filter(Boolean).join(' + ');
      if (txt) s += '（' + txt + '）';
    }
    if (short > 0) s += ' · 正班缺 ' + short + ' 小时';
    return s;
  }
  if (kind === 'temp' && rec.shift === '休息') return '休息';
  if (kind === 'temp') return `${rec.shift} · ${num(rec.hours, 0, 0, 24)} 小时 × ${unitPrice(rec.rate)}`;
  if (kind === 'piece') {
    const rows = (rec.items || []).filter(it => it.qty > 0);
    const n = rows.length, q = pieceDayQty(rec);
    if (!n) return '计件';
    if (n === 1) return `${rows[0].name || '计件'} ${rows[0].qty}${state.data.piece.settings.unit} × ${unitPrice(rows[0].rate)}`;
    return `${n} 项 · 共 ${q}${state.data.piece.settings.unit}`;
  }
  if (rec.type === 'borrow') return '借支 ' + money(rec.amount);
  if (rec.type === 'settle') return '结算 ' + money(rec.amount);
  if (rec.unit === 'rest') return '休息';
  if (!hasSiteWork(rec)) return rec.note?.trim() ? '仅备注' : '未填工量';
  let parts = [];
  if (rec.unit === 'day' && rec.units > 0) parts.push(`${num(rec.units, 0, 0, 30)} 个工 × ${money(rec.dayRate)}`);
  else if (rec.unit === 'hour' && rec.hours > 0) parts.push(`${num(rec.hours, 0, 0, 24)} 小时 × ${money(rec.hourRate)}`);
  if (num(rec.otHours, 0, 0, 24) > 0) parts.push(`加班 ${num(rec.otHours, 0, 0, 24)} 小时`);
  if (num(rec.pkgQty, 0, 0, 1e6) > 0) parts.push(`包工 ${num(rec.pkgQty)} × ${money(rec.pkgRate)}`);
  return parts.join(' · ');
}

/* ---------------- 周期结算 ---------------- */
function monthPeek(kind, mk) {
  return state.data[kind].monthly[mk] || defaultMonthlySeed(kind);
}

function cycleStats(y, m, kind) {
  kind = kind || state.active;
  const cyc = cycleRange(y, m);
  const mk = y + '-' + pad(m + 1);
  const mon = monthPeek(kind, mk);
  const dedTotal = round2(sum(mon.deductions.map(i => num(i.amount, 0, 0, 1e7))));
  const alwTotal = round2(sum(mon.allowances.map(i => num(i.amount, 0, 0, 1e7))));
  const shiftCount = {};
  ALL_SHIFTS.forEach(s => shiftCount[s] = 0);

  let hasAny = false, attendance = 0;
  const st = {
    kind, cyc, mk, deductions: mon.deductions, allowances: mon.allowances,
    dedTotal, alwTotal, shiftCount, hasAny, attendance
  };

  if (kind === 'regular') {
    const s=ruleOf(cyc.dates.map(k=>state.data.regular.records[k]).find(Boolean));
    let base = 0, baseFull = 0, baseProrated = false, otPayGross = 0, leaveDeduct = 0, shortDeduct = 0;
    let workDays = 0, otHours = 0, otSplitDays = 0, otLegalPay = 0;
    const otRaw = { wd: 0, we: 0, hd: 0 };
    const hr=rateOf(s), segments=[], reference=[];

    for (const k of cyc.dates) {
      const rec = state.data.regular.records[k];
      if (!rec) continue;
      const rule=ruleOf(rec), rate=rateOf(rule);
      hasAny = true;
      shiftCount[rec.shift] = (shiftCount[rec.shift] || 0) + 1;
      if (WORK_SHIFTS.includes(rec.shift)) {
        attendance++;
        workDays++;
        const ot = num(rec.otHours, 0, 0, 24);
        const parts = otPartsOf(k, rec);
        parts.forEach(p=>{otRaw[p.key]+=p.h;segments.push({...p,rate,eligible:legalOtKey(k)==='we' && p.key==='we'});});
        otPayGross+=sum(parts.map(p=>p.h*p.mul))*rate;

        otHours += ot;
        if (Array.isArray(rec.otSplit)) otSplitDays++;
        const key=legalOtKey(k);
        reference.push({key,h:ot,mul:otMul(key,rule),rate,eligible:key==='we'});
        shortDeduct+=regularShortHours(rec,k)*absenceRate(k,rec,cyc);

      } else if (rec.shift === '事假' && !isOffDay(k, 'regular')) {
        leaveDeduct+=rule.hoursPerDay*absenceRate(k,rec,cyc);
      }
    }

    // 调休抵扣：默认从低倍率开始扣（先抵便宜的加班），也可改成从高倍率扣
    const leaveHours = num(mon.leaveHours, 0, 0, 744);
    const leaveOrder = mon.leaveOrder === 'high' ? 'high' : 'low';
    function settle(parts,sim){
      const leaved={wd:0,we:0,hd:0},pay={wd:0,we:0,hd:0};
      let left=leaveHours;
      for(const p of parts.sort((a,b)=>(a.mul-b.mul)*(leaveOrder==='high'?-1:1))){
        const take=sim||p.eligible?Math.min(left,p.h):0;
        left=Math.max(0,left-take);
        leaved[p.key]+=take;
        pay[p.key]+=(p.h-take)*p.mul*p.rate;
      }
      return {leaved,pay,total:round2(sum(Object.values(pay))),left:round2(left)};
    }
    const {leaved,pay,total:otPay,left:leaveExcess}=settle(segments,mon.simulate);
    otLegalPay=settle(reference,false).total;
    const leaveApplied=round2(leaveHours-leaveExcess);
    for(const key of OT_KEYS)otRaw[key]-=leaved[key];
    const otWeekday=round2(otRaw.wd),otWeekend=round2(otRaw.we),otHoliday=round2(otRaw.hd);
    const payWeekday=round2(pay.wd),payWeekend=round2(pay.we),payHoliday=round2(pay.hd);

    baseFull = hasAny ? s.baseSalary : 0;
    base = baseFull;
    // 结算本月：底薪只按「记过的应出勤日」折算，没记的日子不发底薪。
    // 与自然月/非自然月无关——直接数这个工资周期里已记录的日子。
    let recordedDays = 0;
    if (mon.prorate) {
      for (const k of cyc.dates) {
        if (isOffDay(k, 'regular')) continue;      // 休息日不在计薪天数里
        const rec = state.data.regular.records[k];
        if (!rec) continue;
        if (rec.shift === '休息') continue;        // 工作日记「休息」不发底薪
        recordedDays++;
        // 事假 / 病假照常计入，事假的扣款在后面单独减，避免双扣
      }
      const payDays = payDaysInCycle(cyc, 'regular');
      base = round2(baseFull * Math.min(recordedDays, payDays) / Math.max(1, payDays));
      baseProrated = true;
    }
    const baseDeduct = round2(leaveDeduct + shortDeduct);
    Object.assign(st, {
      hourlyRate: hr, base, baseFull, baseProrated, recordedDays,
      otPay: round2(otPay), otPayGross: round2(otPayGross),
      daysPerMonth:s.daysPerMonth,simulate:!!mon.simulate,otLegalPay: round2(otLegalPay),
      otLoss: round2(otLegalPay - otPay),
      leaveCut: round2(otPayGross - otPay),
      leaveHours, leaveOrder, leaveApplied, leaveExcess,
      leaveParts: leaved,
      otSplitDays,
      rawOtParts: { wd: round2(otRaw.wd + leaved.wd), we: round2(otRaw.we + leaved.we), hd: round2(otRaw.hd + leaved.hd) },
      leaveDeduct: round2(leaveDeduct), shortDeduct: round2(shortDeduct), baseDeduct,
      workDays, otHours: round2(otHours), otWeekday, otWeekend, otHoliday,
      payWeekday, payWeekend, payHoliday,
      net: round2(base + otPay + alwTotal - baseDeduct - dedTotal),
      payDays: payDaysInCycle(cyc, 'regular')
    });
    st.hasAny = hasAny;
    st.attendance = attendance;
    return st;
  }

  if (kind === 'temp') {
    const s = state.data.temp.settings;
    const rateOut = num(s.rateOut, 0, 0, 1e6);
    let cents = 0, hours = 0, outCents = 0;
    for (const k of cyc.dates) {
      const rec = state.data.temp.records[k];
      if (!rec) continue;
      hasAny = true;
      shiftCount[rec.shift] = (shiftCount[rec.shift] || 0) + 1;
      if (rec.shift === '休息') continue;
      const h = num(rec.hours, 0, 0, 24);
      if (h > 0) attendance++;
      const daily = tempDayCents(rec);
      cents += daily;
      outCents += rateOut > 0 ? tempDayCents(rec, rateOut) : daily;
      hours += h;
    }
    Object.assign(st, {
      pay: cents / 100, hours: round2(hours),
      rateOut, payOut: outCents / 100, gap: (outCents - cents) / 100,
      net: round2(cents / 100 + alwTotal - dedTotal)
    });
    st.hasAny = hasAny;
    st.attendance = attendance;
    return st;
  }

  if (kind === 'free') {
    const amounts = cyc.dates.map(k => state.data.free.records[k]).filter(Boolean).map(r => r.amount);
    const pay = round2(sum(amounts)), days = amounts.length;
    return Object.assign(st, {
      pay, attendance: days, hasAny: days > 0, peak: Math.max(0, ...amounts),
      average: days ? round2(pay / days) : 0, net: round2(pay + alwTotal - dedTotal)
    });
  }

  if (kind === 'piece') {
    let pay = 0, qty = 0, count = 0;
    const byItem = Object.create(null);
    for (const k of cyc.dates) {
      const rec = state.data.piece.records[k];
      if (!rec?.items?.some(it => it.qty > 0)) continue;
      hasAny = true;
      attendance++;
      count++;
      const dayAmount=pieceDayWage(rec);
      pay+=dayAmount;
      let cumulative=0;
      if (Array.isArray(rec.items)) {
        rec.items.forEach(it => {
          const q = num(it.qty, 0, 0, 1e6), r = num(it.rate, 0, 0, 1e6);
          if (!q) return;

          qty += q;
          const nm = it.name || '未命名';
          const item = byItem[nm] = byItem[nm] || { qty: 0, pay: 0, rates: Object.create(null) };
          item.qty += q;
          const previousAmount=round2(cumulative);
          cumulative+=q*r;
          item.pay=round2(item.pay+round2(cumulative)-previousAmount);
          item.rates[r] = (item.rates[r] || 0) + q;
        });
      }
    }
    const base = hasAny ? state.data.piece.settings.baseSalary : 0;
    Object.assign(st, {
      base, pay: round2(pay), qty: round2(qty), count, byItem, averageRate: qty ? pay / qty : 0,
      net: round2(base + pay + alwTotal - dedTotal)
    });
    st.hasAny = hasAny;
    st.attendance = attendance;
    return st;
  }

  // site
  const ss = state.data.site.settings;
  const dOut = num(ss.dayRateOut, 0, 0, 1e6);
  const hOut = num(ss.hourRateOut, 0, 0, 1e6);
  const oOut = num(ss.otRateOut, 0, 0, 1e6);
  let dayPay = 0, hourPay = 0, pkgPay = 0, otPay = 0, borrow = 0, settle = 0, units = 0, hours = 0, pkgQty = 0;
  let dayPayOut = 0, hourPayOut = 0, otPayOut = 0;
  let workDays = 0;
  for (const k of cyc.dates) {
    const rec = state.data.site.records[k];
    if (!rec) continue;
    hasAny = true;
    if (rec.type === 'borrow') { borrow += num(rec.amount, 0, 0, 1e7); continue; }
    if (rec.type === 'settle') { settle += num(rec.amount, 0, 0, 1e7); continue; }
    if (!hasSiteWork(rec)) continue;
    workDays++;
    attendance++;
    if (rec.unit === 'day') {
      const u = num(rec.units, 0, 0, 30), r = num(rec.dayRate, 0, 0, 1e6);
      dayPay += u * r; dayPayOut += u * (dOut > 0 ? dOut : r); units += u;
    } else if (rec.unit === 'hour') {
      const h = num(rec.hours, 0, 0, 24), r = num(rec.hourRate, 0, 0, 1e6);
      hourPay += h * r; hourPayOut += h * (hOut > 0 ? hOut : r); hours += h;
    }
    pkgPay += num(rec.pkgQty, 0, 0, 1e6) * num(rec.pkgRate, 0, 0, 1e6);
    pkgQty += num(rec.pkgQty, 0, 0, 1e6);
    const oh = num(rec.otHours, 0, 0, 24), or = num(rec.otRate, 0, 0, 1e6);
    otPay += oh * or; otPayOut += oh * (oOut > 0 ? oOut : or);
  }
  const gross = round2(dayPay + hourPay + pkgPay + otPay);
  const grossOut = round2(dayPayOut + hourPayOut + pkgPay + otPayOut);
  Object.assign(st, {
    dayPay: round2(dayPay), hourPay: round2(hourPay), pkgPay: round2(pkgPay), otPay: round2(otPay),
    grossOut, gap: round2(grossOut - gross), outEnabled: (dOut > 0 || hOut > 0 || oOut > 0),
    borrow: round2(borrow), settle: round2(settle), units: round2(units), hours: round2(hours), pkgQty: round2(pkgQty),
    workDays, gross,
    net: round2(gross + alwTotal - dedTotal - borrow - settle),
    unpaid: round2(gross + alwTotal - dedTotal - borrow - settle)
  });
  st.hasAny = hasAny;
  st.attendance = attendance;
  return st;
}

/** 某工种某自然年的总收入（按 12 个周期） */

/** 某工种某年逐月净收入（画小柱状图用） */
function yearMonths(y, kind) {
  const out = [];
  for (let m = 0; m < 12; m++) out.push(cycleStats(y, m, kind).net);
  return out;
}
