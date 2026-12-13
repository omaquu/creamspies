// End-to-end smoke on the distributable (no dev server, network or test globals).
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const url = process.env.URL || pathToFileURL(resolve('dist/Cream Spies.html')).href;
const b = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11'],
});
const p = await b.newPage({
    offline: url.startsWith('file:'),
    viewport: { width: 1440, height: 860 },
    ...(process.env.CLIP
      ? { recordVideo: { dir: process.env.CLIP, size: { width: 960, height: 574 } } }
      : {}),
  }),
  errors = [],
  requests = [];
p.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text());
  if (m.type() === 'warning') console.log(m.text().slice(0, 320));
});
p.on('requestfailed', (r) => console.error('Request failed:', r.url(), r.failure()?.errorText));
p.on('request', (r) => {
  if (r.url().startsWith('http')) requests.push(r.url());
});
p.on('pageerror', (e) => {
  errors.push(e.stack);
  console.error(e.stack);
});
const shot = async (n) => {
  await p.waitForTimeout(300);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' });
};
try {
  await p.goto(url);
  await p.waitForSelector('#boot', { state: 'hidden', timeout: 15000 });
  await shot('roxie');
  await p.click('#next');
  await shot('tux');
  await p.click('#next');
  await shot('ginger');
  await p.click('#next');
  await p.click('#help');
  await shot('help');
  await p.keyboard.press('Escape');
  await p.click('#settings');
  await p.click('#pbr');
  await p.click('#bloom');
  await shot('prefs');
  await p.click('#pbr');
  await p.click('#bloom');
  await p.keyboard.press('Escape');
  await p.click('#edition');
  await p.click('#edition');
  await p.click('#solo');
  await p.waitForSelector('#hud');
  await shot('lobby');
  await p.keyboard.press('Tab');
  await shot('loadout');
  await p.click('[data-gadget="1"]');
  await p.click('[data-gadget="3"]');
  await p.click('#equip');
  await p.waitForTimeout(200);
  await p.keyboard.press('e');
  await p.waitForSelector('#ready', { timeout: 3500 });
  await p.click('[data-map="0"]');
  await p.click('[data-route="1"]');
  await shot('brief');
  await p.click('#ready');
  await p.click('#launch');
  await p.waitForSelector('#modal', { state: 'hidden', timeout: 3000 });
  await p.waitForTimeout(700);
  assert.match(await p.innerText('#objective'), /fire escape/i);
  await shot('exit');
  // Move down the street and sneak past the van.
  await p.keyboard.down('d');
  await p.waitForTimeout(740);
  await p.keyboard.up('d');
  await p.keyboard.down('Shift');
  await p.keyboard.down('w');
  await p.waitForTimeout(1230);
  await p.keyboard.up('Shift');
  await p.keyboard.up('w');
  await shot('heist');
  assert.ok(await p.isHidden('#jail'));
  console.log('On screen:', await p.locator('#hud').innerText());
  await p.keyboard.press('2');
  await p.mouse.click(555, 365);
  await p.waitForTimeout(400);
  await p.keyboard.press('Escape');
  await shot('pause');
  await p.waitForSelector('#panel', { timeout: 3000 });
  assert.deepEqual(errors, []);
  if (url.startsWith('file:')) assert.deepEqual(requests, []);
  console.log('PASS', url, requests.length, 'HTTP requests');
} finally {
  console.log('Browser errors:', errors);
  await p.context().close();
  if (process.env.CLIP) console.log('Real-time capture:', await p.video().path());
  await b.close();
}
