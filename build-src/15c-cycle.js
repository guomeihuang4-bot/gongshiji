/* ==================== 工资周期 ==================== */
function cycleLabelFor(day) {
  if (day <= 1) return '1号 - 本月月底';
  return day + '号 - 下月' + (day - 1) + '号';
}

function openCycleDialog() {
  const cur = state.cycleStartDay || 1;
  const rows = [];
  for (let d = 1; d <= 28; d++) {
    rows.push(`<button class="wheel-item ${d === cur ? 'on' : ''}" type="button" data-action="wheel-pick" data-day="${d}">${cycleLabelFor(d)}</button>`);
  }
  const el = $('cycleDialog');
  el.innerHTML = `<div class="sheet-inner">
    <div class="grip"></div>
    <div class="sheet-head">
      <div><h2>工资周期</h2><p>上下拨动选择：这个月几号到下面个月几号</p></div>
      <button class="close-x" type="button" data-action="close-sheet" data-sheet="cycleDialog" aria-label="关闭">×</button>
    </div>
    <div class="sheet-body">
      <p class="help">选「26号 - 下月25号」，则 11 月的账显示 <b>11月26日 - 12月25日</b>，算 11 月的工资。选「1号 - 本月月底」就是普通自然月。所有工种共用这个周期。</p>
      <div class="wheel-wrap">
        <div class="wheel-mid"></div>
        <div class="wheel" id="cycleWheel" role="listbox" aria-label="工资周期">
          <div class="wheel-pad"></div>
          ${rows.join('')}
          <div class="wheel-pad"></div>
        </div>
      </div>
      <p class="help center" style="color:#b3bfce">上下拨动选择</p>
    </div>
    <div class="sheet-foot row">
      <button class="btn btn-ghost" type="button" data-action="close-sheet" data-sheet="cycleDialog">取消</button>
      <button class="btn btn-primary" type="button" data-action="apply-cycle-wheel">确定</button>
    </div>
  </div>`;
  openSheet(el);
  const w = $('cycleWheel');
  if (w) {
    const upd = () => {
      const idx = Math.max(0, Math.min(27, Math.round(w.scrollTop / 44)));
      w.querySelectorAll('.wheel-item').forEach((it, i) => it.classList.toggle('on', i === idx));
    };
    w.addEventListener('scroll', upd, { passive: true });
    w.scrollTop = (cur - 1) * 44;
    upd();
  }
}

function setCycle(day,confirmed=false) {
  day = Math.round(num(day, 1, 1, 28));
  if(!confirmed && day!==state.cycleStartDay){
    const info=[];
    for(const kind of WORKER_ORDER){
      const w=state.data[kind], moved=new Set();
      for(const k of Object.keys(w.records)){
        const d=parseD(k), key=n=>MONTH_KEY(new Date(d.getFullYear(),d.getMonth()-(d.getDate()<n?1:0),1));
        if(key(day)!==key(state.cycleStartDay))moved.add(key(state.cycleStartDay)+' → '+key(day));
      }
      if(moved.size)info.push(WORKER_META[kind].name+' '+[...moved].join('、'));
      for(const [mk,m] of Object.entries(w.monthly)){
        const amt=arr=>sum((arr||[]).map(i=>i.amount));
        if(amt(m.deductions)||amt(m.allowances)||m.leaveHours||m.prorate)info.push(WORKER_META[kind].name+mk+' 扣款 '+money(amt(m.deductions))+' 补贴 '+money(amt(m.allowances))+' 调休 '+(m.leaveHours||0)+'h'+(m.prorate?' 按出勤折算':''));
      }
    }
    if(info.length)return confirmDialog('改为每月 '+day+' 日起算？','所有记录按日期重新归期，扣款、补贴、调休和折算保留在原月份。\n'+info.join('\n'),()=>setCycle(day,true));
  }
  const here = currentCycle().dates.includes(todayKey());
  if (!commitChange(() => { state.cycleStartDay = day; })) {
    closeSheet($('cycleDialog')); return toast(saveError());
  }
  if (here) showTodayCycle();
  closeSheet($('cycleDialog'));
  render();
  syncReminder();
  toast(day === 1 ? '已改为自然月' : '已设为每月 ' + day + ' 号起');
}

/* ==================== 计时器 ==================== */
let timerTick = 0;
function openTimer() {
  const el = $('timerDialog');
  el.innerHTML = `<div class="sheet-inner">
    <div class="grip"></div>
    <div class="sheet-head">
      <div><h2>计时</h2><p>上班点开始，下班点结束</p></div>
      <button class="close-x" type="button" data-action="close-timer" aria-label="关闭">×</button>
    </div>
    <div class="sheet-body">
      <div class="about-hero" style="padding-top:6px">
        <div id="timerClock" style="font-size:46px;font-weight:700;letter-spacing:2px;color:var(--blue);font-variant-numeric:tabular-nums">00:00:00</div>
        <p id="timerState" style="font-size:12px;color:var(--muted-2)">没有在计时</p>
      </div>
      ${state.active === 'regular' ? `<label class="field">计时用途<div class="input-unit"><select id="timerMode" aria-label="计时用途">
        <option value="shift">整班 · 超过 ${fullDayHours()} 小时算加班</option><option value="ot">仅加班</option>
      </select></div></label>` : ''}
      <label class="field">整班归属日期<div class="input-unit"><input type="date" id="timerDate" value="${todayKey()}"></div></label>
      <div class="grid2" style="margin-top:8px">
        <button class="btn btn-soft" type="button" data-action="timer-toggle" id="timerToggle">开始</button>
        <button class="btn btn-ghost" type="button" data-action="timer-reset">清零</button>
      </div>
      <div id="timerError" role="alert"></div>
      <button class="btn btn-primary btn-block" type="button" data-action="timer-finish" style="margin-top:10px">结束并记到所选日</button>
      <p class="help">${state.active === 'free' ? '自由工种需手动填写金额。' : state.active === 'piece' ? '计件需手动填写数量。' : '按分钟取整后换算为小时，保留两位小数。'}保存记录后清零，取消记工会保留计时。</p>
    </div>
  </div>`;
  openSheet(el);
  timerRefresh();
  clearInterval(timerTick);
  timerTick = setInterval(timerRefresh, 1000);
}

function timerElapsed() {
  const t = state.timer;
  if (!t) return 0;
  let ms = num(t.acc, 0, 0);
  if (t.start && !t.paused) ms += Date.now() - num(t.start, Date.now(), 0, 1e15);
  return Math.max(0, ms);
}

function timerRefresh() {
  const clk = $('timerClock');
  if (!clk) { clearInterval(timerTick); return; }
  const ms = timerElapsed();
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  clk.textContent = pad(h) + ':' + pad(m) + ':' + pad(s);
  const t = state.timer;
  const st = $('timerState');
  if (st) st.textContent = !t ? '没有在计时' : t.paused ? '已暂停' : '正在计时…';
  const btn = $('timerToggle');
  if (btn) btn.textContent = !t ? '开始' : t.paused ? '继续' : '暂停';
}

function timerLabel() {
  return !state.timer ? '计时' : state.timer.paused ? '计时已暂停' : '计时中';
}
function updateTimer(next) {
  const ok = commitChange(() => { state.timer = next && {...next,first:state.timer?.first||state.timer?.start||next.start}; });
  $('timerError').textContent = ok ? '' : saveError();
  timerRefresh();
  if ($('timerLabel')) $('timerLabel').textContent = timerLabel();
  return ok;
}
function timerToggle() {
  const t = state.timer;
  if (t && !t.paused) updateTimer({start:0, paused:true, acc:timerElapsed()});
  else updateTimer({start:Date.now(), paused:false, acc:t ? t.acc : 0});
}
function timerReset() {
  if (state.timer) confirmDialog('清零计时？', '本次计时将被清除，已保存的记工记录不受影响。', () => updateTimer(null));
}
function timerFinish(confirmed=false) {
  const ms = timerElapsed();
  const mins = Math.round(ms / 60000);
  if (mins < 1 || ms > 86400000) {
    $('timerError').textContent = ms > 86400000 ? '已超过 24 小时，请按日期分开记工。' : '计时不足半分钟，请继续计时。';
    return;
  }
  const k=$('timerDate').value, start=state.timer?.first||state.timer?.start;
  if(!scheduleDate(k))return $('timerError').textContent='请选择有效日期';
  if(start && ymd(new Date(start))!==todayKey() && !confirmed){
    if(!updateTimer({start:0,paused:true,acc:ms}))return;
    return confirmDialog('跨日计时',ymd(new Date(start))+' 开始，共 '+mins+' 分钟，整班记入 '+k+'？取消可改归属日期。',()=>timerFinish(true));
  }
  if (!updateTimer({start:0, paused:true, acc:ms})) return;
  const overtime = $('timerMode')?.value === 'ot';
  clearInterval(timerTick);

  closeSheet($('timerDialog'), () => openEditor(k, {timer:{hours:round2(mins / 60), overtime}}));
}
