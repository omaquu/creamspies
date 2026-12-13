// Replay a rehearsal with real keyboard events in the self-contained HTML. The
// only instrumentation is deterministic fixed-step clock control and diagnostics.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { rehearsal } from './path.mjs';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11'],
});
const p = await b.newPage({ offline: true, viewport: { width: 1366, height: 768 } });
p.setDefaultTimeout(4500);
let errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const run = (n) => p.evaluate((n) => heistQA.run(n), n);
const click = async (target) => {
  await p.click(target);
  await run(1);
};
async function key(keys, n) {
  for (const k of keys) await p.keyboard.down(k);
  await run(n);
  for (const k of [...keys].reverse()) await p.keyboard.up(k);
}
const shot = async (n) => {
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/route-' + n + '.png' });
};
try {
  await p.goto(pathToFileURL(resolve('dist/Cream Spies.html')).href + '?qa');
  await p.waitForFunction(() => window.heistQA);
  await p.click('#edition');
  if (process.env.NOIR) await p.click('#edition');
  await p.click('#solo');
  await p.evaluate(() => heistQA.stop(true));
  await run(1);
  await key(['Tab'], 1);
  for (const i of [0, 2, 5, 2]) await click(`[data-gadget="${i}"]`);
  await click('#equip');
  for (const m of [0, 1])
    for (const r of [0, 1, 2]) {
      if (process.env.ONLY && process.env.ONLY !== `${m}${r}`) continue;
      const { log, score } = rehearsal(m, r, false, !!process.env.NOIR);
      await key(['e'], 1);
      await click(`[data-map="${m}"]`);
      await click(`[data-route="${r}"]`);
      await click('#ready');
      await click('#launch');
      let frame = 0;
      for (const [keys, n] of log) {
        if (keys.includes('wire')) {
          const glyph = await p.locator('.sources .live').textContent();
          const b = await p.locator('.sinks button').allTextContents();
          await key([String(b.indexOf(glyph) + 1)], 1);
        } else {
          if (keys.includes('f'))
            await p.evaluate((d) => {
              heistQA.view(0, d ? -0.99 : -0.263);
              heistQA.run(0);
            }, keys.includes('down'));
          await key(
            keys.filter((k) => k !== 'down'),
            n
          );
        }
        const check = await p.evaluate(() => {
          const s = heistQA.state,
            a = s.players.solo;
          return [a.jailed, s.phase, a.x, a.z, s.events.at(-1)?.text];
        });
        if (check[0] || check[1] === 'busted') throw Error(JSON.stringify({ m, r, frame, keys, n, check }));
        if (keys.includes('e') || keys.includes('Space')) await shot(`${m}${r}-${frame}`);
        frame++;
      }
      assert.equal(await p.evaluate(() => heistQA.state.phase), 'won');
      const earned = await p.innerText('.total');
      assert.ok(earned.includes(String(score.total)));
      console.log('PASS: input-only clear', m, r, score.rank, earned.replace(/\s/g, ' '));
      await click('#restart');
    }
  assert.deepEqual(errors, []);
} finally {
  console.log('Browser errors', errors);
  await b.close();
}
