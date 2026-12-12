import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
test('title works at wide and compact sizes without overlapping the operator', async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `import {drawSky,initTitle} from './title.js';drawSky();initTitle();`,
    },
    bundle: true,
    format: 'iife',
    write: false,
  });
  const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
  try {
    const errors = [];
    const page = await browser.newPage({ offline: true });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.setContent((await readFile('index.html', 'utf8')).replace(/<script[\s\S]*?<\/script>/g, ''));
    await page.addStyleTag({ path: 'styles.css' });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    assert.match(await page.innerText('#logo'), /AFTER HOURS/i);
    assert.ok(await page.isVisible('#edition'));
    for (let [width, height] of [
      [1440, 860],
      [730, 710],
      [430, 680],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(140);
      assert.deepEqual(errors, []);
      const [l, p, a] = await Promise.all(
        ['#logo', '#solo', '#agents'].map((x) => page.locator(x).boundingBox())
      );
      assert.ok(l.height > 80 && p.height >= 38 && a.y + a.height <= height + 1);
      assert.ok(l.y + l.height < p.y);
      assert.ok(p.x + p.width < width * 0.55 || p.y > a.y + a.height);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/title${width}.png` });
    }
  } finally {
    await browser.close();
  }
});
