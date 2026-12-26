/** Permanent equipment. Pure deterministic logic; deliberately independent of engine.js. */
export const INVENTORY_LIMIT = 60;
export const MAX_ENHANCEMENT = 5;
const MAX_TIER = 100;
const MAX_ID = 1e12;
const MAX_FRAGMENTS = 1e12;
const MAX_RUN = 1e6;
const MAX_CLAIMS = 256;
const RUN_STRIDE = MAX_RUN + 1;
const DEFAULT_SEED = 0x51f15eed;
const knownGear = new WeakSet();

export const GEAR_SLOTS = Object.freeze([
  { id: 'boots', name: '鞋履', stat: 'speed', statLabel: '自动推进', baseValue: 0.08,
    names: ['旧皮短靴', '行者皮靴', '踏风长靴', '群峰之履', '永行者之靴'] },
  { id: 'gloves', name: '手套', stat: 'click', statLabel: '点击推力', baseValue: 0.12,
    names: ['粗布手套', '坚韧手套', '攀岩护手', '磐石之握', '不屈者之握'] },
  { id: 'armor', name: '护甲', stat: 'slopeReduction', statLabel: '坡度阻力削减', baseValue: 0.035,
    names: ['旧皮护甲', '轻便胸甲', '山脊护甲', '坚守之铠', '群山守护之铠'] },
  { id: 'garment', name: '衣物', stat: 'income', statLabel: '毅力产出', baseValue: 0.1,
    names: ['粗布短衣', '旅人披衣', '晨光长衣', '丰盈披风', '长路见证之衣'] },
].map(slot => Object.freeze({ ...slot, names: Object.freeze(slot.names) })));

export const RARITIES = Object.freeze([
  { id: 'common', name: '普通', color: '#aeb7b4', multiplier: 1, weight: 48 },
  { id: 'uncommon', name: '优良', color: '#91b994', multiplier: 1.35, weight: 28 },
  { id: 'rare', name: '稀有', color: '#81b4d5', multiplier: 1.85, weight: 16 },
  { id: 'epic', name: '史诗', color: '#bc94d1', multiplier: 2.6, weight: 6.5 },
  { id: 'legendary', name: '传说', color: '#dcb469', multiplier: 3.6, weight: 1.5 },
].map(Object.freeze));

const SLOT_MAP = new Map(GEAR_SLOTS.map(slot => [slot.id, slot]));
const RARITY_MAP = new Map(RARITIES.map((rarity, index) => [rarity.id, { ...rarity, index }]));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value, fallback = 0, max = MAX_FRAGMENTS) => typeof value === 'number' && Number.isFinite(value)
  ? Math.min(max, Math.max(0, value)) : fallback;
const integer = (value, fallback = 0, max = MAX_FRAGMENTS) => Math.floor(finite(value, fallback, max));
const seedNumber = (seed, fallback = DEFAULT_SEED) => typeof seed === 'number' && Number.isFinite(seed)
  ? Math.trunc(seed) >>> 0 : (typeof fallback === 'number' && Number.isFinite(fallback) ? Math.trunc(fallback) >>> 0 : DEFAULT_SEED);
const emptyEquipment = () => Object.fromEntries(GEAR_SLOTS.map(slot => [slot.id, null]));
const idNumber = id => typeof id === 'string' && /^gear-[1-9]\d{0,12}$/.test(id)
  && Number(id.slice(5)) <= MAX_ID ? Number(id.slice(5)) : null;
const tierValue = (slot, rarity, tier, enhancement = 0) => {
  // Linear growth slows after tier 41. Higher mountains help without invalidating
  // rarity; the same tier never receives arbitrary or save-supplied extra stats.
  const growth = 1 + 0.055 * Math.min(tier - 1, 40) + 0.015 * Math.max(0, tier - 41);
  const amount = slot.baseValue * rarity.multiplier * growth * (1 + enhancement * 0.1);
  return Math.round(Math.min(slot.id === 'armor' ? 0.45 : 10, amount) * 1e6) / 1e6;
};

function canonicalItem(raw) {
  if (!object(raw) || idNumber(raw.id) === null) return null;
  const slot = SLOT_MAP.get(raw.slot);
  const rarity = RARITY_MAP.get(raw.rarity);
  if (!slot || !rarity) return null;
  const tier = Math.max(1, integer(raw.tier, 1, MAX_TIER));
  const enhancement = integer(raw.enhancement, 0, MAX_ENHANCEMENT);
  return { id: raw.id, name: slot.names[rarity.index], slot: slot.id,
    rarity: rarity.id, tier, enhancement, value: tierValue(slot, rarity, tier, enhancement) };
}

const rankKey = key => {
  if (typeof key !== 'string' || !/^\d{1,7}:\d{1,7}$/.test(key)) return null;
  const [rebirths, cycle] = key.split(':').map(Number);
  if (rebirths > MAX_RUN || cycle > MAX_RUN || key !== `${rebirths}:${cycle}`) return null;
  return rebirths * RUN_STRIDE + cycle;
};

function compactClaims(gear) {
  const entries = Object.keys(gear.milestoneClaims).map(key => [key, rankKey(key)]);
  if (entries.length <= MAX_CLAIMS) return;
  entries.sort((a, b) => a[1] - b[1]);
  for (const [key, rank] of entries.slice(0, entries.length - MAX_CLAIMS)) {
    delete gear.milestoneClaims[key];
    gear.retiredThrough = Math.max(gear.retiredThrough, rank);
  }
}

export function createGearState(seed = DEFAULT_SEED) {
  const gear = { inventory: [], equipped: emptyEquipment(), rngSeed: seedNumber(seed),
    nextItemId: 1, fragments: 0, autoEquip: true, milestoneClaims: {}, retiredThrough: -1 };
  knownGear.add(gear);
  return gear;
}

export function restoreGearState(raw, seed = DEFAULT_SEED) {
  const gear = createGearState(seed);
  if (!object(raw)) return gear;
  gear.rngSeed = seedNumber(raw.rngSeed, seed);
  gear.fragments = integer(raw.fragments, 0, MAX_FRAGMENTS);
  gear.autoEquip = typeof raw.autoEquip === 'boolean' ? raw.autoEquip : true;
  gear.retiredThrough = raw.retiredThrough === -1 ? -1
    : typeof raw.retiredThrough === 'number' && Number.isFinite(raw.retiredThrough) && raw.retiredThrough >= 0
      ? integer(raw.retiredThrough, 0, MAX_RUN * RUN_STRIDE + MAX_RUN) : -1;

  const seen = new Set();
  const source = Array.isArray(raw.inventory) ? raw.inventory : [];
  // Ordinary saves contain at most 60 items. Bound malformed input work, while
  // prioritizing any equipped items even in an overfull recovered inventory.
  const wanted = object(raw.equipped) ? raw.equipped : {};
  const candidates = source.slice(0, 2000).map(canonicalItem).filter(item => {
    if (!item || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  for (const slot of GEAR_SLOTS) {
    const item = candidates.find(item => item.id === wanted[slot.id] && item.slot === slot.id);
    if (item) gear.equipped[slot.id] = item.id;
  }
  const worn = new Set(Object.values(gear.equipped).filter(Boolean));
  const preserved = candidates.filter(item => worn.has(item.id));
  const remaining = candidates.filter(item => !worn.has(item.id));
  if (candidates.length <= INVENTORY_LIMIT) gear.inventory = candidates;
  else {
    remaining.sort((a, b) => itemStrength(b) - itemStrength(a) || idNumber(a.id) - idNumber(b.id));
    gear.inventory = [...preserved, ...remaining.slice(0, INVENTORY_LIMIT - preserved.length)];
    for (const discarded of remaining.slice(INVENTORY_LIMIT - preserved.length)) addFragments(gear, fragmentValue(discarded));
  }
  const highestId = gear.inventory.reduce((max, item) => Math.max(max, idNumber(item.id)), 0);
  const proposedId = Math.max(1, integer(raw.nextItemId, 1, MAX_ID), highestId + 1);
  gear.nextItemId = proposedId > MAX_ID ? 1 : proposedId;

  if (object(raw.milestoneClaims)) {
    for (const [key, mask] of Object.entries(raw.milestoneClaims).slice(-4096)) {
      const rank = rankKey(key);
      if (rank !== null && rank > gear.retiredThrough && typeof mask === 'number' && Number.isFinite(mask)) {
        gear.milestoneClaims[key] = integer(mask, 0, 15);
      }
    }
    compactClaims(gear);
  }
  return gear;
}

function stateGear(state) {
  if (!object(state)) return null;
  if (!knownGear.has(state.gear)) state.gear = restoreGearState(state.gear);
  return state.gear;
}

function nextRandom(gear) {
  gear.rngSeed = (Math.imul(gear.rngSeed, 1664525) + 1013904223) >>> 0;
  return gear.rngSeed / 4294967296;
}

function takeId(gear) {
  const used = new Set(gear.inventory.map(item => item.id));
  let next = Math.max(1, integer(gear.nextItemId, 1, MAX_ID));
  while (used.has(`gear-${next}`)) next = next >= MAX_ID ? 1 : next + 1;
  gear.nextItemId = next >= MAX_ID ? 1 : next + 1;
  return `gear-${next}`;
}

function makeItem(gear, cycle, tutorial) {
  const slotRoll = nextRandom(gear);
  let qualityRoll = nextRandom(gear) * 100;
  const slot = tutorial ? GEAR_SLOTS[0] : GEAR_SLOTS[Math.floor(slotRoll * GEAR_SLOTS.length)];
  const rarity = RARITIES.find(quality => (qualityRoll -= quality.weight) < 0) ?? RARITIES.at(-1);
  return canonicalItem({ id: takeId(gear), slot: slot.id, rarity: rarity.id, tier: Math.min(MAX_TIER, cycle + 1) });
}

function itemStrength(raw) {
  const item = canonicalItem(raw);
  return item ? item.value / SLOT_MAP.get(item.slot).baseValue : 0;
}
const fragmentValue = item => (RARITY_MAP.get(item.rarity)?.index + 1 || 1) * 2 + Math.floor(item.tier / 3);
const addFragments = (gear, count) => { gear.fragments = Math.min(MAX_FRAGMENTS, gear.fragments + count); };

function acceptItem(gear, item) {
  const event = { type: 'gear', item, action: 'stored', equipped: false, autoEquipped: false, fragments: 0, equipmentCount: 0 };
  const worn = new Set(Object.values(gear.equipped).filter(Boolean));
  if (gear.inventory.length >= INVENTORY_LIMIT) {
    const spare = gear.inventory.filter(existing => !worn.has(existing.id));
    spare.sort((a, b) => itemStrength(a) - itemStrength(b) || idNumber(b.id) - idNumber(a.id));
    const weakest = spare[0];
    if (!weakest || itemStrength(item) <= itemStrength(weakest)) {
      event.action = 'salvaged';
      event.fragments = fragmentValue(item);
      addFragments(gear, event.fragments);
      event.equipmentCount = worn.size;
      return event;
    }
    gear.inventory.splice(gear.inventory.findIndex(existing => existing.id === weakest.id), 1);
    event.action = 'replaced';
    event.replacedItem = weakest;
    event.fragments = fragmentValue(weakest);
    addFragments(gear, event.fragments);
  }
  gear.inventory.push(item);
  if (gear.autoEquip && !gear.equipped[item.slot]) {
    gear.equipped[item.slot] = item.id;
    event.equipped = event.autoEquipped = true;
    if (event.action !== 'replaced') event.action = 'equipped';
  }
  event.equipmentCount = Object.values(gear.equipped).filter(Boolean).length;
  return event;
}

/** Process forward progress only. Threshold claims persist across reloads and ascensions. */
export function processGearDrops(state, previousRatio, newRatio) {
  if (typeof previousRatio !== 'number' || !Number.isFinite(previousRatio)
    || typeof newRatio !== 'number' || !Number.isFinite(newRatio)) return [];
  const previous = Math.min(1, Math.max(0, previousRatio));
  const next = Math.min(1, Math.max(0, newRatio));
  if (next <= previous) return [];
  const gear = stateGear(state);
  if (!gear) return [];
  const cycle = integer(state.cycle, 0, MAX_RUN);
  const rebirths = integer(state.rebirths, cycle, MAX_RUN);
  const key = `${rebirths}:${cycle}`;
  if (rankKey(key) <= gear.retiredThrough) return [];
  const tutorialRun = cycle === 0 && rebirths === 0;
  // Keep the original mask positions for 40/70/90% so v3 saves cannot claim
  // those drops twice. The early tutorial drop retires without consuming RNG.
  const thresholds = [tutorialRun ? null : 0.15, 0.4, 0.7, 0.9];
  let mask = gear.milestoneClaims[key] ?? 0;
  const events = [];
  for (let index = 0; index < thresholds.length; index++) {
    const flag = 1 << index;
    if ((mask & flag) !== 0) continue;
    if (thresholds[index] === null) { mask |= flag; continue; }
    // A pre-equipment save halfway up a slope does not receive retroactive drops,
    // and moving downhill/backtracking cannot farm already passed thresholds.
    if (thresholds[index] <= previous) mask |= flag;
    else if (thresholds[index] <= next + 1e-12) {
      mask |= flag;
      const item = makeItem(gear, cycle, tutorialRun && index === 1);
      events.push({ ...acceptItem(gear, item), milestone: thresholds[index], runKey: key });
    }
  }
  gear.milestoneClaims[key] = mask;
  compactClaims(gear);
  return events;
}

export function getGearBonuses(gear) {
  const bonuses = { speed: 0, click: 0, income: 0, slopeReduction: 0 };
  if (!object(gear) || !Array.isArray(gear.inventory) || !object(gear.equipped)) return bonuses;
  for (const slot of GEAR_SLOTS) {
    const item = canonicalItem(gear.inventory.find(item => item?.id === gear.equipped[slot.id]));
    if (item?.slot === slot.id) bonuses[slot.stat] = item.value;
  }
  bonuses.slopeReduction = Math.min(0.45, bonuses.slopeReduction);
  return bonuses;
}

export function equipItem(state, itemId) {
  const gear = stateGear(state);
  const item = gear && canonicalItem(gear.inventory.find(item => item.id === itemId));
  if (!item || gear.equipped[item.slot] === item.id) return false;
  gear.equipped[item.slot] = item.id;
  return true;
}

export function unequipItem(state, slot) {
  const gear = stateGear(state);
  if (!gear || !SLOT_MAP.has(slot) || !gear.equipped[slot]) return false;
  gear.equipped[slot] = null;
  return true;
}

/** Equip the highest actual stat per slot; ties retain the currently worn item. */
export function equipBest(state) {
  const gear = stateGear(state);
  if (!gear) return 0;
  let changed = 0;
  for (const slot of GEAR_SLOTS) {
    const items = gear.inventory.map(canonicalItem).filter(item => item?.slot === slot.id);
    items.sort((a, b) => b.value - a.value || (a.id === gear.equipped[slot.id] ? -1
      : b.id === gear.equipped[slot.id] ? 1 : idNumber(a.id) - idNumber(b.id)));
    if (items[0] && gear.equipped[slot.id] !== items[0].id) {
      gear.equipped[slot.id] = items[0].id;
      changed++;
    }
  }
  return changed;
}

export function salvageItem(state, itemId) {
  const gear = stateGear(state);
  if (!gear || Object.values(gear.equipped).includes(itemId)) return false;
  const index = gear.inventory.findIndex(item => item.id === itemId);
  if (index < 0) return false;
  const item = canonicalItem(gear.inventory[index]);
  if (!item) return false;
  gear.inventory.splice(index, 1);
  addFragments(gear, fragmentValue(item));
  return true;
}

/** Five small upgrades give salvaged fragments a useful, permanent purpose. */
export function getEnhanceCost(raw) {
  const item = canonicalItem(raw);
  if (!item || item.enhancement >= MAX_ENHANCEMENT) return Infinity;
  return 5 * (item.enhancement + 1) * (RARITY_MAP.get(item.rarity).index + 1);
}

export function enhanceItem(state, itemId) {
  const gear = stateGear(state);
  if (!gear) return false;
  const index = gear.inventory.findIndex(item => item.id === itemId);
  if (index < 0) return false;
  const item = canonicalItem(gear.inventory[index]);
  const cost = getEnhanceCost(item);
  if (!Number.isFinite(cost) || gear.fragments < cost) return false;
  gear.fragments -= cost;
  gear.inventory[index] = canonicalItem({ ...item, enhancement: item.enhancement + 1 });
  return true;
}

export function getItemStatText(raw) {
  const item = canonicalItem(raw);
  if (!item) return '无法辨认的装备';
  const percent = (item.value * 100).toFixed(1).replace(/\.0$/, '');
  return `${SLOT_MAP.get(item.slot).statLabel} +${percent}%`;
}
