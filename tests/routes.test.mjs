import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoutes, restoreRoutes, getRouteState, getRouteBonuses, chooseRoute } from '../dist/routes.js';
import { createState, getMountain, getRates, loadState, MOUNTAINS, serialize, tick } from '../dist/engine.js';

const now = 1_800_000_000_000;
const main = { auto: 1, click: 1, income: 1 };
const fixture = (cycle = 0, seed = now) => ({
  ...createState(now), cycle, rebirths: cycle, routes: createRoutes(seed),
});
const kinds = fork => fork.options.map(item => item.kind).sort().join('/');
const multipliers = ({ auto, click, income }) => ({ auto, click, income });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7 * Math.max(1, a, b), a + ' != ' + b);

test('the quiet opening lasts through the first 100 steps; unchosen forks never change rates', () => {
  const state = fixture(), mountain = getMountain(state);
  state.height = 99.99;
  const locked = getRouteState(state, mountain);
  assert.equal(locked.unlocked, false);
  assert.deepEqual(locked.options, []);
  assert.equal(locked.nextRatio * mountain.height, 100);
  assert.equal(chooseRoute(state, mountain, null), false);
  state.height = 100;
  const opened = getRouteState(state, mountain);
  assert.equal(opened.unlocked, true);
  assert.equal(opened.index, 0);
  assert.equal(opened.count, 2);
  assert.equal(opened.selected, null);
  assert.deepEqual(getRouteBonuses(state, mountain), main);
  state.height = 210;
  assert.equal(getRouteState(state, mountain).index, 1);
  assert.deepEqual(getRouteBonuses(state, mountain), main);
});

test('offers differ by player but remain stable when browsing or restoring the same fork', () => {
  const observed = new Set();
  for (let seed = 0; seed < 64; seed++) {
    const state = fixture(1, seed), mountain = getMountain(state);
    const before = JSON.stringify(state);
    const first = getRouteState(state, mountain);
    observed.add(kinds(first));
    assert.deepEqual(getRouteState(state, mountain), first);
    assert.equal(JSON.stringify(state), before);
    const raw = JSON.parse(before);
    raw.routes = restoreRoutes(raw.routes, seed + 1000);
    assert.deepEqual(getRouteState(raw, mountain), first);
  }
  assert.equal(observed.size, 4);
});

test('every scene offers three local paths and a new combination at each successive fork', () => {
  const names = new Set();
  for (const [cycle, mountain] of MOUNTAINS.entries()) {
    const state = fixture(cycle);
    let lastKinds;
    for (const start of cycle ? [0, .4, .7] : [1 / 3, .7]) {
      state.height = start * mountain.height;
      const fork = getRouteState(state, mountain);
      assert.equal(fork.startRatio, start);
      assert.equal(fork.theme, mountain.theme);
      assert.equal(fork.count, cycle ? 3 : 2);
      assert.equal(fork.options.length, 3);
      assert.equal(new Set(fork.options.map(item => item.kind)).size, 3);
      assert.notEqual(kinds(fork), lastKinds);
      lastKinds = kinds(fork);
      for (const item of fork.options) {
        assert.ok(item.name && item.description && item.effect.includes('%'));
        names.add(item.name);
      }
    }
  }
  assert.equal(names.size, MOUNTAINS.length * 4);
  for (const cycle of [22, 23, 24, 1_000_000]) {
    const state = fixture(cycle);
    const fork = getRouteState(state, getMountain(state));
    assert.equal(fork.options.length, 3);
    assert.ok(['cosmos', 'library', 'city'].includes(fork.theme));
  }
});

test('switching and returning cannot stack bonuses, pay out resources or reroll gear or encounters', () => {
  const state = fixture(4), mountain = getMountain(state);
  state.paused = true;
  const { routes, ...before } = structuredClone(state);
  const fork = getRouteState(state, mountain);
  for (const option of [...fork.options, ...fork.options]) {
    assert.equal(chooseRoute(state, mountain, option.id), true);
    assert.deepEqual(getRouteBonuses(state, mountain), multipliers(option));
    const fresh = getRouteState(state, mountain);
    assert.deepEqual(fresh.selected, option);
    assert.equal(fresh.history.length, 1);
    assert.equal(fresh.history[0].name, option.name);
  }
  assert.equal(chooseRoute(state, mountain, 'bogus'), false);
  assert.equal(chooseRoute(state, mountain, null), true);
  assert.deepEqual(getRouteBonuses(state, mountain), main);
  assert.deepEqual(state, { ...before, routes });
});

test('a stale choice cannot apply to a new stretch, summit or a different mountain', () => {
  const state = fixture(2), mountain = getMountain(state);
  const choice = getRouteState(state, mountain).options[0];
  assert.ok(chooseRoute(state, mountain, choice.id));
  const raw = JSON.parse(JSON.stringify(state.routes));
  state.routes = restoreRoutes(raw);
  assert.deepEqual(getRouteBonuses(state, mountain), multipliers(choice));
  state.height = .4 * mountain.height;
  const second = getRouteState(state, mountain);
  assert.equal(second.index, 1);
  assert.equal(second.selected, null);
  assert.equal(chooseRoute(state, mountain, choice.id), false);
  assert.deepEqual(getRouteBonuses(state, mountain), main);
  state.height = .7 * mountain.height;
  const last = getRouteState(state, mountain);
  assert.equal(last.nextRatio, .98);
  assert.ok(chooseRoute(state, mountain, last.options[0].id));
  state.awaitingAscension = true;
  state.height = .98 * mountain.height;
  assert.equal(chooseRoute(state, mountain, last.options[1].id), false);
  assert.deepEqual(getRouteBonuses(state, mountain), main);
  state.awaitingAscension = false;
  state.height = 0; state.cycle++; state.rebirths++;
  const next = getRouteState(state, getMountain(state));
  assert.equal(next.selected, null);
  assert.deepEqual(next.history.map(entry => entry.id), [last.options[0].id, choice.id]);
  assert.deepEqual(getRouteBonuses(state, getMountain(state)), main);
});

test('restoration discards invented effects, unsupported themes, repeated entries and unavailable choices', () => {
  assert.deepEqual(restoreRoutes(undefined, now), createRoutes(now));
  assert.deepEqual(restoreRoutes({ seed: -1, history: [{}] }, now), createRoutes(now));
  const state = fixture(2), mountain = getMountain(state);
  const fork = getRouteState(state, mountain), choice = fork.options[0];
  chooseRoute(state, mountain, choice.id);
  const valid = state.routes.history[0];
  const omitted = ['auto','click','income','balance'].find(kind => !fork.options.some(o => o.kind === kind));
  const history = [null, false, 7, {}, { ...valid, cycle: -1 }, { ...valid, index: 12 },
    { ...valid, theme: '__proto__' }, { ...valid, theme: '<img>' }, { ...valid, kind: omitted },
    { ...valid, auto: 2000, name: '<img>', effect: 'forged' }, valid];
  const cleaned = restoreRoutes({ seed: state.routes.seed, history });
  assert.deepEqual(cleaned, state.routes);
  state.routes = cleaned;
  assert.deepEqual(getRouteState(state, mountain).selected, choice);
});

test('long games keep the latest 24 chosen stretches in order after serialization', () => {
  const state = fixture();
  for (let cycle = 1; cycle <= 40; cycle++) {
    state.cycle = state.rebirths = cycle;
    const mountain = getMountain(state);
    assert.ok(chooseRoute(state, mountain, getRouteState(state, mountain).options[0].id));
  }
  state.routes = restoreRoutes(JSON.parse(JSON.stringify(state.routes)));
  const history = getRouteState(state, getMountain(state)).history;
  assert.equal(history.length, 24);
  assert.equal(history[0].cycle, 40);
  assert.equal(history.at(-1).cycle, 17);
});

test('existing saves stay on the main route; switching applies immediately and survives an engine save', () => {
  const state = createState(now);
  state.height = state.totalWork = 105;
  const mountain = getMountain(state), base = getRates(state);
  const legacy = JSON.parse(serialize(state, now));
  delete legacy.routes;
  const imported = loadState(JSON.stringify(legacy), now).state;
  assert.deepEqual(getRates(imported), base);
  assert.equal(getRouteState(imported, mountain).selected, null);
  for (const path of getRouteState(imported, mountain).options) {
    assert.ok(chooseRoute(imported, mountain, path.id));
    const rates = getRates(imported);
    near(rates.speed, base.speed * path.auto);
    near(rates.click, base.click * path.click);
    near(rates.powerPerSecond, base.powerPerSecond * path.income);
    near(rates.powerPerClick, base.powerPerClick * path.income);
    assert.equal(rates.ascensionReward, base.ascensionReward);
    const restored = loadState(serialize(imported, now), now).state;
    assert.deepEqual(getRouteState(restored, mountain).selected, path);
    assert.deepEqual(getRates(restored), rates);
  }
  assert.ok(chooseRoute(imported, mountain, null));
  assert.deepEqual(getRates(imported), base);
});

test('a branch ends at the same point for one tick, fine ticks and offline settlement', () => {
  for (const [cycle, peak] of MOUNTAINS.entries()) {
    for (const boundary of cycle ? [.4, .7] : [.7]) {
      const start = fixture(cycle);
      start.height = peak.height * (boundary - .0001);
      start.totalWork = peak.effort * (boundary - .0001);
      for (const path of getRouteState(start, peak).options) {
        assert.ok(chooseRoute(start, peak, path.id));
        const raw = serialize(start, now);
        const seconds = Math.ceil((peak.height * boundary - start.height) / getRates(start).speed) + 4;
        const long = loadState(raw, now).state, fine = loadState(raw, now).state;
        tick(long, seconds);
        for (let i = 0; i < 40; i++) tick(fine, seconds / 40);
        const offline = loadState(raw, now + seconds * 1000).state;
        assert.ok(long.height >= peak.height * boundary);
        assert.equal(getRouteState(long, peak).selected, null);
        for (const other of [fine, offline]) {
          near(other.height, long.height);
          near(other.power, long.power);
          assert.deepEqual(other.gear, long.gear);
          assert.deepEqual(other.routes, long.routes);
        }
      }
    }
  }
});
