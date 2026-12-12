import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11'],
});
const p = await b.newPage({ viewport: { width: 1216, height: 716 }, offline: true });
const errors = [];
p.on('pageerror', (e) => errors.push(e.stack));
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const shot = async (n) => {
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' });
};
try {
  await p.goto(pathToFileURL(resolve('dist/Cream Spies.html')).href + '?qa');
  await p.waitForFunction(() => window.heistQA);
  for (let [width, height] of [
    [730, 710],
    [430, 680],
    [1216, 716],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(140);
    await shot('operator' + width);
  }
  await p.click('#edition'); // Classic interior fixture
  await p.click('#solo');
  await p.waitForSelector('#hud');
  await p.keyboard.press('e');
  await p.click('[data-map="1"]');
  await p.click('[data-route="2"]');
  await p.click('#ready');
  await p.click('#launch');
  await p.waitForFunction(() => heistQA.state.phase === 'heist');
  await p.waitForTimeout(850);
  await p.evaluate(() => heistQA.stop(true));
  const surfaces = await p.evaluate(() => {
    const tx = heistQA.kit.textures;
    return [tx.metal.image.width, tx.wood.image.width, tx.shutter?.image.width];
  });
  assert.ok(
    surfaces.every((w) => w >= 1024),
    'brushed steel, wood and shutter art have room for painted details'
  );
  const set = async ({
    x = 0,
    z = 2.6,
    y = 0,
    crouch = false,
    yaw = 0,
    pitch = -0.24,
    load = [0, 1, 2],
    stolen = false,
  }) =>
    p.evaluate(
      (opts) => {
        const qa = heistQA;
        let p = qa.state.players.solo;
        Object.assign(p, opts);
        qa.state.stolen = opts.stolen;
        qa.view(opts.yaw, opts.pitch);
        qa.run(0);
      },
      { x, z, y, crouch, yaw, pitch, load, stolen }
    );
  await shot('roof');
  await set({ x: 12, z: -14.5, y: 3.8, crouch: true, pitch: -1 });
  const warning = await p.locator('#warning').boundingBox();
  assert.ok(
    warning && warning.y + warning.height < p.viewportSize().height * 0.46,
    'keep hazards clear of the centerline'
  );
  await shot('peek');
  await set({ x: 0, z: -5.85, pitch: -0.13, yaw: -0.7 });
  await shot('factory');
  await set({ x: 12, z: -7, y: 1 });
  await shot('duct');
  await set({ x: 0, z: -44, y: 2.55, pitch: 0.1 });
  await shot('platinum');
  await p.keyboard.press('q');
  await p.evaluate(() => heistQA.run(0));
  await shot('map');
  await p.keyboard.press('q');
  await p.evaluate(() => {
    let s = heistQA.state;
    s.deadline = s.time + 50;
  });
  await set({ x: 0, z: -47, y: 3.8, yaw: Math.PI, stolen: true });
  await p.evaluate(() => heistQA.run(12));
  await shot('alarm');
  for (let n = 0; n < 8; n++) {
    const grapple = n === 7;
    await set(
      grapple ? { x: -1.6, z: -22.1, yaw: -Math.PI / 2, pitch: 0.51 } : { x: 3, z: -13, pitch: -0.39 }
    );
    await p.evaluate((n) => {
      const s = heistQA.state;
      s.effects = [];
      let p = s.players.solo;
      p.box = false;
      p.grace = 20;
      p.vy = 0;
      p.load = [n, (n + 1) % 8, (n + 2) % 8];
      s.guards.forEach((g) => (g.stun = 12));
      if (n === 3) {
        Object.assign(s.guards[0], { x: 3, z: -9, yaw: Math.PI, stun: 0, mode: 'patrol' });
        heistQA.view(Math.PI, -0.18);
        heistQA.run(0);
      }
    }, n);
    await p.keyboard.press('f');
    let v = await p.evaluate((n) => {
      heistQA.run(20);
      const p = heistQA.state.players.solo;
      return { id: n, cd: p.cool[n], aim: heistQA.rig.aim(), x: p.x, y: p.y, z: p.z };
    }, n);
    console.log('Activation:', v);
    await shot('gear' + n);
    assert.ok(v.cd > 0);
    if (n === 3) assert.equal(await p.evaluate(() => heistQA.state.guards[0].mode), 'sleep');
  }
  assert.deepEqual(errors, []);
} finally {
  console.log('Browser errors:', errors);
  await b.close();
}
