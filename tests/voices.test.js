import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from 'playwright';
test('all 70 Finnish / English takes decode offline with nonzero PCM and the queue stops on mute', async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `export { Dialogue } from './dialogue.js';export {takes} from './dialogueBank.js';`,
    },
    bundle: true,
    write: false,
    globalName: 'voice',
  });
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ offline: true });
    await p.addScriptTag({ content: bundle.outputFiles[0].text });
    const data = await p.evaluate(async () => {
      const ctx = new AudioContext(),
        n = ctx.createAnalyser();
      n.connect(ctx.destination);
      const d = new voice.Dialogue({ context: ctx, getInput: () => n }, () => {});
      let bad = [];
      for (const k of Object.keys(voice.takes)) {
        const buf = await d.decode(k);
        const peak = buf.getChannelData(0).reduce((a, v) => Math.max(a, Math.abs(v)), 0);
        if (peak < 0.03 || !Number.isFinite(peak) || buf.duration < 0.55) bad.push(k);
      }
      await ctx.resume();
      d.say('intro', 'fi');
      d.say('mic', 'en');
      const pcm = new Float32Array(2048);
      let peak = 0;
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 25));
        n.getFloatTimeDomainData(pcm);
        peak = Math.max(peak, ...pcm.map(Math.abs));
      }
      d.stop();
      await new Promise((r) => setTimeout(r, 140));
      n.getFloatTimeDomainData(pcm);
      const tail = Math.max(...pcm.map(Math.abs));
      await ctx.close();
      return { count: Object.keys(voice.takes).length, bad, peak, tail };
    });
    console.log(data);
    assert.equal(data.count, 70);
    assert.deepEqual(data.bad, []);
    assert.ok(data.peak > 0.002 && data.tail < 0.0001);
  } finally {
    await b.close();
  }
});
