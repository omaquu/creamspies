import test from 'node:test';
import assert from 'node:assert/strict';
import { renderVoice, phraseAt, sampleRate } from '../aria.js';
import * as T from 'three';
import { makeKit } from '../celShading.js';
import { createActor } from '../actors.js';
import { buildEnsemble, dressWaiter } from '../ensemble.js';

test('all disguises are reversible, cached and keep the tray level while moving', () => {
  const kit = makeKit({ tabby: null });
  for (const kind of [0, 1, 2]) {
    const actor = createActor(kind, kit),
      get = (n) => actor.getObjectByName(n);
    const uniform = { waiter: true, tray: true };
    const normal = get('outfit').children[0];
    actor.userData.pose(0.7, { moving: true });
    dressWaiter(actor, kit, uniform);
    const tray = get('silver-service'),
      before = tray.position.clone();
    assert.ok(tray.visible && get('dinner-jacket').visible && !normal.visible);
    for (let i = 0; i < 20; i++) dressWaiter(actor, kit, uniform);
    assert.equal(get('silver-service'), tray);
    assert.ok(before.equals(tray.position));
    actor.userData.pose(1.7, { moving: true, crouch: true });
    dressWaiter(actor, kit, uniform);
    assert.ok(tray.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion()) < 1e-5);
    dressWaiter(actor, kit, { waiter: true });
    assert.ok(!tray.visible);
    dressWaiter(actor, kit, {});
    assert.ok(!get('dinner-jacket').visible && normal.visible);
  }
});

test('spotlight, microphone, singing and staff respect the two stage plans', () => {
  const kit = makeKit({}),
    staff = ['singer', 'makeup', 'steward'].map((role, i) => ({
      role,
      x: 2 + i,
      z: 4,
      yaw: (i * Math.PI) / 2,
    }));
  for (const balcony of [true, false]) {
    const scene = new T.Scene(),
      cast = buildEnsemble(scene, kit, balcony),
      wing = { staff };
    const get = (n) => scene.getObjectByName(n);
    cast.update({ wing }, 0.7, 0.016);
    assert.deepEqual(
      get('soprano').getWorldPosition(new T.Vector3()).toArray(),
      balcony ? [0, 2, -54] : [0, 0, 9]
    );
    assert.ok(get('ribbon-mic') && get('followspot').intensity > 0);
    assert.ok(get('aria-mouth').scale.y > 0.35);
    const capsule = get('grille').getWorldPosition(new T.Vector3()),
      mouth = get('aria-mouth').getWorldPosition(new T.Vector3());
    assert.ok(
      capsule.y < mouth.y - 0.035 && capsule.x > mouth.x + 0.25,
      'keep the microphone clear of the lips'
    );
    for (const { role, x, z, yaw } of staff) {
      if (balcony) assert.equal(get(role), undefined);
      else {
        assert.deepEqual(get(role).position.toArray(), [x, 0, z]);
        assert.ok(
          get(role)
            .getWorldDirection(new T.Vector3())
            .distanceTo(new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw))) < 1e-6
        );
      }
    }
    cast.update({ wing: { dark: true, muted: true, staff: [] } }, 1.2, 0.016);
    assert.equal(get('followspot').intensity, 0);
    assert.ok(get('aria-mouth').scale.y < 0.2);
    assert.ok(!get('makeup')?.visible);
  }
});

test('aria: pitched A4 with vibrato, vowel changes, breathing and a higher reprise', () => {
  const pcm = renderVoice(),
    duration = pcm.length / sampleRate;
  let energy = 0,
    peak = 0;
  for (const x of pcm) {
    energy += x * x;
    peak = Math.max(peak, Math.abs(x));
  }
  assert.ok(peak < 1 && energy / pcm.length > 0.002);
  const pitches = [];
  // Estimate the period from the actual samples, rather than a note event.
  for (let t = 0.3; t < 1.3; t += 0.03) {
    const start = Math.round(t * sampleRate);
    let best = Infinity,
      lag;
    for (let j = 45; j <= 65; j++) {
      let d = 0;
      for (let i = start; i < start + 480; i++) d += (pcm[i] - pcm[i + j]) ** 2;
      if (d < best) {
        best = d;
        lag = j;
      }
    }
    pitches.push(sampleRate / lag);
  }
  assert.ok(Math.abs(pitches.reduce((x, y) => x + y) / pitches.length - 440) < 4);
  assert.ok(Math.max(...pitches) - Math.min(...pitches) > 11);
  const samples = Array.from({ length: 500 }, (_, i) => phraseAt((duration * i) / 500));
  assert.ok(samples.some((x) => x.hz > 800 && x.jaw > 0.65));
  assert.ok(samples.some((x) => !x.jaw));
  assert.ok(new Set(samples.map((x) => x.vowel)).size >= 4);
  assert.ok(Math.abs(phraseAt(duration + 0.5).hz - phraseAt(0.5).hz) < 0.1);
});
