import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeKit } from '../celShading.js';
import { stage } from '../stage.js';
import { visuals } from '../visuals.js';
import { Foley } from '../proceduralAudio.js';

test('heist cues have distinct envelopes; casting sleep itself is silent', () => {
  const sound = Object.create(Foley.prototype),
    cues = new Set(),
    events = [];
  sound._burst = (...shape) => events.push(shape);
  sound.play('g3');
  assert.equal(events.length, 0);
  for (const name of [
    'rat',
    'creak',
    'alert',
    'sleep',
    'rage',
    'box',
    'drone',
    'wet',
    'slam',
    'wire',
    'unlock',
    'vote',
    'error',
    'tick',
  ]) {
    events.length = 0;
    sound.play(name);
    assert.ok(events.length, name);
    const envelope = JSON.stringify(events);
    assert.ok(!cues.has(envelope), name);
    cues.add(envelope);
  }
});

// Node exercises the actual scene graph; rasterization is checked in Chrome.
function fixture(t) {
  const prev = globalThis.document;
  t.after(() => {
    if (prev) globalThis.document = prev;
    else delete globalThis.document;
  });
  globalThis.document = {
    createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }),
  };
  const scene = new T.Scene(),
    api = visuals(scene, makeKit({ tabby: new T.Texture(), halo: new T.Texture() }), {});
  const st = { players: {}, guards: [], rats: [], drones: [], tracks: [], effects: [] };
  return {
    scene,
    st,
    api,
    frame: (time = 0, crew) => api.update(st, 'me', 0.05, time, crew, true, 0),
    named: (name) => scene.getObjectByName(name),
  };
}
const guard = (x) => ({ x, z: 0, yaw: 0, mode: 'patrol' });
test('sneak blends without snapping and advances the planted paws by distance travelled', (t) => {
  const { st, named, api } = fixture(t);
  const p = st.players.me = { id: 'me', kind: 0, x: 0, y: 0, z: 0, yaw: 0 };
  const tick = (i) => api.update(st, 'me', 1 / 60, i / 60, null, true, 0);
  tick(0);
  const pos = (name) => named(name).getWorldPosition(new T.Vector3());
  let head = pos('head'), last = pos('paw1');
  p.crouch = true;
  for (let i = 1; i <= 30; i++) {
    tick(i);
    const next = pos('head');
    assert.ok(next.distanceTo(head) < 0.18, `head jumped at frame ${i}`);
    assert.ok(pos('paw1').distanceTo(last) < 0.17, `glove snapped at frame ${i}`);
    head = next;
    last = pos('paw1');
  }
  assert.ok(head.y < 0.8 && last.y < 0.07);
  p.moving = true;
  const slide = [];
  for (let i = 31; i <= 180; i++) {
    p.z -= (i < 110 ? 1.53 : 2.26) / 60;
    tick(i);
    const next = pos('paw1');
    if (i > 75 && last.y < 0.0635 && next.y < 0.0635) slide.push(Math.abs(next.z - last.z));
    last = next;
  }
  assert.ok(slide.length > 50 && Math.max(...slide) < 0.002, `${slide.length} contacts; ${Math.max(...slide)} slip`);
  p.moving = false;
  p.crouch = false;
  for (let i = 181; i <= 220; i++) tick(i);
  assert.ok(pos('head').y > 1.65 && pos('paw1').y > 0.7);
});

test('takeoff tucks the feet, the apex stays airborne, and landing compresses then recovers', (t) => {
  const { st, named, frame } = fixture(t);
  const p = st.players.me = { id: 'me', kind: 1, x: 0, z: 0, y: 0, yaw: 0, vy: 0 };
  frame();
  const hip = () => named('pelvis').position.y;
  const rest = hip();
  p.vy = 6;
  for (let i = 1; i <= 12; i++) {
    p.y = i * (12 - i) / 36;
    p.vy = 6 - i;
    frame(i * 0.05);
    if (i === 6) assert.ok(named('boot1').position.y > 0.14);
  }
  p.vy = 0;
  frame(0.65);
  assert.ok(hip() < rest - 0.1 && named('boot1').position.y < 0.008);
  for (let i = 14; i < 28; i++) frame(i * 0.05);
  assert.ok(Math.abs(hip() - rest) < 0.025);
});

test('rope steps narrow and counterbalance; climbing reaches alternate; scout and hack work at the wrist', (t) => {
  const { st, named, frame } = fixture(t);
  const p = st.players.me = { id: 'me', kind: 1, x: 0, y: 1, z: 0, yaw: 0, rope: true };
  frame();
  const pos = (name) => named(name).position;
  assert.ok(Math.abs(pos('boot1').x) < 0.055 && pos('paw1').x > 0.62);
  p.rope = false;
  p.climbing = true;
  const reaches = [];
  for (let i = 1; i < 32; i++) {
    p.y += 0.07;
    frame(i / 20);
    if (i > 8) reaches.push(pos('paw1').y - pos('paw-1').y);
  }
  assert.ok(Math.min(...reaches) < -0.29 && Math.max(...reaches) > 0.29);
  p.climbing = false;
  for (const mode of ['hack', 'scout']) {
    p[mode] = 0.5;
    for (let i = 32; i < 44; i++) frame(i / 20);
    assert.ok(pos('paw1').distanceTo(pos('paw-1')) < 0.32 && pos('paw1').y > 0.98);
    p[mode] = 0;
  }
});

test('wall contact follows the ladder plane even when the camera turns', (t) => {
  const { st, named, api } = fixture(t);
  const p = st.players.me = { id: 'me', kind: 2, outside: true, x: 0, y: 1, z: 69.25, yaw: 0, climbing: true, wall: 0 };
  for (let i = 0; i < 32; i++) {
    p.y += 0.05;
    api.update(st, 'me', 1 / 60, i / 60, null, true, i * 0.04);
    const near = [-1, 1].map((s) => named('paw' + s).getWorldPosition(new T.Vector3()).z);
    assert.ok(Math.abs(Math.min(...near) - 68.5) < 0.16, `nearest grip ${Math.min(...near)}`);
  }
});

test('outside suppresses interior cast, lights, tracks and live effects but not spies', (t) => {
  const { scene, st, named, frame } = fixture(t);
  const p = st.players.me = { id: 'me', kind: 0, x: 0, y: 0, z: 0, yaw: 0 };
  st.guards = [guard(9)];
  st.rats = [{ ...guard(4), mode: 'snitch' }];
  st.drones = [{ ...guard(1), y: 6 }];
  st.tracks = [{ ...guard(3), life: 3 }];
  st.effects = [{ kind: 3, owner: 'other', id: 8, x: 0, y: 1, z: 0, fromX: 0, fromY: 1, fromZ: 1, age: 0, life: 1 }];
  for (const owner of ['other','me']) for (const outside of [false, true, false]) {
    st.effects[0].owner=owner;
    p.outside = outside;
    frame();
    const visible = new Set();
    scene.traverseVisible((node) => visible.add(node));
    assert.ok(visible.has(named('Roxie')));
    for (const name of ['Security', 'snitch', 'drone', 'pawprint', 'dream'])
      assert.equal(visible.has(named(name)), !outside, name);
    assert.equal(scene.children.some((n) => n.isSpotLight && n.intensity > 0), !outside);
  }
});

test('three shadow slots follow only the nearest awake guards, even when the map empties', (t) => {
  const { scene, st, frame, api } = fixture(t);
  const spots = () => scene.children.filter((n) => n.isSpotLight && n.visible && n.castShadow);
  assert.equal(spots().length, 3);
  st.guards = [11, 2, 6, 9, 16].map(guard);
  st.players.me = { id: 'me', kind: 0, x: 12, y: 0, z: 0, yaw: 0 };
  frame();
  const lights = spots();
  assert.equal(lights.length, 3);
  assert.deepEqual(
    lights.map((n) => Math.floor(n.position.x)).sort((a, b) => a - b),
    [9, 11, 16]
  );
  st.guards[0].mode = 'sleep';
  frame(0.15);
  assert.ok(lights.some((n) => Math.floor(n.position.x) === 6));
  st.guards = [];
  frame(0.25);
  assert.ok(lights.every((n) => n.intensity === 0));
  assert.ok(!scene.children.some((n) => n.visible && n.getObjectByName('Security')));
  api.reset();
  assert.deepEqual(
    spots().map((l) => l.uuid),
    lights.map((l) => l.uuid)
  );
});

test('title poses leave space below the boots for the agent picker across aspect ratios', (t) => {
  const view = { innerWidth: globalThis.innerWidth, innerHeight: globalThis.innerHeight };
  t.after(() => {
    for (const [k, v] of Object.entries(view)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  });
  globalThis.innerHeight = 900;
  globalThis.innerWidth = 1600;
  const preview = stage(makeKit({ tabby: new T.Texture(), halo: new T.Texture() }));
  const { camera, scene } = preview;
  for (const [width, limit] of [
    [1600, 0.84],
    [990, 0.78],
    [675, 0.57],
    [470, 0.57],
  ]) {
    globalThis.innerWidth = width;
    preview.resize();
    camera.updateMatrixWorld();
    for (const [kind, name] of ['Roxie', 'Tux', 'Ginger'].entries()) {
      preview.update(kind, 1, 1, { x: -1 });
      const actor = scene.getObjectByName(name);
      actor.updateMatrixWorld();
      const pt = new T.Vector3();
      let bottom = 0;
      for (const s of [-1, 1])
        actor.getObjectByName('boot' + s).traverseVisible((n) => {
          if (!n.isMesh) return;
          const pos = n.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            pt.fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld).project(camera);
            bottom = Math.max(bottom, (1 - pt.y) * 0.5);
          }
        });
      assert.ok(bottom > 0.5 && bottom < limit, `${width}: ${name} soles at ${bottom}`);
    }
  }
});

test('a patrolling guard has a high shoulder line and a bent torch arm throughout the rush', (t) => {
  const { st, frame, named } = fixture(t);
  st.guards = [{ ...guard(0), mode: 'rage', moving: true }];
  const point = (name) => named(name).getWorldPosition(new T.Vector3());
  for (let i = 0; i < 16; i++) {
    frame(i / 16);
    const shoulder = point('shoulder-1'),
      elbow = point('elbow-1'),
      paw = point('paw-1');
    const rise = point('head').y - shoulder.y;
    assert.ok(rise < 0.5, `head to shoulder: ${rise}`);
    assert.ok(Math.abs(shoulder.distanceTo(elbow) - 0.35) < 0.03);
    assert.ok(Math.abs(elbow.distanceTo(paw) - 0.35) < 0.03);
  }
});

test('inspection warns before the 3s upward beam, then sleep kills the beam', (t) => {
  const { scene, st, frame, named } = fixture(t),
    g = {
      ...guard(2),
      mode: 'inspect',
      helmet: true,
      butler: true,
      inspect: { x: 1, y: 3.8, z: -2, left: 3.6 },
    };
  st.guards = [g];
  frame();
  const active = () => scene.children.find((n) => n.isSpotLight && n.intensity > 0);
  assert.ok(!active());
  g.inspect.left = 3 + 1e-10;
  frame(0.6);
  const source = active(),
    dir = source.target.position.clone().sub(source.position).normalize();
  assert.ok(dir.y > 0.55);
  assert.ok(dir.distanceTo(new T.Vector3(1, 3.8, -2).sub(source.position).normalize()) < 0.001);
  assert.ok(named('monocle').visible && named('helmet').visible);
  assert.ok(named('flashlight').getWorldPosition(new T.Vector3()).distanceTo(source.position) < 0.001);
  g.mode = 'sleep';
  delete g.inspect;
  frame(1);
  assert.ok(!active());
  assert.ok(named('closed-eyes').visible && named('snore')?.visible);
  g.mode = 'rage';
  frame(2);
  assert.ok(!named('snore').visible && active().color.g < 0.35);
});

test('snitch rat scurries, waves a trailing tail, glows and only squeaks during a report', (t) => {
  const { st, frame, named, api } = fixture(t);
  const rat = { x: 2, z: 5, yaw: Math.PI, mode: 'patrol' };
  st.rats = [rat];
  frame();
  const body = named('snitch'),
    tail = named('rat-tail'),
    call = named('squeak');
  assert.ok(body && tail && call);
  assert.ok(!call.visible && new T.Box3().setFromObject(tail).min.z < 4);
  const glow = named('rat-eyes');
  assert.ok(glow.children.some((m) => m.material?.emissiveIntensity > 1));
  const rot = tail.rotation.y,
    y = named('scurry').position.y;
  rat.mode = 'snitch';
  frame(0.17);
  assert.ok(call.visible && rot !== tail.rotation.y && named('scurry').position.y !== y);
  api.reset();
  assert.ok(!body.visible);
  st.rats = [];
  frame(0.19);
  assert.ok(!body.visible);
});

test('drone spins and projects a 2.6m vertical footprint until disabled', (t) => {
  const { st, frame, named } = fixture(t),
    d = { x: 1, y: 5, z: -2, yaw: 1, off: 0 };
  st.drones = [d];
  frame();
  const cone = named('drone-beam'),
    rotor = named('rotor');
  assert.ok(cone && rotor);
  cone.updateWorldMatrix(true, false);
  const bounds = new T.Box3().setFromObject(cone, true);
  assert.ok(Math.abs(bounds.min.y) < 0.06 && Math.abs(bounds.max.x - 3.6) < 0.02);
  const angle = rotor.rotation.y;
  frame(0.1);
  assert.notEqual(rotor.rotation.y, angle);
  d.off = 1;
  frame(0.2);
  assert.ok(!cone.visible);
  st.drones = [];
  frame(0.25);
  assert.ok(!named('drone').visible);
});

test('sleep magic trails the caster with stars and Zs instead of a held object', (t) => {
  const { st, frame, named } = fixture(t);
  st.players.me = { id: 'me', kind: 0, x: 0, y: 0, z: 0, yaw: 0 };
  st.effects = [
    { id: 7, owner: 'me', kind: 3, x: 0, y: 1, z: -5, fromX: 0, fromY: 1, fromZ: 0, age: 0.1, life: 0.5 },
  ];
  frame(0.1);
  assert.ok(!named('pointer').visible);
  const dream = named('dream');
  assert.ok(dream && dream.children.filter((o) => o.isSprite).length >= 4);
  assert.ok(dream.children.some((o) => o.position.z > 2));
  st.effects = [];
  frame(1);
  assert.ok(!dream.visible);
});

test('wet pawprints and box wobble reset without swapping remote voice anchors', (t) => {
  const { st, frame, named, api } = fixture(t),
    peers = new Map(),
    crew = { attach: (id, node) => peers.set(id, node) };
  for (const id of ['a', 'b'])
    st.players[id] = { id, kind: 0, x: 2, y: 0, z: 0, yaw: 0, box: true, moving: true };
  st.tracks = [{ x: 2, z: 3, y: 3.8, yaw: 0, life: 2 }];
  frame(0, crew);
  const a = peers.get('a'),
    box = a.getObjectByName('carton'),
    print = named('pawprint');
  assert.ok(box && print && print.position.y > 3.8);
  const angle = box.rotation.z;
  frame(0.13, crew);
  assert.notEqual(angle, box.rotation.z);
  st.players.a.moving = false;
  st.tracks = [];
  api.reset();
  frame(0.25, crew);
  assert.ok(peers.get('a') === a && !print.visible && box.rotation.z === 0);
});
