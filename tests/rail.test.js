import test from 'node:test';
import assert from 'node:assert/strict';
import { stops, carBlocked } from '../carriagePlan.js';
test('closed vault actually separates sleeper from roof exit', () => {
  function reach(open) {
    const q = [[0, 0]],
      seen = new Set();
    for (let n = 0; n < q.length; n++) {
      const [x, z] = q[n];
      if (seen.has(x + ',' + z) || carBlocked(x, z, open)) continue;
      seen.add(x + ',' + z);
      q.push([x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]);
    }
    return (p) => seen.has(p.x + ',' + p.z);
  }
  const closed = reach(false),
    open = reach(true);
  assert.ok(closed(stops.uniform) && closed(stops.key) && closed(stops.lock));
  assert.ok(!closed(stops.hatch) && open(stops.hatch));
});
import { startJob, jobTick } from '../job.js';
function ride() {
  const p = { id: 'a', kind: 0, milk: 0 },
    s = { players: { a: p }, host: 'a', briefTime: 0, detections: 0 };
  startJob(s, 1);
  Object.assign(p, { x: 8, z: -40, y: 5.6, standing: 4, checkpoint: 4 });
  function tick(n, i = {}) {
    while (n--) jobTick(s, { a: i }, 1 / 60, () => {});
  }
  tick(65, { hold: true });
  return { p, s, tick };
}
test('inspection, compartment theft and locked hatch cannot be skipped', () => {
  const { p, s, tick } = ride();
  assert.ok(p.back);
  p.z = -10;
  tick(30);
  assert.ok(p.caught || p.z >= -9);
  tick(150);
  Object.assign(p, stops.uniform);
  tick(65, { hold: true });
  assert.ok(p.porter);
  p.z = s.rail.dogs[0].z;
  tick(50, { hold: true });
  assert.ok(p.checked);
  s.rail.dogs[1].z = -25;
  Object.assign(p, stops.lock);
  tick(64, { hold: true });
  assert.ok(!s.rail.open);
  Object.assign(p, stops.key);
  tick(95, { hold: true, crouch: true });
  assert.ok(s.rail.key);
  Object.assign(p, stops.lock);
  tick(64, { hold: true, cut: true });
  assert.ok(s.rail.open);
  Object.assign(p, stops.hatch);
  tick(60, { hold: true });
  assert.equal(p.back, false);
  assert.equal(p.standing, 5);
});
test('leap from four paws has an anticipation phase, carries momentum and lands farther', () => {
  function jump(crouch) {
    const { p, s, tick } = ride();
    Object.assign(p, { back: false, roofDone: true, x: 8, z: -35, y: 5.6, standing: 4, grounded: true });
    tick(1, { jump: true, mz: 1, crouch });
    if (crouch) assert.ok(p.windup > 0);
    tick(2, { mz: 1, crouch });
    tick(65, {});
    assert.equal(p.y, 5.6);
    return -35 - p.z;
  }
  assert.ok(jump(true) > jump(false) + 2);
});
import { streetMove, streetState, streetPlayer } from '../street.js';
import { newGame, addPlayer, step } from '../gameLogic.js';
test('boarding after a teammate recalls the second spy’s active Glasswing', () => {
  const s = newGame('host', 0, true);
  addPlayer(s, 'guest', 1);
  startJob(s, 1);
  s.stage = 2;
  s.players.host.back = true;
  const p = s.players.guest;
  Object.assign(p, { skills: 1, x: 8, z: -40, y: 5.6, standing: 4, checkpoint: 4 });
  jobTick(s, { guest: { scout: true } }, 1 / 60, () => {});
  assert.ok(p.scout > 0);
  jobTick(s, { guest: { hold: true } }, 1 / 60, () => {});
  assert.ok(p.back);
  assert.equal(p.scout, 0);
});
test('four paws leap works on the street and old interiors too', () => {
  const p = streetPlayer(),
    s = { ...streetState(), players: { me: p }, map: 0, route: 1, phase: 'heist' };
  Object.assign(p, { x: 6, z: 77 });
  for (let j = 0; j < 68; j++) streetMove(s, p, { jump: j === 0, crouch: true }, 1 / 60, () => {});
  assert.ok(p.z < 71);
  const st = newGame();
  Object.assign(st, { phase: 'heist', stage: 1 });
  const q = st.players.host;
  Object.assign(q, { x: 29, z: 9 });
  for (let j = 0; j < 68; j++) step(st, { host: { jump: j === 0, crouch: true } });
  assert.ok(q.z < 3);
});
test('each disguised spy must stop at the moving dining inspector to show their badge', () => {
  const { s, p, tick } = ride();
  Object.assign(p, { porter: true, x: 0, z: -10, grace: 0 });
  tick(220, { mz: 1 });
  assert.equal(s.detections, 1);
  assert.ok(!p.checked);
  tick(135);
  assert.ok(p.z > -9);
  const g = s.rail.dogs[0];
  Object.assign(p, { x: 0, z: g.z + 1 });
  tick(55, { hold: true });
  assert.ok(p.checked);
  tick(8, { mz: 1 });
  assert.equal(s.detections, 1);
});
test('dining check, like a uniform, cannot be borrowed from another spy', () => {
  const { p, s, tick } = ride();
  p.porter = true;
  s.rail.key = true;
  s.rail.open = true;
  Object.assign(p, { x: 0, z: -21 });
  tick(2, { hold: true });
  assert.ok(p.caught);
  assert.ok(!p.roofDone);
});
test('arrest counter is not charged by a low signal', () => {
  const { p, s, tick } = ride();
  Object.assign(p, {
    back: false,
    roofDone: true,
    x: 8,
    z: -52,
    y: 6.15,
    standing: 5,
    grounded: true,
    grace: 0,
  });
  tick(1);
  assert.equal(s.detections, 1);
  assert.equal(s.arrests, 0);
});
