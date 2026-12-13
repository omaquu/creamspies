import { spring, flight } from './leap.js';
import { startJob, jobTick, jobInit } from './job.js';
import { startBoss, bossUse, bossStep } from './bosses.js';
import { streetState, streetPlayer, scout, doJump, skill } from './street.js';
import { inShade, atLink, cut, outsideStep, splice } from './night.js';
import { fire, updateGadgets, zip } from './gadgets.js';
import { spawnSecurity, security } from './security.js';
import { campaign, plan, interact, action, emit, advanceHazards, hazard } from './campaign.js';
import { MAPS } from './maps.js';
export { score, prompt } from './campaign.js';
const index = (i, n) => Number.isInteger(i) && i >= 0 && i < n;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const validId = (id) =>
  typeof id === 'string' &&
  id.length > 0 &&
  id.length <= 128 &&
  !Object.hasOwn(Object.prototype, id) &&
  id !== 'prototype';

export function newGame(id = 'host', kind = 0, noir = false, serialMode = false) {
  if (!validId(id)) id = 'host';
  const s = {
    host: id,
    phase: 'truck',
    time: 0,
    players: {},
    ...campaign(),
    briefTime: 0,
    stolen: false,
    taken: [],
    detections: 0,
    effects: [],
    events: [],
    serial: 0,
    ...(noir ? streetState() : {}),
    ...(serialMode ? jobInit() : {}),
  };
  addPlayer(s, id, kind);
  return s;
}

function place(s, x, z) {
  const others = Object.values(s.players);
  for (const dz of [0, 1.3])
    for (const dx of [0, -1.45, 1.45]) {
      const spot = { x: x + dx, z: z + dz };
      if (others.every((q) => distance(spot, q) > 1.1)) return spot;
    }
  return { x, z };
}
export function addPlayer(s, id, kind = 0) {
  if (!validId(id)) return;
  if (Object.hasOwn(s.players, id)) return s.players[id];
  if (Object.keys(s.players).length >= 3) return;
  const p = {
    id,
    kind: index(kind, 3) ? kind : 0,
    ...place(s, 0, 20.8),
    y: 0,
    yaw: 0,
    vy: 0,
    moving: false,
    crouch: false,
    box: false,
    jailed: false,
    jammed: false,
    jailTime: 0,
    exposure: 0,
    load: [0, 1, 2],
    slot: 0,
    cool: Array(8).fill(0),
    rescue: 0,
    planning: false,
    ready: false,
    vote: -1,
    wiring: false,
    inVent: false,
    grate: false,
    creak: 0,
    grace: 0,
    voice: 0,
  };
  if (s.noir)
    Object.assign(p, streetPlayer(), {
      milk: s.streetTaken.length,
      x: [3.5, -3.5, 0][Object.keys(s.players).length],
    });
  s.players[id] = p;
  return p;
}

export function removePlayer(s, id) {
  delete s.players[id];
}

const value = () => 200;
function pickup(s, p) {
  MAPS[s.map].loot.forEach((b, j) => {
    if (s.taken.includes(j) || Math.abs(b.y - p.y) > 1.3 || distance(b, p) > 0.88) return;
    s.taken.push(j);
    if (s.noir && b.type === 'milk') for (const q of Object.values(s.players)) q.milk++;
    emit(s, 'pickup', p.id, `+${value(b.type)} ${b.type}`);
  });
}

const R = 0.34;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const axis = (n) => (Number.isFinite(n) ? clamp(n, -1, 1) : 0);
const round = (b) => b.type === 'table' || b.type === 'vat';
function overlaps(b, x, z, r) {
  if (round(b)) return Math.hypot(x - b.x, z - b.z) < b.w / 2 + r;
  return Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r;
}
const base = (b) => b.base || 0;
// The stair surface and the grated crawl space above the patrol use distinct
// height intervals so a crouched spy and a dog can share the same x/z.
function floorAt(b, x, z, feet = 0) {
  if (!overlaps(b, x, z, b.type === 'crate' ? R : 0)) return 0;
  switch (b.type) {
    case 'crate':
    case 'walk':
      return b.h;
    case 'vent':
      return feet >= b.h ? b.h : base(b);
    case 'stair':
      return b.h * (0.5 - (z - b.z) / b.d);
    default:
      return 0;
  }
}
function canStand(s, p, x, z) {
  const map = MAPS[s.map];
  if (z < map.north + R || z > 23 - R || Math.abs(x) > (z > 14 ? 4 : map.halfWidth) - R) return false;
  if (s.phase === 'truck' && z < 14 + R) return false;
  if (Math.abs(z - 14) < R && (Math.abs(x) > 2.8 - R || !s.stolen)) return false;
  if (map.doors.some((o) => !s.open[o.id] && overlaps(o, x, z, R))) return false;
  for (const b of map.solids) {
    if (!overlaps(b, x, z, R)) continue;
    if (b.type === 'walk' || (b.type === 'crate' && p.y >= b.h)) continue;
    if (b.type === 'stair' && floorAt(b, x, z) <= p.y + 0.16) continue;
    if (b.type === 'vent') {
      if (p.y >= b.h) continue;
      if (p.y < base(b) - 0.4) continue;
      if (p.y <= base(b) + 0.16 && p.crouch && Math.abs(x - b.x) < b.w / 2 - R - 0.1) continue;
    }
    return false;
  }
  return true;
}
function sampleVent(p, layout) {
  const vent = layout.solids.find(
    (b) => b.type === 'vent' && Math.abs(p.y - base(b)) < 0.2 && overlaps(b, p.x, p.z, R)
  );
  p.inVent = !!vent;
  p.grate = !!vent && base(vent) > 0 && Math.abs(vent.z - p.z) <= 1.2;
  if (vent) p.crouch = true;
}
function floor(layout, p) {
  let y = 0;
  for (const b of layout.solids) {
    const surface = floorAt(b, p.x, p.z, p.y);
    if (surface <= p.y + 0.15) y = Math.max(y, surface);
  }
  return y;
}
function move(s, p, i, dt) {
  const layout = MAPS[s.map];
  if (p.zip) {
    zip(p, dt);
    sampleVent(p, layout);
    return;
  }
  sampleVent(p, layout);
  p.crouch = i.crouch === true || p.inVent;
  p.fastCrawl = p.inVent && !i.crouch;
  const y = floor(layout, p);
  if (s.noir && Math.abs(p.y - y) < 0.02) p.airJump = false;
  spring(s, p, i, dt, emit, Math.abs(p.y - y) < 0.02 && p.vy === 0);
  p.crouch ||= !!(p.pounce || p.windup);
  if (i.jump === true && Math.abs(p.y - y) < 0.02 && !p.crouch && !p.box) {
    const vault = layout.solids.some((b) => b.type === 'crate' && overlaps(b, p.x, p.z, 2.1));
    p.vy = vault && y === 0 ? 9.6 : 6.4;
    emit(s, 'jump', p.id);
  } else if (s.noir && i.jump && p.vy !== 0) doJump(p, emit, s);
  if (Number.isFinite(i.yaw)) p.yaw = i.yaw % (2 * Math.PI);
  const a = axis(i.mx),
    b = axis(i.mz),
    sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw);
  const speed =
    ((p.crouch ? (p.inVent && !i.crouch ? 3.2 : 2.26) : s.stolen ? 5.7 : 5.15) * dt) /
    Math.max(1, Math.hypot(a, b));
  const x = p.x,
    z = p.z;
  const [dx, dz] = flight(p, (cos * a + sin * b) * speed, (sin * a - cos * b) * speed, dt);
  const nx = x + dx,
    nz = z + dz;
  if (canStand(s, p, nx, z)) p.x = nx;
  if (canStand(s, p, p.x, nz)) p.z = nz;
  p.moving = Math.hypot(x - p.x, z - p.z) > 1e-6;
  p.vy -= 18 * dt;
  const dest = floor(layout, p);
  p.y = Math.max(dest, p.y + p.vy * dt);
  if (p.y === dest) {
    p.pounce = false;
    if (s.noir && p.vy < -3) emit(s, 'land', p.id);
    p.vy = 0;
  }
  sampleVent(p, layout);
}
function capture(s, p, reason) {
  if (p.jailed || p.grace > 0 || s.phase !== 'heist') return;
  s.detections++;
  Object.assign(p, {
    ...place(s, 12, 9),
    ...(s.noir ? { hack: 0, scout: 0, linking: false, shadow: false, airJump: false } : {}),
    grace: 0,
    grate: false,
    inVent: false,
    wiring: false,
    creak: 0,
    y: 0,
    vy: 0,
    zip: null,
    jailed: true,
    jammed: false,
    jailTime: 0,
    box: false,
    moving: false,
    crouch: false,
    exposure: 0,
    rescue: 0,
  });
  emit(s, 'capture', p.id, reason || 'Caught! Sent to the Pound.');
}
function free(s, p) {
  Object.assign(p, { jailed: false, jammed: false, jailTime: 0, x: 12, z: 11.9, grace: 3 });
  emit(s, 'rescue', p.id, 'Out of the pound!');
}
export function needle(s, p) {
  return 1 - Math.abs(1 - ((p.jailTime * 1.25) % 2));
}
function prisoner(s, p, i, dt) {
  if (p.jammed) {
    if (Object.keys(s.players).length === 1) busted(s, p.id);
    return;
  }
  const n = needle(s, p);
  if (i.jump === true && n >= 0.4 && n <= 0.6) return free(s, p);
  if (i.jump === true) {
    p.jammed = true;
    emit(s, 'jam', p.id, 'Lock jammed!');
  }
  p.jailTime += dt;
  if (Object.keys(s.players).length === 1 && (p.jammed || p.jailTime >= 12 - 1e-8)) busted(s, p.id);
}
function rescue(s, p, i, dt) {
  if (i.hold !== true || action(s, p) !== 'rescue') {
    p.rescue = 0;
    return;
  }
  p.rescue += dt / 2;
  if (p.rescue >= 1 - 1e-8) {
    p.rescue = 0;
    free(
      s,
      Object.values(s.players).find((q) => q.jailed)
    );
  }
}
function busted(s, id, reason = 'Captured') {
  s.endReason = reason;
  s.phase = 'busted';
  emit(s, 'busted', id, 'Busted!');
}
function restart(s) {
  const next = newGame(s.host, 0, !!s.noir, s.serialMode);
  next.serial = s.serial;
  for (const p of Object.values(s.players)) {
    const q = addPlayer(next, p.id, p.kind);
    q.kind = p.kind;
    if (s.noir) Object.assign(q, { milk: p.milk, skills: p.skills });
    q.load = p.load.slice();
  }
  Object.assign(s, next, { endReason: null });
}

// Clip a 3-D segment to a cylinder or box, returning its first contact fraction.
// A catwalk is a thin floor, not a column of cover all the way to ground level.
function contact(a, b, o, pad = 0) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    dy = b.y - a.y;
  let near = 0,
    far = 1;
  function slab(pos, delta, lo, hi) {
    if (!delta) return pos >= lo && pos <= hi;
    const t = (lo - pos) / delta,
      u = (hi - pos) / delta;
    near = Math.max(near, Math.min(t, u));
    far = Math.min(far, Math.max(t, u));
    return near <= far;
  }
  if (!slab(a.y, dy, o.type === 'walk' ? o.h - 0.18 : o.type === 'vent' ? base(o) - 0.08 : base(o), o.h))
    return 1;
  const x = a.x - o.x,
    z = a.z - o.z,
    w = o.w / 2 + pad,
    d = o.d / 2 + pad;
  if (round(o)) {
    const len = dx * dx + dz * dz,
      proj = x * dx + z * dz,
      c = x * x + z * z - w * w;
    if (!len) return c <= 0 ? near : 1;
    const det = proj * proj - len * c;
    if (det < 0) return 1;
    const root = Math.sqrt(det);
    near = Math.max(near, (-proj - root) / len);
    far = Math.min(far, (-proj + root) / len);
    return near <= far ? near : 1;
  }
  return slab(x, dx, -w, w) && slab(z, dz, -d, d) ? near : 1;
}
export function worldFor(s) {
  const layout = MAPS[s.map];
  function firstHit(a, b, pad = 0, skip = null) {
    let fraction = 1;
    for (const o of layout.solids) {
      if (o === skip || o.type === 'stair') continue;
      if (
        Math.abs(a.x - o.x) > o.w / 2 + pad + Math.abs(a.x - b.x) ||
        Math.abs(a.z - o.z) > o.d / 2 + pad + Math.abs(a.z - b.z)
      )
        continue;
      fraction = Math.min(fraction, contact(a, b, o, pad));
    }
    for (const o of s.cuts || []) fraction = Math.min(fraction, contact(a, b, o, pad));
    for (const o of layout.doors)
      if (!s.open[o.id] && o !== skip) fraction = Math.min(fraction, contact(a, b, o, pad));
    return fraction;
  }
  return { layout, firstHit, emit, capture, barriers: s.cuts || [] };
}
function equip(p, i, phase) {
  if (index(i.slot, 3)) p.slot = i.slot;
  if (phase !== 'truck') return;
  if (index(i.kind, 3) && !p.skills) p.kind = i.kind;
  const kit = i.load;
  if (Array.isArray(kit) && kit.length === 3 && new Set(kit).size === 3 && [...kit].every((k) => index(k, 8)))
    p.load = kit.slice();
}

export function step(s, inputs = {}, dt = 1 / 60) {
  if (!Number.isFinite(dt) || dt <= 0 || dt > 0.1) return;
  if (!inputs || typeof inputs !== 'object') inputs = {};
  if (s.job && s.phase === 'heist') return jobTick(s, inputs, dt, emit);
  const phase = s.phase;
  if (s.phase === 'won' || s.phase === 'busted') {
    if (inputs[s.host]?.restart === true) restart(s);
    return;
  }
  const team = Object.values(s.players),
    world = worldFor(s);
  if (s.noir) {
    s.districtTime += dt;
    s.cuts = s.cuts.filter((b) => (b.life -= dt) > 0);
    world.barriers = s.cuts;
    for (const p of team) {
      p.cutCd = Math.max(0, (p.cutCd || 0) - dt);
      p.linking = !!atLink(s, p) && inputs[p.id]?.hold === true;
    }
  }
  if (phase === 'heist') {
    s.time += dt;
    if (s.stolen && s.time >= s.deadline) {
      for (const k of Object.keys(s.open)) s.open[k] = false;
      return busted(s, s.host, 'Lockdown');
    }
    advanceHazards(s);
    updateGadgets(s, dt, world);
  } else s.briefTime += dt;
  for (const p of team) {
    const i = (Object.hasOwn(inputs, p.id) && inputs[p.id]) || {};
    equip(p, i, phase);
    p.voice = Math.max(0, axis(i.voice));
    p.grace = Math.max(0, p.grace - dt);
    if (p.jailed) {
      prisoner(s, p, i, dt);
      continue;
    }
    if (s.noir) {
      if (Number.isFinite(i.yaw)) p.yaw = i.yaw;
      if (scout(s, p, i, dt, emit)) {
        if (p.outside) outsideStep(s, p, {}, dt, world);
        else if (!p.grace) {
          const danger = hazard(s, p);
          if (danger) capture(s, p, danger);
        }
        continue;
      }
      if (p.outside) {
        outsideStep(s, p, i, dt, world);
        if (s.phase === 'won') return;
        continue;
      }
    }
    move(s, p, p.wiring || p.planning ? {} : i, dt);
    if (s.noir) {
      p.shadow = inShade(p);
      if (i.cut) cut(s, p, world);
      if (s.stolen && p.z >= 14.65) {
        Object.assign(p, {
          outside: true,
          x: 0,
          z: 68.98,
          y: 0,
          vy: 0,
          exposure: 0,
          shadow: false,
          box: false,
        });
        emit(s, 'enter', p.id, 'Get to the van');
        continue;
      }
    }
    if (phase === 'truck') continue;
    if (i.fire === true && !p.wiring) fire(s, p, i, world);
    const hit = hazard(s, p);
    if (hit && !p.grace) {
      capture(s, p, hit);
      continue;
    }
    pickup(s, p);
    rescue(s, p, i, dt);
    if (s.noir) {
      if (s.stage === 4 && !s.stolen && !s.boss.dead && bossUse(s, p, i, dt, world)) continue;
      const a = action(s, p);
      if (splice(s, p, i, dt, world, a)) continue;
      interact(
        s,
        p,
        !p.wiring && ['entry', 'security', 'west', 'east', 'wires'].includes(a) ? { ...i, use: true } : i
      );
    } else interact(s, p, i);
    if (s.phase === 'won') return;
  }
  if (phase === 'truck') {
    if (plan(s, inputs)) {
      if (s.serialMode) {
        startJob(s, s.map);
        emit(s, 'intel', s.host);
        return;
      }
      spawnSecurity(s, MAPS[s.map]);
      if (s.noir) startBoss(s);
      advanceHazards(s);
    }
    return;
  }
  if (s.phase === 'heist') {
    const interior = team.filter((p) => !p.outside);
    security(s, interior, dt, world);
    if (s.noir && interior.length) bossStep(s, interior, dt, world);
  }
  if (s.phase === 'heist' && team.length > 1 && team.every((p) => p.jailed)) busted(s, s.host);
}
