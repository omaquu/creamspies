import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11'],
});
try {
  const page = await browser.newPage({ offline: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack));
  await page.goto(pathToFileURL(resolve('dist/Cream Spies.html')).href + '?qa');
  await page.waitForFunction(() => window.heistQA);
  await page.click('#edition'); // Classic interior fixture
  await page.click('#solo');
  await page.keyboard.press('e');
  await page.click('[data-map="0"]');
  await page.click('[data-route="0"]');
  await page.click('#ready');
  await page.click('#launch');
  await page.waitForFunction(() => heistQA.state.phase === 'heist');
  await page.evaluate(() => {
    heistQA.stop(true);
    const s = heistQA.state;
    s.stage = 3;
    s.done.entry = s.done.key = s.done.security = true;
    const { x, y, z } = heistQA.maps[0].stations.find((t) => t.id === 'wires');
    Object.assign(s.players.solo, { x, y, z, vy: 0, grace: 5 });
  });
  const tick = () => page.evaluate(() => heistQA.run(1));
  await page.keyboard.press('e');
  await tick();
  assert.equal(await page.evaluate(() => heistQA.modal), 'wire');
  await page.click('#dismiss');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await tick();
  assert.equal(await page.evaluate(() => heistQA.state.players.solo.wiring), false, 'blur lost closeWire');
  await page.keyboard.press('e');
  await tick();
  assert.equal(await page.evaluate(() => heistQA.modal), 'wire', 'can reopen after acknowledgement');
  assert.deepEqual(errors, []);
  console.log('Wire close survived blur before the next tick and the panel reopened.');
} finally {
  await browser.close();
}
