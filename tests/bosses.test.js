import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, worldFor, addPlayer, step } from '../gameLogic.js';
import { interact } from '../campaign.js';
import * as encounter from '../bosses.js';
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const dt = 1 / 60;
const work = (v, n, p = v.p) => {
  while (n--) {
    v.use(p, { hold: true });
    v.tick();
  }
};

test('Listener tracks running feet independently; kneeling or leaving earshot clears suspicion', () => {
  for (const map of [0, 1]) {
    const { p, s, tick } = vault(map);
    const ear = s.boss.listener;
    const q = addPlayer(s, 'guest');
    for (const spy of [p, q]) {
      place(spy, ear.x + 1, ear.z, ear.y);
      spy.moving = true;
    }
    tick(25);
    assert.match(encounter.bossHint(s, p), /listener/i);
    p.crouch = true;
    tick(40);
    assert.ok(!p.jailed && q.jailed);
    assert.doesNotMatch(encounter.bossHint(s, p), /listener/i);
    place(p, 12, 11);
    assert.equal(encounter.bossUse(s, p, { hold: true }, dt, worldFor(s)), false);
  }
});

test('Master Chef: standing on a vent fails, jumping over its timed purge frees that wheel for either spy', () => {
  const v = vault(1),
    { s, p, tick } = v;
  const q = addPlayer(s, 'guest');
  place(p, -2.5, -47.6, 3.8);
  place(q, 2.5, -47.6, 3.8);
  work(v, 280);
  assert.equal(s.boss.seals, 0);
  assert.match(encounter.bossHint(s, p), /jump now/i);
  assert.equal(encounter.bossPrompt(s, p), '', 'no E prompt when the correct action is Space');
  p.y = 4.7;
  p.vy = 1;
  tick(22);
  assert.ok(!p.jailed && q.jailed);
  place(p, -2.5, -47.6, 3.8);
  assert.match(encounter.bossPrompt(s, p), /hold/i);
  work(v, 68);
  assert.equal(encounter.bossTarget(s, p).x, 2.5);
  assert.ok(!s.boss.dead);
  place(p, 2.5, -47.6, 0);
  tick(300);
  assert.ok(!p.jailed);
  assert.equal(encounter.bossPrompt(s, p), '');
  place(p, 2.5, -47.6, 4.6).vy = 1;
  tick(232);
  place(p, 2.5, -47.6, 3.8);
  work(v, 70);
  assert.equal(s.boss.dead, true);
});

test('separate spies can vent both wheels on one pulse; a released hold cannot bank progress', () => {
  const v = vault(1),
    { s, p, use, tick } = v;
  const q = addPlayer(s, 'guest');
  place(p, -2.5, -47.6, 4.6).vy = 1;
  place(q, 2.5, -47.6, 4.6).vy = 1;
  tick(301);
  place(p, -2.5, -47.6, 3.8);
  place(q, 2.5, -47.6, 3.8);
  work(v, 35);
  use(p, {});
  for (let k = 0; k < 68; k++) {
    use();
    use(q);
    tick();
    if (k === 40) assert.equal(s.boss.seals, 0);
  }
  assert.equal(s.boss.dead, true);
  assert.equal(s.events.filter((e) => e.type === 'unlock').length, 1);
});

test('The Don: copy only from shadow, then crouch and lift the key as he turns', () => {
  const v = vault(),
    { s, p, tick, use } = v;
  place(p, 4, -43.7).crouch = true;
  tick();
  assert.match(encounter.bossHint(s, p), /wait/i);
  assert.equal(encounter.bossPrompt(s, p), '');
  work(v, 75);
  assert.equal(s.boss.seals, 0);
  place(p, -4, -43.7).crouch = true;
  work(v, 75);
  assert.equal(encounter.bossTarget(s, p).x, 4);
  tick(220);
  place(p, 4, -43.7).crouch = true;
  work(v, 75);
  assert.equal(s.boss.dead, false);
  assert.match(encounter.bossTarget(s, p).label, /key/i);
  place(p, 0, -45.6).crouch = true;
  use();
  assert.equal(s.boss.dead, false);
  tick(180);
  assert.match(encounter.bossHint(s, p), /key/i);
  use();
  assert.equal(s.boss.dead, true);
  assert.equal(s.stolen, false);
  assert.equal(encounter.bossTarget(s, p), null);
  place(p, 0, -46.4);
  use();
  assert.equal(s.stolen, true);
});

test('red sweep gives time to freeze and cannot see through the marble pillar', () => {
  const { p, s, tick } = vault();
  place(p, 4, -43.7);
  tick(65);
  assert.match(encounter.bossHint(s, p), /freeze/i);
  p.crouch = true;
  tick(65);
  assert.ok(!p.jailed);
  place(p, 5.5, -44.25);
  tick(70);
  assert.ok(!p.jailed);
  place(p, 4, -43.7);
  tick(240);
  assert.ok(!p.jailed);
  tick(410);
  assert.ok(p.jailed);
});
const place = (p, x, z, y = 0) => Object.assign(p, { x, z, y, vy: 0, moving: false, crouch: false });
function vault(map = 0) {
  const s = Object.assign(newGame(), { map, stage: 4, phase: 'heist', route: 2 });
  s.done = { entry: true, security: true };
  s.open.vault = true;
  const p = place(s.players.host, 0, -39);
  encounter.startBoss(s);
  const world = worldFor(s);
  const tick = (n = 1, team = Object.values(s.players)) => {
    while (n--) encounter.bossStep(s, team, dt, world);
  };
  function use(q = p, i = { hold: true, use: true }) {
    if (!encounter.bossUse(s, q, i, dt, world)) interact(s, q, i);
  }
  return { s, p, tick, use };
}

test('the threshold wakes the boss only for a free insider; the prize never bypasses the encounter', () => {
  for (const map of [0, 1]) {
    const { s, p, tick, use } = vault(map);
    tick();
    assert.equal(s.boss.active, false);
    place(p, 0, -46.6, map ? 3.8 : 0);
    use();
    assert.equal(s.stolen, false);
    tick(1, []);
    p.jailed = true;
    tick();
    p.jailed = false;
    s.stage = 3;
    tick();
    assert.equal(s.boss.active, false);
    assert.equal(encounter.bossTarget(s, p), null);
    s.stage = 4;
    tick();
    use();
    assert.equal(s.stolen, false);
    assert.equal(s.boss.active, true);
    assert.equal(s.boss.dead, false);
    assert.deepEqual(JSON.parse(JSON.stringify(s.boss)), s.boss);
  }
});

// Rehearse from the vault threshold with normal movement, jumping, patrols and lasers.
// Use the base interior as a physics fixture; this explicitly drives the two boss hooks.
test('both vaults can be cleared solo with normal controls and no upgrades or detections', () => {
  for (const map of [0, 1]) {
    const s = newGame('host', 0, false),
      p = s.players.host;
    step(s, { host: { use: true, map, vote: 2, ready: true, launch: true } });
    assert.equal(s.phase, 'heist');
    s.stage = 4;
    s.open.vault = true;
    s.done = { entry: true, security: true };
    place(p, map ? 0 : -3.75, -38.9).grace = 0;
    encounter.startBoss(s);
    const world = worldFor(s);
    const crawl = { crouch: true },
      hold = { ...crawl, hold: true };
    function go(frames, i = crawl) {
      while (frames--) {
        step(s, { host: i });
        assert.ok(!p.jailed, s.events.at(-1)?.text);
        encounter.bossUse(s, p, i, dt, world);
        encounter.bossStep(s, [p], dt, world);
      }
    }
    if (map) {
      go(780); // wait for the stair laser to pass below the steps
      go(201, { ...crawl, mz: 1 });
      go(61, { ...crawl, mx: -1 });
      go(20);
      for (let j = 0; j < 2; j++) {
        assert.match(encounter.bossHint(s, p), /jump now/i);
        go(1, { jump: true });
        go(110, hold);
        if (!j) {
          go(122, { ...crawl, mx: 1 });
          go(67);
        }
      }
      go(61, { ...crawl, mx: -1 });
    } else {
      go(60); // let the dog head east
      go(128, { ...crawl, mz: 1 });
      go(68, hold);
      go(202, { ...crawl, mx: 1 });
      go(65, hold);
      go(102, { ...crawl, mx: -1 });
      go(67, { ...crawl, mz: 1 });
      go(40, hold);
    }
    assert.ok(s.boss.dead && !s.stolen);
    go(1, { ...crawl, use: true });
    assert.ok(s.stolen);
    assert.equal(s.detections, 0);
  }
});

// Set BOSS_SHOTS to a scratch directory to inspect the two rigs and their arena cues.
test('procedural vault actors and timed tells render and retire in WebGL', async () => {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
      import * as T from 'three';
      import {makeKit} from './celShading.js';
      import {maps} from './proceduralTextures.js';
      import {buildBoss} from './bossArt.js';
      import {startBoss} from './bosses.js';
      import {MAPS} from './maps.js';
      import {buildWorld} from './proceduralModels.js';
      const kit=makeKit(maps()), r=new T.WebGLRenderer({antialias:true}), gl=r.getContext();
      r.toneMapping=T.ACESFilmicToneMapping; r.toneMappingExposure=1.12;
      r.setSize(800,500);
      const camera=new T.PerspectiveCamera(36,1.6,.03,100);
      window.inspectBoss=(map,shots)=>{
        camera.fov=36;camera.updateProjectionMatrix();
        const scene=new T.Scene(), y=map?3.8:0, state={stage:4,map,phase:'heist',stolen:false};
        startBoss(state);
        const key=new T.DirectionalLight(0xffe6bc,2.4), rim=new T.DirectionalLight(0xa6d7ff,1.8);
        key.position.set(-2,3,3);rim.position.set(1,2,-2);
        scene.add(key,rim,new T.HemisphereLight(0xd7e9ff,0xa78374,1.4));
        scene.background=new T.Color(0x302937);
        const rig=buildBoss(scene,kit,map), b=state.boss, p={x:0,z:-43,y};
        b.active=true;
        const snaps={};
        function frame(name,t,eye,focus){
          b.time=t;
          rig.update(state,t,1/60,p);
          camera.position.set(...eye);camera.lookAt(...focus);
          r.render(scene,camera);
          if(shots)snaps[name]=r.domElement.toDataURL();
          const bytes=new Uint8Array(800*500*4);
          gl.readPixels(0,0,800,500,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
          if(gl.getError())throw Error('WebGL error: '+name);
          return bytes;
        }
        const front=[0,y+1.6,-41.3], focus=[0,y+1.38,-46.25];
        const a=frame('front',map?1:4.97,front,focus);
        const c=frame('cue',map?4.7:1.9,front,focus);
        const diff=a.reduce((n,x,i)=>n+(Math.abs(x-c[i])>8),0);
        const wide=[0,y+5,-34], mid=[0,y+1,-46];
        frame('wide',1,wide,mid);
        const {calls,triangles}=r.info.render;
        if(shots){
          frame('profile',1,[4.7,y+1.6,-46.25],focus);
          frame('rear',1,[0,y+1.6,-51],focus);
          frame('listener',2,[b.listener.x+3,y+1.45,b.listener.z+2],[b.listener.x,y+1,b.listener.z]);
          scene.remove(...scene.children.filter(o=>o.isLight));
          buildWorld(scene,kit,MAPS[map]);
          camera.fov=62;camera.updateProjectionMatrix();
          frame('arena',map?4.65:1.3,[0,y+3.1,-39.2],[0,y+.95,-46]);
        }
        b.dead=true;
        rig.update(state,10,1/60,p);
        return {diff,calls,triangles,snaps,retired:!scene.getObjectByName('vault-encounter').visible};
      };`,
    },
    bundle: true,
    write: false,
    format: 'iife',
  });
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || 'chrome',
    args: ['--enable-gpu', '--use-angle=d3d11'],
  });
  try {
    const page = await browser.newPage({ offline: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const map of [0, 1]) {
      const dir = process.env.BOSS_SHOTS;
      const { snaps, ...info } = await page.evaluate(
        ([m, shots]) => window.inspectBoss(m, shots),
        [map, !!dir]
      );
      if (dir) {
        console.log(map, info);
        for (const [name, url] of Object.entries(snaps))
          writeFileSync(`${dir}/boss-${map}-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
      }
      assert.deepEqual(errors, []);
      assert.ok(
        info.diff > 1500 && info.calls > 0 && info.calls <= 36 && info.triangles < 40000 && info.retired,
        JSON.stringify(info)
      );
    }
  } finally {
    await browser.close();
  }
});
