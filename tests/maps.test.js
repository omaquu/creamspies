import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, ROUTES } from '../maps.js';
test('expanded wings are part of every room, with broad shutters and no skips around locked doors', () => {
  for (const m of MAPS) {
    assert.ok(m.halfWidth >= 32 && m.north <= -62, 'larger footprint');
    for (const z of [-5, -20, -38]) {
      const pieces = [
        ...m.solids.filter((v) => v.type === 'wall' && v.z === z),
        ...m.doors.filter((v) => v.z === z),
      ];
      for (let x = -m.halfWidth; x <= m.halfWidth; x += 0.1)
        assert.ok(pieces.some((o) => Math.abs(x - o.x) <= o.w / 2 + 0.001));
    }
    assert.ok(m.doors.every((d) => d.w >= 6));
    assert.ok(m.doors.filter((d) => ['vault', 'entry', 'security'].includes(d.id)).every((d) => d.w >= 8));
  }
});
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
test('galleries open into the main lanes; ledges, stairs and loot draw players into every wing', () => {
  for (const m of MAPS) {
    for (const [front, back] of [
      [14, -5],
      [-5, -20],
      [-20, -38],
      [-38, -62],
    ]) {
      const inWing = (o) => Math.abs(o.x) >= 23 && o.z < front && o.z > back;
      assert.ok(
        m.solids.some((o) => o.type === 'stair' && inWing(o)),
        `stairs ${front}`
      );
      assert.ok(m.loot.some((o) => o.y > 0 && inWing(o)));
    }
    assert.ok(
      !m.solids.some((o) => o.type === 'wall' && o.d > 2 && Math.abs(o.x) < 14),
      'no full-height partitions in the main aisle'
    );
    assert.ok(m.solids.filter((o) => o.type === 'walk' && o.w > 8).length >= 4);
    assert.ok(m.solids.every((o) => o.type !== 'vent' || o.w >= 3.5));
  }
});
test('vault west aisle has space to run between tank and column', () => {
  const m = MAPS[0];
  const tank = m.solids.find((b) => b.type === 'vat' && b.x < 0 && b.z < -38 && b.z > -44);
  const pillar = m.solids.find((b) => b.type === 'pillar' && b.x < 0 && b.z === -45);
  assert.ok(tank.z - pillar.z - (tank.d + pillar.d) / 2 >= 1.15);
});
