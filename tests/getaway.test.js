import test from 'node:test';
import assert from 'node:assert/strict';
import { startGetaway, getawayTick, validCart, driveHint, winningInput } from '../getaway.js';

const dt = 1 / 60;
function run() {
  const s = {
    phase: 'heist',
    stage: 4,
    host: 'a',
    time: 87,
    misses: 0,
    players: { a: { id: 'a', kind: 2 }, b: { id: 'b', kind: 0 } },
  };
  const events = [];
  startGetaway(s);
  function tick(a = {}, b = {}) {
    getawayTick(s, { a, b }, dt, (_, type, id, text) => events.push({ type, id, text }));
    assert.ok(validCart(s.cart));
  }
  return { s, events, tick };
}

test('steal starts the host clock; only the driver steers', () => {
  const { s, tick } = run();
  assert.equal(s.alarmAt, 87);
  assert.equal(s.stage, 4);
  assert.equal(s.stolen, true);
  assert.ok(s.deadline > 112);
  assert.equal(s.cart.progress, 0);
  for (let i = 0; i < 30; i++) tick({ mx: -1 }, { mx: 1 });
  assert.ok(s.cart.x < -1 && s.cart.progress > 0);
  assert.ok(Math.abs(s.time - 87.5) < 1e-8);
  assert.ok(Math.abs(s.cart.time - 0.5) < 1e-8);
  assert.match(driveHint(s, s.players.a), /A.*D/);
  assert.match(driveHint(s, s.players.b), /F/);
});

test('passenger cream lands on the floor, trips the pack and recharges once for the crew', () => {
  const { s, events, tick } = run();
  for (let j = 0; j < 140; j++) tick();
  const before = s.cart.gap;
  tick({}, { fire: true });
  assert.equal(events.at(-1)?.type, 'g2');
  assert.equal(events.at(-1).id, 'b');
  assert.equal(s.cart.slip, 0);
  assert.ok(!validCart({ ...s.cart, cream: { x: 0 } }));
  assert.ok(!validCart({ ...s.cart, cream: { ...s.cart.cream, at: Infinity } }));
  const copy = JSON.parse(JSON.stringify(s));
  for (let j = 0; j < 45; j++) {
    tick({ fire: true });
    getawayTick(copy, { a: { fire: true } }, dt, () => {});
  }
  assert.deepEqual(copy, s);
  assert.equal(events.filter((e) => e.type === 'g2').length, 1);
  assert.ok(s.cart.slip > 0 && s.cart.gap > before);
});

test('a perfect driver without cream gets caught', () => {
  const { s, events, tick } = run();
  for (let j = 0; s.phase === 'heist' && j < 2400; j++) tick({ ...winningInput(s), fire: false });
  assert.equal(s.phase, 'busted');
  assert.equal(s.misses, 0);
  assert.match(s.endReason, /cream/);
  assert.equal(events.at(-1).type, 'hit');
});

test('straight-line driver collides and wrecks the trolley even with cream', () => {
  const { s, tick } = run();
  for (let j = 0; s.phase === 'heist' && j < 2200; j++) tick({ fire: !s.cart.cool });
  assert.ok(s.misses >= 2);
  assert.equal(s.phase, 'busted');
});

test('solo driver can react at 200 ms intervals without scraping the gates', () => {
  const { s, tick } = run();
  delete s.players.b;
  for (let j = 0; j < 200 && s.phase === 'heist'; j++) {
    const { mx, fire } = winningInput(s);
    for (let n = 0; n < 12; n++) tick({ mx, fire: n === 0 && fire });
  }
  assert.equal(s.phase, 'won');
  assert.equal(s.misses, 0);
});

test('clean input-only run: slalom, chute, tumble, then exactly one win', () => {
  const { s, events, tick } = run();
  let finish = 0;
  for (let j = 0; j < 2400 && s.phase === 'heist'; j++) {
    const before = JSON.stringify(s),
      i = winningInput(s);
    assert.equal(JSON.stringify(s), before);
    tick(i);
    if (!finish && s.cart.progress === 1) finish = s.cart.time;
  }
  assert.equal(s.phase, 'won');
  assert.ok(finish > 25 && s.escapedIn > finish + 2 && s.time < s.deadline);
  assert.equal(s.misses, 0);
  assert.ok(Object.values(s.players).every((p) => p.escaped));
  assert.ok(events.filter((e) => e.type === 'g2').length < 12);
  tick();
  assert.equal(events.filter((e) => e.type === 'win').length, 1);
});
