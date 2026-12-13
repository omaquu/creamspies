import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeKit } from '../celShading.js';

const scene = new T.Scene();
const player = new T.Vector3(0, 0, 5);
const { buildWings } = await import('../wingsArt.js');
const art = buildWings(scene, makeKit({}));

test('stage has a pleated downstage curtain and a practical pool of light at the soloist', () => {
  const curtain = scene.getObjectByName('Grand drape');
  const bounds = new T.Box3().setFromObject(curtain);
  assert.ok(bounds.min.z >= 15 && bounds.max.z > bounds.min.z + 0.7);
  assert.ok(bounds.min.x < -9 && bounds.max.x > 9 && bounds.max.y > 6);
  const pool = scene.getObjectByName('Footlights');
  const eye = new T.Vector3(0, 5, -1);
  for (const dark of [false, true, false]) {
    art.update({ wing: { dark } }, 0, 0.016, player, eye);
    assert.equal(pool.visible, !dark);
    assert.ok(new T.Box3().setFromObject(pool).containsPoint(new T.Vector3(0, 1, 9)));
  }
});

test('all rooms have level floors and full-height walls only on solid spans', async () => {
  const { rooms, walls } = await import('../wingPlan.js');
  scene.updateMatrixWorld(true);
  assert.ok(scene.background && scene.fog);
  for (const { x, z, name } of rooms) {
    const ray = new T.Raycaster(new T.Vector3(x, 0.12, z), new T.Vector3(0, -1, 0), 0, 0.13);
    assert.ok(
      ray.intersectObject(scene).some((hit) => Math.abs(hit.point.y) < 0.01),
      name
    );
  }
  for (const { x, z, w, d } of walls) {
    const ray = new T.Raycaster(
      new T.Vector3(x + (w < d ? 1 : 0), 2, z + (w < d ? 0 : -1)),
      new T.Vector3(w < d ? -1 : 0, 0, w < d ? 0 : 1),
      0,
      1.8
    );
    assert.ok(ray.intersectObject(scene).length, `${x},${z}`);
  }
});

test('each planned prop occupies its collider, including the cart, suit stand and console', async () => {
  const { furniture } = await import('../wingPlan.js');
  for (const { x, z, w, d, h, type } of furniture) {
    const prop = scene.children.find((o) => o.name === type && o.position.x === x && o.position.z === z);
    assert.ok(prop, `${type} at ${x}, ${z}`);
    const size = new T.Box3().setFromObject(prop).getSize(new T.Vector3());
    for (const [actual, planned] of [
      [size.x, w],
      [size.z, d],
      [size.y, h],
    ])
      assert.ok(actual >= planned * 0.78 && actual <= planned + 0.32, `${type}: ${actual} vs ${planned}`);
  }
});

test('descent and fuse reach the intended points; the prize leaves an empty platter on theft', async () => {
  const { points } = await import('../wingPlan.js');
  const rope = new T.Box3().setFromObject(scene.getObjectByName('Fly line'));
  for (const y of [0.01, 10.99])
    assert.ok(rope.containsPoint(new T.Vector3(points.rope.x, y, points.rope.z)));
  const fuse = new T.Box3().setFromObject(scene.getObjectByName('House fuse'));
  assert.ok(fuse.distanceToPoint(new T.Vector3(points.breaker.x, 1.3, points.breaker.z)) < 2);
  const cake = scene.getObjectByName('Crème couronne');
  const bounds = new T.Box3().setFromObject(cake);
  assert.ok(bounds.containsPoint(new T.Vector3(points.cake.x, 2, -22.2)) && bounds.min.y >= 1);
  for (const stolen of [false, true, false]) {
    art.update({ stolen, wing: {} }, 0, 0, player, new T.Vector3(0, 5, -1));
    assert.equal(cake.visible, !stolen);
    assert.equal(scene.getObjectByName('Cake stand').visible, true);
  }
});

test('all interaction positions are readable through a full orbit; walls return afterwards', async () => {
  const { points } = await import('../wingPlan.js');
  const hits = [];
  scene.updateMatrixWorld(true);
  for (const { x, z } of [...Object.values(points), { x: -18.5, z: -8 }, { x: 0, z: 13 }, { x: 4, z: -17 }]) {
    const p = new T.Vector3(x, 0, z);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        eye = new T.Vector3(x + 6 * Math.cos(a), 5, z + 6 * Math.sin(a));
      art.update({ wing: {} }, 0, 0, p, eye);
      const meshes = [];
      scene.traverseVisible((o) => {
        if (o.isMesh && !o.material.transparent) meshes.push(o);
      });
      for (const y of [0.22, 1, 1.9]) {
        const dir = new T.Vector3(x, y, z).sub(eye);
        const ray = new T.Raycaster(eye, dir.clone().normalize(), 0, dir.length() - 0.13);
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit) hits.push([x, z, i, y, hit.object.name]);
      }
    }
  }
  assert.deepEqual(hits.slice(0, 4), []);
  art.update({}, 0, 0, player, new T.Vector3(0, 5, -1));
  assert.equal(scene.getObjectByName('Grand drape').visible, true);
});

test('fly tower encloses the high descent, service wing has a loading shutter and laundry plant', () => {
  for (const name of ['Loading dock', 'Laundry drums', 'Fly galleries'])
    assert.ok(scene.getObjectByName(name), name);
  for (const x of [-1, 1]) {
    const ray = new T.Raycaster(new T.Vector3(0, 8, -9), new T.Vector3(x, 0, 0), 22, 38);
    assert.ok(ray.intersectObject(scene.getObjectByName('Fly galleries')).length);
  }
  let count = 0;
  scene.traverse((o) => {
    if (o.isMesh) count++;
  });
  assert.ok(count < 110, `keep scenery batches bounded: ${count}`);
});

test('fly cable is supported by an overhead steel beam', async () => {
  const { points } = await import('../wingPlan.js');
  const ray = new T.Raycaster(
    new T.Vector3(points.rope.x, 11.06, points.rope.z),
    new T.Vector3(0, 1, 0),
    0,
    1
  );
  assert.ok(ray.intersectObject(scene).length);
});
