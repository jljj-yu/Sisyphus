/** Pure, deterministic game model. All artwork and UI live outside this module. */
import { createGearState, restoreGearState, getGearBonuses, processGearDrops } from './gear.js';
import {createRoutes,restoreRoutes,getRouteBonuses} from './routes.js';
import {restoreCrags,advanceCrags,cragWins} from './crag-hunt.js';
import { GODS, createEncounterState, restoreEncounterState, processEncounters, isGodUnlocked, getGodBonuses } from './encounters.js';
export { GODS } from './encounters.js';
export const SAVE_VERSION = 4;
export const FEATURE_MILESTONES = Object.freeze({ auto: 20, training: 60 });
const FEATURE_NAMES = Object.freeze({ auto: '自动推进', training: '身体锤炼', gear: '装备行囊', gods: '神明奇遇', eternal: '永恒成长', journey: '群山之旅', terrain: '坡面详情', batch: '批量锤炼' });
export const OFFLINE_LIMIT = 8 * 60 * 60;
const NUMBER_LIMIT = 1e150;
const SUMMIT_RATIO = 0.98;

export const CHAPTERS = Object.freeze([
  { id: 'prologue', name: '序章 · 凡人的起点' },
  { id: 'china', name: '中国山岳 · 松风与石阶' },
  { id: 'world', name: '世界群峰 · 越过七洲' },
  { id: 'solar', name: '太阳系 · 红尘与星屑' },
  { id: 'imagination', name: '想象之山 · 万物皆可攀' },
].map(Object.freeze));

// effort is fixed level design: the amount of climbing work, independent of the
// real mountain's measurement unit. It never depends on the player's purchases.
const EFFORT_SCALE = { taishan:2.5, huangshan:3, huashan:3, emei:3.5, fuji:4, 'mont-blanc':7.5, 'puncak-jaya':5, vinson:5, kilimanjaro:9, denali:7, aconcagua:7.5, everest:8, 'olympus-mons':9, rheasilvia:10, 'neon-city':12, babel:14, 'paper-mountain':15, 'endless-library':18, 'memory-archive':20, 'galactic-stair':24, 'universe-spine':25, olympus:3.5 };
const DESIGN_SLOPES = { 'first-hill':18, taishan:29, huangshan:34, huashan:50, emei:32, fuji:28, 'mont-blanc':40, 'puncak-jaya':44, vinson:37, kilimanjaro:27, denali:45, aconcagua:36, everest:48, 'olympus-mons':24, rheasilvia:31, 'neon-city':42, babel:54, 'paper-mountain':33, 'endless-library':39, 'memory-archive':46, 'galactic-stair':36, 'universe-spine':55, olympus:38 };
// Every angle is authored for this game, never a claim about a mountain's average slope.
const mountain = (id, name, height, chapterId, theme, location, description, source, effort, extras = {}) => Object.freeze({
  id, name, height, chapterId, chapterName: CHAPTERS.find(chapter => chapter.id === chapterId).name,
  theme, location, description, fictional: false, approximate: false,
  basis: '参考海拔', unit: 'm', scaleLabel: '海拔', source, effort: id === 'first-hill' ? effort : effort * (EFFORT_SCALE[id] ?? 30), slope: DESIGN_SLOPES[id] ?? 36, ...extras,
});
const imagined = (id, name, height, theme, description, effort) => mountain(
  id, name, height, 'imagination', theme, '想象中的世界', description, null, effort,
  { fictional: true, basis: '游戏尺度，不对应现实米值', unit: '阶', scaleLabel: `${({ city: '楼宇阶梯', babel: '楼宇阶梯', library: '书页阶梯', 'endless-library': '书页阶梯', 'memory-archive': '记忆阶梯', cosmos: '星海阶梯', 'universe-spine': '星海阶梯' })[theme]} · 虚构尺度` },
);

export const MOUNTAINS = Object.freeze([
  mountain('first-hill', '无名之丘', 300, 'prologue', 'hill', '神话边境', '第一道坡，也是每一个新开始。', null, 300, { fictional: true, basis: '虚构高度', scaleLabel: '故事高度' }),
  mountain('taishan', '泰山', 1545, 'china', 'taishan', '中国 · 山东', '十八盘穿过松风与晨雾，石阶上的第一缕光还在等你。', 'https://whc.unesco.org/en/list/437/', 3500, { approximate: true }),
  mountain('huangshan', '黄山 · 莲花峰', 1864.8, 'china', 'huangshan', '中国 · 安徽', '奇松伸出岩隙，云海在花岗岩峰林之间缓缓涨落。', 'https://eco.gov.cn/news_info/40489.html', 5000, { approximate: true }),
  mountain('huashan', '华山 · 南峰', 2154.9, 'china', 'huashan', '中国 · 陕西', '一道窄窄的石脊，一条稳稳向前的路。', 'https://weinan.qinfeng.gov.cn/info/1095/36343.htm', 6500),
  mountain('emei', '峨眉山 · 万佛顶', 3099, 'china', 'emei', '中国 · 四川', '青绿山林托起云海，万佛顶藏在晨光的边缘。', 'https://www.emeishan.gov.cn/emss/dqzl/2c7ebb23701f4a39be93f77c0.html', 8500),
  mountain('fuji', '富士山', 3776, 'world', 'fuji', '亚洲 · 日本', '雪线之上，脚步声在火山岩间回响。', 'https://www.japan.travel/en/sports/hiking/courses/mt-fuji/', 11000),
  mountain('mont-blanc', '勃朗峰', 4807, 'world', 'alpine', '欧洲 · 阿尔卑斯山脉', '冰川切开岩壁，山间的小屋慢慢退成远处的一点光。', 'https://www.ign.fr/mag/altitude-et-pesanteur-du-mont-blanc-recit-dune-mission-au-sommet', 13500, { approximate: true }),
  mountain('puncak-jaya', '查亚峰', 4884, 'world', 'puncak', '大洋洲 · 新几内亚岛', '赤道上的石灰岩高峰，将热带雨林留在云下。', 'https://whc.unesco.org/en/list/955', 16000),
  mountain('vinson', '文森峰', 4892, 'world', 'snow', '南极洲 · 埃尔斯沃思山脉', '没有树木，也没有人声。只有极昼照亮无边的雪。', 'https://www.bas.ac.uk/wp-content/uploads/2026/05/Antarctic-factsheet_A4_Feb26-1.pdf', 19000),
  mountain('kilimanjaro', '乞力马扎罗山', 5895, 'world', 'savanna', '非洲 · 坦桑尼亚', '金色草原退向地平线，赤道的雪冠逐渐清晰。', 'https://whc.unesco.org/en/list/403/', 22500),
  mountain('denali', '迪纳利山', 6190, 'world', 'denali', '北美洲 · 阿拉斯加', '北方的冷风吹过巨大的山体，冰川在脚下铺开。', 'https://www.nps.gov/places/dena-mile-11.htm', 26000),
  mountain('aconcagua', '阿空加瓜山', 6961, 'world', 'aconcagua', '南美洲 · 安第斯山脉', '干燥的群峰层层展开，山路在赭色岩脊间延伸。', 'https://www.ign.gob.ar/node/56', 30000, { approximate: true }),
  mountain('everest', '珠穆朗玛峰', 8848.86, 'world', 'everest', '亚洲 · 喜马拉雅山脉', '空气愈发稀薄，意志却从未如此清晰。', 'https://www.fmprc.gov.cn/eng/gjhdq_665435/2675_665437/2752_663508/2754_663512/202406/t20240607_11411566.html', 34500, { basis: '雪面海拔' }),
  mountain('olympus-mons', '奥林帕斯山', 21900, 'solar', 'mars', '火星 · 塔尔西斯', '赤色尘埃散去，巨大的盾状火山横亘在异星天际。', 'https://www.esa.int/Science_Exploration/Space_Science/Mars_Express/Landslides_at_the_foot_of_Olympus_Mons', 39500, { approximate: true, basis: '参考地形高度，测高基准与地球不同', scaleLabel: '近似地形高度' }),
  mountain('rheasilvia', '雷亚希尔维亚中央峰', 22000, 'solar', 'asteroid', '灶神星 · 南极盆地', '古老撞击留下的峰，升起在无声的星海。', 'https://science.nasa.gov/photojournal/south-pole-vistas/', 45000, { approximate: true, basis: '相对盆底高度，取约值', scaleLabel: '相对盆底高度' }),
  imagined('neon-city', '霓虹塔群', 30000, 'city', '当整座城市向上生长，每扇亮着的窗都是一颗星。', 51000),
  imagined('babel', '未完之塔', 36000, 'babel', '人们把未说完的话垒成高楼，楼梯尽头仍有下一层。', 57500),
  imagined('paper-mountain', '万卷书山', 42000, 'library', '一本书是一块石头，一段故事是一条翻越山脊的路。', 64500),
  imagined('endless-library', '无尽藏书阁', 50000, 'endless-library', '书架像森林伸向天空，散开的书页成为新的阶梯。', 72000),
  imagined('memory-archive', '记忆的堆栈', 60000, 'memory-archive', '那些舍不得遗忘的时刻，渐渐垒成一座温柔的山。', 80000),
  imagined('galactic-stair', '银河阶梯', 75000, 'cosmos', '星系沿着坡面缓缓旋转，微光为每一步留下坐标。', 88500),
  imagined('universe-spine', '宇宙的书脊', 90000, 'universe-spine', '把所有尚未抵达的远方，翻成下一页。', 97500),
]);

const LEGACY_OLYMPUS = mountain('olympus', '奥林匹斯山', 2918, 'world', 'alpine', '地球 · 希腊', '旧旅程仍在继续。越过这道坡，再前往世界的群山。', 'https://www.visitgreece.gr/en/experiences/nature/volcanoes/mountaineering-on-olympus', 8500, { approximate: true });
const V1_STAGE_MAP = [0, 1, 4, 5, 12, 13, 14];
const V1_HEIGHTS = [300, 1545, 2918, 3776, 8848.86, 21900, 22000];

export const UPGRADES = Object.freeze([
  { id: 'legs', name: '腿部力量', description: '增强自动推力；前10级每级增加50%基础推力，此后单级增幅递减。', baseCost: 25, baseCap: 10, unlockStage: 0, prerequisite: null, unlockTarget: 0, maxLevel: 5000 },
  { id: 'arms', name: '手臂力量', description: '增强点击推力和点击毅力；前10级每级增加65%，此后单级增幅递减。', baseCost: 18, baseCap: 10, unlockStage: 0, prerequisite: 'legs', unlockTarget: 8, maxLevel: 5000 },
  { id: 'stone', name: '石头圆滑度', description: '同时提升推进效率和毅力产出，让磨去的棱角成为助力。', baseCost: 50, baseCap: 10, unlockStage: 1, prerequisite: 'arms', unlockTarget: 8, maxLevel: 5000 },
  { id: 'breath', name: '绵长呼吸', description: '提高自动推进和毅力产出，为漫长的山路留一口气。', baseCost: 85, baseCap: 20, unlockStage: 3, prerequisite: 'stone', unlockTarget: 8, maxLevel: 5000 },
  { id: 'core', name: '核心力量', description: '协调全身发力，同时提高自动与点击推力。', baseCost: 130, baseCap: 25, unlockStage: 6, prerequisite: 'breath', unlockTarget: 16, maxLevel: 5000 },
  { id: 'will', name: '不灭心志', description: '提高全部毅力产出，并进一步增强推进效率。', baseCost: 200, baseCap: 30, unlockStage: 10, prerequisite: 'core', unlockTarget: 20, maxLevel: 5000 },
].map(Object.freeze));

export const TALENTS = Object.freeze([
  { id: 'resolve', name: '不屈之心', description: '每级永久增加 20% 自动推进与点击推力。', baseCost: 2, maxLevel: 50 },
  { id: 'abundance', name: '丰盈之魂', description: '每级永久增加 20% 全部毅力产出。', baseCost: 2, maxLevel: 50 },
  { id: 'memory', name: '前世之忆', description: '每级让之后的每次轮回多带 50 毅力启程。', baseCost: 2, maxLevel: 50 },
].map(Object.freeze));

const levels = definitions => Object.fromEntries(definitions.map(({ id }) => [id, 0]));
const number = (value, fallback = 0, max = NUMBER_LIMIT) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : fallback;
const integer = (value, fallback = 0, max = NUMBER_LIMIT) => Math.floor(number(value, fallback, max));
const add = (left, right) => Math.min(NUMBER_LIMIT, left + right);
const currentTime = now => number(now, Date.now(), Number.MAX_SAFE_INTEGER);
const definition = (collection, id) => collection.find(item => item.id === id);

export function createState(now = Date.now()) {
  const stamp = currentTime(now);
  return {
    version: SAVE_VERSION, height: 0, power: 30, sparks: 0, totalSparks: 0, cycle: 0, rebirths: 0,
    upgrades: levels(UPGRADES), upgradeMilestones: levels(UPGRADES),
    unlockedUpgrades: Object.fromEntries(UPGRADES.map(item => [item.id, false])),
    features: Object.fromEntries(Object.keys(FEATURE_NAMES).map(id => [id, false])),
    boons: levels(GODS), talents: levels(TALENTS),
    routes:createRoutes(stamp), crags:restoreCrags(), gear: createGearState(stamp % 4294967296 || 12345), godJourney: createEncounterState(), chapterId: 'prologue',
    totalHeight: 0, totalWork: 0, totalWorkEstimated: false, totalClicks: 0, totalTime: 0,
    paused: false, autoAscend: true, awaitingAscension: false, lastSaved: stamp, pendingEvents: [],
  };
}

function queueEvents(state, events) {
  if (!Array.isArray(events) || !events.length) return [];
  state.pendingEvents = [...(state.pendingEvents || []), ...events].slice(-32);
  return events;
}
export function drainEvents(state) { const events = state.pendingEvents || []; state.pendingEvents = []; return events; }

/** Read-only discovery state. Once discovered, systems persist across rebirths. */
export function getFeatures(state) {
  const stored = state.features || {};
  const returned = number(state.rebirths) > 0 || number(state.cycle) > 0;
  const progress = Math.max(number(state.totalWork), number(state.height) * getMountain(state).effort / getMountain(state).height);
  const discovered = {
    auto: returned || progress + 1e-8 >= FEATURE_MILESTONES.auto,
    training: returned || progress + 1e-8 >= FEATURE_MILESTONES.training,
    gear: (state.gear?.inventory?.length || 0) > 0,
    gods: Object.values(state.godJourney?.met || {}).some(Boolean),
    eternal: returned || number(state.totalSparks) > 0 || number(state.sparks) > 0,
    journey: returned, terrain: returned, batch: returned,
  };
  return Object.fromEntries(Object.keys(FEATURE_NAMES).map(id => [id, stored[id] === true || discovered[id]]));
}
function synchronizeFeatures(state) {
  const next = getFeatures(state), previous = state.features || {};
  const events = Object.keys(FEATURE_NAMES).filter(id => next[id] && previous[id] !== true)
    .map(id => ({ type: 'feature-unlocked', id, name: FEATURE_NAMES[id] }));
  state.features = next;
  return queueEvents(state, events);
}

function synchronizeUnlocks(state) {
  state.upgradeMilestones ||= levels(UPGRADES);
  state.unlockedUpgrades ||= {};
  const trainingReady = getFeatures(state).training;
  const events = [];
  for (const item of UPGRADES) {
    state.upgradeMilestones[item.id] = Math.max(number(state.upgradeMilestones[item.id]), number(state.upgrades[item.id]));
    const eligible = trainingReady && state.cycle >= item.unlockStage && (!item.prerequisite || state.upgradeMilestones[item.prerequisite] >= item.unlockTarget);
    if (eligible && !state.unlockedUpgrades[item.id]) {
      state.unlockedUpgrades[item.id] = true;
      if (item.id !== 'legs') events.push({ type: 'upgrade-unlocked', id: item.id, name: item.name });
    }
  }
  return queueEvents(state, events);
}

export function recordAction(state, delta = {}) {
  const peak = getMountain(state), ratio = state.height / peak.height;
  state.chapterId = peak.chapterId;
  const events = queueEvents(state, processEncounters(state, ratio, ratio, { ...delta, chapterId: peak.chapterId }));
  return [...events, ...synchronizeFeatures(state)];
}

export function getMountain(state) {
  if (state.legacyMountain === 'olympus' && state.cycle === 4) return LEGACY_OLYMPUS;
  const cycle = integer(state.cycle, 0, 1000000);
  if (cycle < MOUNTAINS.length) return MOUNTAINS[cycle];
  const beyond = cycle - MOUNTAINS.length + 1;
  // Imagined heights grow linearly. A long-running save never produces an
  // astronomical exponential multiplier or a number that cannot fit the UI.
  return imagined(`beyond-${beyond}`, `未尽之山 · ${beyond}`, 90000 + 15000 * beyond,
    ['cosmos', 'library', 'city'][(beyond - 1) % 3],
    '每一段尚未写下的故事，都可以成为下一座山。',
    97500 + 9500 * Math.min(beyond, 20) + 1500 * Math.max(0, beyond - 20));
}

export function getSlopeInfo(state, peak = getMountain(state)) {
  const angle = Math.min(75, Math.max(8, number(peak.slope, 36)));
  const verticalFactor = Math.sin(angle * Math.PI / 180);
  const equipment = getGearBonuses(state.gear);
  const divine = getGodBonuses(state);
  const reduction = 1 - (1 - number(equipment.slopeReduction, 0, 0.45)) * (1 - number(divine.slopeReduction, 0, 0.4));
  const baseResistance = 1 + Math.max(0, angle - 15) / 45;
  return { angle, resistance: 1 + (baseResistance - 1) * (1 - reduction),
    pathLength: peak.height / verticalFactor, verticalFactor, baseResistance, reduction,
    designNote: '关卡设计坡度，不代表真实山峰平均坡度' };
}

// Early levels have a visible fixed gain. Above level 10, sqrt scaling makes a
// single low-tier level less dominant while 10/100-level purchases remain useful.
export const trainingValue = level => level <= 10 ? Math.max(0, level) : Math.sqrt(10 * level);

export function getRates(state, mountainOverride = null) {
  const experience = 1 + Math.min(25, integer(state.rebirths, state.cycle, 1000000)) * 0.12;
  const peak = mountainOverride || getMountain(state), terrainFactor = peak.height / peak.effort;
  const multiplier = experience * (1 + state.talents.resolve * 0.2);
  const value = id => trainingValue(number(state.upgrades[id]));
  const equipment = getGearBonuses(state.gear), divine = getGodBonuses(state);
  const slope = getSlopeInfo(state, peak);
  const route = getRouteBonuses(state, peak);
  const smoothness = (1 + value('stone') * 0.14) * (1 + value('core') * 0.22) * (1 + value('will') * 0.10);
  const economy = 1 + Math.min(state.cycle, 100) * 0.06;
  const income = (1 + value('stone') * 0.2) * (1 + value('breath') * 0.12) * (1 + value('will') * 0.25)
    * (1 + state.talents.abundance * 0.2) * (1 + equipment.income) * divine.income * economy * route.income;
  const auto = getFeatures(state).auto;
  const workSpeed = (auto ? 0.8 : 0) * (1 + value('legs') * 0.5) * (1 + value('breath') * 0.18) * smoothness * multiplier
    * (1 + equipment.speed) * divine.speed / slope.resistance * route.auto;
  const workClick = 2 * (1 + value('arms') * 0.65) * smoothness * multiplier * (1 + equipment.click) * divine.click / slope.resistance * route.click;
  return {
    speed: workSpeed * terrainFactor, click: workClick * terrainFactor,
    workSpeed, workClick, normalizedSpeed: workSpeed, normalizedClick: workClick,
    powerPerSecond: auto ? 2 * income : 0, powerPerClick: 3 * (1 + value('arms') * 0.65) * income,
    multiplier, experience, terrainFactor, slope,
    ascensionReward: 3 + Math.floor(integer(state.rebirths, state.cycle, 1000000) / 3) + divine.ascensionBonus,
  };
}

function authoredCap(state, item) {
  const stages = Math.max(0, state.cycle - item.unlockStage);
  return Math.min(item.maxLevel, item.baseCap + 8 * stages + Math.floor(stages * stages));
}
function levelPrice(item, level) { return Math.ceil(item.baseCost * (1 + level * 0.17) ** 1.25); }
function describeEffect(id, level) {
  const v = trainingValue(level), pct = n => `${(n * 100).toFixed(n < 0.01 ? 2 : 1)}%`;
  return ({ legs: `自动推力 +${pct(v * 0.5)}`, arms: `点击推力与毅力 +${pct(v * 0.65)}`,
    stone: `推进 +${pct(v * 0.14)} · 毅力 +${pct(v * 0.2)}`,
    breath: `自动 +${pct(v * 0.18)} · 毅力 +${pct(v * 0.12)}`,
    core: `全部推力 +${pct(v * 0.22)}`, will: `推进 +${pct(v * 0.1)} · 毅力 +${pct(v * 0.25)}` })[id];
}
export function getUpgradeInfo(state, id) {
  const item = definition(UPGRADES, id);
  if (!item) return null;
  const level = integer(state.upgrades[id], 0, item.maxLevel);
  const cap = Math.max(level, authoredCap(state, item));
  const highest = number(state.upgradeMilestones?.[item.prerequisite]);
  const stageReady = state.cycle >= item.unlockStage;
  const unlocked = getFeatures(state).training && (state.unlockedUpgrades?.[id] === true || (stageReady && (!item.prerequisite || highest >= item.unlockTarget)));
  const predecessor = definition(UPGRADES, item.prerequisite);
  const stageName = MOUNTAINS[item.unlockStage]?.name || `第${item.unlockStage + 1}关`;
  const factor = ({ legs: 0.5, arms: 0.65, stone: 0.14, breath: 0.18, core: 0.22, will: 0.1 })[id];
  const relativeGain = (1 + trainingValue(level + 1) * factor) / (1 + trainingValue(level) * factor) - 1;
  return { ...item, level, cap, unlocked, stageReady,
    unlockProgress: Math.min(highest, item.unlockTarget), unlockTarget: item.unlockTarget,
    unlockRatio: item.unlockTarget ? Math.min(1, highest / item.unlockTarget) : 1,
    unlockText: unlocked ? '已经永久解锁' : `抵达${stageName}，${predecessor?.name || ''}历史达到 Lv.${item.unlockTarget}（初始进阶门槛的80%）`,
    effectText: describeEffect(id, level), nextEffect: level >= cap ? '本关已达上限，下一座山扩展上限' : `下一级：${describeEffect(id, level + 1)}（本项相对提升 ${(relativeGain * 100).toFixed(2)}%）`,
    nextRelativeGain: relativeGain,
  };
}
export function upgradeCost(state, id) {
  const info = getUpgradeInfo(state, id);
  return !info || !info.unlocked || info.level >= info.cap ? Infinity : levelPrice(info, info.level);
}
export function getUpgradeQuote(state, id, quantity = 1) {
  const info = getUpgradeInfo(state, id);
  if (!info || !info.unlocked || info.level >= info.cap) return { quantity: 0, cost: 0, affordable: false, requestedQuantity: quantity, cap: info?.cap ?? 0 };
  const requested = quantity === 'max' ? info.cap - info.level : Math.min(info.cap - info.level, integer(quantity, 1, 5000));
  let count = 0, cost = 0;
  for (let i = 0; i < requested; i += 1) {
    const price = levelPrice(info, info.level + i);
    if (cost + price > state.power) break;
    cost += price; count += 1;
  }
  return { quantity: count, cost, affordable: count > 0, requestedQuantity: quantity, cap: info.cap };
}
export function upgradeBatchCost(state, id, quantity = 1) {
  const info = getUpgradeInfo(state, id);
  if (!info || !info.unlocked || info.level >= info.cap) return Infinity;
  const count = quantity === 'max' ? info.cap - info.level : Math.min(info.cap - info.level, integer(quantity, 1, 5000));
  let cost = 0;
  for (let i = 0; i < count; i += 1) cost += levelPrice(info, info.level + i);
  return cost;
}

export function boonCost(state, id) {
  const item = definition(GODS, id);
  if (!item || !isGodUnlocked(state, id) || state.boons[id] >= item.maxLevel) return Infinity;
  return Math.ceil(item.baseCost * 1.85 ** state.boons[id]);
}
export function talentCost(state, id) {
  const item = definition(TALENTS, id);
  if (!item || state.talents[id] >= item.maxLevel) return Infinity;
  return item.baseCost + state.talents[id] * 2;
}

export function buyUpgrade(state, id, quantity = 1) {
  synchronizeUnlocks(state);
  if (state.awaitingAscension) return 0;
  const quote = getUpgradeQuote(state, id, quantity);
  if (!quote.quantity) return 0;
  state.power -= quote.cost; state.upgrades[id] += quote.quantity;
  synchronizeUnlocks(state);
  recordAction(state, { purchases: quote.quantity, upgrades: quote.quantity });
  return quote.quantity;
}

export function buyBoon(state, id) {
  const cost = boonCost(state, id);
  if (state.awaitingAscension || !Number.isFinite(cost) || state.power < cost) return false;
  state.power -= cost;
  state.boons[id] += 1;
  return true;
}
export function buyTalent(state, id) {
  const cost = talentCost(state, id);
  if (!Number.isFinite(cost) || state.sparks < cost) return false;
  state.sparks -= cost;
  state.talents[id] += 1;
  return true;
}

function move(state, distance) {
  const ceiling = getMountain(state).height * SUMMIT_RATIO;
  const previous = state.height;
  state.height = Math.min(ceiling, add(state.height, distance));
  // A small tolerance prevents a summit getting stuck on floating-point roundoff.
  if (ceiling - state.height <= Math.max(1e-8, ceiling * Number.EPSILON * 4)) {
    state.height = ceiling;
    state.awaitingAscension = true;
  }
  const moved = Math.max(0, state.height - previous);
  state.totalHeight = add(state.totalHeight, moved);
  const peak = getMountain(state);
  state.totalWork = add(number(state.totalWork), moved * peak.effort / peak.height);
  return moved;
}

function advance(state, distance, earnedPower, delta, income) {
  const peak = getMountain(state), previousRatio = state.height / peak.height, beforeWork = state.totalWork;
  state.chapterId = peak.chapterId;
  const moved = move(state, distance);
  state.power = add(state.power, earnedPower);
  const encounter=advanceCrags(state,peak,beforeWork,delta,income);
  const ratio = state.height / peak.height;
  const gearEvents = processGearDrops(state, previousRatio, ratio) || [];
  const equipment = gearEvents.filter(event => event.equipped || event.autoEquipped).length;
  const godEvents = processEncounters(state, previousRatio, ratio, {
    ...delta, work: state.totalWork - beforeWork, power: earnedPower, equipment, chapterId: peak.chapterId,
  }) || [];
  const events = queueEvents(state, [...gearEvents, ...godEvents,...(encounter?[encounter]:[])]);
  const featureEvents = synchronizeFeatures(state);
  const upgradeEvents = synchronizeUnlocks(state);
  return { moved, events: [...events, ...featureEvents, ...upgradeEvents] };
}

export function push(state) {
  if (state.paused || state.awaitingAscension) return 0;
  const rates = getRates(state);
  const { moved } = advance(state, rates.click, rates.powerPerClick, { clicks: 1 },rates.powerPerSecond);
  state.totalClicks = add(state.totalClicks, 1);
  if (state.awaitingAscension) queueEvents(state, [{ type: 'summit', mountain: getMountain(state), reward: getRates(state).ascensionReward }]);
  return moved;
}

export function tick(state, seconds) {
  if (state.paused || state.awaitingAscension || !Number.isFinite(seconds) || seconds <= 0 || !getFeatures(state).auto) return [];
  const events = [];
  let remaining = seconds;
  // Drop and encounter boundaries are exact. Newly equipped gear changes rates
  // for the remaining part of the same tick, including an offline settlement.
  const firstRun = state.cycle === 0 && state.rebirths === 0;
  const boundaries = firstRun ? [0.4, 0.55, 0.7, 0.9, SUMMIT_RATIO] : [0.15, 0.4, 0.55, 0.7, 0.9, SUMMIT_RATIO];
  for (let segment = 0; remaining > 1e-8 && !state.awaitingAscension && segment < 16; segment += 1) {
    const peak = getMountain(state), ratio = state.height / peak.height;
    const next = boundaries.find(value => value > ratio + 1e-10) ?? SUMMIT_RATIO;
    const rates = getRates(state);
    if (rates.speed <= 0) break;
    const trainingTime = getFeatures(state).training ? Infinity : Math.max(0, (FEATURE_MILESTONES.training - state.totalWork) / rates.workSpeed);
    const activeSeconds = Math.min(remaining, trainingTime, Math.max(0, (peak.height * next - state.height) / rates.speed));
    if (activeSeconds <= 0) break;
    const result = advance(state, rates.speed * activeSeconds, rates.powerPerSecond * activeSeconds, { seconds: activeSeconds },rates.powerPerSecond);
    events.push(...result.events);
    state.totalTime = add(state.totalTime, activeSeconds);
    remaining = Math.max(0, remaining - activeSeconds);
  }
  if (state.awaitingAscension) {
    const event = { type: 'summit', mountain: getMountain(state), reward: getRates(state).ascensionReward };
    events.push(event); queueEvents(state, [event]);
  }
  return events;
}

export function ascend(state) {
  if (!state.awaitingAscension) return null;
  const mountain = getMountain(state);
  const sparks = getRates(state).ascensionReward;
  state.sparks = add(state.sparks, sparks);
  state.totalSparks = add(state.totalSparks, sparks);
  state.cycle = Math.min(1000000, state.cycle + 1);
  state.rebirths = Math.min(1000000, integer(state.rebirths, state.cycle - 1) + 1);
  delete state.legacyMountain;
  state.height = 0;
  state.power = 30 + 50 * state.talents.memory;
  // Meet a fresh local creature on the next slope, keeping the bestiary and bond.
  Object.assign(state.crags,{wounds:0,clock:0,rest:0,spent:false});
  state.upgrades = levels(UPGRADES);
  state.boons = levels(GODS);
  state.awaitingAscension = false;
  state.chapterId = getMountain(state).chapterId;
  synchronizeFeatures(state);
  synchronizeUnlocks(state);
  return { mountain, nextMountain: getMountain(state), sparks, cycle: state.cycle, rebirths: state.rebirths };
}

function restoreLevels(raw, definitions) {
  const result = levels(definitions);
  for (const item of definitions) result[item.id] = integer(raw?.[item.id], 0, item.maxLevel);
  return result;
}

function restore(raw, now) {
  const fresh = createState(now);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || ![1, 2, 3, SAVE_VERSION].includes(raw.version)) return fresh;
  for (const field of ['power', 'totalHeight', 'totalTime']) fresh[field] = number(raw[field], fresh[field]);
  for (const field of ['sparks', 'totalSparks', 'totalClicks']) fresh[field] = integer(raw[field], fresh[field]);
  fresh.totalSparks = Math.max(fresh.totalSparks, fresh.sparks);
  const previousCycle = integer(raw.cycle, 0, raw.version === 1 ? 1000 : 1000000);
  const migrating = raw.version === 1;
  fresh.cycle = migrating ? (V1_STAGE_MAP[previousCycle] ?? 15 + previousCycle - 7) : previousCycle;
  fresh.rebirths = migrating ? previousCycle : integer(raw.rebirths, previousCycle, 1000000);
  if ((migrating && previousCycle === 2) || (!migrating && raw.legacyMountain === 'olympus' && fresh.cycle === 4)) fresh.legacyMountain = 'olympus';
  fresh.upgrades = restoreLevels(raw.upgrades, UPGRADES);
  fresh.upgradeMilestones = restoreLevels(raw.upgradeMilestones, UPGRADES);
  for (const item of UPGRADES) {
    fresh.upgradeMilestones[item.id] = Math.max(fresh.upgradeMilestones[item.id], fresh.upgrades[item.id]);
    fresh.unlockedUpgrades[item.id] = raw.unlockedUpgrades?.[item.id] === true || (raw.version < 3 && ['legs','arms','stone'].includes(item.id));
  }
  fresh.boons = restoreLevels(raw.boons, GODS);
  fresh.talents = restoreLevels(raw.talents, TALENTS);
  fresh.gear = restoreGearState(raw.gear, number(raw.lastSaved, now) % 4294967296 || 12345);
  fresh.routes = restoreRoutes(raw.routes, number(raw.lastSaved, now));
  fresh.crags = restoreCrags(raw.crags);
  fresh.godJourney = restoreEncounterState(raw.godJourney, raw.version < 3 ? fresh.boons : null);
  fresh.chapterId = getMountain(fresh).chapterId;
  const peakHeight = getMountain(fresh).height;
  if (migrating) {
    const previousHeight = V1_HEIGHTS[previousCycle] ?? 22000 * 1.38 ** Math.min(994, previousCycle - 6);
    fresh.height = Math.min(SUMMIT_RATIO, number(raw.height) / previousHeight) * peakHeight;
  } else fresh.height = number(raw.height, 0, peakHeight * SUMMIT_RATIO);
  fresh.totalHeight = Math.max(fresh.height, fresh.totalHeight);
  const peak = getMountain(fresh);
  fresh.totalWorkEstimated = migrating || raw.totalWorkEstimated === true;
  fresh.totalWork = migrating
    ? number(fresh.totalHeight * peak.effort / peak.height)
    : number(raw.totalWork, fresh.height * peak.effort / peak.height);
  // Existing players keep automatic motion and purchases; untouched legacy saves
  // get the quiet opening. Never derive this from the time spent offline.
  const legacyPlayed = raw.version < SAVE_VERSION && (fresh.height > 0 || fresh.totalWork > 0 || fresh.totalHeight > 0
    || fresh.totalTime > 0 || fresh.totalClicks > 0 || fresh.cycle > 0 || fresh.rebirths > 0 || fresh.power !== 30 || raw.paused === true
    || fresh.gear.inventory.length > 0 || Object.keys(fresh.godJourney.met).length > 0
    || [...Object.values(fresh.upgrades), ...Object.values(fresh.talents), ...Object.values(fresh.boons)].some(level => level > 0));
  fresh.features = Object.fromEntries(Object.keys(FEATURE_NAMES).map(id => [id, raw.version === SAVE_VERSION && raw.features?.[id] === true]));
  if (legacyPlayed) { fresh.features.auto = true; fresh.features.training = true; }
  synchronizeFeatures(fresh);
  synchronizeUnlocks(fresh);
  fresh.pendingEvents = [];
  fresh.awaitingAscension = fresh.height >= getMountain(fresh).height * SUMMIT_RATIO;
  // The manual-only opening has no pause control; imported stale flags must not trap it.
  fresh.paused = getFeatures(fresh).auto && raw.paused === true;
  fresh.autoAscend = typeof raw.autoAscend === 'boolean' ? raw.autoAscend : true;
  fresh.lastSaved = Math.min(now, number(raw.lastSaved, now, Number.MAX_SAFE_INTEGER));
  return fresh;
}

/** Load and settle at most eight hours; no wall clock or random source inside simulation. */
export function loadState(raw, now = Date.now()) {
  now = currentTime(now);
  let parsed = null;
  try {
    if (typeof raw === 'string' && raw.length < 1000000) parsed = JSON.parse(raw);
  } catch { /* Corrupt saves start safely with the initial game. */ }
  const state = restore(parsed, now);
  const elapsed = Math.max(0, (now - state.lastSaved) / 1000);
  const requested = state.paused || !getFeatures(state).auto ? 0 : Math.min(OFFLINE_LIMIT, elapsed);
  const winsBefore=cragWins(state.crags),fragmentsBefore=state.crags.fragments;
  const before = { height: state.totalHeight, work: state.totalWork, power: state.power, sparks: state.totalSparks, cycle: state.rebirths, time: state.totalTime };
  let remaining = requested;
  let earnedPower = 0;
  let gearCount = 0, encounters = 0, questsReady = 0;
  // This loop jumps directly to the next summit, never iterating each offline frame.
  // The generous cap also bounds malicious/imported saves with extreme values.
  for (let transitions = 0; remaining > 1e-8 && transitions < OFFLINE_LIMIT / 5 + 1024; transitions += 1) {
    if (state.awaitingAscension) {
      if (!state.autoAscend) break;
      ascend(state);
    }
    const rates = getRates(state);
    const toSummit = Math.max(0, (getMountain(state).height * SUMMIT_RATIO - state.height) / rates.speed);
    const chunk = Math.min(5, remaining, toSummit);
    const previousTime = state.totalTime, previousPower = state.power;
    const events = tick(state, chunk);
    gearCount += events.filter(event => event.type === 'gear').length;
    encounters += events.filter(event => event.type === 'god-encounter').length;
    questsReady += events.filter(event => event.type === 'god-quest-ready').length;
    earnedPower += Math.max(0, state.power - previousPower);
    const used = Math.max(0, state.totalTime - previousTime);
    remaining = Math.max(0, remaining - used);
    if (state.awaitingAscension && state.autoAscend) ascend(state);
    else if (state.awaitingAscension || used <= 1e-8) break;
  }
  state.lastSaved = now;
  state.pendingEvents = [];
  const processedSeconds = Math.max(0, requested - remaining);
  return {
    state,
    offline: {
      seconds: requested, processedSeconds, elapsedSeconds: elapsed,
      capped: elapsed > OFFLINE_LIMIT || remaining > 1e-8,
      height: Math.max(0, state.totalHeight - before.height),
      work: Math.max(0, state.totalWork - before.work),
      power: earnedPower, retainedPower: state.power,
      sparks: Math.max(0, state.totalSparks - before.sparks),
      cycles: state.rebirths - before.cycle,
      gearCount, encounters, questsReady,
      cragKills:cragWins(state.crags)-winsBefore,cragFragments:state.crags.fragments-fragmentsBefore,
      available: processedSeconds >= 5,
      paused: state.paused,
    },
  };
}

export function serialize(state, now = Date.now()) {
  synchronizeFeatures(state);
  state.lastSaved = currentTime(now);
  return JSON.stringify({ ...state, pendingEvents: [] });
}
