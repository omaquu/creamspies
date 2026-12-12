import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { build } from 'esbuild';

// Exercise the real material pipeline offline without starting a game or writing a build.
function probe(T, maps, makeKit, createPipeline, buildDistrict, districtPlan) {
  const kit = makeKit(maps()),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.047, 220);
  const pipe = createPipeline(
    document.body.appendChild(document.createElement('canvas')),
    scene,
    camera,
    kit
  );
  pipe.resize();
  pipe.renderer.info.autoReset = false;
  const gl = pipe.renderer.getContext();
  const player = { x: 3.5, y: 0, z: 78 };
  let district, roof, rope, hatch;
  window.mount = (map, route) => {
    scene.clear();
    const plan = districtPlan(map, route);
    const original = JSON.stringify(plan);
    const exterior = new T.Scene();
    district = buildDistrict(exterior, kit, plan);
    scene.add(exterior);
    scene.fog = exterior.fog;
    scene.background = exterior.background;
    roof = plan.blocks.find((b) => b.type === 'roof');
    rope = plan.ropes[0];
    hatch = plan.hatch;
    const tick = (streetTaken, x) =>
      district.update({ streetTaken }, 1, 0.016, { ...player, x }, { x, y: 3, z: 84 });
    const get = (name) => scene.getObjectByName(name);
    tick([0], 0);
    const hidden =
      !get('delivery').visible &&
      !get('milk:0').visible &&
      plan.milk.slice(1).every((_, i) => get(`milk:${i + 1}`).visible);
    tick([], player.x);
    scene.updateMatrixWorld(true);
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
    const solid = get('architecture');
    const surfaces = plan.blocks.map((b) => {
      ray.ray.origin.set(b.x, b.h + 0.05, b.z);
      return ray.intersectObject(solid).some((hit) => Math.abs(hit.point.y - b.h) < 0.02);
    });
    return {
      untouched: original === JSON.stringify(plan),
      hidden,
      restored: get('delivery').visible && get('milk:0').visible,
      surfaces,
      mood: !!scene.fog && !!scene.background && exterior.children.some((o) => o.isLight),
      entry: get('skylight').position.toArray(),
      expected: [hatch.x, hatch.y, hatch.z],
    };
  };
  window.draw = ([view, fx]) => {
    const { x, y, z1, z2 } = rope;
    const views = {
      spawn: [3.5, 3.8, 84, 3.5, 2, 75],
      truck: [7, 3.4, 74, 0, 1.9, 84],
      cab: [-6, 2.4, 94, 0, 2, 86],
      merchant: [-5, 1.65, 79.8, -6, 1.52, 76],
      roof: [x, y + 3, z1 + 5, x, y + 0.5, z2],
      hatch: [hatch.x + 3, hatch.y + 3, hatch.z + 5, hatch.x, hatch.y + 0.4, hatch.z],
      street: [roof.x, 2, roof.z + roof.d / 2 + 6, roof.x, roof.h * 0.55, roof.z + roof.d / 2],
      skyline: [10, 17, 85, -2, 10, 49],
    };
    const [a, b, c, u, v, w] = views[view];
    camera.position.set(a, b, c);
    camera.lookAt(u, v, w);
    district.update(
      { streetTaken: [] },
      3,
      1 / 60,
      view === 'cab' ? { x: -5, y: 0, z: 91 } : player,
      camera.position
    );
    pipe.renderer.info.reset();
    kit.setDepth(fx);
    pipe.render(3, fx);
    const px = new Uint8Array(4 * gl.drawingBufferWidth);
    gl.readPixels(
      0,
      Math.floor(gl.drawingBufferHeight / 2),
      gl.drawingBufferWidth,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      px
    );
    const red = px.filter((_, i) => i % 4 === 0);
    const contrast = Math.max(...red) - Math.min(...red);
    return {
      error: gl.getError(),
      alpha: px[3],
      contrast,
      calls: pipe.renderer.info.render.calls,
      triangles: pipe.renderer.info.render.triangles,
    };
  };
}

test('noir district: solid surfaces, pickups, camera clearance and offline WebGL', async () => {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
    import * as T from 'three';
    import {buildDistrict} from './district.js';
    import {districtPlan} from './street.js';
    import {maps} from './proceduralTextures.js';
    import {makeKit,createPipeline} from './celShading.js';
    (${probe.toString()})(T,maps,makeKit,createPipeline,buildDistrict,districtPlan);`,
    },
    bundle: true,
    format: 'iife',
    write: false,
  });
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || 'chrome',
    args: ['--enable-gpu', '--use-angle=d3d11'],
  });
  const out = process.env.DISTRICT_SHOTS,
    errors = [];
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: out ? { width: 1440, height: 810 } : { width: 640, height: 360 },
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.setContent('<style>body{margin:0}canvas{display:block;width:100%;height:100%}</style>');
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const [map, route] of [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
      [1, 2],
    ]) {
      const state = await page.evaluate(([m, r]) => window.mount(m, r), [map, route]);
      assert.deepEqual(state.entry, state.expected);
      assert.ok(
        state.mood && state.untouched && state.hidden && state.restored && state.surfaces.every(Boolean),
        JSON.stringify(state)
      );
      const capture = out && route === 2 * map;
      for (const view of capture
        ? ['spawn', 'street', 'skyline', 'merchant', 'truck', 'cab', 'roof', 'hatch']
        : ['spawn', 'roof']) {
        const stats = await page.evaluate((p) => window.draw(p), [view, view !== 'roof']);
        assert.equal(stats.error, 0);
        assert.ok(
          stats.alpha &&
            stats.contrast > 50 &&
            stats.calls > 20 &&
            stats.calls < 100 &&
            stats.triangles < 250000,
          JSON.stringify(stats)
        );
        if (capture) {
          console.log(map, view, stats);
          await page.screenshot({ path: join(out, `${map}-${view}.png`) });
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
