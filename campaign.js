import { byVan, returnToVan } from './street.js';
import { streetPrompt, terminals, atLink, linked } from './night.js';
import { MAPS, ROUTES, at } from './maps.js';
const index = (i, n) => Number.isInteger(i) && i >= 0 && i < n;
const distance = (p, t) => Math.hypot(p.x - t.x, p.z - t.z);
export const nearTable = (p) => (p.outside ? byVan(p) : distance(p, { x: 0, z: 18.45 }) <= 2.99);
const nearRack = (p) => !p.outside && distance(p, { x: -3.67, z: 18 }) <= 1.68;
export const canLaunch = (s) =>
  s.phase === 'truck' && s.chosen && Object.values(s.players).every((p) => p.ready && index(p.vote, 3));
export function majority(s) {
  const counts = [0, 0, 0];
  for (const p of Object.values(s.players)) if (index(p.vote, 3)) counts[p.vote]++;
  const max = Math.max(...counts),
    host = s.players[s.host].vote;
  return counts[host] === max ? host : counts.indexOf(max);
}
export function emit(s, type, player, text = '') {
  s.events.push({ id: ++s.serial, type, player, text });
  if (s.events.length > 16) s.events.shift();
}
export function campaign(map = 0) {
  return {
    map,
    route: -1,
    chosen: false,
    stage: 0,
    done: {},
    wired: 0,
    order: [],
    deadline: 0,
    escapedIn: 0,
    alarmAt: 0,
    open: Object.fromEntries(MAPS[map].doors.map((d) => [d.id, false])),
    lasers: [],
    presses: [],
    tracks: [],
    rats: [],
    drones: [],
    guards: [],
    cameras: [],
  };
}
// Plan commands are transient. Nobody can vote for someone else or carry a vote
// through a contract change. The host resolves only after processing all players.
export function plan(s, inputs) {
  const team = Object.values(s.players),
    h = s.players[s.host],
    hi = inputs[s.host] || {};
  for (const p of team) {
    const i = inputs[p.id] || {};
    if (!nearTable(p) || nearRack(p) || i.closePlan) p.planning = false;
    else if (i.use === true) p.planning = true;
  }
  if (h.planning && index(hi.map, 2) && (!s.chosen || hi.map !== s.map)) {
    // Both contract and route changes can put a building over a roaming teammate.
    if (s.noir && hi.map !== s.map) team.forEach(returnToVan);
    Object.assign(s, campaign(hi.map));
    s.chosen = true;
    for (const p of team) {
      p.vote = -1;
      p.ready = false;
    }
    emit(s, 'vote', s.host);
  }
  for (const p of team) {
    if (!p.planning || !s.chosen) continue;
    const i = inputs[p.id] || {};
    if (index(i.vote, 3) && i.vote !== p.vote) {
      p.vote = i.vote;
      p.ready = false;
      emit(s, 'vote', p.id);
    }
    if (typeof i.ready === 'boolean' && p.vote >= 0) p.ready = i.ready;
  }
  if (!canLaunch(s) || hi.launch !== true || !h.planning) return false;
  s.route = majority(s);
  s.stage = 1;
  s.phase = 'heist';
  const layout = MAPS[s.map],
    spawn = layout.entries[s.route];
  if (s.noir) {
    team.forEach(returnToVan);
    for (const p of team) p.planning = false;
    s.districtTime = 0;
  } else
    team.forEach((p, j) =>
      Object.assign(p, spawn, {
        x: spawn.x + [0, -1.25, 1.25][j],
        planning: false,
        moving: false,
        vy: 0,
        crouch: false,
        grace: 2.4,
      })
    );
  s.open.dock = s.route === 1;
  // A new permutation per operation. The host alone generates and replicates it.
  s.order = [0, 1, 2, 3];
  let seed = (s.serial * 177 + s.route * 71 + Math.floor(s.briefTime * 17)) >>> 0;
  for (let j = 3; j > 0; j--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    let k = seed % (j + 1);
    [s.order[j], s.order[k]] = [s.order[k], s.order[j]];
  }
  const enabled = (v) => !v.extra || s.route === 1;
  s.lasers = layout.lasers
    .filter(enabled)
    .map(({ x, z, w, d, phase, travel }) => ({ x, z, w, d, phase, travel, home: z, y: 1.75, off: 0 }));
  s.presses = layout.presses
    .filter(enabled)
    .map(({ x, z, w, d, phase }) => ({ x, z, w, d, phase, y: 3.5, warning: false }));
  emit(s, 'start', s.host, s.serialMode ? '' : `${ROUTES[s.route].short} · ${ROUTES[s.route].risk}`);
  return true;
}
const verbs = {
  plan: 'Plan the heist',
  rack: 'Choose gadgets',
  rescue: 'Hold to rescue a teammate',
  entry: 'Breach the perimeter',
  key: 'Steal the Master Brass Key',
  fuse: 'Take the High-Voltage Fuse',
  wires: 'Rewire the vault alarm',
  west: 'Trip the west relay',
  east: 'Trip the east relay',
  win: 'Close doors & escape',
};
export function targets(s) {
  if (s.stolen) return ['truck'];
  if (!s.done.entry) return ['entry'];
  if (s.stage === 2) return [s.map ? 'fuse' : 'key'];
  if (!s.done.security) return ['security'];
  if (s.stage === 3) return s.map ? ['west', 'east'].filter((k) => !s.done[k]) : ['wires'];
  return ['vault'];
}
export function action(s, p) {
  if (!p || p.jailed || p.outside) return '';
  if (s.phase === 'truck') return nearRack(p) ? 'rack' : nearTable(p) ? 'plan' : '';
  if (s.phase !== 'heist') return '';
  if (!s.noir && s.stolen && Object.values(s.players).every((q) => !q.jailed && q.z > 14.6)) return 'win';
  if (p.y < 1.5 && distance(p, { x: 12, z: 11.3 }) <= 1.9 && Object.values(s.players).some((q) => q.jailed))
    return 'rescue';
  // The tech crew can breach at the dock and activate the powered side terminal.
  if (s.route === 1 && p.z >= -4.65 && !s.done.entry && distance(p, { x: 18, z: -4 }) < 2.1) return 'entry';
  if (
    s.route === 1 &&
    s.stage === 3 &&
    !s.done.security &&
    p.z >= -19.65 &&
    distance(p, { x: 18, z: -19 }) < 2.1
  )
    return 'security';
  if (s.noir && s.stage === 4 && (!s.boss?.dead || Object.values(s.players).some((q) => !q.entered)))
    return '';
  for (const id of targets(s)) {
    const t = at(s, id);
    if (t && Math.abs(t.y - p.y) < 0.9 && distance(t, p) < (id === 'vault' ? 2.4 : 2.05)) return id;
  }
  return '';
}
export function prompt(s, p) {
  if (p.outside) return streetPrompt(s, p);
  if (s.noir && atLink(s, p)) return 'Hold to bridge the partner line';
  const a = action(s, p);
  if (s.noir && terminals.includes(a) && !p.wiring)
    return !linked(s, p)
      ? 'Partner must hold the blue line'
      : p.exposure > 0.18
        ? 'Break sight before hacking'
        : 'Hold to splice • ' + Math.floor(p.hack * 100) + '%';
  if (a === 'security') return s.map ? 'Insert the fuse' : 'Unlock Security';
  if (a === 'vault') return 'Take the ' + MAPS[s.map].prize;
  return verbs[a] || '';
}
function stageFour(s) {
  s.stage = 4;
  s.open.vault = true;
  for (const p of Object.values(s.players)) p.wiring = false;
}
export function interact(s, p, i) {
  const id = action(s, p);
  if (p.wiring && (id !== 'wires' || i.closeWire)) p.wiring = false;
  if (p.wiring && index(i.wire, 4)) {
    if (i.wire !== s.order[s.wired]) {
      s.wired = 0;
      emit(s, 'error', p.id, 'Short circuit! Match the first symbol again.');
      return;
    }
    s.wired++;
    emit(s, 'wire', p.id);
    if (s.wired === 4) {
      s.done.wires = true;
      stageFour(s);
      emit(s, 'hack', p.id, 'Alarm offline · Vault open');
    }
    return;
  }
  if (!i.use || !id || id === 'rescue') return;
  if (id === 'wires') {
    p.wiring = true;
    return;
  }
  s.done[id] = true;
  let message;
  switch (id) {
    case 'entry':
      s.open.entry = true;
      s.stage = 2;
      message = MAPS[s.map].areas[1] + ' open';
      break;
    case 'key':
    case 'fuse':
      s.stage = 3;
      message = id === 'key' ? 'Brass key secured' : 'Fuse secured';
      break;
    case 'security':
      s.open.security = true;
      s.open.express = s.route === 1;
      message = 'Security unlocked';
      break;
    case 'west':
    case 'east':
      message = 'Relay disconnected';
      if (s.done.west && s.done.east) {
        stageFour(s);
        message = 'Both relays down · Vault open';
      }
      break;
    case 'vault': {
      s.stolen = true;
      s.alarmAt = s.time;
      s.deadline = s.time + MAPS[s.map].limit + (s.noir ? 15 : 0);
      Object.assign(s.open, { vault: false, security: false, express: false, escape: true, return: true });
      // A teammate straddling a shutter is pushed clear, never permanently embedded.
      for (const d of MAPS[s.map].doors)
        if (!s.open[d.id])
          for (const a of [...Object.values(s.players), ...s.guards])
            if (Math.abs(a.x - d.x) < d.w / 2 + 0.5 && Math.abs(a.z - d.z) < 0.86) {
              a.z = d.z + 0.96;
              a.zip = null;
            }
      for (const q of Object.values(s.players)) q.zip = null;
      emit(s, 'steal', p.id, 'Lockdown! Use the west exits.');
      return;
    }
    case 'win':
      s.phase = 'won';
      s.escapedIn = s.time - s.alarmAt;
      emit(s, 'win', p.id);
      return;
  }
  emit(s, 'unlock', p.id, message);
}
export function advanceHazards(s) {
  for (const a of s.lasers) {
    const t = s.time * 1.52 + a.phase;
    a.z = a.home + Math.sin(t * 0.84) * a.travel;
    a.y = 1.09 + 0.78 * Math.cos(t);
  }
  for (const b of s.presses) {
    const t = (s.time + b.phase + 4.4) % 4.4;
    b.warning = t >= 1.8 && t < 2.86;
    const y = b.y;
    b.y = t < 2.62 ? 3.5 : t < 2.86 ? (3.5 * (2.86 - t)) / 0.24 : t < 3.6 ? 0.01 : (3.5 * (t - 3.6)) / 0.8;
    if (y > 0.05 && b.y <= 0.05 && Object.values(s.players).some((p) => distance(p, b) < 10))
      emit(s, 'slam', s.host);
  }
}
export function hazard(s, p) {
  const inside = (b) => Math.abs(p.x - b.x) < b.w / 2 + 0.27 && Math.abs(p.z - b.z) < b.d / 2 + 0.27;
  const top = p.y + (p.crouch ? 1.13 : 1.92);
  if (s.lasers.some((a) => !a.off && inside(a) && p.y - 0.04 <= a.y && top >= a.y)) return 'Tripped a laser';
  if (p.y < 3.45 && s.presses.some((b) => inside(b) && b.y < top)) return 'Pinned by the press';
  return '';
}
export function score(s) {
  const won = s.phase === 'won',
    cream = s.stolen ? 1000 : 0,
    bonus = s.taken.length * 200,
    ghost = won && !s.detections ? 500 : 0;
  const time = won ? Math.max(0, Math.floor((MAPS[s.map].limit + (s.noir ? 15 : 0) - s.escapedIn) * 10)) : 0;
  const mult = ROUTES[s.route]?.mult || 1,
    base = cream + bonus + ghost + time,
    total = Math.round(base * mult);
  return {
    cream,
    bonus,
    ghost,
    time,
    mult,
    premium: total - base,
    total,
    rank: total >= 2900 ? 'S' : total >= 2200 ? 'A' : total >= 1550 ? 'B' : 'C',
  };
}
