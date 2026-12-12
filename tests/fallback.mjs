// An unavailable source module should leave a real, clickable route to the game.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({channel: process.env.CHANNEL || 'chrome', args: ['--enable-gpu', '--use-angle=d3d11']});
try {
  const page = await browser.newPage({viewport:{width:1280,height:780}});
  await page.route('**/maps.js', route => route.abort('failed'));
  await page.goto(process.env.URL || 'http://127.0.0.1:8762/');
  const link = page.locator('#boot a');
  await link.waitFor({timeout:5000});
  assert.equal(await link.evaluate(a => getComputedStyle(a).pointerEvents), 'auto');
  await link.click({timeout:3500});
  await page.waitForURL('**/dist/Cream%20Spies.html');
  await page.waitForSelector('#boot',{state:'hidden',timeout:12000});
  await page.click('#solo');
  await page.waitForSelector('#hud',{timeout:6000});
  console.log('PASS: blocked module → clickable standalone fallback → playable solo truck');
} finally { await browser.close(); }
