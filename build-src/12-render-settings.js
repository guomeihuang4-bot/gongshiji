/* =====================================================================
   渲染：设置页
   ===================================================================== */

function numField(label, attr, value, unit, opt) {
  opt = opt || {};
  const v = (value === null || value === undefined || value === '' || value === 0) ? '' : value;
  return `<label class="field">${esc(label)}
    <div class="input-unit">
      <input type="text" readonly inputmode="none" data-num="${opt.dec === false ? 'int' : 'dec'}" data-set="${attr}"
        value="${esc(v)}" placeholder="${esc(opt.ph || '')}" aria-label="${esc(label)}">
      <span>${esc(unit || '')}</span>
    </div>
    ${opt.hint ? `<small class="help" style="display:block;margin-top:5px">${opt.hint}</small>` : ''}
  </label>`;
}

function switchRow(title, sub, attr, on) {
  return `<div class="switch-row">
    <div class="sw-txt"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
    <button class="switch ${on ? 'on' : ''}" type="button" role="switch" aria-checked="${on ? 'true' : 'false'}"
      aria-label="${esc(title)}" data-action="rest-option" data-attr="${attr}"></button>
  </div>`;
}

function restPresetActive(marks, i) {
  return REST_MARK_PRESETS[i].days.every((v,j) => v === marks.days[j]) && (i !== 2 || !marks.holiday);
}

// 只同步这张卡片，保留滚动位置、焦点和开关过渡动画。
function updateRestMarkControls(card, marks) {
  for (const button of card.querySelectorAll('[data-action="toggle-rest-mark"]')) {
    const on = !!marks.days[button.dataset.dow];
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
    button.querySelector('small').hidden = !on;
  }
  for (const button of card.querySelectorAll('[data-action="rest-preset"]')) {
    const on = restPresetActive(marks, Number(button.dataset.preset));
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
  }
  for (const button of card.querySelectorAll('[data-action="rest-option"]')) {
    const on = marks[button.dataset.attr];
    button.classList.toggle('on', on);
    button.setAttribute('aria-checked', String(on));
  }
}

function restMarkControls(marks) {
  const week = [1,2,3,4,5,6,0].map(i => {
    const on = !!marks.days[i];
    return `<button type="button" class="wd ${on ? 'on' : ''}" data-action="toggle-rest-mark" data-dow="${i}"
      aria-label="周${WEEK_CN[i]}标休" aria-pressed="${on}">${WEEK_CN[i]}<small${on ? '' : ' hidden'}>休</small></button>`;
  }).join('');
  const presets = REST_MARK_PRESETS.map(({name},i) => {
    const on = restPresetActive(marks, i);
    return `<button type="button" class="preset-chip ${on ? 'on' : ''}" data-action="rest-preset"
      data-preset="${i}" aria-pressed="${on}">${name}</button>`;
  }).join('');
  return `<div class="week-picker">${week}</div>
    <div class="preset-row">${presets}</div>
    ${switchRow('节假日标「休」', '', 'holiday', marks.holiday)}
    ${switchRow('补班日隐藏「休」', '', 'makeup', marks.makeup)}`;
}

function rateRows(items, prefix) {
  return items.map((it, i) => `<div class="rate-row">
    <div class="input-unit"><input type="text" readonly data-text="1" data-item="${prefix}:${i}:name" value="${esc(it.name || '')}" placeholder="产品 / 工序名称" aria-label="名称"></div>
    <div class="input-unit"><input type="text" readonly inputmode="none" data-num="dec" data-item="${prefix}:${i}:rate" value="${it.rate || ''}" placeholder="单价" aria-label="单价"></div>
    <button class="rate-del" type="button" data-action="del-rate" data-prefix="${prefix}" data-idx="${i}" aria-label="删除">×</button>
  </div>`).join('');
}

function workerSummary(kind) {
  const s = state.data[kind].settings;
  let summary = '';
  if (kind === 'regular') summary = `月基本工资 ${money(s.baseSalary || 0)} / 月 · 按 ${s.daysPerMonth} 天计薪`;
  else if (kind === 'temp') summary = `默认时薪 ${money(s.rate || 0)} · 每天 ${s.defaultHours || 0} 小时`;
  else if (kind === 'free') summary = '按日自定义金额';
  else if (kind === 'piece') summary = `底薪 ${money(s.baseSalary)} · ${s.items.filter(i => i.name || i.rate).length} 个品项 · 单位 ${s.unit || '件'}`;
  else summary = `日薪 ${money(s.dayRate || 0)} · 时薪 ${money(s.hourRate || 0)}`;
  return summary;
}

function workerCopy(kind, expanded) {
  const tag = expanded ? 'h2' : 'b';
  return `<${tag} class="worker-title">${WORKER_META[kind].name} · 工价与排班</${tag}><small class="worker-summary">${esc(workerSummary(kind))}</small>`;
}

function updateWorkerSummary() {
  const label = $('mainSettings').querySelector('.worker-settings-head .worker-summary');
  if (label) label.textContent = workerSummary(settingsKind());
}

function settingsPage() {
  const kind = state.active;
  return `
    <div class="page-head"><div class="ph-main"><h2>设置</h2></div><div class="ph-act"><button class="btn btn-soft btn-sm" type="button" data-action="about">关于</button></div></div>
    <section class="card set-card preferences">
      <button type="button" class="set-action worker-entry" data-action="open-worker-settings">
        <span class="pref-icon">${WORKER_ICON[kind]}</span>
        <span class="worker-copy">${workerCopy(kind, false)}</span>
        <span class="chev">${ICON.chev}</span>
      </button>
      <button type="button" class="set-action" data-action="cycle">
        <span class="pref-icon">${ICON.refresh}</span>
        <span><b>工资周期</b><small>${state.cycleStartDay === 1 ? '自然月' : `每月 ${state.cycleStartDay} 号至下月 ${state.cycleStartDay - 1} 号`} · 所有工种共用</small></span>
        <span class="chev">${ICON.chev}</span>
      </button>
    </section>
    <section class="card set-card preferences">
      <button class="set-action" type="button" data-action="open-bg"><span class="pref-icon purple">${ICON.palette}</span><span><b>自定义背景</b></span><span class="chev">${ICON.chev}</span></button>
      <button class="set-action" type="button" data-action="open-timer"><span class="pref-icon orange">${ICON.clock}</span><span><b>计时器</b></span><span class="chev">${ICON.chev}</span></button>
      <div class="switch-row"><span class="pref-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 9a4.5 4.5 0 0 1 0 6M19 6a9 9 0 0 1 0 12"/></svg></span><div class="sw-txt"><b>保存提示音</b></div><button type="button" class="switch ${state.sound ? 'on' : ''}" role="switch" aria-label="保存提示音" aria-checked="${state.sound}" data-action="toggle-sound"></button></div>
    </section>
    <section class="card set-card"><div class="sc-head"><span class="ico">${ICON.save}</span><div><h2>数据与备份</h2><div class="sub">数据只保存在本机</div></div></div><div class="sc-body"><button class="set-action" type="button" data-action="backup"><span><b>导出完整备份</b><small>所有工种的记录与设置 · JSON</small></span><span class="chev">${ICON.chev}</span></button><button class="set-action" type="button" data-action="import"><span><b>导入备份</b><small>先核对新增和覆盖的记录，再确认合并</small></span><span class="chev">${ICON.chev}</span></button><button class="set-action" type="button" data-action="export-csv"><span><b>导出当前工种 CSV</b><small>Excel / WPS 可打开</small></span><span class="chev">${ICON.chev}</span></button><button class="set-action" type="button" data-action="payslip"><span><b>工资条</b><small>预览或打印</small></span><span class="chev">${ICON.chev}</span></button></div></section>
    <section class="card set-card"><div class="sc-head"><span class="ico">${ICON.info}</span><div><h2>关于</h2></div></div><div class="sc-body"><div class="info-list"><div class="kv"><span>版本</span><b>${APP_VERSION}</b></div><div class="kv"><span>记录总数</span><b>${totalRecords()} 条</b></div><div class="kv"><span>数据存储</span><b>本机 · 不上传</b></div></div></div></section>
    `;
}

function workerSettingsPage() {
  const kind = settingsWorker || state.active;
  const s = state.data[kind].settings;
  const mk = MONTH_KEY(month);
  if (!state.data[kind].monthly[mk]) state.data[kind].monthly[mk] = defaultMonthlySeed(kind);
  const mon = state.data[kind].monthly[mk];
  const st = cycleStats(month.getFullYear(), month.getMonth(), kind);

  const itemRows = (list, kindKey) => list.map((it, i) => `<div class="rate-row" data-kind="${kindKey}" data-idx="${i}">
      <div class="input-unit"><input type="text" readonly data-text="1" data-item="${kindKey}:${i}:name" value="${esc(it.name || '')}" placeholder="名称" aria-label="名称"></div>
      <div class="input-unit"><input type="text" readonly inputmode="none" data-num="dec" data-item="${kindKey}:${i}:amount" value="${it.amount || ''}" placeholder="金额" aria-label="金额"></div>
      <button class="rate-del" type="button" data-action="del-item" data-kind="${kindKey}" data-idx="${i}" aria-label="删除">×</button>
    </div>`).join('');

  let paramCard = '';
  if (kind === 'regular') {
    const hr = st.hourlyRate || hourlyRateFor('regular', cycleRange(month.getFullYear(), month.getMonth()));
    paramCard = `
    <section class="card set-card">
      <div class="sc-head"><span class="ico">${ICON.wallet}</span><div><h2>正式工工资参数</h2><div class="sub">底薪、时薪、加班倍数</div></div></div>
      <div class="sc-body">
        ${numField('月薪（底薪）', 'baseSalary', s.baseSalary || '', '元 / 月', { ph: '例如 8000' })}
        ${numField('小时工资（可改）', 'hourlyRate', s.hourlyRate || '', '元 / 小时', { ph: hr && hr > 0 ? hr.toFixed(2) : '自动计算', hint: `<span id="hourlyHint">${regularHourlyHint(s)}</span>` })}
        <div class="grid2">
          <label class="field">每月计薪天数
            <div class="input-unit"><input type="text" readonly inputmode="none" data-num="dec" data-set="daysPerMonth" value="${s.daysPerMonth}" aria-label="每月计薪天数"><span>天</span></div>
            <small class="help" style="display:block;margin-top:5px">默认 21.75 天</small>
          </label>
          <label class="field">每天标准工时
            <div class="input-unit"><input type="text" readonly inputmode="none" data-num="dec" data-set="hoursPerDay" value="${s.hoursPerDay}" aria-label="每天标准工时"><span>小时</span></div>
          </label>
        </div>
        <div class="grid3" style="margin-top:12px">
          ${miniRate('平时加班', 'mulWeekday', s.mulWeekday, hr)}
          ${miniRate('休息日加班', 'mulWeekend', s.mulWeekend, hr)}
          ${miniRate('节假日', 'mulHoliday', s.mulHoliday, hr)}
        </div>
      </div>
    </section>`;
  } else if (kind === 'temp') {
    paramCard = `
    <section class="card set-card">
      <div class="sc-head"><span class="ico">${ICON.clock}</span><div><h2>临时工参数</h2><div class="sub">按小时结算，不含社保公积金</div></div></div>
      <div class="sc-body">
        ${numField('默认小时单价（到手）', 'rate', s.rate || '', '元 / 小时', { ph: '例如 20' })}
        ${numField('对外单价（报价）', 'rateOut', s.rateOut || '', '元 / 小时', { ph: '不填 = 和到手价一样', hint: '用来区分「谈好的价」和「实际到手的价」，明细里会算差额。' })}
        <div class="grid2">
          ${numField('默认每天工时', 'defaultHours', s.defaultHours, '小时')}
          <label class="field">默认班次
            <div class="input-unit">
              <select data-set="defaultShift" style="flex:1;border:0;background:none;outline:none;height:100%">
                ${WORK_SHIFTS.map(x => `<option ${x === s.defaultShift ? 'selected' : ''}>${x}</option>`).join('')}
              </select>
            </div>
          </label>
        </div>
        <p class="help">临时工只有「保险」可以扣，不计算底薪、社保、公积金。日历里也没有「正班」选项。</p>
      </div>
    </section>`;
  } else if (kind === 'free') {
    paramCard = '';
  } else if (kind === 'piece') {
    paramCard = `
    <section class="card set-card">
      <div class="sc-head"><span class="ico">${ICON.box}</span><div><h2>计件工资设置</h2><div class="sub">底薪 + 计件工资</div></div></div>
      <div class="sc-body">
        ${numField('月底薪（选填）', 'baseSalary', s.baseSalary || '', '元 / 月', { ph: '0' })}
        <label class="field">计量单位
          <div class="input-unit"><input type="text" readonly data-text="1" data-set="unit" value="${esc(s.unit || '件')}" maxlength="6" placeholder="件 / 平方 / 米" aria-label="计量单位"><span></span></div>
        </label>
        <div class="field-title" style="margin-top:14px">品项与单价</div>
        ${rateRows(s.items, 'pieceItems')}
        <button class="textbtn" type="button" data-action="add-rate" data-prefix="pieceItems">+ 添加品项</button>
        <p class="help">记工时从这张表里选品项，单价自动带入。也可以每次手动改价。</p>
      </div>
    </section>`;
  } else {
    paramCard = `
    <section class="card set-card">
      <div class="sc-head"><span class="ico">${ICON.helmet}</span><div><h2>工地记工参数</h2><div class="sub">点工 / 包工 / 小时 / 加班 / 借支结算</div></div></div>
      <div class="sc-body">
        <div class="grid2">
          ${numField('日薪（1 个工）', 'dayRate', s.dayRate || '', '元 / 工', { ph: '例如 260' })}
          ${numField('时薪', 'hourRate', s.hourRate || '', '元 / 小时', { ph: '例如 30' })}
        </div>
        <div class="grid2" style="margin-top:2px">
          ${numField('加班单价', 'otRate', s.otRate || '', '元 / 小时')}
          ${numField('包工默认单价', 'packageRate', s.packageRate || '', '元 / 件')}
        </div>
        <div class="field-title" style="margin-top:14px">对外单价（报价，可选）</div>
        <div class="grid2">
          ${numField('对外日薪', 'dayRateOut', s.dayRateOut || '', '元 / 工')}
          ${numField('对外时薪', 'hourRateOut', s.hourRateOut || '', '元 / 小时')}
        </div>
        ${numField('对外加班单价', 'otRateOut', s.otRateOut || '', '元 / 小时')}
        <p class="help">不填就按上面的到手价算。填了以后，明细里会多出「应收 / 实收 / 差额」——差额就是被抽走或没拿到的那部分。</p>
        <p class="help">点工默认按 1 个工＝一个日薪；半天可填 0.5 个工。包工按「数量 × 单价」算，借支和结算单独记账，不参与工资。</p>
      </div>
    </section>`;
  }

  return `
  <div class="page-head worker-settings-head">
    <div class="card worker-surface" aria-hidden="true"></div>
    <button type="button" class="settings-back" data-action="back-settings" aria-label="返回设置">${ICON.chev}</button>
    <div class="ph-main worker-copy" title="工种专属设置 · 修改后立即保存">${workerCopy(kind, true)}</div>
    <div class="ph-act"><button type="button" class="worker-mini-switch" data-action="toggle-settings-menu" aria-expanded="false" aria-controls="settingsWorkerChoices">切换 ⇄</button><div class="settings-worker-choices" id="settingsWorkerChoices" hidden>${WORKER_ORDER.map(w=>`<button type="button" data-action="settings-worker" data-w="${w}" aria-current="${w===kind?'true':'false'}">${esc(WORKER_META[w].name)}</button>`).join('')}</div></div>
  </div>


  <div class="worker-form">
  ${paramCard}
  <section class="card set-card">
    <div class="sc-head"><span class="ico">${ICON.calendar2}</span><h2>日历休息标记</h2></div>
    <div class="sc-body">${restMarkControls(s.calendarMarks)}</div>
    ${Object.keys(state.overrides).length?`<details class="sc-body"><summary>共享日期调整（${Object.keys(state.overrides).length}）</summary>${Object.keys(state.overrides).sort().map(k=>`<div class="row-line">${k} · ${TYPE_LABEL[state.overrides[k]]}<button type="button" class="qbtn" data-action="restore-date" data-date="${k}">恢复自动</button></div>`).join('')}</details>`:''}
  </section>

  ${kind === 'regular' ? `
  <section class="card set-card">
    <div class="sc-head"><span class="ico">${ICON.refresh}</span><div><h2>调休抵扣</h2><div class="sub">本月用调休换掉了多少加班 · 维护月份：${month.getFullYear()} 年 ${month.getMonth() + 1} 月</div></div></div>
    <div class="sc-body">
      <label class="field">本月调休小时
        <div class="input-unit"><input type="text" readonly inputmode="none" data-num="dec" data-mon="leaveHours" value="${mon.leaveHours || ''}" placeholder="0" aria-label="本月调休小时"><span>小时</span></div>
      </label>
      <div class="field-title" style="margin-top:12px">抵扣顺序</div>
      <div class="quick-row">
        <button class="qbtn ${mon.leaveOrder !== 'high' ? 'on' : ''}" type="button" data-action="set-leave-order" data-v="low">先扣低倍率</button>
        <button class="qbtn ${mon.leaveOrder === 'high' ? 'on' : ''}" type="button" data-action="set-leave-order" data-v="high">先扣高倍率</button>
      </div>
      <button type="button" class="qbtn ${mon.simulate?'on':''}" data-action="simulate-leave">企业全档抵扣模拟 · ${mon.simulate?'开':'关'}</button>
      <p class="help">默认只抵休息日的休息日档加班。开启模拟会抵扣平时和法定日加班，明细另列参考差额。月薪按周期内最早记录，工价按各日保存值。</p>
    </div>
  </section>` : ''}

  <section class="card set-card">
    <div class="sc-head"><span class="ico">${ICON.receipt}</span><div><h2>${kind === 'temp' ? '保险 / 扣款' : '月度扣款与补贴'}</h2><div class="sub">维护月份：${month.getFullYear()} 年 ${month.getMonth() + 1} 月（跟日历）</div></div></div>
    <div class="sc-body">
      <div class="field-title">扣款项</div>
      ${itemRows(mon.deductions, 'deductions') || '<p class="muted small" style="padding:2px 0 6px">还没有扣款项</p>'}
      <button class="textbtn" type="button" data-action="add-item" data-kind="deductions">+ 添加扣款项</button>
      <div class="field-title" style="margin-top:14px">补贴项</div>
      ${itemRows(mon.allowances, 'allowances') || '<p class="muted small" style="padding:2px 0 6px">还没有补贴项</p>'}
      <button class="textbtn" type="button" data-action="add-item" data-kind="allowances">+ 添加补贴项</button>
      <p class="help">${kind === 'regular' ? '常见：社保、公积金、个人所得税。每月单独维护，互不影响。' : kind === 'temp' ? '临时工只有「保险」可以扣，不计算社保、公积金和底薪。' : '可选：工具损耗、餐费、罚款，或者高温补贴、饭补等。'}</p>
    </div>
  </section>

  <section class="card set-card">
    <button class="set-action danger" type="button" data-action="clear-worker"><span><b>清空「${WORKER_META[kind].name}」的数据</b><small>只清当前工种；建议先导出备份</small></span><span class="chev">${ICON.chev}</span></button>
  </section>
  </div>`;
}
function miniRate(label, attr, val, hr) {
  return `<label class="field">${esc(label)}
    <div class="input-unit"><input type="text" readonly inputmode="none" data-num="dec" data-set="${attr}" value="${val}" aria-label="${label}"><span>倍</span></div>
    <small class="help" style="display:block;margin-top:5px">≈ ${money((hr || 0) * val)} / 时</small>
  </label>`;
}

function regularHourlyHint(s) {
  if (s.hourlyRate && s.hourlyRate > 0) {
    return `已自定义为 <b>${money(s.hourlyRate)}</b> / 小时。清空可恢复自动计算。`;
  }
  const days = s.daysPerMonth;
  return `自动：底薪 ÷（${days} × ${s.hoursPerDay}）= <b>${money(s.baseSalary / (days * s.hoursPerDay))}</b> / 小时`;
}

function totalRecords() {
  return WORKER_ORDER.reduce((a, k) => a + Object.keys(state.data[k].records).length, 0);
}

