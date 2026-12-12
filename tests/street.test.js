import test from 'node:test';
import assert from 'node:assert/strict';
import { districtPlan, streetMove, streetPlayer, streetState, purchase, collectMilk } from '../street.js';
import { approach } from './approach.mjs';
import { scout } from '../street.js';
const emit = () => {};
test('Ginger scales a bare facade while others fall; no pulsing E to levitate', () => {
  for (const kind of [0, 1, 2]) {
    const { p, run } = sim(0, 0, kind);
    Object.assign(p, { skills: 1, x: 15, z: 69.9 });
    run({ hold: true }, 72);
    assert.equal(p.y, kind === 2 ? 3.1 : 0);
  }
});
test('Tux flies the camera without moving his body; cooldown prevents relaunch', () => {
  const { s, p } = sim(0, 0, 1);
  p.skills = 1;
  assert.ok(scout(s, p, { scout: true }, 1 / 60, emit));
  for (let i = 0; i < 60; i++) scout(s, p, { mz: 1 }, 1 / 60, emit);
  assert.ok(p.eyeZ < 72);
  assert.equal(p.z, 78);
  assert.ok(!scout(s, p, { scout: true }, 1 / 60, emit));
  assert.ok(!scout(s, p, { scout: true }, 1 / 60, emit));
});
test('a roof lookout punishes loitering, taking the low route buys time', () => {
  const { s, p, run } = sim(0, 2);
  s.detections = 0;
  Object.assign(p, { x: 0, z: 53.2, y: 4.95 });
  run({ crouch: true }, 55);
  assert.equal(s.detections, 0);
  run({}, 45);
  assert.equal(s.detections, 1);
  assert.equal(p.z, 65);
});
test('all six rooftops reachable without buying skills or warping', () => {
  for (let m = 0; m < 2; m++)
    for (let r = 0; r < 3; r++) {
      const { s, p, run, plan } = sim(m, r);
      s.host = 'a';
      s.phase = 'heist';
      approach(s, (keys, n) => {
        for (let k = 0; k < n; k++) {
          s.districtTime += 1 / 60;
          run({
            mx: +keys.includes('d') - keys.includes('a'),
            mz: +keys.includes('w') - keys.includes('s'),
            hold: keys.includes('e'),
            jump: !k && keys.includes('Space'),
          });
        }
      });
      assert.ok(Math.hypot(p.x - plan.hatch.x, p.z - plan.hatch.z) < 1);
    }
});
function sim(map = 0, route = 0, kind = 0) {
  const p = { id: 'a', kind, ...streetPlayer() },
    s = { players: { a: p }, map, route, phase: 'heist', ...streetState() };
  const plan = districtPlan(map, route);
  function run(i, n = 1) {
    while (n--) streetMove(s, p, i, 1 / 60, emit);
  }
  return { p, s, plan, run };
}
test('noir streets lead to six elevated skylights via different buildings and ropes', () => {
  const positions = new Set();
  for (let m = 0; m < 2; m++)
    for (let r = 0; r < 3; r++) {
      const { plan } = sim(m, r);
      assert.ok(plan.blocks.filter((b) => b.type === 'roof').length >= 4);
      assert.ok(plan.ropes.length);
      assert.ok(plan.hatch.y > 6);
      positions.add(JSON.stringify(plan.hatch));
    }
  assert.equal(positions.size, 6);
});
test('standing jump, paid double jump and street-only purchases', () => {
  const { s, p, run } = sim();
  assert.equal(purchase(s, p, 0, emit), false);
  Object.assign(p, { x: -6, z: 76, milk: 4 });
  assert.ok(purchase(s, p, 0, emit));
  const balance = p.milk;
  assert.equal(purchase(s, p, 0, emit), false);
  assert.equal(p.milk, balance);
  run({ jump: true });
  run({}, 20);
  run({ jump: true });
  assert.ok(p.vy > 6);
  run({}, 10);
  run({ jump: true });
  assert.ok(p.vy < 6);
});
