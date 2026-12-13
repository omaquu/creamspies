import test from 'node:test';
import assert from 'node:assert/strict';
import { rooms, points, solid, walls } from '../wingPlan.js';
test('all rooms connected and every interaction reachable with clearance for paws', () => {
  assert.ok(rooms.length >= 8 && walls.length > 12);
  const seen = new Set(),
    queue = [[10, 5]];
  for (let n = 0; n < queue.length; n++) {
    const [x, z] = queue[n];
    if (seen.has(x + ',' + z) || solid(x, z, 0.44)) continue;
    seen.add(x + ',' + z);
    queue.push([x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]);
  }
  for (const [id, p] of Object.entries(points)) assert.ok(seen.has(p.x + ',' + p.z), id);
});
import { startJob, jobTick } from '../job.js';
function act() {
  const s = { host: 'me', players: { me: { id: 'me', kind: 0, milk: 0 } }, detections: 0, briefTime: 0 };
  startJob(s, 0);
  s.stage = 3;
  s.wing.dark = true;
  const p = s.players.me;
  Object.assign(p, { x: -8, z: -57.6, y: 2, standing: 11, checkpoint: 9, grace: 0 });
  let ev = [];
  function run(n, i = {}) {
    for (let k = 0; k < n; k++) jobTick(s, { me: i }, 1 / 60, (_, type) => ev.push(type));
  }
  return { s, p, run, ev };
}
test('usher faces, follows, stops the spy and arrests instead of a silent meter reset', () => {
  const { s, p, run } = act();
  s.stage = 2;
  s.time = 4;
  p.x = -7;
  p.z = -54;
  run(20);
  assert.equal(s.guards[0].mode, 'chase');
  run(95);
  assert.ok(s.detections > 0 && p.caught > 0);
  run(130);
  assert.equal(p.standing, 9);
});
test('release E suspends the rope descent; E again lowers the cat to the wings', () => {
  const { s, p, run } = act();
  run(38, { hold: true });
  assert.ok(p.back && p.climbing && p.y > 2);
  const before = p.y;
  run(34);
  assert.equal(p.y, before);
  run(190, { hold: true });
  assert.equal(p.y, 0);
  assert.ok(s.wing.dark && !s.wing.muted);
});
import { clearView, moveInside, houseWatch, negativePoints } from '../rooms.js';
test('the third opera negative after cake theft extends the deadline by six seconds only once', () => {
  const { s, p, run } = act();
  run(172, { hold: true });
  s.wing.muted = s.wing.served = true;
  s.taken = [0];
  Object.assign(p, points.cake, { grace: 5 });
  run(45, { hold: true });
  assert.ok(s.stolen);
  const deadline = s.deadline;
  Object.assign(p, negativePoints[0]);
  run(1);
  assert.equal(s.deadline, deadline);
  Object.assign(p, negativePoints[1]);
  run(8);
  assert.deepEqual(s.taken, [0, 1, 2]);
  assert.equal(s.deadline, deadline + 6);
});
test('patrol sees through a door not a wall and makeup calls guards even outside their view', () => {
  const { s, p, run, ev } = act();
  run(172, { hold: true });
  p.grace = 0;
  assert.equal(clearView(s, { x: -5, z: 0 }, { x: -5, z: -6 }), false);
  assert.equal(clearView(s, { x: 0, z: 0 }, { x: 0, z: -5 }), true);
  Object.assign(p, { x: -17, z: -9 });
  const a = s.wing.staff[0];
  for (let n = 0; n < 28; n++) {
    s.time = 2.7;
    p.x = a.x;
    p.z = a.z;
    houseWatch(s, 1 / 60, () => {});
  }
  assert.ok(s.wing.dogs.some((g) => g.mode === 'chase'));
});
test('dinner requires the coat and the tray; crouching spills the food', () => {
  const { s, p, run } = act();
  run(160, { hold: true });
  Object.assign(p, points.kitchen);
  run(55, { hold: true });
  assert.ok(!p.tray);
  Object.assign(p, points.mic);
  run(70, { hold: true });
  assert.equal(s.wing.muted, true);
  Object.assign(p, points.wardrobe);
  run(56, { hold: true });
  assert.ok(p.waiter);
  Object.assign(p, points.kitchen);
  run(56, { hold: true });
  assert.ok(p.tray);
  run(1, { crouch: true });
  assert.ok(!p.tray);
  Object.assign(p, points.service);
  run(55, { hold: true });
  assert.ok(!s.wing.served);
});
test('a held blackout does not make the team invisible forever, three arrests end the job', () => {
  const { s, p, run } = act();
  run(178, { hold: true });
  for (let j = 0; j < 3; j++) {
    const g = s.wing.dogs[0];
    p.x = g.x;
    p.z = g.z;
    p.grace = 0;
    run(3);
    assert.ok(p.caught);
    if (j < 2) run(115);
  }
  assert.equal(s.phase, 'busted');
});
test('a low jump pushes the spy forward in the wings; no clipping through the dressing room wall', () => {
  const { s, p, run } = act();
  run(172, { hold: true });
  Object.assign(p, { x: 10, z: 10, grace: 20 });
  run(1, { jump: true, crouch: true });
  run(20);
  assert.ok(p.y > 0.8 && p.z < 9);
  run(55);
  assert.ok(p.y === 0 && p.z > 2.5 && p.z < 3.6);
});
test('service hall patrol actually gets to the other side of the props', () => {
  const { s, run } = act();
  run(850);
  assert.ok(s.wing.dogs[1].x < 0);
});
test('a witness sends a dog through a real doorway rather than leaving it running into a wall', () => {
  const { s, p, run } = act();
  run(172, { hold: true });
  Object.assign(p, { x: 10, z: 6, grace: 0 });
  const g = s.wing.dogs[0];
  Object.assign(g, { x: 10, z: -1, hot: 5, mode: 'chase', target: 'me', lastX: 10, lastZ: 6 });
  run(150);
  assert.ok(p.caught > 0 || s.detections > 0);
});
