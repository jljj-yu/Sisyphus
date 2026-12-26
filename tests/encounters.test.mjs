import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GODS, createEncounterState, restoreEncounterState, processEncounters,
  getGodStatus, claimGodQuest, getGodBonuses, getAvailableGods, isGodUnlocked,
} from '../dist/encounters.js';

const makeState = (chapterId = 'prologue', cycle = 0) => ({
  chapterId, cycle, power: 30, boons: Object.fromEntries(GODS.map(god => [god.id, 0])), godJourney: createEncounterState(),
});
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
const encounter = (state, end = state.cycle === 0 && (state.rebirths ?? 0) === 0 ? 0.55 : 0.15) => processEncounters(state, 0, end, { work: end * 300, power: end * 750 });

test('the first prologue introduces Hermes only at 55%, with no pre-meeting progress', () => {
  const state = makeState();
  assert.equal(getGodStatus(state, 'hermes').status, 'unmet');
  assert.equal(processEncounters(state, 0, 0.54, { work: 162, power: 405 }).length, 0);
  const events = processEncounters(state, 0.54, 0.55, { work: 3, power: 7.5 });
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'god-encounter');
  assert.equal(events[0].godId, 'hermes');
  assert.equal(getGodStatus(state, 'hermes').progress, 0);
  assert.equal(getGodStatus(state, 'hermes').status, 'active');
});

test('an unencountered or unfinished god cannot unlock or grant any boon effect', () => {
  const state = makeState();
  for (const god of GODS) state.boons[god.id] = 5;
  assert.equal(isGodUnlocked(state, 'hermes'), false);
  assert.equal(claimGodQuest(state, 'hermes'), false);
  assert.deepEqual(getGodBonuses(state), { speed: 1, click: 1, income: 1, slopeReduction: 0, ascensionBonus: 0 });
  encounter(state);
  processEncounters(state, 0.55, 0.60, { work: 15 });
  assert.equal(claimGodQuest(state, 'hermes'), false);
  assert.equal(getGodBonuses(state).speed, 1);
  assert.equal(state.power, 30);
});

test('finishing a quest requires one explicit claim, gives one reward and permanently unlocks', () => {
  const state = makeState();
  encounter(state);
  const events = processEncounters(state, 0.55, 0.65, { work: 30 });
  assert.equal(events[0].type, 'god-quest-ready');
  assert.equal(getGodStatus(state, 'hermes').status, 'ready');
  assert.equal(isGodUnlocked(state, 'hermes'), false);
  assert.equal(claimGodQuest(state, 'hermes'), true);
  assert.equal(state.power, 65);
  assert.equal(getGodStatus(state, 'hermes').status, 'unlocked');
  assert.equal(claimGodQuest(state, 'hermes'), false);
  assert.equal(state.power, 65);
  assert.equal(state.boons.hermes, 1);
  close(getGodBonuses(state).speed, 1.2);
});

test('a completed quest emits its ready event only once without stopping counter accounting', () => {
  const state = makeState();
  encounter(state);
  assert.equal(processEncounters(state, 0.55, 0.65, { work: 30 }).filter(event => event.type === 'god-quest-ready').length, 1);
  assert.equal(processEncounters(state, 0.65, 0.75, { work: 30 }).filter(event => event.type === 'god-quest-ready').length, 0);
  assert.equal(state.godJourney.quests.hermes.work, 60);
  assert.equal(getGodStatus(state, 'hermes').progress, 25);
});

test('the normal 15% and 55% encounters stay regional and never repeat met gods', () => {
  const state = makeState('china', 1);
  const first = encounter(state, 0.8).filter(event => event.type === 'god-encounter');
  assert.deepEqual(first.map(event => event.godId), ['houtu', 'kuafu']);
  assert.equal(processEncounters(state, 0, 0.8, { work: 240 }).filter(event => event.type === 'god-encounter').length, 0);
  state.cycle += 1;
  assert.equal(processEncounters(state, 0, 0.8, { work: 240 }).filter(event => event.type === 'god-encounter').length, 0);
  assert.equal(getGodStatus(state, 'zeus').met, false);
});

test('a return to the prologue after rebirth uses the ordinary 15% encounter', () => {
  const state = makeState();
  state.rebirths = 1;
  const events = processEncounters(state, 0, 0.15, { work: 45 });
  assert.equal(events[0].godId, 'hermes');
  assert.equal(state.godJourney.met.hermes.atRatio, 0.15);
});

test('old first-run Hermes encounters and quest progress survive the delayed threshold', () => {
  const state = makeState();
  state.godJourney = restoreEncounterState({
    met: { hermes: { chapterId: 'prologue', cycle: 0, atRatio: 0.15 } },
    quests: { hermes: { work: 10 } }, triggers: { 'prologue:0:15': true },
  });
  const events = processEncounters(state, 0.5, 0.55, { work: 15 });
  assert.equal(events.some(event => event.type === 'god-encounter'), false);
  assert.equal(getGodStatus(state, 'hermes').status, 'ready');
  assert.equal(claimGodQuest(state, 'hermes'), true);
  state.godJourney = restoreEncounterState(JSON.parse(JSON.stringify(state.godJourney)));
  assert.equal(processEncounters(state, 0, 0.98, { work: 300 }).length, 0);
  assert.equal(claimGodQuest(state, 'hermes'), false);
});

test('first-run encounter and post-meeting quest work agree across large and small steps', () => {
  const large = makeState(), small = makeState();
  const one = processEncounters(large, 0, 0.98, { work: 294, power: 735, seconds: 98 });
  const many = [];
  for (let n = 1; n <= 98; n++) many.push(...processEncounters(small, (n - 1) / 100, n / 100, { work: 3, power: 7.5, seconds: 1 }));
  assert.deepEqual(one.map(event => [event.type, event.godId]), many.map(event => [event.type, event.godId]));
  close(large.godJourney.quests.hermes.work, 129);
  for (const metric of ['work', 'power', 'seconds', 'progress']) close(large.godJourney.quests.hermes[metric], small.godJourney.quests.hermes[metric]);
  assert.equal(large.godJourney.met.hermes.atRatio, 0.55);
});

test('world encounters rotate over unencountered gods across mountains', () => {
  const state = makeState('world', 5);
  let events = encounter(state, 0.8);
  assert.deepEqual(events.filter(event => event.type === 'god-encounter').map(event => event.godId), ['zeus', 'demeter']);
  state.cycle = 6;
  events = encounter(state, 0.8);
  assert.deepEqual(events.filter(event => event.type === 'god-encounter').map(event => event.godId), ['athena', 'hermes']);
  state.cycle = 7;
  assert.equal(encounter(state, 0.8).filter(event => event.type === 'god-encounter').length, 0);
});

test('online small ticks and offline batched movement give equal quest progress and encounters', () => {
  const online = makeState('world', 5);
  const offline = makeState('world', 5);
  const onlineEvents = [];
  for (let step = 1; step <= 100; step += 1) {
    onlineEvents.push(...processEncounters(online, (step - 1) / 100, step / 100, { work: 6, power: 10, seconds: 1 }));
  }
  const offlineEvents = processEncounters(offline, 0, 1, { work: 600, power: 1000, seconds: 100 });
  assert.deepEqual(onlineEvents.map(event => [event.type, event.godId]), offlineEvents.map(event => [event.type, event.godId]));
  for (const id of ['zeus', 'demeter']) {
    for (const key of ['work', 'power', 'seconds', 'progress']) close(online.godJourney.quests[id][key], offline.godJourney.quests[id][key]);
    close(getGodStatus(online, id).progress, getGodStatus(offline, id).progress);
    assert.equal(getGodStatus(online, id).status, getGodStatus(offline, id).status);
  }
});

test('every optional click or purchase task has a fully idle completion route', () => {
  for (const chapterId of ['prologue', 'china', 'world', 'solar', 'imagination']) {
    const state = makeState(chapterId, 20);
    encounter(state, 0.6);
    state.cycle += 1;
    encounter(state, 0.6);
    processEncounters(state, 0.6, 0.9, { work: 1000, power: 1000, clicks: 0, purchases: 0 });
    for (const god of GODS.filter(god => god.regions.includes(chapterId))) {
      assert.equal(getGodStatus(state, god.id).complete, true, `${god.id} must complete while idle`);
      assert.equal(claimGodQuest(state, god.id), true);
    }
  }
});

test('purchase tasks accept purchases and upgrades aliases at zero movement', () => {
  const state = makeState('world', 5);
  encounter(state, 0.6);
  state.cycle += 1;
  encounter(state, 0.15);
  assert.equal(getGodStatus(state, 'athena').met, true);
  processEncounters(state, 0.15, 0.15, { upgrades: 1 });
  assert.equal(getGodStatus(state, 'athena').complete, false);
  processEncounters(state, 0.15, 0.15, { purchases: 1, upgrades: 1 });
  assert.equal(getGodStatus(state, 'athena').complete, true);
  assert.equal(state.godJourney.quests.athena.purchases, 2);
});

test('encounters and unfinished task progress survive rebirth and restore, while boon levels reset', () => {
  const state = makeState();
  encounter(state);
  processEncounters(state, 0.55, 0.6, { work: 15 });
  state.cycle += 1;
  state.chapterId = 'china';
  state.boons.hermes = 0;
  state.godJourney = restoreEncounterState(JSON.parse(JSON.stringify(state.godJourney)));
  processEncounters(state, 0, 0.03, { work: 10 });
  assert.equal(getGodStatus(state, 'hermes').complete, true);
  assert.equal(claimGodQuest(state, 'hermes'), true);
  state.godJourney = restoreEncounterState(JSON.parse(JSON.stringify(state.godJourney)));
  assert.equal(isGodUnlocked(state, 'hermes'), true);
  assert.equal(claimGodQuest(state, 'hermes'), false);
  close(getGodBonuses(state).speed, 1.2);
  // The first reward applies immediately; a later rebirth removes this level,
  // while the claimed quest remains permanently unavailable for another gift.
  state.boons.hermes = 0;
  state.cycle += 1;
  state.godJourney = restoreEncounterState(JSON.parse(JSON.stringify(state.godJourney)));
  assert.equal(claimGodQuest(state, 'hermes'), false);
  assert.equal(getGodBonuses(state).speed, 1);
  assert.ok(getAvailableGods(state).some(god => god.id === 'hermes'));
});

test('legacy purchased boons migrate to unlocked contracts without another quest reward', () => {
  const state = makeState();
  state.godJourney = restoreEncounterState(null, { zeus: 2, hermes: 1, athena: 0, demeter: 3, houtu: 4 });
  for (const id of ['zeus', 'hermes', 'demeter']) {
    assert.equal(getGodStatus(state, id).status, 'unlocked');
    assert.equal(claimGodQuest(state, id), false);
  }
  assert.equal(isGodUnlocked(state, 'athena'), false);
  assert.equal(isGodUnlocked(state, 'houtu'), false);
  assert.equal(state.power, 30);
});

test('restoring a current save never treats unearned boon levels or forged complete flags as unlocks', () => {
  const state = makeState();
  state.boons.zeus = 5;
  state.godJourney = restoreEncounterState({ met: { zeus: true }, quests: { zeus: { complete: true, work: -20, clicks: NaN } } });
  assert.equal(getGodStatus(state, 'zeus').complete, false);
  assert.equal(claimGodQuest(state, 'zeus'), false);
  assert.equal(getGodBonuses(state).click, 1);
  assert.doesNotThrow(() => restoreEncounterState({ unlocked: { hermes: true } }));
  assert.equal(getGodStatus(state, '__proto__').status, 'unknown');
  assert.equal(claimGodQuest(state, '__proto__'), false);
});

test('all ten gods have an observable benefit once unlocked, at bounded levels', () => {
  for (const god of GODS) {
    const state = makeState();
    state.godJourney.unlocked[god.id] = true;
    state.boons[god.id] = 5;
    const bonuses = getGodBonuses(state);
    assert.ok(bonuses.speed > 1 || bonuses.click > 1 || bonuses.income > 1 || bonuses.slopeReduction > 0 || bonuses.ascensionBonus > 0, god.id);
    state.boons[god.id] = 5000;
    assert.deepEqual(getGodBonuses(state), bonuses);
  }
});

test('a migrated in-progress mountain catches missed thresholds at the current position', () => {
  const state = makeState('solar', 13);
  const events = processEncounters(state, 0.7, 0.71, { work: 10, power: 20 });
  assert.deepEqual(events.filter(event => event.type === 'god-encounter').map(event => event.godId), ['helios', 'selene']);
  assert.equal(state.godJourney.met.helios.atRatio, 0.7);
  close(state.godJourney.quests.helios.work, 10);
});

test('late legacy saves meet one earlier-region echo at 90% without receiving its contract', () => {
  const state = makeState('solar', 13);
  state.godJourney = restoreEncounterState(null, { zeus: 0, hermes: 0 });
  const before = processEncounters(state, 0, 0.89, { work: 890, power: 1780 });
  assert.equal(before.some(event => event.revisit), false);
  assert.equal(getGodStatus(state, 'hermes').met, false);
  const echo = processEncounters(state, 0.89, 0.9, { work: 10, power: 20 }).find(event => event.revisit);
  assert.equal(echo.godId, 'hermes');
  assert.equal(echo.type, 'god-encounter');
  assert.equal(state.godJourney.met.hermes.revisit, true);
  assert.equal(getGodStatus(state, 'hermes').progress, 0);
  assert.equal(claimGodQuest(state, 'hermes'), false);
  state.boons.hermes = 5;
  assert.equal(getGodBonuses(state).speed, 1);
  processEncounters(state, 0.9, 0.95, { work: 50 });
  assert.equal(getGodStatus(state, 'hermes').status, 'ready');
  assert.equal(isGodUnlocked(state, 'hermes'), false);
  assert.equal(claimGodQuest(state, 'hermes'), true);
  assert.equal(state.boons.hermes, 1);
  assert.equal(getGodBonuses(state).speed, 1.2);
});

test('an echo is limited to one per mountain, persists across reload, and rotates next mountain', () => {
  const state = makeState('solar', 13);
  const first = processEncounters(state, 0, 0.98, { work: 980, power: 1960 });
  assert.deepEqual(first.filter(event => event.revisit).map(event => event.godId), ['hermes']);
  state.godJourney = restoreEncounterState(JSON.parse(JSON.stringify(state.godJourney)));
  assert.equal(state.godJourney.triggers['solar:13:90'], true);
  assert.equal(state.godJourney.met.hermes.revisit, true);
  assert.equal(processEncounters(state, 0.9, 0.98, { work: 80 }).some(event => event.revisit), false);
  assert.equal(processEncounters(state, 0, 0.98, { work: 980 }).some(event => event.revisit), false);
  state.cycle = 14;
  const next = processEncounters(state, 0, 0.98, { work: 980 });
  assert.deepEqual(next.filter(event => event.revisit).map(event => event.godId), ['houtu']);
});

test('echoes only use earlier chapters, accept currentChapter, and never repeat migrated unlocks', () => {
  const state = makeState();
  delete state.chapterId;
  state.currentChapter = { id: 'china' };
  state.cycle = 2;
  state.godJourney = restoreEncounterState(null, { hermes: 1 });
  const events = processEncounters(state, 0, 0.98, { work: 980 });
  assert.equal(events.some(event => event.revisit), false);
  assert.equal(getGodStatus(state, 'zeus').met, false);
  assert.equal(getGodStatus(state, 'helios').met, false);
  assert.equal(getGodStatus(state, 'morpheus').met, false);
  assert.equal(getGodStatus(state, 'hermes').status, 'unlocked');
});

test('echo progress is identical for offline batches and online segments', () => {
  const offline = makeState('imagination', 18);
  const online = makeState('imagination', 18);
  const large = processEncounters(offline, 0, 0.98, { work: 980, power: 1960 });
  const pieces = [];
  for (let index = 1; index <= 98; index++) pieces.push(...processEncounters(online, (index - 1) / 100, index / 100, { work: 10, power: 20 }));
  assert.deepEqual(large.filter(event => event.revisit).map(event => event.godId), pieces.filter(event => event.revisit).map(event => event.godId));
  close(online.godJourney.quests.hermes.work, offline.godJourney.quests.hermes.work);
  close(online.godJourney.quests.hermes.power, offline.godJourney.quests.hermes.power);
  assert.equal(getGodStatus(online, 'hermes').status, getGodStatus(offline, 'hermes').status);
});
