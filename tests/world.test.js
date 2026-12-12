import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { build } from 'esbuild';

// Standalone fixture for development without an installed mission pack.
const fixtures = [0, 1].map((id) => ({
  id,
  solids: [
    { type: 'wall', x: 10, z: -5, w: 16, d: 0.6, h: 9 },
    { type: 'wall', x: -10, z: -5, w: 16, d: 0.6, h: 9 },
    { type: 'walk', x: 0, z: 9, w: 3, d: 2, h: 3.8 },
    { type: 'vent', x: 0, z: 3, w: 3, d: 10, base: 3.8, h: 5.35 },
    { type: 'vat', x: -8, z: -45, w: 4, d: 4, h: 5 },
    { type: 'pedestal', x: 0, z: -47, w: 2, d: 2, h: 1.2 },
    { type: 'crate', x: 14, z: 4, w: 2, d: 2, h: 2 },
    { type: 'stair', x: 6, z: 5, w: 3, d: 7, h: 3.8 },
  ],
  doors: [{ id: 'entry', x: 0, z: -5, w: 4, h: 8, d: 0.6, label: 'ENTRY' }],
  stations: [
    { id: 'entry', x: 3, z: -3, y: 0 },
    { id: 'vault', x: 0, z: -47, y: 0 },
  ],
  cameras: [{ x: 2, z: 5, yaw: 0 }],
  loot: [{ x: 1, y: 0, z: 5, type: 'cheese' }],
  lasers: [{ x: 0, z: 1, w: 6, d: 0.1 }],
  presses: [{ x: 8, z: -25, w: 3, d: 3 }],
  entries: [
    { x: -18, z: 6, y: 0 },
    { x: 18, z: 10, y: 0 },
    { x: 0, z: 9, y: 3.8 },
  ],
}));
const hasMaps = existsSync(new URL('../maps.js', import.meta.url));
const layouts = hasMaps ? (await import('../maps.js')).MAPS : fixtures;

// Runs inside Chrome; mount cached map scenes just like the game does.
function probe(T, maps, makeKit, createPipeline, buildWorld, layouts) {
  const kit = makeKit(maps()),
    s = new T.Scene(),
    c = new T.PerspectiveCamera(60, 1, 0.047, 100),
    p = createPipeline(document.body.appendChild(document.createElement('canvas')), s, c, kit);
  p.resize();
  const gl = p.renderer.getContext();
  const cache = layouts.map((layout) => {
    const scene = new T.Scene();
    return { scene, world: buildWorld(scene, kit, layout), layout };
  });
  window.select = (i) => {
    const { scene, world, layout } = cache[i];
    s.clear();
    s.add(scene);
    s.fog = scene.fog;
    s.background = scene.background;
    const state = {
      phase: 'heist',
      cameras: structuredClone(layout.cameras),
      stolen: false,
      taken: [],
      open: {},
      done: {},
      players: {},
      lasers: layout.lasers.map((l) => ({ ...l, y: 1.5, off: 0 })),
      presses: layout.presses.map((l) => ({ ...l, y: 3, warning: false })),
    };
    const tick = (dt = 0.016, t = 1) => {
      world.update(state, t, dt);
      s.updateMatrixWorld(true);
    };
    tick();
    const byName = (n) => scene.getObjectByName(n);
    const ray = (x, y, z, dx, dy, dz, max) =>
      Object.assign(new T.Raycaster(new T.Vector3(x, y, z), new T.Vector3(dx, dy, dz), 0, max), { camera: c })
        .intersectObjects(scene.children, true)
        .filter((h) => h.object.isMesh && !h.object.material.transparent);
    window.checkShell = () => {
      const v = layout.solids.find((v) => v.type === 'vent' && v.base > 0);
      let misses = 0,
        hits = 0;
      for (let i = -1.05; i <= 1.05; i += 0.04) {
        const n = ray(v.x + 0.18, v.base + 0.55, v.z + i, 0, -1, 0, 1);
        if (n.length) hits++;
        else misses++;
      }
      const slab = ray(v.x, v.base + 0.6, v.z + 1.6, 0, -1, 0, 1).length;
      const shell = byName(layout.id ? 'foundry' : 'palace');
      const wallHits = [
        [-31, -57, -1, 0],
        [31, 3, 1, 0],
        [1, -61, 0, -1],
        [29, 13, 0, 1],
      ].map(([x, z, a, b]) => ray(x, 1.5, z, a, 0, b, 1.02)
        .some((h) => h.object.parent === shell && h.distance >= 0.7));
      const ground = (x, z) => ray(x, 0.3, z, 0, -1, 0, 0.4)
        .some((h) => h.object.parent === shell && Math.abs(h.point.y) < 0.01);
      const corners = [-31.5, 31.5].every((x) => ground(x, -61.5) && ground(x, 13.5));
      // Look above the tall partitions: a roof must cover the expanded
      // wings and central nave, with no lights below the catwalk clearance.
      const highRoof = [-28, 1, 28].every((x) => [-58, -31, -10, 5].every((z) => {
        const roof = ray(x, 8, z, 0, 1, 0, 14).find((h) => h.object.parent === shell);
        return roof && roof.point.y >= 10.5;
      }));
      // Glass has to face the inside of the sawtooth, not the sky.
      const clerestory = layout.id === 1 && [1, -1].some((sign) =>
        !!ray(3, 16, -48, 0, 0, sign, 10).find((h) => h.object.parent === shell)?.object.material.map
      );
      return {
        clerestory,
        highRoof,
        misses,
        hits,
        slab,
        wallHits,
        corners,
        theme: !!shell,
        routes: ['sewer', 'garage', 'roof'].map((n) => !!byName(n)),
      };
    };
    window.props = () => {
      const missing = layout.solids
        .filter((o) => !['walk', 'vent', 'wall', 'stair', 'cage', 'rack'].includes(o.type))
        .filter(({ x, z, h, base = 0 }) => !ray(x, h + 0.16, z, 0, -1, 0, h - base + 0.12).length);
      for (const o of layout.solids.filter((o) => o.type === 'stair'))
        if (!ray(o.x, 4, o.z - o.d / 2 + 0.1, 0, -1, 0, 0.4).length) missing.push(o);
      const pin = byName('mission-pin');
      const v = layout.stations.find((o) => o.id === 'vault');
      return {
        missing,
        truck: !!ray(0, 2, 22, 0, 0, 1, 1.3).length && !ray(0.5, 2, 24, 0, 0, -1, 2.2).length,
        holo: !!pin && Math.abs(pin.position.z - (v.z + 20) * 0.026) < 0.001,
        gate: !!byName('pound'),
      };
    };
    window.interact = () => {
      const doors = layout.doors.map((d) => byName('door:' + d.id));
      const stations = layout.stations.map((d) => byName('station:' + d.id));
      if (doors.some((d) => !d) || stations.some((d) => !d)) return 'missing interactables';
      for (const d of layout.doors) state.open[d.id] = true;
      tick(0.025);
      if (doors.some((d) => d.position.y <= 0 || d.position.y >= 4)) return 'not damped';
      state.stolen = true;
      for (const a of layout.stations) state.done[a.id] = true;
      tick(2);
      if (doors.some((d) => d.position.y < 4) || byName('station:vault').visible)
        return 'lock or prize stale';
      state.stolen = false;
      state.done = {};
      state.open = {};
      tick(2);
      return doors.every((d) => d.position.y < 0.01) && byName('station:vault').visible;
    };
    window.hazards = () => {
      const laser = byName('laser:0'),
        press = byName('press:0'),
        cone = byName('cone:0'),
        loot = byName('loot:0');
      if (!laser || !press || !cone || !loot) return 'missing effects';
      state.lasers[0].y = 0.44;
      state.lasers[0].z = -2;
      state.presses[0].y = 0.21;
      state.presses[0].warning = true;
      tick();
      if (
        laser.position.y !== 0.44 ||
        laser.position.z !== -2 ||
        press.position.y !== 0.21 ||
        !byName('warning:0').visible
      )
        return 'hazard pose';
      state.cameras[0].off = 8;
      state.lasers[0].off = 8;
      state.taken = [0];
      tick();
      if (laser.visible || loot.visible || cone.visible) return 'stale after EMP';
      state.cameras[0].off = 0;
      state.lasers[0].off = 0;
      state.taken = [];
      tick();
      return laser.visible && loot.visible && cone.visible;
    };
    window.draw = (view, fx) => {
      const [x, y, z, u, v, w] = view;
      state.phase = z > 18 ? 'truck' : 'heist';
      tick(2);
      c.position.set(x, y, z);
      c.lookAt(u, v, w);
      kit.setDepth(fx);
      p.render(1, fx);
      let px = new Uint8Array(4);
      gl.readPixels(260, 160, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let maps = 0;
      s.traverse((o) => {
        if (o.material?.bumpMap || o.material?.normalMap) maps++;
      });
      return [
        gl.getError(),
        p.renderer.info.render.calls,
        Array.from(px),
        maps,
        p.renderer.info.render.triangles,
      ];
    };
  };
}

test(`two cached worlds: architecture, grates and shader paths (${hasMaps ? 'maps' : 'fixtures'})`, async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `import * as T from 'three';import {maps} from './proceduralTextures.js';import {makeKit,createPipeline} from './celShading.js';import {buildWorld} from './proceduralModels.js';(${probe.toString()})(T,maps,makeKit,createPipeline,buildWorld,${JSON.stringify(layouts)})`,
    },
    bundle: true,
    format: 'iife',
    write: false,
  });
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || 'chrome',
    args: ['--enable-gpu', '--use-angle=d3d11'],
  });
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, offline: true });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.setContent('<style>body{margin:0}canvas{width:100%;height:100%}</style>');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    assert.deepEqual(errors, []);
    for (const [i, l] of layouts.entries()) {
      await page.evaluate((i) => window.select(i), i);
      const shell = await page.evaluate(() => window.checkShell());
      assert.ok(
        shell.hits && shell.misses > shell.hits && shell.slab,
        'transparent central grate between solid runs: ' + JSON.stringify(shell)
      );
      assert.deepEqual(shell.wallHits, [true, true, true, true], 'expanded wall faces at x ±32, z -62 and 14');
      assert.ok(shell.corners, 'floor reaches every corner');
      assert.ok(shell.highRoof, 'full roof with at least 10.5 m of clearance above the open floor');
      if (l.id === 1) assert.ok(shell.clerestory, 'sawtooth glass is visible inside');
      assert.ok(shell.theme && shell.routes.every(Boolean));
      const props = await page.evaluate(() => window.props());
      assert.deepEqual(props.missing, []);
      assert.ok(props.truck && props.gate && props.holo);
      assert.equal(await page.evaluate(() => window.interact()), true);
      assert.equal(await page.evaluate(() => window.hazards()), true);
      const vault = l.stations.find((a) => a.id === 'vault');
      const views = {
        truck: [0.8, 2.4, 22, 0, 1.5, 16],
        hall: [-5.6, 2.4, 9.5, -12, 2, -4],
        vault: [vault.x + 1, vault.y + 2.6, vault.z + 6, vault.x, vault.y + 2, vault.z],
      };
      if (process.env.SHOTS) {
        for (const [j, e] of l.entries.entries())
          views['route' + j] = [e.x, e.y + 1.5, e.z + 2, e.x, e.y + 1.3, e.z - 6];
        views.middle = [0, 2.5, -21, 0, 2, -38];
        views.gallery = [3, 5.3, -52.5, 6, 6.7, -62];
        views.wing = [17, 2.4, -43, 26, 3.2, -60];
        views.ceiling = [-5, 5.3, -52.5, -12, 16, -35];
      }
      for (const [name, view] of Object.entries(views))
        for (const fx of [false, true]) {
          const [err, calls, px, maps, triangles] = await page.evaluate(
            (args) => window.draw(...args),
            [view, fx]
          );
          assert.deepEqual(errors, []);
          assert.equal(err, 0);
          assert.ok(calls > 0 && px.some((x, i) => i < 3 && x > 3));
          assert.ok(fx ? maps >= 2 : maps === 0);
          if (!fx) assert.ok(calls < 360, `draw budget: ${calls}`);
          if (process.env.SHOTS && fx)
            await page.screenshot({ path: `${process.env.SHOTS}/${i}-${name}.png` });
          if (process.env.SHOTS && !fx) console.log(i, name, calls, triangles);
        }
    }
  } finally {
    await browser.close();
  }
});
