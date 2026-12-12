import { PeerServer } from 'peer';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import net from 'node:net';
const port = await new Promise((r) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => r(p));
  });
});
let server;
const peerServer = PeerServer({ host: '127.0.0.1', port, path: '/' }, (s) => (server = s));
const url = pathToFileURL(resolve('dist/Cream Spies.html')).href + '?qa&localPeer=' + port;
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: [
    '--enable-gpu',
    '--use-angle=d3d11',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
});
const errors = [];
try {
  const pages = await Promise.all(
    [0, 1, 2].map(async (n) => {
      const p = await browser.newPage({ viewport: { width: 830, height: 530 } });
      p.on('pageerror', (e) => {
        errors.push(e.stack);
        console.error(e.stack);
      });
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await p.goto(url);
      await p.waitForFunction(() => window.heistQA);
      for (let i = 0; i < n; i++) await p.click('#next');
      return p;
    })
  );
  const [h, a, b] = pages;
  if (!process.env.NOIR) await h.click('#edition');
  await h.click('#host');
  await h.waitForSelector('#hud');
  const code = await h.evaluate(() => heistQA.crew.code);
  assert.match(code, /^[A-Z]{4}$/);
  for (const p of [a, b]) {
    await p.click('#join');
    await p.keyboard.press('m');
    assert.equal(await p.inputValue('#code'), 'm');
    assert.equal(await p.textContent('#toast'), '');
    await p.fill('#code', code);
    await p.keyboard.press('Enter');
    await p.waitForSelector('#hud');
  }
  const everyone = (condition) =>
    Promise.all(pages.map((p) => p.waitForFunction(condition, null, { timeout: 13000 })));
  await everyone(() => new Set(Object.values(heistQA.state.players).map((v) => v.kind)).size === 3);
  console.log(
    'Three isolated browsers in',
    code,
    'kinds',
    await h.evaluate(() => Object.values(heistQA.state.players).map((v) => v.kind))
  );
  // Keep the fourth connection open through the host's delayed kick, unlike the usual UI.
  const rejected = await h.evaluate(async () => {
    const host = heistQA.crew,
      received = [];
    let disconnected;
    const closed = new Promise((resolve) => (disconnected = resolve));
    const extra = new host.constructor(
      null,
      {
        onData(_, data) {
          received.push(data.type);
          if (data.type === 'full') heistQA.run(4); // Force another snapshot before the kick.
        },
        onLost: disconnected,
      },
      host.peerOptions
    );
    try {
      await extra.join(host.code);
      await Promise.race([
        closed,
        new Promise((_, reject) => setTimeout(() => reject(Error('No kick')), 5000)),
      ]);
      return received;
    } finally {
      extra.close();
    }
  });
  assert.deepEqual(rejected, ['full'], 'rejected peer must not receive world snapshots');
  async function checkMute(dialog) {
    await h.waitForFunction((name) => heistQA.modal === name, dialog);
    await h.keyboard.press('m');
    await h.waitForFunction(() => !heistQA.crew.muted, null, { timeout: 5000 });
    if (dialog === 'settings') await h.focus('#sense');
    await h.keyboard.press('m');
    assert.ok(await h.evaluate(() => heistQA.crew.muted), `M must mute during ${dialog}`);
    assert.equal(await h.evaluate(() => heistQA.modal), dialog);
  }
  await h.keyboard.press('Escape');
  await checkMute('settings');
  await h.click('#resume');
  await a.keyboard.press('Tab');
  await a.click('[data-gadget="0"]', { timeout: 2400 });
  await a.click('[data-gadget="5"]');
  await a.click('#equip');
  await everyone(() =>
    Object.values(heistQA.state.players)
      .find((v) => v.kind === 1)
      .load.includes(5)
  );
  for (const p of pages) await p.keyboard.press('e');
  await a.waitForFunction(() => heistQA.modal === 'plan');
  const closes = await a.evaluate(() => {
    // Run two sends in one task, before any acknowledgement can arrive.
    const { crew } = heistQA,
      sent = [];
    const send = crew.send;
    crew.send = function (data) {
      sent.push(data.v.closePlan);
      send.call(this, data);
    };
    try {
      document.querySelector('#dismiss').click();
      window.dispatchEvent(new Event('blur'));
      heistQA.run(6);
      return sent;
    } finally {
      crew.send = send;
    }
  });
  assert.deepEqual(closes, [true, true], 'repeat closePlan after blur until acknowledged');
  await a.waitForFunction(() => !heistQA.state.players[heistQA.me].planning);
  await a.keyboard.press('e');
  await a.waitForFunction(() => heistQA.modal === 'plan');
  await h.click('[data-map="1"]');
  await everyone(() => heistQA.state.chosen && heistQA.state.map === 1);
  for (const [i, p] of pages.entries()) {
    await p.click(i ? '[data-route="1"]' : '[data-route="2"]');
    if (i === 2) assert.equal(await h.isDisabled('#launch'), true);
    await p.click('#ready');
  }
  await h.click('#launch');
  await everyone(
    () => heistQA.state.phase === 'heist' && heistQA.state.route === 1 && heistQA.state.open.dock
  );
  console.log('Host gate and 2–1 dock vote verified');
  const gid = await a.evaluate(() => heistQA.me);
  const before = await h.evaluate((id) => heistQA.state.players[id].x, gid);
  await a.keyboard.down('d');
  await a.waitForTimeout(540);
  await a.keyboard.up('d');
  await h.waitForTimeout(350);
  const after = await Promise.all(pages.map((p) => p.evaluate((id) => heistQA.state.players[id].x, gid)));
  console.log('Guest moved from', before, 'to', after);
  assert.ok(after[0] > before + 0.1);
  assert.ok(Math.max(...after) - Math.min(...after) < 0.21);
  if (process.env.NOIR) {
    // Stage both ends of a live circuit. The participants must supply their own input.
    await h.evaluate(() => {
      const s = heistQA.state;
      for (const [i, p] of Object.values(s.players).entries())
        Object.assign(p, {
          outside: false,
          entered: true,
          grace: 30,
          x: [-1.6, 4, 0][i],
          z: -3.3,
          y: 0,
          vy: 0,
        });
    });
    await everyone(() => !heistQA.state.players[heistQA.me].outside);
    await h.keyboard.down('e');
    await h.waitForTimeout(3000);
    assert.equal(await h.evaluate(() => heistQA.state.open.entry), false);
    await a.keyboard.down('e');
    await everyone(() => heistQA.state.open.entry);
    await a.keyboard.up('e');
    await h.keyboard.up('e');
    await a.keyboard.press('c');
    await everyone(() => heistQA.state.cuts.length === 1);
    console.log('PASS: noir street movement, two-person circuit and remote shutter');
    assert.deepEqual(errors, []);
  } else {
    await a.keyboard.press('Digit3');
    await a.keyboard.press('f');
    await everyone(() => Object.values(heistQA.state.players).find((p) => p.kind === 1).cool[5] > 0);
    console.log('Remote EMP, loadout and phase synchronized.');
    await h.evaluate(() => {
      let s = heistQA.state,
        p = Object.values(s.players).find((v) => v.kind === 1);
      p.x = s.lasers[0].x;
      p.z = s.lasers[0].z;
      p.grace = 0;
      p.y = 0;
      s.lasers[0].off = 0;
    });
    await everyone(() => Object.values(heistQA.state.players).find((p) => p.kind === 1).jailed);
    await h.evaluate(() => {
      let s = heistQA.state,
        p = s.players[s.host];
      p.x = 12;
      p.z = 11.85;
      p.y = 0;
    });
    await h.keyboard.down('e');
    await everyone(() => !Object.values(heistQA.state.players).find((p) => p.kind === 1).jailed);
    await h.keyboard.up('e');
    console.log('Host rescue replicated.');
    // Move only to the appropriate station: the regular host simulation must validate every interaction.
    async function visit(client, id) {
      const player = await client.evaluate(() => heistQA.me);
      await h.evaluate(
        ([player, id]) => {
          const s = heistQA.state,
            t = heistQA.maps[1].stations.find((a) => a.id === id);
          Object.assign(s.players[player], {
            x: t.x,
            y: t.y,
            z: t.z + (id === 'vault' ? 1.5 : 0),
            grace: 5,
            vy: 0,
          });
        },
        [player, id]
      );
      await client.keyboard.press('e');
      await h.waitForFunction((id) => heistQA.state.done[id], id, { timeout: 3500 });
    }
    await visit(h, 'entry');
    await visit(a, 'fuse');
    await visit(b, 'security');
    await Promise.all([visit(h, 'west'), visit(a, 'east')]);
    await everyone(() => heistQA.state.open.vault);
    console.log('Fuse, security and split relays replicated');
    await visit(b, 'vault');
    await everyone(() => heistQA.state.stolen);
    await h.evaluate(() => {
      let s = heistQA.state;
      Object.values(s.players).forEach((p, i) => {
        p.x = i - 1;
        p.z = 15.8;
        p.y = 0;
        p.vy = 0;
      });
    });
    await b.keyboard.press('e');
    await everyone(() => heistQA.state.phase === 'won');
    await checkMute('result');
    await h.click('#restart');
    await everyone(() => heistQA.state.phase === 'truck');
    console.log('Party extraction and restart on all clients.');
    await b.close();
    await h.waitForFunction(() => Object.keys(heistQA.state.players).length === 2);
    await a.waitForFunction(() => Object.keys(heistQA.state.players).length === 2);
    console.log('Guest disconnected.');
    assert.deepEqual(errors, []);
  }
} finally {
  console.log('Errors:', errors);
  await browser.close();
  server?.close();
}
process.exit(0);
