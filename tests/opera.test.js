import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeKit } from '../celShading.js';
import { scorePlan } from '../scorePlan.js';

function distance(root, x, y, z, dx, dy, dz, near = 0) {
  const ray = new T.Raycaster(new T.Vector3(x, y, z), new T.Vector3(dx, dy, dz).normalize(), near);
  return (
    ray.intersectObject(root).find((hit) => hit.object.isMesh && !hit.object.material.transparent)
      ?.distance ?? Infinity
  );
}

test('deep stalls, three occupied tiers around the horseshoe, pendant clear of the pit', async () => {
  const { root } = await theatre([]);
  for (const y of [-1, 5, 11])
    for (const angle of [-2.1, -1.6, -1, 0, 1, 1.6, 2.1]) {
      const r = distance(root, 0, y, -20, Math.sin(angle), 0, Math.cos(angle), 8);
      assert.ok(r > 14 && r < 40, `gallery at ${angle}, height ${y}: ${r}`);
    }
  assert.ok(distance(root, 7, 5, -24, 0, -1, 0) > 6);
  assert.ok(distance(root, 7, 5, -24, 0, -1, 0) < 17);
  assert.ok(distance(root, 0, 0, -17, 0, 1, 0) < 12);
});

test('proscenium frames the scenery; the fly tower opens out to distant roofs', async () => {
  const { root, world } = await theatre(scorePlan(0).platforms);
  for (const x of [-16, 16]) assert.ok(distance(root, x, 7, -39, 0, 0, -1) < 13);
  assert.ok(distance(root, 0, 7, -39, 0, 0, -1) > 16);
  assert.ok(distance(root, 0, 7, -71, 0, 1, 0) < 18);
  assert.ok(distance(root, 0, 7, -105, 0, 1, 0) > 18);
  assert.ok(distance(root, 0, 7, -105, 0, 0, -1) < 85);
  assert.ok(root.background && root.fog);
  assert.ok(root.children.some((node) => node.isDirectionalLight && node.castShadow));
  const before = root.children.length;
  for (const platform of scorePlan(0).platforms) world.update({}, 1, 1 / 60, platform);
  assert.equal(root.children.length, before);
});

test('the chase lens sees the performer across every landing and in transit', async () => {
  const { platforms } = scorePlan(0);
  const { root, world } = await theatre(platforms);
  const obscured = [];
  for (let i = 0; i < platforms.length; i++) {
    const from = platforms[i],
      to = platforms[i + 1] || from;
    for (const t of [0, 0.5]) {
      const { x, y, z } = new T.Vector3().copy(from).lerp(to, t);
      const ray = new T.Raycaster(
        new T.Vector3(x, y + 4, z + 7),
        new T.Vector3(0, -3, -7).normalize(),
        0,
        Math.hypot(3, 7)
      );
      world.update({}, 2, 1 / 60, { x, y, z });
      const hit = ray
        .intersectObject(root)
        .find((h) => h.object.visible && h.object.isMesh && !h.object.material.transparent);
      if (hit) obscured.push([i + t, hit.object.name]);
    }
  }
  assert.deepEqual(obscured, []);
  assert.ok(root.children.filter((o) => o.isMesh).length <= 24, 'static art must be batched');
});

test('private boxes have supports below the playable plane and the terrace rises from a facade', async () => {
  const { root } = await theatre(scorePlan(0).platforms);
  for (const p of scorePlan(0).platforms.filter((p) => p.type === 'box' || p.type === 'roof')) {
    const depth = distance(root, p.x, p.y - 1, p.z, 0, -1, 0);
    assert.ok(depth < 5, `unsupported ${p.type} at ${p.x}, ${p.z}`);
  }
});

const path = [
  ['box', 0, 0, 5, 6, 6],
  ['walk', -5, -12, 6, 3, 10],
  ['rope', -2, -20, 6, 9, 0.6],
  ['rope', 5, -28, 6, 0.6, 10],
  ['lift', 4, -38, 4, 4, 5],
  ['stage', 0, -57, 2, 16, 10],
  ['roof', 0, -96, 7, 9, 12],
].map(([type, x, z, y, w, d]) => Object.freeze({ type, x, z, y, w, d }));

async function theatre(platforms = path) {
  const { buildOpera } = await import('../opera.js');
  const root = new T.Scene();
  const world = buildOpera(root, makeKit({}), { platforms });
  root.updateMatrixWorld(true);
  return { root, world };
}

test('gilt ledges and both orientations of cord meet the score at foot height; lift belongs to the controller', async () => {
  const { root } = await theatre();
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 1.1);
  for (const { type, x, y, z, w, d } of path) {
    for (const u of [-0.49, 0, 0.49])
      for (const v of [-0.49, 0, 0.49]) {
        if (type === 'rope' && (w > d ? v : u)) continue;
        ray.ray.origin.set(x + u * w, y + 1, z + v * d);
        const [hit] = ray.intersectObject(root);
        if (type === 'lift') assert.equal(hit, undefined);
        else assert.ok(hit && Math.abs(hit.point.y - y) < 0.002, `${type} missed at ${u},${v}`);
      }
  }
});
