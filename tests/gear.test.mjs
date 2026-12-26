import test from 'node:test';
import assert from 'node:assert/strict';
import { GEAR_SLOTS, RARITIES, INVENTORY_LIMIT, createGearState, restoreGearState,
  processGearDrops, getGearBonuses, equipItem, unequipItem, equipBest, salvageItem, getItemStatText } from '../dist/gear.js';
import { enhanceItem, getEnhanceCost, MAX_ENHANCEMENT } from '../dist/gear.js';

const state = (seed = 42, cycle = 0, rebirths = cycle) => ({ cycle, rebirths, gear: createGearState(seed) });
const item = (id, slot = 'boots', rarity = 'common', tier = 1) => ({ id: `gear-${id}`, slot, rarity, tier });
const fromItems = (items, equipped = {}, extras = {}) => ({ cycle: 0, rebirths: 0,
  gear: restoreGearState({ inventory: items, equipped, ...extras }, 42) });
const json = value => JSON.parse(JSON.stringify(value));

test('the tutorial waits until 40% for usable boots, then drops gear at 70% and 90%', () => {
  const game = state();
  assert.deepEqual(processGearDrops(game, 0, 0.399), []);
  assert.equal(game.gear.inventory.length, 0);
  assert.equal(game.gear.rngSeed, 42, 'hidden tutorial systems do not consume a loot roll');
  const first = processGearDrops(game, 0.399, 0.4);
  assert.equal(first.length, 1);
  assert.equal(first[0].item.slot, 'boots');
  assert.equal(first[0].equipped, true);
  assert.equal(first[0].equipmentCount, 1);
  assert.equal(game.gear.equipped.boots, first[0].item.id);
  const rest = processGearDrops(game, 0.4, 0.98);
  assert.deepEqual(rest.map(drop => drop.milestone), [0.7, 0.9]);
  assert.equal(game.gear.inventory.length, 3);
  assert.deepEqual(processGearDrops(game, 0, 0.98), []);
  assert.deepEqual(processGearDrops(game, 0.98, 0), []);
  assert.equal(game.gear.milestoneClaims['0:0'], 15);
});

test('later climbs use 15%, and equipment survives independent run keys', () => {
  const game = state();
  processGearDrops(game, 0, 0.98);
  const existing = [...game.gear.inventory];
  game.cycle = game.rebirths = 1;
  assert.deepEqual(processGearDrops(game, 0, 0.12), []);
  assert.equal(processGearDrops(game, 0.12, 0.15).length, 1);
  assert.equal(processGearDrops(game, 0.15, 0.98).length, 3);
  assert.equal(game.gear.inventory.length, 7);
  assert.deepEqual(game.gear.inventory.slice(0, 3), existing);
  assert.equal(game.gear.inventory[3].tier, 2);
  game.cycle = 0;
  game.rebirths = 2;
  assert.equal(processGearDrops(game, 0, 0.98).length, 4);
});

test('one large interval and arbitrary frame subdivisions have identical drops and PRNG state', () => {
  const big = state(918273);
  const frames = state(918273);
  const all = processGearDrops(big, 0, 0.98);
  const split = [];
  let before = 0;
  for (const after of [0.03, 0.11, 0.12, 0.124, 0.399, 0.4, 0.401, 0.63, 0.7, 0.815, 0.9, 0.98]) {
    split.push(...processGearDrops(frames, before, after));
    before = after;
  }
  assert.deepEqual(split, all);
  assert.deepEqual(frames.gear, big.gear);
  const nearBoundary = state();
  assert.equal(processGearDrops(nearBoundary, 0.4 - 5e-13, 0.4).length, 1,
    'rounding just before a boundary must not consume the drop without awarding it');
});

test('reload preserves claim masks, item sequence and future rarity rolls', () => {
  const game = state(98765);
  processGearDrops(game, 0, 0.4);
  const loaded = { cycle: 0, rebirths: 0, gear: restoreGearState(json(game.gear), 1) };
  assert.deepEqual(processGearDrops(loaded, 0, 0.4), []);
  assert.deepEqual(processGearDrops(loaded, 0.4, 0.98), processGearDrops(game, 0.4, 0.98));
  assert.deepEqual(loaded.gear, game.gear);
});

test('v3 tutorial claim masks retain their milestone meaning without duplicate drops', () => {
  const oldEarly = fromItems([item(1)], { boots: 'gear-1' }, { milestoneClaims: { '0:0': 1 } });
  assert.deepEqual(processGearDrops(oldEarly, 0.12, 0.39), []);
  assert.deepEqual(processGearDrops(oldEarly, 0.39, 0.4).map(drop => drop.milestone), [0.4]);
  const oldForty = fromItems([item(1), item(2, 'gloves')], { boots: 'gear-1' }, { milestoneClaims: { '0:0': 3 } });
  assert.deepEqual(processGearDrops(oldForty, 0, 0.4), []);
  assert.deepEqual(processGearDrops(oldForty, 0.4, 0.98).map(drop => drop.milestone), [0.7, 0.9]);
  oldForty.gear = restoreGearState(json(oldForty.gear));
  assert.deepEqual(processGearDrops(oldForty, 0, 0.98), []);
});

test('all five rarities and all four slots are actually reachable', () => {
  const game = state(271828);
  const rarities = new Set();
  const slots = new Set();
  for (let run = 0; run < 400; run++) {
    game.cycle = game.rebirths = run;
    for (const drop of processGearDrops(game, 0, 0.98)) {
      rarities.add(drop.item.rarity);
      slots.add(drop.item.slot);
    }
  }
  assert.equal(rarities.size, RARITIES.length);
  assert.equal(slots.size, GEAR_SLOTS.length);
  assert.equal(game.gear.inventory.length, INVENTORY_LIMIT);
  assert.ok(Object.keys(game.gear.milestoneClaims).length <= 256);
  game.cycle = game.rebirths = 0;
  assert.deepEqual(processGearDrops(game, 0, 0.98), [], 'retired old run cannot be farmed');
});

test('each slot affects its own stat, and armor resistance reduction stays capped', () => {
  const items = GEAR_SLOTS.map((slot, index) => item(index + 1, slot.id));
  const game = fromItems(items);
  assert.deepEqual(getGearBonuses(game.gear), { speed: 0, click: 0, income: 0, slopeReduction: 0 });
  for (const [index, slot] of GEAR_SLOTS.entries()) {
    assert.equal(equipItem(game, `gear-${index + 1}`), true);
    const bonuses = getGearBonuses(game.gear);
    assert.equal(bonuses[slot.stat], slot.baseValue);
    assert.equal(unequipItem(game, slot.id), true);
    assert.deepEqual(getGearBonuses(game.gear), { speed: 0, click: 0, income: 0, slopeReduction: 0 });
  }
  const highArmor = fromItems([item(1, 'armor', 'legendary', 999999)], { armor: 'gear-1' });
  assert.equal(getGearBonuses(highArmor.gear).slopeReduction, 0.45);
});

test('manual swaps keep the old item; best gear is chosen per slot and keeps ties', () => {
  const game = fromItems([item(1), item(2, 'boots', 'epic'), item(3, 'gloves', 'rare'), item(4, 'boots', 'epic')]);
  assert.equal(equipItem(game, 'gear-1'), true);
  assert.equal(equipItem(game, 'gear-2'), true);
  assert.equal(game.gear.inventory.length, 4);
  assert.equal(equipItem(game, 'gear-2'), false);
  assert.equal(equipBest(game), 1);
  assert.equal(game.gear.equipped.boots, 'gear-2');
  assert.equal(game.gear.equipped.gloves, 'gear-3');
  assert.equal(equipBest(game), 0);
  assert.equal(salvageItem(game, 'gear-2'), false, 'equipped items cannot be salvaged');
  assert.equal(salvageItem(game, 'gear-1'), true);
  assert.equal(game.gear.fragments, 2);
  assert.equal(unequipItem(game, 'boots'), true);
  assert.equal(salvageItem(game, 'gear-2'), true);
  assert.equal(equipItem(game, 'missing'), false);
  assert.equal(unequipItem(game, '__proto__'), false);
});

test('auto equip fills an empty slot but never replaces the currently worn item', () => {
  const game = fromItems([item(1)], { boots: 'gear-1' });
  const first = processGearDrops(game, 0, 0.4)[0];
  assert.equal(first.item.slot, 'boots');
  assert.equal(first.equipped, false);
  assert.equal(game.gear.equipped.boots, 'gear-1');
  const disabled = state();
  disabled.gear.autoEquip = false;
  assert.equal(processGearDrops(disabled, 0, 0.4)[0].equipped, false);
  assert.equal(disabled.gear.equipped.boots, null);
});

test('a full legendary backpack salvages a weaker new drop without discarding worn gear', () => {
  const items = Array.from({ length: 60 }, (_, index) => item(index + 1, GEAR_SLOTS[index % 4].id, 'legendary', 100));
  const worn = Object.fromEntries(GEAR_SLOTS.map((slot, index) => [slot.id, `gear-${index + 1}`]));
  const game = fromItems(items, worn);
  const before = json(game.gear.inventory);
  const drop = processGearDrops(game, 0, 0.4)[0];
  assert.equal(drop.action, 'salvaged');
  assert.ok(drop.fragments > 0);
  assert.deepEqual(game.gear.inventory, before);
  assert.deepEqual(game.gear.equipped, worn);
  assert.equal(game.gear.inventory.length, 60);
});

test('a strong drop replaces only the weakest spare in a full backpack', () => {
  const items = Array.from({ length: 60 }, (_, index) => item(index + 1, GEAR_SLOTS[index % 4].id));
  const worn = Object.fromEntries(GEAR_SLOTS.map((slot, index) => [slot.id, `gear-${index + 1}`]));
  const game = fromItems(items, worn);
  game.cycle = game.rebirths = 99;
  const drop = processGearDrops(game, 0, 0.15)[0];
  assert.equal(drop.action, 'replaced');
  assert.ok(!Object.values(worn).includes(drop.replacedItem.id));
  assert.ok(game.gear.inventory.some(item => item.id === drop.item.id));
  assert.deepEqual(game.gear.equipped, worn);
  assert.equal(game.gear.inventory.length, 60);
  assert.ok(game.gear.fragments > 0);
});

test('restore ignores forged stats, names and bonuses and rejects invalid item identities', () => {
  const raw = { inventory: [
    { ...item(1), name: '<script>bad</script>', value: 999, bonus: { speed: 1e90 } },
    { ...item(1), slot: 'gloves' }, item(2, 'invalid'), item(3, 'boots', 'hacked'),
    { ...item(4, 'armor', 'legendary'), tier: Infinity }, { ...item(5), id: '__proto__' },
  ], equipped: { boots: 'gear-1', gloves: 'gear-1', armor: 'gear-4', garment: 'unknown' },
  fragments: NaN, nextItemId: -20, rngSeed: Infinity, autoEquip: 'yes',
  milestoneClaims: { '0:0': 15, bad: 15, '1:1': NaN, '01:2': 4, '1000001:1': 3 } };
  const restored = restoreGearState(raw, 123);
  assert.equal(restored.inventory.length, 2);
  assert.equal(restored.inventory[0].name, '旧皮短靴');
  assert.equal(restored.inventory[0].value, 0.08);
  assert.equal(restored.equipped.gloves, null);
  assert.equal(restored.equipped.garment, null);
  assert.equal(restored.fragments, 0);
  assert.equal(restored.rngSeed, 123);
  assert.equal(restored.autoEquip, true);
  assert.deepEqual(restored.milestoneClaims, { '0:0': 15 });
  assert.deepEqual(getGearBonuses(restored), { speed: 0.08, click: 0, income: 0, slopeReduction: 0.126 });
  restored.inventory[0].value = Infinity;
  assert.equal(getGearBonuses(restored).speed, 0.08, 'runtime derived values are not trusted either');
});

test('overfull saves preserve all valid equipped items and produce a bounded inventory', () => {
  const items = Array.from({ length: 85 }, (_, index) => item(index + 1, GEAR_SLOTS[index % 4].id, 'rare', index + 1));
  const worn = { boots: 'gear-81', gloves: 'gear-82', armor: 'gear-83', garment: 'gear-84' };
  const game = fromItems(items, worn);
  assert.equal(game.gear.inventory.length, 60);
  assert.deepEqual(game.gear.equipped, worn);
  for (const id of Object.values(worn)) assert.ok(game.gear.inventory.some(item => item.id === id));
  assert.ok(game.gear.fragments > 0);
});

test('mid-climb migration does not grant old drops; invalid progress is harmless', () => {
  const game = state();
  assert.deepEqual(processGearDrops(game, NaN, 1), []);
  assert.deepEqual(processGearDrops(game, 0, Infinity), []);
  assert.deepEqual(processGearDrops(null, 0, 1), []);
  assert.deepEqual(processGearDrops(game, 0.5, 0.6), []);
  assert.deepEqual(processGearDrops(game, 0, 0.6), []);
  assert.equal(processGearDrops(game, 0.6, 0.98).length, 2);
  assert.deepEqual(getGearBonuses(null), { speed: 0, click: 0, income: 0, slopeReduction: 0 });
  assert.equal(equipBest(null), 0);
  assert.equal(getItemStatText(null), '无法辨认的装备');
});

test('save roundtrips preserve identifiers, including safe wrapping of a malformed counter', () => {
  const game = fromItems([item(1), item(1e12, 'gloves')], {}, { nextItemId: 1e12 });
  const drop = processGearDrops(game, 0, 0.4)[0];
  assert.equal(drop.item.id, 'gear-2');
  assert.equal(new Set(game.gear.inventory.map(item => item.id)).size, game.gear.inventory.length);
  assert.equal(getItemStatText(game.gear.inventory[0]), '自动推进 +8%');
  const loaded = restoreGearState(json(game.gear));
  assert.equal(loaded.inventory.length, 3);
  assert.equal(loaded.rngSeed, game.gear.rngSeed);
});

test('fragments fund five permanent enhancements and equipped bonuses update immediately', () => {
  const game = fromItems([item(1)], { boots: 'gear-1' }, { fragments: 100 });
  assert.equal(game.gear.inventory[0].enhancement, 0);
  for (let index = 0; index < MAX_ENHANCEMENT; index++) {
    assert.equal(getEnhanceCost(game.gear.inventory[0]), 5 * (index + 1));
    assert.equal(enhanceItem(game, 'gear-1'), true);
    assert.equal(game.gear.inventory[0].enhancement, index + 1);
    assert.equal(getGearBonuses(game.gear).speed, Math.round(0.08 * (1 + (index + 1) * 0.1) * 1e6) / 1e6);
  }
  assert.equal(game.gear.fragments, 25);
  assert.equal(getEnhanceCost(game.gear.inventory[0]), Infinity);
  assert.equal(enhanceItem(game, 'gear-1'), false);
  assert.equal(game.gear.fragments, 25);
  const restored = restoreGearState(json(game.gear));
  assert.equal(restored.inventory[0].enhancement, 5);
  assert.equal(getGearBonuses(restored).speed, 0.12);
});

test('enhancements respect rarity cost, funds, canonical stats and armor cap', () => {
  const game = fromItems([{ ...item(1, 'armor', 'legendary', 100), enhancement: 100, value: 1e9 },
    item(2, 'gloves', 'rare')], { armor: 'gear-1' }, { fragments: 14 });
  assert.equal(game.gear.inventory[0].enhancement, 5);
  assert.equal(getGearBonuses(game.gear).slopeReduction, 0.45);
  assert.equal(getEnhanceCost(game.gear.inventory[1]), 15);
  assert.equal(enhanceItem(game, 'gear-2'), false);
  assert.equal(game.gear.fragments, 14);
  game.gear.fragments = 15;
  assert.equal(enhanceItem(game, 'gear-2'), true);
  assert.equal(game.gear.fragments, 0);
  assert.equal(game.gear.inventory[1].enhancement, 1);
  assert.equal(enhanceItem(game, 'missing'), false);
  assert.equal(enhanceItem(null, 'gear-1'), false);
  assert.equal(getEnhanceCost(null), Infinity);
});
