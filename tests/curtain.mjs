// Visual and movement probe. Staged views are intentionally separate from serial.mjs.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11'] });
const p = await b.newPage({ offline: true, viewport: { width: 1360, height: 768 } }),
  errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const run = (n) => p.evaluate((n) => heistQA.run(n), n),
  click = async (sel) => {
    await p.click(sel);
    await run(1);
  },
  shot = async (n) => {
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' });
  };
async function frame(place, yaw = 0, pitch = -0.12) {
  await p.evaluate(
    ([place, yaw, pitch]) => {
      Object.assign(heistQA.state.players.solo, place);
      heistQA.run(place.back ? 1 : 0);
      heistQA.view(yaw, pitch);
      for (let n = 0; n < 12; n++) heistQA.run(0);
    },
    [place, yaw, pitch]
  );
}
try {
  for (const m of [0, 1]) {
    await p.goto((process.env.URL || pathToFileURL(resolve('dist/Cream Spies.html')).href) + '?qa');
    await p.waitForFunction(() => window.heistQA);
    await p.click('#solo');
    await p.evaluate(() => heistQA.stop(true));
    await run(1);
    await p.keyboard.press('e');
    await run(1);
    await click(`[data-story="${m}"]`);
    await click('#ready');
    await click('#launch');
    if (!m) await p.waitForFunction(() => document.querySelector('#spoken').textContent.includes('Vesper'));
    if (!m) {
      await p.keyboard.press('Escape');
      await p.click('#dub');
      assert.equal(await p.textContent('#dub'), 'English');
      await p.click('#dub');
      assert.equal(await p.textContent('#dub'), 'Off');
      await p.click('#resume');
    }
    if (!m) {
      for (const crouch of [false, true]) {
        await frame({ x: 0, z: 2.55, y: 5, standing: 0, grounded: true, vy: 0 });
        await p.keyboard.down('w');
        if (crouch) await p.keyboard.down('Shift');
        await p.keyboard.press('Space');
        let peak = 0;
        for (let i = 0; i < 64; i++) {
          await run(1);
          const y = await p.evaluate(() => heistQA.state.players.solo.y);
          peak = Math.max(y, peak);
          if (i === (crouch ? 30 : 23)) await shot(crouch ? 'pounce' : 'jump');
        }
        await p.keyboard.up('w');
        await p.keyboard.up('Shift');
        const spy = await p.evaluate(() => heistQA.state.players.solo);
        assert.ok(spy.grounded && spy.y === 5);
        console.log({ crouch, peak, metres: 2.55 - spy.z });
        if (crouch) assert.ok(spy.z < -4.5);
        else assert.ok(spy.z > -4.1);
      }
      await p.evaluate(() => {
        const s = heistQA.state;
        s.stage = 3;
        s.wing.dark = true;
      });
      await frame({ x: 1.75, z: 12, back: true, standing: -1, y: 0, yaw: 0, grace: 20 }, -0.27, 0.01);
      await shot('aria');
      await p.evaluate(() => {
        heistQA.state.wing.muted = heistQA.state.wing.served = true;
      });
      await frame({ x: -2, z: -19, y: 0, waiter: true }, 0.41, -0.09);
      await shot('cake');
      await p.evaluate(() => {
        heistQA.state.wing.served = false;
      });
      await frame({ x: -16, z: -5, waiter: false }, -0.42, -0.07);
      await shot('makeup');
    } else {
      await p.evaluate(() => {
        heistQA.state.stage = 2;
      });
      await frame({ back: true, x: 0, z: -14, y: 0, standing: -1, porter: true, checked: true }, -0.22, 0.01);
      await shot('dining');
    }
    await p.keyboard.press('q');
    await run(1);
    assert.ok(
      await p.isVisible('#floorplan'),
      JSON.stringify(
        await p.evaluate(() => [heistQA.modal, document.querySelector('#atlas').hidden, heistQA.state.phase])
      )
    );
    await shot('map' + m);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  console.log('Errors', errors);
}
