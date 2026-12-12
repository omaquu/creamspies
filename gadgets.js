// Gadget IDs double as loadout values, cooldown indices and effect kinds.
export const GADGETS = [
  { name: 'Laser Pointer', desc: 'Draw calm dogs to a glowing red dot.', cd: 3 },
  { name: 'Yarn Bomb', desc: 'Tangle nearby dogs on impact.', cd: 9 },
  { name: 'Cream Canister', desc: 'Leave a puddle that trips passing dogs.', cd: 8 },
  {
    name: 'Tranquilizer Dart Gun',
    desc: 'Zzz magic: 25s sleep from behind a calm dog. Otherwise: rage!',
    cd: 10,
  },
  { name: 'Cardboard Box Disguise', desc: 'Toggle your box. Stay still to blend in.', cd: 1 },
  { name: 'EMP Hairball', desc: 'Disable cameras, drones and lasers within 7 m for 8s.', cd: 14 },
  { name: 'Squeaky Mouse Decoy', desc: 'Lead dogs and snitch rats away.', cd: 9 },
  { name: 'Grappling Claw', desc: 'Zip to a catwalk, overhead pipe or high vent entrance.', cd: 5 },
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const decay = (t, dt) => (t <= dt + 1e-8 ? 0 : t - dt);

// The ray comes from the actual cat, not the client camera or a supplied origin.
function impact(p, i, { firstHit: hit, layout: { halfWidth = 24, north = -54 } }, settle = true) {
  if (![i.tx, i.ty, i.tz].every(Number.isFinite)) return null;
  const from = { x: p.x, y: p.y + (p.crouch ? 0.7 : 1.28), z: p.z };
  const goal = { x: clamp(i.tx, -halfWidth, halfWidth), y: clamp(i.ty, 0, 7), z: clamp(i.tz, north, 23) };
  if (goal.z > 14) goal.x = clamp(goal.x, -4, 4);
  let surface = hit(from, goal);
  if (from.z > 14 && Math.abs(goal.x) > 4) {
    const side = (Math.sign(goal.x) * 4 - from.x) / (goal.x - from.x);
    if (from.z + (goal.z - from.z) * side > 14) surface = Math.min(surface, side);
  }
  if (from.z > 14 !== goal.z > 14) {
    const gate = (14 - from.z) / (goal.z - from.z);
    if (Math.abs(from.x + (goal.x - from.x) * gate) > 2.8) surface = Math.min(surface, gate);
  }
  const t = Math.min(14 / Math.max(0.01, dist(from, goal)), surface);
  const point = {
    x: from.x + (goal.x - from.x) * t,
    y: from.y + (goal.y - from.y) * t,
    z: from.z + (goal.z - from.z) * t,
  };
  const wall = Math.abs(point.x) >= (point.z > 14 ? 4 : halfWidth) || point.z <= north || point.z >= 23;
  if (settle && !wall && (surface === 1 || t < surface)) {
    // An aim ray can end in empty space. Settle onto the floor or deck below it.
    point.y *= 1 - hit(point, { ...point, y: 0 });
  }
  return point;
}

function hookTarget(p, i, world) {
  if (![i.tx, i.ty, i.tz].every(Number.isFinite) || p.z > 14) return null;
  // Snap just inside an upper duct mouth, never to its closed middle.
  for (const b of world.layout.solids) {
    if (b.type !== 'vent' || !b.base || p.y >= b.base) continue;
    if (i.ty < b.base - 0.2 || i.ty > b.h + 0.2 || Math.abs(i.tx - b.x) > b.w / 2 + 0.25) continue;
    const side = i.tz < b.z ? -1 : 1;
    if (Math.abs(i.tz - b.z - (side * b.d) / 2) > 0.65) continue;
    const goal = {
      x: clamp(i.tx, b.x - b.w / 2 + 0.5, b.x + b.w / 2 - 0.5),
      y: b.base,
      z: b.z + side * (b.d / 2 - 0.53),
    };
    if (dist(p, goal) <= 12 && world.firstHit(p, goal, 0.32, b) === 1)
      return { ...goal, anchorY: b.h, vent: true };
  }
  for (const b of world.layout.solids) {
    if (b.type !== 'walk' || p.y >= b.h) continue;
    const pipe =
      Math.abs(i.ty - b.h - 2.55) < 0.55 && Math.abs(Math.abs(i.tx - b.x) - (b.w / 2 - 0.1)) < 0.55;
    if (!pipe && Math.abs(i.ty - b.h) > 1.5) continue;
    const x = b.x + clamp(i.tx - b.x, 0.42 - b.w / 2, b.w / 2 - 0.42);
    const z = b.z + clamp(i.tz - b.z, 0.42 - b.d / 2, b.d / 2 - 0.42);
    const goal = { x, y: b.h, z };
    if (Math.hypot(i.tx - x, i.tz - z) > 1.5 || dist(p, goal) > 12) continue;
    if (world.firstHit(p, goal, 0.32, b) < 1) continue;
    return { ...goal, anchorY: pipe ? b.h + 2.55 : b.h };
  }
  return null;
}

export function zip(p, dt) {
  const z = p.zip;
  z.t = Math.min(1, z.t + dt / 0.48);
  p.x = z.x + (z.to.x - z.x) * z.t;
  p.z = z.z + (z.to.z - z.z) * z.t;
  p.y = z.y + (z.to.y - z.y) * z.t;
  p.moving = true;
  p.vy = 0;
  if (z.t === 1) {
    if (z.to.vent) p.crouch = true;
    p.zip = null;
  }
}

export function fire(s, p, i, world) {
  const k = p.load[p.slot];
  if (p.cool[k] > 0 || p.zip) return;
  const target =
    k === 7 ? hookTarget(p, i, world) : k === 4 ? { x: p.x, y: p.y, z: p.z } : impact(p, i, world, k !== 3);
  if (!target) return;
  if (k === 4) p.box = !p.box;
  if (k === 7) {
    p.zip = { x: p.x, y: p.y, z: p.z, to: { ...target }, t: 0 };
    target.y = target.anchorY;
  }
  p.cool[k] = GADGETS[k].cd;
  const flight = [1, 5].includes(k) ? 0.24 : 0;
  if (flight || k === 2) target.y = 0.025;
  const e = {
    id: s.serial + 1,
    kind: k,
    ...target,
    fromX: p.x,
    fromZ: p.z,
    fromY: p.y + 1.28,
    life: [2.8, 1.1, 7, 0.52, 0.35, 1.2, 6, 0.52][k],
    age: 0,
    flight,
    owner: p.id,
  };
  if (flight) Object.assign(e, { x: p.x, y: e.fromY, z: p.z, to: target });
  if (k === 6) {
    const yaw = dist(p, target) < 0.1 ? p.yaw : Math.atan2(target.x - p.x, p.z - target.z);
    Object.assign(e, { x: p.x, y: 0.14, z: p.z, yaw });
  }
  s.effects.push(e);
  world.emit(s, `g${k}`, p.id);
  if (k === 3) sparkles(s, p, i, target, world);
}

function stun(g, mode, seconds) {
  Object.assign(g, { mode, stun: seconds, memory: null, inspect: null });
}
function sparkles(s, p, i, target, world) {
  // The reticle supplies a point on the character; reject clipped or out-of-range aims.
  if (
    Math.hypot(i.tx - target.x, i.ty - target.y, i.tz - target.z) > 0.001 ||
    target.y < 0.05 ||
    target.y > 2.65
  )
    return;
  let g;
  for (const dog of s.guards)
    if (dist(dog, target) <= 0.82 && (!g || dist(dog, target) < dist(g, target))) g = dog;
  if (!g || g.stun > 0) return;
  const forward = (p.x - g.x) * Math.sin(g.yaw) - (p.z - g.z) * Math.cos(g.yaw);
  if (['patrol', 'lure'].includes(g.mode) && dist(g, p) > 0.01 && forward <= -0.5 * dist(g, p) + 1e-8) {
    stun(g, 'sleep', 25);
    world.emit(s, 'sleep', p.id, 'Zzz... Asleep for 25 seconds!');
  } else {
    g.mode = 'rage';
    g.inspect = null;
    g.memory = { x: p.x, z: p.z, left: 5 };
    world.emit(s, 'rage', p.id, 'Furious dog! Run!');
  }
}

function scurry(e, dt, hit, { halfWidth = 24, north = -54 } = {}) {
  const angle = e.yaw + 0.32 * Math.sin(10 * e.age);
  const next = { x: e.x + Math.sin(angle) * 3.3 * dt, y: e.y, z: e.z - Math.cos(angle) * 3.3 * dt };
  if (Math.abs(next.x) > halfWidth - 0.2 || next.z < north + 0.2 || next.z > 13.8 || hit(e, next, 0.16) < 1) {
    e.yaw += 2.25;
  } else Object.assign(e, next);
}

export function updateGadgets(s, dt, { firstHit: hit, layout }) {
  for (const p of Object.values(s.players)) {
    for (let k = 0; k < p.cool.length; k++) p.cool[k] = decay(p.cool[k], dt);
  }
  const devices = [...s.lasers, ...s.cameras, ...s.drones];
  for (const c of devices) c.off = decay(c.off || 0, dt);
  for (const g of s.guards) g.stun = decay(g.stun || 0, dt);
  for (const e of s.effects) {
    e.age += dt;
    e.life = decay(e.life, dt);
    if (e.flight && !e.landed) {
      const t = Math.min(1, e.age / e.flight);
      e.x = e.fromX + (e.to.x - e.fromX) * t;
      e.z = e.fromZ + (e.to.z - e.fromZ) * t;
      e.y = e.fromY + (e.to.y - e.fromY) * t + 4.8 * t * (1 - t);
    }
    if (e.kind === 6) scurry(e, dt, hit, layout);
    if (e.age < e.flight) continue;
    if (e.kind === 2) {
      e.tripped ??= [];
      for (const g of s.guards) {
        if (g.stun || e.tripped.includes(g.route) || dist(g, e) > 1.45) continue;
        e.tripped.push(g.route);
        stun(g, 'slip', 2.2);
      }
    }
    if (e.landed) continue;
    e.landed = true;
    if (e.kind === 5) {
      for (const d of devices) {
        const dx = Math.max(0, Math.abs(d.x - e.x) - (d.w ?? 0) / 2);
        const dz = Math.max(0, Math.abs(d.z - e.z) - (d.d ?? 0) / 2);
        if (Math.hypot(dx, dz) <= 7) d.off = Math.max(8, d.off);
      }
    }
    if (e.kind === 1) {
      for (const g of s.guards) if (!g.stun && dist(g, e) <= 2.65) stun(g, 'tangled', 3.6);
    }
  }
  s.effects = s.effects.filter((e) => e.life > 0);
}
