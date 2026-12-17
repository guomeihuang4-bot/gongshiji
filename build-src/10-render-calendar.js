/* =====================================================================
   渲染：框架 / 顶栏 / 日历页
   ===================================================================== */

const ICON = {
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="M13.5 6.5 17.5 10.5"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5M12 17.2v.2"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.2 12 4l8.5 4.2v7.6L12 20l-8.5-4.2z"/><path d="M3.5 8.2 12 12.4l8.5-4.2M12 12.4V20"/></svg>',
  helmet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18.5v-3a8 8 0 0 1 16 0v3"/><path d="M2.5 18.5h19M9 7.2V4.4c0-.6.4-1 1-1h4c.6 0 1 .4 1 1v2.8"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.5M3.5 12h.5M3.5 18h.5"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  calendar2: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18"/><path d="m8 14 2 2 4-4"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.3-4.7L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.7L20 16"/><path d="M20 20v-4h-4"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-2.5-1.6L14 21l-2-1.6L10 21l-2.5-1.6L5 21V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
  palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.2 0-1.1.9-2 2-2h1.5A4.5 4.5 0 0 0 21 10c0-3.9-4-7-9-7Z"/><circle cx="7.5" cy="11.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="7.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="7.6" r="1.1" fill="currentColor" stroke="none"/></svg>',
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h11l3 3v15H5V3Z"/><path d="M8 3v6h8V3"/><rect x="8" y="13" width="8" height="5" rx="1"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8v.2"/></svg>'
};
const WORKER_ICON = { regular: ICON.wallet, temp: ICON.clock, piece: ICON.box, free: ICON.plus, site: ICON.helmet };

let settingsWorker = null;
const VP_VIEWS = ['calendar', 'details', 'settings'];
const vpPages = [$('main'), $('mainDetails'), $('mainSettings')];
const vpIndex = () => VP_VIEWS.indexOf(view === 'worker-settings' ? 'settings' : view);
let pager = null;

function fillPage(index, worker = false) {
  if (index === 1) clearPlots();
  const html = index === 0 ? calendarPage() : index === 1 ? detailsPage()
    : worker ? workerSettingsPage() : settingsPage();
  vpPages[index].innerHTML = '<div class="vp-card">' + html + '</div>';
}

function showPage(index) {
  vpPages.forEach((page, i) => {
    page.hidden = page.inert = i !== index;
    page.classList.remove('vp-front', 'vp-under');
    page.style.transform = page.style.opacity = page.style.clipPath = page.style.top = '';
  });
  if(index===1)requestAnimationFrame(()=>{if(vpIndex()===1)mountPlots();});
  else clearPlots();
  renderTop();
  renderNav();
}

let workerFlight = null;
function render() {
  workerFlight?.finish(true);
  if (pager) pager.cancel();
  const index = vpIndex();
  fillPage(index, view === 'worker-settings');
  showPage(index);
  applyBackground();
  window.scrollTo(0, 0);
}

// 用两页的实际位置做共享元素转场。始终绘制放大端的文字，避免过渡中重影。
function showWorkerSettings(open) {
  const main = $('mainSettings');
  const next = open ? 'worker-settings' : 'settings';
  if (view === next) return;
  settingsWorker = state.active;
  view = next;
  if (workerFlight) {
    workerFlight.reverse();
    return;
  }
  const old = main.firstElementChild;
  const source = old?.querySelector(open ? '.worker-entry' : '.worker-settings-head');
  const rect = source?.getBoundingClientRect();
  const top = old?.getBoundingClientRect().top;
  const canMove = rect && rect.width && rect.bottom > $('topbar').getBoundingClientRect().bottom
    && source.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  render();
  if (!canMove) return;
  const current = main.firstElementChild;
  const list = open ? old : current, detail = open ? current : old;
  const row = list.querySelector('.worker-entry');
  const head = detail.querySelector('.worker-settings-head');
  const back = head.querySelector('.settings-back');
  const action = head.querySelector('.ph-act');
  head.querySelector('.settings-worker-choices').hidden = true;
  const glyph = row.querySelector('.pref-icon svg').cloneNode(true);
  back.append(glyph);
  old.style.top = (top - main.getBoundingClientRect().top) + 'px';
  old.classList.add('worker-outgoing');
  old.inert = true;
  main.append(old);
  main.classList.add('worker-flight');

  // 字号等比缩放，卡片底色单独伸展，不拉扁文字或图标。
  function fromBox(small, large, text = false) {
    const a = small.getBoundingClientRect(), b = large.getBoundingClientRect();
    const x = text ? parseFloat(getComputedStyle(small).fontSize) / parseFloat(getComputedStyle(large).fontSize) : a.width / b.width;
    const y = text ? x : a.height / b.height;
    return `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${x},${y})`;
  }
  const surface = head.querySelector('.worker-surface');
  const title = head.querySelector('.worker-title'), summary = head.querySelector('.worker-summary');
  const moves = [
    [surface, fromBox(row, surface)],
    [back, fromBox(row.querySelector('.pref-icon'), back)],
    [title, fromBox(row.querySelector('.worker-title'), title, true)],
    [summary, fromBox(row.querySelector('.worker-summary'), summary, true)],
    [action, fromBox(row.querySelector('.chev'), action)]
  ];
  const effects = [];
  const duration = open ? 560 : 460;
  function play(el, frames, easing = 'linear') {
    effects.push(el.animate(frames, {duration, direction:open ? 'normal' : 'reverse', easing, fill:'both'}));
  }
  const glide = 'cubic-bezier(.32,0,.18,1)';
  for (const [el, transform] of moves) play(el, [{transform}, {transform:'none'}], glide);
  play(surface, [{opacity:0}, {opacity:1,offset:.26}, {opacity:1}]);
  play(list, [{opacity:1}, {opacity:0,offset:.3}, {opacity:0}]);
  play(glyph, [{opacity:1}, {opacity:0,offset:.45}, {opacity:0}]);
  play(back.firstElementChild, [{opacity:0}, {opacity:0,offset:.3}, {opacity:1,offset:.65}, {opacity:1}]);
  play(action, [{opacity:0}, {opacity:0,offset:.35}, {opacity:1,offset:.8}, {opacity:1}]);
  play(detail.querySelector('.worker-form'), [
    {transform:'translateY(38px) scale(.84)',opacity:0},
    {transform:'translateY(38px) scale(.84)',opacity:0,offset:.29,easing:'cubic-bezier(.22,.62,.24,1)'},
    {transform:'none',opacity:1}
  ]);

  function finish(rendering = false) {
    if (workerFlight?.finish !== finish) return;
    workerFlight = null;
    effects.forEach(a => a.cancel());
    glyph.remove();
    main.classList.remove('worker-flight');
    old.remove();
    if (!rendering && view !== next) render();
  }
  workerFlight = {finish, reverse:() => effects.forEach(a => a.reverse())};
  effects[0].onfinish = () => finish();
}

function renderNav() {
  const navView = view === 'worker-settings' ? 'settings' : view;
  $$('[data-nav]').forEach(b => {
    const on = b.dataset.nav === navView;
    b.classList.toggle('on', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
}

function renderTop() {
  const name = WORKER_META[state.active].name;
  $('workerCurrentName').textContent = name;
  $('workerBtn').setAttribute('aria-label', '当前' + name + '，切换工种');
  const menu = $('workerChoices');
  if (menu && !menu.childElementCount) menu.innerHTML = WORKER_ORDER.map(kind =>
    `<button type="button" role="option" data-action="set-worker" data-w="${kind}">${WORKER_ICON[kind]}${WORKER_META[kind].name}</button>`).join('');
  if (menu) $$('#workerChoices [data-w]').forEach(b => b.setAttribute('aria-selected', b.dataset.w === state.active ? 'true' : 'false'));
  const cb = $('cycleBtn');
  const sd = state.cycleStartDay || 1;
  cb.hidden = view !== 'calendar' && view !== 'details';
  cb.title = '工资周期，' + (sd === 1 ? '自然月' : `每月${sd}号起`);
  cb.setAttribute('aria-label', cb.title + '，点按调整');
  cb.classList.toggle('on', sd !== 1);
  renderReminderButton();
  const bg = $('bgBtn');
  if (bg) bg.title = '自定义背景';
}

/* ---------------- 日历页 ---------------- */
function calendarWage(value) {
  if (!value) return '';
  const sign = value < 0 ? '-' : '+';
  const amount = Math.abs(round2(value));
  const exact = sign + moneyPlain(amount);
  let text = sign + amount;
  if (text.length > 7) {
    const scale = amount >= 1e8 ? 1e8 : amount >= 1e4 ? 1e4 : 1;
    const suffix = scale === 1 ? '' : scale === 1e4 ? '万' : '亿';
    const n = amount / scale;
    text = '≈' + (value < 0 ? '-' : '') + Number(n.toFixed(n < 100 && scale > 1 ? 1 : 0)) + suffix;
  }
  return `<span class="d-wage${value < 0 ? ' neg' : ''}${text.length > 6 ? ' tight' : ''}" title="${exact}">${text}</span>`;
}

/** 日历格子第二行的小字 */
function dayMiniText(kind, rec, k) {
  if (!rec) return '';
  if (kind === 'regular') {
    if (!WORK_SHIFTS.includes(rec.shift)) return rec.shift;
    const ot = num(rec.otHours, 0, 0, 24);
    if (ot > 0) return '加' + round2(ot) + 'h';
    return rec.shift;
  }
  if (kind === 'temp') {
    const h = num(rec.hours, 0, 0, 24);
    return h ? round2(h) + 'h' : (rec.shift === '休息' ? '休' : '');
  }
  if (kind === 'free') return '自由';
  if (kind === 'piece') {
    const q = pieceDayQty(rec);
    const unit = state.data.piece.settings.unit || '件';
    const qty = String(round2(q));
    if (!q || qty.length > 6) return '计件';
    return qty.length + unit.length * 2 <= 6 ? qty + unit : qty;
  }
  if (rec.type === 'borrow') return '借支';
  if (rec.type === 'settle') return '结算';
  if (rec.unit !== 'rest' && !(rec.unit === 'day' ? rec.units : rec.hours)) {
    if (rec.pkgQty > 0) return '包工';
    if (rec.otHours > 0) return '加班';
    return rec.note?.trim() ? '备注' : '未填';
  }
  if (rec.unit === 'day') {
    const u = num(rec.units, 0, 0, 30);
    return round2(u) + '工';
  }
  if (rec.unit === 'hour') {
    const h = num(rec.hours, 0, 0, 24);
    return round2(h) + 'h';
  }
  if (num(rec.pkgQty, 0, 0, 1e6) > 0) return '包工';
  return '休息';
}

/** 日历和明细共用同一工资周期。切回当前周期不打开编辑器。 */
function periodHeader(cyc, filled) {
  const current = cyc.dates.includes(todayKey());
  const range = cyc.natural ? '' : `<span class="range">${cyc.m + 1}月${cyc.sd}日 – ${cyc.end.getFullYear()!==cyc.y?"次年":""}${cyc.end.getMonth()+1}月${cyc.end.getDate()}日</span>`;
  return `<div class="monthbar">
    <div class="month-title" aria-live="polite">
      <h2>${cyc.y}年${cyc.m+1}月</h2>
      ${range || `<span>已记 ${filled} 天</span>`}
    </div>
    <div class="month-controls">
      ${current ? '' : `<button type="button" class="back-current" data-action="current-cycle" aria-label="回到当前工资周期">${cyc.natural ? '本月' : '本期'}</button>`}
      <button type="button" class="iconbtn prev" data-action="prev-month" aria-label="上个月">${ICON.chev}</button>
      <button type="button" class="iconbtn" data-action="next-month" aria-label="下个月">${ICON.chev}</button>
    </div>
  </div>`;
}

function summaryStats(kind, st) {
  let items;
  if (kind === 'regular') items = [['出勤', st.workDays, '天'], ['加班', st.otHours, '小时'], ['时薪', money(st.hourlyRate)]];
  else if (kind === 'temp') items = [['出勤', st.attendance, '天'], ['工时', st.hours, '小时'], ['默认时薪', money(state.data.temp.settings.rate)]];
  else if (kind === 'free') items = [['已记', st.attendance, '天'], ['日均', money(st.average)], ['单日最高', money(st.peak)]];
  else if (kind === 'piece') items = [['出勤', st.count, '天'], ['数量', st.qty, state.data.piece.settings.unit || '件'], ['品项', Object.keys(st.byItem).length, '个']];
  else items = [['点工', st.units, '个工'], ['包工量', st.pkgQty], ['加班费', money(st.otPay)]];
  return items.map(([title, value, unit]) =>
    `<div><span>${title}</span><b>${esc(value)}${unit ? `<small>${esc(unit)}</small>` : ''}</b></div>`).join('');
}

function recordTone(kind, rec) {
  if (rec.shift === '休息' || rec.unit === 'rest') return 'rest';
  if (LEAVE_SHIFTS.includes(rec.shift)) return 'leave';
  if (kind === 'piece' || rec.pkgQty > 0) return 'piece';
  if (kind === 'site') return rec.type === 'borrow' || rec.type === 'settle' ? 'payment' : 'site';
  return 'work';
}

// 只在保存成功后的日历上滚动。金额按分采样，单次滚动最多跨 12 格。
function rollCalendarPay(previous, soundProgress, startedAt) {
  const el = $('main').querySelector('.s-money');
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const target = Number(el.dataset.net);
  const from = Math.round(previous * 100), to = Math.round(target * 100);
  if (from === to || !Number.isFinite(to)) return;
  const direction = Math.sign(to - from);
  const unit = from % 100 === 0 && to % 100 === 0 ? 100 : 1;
  const steps = Math.min(12, Math.abs(to - from) / unit);
  const amounts = Array.from({length: steps + 1}, (_, i) => {
    if (!i) return money(previous);
    if (i === steps) return el.textContent;
    const value = from + unit * Math.round((to - from) * i / (steps * unit));
    return money(value / 100);
  });

  // 隐藏的原文一直保留最终金额，读屏和点击查看明细都不受滚动影响。
  const roll = document.createElement('span');
  roll.className = 'money-roll';
  roll.setAttribute('aria-hidden', 'true');
  roll.innerHTML = '<span></span><span class="money-window"><span></span><span></span></span>';
  const [prefix, reel] = roll.children;
  const [outgoing, incoming] = reel.children;
  el.classList.add('rolling');
  el.append(roll);
  // 跨位数或长金额时给右侧结算按钮留出空间。
  const main = el.closest('.s-main');
  const button = main.querySelector('.settle-mini');
  const width = button && button.offsetLeft > 0 ? button.offsetLeft - 10 : main.clientWidth;
  const longest = amounts.reduce((a, b) => a.length >= b.length ? a : b);
  outgoing.textContent = longest;
  const maxWidth = roll.offsetWidth;
  if (maxWidth > width && width > 0) roll.style.transform = 'scale(' + width / maxWidth + ')';

  // 静音时沿用同一段金币录音的时长，播放受阻时也能正常收尾。
  const duration = saveBuffer ? (saveBuffer.duration - saveOffset) * 1000 : 1065;
  let step = -1, progress = 0;
  function frame() {
    if (!el.isConnected) return;
    const elapsed = performance.now() - startedAt;
    const audio = soundProgress?.();
    progress = Math.max(progress, audio ?? elapsed / duration);
    if (progress >= 1 || elapsed > duration + 500 || document.hidden) {
      roll.remove();
      el.classList.remove('rolling');
      return;
    }
    // 前半程走过约 80%，最后一格留出约三分之一秒自然减速。
    const position = steps * (1 - Math.pow(1 - progress, 2.35));
    const index = Math.min(steps - 1, Math.floor(position));
    if (index !== step) {
      step = index;
      const a = amounts[index], b = amounts[index + 1];
      let n = 0;
      while (n < a.length && a[n] === b[n]) n++;
      prefix.textContent = a.slice(0, n);
      outgoing.textContent = a.slice(n);
      incoming.textContent = b.slice(n);
    }
    const shift = direction * (position - index);
    outgoing.style.transform = 'translateY(' + (-shift * 100) + '%)';
    incoming.style.transform = 'translateY(' + ((direction - shift) * 100) + '%)';
    requestAnimationFrame(frame);
  }
  frame();
}

function calendarPage() {
  const y = month.getFullYear(), m = month.getMonth();
  const kind = state.active;
  const cyc = cycleRange(y, m);
  const st = cycleStats(y, m, kind);
  const dict = state.data[kind].records;

  // 以周一为一周第一天（国内习惯）
  const gs = new Date(cyc.start); gs.setDate(gs.getDate() - ((gs.getDay() + 6) % 7));
  const ge = new Date(cyc.end); ge.setDate(ge.getDate() + (6 - ((ge.getDay() + 6) % 7)));
  const tk = todayKey();
  let cells = '';
  const cursor = new Date(gs);
  let guard = 0;
  while (cursor <= ge && guard++ < 60) {
    const k = ymd(cursor);
    const inCycle = cursor >= cyc.start && cursor <= cyc.end;
    const rec = inCycle ? dict[k] : null;
    const plan = inCycle && !rec && state.data[kind].plans?.[k];
    const off = !inCycle ? false : isOffDay(k);
    const isToday = inCycle && k === tk;
    const hname = inCycle && dateType(k, kind) === 'holiday' ? holidayName(k) || '节假日' : '';


    let cls = 'day';
    if (!inCycle) cls += ' outside';
    if (isToday) cls += ' is-today';
    if (inCycle && hname) cls += ' holiday';
    else if (inCycle && off) cls += ' weekend';
    if (plan) cls += ' is-planned';
    if (rec) cls += ' has ' + recordTone(kind, rec);

    const lfest = inCycle && !hname ? lunarFestival(k) : '';
    let second = '';
    if (!inCycle) second = '';
    else if (plan) second = `<span class="lunar">预·${esc(plan.shift)}</span>`;
    else if (hname && !rec) second = `<span class="lunar">${esc(hname.slice(0, 3))}</span>`;
    else if (rec) {
      const t = dayMiniText(kind, rec, k);
      second = t ? `<span class="lunar">${esc(t)}</span>` : '';
    } else if (lfest) {
      second = `<span class="lunar lf">${esc(lfest.slice(0, 3))}</span>`;
    } else if (LUNAR_SUPPORT) {
      const lt = lunarText(k);
      if (lt) second = `<span class="lunar">${esc(lt)}</span>`;
    }

    const debit = kind === 'site' && rec && (rec.type === 'borrow' || rec.type === 'settle');
    const wage = !rec ? 0 : debit ? -rec.amount : dayWage(k, rec, kind, cyc);
    const third = calendarWage(wage);
    const marked = inCycle && !rec && !plan && showCalendarRest(k, kind);
    const rest = marked ? '<span class="rest-tag" aria-hidden="true">休</span>' : '';
    const dayLabel = [k, isToday ? '今天' : '', hname, marked ? '标休' : '', rec ? dayDesc(rec, kind,k) : plan ? '预排'+dayDesc(plan,kind,k) : '', wage ? money(wage) : ''].filter(Boolean).join('，');

    cells += `<button type="button" class="${cls}" data-action="edit-day" data-date="${k}" ${inCycle ? '' : 'disabled'} aria-label="${esc(dayLabel)}" ${inCycle && isToday ? 'aria-current="date"' : ''}>
      ${rest}
      <span class="dnum">${cursor.getDate()}</span>
      ${second}
      ${third}
    </button>`;
    cursor.setDate(cursor.getDate() + 1);
  }

  const weekdays = ['一', '二', '三', '四', '五', '六', '日']
    .map((d, i) => `<span class="${i >= 5 ? 'we' : ''}">${d}</span>`).join('');

  const filled = cyc.dates.filter(k => dict[k]).length;
  const amount = money(st.net);
  const label = kind === 'site' ? '未结余款' : st.baseProrated ? '按记录结算' : '预估工资';
  return `
  ${periodHeader(cyc, filled)}
  <section class="summary" aria-label="工资概览">
    <svg aria-hidden="true" class="dial" viewBox="0 0 200 200" fill="none" stroke="currentColor">
      <circle cx="100" cy="100" r="98" stroke-opacity=".22"/>
      <circle cx="100" cy="100" r="84" stroke-width="10" stroke-dasharray="1 7.796" stroke-opacity=".38"/>
      <circle cx="100" cy="100" r="70" stroke-opacity=".26"/>
      <circle cx="100" cy="100" r="57" stroke-opacity=".25"/>
    </svg>
    <div class="s-main">
      <button type="button" class="pay-link" data-action="view" data-view="details" aria-label="${label}${amount}，查看明细">
        <span class="s-label">${label} ${ICON.chev}</span>
        <span class="s-money${amount.length > 9 ? ' long' : ''}" data-net="${st.net}">${amount}</span>
      </button>
      ${kind === 'regular' ? `<button class="settle-mini" type="button" data-action="settle-now" aria-pressed="${st.baseProrated}">${st.baseProrated ? '恢复整月' : '结算本月'}</button>` : ''}
    </div>
    <div class="s-stats">${summaryStats(kind, st)}</div>
  </section>

  <section class="card calendar-card${guard > 35 ? ' six' : ''}" aria-label="${cyc.label}，已记${filled}天">
    <div class="week">${weekdays}</div>
    <div class="days">${cells}</div>
    ${missReminder(kind, cyc)}
  </section>

  <div class="cal-actions${canSchedule(kind)?' with-sc':''}">
    <button class="btn btn-soft" type="button" data-action="open-timer">${ICON.clock}<span id="timerLabel">${timerLabel()}</span></button>
    ${canSchedule(kind)?`<button class="btn btn-soft" type="button" data-action="schedule">${ICON.calendar2}<span>模板</span></button>`:''}
    <button class="btn btn-primary" type="button" data-action="edit-today">
      ${ICON.plus}<span>记今天</span>
    </button>
  </div>
  ${kind === 'site' ? `<div class="cal-actions" style="grid-template-columns:1fr;margin-top:9px">
    <button class="btn btn-ghost" type="button" data-action="edit-today" data-type="borrow">记借支 / 结算</button>
  </div>` : ''}
  `;
}

function missReminder(kind, cyc) {
  const tk = todayKey();
  const dict = state.data[kind].records;
  let missed = 0, firstMissed = '';
  for (const k of cyc.dates) {
    if (k >= tk) break;
    if (isOffDay(k, kind)) continue;
    if (!dict[k]) { missed++; if (!firstMissed) firstMissed = k; }
  }
  if (!missed) return '';
  const date = parseD(firstMissed);
  return `<button class="reminder" type="button" data-action="edit-day" data-date="${firstMissed}">
    ${ICON.clock}<span><b>${missed}</b> 个工作日未记</span>
    <span class="go">补记 ${cyc.natural ? '' : (date.getMonth()+1)+'月'}${date.getDate()}日 ${ICON.chev}</span>
  </button>`;
}
