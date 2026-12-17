/* 工时记 1.1 · 键盘模块 · 原作者 deep seek
   数字、英文、拼音 26 键和九键。请在 body 末尾加载。
   主界面 window.GongKeypad，记账页用 installForExpense(iframe.contentWindow)。 */
;(function installKeypad() {
'use strict';
if (window.__gongKeypadBooted) return;
const esc = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
