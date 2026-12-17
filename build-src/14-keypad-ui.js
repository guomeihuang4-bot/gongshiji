/* ---------- 键盘样式（构建时内嵌，避免多一个 css 文件） ---------- */
const KP_CSS = `/* =====================================================================
   键盘模块样式（从主样式表抽出，随 keypad.js 注入）
   沿用宿主页色彩和安全区变量，缺省时使用内置值
   ===================================================================== */

/* ---------- 数字键盘底座 ---------- */
/* 数字键盘 */
.keypad{
  position:fixed;left:0;right:0;bottom:0;z-index:120;max-width:760px;margin:0 auto;
  background:#eef1f6;border-radius:18px 18px 0 0;box-shadow:0 -10px 34px rgba(20,40,70,.16);
  padding:8px 8px calc(8px + var(--safe-b,0px));transform:translateY(110%);transition:transform var(--kp-motion,.25s ease);
  display:flex;flex-direction:column;gap:6px;
}
.keypad.on{transform:translateY(0)}
.kp-top{display:flex;align-items:center;gap:8px;padding:2px 6px 4px}
.kp-top .kp-label{font-size:11.5px;color:#6f7e94;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kp-top .kp-val{font-size:17px;font-weight:700;color:var(--blue,#145ce0);font-variant-numeric:tabular-nums;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kp-top .kp-unit{font-size:10.5px;color:#93a0b3}
.kp-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.key{
  height:50px;border-radius:11px;background:#fff;display:flex;align-items:center;justify-content:center;
  font-size:21px;font-weight:600;color:#2c3f5c;box-shadow:0 1px 2px rgba(30,50,80,.1);
  user-select:none;-webkit-user-select:none;transition:background .1s,transform .08s;
}
.key:active{background:#e6edf9;transform:scale(.97)}
.key.fn{font-size:14px;color:#5f7189;background:#f7f9fc}
.key.done{grid-row:span 2;height:auto;background:linear-gradient(135deg,#3b7bfa,#1d55cf);color:#fff;font-size:17px;font-weight:650;box-shadow:0 5px 14px rgba(37,103,232,.3)}
.key.done:active{filter:brightness(.95);transform:scale(.985)}
.key.zero{grid-column:span 1}
.key.del{font-size:18px}
body.kp-open{padding-bottom:0}
body.kp-open:not(:has(#setupDialog[open])) .nav{transform:translateY(120%);transition:transform .2s}

/* ---------- 多模式键盘骨架 ---------- */
/* ================= 多模式键盘 ================= */
.keypad{gap:5px}
.kp-head{display:flex;align-items:center;gap:6px;padding:1px 2px 3px}
.kp-modes{display:flex;gap:4px;flex:1;min-width:0}
.kp-modes button{height:28px;padding:0 10px;border-radius:8px;font-size:11.5px;font-weight:600;color:#6f7e94;background:#fff;border:1px solid #e2e9f3;flex-shrink:0}
.kp-modes button.on{background:var(--blue,#145ce0);color:#fff;border-color:var(--blue,#145ce0);box-shadow:0 3px 8px rgba(37,103,232,.22)}
.kp-modes button:disabled{opacity:.32}
.kp-sys{height:28px;padding:0 9px;border-radius:8px;font-size:11px;color:#5f7189;background:#f7f9fc;border:1px solid #e7eef7;flex-shrink:0;white-space:nowrap}
.kp-hide{width:30px;height:28px;border-radius:8px;font-size:17px;line-height:1;color:#5f7189;background:#f7f9fc;border:1px solid #e7eef7;display:grid;place-items:center;flex-shrink:0}
.kp-cands{display:flex;gap:6px;overflow-x:auto;padding:2px;min-height:40px;align-items:center;scrollbar-width:none;background:rgba(255,255,255,.55);border-radius:9px}
.kp-cands::-webkit-scrollbar{display:none}
.cand{flex-shrink:0;min-width:36px;height:34px;padding:0 8px;border-radius:8px;background:#fff;border:1px solid #e4ebf5;font-size:15.5px;color:#2c3f5c;box-shadow:0 1px 2px rgba(30,50,80,.06)}
.cand:active{background:#e6edf9;transform:scale(.97)}
.cand-empty{font-size:11px;color:#a8b4c4;padding-left:8px}
.kp-alpha{display:flex;flex-direction:column;gap:6px;padding-top:2px}
.alpha-row{display:flex;gap:5px;justify-content:center}
.akey{flex:1;max-width:42px;height:42px;border-radius:8px;background:#fff;font-size:16px;font-weight:550;color:#2c3f5c;box-shadow:0 1px 2px rgba(30,50,80,.08)}
.akey-fn{max-width:60px;font-size:12px;font-weight:500;color:#5f7189;background:#f7f9fc}
.akey:active{background:#e6edf9;transform:scale(.96)}
.kp-t9{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding-top:2px}
.tkey{height:45px;border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;gap:4px;box-shadow:0 1px 2px rgba(30,50,80,.08)}
.tkey b{font-size:17px;color:#2c3f5c}
.tkey small{font-size:9px;color:#a8b4c4;letter-spacing:.2px}
.tkey.fn{font-size:12px;color:#5f7189;background:#f7f9fc}
.tkey:active{background:#e6edf9;transform:scale(.97)}
dialog.sheet .sheet-inner{transition:padding-bottom var(--kp-motion,.25s ease)}
dialog.sheet.kp-host .sheet-inner{padding-bottom:var(--kp-pad,336px)}

/* ---------- 候选栏 / 分页 / 底栏 / 气泡 ---------- */
/* ================= 键盘：候选栏 / 分页 / 底栏 / 气泡 ================= */
.kp-info{display:flex;align-items:center;gap:7px;padding:1px 5px 2px;min-height:22px}
.kp-info .kp-label{font-size:11px;color:#6f7e94;flex-shrink:0;max-width:34%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kp-info .kp-py{flex:1;min-width:0;font-size:13px;font-weight:600;color:#2a6bee;letter-spacing:.4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kp-info .kp-val{font-size:15px;font-weight:700;color:#2c3f5c;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
.kp-info .kp-unit{font-size:10.5px;color:#93a0b3;flex-shrink:0}
.kp-cbar{display:flex;align-items:center;gap:4px}
.kp-page{
  width:26px;height:34px;flex-shrink:0;border-radius:8px;background:#fff;border:1px solid #e4ebf5;
  color:#4a5d78;font-size:17px;line-height:1;display:grid;place-items:center;
}
.kp-page:disabled{opacity:.3}
.kp-page:active{background:#e6edf9}
.kp-cands{flex:1;min-width:0}
.cand.first{background:#e8f0ff;border-color:#b9d3ff;color:#1d55cf;font-weight:650}
.kp-foot{display:flex;gap:5px;padding-top:1px}
.fkey{flex:1;height:38px;border-radius:9px;background:#fff;color:#2c3f5c;font-size:13px;font-weight:600;box-shadow:0 1px 2px rgba(30,50,80,.08)}
.fkey.wide{flex:2.2}
.fkey.go{background:linear-gradient(135deg,#3b7bfa,#1d55cf);color:#fff;box-shadow:0 4px 12px rgba(37,103,232,.28)}
.fkey:active{filter:brightness(.96);transform:scale(.99)}
.akey-shift{max-width:48px}
.akey-shift.on{background:#dbe7ff;color:#1d55cf}
.alpha-row-2{padding:0 10px}
#keypad[data-kp-mode="num"] .kp-foot{display:none}
#keypad[data-kp-mode="num"] .kp-cbar{display:none}
#keypad[data-kp-mode="en"] .kp-cbar{display:none}
.kp-bubble{
  position:fixed;z-index:130;transform:translate(-50%,-100%) scale(.9);transform-origin:50% 100%;
  min-width:34px;padding:4px 9px;border-radius:10px;background:#fff;color:#1d3a63;font-size:19px;font-weight:600;
  box-shadow:0 8px 22px rgba(20,40,70,.22);border:1px solid #e2eaf6;
  opacity:0;pointer-events:none;transition:opacity .09s,transform .09s;
}
.kp-bubble.on{opacity:1;transform:translate(-50%,-100%) scale(1)}
/* ---------- 壁纸模式下的键盘底色 ---------- */
body.bg-custom .keypad{background:rgba(238,241,246,.97)}

/* ---------- 键盘打开时弹窗让位 ---------- */
dialog.sheet.kp-host .sheet-foot{padding-bottom:10px}
dialog.sheet.kp-host .sheet-body{padding-bottom:8px}
`;

/* ---------- 键盘 DOM 模板 ---------- */
const KP_DOM = `<div class="keypad" id="keypad" aria-hidden="true" inert>
  <div class="kp-head">
    <div class="kp-modes" id="kpModes">
      <button type="button" data-mode="num">123</button>
      <button type="button" data-mode="en">ABC</button>
      <button type="button" data-mode="py26" class="on">拼音</button>
      <button type="button" data-mode="py9">九键</button>
    </div>
    <button type="button" class="kp-sys" data-k="sys">系统键盘</button>
    <button type="button" class="kp-hide" data-k="hide" aria-label="向下收起">⌄</button>
  </div>
  <div class="kp-info">
    <span class="kp-label" id="kpLabel">输入</span>
    <span class="kp-py" id="kpPy"></span>
    <span class="kp-val" id="kpVal">0</span>
    <span class="kp-unit" id="kpUnit"></span>
  </div>
  <div class="kp-cbar">
    <button type="button" class="kp-page" id="kpPrev" data-k="prevpage" aria-label="上一页候选" hidden>‹</button>
    <div class="kp-cands" id="kpCands" hidden></div>
    <button type="button" class="kp-page" id="kpNext" data-k="nextpage" aria-label="下一页候选" hidden>›</button>
  </div>

  <div class="kp-grid" id="kpGrid">
    <button class="key" type="button" data-key="1">1</button>
    <button class="key" type="button" data-key="2">2</button>
    <button class="key" type="button" data-key="3">3</button>
    <button class="key fn key-del" type="button" data-key="del" data-k="del" aria-label="退格"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 5h11A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-11L3 12l5.5-7Z"/><path d="m10 9.5 5 5M15 9.5l-5 5"/></svg></button>
    <button class="key" type="button" data-key="4">4</button>
    <button class="key" type="button" data-key="5">5</button>
    <button class="key" type="button" data-key="6">6</button>
    <button class="key fn" type="button" data-key="clear">清空</button>
    <button class="key" type="button" data-key="7">7</button>
    <button class="key" type="button" data-key="8">8</button>
    <button class="key" type="button" data-key="9">9</button>
    <button class="key done" type="button" data-key="done">完成</button>
    <button class="key" type="button" data-key=".">.</button>
    <button class="key zero" type="button" data-key="0">0</button>
    <button class="key fn" type="button" data-key="00">00</button>
  </div>

  <div class="kp-alpha" id="kpAlpha" hidden>
    <div class="alpha-row">
      <button class="akey" type="button" data-k="q">q</button><button class="akey" type="button" data-k="w">w</button><button class="akey" type="button" data-k="e">e</button><button class="akey" type="button" data-k="r">r</button><button class="akey" type="button" data-k="t">t</button><button class="akey" type="button" data-k="y">y</button><button class="akey" type="button" data-k="u">u</button><button class="akey" type="button" data-k="i">i</button><button class="akey" type="button" data-k="o">o</button><button class="akey" type="button" data-k="p">p</button>
    </div>
    <div class="alpha-row alpha-row-2">
      <button class="akey" type="button" data-k="a">a</button><button class="akey" type="button" data-k="s">s</button><button class="akey" type="button" data-k="d">d</button><button class="akey" type="button" data-k="f">f</button><button class="akey" type="button" data-k="g">g</button><button class="akey" type="button" data-k="h">h</button><button class="akey" type="button" data-k="j">j</button><button class="akey" type="button" data-k="k">k</button><button class="akey" type="button" data-k="l">l</button>
    </div>
    <div class="alpha-row">
      <button class="akey akey-fn akey-shift" type="button" data-k="shift" id="kpShift" aria-label="大小写">⇧</button>
      <button class="akey" type="button" data-k="z">z</button><button class="akey" type="button" data-k="x">x</button><button class="akey" type="button" data-k="c">c</button><button class="akey" type="button" data-k="v">v</button><button class="akey" type="button" data-k="b">b</button><button class="akey" type="button" data-k="n">n</button><button class="akey" type="button" data-k="m">m</button>
      <button class="akey akey-fn" type="button" data-k="del" aria-label="退格"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 5h11A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-11L3 12l5.5-7Z"/><path d="m10 9.5 5 5M15 9.5l-5 5"/></svg></button>
    </div>
  </div>

  <div class="kp-t9" id="kpT9" hidden>
    <button class="tkey" type="button" data-k="t1"><b>1</b><small>，</small></button>
    <button class="tkey" type="button" data-k="t2"><b>2</b><small>abc</small></button>
    <button class="tkey" type="button" data-k="t3"><b>3</b><small>def</small></button>
    <button class="tkey" type="button" data-k="t4"><b>4</b><small>ghi</small></button>
    <button class="tkey" type="button" data-k="t5"><b>5</b><small>jkl</small></button>
    <button class="tkey" type="button" data-k="t6"><b>6</b><small>mno</small></button>
    <button class="tkey" type="button" data-k="t7"><b>7</b><small>pqrs</small></button>
    <button class="tkey" type="button" data-k="t8"><b>8</b><small>tuv</small></button>
    <button class="tkey" type="button" data-k="t9"><b>9</b><small>wxyz</small></button>
    <button class="tkey fn" type="button" data-k="comma">，</button>
    <button class="tkey" type="button" data-k="t0"><b>0</b><small>空</small></button>
    <button class="tkey fn" type="button" data-k="del" aria-label="退格">⌫</button>
  </div>

  <div class="kp-foot" id="kpFoot">
    <button class="fkey wide" type="button" data-k="space">空格</button>
    <button class="fkey" type="button" data-k="period">。</button>
    <button class="fkey" type="button" data-k="comma">，</button>
    <button class="fkey go" type="button" data-k="done">完成</button>
  </div>
  <div class="kp-bubble" id="kpBubble" aria-hidden="true"></div>
</div>`;
