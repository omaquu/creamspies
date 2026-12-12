import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, addPlayer, removePlayer, step, prompt } from '../gameLogic.js';
test('locked doors require actual table access, a host map, individual votes and unanimous readiness', () => {
  let s = newGame(),
    h = s.players.host,
    b = addPlayer(s, 'b', 1),
    c = addPlayer(s, 'c', 2);
  step(s, { host: { use: true } });
  assert.equal(s.phase, 'truck');
  assert.equal(h.planning, true);
  step(s, { host: { map: 1, launch: true }, b: { map: 0 } });
  assert.equal(s.map, 1);
  assert.equal(s.phase, 'truck');
  step(s, { host: { vote: 0, ready: true }, b: { vote: 1, ready: true } });
  assert.equal(b.vote, -1);
  assert.equal(h.ready, true);
  step(s, { b: { use: true }, c: { use: true } });
  step(s, { b: { vote: 1, ready: true }, c: { vote: 1, ready: false } });
  step(s, { host: { launch: true } });
  assert.equal(s.phase, 'truck');
  step(s, { c: { ready: true, launch: true } });
  assert.equal(s.phase, 'truck');
  step(s, { host: { launch: true } });
  assert.equal(s.phase, 'heist');
  assert.equal(s.route, 1);
  assert.equal(s.map, 1);
  assert.equal(s.stage, 1);
  assert.equal(h.x, 18);
  assert.ok(s.open.dock);
  assert.equal(new Set(Object.values(s.players).map((p) => p.x)).size, 3);
});
test('switching maps clears ready votes, tied routes use the host, invalid votes and remote plans cannot launch', () => {
  const s = newGame(),
    p = s.players.host,
    q = addPlayer(s, 'b');
  step(s, { host: { use: true }, b: { use: true } });
  step(s, { host: { map: 0, vote: 1, ready: true }, b: { vote: 2, ready: true } });
  step(s, { host: { map: 1 } });
  assert.ok(!p.ready && !q.ready);
  step(s, { host: { vote: 8, ready: true } });
  assert.equal(p.vote, -1);
  q.z = 15;
  step(s, { b: { vote: 2, ready: true } });
  assert.equal(q.ready, false);
  q.z = 20.8;
  step(s, { b: { use: true } });
  step(s, { host: { vote: 2, ready: true }, b: { vote: 0, ready: true } });
  step(s, { host: { launch: true } });
  assert.equal(s.route, 2);
  assert.equal(p.y, 3.8);
  assert.ok(s.drones.length);
  assert.equal(s.phase, 'heist');
});
