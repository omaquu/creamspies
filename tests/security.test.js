import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSecurity, security } from '../security.js';
import { fire, updateGadgets, zip, GADGETS } from '../gadgets.js';

function fixture(route = 1, map = 0, extra = {}) {
  const layout = {
    id: map,
    solids: [],
    doors: [],
    patrols: [
      [
        [0, 0],
        [0, -9],
      ],
    ],
    ratPaths: [],
    extraRats: [],
    cameras: [],
    dronePaths: [],
    ...extra,
  };
  const p = {
    id: 'cat',
    x: 0,
    y: 0,
    z: 13,
    yaw: 0,
    vy: 0,
    voice: 0,
    exposure: 0,
    moving: false,
    grace: 0,
    cool: Array(8).fill(0),
    slot: 0,
    load: [3, 0, 1],
  };
  const s = {
    time: 0,
    map,
    route,
    players: { cat: p },
    serial: 0,
    events: [],
    effects: [],
    open: {},
    tracks: [],
    lasers: [],
  };
  spawnSecurity(s, layout);
  const world = {
    layout,
    firstHit: () => 1,
    emit(s, type, player, text) {
      s.events.push({ id: ++s.serial, type, player, text });
    },
    capture(s, p, reason) {
      p.jailed = true;
      p.reason = reason;
    },
  };
  function tick(n = 1) {
    for (let j = 0; j < n; j++) {
      s.time += 0.05;
      updateGadgets(s, 0.05, world);
      security(s, Object.values(s.players), 0.05, world);
    }
  }
  return { s, p, world, tick, g: s.guards[0] };
}

// Independent segment vs expanded cuboids fixture, including live door changes.
function geometry({ s, world }) {
  world.firstHit = (a, b, pad = 0, skip = null) => {
    let t = 1;
    for (const o of [...world.layout.solids, ...world.layout.doors]) {
      if (o === skip || s.open[o.id]) continue;
      let near = 0,
        far = 1;
      for (const [k, min, max] of [
        ['x', o.x - o.w / 2 - pad, o.x + o.w / 2 + pad],
        ['z', o.z - o.d / 2 - pad, o.z + o.d / 2 + pad],
        ['y', o.base ?? 0, o.h],
      ]) {
        const delta = b[k] - a[k];
        if (!delta) {
          if (a[k] < min || a[k] > max) far = -1;
          continue;
        }
        const u = (min - a[k]) / delta,
          v = (max - a[k]) / delta;
        near = Math.max(near, Math.min(u, v));
        far = Math.min(far, Math.max(u, v));
      }
      if (near <= far) t = Math.min(t, near);
    }
    return t;
  };
}
test('patrol detours around a crate, waits at a locked partition and proceeds when it opens', () => {
  const f = fixture(1, 1, {
    solids: [{ type: 'crate', x: 0, z: -2, w: 3, d: 1, h: 2 }],
    doors: [{ id: 'gate', x: 0, z: -6, w: 48, d: 1, h: 3 }],
  });
  geometry(f);
  const { g, tick, s, world } = f;
  let widest = 0;
  for (let j = 0; j < 175; j++) {
    const prev = { ...g, y: 0.6 };
    tick();
    assert.equal(world.firstHit(prev, { ...g, y: 0.6 }, 0.38), 1);
    widest = Math.max(widest, Math.abs(g.x));
  }
  assert.ok(g.z > -5.12);
  s.open.gate = true;
  for (let j = 0; j < 160 && g.next === 1; j++) {
    tick();
    widest = Math.max(widest, Math.abs(g.x));
  }
  assert.ok(widest > 1.88);
  assert.equal(g.next, 0);
});

test('sight is occluded; chase remembers the last visible spot, not a hidden player, then expires', () => {
  const { s, p, g, world, tick } = fixture();
  p.z = -5;
  world.firstHit = (a, b) => (a.y > 1 ? 0.4 : 1);
  tick();
  assert.equal(p.exposure, 0);
  world.firstHit = () => 1;
  tick(3);
  assert.equal(g.mode, 'chase');
  assert.ok(p.exposure > 0);
  assert.equal(s.events.filter((e) => e.type === 'alert').length, 1);
  p.inVent = true;
  p.x = 5;
  tick(15);
  assert.equal(g.mode, 'chase');
  assert.equal(g.x, 0);
  assert.equal(p.exposure, 0);
  tick(70);
  assert.equal(g.mode, 'patrol');
  p.inVent = false;
  p.x = g.x;
  p.z = g.z - Math.cos(g.yaw) * 2;
  tick(40);
  assert.ok(p.jailed);
});

test('sweeping cameras respect height and cover, and count exposure after grace', () => {
  const { p, s, tick, world } = fixture(1, 1, { patrols: [], cameras: [{ x: 0, z: 0, yaw: 0 }] });
  p.z = -3;
  p.grace = 1;
  tick();
  assert.notEqual(s.cameras[0].yaw, 0);
  assert.equal(p.exposure, 0);
  p.grace = 0;
  p.y = 3.8;
  tick();
  assert.equal(p.exposure, 0);
  p.y = 0;
  world.firstHit = () => 0.5;
  tick();
  assert.equal(p.exposure, 0);
  world.firstHit = () => 1;
  tick();
  assert.ok(p.exposure > 0);
});

test('roof drone patrol spot is vertical, occluded and emits once on entry', () => {
  const { p, s, tick, world } = fixture(2, 1, {
    patrols: [],
    dronePaths: [
      [
        [0, 0],
        [6, 0],
      ],
    ],
  });
  p.z = 2.7;
  tick();
  assert.equal(p.exposure, 0);
  p.z = 2;
  p.y = 3.8;
  tick(4);
  assert.ok(p.exposure > 0);
  assert.ok(s.drones[0].x > 0);
  assert.equal(s.events.filter((e) => e.type === 'drone').length, 1);
  world.firstHit = () => 0.5;
  tick(10);
  assert.equal(p.exposure, 0);
});

test('EMP disables nearby cameras, drones and the nearest edge of long lasers for eight seconds', () => {
  const { s, p, tick, world } = fixture(2, 1, {
    patrols: [],
    dronePaths: [
      [
        [0, 0],
        [6, 0],
      ],
    ],
    cameras: [
      { x: 0, z: 0, yaw: 0 },
      { x: 8, z: 0, yaw: 1 },
    ],
  });
  s.lasers = [
    { x: 9, z: 0, w: 8, d: 0.1, off: 0 },
    { x: 0, z: -8, w: 6, d: 0.2, off: 0 },
  ];
  p.z = 2;
  p.load = [5];
  fire(s, p, { tx: 0, ty: 0, tz: 0 }, world);
  tick(5);
  const timers = () => [...s.lasers, ...s.cameras, ...s.drones].map((d) => d.off);
  assert.deepEqual(timers(), [8, 0, 8, 0, 8]);
  p.exposure = 0;
  tick(159);
  assert.ok(s.drones[0].off > 0);
  assert.equal(p.exposure, 0);
  tick();
  assert.ok(p.exposure > 0);
  assert.ok(p.cool[5] > 0);
  assert.deepEqual(timers(), [0, 0, 0, 0, 0]);
});

test('a still box fools guards; wobble alerts immediately even behind a guard', () => {
  const { p, s, g, tick, world } = fixture();
  p.load = [4];
  p.z = -3;
  fire(s, p, {}, world);
  tick(5);
  assert.equal(p.exposure, 0);
  assert.equal(g.mode, 'patrol');
  p.z = 2;
  p.moving = true;
  tick(3);
  assert.equal(g.mode, 'chase');
  assert.deepEqual(
    s.events.filter((e) => e.type === 'box').map((e) => e.text),
    ['Wait... did that box just move?!']
  );
  p.moving = false;
  tick(25);
  assert.equal(p.exposure, 0);
  assert.ok(!p.jailed);
});

test('sewer tracks double the footfall radius for only the first 180 seconds', () => {
  function heard(z, time) {
    const f = fixture(0);
    f.s.time = time;
    Object.assign(f.p, { z, moving: true });
    f.tick();
    return f;
  }
  const wet = heard(5, 179);
  assert.equal(wet.g.mode, 'investigate');
  assert.equal(wet.s.tracks.length, 1);
  assert.ok(wet.s.tracks[0].life > 0);
  const dry = heard(5, 180);
  assert.equal(dry.g.mode, 'patrol');
  assert.equal(dry.s.tracks.length, 0);
  assert.equal(heard(2.5, 180).g.mode, 'investigate');
  assert.equal(heard(7, 179).g.mode, 'patrol');
  wet.p.moving = false;
  wet.tick(260);
  assert.equal(wet.s.tracks.length, 0);
});

test('a loud microphone or running on the fragile roof draws dogs beyond normal earshot, sneaking does not', () => {
  for (const [route, y, crouch, voice, expected] of [
    [1, 0, false, 0, false],
    [2, 3.8, true, 0, false],
    [2, 3.8, false, 0, true],
    [1, 0, true, 0.8, true],
  ]) {
    const { g, tick, p } = fixture(route);
    Object.assign(p, { z: 8, y, crouch, voice, moving: true });
    tick();
    assert.equal(g.mode, expected ? 'investigate' : 'patrol');
  }
});

test('a rat ignores sneaking, then squeals and runs to the closest dog with the original location', () => {
  for (const loud of [true, false]) {
    const { s, p, g, tick } = fixture(1, 1, {
      patrols: [
        [
          [0, 0],
          [0, 0],
        ],
        [
          [-10, 0],
          [-10, 0],
        ],
      ],
      ratPaths: [
        [
          [0, 12],
          [2, 12],
        ],
      ],
    });
    p.crouch = true;
    p.z = 12;
    tick();
    assert.equal(s.rats[0].mode, 'patrol');
    assert.ok(s.rats[0].x > 0);
    p.voice = loud ? 0.65 : 0;
    p.crouch = loud;
    tick();
    assert.equal(s.rats[0].mode, 'snitch');
    assert.equal(g.mode, 'patrol');
    p.x = 15;
    p.voice = 0;
    tick(60);
    assert.equal(g.mode, 'investigate');
    assert.ok(g.z > 0);
    assert.equal(s.guards[1].mode, 'patrol');
    assert.equal(s.events.filter((e) => e.type === 'rat').length, 1);
  }
});

test('a creaking grate gives time to freeze, locks a dog in place for the beam and rearms only on exit', () => {
  const { s, p, g, tick } = fixture(2);
  Object.assign(p, { z: -2, y: 3.8, crouch: true, moving: true, grate: true, inVent: true });
  tick(10);
  assert.equal(g.mode, 'inspect');
  assert.equal(g.z, 0);
  assert.equal(g.inspect.z, -2);
  assert.ok(!p.jailed);
  p.moving = false;
  tick(50);
  assert.equal(g.mode, 'inspect');
  tick(16);
  p.moving = true;
  tick(4);
  assert.ok(!g.inspect);
  assert.ok(!p.jailed);
  assert.equal(s.events.filter((e) => e.type === 'creak').length, 1);
  p.grate = false;
  tick();
  p.grate = true;
  tick(14);
  assert.ok(p.jailed);
  assert.equal(s.events.filter((e) => e.type === 'creak').length, 2);
});

test('pointer distracts only calm dogs; garage helmets reject frontal dots and keep following accepted dots', () => {
  for (const [route, tz, alert, expected] of [
    [1, -4, false, 'patrol'],
    [1, 4, false, 'lure'],
    [0, -4, false, 'lure'],
    [0, 4, true, 'chase'],
  ]) {
    const { s, p, g, world, tick } = fixture(route);
    p.z = 8;
    p.load = [0];
    if (alert) {
      g.mode = 'chase';
      g.memory = { x: 0, z: -5, left: 2 };
    }
    fire(s, p, { tx: 0, ty: 0, tz }, world);
    tick(3);
    assert.equal(g.mode, expected);
  }
});

test('a scurrying mouse distracts a rat and dog together; neither stays lured when it expires', () => {
  const { s, p, g, world, tick } = fixture(0, 1, {
    ratPaths: [
      [
        [4, 4],
        [5, 4],
      ],
    ],
  });
  p.z = 6;
  p.load = [6];
  fire(s, p, { tx: 0, ty: 0, tz: 10 }, world);
  p.z = 13;
  tick(3);
  assert.ok(s.effects[0].z > 6);
  assert.equal(g.mode, 'lure');
  assert.equal(s.rats[0].mode, 'lure');
  tick(120);
  assert.notEqual(g.mode, 'lure');
  assert.notEqual(s.rats[0].mode, 'lure');
});

test('sleep sparkles affect just one calm dog in the rear arc for 25s, never through cover', () => {
  for (const blocked of [true, false]) {
    const { s, p, g, world, tick } = fixture(0, 1, {
      patrols: [
        [
          [0, 0],
          [0, -9],
        ],
        [
          [1, 0],
          [1, -9],
        ],
      ],
    });
    p.x = 4;
    p.z = 3;
    if (blocked) world.firstHit = () => 0.3;
    fire(s, p, { tx: 0, ty: 1.2, tz: 0.3 }, world);
    assert.equal(s.effects[0].kind, 3);
    assert.ok(!/smoke/i.test(GADGETS[3].name));
    assert.equal(s.guards[1].mode, 'patrol');
    if (blocked) {
      assert.equal(g.mode, 'patrol');
      continue;
    }
    assert.equal(g.mode, 'sleep');
    assert.equal(g.stun, 25);
    assert.equal(s.events.filter((e) => e.type === 'sleep').length, 1);
    p.z = 13;
    tick(499);
    assert.equal(g.z, 0);
    assert.equal(g.mode, 'sleep');
    tick();
    assert.equal(g.mode, 'patrol');
    assert.equal(g.stun, 0);
  }
});

test('a side, frontal, or already-alert sparkle triggers a sustained full sprint, not sleep', () => {
  for (const [x, z, mode] of [
    [5, 2, 'patrol'],
    [0, -6, 'patrol'],
    [0, 6, 'investigate'],
  ]) {
    const { s, p, g, world, tick } = fixture();
    Object.assign(p, { x, z });
    g.mode = mode;
    fire(s, p, { tx: 0, ty: 1.2, tz: 0 }, world);
    tick(10);
    assert.equal(g.mode, 'rage');
    assert.ok(Math.hypot(g.x, g.z) > 2.35);
    assert.ok(s.events.some((e) => e.type === 'rage'));
    p.inVent = true;
    tick(160);
    assert.equal(g.mode, 'patrol');
  }
});

test('claw reaches decks, pipes and upper vent mouths in the deep vault; cannot cross a closed door', () => {
  for (const [type, ty, tz, blocked] of [
    ['walk', 3.8, -44, false],
    ['walk', 6.35, -44, false],
    ['vent', 4.4, -41, false],
    ['vent', 4.4, -41, true],
    ['vent', 4.4, -44, false],
  ]) {
    const f = fixture(1, 1, {
      solids: [
        {
          type,
          x: 0,
          z: -44,
          w: 3,
          d: 6,
          h: type === 'vent' ? 5.35 : 3.8,
          base: type === 'vent' ? 3.8 : 3.62,
        },
      ],
      doors: blocked ? [{ id: 'gate', x: 0, z: -39, w: 5, d: 1, h: 7 }] : [],
    });
    geometry(f);
    const { s, p, world } = f;
    p.z = -36;
    p.load = [7];
    fire(s, p, { tx: ty === 6.35 ? 1.4 : 0, ty, tz }, world);
    if (blocked || (type === 'vent' && tz === -44)) {
      assert.ok(!p.zip);
      assert.equal(p.cool[7], 0);
      continue;
    }
    assert.ok(p.zip);
    zip(p, 0.25);
    assert.ok(p.y > 0 && p.y < 3.8);
    zip(p, 0.25);
    assert.equal(p.zip, null);
    assert.equal(p.y, 3.8);
    if (type === 'vent') {
      assert.ok(p.crouch);
      assert.ok(p.z < -41 && p.z > -42);
    }
  }
});

test('aim and mouse travel extend to the far wings; cooldown rejects repeats', () => {
  for (const kind of [0, 6]) {
    const { s, p, tick, world } = fixture();
    Object.assign(p, { x: 19, z: -45, load: [kind] });
    const i = { tx: 19, ty: 0, tz: -50 };
    fire(s, p, i, world);
    fire(s, p, i, world);
    tick(5);
    assert.equal(s.effects.length, 1);
    assert.equal(s.effects[0].kind, kind);
    assert.ok(s.effects[0].z < -45);
    if (!kind) assert.equal(s.effects[0].x, 19);
  }
});

test('yarn and cream interrupt inspection but cannot shorten sleep, even on overlapping effects', () => {
  for (const [kind, status] of [
    [1, 'tangled'],
    [2, 'slip'],
  ]) {
    const { s, p, g, tick, world } = fixture(1, 1, {
      patrols: [
        [
          [0, 0],
          [0, -9],
        ],
        [
          [1, 0],
          [1, -9],
        ],
      ],
    });
    p.z = 4;
    p.load = [kind];
    Object.assign(g, { mode: 'inspect', inspect: { left: 2, x: 0, z: 0, y: 3.8 } });
    Object.assign(s.guards[1], { mode: 'sleep', stun: 20 });
    fire(s, p, { tx: 0, ty: 0, tz: 0 }, world);
    tick(5);
    assert.equal(g.mode, status);
    assert.ok(g.stun > 1.5);
    assert.ok(!g.inspect);
    assert.equal(s.guards[1].mode, 'sleep');
    assert.ok(s.guards[1].stun > 19);
    tick(80);
    assert.equal(g.mode, 'patrol');
  }
});

test('a fast crawl on a roof duct carries further than sneaking even though both poses are crouched', () => {
  for (const [speed, mode] of [
    [2.26, 'patrol'],
    [3.2, 'investigate'],
  ]) {
    const { g, tick, p } = fixture(2);
    Object.assign(p, { z: 8, y: 3.8, crouch: true, inVent: true, moving: true });
    tick();
    p.z -= speed * 0.05;
    tick();
    assert.equal(g.mode, mode);
  }
});

test('a dog reaching a stationary cat from any direction keeps sight at contact', () => {
  const { p, tick, g } = fixture(1, 1, {
    patrols: [
      [
        [0, 0],
        [9, 0],
      ],
    ],
  });
  p.x = 1;
  p.z = 0;
  tick(30);
  assert.ok(p.jailed);
  assert.ok(g.x > 0);
});

test('a rat reports to the nearest reachable dog instead of running into a locked partition', () => {
  const f = fixture(1, 1, {
    patrols: [
      [
        [0, -2],
        [0, -2],
      ],
      [
        [0, 9],
        [0, 9],
      ],
    ],
    ratPaths: [
      [
        [0, 1],
        [4, 1],
      ],
    ],
    doors: [{ x: 0, z: 0, w: 48, h: 4, d: 0.5, id: 'gate' }],
  });
  geometry(f);
  const { s, p, tick } = f;
  p.z = 1;
  tick();
  p.x = 15;
  tick(38);
  assert.equal(s.guards[1].mode, 'investigate');
  assert.equal(s.guards[0].mode, 'patrol');
});

test('a ground patrol cannot follow a surface dot off the site or into the truck', () => {
  for (const [x, z] of [
    [24, 0],
    [0, 16],
  ]) {
    const { s, g, tick } = fixture(0);
    g.x = x * 0.8;
    g.z = z * 0.8;
    s.effects.push({ id: 1, kind: 0, x, z, life: 5, age: 0 });
    tick(50);
    assert.ok(g.x <= 23.62 && g.z <= 13.62);
  }
});

test('a microphone cue warns the player once, not every tick or for every dog', () => {
  const { s, p, tick } = fixture(1, 1, {
    patrols: [
      [
        [0, 0],
        [0, -9],
      ],
      [
        [1, 0],
        [1, -9],
      ],
    ],
  });
  p.voice = 0.9;
  p.z = 8;
  tick();
  assert.equal(s.events.filter((e) => e.type === 'alert').length, 1);
  tick(7);
  assert.equal(s.events.filter((e) => e.type === 'alert').length, 1);
});

test('a pointer cannot reset an alert even before a dog has acquired a new waypoint', () => {
  const { s, p, g, world, tick } = fixture(0);
  p.z = 8;
  p.load = [0];
  g.mode = 'chase';
  fire(s, p, { tx: 3, ty: 0, tz: 0 }, world);
  tick();
  assert.notEqual(g.mode, 'lure');
});

test('route and map spawn independent patrols, sewer rats, roof drones and garage helmets', () => {
  const paths = [
    [
      [2, 1],
      [4, 1],
    ],
  ];
  const layout = {
    ratPaths: paths,
    extraRats: paths,
    dronePaths: paths,
    cameras: [{ x: 1, z: 0, yaw: 2 }],
    patrols: [
      [
        [0, 0],
        [1, 0],
      ],
      ...paths,
    ],
  };
  const { s } = fixture(0, 0, layout);
  assert.deepEqual(
    s.guards.map((g) => g.butler),
    [true, false]
  );
  assert.equal(s.guards[0].yaw, Math.PI / 2);
  assert.equal(s.rats.length, 2);
  assert.equal(s.drones.length, 0);
  assert.equal(s.guards[0].helmet, false);
  const garage = fixture(1, 1, layout).s;
  assert.ok(garage.guards.every((g) => g.helmet && !g.butler));
  assert.equal(garage.rats.length, 1);
  const roof = fixture(2, 0, layout).s;
  assert.equal(roof.drones.length, 1);
  assert.ok(roof.drones[0].y > 3.8);
  s.cameras[0].off = 2;
  assert.equal(roof.cameras[0].off, 0);
});

test('patrol turns at a waypoint and wraps', () => {
  const { g, tick } = fixture();
  tick(20);
  assert.ok(g.z < -1);
  tick(100);
  assert.ok(g.z < -6 && Math.cos(g.yaw) < 0);
  tick(105);
  assert.ok(g.z > -3);
});
