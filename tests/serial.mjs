import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { journey } from './journey.mjs';
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11'] });
const p = await b.newPage({ offline: !process.env.URL, viewport: { width: 1440, height: 840 } }),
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
  const url = process.env.URL || pathToFileURL(resolve('dist/Cream Spies.html')).href;
  for (const m of [0, 1]) {
    await p.goto(url + '?qa&chapter=' + m);
    await p.waitForFunction(() => window.heistQA);
    await p.click('#solo');
    await p.evaluate(() => heistQA.stop(true));
    await run(1);
    assert.ok(await p.evaluate(() => heistQA.state.serialMode), 'jobs default');
    await key(['e'], 1);
    await click(`[data-story="${m}"]`);
    await shot('brief' + m);
    await click('#ready');
    await click('#launch');
    await shot('cold' + m);
    assert.equal(await p.locator('#spoken').count(), 1);
    if (!m) assert.ok(await p.evaluate(() => !!heistQA.scene.getObjectByName('soprano')));
    const { log, total } = journey(m);
    let n = 0;
    assert.doesNotMatch(await p.innerText('#toast'), /Sewer|Wet paws/);
    let digits = [];
    for (const a of log) {
      if (/^[123]$/.test(a.k[0])) {
        assert.ok(digits?.length, 'read the seal before crossing');
        a.k = [digits.shift()];
      }
      await key(a.k, a.n);
      const garment = { plate: 'silver-service', coat: 'dinner-jacket', uniform: 'Bellhop cap' }[a.shot];
      if (garment)
        assert.ok(
          await p.evaluate((name) => !!heistQA.scene.getObjectByName(name)?.visible, garment),
          garment
        );
      if (process.env.SHOTS && (a.shot || n % 12 === 0)) await shot(`chapter${m}-${n}-${a.shot}`);
      n++;
      if (m && !digits.length) {
        const msg = await p.innerText('#callMsg');
        if (msg.includes('Remember this seal')) digits = msg.match(/[123]/g);
      }
      const state = await p.evaluate(() => {
        const s = heistQA.state,
          p = s.players.solo;
        return [s.misses, s.phase, p.x, p.z, s.stage, s.events.at(-1)?.text];
      });
      if (state[0] || state[1] === 'busted') throw Error(JSON.stringify({ m, a, state }));
    }
    assert.equal(await p.evaluate(() => heistQA.state.phase), 'won');
    const shown = await p.innerText('.total');
    assert.ok(
      shown.includes(String(total)),
      JSON.stringify({
        shown,
        total,
        stats: await p.evaluate(() => {
          const s = heistQA.state;
          return [s.time, s.deadline, s.taken, s.detections, s.events.slice(-4)];
        }),
      })
    );
    if (process.env.FULL) assert.equal(await p.innerText('.rank'), 'S');
    await click('#restart');
    assert.ok(
      await p.evaluate(
        () => heistQA.state.phase === 'truck' && heistQA.state.players.solo.outside && !heistQA.state.job
      )
    );
    console.log('PASS full input replay and restart', m, total, log.length);
  }
  assert.deepEqual(errors, []);
} finally {
  console.log('Browser errors:', errors);
  await b.close();
}
