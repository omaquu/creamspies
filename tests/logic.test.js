import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, addPlayer, removePlayer, prompt, score, needle, worldFor } from '../gameLogic.js';
import { MAPS } from '../maps.js';
const tick = (s, i = {}, n = 1) => {
  for (let k = 0; k < n; k++) step(s, { host: i });
};
function launch(map = 0, r = 2) {
  const s = newGame();
  for (const i of [{ use: true }, { map }, { vote: r }, { ready: true }, { launch: true }]) tick(s, i);
  return s;
}
function room(map = 0) {
  const s = launch(map);
  s.guards = [];
  s.cameras = [];
  s.rats = [];
  s.drones = [];
  s.lasers = [];
  s.presses = [];
  s.players.host.grace = 0;
  return s;
}
const place = (p, x, z, y = 0) => Object.assign(p, { x, z, y, vy: 0 });
test('spies and gadgets can use both outer wings and the gallery behind the vault', () => {
  for (const id of [0, 1]) {
    const s = room(id),
      p = place(s.players.host, 0, -53);
    tick(s, { mz: 1 }, 150);
    assert.ok(p.z < -61.5 && p.z >= -62);
    for (const sign of [-1, 1]) {
      place(p, sign * 23, -57);
      tick(s, { mx: sign }, 52);
      assert.ok(Math.abs(p.x) > 27);
      tick(s, { slot: 0, fire: true, tx: 29 * sign, ty: 0, tz: -59 });
      const effect = s.effects.at(-1);
      assert.ok(Math.abs(effect.x - 29 * sign) < 0.01 && effect.z < -58);
      tick(s, { mx: sign }, 190);
      assert.ok(Math.abs(p.x) > 31.5 && Math.abs(p.x) < 32);
    }
  }
});
test('all eight outer overlooks can be climbed, looted and left on foot', () => {
  for (const id of [0, 1]) {
    const m = MAPS[id],
      outer = m.solids.filter((v) => v.type === 'stair' && Math.abs(v.x) > 23);
    assert.equal(outer.length, 4);
    for (const b of outer) {
      const s = room(id),
        p = place(s.players.host, b.x, b.z + b.d / 2 + 0.5);
      const goal = m.loot.findIndex((v) => v.x === p.x && v.y === 3.8 && v.z < b.z && v.z > b.z - 12);
      assert.ok(goal >= 0);
      for (let n = 0; n < 200 && p.z > m.loot[goal].z; n++) tick(s, { mz: 1 });
      assert.equal(p.y, 3.8, JSON.stringify([b, p]));
      assert.ok(s.taken.includes(goal));
      // Drop off the outer lip: the inner lip may lead straight to another bridge.
      tick(s, { mx: Math.sign(b.x) }, 56);
      tick(s, {}, 48);
      assert.ok(Math.abs(p.x) > 29.5 && p.y === 0, JSON.stringify([b, p]));
    }
  }
});
test('vault high routes: five full standing jumps and a continuous factory crossing', () => {
  const s = room(0),
    p = place(s.players.host, 18, -52.2, 3.8);
  for (const x of [13, 5, -3, -11, -19]) {
    // Take off a third of a metre before the near lip, not mid-gap.
    for (let n = 0; n < 75 && p.x > x + 5.4; n++) tick(s, { mx: -1 });
    tick(s, { mx: -1, jump: true });
    tick(s, { mx: -1 }, 44);
    assert.ok(Math.abs(p.x - x) < 1.65 && p.y === 3.8, `missed platform at ${x}: x=${p.x}, y=${p.y}`);
  }
  const f = room(1),
    q = place(f.players.host, 0, -50, 3.8);
  tick(f, { mz: 1 }, 40);
  tick(f, { mx: -1 }, 294);
  assert.ok(q.x < -25 && q.y === 3.8, 'factory bridge must reach the west balcony without a jump');
});
test('the west balcony can drop onto the sewer duct and cross above the rats', () => {
  const s = room(),
    p = place(s.players.host, -21, 0, 3.8);
  tick(s, { mx: 1 }, 36);
  tick(s, {}, 60);
  assert.ok(Math.abs(p.x + 18) < 0.2, 'edge of duct must not block a cat above it');
  assert.equal(p.y, 1.55);
  assert.ok(!p.inVent);
  tick(s, { mx: 1 }, 68);
  assert.equal(p.y, 0);
});
test('closed truck, round planning table and wall rack constrain the lobby before departure', () => {
  let s = newGame(),
    p = s.players.host;
  tick(s, { mz: 1 }, 130);
  assert.ok(p.z > 20);
  place(p, -3, 18);
  assert.match(prompt(s, p), /gadgets/i);
  tick(s, { use: true });
  assert.equal(p.planning, false);
  place(p, 1.9, 19);
  tick(s, { mz: 1 }, 160);
  assert.ok(p.z > 14);
  tick(s, { use: true });
  assert.equal(s.phase, 'truck');
});
test('rough input, duplicate kits, invalid or excessive peers are rejected', () => {
  let s = newGame();
  for (let id of ['__proto__', 'constructor', 'prototype', '']) assert.equal(addPlayer(s, id), undefined);
  addPlayer(s, 'b');
  addPlayer(s, 'c');
  assert.equal(addPlayer(s, 'd'), undefined);
  tick(s, { mx: Infinity, mz: NaN, load: [1, 1, 1], kind: 6 });
  assert.deepEqual(s.players.host.load, [0, 1, 2]);
  assert.equal(s.players.host.kind, 0);
  assert.equal(s.players.host.x, 0);
});
test('closed shutters block jumping, sight and walking, but collapse out of collision when open', () => {
  let s = room(),
    p = place(s.players.host, 0, -3);
  tick(s, { jump: true, mz: 1 }, 45);
  assert.ok(p.z > -5);
  let ray = () => worldFor(s).firstHit({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -8 });
  assert.ok(ray() < 1);
  s.open.entry = true;
  assert.equal(ray(), 1);
  tick(s, { mz: 1 }, 60);
  assert.ok(p.z < -6);
});
test('upper duct needs crouch held to enter; lock posture across grated floor and emerge upright', () => {
  let s = room(1),
    p = place(s.players.host, 12, -5.7);
  s.open.entry = true;
  tick(s, { mz: 1 }, 102);
  assert.ok(p.y === 3.8 && p.z >= -12.25);
  tick(s, { mz: 1, crouch: true }, 70);
  assert.ok(p.grate && p.crouch && p.inVent && p.y === 3.8);
  tick(s, { mz: 1, jump: true }, 70);
  assert.ok(p.z < -16.8 && !p.inVent);
  assert.ok(p.y >= 3.8);
});
test('a roof cat cannot fall through its deck; an agent below the grate can walk beneath', () => {
  let s = room(),
    p = s.players.host;
  tick(s, { mz: 1 }, 55);
  assert.equal(p.y, 3.8);
  assert.ok(p.z > 7);
  place(p, 0, 4);
  tick(s, { mx: 1 }, 31);
  assert.ok(p.x > 2 && !p.inVent && p.y === 0);
});
test('floor-level vent blocks upright traversal; stealth crawl clears it', () => {
  let s = room(),
    p = place(s.players.host, -18, 5);
  tick(s, { mz: 1 }, 45);
  assert.ok(p.z > 2.8);
  tick(s, { mz: 1, crouch: true }, 60);
  assert.ok(p.inVent);
  tick(s, { mz: 1 }, 60);
  assert.ok(!p.inVent && p.z < 0);
});
test('a caught spy gets one timing attempt, then a jam or the 12s solo limit ends a run', () => {
  for (const outcome of ['miss', 'late', 'success']) {
    let s = launch(),
      p = s.players.host;
    p.grace = 0;
    place(p, s.lasers[0].x, s.lasers[0].z);
    tick(s);
    assert.ok(p.jailed);
    if (outcome === 'late') tick(s, {}, 730);
    else {
      if (outcome === 'success') tick(s, {}, 24);
      tick(s, { jump: true });
    }
    if (outcome === 'success') {
      assert.ok(!p.jailed && p.grace > 0);
    } else {
      assert.equal(s.phase, 'busted');
      tick(s, { restart: true });
      assert.equal(s.phase, 'truck');
      assert.equal(s.stolen, false);
    }
  }
});
test('rescue takes two uninterrupted seconds; simultaneous jail and lost last rescuer both end the run', () => {
  let s = room(),
    p = place(s.players.host, 12, 11.9),
    q = addPlayer(s, 'b');
  q.jailed = q.jammed = true;
  tick(s, { hold: true }, 90);
  tick(s);
  assert.equal(p.rescue, 0);
  tick(s, { hold: true }, 119);
  assert.ok(q.jailed);
  tick(s, { hold: true });
  assert.ok(!q.jailed);
  p.jailed = q.jailed = true;
  tick(s);
  assert.equal(s.phase, 'busted');
  s = room();
  addPlayer(s, 'c');
  s.players.host.jammed = s.players.host.jailed = true;
  removePlayer(s, 'c');
  tick(s);
  assert.equal(s.phase, 'busted');
});
test('cheese and milk give 200 only once and only on a matching floor', () => {
  let s = room(1),
    p = s.players.host;
  for (const t of MAPS[1].loot) {
    place(p, t.x, t.z, t.y);
    tick(s);
    tick(s);
  }
  assert.equal(s.taken.length, MAPS[1].loot.length);
  assert.equal(score(s).bonus, s.taken.length * 200);
});
test('alarm expiry ends play and locks the exits even with the prize', () => {
  let s = room();
  s.stolen = true;
  s.deadline = s.time + 0.02;
  s.open.escape = true;
  tick(s, {}, 3);
  assert.equal(s.phase, 'busted');
  assert.equal(s.open.escape, false);
  assert.equal(s.endReason, 'Lockdown');
});
test('team cannot extract with a caged or missing partner', () => {
  let s = room(),
    p = place(s.players.host, 0, 16),
    q = place(addPlayer(s, 'b'), 0, 5);
  s.stolen = true;
  s.deadline = 65;
  tick(s, { use: true });
  assert.equal(s.phase, 'heist');
  q.z = 16;
  q.jailed = true;
  tick(s, { use: true });
  assert.equal(s.phase, 'heist');
  q.jailed = false;
  tick(s, { use: true });
  assert.equal(s.phase, 'won');
});
test('factory generator stair has a usable landing from the main corridor', () => {
  const s = room(1),
    p = place(s.players.host, 1.8, -6.24);
  tick(s, { mx: 1 }, 119);
  assert.ok(Math.abs(p.x - 12) < 0.2);
  tick(s, { mz: 1 }, 70);
  assert.ok(p.y >= 3.75);
});
