/**
 * 工时记 · 词库构建脚本（本地跑，产物是 build-src/08a-lex.js）
 *
 * 来源：
 *   1) 现有 26,055 词（jieba 词频表截取留下的底子）
 *   2) 自建工地/考勤/口语词表（本文件内 DOMAIN 常量，自有版权）
 *   3) jieba dict.txt 高频词（MIT）——补常用虚词，默认取 3000 条新增
 *   4) 国家统计局行政区划名称（src/data/pca-code.json，官方文件不受著作权保护）
 *
 * 拼音来源：phrase-pinyin-data 的 pinyin.txt（只当"读音查询表"用，不取释义），
 *          查不到时用 pinyin 包（hotoo/pinyin，MIT）兜底。
 *
 * 用法：node tools/build-lex.cjs [jieba新增词数]
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC_LEX = path.join(ROOT, 'build-src/08a-lex.js');
const BASE_LEX = path.join(ROOT, 'tools/data/lex-base.js');
const JIEBA = path.join(ROOT, 'tools/data/jieba-dict.txt');
const PINYIN_TXT = path.join(ROOT, 'tools/data/pinyin.txt');
const PCA = path.join(ROOT, 'tools/data/pca-code.json');

const { pinyin } = require('pinyin');
const CHENGYU = require('./chengyu.js');   // 自建四字成语表（只取词形）

/* ---------------- 1. 拼音工具 ---------------- */
const TONE = /[\u0300-\u036f]/g;
function norm(s) {
  return String(s || '')
    .replace(/[üǖǘǚǜ]/g, 'v')     // ü 先换成 v，再去声调
    .normalize('NFD').replace(TONE, '')
    .toLowerCase().replace(/[^a-z]/g, '');
}
/* pinyin.txt 查表：word -> pinyin（粘连） */
const PY_TABLE = new Map();
/* 全部合法音节：直接取键盘自己的音节表（08b-pinyin.js 的 PY_DATA 键），
   保证切分出来的音节和键盘认得的一致 */
const SYL = new Set();
try {
  const py8 = fs.readFileSync(path.join(ROOT, 'build-src/08b-pinyin.js'), 'utf8');
  for (const m of py8.matchAll(/^\s*"([a-z]+)":/gm)) SYL.add(m[1]);
} catch (e) { /* 没找到就退化为按字符取首字母 */ }
if (fs.existsSync(PINYIN_TXT)) {
  for (const ln of fs.readFileSync(PINYIN_TXT, 'utf8').split('\n')) {
    const i = ln.indexOf(':');
    if (i < 1) continue;
    const w = ln.slice(0, i).trim();
    const p = norm(ln.slice(i + 1));
    if (w && p && !PY_TABLE.has(w)) PY_TABLE.set(w, p);
  }
}
/* 多音字读音订正（地名/常用词里 pinyin 包容易读错的，逐个钉死） */
const OVERRIDES = {
  厦门: 'xiamen', 六安: 'luan', 蚌埠: 'bengbu', 番禺: 'panyu', 单县: 'shanxian',
  乐清: 'yueqing', 铅山: 'yanshan', 犍为: 'qianwei', 蔚县: 'yuxian', 牟平: 'muping',
  朝阳: 'chaoyang', 重庆: 'chongqing', 长沙: 'changsha', 长春: 'changchun',
  长治: 'changzhi', 长兴: 'changxing', 长乐: 'changle', 台州: 'taizhou',
  丽水: 'lishui', 华容: 'huarong', 华阴: 'huayin', 黄陂: 'huangpi', 珲春: 'hunchun',
  即墨: 'jimo', 监利: 'jianli', 将乐: 'jiangle', 井陉: 'jingxing', 莒南: 'junan',
  鄄城: 'juancheng', 溧阳: 'liyang', 醴陵: 'liling', 濉溪: 'suixi', 临朐: 'linqu',
  庐江: 'lujiang', 泸溪: 'luxi', 娄底: 'loudi', 汨罗: 'miluo', 米脂: 'mizhi',
  渑池: 'mianchi', 蒙城: 'mengcheng', 冕宁: 'mianning', 民勤: 'minqin', 穆棱: 'muling',
  宁蒗: 'ninglang', 彭泽: 'pengze', 蓬莱: 'penglai', 濮阳: 'puyang', 沁县: 'qinxian',
  青田: 'qingtian', 邛崃: 'qionglai', 衢州: 'quzhou', 鄯善: 'shanshan', 上饶: 'shangrao',
  韶山: 'shaoshan', 射阳: 'sheyang', 深泽: 'shenze', 石阡: 'shiqian', 什邡: 'shifang',
  舒城: 'shucheng', 双流: 'shuangliu', 睢宁: 'suining', 遂宁: 'suining', 天台: 'tiantai',
  五台: 'wutai', 武陟: 'wuzhi', 婺源: 'wuyuan', 歙县: 'shexian', 习水: 'xishui',
  隰县: 'xixian', 夏邑: 'xiayi', 盱眙: 'xuyi', 鄢陵: 'yanling', 兖州: 'yanzhou',
  郾城: 'yancheng', 黟县: 'yixian', 应县: 'yingxian', 永济: 'yongji', 攸县: 'youxian',
  盂县: 'yuxian', 郧县: 'yunxian', 郓城: 'yuncheng', 泽州: 'zezhou', 沾化: 'zhanhua',
  湛江: 'zhanjiang', 樟树: 'zhangshu', 诏安: 'zhaoan', 柘城: 'zhecheng', 政和: 'zhenghe',
  芝罘: 'zhifu', 枝江: 'zhijiang', 中牟: 'zhongmu', 周至: 'zhouzhi', 涿州: 'zhuozhou',
  淄博: 'zibo', 蚌山: 'bengshan', 砀山: 'dangshan', 埇桥: 'yongqiao',
  涡阳: 'guoyang', 枞阳: 'zongyang', 歙: 'she', 六合: 'luhe', 大埔: 'dabu',
  东莞: 'dongguan', 佛山: 'foshan', 汕头: 'shantou', 汕尾: 'shanwei', 韶关: 'shaoguan',
  顺德: 'shunde', 南海: 'nanhai', 番禺: 'panyu', 宝安: 'baoan', 龙华: 'longhua',
  虎门: 'humen', 长安: 'changan', 厚街: 'houjie', 塘厦: 'tangxia', 常平: 'changping',
  马虎了事: 'mamahuliaoshi', 不由自主: 'buziyouzhu'
};
function pyOf(w) {
  if (OVERRIDES[w]) return OVERRIDES[w];
  const t = PY_TABLE.get(w);
  if (t) return t;
  try {
    const j = pinyin(w, { style: 'normal', toneType: 'none', type: 'array' })
      .map(a => norm((a && a[0]) || '')).join('');
    return /^[a-z]{2,16}$/.test(j) ? j : '';
  } catch (e) { return ''; }
}

/* ---------------- 2. 读现有词库 ---------------- */
const src = fs.readFileSync(BASE_LEX, 'utf8');   // 永远从原始 26k 底本重算，重复跑结果一致
function grab(n) {
  const i = src.indexOf('const ' + n + ' = "');
  const a = i + ('const ' + n + ' = "').length;
  const b = src.indexOf('";', a);
  return src.slice(a, b);
}
const lex = new Map();       // py -> [word]
const lexKeys = [];
for (const e of grab('LEX_RAW').split(';')) {
  const c = e.indexOf(':');
  if (c < 1) continue;
  const py = e.slice(0, c);
  lex.set(py, e.slice(c + 1).split(',').filter(Boolean));
  lexKeys.push(py);
}
const ini = new Map();       // initials -> [word]
for (const e of grab('INIT_RAW').split(';')) {
  const c = e.indexOf(':');
  if (c < 1) continue;
  ini.set(e.slice(0, c), e.slice(c + 1).split(',').filter(Boolean));
}
const allWords = new Set();
for (const ws of lex.values()) ws.forEach(w => allWords.add(w));
for (const ws of ini.values()) ws.forEach(w => allWords.add(w));

/* ---------------- 3. 自建词表（自有版权） ---------------- */
const DOMAIN = `
工地 施工现场 施工 干活 收工 开工 停工 复工 赶工 返工 加班 加点 通宵 夜班 白班 早班 中班 晚班 轮班 倒班 交接班
安全帽 安全带 防护网 防护栏 安全员 监理 施工员 质检员 材料员 班长 组长 队长 工头 包工头 小包工 老板 老板娘 师傅 学徒 小工 杂工 普工 技工 老师傅
木工 电工 焊工 电焊工 钢筋工 架子工 瓦工 泥工 抹灰工 油漆工 水电工 塔吊工 混凝土工 砌筑工 防水工 安装工 管道工 通风工 保温工 起重工 信号工 测量员
钢筋 水泥 沙子 石子 碎石 混凝土 砂浆 灰浆 抹灰 模板 木方 钢管 扣件 脚手架 跳板 安全网 塔吊 升降机 挖机 挖掘机 铲车 搅拌机 振捣器 切割机 电钻 扳手 锤子
砖头 红砖 加气块 空心砖 瓷砖 地砖 墙砖 地板砖 石材 大理石 花岗岩 腻子 乳胶漆 涂料 防水 卷材 石膏板 龙骨 铝扣板 吊顶 隔断 门窗 玻璃 铝合金 不锈钢
图纸 放线 标高 尺寸 交底 验收 竣工 工期 进度 材料 损耗 搬运 清运 垃圾 现场 仓库 料场 宿舍 食堂 门卫 打卡 考勤 迟到 早退 旷工 请假 事假 病假 调休 补班 全勤 满勤
工资 工钱 薪水 底薪 时薪 日薪 月薪 年薪 计件 包工 点工 日结 月结 周结 结账 结算 借支 预支 垫付 报销 压工资 拖欠 欠薪 补发 发工资 涨工资 降工资
加班费 加班工资 平时加班 周末加班 节假日加班 夜班补贴 高温补贴 餐补 饭补 车补 话补 住宿补贴 交通补贴 社保 公积金 五险一金 个税 扣款 罚款 押金 保证金 违约金
农民工 打工 打工仔 打工妹 外来工 流动人口 暂住证 居住证 身份证 银行卡 手机号 微信号 支付宝 现金 转账 微信转账 支付宝转账 收条 欠条 合同 劳务合同
老板说 明天见 下班了 上班了 回来了 到家了 没时间 等通知 钱没给 工资没发 在路上了 有事请假 家里有事 感冒了 发烧了 去医院 孩子开学 回老家 过年回家 有事回家
干完了 收工了 中午吃饭 下午再来 明天继续 等我一下 搞快点 慢点 注意安全 小心点 别着急 辛苦了 谢谢老板 麻烦了 不好意思 没关系 知道了 明白了 没问题
哪儿 哪儿呢 干啥 干啥呢 怎么了 怎么回事 多少 多少钱 什么时候 能不能 会不会 要不要 有没有 行不行 好不好 对不对 是不是 差不多 差不多就行 用不着 用不上
`;

/* ---------------- 3b. 日常口语词（简拼排序加权用） ---------------- */
const DAILY = `
今天 明天 昨天 前天 后天 早上 中午 晚上 上午 下午 凌晨 半夜 周末 星期 现在 刚才 马上 以前 以后 之后 之前
老板 工人 师傅 老婆 老公 孩子 父母 家里 朋友 同事 客户 领导 经理 工头 班长 队长 房东 邻居
上班 下班 加班 干活 吃饭 睡觉 起床 回家 出门 开会 休息 请假 迟到 早退 打卡 收工 开工 上班 下班
工资 工钱 底薪 补贴 押金 借支 结算 转账 现金 微信 手机 电话 医院 家里 工地 现场
高兴 生气 难受 舒服 麻烦 着急 放心 担心 累死 辛苦 谢谢 抱歉 没事 好的 收到 明白 知道
东西 事情 时间 问题 地方 时候 电话 手机 医院 学校 孩子 老婆 老公 父母 工人
可以 应该 需要 觉得 因为 所以 但是 如果 还是 就是 不是 自己 一起
一定 真的 其实 然后 已经 没有 什么 怎么 这样 那样 多少 哪里 这边 那边 别的 其他 上班 下班
多少 干活 下班 上班 吃饭 睡觉 回家 休息 请假 加班 工资 老板 工地 今天 明天 昨天
`.trim().split(/\s+/).filter(Boolean);

/* ---------------- 4. 地名（官方行政区划名称） ---------------- */
const PLACE_SUFFIX = /(特别行政区|自治区|自治州|自治县|自治旗|地区|林区|新区|矿区|市辖区|省直辖县级行政区划|自治区直辖县级行政区划|市|省|区|县|旗|盟)$/;
function placeStem(name) {
  let s = name;
  for (let i = 0; i < 3; i++) {
    const t = s.replace(PLACE_SUFFIX, '');
    if (t && t !== s && t.length >= 2) { s = t; } else break;
  }
  return s;
}
const SKIP_PLACE = new Set(['市辖区', '县', '省直辖县级行政区划', '自治区直辖县级行政区划', '自治区', '特别行政区']);
const places = [];
/* 打工集中省份的区县也收进来；其他省只收省 + 地级市，
   避免大量冷门县名 + 多音字读错拖大体积 */
const DISTRICT_PROVINCES = new Set(['广东省', '浙江省', '江苏省', '福建省', '上海市', '北京市', '天津市', '山东省', '河南省', '四川省', '湖北省', '湖南省', '安徽省', '江西省', '广西壮族自治区']);
if (fs.existsSync(PCA)) {
  const data = JSON.parse(fs.readFileSync(PCA, 'utf8'));
  const seenPlace = new Set();
  const push = name => {
    if (!name || SKIP_PLACE.has(name)) return;
    const stem = placeStem(name);
    if (stem.length < 2 || stem.length > 6) return;
    if (!/^[\u4e00-\u9fa5]+$/.test(stem)) return;
    if (seenPlace.has(stem)) return;
    seenPlace.add(stem);
    places.push([stem]);
  };
  for (const p of data) {
    push(p.name);
    for (const c of (p.children || [])) {
      push(c.name);
      if (DISTRICT_PROVINCES.has(p.name)) {
        for (const d of (c.children || [])) push(d.name);
      }
    }
  }
}

/* ---------------- 5. jieba 高频词 ---------------- */
const LIMIT = Number(process.argv[2] || 3000);
const jieba = [];
if (fs.existsSync(JIEBA)) {
  for (const ln of fs.readFileSync(JIEBA, 'utf8').split('\n')) {
    const p = ln.trim().split(' ');
    if (p.length < 2) continue;
    const w = p[0], f = Number(p[1]);
    if (!/^[\u4e00-\u9fa5]{2,4}$/.test(w) || !isFinite(f) || f <= 0) continue;
    jieba.push([w, f]);
  }
  jieba.sort((a, b) => b[1] - a[1]);
}

/* ---------------- 6. 合并 ---------------- */
const added = { domain: 0, chengyu: 0, place: 0, jieba: 0 };
const MAX_PER_KEY = 18;
function addWord(w, bucket, py) {
  if (allWords.has(w)) return false;
  const p = py || pyOf(w);
  if (!p || p.length < 2 || p.length > 16) return false;
  if (!lex.has(p)) lex.set(p, []);
  const arr = lex.get(p);
  if (arr.length >= MAX_PER_KEY) return false;
  arr.push(w);
  allWords.add(w);
  added[bucket]++;
  return true;
}

// a) 自建词表
for (const w of DOMAIN.split(/\s+/).filter(Boolean)) addWord(w, 'domain');
// a2) 自建成语表
for (const w of CHENGYU) addWord(w, 'chengyu');
// b) jieba 高频词
let jn = 0;
for (const [w] of jieba) {
  if (jn >= LIMIT) break;
  if (addWord(w, 'jieba')) jn++;
}
// c) 地名放最后：权重最低，只在没有更常用候选时出现
for (const [w] of places) addWord(w, 'place');

/* ---------------- 7. 简拼 ---------------- */
/* 把 yanguizhengzhuan 这种连写读音切成正好 n 个音节（回溯，必须完全覆盖）
   贪心不行：「言」会被误切成 yang、「河南」会被切成 hen|an；
   这里用逐字读音当提示，取"对得上最多"的那种切法 */
function splitSyllables(py, n, hints) {
  const memo = new Map();
  function go(i, left) {
    if (left === 0) return i === py.length ? { segs: [], score: 0 } : null;
    const key = i + ',' + left;
    if (memo.has(key)) return memo.get(key);
    let best = null;
    for (let len = Math.min(6, py.length - i); len >= 1; len--) {
      const s2 = py.substr(i, len);
      if (!SYL.has(s2)) continue;
      const rest = go(i + len, left - 1);
      if (!rest) continue;
      const hit = hints && hints[n - left] === s2 ? 1 : 0;
      const score = rest.score + hit;
      if (!best || score > best.score) best = { segs: [s2, ...rest.segs], score };
    }
    memo.set(key, best);
    return best;
  }
  const r = go(0, n);
  return r ? r.segs : null;
}
/* 首字母：优先用整词读音切分（多音字跟着词读），切不开再退回逐字 */
function initialsOf(w) {
  const whole = pyOf(w);
  if (whole) {
    // 逐字读音（连带词语境），当作切分提示
    let hints = null;
    try {
      hints = pinyin(w, { style: 'normal', toneType: 'none', type: 'array' })
        .map(a => norm((a && a[0]) || ''));
    } catch (e) { hints = null; }
    if (hints && hints.join('') === whole) return hints.map(x => x.charAt(0)).join('');
    const seg = splitSyllables(whole, [...w].length, hints);
    if (seg) return seg.map(x => x.charAt(0)).join('');
  }
  const arrp = [];
  for (const ch of w) {
    let s2 = PY_TABLE.get(ch) || '';
    if (!s2) {
      try { s2 = norm(pinyin(ch, { style: 'normal', toneType: 'none', type: 'array' })[0][0]); } catch (e) { s2 = ''; }
    }
    if (!s2) return '';
    arrp.push(s2.charAt(0));
  }
  return arrp.join('');
}
/* 简拼全部按词频重排：老词库自带的顺序里塞了不少冷门词，
   直接往后追加会被长度上限截掉（比如 wm 挤不出「我们」）。
   计分：jieba 词频 > 自建词(60000) > 老词库兜底(2000) > 地名(500) */
const freqOf = new Map();
for (const [w, f] of jieba) freqOf.set(w, f);
const domainSet = new Set(DOMAIN.split(/\s+/).filter(Boolean));
const dailySet = new Set(DAILY);
const placeSet = new Set(places.map(x => x[0]));
const scoreOf = w => {
  // 同档内用词频做微调（log 后乘 0.001，不会跨档）
  const f = freqOf.get(w) || 0;
  const tie = Math.log(f + 1) * 0.001;
  const base = dailySet.has(w) ? 90000
    : domainSet.has(w) ? 60000
      : chengyuSet.has(w) ? 40000
        : freqOf.has(w) ? 2000
          : (placeSet.has(w) ? 500 : 2000);
  return base + tie;
};
const initialCap = 12;
const ranked = [];
const chengyuSet = new Set(CHENGYU);
for (const [, ws] of lex) for (const w of ws) {
  if (w.length < 2 || w.length > 3) {
    if (!(w.length === 4 && chengyuSet.has(w))) continue;   // 四字只放行成语
  }
  ranked.push([w, scoreOf(w)]);
}
ranked.sort((a, b) => b[1] - a[1]);
ini.clear();
let iniAdded = 0;
for (const [w] of ranked) {
  const k = initialsOf(w);
  if (k.length < 2) continue;
  if (!ini.has(k)) ini.set(k, []);
  const arr = ini.get(k);
  if (arr.length >= initialCap || arr.includes(w)) continue;
  arr.push(w); iniAdded++;
}
const byOrder = [];
for (const [py, ws] of lex) { if (ws.length) byOrder.push([py, ws]); }

/* ---------------- 8. 输出 ---------------- */
const LEX_STR = byOrder.map(([py, ws]) => py + ':' + ws.join(',')).join(';');
const INI_STR = [...ini].map(([k, ws]) => k + ':' + ws.join(',')).join(';');

const header = `/* =====================================================================
   拼音词库（构建产物，勿手改；改词表请跑 tools/build-lex.cjs）
   词条来源：
     · 原有词频底本（jieba 词频表截取） ${lexKeys.length} 个拼音键
     · 自建工地/考勤/口语词表 +${added.domain}
     · 自建四字成语表（tools/chengyu.js，只取词形）+${added.chengyu}
     · jieba dict.txt 高频词（MIT）+${added.jieba}
     · 国家统计局行政区划名称（官方文件，不受著作权保护）+${added.place}
   拼音：只取"词形 + 读音"，不含任何词典释义；读音查 phrase-pinyin-data，
        查不到的用 pinyin(hotoo/pinyin, MIT) 兜底。
   规模：${byOrder.length} 个拼音键 / ${allWords.size} 个词；
        简拼 ${ini.size} 个键 / 新增 ${iniAdded}
   ===================================================================== */
`;
const body = 'const LEX_RAW = "' + LEX_STR + '";\nconst INIT_RAW = "' + INI_STR + '";\n';
fs.writeFileSync(SRC_LEX, header + body);
console.log('已写入', SRC_LEX);
console.log('新增：自建', added.domain, '成语', added.chengyu, 'jieba', added.jieba, '地名', added.place, '简拼', iniAdded);
console.log('总计：键', byOrder.length, '词', allWords.size, '简拼键', ini.size);
console.log('LEX 字节', Buffer.byteLength(LEX_STR), 'INIT 字节', Buffer.byteLength(INI_STR), '文件字节', Buffer.byteLength(header + body));
