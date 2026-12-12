import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeKit } from '../celShading.js';
import { effects } from '../shaders.js';

test('hard toon gradients keep crisp ink, toggling depth restores the same maps', () => {
  const kit = makeKit({});
  for (const bands of [3, 4]) {
    const mat = kit.toon(0xf4ccdd, { bands, rim: true });
    assert.ok(mat.isMeshToonMaterial);
    assert.equal(mat.gradientMap.image.width, bands);
    assert.equal(mat.gradientMap.minFilter, T.NearestFilter);
    const mesh = new T.Mesh(new T.SphereGeometry(), mat);
    kit.ink(mesh);
    assert.equal(mesh.children[0].material.side, T.BackSide);
    const normalMap = new T.Texture(),
      displacementMap = new T.Texture();
    kit.depth(mat, { normalMap, displacementMap });
    const rev = mat.version;
    kit.setDepth(false);
    assert.equal(mat.normalMap, null);
    assert.equal(mat.displacementMap, null);
    assert.ok(mat.version > rev);
    kit.setDepth(true);
    assert.equal(mat.displacementMap, displacementMap);
    assert.equal(mat.normalMap, normalMap);
  }
});
test('time and shader preferences propagate to every procedural FX material', () => {
  const fx = effects();
  fx.update(1.7, false);
  for (const key of ['gold', 'laser', 'holo', 'cone']) {
    assert.ok(fx[key].isShaderMaterial);
    assert.equal(fx[key].uniforms.t.value, 1.7);
    assert.equal(fx[key].uniforms.on.value, 0);
  }
});
