import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, addPlayer, removePlayer, step, worldFor } from '../gameLogic.js';
import { action } from '../campaign.js';
import { districtPlan } from '../street.js';
import { approach } from './approach.mjs';
function room(n = 1) {
  const s = newGame('host', 0, true);
  if (n > 1) addPlayer(s, 'b', 2);
  const all = (i) => step(s, Object.fromEntries(Object.keys(s.players).map((k) => [k, i])));
  all({ use: true });
  all({ map: 0 });
  all({ vote: 2 });
  all({ ready: true });
  all({ launch: true });
  assert.equal(s.phase, 'heist');
  return s;
}
const tick = (s, i, n = 1, j = {}) => {
  while (n--) step(s, { host: i, b: j });
};
test('no instant entry: rooftop is mandatory and reachable on a fresh save', () => {
  const s = room(),
    p = s.players.host;
  assert.ok(p.outside);
  tick(s, { use: true });
  assert.ok(p.outside);
  approach(s, (keys, n) => {
    for (let k = 0; k < n; k++)
      tick(s, {
        mx: +keys.includes('d') - keys.includes('a'),
        mz: +keys.includes('w') - keys.includes('s'),
        hold: keys.includes('e'),
        use: !k && keys.includes('e'),
        jump: !k && keys.includes('Space'),
      });
  });
  assert.equal(p.outside, false);
  assert.equal(p.y, 3.8);
});
test('an untrained spy can walk away from the first roof after falling just past its edge', () => {
  const s = room(),
    p = s.players.host;
  tick(s, { mx: -1 }, 43);
  tick(s, { mz: 1 }, 112);
  tick(s, { hold: true }, 101);
  assert.equal(p.y, districtPlan(s.map, s.route).ladder.h);
  tick(s, { mz: 1 }, 81);
  tick(s, {}, 60);
  assert.equal(p.y, 0);
  const edge = p.z;
  assert.ok(Math.abs(edge - 61.4025) < 1e-6);
  tick(s, { mz: -1 }, 10);
  assert.equal(p.z, edge, 'cannot walk back into the wall');
  tick(s, { mz: 1 }, 6);
  assert.ok(p.z < edge - 0.4, 'can step out of the collision margin');
});
test('Loading dock launch returns a wandering ready crew to their van spawns with gear intact', () => {
  const s = newGame('host', 0, true),
    b = addPlayer(s, 'b', 1),
    c = addPlayer(s, 'c', 2);
  const ready = { use: true, vote: 1, ready: true };
  step(s, { host: { ...ready, map: 0 }, b: { ...ready, load: [5, 6, 7] }, c: ready });
  step(s, { b: { closePlan: true }, c: { closePlan: true } });
  // Walk around the first roof to ground that will be inside the dock route's Exchange.
  tick(s, {}, 118, { mx: 1 });
  tick(s, {}, 309, { mz: 1 });
  tick(s, {}, 49, { mx: 1 });
  assert.ok(b.ready && !b.planning && b.y === 0 && Math.hypot(b.x - 10, b.z - 53) < 0.1);
  b.skills = 1;
  b.milk = 2;
  s.streetTaken.push(0);
  step(s, { b: { scout: true }, c: { jump: true } });
  assert.ok(b.scout && c.vy > 0);
  tick(s, { launch: true });
  assert.equal(s.phase, 'heist');
  assert.equal(s.route, 1);
  assert.deepEqual(Object.values(s.players).map((p) => p.x), [3.5, -3.5, 0]);
  for (const p of Object.values(s.players)) {
    assert.equal(p.z, 78);
    assert.equal(p.y, 0);
    assert.equal(p.vy, 0);
    assert.ok(p.outside && p.grounded && !p.planning && !p.scout && !p.airJump && !p.climbing && !p.rope);
  }
  assert.deepEqual(b.load, [5, 6, 7]);
  assert.deepEqual([b.kind, b.skills, b.milk], [1, 1, 2]);
  assert.deepEqual(s.streetTaken, [0]);
  tick(s, {}, 6, { mz: 1 });
  assert.ok(b.z < 78);
});
test('changing contracts before launch brings an away guest clear of the new roof', () => {
  const s = newGame('host', 0, true),
    b = addPlayer(s, 'b');
  tick(s, { use: true, map: 1 }, 1, { use: true, vote: 0, ready: true });
  tick(s, {}, 1, { closePlan: true });
  Object.assign(b, { x: -13, z: 53 }); // Clear in the creamery, inside the mansion Exchange.
  tick(s, { map: 0 });
  assert.equal(s.map, 0);
  assert.ok(s.players.host.planning && !b.planning && !b.ready);
  assert.deepEqual([b.x, b.y, b.z], [-3.5, 0, 78]);
  tick(s, {}, 1, { use: true });
  assert.ok(b.planning);
});
test('training is character-bound and cannot be purchased remotely', () => {
  const s = newGame('host', 0, true),
    p = s.players.host;
  p.milk = 3;
  tick(s, { buy: 0 });
  assert.equal(p.skills, 0);
  Object.assign(p, { x: -5, z: 76 });
  tick(s, { buy: 0 });
  assert.equal(p.skills, 1);
  tick(s, { kind: 2 });
  assert.equal(p.kind, 0);
});
test('a partner cannot leave the last cat behind by starting a lockdown', () => {
  const s = room(2),
    p = position(s);
  s.stage = 4;
  s.done = { entry: true, key: true, security: true, wires: true };
  s.boss = { dead: true };
  Object.assign(p, { x: 0, y: 0, z: -46.6 });
  assert.equal(action(s, p), '');
});
test('new contracts require a boss before taking the prize', () => {
  const s = room(),
    p = position(s);
  assert.equal(s.boss?.dead, false);
  Object.assign(s, { stage: 4, done: { entry: true, key: true, security: true, wires: true } });
  Object.assign(p, { x: 0, z: -46.6 });
  assert.equal(action(s, p), '');
  s.boss.dead = true;
  assert.equal(action(s, p), 'vault');
});
test('scout controls do not freeze a body inside a laser or floodlight', () => {
  const s = room(),
    p = position(s);
  Object.assign(p, { kind: 1, skills: 1, x: 0, z: -8, grace: 0 });
  s.lasers = [{ x: 0, z: -8, home: -8, y: 0.9, phase: 0, w: 4, d: 0.12, travel: 0, off: 0 }];
  tick(s, { scout: true });
  assert.equal(p.jailed, true);
  assert.equal(p.scout, 0);
  const t = room(),
    q = t.players.host;
  Object.assign(q, { kind: 1, skills: 1, x: 0, z: 53.2, y: 4.95, spot: 0.995 });
  tick(t, { scout: true });
  assert.equal(q.z, 65);
  assert.equal(q.scout, 0);
});
test('after leaving, a teammate can return through the loading gate for a rescue', () => {
  const s = room(2),
    p = position(s);
  Object.assign(s, { stolen: true, deadline: 99 });
  Object.assign(p, { z: 14.8, x: 0 });
  s.players.b.jailed = true;
  s.players.b.outside = false;
  tick(s, {});
  assert.ok(p.outside);
  tick(s, { use: true });
  assert.ok(!p.outside && p.z < 14);
});
function position(s) {
  const p = s.players.host;
  Object.assign(p, { x: -1.6, z: -3.35, outside: false, entered: true });
  s.guards = [];
  s.rats = [];
  s.drones = [];
  return p;
}
test('hack requires uninterrupted hold and a second distinct operator only in co-op', () => {
  const s = room(2),
    p = position(s);
  tick(s, { hold: true }, 240);
  assert.ok(!s.open.entry);
  Object.assign(s.players.b, { x: 4, z: -3.3, outside: false, entered: true });
  tick(s, { hold: true }, 60, { hold: true });
  assert.ok(p.hack > 0);
  tick(s, {}, 1);
  assert.equal(p.hack, 0);
  tick(s, { hold: true }, 220, { hold: true });
  assert.ok(s.open.entry);
  const t = room(2);
  position(t);
  removePlayer(t, 'b');
  tick(t, { hold: true }, 210);
  assert.ok(t.open.entry);
});
test('cut patrol crosses line of sight then expires', () => {
  const s = room(),
    p = position(s);
  Object.assign(p, { x: 1, z: -11 });
  s.guards = [{ x: 1, z: -16, yaw: Math.PI, route: 2, next: 0, stun: 0, mode: 'patrol' }];
  tick(s, { cut: true });
  assert.equal(s.cuts.length, 1);
  const w = worldFor(s),
    a = { x: 1, y: 1, z: -11 },
    b = { x: 1, y: 1, z: -16 };
  assert.ok(w.firstHit(a, b) < 1);
  s.guards = [];
  tick(s, {}, 900);
  assert.equal(w.firstHit(a, b), 1);
});
test('shadow changes guard perception, but close inspection still detects', () => {
  const s = room(),
    p = position(s);
  Object.assign(p, { x: 1, z: -11, grace: 0 });
  s.guards = [{ x: 1, z: -14, yaw: Math.PI, route: 2, next: 0, stun: 0, mode: 'patrol' }];
  s.cameras = [];
  tick(s, { crouch: true });
  assert.equal(p.shadow, true);
  assert.equal(p.exposure, 0);
  s.guards[0].z = -11.7;
  s.guards[0].yaw = Math.PI;
  tick(s, { crouch: true });
  assert.ok(p.exposure > 0);
});
