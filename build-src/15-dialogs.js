/* =====================================================================
   弹窗：关于 / 背景 / 工资条 / 周期 / 计时 / 确认 / 提示
   ===================================================================== */

/* 底部弹窗。保存成功后直接退场，主动放弃时才检查未提交的内容。 */
let initialEntry = '';
function entryValues() {
  const {payEdited, showSplit, ...values} = editorDraft;
  return JSON.stringify(values, (_,v) => typeof v === 'number' ? String(v) : v);
}

function closeSheet(el, next) {
  if(el.id==='bgDialog')bgRequest++;
  if (!el.open || el.classList.contains('sheet-out')) return;
  if (el.classList.contains('sheet-drag')) {
    // 已经跟手移动了一部分，松手后按剩余距离减速，避免在半路重新起步。
    const remaining = Number(el.style.getPropertyValue('--sheet-shade'));
    el.style.setProperty('--release-time',Math.round(125 + 195 * remaining) + 'ms');
    el.classList.add('sheet-release');
  }
  el.classList.remove('sheet-drag','sheet-return');
  el.classList.add('sheet-out');
  el.inert = true;
  const finish = () => {
    if (!el.classList.contains('sheet-out')) return;
    el.close();
    if ($('keypad')?.parentElement === el) window.GongKeypad?.close();
    el.inert = false;
    el.classList.remove('sheet-out','sheet-release');
    el.style.removeProperty('--release-time');
    clearSheetDrag(el);
    next?.();
  };
  const motion = el.getAnimations?.().find(a => a.transitionProperty === 'transform');
  if (motion) motion.finished.then(finish,finish);
  else finish();
}

function dismissSheet(el) {
  if (!el.classList.contains('sheet')) { el.close(); return; }
  if (!el.open || el.classList.contains('sheet-out')) return;
  if (el === schedDialog()) return leaveSchedule(true);
  let unsaved = '';
  if (el.id === 'editor' && editorDraft && initialEntry !== entryValues()) unsaved = '记工内容尚未保存。';
  if (el.id === 'reminderDialog' && JSON.stringify({...reminderDraft,time:$('reminderTime').value}) !== JSON.stringify(reminderPref)) unsaved = '提醒设置尚未保存。';
  if (el.id === 'cycleDialog' && Math.round($('cycleWheel').scrollTop/44)+1 !== state.cycleStartDay) unsaved = '选择的工资周期尚未应用。';
  if (el.id === 'timerDialog' && $('timerMode')?.value === 'ot') unsaved = '关闭后将不再保留“仅加班”的选择。';
  if (!unsaved) return closeSheet(el);
  restoreSheet(el);
  confirmDialog('放弃修改？',unsaved,() => closeSheet(el));
}

function clearSheetDrag(el) {
  el.style.removeProperty('--sheet-y');
  el.style.removeProperty('--sheet-shade');
}
function restoreSheet(el) {
  if (!el.classList.contains('sheet-drag')) return;
  el.classList.replace('sheet-drag','sheet-return');
  clearSheetDrag(el);
}

// 标题与把手直接拖动。内容区仅接管从顶部开始的下拉，保留控件和长列表的原生滚动。
function bindSheetGestures() {
  for (const el of $$('dialog.sheet')) {
    let drag = null;
    function start(target, point, time) {
      if (el.inert || !el.open || target.closest('button,input,textarea,select,label,a,.wheel-wrap,#keypad,[contenteditable]')) return;
      const body = target.closest('.sheet-body');
      if (body ? body.scrollTop > 0 : !target.closest('.sheet-inner')) return;
      drag = {x:point.clientX,y:point.clientY,last:point.clientY,time,speed:0,body,active:false};
    }
    function move(e,point) {
      if (!drag) return;
      const dy = point.clientY - drag.y;
      if (!drag.active) {
        const dx = Math.abs(point.clientX - drag.x);
        if (Math.max(dx,Math.abs(dy)) < 5) return;
        if (dy <= dx || drag.body?.scrollTop > 0 || !e.cancelable) { drag = null; return; }
        drag.active = true;
        const rect = el.getBoundingClientRect();
        drag.height = rect.height;
        drag.offset = Math.max(0,rect.bottom - document.documentElement.clientHeight);
        el.classList.remove('sheet-return');
        el.classList.add('sheet-drag');
      }
      if (e.cancelable) e.preventDefault();
      const dt = e.timeStamp - drag.time;
      if (dt > 0) {
        const speed = (point.clientY - drag.last) / dt;
        drag.speed = dt > 65 ? speed : .35 * drag.speed + .65 * speed;
      }
      drag.last = point.clientY;
      drag.time = e.timeStamp;
      drag.distance = Math.max(0,Math.min(drag.height,drag.offset + dy));
      el.style.setProperty('--sheet-y',drag.distance+'px');
      el.style.setProperty('--sheet-shade',String(1-drag.distance/drag.height));
    }
    function end(e, cancelled=false) {
      const d = drag;
      drag = null;
      if (!d?.active || !el.open || el.inert) return;
      const speed = e.timeStamp - d.time < 100 ? d.speed : 0;
      const far = d.distance >= Math.min(175,d.height*.32);
      const flick = d.distance > 32 && speed > .65;
      if (!cancelled && speed > -.5 && (far || flick)) dismissSheet(el);
      else restoreSheet(el);
    }
    el.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return end(e,true);
      start(e.target,e.touches[0],e.timeStamp);
    },{passive:true});
    el.addEventListener('touchmove',e => { if (drag) move(e,e.touches[0]); },{passive:false});
    el.addEventListener('touchend',e => end(e));
    el.addEventListener('touchcancel',e => end(e,true));
    el.addEventListener('pointerdown',e => {
      if (e.pointerType === 'touch' || !e.isPrimary || e.button !== 0) return;
      start(e.target,e,e.timeStamp);
      if (drag) el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove',e => { if (e.pointerType !== 'touch' && drag) move(e,e); });
    el.addEventListener('pointerup',e => { if (e.pointerType !== 'touch') end(e); });
    el.addEventListener('lostpointercapture',e => { if (e.pointerType !== 'touch') end(e,true); });
    el.addEventListener('cancel',e => {
      e.preventDefault();
      if (el.inert) return;
      if (el.classList.contains('kp-host')) return window.GongKeypad.press('hide');
      if (el === schedDialog()) leaveSchedule();
      else dismissSheet(el);
    });
    el.addEventListener('close',() => { drag = null; });
    window.addEventListener('blur',e => end(e,true));
  }
}

function openSheet(el) {
  const sheet = el.classList.contains('sheet');
  if (sheet && el.open) return;
  if (sheet) {
    el.classList.remove('sheet-return');
    el.classList.add('sheet-start');
  }
  try { el.showModal(); } catch (e) { el.setAttribute('open', ''); }
  if (sheet) {
    el.querySelector('.sheet-body')?.scrollTo(0,0);
    if (el.id === 'editor') initialEntry = entryValues();
    // 首帧先在屏幕外完成排版。更新正在显示的壁纸面板时不重播。
    el.getBoundingClientRect();
    el.classList.remove('sheet-start');
  }
  // 只清掉本次自动产生的焦点，不能打断用户刚点中的输入框。
  const initial = document.activeElement;
  if (el.id === 'setupDialog') return;
  setTimeout(() => {
    try {
      if (initial === document.activeElement && el.contains(initial)) initial.blur();
    } catch (e) { }
  }, 40);
}

/* ==================== 通用提示 ==================== */
let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
}

/* ==================== 反呆弹窗：没填工价时，先填工价再记工 ==================== */
let setupPending = null; // { k, opt } —— 保存后要继续打开的记工日期

/** 当前工种是否还没设置工价（反呆触发条件） */
function needsSetup(kind) {
  const s = state.data[kind].settings;
  if (kind === 'free') return false;
  if (kind === 'regular') return !(num(s.baseSalary, 0, 0, 1e8) > 0) && !(num(s.hourlyRate, 0, 0, 1e8) > 0);
  if (kind === 'temp') return !(num(s.rate, 0, 0, 1e6) > 0);
  if (kind === 'piece') return !((s.items || []).some(it => num(it.rate, 0, 0, 1e6) > 0));
  return !(num(s.dayRate, 0, 0, 1e6) > 0) && !(num(s.hourRate, 0, 0, 1e6) > 0);
}

function setupField(label, attr, value, unit, ph) {
  return `<label class="field">${label}
    <div class="input-unit"><input type="text" readonly inputmode="none" ${attr.startsWith('itemName') ? 'data-text="1" maxlength="20"' : 'data-num="dec"'} data-setup="${attr}" value="${esc(value)}" placeholder="${esc(ph || '')}" aria-label="${esc(label)}"><span>${esc(unit || '')}</span></div>
  </label>`;
}

// 内置键盘由留白让位，系统键盘则以实际可见区域为准。
function fitSetupViewport() {
  const dlg = $('setupDialog'), vv = window.visualViewport;
  if (!dlg.open || !vv || vv.scale !== 1) return;
  dlg.style.setProperty('--setup-height', vv.height + 'px');
  dlg.style.setProperty('--setup-top', vv.offsetTop + 'px');
}

function revealSetupField(input) {
  const box = input?.closest('.setup-scroll');
  if (!box || !box.clientHeight) return;
  const r = input.getBoundingClientRect(), b = box.getBoundingClientRect();
  const pad = Math.max(0, Math.min(8, (box.clientHeight - r.height) / 2));
  if (r.bottom > b.bottom - pad) box.scrollTop += Math.ceil(r.bottom - b.bottom + pad);
  else if (r.top < b.top + pad) box.scrollTop -= Math.ceil(b.top + pad - r.top);
}

function bindSetupDialog() {
  const dlg = $('setupDialog');
  const box = dlg.querySelector('.setup-scroll');
  const reveal = () => {
    if (!dlg.open) return;
    const active = window.GongKeypad?.state().input || document.activeElement;
    if (active?.matches('[data-setup]')) revealSetupField(active);
  };
  if (window.ResizeObserver) new ResizeObserver(reveal).observe(box);
  dlg.addEventListener('transitionend', e => { if (e.target === dlg) reveal(); });
  dlg.addEventListener('focusin', e => { if (e.target.matches('[data-setup]')) requestAnimationFrame(reveal); });
  window.visualViewport?.addEventListener('resize', fitSetupViewport);
  window.visualViewport?.addEventListener('scroll', fitSetupViewport);
  dlg.addEventListener('cancel', e => { e.preventDefault(); cancelSetup(); });
}

function openSetup(k, opt) {
  const dlg = $('setupDialog');
  if (dlg.open) return;
  window.GongKeypad?.close();
  dlg.classList.remove('setup-out','setup-cancel');
  const kind = state.active;
  const s = state.data[kind].settings;
  const F = $('setupFields');
  let html = '';
  if (kind === 'regular') {
    html = setupField('底薪', 'baseSalary', s.baseSalary || '', '元 / 月', '例如 8000')
      + setupField('小时单价（可空 = 自动算）', 'hourlyRate', s.hourlyRate || '', '元 / 小时', '底薪 ÷（天数 × 工时）');
  } else if (kind === 'temp') {
    html = setupField('小时单价（到手）', 'rate', s.rate || '', '元 / 小时', '例如 20');
  } else if (kind === 'piece') {
    html = setupField('月底薪（选填）', 'baseSalary', s.baseSalary || '', '元 / 月', '0')
      + `<div class="field-title">计件单价（按品项填单价，名称可留空）</div>`;
    for (let i = 0; i < 3; i++) {
      const it = s.items[i] || { name: '', rate: '' };
      html += `<div class="setup-row2">`
        + setupField('品项名' + (i + 1), 'itemName' + i, it.name || '', '', '如：缝纫')
        + setupField('工价' + (i + 1), 'itemRate' + i, it.rate || '', '元', '如：0.35')
        + `</div>`;
    }
  } else {
    html = setupField('日薪（1 个工）', 'dayRate', s.dayRate || '', '元 / 工', '例如 260')
      + setupField('小时单价', 'hourRate', s.hourRate || '', '元 / 小时', '例如 30');
  }
  F.innerHTML = html;
  $('setupSub').textContent = WORKER_META[kind].name + '还没设置工价，先填一下才能算出工资。保存后自动接着记工。';
  if(opt?.schedule) $('setupSub').textContent='保存工价后继续排班。';
  $('setupDialog').querySelector('[data-action="setup-save"]').textContent=opt?.schedule?'保存并继续':'保存并记工';
  setupPending = { k: k, opt: opt || {} };
  $('setupError').textContent = '';
  openSheet(dlg);
  fitSetupViewport();
  dlg.querySelector('.setup-scroll').scrollTop = 0;
}

function saveSetup() {
  if (!setupPending) return;
  const kind = state.active;
  const s = { ...state.data[kind].settings };
  const invalid = $$('#setupFields [data-num]').some(inp => !validDecimal(inp.value, kind === 'regular' ? 1e8 : 1e6));
  if (invalid) { $('setupError').textContent = '请检查工价，填写有效的非负数字'; return; }
  $$('#setupFields [data-setup]').forEach(inp => {
    const attr = inp.dataset.setup;
    if (kind === 'piece' && /^item(Name|Rate)\d$/.test(attr)) return; // 计件在下面统一处理
    const v = num(inp.value, 0, 0, 1e8);
    if (attr === 'hourlyRate') { s.hourlyRate = v > 0 ? v : null; return; }
    if (attr in s) s[attr] = v;
  });
  if (kind === 'piece') {
    const items = [];
    for (let i = 0; i < 3; i++) {
      const nm = (document.querySelector('#setupFields [data-setup="itemName' + i + '"]') || {}).value || '';
      const rt = num((document.querySelector('#setupFields [data-setup="itemRate' + i + '"]') || {}).value, 0, 0, 1e6);
      if (String(nm).trim() || rt > 0) items.push({ name: String(nm).trim().slice(0, 20), rate: rt });
    }
    if (items.length) s.items = items;
  }
  if (!commitChange(() => { state.data[kind].settings = cleanSettings(kind, s); })) {
    $('setupError').textContent = saveError();
    return;
  }
  continueSetup(true);
}

function cancelSetup() {
  if ($('setupDialog').classList.contains('setup-out')) return;
  if (window.GongKeypad?.isOpen()) return window.GongKeypad.close();
  continueSetup(false, true);
}

function continueSetup(saved = false, cancel = false) {
  const p = setupPending, dlg = $('setupDialog');
  if (!p || !dlg.open) return;
  setupPending = null;
  dlg.classList.toggle('setup-cancel', cancel);
  dlg.classList.add('setup-out');
  // 退出期间保留键盘占位；等卡片和键盘一起退场，再接回原来的日期。
  const finish = () => {
    if (!dlg.open || !dlg.classList.contains('setup-out')) return;
    dlg.close();
    window.GongKeypad?.close();
    dlg.classList.remove('setup-out','setup-cancel');
    if (cancel) return;
    if (saved) render();
    if (p.opt.schedule && schedDialog().open) {
      if (p.opt.apply) { sched.preview.skipSetup = true; confirmBatch(); }
      else previewScreen(true);
      return;
    }
    openEditor(p.k, { ...p.opt, skipSetup:true });
  };
  const exit = dlg.querySelector('.setup-panel').getAnimations?.().find(a => a.animationName === 'setupOut');
  if (exit) exit.finished.then(finish, finish);
  else finish();
}

let confirmCb = null;
function confirmDialog(title, text, cb) {
  const el = $('confirmDialog');
  if (!el) return;
  $('confirmTitle').textContent = title;
  $('confirmText').textContent = text;
  confirmCb = cb;
  openSheet(el);
}

/* ==================== 关于 ==================== */

function sourceHTML() {
  return originalHTML;
}

function copyText(text, btn) {
  const done = ok => {
    if (!btn) return;
    const old = btn.dataset.old || btn.textContent;
    btn.dataset.old = old;
    btn.textContent = ok ? '已复制' : '复制失败';
    btn.classList.toggle('done', ok);
    setTimeout(() => { btn.textContent = old; btn.classList.remove('done'); }, 1800);
  };
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      done(ok);
    } catch (e) { done(false); }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => done(true)).catch(fallback);
  } else fallback();
}

/* ---------- 键盘来源：内置 / 手机自带 ---------- */
function sysKbOn() {
  try { return localStorage.getItem('gongshi_syskb') === '1'; } catch (e) { return false; }
}
function setSysKb(on) {
  try { localStorage.setItem('gongshi_syskb', on ? '1' : '0'); } catch (e) { }
  if (window.GongKeypad && window.GongKeypad.setSystemKb) window.GongKeypad.setSystemKb(on);
}
function aboutSysKbLabel() {
  return sysKbOn() ? '恢复内置键盘' : '改用手机自带键盘';
}

function openAbout(firstLaunch = false) {
  const html = window.AndroidBridge?.sourcePreview?.() || sourceHTML();
  const nativeExport = typeof window.AndroidBridge?.exportSource === 'function';
  const el = $('aboutDialog');
  const usingSys = sysKbOn();
  el.innerHTML = `<div class="sheet-inner">
    <div class="grip"></div>
    <div class="sheet-head">
      <div><h2>关于工时记</h2><p>版本 ${APP_VERSION} · 无需账号 · 完全离线</p></div>
      <button class="close-x" type="button" data-action="close-sheet" data-sheet="aboutDialog" aria-label="关闭">×</button>
    </div>
    <div class="sheet-body">
      <div class="about-notes">
        <div>${ICON.save}<div><h3>记录保存在本机</h3><p>换设备、换浏览器、移动文件或清理数据前，请先在「设置 → 数据与备份」里导出备份。</p></div></div>
        <div>${ICON.clock}<div><h3>工资按工价、班次和加班倍率估算</h3><p>假期表覆盖 ${HOLIDAY_MIN.slice(0,4)} 至 ${HOLIDAY_MAX.slice(0,4)} 年，2028 年起为推算，待核实。补班表覆盖 ${[...new Set([...MAKEUP_WORKDAYS].map(d=>d.slice(0,4)))].join("、")} 年。请按实际排班调整，日期类型的更改会影响所有工种。</p></div></div>
      </div>
      <details class="about-more" ${firstLaunch ? '' : 'open'}>
      <summary>键盘、作者与源码</summary>
      <div class="about-text">作者：deep seek　　联系方式：deepseekharness</div>
      <div class="about-block">
        <div class="bh"><b>键盘设置</b></div>
        <p class="help" id="aboutSysKbState">当前使用：<b>${usingSys ? '手机自带键盘' : '内置键盘'}</b></p>
        <button class="btn btn-soft btn-block" type="button" data-action="toggle-syskb" id="aboutSysKbBtn">${aboutSysKbLabel()}</button>
      </div>
      <div class="about-block">
        <div class="bh"><b>原项目 GitHub 仓库</b>
          <button class="copy-btn" type="button" data-action="copy-gh" data-url="https://github.com/guomeihuang4-bot/gongshiji">复制地址</button>
        </div>
        <p class="help" style="word-break:break-all">https://github.com/guomeihuang4-bot/gongshiji<br>本版网页源码请从下方导出，原仓库版本可能不同。</p>
      </div>

      <div class="about-block">
        <div class="bh"><b>许可</b></div>
        <p class="help">本软件免费开源，可自由使用、修改、再分发，保留作者说明即可。数据全部存在本机，不联网、不上传、无账号。</p>
        <p class="help">图表使用 Apache ECharts 5.6.0，遵循 Apache License 2.0。许可文本随 HTML 源码提供。</p>
        <p class="help">内置键盘含数字、英文、拼音 26 键、拼音九键，不联网、不调系统输入法。拼音词库由原词表、jieba 词频表、国家统计局行政区划名称、自建工地词表与自建四字成语表整理，只取「词形 + 读音」，不含任何词典释义。本版不含手写识别。读音参考 phrase-pinyin-data 和 hotoo/pinyin。</p>
        <details><summary>第三方版权与许可</summary><pre style="max-height:36vh;overflow:auto;white-space:pre-wrap">${esc($('thirdPartyNotices').textContent)}</pre></details>
      </div>

      <div class="about-block">
        <div class="bh"><b>源码（HTML 代码）</b>
          <button class="copy-btn" type="button" data-action="copy-html">${nativeExport ? '导出 HTML' : '一键复制'}</button>
        </div>
        <pre>${esc(html.slice(0, 420))}…</pre>
      </div>

      <p class="help">${nativeExport ? '导出安装包内的网页原文件' : '复制后保存为 .html 文件'}，含键盘词库、图表和支出记账，可离线使用。不含安卓工程、个人记录、设置或照片。</p>
      </details>
    </div>
    <div class="sheet-foot">
      <button class="btn btn-primary btn-block" type="button" data-action="close-sheet" data-sheet="aboutDialog">知道了</button>
    </div>
  </div>`;

  openSheet(el);
}

/** 第一次打开时自动弹一次 */
function maybeAutoAbout() {
  try {
    if (localStorage.getItem('gongshi_about_seen')) return;
    localStorage.setItem('gongshi_about_seen', '1');
  } catch (e) { }
  setTimeout(() => {
    try { if (!document.querySelector('dialog[open]')) openAbout(true); } catch (e) { }
  }, 700);
}

/* ==================== 壁纸 / 背景 ==================== */

function minCardAlpha(t) {
  return typeof t.image === 'string' && t.image ? 0 : 0.1;
}

function bgPresetCss() {
  const p = BG_PRESETS.find(x => x.id === theme.preset) || BG_PRESETS[0];
  return p.css;
}

/** 把主题应用到页面：壁纸用独立固定图层，不依赖 body 背景 */
let appliedImage=null,bgRequest=0,bgFrame=0,themeTimer=0;
function saveTheme(){
  clearTimeout(themeTimer);themeTimer=0;
  try{const json=JSON.stringify(theme);themeSaved=rawGet(STORE_THEME)===json||rawSet(STORE_THEME,json);}catch(e){themeSaved=false;}
  storageWarn();return themeSaved;
}
function slideTheme(){
  clearTimeout(themeTimer);themeTimer=setTimeout(saveTheme,180);
  if(!bgFrame)bgFrame=requestAnimationFrame(()=>{bgFrame=0;applyBackground();refreshBgPreview();});
}
window.addEventListener('pagehide',()=>{if(themeTimer)saveTheme();});
function applyBackground() {
  const body = document.body;
  if (!body) return;
  const custom = !!theme.image;
  const alpha = theme.cardAlpha == null ? 0.86 : theme.cardAlpha;
  const root = document.documentElement;
  try {
    root.style.setProperty('--card-alpha', String(alpha));
    root.style.setProperty('--surf-a', String(alpha));
    root.style.setProperty('--surf-a2', String(Math.min(1, alpha + 0.16)));
    // 照片模式下三页卡片严格使用滑块值，0 时不叠加底色。
    root.style.setProperty('--surf-b', String(custom ? alpha : clamp(alpha + 0.12, 0.4, 1)));
  } catch (e) { }
  body.classList.toggle('has-bg-image', custom);
  body.classList.toggle('bg-custom', custom || theme.preset !== 'default');

  const wall = $('wallpaper'), img = $('wallImg'), scrim = $('wallScrim');
  if (wall) wall.style.background = custom ? 'transparent' : bgPresetCss();
  if (img) {
    if(appliedImage!==theme.image){appliedImage=theme.image;    img.style.backgroundImage = custom ? `url("${theme.image}")` : 'none';}
    img.style.backgroundSize = theme.fit === 'contain' ? 'contain' : 'cover';
    const blur = Number(theme.blurPx) || 0;
    img.style.filter = blur > 0 ? `blur(${blur}px)` : 'none';
  }
  if (scrim) scrim.style.opacity = custom ? String(theme.dim) : '0';
  // body 不再画背景图，避免安卓 WebView 上 background-attachment 失效
  body.style.backgroundImage = '';
  body.style.backgroundSize = '';
  body.style.backgroundPosition = '';
}

function bgSlidersHTML() {
  return `
      <div class="bg-slider">
        <span>壁纸模糊</span>
        <input type="range" min="0" max="20" step="1" value="${theme.blurPx}" data-action="bg-blur" aria-label="壁纸模糊">
        <span>${Math.round(theme.blurPx)}px</span>
      </div>
      <div class="bg-slider">
        <span>压暗</span>
        <input type="range" min="0" max="0.75" step="0.01" value="${theme.dim}" data-action="bg-dim" aria-label="壁纸压暗">
        <span>${Math.round(theme.dim * 100)}%</span>
      </div>
      <div class="bg-slider">
        <span>卡片</span>
        <input type="range" min="${minCardAlpha(theme)}" max="1" step="0.01" value="${theme.cardAlpha}" data-action="bg-alpha" aria-label="卡片不透明度">
        <span>${Math.round(theme.cardAlpha * 100)}%</span>
      </div>`;
}

function openBg() {
  const el = $('bgDialog');
  if (!el) return;
  const custom = !!theme.image;
  const wallStyle = custom
    ? `background-image:url('${theme.image}');background-size:${theme.fit === 'contain' ? 'contain' : 'cover'};background-position:center;background-repeat:no-repeat;filter:blur(${Math.round(theme.blurPx)}px)`
    : `background:${bgPresetCss()}`;
  el.innerHTML = `<div class="sheet-inner">
    <div class="grip"></div>
    <div class="sheet-head">
      <div><h2>壁纸</h2><p>选照片或配色，三个滑块边拉边看</p></div>
      <button class="close-x" type="button" data-action="close-sheet" data-sheet="bgDialog" aria-label="关闭">×</button>
    </div>
    <div class="sheet-body">
      <div class="bg-preview-tall">
        <div class="bp-wall" style="${wallStyle}"></div>
        <div class="bp-scrim" style="opacity:${custom ? theme.dim : 0}"></div>
        <span class="bp-tag">效果预览</span>
        <div class="bp-card" style="background:rgba(255,255,255,${theme.cardAlpha})">
          <b>工时记 · 今天 ¥232.33</b><span>卡片 ${Math.round(theme.cardAlpha * 100)}% · 压暗 ${Math.round(theme.dim * 100)}% · 模糊 ${Math.round(theme.blurPx)}px</span>
        </div>
      </div>

      <div class="bg-actions">
        <button class="btn btn-primary" type="button" data-action="pick-bg-image">${custom ? '换一张照片' : '从相册选照片'}</button>
        ${custom ? '<button class="btn btn-ghost" type="button" data-action="remove-bg-image">移除照片</button>' : ''}
      </div>

      <div class="bg-slider-row">
        ${bgSlidersHTML()}
      </div>

      <div class="bg-seg">
        <button type="button" class="${theme.fit !== 'contain' ? 'on' : ''}" data-action="bg-fit" data-v="cover">铺满屏幕</button>
        <button type="button" class="${theme.fit === 'contain' ? 'on' : ''}" data-action="bg-fit" data-v="contain">完整显示</button>
      </div>

      <div class="field-title" style="margin-top:14px">内置配色（不想用照片就选这个）</div>
      <div class="bg-strip">
        ${BG_PRESETS.map(p => `<button class="bg-opt ${!custom && theme.preset === p.id ? 'on' : ''}" type="button" data-action="set-bg-preset" data-id="${p.id}" aria-label="${p.name}">
          <span class="sw" style="background:${p.css}"></span><span class="nm">${p.name}</span><span class="ck">✓</span>
        </button>`).join('')}
      </div>

      <p class="help">「压暗」越高壁纸越暗、字越清楚；「卡片」越低卡片越透；「壁纸模糊」只糊照片，不糊文字。照片只存在这台手机上，不会上传。</p>
      <button class="btn btn-ghost btn-block" style="margin-top:6px;height:38px" type="button" data-action="reset-bg">恢复默认（浅色 + 无照片）</button>
    </div>
    <div class="sheet-foot">
      <button class="btn btn-primary btn-block" type="button" data-action="close-sheet" data-sheet="bgDialog">完成</button>
    </div>
  </div>`;
  openSheet(el);
}

function setBgPreset(id) {
  bgRequest++;
  theme.preset = id;
  theme.image = '';
  theme.cardAlpha = Math.max(minCardAlpha(theme), theme.cardAlpha);
  saveTheme();
  applyBackground();
  openBg();
}

function resetBg() {
  bgRequest++;
  theme = defaultTheme();
  saveTheme();
  applyBackground();
  openBg();
}

/** 选中照片后给一组「一眼能看到壁纸」的默认值 */
function applyPhotoDefaults() {
  theme.dim = 0.06;
  theme.cardAlpha = 0.55;
  theme.blurPx = 0;
  theme.fit = 'cover';
}

function handleBgFile(file) {
  if (!file) return;
  const request=++bgRequest, stale=()=>request!==bgRequest||!$('bgDialog').open;
  if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || '')) {
    toast('请选择图片文件');
    return;
  }
  toast('正在处理图片…');
  const reader = new FileReader();
  reader.onerror = () => !stale() && toast('图片读取失败，换一张试试');
  reader.onload = () => {
      if(stale())return;
    const img = new Image();
    img.onerror = () => !stale() && toast('这张图片打不开，换一张试试');
    img.onload = () => {
      if(stale())return;
      try {
        const maxW = 1080;
        const scale = Math.min(1, maxW / Math.max(1, img.width), 2400 / Math.max(1, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        theme.image = cv.toDataURL('image/jpeg', 0.72);
        theme.preset = 'default';
        applyPhotoDefaults();
        const okSaved = saveTheme();
        applyBackground();
        openBg();
        toast(okSaved ? '壁纸已换好，可以拉滑块微调' : '壁纸已换好，但保存失败（图片太大）');
      } catch (e) {
        toast('图片处理失败：' + (e && e.message ? e.message : e));
      }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

/** 弹窗里改滑块时，同步刷新预览 */
function refreshBgPreview() {
  const dlg = $('bgDialog');
  if (!dlg) return;
  const wall = dlg.querySelector('.bp-wall');
  if (wall) wall.style.filter = theme.blurPx > 0 ? `blur(${Math.round(theme.blurPx)}px)` : 'none';
  const scrim = dlg.querySelector('.bp-scrim');
  if (scrim) scrim.style.opacity = theme.image ? String(theme.dim) : '0';
  const card = dlg.querySelector('.bp-card');
  if (card) {
    card.style.background = `rgba(255,255,255,${theme.cardAlpha})`;
    const sub = card.querySelector('span');
    if (sub) sub.textContent = `卡片 ${Math.round(theme.cardAlpha * 100)}% · 压暗 ${Math.round(theme.dim * 100)}% · 模糊 ${Math.round(theme.blurPx)}px`;
  }
}

/* ==================== 工资条 ==================== */
function payslipMeta() {
  const kind = state.active;
  const y = month.getFullYear(), m = month.getMonth();
  const cyc = cycleRange(y, m);
  const st = cycleStats(y, m, kind);
  return { kind, y, m, cyc, st };
}

function payslipRows(kind, st) {
  if (kind === 'regular') {
    return [
      ['底薪', money(st.base)],
      [overtimePayLabel(st), money(st.otPay)],
      ['补贴', money(st.alwTotal)],
      ['社保公积金等扣款', '-' + money(st.dedTotal)],
      ['缺勤 / 事假扣款', '-' + money(st.baseDeduct)]
    ];
  }
  if (kind === 'temp') {
    return [
      ['工时工资（' + st.hours + ' 小时）', money(st.pay)],
      ['保险 / 扣款', '-' + money(st.dedTotal)],
      ['补贴', money(st.alwTotal)]
    ];
  }
  if (kind === 'free') return [['自定义金额合计', money(st.pay)], ['扣款', money(-st.dedTotal)], ['补贴', money(st.alwTotal)]];
  if (kind === 'piece') {
    const items = Object.entries(st.byItem || {}).map(([nm, v]) => [nm + '（' + Number(v.qty.toPrecision(15)) + state.data.piece.settings.unit + '）', money(v.pay)]);
    return [['底薪', money(st.base)], ...items].concat([['扣款', '-' + money(st.dedTotal)], ['补贴', money(st.alwTotal)]]);
  }
  return [
    ['点工（' + st.units + ' 个工）', money(st.dayPay)],
    ['小时工（' + st.hours + ' 小时）', money(st.hourPay)],
    ['包工（' + st.pkgQty + ' 件）', money(st.pkgPay)],
    ['加班费', money(st.otPay)],
    ['补贴', money(st.alwTotal)],
    ['扣款', '-' + money(st.dedTotal)],
    ['借支', '-' + money(st.borrow)],
    ['已结算', '-' + money(st.settle)]
  ];
}

function payslipHTML(kind, st, cyc, forPrint) {
  const rows = payslipRows(kind, st).map(r => `<tr><td>${esc(r[0])}</td><td>${r[1]}</td></tr>`).join('');
  const title = kind === 'site' ? '工地记工结算单' : '工资条';
  const totalLabel = kind === 'site' ? '未结余款' : '实发金额';
  return `<div class="payslip" id="payslipBody">
    <div class="ps-head">
      <h3>${title}</h3>
      <p>工时记 · ${WORKER_META[kind].name} · ${esc(cyc.label)}</p>
    </div>
    <div class="ps-meta">
      <div>姓名：<b>＿＿＿＿</b></div>
      <div>工种：<b>${WORKER_META[kind].name}</b></div>
      <div>周期：<b>${esc(cyc.label)}</b></div>
      <div>生成：<b>${todayKey()}</b></div>
    </div>
    <table>${rows}
      <tr class="total"><td>${totalLabel}</td><td>${money(st.net)}</td></tr>
    </table>
    <div class="ps-sign"><span>员工签字：＿＿＿＿＿＿</span><span>日期：＿＿＿＿</span></div>
    <div class="ps-foot"><span>本单由「工时记」离线生成，数据仅存于本机</span><span>${APP_VERSION}</span></div>
  </div>`;
}

function openPayslip() {
  const { kind, cyc, st } = payslipMeta();
  const html = payslipHTML(kind, st, cyc);
  const pa = $('printArea');
  if (pa) pa.innerHTML = html;
  const el = $('payslipDialog');
  el.innerHTML = `<div class="sheet-inner">
    <div class="grip"></div>
    <div class="sheet-head">
      <div><h2>工资条</h2><p>${WORKER_META[kind].name} · ${esc(cyc.label)}</p></div>
      <button class="close-x" type="button" data-action="close-sheet" data-sheet="payslipDialog" aria-label="关闭">×</button>
    </div>
    <div class="sheet-body">${html}
      <p class="help">「打印 / PDF」会调起手机自带打印服务（可另存为 PDF）；「存成图片」会把这张工资条存到相册/下载。</p>
    </div>
    <div class="sheet-foot row">
      <button class="btn btn-ghost" type="button" data-action="save-payslip-img">存成图片</button>
      <button class="btn btn-primary" type="button" data-action="print-payslip">打印 / PDF</button>
    </div>
  </div>`;
  openSheet(el);
}

function doPrint() {
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.printPage === 'function') {
      window.AndroidBridge.printPage();
      return;
    }
  } catch (e) { }
  try { window.print(); } catch (e) { toast('当前环境不支持打印'); }
}

function payslipImageDataURL() {
  const { kind, cyc, st } = payslipMeta();
  const rows = payslipRows(kind, st);
  const W = 760, padX = 44, lineH = 46;
  const headH = 190, footH = 150;
  const H = headH + rows.length * lineH + 90 + footH;
  const cv = document.createElement('canvas');
  const ratio = Math.min(3, (window.devicePixelRatio || 2) * 1.5);
  cv.width = W * ratio;
  cv.height = H * ratio;
  const ctx = cv.getContext('2d');
  ctx.scale(ratio, ratio);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  // 头部
  ctx.fillStyle = '#2567e8';
  ctx.fillRect(0, 0, W, 7);
  ctx.fillStyle = '#23344e';
  ctx.font = '700 30px "PingFang SC","Noto Sans CJK SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(kind === 'site' ? '工地记工结算单' : '工资条', W / 2, 78);
  ctx.fillStyle = '#8794a8';
  ctx.font = '400 15px "PingFang SC",sans-serif';
  ctx.fillText('工时记 · ' + WORKER_META[kind].name + ' · ' + cyc.label, W / 2, 108);
  ctx.strokeStyle = '#2a6bee';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(padX, 132); ctx.lineTo(W - padX, 132); ctx.stroke();
  // 行
  let y = 170;
  ctx.textAlign = 'left';
  rows.forEach((r, i) => {
    ctx.fillStyle = '#4a5d78';
    ctx.font = '400 17px "PingFang SC",sans-serif';
    ctx.fillText(r[0], padX, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#23344e';
    ctx.font = '600 17px "PingFang SC",sans-serif';
    ctx.fillText(r[1], W - padX, y);
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#eef3f9';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padX, y + 13); ctx.lineTo(W - padX, y + 13); ctx.stroke();
    y += lineH;
  });
  // 合计
  y += 26;
  ctx.strokeStyle = '#2a6bee'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(padX, y - 22); ctx.lineTo(W - padX, y - 22); ctx.stroke();
  ctx.fillStyle = '#23344e';
  ctx.font = '700 19px "PingFang SC",sans-serif';
  ctx.fillText(kind === 'site' ? '未结余款' : '实发金额', padX, y + 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#2567e8';
  ctx.font = '700 28px "PingFang SC",sans-serif';
  ctx.fillText(money(st.net), W - padX, y + 12);
  ctx.textAlign = 'left';
  y += 66;
  ctx.fillStyle = '#8794a8';
  ctx.font = '400 14px "PingFang SC",sans-serif';
  ctx.fillText('员工签字：＿＿＿＿＿＿', padX, y);
  ctx.textAlign = 'right';
  ctx.fillText('日期：＿＿＿＿', W - padX, y);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b3bfce';
  ctx.font = '400 11px "PingFang SC",sans-serif';
  ctx.fillText('本单由「工时记」离线生成 · 数据仅存于本机 · ' + APP_VERSION, padX, H - 36);
  return cv.toDataURL('image/png');
}

function savePayslipImage() {
  try {
    const data = payslipImageDataURL();
    const name = `工时记工资条-${todayKey()}.png`;
    if (window.AndroidBridge && typeof window.AndroidBridge.saveBase64 === 'function') {
      if(window.AndroidBridge.saveBase64(name, data.split(',')[1])===false)return toast('保存失败，请重试');
      toast('已请求保存，请在文件管理器核实工资条');
      return;
    }
    const a = document.createElement('a');
    a.href = data;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('已请求下载图片，请核实文件');
  } catch (e) {
    toast('生成图片失败');
  }
}

