// Optional online check. Creates a temporary random room, never enables microphones.
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--disable-renderer-backgrounding', '--enable-gpu', '--use-angle=d3d11'],
});
try {
  const [host, guest] = await Promise.all(
    [0, 1].map(async () => {
      let p = await b.newPage({ viewport: { width: 820, height: 590 } });
      p.on('pageerror', (e) => console.log(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') console.log(m.text().slice(0, 240));
      });
      await p.goto(pathToFileURL(resolve('dist/Cream Spies.html')).href + '?qa');
      await p.waitForFunction(() => window.heistQA);
      return p;
    })
  );
  async function ready(p) {
    await p.waitForFunction(
      () => !!heistQA.state || (!heistQA.modal && document.getElementById('toast').textContent.length > 0),
      null,
      { timeout: 21000 }
    );
    assert.ok(await p.evaluate(() => !!heistQA.state), await p.innerText('#toast'));
  }
  await host.click('#host');
  await ready(host);
  const code = await host.evaluate(() => heistQA.crew.code);
  assert.equal(code.length, 4);
  console.log('Public peer opened.');
  await guest.click('#join');
  await guest.fill('#code', code);
  await guest.keyboard.press('Enter');
  await ready(guest);
  await host.waitForFunction(() => Object.keys(heistQA.state.players).length === 2);
  await host.keyboard.press('e');
  await guest.keyboard.press('e');
  await host.click('[data-story="0"]');
  for (const p of [host, guest]) {
    await p.waitForSelector('#ready:enabled');
    await p.click('#ready');
  }
  await host.click('#launch');
  await guest.waitForFunction(() => heistQA.state.phase === 'heist', null, { timeout: 5500 });
  console.log('PeerJS public signaling + same-machine WebRTC: synchronized heist.');
  await guest.evaluate(() => heistQA.crew.close());
  await host.evaluate(() => heistQA.crew.close());
} finally {
  await b.close();
}
