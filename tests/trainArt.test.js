import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createActor } from '../actors.js';
import { makeKit } from '../celShading.js';
import { carriageWalls, fittings, sealDoor, stops } from '../carriagePlan.js';

import * as art from '../trainArt.js';

const kit = makeKit({});
test('all three spies can put on and shed their tailored disguise without losing their belt key', () => {
  assert.equal(typeof art.porterCoat, 'function');
  for (const kind of [0, 1, 2]) {
    const actor = createActor(kind, kit),
      get = (name) => actor.getObjectByName(name);
    let load;
    for (const [porter, cabinKey] of [
      [true, false],
      [true, true],
      [false, true],
      [false, false],
    ]) {
      actor.userData.pose(0.7, { moving: true, crouch: cabinKey });
      art.porterCoat(actor, kit, { porter, cabinKey });
      assert.equal(get('outfit').visible, !porter);
      assert.equal(get('Bellhop cap').parent, get('head'));
      assert.equal(get('Bellhop cap').visible, porter);
      assert.equal(get('Tailcoat').visible, porter);
      assert.equal(get('Belt key').visible, cabinKey);
      const meshes = actor.getObjectsByProperty('isMesh', true).length;
      load ??= meshes;
      assert.equal(meshes, load);
      actor.updateMatrixWorld();
      const hat = new T.Box3().setFromObject(get('Bellhop cap'));
      assert.ok(hat.min.y > 0.45 && hat.max.y < 2.45);
    }
  }
});

const scene = new T.Scene();
const cars = art.buildCars(scene, kit);
function frame(p, eye, rail = {}, time = 0.25) {
  cars.update({ rail }, time, 0.016, p, eye);
  scene.updateMatrixWorld();
}
test('carriage floor and partitions match the navigation plan and the lens cuts through the vault', () => {
  scene.updateMatrixWorld();
  for (const { x, z } of Object.values(stops)) {
    const ray = new T.Raycaster(new T.Vector3(x, 0.08, z), new T.Vector3(0, -1, 0), 0, 0.09);
    assert.ok(ray.intersectObject(scene).length);
  }
  for (const { x, z, w, d, h } of carriageWalls) {
    const span = scene.children.find(
      (o) => o.name === 'Partition' && o.position.x === x && o.position.z === z
    );
    const b = new T.Box3().setFromObject(span).getSize(new T.Vector3());
    assert.ok(b.x >= w - 0.01 && b.z >= d - 0.01 && b.y >= h - 0.01);
  }
  const door = scene.getObjectByName('Vault door');
  for (const open of [false, true, false]) {
    frame(stops.lock, new T.Vector3(0, 4, -33), { open });
    const bounds = new T.Box3().setFromObject(door);
    assert.equal(bounds.containsPoint(new T.Vector3(0, 1, sealDoor.z)), !open);
    assert.ok(door.visible);
  }
  frame(stops.lock, new T.Vector3(0, 4, -40));
  assert.ok(!door.visible);
});

test('all fittings are in place, the brass key rests on the desk in B until lifted, and the ladder reaches the hatch', () => {
  frame(stops.key, new T.Vector3(3, 4, -23));
  for (const { x, z, type, w, d, h } of fittings) {
    const n = scene.children.find((o) => o.name === type && o.position.x === x && o.position.z === z);
    assert.ok(n, `${type} at ${x}, ${z}`);
    const size = new T.Box3().setFromObject(n).getSize(new T.Vector3());
    assert.ok(size.x >= w * 0.88 && size.z >= d * 0.88 && size.y >= h * 0.88, type);
  }
  const key = scene.getObjectByName('Cabin key'),
    desk = fittings.find((o) => o.type === 'desk');
  const pos = key.getWorldPosition(new T.Vector3());
  assert.ok(Math.abs(pos.x - desk.x) < desk.w / 2 && Math.abs(pos.z - desk.z) < desk.d / 2 && pos.y > desk.h);
  for (const taken of [false, true, false]) {
    frame(stops.key, new T.Vector3(3, 4, -23), { key: taken });
    assert.equal(key.visible, !taken);
  }
  const ladder = new T.Box3().setFromObject(scene.getObjectByName('Roof ladder'));
  assert.ok(
    ladder.min.y < 0.2 &&
      ladder.max.y > 3.4 &&
      ladder.containsPoint(new T.Vector3(stops.hatch.x, 3.4, stops.hatch.z))
  );
});

test('dining party watches a passing spy, the view moves and the spy stays visible through every doorway', () => {
  const heads = scene.getObjectsByProperty('name', 'Diner');
  assert.equal(heads.length, 2 * fittings.filter((f) => f.type === 'seat').length);
  const pane = scene.getObjectByName('Night express');
  frame({ x: 0, z: -12 }, new T.Vector3(0, 4, -8), {}, 1);
  const offset = pane.material.map.offset.x;
  const angles = heads.map((n) => n.rotation.y);
  frame({ x: 0, z: -19 }, new T.Vector3(0, 4, -15), {}, 1);
  assert.ok(heads.some((n, i) => Math.abs(n.rotation.y - angles[i]) > 0.15));
  frame({ x: 0, z: -19 }, new T.Vector3(0, 4, -15), {}, 1.13);
  assert.notEqual(pane.material.map.offset.x, offset);
  for (const p of [{ x: 0, z: -9.8 }, { x: 0, z: -14 }, stops.key, stops.lock, stops.hatch]) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        eye = new T.Vector3(p.x + 4 * Math.sin(a), 4, p.z + 4 * Math.cos(a));
      frame(p, eye, { open: p.z < -38 });
      const dir = new T.Vector3(p.x, 1, p.z).sub(eye);
      const ray = new T.Raycaster(eye, dir.clone().normalize(), 0, dir.length() - 0.08);
      const visible = [];
      scene.traverseVisible((o) => {
        if (o.isMesh && o.name !== 'ink') visible.push(o);
      });
      assert.equal(ray.intersectObjects(visible, false).length, 0, `blocked ${p.x},${p.z}, angle ${i}`);
    }
  }
});

test('ceiling is visible from below, cuts away overhead, and has a real roof opening', () => {
  const ceiling = scene.getObjectByName('Coffered ceiling');
  assert.ok(ceiling);
  frame(stops.hatch, new T.Vector3(0, 4, -42), { open: true });
  for (const z of [-3, -16, -27, -41, stops.hatch.z]) {
    const up = new T.Raycaster(new T.Vector3(0, 2, z), new T.Vector3(0, 1, 0));
    const down = new T.Raycaster(new T.Vector3(0, 5, z), new T.Vector3(0, -1, 0));
    assert.equal(up.intersectObject(ceiling).length > 0, z !== stops.hatch.z);
    assert.equal(down.intersectObject(ceiling).length, 0);
  }
});
