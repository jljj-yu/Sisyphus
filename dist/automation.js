/** Optional live-session training. Preferences stay outside the game save. */
import {UPGRADES,getFeatures,getRates,getUpgradeInfo,upgradeCost,buyUpgrade} from './engine.js';

const STRATEGIES = new Set(['balanced', 'speed', 'income']);
const DEFAULT_LIMIT = 12;
const HARD_LIMIT = 60;

export function normalizeAutomationPreferences(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  return {
    enabled: source.enabled === true,
    strategy: STRATEGIES.has(source.strategy) ? source.strategy : 'balanced',
    reserve: typeof source.reserve === 'number' && Number.isFinite(source.reserve)
      ? Math.min(1e150, Math.max(0, source.reserve)) : 0,
  };
}

// Preparing an upcoming prerequisite is useful even before its required chapter.
// Historical milestones count: a rebirth never forces the player to re-unlock it.
function nextPrerequisite(state) {
  for (const item of UPGRADES) {
    if (!item.prerequisite || getUpgradeInfo(state, item.id).unlocked) continue;
    const previous = getUpgradeInfo(state, item.prerequisite);
    const highest = Math.max(state.upgradeMilestones?.[previous.id] || 0, previous.level);
    if (previous.unlocked && highest < item.unlockTarget && previous.level < previous.cap) return previous.id;
  }
  return null;
}

const relativeGain = (before, after) => before > 0 ? Math.max(0, (after - before) / before) : 0;

function chooseUpgrade(state, strategy, availablePower) {
  const prerequisite = nextPrerequisite(state);
  if (strategy === 'balanced' && prerequisite) {
    // Save for the next useful level instead of repeatedly spending on a cheaper distraction.
    return upgradeCost(state, prerequisite) <= availablePower ? prerequisite : null;
  }
  const before = getRates(state);
  let best = null, bestScore = 0;
  const speedWeight = { balanced: .6, speed: .95, income: .05 }[strategy];
  for (const item of UPGRADES) {
    const info = getUpgradeInfo(state, item.id), price = upgradeCost(state, item.id);
    if (!info.unlocked || info.level >= info.cap || !Number.isFinite(price) || price > availablePower) continue;
    // getRates is read-only, so an isolated level map can estimate a candidate
    // without granting unlocks, consuming currency, or advancing god quests.
    const after = getRates({...state, upgrades: {...state.upgrades, [item.id]: info.level + 1}});
    const speed = relativeGain(before.workSpeed, after.workSpeed);
    const income = relativeGain(before.powerPerSecond, after.powerPerSecond);
    const score = (speedWeight * speed + (1 - speedWeight) * income) / price;
    if (score > bestScore) { best = item.id; bestScore = score; }
  }
  // A manual-only prerequisite can still open useful passive abilities once
  // the current passive choices are capped. No unavailable ability is bought.
  if (!best && prerequisite && upgradeCost(state, prerequisite) <= availablePower) return prerequisite;
  return best;
}

/**
 * Buy at most maxPurchases individual training levels using live resources.
 * The caller owns scheduling (recommended: once per two seconds) and saves.
 * Never grants automation unlocks, claims quests, buys boons/talents, or runs
 * an offline simulation. ids contains unique purchased IDs in purchase order.
 */
export function runAutoTraining(state, settings, options = {}) {
  const result = {purchased: 0, spent: 0, ids: []};
  const preferences = normalizeAutomationPreferences(settings);
  if (!preferences.enabled || !state || state.paused || state.awaitingAscension
      || !Number.isFinite(state.power) || !getFeatures(state).training) return result;
  const requested = options?.maxPurchases;
  const limit = typeof requested === 'number' && Number.isFinite(requested)
    ? Math.min(HARD_LIMIT, Math.max(0, Math.floor(requested))) : DEFAULT_LIMIT;
  for (let step = 0; step < limit; step += 1) {
    const available = state.power - preferences.reserve;
    if (!(available > 0)) break;
    const id = chooseUpgrade(state, preferences.strategy, available);
    if (!id) break;
    const price = upgradeCost(state, id);
    if (!Number.isFinite(price) || state.power - price < preferences.reserve) break;
    const before = state.power;
    const count = buyUpgrade(state, id, 1);
    if (!count) break;
    result.purchased += count;
    result.spent += before - state.power;
    if (!result.ids.includes(id)) result.ids.push(id);
  }
  return result;
}
