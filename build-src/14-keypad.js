/* =====================================================================
   内置键盘：数字 / 英文 / 拼音 26 键 / 拼音九宫格
   - 所有输入框都不弹系统输入法，避免页面跳动
   - 候选栏支持翻页；空格上屏首个候选；长按退格连续删除
   - 点「系统键盘」可以临时切回手机自带输入法
   - 无手写版：不含手写板与手写识别模型，文本输入走拼音/九键/英文
   ===================================================================== */

// 共用拼音词库与键盘实现，输入状态、弹窗和事件按文档隔离。
mountKeys(window,false);
window.GongKeypad.installForExpense=child=>mountKeys(child,true);
function mountKeys(window,book){
const document=window.document;
const $=id=>document.getElementById(id);
const $$=selector=>Array.from(document.querySelectorAll(selector));
let kpInput = null;
let kpOpen = false;
let kpFresh = false;
let kpOpenedAt = 0;
let kpMode = 'num';
let kpBuf = '';
let kpCands = [];
let kpPage = 0;
let kpSeg = '';
let kpShift = false;
let kpLastTextMode = 'py26';
const KP_PAGE_SIZE = 8;

let kpSysTarget = null;   // 点了「系统键盘」、本次聚焦不应再弹内置键盘的那个输入框
const KP_SYS_KEY = 'gongshi_syskb';   // 用户是否选择全程使用手机自带键盘

/** 用户是否在「关于」里选了用手机自带键盘（不做内置键盘） */
function kpSysKbOn() { try { return localStorage.getItem(KP_SYS_KEY) === '1'; } catch (e) { return false; } }

/**
 * 选了「手机自带键盘」后，输入框要恢复成普通输入框：
 * 编辑器模板给每个 input 都写死了 readonly + inputmode="none"，
 * 不清掉这两个，系统键盘照样弹不出来。
 */
function kpFreeInput(el) {
  if (!el) return;
  try { if (el.readOnly) el.readOnly = false; } catch (e) { }
  try {
    if (el.getAttribute && el.getAttribute('inputmode') === 'none') el.removeAttribute('inputmode');
    if (el.removeAttribute) { el.removeAttribute('inputmode'); el.removeAttribute('readonly'); }
    if (el.dataset.num) el.inputMode = el.dataset.num === 'int' ? 'numeric' : 'decimal';
  } catch (e) { }
}
function kpApplySystemKbUI() {
  if (!kpSysKbOn()) return;
  $$('input[data-num],input[data-text]').forEach(kpFreeInput);
}
/** 每页候选数按候选栏宽度算，窄屏少放几个，避免被翻页按钮裁掉 */
function kpPageSize() {
  const box = $('kpCands');
  if (!box) return KP_PAGE_SIZE;
  const bar = box.parentElement;   // .kp-cbar
  const full = (bar ? bar.clientWidth : box.clientWidth) || 0;
  if (!full) return KP_PAGE_SIZE;
  // 两侧各留一个翻页按钮（30px）+ 间距，剩下的才是放候选的地方
  const avail = Math.max(0, full - 2 * 36);
  return Math.max(4, Math.min(9, Math.floor(avail / 46)));
}
const KP_MODE_KEY = 'gongshi_kp_textmode';
kpLastTextMode=kpSavedTextMode();

function kpIsText(input) { return !!input && !input.dataset.num; }

function kpSavedTextMode() {
  try {
    const m = localStorage.getItem(KP_MODE_KEY);
    if (m === 'py26' || m === 'py9' || m === 'en') return m;
    // 老版本可能存过 'hw'（手写），本版没有手写，退回拼音
  } catch (e) { }
  return 'py26';
}

function kpToggle(open, input, slide = false) {
  // 键盘 DOM 可能被弹窗重写/销毁过（比如编辑器 innerHTML 整体替换），
  // 打开前先确保它还在，不在就重新注入，避免「键盘从此再也弹不出来」。
  if (!document.getElementById('keypad')) kpEnsureDom();
  const el = $('keypad');
  if (!el) return;
  if (!book && typeof finishNumericSetting === "function" && kpInput && (!open || input !== kpInput)) finishNumericSetting(kpInput);
  if (open) {
    if (!input || kpSysKbOn()) return;
    const dlg = input.closest('dialog[open]');
    if (dlg?.classList.contains('setup-out')) return;
    const host = dlg || document.body;
    if (el.parentElement !== host) host.appendChild(el);
    kpSysTarget = null;   // 用户主动点输入框，恢复内置键盘
    kpInput = input;
    kpOpen = true;
    kpFresh = true;
    kpOpenedAt = Date.now();
    kpBuf = '';
    kpCands = [];
    kpPage = 0;
    kpSeg = '';
    kpShift = false;
    if(kpIsText(input))kpLastTextMode=kpSavedTextMode();
    kpMode = kpIsText(input) ? kpLastTextMode : 'num';
    try { input.readOnly = true; } catch (e) { }
    // 先在屏幕外排好键位、量出真实高度，再同步启动上滑与让位。
    el.inert = false;
    el.setAttribute('aria-hidden', 'false');
    kpRefresh();
    dlg?.classList.add('kp-host');
    document.body.classList.add('kp-open');
    el.classList.add('on');
    if (dlg?.id !== 'setupDialog') {
      setTimeout(() => kpScrollInputIntoView(input), 120);
      setTimeout(() => kpScrollInputIntoView(input), 330);
    }
  } else {
    const host = el.parentElement;
    host?.classList.remove('kp-host');
    // 手动收起时留在当前弹窗内播放动画，关闭或重写弹窗前再归位。
    if (host !== document.body && !(host?.open && (host.id === 'setupDialog' || slide))) document.body.appendChild(el);
    kpOpen = false;
    kpFreezeDel();
    kpWatchPad(false);
    kpBuf = '';
    kpCands = [];
    kpPage = 0;
    el.classList.remove('on');
    el.inert = true;
    el.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('kp-open');
    kpHideBubble();
    if (kpInput) { try { kpInput.blur(); } catch (e) { } }
    kpInput = null;
  }
}

/** 键盘挡住输入框时，把它滚到可见区域中间 */
function kpScrollInputIntoView(input) {
  if (!kpOpen || input !== kpInput || !input?.isConnected || input.closest('#setupDialog')) return;
  try {
    const box = input.closest(book?'.pad':'.sheet-body') || input.closest('dialog');
    if (!box) { input.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const r = input.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.bottom > b.bottom - (book?68:10) || r.top < b.top + 10 || r.bottom < b.top) {
      input.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  } catch (e) { }
}

function kpLabelOf(input) {
  const node = input.closest('label');
  if (node) {
    const first = node.firstChild;
    if (first && first.nodeType === 3) {
      const t = first.textContent.trim();
      if (t) return t;
    }
    const span = node.querySelector('.field-title, b');
    if (span) return span.textContent.trim();
  }
  return input.getAttribute('aria-label') || input.placeholder || '输入';
}

function kpUnitOf(input) {
  const wrap = input.closest('.input-unit');
  if (!wrap) return '';
  const unit = wrap.querySelector('span');
  return unit ? unit.textContent.trim() : '';
}

function kpSetMode(mode) {
  if (!$('keypad') || !kpOpen) return;
  if (kpInput && kpInput.dataset.num && mode !== 'num') return;
  kpMode = mode;
  if (mode === 'py26' || mode === 'py9' || mode === 'en') {
    kpLastTextMode = mode;
    try { localStorage.setItem(KP_MODE_KEY, mode); } catch (e) { }
  }
  kpBuf = '';
  kpCands = [];
  kpPage = 0;
  kpSeg = '';
  kpFreezeDel();
  kpRefresh();
  setTimeout(() => kpScrollInputIntoView(kpInput), 120);
}

/* ==================== 渲染 ==================== */
function kpRefresh() {
  if (!kpInput) return;
  const isNum = !!kpInput.dataset.num;
  if (isNum) kpMode = 'num';
  const modes = $$('#kpModes [data-mode]');
  modes.forEach(b => {
    b.classList.toggle('on', b.dataset.mode === kpMode);
    b.disabled = isNum && b.dataset.mode !== 'num';
  });
  const grid = $('kpGrid'), alpha = $('kpAlpha'), t9 = $('kpT9');
  if (grid) grid.hidden = kpMode !== 'num';
  if (alpha) alpha.hidden = !(kpMode === 'en' || kpMode === 'py26');
  if (t9) t9.hidden = kpMode !== 'py9';
  const kpEl = $('keypad');
  if (kpEl) kpEl.dataset.kpMode = kpMode;
  kpAnalyzeBuf();
  const lbl = $('kpLabel'), val = $('kpVal'), unit = $('kpUnit'), py = $('kpPy');
  if (lbl) lbl.textContent = kpLabelOf(kpInput);
  if (val) val.textContent = kpInput.value === '' ? (kpMode === 'num' ? '0' : '') : kpInput.value;
  if (unit) unit.textContent = kpUnitOf(kpInput);
  // 九键显示数字串（一位多字母，猜一个拼音出来反而误导）
  if (py) py.textContent = kpBuf ? (kpMode === 'py9' ? kpBuf : (kpSeg || kpBuf)) : '';
  const shiftKey = $('kpShift');
  if (shiftKey) {
    shiftKey.hidden = kpMode !== 'en';
    shiftKey.classList.toggle('on', kpShift);
  }
  kpRenderCands();
  kpSyncPad();
}

/** 按当前缓冲算候选 */
function kpAnalyzeBuf() {
  kpCands = [];
  kpSeg = '';
  if (!kpBuf) return;
  if (kpMode === 'py26') {
    const r = pyAnalyze(kpBuf);
    kpCands = r.cands;
    kpSeg = r.seg;
  } else if (kpMode === 'py9') {
    const r = t9Analyze(kpBuf);
    kpCands = r.cands;
    kpSeg = r.seg;
  }
}

function kpRenderCands() {
  const box = $('kpCands');
  if (!box) return;
  box.hidden = false;   // 先参与布局，后面量宽度才准（否则每页固定按默认 8 个算，会挤到翻页按钮下面）
  const prev = $('kpPrev'), next = $('kpNext');
  const total = kpCands.length;
  const size = kpPageSize();
  const pages = Math.max(1, Math.ceil(total / size));
  if (kpPage >= pages) kpPage = pages - 1;
  if (kpPage < 0) kpPage = 0;
  if (prev) prev.hidden = !(pages > 1);
  if (next) next.hidden = !(pages > 1);
  if (prev) prev.disabled = kpPage <= 0;
  if (next) next.disabled = kpPage >= pages - 1;

  if (!total) {
    /* 候选栏常驻：空的时候也给一句提示，键盘高度恒定，
       弹窗留白不会因为候选出现/消失反复跳，保存按钮也就始终在键盘上方 */
    box.hidden = false;
    const tip = kpBuf ? '没有这个拼音，可换「九键」或系统键盘'
      : (kpMode === 'py26' || kpMode === 'py9') ? '打拼音，候选字会出现在这里'
        : '候选字';
    box.innerHTML = '<span class="cand-empty">' + tip + '</span>';
    return;
  }
  box.hidden = false;
  const start = kpPage * size;
  const slice = kpCands.slice(start, start + size);
  box.innerHTML = slice.map((c, i) => {
    const idx = start + i;
    return `<button type="button" class="cand${i === 0 ? ' first' : ''}" data-cand="${esc(c.t)}" data-ci="${idx}">${esc(c.t)}</button>`;
  }).join('');
}

/** 按键盘实际高度给弹窗留出底部空间。
 *  以前只在打开键盘时量一次，候选栏出现后键盘会长高 40px，
 *  而弹窗留白还停在旧值，保存按钮就被压到键盘底下看不见。
 *  现在用 ResizeObserver 盯着键盘，只要高度变了就同步 --kp-pad。 */
let kpPadRO = null;
let kpPadRaf = 0;

function kpApplyPad() {
  const el = $('keypad');
  if (!el || !kpOpen) return;
  const h = el.offsetHeight;
  if (!(h > 40)) return;
  const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight || document.documentElement.clientHeight || 0;
  const val = Math.round(vh ? Math.min(h, vh * 0.92) : h) + 6;
  if (document.documentElement.style.getPropertyValue('--kp-pad').trim() === val + 'px') return;
  document.documentElement.style.setProperty('--kp-pad', val + 'px');
  // 留白一变，弹窗可视区跟着变；把正在编辑的输入框重新滚到可见处
  if (kpInput && !kpInput.closest('#setupDialog')) setTimeout(() => kpScrollInputIntoView(kpInput), 60);
}

function kpWatchPad(on) {
  const el = $('keypad');
  if (!el) return;
  try {
    if (on) {
      if (!kpPadRO && typeof ResizeObserver !== 'undefined') {
        kpPadRO = new ResizeObserver(() => {
          cancelAnimationFrame(kpPadRaf);
          kpPadRaf = requestAnimationFrame(kpApplyPad);
        });
        kpPadRO.observe(el);
      }
      kpApplyPad();
    } else if (kpPadRO) {
      kpPadRO.disconnect();
      kpPadRO = null;
    }
  } catch (e) { }
}

function kpSyncPad() {
  kpWatchPad(true);
  cancelAnimationFrame(kpPadRaf);
  kpPadRaf = requestAnimationFrame(kpApplyPad);
}

/* ==================== 编辑动作 ==================== */
function kpDispatch() {
  if (!kpInput) return;
  try { kpInput.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { }
}

function kpInsert(text) {
  if (!kpInput) return;
  const next = String(kpInput.value || '') + text;
  kpInput.value = kpInput.maxLength >= 0 ? next.slice(0, kpInput.maxLength) : next;
  kpDispatch();
}

function kpPickIndex(i) {
  const c = kpCands[i];
  if (!c) return;
  kpInsert(c.t);
  kpBuf = c.rest || '';
  kpPage = 0;
  kpRefresh();
}

function kpDelete() {
  if (!kpInput) return;
  if (kpBuf) {
    kpBuf = kpBuf.slice(0, -1);
    kpPage = 0;
    kpRefresh();
    return;
  }
  kpInput.value = String(kpInput.value || '').slice(0, -1);
  kpDispatch();
  kpRefresh();
}

function kpPressNumber(key) {
  if(book){
    const moneyField=!!kpInput.dataset.num;
    if(key==='clear')kpInput.value='';
    else if(moneyField){
      let v=kpInput.value;
      if(kpFresh && v && kpInput.selectionStart===0 && kpInput.selectionEnd===v.length)v='';
      if(v==='0' && /^\d$/.test(key))v='';
      if(!v && key==='.')v='0';
      if(!v && key==='00')key='0';
      if(!/^\d{1,9}(\.\d{0,2})?$/.test(v+key))return;
      kpInput.value=v+key;
    }else{kpInsert(key);kpRefresh();return;}
    kpFresh=false;kpDispatch();kpRefresh();return;
  }
  const isInt = kpInput.dataset.num === 'int';
  let v = String(kpInput.value || '');
  const isInputKey = /^[0-9]$/.test(key) || key === '.' || key === '00';
  if (kpFresh && isInputKey) v = '';
  kpFresh = false;
  if (key === 'clear') v = '';
  else if (key === '.') {
    if (isInt) return;
    if (v.indexOf('.') >= 0) return;
    v = v === '' ? '0.' : v + '.';
  } else if (key === '00') {
    if (v === '' || v === '0') return;
    v = v + '00';
  } else {
    if (v === '0') v = key;
    else v = v + key;
    if (v.replace('.', '').length > 9) return;
  }
  kpInput.value = v;
  kpDispatch();
  kpRefresh();
}

/** 空格：拼音模式下上屏第一个候选 */
function kpSpace() {
  if ((kpMode === 'py26' || kpMode === 'py9') && kpBuf && kpCands.length) {
    kpPickIndex(0);
    return;
  }
  kpInsert(' ');
  kpRefresh();
}

function kpPress(key) {
  if (!kpInput) return;
  if (key !== 'del') kpRepeated = false;
  if (key === 'done') { kpToggle(false, null, true); if(!book && typeof persist==="function")persist(true); return; }
  if (key === 'hide') { kpToggle(false, null, true); return; }
  if (key === 'sys') {
    /* 切系统键盘：先收起内置键盘，再告诉 focusin「这次是我自己聚焦的」，
       否则 input.focus() 会立刻触发 focusin 把内置键盘弹回来、readOnly 也设回去 */
    const el = kpInput;
    kpToggle(false);
    if (!el) return;
    kpSysTarget = el;
    kpFreeInput(el);
    /* 必须同步聚焦：iOS/Android 只在用户手势的调用栈里才允许弹系统键盘 */
    try { el.focus(); } catch (e) { }
    return;
  }
  if (key === 'del') { kpFresh=false;kpDelete(); return; }
  if (key === 'space') { kpSpace(); return; }
  if (key === 'comma') { kpInsert('，'); kpRefresh(); return; }
  if (key === 'period') { kpInsert('。'); kpRefresh(); return; }
  if (key === 'shift') { kpShift = !kpShift; kpRefresh(); return; }
  if (key === 'prevpage') { if (kpPage > 0) { kpPage--; kpRenderCands(); } return; }
  if (key === 'nextpage') { kpPage++; kpRenderCands(); return; }

  if (kpMode === 'num') { kpPressNumber(key); return; }
  if (kpMode === 'en') {
    if (/^[a-z]$/.test(key)) {
      kpInsert(kpShift ? key.toUpperCase() : key);
      kpRefresh();
    }
    return;
  }
  if (/^t[0-9]$/.test(key)) {
    if (kpMode === 'py9') { kpBuf += key.slice(1); kpPage = 0; kpRefresh(); }
    return;
  }
  if (kpMode === 'py26') {
    if (/^[a-z]$/.test(key)) { kpBuf += key; kpPage = 0; kpRefresh(); }
    return;
  }
  if (kpMode === 'py9') {
    if (/^[0-9]$/.test(key)) { kpBuf += key; kpPage = 0; kpRefresh(); }
  }
}

/* ==================== 按下反馈：震动 / 气泡 / 长按连删 ==================== */
let kpDelTimer = 0;
let kpDelRepeat = 0;
let kpRepeated = false;

function kpFreezeDel() {
  if (kpDelTimer) { clearTimeout(kpDelTimer); kpDelTimer = 0; }
  if (kpDelRepeat) { clearInterval(kpDelRepeat); kpDelRepeat = 0; }
}

function kpVibrate(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) { }
}

function kpShowBubble(target) {
  const bub = $('kpBubble');
  if (!bub || !target) return;
  let label = '';
  if (target.dataset.k && /^[a-z]$/.test(target.dataset.k)) label = target.dataset.k;
  else if (target.dataset.k && /^t[0-9]$/.test(target.dataset.k)) {
    const b = target.querySelector('b');
    label = b ? b.textContent : '';
  } else if (target.dataset.key) label = target.dataset.key;
  if (!label) { kpHideBubble(); return; }
  const r = target.getBoundingClientRect();
  bub.textContent = label;
  bub.style.left = Math.round(r.left + r.width / 2) + 'px';
  bub.style.top = Math.round(r.top - 8) + 'px';
  bub.classList.add('on');
}

function kpHideBubble() {
  const bub = $('kpBubble');
  if (bub) bub.classList.remove('on');
}

function bindKeypadPointer() {
  const kp = $('keypad');
  if (!kp) return;
  kp.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b || b.disabled) return;
    kpVibrate(8);
    kpShowBubble(b);
    const isDel = b.dataset.k === 'del';
    if (isDel) {
      kpRepeated = false;
      kpFreezeDel();
      kpDelTimer = setTimeout(() => {
        kpRepeated = true;
        kpDelRepeat = setInterval(() => {
          kpDelete();
          kpVibrate(4);
        }, 55);
      }, 380);
    }
  }, { passive: true });
  const up = () => { kpHideBubble(); kpFreezeDel(); };
  kp.addEventListener('pointerup', up);
  kp.addEventListener('pointercancel', up);
  kp.addEventListener('pointerleave', up);
  kp.addEventListener('contextmenu', e => e.preventDefault());
}

/* ==================== 事件绑定 ==================== */
function bindKeypadTriggers() {
  const SEL = 'input[data-num],input[data-text]';
  document.addEventListener('focusin', e => {
    const t = e.target;
    if (!(t && t.matches && t.matches(SEL))) return;
    /* 刚从「系统键盘」按钮切过来的这一次聚焦，交给系统输入法，不再弹内置键盘 */
    if (t === kpSysTarget) { kpSysTarget = null; return; }
    if (kpSysKbOn()) return;      // 全程用手机自带键盘
    kpToggle(true, t);
  });
  document.addEventListener('pointerdown', e => {
    if (!kpSysKbOn()) return;
    const t = e.target;
    if (t && t.matches && t.matches(SEL)) kpFreeInput(t);
  }, true);
  document.addEventListener('mousedown', e => {
    const t = e.target;
    if (t && t.matches && t.matches(SEL)) {
      if (kpSysKbOn()) { kpFreeInput(t); return; }   // 交给原生聚焦，别妨碍系统键盘
      e.preventDefault();
      try { t.focus(); } catch (err) { }
    }
  });
  const kp = $('keypad');
  if (kp) {
    kp.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.disabled) return;
      if (b.dataset.mode) { kpSetMode(b.dataset.mode); return; }
      if (b.dataset.cand !== undefined && b.dataset.cand !== '') {
        const i = b.dataset.ci !== undefined ? Number(b.dataset.ci) : kpCands.findIndex(c => c.t === b.dataset.cand);
        if (i >= 0) kpPickIndex(i);
        return;
      }
      if (b.dataset.k) {
        // 长按连删后浏览器还会补一个 click，这里吃掉它，避免多删一个字
        if (b.dataset.k === 'del' && kpRepeated) { kpRepeated = false; return; }
        kpPress(b.dataset.k);
        return;
      }
      if (b.dataset.key) { kpPress(b.dataset.key); return; }
    });
  }
  bindKeypadPointer();
  // 点击键盘和输入框以外的地方收起（刚打开 450ms 内的点击忽略）
  document.addEventListener('click', e => {
    if (!kpOpen || $('setupDialog')?.classList.contains('setup-out') || kpInput?.closest('.sheet-out')) return;
    if(book && e.target.closest?.('#picker,#erase,#again'))return;
    if (Date.now() - kpOpenedAt < (kpInput?.closest('#setupDialog') ? 100 : 450)) return;
    const kpEl = $('keypad');
    const path = (e.composedPath && e.composedPath()) || [];
    if (kpEl && path.indexOf(kpEl) >= 0) return; // 点键盘本身（候选字会重建 DOM，用 path 判断）
    if (e.target && e.target.closest && e.target.closest('#keypad')) return;
    if (e.target && e.target.closest && e.target.closest('input[data-num],input[data-text]')) return;
    const lab = e.target && e.target.closest && e.target.closest('label.field');
    if (lab && lab.querySelector('input[data-num],input[data-text]')) return;
    kpToggle(false, null, true);
  });
  // 弹窗关闭时先收起键盘，并把键盘 DOM 移回 body。
  // 否则键盘还挂在 dialog 里，下次 openEditor 重写 dialog.innerHTML 时会把它删掉，
  // 内置键盘从此弹不出来。
  $$('dialog').forEach(d => {
    d.addEventListener('close', () => { if (!d.open && $('keypad')?.parentElement === d) kpToggle(false); });
  });
}

/** 文本输入框使用内置键盘（不再弹系统输入法） */
function makeTextInputsCustom() {
  const sys = kpSysKbOn();
  $$('input[data-text]').forEach(el => { el.readOnly = !sys; });
}

/* 把键盘 DOM 注入 body（已存在则跳过）。kpToggle 和自举都会调用，
   保证键盘被弹窗重写删掉之后还能自己长回来。 */
function kpEnsureDom() {
  if (document.getElementById('keypad')) return true;
  try {
    if (typeof KP_DOM !== 'string') return false;
    const box = document.createElement('div');
    box.innerHTML = KP_DOM.trim();
    const el = box.firstElementChild;
    if (!el) return false;
    document.body.appendChild(el);
    return true;
  } catch (e) { return false; }
}

/* 屏幕旋转 / 键盘高度变化时同步弹窗留白 */
window.addEventListener('resize', function () {
  const el = document.getElementById('keypad');
  if (!kpOpen || !el) return;
  kpApplyPad();
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', function () {
    if (kpOpen) kpApplyPad();
  });
}
window.addEventListener('orientationchange', function () {
  setTimeout(function () {
    if (kpOpen) kpApplyPad();
  }, 260);
});

