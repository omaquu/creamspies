import { districtPlan, byVan, byShop, gap, skill, streetMove, purchase } from './street.js';
import { MAPS } from './maps.js';
// Shadow volumes and their rendered silhouettes share one floor plan. These are cover,
// not invulnerability: only a low, quiet silhouette fools a distant observer.
export const shades = [
  [-13, -1, 6, 4],
  [2, 5, 6, 4],
  [17, 6.6, 6, 3],
  [-1, -3, 6, 2.4],
  [-14, -13, 6, 4],
  [1, -11, 5, 4],
  [2, -18.3, 5, 2.2],
  [11, -8, 5, 3],
  [16, -18, 5, 2.6],
  [-4, -27.5, 5, 4],
  [8, -30, 4, 4],
  [-18, -33.5, 5, 3],
  [18, -34.5, 6, 4],
  [-15, -44.5, 5, 3],
  [5, -49, 5, 3],
  [-5, -52, 4, 5],
].map(([x, z, w, d]) => ({ x, z, w, d }));
export const inShade = (p) =>
  p.y < 0.24 && shades.some((b) => Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2);
export const partners = [
  { x: 4, z: -3.3, y: 0, label: 'Line A' },
  { x: -3.5, z: -18.5, y: 0, label: 'Line B' },
];
export const socket = (s) =>
  Object.keys(s.players).length < 2
    ? null
    : !s.done.entry
      ? partners[0]
      : s.stage === 3 && !s.done.security
        ? partners[1]
        : null;
export const atLink = (s, p) =>
  !p.outside && !p.jailed && !p.scout && p.y < 0.7 && socket(s) && gap(p, socket(s)) < 1.38;
export const linked = (s, p) =>
  !socket(s) || Object.values(s.players).some((q) => q !== p && atLink(s, q) && q.linking);
export const hatchNear = (s, p) => {
  const a = districtPlan(s.map, s.route).hatch;
  return Math.abs(a.y - p.y) < 0.2 && gap(p, a) < 2.05;
};
export const aboard = (s) => Object.values(s.players).every((q) => q.entered && byVan(q) && !q.jailed);
const returnGate = (s, p) => s.stolen && gap(p, { x: 0, z: 69 }) < 2.1 && p.y < 1;
export function streetPrompt(s, p) {
  if (returnGate(s, p)) return 'Re-enter for a rescue';
  if (byShop(p)) return 'Trade with Vesper';
  if (s.stolen && byVan(p)) return aboard(s) ? 'Leave Lantern Row' : 'Wait for the crew';
  if (s.phase === 'truck') return byVan(p) ? 'Plan at the truck' : '';
  if (hatchNear(s, p)) return 'Slip through the skylight';
  if (p.climbing || (Math.abs(p.x) < 1.55 && Math.abs(p.z - 68.5) < 1.15 && p.y < 3.8))
    return 'Hold to climb';
  return '';
}
export function outsideStep(s, p, i, dt, world) {
  if (i.buy !== undefined) purchase(s, p, i.buy, world.emit);
  streetMove(s, p, p.planning ? {} : i, dt, world.emit);
  if (s.phase !== 'heist' || !i.use) return;
  if (s.stolen && byVan(p) && aboard(s)) {
    s.phase = 'won';
    s.escapedIn = s.time - s.alarmAt;
    world.emit(s, 'win', p.id);
    return;
  }
  if (returnGate(s, p)) {
    Object.assign(p, { outside: false, x: 0, z: 12.9, y: 0, vy: 0, grace: 1.6 });
    world.emit(s, 'enter', p.id, 'Back inside · help your crew');
    return;
  }
  if (s.stolen || !hatchNear(s, p)) return;
  const spawn = MAPS[s.map].entries[s.route];
  Object.assign(p, spawn, {
    outside: false,
    entered: true,
    climbing: false,
    rope: false,
    vy: 0,
    grace: 2.4,
    spot: 0,
    exposure: 0,
  });
  world.emit(s, 'enter', p.id, 'Stay low in dark pools • C drops a patrol shutter');
}
export function cut(s, p, world) {
  if (p.cutCd || p.inVent || p.scout || p.y > 1.5 || p.jailed) return;
  const dog = s.guards
    .filter((g) => gap(p, g) < 14 && gap(p, g) > 1.75 && world.firstHit({ ...p, y: 1 }, { ...g, y: 1 }) === 1)
    .sort((a, b) => gap(p, a) - gap(p, b))[0];
  const dx = dog ? dog.x - p.x : Math.sin(p.yaw),
    dz = dog ? dog.z - p.z : -Math.cos(p.yaw);
  const side = Math.abs(dx) > Math.abs(dz),
    k = dog ? Math.min(0.5, 2.7 / gap(p, dog)) : 2.4;
  const gate = {
    x: p.x + dx * k,
    z: p.z + dz * k,
    w: side ? 0.23 : 6.5,
    d: side ? 6.5 : 0.23,
    h: 2.7,
    life: skill(p, 2, 1) ? 24 : 12,
    owner: p.id,
  };
  s.cuts.push(gate);
  p.cutCd = 32;
  world.emit(s, 'cut', p.id, 'Patrol shutter • ' + gate.life + 's');
}
export const terminals = ['entry', 'security', 'west', 'east', 'wires'];
export function splice(s, p, i, dt, world, id) {
  if (atLink(s, p)) {
    p.hack = 0;
    return true;
  }
  if (!terminals.includes(id) || p.wiring) {
    p.hack = 0;
    return false;
  }
  if (!i.hold || p.moving || !linked(s, p) || p.exposure > 0.18 || p.vy !== 0) {
    p.hack = 0;
    return true;
  }
  if (!p.hack) world.emit(s, 'hackStart', p.id);
  p.hack = Math.min(1, p.hack + (dt * (skill(p, 1, 1) ? 2 : 1)) / (id === 'security' ? 3.2 : 2.45));
  if (p.hack < 1) return true;
  p.hack = 0;
  return false;
}
