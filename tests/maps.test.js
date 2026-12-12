import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, ROUTES } from '../maps.js';
test('each contract has a unique prize, three playable entry points and sealed objective rooms', () => {
  assert.equal(MAPS.length, 2);
  assert.equal(ROUTES.length, 3);
  assert.notEqual(MAPS[0].prize, MAPS[1].prize);
  for (const m of MAPS) {
    assert.equal(m.entries.length, 3);
    assert.equal(m.entries[2].y, 3.8);
    assert.ok(m.solids.length >= 35);
    assert.ok(m.doors.length >= 4);
    assert.ok(m.patrols.length >= 4);
    assert.equal(m.lasers.filter((a) => a.extra).length, m.lasers.filter((a) => !a.extra).length);
    assert.equal(m.presses.filter((a) => a.extra).length, m.presses.filter((a) => !a.extra).length);
    for (const spot of [...m.entries, ...m.stations, ...m.loot]) {
      for (const b of m.solids) {
        if (['walk', 'vent', 'pedestal', 'stair'].includes(b.type)) continue;
        assert.ok(
          Math.abs(spot.x - b.x) > b.w / 2 + 0.34 || Math.abs(spot.z - b.z) > b.d / 2 + 0.34,
          JSON.stringify([spot, b])
        );
      }
    }
    for (const path of m.patrols) {
      for (const [x, z] of path)
        for (const b of m.solids) {
          if (b.type === 'walk' || b.type === 'stair' || b.base) continue;
          assert.ok(
            Math.abs(x - b.x) > b.w / 2 + 0.38 || Math.abs(z - b.z) > b.d / 2 + 0.38,
            JSON.stringify([x, z, b])
          );
        }
    }
  }
});
test('vault west aisle has space to run between tank and column', () => {
  const m = MAPS[0];
  const tank = m.solids.find((b) => b.type === 'vat' && b.x < 0 && b.z < -38 && b.z > -44);
  const pillar = m.solids.find((b) => b.type === 'pillar' && b.x < 0 && b.z === -45);
  assert.ok(tank.z - pillar.z - (tank.d + pillar.d) / 2 >= 1.15);
});
