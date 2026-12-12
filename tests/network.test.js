// Real, isolated Chromium clients; no public matchmaking, external ICE or real microphone.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import { build } from 'esbuild';
import { chromium } from 'playwright';

let broker, browser, port, script;
const pageErrors = [];

before(async () => {
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL('..', import.meta.url)),
      contents: `
      import * as THREE from 'three';
      import { Crew } from './networkVoip.js';
      import { Foley } from './proceduralAudio.js';
      Object.assign(window, { THREE, Crew, Foley });
    `,
    },
    bundle: true,
    write: false,
    format: 'iife',
  });
  script = bundle.outputFiles[0].text;
  // PeerServer owns recurring timers, so isolate them for clean teardown.
  broker = new Worker(
    `
    const {parentPort, workerData} = require('node:worker_threads');
    const {PeerServer} = require('node:module').createRequire(workerData)('peer');
    PeerServer({host:'127.0.0.1', port:0, expire_timeout:500, cleanup_out_msgs:100},
      server => parentPort.postMessage(server.address().port));
  `,
    { eval: true, workerData: import.meta.url }
  );
  [port] = await once(broker, 'message');
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
});

after(async () => {
  await browser?.close();
  await broker?.terminate();
  assert.deepEqual(pageErrors, []);
});

async function client(t) {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(10000);
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.addScriptTag({ content: script });
  await page.evaluate((port) => {
    window.inputs = [];
    const devices = navigator.mediaDevices;
    const capture = devices.getUserMedia.bind(devices);
    devices.getUserMedia = async (options) => {
      const stream = await capture(options);
      inputs.push(...stream.getTracks());
      return stream;
    };
    window.events = { joined: [], left: [], data: [], errors: [], lost: 0 };
    window.listener = new THREE.AudioListener();
    const meter = listener.context.createAnalyser();
    listener.getInput().connect(meter);
    const buffer = new Float32Array(meter.fftSize);
    window.rms = () => {
      meter.getFloatTimeDomainData(buffer);
      return Math.sqrt(buffer.reduce((s, v) => s + v * v, 0) / buffer.length);
    };
    window.crew = new Crew(
      listener,
      {
        onJoin: (id) => events.joined.push(id),
        onLeave: (id) => events.left.push(id),
        onData: (id, data) => events.data.push([id, data]),
        onError: (message) => events.errors.push(message),
        onLost: () => events.lost++,
      },
      { host: '127.0.0.1', port, secure: false, config: { iceServers: [] } }
    );
  }, port);
  return page;
}

async function room(t) {
  const pages = await Promise.all([client(t), client(t), client(t)]);
  const [host, ...guests] = pages;
  const code = await host.evaluate(() => crew.host());
  assert.match(code, /^[A-Z]{4}$/);
  await Promise.all(guests.map((page) => page.evaluate((code) => crew.join(code), code)));
  await host.waitForFunction(() => events.joined.length === 2);
  const ids = await Promise.all(pages.map((page) => page.evaluate(() => crew.id)));
  return { pages, ids, code };
}

test('four-character room routes ordered inputs, private replies and 20 Hz snapshots', async (t) => {
  const {
    pages: [host, a, b],
    ids: [hID, aID, bID],
    code,
  } = await room(t);
  assert.equal(new Set([hID, aID, bID]).size, 3);
  assert.equal(hID, `cream-spies-after-v4-${code}`, 'do not mix narrow and expanded map versions');
  assert.deepEqual(await host.evaluate(() => [crew.isHost, crew.code, events.joined.sort()]), [
    true,
    code,
    [aID, bID].sort(),
  ]);
  for (const guest of [a, b]) {
    assert.deepEqual(await guest.evaluate(() => [crew.isHost, crew.code, events.joined]), [false, code, []]);
  }
  await a.evaluate(() => crew.send({ type: 'input', jump: true, level: 0.25 }));
  await host.waitForFunction(() => events.data.length);
  assert.deepEqual(await host.evaluate(() => events.data), [
    [aID, { type: 'input', jump: true, level: 0.25 }],
  ]);
  await host.evaluate(async (id) => {
    crew.sendTo(id, { type: 'private' });
    for (let tick = 0; tick < 5; tick++) {
      crew.send({ type: 'world', tick });
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }, bID);
  const snapshots = Array.from({ length: 5 }, (_, tick) => [hID, { type: 'world', tick }]);
  for (const guest of [a, b]) {
    await guest.waitForFunction(() => events.data.at(-1)?.[1].tick === 4);
    assert.deepEqual(
      await guest.evaluate(() => events.data),
      guest === a ? snapshots : [[hID, { type: 'private' }], ...snapshots]
    );
  }
  await host.evaluate((id) => crew.kick(id), bID);
  await b.waitForFunction(() => events.lost === 1);
  assert.deepEqual(await host.evaluate(() => events.left), [bID]);
  assert.equal(await a.evaluate(() => events.lost), 0);
  await host.evaluate(() => crew.close());
  await a.waitForFunction(() => events.lost === 1);
  for (const page of [host, a, b]) {
    assert.deepEqual(await page.evaluate(() => events.errors), []);
  }
});

test('room errors reject, closed attempts are cancelled and the crew can be reused', async (t) => {
  const page = await client(t);
  await assert.rejects(
    page.evaluate(() => crew.join('X!')),
    /four-character/i
  );
  await assert.rejects(
    page.evaluate(() => crew.join('AAAA')),
    /room|host/i
  );
  assert.equal(await page.evaluate(() => events.errors.some((msg) => typeof msg === 'string')), true);
  await assert.rejects(
    page.evaluate(() => {
      const pending = crew.host();
      crew.close();
      return pending;
    }),
    /cancel|closed/i
  );
  assert.match(await page.evaluate(() => crew.host()), /^[A-Z]{4}$/);
  await page.evaluate(() => crew.close());
});

test('mic is opt-in, meters real fake-device PCM without sidetone and releases tracks', async (t) => {
  const page = await client(t);
  assert.deepEqual(await page.evaluate(() => [crew.muted, crew.level(), inputs.length]), [true, 0, 0]);
  assert.equal(await page.evaluate(() => crew.mic(true)), true);
  await page.waitForFunction(() => (window.loud = crew.level()) > 0);
  const [level, local, muted] = await page.evaluate(() => [loud, rms(), crew.muted]);
  assert.ok(level > 0 && level <= 1);
  assert.equal(local, 0);
  assert.equal(muted, false);
  assert.equal(await page.evaluate(() => crew.mic(false)), false);
  assert.deepEqual(await page.evaluate(() => [crew.muted, crew.level(), inputs.map((t) => t.readyState)]), [
    true,
    0,
    ['ended'],
  ]);
  assert.deepEqual(
    await page.evaluate(async () => {
      const pending = crew.mic(true);
      crew.close();
      return [await pending, crew.muted, inputs.map((t) => t.readyState)];
    }),
    [false, true, ['ended', 'ended']]
  );
  assert.deepEqual(
    await page.evaluate(async () => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Denied', 'NotAllowedError');
      };
      return [await crew.mic(true), crew.muted, crew.level(), typeof events.errors.at(-1)];
    }),
    [false, true, 0, 'string']
  );
});

// Chrome's synthetic capture device emits intermittent beeps, not a steady tone.
async function peak(page, distance) {
  return page.evaluate(async (distance) => {
    avatar.position.z = -distance;
    avatar.updateMatrixWorld(true);
    await new Promise((resolve) => setTimeout(resolve, 250));
    const end = performance.now() + 1200;
    let peak = 0;
    while (performance.now() < end) {
      peak = Math.max(peak, rms());
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return peak;
  }, distance);
}

test('one-sided voice reaches muted host and guest, follows avatar distance and cleans up', async (t) => {
  const { pages, ids } = await room(t);
  const [host, a, b] = pages;
  const [hID, aID, bID] = ids;
  await Promise.all(
    pages.map((page) =>
      page.evaluate(async (ids) => {
        await listener.context.resume();
        listener.updateMatrixWorld();
        window.avatar = new THREE.Group();
        // Let B receive its roster late (signalling can outrun game snapshots).
        if (crew.id !== ids[2]) crew.roster(ids);
        crew.attach(crew.id === ids[1] ? ids[2] : ids[1], avatar);
      }, ids)
    )
  );
  assert.equal(await a.evaluate(() => crew.mic(true)), true);
  await host.waitForFunction(() => rms() > 0.001);
  assert.equal(await b.evaluate(() => rms()), 0);
  await b.evaluate((ids) => crew.roster(ids), ids);
  await b.waitForFunction(() => rms() > 0.001);
  for (const page of [host, b]) {
    assert.deepEqual(
      await page.evaluate(() => [
        crew.muted,
        inputs.length,
        avatar.children.length,
        avatar.children[0] instanceof THREE.PositionalAudio,
        events.data,
      ]),
      [true, 0, 1, true, []]
    );
  }
  const near = await peak(host, 1);
  const far = await peak(host, 30);
  t.diagnostic(`received PCM peak RMS near=${near.toFixed(5)} far=${far.toFixed(5)}`);
  assert.ok(near > 0.001 && far < near * 0.3);

  // Both guests speaking at once must not produce duplicate playback or drop A's stream.
  assert.equal(await b.evaluate(() => crew.mic(true)), true);
  await Promise.all([a, b].map((page) => page.waitForFunction(() => rms() > 0.001)));
  assert.equal(await b.evaluate(() => crew.mic(false)), false);
  assert.ok((await peak(a, 1)) < 0.0001);
  assert.equal(await b.evaluate(() => crew.mic(true)), true);
  await a.waitForFunction(() => rms() > 0.001);
  assert.equal(await a.evaluate(() => avatar.children.length), 1);
  await a.evaluate(() => crew.close());
  await host.waitForFunction((id) => events.left.includes(id), aID);
  for (const page of [host, b]) {
    assert.equal(
      await page.evaluate(
        (ids) => {
          crew.roster(ids);
          return avatar.children.length;
        },
        [hID, bID]
      ),
      0
    );
  }
  await host.evaluate(() => crew.close());
  await b.waitForFunction(() => events.lost === 1);
  assert.equal(await b.evaluate(() => inputs.every((t) => t.readyState === 'ended')), true);
  for (const page of pages) assert.deepEqual(await page.evaluate(() => events.errors), []);
});

test('silent sleep action and audible Foley cues render, finite PCM with a quiet tail', async (t) => {
  const page = await client(t);
  const cues = [
    'start',
    'capture',
    'rescue',
    'pickup',
    'hack',
    'steal',
    'win',
    'busted',
    'jump',
    'jam',
    'g0',
    'g1',
    'g2',
    'g3',
    'rat',
    'creak',
    'slam',
    'wire',
    'rage',
    'g4',
    'g5',
    'g6',
    'g7',
    'click',
    'step',
    'land',
  ];
  const peaks = await page.evaluate(async (cues) => {
    const peaks = {};
    for (const cue of cues) {
      const context = new OfflineAudioContext(1, 48000, 24000);
      THREE.AudioContext.setContext(context);
      const foley = new Foley(new THREE.AudioListener());
      foley.play(cue);
      const pcm = (await context.startRendering()).getChannelData(0);
      const peak = (samples) => samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
      peaks[cue] = [peak(pcm), peak(pcm.subarray(-2400))];
    }
    THREE.AudioContext.setContext(listener.context);
    return peaks;
  }, cues);
  for (const cue of cues) {
    const [max, tail] = peaks[cue];
    if (cue === 'g3') {
      assert.equal(max, 0);
      continue;
    }
    assert.ok(max > 0.001 && max < 1 && tail < 0.0001, `${cue}: peak ${max}, tail ${tail}`);
  }
});

test('Foley unlock, footsteps, laser proximity, alarm and effects-only mute', async (t) => {
  const page = await client(t);
  const levels = await page.evaluate(async () => {
    const foley = new Foley(listener);
    await listener.context.suspend();
    await foley.resume();
    const measure = async (state, settle = 0) => {
      let peak = 0;
      for (let frame = 0; frame < settle + 12; frame++) {
        foley.update(0.016, state);
        await new Promise((resolve) => setTimeout(resolve, 16));
        if (frame >= settle) peak = Math.max(peak, rms());
      }
      return peak;
    };
    const walk = await measure({ moving: true });
    await measure({});
    const sneak = await measure({ moving: true, crouch: true });
    const far = await measure({ laser: 0.2 }, 12);
    const near = await measure({ laser: 1 }, 12);
    const alarm = await measure({ alarm: true }, 12);
    foley.mute(true);
    const muted = await measure({ alarm: true, laser: 1, moving: true }, 12);
    foley.mute(false);
    const back = await measure({ laser: 1 }, 12);
    const idle = await measure({}, 24);
    return { walk, sneak, far, near, alarm, muted, back, idle, master: listener.getMasterVolume() };
  });
  t.diagnostic(JSON.stringify(levels));
  assert.ok(levels.walk > levels.sneak * 1.5 && levels.sneak > 0.0001);
  assert.ok(levels.near > levels.far * 2 && levels.far > 0.0001);
  assert.ok(levels.alarm > 0.001 && levels.back > 0.001);
  assert.ok(levels.muted < 0.0001 && levels.idle < 0.0001);
  assert.equal(levels.master, 1);
});
