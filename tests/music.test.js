import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

let browser, page;
before(async () => {
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('..', import.meta.url)),
      contents: `export { Foley } from './proceduralAudio.js'; export { AudioListener } from 'three';`,
    },
    bundle: true, globalName: 'audio', write: false,
  });
  browser = await chromium.launch({ channel: 'chrome' });
  page = await browser.newPage({ offline: true });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(() => {
    // Advance Chrome's real audio clock, not a simulated wall clock or a mock AudioParam.
    window.render = async (seconds, tick, interval = .1) => {
      const ctx = new OfflineAudioContext(2, 24000 * seconds, 24000);
      const listener = ctx.createGain();
      listener.connect(ctx.destination);
      const sound = new audio.Foley({ context: ctx, getInput: () => listener });
      const stops = [];
      for (let i = 1; i * interval < seconds; i++) {
        stops.push(ctx.suspend(i * interval).then(() => {
          try { tick(sound, i, interval); } finally { ctx.resume(); }
        }));
      }
      tick(sound, 0, interval);
      const result = await ctx.startRendering();
      await Promise.all(stops);
      const left = result.getChannelData(0), right = result.getChannelData(1);
      const rms = (start, end, samples = left) => {
        const slice = samples.subarray(start * ctx.sampleRate, end * ctx.sampleRate);
        return Math.sqrt(slice.reduce((sum, s) => sum + s * s, 0) / slice.length);
      };
      const peak = Math.max(...[left, right].map(a => a.reduce((max, v) => Math.max(max, Math.abs(v)), 0)));
      return { peak, rms, left, right, master: listener.gain.value };
    };
  });
});
after(async () => browser?.close());

test('live Three listener: score, street mix, silence and restart', { timeout: 15000 }, async t => {
  const levels = await page.evaluate(async () => {
    const listener = new audio.AudioListener(), ctx = listener.context;
    const f = new audio.Foley(listener), meter = ctx.createAnalyser();
    listener.getInput().connect(meter);
    const pcm = new Float32Array(meter.fftSize);
    const read = async (state, settle = 0) => {
      const start = ctx.currentTime;
      let peak = 0;
      while (ctx.currentTime < start + settle + .42) {
        f.update(.025, state);
        await new Promise(resolve => setTimeout(resolve, 25));
        if (ctx.currentTime < start + settle) continue;
        meter.getFloatTimeDomainData(pcm);
        peak = Math.max(peak, ...pcm.map(Math.abs));
      }
      return peak;
    };
    try {
      await f.resume();
      const score = await read({ active: true });
      const street = await read({ active: true, outside: true, moving: true, boss: true });
      f.music(false);
      f.mute(true);
      const silent = await read({ active: true, outside: true }, .52);
      f.music(true);
      const restart = await read({ active: true, tension: 1 });
      return { score, street, silent, restart, master: listener.getMasterVolume() };
    } finally { await ctx.close(); }
  });
  t.diagnostic(JSON.stringify(levels));
  assert.ok(levels.score > .005 && levels.street > .005 && levels.street < 1);
  assert.ok(levels.silent < .00001 && levels.restart > .001);
  assert.equal(levels.master, 1);
});

test('heist one-shots have body, texture and finite tails with the score disabled', async t => {
  const cues = await page.evaluate(async () => {
    const levels = {};
    for (const name of ['milk','buy','deny','climb','rope','land','double','scout','cut','hackStart',
      'link','boss','hit','enter','rain','intel','jump','hack','win','start','alert','jam']) {
      const { peak, rms, left } = await render(2, (f, i) => {
        if (!i) { f.music(false); f.play(name); }
      }, 2);
      const slope = left.map((v, i) => v - (left[i - 1] || 0));
      levels[name] = { peak, body: rms(0, .6), texture: rms(0, .35, slope), tail: rms(1.9, 2) };
    }
    return levels;
  });
  t.diagnostic('Peaks: ' + JSON.stringify(Object.fromEntries(Object.entries(cues).map(([k, v]) => [k, v.peak.toFixed(3)]))));
  for (const [name, { peak, body, texture, tail }] of Object.entries(cues)) {
    assert.ok(peak < .85 && body > .001 && texture > .0001 && tail < .00001, name);
  }
  assert.ok(cues.jump.texture > .002 && cues.land.texture > .002, 'takeoff and impact texture');
});

test('stereo night rain, drone, terminal and alarm stop without update timers', async t => {
  const stages = await page.evaluate(async () => {
    const { rms, peak, left, right } = await render(8, (f, i, dt) => {
      if (i === 0) f.music(false);
      if (i >= 60) return; // lost frame loop, no explicit teardown
      f.update(dt, { active: i < 10 || i >= 20, outside: i < 20 || i >= 50, drone: i >= 20 && i < 30,
        hack: i >= 30 && i < 40 ? (i - 29) / 10 : 0, alarm: i >= 50, laser: i >= 50 ? 1 : 0 });
    });
    return { peak, rain: rms(.3, 1), stereo: rms(.3, 1, right.map((v, i) => v - left[i])),
      menu: rms(1.7, 2), scout: rms(2.4, 3), hack: rms(3.4, 4), dry: rms(4.7, 5),
      alarm: rms(5.3, 6), tail: rms(7, 8) };
  });
  t.diagnostic(JSON.stringify(stages));
  for (const key of ['rain', 'stereo', 'scout', 'hack', 'alarm']) assert.ok(stages[key] > .001, key);
  for (const key of ['menu', 'dry', 'tail']) assert.ok(stages[key] < .00001, key);
  assert.ok(stages.peak < .9);
});

test('paw pairs are softer than a stride, with separate rope and climb contacts and no airborne steps', async t => {
  const gait = await page.evaluate(async () => {
    const sample = async (state) => {
      const { peak, rms, left, right } = await render(1, (f, _, dt) => {
        f.update(dt, { moving: true, ...state });
      }, .02);
      // actors.js: one indoor crouch cycle covers 1 m with quarter-cycle
      // plants. A running stride covers 1.72 m, with two plants.
      const spacing = state.crouch ? 1 / (4 * 2.26) : 1.72 / (2 * 5.15);
      return { peak, energy: rms(0, .8), paws: [0, 1, 2, 3].map(n => rms(n * spacing, n * spacing + .065)),
        side: rms(0, .8, right.map((v, i) => v - left[i])) };
    };
    return { walk: await sample({}), sneak: await sample({ crouch: true }),
      air: await sample({ airborne: true }), climb: await sample({ climbing: true, airborne: true }),
      rope: await sample({ rope: true }), paused: await sample({ active: false }) };
  });
  t.diagnostic(`Walk RMS ${gait.walk.energy.toFixed(5)}, sneak RMS ${gait.sneak.energy.toFixed(5)}`);
  assert.equal(gait.air.peak, 0);
  assert.equal(gait.paused.peak, 0);
  assert.ok(gait.sneak.paws.every(v => v > .002));
  assert.ok(gait.walk.paws.every(v => v > .008));
  assert.ok(gait.walk.energy > gait.sneak.energy * 1.6 && gait.sneak.side > .0001);
  assert.ok(gait.climb.energy > .001 && gait.rope.energy > .001);
});

test('the head, bridge, map transposition, alert walk and boss syncopation reach the speakers', async t => {
  const mix = await page.evaluate(async () => {
    const sample = async (state, length = 4) => {
      const { peak, rms, left, right } = await render(length, (sound, _, dt) => {
        sound.mute(true); // isolate the band
        sound.update(dt, { active: true, ...state });
      });
      const slope = right.map((v, i) => v - (right[i - 1] || 0));
      const beat = 60 / 71;
      // Project the opening bass and held horn onto concert pitches. A change
      // in the random brush noise alone must not pass the transposition check.
      const partial = (hz, start, end) => {
        let x = 0, y = 0;
        for (let i = Math.floor(start * 24000); i < end * 24000; i++) {
          const angle = 2 * Math.PI * hz * i / 24000;
          x += right[i] * Math.cos(angle);
          y += right[i] * Math.sin(angle);
        }
        return 2 * Math.hypot(x, y) / (24000 * (end - start));
      };
      return { peak, energy: rms(0, length), brush: rms(beat, beat * 1.4, slope),
        walk: rms(beat, beat * 1.2), syncopation: rms(beat * 1.5, beat * 1.65),
        stereo: rms(.5, 3, right.map((v, i) => v - left[i])),
        D: partial(73.416, .1, .53), F: partial(87.307, .1, .53),
        horn: partial(1046.5, 1, 1.4),
        bridge: length > 57 ? rms(0, 3, left.slice(0, 72000).map((v, i) => v - left[i + Math.round(64 * beat * 24000)])) : 0,
        piano: length > 111 ? rms(108.4, 111.2) : 0 };
    };
    return { head: await sample({}, 112), shade: await sample({ shadow: true }), alert: await sample({ tension: 1 }),
      boss: await sample({ boss: true, tension: 1 }), other: await sample({ map: 1 }) };
  });
  t.diagnostic(`Score RMS ${mix.head.energy.toFixed(5)}, boss peak ${mix.boss.peak.toFixed(5)}`);
  for (const result of Object.values(mix)) {
    assert.ok(result.peak < .85 && result.energy > .005 && result.stereo > .001);
  }
  assert.ok(mix.head.brush > .002, 'brush swish');
  assert.ok(mix.head.bridge > .02, 'bridge');
  assert.ok(mix.alert.walk > mix.head.walk * 1.1, 'walking bass');
  assert.ok(mix.boss.syncopation > mix.alert.syncopation * 1.25, '3+3+2');
  assert.ok(mix.head.D > mix.head.F * 3 && mix.other.F > mix.other.D * 3, 'D minor to F minor');
  assert.ok(mix.head.horn > .003 && mix.head.horn > 1.4 * mix.shade.horn, 'muted bell');
  assert.ok(mix.head.piano > .006, 'second chorus');
});

test('only play runs the score; toggling music leaves effects and the listener independent', async (t) => {
  const levels = await page.evaluate(async () => {
    const { rms, peak, master } = await render(6, (sound, i, dt) => {
      if (i === 0) sound.mute(true);
      if (i === 15) sound.music(false);
      if (i === 23) { sound.mute(false); sound.play('step'); }
      if (i === 30) sound.music(true);
      sound.update(dt, { active: i >= 5 && i < 45 });
    });
    return { menu: rms(0, .5), score: rms(.5, 1.5), off: rms(2, 2.3), step: rms(2.3, 2.5),
      resumed: rms(3, 4.5), paused: rms(5, 6), peak, master };
  });
  t.diagnostic(JSON.stringify(levels));
  for (const key of ['menu', 'off', 'paused']) assert.ok(levels[key] < .00001, key);
  for (const key of ['score', 'step', 'resumed']) assert.ok(levels[key] > .002, key);
  assert.ok(levels.peak < 1);
  assert.equal(levels.master, 1);
});
