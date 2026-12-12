import { at, MAPS } from './maps.js';
import { targets } from './campaign.js';
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const way = (x, z, label, y = 0) => ({ x, z, label, y });
export function destinations(s, p) {
  if (s.phase === 'truck') return [way(0, 18.45, 'Planning table')];
  const prisoners = Object.values(s.players).some((q) => q.jailed);
  if (p.jailed) return [];
  if (s.stolen) return prisoners ? [way(12, 11.9, 'The Pound')] : [way(0, 16, 'Milk truck')];
  const points = targets(s).map((id) => at(s, id));
  if (s.route === 1) {
    if (!s.done.entry) points.push(way(18, -3.9, 'Dock access'));
    if (s.stage === 3 && !s.done.security) points.push(way(18, -18.95, 'Service lock'));
  }
  if (prisoners) points.push(way(12, 11.9, 'The Pound'));
  return points.sort((a, b) => dist(p, a) - dist(p, b));
}
// Give a waypoint through the next bulkhead rather than pointing at the prize
// through three locked rooms. The full blueprint always shows the true goals.
export function course(s, p) {
  const d = destinations(s, p)[0];
  if (!d || s.phase === 'truck') return d;
  if (s.stolen) {
    if (p.z < -37.5) return way(-15, -36.8, 'West exit');
    if (p.z < -19.5) return way(-19, -18.8, 'Escape hall');
    if (p.z < -4.5) return way(0, -3.7, 'Courtyard');
    return d;
  }
  if (p.z > -4.65 && d.z < -5) {
    if (s.route === 1 && p.x > 9) return way(18, -6.2, 'Dock hatch');
    return way(0, -6.2, 'Main gate');
  }
  if (p.z > -19.65 && d.z < -20) {
    if (s.open.express && p.x > 9) return way(18, -21.2, 'Express');
    return way(0, -21.2, 'Security');
  }
  if (p.z > -37.65 && d.z < -38) return way(0, -39.2, 'Vault');
  if (d.id === 'fuse' && p.y < 0.2) return way(12, -6.4, 'Generator stairs');
  if (d.id === 'vault' && s.map === 1 && p.y < 0.2) return way(0, -40.2, 'Vault stairs');
  if (d.id === 'key' && p.x > -7.8) return way(-9, -11, 'Butler’s door');
  if (d.id === 'wires' && p.x < 10) return way(11, -30.3, 'Alarm wing');
  if (d.id === 'east' && p.x < 9.5) return way(p.x < -10 ? -9 : 11, -30, 'East gate');
  if (d.id === 'west' && p.x > -9.5) return way(p.x > 10 ? 9 : -11, -30, 'West gate');
  return d;
}
export function objective(s, p) {
  if (p.jailed)
    return [
      'The Pound',
      Object.keys(s.players).length === 1
        ? `Pick the lock · ${Math.max(0, Math.ceil(12 - p.jailTime))}s`
        : 'Pick the lock or call a teammate',
    ];
  if (s.phase === 'truck') return ['Plan the heist', 'Use the hologram · Tab for gadgets'];
  if (s.stolen) {
    const have = Object.values(s.players).filter((q) => q.z > 14.6).length;
    return [
      'Beat the lockdown',
      Object.values(s.players).some((a) => a.jailed)
        ? 'Free your crew at the Pound'
        : `Return via the west exits · ${have}/${Object.keys(s.players).length} aboard`,
    ];
  }
  if (!s.done.entry)
    return [
      'Breach the perimeter',
      s.route === 1
        ? 'Use the loading dock hatch'
        : s.route === 0
          ? 'Crawl through the sewer, then head east'
          : 'Crouch through the duct or drop below',
    ];
  if (!s.done.key && !s.done.fuse)
    return s.map === 0
      ? ['Steal the Master Brass Key', 'Search the butler’s quarters to the west']
      : ['Retrieve the High-Voltage Fuse', 'Climb the east stairs · Crawl north through the duct'];
  if (!s.done.security)
    return [s.map ? 'Insert the fuse' : 'Unlock Security', 'Reach the security wing door'];
  if (s.stage === 3)
    return s.map
      ? ['Disconnect both relays', `West ${s.done.west ? '✓' : '○'}   /   East ${s.done.east ? '✓' : '○'}`]
      : ['Disable the vault alarm', 'Rewire the terminal in the east wing'];
  return [
    'Steal the ' + MAPS[s.map].prize,
    s.map ? 'Climb the central stairs to the glass chamber' : 'Enter the underground creamery',
  ];
}
