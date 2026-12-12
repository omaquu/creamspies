import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../maps.js';
import { destinations, course } from '../navigation.js';
test('route hints lead through the right open shutter and alternate west doors, not the sealed vault', () => {
  for (const m of MAPS) {
    const s = {
      map: m.id,
      phase: 'heist',
      players: {},
      route: 0,
      open: { entry: true, security: true, vault: true },
      stage: 4,
      done: { entry: true, security: true },
    };
    const p = { x: 0, z: 0, y: 0 };
    assert.ok(course(s, p).z < -5);
    p.z = -47;
    s.stolen = true;
    s.open = { entry: true, escape: true, return: true };
    assert.ok(course(s, p).x < -10);
    p.x = -14;
    p.z = -35;
    assert.ok(course(s, p).x < -13);
    p.z = -12;
    assert.equal(course(s, p).x, 0);
    p.z = 4;
    assert.equal(course(s, p).z, 16);
  }
});
test('solo relay route chooses nearer pending switch; map includes both targets', () => {
  const s = {
    phase: 'heist',
    players: {},
    stage: 3,
    done: { entry: true, fuse: true, security: true },
    route: 2,
    map: 1,
    open: { security: true, entry: true },
  };
  const p = { x: 13, z: -27, y: 0 };
  assert.equal(destinations(s, p).length, 2);
  assert.ok(course(s, p).x > 10);
  s.done.east = true;
  assert.ok(destinations(s, p)[0].x < 0);
  assert.equal(course(s, p).x, 9);
  p.x = 8;
  assert.ok(course(s, p).x < 0);
});
