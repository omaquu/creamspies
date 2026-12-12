import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createActor } from '../actors.js';

// A renderer-free version of the game's material/outline contract.
function makeKit() {
  const materials = new Map();
  const line = new THREE.MeshBasicMaterial({ color: 0x241527, side: THREE.BackSide });
  return {
    tabby: new THREE.Texture(),
    toon(color, { rim, ...options } = {}) {
      const key = [color, rim, options.map?.uuid, options.emissive, options.emissiveIntensity].join('/');
      if (!materials.has(key)) materials.set(key, new THREE.MeshToonMaterial({ color, ...options }));
      return materials.get(key);
    },
    ink(mesh) {
      mesh.add(new THREE.Mesh(mesh.geometry, line));
      return mesh;
    },
  };
}

function build(kind = 0, kit = makeKit()) {
  const actor = createActor(kind, kit);
  assert.ok(actor.isGroup);
  actor.userData.pose(0);
  return actor;
}
function bounds(actor) {
  actor.updateWorldMatrix(true, false);
  return new THREE.Box3().setFromObject(actor, true);
}

test('Roxie stands on y=0, facing +Z with her ear tips about two units high', () => {
  const actor = build();
  const box = bounds(actor);
  assert.ok(Math.abs(box.min.y) < 0.012, `feet: ${box.min.y}`);
  assert.ok(Math.abs(box.max.y - 2) < 0.11, `ears: ${box.max.y}`);
  assert.ok(actor.getObjectByName('head').getWorldPosition(new THREE.Vector3()).y > 1.25);
  assert.ok(actor.userData.hand.isObject3D);
  assert.equal(actor.getObjectById(actor.userData.hand.id), actor.userData.hand);
});

test('eyes face forward, blink together and follow the head yaw, not the player rig', () => {
  const a = build(),
    head = a.getObjectByName('head');
  const eyes = sidesOf('eye', a);
  assert.ok(eyes.every((e) => bounds(e).min.z > 0.18 && bounds(e).max.z > 0.4));
  assert.ok(bounds(eyes[0]).max.x < 0 && bounds(eyes[1]).min.x > 0);
  const f = () => eyes[0].getWorldPosition(new THREE.Vector3()).z;
  const z = f();
  a.userData.pose(0, { look: 0.44 });
  assert.ok(f() > z);
  assert.ok(head.rotation.y > 0.4 && a.rotation.y === 0);
  let narrowest = 1;
  for (let i = 0; i < 300; i++) {
    a.userData.pose(i / 60);
    narrowest = Math.min(narrowest, eyes[0].scale.y);
    assert.equal(eyes[0].scale.y, eyes[1].scale.y);
  }
  assert.ok(narrowest < 0.15);
});
test('the three spies have distinct, symmetrical optics and coats', () => {
  const kit = makeKit(),
    [roxie, tux, ginger] = [0, 1, 2].map((kind) => build(kind, kit));
  const lenses = (a) => sidesOf('lens', a).map((l) => bounds(l).getCenter(new THREE.Vector3()));
  const aviators = lenses(roxie);
  assert.ok(aviators[0].y > 1.65 && aviators[0].x < 0 && aviators[1].x > 0);
  assert.ok(lenses(tux).every((p) => p.y > 1.4 && p.y < 1.58));
  const has = (a, match) => {
    let found = false;
    a.traverse((o) => {
      if (o.isMesh && match(o.material)) found = true;
    });
    return found;
  };
  assert.ok(has(tux, (m) => m.emissive?.g > 0.55));
  assert.ok(has(ginger, (m) => m.map === kit.tabby));
  assert.equal(
    has(roxie, (m) => m.map === kit.tabby),
    false
  );
});

const world = (node) => node.getWorldPosition(new THREE.Vector3());
test('hero stance, stride, aim, crouch and jump are absolute, with independent effect sockets', () => {
  const kit = makeKit(),
    a = build(0, kit),
    b = build(0, kit);
  const { pose, hand } = a.userData;
  const boots = sidesOf('boot', a),
    head = a.getObjectByName('head');
  const still = world(hand),
    headY = world(head).y,
    span = world(boots[1]).x;
  const root = a.position.set(0.03, 0, -0.2).clone();
  pose(0.5, { hero: true });
  assert.ok(world(hand).y > 1 && world(hand).x < -0.38);
  assert.ok(world(boots[1]).x > span + 0.04);
  assert.ok(still.equals(world(b.userData.hand)));
  const sample = () => {
    a.updateMatrixWorld();
    const matrices = [];
    a.traverse((o) => matrices.push(...o.matrixWorld.elements, o.visible));
    return matrices;
  };
  const hero = sample();
  pose(0.4, { aim: true });
  assert.ok(world(hand).z > still.z + 0.08);
  pose(0.17, { moving: true });
  assert.ok(Math.abs(world(boots[1]).z - world(boots[0]).z) > 0.12);
  pose(0.5, { crouch: true });
  assert.ok(world(head).y < headY - 0.22);
  pose(0.6, { jump: true });
  assert.ok(bounds(boots[0]).min.y > 0.05);
  pose(0.5, { hero: true });
  assert.deepEqual(sample(), hero);
  assert.deepEqual(a.position, root);
});
test('a lifted, animated tail is visible to the side and behind each feline', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    const tail = a.getObjectByName('tail');
    assert.ok(tail);
    const start = bounds(tail);
    assert.ok(start.min.z < -0.48 && start.max.x > 0.53 && start.max.y > 1);
    a.userData.pose(0.7);
    assert.ok(start.max.distanceTo(bounds(tail).max) > 0.025);
  }
});
test('boots and tails clear the ground through the crouching stride', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    for (let frame = 0; frame < 60; frame++) {
      a.userData.pose(frame / 20, { moving: true, crouch: true });
      const min = bounds(a.getObjectByName('tail')).min.y;
      assert.ok(min > 0, `tail ${kind}, frame ${frame}, y=${min}`);
      assert.ok(sidesOf('boot', a).some((boot) => Math.abs(bounds(boot).min.y) < 0.001));
    }
  }
});
test('guard scale and flashlight line up with the scene beam, including during patrol', () => {
  const a = build(3),
    box = bounds(a);
  assert.ok(Math.abs(box.max.y - 2.35) < 0.08 && Math.abs(box.min.y) < 0.012);
  const light = a.getObjectByName('flashlight');
  assert.ok(light);
  const anchor = new THREE.Vector3(-0.48, 1.28, 0.63);
  for (const t of [0, 0.5, 1.2]) {
    a.userData.pose(t, { moving: true, look: -0.4 });
    assert.ok(world(light).distanceTo(anchor) < 0.005);
    assert.ok(light.getWorldDirection(new THREE.Vector3()).z > 0.999);
  }
  a.userData.pose(2, { fallen: true });
  assert.ok(bounds(a).max.y < 1.15);
  a.userData.pose(0);
  assert.ok(bounds(a).max.distanceTo(box.max) < 0.001);
});
test('a fall keeps all four actors near floor level without burying their tails', () => {
  for (const kind of [0, 1, 2, 3]) {
    const a = build(kind);
    for (let frame = 0; frame < 10; frame++) {
      a.userData.pose(frame / 3, { fallen: true });
      const box = bounds(a);
      assert.ok(
        box.min.y >= -0.015 && box.min.y < 0.07 && box.max.y < 1.15,
        `fallen ${kind} y=${box.min.y} to ${box.max.y}`
      );
    }
  }
});
test('closed eyes hide the pupils instead of flattening them into the lash line', () => {
  const a = build(),
    eyes = sidesOf('eye', a);
  a.userData.pose(3.06);
  assert.ok(eyes.every((e) => !e.visible));
  a.userData.pose(3.2);
  assert.ok(eyes.every((e) => e.visible));
});
test('all spies fit under the low vent header when creeping', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    for (const t of [0, 0.28, 0.7, 1.3, 1.55, 2.1]) {
      a.userData.pose(t, { crouch: true, moving: true });
      const box = bounds(a);
      assert.ok(box.max.y < 1.34 && box.min.y >= -0.005, `crouch ${kind} y=${box.min.y} to ${box.max.y}`);
    }
  }
});
test('batched geometry has finite vertices, shadow support and at most 105 visible parts', () => {
  for (const kind of [0, 1, 2, 3]) {
    const a = build(kind);
    a.userData.pose(1, { hero: true });
    let calls = 0;
    a.traverseVisible((node) => {
      if (!node.isMesh) return;
      ++calls;
      if (node.material.side === THREE.BackSide) return;
      assert.ok(node.castShadow && node.receiveShadow);
      for (const attr of Object.values(node.geometry.attributes))
        assert.ok(attr.array.every(Number.isFinite));
    });
    assert.ok(calls <= 105, `${calls} draws for actor ${kind}`);
  }
});
test('repeated guards reuse kit materials without sharing pose state', () => {
  const kit = makeKit();
  const materials = (a) => {
    const set = new Set();
    a.traverse((o) => {
      if (o.isMesh) set.add(o.material);
    });
    return set;
  };
  const a = build(3, kit),
    b = build(3, kit),
    first = materials(a);
  assert.ok([...materials(b)].every((m) => first.has(m)));
  a.userData.pose(0.3, { fallen: true });
  assert.ok(bounds(b).max.y > 2.3);
});
function sidesOf(name, a) {
  const nodes = [-1, 1].map((s) => a.getObjectByName(name + s));
  assert.ok(nodes.every(Boolean), `missing mirrored ${name}`);
  return nodes;
}
test('spy speech opens the mouth below the smile, then returns to the agile idle silhouette', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind),
      mouth = a.getObjectByName('mouth');
    assert.ok(mouth);
    assert.equal(mouth.visible, false);
    const outfit = a.getObjectByName('outfit');
    assert.ok(outfit.scale.x < [1, 0.94, 1.24][kind]);
    a.userData.pose(1, { voice: 0.8 });
    assert.equal(mouth.visible, true);
    const frame = mouth.scale.y;
    a.userData.pose(1.13, { voice: 0.8 });
    assert.notEqual(mouth.scale.y, frame);
    a.userData.pose(1.13);
    assert.equal(mouth.visible, false);
    const eye = a.getObjectByName(kind === 1 ? 'lens1' : 'eye1');
    assert.ok(eye.children.some((m) => m.material?.emissive?.g > 0.4 && m.material.emissive.r < 0.3));
  }
});

test('guard variants swap uniforms, aim up from the grip and nod off without losing the pose', () => {
  const dog = build(3),
    part = (name) => dog.getObjectByName(name),
    pose = dog.userData.pose;
  const torch = part('flashlight'),
    down = world(torch);
  pose(0, { helmet: true, butler: true, raise: 1 });
  assert.ok(part('helmet')?.visible && !part('cap').visible);
  assert.ok(part('monocle')?.visible && part('bow-tie')?.visible);
  assert.ok(world(torch).y > down.y + 0.13 && torch.getWorldDirection(new THREE.Vector3()).y > 0.8);
  assert.ok(part('head').rotation.x < -0.36);
  pose(0.29, { sleep: true });
  assert.ok(part('closed-eyes').visible && !part('eye1').visible);
  assert.ok(part('head').rotation.x > 0.2);
  pose(0);
  assert.ok(!part('helmet').visible && !part('bow-tie').visible && part('cap').visible);
  assert.ok(down.distanceTo(world(torch)) < 1e-6);
});
