/** Deterministic encounters. No clock, browser, RNG, or engine dependency. */
const LIMIT = 1e150;
const REGIONS = Object.freeze({ prologue: '神话边境', china: '中国山岳', world: '世界群峰', solar: '太阳系', imagination: '想象之山' });
const task = (title, description, metric, target, rewardPower, alternative = null) =>
  Object.freeze({ title, description, metric, target, rewardPower, alternative: alternative && Object.freeze(alternative) });

// Original dialogue; the task is recorded when the encounter happens, so neither
// opening the conversation later nor leaving it open can lose idle progress.
const CONVERSATIONS = {
  zeus: { dialogue: ['你推着的，是一块石头，还是命运？', '再向前十二次。若双手疲倦，让脚步替你回答。'], completionDialogue: '我听见了你的回答。让这道雷霆，留在你的掌心。' },
  hermes: { dialogue: ['别急，我也曾走得很慢。', '再走二十五步吧。你歇息时积攒的脚步，也算数。'], completionDialogue: '风已经记住你的脚步。我的祝福，会让下一步更轻快。' },
  demeter: { dialogue: ['看，石缝里也能长出新芽。', '把每一份努力留给它。积攒的毅力即使花掉，也不会被忘记。'], completionDialogue: '新芽已经扎根。愿你此后的努力，都结出更多果实。' },
  athena: { dialogue: ['力量从不是只有一种模样。', '再磨炼两次身体，或者沿这条路走远些。让我看看你的选择。'], completionDialogue: '你已学会把努力变成智慧。这份祝福，会在下一次滚落时留下星火。' },
  houtu: { dialogue: ['脚下的土地，知道你承受了多少重量。', '让双腿练到六级，或者再走一百步。两条路，我都会承托。'], completionDialogue: '你的脚步更稳了。接下来的陡坡，让大地替你分担一些。' },
  kuafu: { dialogue: ['我也追过一个遥远的终点。', '陪我再走二百五十步。无需赶路，远方不会因此消失。'], completionDialogue: '你没有停在原地。这份逐日的力量，便与你同路。' },
  helios: { dialogue: ['这里没有清晨的鸟鸣，仍有日光。', '沿着余辉再走四百步，我会照着你的来路。'], completionDialogue: '日轮已为你留下余辉。愿每一步都有光，也有收获。' },
  selene: { dialogue: ['把沉重交给月光，先听一听自己的呼吸。', '再积攒六百份毅力。那些已经用掉的努力，我也记得。'], completionDialogue: '银线已绕过石头。月光会分担重量，也会托住你的双手。' },
  morpheus: { dialogue: ['书页翻过之后，也许就有一条新的路。', '沿着这个梦再走四百五十步，醒着或歇息都好。'], completionDialogue: '梦已铺成步道。未曾见过的远方，也可以从这里抵达。' },
  mnemosyne: { dialogue: ['我记得你走过的每一座山。', '再锤炼三次，或者留下一段更长的脚步。让这段记忆有新的形状。'], completionDialogue: '这段努力已经写入记忆。下一次重来时，它仍会照亮你。' },
};

export const GODS = Object.freeze([
  { id: 'zeus', name: '宙斯', epithet: '雷霆之触', description: '每级增加 35% 点击推力。让雷霆落在你的掌心。', baseCost: 55, maxLevel: 5, regions: ['world'], symbol: 'ϟ', color: '#dfba69',
    encounter: '一线雷光落在石上。宙斯想知道：你是否愿意再向前一步？',
    quest: task('掌心的雷光', '相遇后助推 12 次，或自动与手动合计前进 180 标准步。', 'clicks', 12, 45, { metric: 'work', target: 180 }) },
  { id: 'hermes', name: '赫尔墨斯', epithet: '乘风之履', description: '每级增加 20% 自动推进速度。风会记住你的脚步。', baseCost: 70, maxLevel: 5, regions: ['prologue', 'world'], symbol: '〰', color: '#a3c5ae',
    encounter: '风停在你的肩头。赫尔墨斯说，缓慢的脚步也能走到远方。',
    quest: task('风记得你的脚步', '相遇后继续前进 25 标准步，挂机也会累积。', 'work', 25, 35) },
  { id: 'demeter', name: '德墨忒尔', epithet: '丰收之息', description: '每级增加 30% 毅力产出。每一次努力，都结出果实。', baseCost: 60, maxLevel: 5, regions: ['world'], symbol: '❧', color: '#b4c981',
    encounter: '岩缝间长出一株新芽。德墨忒尔请你照看它，直到努力结成果实。',
    quest: task('石缝中的新芽', '相遇后累计获得 240 毅力；已花费的毅力也计入。', 'power', 240, 80) },
  { id: 'athena', name: '雅典娜', epithet: '不灭之识', description: '本次轮回每级额外获得 1 枚星火。智慧随滚石留下。', baseCost: 95, maxLevel: 5, regions: ['world'], symbol: '◇', color: '#bbc2e4',
    encounter: '猫头鹰掠过石脊。雅典娜留下一道问题：怎样让下一步比上一步更稳？',
    quest: task('石上的解答', '相遇后升级基础属性 2 次，或累计前进 260 标准步。', 'purchases', 2, 90, { metric: 'work', target: 260 }) },
  { id: 'houtu', name: '后土', epithet: '厚土承足', description: '每级减轻 4% 地形阻力。山路再陡，大地仍托住你的脚。', baseCost: 90, maxLevel: 5, regions: ['china'], symbol: '☷', color: '#d1ac80',
    encounter: '松根缠住松动的石阶。后土的声音从脚下传来：安心走吧，大地会承托你。',
    quest: task('脚下的山河', '相遇后继续前进 100 标准步，或让腿部力量达到 Lv.6；达成的等级记录跨轮回保留。', 'work', 100, 70, { metric: 'upgradeLevel', upgradeId: 'legs', upgradeName: '腿部力量', target: 6 }) },
  { id: 'kuafu', name: '夸父', epithet: '逐日长行', description: '每级增加 12% 自动推进与点击推力。追逐本身，也是一种抵达。', baseCost: 110, maxLevel: 5, regions: ['china'], symbol: '☀', color: '#df9674',
    encounter: '夕照下，一个高大的身影与你并肩。夸父把远方的日光指给你看。',
    quest: task('再走一段远路', '相遇后累计前进 250 标准步，无需连续停留。', 'work', 250, 95) },
  { id: 'helios', name: '赫利俄斯', epithet: '日轮余辉', description: '每级增加 18% 毅力产出与 8% 自动推进速度。日光落在每一段路上。', baseCost: 160, maxLevel: 5, regions: ['solar'], symbol: '☼', color: '#edbb69',
    encounter: '暗红色的天际升起金色弧线。赫利俄斯让日轮的余光照亮你身后的长路。',
    quest: task('追上日轮的余光', '相遇后累计前进 400 标准步，挂机也会累积。', 'work', 400, 140) },
  { id: 'selene', name: '塞勒涅', epithet: '月痕轻行', description: '每级增加 15% 点击推力，并减轻 2% 地形阻力。让月光分担石头的重量。', baseCost: 150, maxLevel: 5, regions: ['solar'], symbol: '☾', color: '#bac9ea',
    encounter: '月光在石头上刻下一条银线。塞勒涅邀你把静默的努力留给星空。',
    quest: task('把努力留给月光', '相遇后累计获得 600 毅力；已花费的毅力也计入。', 'power', 600, 160) },
  { id: 'morpheus', name: '摩耳甫斯', epithet: '梦境步道', description: '每级增加 10% 自动推进速度与毅力产出。未走过的路，在梦中展开。', baseCost: 190, maxLevel: 5, regions: ['imagination'], symbol: '✧', color: '#c3a5db',
    encounter: '一页书在空中化作台阶。摩耳甫斯问你，愿不愿意沿着这个梦再走一会儿。',
    quest: task('沿着梦再走一会', '相遇后累计前进 450 标准步，挂机也会累积。', 'work', 450, 180) },
  { id: 'mnemosyne', name: '谟涅摩叙涅', epithet: '记忆余烬', description: '每级增加 15% 毅力产出，每 2 级额外获得 1 枚轮回星火。记忆不会随石头滚落。', baseCost: 210, maxLevel: 5, regions: ['imagination'], symbol: '⌘', color: '#d7b1ac',
    encounter: '书脊上浮现走过的山名。记忆女神拾起那些不起眼的脚步，将它们交还给你。',
    quest: task('把脚步写成记忆', '相遇后升级基础属性 3 次，或累计前进 700 标准步。', 'purchases', 3, 210, { metric: 'work', target: 700 }) },
].map(god => Object.freeze({ ...god, dialogue: Object.freeze(CONVERSATIONS[god.id].dialogue), completionDialogue: CONVERSATIONS[god.id].completionDialogue,
  guide: '完成试炼后点击「领取祝福」，立即获得本轮 Lv.1 祝福。之后可用毅力继续祈愿，最多 5 级；结缘资格永久保留，轮回后需重新祈愿。',
  regions: Object.freeze(god.regions), regionLabel: god.regions.map(id => REGIONS[id]).join(' / ') })));

const POOLS = Object.freeze({ prologue: ['hermes'], china: ['houtu', 'kuafu'], world: ['zeus', 'demeter', 'athena', 'hermes'], solar: ['helios', 'selene'], imagination: ['morpheus', 'mnemosyne'] });
const CHAPTER_ORDER = Object.freeze(['prologue', 'china', 'world', 'solar', 'imagination']);
const METRICS = ['work', 'power', 'clicks', 'purchases', 'equipment', 'progress', 'seconds'];
const finite = (value, fallback = 0, max = LIMIT) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : fallback;
const add = (a, b) => Math.min(LIMIT, finite(a) + finite(b));
const findGod = id => GODS.find(god => god.id === id);
const newQuest = () => ({ work: 0, power: 0, clicks: 0, purchases: 0, equipment: 0, progress: 0, seconds: 0, upgradeLevel: 0, complete: false, claimed: false });
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);

export function createEncounterState() {
  return { version: 1, met: {}, quests: {}, unlocked: {}, triggers: {}, chapterId: 'prologue' };
}

/** legacyBoons must only be supplied for saves predating the encounter system. */
export function restoreEncounterState(raw, legacyBoons = null) {
  const journey = createEncounterState();
  if (isRecord(raw)) {
    if (Object.hasOwn(REGIONS, raw.chapterId)) journey.chapterId = raw.chapterId;
    for (const god of GODS) {
      const id = god.id;
      if (!raw.met?.[id] && raw.unlocked?.[id] !== true) continue;
      const source = isRecord(raw.met?.[id]) ? raw.met[id] : {};
      journey.met[id] = { chapterId: Object.hasOwn(REGIONS, source.chapterId) ? source.chapterId : god.regions[0], cycle: Math.floor(finite(source.cycle, 0, 1000000)), atRatio: finite(source.atRatio, 0, 1) };
      if (source.revisit === true) journey.met[id].revisit = true;
      const quest = newQuest();
      for (const metric of METRICS) quest[metric] = finite(raw.quests?.[id]?.[metric]);
      quest.upgradeLevel = Math.floor(finite(raw.quests?.[id]?.upgradeLevel, 0, 5000));
      quest.complete = completed(god, quest);
      if (raw.unlocked?.[id] === true) {
        journey.unlocked[id] = true;
        quest.complete = true;
        quest.claimed = true;
      }
      journey.quests[id] = quest;
    }
    if (isRecord(raw.triggers)) for (const [key, value] of Object.entries(raw.triggers).slice(0, 100)) {
      if (/^(prologue|china|world|solar|imagination):\d{1,7}:(15|55|90)$/.test(key) && value === true) journey.triggers[key] = true;
    }
  }
  if (isRecord(legacyBoons)) for (const god of GODS) {
    // v1/v2 only had the original four gods; do not migrate arbitrary new IDs.
    if (!['zeus', 'hermes', 'demeter', 'athena'].includes(god.id) || finite(legacyBoons[god.id]) <= 0) continue;
    journey.met[god.id] ||= { chapterId: god.regions[0], cycle: 0, atRatio: 0, legacy: true };
    journey.quests[god.id] = { ...(journey.quests[god.id] || newQuest()), complete: true, claimed: true };
    journey.unlocked[god.id] = true;
  }
  return journey;
}

function ensureJourney(state) {
  if (!isRecord(state.godJourney) || !isRecord(state.godJourney.met) || !isRecord(state.godJourney.quests) || !isRecord(state.godJourney.unlocked) || !isRecord(state.godJourney.triggers)) {
    state.godJourney = restoreEncounterState(state.godJourney);
  }
  return state.godJourney;
}

function region(state, override) {
  const value = override ?? state.chapterId ?? (typeof state.currentChapter === 'string' ? state.currentChapter : state.currentChapter?.id) ?? state.godJourney?.chapterId;
  return Object.hasOwn(REGIONS, value) ? value : 'prologue';
}

function fraction(god, quest) {
  const config = god.quest;
  const primary = finite(quest[config.metric]) / config.target;
  const other = config.alternative ? finite(quest[config.alternative.metric]) / config.alternative.target : 0;
  return Math.min(1, Math.max(primary, other));
}
function completed(god, quest) { return fraction(god, quest) >= 1 - 1e-10; }

function levelGoal(god) {
  return [god.quest, god.quest.alternative].find(goal => goal?.metric === 'upgradeLevel');
}
function observedQuest(state, god, quest) {
  const goal = levelGoal(god);
  if (!goal || !state.godJourney?.met?.[god.id]) return quest;
  const level = Math.floor(finite(state.upgrades?.[goal.upgradeId], 0, 5000));
  return { ...quest, upgradeLevel: Math.max(finite(quest.upgradeLevel), level) };
}

function advance(state, journey, delta, fractionOfSegment, events, discrete = false) {
  for (const god of GODS) {
    const quest = journey.quests[god.id];
    if (!journey.met[god.id] || !quest || quest.claimed) continue;
    // A level is a maximum observation, never an additive action counter.
    // Only met gods observe it, and a recorded completion survives rebirth.
    if (levelGoal(god)) quest.upgradeLevel = observedQuest(state, god, quest).upgradeLevel;
    for (const metric of METRICS) {
      const discreteMetric = ['clicks', 'purchases', 'equipment'].includes(metric);
      if (discreteMetric !== discrete) continue;
      quest[metric] = add(quest[metric], finite(delta[metric]) * fractionOfSegment);
    }
    if (!quest.complete && completed(god, quest)) {
      quest.complete = true;
      events.push({ type: 'god-quest-ready', godId: god.id, god, quest: god.quest });
    }
  }
}

/**
 * delta.work is normalized climbing work; delta.power is income, not balance.
 * delta.purchases (or upgrades) is the number of base upgrade levels bought.
 * Crossing thresholds splits continuous income/work exactly, so offline and
 * online accounting use the same rules. Discrete actions count at their end.
 */
export function processEncounters(state, previousRatio, newRatio, delta = {}) {
  const journey = ensureJourney(state);
  const chapterId = region(state, delta.chapterId);
  journey.chapterId = chapterId;
  const cycle = Math.floor(finite(state.cycle, 0, 1000000));
  const start = finite(previousRatio, 0, 1);
  const end = Math.max(start, finite(newRatio, start, 1));
  const distance = end - start;
  const normalized = {};
  for (const metric of METRICS) normalized[metric] = finite(delta[metric]);
  normalized.purchases = finite(delta.purchases ?? delta.upgrades);
  normalized.progress = distance;
  const events = [];
  let cursor = start;
  // New players discover one system at a time: equipment at 40%, Hermes at 55%.
  // Existing met records and trigger keys still prevent repeat encounters.
  const tutorialRun = cycle === 0 && Math.floor(finite(state.rebirths, cycle, 1000000)) === 0;
  for (const threshold of tutorialRun ? [0.55, 0.9] : [0.15, 0.55, 0.9]) {
    if (threshold > end + 1e-12) continue;
    const key = `${chapterId}:${cycle}:${Math.round(threshold * 100)}`;
    if (journey.triggers[key]) continue;
    // Older saves may already be beyond a god's region. One echo per mountain
    // repairs that missing encounter without handing out an unearned contract.
    const revisit = threshold === 0.9;
    const pool = revisit
      ? CHAPTER_ORDER.slice(0, CHAPTER_ORDER.indexOf(chapterId)).flatMap(id => POOLS[id])
      : POOLS[chapterId];
    const godId = pool.find(id => !journey.met[id]);
    if (!godId) continue;
    const at = Math.max(start, threshold);
    if (distance > 0) advance(state, journey, normalized, Math.max(0, at - cursor) / distance, events);
    cursor = Math.max(cursor, at);
    journey.triggers[key] = true;
    journey.met[godId] = { chapterId, cycle, atRatio: at };
    if (revisit) journey.met[godId].revisit = true;
    journey.quests[godId] = newQuest();
    const god = findGod(godId);
    events.push({ type: 'god-encounter', godId, god, quest: god.quest, chapterId, ...(revisit ? { revisit: true } : {}) });
  }
  advance(state, journey, normalized, distance > 0 ? Math.max(0, end - cursor) / distance : 1, events);
  advance(state, journey, normalized, 1, events, true);
  return events;
}

export function isGodUnlocked(state, godId) {
  return !!findGod(godId) && state.godJourney?.unlocked?.[godId] === true;
}

const metricLabel = { work: '标准步', power: '毅力', clicks: '次助推', purchases: '次升级', equipment: '件装备', progress: '路程', seconds: '秒' };
function metricText(value, target, metric) {
  return `${Math.floor(Math.min(target, finite(value)))} / ${target} ${metricLabel[metric]}`;
}
function goalText(quest, goal) {
  return goal.metric === 'upgradeLevel'
    ? `${goal.upgradeName} Lv.${Math.floor(Math.min(goal.target, finite(quest.upgradeLevel)))} / ${goal.target}`
    : metricText(quest[goal.metric], goal.target, goal.metric);
}

export function getGodStatus(state, godId) {
  const god = findGod(godId);
  if (!god) return { met: false, unlocked: false, quest: null, progress: 0, target: 1, complete: false, status: 'unknown', regionLabel: '', progressText: '' };
  const met = !!state.godJourney?.met?.[godId];
  const unlocked = isGodUnlocked(state, godId);
  const saved = observedQuest(state, god, state.godJourney?.quests?.[godId] || newQuest());
  const complete = unlocked || (met && completed(god, saved));
  const progress = (complete ? 1 : fraction(god, saved)) * god.quest.target;
  const parts = [goalText(saved, god.quest)];
  if (god.quest.alternative) parts.push(goalText(saved, god.quest.alternative));
  return {
    met, unlocked, complete, progress, target: god.quest.target,
    quest: { ...god.quest, counters: { ...saved } },
    status: unlocked ? 'unlocked' : !met ? 'unmet' : complete ? 'ready' : 'active',
    regionLabel: god.regionLabel,
    rewardText: `${god.name}的「${god.epithet}」Lv.1 · ${god.quest.rewardPower} 毅力`,
    progressText: unlocked ? '契约已结成 · 跨轮回保留' : parts.join('，或 '),
  };
}

export function claimGodQuest(state, godId) {
  const status = getGodStatus(state, godId);
  if (!status.met || !status.complete || status.unlocked) return false;
  const journey = ensureJourney(state);
  const quest = journey.quests[godId];
  if (!quest || quest.claimed) return false;
  quest.complete = true;
  quest.claimed = true;
  journey.unlocked[godId] = true;
  state.power = add(state.power, status.quest.rewardPower);
  if (!isRecord(state.boons)) state.boons = {};
  // This is the first legal blessing for this god, not a free level every cycle.
  // Ignore any pre-unlock injected level; the earned first reward is exactly Lv.1.
  state.boons[godId] = 1;
  state.pendingEvents = [...(Array.isArray(state.pendingEvents) ? state.pendingEvents : []), {
    type: 'god-blessing', godId, god: findGod(godId), level: 1, rewardPower: status.quest.rewardPower,
  }].slice(-32);
  return true;
}

export function getAvailableGods(state) {
  const chapterId = region(state);
  return GODS.filter(god => god.regions.includes(chapterId) || state.godJourney?.met?.[god.id] || isGodUnlocked(state, god.id));
}

/** speed/click/income are multipliers; slopeReduction a fraction; reward additive. */
export function getGodBonuses(state) {
  const level = id => isGodUnlocked(state, id) ? Math.floor(finite(state.boons?.[id], 0, 5)) : 0;
  return {
    speed: (1 + 0.2 * level('hermes')) * (1 + 0.12 * level('kuafu')) * (1 + 0.08 * level('helios')) * (1 + 0.1 * level('morpheus')),
    click: (1 + 0.35 * level('zeus')) * (1 + 0.12 * level('kuafu')) * (1 + 0.15 * level('selene')),
    income: (1 + 0.3 * level('demeter')) * (1 + 0.18 * level('helios')) * (1 + 0.1 * level('morpheus')) * (1 + 0.15 * level('mnemosyne')),
    slopeReduction: Math.min(0.4, 0.04 * level('houtu') + 0.02 * level('selene')),
    ascensionBonus: level('athena') + Math.floor(level('mnemosyne') / 2),
  };
}
