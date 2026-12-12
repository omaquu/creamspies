import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, score } from '../gameLogic.js';
import { MAPS, ROUTES, at } from '../maps.js';
export function begin(map, route) {
  let s = newGame();
  for (const i of [{ use: true }, { map }, { vote: route }, { ready: true }, { launch: true }])
    step(s, { host: i });
  assert.equal(s.phase, 'heist');
  assert.equal(s.route, route);
  return s;
}
function act(s, id, more = {}) {
  const p = s.players.host;
  const { x, z, y } = at(s, id);
  Object.assign(p, { x, z: id === 'vault' ? z + 1.6 : z, y, vy: 0 });
  step(s, { host: { use: true, ...more } });
}
for (const map of MAPS)
  for (const r of [0, 1, 2])
    test(`${map.name} via ${ROUTES[r].short} gates remain locked until objectives complete`, () => {
      let s = begin(map.id, r);
      const p = s.players.host;
      assert.ok(!s.open.security && !s.open.vault);
      assert.equal(s.lasers.length, map.lasers.length / (r === 1 ? 1 : 2));
      assert.equal(s.presses.length, map.presses.length / (r === 1 ? 1 : 2));
      assert.equal(s.drones.length > 0, r === 2);
      assert.equal(
        s.guards.every((g) => !!g.helmet === (r === 1)),
        true
      );
      act(s, 'vault');
      assert.equal(s.stolen, false);
      act(s, 'security');
      assert.equal(s.open.security, false);
      act(s, 'entry');
      assert.equal(s.stage, 2);
      assert.ok(s.open.entry);
      act(s, map.id ? 'fuse' : 'key');
      assert.equal(s.stage, 3);
      assert.ok(!s.open.security);
      act(s, 'security');
      assert.ok(s.open.security);
      assert.equal(s.open.express, r === 1);
      if (map.id) {
        act(s, 'west');
        assert.ok(!s.open.vault);
        act(s, 'east');
      } else {
        act(s, 'wires');
        assert.ok(p.wiring);
        step(s, { host: { wire: (s.order[0] + 1) % 4 } });
        assert.equal(s.wired, 0);
        assert.ok(!s.open.vault);
        for (let wire of s.order) step(s, { host: { wire } });
        assert.equal(s.wired, 4);
      }
      assert.ok(s.open.vault);
      assert.equal(s.stage, 4);
      act(s, 'vault');
      assert.ok(s.stolen);
      assert.ok(!s.open.vault && s.open.escape && s.open.return);
      assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
      Object.assign(p, { x: 0, z: 16, y: 0 });
      step(s, { host: { use: true } });
      assert.equal(s.phase, 'won');
      assert.equal(score(s).mult, ROUTES[r].mult);
      assert.equal(score(s).cream, 1000);
    });
