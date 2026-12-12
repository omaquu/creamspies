import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, score } from '../gameLogic.js';
import { GADGETS } from '../gadgets.js';
import { MAPS, ROUTES } from '../maps.js';
import { advanceHazards, hazard } from '../campaign.js';
test('hazard windows change by phase and height: duck, jump, or EMP', () => {
  const p = { x: 1, z: 0, y: 0 },
    s = { lasers: [{ x: 1, z: 0, home: 0, travel: 0, phase: 0, w: 4, d: 0.13 }], presses: [], time: 0 };
  advanceHazards(s);
  assert.ok(hazard(s, p));
  p.crouch = true;
  assert.ok(!hazard(s, p));
  s.time = 2.1;
  advanceHazards(s);
  assert.ok(hazard(s, p));
  p.y = 0.6;
  assert.ok(!hazard(s, p));
  p.y = 0;
  s.lasers[0].off = 1;
  assert.ok(!hazard(s, p));
});
test('press warns, strikes, then retracts', () => {
  const p = { x: 1, z: 0, y: 0 },
    s = { lasers: [], presses: [{ x: 1, z: 0, w: 3, d: 2, phase: 0, y: 3.5 }], time: 2, players: {} };
  advanceHazards(s);
  assert.ok(s.presses[0].warning && !hazard(s, p));
  s.time = 3;
  advanceHazards(s);
  assert.ok(hazard(s, p));
  s.time = 4.4;
  advanceHazards(s);
  assert.equal(hazard(s, p), '');
});
test('all three difficulty multipliers apply after time, ghost, and loot', () => {
  for (const [route, r] of ROUTES.entries()) {
    let s = newGame();
    Object.assign(s, { phase: 'won', stolen: true, taken: [0, 1], route, escapedIn: 30 });
    let a = score(s);
    assert.equal(a.bonus, 400);
    assert.equal(a.total, Math.round((1900 + 240) * r.mult));
    s.detections = 1;
    assert.equal(score(s).ghost, 0);
    s.escapedIn = 50;
    assert.ok(score(s).time < a.time);
  }
});
test('vaulting creates a temporary stable platform and gravity resumes at the edge', () => {
  const s = newGame(),
    p = s.players.host;
  s.phase = 'heist';
  const b = MAPS[0].solids.find((o) => o.type === 'crate');
  Object.assign(p, { x: b.x, z: b.z + 2.35 });
  for (let i = 0; i < 60; i++) step(s, { host: { jump: i === 0, mz: i < 33 ? 1 : 0 } });
  assert.equal(p.y, b.h);
  for (let i = 0; i < 60; i++) step(s, { host: { mz: -1 } });
  assert.equal(p.y, 0);
});
