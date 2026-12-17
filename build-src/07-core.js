/* =====================================================================
   工时记 v1.1 · 完全离线 · 主程序（键盘模块内嵌）
   （源码分区：核心 / 节假日 / 算法 / 渲染 / 编辑器 / 键盘 / 设置 / 事件）
   ===================================================================== */

/* ==================== 基础工具 ==================== */
const $ = id => document.getElementById(id);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = k => new Date(k + 'T12:00:00');
const todayKey = () => ymd(new Date());
const round2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const clamp = (n, a, b) => n < a ? a : n > b ? b : n;
const sum = arr => arr.reduce((a, b) => a + b, 0);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, def, min, max) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return clamp(n, min === undefined ? -Infinity : min, max === undefined ? Infinity : max);
};
const money = n => {
  const v = round2(Number(n) || 0);
  const neg = v < 0;
  const s = '¥' + Math.abs(v).toLocaleString('zh-CN', { minimumFractionDigits: Math.abs(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return (neg ? '-' : '') + s;
};
const moneyPlain = n => {
  const v = round2(Number(n) || 0);
  return Math.abs(v).toLocaleString('zh-CN', { minimumFractionDigits: Math.abs(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
};
const WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];
const MONTH_KEY = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);

/* ==================== 常量 ==================== */
const APP_VERSION = '1.1';
const STORE_V3 = 'gongshi_v3';
const STORE_V2 = 'gongshi_v2';
const STORE_THEME = 'gongshi_bg';

const WORKER_ORDER = ['regular', 'temp', 'piece', 'site', 'free'];
const WORKER_META = {
  regular: { name: '正式工', short: '正式工', accent: 'blue' },
  temp: { name: '临时工', short: '临时工', accent: 'orange' },
  piece: { name: '计件', short: '计件', accent: 'purple' },
  free: { name: '自由', short: '自由', accent: 'blue' },
  site: { name: '工地', short: '工地', accent: 'green' }
};
const WORK_SHIFTS = ['白班', '早班', '中班', '晚班', '夜班'];
const LEAVE_SHIFTS = ['休息', '事假', '病假'];
const ALL_SHIFTS = WORK_SHIFTS.concat(LEAVE_SHIFTS);
const SHIFT_CLASS = {
  白班: 'sh-white', 早班: 'sh-morning', 中班: 'sh-noon', 晚班: 'sh-evening', 夜班: 'sh-night',
  休息: 'sh-rest', 事假: 'sh-leave', 病假: 'sh-sick'
};
const TYPE_LABEL = { holiday: '节假日', weekend: '休息日', workday: '工作日', off: '休息日', work: '上班日' };

/* 背景预设：id / 名称 / CSS 背景 */
const BG_PRESETS = [
  { id: 'default', name: '经典白', css: 'linear-gradient(180deg,#f4f6fa 0%,#eef2f8 100%)' },
  { id: 'sky', name: '晴空蓝', css: 'linear-gradient(180deg,#eaf3ff 0%,#f6faff 58%,#eef4ff 100%)' },
  { id: 'mint', name: '薄荷绿', css: 'linear-gradient(160deg,#e9f8f0 0%,#f5fbf8 55%,#e8f4ee 100%)' },
  { id: 'peach', name: '暖桃橙', css: 'linear-gradient(160deg,#fff1e8 0%,#fff8f3 55%,#ffeadf 100%)' },
  { id: 'lilac', name: '淡紫', css: 'linear-gradient(160deg,#f2edff 0%,#faf8ff 55%,#eee8ff 100%)' },
  { id: 'night', name: '深蓝夜', css: 'linear-gradient(160deg,#243b63 0%,#1a2a48 60%,#16233c 100%)' },
  { id: 'paper', name: '牛皮纸', css: 'linear-gradient(160deg,#f6f0e4 0%,#fbf7ef 60%,#f1e9d8 100%)' },
  { id: 'grad', name: '青蓝渐变', css: 'linear-gradient(150deg,#e6f2ff 0%,#f2fbff 40%,#e8f7f4 100%)' }
];

/* 工种默认记录/设置 */


// 从周日到周六，1 只表示在空白日期右上角显示“休”。
const REST_MARK_PRESETS = [
  { name:'双休', days:[1,0,0,0,0,0,1] },
  { name:'单休', days:[1,0,0,0,0,0,0] },
  { name:'不标记', days:[0,0,0,0,0,0,0] }
];
function calendarMarksFrom(s = {}) {
  const marks = s.calendarMarks;
  // 旧版选中的是上班日，迁移时只取反作为显示偏好，不生成日期覆盖或出勤。
  const week = s.workWeek;
  const days = Array.isArray(marks?.days) && marks.days.length === 7
    ? marks.days.map(v => v ? 1 : 0)
    : Array.isArray(week) && week.length === 7
      ? week.map(v => v ? 0 : 1) : REST_MARK_PRESETS[0].days.slice();
  return {
    days,
    holiday: (marks?.holiday ?? s.followHoliday) !== false,
    makeup: (marks?.makeup ?? s.followMakeup) !== false
  };
}

function defaultWorkerSettings(kind) {
  const common = { calendarMarks: calendarMarksFrom() };
  if (kind === 'regular') {
    return Object.assign(common, {
      baseSalary: 0,               // 月薪
      daysPerMonth: 21.75,         // 每月计薪天数
      autoDays: false,             // 固定按 daysPerMonth 计薪
      hoursPerDay: 8,              // 每天标准工时
      hourlyRate: null,            // 自定义小时工资（null=自动）
      mulWeekday: 1.5,
      mulWeekend: 2,
      mulHoliday: 3
    });
  }
  if (kind === 'temp') {
    return Object.assign(common, { rate: 0, rateOut: 0, defaultHours: 8, defaultShift: '白班' });
  }
  if (kind === 'free') return common;
  if (kind === 'piece') {
    return Object.assign(common, { baseSalary: 0, items: [{ name: '', rate: 0 }], unit: '件' });
  }
  return Object.assign(common, {
    dayRate: 0, hourRate: 0, otRate: 0, packageRate: 0,
    dayRateOut: 0, hourRateOut: 0, otRateOut: 0,
    hoursPerDay: 8
  });
}

function defaultMonthlySeed(kind) {
  const leave = { leaveHours: 0, leaveOrder: 'low' };
  if (kind === 'regular') {
    return Object.assign(leave, {
      deductions: [{ name: '社保', amount: 0 }, { name: '公积金', amount: 0 }, { name: '个人所得税', amount: 0 }],
      allowances: []
    });
  }
  if (kind === 'temp') {
    return Object.assign(leave, { deductions: [{ name: '保险', amount: 0 }], allowances: [] });
  }
  return Object.assign(leave, { deductions: [], allowances: [] });
}

function defaultState() {
  const data = {};
  WORKER_ORDER.forEach(k => {
    data[k] = { settings: defaultWorkerSettings(k), records: {}, monthly: {} };
  });
  return {
    v: 3,
    active: 'regular',
    cycleStartDay: 1,
    data,
    overrides: {},
    timer: null,
    sound: true,
    createdAt: Date.now()
  };
}

function defaultTheme() {
  return {
    preset: 'default',   // 内置配色
    image: '',           // 照片（dataURL）
    dim: 0.18,           // 壁纸压暗（0~0.75）
    cardAlpha: 0.86,     // 卡片不透明度（照片 0~1，配色 0.1~1）
    blurPx: 0,           // 壁纸模糊（0~20px）
    fit: 'cover'         // 铺满 / 完整
  };
}

let state = defaultState();
let theme = defaultTheme();
let view = 'calendar';
let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let storageOK = true;
let corruptRaw = null;
let loadedJSON = null;
let concurrentChange = false;
let themeSaved = true;
let booted = false;

/* ==================== 存储 ==================== */
function storageWarn() {
  const el = $('storageWarning');
  if (!el) return;
  if (storageOK && themeSaved) { el.hidden = true; return; }
  el.hidden = false;
  if (concurrentChange) {
    el.textContent = '其他页面已更改记录。已暂停写入，请先导出本页备份，再重新打开。';
    return;
  }
  if (storageOK && !themeSaved) { el.textContent = '壁纸未保存，请换一张较小的图片。'; return; }
  el.textContent = corruptRaw !== null
    ? '本地数据读取异常，已暂停写入以保护原数据。请先用「导出备份」保留原文。'
    : '存储空间不可用，记录可能无法保存。请检查是否是隐私模式或空间已满。';
}

function rawGet(key) {
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.kvGet === 'function') {
      const v = window.AndroidBridge.kvGet(key);
      if (v) return v;
    }
  } catch (e) { }
  try { return localStorage.getItem(key); } catch (e) { }
  return null;
}

function rawSet(key,val){
  const b=window.AndroidBridge;
  try{
    if(typeof b?.kvSet==='function'||typeof b?.kvGet==='function'){
      if(!b.kvSet||!b.kvGet)return false;
      const mirror=localStorage.getItem(key),native=b.kvGet(key);
      if(native && mirror!==null && native!==mirror && mirror!==val){
        if(key===STORE_V3)concurrentChange=true;
        return false;
      }
      if(b.kvSet(key,val)===false||b.kvGet(key)!==val)return false;
      try{localStorage.setItem(key,val);}catch(e){toast('原生已写入，浏览器副本未更新');}
      return true;
    }
    localStorage.setItem(key,val);
    return localStorage.getItem(key)===val;
  }catch(e){return false;}
}

let persistTimer = 0;
function persist(now) {
  clearTimeout(persistTimer);
  if (corruptRaw !== null) { storageOK = false; storageWarn(); return false; }
  if (!now) {

    persistTimer = setTimeout(() => persist(true), 160);
    return true;
  }
  let json;
  try { json = JSON.stringify(state); } catch (e) { storageOK = false; storageWarn(); return false; }
  concurrentChange = rawGet(STORE_V3) !== loadedJSON;
  storageOK = !concurrentChange && (json === loadedJSON || rawSet(STORE_V3, json));
  if (storageOK) {
    const changed = loadedJSON !== json;
    loadedJSON = json;
    if (changed && booted && reminderPref.enabled && nativeReminder) syncReminder();

  }
  storageWarn();
  return storageOK;
}

// 写入失败时恢复内存中的旧账，保留编辑器里的输入，允许重试。
function commitChange(change) {
  const previous = state;
  state = JSON.parse(JSON.stringify(previous));
  try {
    change();
    if (persist(true)) return true;
  } catch (e) {
    state = previous;
    throw e;
  }
  state = previous;
  return false;
}
function saveError() {
  return concurrentChange ? '其他页面已修改记录，请备份后重新打开'
    : corruptRaw !== null ? '原数据异常，请先导出原文备份' : '未保存，请检查本机存储空间后重试';
}

/* 读入并清理 */
function cleanRecord(kind, v) {
  if (!v || typeof v !== 'object') return null;
  const note = String(v.note == null ? '' : v.note).slice(0, 200);
  if (kind === 'regular') {
    const shift = ALL_SHIFTS.includes(v.shift) ? v.shift : '白班';
    let otSplit = null;
    if (Array.isArray(v.otSplit)) {
      const arr = v.otSplit.slice(0, 3).map(x => num(x, 0, 0, 24));
      while (arr.length < 3) arr.push(0);
      if (arr.some(x => x > 0)) otSplit = arr;
    }
    let otHours = num(v.otHours, 0, 0, 24);
    // 有拆分时以拆分为准，避免总小时与分档对不上
    if (otSplit) otHours = round2(otSplit[0] + otSplit[1] + otSplit[2]);
    return {
      shift,
      otHours,
      otSplit,
      ...(v.payRule ? {payRule:{...v.payRule}} : {}),
      regularHours: (v.regularHours === null || v.regularHours === undefined) ? null : num(v.regularHours, 8, 0, 24),
      note
    };
  }
  if (kind === 'temp') {
    const shift = ALL_SHIFTS.includes(v.shift) ? v.shift : '白班';
    return {
      shift,
      hours: num(v.hours, 0, 0, 24),
      rate: num(v.rate, 0, 0, 1e6),
      note
    };
  }
  if (kind === 'free') return { amount: round2(num(v.amount, 0, 0, 1e7)), note };
  if (kind === 'piece') {
    const items = Array.isArray(v.items) ? v.items.slice(0, 20).map(it => ({
      name: String((it && it.name) || '').slice(0, 20),
      qty: num(it && it.qty, 0, 0, 1e6),
      rate: num(it && it.rate, 0, 0, 1e6)
    })).filter(it => it.qty > 0 || it.name.trim()) : [];
    return { items, note };
  }
  // site
  const type = ['work', 'borrow', 'settle'].includes(v.type) ? v.type : 'work';
  const unit = ['day', 'hour', 'rest'].includes(v.unit) ? v.unit : 'day';
  return {
    type,
    unit,
    units: num(v.units, type === 'work' ? (unit === 'day' ? 1 : 0) : 0, 0, 30),
    hours: num(v.hours, 0, 0, 24),
    otHours: num(v.otHours, 0, 0, 24),
    dayRate: num(v.dayRate, 0, 0, 1e6),
    hourRate: num(v.hourRate, 0, 0, 1e6),
    otRate: num(v.otRate, 0, 0, 1e6),
    pkgQty: num(v.pkgQty, 0, 0, 1e6),
    pkgRate: num(v.pkgRate, 0, 0, 1e6),
    amount: num(v.amount, 0, 0, 1e7),
    note
  };
}

function cleanItems(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter(i => i && typeof i === 'object')
    .slice(0, 30)
    .map(i => ({ name: String(i.name == null ? '' : i.name).slice(0, 30), amount: num(i.amount, 0, 0, 1e7) }))
    .filter(i => i.name || i.amount);
}

function cleanSettings(kind, s) {
  const d = defaultWorkerSettings(kind);
  if (!s || typeof s !== 'object') return d;
  const common = { calendarMarks: calendarMarksFrom(s) };
  if (kind === 'regular') {
    return Object.assign(common, {
      baseSalary: num(s.baseSalary, 0, 0, 1e8),
      daysPerMonth: num(s.daysPerMonth, 21.75, 1, 31),
      autoDays: false,
      hoursPerDay: num(s.hoursPerDay, 8, 0.5, 24),
      hourlyRate: (s.hourlyRate && Number(s.hourlyRate) > 0) ? num(s.hourlyRate, 0, 0, 1e8) : null,
      mulWeekday: num(s.mulWeekday, 1.5, 0, 10),
      mulWeekend: num(s.mulWeekend, 2, 0, 10),
      mulHoliday: num(s.mulHoliday, 3, 0, 10)
    });
  }
  if (kind === 'temp') {
    return Object.assign(common, {
      rate: num(s.rate, 0, 0, 1e6),
      rateOut: num(s.rateOut, 0, 0, 1e6),
      defaultHours: num(s.defaultHours, 8, 0, 24),
      defaultShift: WORK_SHIFTS.includes(s.defaultShift) ? s.defaultShift : '白班'
    });
  }
  if (kind === 'free') return common;
  if (kind === 'piece') {
    let items = Array.isArray(s.items) ? s.items.slice(0, 30).map(it => ({
      name: String((it && it.name) || '').slice(0, 20),
      rate: num(it && it.rate, 0, 0, 1e6)
    })) : [];
    if (!items.length) items = d.items;
    return Object.assign(common, { baseSalary: num(s.baseSalary, 0, 0, 1e8), items, unit: String(s.unit || '件').slice(0, 6) || '件' });
  }
  return Object.assign(common, {
    dayRate: num(s.dayRate, 0, 0, 1e6),
    hourRate: num(s.hourRate, 0, 0, 1e6),
    otRate: num(s.otRate, 0, 0, 1e6),
    packageRate: num(s.packageRate, 0, 0, 1e6),
    dayRateOut: num(s.dayRateOut, 0, 0, 1e6),
    hourRateOut: num(s.hourRateOut, 0, 0, 1e6),
    otRateOut: num(s.otRateOut, 0, 0, 1e6),
    hoursPerDay: num(s.hoursPerDay, 8, 0.5, 24)
  });
}

/* 工时模板：规则按工种保存。预排班不进入 records，避免混入工资、报表和 CSV。 */
const canSchedule = kind => kind === 'regular' || kind === 'temp';
const scheduleDate = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && ymd(parseD(k)) === k;
const sameSchedule = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const scheduleWeek = ['一','二','三','四','五','六','日'];
const scheduleModes = ['每周循环','周期轮班','自定义循环'];
const scheduleShifts = WORK_SHIFTS.concat('休息');
const scheduleDays = (a,b) => Math.round((parseD(b)-parseD(a))/86400000);
const scheduleCopy = x => JSON.parse(JSON.stringify(x));
function validTemplate(t) {
  const slot = x => x && scheduleShifts.includes(x.shift) && Number.isInteger(x.days) && x.days>0 && x.days<=366 &&
    ['hours','extra'].every(f => x[f]===null || (Number.isFinite(x[f]) && x[f]>=0 && x[f]<=(f==='hours'?24:1e6)));
  return t && typeof t.name==='string' && t.name.length<=24 && t.name.trim() && [0,1,2].includes(t.mode) &&
    scheduleDate(t.anchor) && Array.isArray(t.week) && t.week.length===7 && t.week.every(slot) &&
    Array.isArray(t.phases) && t.phases.length>0 && t.phases.every(slot) &&
    Array.isArray(t.off) && t.off.every(i=>Number.isInteger(i)&&i>=0&&i<7);
}
function readSchedule(kind,src,dst) {
  if (!canSchedule(kind)) return;
  if (Array.isArray(src.templates)) dst.templates=src.templates.filter(validTemplate);
  dst.plans={};
  for(const [k,v] of Object.entries(src.plans||{})) {
    const rec=cleanRecord(kind,v);
    if(scheduleDate(k) && !dst.records[k] && rec) dst.plans[k]=rec;
  }
  const u=src.lastBatch;
  if (u && Array.isArray(u.changes)) {
    const pair = a => Array.isArray(a) && a.length===2 && a.every(r=>r===null || (r && ALL_SHIFTS.includes(r.shift)));
    const changes=u.changes.filter(c=>c && scheduleDate(c.k) && pair(c.before) && pair(c.after))
      .map(c=>({k:c.k,before:c.before.map(r=>cleanRecord(kind,r)),after:c.after.map(r=>cleanRecord(kind,r))}));
    if(changes.length) dst.lastBatch={changes};
  }
}
function scheduleSlot(shift,days=1) { return {shift,days,hours:null,extra:null}; }
function starterTemplates() {
  const base=(name,mode=0,shift='白班',n=7)=>({
    name,mode,anchor:currentCycle().dates[0],off:[],attendance:false,
    week:scheduleWeek.map((_,i)=>scheduleSlot(i<n?shift:'休息')),
    phases:[scheduleSlot('白班',15),scheduleSlot('夜班',15)]
  });
  return [base('正常双休',0,'白班',5),base('半月倒班',1),base('长白班'),base('长夜班',0,'夜班'),
    {...base('上四休二',2),phases:[scheduleSlot('白班',2),scheduleSlot('夜班',2),scheduleSlot('休息',2)]}];
}
function shiftValue(slot,key,kind) {
  const s=state.data[kind].settings;
  return slot[key] ?? (key==='hours' ? (kind==='regular'?s.hoursPerDay:s.defaultHours) : (kind==='regular'?0:s.rate));
}
function templateRecord(slot,kind,note='') {
  const rest=slot.shift==='休息', hours=shiftValue(slot,'hours',kind), extra=shiftValue(slot,'extra',kind);
  return cleanRecord(kind,kind==='regular'
    ? {payRule:snapshot(state.data.regular.settings),shift:slot.shift,regularHours:rest?null:hours,otHours:rest?0:extra,note}
    : {shift:slot.shift,hours:rest?0:hours,rate:extra,note});
}
// 以本地公历逐日推进，按出勤轮换不把额外休息日计入工作阶段。
// 自定义阶段中的“休息”始终按自然日推进，防止停在休息阶段。
function scheduleMap(t,p,kind) {
  const slots={}, firstWork=(t.mode?t.phases:t.week).find(x=>x.shift!=='休息');
  const start=t.mode?t.anchor:p.start;
  let index=0, used=0;
  for(let d=parseD(start),k=start;k<=p.end;d.setDate(d.getDate()+1),k=ymd(d)) {
    const wd=(d.getDay()+6)%7, slot=t.mode?t.phases[index]:t.week[wd];
    const override=state.overrides[k];
    const holiday=p.holiday && (override?override==='holiday':!!holidayName(k));
    const makeup=p.makeup && (override?override==='workday':MAKEUP_WORKDAYS.has(k));
    const weeklyOff=t.mode && t.off.includes(wd);
    let s=slot;
    if(holiday || (weeklyOff && !makeup)) s=scheduleSlot('休息');
    else if(makeup && !t.mode && slot.shift==='休息' && firstWork) s=firstWork;
    if(k>=p.start) slots[k]=s;
    // 被保留的实记优先，其次是预排。只在按出勤日轮换时影响下次换班日期。
    let worked=s.shift!=='休息';
    if(t.mode && t.attendance) {
      const [actual,plan]=schedulePair(state.data[kind],k);
      const keep=k<p.start || !p.replace || p.excluded.has(k) ||
        (actual && (p.plan || (p.keep && ['事假','病假'].includes(actual.shift))));
      if(keep && (actual||plan)) worked=WORK_SHIFTS.includes((actual||plan).shift);
      else if(k>=p.start && p.excluded.has(k)) worked=false;
    }
    if(t.mode && (!t.attendance || slot.shift==='休息' || worked)) {
      if(++used===slot.days) { used=0; index=(index+1)%t.phases.length; }
    }
  }
  return slots;
}
function schedulePair(w,k) { return [w.records[k]||null,w.plans?.[k]||null]; }
function putSchedulePair(w,k,[rec,plan]) {
  if(!w.plans) w.plans={};
  if(rec) w.records[k]=rec; else delete w.records[k];
  if(plan) w.plans[k]=plan; else delete w.plans[k];
}
function schedulePreview(p,kind) {
  const w=state.data[kind], t=p.template;
  const result={rows:[],changes:[],skipped:0,over:0,work:0,extra:0,counts:{},error:''};
  const fail=error=>({...result,error});
  if(!scheduleDate(p.start)||!scheduleDate(p.end)||p.end<p.start) return fail('请选择有效的起止日期');
  if(scheduleDays(p.start,p.end)>=366) return fail('每次最多填入 366 天');
  if(t?.mode && (!scheduleDate(t.anchor)||t.anchor<'1900-01-01')) return fail('请选择有效的首班日期');
  if(t?.mode && t.anchor>p.end) return fail('首班日期晚于所选范围，请调整日期');
  const slots=t?scheduleMap(t,p,kind):null;
  for(let d=parseD(p.start),k=p.start;k<=p.end;d.setDate(d.getDate()+1),k=ymd(d)) {
    const before=schedulePair(w,k), [rec,plan]=before;
    const slot=slots?.[k], existing=rec||plan;
    const row={k,shift:'',reason:''};
    result.rows.push(row);
    if(!t && !plan) row.reason='—';
    else if(t && !slot) row.reason='未开始';
    else if(t && rec && p.keep && ['病假','事假'].includes(rec.shift)) row.reason=rec.shift;
    else if(t && rec && (p.plan || !p.replace)) row.reason='已记';
    else if(t && plan && !p.replace) row.reason='已排';
    if(row.reason) { if(existing && t && slot) result.skipped++; continue; }
    const value=t?templateRecord(slot,kind,existing?.note):plan;
    const after=p.plan?[null,value]:[value,null];
    if(sameSchedule(before,after)) { row.reason='相同';result.skipped++;continue; }
    row.shift=value.shift;
    row.note=dayDesc(value,kind,k);
    row.removed=p.excluded.has(k);
    if(row.removed) continue;
    if(existing && t) result.over++;
    if(value.shift!=='休息') {
      result.work++;
      result.extra+=kind==='regular'?value.otHours:value.hours;
      if(kind==='temp' && (!value.rate || !value.hours)) result.error='请在模板中填写工时和时薪';
      if(kind==='regular') result.error = result.error || regularHoursError(normalOf(k,value), value.otHours,ruleOf(value).hoursPerDay);
    }
    result.counts[value.shift]=(result.counts[value.shift]||0)+1;
    result.changes.push({k,before,after});
  }
  return result;
}
let sched=null;
const schedDialog=()=> $('scheduleDialog');
const schedWorker=()=>state.data[sched.kind];
const schedButton=(action,label,cls='',val='',attrs='')=>`<button type="button" class="${cls}" data-sc="${action}" data-v="${esc(val)}" ${attrs}>${label}</button>`;
const schedChip=(action,label,v,on)=>schedButton(action,label,'sc-chip',v,'aria-pressed="'+!!on+'"');
const schedDateField=(key,label,value)=>`<label class="sc-label">${label}<input type="date" min="1900-01-01" max="9999-12-31" data-sf="${key}" value="${esc(value)}"></label>`;
function scheduleError(message) {
  $('scError').textContent=message;
  $('scError').hidden=!message;
}
function openSchedule() {
  if(!canSchedule(state.active)) return;
  sched={kind:state.active,templates:scheduleCopy(state.data[state.active].templates||starterTemplates()),menu:-1,custom:null};
  scheduleList();
  openSheet(schedDialog());
}
function scheduleScreen(page,title,body,footer,retain=false) {
  const el=schedDialog(), scroll=retain?($('scBody')?.scrollTop||0):0;
  window.GongKeypad?.close();
  sched.page=page;
  el.innerHTML=`<div class="sheet-inner">
    <div class="grip"></div>
    <div class="sheet-head">${page==='list'?'<span class="sc-spacer"></span>':schedButton('back',ICON.chev,'sc-back','','aria-label="返回"')}
    <h2>${esc(title)}</h2>${schedButton('close','×','close-x','','aria-label="关闭"')}</div>
    <div class="sheet-body" id="scBody">${body}</div>
    <div class="sheet-foot"><div id="scError" role="alert" hidden></div>${footer}</div></div>`;
  $('scBody').scrollTop=scroll;
}
function scheduleDescription(t) {
  if(t.mode) return t.phases.map(x=>x.shift+x.days+'天').join(' → ')+(t.off.length?' · 周'+t.off.map(i=>scheduleWeek[i]).join('、')+'休':'');
  const summary={};
  t.week.forEach(s=>summary[s.shift]=(summary[s.shift]||0)+1);
  return Object.entries(summary).map(([label,n])=>label+' '+n+' 天').join(' · ');
}
function scheduleList(retain=false) {
  const w=schedWorker(), n=Object.keys(w.plans||{}).length, u=w.lastBatch;
  let body='';
  if(u) body+=schedButton('undo',ICON.refresh+'撤销上次填入（'+u.changes.length+' 天）','sc-link');
  if(n) body+=schedButton('convert',ICON.calendar2+'预排转实记（'+n+' 天）'+ICON.chev,'sc-link');
  body+='<h3 class="sc-list-heading">'+WORKER_META[sched.kind].name+' · 我的模板</h3>';
  body+=sched.templates.map((t,i)=>`<section class="sc-card sc-item">
    <div class="sc-line"><button class="sc-main" type="button" data-sc="edit" data-v="${i}">
    <span class="sc-icon m${t.mode}">${[ICON.calendar2,ICON.refresh,ICON.list][t.mode]}</span>
    <span><b>${esc(t.name)}</b><span class="sc-sub">${scheduleDescription(t)}</span></span></button>
    ${schedButton('use','使用','sc-use',i)}
    ${schedButton('menu','•••','sc-more',i,'aria-label="管理'+esc(t.name)+'" aria-expanded="'+(sched.menu===i)+'"')}</div>
    ${sched.menu===i?'<div class="sc-tools">'+['编辑','复制','删除'].map((x,j)=>schedButton(['edit','copy','delete'][j],x,j===2?'sc-red':'',i)).join('')+'</div>':''}</section>`).join('');
  scheduleScreen('list','工时模板',body,schedButton('new',ICON.plus+'新建模板','btn btn-primary'),retain);
}
function storeTemplates(list) {
  if(!commitChange(()=>{schedWorker().templates=scheduleCopy(list);})) { scheduleError(saveError());return false; }
  sched.templates=list;sched.menu=-1;return true;
}
function startTemplate(i,copy=false) {
  const t=scheduleCopy(i<0?starterTemplates()[0]:sched.templates[i]);
  if(i<0) t.name='';
  if(copy) t.name=t.name.slice(0,20)+' 副本';
  Object.assign(sched,{draft:t,index:copy?-1:i,selected:[0,1,2,3,4],phase:0,dirty:false,custom:null});
  if(!t.mode) sched.selected=t.week.flatMap((s,j)=>sameSchedule(s,t.week[0])?[j]:[]);
  scheduleEdit();
}
function scheduleSelection() {
  const t=sched.draft;
  return t.mode?[t.phases[sched.phase]]:sched.selected.map(i=>t.week[i]);
}
function scheduleFields() {
  const a=scheduleSelection(),reg=sched.kind==='regular';
  if(!a.length) return '<h3>请选择要设置的星期</h3>';
  const fields=(key,label,unit)=>{
    const vals=a.filter(s=>key==='days'||s.shift!=='休息').map(s=>shiftValue(s,key,sched.kind));
    const mixed=vals.some(v=>v!==vals[0]);
    return `<label class="sc-label">${label}<span class="sc-unit"><input readonly inputmode="none" data-num="dec" data-sf="${key}" aria-label="${label}" value="${mixed?'':esc(vals[0])}" placeholder="${mixed?'不同':key==='days'?'天数':'默认'}"><span>${unit}</span></span></label>`;
  };
  const t=sched.draft;
  return `<div class="sc-line"><b>${t.mode?'阶段 '+(sched.phase+1):'已选 '+a.length+' 天'}</b>
    ${t.mode===2 && t.phases.length>1?schedButton('remove','删除阶段','sc-red'):''}</div>
    <div class="sc-shifts">${scheduleShifts.map(x=>schedChip('shift',x,x,a.every(s=>s.shift===x))).join('')}</div>
    <div class="sc-flex">${t.mode?fields('days','持续','天'):''}
    ${a.every(s=>s.shift==='休息')?'':fields('hours',reg?'正班':'工时','h')+fields('extra',reg?'加班':'时薪',reg?'h':'元')}</div>`;
}
function scheduleEdit(retain=false) {
  const t=sched.draft;
  let body=`<section class="sc-card"><label class="sc-label">模板名称<input type="text" aria-label="模板名称" data-text="1" readonly inputmode="none" maxlength="24" data-sf="name" value="${esc(t.name)}" placeholder="填写名称"></label></section>
    <div class="sc-tabs">${scheduleModes.map((x,i)=>schedChip('mode',x,i,t.mode===i)).join('')}</div>`;
  if(!t.mode) {
    body+=`<section class="sc-card"><div class="sc-line"><b>选择星期</b>${schedButton('clear','清空选择','sc-text')}</div>
      <div class="sc-week">${t.week.map((x,i)=>schedChip('weekday',scheduleWeek[i]+'<span>'+x.shift+'</span>',i,sched.selected.includes(i))).join('')}</div>
      <div class="sc-quick">${['工作日','周末','全选','单休','双休'].map((x,i)=>schedButton('weekset',x,'',i)).join('')}</div></section>`;
  } else {
    body+=`<section class="sc-card">${schedDateField('anchor','首班日期',t.anchor)}
      <div class="sc-tabs">${['按自然日','按出勤日'].map((x,i)=>schedChip('count',x,i,!!i===!!t.attendance)).join('')}</div>
      <div class="sc-line"><b>每周固定休息日</b>${schedButton('offclear','不固定','sc-text')}</div>
      <div class="sc-week">${scheduleWeek.map((x,i)=>schedChip('off',x,i,t.off.includes(i))).join('')}</div></section>
      <div class="sc-phases">${t.phases.map((s,i)=>schedChip('phase',(i+1)+' · '+s.shift+' '+esc(s.days)+'天',i,i===sched.phase)).join('')}
      ${t.mode===2?schedButton('add','＋ 阶段','sc-text'):''}</div>`;
  }
  body+='<section class="sc-card" id="scSlots">'+scheduleFields()+'</section>';
  scheduleScreen('edit',sched.index<0?'新建模板':'编辑模板',body,
    '<div class="sc-flex">'+schedButton('save','保存模板','btn btn-soft')+schedButton('save-use','保存并使用','btn btn-primary')+'</div>',retain);
}
function saveTemplate(use) {
  const t=scheduleCopy(sched.draft);
  t.name=t.name.trim();
  if(!t.name) return scheduleError('请填写模板名称');
  if(t.mode && (!scheduleDate(t.anchor)||t.anchor<'1900-01-01')) return scheduleError('请选择首班日期');
  if(!t.mode && !scheduleDate(t.anchor)) t.anchor=todayKey();
  if(t.mode && t.off.length===7) return scheduleError('请至少留出一个上班日');
  for(const x of [...t.week,...t.phases]) {
    if(!/^\d+$/.test(x.days)||x.days<1||x.days>366) return scheduleError('每个阶段需要 1 到 366 个整天');
    x.days=+x.days;
    for(const key of ['hours','extra']) {
      if(x[key]===''||x[key]==null) x[key]=null;
      else if(!validDecimal(String(x[key]),key==='hours'||sched.kind==='regular'?24:1e6)) return scheduleError('请检查工时或时薪');
      else x[key]=Number(x[key]);
    }
  }
  for(const x of (t.mode?t.phases:t.week)) {
    if(x.shift==='休息') continue;
    const h=shiftValue(x,'hours',sched.kind),extra=shiftValue(x,'extra',sched.kind);
    if(sched.kind==='regular' && (h>fullDayHours() || h+extra>24 || !h && !extra)) return scheduleError('正班最多 '+fullDayHours()+' 小时，超出请填加班，合计应大于 0 且不超过 24 小时');
    if(sched.kind==='temp' && !(h>0)) return scheduleError('上班时长应大于 0');
  }
  if(!validTemplate(t)) return scheduleError('请检查模板设置');
  const list=sched.templates.slice(), i=sched.index<0?list.length:sched.index;
  list[i]=t;
  if(storeTemplates(list)) {sched.dirty=false;if(use) startPreview(i);else scheduleList();}
}
function setScheduleRange(range) {
  const p=sched.preview, now=new Date(), c=currentCycle();
  p.range=range;
  if(range===3) {p.start=c.dates[0]; p.end=c.dates[c.dates.length-1];}
  else if(range!==4) {
    const y=now.getFullYear(),m=now.getMonth()+(range===2?1:0);
    p.start=range===1?todayKey():ymd(new Date(y,m,1));p.end=ymd(new Date(y,m+1,0));
  }
  p.show=p.start.slice(0,7);
}
function startPreview(i) {
  const w=schedWorker();
  sched.preview={i,template:i<0?null:scheduleCopy(sched.templates[i]),excluded:new Set(),plan:false,
    replace:false,keep:true,holiday:true,makeup:true};
  setScheduleRange(3);
  if(i<0) {
    const keys=Object.keys(w.plans).sort(),p=sched.preview;
    if(!keys.some(k=>k>=p.start&&k<=p.end)) {
      const {y,m}=cycleMonthOf(keys[0]),cy=cycleRange(y,m);
      Object.assign(p,{start:cy.dates[0],end:cy.dates[cy.dates.length-1],show:cy.dates[0].slice(0,7),range:4});
    }
  }
  sched.initialPreview = previewSettings();
  prepareSaveSound();
  previewScreen();
}
function previewScreen(retain=false) {
  const p=sched.preview,t=p.template, r=schedulePreview(p,sched.kind);
  const check=(f,label)=>`<label class="sc-check"><input type="checkbox" data-sf="${f}" ${p[f]?'checked':''}>${label}</label>`;
  const months=[...new Set(r.rows.map(x=>x.k.slice(0,7)))];
  if(!months.includes(p.show)) p.show=months[0];
  const mi=months.indexOf(p.show);
  const summary=Object.entries(r.counts).map(([s,n])=>s+' '+n+' 天').join(' · ');
  let body=`<section class="sc-card sc-preview"><div class="sc-line"><b>${t?esc(t.name):'预排转实记'}</b>${t?schedButton('revise','编辑模板','sc-text'):''}</div>
    ${t?'<div class="sc-sub">'+scheduleDescription(t)+'</div>':''}
    ${t?.mode?schedDateField('anchor','首班日期（记住）',t.anchor):''}
    ${t?'<div class="sc-tabs">'+['直接记入','预排班'].map((x,i)=>schedChip('plan',x,i,p.plan===!!i)).join('')+'</div>':''}
    <label class="sc-label sc-range">应用范围<select data-sf="range">${['本月','本月剩余（含今天）','下个月','当前日历工资周期','自定义日期'].map((x,i)=>'<option value="'+i+'" '+(p.range===i?'selected':'')+'>'+x+'</option>').join('')}</select></label>
    <div class="sc-flex">${schedDateField('start','开始日期',p.start)+schedDateField('end','结束日期',p.end)}</div></section>`;
  if(needsSetup(sched.kind)) body+=schedButton('setup',ICON.wallet+'设置'+(sched.kind==='regular'?'底薪或时薪':'默认时薪')+ICON.chev,'sc-link');
  if(r.rows.length) {
    const d=parseD(p.show+'-01'), days=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    const byKey=new Map(r.rows.map(row=>[row.k,row]));
    let cells='';
    for(let i=1;i<=days;i++) {
      const k=p.show+'-'+pad(i), row=byKey.get(k);
      const cls=!row?.shift?'locked':row.removed?'excluded':row.shift==='休息'?'off':row.shift==='夜班'?'night':'work';
      const info=row?.removed?'取消':row?.reason||row?.shift||'';
      const pos=i===1?' style="grid-column:'+((d.getDay()+6)%7+1)+'"':'';
      cells+=schedButton('skip',i+'<span>'+info+'</span>',cls,k,pos+' aria-label="'+esc(k+' '+info+' '+(row?.note||''))+'" '+(!row?.shift?'disabled':'aria-pressed="'+!row.removed+'"'));
    }
    body+=`<section class="sc-card"><div class="sc-line">
      ${schedButton('pager',ICON.chev,'sc-back',months[mi-1],mi<1?'disabled aria-label="上月"':'aria-label="上月"')}
      <b>${d.getFullYear()} 年 ${d.getMonth()+1} 月</b>
      ${schedButton('pager',ICON.chev,'sc-next',months[mi+1],mi===months.length-1?'disabled aria-label="下月"':'aria-label="下月"')}</div>
      <div class="sc-grid">${scheduleWeek.map(x=>'<b>'+x+'</b>').join('')}${cells}</div>
      <div class="sc-line sc-sub"><span>点日期可取消或恢复</span>${p.excluded.size?schedButton('restore','全部恢复','sc-text'):''}</div></section>`;
  }
  if(t) {
    body+=`<section class="sc-card"><b>已有记录</b><div class="sc-tabs">${['只填空白',p.plan?'覆盖预排':'覆盖已有记录'].map((x,i)=>schedChip('replace',x,i,p.replace===!!i)).join('')}</div>
      ${!p.plan?check('keep','保留事假和病假'):''}
      ${check('holiday','节假日休息')}${check('makeup','遵循调休补班')}</section>`;
  }
  const n=r.changes.length;
  let stats=(p.plan?'计划出勤 ':'出勤 ')+r.work+' 天 · '+(sched.kind==='regular'?'加班 ':'工时 ')+round2(r.extra)+' 小时';
  if(r.skipped) stats+=' · 跳过 '+r.skipped+' 天';
  const label=p.plan?'确认预排':t?'确认填入':'转为实记';
  const err=r.error || (!n?'没有可填入的日期':'');
  scheduleScreen('preview','排班预览',body,
    '<div class="sc-totals"><b>'+stats+'</b><div>'+summary+(r.over?' · 覆盖 '+r.over+' 天':'')+'</div></div>'+
    schedButton('apply',label+' '+n+' 天','btn btn-primary','',err?'disabled':''),retain);
  if(err) scheduleError(err);
}
function writeBatch(changes,undo=false) {
  const kind=sched.kind, p=sched.preview;
  const first=cycleMonthOf(changes[0].k);
  const old=cycleStats(first.y,first.m,kind).net;
  const periods=new Map();
  for(const c of changes) {
    const {y,m}=cycleMonthOf(c.k),key=y+'-'+m;
    if(!periods.has(key)) periods.set(key,{y,m,net:cycleStats(y,m,kind).net});
  }
  if(!commitChange(()=>{
    const w=schedWorker();
    for(const c of changes) putSchedulePair(w,c.k,undo?c.before:c.after);
    if(undo) delete w.lastBatch;
    else {
      w.lastBatch={changes};
      if(p.template?.mode) {
        w.templates=scheduleCopy(sched.templates);
        w.templates[p.i].anchor=p.template.anchor;
      }
    }
  })) return scheduleError(saveError());
  const started=performance.now();
  const gained=!undo && !p.plan && changes.some(c=>WORK_SHIFTS.includes(c.after[0]?.shift)) && state.sound && sum([...periods.values()].map(c=>cycleStats(c.y,c.m,kind).net-c.net))>0.005;
  const progress=gained?playSaveSound():null;
  month=new Date(first.y,first.m,1);
  closeSheet(schedDialog());
  render();
  rollCalendarPay(old,progress,started);
  toast((undo?'已撤销':p.plan?'已预排':'已记入')+' '+changes.length+' 天');
}
function confirmBatch() {
  const p=sched.preview,r=schedulePreview(p,sched.kind);
  if(r.error || !r.changes.length) return scheduleError(r.error||'没有可填入的日期');
  if(!p.plan && r.work && sched.kind==='regular' && needsSetup(sched.kind) && !p.skipSetup) return openSetup(null,{schedule:true,apply:true});
  if(r.over) confirmDialog('覆盖 '+r.over+' 天记录？','将替换所选日期的班次和工时，保留原备注。可在工时模板中撤销最近一次填入。',()=>writeBatch(r.changes));
  else writeBatch(r.changes);
}
function undoSchedule() {
  const w=schedWorker(), a=w.lastBatch.changes;
  const unedited=a.filter(c=>sameSchedule(schedulePair(w,c.k),c.after));
  if(!unedited.length) return scheduleError('这些日期都已修改，已保留当前记录');
  confirmDialog('撤销上次填入？','恢复 '+unedited.length+' 天的原记录。'+(a.length>unedited.length?'另有 '+(a.length-unedited.length)+' 天已修改，将保留现状。':''),()=>writeBatch(unedited,true));
}
function previewSettings() {
  const {show,skipSetup,excluded,...options} = sched.preview;
  return JSON.stringify([options,Array.from(excluded).sort()]);
}
function leaveSchedule(close=false) {
  if (!sched || schedDialog().classList.contains('sheet-out')) return;
  const leave=()=>{
    sched.dirty=false;
    sched.menu=-1;
    if (close || sched.page==='list') closeSheet(schedDialog());
    else scheduleList();
  };
  const edit = sched.page==='edit' && sched.dirty;
  const preview = sched.page==='preview' && sched.initialPreview!==previewSettings();
  if (!edit && !preview) return leave();
  restoreSheet(schedDialog());
  if (edit) confirmDialog('放弃修改？','本次模板修改尚未保存。',leave);
  else confirmDialog('放弃本次排班？','已选的排班设置尚未应用。',leave);
}
function bindSchedule() {
  const dialog=schedDialog();
  dialog.addEventListener('close',()=>{if(dialog.open)return;window.GongKeypad?.close();sched=null;dialog.innerHTML='';});
  dialog.addEventListener('input',e=>{
    const key=e.target.dataset.sf,value=e.target.value;
    if(!key || sched.page!=='edit') return;
    sched.dirty=true;
    if(key==='name'||key==='anchor') sched.draft[key]=value;
    else {
      for(const s of scheduleSelection()) if(key==='days'||s.shift!=='休息') s[key]=value;
      if(key==='days') dialog.querySelector('[data-sc="phase"][aria-pressed="true"]').textContent=(sched.phase+1)+' · '+scheduleSelection()[0].shift+' '+value+'天';
    }
  });
  dialog.addEventListener('change',e=>{
    const el=e.target, key=el.dataset.sf;
    if(!key || sched.page!=='preview') return;
    const p=sched.preview;
    if(key==='range') setScheduleRange(+el.value);
    else if(key==='anchor') p.template.anchor=el.value;
    else if(el.type==='checkbox') p[key]=el.checked;
    else {p[key]=el.value;p.range=4;p.show=el.value.slice(0,7);}
    previewScreen(true);
  });
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('[data-sc]');
    if(!b||b.disabled) return;
    const action=b.dataset.sc, v=b.dataset.v, i=+v, t=sched.draft,p=sched.preview;
    const toggle=(a,x)=>a.includes(x)?a.filter(y=>y!==x):[...a,x].sort();
    switch(action) {
      case 'back': return leaveSchedule();
      case 'close': return leaveSchedule(true);
      case 'menu': sched.menu=sched.menu===i?-1:i;return scheduleList(true);
      case 'edit':case 'copy':return startTemplate(i,action==='copy');
      case 'new':return startTemplate(-1);
      case 'delete':return confirmDialog('删除模板？','删除「'+sched.templates[i].name+'」后，已填入的日期不受影响。',()=>{
        if(storeTemplates(sched.templates.filter((_,j)=>j!==i))) scheduleList(true);
      });
      case 'save':case 'save-use':return saveTemplate(action==='save-use');
      case 'use':return startPreview(i);
      case 'revise':return startTemplate(p.i);
      case 'convert':return startPreview(-1);
      case 'setup':return openSetup(null,{schedule:true});
      case 'undo':return undoSchedule();
      case 'apply':return confirmBatch();
    }
    if(sched.page==='edit') {
      switch(action) {
        case 'weekday':sched.selected=toggle(sched.selected,i);return scheduleEdit(true);
        case 'clear':sched.selected=[];return scheduleEdit(true);
        case 'phase':sched.phase=i;return scheduleEdit(true);
        case 'weekset':{
          const n=[5,0,7,6,5][i];
          sched.selected=i===1?[5,6]:scheduleWeek.map((_,j)=>j).slice(0,n);
          if(i<3) return scheduleEdit(true);
          t.week.forEach((s,j)=>{if(j>=n) s.shift='休息';else if(s.shift==='休息') s.shift='白班';});break;
        }
        case 'mode':
          if(t.mode===i) return;
          if(i===1 && t.phases.length!==2) {
            sched.custom=t.phases;
            t.phases=[scheduleSlot('白班',15),scheduleSlot('夜班',15)];
          } else if(i===2 && sched.custom) {t.phases=sched.custom;sched.custom=null;}
          t.mode=i;sched.phase=0;break;
        case 'shift':scheduleSelection().forEach(s=>s.shift=v);break;
        case 'off':t.off=toggle(t.off,i);break;
        case 'offclear':t.off=[];break;
        case 'count':t.attendance=!!i;break;
        case 'add':t.phases.push(scheduleSlot('休息'));sched.phase=t.phases.length-1;break;
        case 'remove':t.phases.splice(sched.phase,1);sched.phase=Math.max(0,sched.phase-1);break;
      }
      sched.dirty=true;
      return scheduleEdit(true);
    }
    if(sched.page==='preview') {
      switch(action) {
        case 'plan':p.plan=!!i;p.replace=false;break;
        case 'replace':p.replace=!!i;break;
        case 'pager':p.show=v;break;
        case 'skip':if(p.excluded.has(v))p.excluded.delete(v);else p.excluded.add(v);break;
        case 'restore':p.excluded.clear();break;
      }
      previewScreen(true);
    }
  });
}

function cleanData(raw) {
  const out = defaultState();
  const src = (raw && raw.data && typeof raw.data === 'object') ? raw.data : {};
  WORKER_ORDER.forEach(kind => {
    const w = src[kind] || {};
    out.data[kind].settings = cleanSettings(kind, w.settings);
    if (w.records && typeof w.records === 'object') {
      for (const [k, v] of Object.entries(w.records)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
        const rec = cleanRecord(kind, v);
        if (rec) out.data[kind].records[k] = rec;
      }
    }
    readSchedule(kind,w,out.data[kind]);
    if (w.monthly && typeof w.monthly === 'object') {
      for (const [k, v] of Object.entries(w.monthly)) {
        if (!/^\d{4}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
        out.data[kind].monthly[k] = {
          deductions: cleanItems(v.deductions),
          allowances: cleanItems(v.allowances),
          leaveHours: num(v.leaveHours, 0, 0, 744),
          prorate: !!v.prorate,
          simulate:v.simulate===true,
          leaveOrder: v.leaveOrder === 'high' ? 'high' : 'low'
        };
      }
    }
  });
  if (raw) {
    out.active = WORKER_ORDER.includes(raw.active) ? raw.active : 'regular';
    out.cycleStartDay = Math.round(num(raw.cycleStartDay, 1, 1, 28));
    out.sound = raw.sound !== false;
    out.createdAt = num(raw.createdAt, out.createdAt, 0, 1e15);
    // 旧版是全局开关。只迁移已经有账的月份，保留历史结算结果。
    if (raw.settleNow) {
      const reg = out.data.regular;
      for (const k of Object.keys(reg.records)) {
        const d = parseD(k);
        const mk = MONTH_KEY(new Date(d.getFullYear(), d.getMonth() - (d.getDate() < out.cycleStartDay ? 1 : 0), 1));
        if (!reg.monthly[mk]) reg.monthly[mk] = defaultMonthlySeed('regular');
        reg.monthly[mk].prorate = true;
      }
    }
    if (raw.overrides && typeof raw.overrides === 'object') {
      for (const [k, v] of Object.entries(raw.overrides)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && (v === 'holiday' || v === 'workday' || v === 'weekend')) out.overrides[k] = v;
      }
    }
    if (raw.timer && typeof raw.timer === 'object' && (raw.timer.start || raw.timer.paused)) {
      out.timer = { first:num(raw.timer.first||raw.timer.start,0), start: raw.timer.paused ? 0 : num(raw.timer.start, Date.now()), paused: !!raw.timer.paused, acc: num(raw.timer.acc, 0, 0) };
    }
  }
  return out;
}

/* 旧版（v2：单表 records + mode）迁移 */
function migrateFromV2(old) {
  const out = defaultState();
  const isTemp = old.mode === 'temp';
  out.active = isTemp ? 'temp' : 'regular';
  const r = old.regular || {};
  out.cycleStartDay = Math.round(num(r.cycleStartDay, 1, 1, 28));
  const reg = out.data.regular;
  reg.settings = cleanSettings('regular', {
    baseSalary: r.baseSalary, daysPerMonth: r.daysPerMonth, hoursPerDay: r.hoursPerDay,
    hourlyRate: r.hourlyRate, mulWeekday: r.mulWeekday, mulWeekend: r.mulWeekend, mulHoliday: r.mulHoliday,
    autoDays: false
  });
  out.data.temp.settings = cleanSettings('temp', { rate: (old.temp || {}).rate });
  if (old.records && typeof old.records === 'object') {
    for (const [k, v] of Object.entries(old.records)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v) continue;
      const kind = v.worker === 'temp' ? 'temp' : 'regular';
      const rec = cleanRecord(kind, v);
      if (rec) out.data[kind].records[k] = rec;
    }
  }
  if (old.monthly && typeof old.monthly === 'object') {
    for (const [k, v] of Object.entries(old.monthly)) {
      if (!/^\d{4}-\d{2}$/.test(k) || !v) continue;
      const clean = {
        deductions: cleanItems(v.deductions),
        allowances: cleanItems(v.allowances),
        leaveHours: num(v.leaveHours, 0, 0, 744),
        leaveOrder: v.leaveOrder === 'high' ? 'high' : 'low'
      };
      out.data.regular.monthly[k] = JSON.parse(JSON.stringify(clean));
      out.data.temp.monthly[k] = JSON.parse(JSON.stringify(clean));
    }
  }
  if (old.overrides) {
    for (const [k, v] of Object.entries(old.overrides)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && (v === 'holiday' || v === 'workday' || v === 'weekend')) out.overrides[k] = v;
    }
  }
  return out;
}

let legacyConflicts=[];
function load() {
  let raw = null;
  let migrated = false;
  try {
    raw = loadedJSON = rawGet(STORE_V3);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      checkBackup(parsed, false);
      const loaded = cleanData(parsed);
          legacyConflicts=freezeOld(loaded); state=loaded;
    } else {
      // 旧版数据可能在 localStorage 的 gongshi_v2，也可能在旧 APK 的 SharedPreferences (gongshiji_data)
      let oldRaw = rawGet(STORE_V2);
      if (!oldRaw) oldRaw = rawGet('gongshiji_data');
      if (oldRaw) {
        raw = oldRaw;
        const old = JSON.parse(oldRaw);
        checkBackup(old, true);
        if (old && typeof old === 'object') {
          const loaded = migrateFromV2(old);
          legacyConflicts=freezeOld(loaded); state=loaded;
          migrated = true;
        }
      }
    }
  } catch (e) {

    storageOK = false;
    corruptRaw = raw || '';
  }
  try {
    const t = JSON.parse(rawGet(STORE_THEME) || 'null');
    if (t && typeof t === 'object') {
      theme = {
        preset: BG_PRESETS.some(p => p.id === t.preset) ? t.preset : 'default',
        image: typeof t.image === 'string' ? t.image.slice(0, 3.2e6) : '',
        dim: num(t.dim, 0.18, 0, 0.75),
        cardAlpha: num(t.cardAlpha, 0.86, minCardAlpha(t), 1),
        blurPx: num(t.blurPx, typeof t.blur === 'boolean' && t.blur ? 10 : 0, 0, 20),
        fit: t.fit === 'contain' ? 'contain' : 'cover'
      };
    }
  } catch (e) { }
  storageWarn();
  if (migrated && !corruptRaw) persist(true);
  showTodayCycle();
  return state;
}

/* 当前工种快捷访问 */
const cur = () => state.data[state.active];

const curSettings = () => cur().settings;
const curRecords = () => cur().records;
