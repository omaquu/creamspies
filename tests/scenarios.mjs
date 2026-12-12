import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11'],
});
const p = await browser.newPage({ offline: true, viewport: { width: 1366, height: 768 } });
p.setDefaultTimeout(5000);
const errors = [];
p.on('pageerror', (e) => {
  errors.push(e.stack);
  console.error(e.message);
});
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const run = (n) => p.evaluate((n) => heistQA.run(n), n);
const key = async (k, n = 1) => {
  await p.keyboard.down(k);
  await run(n);
  await p.keyboard.up(k);
};
const click = async (selector) => {
  await p.click(selector);
  await run(1);
};
const shot = async (label) => {
  if (process.env.SHOTS) {
    await p.waitForTimeout(100);
    await p.screenshot({ path: process.env.SHOTS + '/' + label + '.png' });
  }
};
const status = () =>
  p.evaluate(() => {
    const s = heistQA.state;
    return {
      phase: s.phase,
      done: s.done,
      stage: s.stage,
      route: s.route,
      score: document.querySelector('#panel').innerText,
      prison: s.players.solo.jailed,
    };
  });
// Scenario fixtures put the operator in reach of a prompt. Only player input can
// change an objective, wire, door, alarm, score, team readiness or the outcome.
async function station(id) {
  await p.evaluate((id) => {
    const s = heistQA.state,
      at = heistQA.maps[s.map].stations.find((t) => t.id === id);
    Object.assign(s.players.solo, {
      x: at.x,
      z: at.z + (id === 'vault' ? 1.84 : 0.93),
      y: at.y,
      vy: 0,
      grace: 3,
    });
    heistQA.view(0, -0.22);
    heistQA.run(0);
  }, id);
  if (id === 'entry') {
    const prompt = await p.locator('#interact').boundingBox();
    assert.ok(
      prompt && prompt.y + prompt.height < p.viewportSize().height * 0.48,
      'interaction prompt must clear the centered character'
    );
  }
  await key('e');
  if (id === 'wires') {
    await shot('connect');
    for (let i = 0; i < 4; i++) {
      const symbol = await p.locator('.sources .live').textContent();
      const buttons = await p.locator('.sinks button').allTextContents();
      await key(String(buttons.indexOf(symbol) + 1));
      if (i === 2) await shot('linked');
    }
  }
  assert.equal((await status()).done[id], true, `Failed station ${id}`);
}
async function start(m, r) {
  await key('e');
  await click(`[data-map="${m}"]`);
  await click(`[data-route="${r}"]`);
  await click('#ready');
  await click('#launch');
  await run(1);
  const s = await status();
  assert.equal(s.phase, 'heist');
  assert.equal(s.route, r);
  await shot(`entry${m}-${r}`);
}
try {
  await p.goto(pathToFileURL(resolve('dist/Cream Spies.html')).href + '?qa');
  await p.waitForFunction(() => window.heistQA);
  await p.click('#edition'); // Classic interior fixture
  await p.click('#solo');
  await p.evaluate(() => heistQA.stop(true));
  await run(1);
  assert.ok(await p.isHidden('#aim'), 'do not paint the reticle over a centered head in the truck');
  for (const m of [0, 1])
    for (const r of [0, 1, 2]) {
      await start(m, r);
      await key('w', 8);
      await station('entry');
      await station(m ? 'fuse' : 'key');
      await station('security');
      if (!m) await station('wires');
      else {
        await station('east');
        await station('west');
      }
      assert.equal((await status()).stage, 4);
      await station('vault');
      await p.evaluate(() => {
        const s = heistQA.state;
        Object.assign(s.players.solo, { x: 0, y: 0, z: 13, vy: 0 });
      });
      await key('s', 28);
      await key('e');
      const end = await status();
      assert.equal(end.phase, 'won');
      assert.match(end.score, /total/i);
      console.log('PASS', m, r, Object.keys(end.done).join(','));
      await shot(`score${m}-${r}`);
      await click('#restart');
      assert.equal((await status()).phase, 'truck');
    }
  for (const success of [true, false]) {
    await start(0, 0);
    await p.evaluate(() => {
      let s = heistQA.state,
        a = s.lasers[0];
      Object.assign(s.players.solo, { x: a.x, z: a.z, y: 0, grace: 0 });
    });
    await run(1);
    assert.equal((await status()).prison, true);
    await shot('pound');
    if (success) await run(24);
    await key('Space');
    if (success) {
      assert.equal((await status()).prison, false);
      await p.evaluate(() => {
        let s = heistQA.state,
          a = s.lasers[0];
        Object.assign(s.players.solo, { x: a.x, z: a.z, y: 0, grace: 0 });
      });
      await run(725);
    }
    assert.equal((await status()).phase, 'busted');
    await click('#restart');
  }
  assert.deepEqual(errors, []);
  console.log('PASS: solo pick, jam, timeout, restart.');
} finally {
  console.log('Browser errors', errors);
  await browser.close();
}
