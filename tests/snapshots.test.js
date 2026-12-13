import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, addPlayer, step } from '../gameLogic.js';
import { validSnapshot } from '../snapshots.js';
const h = 'cream-spies-night-v5-XXXX',
  peer = 'cs-ABCDEFGHIJKLMNOP';
test('reject invalid district progress, remote patrol gates and non-finite drone state', () => {
  const s = newGame(h, 0, true);
  addPlayer(s, peer);
  assert.ok(validSnapshot(s, peer, h));
  for (const delta of [
    { boss: { dead: false, listener: { x: 1, y: 0, z: NaN } } },
    { districtTime: NaN },
    { streetTaken: [-1] },
    { cuts: [{ x: 0, z: 0 }] },
    { players: { ...s.players, [peer]: { ...s.players[peer], milk: '5' } } },
    { players: { ...s.players, [peer]: { ...s.players[peer], scout: 3, eyeX: Infinity } } },
  ])
    assert.equal(validSnapshot({ ...s, ...delta }, peer, h), false);
});
test('guests accept host snapshots including real active patrols and completed loadouts', () => {
  let s = newGame(h);
  addPlayer(s, peer);
  assert.ok(validSnapshot(s, peer, h));
  for (const i of [{ use: true }, { map: 1 }, { vote: 2, ready: true }, { launch: true }, {}]) {
    step(s, { [h]: i, [peer]: i });
    assert.ok(validSnapshot(s, peer, h));
  }
  assert.equal(s.phase, 'heist');
});
for (const group of ['lasers', 'presses']) {
  test(`snapshots reject malformed ${group} before rendering or audio`, () => {
    const s = newGame(h);
    addPlayer(s, peer);
    for (const i of [{ use: true }, { map: 0 }, { vote: 1, ready: true }, { launch: true }])
      step(s, { [h]: i, [peer]: i });
    assert.ok(validSnapshot(s, peer, h));
    const hazard = s[group][0];
    const accepts = (fields) => validSnapshot({ ...s, [group]: [{ ...hazard, ...fields }] }, peer, h);
    const numeric = ['w', 'd', 'x', 'y', 'z', 'phase'];
    if (group === 'lasers') numeric.push('off', 'home', 'travel');
    for (const key of numeric)
      for (const value of [undefined, NaN, Infinity, '0'])
        assert.equal(accepts({ [key]: value }), false, `${group}.${key} = ${value}`);
    for (const key of ['w', 'd']) assert.equal(accepts({ [key]: 0 }), false);
    if (group === 'presses') {
      assert.ok(accepts({ warning: true }));
      for (const warning of [undefined, 0, 'false']) assert.equal(accepts({ warning }), false);
    }
  });
}
test('invalid remote display, roster and equipment fields never reach UI or voice', () => {
  const s = newGame(h);
  addPlayer(s, peer);
  for (const field of [
    { map: 3 },
    { route: 77 },
    { host: peer },
    { time: NaN },
    { order: [4] },
    { effects: [{ kind: 32 }] },
    { guards: [null] },
    { open: null },
    { players: { [peer]: s.players[peer] } },
  ])
    assert.equal(validSnapshot({ ...s, ...field }, peer, h), false);
  for (const field of [
    { id: h },
    { kind: -1 },
    { x: Infinity },
    { vote: 3 },
    { cool: null },
    { load: [0, 1, '<script>'] },
  ])
    assert.equal(
      validSnapshot({ ...s, players: { ...s.players, [peer]: { ...s.players[peer], ...field } } }, peer, h),
      false
    );
});
test('new room and escape snapshots rejected before the renderer can dereference forged actors', () => {
  const s = newGame(h, 0, true, true);
  addPlayer(s, peer);
  for (const i of [{ use: true }, { map: 0 }, { vote: 0, ready: true }, { launch: true }])
    step(s, { [h]: i, [peer]: i });
  assert.ok(validSnapshot(s, peer, h));
  for (const delta of [
    { wing: null },
    { cart: {} },
    { wing: { ...s.wing, staff: [null] } },
    { wing: { ...s.wing, dogs: [{ x: NaN }] } },
  ])
    assert.equal(validSnapshot({ ...s, ...delta }, peer, h), false);
});
test('legacy lobbies cannot trigger a trolley or interiors via extraneous fields', () => {
  const s = newGame(h);
  addPlayer(s, peer);
  assert.ok(validSnapshot(s, peer, h));
  assert.ok(!validSnapshot({ ...s, cart: {} }, peer, h));
  s.players[peer].back = true;
  assert.ok(!validSnapshot(s, peer, h));
});
