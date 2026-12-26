// A branch changes only the rate of future progress on this stretch. There is
// no payout on selection and no mutable RNG shared with gear or encounters.
const MAIN = Object.freeze({ auto: 1, click: 1, income: 1 });
const STYLES = [
  ['auto', '自动推进 +16%', { auto: 1.16 }],
  ['click', '点击推力 +24%', { click: 1.24 }],
  ['income', '毅力产出 +18%', { income: 1.18 }],
  ['balance', '自动与点击推力 +9%', { auto: 1.09, click: 1.09 }],
].map(([kind, effect, bonus]) => ({ kind, effect, bonus: Object.freeze({ ...MAIN, ...bonus }) }));

// In order: drifting with the slope, an active shortcut, a gathering detour,
// and a steady route. Keep each of the real and imagined landscapes distinct.
const PATHS = {
  hill: [
    ['风吹草坡', '顺着低头的草尖走，风从背后来。'],
    ['碎岩捷径', '岩块只隔一步，双手发力就能越过。'],
    ['金穗小径', '拨开麦穗，拾起一路散落的谷粒。'],
    ['牧人旧道', '前人踩实的泥土，刚好容下一人一石。'],
  ],
  taishan: [
    ['松风道', '循着松涛的起落，一步接一步。'],
    ['十八盘', '两侧山壁越收越窄，石阶直上云端。'],
    ['碑林小径', '拂去青苔，读一行前人刻下的字。'],
    ['石坊古道', '穿过石坊，晨雾里显出平整的石阶。'],
  ],
  huangshan: [
    ['云海栈道', '云浪从脚下涌来，轻轻托住巨石。'],
    ['一线天', '把巨石推过窄缝，便能看见整片天。'],
    ['松针径', '沿途捡起松果，留给高处的小松鼠。'],
    ['莲瓣石阶', '踏上宽阔的岩面，山峰像莲花展开。'],
  ],
  huashan: [
    ['回风岭', '山风在石壁间转身，推你一程。'],
    ['绝壁石窝', '浅浅的石窝是双脚的支点。'],
    ['铜锁坡', '路边铜锁相碰，留下陌生人的心愿。'],
    ['苍龙背', '沿着狭长山脊，慢慢找准重心。'],
  ],
  emei: [
    ['竹影径', '随风摇动的竹影替你数着步子。'],
    ['飞瀑石梯', '迎着水雾，趁石头湿润时推一把。'],
    ['茶园弯道', '山腰飘来新茶的香气。'],
    ['钟声古道', '等钟声落下再走下一步。'],
  ],
  fuji: [
    ['朝霞坡', '追着第一束光，走上发亮的山坡。'],
    ['赤砂直道', '抓紧松动的红砂，向上猛推。'],
    ['山屋小径', '给炉边添一块炭，再把余温带走。'],
    ['鸟居旧路', '从一道门走向下一道门。'],
  ],
  alpine: [
    ['冰河长廊', '沿着冰面上淡蓝的纹路滑行。'],
    ['岩针近道', '把肩膀抵稳，穿过两座石塔之间。'],
    ['牧铃小路', '循着铃声，在溪边盛满水壶。'],
    ['向阳雪脊', '暖阳把脚下的新雪晒得刚好柔软。'],
  ],
  puncak: [
    ['雨林风道', '树冠让出一条路，湿润的风穿林而过。'],
    ['石灰岩壁', '手心贴紧粗糙的岩面，一鼓作气。'],
    ['蕨叶小径', '宽大的叶片上留着昨夜的雨水。'],
    ['雾谷长坡', '脚下的碎石渐渐换成平坦的石板。'],
  ],
  snow: [
    ['极昼雪原', '长日无尽，雪面一路亮到天边。'],
    ['蓝冰裂口', '顺着浅蓝的缺口，把石头推上冰台。'],
    ['冰晶坡', '接住袖口闪光的六角冰晶。'],
    ['冰脊雪道', '沿着积雪上的足印前行。'],
  ],
  savanna: [
    ['草浪坡', '暖风从草海深处一路吹上来。'],
    ['熔岩台阶', '每推过一块黑岩，雪顶就近一点。'],
    ['树影小径', '在大树投下的凉意中补足气力。'],
    ['斑马旧道', '兽群踩出的曲线绕过了最陡的坡。'],
  ],
  denali: [
    ['长风雪谷', '北风翻过山口，赶上你的脚步。'],
    ['冰崖短坡', '用力将巨石推上高出一截的冰台。'],
    ['极光小径', '弯腰时，水洼里正映着极光。'],
    ['白桦岭', '白色树干在雾里排成安静的路标。'],
  ],
  aconcagua: [
    ['西风垭口', '干燥的风把浮尘吹向山巅。'],
    ['红岩斜墙', '每一次发力，都扬起一小片红尘。'],
    ['彩石河床', '从干涸的河床捡起圆润的石子。'],
    ['驮队古道', '顺着蹄印，绕开容易松动的砾石。'],
  ],
  everest: [
    ['云上风廊', '迎面而来的云在脚下转成顺风。'],
    ['石阶直上', '每推一步，停下来换一口气。'],
    ['经幡小路', '五色布片间，留着前行者的祝愿。'],
    ['日照金脊', '朝阳沿着雪脊铺开温暖的金线。'],
  ],
  mars: [
    ['尘旋带', '一柱红尘打着旋，绕到石头后方。'],
    ['火口内壁', '借力越过层层叠起的火山岩。'],
    ['陨石浅坑', '赤色沙粒中露出一小块星铁。'],
    ['熔岩长堤', '早已冷却的岩流指向高处。'],
  ],
  asteroid: [
    ['微重力坡', '巨石轻得像要飘离地面。'],
    ['撞击峰脊', '双手一推，巨石便跃过断层。'],
    ['星砂浅滩', '暗色岩粉中藏着一点银光。'],
    ['环坑缓坡', '贴着陨坑的边缘，稳稳绕过一圈。'],
  ],
  city: [
    ['夜班扶梯', '空无一人的扶梯仍在向上转动。'],
    ['天台短梯', '踩稳最后一级，把石头推过楼沿。'],
    ['灯市小巷', '摊主递来一杯热茶，没收钱。'],
    ['空中连廊', '穿过一扇扇亮窗，脚步渐渐平稳。'],
  ],
  babel: [
    ['风琴长梯', '每踩下一阶，风就奏出一个音。'],
    ['悬砖直道', '趁砖块还悬在空中，一把推过。'],
    ['失语长廊', '捡起半句没人听懂的问候。'],
    ['回声螺旋', '塔里的脚步声一圈圈陪你上行。'],
  ],
  library: [
    ['翻页风道', '纸页翻动，送出一阵带墨香的风。'],
    ['书脊窄桥', '一把推过书缝，踏上下一部故事。'],
    ['藏书票径', '一张小小的藏书票从夹页间飘落。'],
    ['折角阶梯', '每个折起的书角都是一级台阶。'],
  ],
  'endless-library': [
    ['滑梯书架', '带轮子的木梯沿着书海滑行。'],
    ['索引捷径', '循着编号，直接推到下一层书架。'],
    ['旧信夹层', '一封没有寄出的信还带着花香。'],
    ['阅览回廊', '缓步经过熟睡的读者，别惊动他们。'],
  ],
  'memory-archive': [
    ['旧日长风', '小时候追过的风，如今追上了你。'],
    ['昨日缺口', '推开那扇曾经推不动的门。'],
    ['拾光小径', '收好一片褪色的午后阳光。'],
    ['归家旧巷', '不用看路，双脚也记得怎么走。'],
  ],
  cosmos: [
    ['星环外沿', '借行星的引力，滑过一道弧线。'],
    ['彗尾捷径', '赶在彗星转身前，向光里推一把。'],
    ['星尘浅湾', '掌心沾满了遥远星辰留下的尘埃。'],
    ['银河渡口', '沿着明暗相间的星河慢慢渡过。'],
  ],
  'universe-spine': [
    ['星云涌流', '远方的光把你推向宇宙的下一页。'],
    ['光隙短桥', '用力把巨石送过正在合拢的光隙。'],
    ['余晖小径', '一颗早已熄灭的星仍把光送到这里。'],
    ['天穹经线', '沿着星图的刻度，一步一步丈量夜空。'],
  ],
};

const FIRST = [1 / 3, 0.7], LATER = [0, 0.4, 0.7];
const END = 0.98, HISTORY_LIMIT = 24, MAX_RUN = 1_000_000;
const validRun = value => Number.isInteger(value) && value >= 0 && value <= MAX_RUN;
const seedFrom = value => Number.isSafeInteger(value) && value >= 0 ? value >>> 0 : 0x9e3779b9;
const knownTheme = theme => typeof theme === 'string' && Object.hasOwn(PATHS, theme);
const plan = cycle => cycle === 0 ? FIRST : LATER;

export function createRoutes(seed) {
  return { seed: seedFrom(seed), history: [] };
}

// Stable, independent draw. A different kind sits out each successive fork,
// guaranteeing three unique play styles and a fresh choice on the next stretch.
function draw(seed, cycle, rebirths, theme, index) {
  const run = [cycle, rebirths, theme].join(':');
  let hash = seed ^ 0x811c9dc5;
  for (let i = 0; i < run.length; i++) hash = Math.imul(hash ^ run.charCodeAt(i), 0x01000193);
  hash ^= hash >>> 16;
  const omitted = ((hash & 3) + index) % 4;
  const choices = [0, 1, 2, 3].filter(value => value !== omitted);
  const rotation = ((hash >>> (2 + index * 4)) & 15) % 3;
  if (hash & (1 << (16 + index))) choices.reverse();
  return choices.slice(rotation).concat(choices.slice(0, rotation));
}

const routeKey = (cycle, rebirths, theme, index) => [cycle, rebirths, theme, index].join(':');
function option(theme, key, slot) {
  const { kind, bonus, effect } = STYLES[slot];
  const [name, description] = PATHS[theme][slot];
  return { id: key + ':' + kind, kind, name, description, effect, ...bonus };
}

// Only identities survive import. Never accept a supplied title, text or rate.
export function restoreRoutes(raw, fallbackSeed) {
  const validSeed = Number.isInteger(raw?.seed) && raw.seed >= 0 && raw.seed <= 0xffffffff;
  const routes = createRoutes(validSeed ? raw.seed : fallbackSeed);
  if (!validSeed || !Array.isArray(raw.history)) return routes;
  const seen = new Set();
  for (const entry of raw.history.slice(0, HISTORY_LIMIT)) {
    const { cycle, rebirths, theme, index, kind } = entry ?? {};
    if (!validRun(cycle) || !validRun(rebirths) || !knownTheme(theme) ||
        !Number.isInteger(index) || index < 0 || index >= plan(cycle).length) continue;
    const key = routeKey(cycle, rebirths, theme, index);
    if (seen.has(key) || !draw(routes.seed, cycle, rebirths, theme, index).some(i => STYLES[i].kind === kind)) continue;
    routes.history.push({ cycle, rebirths, theme, index, kind });
    seen.add(key);
  }
  return routes;
}

export function routePosition(state, mountain) {
  const { cycle, rebirths = cycle } = state;
  const theme = knownTheme(mountain.theme) ? mountain.theme : 'hill';
  const starts = plan(cycle);
  const ratio = mountain.height > 0 ? Math.max(0, state.height / mountain.height) : 0;
  // Same epsilon as the engine's tick boundaries, including offline settlement.
  let index = -1;
  while (index + 1 < starts.length && ratio + 1e-10 >= starts[index + 1]) index++;
  const finished = !!state.awaitingAscension || ratio >= END;
  const key = routeKey(cycle, rebirths, theme, index);
  return { cycle, rebirths, theme, index, key, finished, unlocked: index >= 0,
    count: starts.length, startRatio: starts[index] ?? 0, nextRatio: starts[index + 1] ?? END };
}

const sameSegment = (a, b) => a.cycle === b.cycle && a.rebirths === b.rebirths &&
  a.theme === b.theme && a.index === b.index;

// The hot path needs no text, history copies, or allocation of all three offers.
export function getRouteBonuses(state, mountain) {
  if (!state.routes?.history?.length || state.awaitingAscension) return MAIN;
  const pos = routePosition(state, mountain);
  if (!pos.unlocked || pos.finished) return MAIN;
  const record = state.routes.history.find(entry => sameSegment(entry, pos));
  if (!record) return MAIN;
  return STYLES.find(style => style.kind === record.kind)?.bonus ?? MAIN;
}

export function getRouteState(state, mountain) {
  const pos = routePosition(state, mountain);
  const routes = state.routes ?? createRoutes();
  const options = pos.unlocked ? draw(routes.seed, pos.cycle, pos.rebirths, pos.theme, pos.index)
    .map(slot => option(pos.theme, pos.key, slot)) : [];
  const current = routes.history.find(entry => sameSegment(entry, pos));
  const selected = options.find(choice => choice.kind === current?.kind) ?? null;
  const history = routes.history.map(entry => {
    const { cycle, rebirths, theme, index, kind } = entry;
    const key = routeKey(cycle, rebirths, theme, index);
    const { id, name } = option(theme, key, STYLES.findIndex(style => style.kind === kind));
    return { key, cycle, rebirths, index, theme, id, name, kind };
  });
  return { ...pos, options, selected, history };
}

/** A free change replaces this segment's entry. Pass null to return to the main path. */
export function chooseRoute(state, mountain, id) {
  const pos = getRouteState(state, mountain);
  if (!pos.unlocked || pos.finished) return false;
  const choice = pos.options.find(item => item.id === id);
  if (!choice && id !== null) return false;
  if ((pos.selected?.id ?? null) === id) return true;
  const routes = state.routes ??= createRoutes();
  routes.history = routes.history.filter(entry => !sameSegment(entry, pos));
  if (choice) {
    const { cycle, rebirths, theme, index } = pos;
    routes.history.unshift({ cycle, rebirths, theme, index, kind: choice.kind });
    routes.history.length = Math.min(routes.history.length, HISTORY_LIMIT);
  }
  return true;
}


// Keep the guide and the two controls in sync, including on restored saves.
export function travelFeatures(state, mountain) {
  return { routes:routePosition(state, mountain).unlocked,
    letters:state.cycle > 0 || state.height >= mountain.height * .5 };
}
