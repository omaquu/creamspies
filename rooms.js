import { spring, flight } from './leap.js';
import { points, solid, blocks } from './wingPlan.js';
import { stops, carBlocked, cabinBlocks } from './carriagePlan.js';
import { gap, skill } from './street.js';
import { startGetaway } from './getaway.js';
export const descent = { x: -8, z: -57.6, index: 11, label: 'Lower the rope' };
const guardRoutes = [
  [
    [12, 0],
    [-12, 0],
  ],
  [
    [17, -16.77],
    [-6, -16.77],
  ],
  [
    [0, -23.46],
    [-6, -23.46],
    [-6, -19],
    [6, -19],
    [6, -23.46],
  ],
];
const trainRoutes = [
  [
    [0, -17.5],
    [0, -12],
  ],
  [
    [0, -25],
    [0, -36.8],
  ],
];
const guests = [
  ['makeup', -17, -11, -17, -6],
  ['makeup', -12, -6, -12, -12],
  ['singer', -3, 6, 3, 6],
  ['singer', 14, -21, 19, -21],
  ['steward', 2, -12, 4, -12],
  ['singer', -1, -12, -6, -12],
];
const npcs = (paths) =>
  paths.map((r, j) => ({
    x: r[0][0],
    z: r[0][1],
    y: 0,
    yaw: 0,
    back: true,
    butler: true,
    helmet: false,
    mode: 'patrol',
    next: 1,
    hot: 0,
    target: null,
  }));
export function interiors(s) {
  s.cart = null;
  s.hunt = null;
  s.arrests = 0;
  s.wing = s.map
    ? null
    : {
        dark: false,
        muted: false,
        served: false,
        staff: guests.map(([role, x, z]) => ({ role, x, z, yaw: 0 })),
        dogs: npcs(guardRoutes),
      };
  s.rail = s.map ? { open: false, key: false, dogs: npcs(trainRoutes) } : null;
  for (const p of Object.values(s.players))
    Object.assign(p, {
      back: false,
      roofDone: false,
      caught: 0,
      waiter: false,
      tray: false,
      porter: false,
      checked: false,
      aboard: false,
      pounce: false,
      windup: 0,
    });
}
const say = (s, p, emit, id) => emit(s, 'say', p.id, id);
const near = (p, a, r = 1.48) => gap(p, a) <= r;
const blocked = (s, x, z, r = 0.36) => (s.map ? carBlocked(x, z, s.rail.open, r) : solid(x, z, r));
// Segment against padded furnishings. Low tables don't shield an upright silhouette.
export function clearView(s, a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  for (const o of s.map ? cabinBlocks : blocks) {
    if (o.h < (b.crouch ? 0.79 : 1.21)) continue;
    const xx = dx || 0.000001,
      zz = dz || 0.000001;
    const x1 = (o.x - o.w / 2 - a.x) / xx,
      x2 = x1 + o.w / xx,
      z1 = (o.z - o.d / 2 - a.z) / zz,
      z2 = z1 + o.d / zz;
    if (Math.max(0, Math.min(x1, x2), Math.min(z1, z2)) <= Math.min(1, Math.max(x1, x2), Math.max(z1, z2)))
      return false;
  }
  return !(s.map && !s.rail.open && (a.z + 38) * (b.z + 38) < 0);
}
export function seize(s, p, emit, why) {
  if (p.caught || p.grace || p.aboard) return;
  p.windup = 0;
  p.pounce = false;
  p.caught = 1.82;
  p.hack = 0;
  p.exposure = 1;
  p.scout = 0;
  p.tray = false;
  p.moving = false;
  s.misses++;
  s.detections++;
  emit(s, 'capture', p.id, why);
  say(s, p, emit, s.map ? 'railcaught' : 'catch');
  if ((s.arrests = Math.min(3, s.arrests + 1)) >= 3) {
    s.phase = 'busted';
    s.endReason = 'Three arrests';
  }
}
export function caughtTick(s, p, dt) {
  if (!p.caught) return false;
  p.caught = Math.max(0, p.caught - dt);
  if (!p.caught) {
    const spawn = p.back
      ? s.map
        ? p.checked
          ? { x: 0, z: -23.96 }
          : { x: 0, z: 0 }
        : s.stolen
          ? { x: -3, z: -21 }
          : points.rope
      : { x: 10, z: -49 };
    Object.assign(p, {
      ...spawn,
      grace: 3.1,
      y: p.back ? 0 : 2,
      standing: p.back ? -1 : 9,
      vy: 0,
      grounded: true,
      exposure: 0,
      crouch: false,
    });
  }
  return true;
}
export function descend(s, p, i, emit) {
  if (
    s.map ||
    p.back ||
    s.stage < 3 ||
    p.standing !== 11 ||
    !near(p, descent) ||
    !i.hold ||
    p.scout ||
    p.caught
  )
    return false;
  Object.assign(p, {
    ...points.rope,
    back: true,
    standing: -1,
    climbing: true,
    rope: false,
    y: 8,
    vy: 0,
    grounded: false,
    hack: 0,
    exposure: 0,
    grace: 2,
    crouch: false,
  });
  say(s, p, emit, 'rope');
  emit(s, 'climb', p.id);
  return true;
}
export function board(p) {
  Object.assign(p, {
    back: true,
    scout: 0,
    x: 0,
    z: 0,
    standing: -1,
    y: 0,
    vy: 0,
    crouch: false,
    grounded: true,
    hack: 0,
    exposure: 0,
    grace: 1.5,
  });
}
export function objectiveRoom(s, p) {
  if (s.map) {
    if (!p.porter) return 'uniform';
    if (!p.checked) return 'badge';
    if (!s.rail.key) return 'key';
    return !s.rail.open ? 'lock' : 'hatch';
  }
  if (p.climbing) return 'rope';
  if (s.stolen) return 'exit';
  if (!s.wing.muted) return 'mic';
  if (s.wing.served) return 'cake';
  return !p.waiter ? 'wardrobe' : !p.tray ? 'kitchen' : 'service';
}
export const destination = (s, p) =>
  objectiveRoom(s, p) === 'badge' ? s.rail.dogs[0] : (s.map ? stops : points)[objectiveRoom(s, p)];
export const negativePoints = [
  { x: -19, z: -11 },
  { x: 17, z: -20 },
];
export function moveInside(s, p, i, dt, emit) {
  p.crouch = !!i.crouch;
  p.moving = false;
  p.hack = p.hack || 0;
  if (p.climbing) {
    p.moving = !!i.hold;
    p.crouch = false;
    if (i.hold) p.y = Math.max(0, p.y - dt * 3.65);
    if (p.y === 0) {
      p.climbing = false;
      p.grounded = true;
      emit(s, 'land', p.id);
    }
    return;
  }
  if (p.aboard) return;
  const u = Math.max(-1, Math.min(1, Number(i.mx) || 0)),
    v = Math.max(-1, Math.min(1, Number(i.mz) || 0)),
    a = Math.sin(p.yaw),
    b = Math.cos(p.yaw);
  if (p.tray && (i.jump || i.crouch)) {
    p.tray = false;
    p.hack = 0;
    emit(s, 'deny', p.id, 'Soup spilled • refill in the kitchen');
    say(s, p, emit, 'spill');
  }
  const speed =
    (dt * (p.crouch ? 2.54 : p.tray ? 3.1 : p.porter ? 3.65 : s.stolen ? 6.2 : 5.1)) /
    Math.max(1, Math.hypot(u, v));
  spring(s, p, i, dt, emit, p.grounded);
  p.crouch ||= !!(p.pounce || p.windup);
  if (p.grounded && i.jump && !p.crouch) {
    p.grounded = false;
    p.vy = 6.9;
    emit(s, 'jump', p.id);
  }
  const [dx, dz] = flight(p, (b * u + a * v) * speed, (a * u - b * v) * speed, dt);
  if (!p.grounded) {
    p.vy -= 18.8 * dt;
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = p.vy = 0;
      p.pounce = false;
      p.grounded = true;
      emit(s, 'land', p.id);
    }
  }
  const x = p.x + dx,
    z = p.z + dz;
  if (!blocked(s, x, p.z)) {
    p.moving = Math.abs(p.x - x) > 0.0001;
    p.x = x;
  }
  if (!blocked(s, p.x, z)) {
    p.moving ||= Math.abs(p.z - z) > 0.0001;
    p.z = z;
  }
  if (s.map) {
    if (!p.porter && p.z < -9.1) {
      p.grace = 0;
      seize(s, p, emit, 'Wrong coat • find a porter uniform');
      return;
    }
    if (!p.checked && p.z < -19.3) {
      p.grace = 0;
      seize(s, p, emit, 'No staff badge • stop by the inspector');
      return;
    }
    if (p.porter && p.z < -10 && p.z > -22 && (p.crouch || i.jump || i.cut)) {
      p.grace = 0;
      seize(s, p, emit, 'Passengers saw through your act');
      return;
    }
  } else
    negativePoints.forEach((v, j) => {
      if (near(p, v, 0.95) && !s.taken.includes(j + 1)) {
        s.taken.push(j + 1);
        for (const q of Object.values(s.players)) q.milk++;
        if (s.taken.length === 3 && s.stolen) s.deadline += 6;
        emit(s, 'milk', p.id, 'Evidence • another hidden photograph');
      }
    });
  const key = objectiveRoom(s, p),
    dest = destination(s, p);
  if (
    !p.grounded ||
    p.windup ||
    p.moving ||
    !near(p, dest, key === 'badge' ? 2.4 : 1.48) ||
    !i.hold ||
    p.exposure > 0.18 ||
    (key === 'key' && !p.crouch) ||
    (key === 'cake' && p.crouch)
  ) {
    p.hack = 0;
    return;
  }
  if (!p.hack) emit(s, 'hackStart', p.id);
  p.hack += dt / (key === 'key' || key === 'mic' ? 0.94 : 0.67);
  if (p.hack < 1) return;
  p.hack = 0;
  switch (key) {
    case 'uniform':
      p.porter = true;
      say(s, p, emit, 'uniform');
      break;
    case 'badge':
      p.checked = true;
      emit(s, 'unlock', p.id, 'Badge accepted • sleeper B on your right');
      break;
    case 'key':
      s.rail.key = p.cabinKey = true;
      say(s, p, emit, 'key');
      break;
    case 'lock':
      s.rail.open = true;
      say(s, p, emit, 'lock');
      break;
    case 'hatch':
      Object.assign(p, {
        porter: false,
        back: false,
        roofDone: true,
        cabinKey: false,
        standing: 5,
        checkpoint: 5,
        farthest: 5,
        x: 8,
        z: -49.7,
        y: 6.15,
        grace: 0.85,
        exposure: 0,
      });
      break;
    case 'mic':
      s.wing.muted = true;
      say(s, p, emit, 'mic');
      break;
    case 'wardrobe':
      p.waiter = true;
      say(s, p, emit, 'waiter');
      break;
    case 'kitchen':
      p.tray = true;
      say(s, p, emit, 'tray');
      break;
    case 'service':
      s.wing.served = true;
      for (const q of Object.values(s.players)) q.tray = false;
      say(s, p, emit, 'served');
      break;
    case 'cake':
      if (Object.values(s.players).some((q) => !q.back || q.climbing)) {
        emit(s, 'deny', p.id, 'Wait for every spy to descend');
        return;
      }
      s.stolen = true;
      s.stage = 4;
      s.deadline = s.time + 32 + (s.taken.length === 3 ? 6 : 0);
      s.alarmAt = s.time;
      for (const q of Object.values(s.players)) {
        q.waiter = false;
        q.grace = 1.2;
      }
      emit(s, 'steal', p.id, 'Alarm! Run to the laundry');
      say(s, p, emit, 'cake');
      break;
    case 'exit':
      p.aboard = true;
      p.exposure = 0;
      break;
  }
  emit(s, 'unlock', p.id);
}
// Only build a detour when the direct path hits furniture or a wall. Cache it
// outside the wire state, so clients receive just the moving guard transforms.
const pathsByGuard = new WeakMap();
function walkable(s, a, b) {
  const count = Math.ceil(gap(a, b) * 4);
  for (let k = 1; k <= count; k++)
    if (blocked(s, a.x + ((b.x - a.x) * k) / count, a.z + ((b.z - a.z) * k) / count, 0.28)) return false;
  return true;
}
function detour(s, g, to) {
  const prev = pathsByGuard.get(g);
  if (prev && gap(prev.goal, to) < 0.85 && gap(g, prev.next) > 0.1) return prev.next;
  pathsByGuard.delete(g);
  if (walkable(s, g, to)) return to;
  const queue = [{ x: g.x, z: g.z }],
    seen = new Set();
  let best = queue[0];
  for (let j = 0; j < queue.length && j < 8200; j++) {
    const node = queue[j];
    if (gap(node, to) < gap(best, to)) best = node;
    if (gap(node, to) < 0.51 && walkable(s, node, to)) {
      best = node;
      break;
    }
    for (const [a, b] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ]) {
      const x = node.x + a,
        z = node.z + b,
        id = Math.round(x * 2) * 512 + Math.round(z * 2);
      if (seen.has(id)) continue;
      seen.add(id);
      if (!blocked(s, x, z, 0.28)) queue.push({ x, z, parent: node });
    }
  }
  while (best.parent && !walkable(s, g, best)) best = best.parent;
  const next = { x: best.x, z: best.z };
  pathsByGuard.set(g, { next, goal: { x: to.x, z: to.z } });
  return next;
}
function headTo(s, g, to, speed, dt) {
  to = detour(s, g, to);
  const d = gap(g, to);
  if (d < 0.07) return;
  g.yaw = Math.atan2(to.x - g.x, g.z - to.z);
  const v = Math.min(d, speed * dt) / d;
  const x = g.x + (to.x - g.x) * v,
    z = g.z + (to.z - g.z) * v;
  if (!blocked(s, x, g.z, 0.28)) g.x = x;
  if (!blocked(s, g.x, z, 0.28)) g.z = z;
}
function facing(g, p, range) {
  const d = gap(p, g);
  return d < range && (d < 0.72 || Math.sin(g.yaw) * (p.x - g.x) - Math.cos(g.yaw) * (p.z - g.z) > d * 0.66);
}
export function houseWatch(s, dt, emit) {
  const party = Object.values(s.players).filter((p) => p.back && !p.caught && !p.aboard && !p.climbing);
  const dogs = (s.map ? s.rail : s.wing).dogs,
    paths = s.map ? trainRoutes : guardRoutes;
  if (!s.map) {
    s.wing.staff.forEach((a, j) => {
      const [, x, z, u, v] = guests[j],
        f = s.time * (0.54 + j * 0.035) + j,
        k = 0.5 + 0.5 * Math.sin(f);
      a.x = x + (u - x) * k;
      a.z = z + (v - z) * k;
      a.yaw = Math.atan2((u - x) * Math.cos(f), (z - v) * Math.cos(f));
      for (const p of party) {
        if (
          p.grace ||
          (p.waiter && !p.crouch && p.grounded) ||
          s.divert ||
          !facing(a, p, p.crouch ? 1.28 : 3.35) ||
          !clearView(s, a, p)
        )
          continue;
        if (p.exposure < 0.23) say(s, p, emit, a.role === 'makeup' ? 'makeup' : 'singer');
        p.exposure = Math.min(1, p.exposure + dt * 2.7);
        if (p.exposure > 0.6) {
          const g = dogs.reduce((a, b) => (gap(a, p) < gap(b, p) ? a : b));
          g.target = p.id;
          g.lastX = p.x;
          g.lastZ = p.z;
          g.hot = 5;
          g.mode = 'chase';
        }
      }
    });
  }
  for (const p of party) p.exposure = Math.max(0, p.exposure - dt * 0.72);
  dogs.forEach((g, j) => {
    const route = paths[j];
    let seen = null;
    for (const p of party) {
      const d = gap(g, p);
      if (p.grace || s.divert) continue;
      const cover = ((p.waiter && !s.stolen) || (p.porter && j === 0)) && !p.crouch && p.grounded;
      const audible = p.voice > 0.4 || (p.moving && !p.crouch && !skill(p, 0, 1) && !p.tray);
      if (
        (cover ? false : facing(g, p, p.crouch ? 2.95 : 6.3) || (audible && d < 3.65) || d < 0.63) &&
        clearView(s, g, p)
      ) {
        seen = p;
        break;
      }
    }
    if (seen) {
      if (g.mode !== 'chase') {
        emit(s, 'alert', seen.id, 'Spotted • break sight or use C');
        say(s, seen, emit, 'alert');
      }
      g.hot = 4.2;
      g.mode = 'chase';
      g.target = seen.id;
      g.lastX = seen.x;
      g.lastZ = seen.z;
      seen.exposure = Math.min(1, seen.exposure + dt * 2.5);
    }
    const q = party.find((p) => p.id === g.target);
    if (g.hot > 0 && q && !s.divert) {
      g.hot -= dt;
      g.mode = 'chase';
      const to = seen || { x: g.lastX ?? q.x, z: g.lastZ ?? q.z };
      headTo(s, g, to, s.stolen ? 6.55 : 5.8, dt);
      if (!q.grace && gap(q, g) < 0.88 && clearView(s, g, q)) {
        seize(s, q, emit, 'Caught • two seconds in custody');
        g.hot = 0;
      }
    } else {
      g.hot = 0;
      g.mode = 'patrol';
      g.target = null;
      if (s.divert) {
        g.mode = 'dizzy';
        return;
      }
      const to = { x: route[g.next][0], z: route[g.next][1] };
      if (gap(g, to) < 0.1) g.next = (g.next + 1) % route.length;
      headTo(s, g, to, 1.56, dt);
    }
  });
  if (!s.map && s.stolen && Object.values(s.players).every((q) => q.aboard)) {
    startGetaway(s);
    s.guards = [];
    say(s, s.players[s.host], emit, 'cart');
  }
}
