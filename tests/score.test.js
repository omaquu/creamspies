import test from 'node:test';
import assert from 'node:assert/strict';
import { scorePlan } from '../scorePlan.js';
test('hand-authored point to point journeys, not a reskin', () => {
  const [a, b] = [0, 1].map(scorePlan);
  assert.notDeepEqual(a.platforms, b.platforms);
  for (const plan of [a, b]) {
    assert.ok(plan.platforms.length > 11);
    assert.ok(plan.platforms.at(-1).z < -100);
    assert.ok(plan.platforms.some((o) => o.x >= 8));
    assert.ok(plan.platforms.some((o) => o.y >= 6));
    for (const o of plan.platforms) assert.ok(o.w > 0 && o.d > 0);
  }
  assert.ok(a.platforms.some((o) => o.type === 'lift'));
  assert.ok(b.platforms.filter((o) => o.type === 'car').length > 5);
});
import { startJob, jobTick, jobInit, floorSurface, spotlight, tasks, cue } from '../job.js';
import { newGame, addPlayer, step } from '../gameLogic.js';
const silent = () => {};
function launch(map = 0, coop = false) {
  const s = newGame('host', 0, true);
  s.serialMode = true;
  if (coop) addPlayer(s, 'guest', 1);
  startJob(s, map);
  return s;
}
function tick(s, n = 1, i = {}, other = {}) {
  for (let k = 0; k < n; k++)
    jobTick(s, { host: { ...i, jump: !k && i.jump, use: !k && i.use }, guest: other }, 1 / 60, silent);
}
test('new job launches into a distinct first landing: jumps, safe fall checkpoints and no bypass', () => {
  for (const m of [0, 1]) {
    const s = launch(m),
      p = s.players.host;
    assert.ok(!p.outside && p.y === 5);
    tick(s, 8, { jump: true });
    assert.ok(p.y > 5.65);
    tick(s, 120);
    assert.equal(p.y, 5);
    p.x = 30;
    tick(s, 120);
    assert.ok(Math.abs(p.x) < 1 && s.misses === 1);
    Object.assign(p, tasks[m].at(-1));
    tick(s, 60, { use: true });
    assert.notEqual(s.phase, 'won');
  }
});
import { seals } from '../job.js';
function at(s, n) {
  const p = s.players.host,
    b = floorSurface(s, n);
  Object.assign(p, { x: b.x, z: b.z, y: b.y, vy: 0, grounded: true, standing: n, grace: 0 });
  return p;
}
test('pull in applause, not silence, and use two operators in crew', () => {
  for (const coop of [false, true]) {
    const s = launch(0, coop),
      p = at(s, 2);
    tick(s, 70, { hold: true });
    assert.equal(s.stage, 1);
    s.time = 3.12;
    tick(s, 56, { hold: true });
    if (coop) {
      assert.equal(s.stage, 1);
      Object.assign(s.players.guest, { x: -7, z: -14, y: 6, standing: 2 });
      tick(s, 64, { hold: true }, { hold: true });
    }
    assert.equal(s.stage, 2);
  }
});
test('duck on train; seal requires matching all four marks', () => {
  const s = launch(1),
    p = at(s, 0);
  p.z = -8;
  tick(s, 4, { crouch: true });
  assert.equal(s.misses, 0);
  tick(s);
  assert.equal(s.misses, 1);
  at(s, 4);
  tick(s, 65, { hold: true });
  assert.equal(s.stage, 2);
  assert.ok(p.back); // separate carriage tests cover the route back to the roof
  Object.assign(p, { back: false, roofDone: true });
  at(s, 7).z = -60;
  tick(s, 1, { punch: 2 });
  assert.equal(s.proof, 0);
  for (const n of seals[s.code]) tick(s, 1, { punch: n });
  assert.equal(s.stage, 3);
});
test('lift really carries player and failed escapes have a time limit', () => {
  const s = launch();
  s.stage = 2;
  const p = at(s, 6),
    x = p.x;
  tick(s, 100);
  assert.ok(p.x > x + 3);
  s.stolen = true;
  s.deadline = s.time + 0.4;
  tick(s, 25);
  assert.equal(s.phase, 'busted');
});
import { validSnapshot } from '../snapshots.js';
test('new board enters serial jobs through normal commands; snapshots enforce real plan indices', () => {
  const s = newGame('host', 0, true, true);
  const id = 'cs-ABCDEFGHIJKLMNOP';
  addPlayer(s, id);
  for (const i of [{ use: true }, { map: 1 }, { vote: 0, ready: true }, { launch: true }])
    step(s, { host: i, [id]: i });
  assert.ok(s.job);
  assert.ok(validSnapshot(s, id, 'host'));
  s.players.host.standing = 35;
  assert.ok(!validSnapshot(s, id, 'host'));
});
test('opera pickpocket uses the back of the actual rendered guard', () => {
  const s = launch();
  s.stage = 2;
  s.time = 0.2;
  s.divert = 3;
  const p = at(s, 11);
  p.z = -55.2;
  tick(s, 40, { crouch: true, hold: true });
  assert.equal(s.guards[0].yaw, 0);
  assert.equal(s.stage, 3);
});
import { grade } from '../job.js';
test('clean case ending needs all negatives, including the exposed one', () => {
  const s = launch();
  s.deadline = 34;
  s.taken = [0, 1];
  assert.notEqual(grade(s).rank, 'S');
  s.taken.push(2);
  assert.equal(grade(s).rank, 'S');
  assert.ok(grade(s).full);
  s.misses = 1;
  assert.notEqual(grade(s).rank, 'S');
});
test('the last evidence unlocks Vesper’s extra escape window, never twice', () => {
  const s = launch(1);
  s.players.host.roofDone = true;
  s.taken = [0, 1];
  s.stolen = true;
  s.stage = 4;
  s.deadline = 30;
  const p = at(s, 11);
  p.x = -10;
  p.z = -94;
  tick(s, 8);
  assert.equal(s.taken.length, 3);
  assert.equal(s.deadline, 36);
});
test('Ginger can claw back up after a missed landing; others need a checkpoint', () => {
  for (const kind of [0, 2]) {
    const s = launch(),
      p = s.players.host;
    Object.assign(p, { kind, skills: 1, x: -4.3, y: 4.7, standing: -1, grounded: false, vy: -2 });
    tick(s, 35, { hold: true });
    if (kind === 2) assert.equal(p.y, 5);
    else assert.ok(p.y < 3);
  }
});
test('the result stops time, fires only once and restart returns to the street', () => {
  const s = launch(1);
  s.stage = 4;
  s.stolen = true;
  s.deadline = 28;
  at(s, 13).roofDone = true;
  for (let n = 0; n < 50; n++) step(s, { host: { hold: true } });
  assert.equal(s.phase, 'won');
  assert.equal(s.events.filter((e) => e.type === 'win').length, 1);
  const t = s.time;
  step(s);
  assert.equal(s.time, t);
  step(s, { host: { restart: true } });
  assert.ok(s.serialMode && !s.job && s.phase === 'truck' && s.players.host.outside);
});
import { secrets, goal } from '../job.js';
test('no stale rooftop photos beyond the opera rope; a trailing spy must enter the train at the seal', () => {
  assert.ok(secrets[0].every(([j]) => j <= 11));
  const s = launch(1);
  s.stage = 2;
  const p = at(s, 4);
  assert.equal(goal(s, p).z, -40);
  p.roofDone = true;
  assert.equal(goal(s, p).z, -60);
});
