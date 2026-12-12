import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeKit } from '../celShading.js';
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
