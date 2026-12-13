import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { approach } from './approach.mjs';
import { newGame, step } from '../gameLogic.js';
const b = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11'],
});
const p = await b.newPage({ offline: true, viewport: { width: 1440, height: 860 } }),
  errors = [];
p.on('pageerror', (e) => {
  errors.push(e.message);
  console.error(e);
});
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
p.setDefaultTimeout(7500);
const run = (n) => p.evaluate((n) => heistQA.run(n), n),
  click = async (sel) => {
    await p.click(sel);
    await run(1);
  },
  key = async (keys, n) => {
    for (const k of keys) await p.keyboard.down(k);
    await run(n);
    for (const k of keys) await p.keyboard.up(k);
  },
  shot = async (name) => {
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
  };
try {
  const url = pathToFileURL(resolve('dist/Cream Spies.html')).href + '?qa';
  await p.goto(url);
  await p.waitForFunction(() => window.heistQA);
  await shot('afterhours');
  await p.click('#solo');
  await p.evaluate(() => heistQA.stop(true));
  await run(1);
  assert.ok(await p.evaluate(() => heistQA.state.players.solo.outside), 'must start on street');
  await shot('lantern');
  const credit = await p.locator('#credit').boundingBox(),
    room = await p.locator('#room').boundingBox();
  assert.ok(credit.y >= room.y + room.height, 'milk balance behind settings label');
  await key(['a', 'w'], 35);
  await key(['w'], 13);
  await key(['a', 'w'], 37);
  await key(['a'], 10);
  await key(['a', 's'], 35);
  await key(['a'], 12);
  await key(['e'], 1);
  await shot('trade');
  await click('[data-buy="0"]');
  assert.ok(await p.evaluate(() => heistQA.state.players.solo.skills === 1));
  await p.reload();
  await p.waitForFunction(() => window.heistQA);
  await p.click('#edition');
  await p.click('#edition');
  await p.click('#solo');
  await p.evaluate(() => heistQA.stop(true));
  await run(1);
  assert.equal(await p.evaluate(() => heistQA.state.players.solo.skills), 1);
  const map = 0,
    r = 2;
  await key(['e'], 1);
  await click('[data-map="0"]');
  await click('[data-route="2"]');
  await click('#ready');
  await click('#launch');
  const s = newGame('host', 0, true);
  for (const i of [{ use: true }, { map }, { vote: r }, { ready: true }, { launch: true }])
    step(s, { host: i });
  const log = [];
  approach(s, (keys, n) => {
    if (!keys.length && !log.at(-1)?.[0].length && log.length) log.at(-1)[1] += n;
    else log.push([keys, n]);
    for (let k = 0; k < n; k++)
      step(s, {
        host: {
          mx: +keys.includes('d') - keys.includes('a'),
          mz: +keys.includes('w') - keys.includes('s'),
          hold: keys.includes('e'),
          use: !k && keys.includes('e'),
          jump: !k && keys.includes('Space'),
        },
      });
  });
  let j = 0;
  for (const [ks, n] of log) {
    await key(ks, n);
    await shot('roof' + j++);
    if (j === 3) {
      const ratio = await p.evaluate(() => {
        const q = heistQA;
        q.run(0);
        const gl = q.render.renderer.getContext(),
          px = new Uint8Array(4 * 220 * 220);
        gl.readPixels(
          Math.floor(gl.drawingBufferWidth / 2) - 110,
          Math.floor(gl.drawingBufferHeight * 0.38) - 110,
          220,
          220,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          px
        );
        let n = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] < 10) n++;
        return n / 48400;
      });
      assert.ok(ratio < 0.65, `Lamp blocks the roof landing: ${ratio}`);
    }
  }
  assert.equal(await p.evaluate(() => heistQA.state.players.solo.outside), false);
  await p.keyboard.down('Shift');
  for (let i = 0; i < 24; i++) await run(1);
  await shot('paws');
  await p.keyboard.up('Shift');
  assert.deepEqual(errors, []);
  console.log('PASS: street milk → seller → double jump saved → real rooftop input replay → inside');
} finally {
  console.log(errors);
  await b.close();
}
