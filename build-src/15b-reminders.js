/* 工时提醒：设备偏好独立于账本，切换工种后按当前工种核对。 */
const REMIND_KEY = 'gongshi_reminder', REMIND_LAST = 'gongshi_reminder_last';
const reminderTimeOK = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const reminderClock = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
function readReminder() {
  let p;
  try { p = JSON.parse(rawGet(REMIND_KEY)); } catch (_) {}
  return {
    enabled: p?.enabled === true,
    freq: ['day','week','month'].includes(p?.freq) ? p.freq : 'day',
    time: reminderTimeOK(p?.time) ? p.time : '20:00',
    skipDone: p?.skipDone !== false, skipRest: p?.skipRest === true,
    from: scheduleDate(p?.from) ? p.from : ''
  };
}
let reminderPref = readReminder(), reminderDraft, reminderTick, reminderSeen = '';
function reminderEnd(freq, date) {
  if (freq === 'month') return cycleOfDay(ymd(date)).end;
  const end = parseD(ymd(date));
  if (freq === 'week') end.setDate(end.getDate() + (7 - end.getDay()) % 7);
  return end;
}
function reminderNext(p, now) {
  const day = parseD(ymd(now));
  if (p.time < reminderClock(now) || reminderShown(p,ymd(now)))
    day.setDate(day.getDate()+1);
  return reminderEnd(p.freq, day);
}
function reminderID(p,k) { return [k,p.freq,p.time].join('|'); }
function reminderShown(p,k) {
  const id = reminderID(p,k);
  return reminderSeen === id || rawGet(REMIND_LAST) === id;
}
function reminderPeriod(freq, end) {
  const k = ymd(end);
  if (freq === 'month') return cycleOfDay(k).dates;
  if (freq === 'day') return [k];
  return Array.from({length:7}, (_,i) => {
    const d = parseD(k);
    d.setDate(d.getDate()-6+i);
    return ymd(d);
  });
}
function reminderWorkday(k) {
  const r = curRecords()[k] || cur().plans?.[k];
  if (r?.shift) return WORK_SHIFTS.includes(r.shift);
  if (r?.unit === 'rest') return false;
  return !!r || (state.overrides[k] || autoType(k)) === 'workday';
}
function reminderInfo(p,end,preview) {
  const until = preview ? todayKey() : ymd(end);
  const days = reminderPeriod(p.freq,end).filter(k => k <= until && (!p.skipRest || reminderWorkday(k)));
  const missing = days.filter(k => !curRecords()[k]);
  const label = {day:'今天',week:'本周',month:'本工资周期'}[p.freq];
  const message = !days.length ? label+'没有需要记录的工作日。' :
    !missing.length ? label+'的工时已记完，可以再核对一下。' :
    p.freq === 'day' ? '今天的工时还没记，记得补上。' : label+'还有 '+missing.length+' 天未记工时。';
  return { message, skip: !days.length || (p.skipDone && !missing.length), target:missing[0] || ymd(end), missing:missing.length };
}
function renderReminderButton() {
  const btn = $('reminderBtn');
  btn.hidden = view !== 'settings' && view !== 'worker-settings';
  btn.classList.toggle('on',reminderPref.enabled);
  btn.setAttribute('aria-label','工时提醒，'+(reminderPref.enabled?'已开启':'已关闭'));
}
const nativeReminder = typeof window.AndroidBridge?.setReminderRule === 'function';
let nativeScheduleOK = false;
function openReminder() {
  reminderDraft = {...reminderPref};
  $('reminderTime').value = reminderDraft.time;
  $('reminderError').textContent = '';
  drawReminder();
  openSheet($('reminderDialog'));
}
function drawReminder() {
  const p = reminderDraft;
  if (nativeReminder) {
    $('reminderEnabledText').textContent = '开启系统通知';
    $('notificationSettings').hidden = false;
    $('notificationSettings').textContent = window.AndroidBridge.notificationsAllowed()
      ? '系统通知已允许 · 管理' : '系统通知未允许 · 去设置';
    $('reminderTest').textContent = '测试通知';
  }
  $$('[data-remind-switch]').forEach(btn => {
    const checked = p[btn.dataset.remindSwitch];
    btn.setAttribute('aria-checked',String(checked));
    btn.querySelector('.switch').classList.toggle('on',checked);
  });
  $$('[data-remind-freq]').forEach(btn => btn.setAttribute('aria-pressed',String(p.freq === btn.dataset.remindFreq)));
  const sd = state.cycleStartDay;
  const rule = {day:'每天', week:'每周日',month:sd === 1 ? '每月最后一天' : '工资周期末 · 每月'+(sd-1)+'日'}[p.freq];
  $('reminderRule').textContent = rule;
  $('reminderSkipLabel').textContent = p.freq === 'day' ? '当天已记则跳过' : (p.freq === 'week'?'本周':'本期')+'已记完则跳过';
  $('reminderRestLabel').textContent = p.freq === 'day' ? '休息日不提醒' : '漏记统计排除休息日';
  const d = reminderNext(p,new Date());
  $('reminderDate').textContent = p.enabled && reminderTimeOK(p.time)
    ? '计划时间  '+d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日 '+p.time : p.enabled ? '请选择时间' : '未开启';
}
function saveReminder() {
  const p = {...reminderDraft, time:$('reminderTime').value};
  if (!reminderTimeOK(p.time)) { $('reminderError').textContent = '请选择提醒时间'; return; }
  if (!p.enabled) p.from = '';
  if (p.enabled && (!reminderPref.enabled || p.time !== reminderPref.time || p.freq !== reminderPref.freq)) {
    const now = new Date();
    if (p.time < reminderClock(now)) now.setDate(now.getDate()+1);
    p.from = ymd(now);
  }
  if (!rawSet(REMIND_KEY,JSON.stringify(p))) { $('reminderError').textContent = '未保存，请检查本机存储空间'; return; }
  reminderPref = p;
  renderReminderButton();
  closeSheet($('reminderDialog'));
  syncReminder();
  if (nativeReminder && !nativeScheduleOK) return toast('系统排期失败，请重新保存提醒');
  if (p.enabled && nativeReminder && !window.AndroidBridge.notificationsAllowed()) {
    window.AndroidBridge.requestNotifications();
    return toast('规则已保存，须允许系统通知');
  }
  toast(p.enabled ? '已保存工时提醒' : '已关闭工时提醒');
}
function showReminder(p, end, test) {
  const info = reminderInfo(p,end,test);
  if (!test && info.skip) return;
  const dialog = $('reminderAlert');
  $('reminderTitle').textContent = test ? '提醒预览' : '工时提醒';
  $('reminderMessage').textContent = WORKER_META[state.active].name + ' · ' + (test && p.freq !== 'day' ? '截至今天，' : '') + info.message;
  const go = $('reminderGo');
  go.hidden = test;
  go.dataset.date = info.target;
  go.textContent = !info.missing ? '查看日历' : p.freq === 'day' ? '立即记录' : '补记'+(parseD(info.target).getMonth()+1)+'月'+parseD(info.target).getDate()+'日';
  go.dataset.edit = info.missing ? '1' : '';
  $('reminderDismiss').textContent = test ? '知道了' : '关闭';
  openSheet(dialog);
}
function checkReminder() {
  clearTimeout(reminderTick);
  if (nativeReminder && nativeScheduleOK) return;
  const p = reminderPref, now = new Date(), k = ymd(now);
  if (!p.enabled || document.hidden) return;
  reminderTick = setTimeout(checkReminder,60000-now.getSeconds()*1000-now.getMilliseconds()+50);
  if (k < p.from || reminderClock(now) < p.time || reminderShown(p,k) ||
      ymd(reminderEnd(p.freq,now)) !== k || document.querySelector('dialog[open],.kp-open,#viewport.dragging') ||
      document.activeElement?.matches('input,textarea,select')) return;
  reminderSeen = reminderID(p,k);
  rawSet(REMIND_LAST,reminderSeen);
  showReminder(p,now,false);
}
// 仅传日期标记，既不传工资、备注，也不依赖后台 WebView。
function reminderPayload(p) {
  if (!p.enabled) return {enabled:false};
  const flags = Object.create(null), records=curRecords();
  const days=new Set([...Object.keys(records), ...Object.keys(cur().plans || {}),
    ...Object.keys(state.overrides), ...Object.keys(ensureHolidays()), ...MAKEUP_WORKDAYS]);
  for (const k of days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    flags[k]=(reminderWorkday(k)?1:0) | (records[k]?2:0);
  }
  return {...p,cycleStartDay:state.cycleStartDay,flags};
}
function syncReminder() {
  if (nativeReminder) {
    try {
      nativeScheduleOK=window.AndroidBridge.setReminderRule(JSON.stringify(reminderPayload(reminderPref)))===true;
    } catch (_) { nativeScheduleOK=false; }
  }
  checkReminder();
}
window.refreshWorkNotifications = () => {
  if (!booted || !nativeReminder) return;
  syncReminder();
  if ($('reminderDialog').open) drawReminder();
};
function testReminder() {
  const end=reminderEnd(reminderDraft.freq,new Date());
  if (nativeReminder) window.AndroidBridge.testNotification(reminderInfo(reminderDraft,end,true).message);
  else showReminder(reminderDraft,end,true);
}
function bindReminder() {
  $('notificationSettings').onclick=()=>window.AndroidBridge?.openNotificationSettings?.();
  $('reminderTime').addEventListener('input',e => {
    reminderDraft.time = e.target.value;
    $('reminderError').textContent = '';
    drawReminder();
  });
  $('reminderDialog').addEventListener('click',e => {
    const btn = e.target.closest('[data-remind-switch],[data-remind-freq]');
    if (!btn) return;
    const key = btn.dataset.remindSwitch;
    if (key) reminderDraft[key] = !reminderDraft[key];
    else reminderDraft.freq = btn.dataset.remindFreq;
    drawReminder();
  });
  document.addEventListener('visibilitychange',checkReminder);
  document.addEventListener('close',e => { if (e.target.tagName === 'DIALOG') checkReminder(); },true);
  window.addEventListener('pageshow',checkReminder);
  window.addEventListener('storage',e => {
    if (e.key !== REMIND_KEY && e.key !== null) return;
    reminderPref = readReminder();
    renderReminderButton();
    syncReminder();
  });
  syncReminder();
}

