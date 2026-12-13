import test from 'node:test';
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeKit } from '../celShading.js';
import { scorePlan } from '../scorePlan.js';
import { buildExpress } from '../express.js';

test('each carriage has a glazed saloon above its bogies, and the engine extends past the last deck', () => {
  const scene = new T.Scene(), plan = scorePlan(1);
  buildExpress(scene, makeKit({}), plan);
  scene.updateMatrixWorld(true);
  const side = new T.Raycaster(new T.Vector3(), new T.Vector3(1, 0, 0), 0, 4);
  for (const { type, x, y, z, w, d } of plan.platforms) {
    if (!['car', 'roof', 'stage'].includes(type)) continue;
    side.ray.origin.set(x - w / 2 - 1, 0.8, z + d / 2 - 1.4);
    assert.ok(side.intersectObject(scene).length, `bogie at ${z}`);
    side.ray.origin.set(x - w / 2 - 1, y - 1.5, type === 'stage' ? z - d / 2 - 2 : z + 1);
    const hits = side.intersectObject(scene);
    assert.ok(hits.length, `body at ${z}`);
    if (type !== 'stage') assert.ok(hits.some(h => h.object.material.isMeshBasicMaterial), `glass at ${z}`);
  }
});

test('trestle moves past stationary trains; the shadow frustum tracks the chase, away from struts', () => {
  const scene = new T.Scene(), plan = scorePlan(1);
  const game = buildExpress(scene, makeKit({}), plan);
  const sleeper = new T.Raycaster(new T.Vector3(0, 0.6, 0), new T.Vector3(0, -1, 0), 0, 1);
  function beamZ(t) {
    game.update({}, t, 1 / 60, plan.platforms[0]);
    scene.updateMatrixWorld(true);
    const beam = sleeper.intersectObject(scene).find(hit => hit.object.isInstancedMesh);
    assert.ok(beam, 'ties below the carriage');
    const m = new T.Matrix4();
    beam.object.getMatrixAt(beam.instanceId, m);
    return () => new T.Vector3().setFromMatrixPosition(m).applyMatrix4(beam.object.matrixWorld).z;
  }
  const location = beamZ(0), start = location();
  game.update({}, 0.15, 1 / 60, plan.platforms[0]);
  scene.updateMatrixWorld(true);
  assert.ok(location() > start + 1);
  const key = scene.children.find(o => o.isDirectionalLight && o.castShadow);
  assert.ok(key);
  const ray = new T.Raycaster();
  for (const p of plan.platforms) {
    for (const t of [0, 0.33, 1.8, 320.6]) {
      game.update({}, t, 1 / 60, p);
      scene.updateMatrixWorld(true);
      assert.ok(Math.abs(key.target.position.z - p.z) < 10);
      const target = new T.Vector3(p.x, p.y + 1, p.z);
      const eye = new T.Vector3(p.x, p.y + 4, p.z + 7);
      ray.far = eye.distanceTo(target);
      ray.set(eye, target.sub(eye).normalize());
      assert.equal(ray.intersectObject(scene).length, 0, `blocking chase camera at ${p.z}`);
      if (Math.abs(p.x) === 8) {
        const sign = Math.sign(p.x);
        ray.ray.origin.set(p.x + sign * (p.w / 2 + 5.9), p.y + 3.8, p.z);
        ray.ray.direction.set(-sign * 6.14, -2.7, 0).normalize();
        ray.far = 6.7;
        assert.equal(ray.intersectObject(scene).length, 0, `blocking side jump at ${p.z}, t=${t}`);
      }
    }
  }
});

test('clock face and suspension bridge stand out in front of the painted skyline with parallax', () => {
  const scene = new T.Scene(), plan = scorePlan(1);
  const game = buildExpress(scene, makeKit({}), plan);
  const clock = scene.getObjectByName('clock tower'), bridge = scene.getObjectByName('suspension bridge');
  assert.ok(clock && bridge);
  let first;
  for (const p of [plan.platforms[0], plan.platforms.at(-1)]) {
    game.update({}, 0, 0, p);
    scene.updateMatrixWorld(true);
    const left = new T.Box3().setFromObject(clock), right = new T.Box3().setFromObject(bridge);
    assert.ok(left.max.x < -12 && right.min.x > 12);
    assert.ok(left.max.y > 18 && right.max.y > 13);
    assert.ok(left.max.z < p.z - 34 && right.max.z < p.z - 34);
    if (first) assert.ok(left.max.z < first.z && left.max.z - p.z > first.depth);
    first = { z: left.max.z, depth: left.max.z - p.z };
  }
});

test('the high wire ends in a brass footing on the lower roof instead of floating above it', () => {
  const scene = new T.Scene(), plan = scorePlan(1);
  buildExpress(scene, makeKit({}), plan);
  scene.updateMatrixWorld(true);
  const { x, y, z, w } = plan.platforms.find(p => p.type === 'rope');
  const ray = new T.Raycaster(new T.Vector3(x - w / 2 + 0.1, y - 0.43, z + 0.5), new T.Vector3(0, 0, -1), 0, 1);
  assert.ok(ray.intersectObject(scene).length);
});

// Probe the playable surface, not the decorative fascia or the scene's bounding box.
function landings(T, scene, platforms) {
  scene.updateMatrixWorld(true);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 4.1);
  const errors = [];
  for (const { type, x, y, z, w, d } of platforms) {
    const rope = type === 'rope';
    for (const i of [-0.48, 0, 0.48]) for (const j of [-0.48, 0, 0.48]) {
      if (rope && (d > w ? i : j)) continue;
      ray.ray.origin.set(x + i * w, y + 4, z + j * d);
      const hit = ray.intersectObject(scene)[0];
      if (type === 'lift' ? hit : !hit || Math.abs(hit.point.y - y) > 0.024)
        errors.push({ type, z, i, j, expected: y, actual: hit?.point.y });
    }
  }
  return errors;
}

test('all landing types match their plan footprints, with no solid props overhead or duplicate lift', () => {
  const platforms = ['car', 'walk', 'rope', 'roof', 'lift', 'stage'].map((type, i) =>
    Object.freeze({ type, x: i === 3 ? 8 : 0, y: 5 + i / 4, z: -13 * i,
      w: type === 'walk' ? 1.4 : 5, d: type === 'rope' ? 0.6 : 10 }));
  const scene = new T.Scene();
  const world = buildExpress(scene, makeKit({}), { platforms: Object.freeze(platforms) });
  world.update({}, 3, 1 / 60, platforms[0]);
  assert.deepEqual(landings(T, scene, platforms), []);
});

function probe(T, makeKit, maps, createPipeline, scorePlan, buildExpress, createActor) {
  const scene = new T.Scene(), root = new T.Scene(), kit = makeKit(maps());
  const plan = scorePlan(1), game = buildExpress(root, kit, plan);
  scene.add(root);
  scene.background = root.background;
  scene.fog = root.fog;
  const camera = new T.PerspectiveCamera(60, 16 / 9, 0.047, 220);
  const pipe = createPipeline(document.body.appendChild(document.createElement('canvas')), scene, camera, kit);
  pipe.resize();
  const actor = createActor(0, kit);
  actor.rotation.y = Math.PI;
  scene.add(actor);
  const gl = pipe.renderer.getContext(), info = pipe.renderer.info;
  info.autoReset = false;
  window.draw = ([view, fx, show, advance = 0]) => {
    const [x, y, z, start] = {
      entry: [0, 5, 0, 0.3], underLamp: [0, 5, 0, 0.73], crossing: [3.65, 4.7, -22.5, 2],
      rope: [4, 6.15, -55, 6], engine: [-8, 5.55, -118, 10.1],
      profile: [0, 5, -4, 1], skyline: [0, 5, 0, 1],
    }[view];
    const t = start + advance;
    camera.rotation.set(-0.225, 0, 0, 'YXZ');
    const boom = camera.getWorldDirection(new T.Vector3()).multiplyScalar(-6.3);
    camera.position.set(x, y + 2.42, z).add(boom);
    if (view === 'profile') {
      camera.position.set(-11.5, 4.6, z + 10);
      camera.lookAt(0, 3.2, z - 1);
    }
    if (view === 'skyline') camera.lookAt(0, 9, -15);
    game.update({}, t, 1 / 60, { x, y, z });
    actor.visible = show;
    actor.position.set(x, y, z);
    actor.userData.pose(t, { hero: true });
    kit.setDepth(fx);
    info.reset();
    pipe.render(t, fx);
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(4 * w * h);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let moon = 0, amber = 0;
    for (let j = Math.floor(h * 0.59); j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4;
      if (i > w * 0.55 && px[k] > 193 && px[k + 1] > 198 && px[k + 2] > 173) moon++;
      if (i < w * 0.45 && px[k] > 154 && px[k] > px[k + 2] * 1.42) amber++;
    }
    const deck = [];
    for (let i = Math.floor(w * 0.43); i < w * 0.57; i++)
      deck.push(px[(Math.floor(h * 0.18) * w + i) * 4]);
    const red = deck.reduce((a, b) => a + b) / deck.length;
    const plume = [];
    for (let j = 0.68; j < 0.77; j += 0.002)
      plume.push(px[(Math.floor(h * j) * w + Math.floor(w * 0.5)) * 4]);
    return { error: gl.getError(), calls: info.render.calls, triangles: info.render.triangles, red, plume,
      moon: moon / (w * h), amber: amber / (w * h),
      renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) };
  };
}

test('offline chase: visible moon and amber skyline, bounded WebGL cost with and without bloom', async () => {
  const { outputFiles } = await build({
    stdin: { resolveDir: process.cwd(), contents: `
      import * as T from 'three';
      import {makeKit,createPipeline} from './celShading.js';
      import {maps} from './proceduralTextures.js';
      import {createActor} from './actors.js';
      import {buildExpress} from './express.js';
      import {scorePlan} from './scorePlan.js';
      (${probe.toString()})(T,makeKit,maps,createPipeline,scorePlan,buildExpress,createActor);` },
    bundle: true, format: 'iife', write: false,
  });
  const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome',
    args: ['--enable-gpu', '--use-angle=d3d11'] });
  const out = process.env.RAIL_SHOTS, errors = [];
  try {
    const page = await browser.newPage({ offline: true,
      viewport: out ? { width: 1440, height: 810 } : { width: 640, height: 360 } });
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.setContent('<style>body{margin:0}canvas{display:block;width:100%;height:100%}</style>');
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const [view, fx] of [['entry', true], ['crossing', false], ['rope', true], ['engine', false],
      ...(out ? [['profile', true], ['skyline', true]] : [])]) {
      const stats = await page.evaluate(args => window.draw(args), [view, fx, false]);
      if (out) {
        console.log(view, { ...stats, plume: undefined });
        await page.evaluate(args => window.draw(args), [view, fx, true]);
        await page.screenshot({ path: join(out, `${view}.png`) });
      }
      assert.deepEqual(errors, []);
      assert.equal(stats.error, 0);
      assert.ok(stats.calls < 50 && stats.triangles < 135000, JSON.stringify(stats));
      if (view === 'engine') {
        const next = await page.evaluate(() => window.draw(['engine', false, false, 0.32]));
        const wind = stats.plume.filter((v, i) => Math.abs(v - next.plume[i]) > 4);
        assert.ok(wind.length > 4, `plume motion above stack: ${wind.length} samples`);
      }
      if (view === 'entry') {
        assert.ok(stats.moon > 0.002 && stats.amber > 0.00055, JSON.stringify(stats));
        const lamp = await page.evaluate(() => window.draw(['underLamp', true, false]));
        assert.ok(lamp.red > stats.red + 4, `moving warm reflection on coach: ${lamp.red} vs ${stats.red}`);
      }
    }
  } finally {
    await browser.close();
  }
});
