// Lantern Row • collision, economy and traversal. Coordinates are also consumed by the artist and radar.
import { spring, flight } from './leap.js';
export const vendor = { x: -6, z: 76 },
  van = { x: 0, z: 79.4 };
export const SKILLS = [
  [
    ['Afterstep', 'Press Space again in the air for a second jump.', 3],
    ['Velvet soles', 'Quiet running and silent crouch.', 5],
  ],
  [
    ['Glasswing', 'R launches a steerable scout camera for 12 seconds. R recalls it.', 3],
    ['Hot splice', 'Complete interior access hacks in half the time.', 5],
  ],
  [
    ['Climbing claws', 'Hold E against any exterior ledge to scale it without a ladder.', 3],
    ['Deadbolt', 'Route cuts keep the patrol out for twice as long.', 5],
  ],
];
export const streetState = () => ({ noir: true, streetTaken: [], cuts: [], districtTime: 0, ratchet: 0 });
const vanSpawn = (j) => ({
  outside: true,
  vy: 0,
  x: [3.5, -3.5, 0][j],
  y: 0,
  z: 78,
  yaw: 0,
  rope: false,
  climbing: false,
  scout: 0,
  droneCd: 0,
  shadow: false,
  hack: 0,
  airJump: false,
  grounded: true,
  entered: false,
  spot: 0,
});
export const streetPlayer = () => ({ ...vanSpawn(0), skills: 0, milk: 0 });
export function returnToVan(p, j) {
  Object.assign(p, vanSpawn(j), {
    moving: false,
    crouch: false,
    exposure: 0,
    coyote: 0,
    wall: null,
    eyeX: null,
    eyeZ: null,
  });
}
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const skill = (p, k, n = 0) => p.kind === k && !!(p.skills & (1 << n));
export const byVan = (p) => p.outside && gap(p, van) < 5.4 && p.y < 1;
export const byShop = (p) => p.outside && gap(p, vendor) < 2.7 && p.y < 1;
export function purchase(s, p, n, emit) {
  if (!byShop(p) || !Number.isInteger(n) || n < 0 || n > 1) return false;
  const [name, , cost] = SKILLS[p.kind][n];
  if (p.skills & (1 << n) || p.milk < cost) {
    emit(s, 'deny', p.id, 'Check your balance or existing training');
    return false;
  }
  p.milk -= cost;
  p.skills |= 1 << n;
  emit(s, 'buy', p.id, name + ' learned');
  return true;
}
const plans = new Map();
export function districtPlan(map = 0, route = 0) {
  route = Math.max(0, route);
  const key = map * 3 + route;
  if (plans.has(key)) return plans.get(key);
  const blocks = [],
    milk = [],
    ropes = [],
    marks = [];
  const add = (type, x, z, w, d, h) => {
    const a = { type, x, z, w, d, h };
    blocks.push(a);
    return a;
  };
  const mark = (x, z, y, label) => marks.push({ x, z, y, label });
  const b = (x, z, y = 0) => milk.push({ x, z, y });
  b(1.6, 75);
  b(-0.8, 73);
  b(-3.4, 74.4);
  const side = map ? -1 : 1,
    x = [-11, 11, 0][route] + (map ? 2 : 0),
    turn = (route === 1 ? -1 : 1) * side;
  const ladder = add('roof', 0, 65, 8, 7, 3.8);
  ladder.ladder = true;
  mark(0, 69, 0, 'Fire escape');
  mark(0, 65, 3.8, 'Tile roof');
  const lip = add('awning', 0, 58.8, 4, 2.4, 4.35);
  b(0, 58.8, 4.35);
  mark(0, 58.8, 4.35, 'Canopy');
  const bank = add('roof', x / 2, 53.35, Math.abs(x) + 6, 5.3, 4.95);
  mark(0, 54.2, 4.95, 'Exchange');
  mark(x, 51.35, 4.95, 'High wire');
  b(x, 52.4, 4.95);
  const line = { x, z1: 49.35, z2: 41.5, y: 5.25 };
  ropes.push(line);
  b(x, 46, 5.25);
  mark(x, 45.8, 5.25, 'Balance');
  const pier = add('roof', x, 37.9, 5.8, 5.2, 5.05);
  mark(x, 38.2, 5.05, 'Bell tower');
  const bridge = add('duct', x + turn * 5.7, 37.9, 2.5, 3.6, 5.75);
  mark(bridge.x, bridge.z, bridge.h, 'Vent stack');
  const end = add('roof', x + turn * 11.8, 35, 6.6, 10, 6.5);
  mark(end.x, 37.9, end.h, 'Penthouse');
  const hatch = { x: end.x, z: 33.5, y: end.h, label: 'Skylight' };
  marks.push(hatch);
  b(end.x, 38, end.h);
  for (const a of [-1, 1]) {
    add('roof', 27 * a, 63, 10, 14, 9 + map * 3);
    add('roof', 30 * a, 43, 6, 13, 13 - map * 4);
    add('crate', a * 8, 67, 2.2, 2.2, 1.1);
    add('awning', a * 11, 66, 3, 6, 2.05);
    add('roof', a * 15, 65, 4, 9, 3.1);
    b(15 * a, 65, 3.1);
    add('chimney', a * 18, 53, 3.5, 4, 7);
    add('crate', a * 10, 82, 3, 2, 1.15);
  }
  const plan = { map, route, blocks, milk, ropes, marks, hatch, ladder };
  plans.set(key, plan);
  return plan;
}
export function collectMilk(s, p, emit) {
  districtPlan(s.map, s.route).milk.forEach((v, n) => {
    if (gap(v, p) > 0.99 || Math.abs(p.y - v.y) > 1.35 || s.streetTaken.includes(n)) return;
    s.streetTaken.push(n);
    for (const q of Object.values(s.players)) q.milk++;
    emit(s, 'milk', p.id, 'Milk +1 · crew credit');
  });
}
const clamp = (v, a, b) => Math.max(a, Math.min(v, b)),
  axis = (n) => (Number.isFinite(n) ? clamp(n, -1, 1) : 0);
export const contains = (o, x, z, pad = 0) =>
  Math.abs(o.x - x) < o.w / 2 + pad && Math.abs(o.z - z) < o.d / 2 + pad;
const clearance = (b, x, z) => Math.max(Math.abs(x - b.x) - b.w / 2, Math.abs(z - b.z) - b.d / 2);
const truck = { x: 0, z: 85, w: 4, d: 10 };
export function scout(s, p, i, dt, emit) {
  p.droneCd = Math.max(0, p.droneCd - dt);
  if (i.scout && skill(p, 1) && !p.planning && !p.wiring && !p.climbing && !p.zip) {
    if (p.scout) p.scout = 0;
    else if (!p.droneCd && p.vy === 0) {
      p.scout = 12;
      p.droneCd = 25;
      p.eyeX = p.x;
      p.eyeZ = p.z;
      emit(s, 'scout', p.id, 'Glasswing • WASD / R recall');
    }
  }
  if (!p.scout) return false;
  const a = axis(i.mx),
    b = axis(i.mz),
    sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw),
    v = dt * 7;
  p.eyeX = clamp(p.eyeX + (cos * a + sin * b) * v, -31, 31);
  p.eyeZ = clamp(p.eyeZ + (sin * a - cos * b) * v, p.outside ? 28 : s.job ? -125 : -61, p.outside ? 91 : 13);
  p.scout = Math.max(0, p.scout - dt);
  p.moving = false;
  p.hack = 0;
  return true;
}
export function doJump(p, emit, s) {
  if (!skill(p, 0) || p.airJump || p.crouch || p.box) return false;
  p.airJump = true;
  p.vy = 7.15;
  emit(s, 'double', p.id);
  return true;
}
export const lamp = (s) => ({ x: Math.sin(s.districtTime * (s.map ? 0.72 : 0.58)) * 15, z: 53.2, r: 3.55 });
export function streetMove(s, p, i, dt, emit) {
  const plan = districtPlan(s.map, s.route),
    wire = plan.ropes[0];
  if (Number.isFinite(i.yaw)) p.yaw = i.yaw;
  const before = p.y;
  p.crouch = !!i.crouch && !p.climbing && !p.rope;
  if (!p.climbing && i.hold && s.phase === 'heist' && !s.stolen) {
    const face = plan.blocks.find(
      (b) =>
        p.y < b.h - 0.2 &&
        contains(b, p.x, p.z, 0.8) &&
        (skill(p, 2) || (b.ladder && Math.abs(p.x) < 1.55 && p.z >= 68.4))
    );
    if (face) {
      p.climbing = true;
      p.wall = plan.blocks.indexOf(face);
      p.vy = 0;
      emit(s, 'climb', p.id);
    }
  }
  if (p.climbing) {
    const b = plan.blocks[p.wall];
    p.moving = true;
    p.rope = false;
    if (!i.hold) {
      p.climbing = false;
      return;
    }
    p.y = Math.min(b.h, p.y + dt * (skill(p, 2) ? 4.2 : 2.5));
    if (p.y === b.h) {
      p.climbing = false;
      p.grounded = true;
      p.airJump = false;
      p.z = clamp(p.z, b.z - b.d / 2 + 0.55, b.z + b.d / 2 - 0.55);
      p.x = clamp(p.x, b.x - b.w / 2 + 0.55, b.x + b.w / 2 - 0.55);
      emit(s, 'land', p.id);
    }
    return;
  }
  spring(s, p, i, dt, emit, p.grounded);
  p.crouch ||= !!(p.pounce || p.windup);
  if (i.jump && !p.crouch) {
    if (p.grounded || p.rope || p.coyote > 0) {
      p.vy = 7.7;
      p.coyote = 0;
      p.rope = false;
      p.grounded = false;
      emit(s, 'jump', p.id);
    } else doJump(p, emit, s);
  }
  const u = axis(i.mx),
    v = axis(i.mz),
    sn = Math.sin(p.yaw),
    cs = Math.cos(p.yaw),
    speed = (dt * (p.rope ? 3.15 : p.crouch ? 1.85 : p.vy ? 5.55 : 4.85)) / Math.max(1, Math.hypot(u, v));
  const [dx, dz] = flight(p, (cs * u + sn * v) * speed, (sn * u - cs * v) * speed, dt);
  const pass = (x, z) =>
    Math.abs(x) < 33.55 &&
    z < 91.5 &&
    z > 27.5 &&
    !contains(truck, x, z, 0.25) &&
    gap({ x, z }, vendor) > 0.96 &&
    // A fall can leave feet outside roof support but inside the wider wall margin.
    // Only allow steps that reduce that overlap.
    !plan.blocks.some(
      (b) => p.y + 0.04 < b.h && contains(b, x, z, 0.21) && clearance(b, x, z) <= clearance(b, p.x, p.z)
    );
  const oldX = p.x,
    oldZ = p.z;
  if (!p.rope && pass(p.x + dx, p.z)) p.x += dx;
  if (pass(p.x, p.z + dz)) p.z += dz;
  p.moving = Math.hypot(p.x - oldX, p.z - oldZ) > 0.0001;
  p.vy -= 18 * dt;
  let y = p.y + p.vy * dt;
  let floor = 0;
  for (const b of plan.blocks)
    if (p.y >= b.h - 0.04 && contains(b, p.x, p.z, 0.03)) floor = Math.max(floor, b.h);
  const catchWire =
    p.z <= wire.z1 + 0.12 &&
    p.z >= wire.z2 - 0.15 &&
    Math.abs(p.x - wire.x) < 0.72 &&
    p.vy < 0 &&
    before >= wire.y - 0.03 &&
    y <= wire.y;
  if (catchWire) {
    if (!p.rope) emit(s, 'rope', p.id);
    p.x = wire.x;
    floor = wire.y;
  }
  p.rope = catchWire;
  p.grounded = y <= floor;
  if (p.grounded) {
    p.pounce = false;
    if (p.vy < -3) emit(s, 'land', p.id);
    p.coyote = 0.09;
    p.airJump = false;
    p.vy = 0;
    y = floor;
  } else p.coyote = Math.max(0, (p.coyote || 0) - dt);
  p.y = y;
  collectMilk(s, p, emit);
  const l = lamp(s);
  p.spot = clamp(p.spot + dt * (p.y > 4 && gap(p, l) < l.r ? (p.crouch ? 0.54 : 1.55) : -1), 0, 1);
  p.exposure = p.spot;
  if (p.spot >= 1) {
    Object.assign(p, {
      x: 0,
      z: 65,
      scout: 0,
      y: 3.8,
      vy: 0,
      spot: 0,
      exposure: 0,
      rope: false,
      climbing: false,
      grounded: true,
    });
    s.detections++;
    emit(s, 'alert', p.id, 'Searchlight • back to the tile roof');
  }
}
