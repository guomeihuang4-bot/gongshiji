/* =====================================================================
   渲染：明细页
   ===================================================================== */

function liRow(name, val, opt) {
  opt = opt || {};
  const cls = opt.neg ? 'neg' : opt.pos ? 'pos' : '';
  const em = opt.tag ? `<em class="em">${esc(opt.tag)}</em>` : '';
  const sub = opt.sub ? `<div class="li-sub">${opt.sub}</div>` : '';
  return `<div class="li-row${opt.total ? ' total' : ''}"><div class="li-name"><span>${esc(name)}</span>${em}</div><span class="li-val ${cls}">${val}</span></div>${sub}`;
}

function overtimePayLabel(st) {
  if (!st.leaveApplied) return `加班费（${st.otHours} 小时）`;
  return `加班费（原 ${st.otHours}h，调休 ${st.leaveApplied}h，计薪 ${round2(st.otHours - st.leaveApplied)}h）`;
}

function settleBreakdown(kind, st) {
  if (kind === 'regular') {
    const otSub = [];
    if (st.otWeekday > 0) otSub.push(`平时 ${st.otWeekday}h ${money(st.payWeekday)}`);
    if (st.otWeekend > 0) otSub.push(`休息日 ${st.otWeekend}h ${money(st.payWeekend)}`);
    if (st.otHoliday > 0) otSub.push(`节假日 ${st.otHoliday}h ${money(st.payHoliday)}`);
    if (st.leaveApplied > 0) otSub.push(`已调休抵扣 ${st.leaveApplied}h`);
    const otLabel = overtimePayLabel(st);
    const ded = st.deductions.filter(i => i.name || i.amount).map(i => `${esc(i.name || '扣款')} ${money(i.amount)}`).join('、') || '未设置';
    return liRow('底薪', money(st.base), { tag: st.baseProrated ? `已记录 ${st.recordedDays || 0} 天 / ${st.payDays || 0} 天` : '' })
      + liRow(otLabel, money(st.otPay), { sub: otSub.join(' · '), pos: st.otPay > 0 })
      + (st.simulate || st.otLoss ? liRow('标准工时参考加班费',money(st.otLegalPay),{sub:'按日期与设定倍率，仅抵休息日。实算比参考'+(st.otLoss>0?'少':st.otLoss<0?'多':'相差')+money(Math.abs(st.otLoss))}) : '')

      + (st.leaveExcess > 0.005 ? liRow('调休多出', `${st.leaveExcess}h 未抵扣`, { sub: '超过可抵扣时数，剩余部分不计' }) : '')
      + liRow('补贴', money(st.alwTotal), { pos: st.alwTotal > 0 })
      + liRow('扣款', st.dedTotal ? '-' + money(st.dedTotal) : money(0), { neg: st.dedTotal > 0, sub: ded })
      + (st.baseDeduct > 0 ? liRow('底薪扣款', '-' + money(st.baseDeduct), { neg: true, sub: `事假 ${money(st.leaveDeduct)} · 正班缺勤 ${money(st.shortDeduct)}` }) : '')
      + liRow('实发工资', money(st.net), { total: true });
  }
  if (kind === 'temp') {
    const ded = st.deductions.filter(i => i.name || i.amount).map(i => `${esc(i.name || '扣款')} ${money(i.amount)}`).join('、') || '未设置';
    const alw = st.allowances.filter(i => i.name || i.amount).map(i => `${esc(i.name || '补贴')} ${money(i.amount)}`).join('、') || '未设置';
    return liRow(`工时工资（${st.hours} 小时，到手价）`, money(st.pay), { pos: st.pay > 0 })
      + (st.rateOut > 0 ? liRow('应收（按对外价）', money(st.payOut), { sub: st.gap > 0.005 ? `差额 ${money(st.gap)} 没到手` : Math.round(st.gap*100)<0 ? '到手比对外价多 '+money(-st.gap) : '和到手价一致' }) : '')
      + liRow('保险 / 扣款', st.dedTotal ? '-' + money(st.dedTotal) : money(0), { neg: st.dedTotal > 0, sub: ded })
      + liRow('补贴', money(st.alwTotal), { pos: st.alwTotal > 0, sub: alw })
      + liRow('实发工资', money(st.net), { total: true });
  }
  if (kind === 'free') {
    return liRow('自定义金额合计', money(st.pay), { pos: st.pay > 0 })
      + liRow('扣款', money(-st.dedTotal), { neg: st.dedTotal > 0 })
      + liRow('补贴', money(st.alwTotal), { pos: st.alwTotal > 0 })
      + liRow('实发工资', money(st.net), { total: true });
  }
  if (kind === 'piece') {
    const items = Object.entries(st.byItem).flatMap(([nm, item]) =>
      Object.entries(item.rates).map(([rate, qty]) => {
        const quantity = Number(qty.toPrecision(15));
        return `${esc(nm)} ${quantity} × ${unitPrice(rate)} = ${money(quantity * Number(rate))}`;
      })
    ).join('<br>');
    const ded = st.deductions.filter(i => i.name || i.amount).map(i => `${esc(i.name || '扣款')} ${money(i.amount)}`).join('、') || '未设置';
    return liRow('底薪', money(st.base), { pos: st.base > 0 })
      + liRow(`计件工资（${st.qty} ${esc(state.data.piece.settings.unit || '件')}）`, money(st.pay), { pos: st.pay > 0 })
      + (items ? `<div class="li-sub">${items}</div>` : '')
      + liRow('扣款', st.dedTotal ? '-' + money(st.dedTotal) : money(0), { neg: st.dedTotal > 0, sub: ded })
      + liRow('补贴', money(st.alwTotal), { pos: st.alwTotal > 0 })
      + liRow('实发工资', money(st.net), { total: true });
  }
  return liRow(`点工（${st.units} 个工）`, money(st.dayPay), { pos: st.dayPay > 0 })
    + liRow(`小时工（${st.hours} 小时）`, money(st.hourPay), { pos: st.hourPay > 0 })
    + liRow(`包工（${st.pkgQty} 件）`, money(st.pkgPay), { pos: st.pkgPay > 0 })
    + liRow('加班费', money(st.otPay), { pos: st.otPay > 0 })
    + (st.outEnabled ? liRow('应收（按对外单价）', money(st.grossOut), { sub: st.gap > 0.005 ? `差额 ${money(st.gap)} 没到手` : Math.round(st.gap*100)<0 ? '到手比对外价多 '+money(-st.gap) : '和到手价一致' }) : '')
    + liRow('工钱合计', money(st.gross), {})
    + liRow('补贴', money(st.alwTotal), { pos: st.alwTotal > 0 })
    + liRow('扣款', st.dedTotal ? '-' + money(st.dedTotal) : money(0), { neg: st.dedTotal > 0 })
    + liRow('借支', st.borrow ? '-' + money(st.borrow) : money(0), { neg: st.borrow > 0 })
    + liRow('结算（已发）', st.settle ? '-' + money(st.settle) : money(0), { neg: st.settle > 0 })
    + liRow('未结余款', money(st.net), { total: true });
}

function detailCards(kind, st) {
  if (kind === 'regular') {
    return `<div class="stat-grid">
      <div class="stat blue"><b>${st.workDays}</b><span>出勤天数</span></div>
      <div class="stat orange"><b>${st.otHours}</b><span>加班小时</span></div>
      <div class="stat"><b>${st.payDays || 0}</b><span>本月应出勤</span></div>
    </div>
    <div class="shift-pills">${shiftPills(st)}</div>`;
  }
  if (kind === 'temp') {
    return `<div class="stat-grid">
      <div class="stat orange"><b>${st.attendance}</b><span>出勤天数</span></div>
      <div class="stat blue"><b>${st.hours}</b><span>总工时</span></div>
      <div class="stat green"><b>${st.hours ? (st.pay / st.hours).toFixed(2) : '0'}</b><span>平均时薪</span></div>
    </div>
    <div class="shift-pills">${shiftPills(st)}</div>`;
  }
  if (kind === 'free') {
    return `<div class="stat-grid">
      <div class="stat blue"><b>${st.attendance}</b><span>记录天数</span></div>
      <div class="stat green"><b>${money(st.average)}</b><span>日均金额</span></div>
      <div class="stat orange"><b>${money(st.peak)}</b><span>单日最高</span></div>
    </div>`;
  }
  if (kind === 'piece') {
    const items = Object.entries(st.byItem || {});
    const pills = items.map(([nm, v]) => `<span class="pill piece-pill">${esc(nm)} ${Number(v.qty.toPrecision(15))}${esc(state.data.piece.settings.unit || '件')} · ${money(v.pay)}</span>`).join('');
    return `<div class="stat-grid">
      <div class="stat purple"><b>${st.count}</b><span>计件天数</span></div>
      <div class="stat purple"><b>${st.qty}</b><span>总件数</span></div>
      <div class="stat green"><b>${pieceAverage(st)}</b><span>平均单价</span></div>
    </div>
    <div class="shift-pills">${pills || '<span class="muted small">这个周期还没有计件记录</span>'}</div>`;
  }
  return `<div class="cat-grid">
    <div class="cat"><div class="cat-name">点工 <span>${st.units} 个工</span></div><div class="cat-val">${money(st.dayPay)}</div><div class="cat-sub">按个工结算</div></div>
    <div class="cat purple"><div class="cat-name">包工 <span>${st.pkgQty} 件</span></div><div class="cat-val">${money(st.pkgPay)}</div><div class="cat-sub">按量结算</div></div>
    <div class="cat"><div class="cat-name">小时工 <span>${st.hours} 小时</span></div><div class="cat-val">${money(st.hourPay)}</div><div class="cat-sub">按时结算</div></div>
    <div class="cat orange"><div class="cat-name">借支</div><div class="cat-val">${money(st.borrow)}</div><div class="cat-sub">从工资中扣除</div></div>
    <div class="cat green"><div class="cat-name">结算</div><div class="cat-val">${money(st.settle)}</div><div class="cat-sub">已发放金额</div></div>
    <div class="cat"><div class="cat-name">未结余款</div><div class="cat-val">${money(st.net)}</div><div class="cat-sub">应发 - 借支 - 结算</div></div>
  </div>`;
}

function shiftPills(st) {
  const rows = ALL_SHIFTS.filter(s => st.shiftCount[s] > 0)
    .map(s => `<span class="pill ${SHIFT_CLASS[s]}">${s} ${st.shiftCount[s]} 天</span>`).join('');
  return rows || '<span class="muted small">这个周期还没有班次记录</span>';
}

function yearCard(kind) {
  const y = month.getFullYear();
  const months = yearMonths(y, kind);
  const total = round2(sum(months));
  if (detailMode === 'text') {
    return `<div class="year-row"><span class="y">全年累计</span><span class="v">${money(total)}</span></div>
      <details class="year-text"><summary>逐月金额</summary>${months.map((value,i)=>liRow((i+1)+' 月',money(value),{neg:value<0})).join('')}</details>`;
  }
  const max = Math.max(1, ...months.map(Math.abs));
  const curM = (month.getFullYear() === y) ? month.getMonth() : -1;
  const bars = months.map((v, i) => {
    const h = Math.max(3, Math.round(Math.abs(v) / max * 42));
    const cls = 'bar' + (v > 0 ? ' on' : v < 0 ? ' neg' : '') + (i === curM ? ' cur' : '');
    return `<span class="${cls}" style="height:${h}px" title="${i + 1}月 ${money(v)}"></span>`;
  }).join('');
  const labels = months.map((v, i) => `<span class="${i === curM ? 'cur' : ''}">${i + 1}</span>`).join('');
  return `<div class="year-row"><span class="y">${y} 年累计（${WORKER_META[kind].name}）</span><span class="v">${money(total)}</span></div>
    <div class="year-bars">${bars}</div>
    <div class="year-labels">${labels}</div>`;
}


/* 明细视图偏好独立保存，不写入工资数据或备份。 */
const DETAIL_MODE_KEY = 'gongshi_detail_mode';
let detailMode = 'text', incomeScope = 'all';
try { if (localStorage.getItem(DETAIL_MODE_KEY) === 'charts') detailMode = 'charts'; } catch (_) {}

function detailSelector() {
  const choices = [
    ['text', '文字统计', '<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>'],
    ['charts', '图表统计', '<path d="M4 20V10M12 20V4M20 20v-7" stroke-width="3.5"/>']
  ];
  return `<div class="detail-modes" role="group" aria-label="明细显示方式">${choices.map(([key,label,icon]) =>
    `<button type="button" data-action="detail-mode" data-mode="${key}" aria-pressed="${key === detailMode}">
       <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" fill="none">${icon}</svg>${label}
     </button>`).join('')}</div>`;
}

const STAT_COLORS = ['#2567e8','#189a63','#d97b1f','#7a5cd6','#0d939f'];

// 收入构成按扣款前的进项拆分。借支、结算和扣款只参与净额，不能成为负扇区。
function earningParts(s) {
  const parts = s.kind === 'regular' ? [['底薪',s.base],['加班费',s.otPay]]
    : s.kind === 'temp' ? [['工时工资',s.pay]]
    : s.kind === 'free' ? [['自定义金额',s.pay]]
    : s.kind === 'piece' ? [['底薪',s.base],['计件工资',s.pay]]
    : [['点工',s.dayPay],['小时工',s.hourPay],['包工',s.pkgPay],['加班费',s.otPay]];
  return [...parts, ['补贴',s.alwTotal]];
}
function incomeData(st) {
  const {y,m} = st.cyc;
  const parts = incomeScope === 'active' ? earningParts(st) : WORKER_ORDER.map(k => {
    const s = k === st.kind ? st : cycleStats(y,m,k);
    return [WORKER_META[k].name,round2(sum(earningParts(s).map(p => p[1])))];
  });
  const total = round2(sum(parts.map(p => p[1])));
  const slices = parts.map(([name,value],i) => ({
    name, value, itemStyle:{color:STAT_COLORS[i]}, percent:total ? Math.round(1000 * value / total) / 10 : 0
  }));
  return {total,slices};
}
function shareLabel(d) {
  return d.value > 0 && d.percent === 0 ? '<0.1%' : d.percent + '%';
}
function ringMarkup(st, {total,slices}) {
  const fmt = money(total);
  const wide = fmt.length > 11;
  const short = total >= 1e8 ? round2(total/1e8) + ' 亿' : round2(total/1e4) + ' 万';
  const rows = slices.map(d => `<li><span class="stat-name"><i style="background:${d.itemStyle.color}"></i>${d.name}</span>
      <span class="stat-percent">${total ? esc(shareLabel(d)) : '—'}</span><b>${money(d.value)}</b></li>`).join('');
  return `<div class="plot-head"><h2>收入构成</h2>
    <div class="income-scopes" role="group" aria-label="收入构成范围">
    ${[['all','全部工种'],['active',WORKER_META[st.kind].name]].map(([v,txt]) =>
      `<button type="button" data-action="income-scope" data-scope="${v}" aria-pressed="${incomeScope === v}">${txt}</button>`).join('')}
    </div></div>
    <div class="ring-content">
      <div class="ring-wrap">
        <div class="plot" id="incomePlot" aria-hidden="true"></div>
        <div class="ring-label"><span>扣款前合计</span><strong class="${fmt.length > 9 ? 'large-sum' : ''}">${wide ? short : fmt}</strong></div>
      </div>
      <ul class="ring-legend" aria-label="各项金额与占比">${rows}</ul>
    </div>
    ${wide ? '<div class="exact-sum">扣款前合计 <b>' + fmt + '</b></div>' : ''}`;
}

// 正式工按当日正班和加班相加。计件、工地没有统一时长，直接使用数量和工钱。
function dailyData(st) {
  const kind = st.kind, source = state.data[kind];
  const unit = kind === 'piece' ? source.settings.unit || '件' : ['free','site'].includes(kind) ? '元' : '小时';
  const title = kind === 'piece' ? '每日计件量' : kind === 'free' ? '每日金额' : kind === 'site' ? '每日工钱' : '每日工时';
  const values = st.cyc.dates.map(k => {
    const rec = source.records[k];
    if (!rec) return null;
    if (kind === 'piece') return round2(pieceDayQty(rec));
    if (kind === 'free') return rec.amount;
    if (kind === 'site') return siteDayWage(rec);
    if (kind === 'temp') return rec.shift === '休息' ? 0 : num(rec.hours,0,0,24);
    if (!WORK_SHIFTS.includes(rec.shift)) return 0;
    const normal=normalOf(k,rec);
    return round2(normal + num(rec.otHours,0,0,24));
  });
  const total = kind === 'site' ? st.gross : kind === 'piece' ? st.qty : round2(sum(values.filter(v => v != null)));
  const format = v => ['free','site'].includes(kind) ? money(v) : v + ' ' + unit;
  const long = st.cyc.dates.map((k,i) => {
    const d = parseD(k), rec = source.records[k];
    const msg = !rec ? '未记录' : kind === 'site' && rec.type !== 'work'
      ? (rec.type === 'borrow' ? '借支 ' : '结算 ') + money(rec.amount)
      : format(values[i]) + (rec.shift ? ' · ' + rec.shift : '');
    return `${d.getMonth()+1}月${d.getDate()}日　${msg}`;
  });
  return {title,values,total:format(total),labels:st.cyc.dates.map(k=>String(+k.slice(-2))),long};
}
function trendData(st) {
  const dates = Array.from({length:6},(_,i)=>new Date(st.cyc.y,st.cyc.m-5+i,1));
  const values = dates.map((d,i) => {
    const s = i===5 ? st : cycleStats(d.getFullYear(), d.getMonth(), st.kind);
    return s.hasAny || s.alwTotal || s.dedTotal ? s.net : null;
  });
  const labels = dates.map(d=>(d.getMonth()+1)+'月');
  const long = dates.map((d,i)=>`${d.getFullYear()}年${labels[i]}　${values[i] == null ? '未记录' : money(values[i])}`);
  const title = st.kind === 'site' ? '近六个月未结余款' : '近六个月实发趋势';
  return {title,values,labels,long,total:values[5] == null ? '未记录' : money(st.net)};
}
function plotCard(id, data, kind) {
  const amount = id === 'trendPlot' ? '本期 ' + data.total : data.total;
  const empty = data.values.every(v => v === null);
  return `<section class="card plot-card">
    <div class="plot-head"><h2>${data.title}</h2><span class="plot-kind">${WORKER_META[kind].name}</span></div>
    <div class="plot-sum">${esc(amount)}</div>
    <div id="${id}" class="plot series-plot" role="img" aria-label="${esc(data.title + '，' + data.long.join('，'))}"></div>
    ${empty ? '<div class="plot-empty">暂无记录</div>' : ''}
  </section>`;
}
let chartModel = null;
function chartStats(st) {
  const income = incomeData(st), daily = dailyData(st), trend = trendData(st);
  chartModel = {st, income, daily, trend};
  return `<section class="card plot-card" id="incomePanel">${ringMarkup(st,income)}</section>
    ${plotCard('dailyPlot',daily,st.kind)}
    ${plotCard('trendPlot',trend,st.kind)}`;
}

/* 沿用 Vue 示例的 ECharts 5.6.0、配色及渐变。仅在首次查看图表时加载内联脚本。 */
const detailPlots = new Map();
let chartObserver = null;
function clearPlots() {
  if (chartObserver) chartObserver.disconnect();
  chartObserver = null;
  detailPlots.forEach(plot => plot.dispose());
  detailPlots.clear();
  chartModel = null;
}
function createPlot(id, option) {
  const el = $(id);
  const plot = echarts.init(el, null, {devicePixelRatio:Math.min(window.devicePixelRatio || 1, 2)});
  detailPlots.set(id,plot);
  plot.setOption({
    animation:!matchMedia('(prefers-reduced-motion: reduce)').matches,
    animationDuration:340, animationEasing:'cubicOut',textStyle:{fontFamily:'Arial, sans-serif'},
    ...option
  });
}
function statTip(formatter) {
  return {triggerOn:'mousemove|click',confine:true,hideDelay:180,transitionDuration:0,
    backgroundColor:'#1b2d49',borderWidth:0,padding:[7,10],textStyle:{color:'#fff',fontSize:12},
    extraCssText:'border-radius:10px;pointer-events:none', formatter};
}
function drawIncome({slices,total}) {
  createPlot('incomePlot',{
    tooltip:total ? {...statTip(p=>esc(p.name+' · '+shareLabel(p.data))+'<br>'+money(p.value)),trigger:'item'} : {show:false},
    series:[{type:'pie',animationDuration:total ? 360 : 0,radius:['68%','94%'],center:['50%','50%'],label:{show:false},
      itemStyle:{borderWidth:total ? 2 : 0,borderColor:'#fff'},emphasis:{scaleSize:3},silent:!total,
      data:total ? slices.filter(d=>d.value>0) : [{value:1,itemStyle:{color:'#e8eef7'}}]}]
  });
}
function drawSeries(id,data,line) {
  const gradient = (top,bottom)=>new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color:top},{offset:1,color:bottom}]);
  const tick = {fontSize:11,color:'#65758c',hideOverlap:true};
  const series = line ? {
    type:'line',smooth:0.25,smoothMonotone:'x',symbol:'circle',symbolSize:8,connectNulls:false,
    lineStyle:{width:3,color:'#2567e8'},itemStyle:{color:'#2567e8',borderColor:'#fff',borderWidth:1.5},
    areaStyle:{origin:0,color:gradient('rgba(37,103,232,.27)','rgba(37,103,232,.01)')}
  } : {type:'bar',barMaxWidth:14,barWidth:'68%',itemStyle:{borderRadius:[4,4,0,0],color:gradient('#579cff','#2567e8')}};
  createPlot(id,{
    grid:{top:14,bottom:3,left:3,right:line ? 16 : 5,containLabel:true},
    tooltip:{...statTip(p=>p.length ? esc(data.long[p[0].dataIndex]) : ''),trigger:'axis',axisPointer:{type:line?'line':'shadow'}},
    xAxis:{type:'category',boundaryGap:!line,data:data.labels,axisLine:{show:false},axisTick:{show:false},
      axisLabel:{...tick,margin:10,interval:line?0:4,showMaxLabel:true}},
    yAxis:{type:'value',splitNumber:4,axisLabel:{...tick,formatter:n=>Math.abs(n)>=1e8 ? round2(n/1e8)+'亿' : Math.abs(n)>=1e4 ? round2(n/1e4)+'万' : n},
      splitLine:{lineStyle:{color:'#e8edf5',type:'dashed'}}},
    series:[{...series,data:data.values}]
  });
}
function fitPlots() {
  detailPlots.forEach(plot=>{
    const el = plot.getDom();
    if (el.clientWidth && (el.clientWidth !== plot.getWidth() || el.clientHeight !== plot.getHeight())) plot.resize();
  });
}
function mountPlots() {
  if (detailMode !== 'charts' || !chartModel || !$('dailyPlot') || detailPlots.size) return;
  if (!window.echarts) {
    const script = document.createElement('script');
    script.textContent = $('echartsBundle').textContent;
    document.head.appendChild(script);
    script.remove();
  }
  if (!window.echarts) { detailMode = 'text'; fillPage(1); toast('图表未能加载，已显示文字统计'); return; }
  const model=chartModel;
  const tasks=[()=>drawIncome(model.income),()=>drawSeries('dailyPlot',model.daily,false),()=>drawSeries('trendPlot',model.trend,true)];
  function next(){
    if(model!==chartModel||vpIndex()!==1)return;
    tasks.shift()();
    if(tasks.length)requestAnimationFrame(next);
  }
  requestAnimationFrame(next);


  if (window.ResizeObserver) {
    chartObserver = new ResizeObserver(fitPlots);
    chartObserver.observe($('mainDetails'));
  }
}
window.addEventListener('resize',fitPlots);

function detailsPage() {
  const y = month.getFullYear(), m = month.getMonth();
  const kind = state.active;
  const cyc = cycleRange(y, m);
  const st = cycleStats(y, m, kind);
  const dict = state.data[kind].records;
  const filled = cyc.dates.filter(k => dict[k]).length;
  const stats = detailMode === 'charts' ? chartStats(st) : textStats(kind, st, filled);
  return `
  ${periodHeader(cyc, filled)}
  ${detailSelector()}
  ${stats}
  ${annualStats(kind,y)}
  ${payslipAction()}`;
}

function textStats(kind, st, filled) {
  const cyc = st.cyc;
  const titleMap = { regular: '正式工结算', temp: '临时工结算', piece: '计件结算', free: '自由结算', site: '工地记工结算' };

  return `
  <section class="card settle-card">
    <div class="sc-top">
      <div class="sc-title"><span class="ico">${WORKER_ICON[kind]}</span>${titleMap[kind]}</div>
      <span class="sc-badge ${st.hasAny ? '' : 'warn'}" ${st.hasAny && !st.baseProrated && cyc.natural ? 'hidden' : ''}>${st.hasAny ? (st.baseProrated ? '按记录结算' : '已记 ' + filled + ' 天') : '暂无记录'}</span>
    </div>
    <div class="money-hero">
      <span class="amt ${money(st.net).length > 10 ? 'long' : ''} ${st.net < 0 ? 'neg' : ''}">${money(st.net)}</span>
      <span class="unit">${kind === 'site' ? '未结余款' : '本月实发'}</span>
      <div class="delta">${kind === 'regular' ? `时薪 ${money(st.hourlyRate)}<br>计薪 ${st.daysPerMonth} 天` : kind === 'temp' ? `工时 ${st.hours} 小时` : kind === 'piece' ? `${st.qty} ${esc(state.data.piece.settings.unit || '件')}` : kind === 'free' ? `已记 ${st.attendance} 天` : `点工 ${st.units} 个工`}</div>
    </div>
    <div class="line-items">${settleBreakdown(kind, st)}</div>
  </section>

  <section class="card">
    <div class="card-head"><h2>${kind === 'site' ? '工地台账' : kind === 'free' ? '金额统计' : '出勤统计'}</h2><span class="hint">${cyc.label}</span></div>
    ${detailCards(kind, st)}
  </section>`;
}

function annualStats(kind, y) {
  return `
  <section class="card">
    <div class="card-head"><h2>${y} 年度</h2><span class="hint">按 ${WORKER_META[kind].name} 统计</span></div>
    ${yearCard(kind)}
  </section>`;
}

function payslipAction() {
  return `
  <div class="grid2" style="margin-top:14px;grid-template-columns:1fr">
    <button class="btn btn-soft" type="button" data-action="payslip">${ICON.print}<span>工资条</span></button>
  </div>
`;
}
