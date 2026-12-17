/* =====================================================================
   事件与启动
   ===================================================================== */

/* ---------- 设置字段写入 ---------- */
function settingsKind() {
  return (view === 'settings' || view === 'worker-settings') && settingsWorker && WORKER_ORDER.includes(settingsWorker) ? settingsWorker : state.active;
}

function curMonthly() {
  const kind = settingsKind();
  const mk = MONTH_KEY(month);
  if (!state.data[kind].monthly[mk]) {
    state.data[kind].monthly[mk] = defaultMonthlySeed(kind);
  }
  return state.data[kind].monthly[mk];
}

const settingLimits = {
  daysPerMonth:[1,31], hoursPerDay:[0.5,24], defaultHours:[0,24],
  baseSalary:[0,1e8], hourlyRate:[0,1e8], mulWeekday:[0,10], mulWeekend:[0,10], mulHoliday:[0,10]
};
let pendingSetting = null;
function numericSettingValue(input) {
  const [min,max] = settingLimits[input.dataset.set] || [0,1e6];
  return validDecimal(input.value, max) && Number(input.value) >= min ? Number(input.value) : null;
}

// 编辑中的数字只用于预览。即使这时触发页面自动保存，也不会写入半截数值。
function finishNumericSetting(input) {
  if (!pendingSetting || pendingSetting.input !== input) return;
  const {kind, original} = pendingSetting;
  pendingSetting = null;
  const key = input.dataset.set;
  const value = numericSettingValue(input);
  if (value === null) {
    input.value = original ?? '';
    const [min,max] = settingLimits[key] || [0,1e6];
    toast(`请输入 ${min} 到 ${max} 之间的数值，已恢复原值`);
  } else if (value !== original && !commitChange(() => { state.data[kind].settings[key] = value; })) {
    input.value = original ?? '';
    toast(saveError());
  }
  updateWorkerSummary();
  updateHourlyHint();
}

function updateHourlyHint(s = state.data.regular.settings) {
  const el = $('hourlyHint');
  if (el) el.innerHTML = regularHourlyHint(s);
}

function onFieldInput(e) {
  const t = e.target;
  if (!t || !t.dataset) return;
  if (t.dataset.set) {
    const key = t.dataset.set, kind = settingsKind();
    const settings = state.data[kind].settings;
    if (t.dataset.num) {
      if (pendingSetting?.input !== t) {
        finishNumericSetting(pendingSetting?.input);
        pendingSetting = {input:t, kind, original:settings[key]};
      }
      const value = numericSettingValue(t);
      if (kind === 'regular') updateHourlyHint(value === null ? settings : {...settings, [key]:value});
      return;
    }
    if(!commitChange(()=>{
      const s=state.data[kind].settings;
      if(key==='unit')s.unit=t.value.slice(0,6);
      if(key==='defaultShift')s.defaultShift=WORK_SHIFTS.includes(t.value)?t.value:'白班';
    })){t.value=settings[key];toast(saveError());}
    updateWorkerSummary();updateHourlyHint();return;
  }
  if(t.dataset.mon||t.dataset.item){
    const [prefix,idx,field]=(t.dataset.item||'').split(':');
    const piece=prefix==='pieceItems';
    if(!commitChange(()=>{
      if(t.dataset.mon){curMonthly()[t.dataset.mon]=num(t.value,0,0,744);return;}
      const row=(piece?state.data.piece.settings.items:curMonthly()[prefix])[idx];
      if(field==='name')row.name=t.value.slice(0,piece?20:30);
      else row[field]=num(t.value,0,0,piece?1e6:1e7);
    })){const saved=t.dataset.mon?monthPeek(settingsKind(),MONTH_KEY(month))[t.dataset.mon]:
       (piece?state.data.piece.settings.items:monthPeek(settingsKind(),MONTH_KEY(month))[prefix])[idx]?.[field];
      t.value=saved||'';toast(saveError());return;}
    t.removeAttribute('aria-invalid');
    if(piece)updateWorkerSummary();
  }

}

/* ---------- 点击 ---------- */
function redrawSettings(change,prefix){
  const y=scrollY;
  if(!commitChange(change))return toast(saveError());
  render();window.scrollTo(0,y);
  if(prefix){
    const inputs=Array.from(document.querySelectorAll('#mainSettings [data-item]')).filter(i=>i.dataset.item.startsWith(prefix+':')&&i.dataset.item.endsWith(':name'));
    const input=inputs[inputs.length-1];
    if(input){input.focus({preventScroll:true});input.scrollIntoView({block:'center'});}
  }
}

function switchWorker(w) {
  if (!WORKER_ORDER.includes(w) || w === state.active) return;
  if (!commitChange(() => { state.active = w; })) return toast(saveError());
  if (window.GongKeypad) window.GongKeypad.close();
  if (view === 'settings' || view === 'worker-settings') settingsWorker = w;
  render();
  toast('已切到' + WORKER_META[w].name);
}
function closePageMenu(after) {
  const menu = $('workerMenu').open ? $('workerMenu') : $('pageSideMenu');
  if (!menu.open || menu.classList.contains('closing')) return;
  menu.classList.add('closing');
  const finish = () => {
    if (!menu.classList.contains('closing')) return;
    menu.close();
    menu.classList.remove('closing');
    $(menu.id === 'workerMenu' ? 'workerBtn' : 'aboutBtn').setAttribute('aria-expanded','false');
    after?.();
  };
  const motion = menu.getAnimations?.().find(a => a.animationName === 'drawerEnter');
  if (motion) motion.finished.then(finish,finish);
  else finish();
}
function bindPageMenu() {
  const dlg = $('expenseDialog');
  for (const menu of [$('pageSideMenu'), $('workerMenu')]) {
    menu.addEventListener('cancel', e => { e.preventDefault(); closePageMenu(); });
    let outside = false;
    menu.addEventListener('pointerdown', e => { outside = e.clientX >= menu.getBoundingClientRect().right; });
    menu.addEventListener('click', e => {
      if (e.target === menu && outside && e.clientX >= menu.getBoundingClientRect().right) closePageMenu();
    });
  }
  dlg.addEventListener('cancel', e => { e.preventDefault(); backFromBook(); });
}
// 仅在首次进入时从当前主文件创建账本，返回后保留本次会话的月份和筛选。
function openExpenseBook() {
  const dlg = $('expenseDialog');
  if (dlg.open) return;
  let frame = $('expenseFrame');
  if (!frame) {
    frame = document.importNode($('expenseSource').content.querySelector('iframe'), true);
    // 每次打开主文件都创建新的浏览上下文，避免沿用历史页面的子框架。
    frame.name = 'worklog-book-' + Date.now().toString(36);
    frame.addEventListener('load', () => {
      if (frame.contentDocument?.querySelector('#editForm') && frame.contentDocument?.querySelector('#bills')) return;
      if (frame.isConnected) {
        dlg.close();
        frame.remove();
        toast('记账页未能加载，请重新打开工时记');
      }
    });
    frame.worklog = {
      installKeys: window.GongKeypad.installForExpense,
      files: window.AndroidBridge ? {saveFile:(name,text)=>window.AndroidBridge.saveFile(name,text)} : null,
      leave() { if (dlg.open) dlg.close(); }
    };
    dlg.appendChild(frame);
  }
  dlg.showModal();
  const keys=frame.contentWindow?.GongKeypad;
  if(keys)keys.setSystemKb(keys.isSystemKb());
}
function backFromBook() {
  const frame = $('expenseFrame');
  if (!frame?.contentWindow?.__onBack?.()) $('expenseDialog').close();
}
function onClick(e) {
  const t = e.target.closest('[data-action]');
  if (!t) return;
  const a = t.dataset.action;

  switch (a) {
    case 'detail-mode': {
      if (view !== 'details' || t.dataset.mode === detailMode) return;
      detailMode = t.dataset.mode === 'charts' ? 'charts' : 'text';
      try { localStorage.setItem(DETAIL_MODE_KEY,detailMode); } catch (_) {}
      render();
      document.querySelector('.detail-modes [aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    case 'income-scope': {
      if (view !== 'details' || !chartModel || t.dataset.scope === incomeScope) return;
      incomeScope = t.dataset.scope === 'active' ? 'active' : 'all';
      const {st} = chartModel;
      chartModel.income = incomeData(st);
      detailPlots.get('incomePlot')?.dispose();
      $('incomePanel').innerHTML = ringMarkup(st,chartModel.income);
      drawIncome(chartModel.income);
      document.querySelector('.income-scopes [aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    case 'expenses':
      closePageMenu(openExpenseBook);
      return;
    case 'toggle-page-menu':
    case 'toggle-worker-menu': {
      const menu = $(t.getAttribute('aria-controls'));
      if (menu.open) closePageMenu();
      else {
        menu.showModal();
        menu.scrollTop = 0;
        t.setAttribute('aria-expanded','true');
      }
      return;
    }
    case 'close-page-menu': closePageMenu(); return;
    case 'view': pager.navigate(t.dataset.view); return;
    case 'current-cycle': showTodayCycle(); render(); return;
    case 'toggle-settings-menu': {
      const menu = $('settingsWorkerChoices');
      if (menu) { menu.hidden = !menu.hidden; t.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true'); }
      return;
    }
    case 'open-worker-settings':
      showWorkerSettings(true); return;
    case 'back-settings':
      showWorkerSettings(false); return;
    case 'settings-worker': {
      const w = t.dataset.w;
      if (!WORKER_ORDER.includes(w)) return;
      if (!commitChange(() => { state.active = w; })) return toast(saveError());
      settingsWorker = w;
      render();
      return;
    }
    case 'prev-month': changeMonth(-1); return;
    case 'next-month': changeMonth(1); return;
    case 'set-worker': closePageMenu(() => switchWorker(t.dataset.w)); return;
    case 'edit-day': openEditor(t.dataset.date); return;
    case 'edit-today': openEditor(todayKey(), { type: t.dataset.type }); return;
    case 'go-today': {
      showTodayCycle();
      view = 'calendar';
      render();
      openEditor(todayKey());
      return;
    }
    case 'schedule': return openSchedule();
    case 'del-plan': return confirmDialog('取消预排？',editingKey+' 的预排班将被删除。',()=>{
      if(!commitChange(()=>{delete state.data[editorKind].plans[editingKey];})) { $('entryError').textContent=saveError();return; }
      closeSheet($('editor'));render();toast('已取消预排');
    });
    case 'close-editor': dismissSheet($('editor')); return;
    case 'save-entry': saveEntry(); return;
    case 'del-record': deleteCurrentRecord(); return;
    case 'pick-shift': {
      editorDraft.shift = t.dataset.v;
      refreshEditorBody();
      return;
    }
    case 'set-daytype': {
      const v = t.dataset.t;
      editorDraft.dayOverride = v === 'auto' ? null : v;
      if (window.GongKeypad) window.GongKeypad.close();
      $('editor').innerHTML = editorShell(curRecords()[editingKey]);
      bindEditorStatic();
      return;
    }
    case 'quick-ot': {
      editorDraft.otHours = t.dataset.v === '0' ? '' : t.dataset.v;
      if (editorDraft.otSplit) {
        // 总数变了：把差额补进「平时」档，再让其它档自动平衡
        const total = num(editorDraft.otHours, 0, 0, 24);
        const arr = (editorDraft.otSplit || [0, 0, 0]).map(x => num(x, 0, 0, 24));
        editorDraft.otSplit = [Math.max(0, round2(total - arr[1] - arr[2])), arr[1], arr[2]];
        rebalanceSplit(0, editorDraft.otSplit[0]);
      }
      refreshEditorBody();
      return;
    }
    case 'toggle-otsplit': {
      if (editorDraft.showSplit && $$('#editorBody .ot-row input').some(el => !validDecimal(el.value, 24))) {
        toast('拆分小时应在 0 到 24 之间');
        return;
      }
      editorDraft.showSplit = !editorDraft.showSplit;
      refreshEditorBody();
      return;
    }
    case 'reset-otsplit': {
      editorDraft.otSplit = null;
      editorDraft.showSplit = false;
      refreshEditorBody();
      return;
    }
    case 'quick-rh': { editorDraft.regularHours = t.dataset.v; refreshEditorBody(); return; }
    case 'quick-hours': { editorDraft.hours = t.dataset.v; refreshEditorBody(); return; }
    case 'quick-units': { editorDraft.units = t.dataset.v; refreshEditorBody(); return; }
    case 'site-type': {
      editorDraft.type = t.dataset.v;
      if (t.dataset.v !== 'work') editorDraft.amount = editorDraft.amount || '';
      refreshEditorBody();
      return;
    }
    case 'site-unit': { editorDraft.unit = t.dataset.v; refreshEditorBody(); return; }
    case 'pick-piece': {
      const item = curSettings().items[Number(t.dataset.idx)];
      if (!item) return;
      const list = editorDraft.items;
      let idx = list.findIndex(it => it.name === item.name && Number(it.rate) === item.rate);
      if (idx < 0) {
        idx = list.findIndex(it => !it.qty);
        if (idx < 0) idx = list.length;
        if (idx >= 8) return;
        list[idx] = {name:item.name, qty:'', rate:String(item.rate)};
      }
      if (window.GongKeypad) window.GongKeypad.close();
      refreshEditorBody();
      const input = document.querySelector(`#editorBody [data-field="pqty${idx}"]`);
      if (input) {
        if (sysKbOn()) { input.readOnly = false; input.inputMode = 'decimal'; }
        input.focus();
      }
      return;
    }
    case 'add-piece': {
      if (editorDraft.items.length >= 8) { toast('最多 8 项'); return; }
      const s = state.data.piece.settings;
      const first = s.items[0] || { name: '', rate: '' };
      editorDraft.items.push({ name: '', qty: '', rate: first.rate || '' });
      refreshEditorBody();
      return;
    }
    case 'del-piece': {
      if (editorDraft.items.length <= 1) { editorDraft.items[0] = { name: '', qty: '', rate: '' }; refreshEditorBody(); return; }
      editorDraft.items.splice(Number(t.dataset.idx), 1);
      refreshEditorBody();
      return;
    }

    case 'open-reminder': openReminder(); return;
    case 'reminder-save': saveReminder(); return;
    case 'reminder-test': testReminder(); return;
    case 'reminder-go': {
      $('reminderAlert').close();
      const k = t.dataset.date;
      const {y,m} = cycleMonthOf(k);
      month = new Date(y,m,1);
      view = 'calendar';
      render();
      if (t.dataset.edit) openEditor(k);
      return;
    }
    case 'cycle': openCycleDialog(); return;
    case 'close-sheet': {
      const el = $(t.dataset.sheet);
      if (el) dismissSheet(el);
      return;
    }

    case 'wheel-pick': {
      const w = $('cycleWheel');
      const d = Number(t.dataset.day) || 1;
      if (w) {
        w.scrollTop = (d - 1) * 44;
        const idx = d - 1;
        w.querySelectorAll('.wheel-item').forEach((it, i) => it.classList.toggle('on', i === idx));
      }
      return;
    }
    case 'apply-cycle-wheel': {
      const w = $('cycleWheel');
      const d = w ? Math.round(w.scrollTop / 44) + 1 : 1;
      setCycle(Math.max(1, Math.min(28, d)));
      return;
    }

    case 'about': openAbout(); return;
    case 'toggle-syskb': {
      const on = !sysKbOn();
      setSysKb(on);
      toast(on ? '已改用手机自带键盘' : '已恢复内置键盘');
      const btn = $('aboutSysKbBtn');
      if (btn) btn.textContent = aboutSysKbLabel();
      const st = $('aboutSysKbState');
      if (st) st.innerHTML = '当前使用：<b>' + (on ? '手机自带键盘' : '内置键盘') + '</b>';
      return;
    }

    case 'copy-html': {
      if (typeof window.AndroidBridge?.exportSource === 'function') window.AndroidBridge.exportSource();
      else copyText(sourceHTML(), t);
      return;
    }
    case 'copy-gh': {
      copyText(t.dataset.url || 'https://github.com/guomeihuang4-bot/gongshiji', t);
      return;
    }

    case 'open-bg': openBg(); return;
    case 'set-bg-preset': setBgPreset(t.dataset.id); return;
    case 'pick-bg-image': $('bgFile').click(); return;
    case 'remove-bg-image': setBgPreset(theme.preset); return;
    case 'bg-fit': theme.fit = t.dataset.v === 'contain' ? 'contain' : 'cover'; saveTheme(); applyBackground(); openBg(); return;
    case 'reset-bg': resetBg(); return;

    case 'payslip': openPayslip(); return;
    case 'print-payslip': doPrint(); return;
    case 'save-payslip-img': savePayslipImage(); return;

    case 'backup': exportBackup(); return;
    case 'import': $('importFile').click(); return;
    case 'export-csv': exportCSV(); return;
    case 'clear-worker': clearWorkerData(); return;

    case 'restore-date':{
      const k=t.dataset.date,{y,m}=cycleMonthOf(k),prior=state.overrides[k];
      const before=cycleStats(y,m,'regular').net;
      let after;
      try{delete state.overrides[k];after=cycleStats(y,m,'regular').net;}finally{state.overrides[k]=prior;}
      return confirmDialog('恢复共享日期？',k+' 将对全部工种恢复自动分类，正式工本期实发变化 '+money(round2(after-before)),()=>redrawSettings(()=>{delete state.overrides[k];}));
    }
    case 'add-item':
    case 'del-item':{
      const p=t.dataset.kind;
      const add=t.dataset.action==='add-item';
      return redrawSettings(()=>{
        const arr=curMonthly()[p];
        if(add){if(arr.length>=30)return toast('最多 30 项');arr.push({name:'',amount:0});}
        else arr.splice(Number(t.dataset.idx),1);
      },add?p:null);
    }
    case 'add-rate':
    case 'del-rate':{
      const add=t.dataset.action==='add-rate';
      return redrawSettings(()=>{
        const arr=state.data.piece.settings.items;
        if(!add)arr.splice(Number(t.dataset.idx),1);
        if(!arr.length||add&&arr.length<30)arr.push({name:'',rate:0});
      },add?'pieceItems':null);
    }
    case 'simulate-leave':return redrawSettings(()=>{const m=curMonthly();m.simulate=!m.simulate;});
    case 'set-leave-order':return redrawSettings(()=>{curMonthly().leaveOrder=t.dataset.v==='high'?'high':'low';});

    case 'toggle-sound': {
      if (!commitChange(() => { state.sound = !state.sound; })) return toast(saveError());
      t.classList.toggle('on', state.sound);
      t.setAttribute('aria-checked', String(state.sound));
      return;
    }
    case 'rest-option':
    case 'toggle-rest-mark':
    case 'rest-preset': {
      const kind = settingsKind();
      const saved = commitChange(() => {
        const marks = state.data[kind].settings.calendarMarks;
        if (a === 'toggle-rest-mark') {
          const day = Number(t.dataset.dow);
          marks.days[day] = marks.days[day] ? 0 : 1;
        } else if (a === 'rest-preset') {
          const preset = Number(t.dataset.preset);
          marks.days = REST_MARK_PRESETS[preset].days.slice();
          if (preset === 2) marks.holiday = false;
        } else {
          const key = t.dataset.attr;
          marks[key] = !marks[key];
        }
      });
      if (!saved) return toast(saveError());
      updateRestMarkControls(t.closest('.sc-body'), state.data[kind].settings.calendarMarks);
      return;
    }

    case 'open-timer': openTimer(); return;
    case 'close-timer': dismissSheet($('timerDialog')); return;
    case 'timer-toggle': timerToggle(); return;
    case 'timer-reset': timerReset(); return;
    case 'timer-finish': timerFinish(); return;

    case 'cancel-confirm': $('confirmDialog').close(); confirmCb = null; return;
    case 'setup-save': saveSetup(); return;
    case 'setup-skip': continueSetup(); return;
    case 'settle-now': {
      if (state.active !== 'regular') return;
      const mk = MONTH_KEY(month);
      const prorate = !monthPeek('regular', mk).prorate;
      if (!commitChange(() => {
        const monthly = state.data.regular.monthly;
        if (!monthly[mk]) monthly[mk] = defaultMonthlySeed('regular');
        monthly[mk].prorate = prorate;
      })) return toast(saveError());
      render();
      toast(prorate ? '本周期底薪按已记录的应出勤日折算' : '本周期已恢复整月结算');
      return;
    }
    default: return;
  }
}

/* ---------- 月份 ---------- */
function changeMonth(n) {
  const d = new Date(month.getFullYear(), month.getMonth() + n, 1);
  if (d.getFullYear() < 2000 || d.getFullYear() > 2059) { toast('超出可查看范围'); return; }
  month = d;
  render();
}

/* ---------- 数据导出 / 导入 ---------- */
function download(name, text, type) {
  if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
    try { if(window.AndroidBridge.saveFile(name, text)===false)return toast('保存失败，请重试'); toast('已请求保存，请在文件管理器核实：' + name); return; } catch (e) { }
  }
  const blob = new Blob([text], { type: type || 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast('已请求下载，请核实文件：' + name);
}

function exportBackup() {
  if (corruptRaw !== null) {
    download('工时记原始数据-' + todayKey() + '.txt', corruptRaw, 'text/plain');
    return;
  }
  download('工时记备份-' + todayKey() + '.json', JSON.stringify(state, null, 2), 'application/json');
}

function csvEscape(v) {
  return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
}

function exportCSV() {
  const kind = state.active;
  const y = month.getFullYear(), m = month.getMonth();
  const cyc = cycleRange(y, m);
  const dict = state.data[kind].records;
  const head = ['日期', '星期', '日期类型','放假名称','加班档位','平时小时','休息日小时','节假日小时', '工种', '摘要', '金额', '备注'];
  const lines = [head.map(csvEscape).join(',')];
  cyc.dates.forEach(k => {
    const rec = dict[k];
    const d = parseD(k);
    lines.push([
      k, '周' + WEEK_CN[d.getDay()], TYPE_LABEL[dateType(k)] || '', holidayName(k),
      kind==='regular'?(rec?.otSplit?'拆分':OT_LABEL[legalOtKey(k)]):'',
      ...OT_KEYS.map(key=>kind==='regular'&&rec?sum(otPartsOf(k,rec).filter(p=>p.key===key).map(p=>p.h)):''),
      WORKER_META[kind].name,
      rec ? dayDesc(rec, kind,k) : '',
      rec ? (kind === 'site' && rec.type !== 'work' ? -rec.amount : dayWage(k, rec, kind)) : '',
      rec ? (rec.note || '') : ''
    ].map(csvEscape).join(','));
  });
  download(`工时记-${WORKER_META[kind].name}-${y}${pad(m + 1)}.csv`, '\ufeff' + lines.join('\r\n'), 'text/csv');
}

function validateNumbers(o,invalid){
  if(o==null)return;
  if(typeof o!=='object'||Array.isArray(o))invalid();
  const bounds={...settingLimits,amount:[0,1e7],hours:[0,24],otHours:[0,24],regularHours:[0,24],units:[0,30],cycleStartDay:[1,28],leaveHours:[0,744]};
  for(const key of ['rate','rateOut','dayRate','dayRateOut','hourRate','hourRateOut','otRate','otRateOut','packageRate','qty','pkgQty','pkgRate'])bounds[key]=[0,1e6];
  for(const [key,[min,max]] of Object.entries(bounds)){
    if(!Object.prototype.hasOwnProperty.call(o,key))continue;
    const v=o[key];
    if(v===null && ['regularHours','hourlyRate'].includes(key))continue;
    if(!Number.isFinite(v)||v<min||v>max||key==='cycleStartDay'&&!Number.isInteger(v))invalid();
  }
  if('items' in o){
    if(!Array.isArray(o.items)||o.items.length>30)invalid();
    for(const i of o.items){if(!i||!Number.isFinite(i.rate))invalid();validateNumbers(i,invalid);}
  }
  if('payRule' in o){
    if(!o.payRule||Object.keys(snapshot({})).some(k=>!Object.prototype.hasOwnProperty.call(o.payRule,k)))invalid();
    validateNumbers(o.payRule,invalid);
  }
}
function checkBackup(data, legacy) {
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  const invalid = () => { throw new Error('备份格式不完整，未更改现有记录'); };
  if (!obj(data)) invalid();
  if (legacy) {
    if ((data.v != null && data.v !== 2) || !obj(data.records)) invalid();
  } else if (data.v !== 3 || !obj(data.data)) invalid();
  validateNumbers(data,invalid);
  if(legacy){validateNumbers(data.regular,invalid);validateNumbers(data.temp,invalid);}
  checkImportedHours(data,legacy);
  const kinds = legacy ? ['legacy'] : WORKER_ORDER.filter(k => Object.prototype.hasOwnProperty.call(data.data, k));
  if (!kinds.length) invalid();
  for (const kind of kinds) {
    const w = legacy ? data : data.data[kind];
    if (!obj(w) || !obj(w.records) || (w.settings != null && !obj(w.settings)) ||
        (w.monthly != null && !obj(w.monthly))) invalid();
    validateNumbers(w.settings,invalid);
    for(const row of Object.values(w.plans||{}))validateNumbers(row,invalid);
    if(canSchedule(kind)) {
      if(w.templates!=null && (!Array.isArray(w.templates)||!w.templates.every(validTemplate))) invalid();
      if(w.plans!=null && (!obj(w.plans)||Object.entries(w.plans).some(([k,r])=>!scheduleDate(k)||!obj(r)||!scheduleShifts.includes(r.shift)||w.records[k]))) invalid();
    }
    for (const [k,r] of Object.entries(w.records)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || ymd(parseD(k)) !== k || !obj(r)) invalid();
      validateNumbers(r,invalid);if(kind==="piece"&&r.items?.length>20)invalid();
      if (legacy) continue;
      const validValue = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
      if (kind === 'regular' && (!validValue(r.otHours) || r.otHours > 24)) invalid();
      if (kind === 'temp' && (!validValue(r.hours) || r.hours > 24 || !validValue(r.rate))) invalid();
      if (kind === 'free' && (!validValue(r.amount) || r.amount > 1e7 || r.amount <= 0 || round2(r.amount) !== r.amount)) invalid();
      if (kind === 'site' && (r.type === 'work' ? !['day','hour','rest'].includes(r.unit) : !validValue(r.amount))) invalid();
      if (kind === 'piece' && Array.isArray(r.items) && r.items.some(i => !obj(i) || !validValue(i.qty) || !validValue(i.rate))) invalid();
      if ((kind === 'regular' || kind === 'temp') && !ALL_SHIFTS.includes(r.shift)) invalid();
      if (kind === 'piece' && (!Array.isArray(r.items) || !r.items.every(obj))) invalid();
      if (kind === 'site' && !['work','borrow','settle'].includes(r.type)) invalid();
    }
    for (const [mk,m] of Object.entries(w.monthly || {})) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mk) || !obj(m)) invalid();
      validateNumbers(m,invalid);
      for (const key of ['deductions','allowances']) {
        if (m[key] != null && (!Array.isArray(m[key]) || !m[key].every(obj))) invalid();
        for(const item of m[key]||[]){if(!Number.isFinite(item.amount))invalid();validateNumbers(item,invalid);}
      }
    }
  }
}

// 在清洗、合并前核对原始拆分，避免清洗时用错误的拆分合计覆盖原总数。
function checkImportedHours(data, legacy) {
  const worker = legacy ? data : data.data.regular;
  if (!worker) return;
  const hours = n => Number.isFinite(n) && n >= 0 && n <= 24;
  for (const rows of [worker.records, worker.plans || {}]) {
    for (const [date, r] of Object.entries(rows)) {
      if (legacy && r.worker === 'temp') continue;
      validateNumbers(r,()=>{throw Error(date+' 工价或工时无效');});
      if(r.payRule && WORK_SHIFTS.includes(r.shift) && regularHoursError(r.regularHours??0,r.otHours||0,r.payRule.hoursPerDay))throw Error(date+' 工时与保存的标准不符');
      const parts = r.otSplit;
      if (r.otHours != null && !hours(r.otHours) || r.regularHours != null && !hours(r.regularHours))
        throw new Error(date + ' 工时超出范围，未更改现有记录');
      if (parts == null) continue;
      if (!Array.isArray(parts) || parts.length !== 3 || !parts.every(hours) ||
          !hours(r.otHours) || round2(sum(parts)) > 24 || Math.abs(round2(sum(parts)) - r.otHours) > 0.005)
        throw new Error(date + ' 加班拆分无效或与总数不符，未更改现有记录');
    }
  }
}

function prepareImport(data) {
  const legacy = data?.v !== 3;
  checkBackup(data, legacy);

  const incoming = legacy ? migrateFromV2(data) : cleanData(data);
  const conflicts=freezeOld(incoming);
  const kinds = legacy ? ['regular', 'temp'] : WORKER_ORDER.filter(k => data.data[k]);
  const merged = JSON.parse(JSON.stringify(state));
  if (!legacy && !totalRecords() && !state.timer) {
    merged.active = incoming.active;
    merged.sound = incoming.sound;
    merged.timer = incoming.timer;
  }
  let add = 0, replace = 0, sameMonth = 0, planCount=0, templateCount=0;
  for (const kind of kinds) {
    const src = incoming.data[kind], dst = merged.data[kind];
    const settings = legacy ? data[kind] : data.data[kind].settings;
    if (settings) {
      const combined = {...dst.settings, ...settings};
      if (!settings.calendarMarks && (settings.workWeek || 'followHoliday' in settings || 'followMakeup' in settings)) {
        combined.calendarMarks = calendarMarksFrom(settings);
      }
      dst.settings = cleanSettings(kind, combined);
    }
    // 只校验新导入的上班记录，正班留空时采用本次合并后的标准。
    if (kind === 'regular') {
      for (const rows of [src.records, src.plans || {}]) {
        for (const [date, rec] of Object.entries(rows)) {
          if (!WORK_SHIFTS.includes(rec.shift)) continue;
          const problem = regularHoursError(rec.regularHours ?? ((incoming.overrides[date]||autoType(date))==="workday"?ruleOf(rec).hoursPerDay:0), rec.otHours, ruleOf(rec).hoursPerDay);
          if (problem) throw new Error(date + ' ' + problem + '，未更改现有记录');
        }
      }
    }
    for (const [k, rec] of Object.entries(src.records)) {
      if (dst.records[k]) replace++; else add++;
      dst.records[k] = rec;
      if(dst.plans) delete dst.plans[k];
    }
    if(canSchedule(kind)) {
      delete dst.lastBatch;
      if(src.templates) {
        if(!dst.templates) dst.templates=[];
        for(const t of src.templates) if(!dst.templates.some(item=>sameSchedule(item,t))) {dst.templates.push(t);templateCount++;}
      }
      for(const [k,plan] of Object.entries(src.plans||{})) {
        if(dst.records[k]) continue;
        if(!dst.plans) dst.plans={};
        dst.plans[k]=plan;planCount++;
      }
    }
    for (const [mk, mon] of Object.entries(src.monthly)) {
      if (dst.monthly[mk]) sameMonth++;
      dst.monthly[mk] = mon;
    }
  }
  if ((legacy ? data.regular : data)?.cycleStartDay != null) merged.cycleStartDay = incoming.cycleStartDay;
  Object.assign(merged.overrides, incoming.overrides);
  // 按下次启动时使用的规则检查最终账本，未通过前不弹出合并确认、不写盘。
  checkBackup(merged, false);
  const changes=[];
  const names={baseSalary:'底薪',hoursPerDay:'标准工时',daysPerMonth:'计薪天数',hourlyRate:'自定时薪',mulWeekday:'平时倍率',mulWeekend:'休息日倍率',mulHoliday:'节日倍率',rate:'时薪',rateOut:'对外时薪',items:'计件价格',dayRate:'日薪',hourRate:'时薪',otRate:'加班价',packageRate:'包工价',dayRateOut:'对外日薪',hourRateOut:'对外时薪',otRateOut:'对外加班价'};
  for(const kind of kinds)for(const [key,label] of Object.entries(names)){
    const old=state.data[kind].settings[key],next=merged.data[kind].settings[key];
    if(JSON.stringify(old)!==JSON.stringify(next))changes.push(WORKER_META[kind].name+label+' '+JSON.stringify(old)+' → '+JSON.stringify(next));
  }
  if(conflicts.length)changes.push('原标准缺失，已按可用工时兼容，请核对 '+conflicts.join('、'));
  if(corruptRaw!==null)changes.push('将先在本机另存损坏原文，确认后用备份恢复。');
  const message = `新增 ${templateCount} 个模板，写入 ${planCount} 天预排，重置批量撤销。\n新增 ${add} 条，覆盖同工种同日记录 ${replace} 条。\n覆盖 ${sameMonth} 份同月设置。备份中的工价、工资周期和日期设置也会合并，可能影响历史工资。\n\n${changes.join("\n")}\n建议先导出当前备份。确定导入吗？`;
  const before = JSON.stringify(state);
  confirmDialog('导入' + (legacy ? '旧版' : '') + '备份', message, () => {
    if (JSON.stringify(state) !== before) return toast('数据已变更，请重新选择备份');
    const damaged=corruptRaw;
    if(damaged!==null){
      const recoveryKey=STORE_V3+'_damaged_'+Date.now();
      if(rawGet(STORE_V3)!==loadedJSON || !rawSet(recoveryKey,damaged))return toast('原文无法安全另存，已取消恢复');
      corruptRaw=null;
    }
    if (!commitChange(() => { state = merged; })) {corruptRaw=damaged;storageWarn();return toast(saveError());}
    showTodayCycle();
    settingsWorker = state.active;
    render();
    syncReminder();
    toast(`已新增 ${add} 条，覆盖 ${replace} 条`);
  });
}

function importBackup(file) {
  const reader = new FileReader();
  reader.onerror = () => toast('读取失败，请重新选择文件');
  reader.onload = () => {
    try { prepareImport(JSON.parse(String(reader.result).replace(/^\uFEFF/, ''))); }
    catch (e) { toast(e instanceof SyntaxError ? '备份文件无法解析' : e.message); }
  };
  reader.readAsText(file);
}

function clearWorkerData() {
  const kind = settingsKind();
  const n = Object.keys(state.data[kind].records).length;
  confirmDialog('清空' + WORKER_META[kind].name + '数据', `会删除「${WORKER_META[kind].name}」的 ${n} 条记录和该工种的设置、模板与预排班，其他工种不受影响。\n\n建议先导出备份。`, () => {
    if (!commitChange(() => {
      state.data[kind] = { settings: defaultWorkerSettings(kind), records: {}, monthly: {} };
    })) return toast(saveError());
    render();
    toast('已清空' + WORKER_META[kind].name);
  });
}

/* ---------- 绑定 ---------- */
function bindViewport() {
  const vp = $('viewport');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let drag = null, turn = null, frame = 0, suppressClick = false;

  // 旧页保持原来的纵向位置，新页从顶栏下方开始显示。
  function begin(to) {
    workerFlight?.finish();
    const from = vpIndex();
    const front = vpPages[from], under = vpPages[to];
    const offset = Math.max(0, $('topbar').getBoundingClientRect().bottom - vp.getBoundingClientRect().top);
    // 长页滚到底时也要留足显示区域，避免新页下沿在松手后才出现。
    vp.style.minHeight = Math.ceil(window.innerHeight - vp.getBoundingClientRect().top) + 'px';
    if(to===1 && detailMode==='charts'){
      const c=currentCycle(),st=cycleStats(c.y,c.m,state.active);
      const filled=c.dates.filter(k=>state.data[state.active].records[k]).length;
      under.innerHTML='<div class="vp-card">'+periodHeader(c,filled)+detailSelector()+'<section class="card plot-card">'+liRow('本期实发',money(st.net))+'</section></div>';
    }else fillPage(to);
    under.style.top = offset + 'px';
    under.classList.add('vp-under');
    under.hidden = false;

    front.classList.add('vp-front');
    turn = { front, under, from, to, sign: Math.sign(from - to), progress: 0, commit: false };
    paint(0);
  }

  function paint(progress) {
    const { front, under, sign } = turn;
    turn.progress = progress;
    front.style.transform = 'translate3d(' + sign * progress * 100 + '%,0,0)';
    // 只让底页在已揭开的区域显现，壁纸和半透明卡片之间也不会串字。
    const covered = (1 - progress) * 100 + '%';
    under.style.clipPath = sign < 0 ? 'inset(0 0 0 ' + covered + ')' : 'inset(0 ' + covered + ' 0 0)';
    under.style.opacity = String(progress * progress * (3 - 2 * progress));
  }

  function finish(commit) {
    cancelAnimationFrame(frame);
    frame = 0;
    vp.classList.remove('dragging');
    vp.style.minHeight = '';
    drag = null;
    if (!turn) return;
    const { to } = turn;
    turn = null;
    if (commit) {
      view = VP_VIEWS[to];
      if(to===1 && detailMode==='charts')fillPage(to);
      if (view === 'settings') settingsWorker = state.active;
    }
    showPage(vpIndex());
    if (commit) window.scrollTo(0, 0);
  }

  function settle(commit) {
    turn.commit = commit;
    const start = turn.progress, end = commit ? 1 : 0;
    if (reduced.matches || start === end) return finish(commit);
    const duration = 110 + Math.abs(end - start) * 205;
    const started = performance.now();
    function step(now) {
      const t = Math.max(0, (now - started) / duration);
      if (t >= 1) return finish(commit);
      paint(start + (end - start) * (1 - (1 - t) ** 3));
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  }

  function navigate(name) {
    if (turn || drag) finish(turn?.commit);
    const to = VP_VIEWS.indexOf(name);
    if (to < 0) return;
    if (to === vpIndex()) {
      if (view === 'worker-settings' && name === 'settings') return showWorkerSettings(false);
      view = name;
      if (name === 'settings') settingsWorker = state.active;
      render();
      return;
    }
    begin(to);
    settle(true);
  }

  vp.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (frame) finish(turn.commit);
    suppressClick = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX,
      time: e.timeStamp, speed: 0, width: vp.clientWidth || 1, moved: false };
  });

  window.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.15) { drag = null; return; }
      drag.moved = true;
      if (vp.setPointerCapture) vp.setPointerCapture(e.pointerId);
      vp.classList.add('dragging');
    }
    const elapsed = e.timeStamp - drag.time;
    if (elapsed > 0) drag.speed = (e.clientX - drag.lastX) / elapsed;
    drag.lastX = e.clientX;
    drag.time = e.timeStamp;
    const to = vpIndex() - Math.sign(dx);
    if (turn && turn.to !== to) {
      turn = null;
      vp.style.minHeight = '';
      showPage(vpIndex());
    }
    if (!dx || !vpPages[to]) return;
    if (!turn) begin(to);
    paint(Math.min(1, Math.abs(dx) / drag.width));
  });

  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const { moved, speed, time } = drag;
    drag = null;
    vp.classList.remove('dragging');
    if (!moved) return;
    suppressClick = true;
    if (!turn) return;
    const velocity = e.timeStamp - time < 90 ? speed * turn.sign : 0;
    const commit = turn.progress >= .33 || (turn.progress >= .08 && velocity > .52);
    settle(e.type === 'pointerup' && velocity > -.52 && commit);
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  // 从日期按钮接管手势时，按钮自己的 lostpointercapture 也会冒泡。
  vp.addEventListener('lostpointercapture', e => {
    if (e.target === vp) release(e);
  });
  vp.addEventListener('click', e => {
    if (!suppressClick || !e.detail) return;
    suppressClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // 触控板横滚也走同一动画，忽略一次滚动中的惯性尾段。
  let wheelDelta = 0, wheelTime = -Infinity, wheelDone = false;
  vp.addEventListener('wheel', e => {
    if (drag || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (e.timeStamp - wheelTime > 180) { wheelDelta = 0; wheelDone = false; }
    wheelTime = e.timeStamp;
    if (wheelDone || turn) return;
    wheelDelta += e.deltaX * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vp.clientWidth : 1);
    if (Math.abs(wheelDelta) < 36) return;
    wheelDone = true;
    const target = VP_VIEWS[vpIndex() + Math.sign(wheelDelta)];
    if (target) navigate(target);
  }, { passive: false });
  const interrupt = () => finish(turn?.commit);
  window.addEventListener('blur', interrupt);
  window.addEventListener('resize', () => {
    workerFlight?.finish();
    if (turn || (drag && drag.width !== vp.clientWidth)) interrupt();
  });
  pager = { navigate, cancel: () => finish(false) };
}

function bindEvents() {
  bindSheetGestures();
  bindSetupDialog();
  bindSchedule();
  bindViewport();
  document.addEventListener('click', onClick);
  bindPageMenu();
  document.addEventListener('input', onFieldInput);
  document.addEventListener('focusout', e => {
    // 内置键盘的按钮也可能获得焦点，完成或切换字段时另行提交。
    if (pendingSetting?.input === e.target && window.GongKeypad?.state().input !== e.target)
      finishNumericSetting(e.target);
  });
  document.addEventListener('pointerdown', e => {
    if (pendingSetting && pendingSetting.input !== e.target && !e.target.closest('#keypad'))
      finishNumericSetting(pendingSetting.input);
  }, true);
  document.addEventListener('change', e => {
    const t = e.target;
    if (t && t.id === 'importFile') {
      const f = t.files && t.files[0];
      if (f) importBackup(f);
      t.value = '';
    }
    if (t && t.id === 'bgFile') {
      const f = t.files && t.files[0];
      if (f) handleBgFile(f);
      t.value = '';
    }

  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (!t || !t.dataset) return;
    const lblOf = () => (t.parentElement && t.parentElement.querySelectorAll('span')[1]) || null;
    if (t.dataset.action === 'bg-alpha') {
      theme.cardAlpha = num(t.value, 0.86, minCardAlpha(theme), 1);
      slideTheme();


      const lbl = lblOf(); if (lbl) lbl.textContent = Math.round(theme.cardAlpha * 100) + '%';
      return;
    }
    if (t.dataset.action === 'bg-dim') {
      theme.dim = num(t.value, 0.18, 0, 0.75);
      slideTheme();


      const lbl = lblOf(); if (lbl) lbl.textContent = Math.round(theme.dim * 100) + '%';
      return;
    }
    if (t.dataset.action === 'bg-blur') {
      theme.blurPx = num(t.value, 0, 0, 20);
      slideTheme();


      const lbl = lblOf(); if (lbl) lbl.textContent = Math.round(theme.blurPx) + 'px';
    }
  });
  window.addEventListener('scroll', () => {
    const tb = $('topbar');
    if (tb) tb.classList.toggle('scrolled', window.scrollY > 4);
  }, { passive: true });
  const yes = $('confirmYes');
  if (yes) yes.addEventListener('click', () => {
    const cb = confirmCb; confirmCb = null;
    $('confirmDialog').close();
    if (cb) cb();
  });
  ['editor', 'aboutDialog', 'bgDialog', 'payslipDialog', 'timerDialog', 'cycleDialog', 'setupDialog'].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener('close', () => {
      if (id === 'editor' && !el.open) {
        editingKey = null; editorDraft = null;
        if (window.GongKeypad) window.GongKeypad.close();
      }
      if (id === 'timerDialog') clearInterval(timerTick);
      if (id === 'setupDialog' && !el.open) setupPending = null;
    });
  });
  /* 键盘由内嵌模块自行初始化并绑定输入框 */
}

/* ---------- 后台守护：自动保存 + 定时刷新计时 ---------- */
setInterval(() => {
  if (state.timer && !state.timer.paused && !storageOK) persist();
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist(true);
});
window.addEventListener('beforeunload', () => { finishNumericSetting(pendingSetting?.input); persist(true); });

/* ---------- 返回键（APP 内调用） ---------- */
window.__onBack = function () {
  try {
    if ($('expenseDialog').open) { backFromBook(); return true; }
    if ($('pageSideMenu').open || $('workerMenu').open) { closePageMenu(); return true; }
    if ($('confirmDialog').open) { $('confirmDialog').close(); confirmCb = null; return true; }
    if ($('setupDialog').open) { cancelSetup(); return true; }
    if (window.GongKeypad && window.GongKeypad.isOpen()) { window.GongKeypad.press('hide'); return true; }
    if (schedDialog().open) { leaveSchedule(); return true; }
    const order = ['reminderAlert', 'reminderDialog', 'editor', 'cycleDialog', 'payslipDialog', 'bgDialog', 'aboutDialog', 'timerDialog'];
    for (const id of order) {
      const el = $(id);
      if (el && el.open) { dismissSheet(el); return true; }
    }
    if (view === 'worker-settings') { showWorkerSettings(false); return true; }
    if (view !== 'calendar') { view = 'calendar'; render(); return true; }
    return false;
  } catch (e) { return false; }
};

/* ---------- 调试/自动化接口（完全离线，不联网） ---------- */
window.__app = {
  get state() { return state; },
  get theme() { return theme; },
  get month() { return month; },
  get view() { return view; },
  get draft() { return editorDraft; },
  get editing() { return editingKey; },
  setMonth(y, m) { month = new Date(y, m, 1); },
  reset() { state = defaultState(); theme = defaultTheme(); month = new Date(); render(); },
  cycleRange, cycleStats, dateType, isOffDay, holidayName, dayWage, dayDesc,
  hourlyRateFor, hourlyRateOfDay, multiplierFor, lunarText, pieceDayWage, siteDayWage,
  render, persist, openEditor, saveEntry, openPayslip, payslipHTML, exportBackup,
  applyBackground, openBg, resetBg, handleBgFile,
  /* 键盘：测试与调试用（键盘已拆为独立模块，走 GongKeypad 接口） */
  get keypad() { return window.GongKeypad ? window.GongKeypad.state() : null; },
  kpPick: i => { if (window.GongKeypad) window.GongKeypad.pick(i); },
  kpPress: k => { if (window.GongKeypad) window.GongKeypad.press(k); },
  pyAnalyze: raw => (window.GongKeypad ? window.GongKeypad.analyze(raw) : null),
  t9Analyze: d => (window.GongKeypad ? window.GongKeypad.analyzeT9(d) : null),
  toast: msg => toast(msg),
  version: APP_VERSION
};

/* ---------- 启动 ---------- */
const originalHTML = window.AndroidBridge?.sourcePreview ? '' : '<!doctype html>\n' + document.documentElement.outerHTML;
load();
if(legacyConflicts.length)confirmDialog('旧记录缺少原标准','已保留工时，以下日期按兼容标准计算，请核对：'+legacyConflicts.join('、'),()=>{});
ensureHolidays();
render();
bindEvents();
bindReminder();
maybeAutoAbout();
booted = true;
