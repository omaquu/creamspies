import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
test('planning console requires a venue and vote before ready; wiring identifiers survive resize', async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `import {briefing,wiring} from './briefing.js';import {campaign,plan} from './campaign.js';const h={id:'host',x:0,z:20.8,kind:0,vote:-1,ready:false,planning:true};const s={...campaign(),players:{host:h},host:'host',phase:'truck',events:[],serial:0,briefTime:3};const b=briefing(s,'host',i=>{plan(s,{host:i});b.update(s)});window.puzzle=()=>wiring({order:[2,0,3,1],wired:0},i=>window.socket=i.wire);`,
    },
    bundle: true,
    format: 'iife',
    write: false,
  });
  const browser = await chromium.launch({ channel: 'chrome' });
  const errors = [];
  try {
    const p = await browser.newPage({ offline: true });
    p.setDefaultTimeout(2800);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.setContent('<div id="modal"><section id="panel"></section></div>');
    for (const f of ['styles.css', 'hud.css']) await p.addStyleTag({ path: f });
    await p.addScriptTag({ content: bundle.outputFiles[0].text });
    assert.deepEqual(errors, []);
    assert.ok(await p.isDisabled('#ready'));
    await p.click('[data-map="0"]');
    assert.ok(await p.isDisabled('#ready'));
    await p.click('[data-route="2"]');
    await p.click('#ready');
    assert.ok(await p.isEnabled('#launch'));
    await p.click('[data-map="1"]');
    assert.ok(await p.isDisabled('#launch'));
    await p.click('[data-route="1"]');
    assert.ok(
      await p.locator('.blueprint').evaluate((svg) => {
        const { x, y, width, height } = svg.viewBox.baseVal;
        return x < -32 && x + width > 32 && y < -62 && y + height > 23;
      }),
      'the whole of both outer galleries must fit the plan'
    );
    for (const [width, height] of [
      [1440, 840],
      [750, 680],
      [420, 690],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(100);
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector('#panel').scrollWidth <= document.querySelector('#panel').clientWidth + 1
        )
      );
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/plan${width}.png` });
    }
    await p.setViewportSize({ width: 1150, height: 810 });
    await p.evaluate(() => window.puzzle());
    await p.click('[data-wire="2"]');
    assert.equal(await p.evaluate(() => window.socket), 2);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/wire.png` });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
