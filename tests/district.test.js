import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { Color, Raycaster, Vector3 } from 'three';
import { createVesper } from '../vesper.js';
import { makeKit } from '../celShading.js';
import { purchase, streetPlayer } from '../street.js';

test('portrait details sit in front of the coat and muzzle, not buried inside them', () => {
  const { root } = createVesper(makeKit({}));
  root.updateMatrixWorld();
  function surface(x, y) {
    const ray = new Raycaster(new Vector3(x, y, 1), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(root).find(({ object }) => object.material.isMeshToonMaterial);
    return new Color().fromBufferAttribute(hit.object.geometry.attributes.color, hit.face.a).getHex();
  }
  for (const x of [-.044, .044]) assert.equal(surface(x, 1.32), 0xffe6bc, 'shirt beside tie');
  assert.equal(surface(.17, 1.589), 0x170f20, 'upturned corner of the smile');
});

test('Vesper offers a paw and nods once per paid lesson, not per snapshot', () => {
  const kit = makeKit({}), fox = createVesper(kit), other = createVesper(kit);
  const p = { ...streetPlayer(), kind: 0, id: 'guest', x: -6, z: 78, milk: 8 };
  const state = { events: [], serial: 0 };
  const emit = (s, type, player) => s.events.push({ type, player, id: ++s.serial });
  const pose = (t) => {
    fox.update(structuredClone(state), t, 1 / 60, p);
    other.update({}, t, 1 / 60, p);
    return ['paw:1', 'head'].map((name) =>
      fox.root.getObjectByName(name).rotation.x - other.root.getObjectByName(name).rotation.x
    );
  };
  assert.deepEqual(pose(0), [0, 0]);
  assert.ok(purchase(state, p, 0, emit));
  pose(.1);
  const [arm, nod] = pose(.4);
  assert.ok(arm < -.45 && nod > .05, JSON.stringify({ arm, nod }));
  assert.deepEqual(pose(2), [0, 0]);
  assert.ok(!purchase(state, p, 0, emit));
  pose(2.1);
  assert.deepEqual(pose(2.4), [0, 0]);
  assert.ok(purchase(state, p, 1, emit));
  pose(3);
  assert.ok(pose(3.3)[0] < -.45);
});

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
    const fox = get('Vesper');
    const merchant = { position: fox?.position.toArray(), ink: 0, toon: 0, calls: 0 };
    fox?.traverse((o) => {
      if (!o.isMesh) return;
      merchant.calls++;
      if (o.name === 'ink' && o.material.side === T.BackSide && o.geometry === o.parent.geometry)
        merchant.ink++;
      if (o.material.isMeshToonMaterial && o.material.gradientMap?.magFilter === T.NearestFilter)
        merchant.toon++;
    });
    return {
      merchant,
      untouched: original === JSON.stringify(plan),
      hidden,
      restored: get('delivery').visible && get('milk:0').visible,
      surfaces,
      mood: !!scene.fog && !!scene.background && exterior.children.some((o) => o.isLight),
      entry: get('skylight').position.toArray(),
      expected: [hatch.x, hatch.y, hatch.z],
    };
  };
  window.watch = () => {
    const fox = scene.getObjectByName('Vesper'), part = (name) => fox.getObjectByName(name);
    const angles = [], lids = [], ears = [], breaths = [], eyes = [], tails = [];
    for (let frame = 0; frame < 300; frame++) {
      const customer = { x: frame < 150 ? -7 : -5, y: 0, z: 78 };
      district.update({}, frame / 60, 1 / 60, customer, { x: -6, y: 3, z: 84 });
      angles.push(part('head').rotation.y);
      breaths.push(part('trench').scale.y);
      lids.push(part('lids').scale.y);
      eyes.push(part('gaze').position.x);
      ears.push(part('ear:1').rotation.z);
      tails.push(part('tail').rotation.z);
    }
    const span = (values) => Math.max(...values) - Math.min(...values);
    return {
      follows: angles[140] < -.25 && angles[290] > .25,
      breath: span(breaths), blink: span(lids), glance: span(eyes), twitch: span(ears), tail: span(tails),
    };
  };
  window.draw = ([view, fx]) => {
    const { x, y, z1, z2 } = rope;
    const views = {
      spawn: [3.5, 3.8, 84, 3.5, 2, 75],
      truck: [7, 3.4, 74, 0, 1.9, 84],
      cab: [-6, 2.4, 94, 0, 2, 86],
      merchant: [-5, 1.65, 79.8, -6, 1.52, 76],
      portrait: [-5.35, 1.76, 78.65, -6, 1.59, 76],
      roof: [x, y + 3, z1 + 5, x, y + 0.5, z2],
      hatch: [hatch.x + 3, hatch.y + 3, hatch.z + 5, hatch.x, hatch.y + 0.4, hatch.z],
      street: [roof.x, 2, roof.z + roof.d / 2 + 6, roof.x, roof.h * 0.55, roof.z + roof.d / 2],
      skyline: [10, 17, 85, -2, 10, 49],
    };
    const [a, b, c, u, v, w] = views[view];
    camera.fov = view === 'portrait' ? 34 : 60;
    camera.updateProjectionMatrix();
    camera.position.set(a, b, c);
    camera.lookAt(u, v, w);
    if (view === 'portrait' || view === 'merchant') {
      for (let frame = 0; frame < 45; frame++)
        district.update({}, 2.25 + frame / 60, 1 / 60, { x: -6, y: 0, z: 78 }, camera.position);
    }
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
      const pose = await page.evaluate(() => window.watch());
      assert.ok(pose.follows && pose.breath > .005 && pose.blink > .85 && pose.glance > .005 &&
        pose.twitch > .05 && pose.tail > .05, JSON.stringify(pose));
      const { position, ink, toon, calls } = state.merchant;
      assert.deepEqual(position, [-6, 0, 76], 'Vesper stands independently at the counter');
      assert.ok(ink && toon && ink + toon === calls && calls <= 23, JSON.stringify(state.merchant));
      assert.ok(
        state.mood && state.untouched && state.hidden && state.restored && state.surfaces.every(Boolean),
        JSON.stringify(state)
      );
      const capture = out && route === 2 * map;
      for (const view of capture
        ? ['spawn', 'street', 'skyline', 'merchant', 'portrait', 'truck', 'cab', 'roof', 'hatch']
        : ['spawn', 'portrait', 'roof']) {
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
