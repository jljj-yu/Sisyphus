/**
 * Reproducible balance audit. Run: node tests/balance-report.mjs
 * Each simulation starts with 30 power, 0 sparks and no upgrades. The buyer
 * spends only earned currency; it does not alter the engine's resource values.
 * A scheduled buyer stands in for a player checking the upgrade panel.
 * One push per second is used only until automation unlocks; animation/confirmation delay is excluded.
 */
import { pathToFileURL } from 'node:url';
import {
  MOUNTAINS, createState, getMountain, getRates, tick, ascend,
  buyUpgrade, buyBoon, buyTalent, serialize, loadState, UPGRADES, GODS, getUpgradeInfo, push, getFeatures,
} from '../dist/engine.js';
import { claimGodQuest } from '../dist/encounters.js';

export function ordinaryPurchases(state) {
  for (const god of GODS) claimGodQuest(state, god.id);
  for (const id of ['resolve', 'abundance', 'memory']) {
    if (state.talents[id] < (id === 'memory' ? 2 : 50)) buyTalent(state, id);
  }
  // A player checks each unlocked row and uses batches in later chapters.
  // Arms are trained to the next unlock target, then leave idle-specialist funds
  // for passive upgrades. No resource injection is used.
  const next = UPGRADES.find(item => state.cycle >= item.unlockStage && !getUpgradeInfo(state, item.id).unlocked);
  if (next?.prerequisite) buyUpgrade(state, next.prerequisite, Math.max(1, next.unlockTarget - state.upgrades[next.prerequisite]));
  for (const item of UPGRADES) {
    if (item.id === 'arms' && state.upgradeMilestones.arms >= 8) continue;
    buyUpgrade(state, item.id, state.cycle >= 10 ? 10 : 1);
  }
  for (const id of ['hermes','houtu','kuafu','demeter','athena','helios','selene','morpheus','mnemosyne']) buyBoon(state, id);
}

export function simulateRoute({ checkEvery = 10, stages = 22, maxSeconds = 12 * 3600, purchases = ordinaryPurchases } = {}) {
  const state = createState(0);
  const rows = [];
  let elapsed = 0, stageStart = 0;
  while (elapsed < maxSeconds && state.cycle < stages) {
    if (!getFeatures(state).auto) push(state);
    if (elapsed % checkEvery === 0) purchases(state);
    tick(state, 1);
    elapsed += 1;
    if (state.awaitingAscension) {
      const peak = getMountain(state), rates = getRates(state);
      rows.push({
        stage: state.cycle, name: peak.name, chapter: peak.chapterName,
        chapterId: peak.chapterId, seconds: elapsed - stageStart,
        cumulativeSeconds: elapsed, workSpeed: +rates.workSpeed.toFixed(2),
        multiplier: +rates.multiplier.toFixed(2), sparks: state.sparks,
        levels: { ...state.upgrades }, unlocked: Object.keys(state.unlockedUpgrades).filter(id => state.unlockedUpgrades[id]), slope: peak.slope,
      });
      ascend(state);
      stageStart = elapsed;
    }
  }
  return { rows, state, elapsed };
}

export function summarize(result) {
  const { rows } = result;
  const range = rows.filter(row => row.stage > 0 && row.stage < 15);
  const total = chapterId => rows.filter(row => row.chapterId === chapterId).reduce((sum, row) => sum + row.seconds, 0);
  return {
    prologueSeconds: rows[0]?.seconds,
    chinaSeconds: total('china'),
    earthRouteSeconds: rows.find(row => row.stage === 12)?.cumulativeSeconds,
    realRouteSeconds: rows.find(row => row.stage === 14)?.cumulativeSeconds,
    fullRouteSeconds: rows.find(row => row.stage === 21)?.cumulativeSeconds,
    ordinaryRealStageMinSeconds: Math.min(...range.map(row => row.seconds)),
    ordinaryRealStageMaxSeconds: Math.max(...range.map(row => row.seconds)),
    allLaterStageMinSeconds: Math.min(...rows.slice(1).map(row => row.seconds)),
    allLaterStageMaxSeconds: Math.max(...rows.slice(1).map(row => row.seconds)),
    completedStages: rows.length,
    endingExperience: getRates(result.state).experience,
  };
}

const formatTime = seconds => seconds === undefined ? '未完成' : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ordinary = simulateRoute();
  console.log('BALANCE REPORT · version 4 · deterministic gear seed 12345');
  console.log('初始30毅力；每秒点击一次直到20步解锁自动推进，此后不点击；每10秒领取完成的神明任务，优先购买下一解锁门槛，再按腿/手/石/呼吸/核心/心志顺序购买属性和祝福；第11关起每次最多买10级。');
  console.log('永久天赋按不屈/丰盈/记忆顺序加点，记忆最多2级；使用真实价格，无资源注入。');
  console.log('下表以分:秒计；不含页面滚落动画与手动确认时间。');
  console.table(ordinary.rows.map(row => ({
    关卡: row.stage + 1, 山峰: row.name, 本关: formatTime(row.seconds),
    累计: formatTime(row.cumulativeSeconds), 末段步速: row.workSpeed, 永久倍率: row.multiplier,
  })));
  const summary = summarize(ordinary);
  console.log('章节汇总', JSON.stringify(summary, null, 2));
  console.table(UPGRADES.map(item => {const row = ordinary.rows.find(row => row.unlocked.includes(item.id)); return {属性:item.name,首次解锁山峰:row?.name||'未解锁',首次解锁关:row?row.stage+1:null,历史最高级:ordinary.state.upgradeMilestones[item.id],当前上限:getUpgradeInfo(ordinary.state,item.id).cap};}));
  console.log('目标：首关2–4分钟，普通后续关10–20分钟；实际数据如下，坡度均为关卡设计值。');
  const relaxed = simulateRoute({ checkEvery: 60 });
  const attentive = simulateRoute({ checkEvery: 1 });
  console.log('购买频率敏感性（秒）', JSON.stringify({
    everySecond: summarize(attentive), everyTenSeconds: summary, everyMinute: summarize(relaxed),
  }, null, 2));
  const offlineStart = createState(0);
  while (!getFeatures(offlineStart).auto) push(offlineStart);
  const offline = loadState(serialize(offlineStart, 0), 8 * 3600 * 1000);
  console.log('解锁自动推进后离线8小时（不自动购买升级）', JSON.stringify({
    completedStages: offline.state.cycle, current: getMountain(offline.state).name,
    percent: +(100 * offline.state.height / getMountain(offline.state).height).toFixed(1),
    sparks: offline.state.sparks, work: Math.round(offline.offline.work),
    gearDrops:offline.offline.gearCount, encounters:offline.offline.encounters,questsReady:offline.offline.questsReady,
  }, null, 2));
  const later = simulateRoute({ stages: 100, maxSeconds: 48 * 3600 });
  console.log('长期检查', JSON.stringify({
    completedStages: later.state.cycle, elapsedSeconds: later.elapsed,
    experience: getRates(later.state).experience,
    latestFiveStageSeconds: later.rows.slice(-5).map(row => row.seconds),
    highestWorkSpeed: Math.max(...later.rows.map(row => row.workSpeed)),
    highestPermanentMultiplier: Math.max(...later.rows.map(row => row.multiplier)),
    currentHeight: getMountain(later.state).height,
    authoredStages: MOUNTAINS.length,
    upgradeLevels: later.rows.at(-1)?.levels, unlocked: later.rows.at(-1)?.unlocked,
  }, null, 2));
}
