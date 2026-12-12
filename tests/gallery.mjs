// Deterministic vistas from actual player positions in the released WebGL scene.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11'],
});
try {
  const p = await browser.newPage({ offline: true, viewport: { width: 1440, height: 864 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await p.goto(pathToFileURL(resolve('dist/Cream Spies.html')).href + '?qa');
  await p.waitForFunction(() => window.heistQA);
  await p.click('#edition'); // Classic interior fixture
  await p.click('#solo');
  await p.evaluate(() => {
    heistQA.stop(true);
    heistQA.run(1);
  });
  const step = () => p.evaluate(() => heistQA.run(1));
  const click = async (s) => {
    await p.click(s);
    await step();
  };
  for (const id of [0, 1]) {
    if (id) {
      await p.evaluate(() => {
        heistQA.state.phase = 'busted';
        heistQA.run(1);
      });
      await click('#restart');
    }
    await p.keyboard.press('e');
    await step();
    await click(`[data-map="${id}"]`);
    await click('[data-route="2"]');
    await click('#ready');
    await click('#launch');
    await p.evaluate(() => {
      const q = heistQA,
        s = q.state;
      Object.assign(s.open, { entry: true, dock: true, security: true });
      Object.assign(s.done, { entry: true, security: true, [s.map ? 'fuse' : 'key']: true });
      s.stage = 3;
      for (let i = 0; i < 32; i++) q.run(0);
      document.getElementById('toast').textContent = '';
    });
    const shots = id
      ? [
          ['vats', -4, -11.6, 0, -0.96, -0.16],
          ['deck', -23, -14, 3.8, 1.36, -0.31],
          ['lock', -16, -28, 0, 1.75, -0.16],
          ['floor', 8, -30, 0, -1.23, -0.17],
          ['vault', 0, -55.5, 0, Math.PI, -0.02],
          ['stairs', 26, -12.1, 0, -1.3, -0.17],
        ]
      : [
          ['court', -7, 5.1, 0, 1.04, -0.18],
          ['gallery', -1, -11, 0, 1.54, -0.185],
          ['library', -14, -12, 0, -1.72, -0.16],
          ['terrace', 23, -16, 3.8, -1.36, -0.25],
          ['halls', 1, -30, 0, 1.38, -0.2],
          ['vault', 0, -54, 0, Math.PI, -0.12],
        ];
    for (const [name, x, z, y, yaw, pitch] of shots) {
      const metric = await p.evaluate(
        ([x, z, y, yaw, pitch]) => {
          const q = heistQA,
            a = q.state.players.solo;
          Object.assign(a, { x, y, z, yaw, vy: 0, crouch: false });
          q.view(yaw, pitch);
          q.run(0);
          const c = q.camera,
            v = c.position.clone();
          const screen = (h) =>
            v
              .set(x, y + h, z)
              .project(c)
              .toArray();
          return {
            spine: screen(1)[0],
            feet: screen(0)[1],
            head: screen(2.1)[1],
            length: c.position.distanceTo(v.set(x, y + 1, z)),
            gl: q.render.renderer.getContext().getError(),
          };
        },
        [x, z, y, yaw, pitch]
      );
      console.log(id, name, metric.length.toFixed(2), metric.head.toFixed(2), metric.feet.toFixed(2));
      assert.ok(Math.abs(metric.spine) < 0.001);
      assert.equal(metric.gl, 0);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/vista-${id}-${name}.png` });
    }
  }
  const pressViews = await p.evaluate(() => {
    const q = heistQA,
      s = q.state,
      a = s.players.solo,
      b = s.presses.find((v) => v.x === 0 && v.z === -27.5);
    const head = q.scene.getObjectByName(
      'press:' + q.maps[1].presses.findIndex((v) => v.x === 0 && v.z === -27.5)
    );
    Object.assign(a, { x: 0, z: b.z - 5.8, y: 0, yaw: 0 });
    b.y = 3.5;
    const result = [];
    for (const yaw of [0, Math.PI, 0]) {
      q.view(yaw, -0.263);
      q.run(0);
      result.push(head.visible);
    }
    return result;
  });
  assert.deepEqual(pressViews, [false, true, false], 'lift cuts away only between the lens and player');
  const gates = await p.evaluate(() => {
    const q = heistQA;
    return q.maps[1].doors
      .filter((d) => q.state.open[d.id])
      .map((d) => {
        const door = q.scene.getObjectByName('door:' + d.id);
        return [door.position.y, door.position.y + d.h];
      });
  });
  assert.ok(
    gates.length && gates.every(([base, top]) => base >= 4.15 && top <= 15),
    'raised shutters remain in their housings, below roof'
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
