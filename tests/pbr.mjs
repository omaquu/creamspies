import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11'],
});
const p = await b.newPage({ viewport: { width: 1290, height: 800 } }),
  errors = [];
p.on('pageerror', (e) => errors.push(e.stack));
try {
  const requested = [];
  for (const name of ['floor_depth', 'metal_normal'])
    await p.route('**/assets/pbr/' + name + '.png', async (r) => {
      requested.push(name);
      await r.fulfill({
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
          'base64'
        ),
      });
    });
  await p.goto((process.env.URL || 'http://127.0.0.1:8762/') + '?qa');
  await p.waitForFunction(() => window.heistQA);
  await p.click('#edition'); // Classic interior fixture
  await p.click('#solo');
  await p.waitForFunction(
    () =>
      heistQA.kit.textures.normal.image instanceof ImageBitmap &&
      heistQA.kit.textures.depth.image instanceof ImageBitmap,
    null,
    { timeout: 3500 }
  );
  assert.equal(requested.length, 2);
  const depths = () =>
    p.evaluate(() => {
      let maps = 0;
      heistQA.scene.traverse((o) => {
        if (o.material?.bumpMap || o.material?.normalMap || o.material?.displacementMap) maps++;
      });
      return [maps, heistQA.render.bloom.enabled];
    });
  const first = await depths();
  assert.ok(first[0] >= 2 && first[1]);
  await p.keyboard.press('Escape');
  await p.click('#pbr');
  await p.click('#bloom');
  await p.waitForTimeout(350);
  const second = await depths();
  assert.deepEqual(second, [0, false]);
  await p.click('#pbr');
  await p.click('#bloom');
  await p.waitForTimeout(350);
  assert.deepEqual(await depths(), first);
  console.log('Live PBR overrides and bloom:', requested, first, second, first);
  assert.deepEqual(errors, []);
} finally {
  console.log('Browser errors:', errors);
  await b.close();
}
