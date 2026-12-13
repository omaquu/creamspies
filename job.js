import { interiors, houseWatch, moveInside, caughtTick, seize, descend, board } from './rooms.js';
import { getawayTick } from './getaway.js';
import { spring, flight } from './leap.js';
import { scorePlan } from './scorePlan.js';
import { gap, skill, doJump, scout } from './street.js';
export const clues = [
  [
    'A judge in the royal box. He swore he was abroad.',
    'The same judge paid the usher to lose a record.',
    'A second pressing. Vesper can stall the house lights.',
  ],
  [
    'An unsigned money order made out to a judge.',
    'The mail inspector copied every address.',
    'An empty envelope. Vesper can delay the express.',
  ],
];
const mark = (index, x, z, label, verb, line) => ({ index, x, z, label, verb, line });
export const tasks = [
  [
    mark(
      2,
      -9,
      -14,
      'Kill the house lights',
      'Pull on applause',
      'Vesper: The judge hid his ledger in a cake. Pull the dimmer on applause.'
    ),
    mark(
      11,
      -7,
      -56,
      'Lift the pass',
      'Creep behind the usher',
      'Vesper: Cross on the flying set. That brass pass hangs from his coat. Take it when he turns his back.'
    ),
    mark(
      11,
      -8,
      -57.6,
      'Lower the rope',
      'Descend',
      'Vesper: E on the rope. Keep holding to lower yourself behind the stage.'
    ),
    mark(11, -8, -57.6, 'Get to the cart', 'Enter', 'Vesper: Make for the laundry!'),
  ],
  [
    mark(
      4,
      8,
      -40,
      'Read the mail seal',
      'Inspect the seal',
      'Vesper: The blackmail money is on this train. Duck under the boards. Find the red post car, enter and dress as a porter.'
    ),
    mark(
      7,
      0,
      -60,
      'Forge the transfer',
      'Match the seal',
      'Vesper: Enter the carriage. Find a porter uniform, a cabin key and the roof hatch.'
    ),
    mark(
      10,
      -8,
      -81,
      'Snatch the dispatch',
      'Creep behind the inspector',
      'Vesper: Our courier has the only copy. Stay low and take it when he is looking away.'
    ),
    mark(
      13,
      -8,
      -119,
      'Uncouple the engine',
      'Pull the brake',
      'Vesper: Last stop. Duck the signals and disconnect the locomotive before the tunnel.'
    ),
  ],
];
export const seals = [
  [1, 3, 2, 1],
  [2, 1, 3, 2],
  [3, 2, 1, 3],
  [2, 3, 1, 2],
  [3, 1, 2, 3],
  [1, 2, 3, 1],
];
export const bars = [
  { index: 0, z: -8 },
  { index: 3, z: -27 },
  { index: 5, z: -52 },
  { index: 8, z: -71 },
  { index: 12, z: -106 },
];
export const secrets = [
  [
    [2, -11, -16],
    // The other negatives are inside the makeup and dressing rooms.
  ],
  [
    [1, -2, -17],
    [5, 10, -50],
    [11, -10, -94],
  ],
];
export const jobInit = () => ({
  cart: null,
  wing: null,
  rail: null,
  hunt: null,
  serialMode: true,
  job: false,
  misses: 0,
  ink: 0,
  proof: 0,
  heat: 0,
});
export const cue = (s) => s.time % 5.4;
export const applause = (s) => cue(s) >= 3.1;
export const liftX = (t) => 3 - 3.45 * Math.cos(t * 1.14);
export function floorSurface(s, j) {
  const a = scorePlan(s.map).platforms[j];
  return a.type === 'lift' ? { ...a, x: liftX(s.time) } : a;
}
export function spotlight(s) {
  return s.map
    ? { x: Math.cos(s.time * 1.26) * 4, z: -74, y: 5.35 }
    : { x: 8 + Math.cos(s.time * 1.28) * 5, z: -53, y: 2 };
}
export const target = (s) => tasks[s.map][s.stage - 1];
export const pickpocket = (s) => s.stage === (s.map ? 3 : 2);
export function startJob(s, map) {
  Object.assign(s, jobInit(), {
    job: true,
    phase: 'heist',
    map,
    route: 0,
    stage: 1,
    time: 0,
    stolen: false,
    deadline: 0,
    alarmAt: 0,
    order: [],
    lasers: [],
    presses: [],
    drones: [],
    guards: [],
    rats: [],
    cameras: [],
    effects: [],
    taken: [],
    cuts: [],
    code: Math.floor(s.briefTime * 7) % seals.length,
    divert: 0,
  });
  interiors(s);
  Object.values(s.players).forEach((p, j) => {
    Object.assign(p, {
      x: [0, -1.35, 1.35][j],
      z: 0,
      y: 5,
      yaw: 0,
      vy: 0,
      airJump: false,
      standing: 0,
      checkpoint: 0,
      farthest: 0,
      grace: 1.5,
      grounded: true,
      rope: false,
      outside: false,
      climbing: false,
      scout: 0,
      planning: false,
      hack: 0,
      exposure: 0,
      escaped: false,
      cutCd: 0,
      entered: true,
      grip: 0,
    });
  });
}
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
function reset(s, p, emit, reason) {
  p.windup = 0;
  p.pounce = false;
  const b = floorSurface(s, p.checkpoint);
  Object.assign(p, {
    x: b.x,
    z: b.z,
    y: b.y,
    vy: 0,
    standing: p.checkpoint,
    grounded: true,
    airJump: false,
    coyote: 0,
    rope: false,
    hack: 0,
    exposure: 0,
    grace: 1.6,
    scout: 0,
    moving: false,
  });
  s.misses++;
  if (reason !== 'Missed landing') s.detections++;
  emit(s, 'hit', p.id, reason + ' · back to cover');
}
const safe = [
  [0, 2, 4, 7, 9, 11, 14, 16, 17],
  [0, 1, 3, 4, 5, 7, 8, 10, 11, 12],
];
function move(s, p, i, dt, emit) {
  const plan = scorePlan(s.map),
    standing = p.standing;
  p.climbing = false;
  if (skill(p, 2) && i.hold && !p.grounded && p.vy <= 0) {
    for (let n = 0; n <= target(s).index; n++) {
      const b = floorSurface(s, n);
      if (
        b.type === 'rope' ||
        b.type === 'lift' ||
        p.y > b.y ||
        p.y < b.y - 1.42 ||
        Math.abs(p.x - b.x) > b.w / 2 + 0.63 ||
        Math.abs(p.z - b.z) > b.d / 2 + 0.63
      )
        continue;
      if (p.vy < 0) emit(s, 'climb', p.id);
      p.y = Math.min(b.y, p.y + dt * 3.1);
      p.climbing = true;
      p.vy = 0;
      p.x = clamp(p.x, b.x - b.w / 2 + 0.28, b.x + b.w / 2 - 0.28);
      p.z = clamp(p.z, b.z - b.d / 2 + 0.28, b.z + b.d / 2 - 0.28);
      if (p.y < b.y) return;
      break;
    }
  }
  spring(s, p, i, dt, emit, p.grounded);
  p.crouch = !!i.crouch || p.pounce || p.windup > 0;
  const u = clamp(Number(i.mx) || 0, -1, 1),
    v = clamp(Number(i.mz) || 0, -1, 1),
    a = Math.sin(p.yaw),
    b = Math.cos(p.yaw);
  if (p.grounded && standing >= 0 && plan.platforms[standing].type === 'lift')
    p.x += liftX(s.time) - liftX(s.time - dt);
  if (i.jump && !p.crouch) {
    if (p.grounded || p.coyote > 0) {
      p.vy = 8.05;
      p.grounded = false;
      p.coyote = 0;
      p.rope = false;
      emit(s, 'jump', p.id);
    } else doJump(p, emit, s);
  }
  const speed =
    (dt * (p.grounded ? (p.crouch ? 2.54 : p.rope ? 3.9 : 5.45) : 5.82)) / Math.max(1, Math.hypot(u, v));
  let dx = (u * b + v * a) * speed,
    dz = (u * a - v * b) * speed;
  if (p.rope) {
    if (plan.platforms[standing].w < 1) dx = 0;
    else dz = 0;
  }
  [dx, dz] = flight(p, dx, dz, dt);
  p.moving = Math.abs(dx) + Math.abs(dz) > 0.0001;
  p.x += dx;
  p.z += dz;
  p.vy -= 18.8 * dt;
  const y = p.y + p.vy * dt;
  let top = -20,
    j = -1;
  for (let k = 0; k < plan.platforms.length; k++) {
    const o = floorSurface(s, k),
      rope = o.type === 'rope',
      pad = rope ? 0.56 : 0.085;
    if (
      o.y > top &&
      p.vy < 0 &&
      p.y >= o.y - 0.035 &&
      y <= o.y &&
      Math.abs(o.x - p.x) <= o.w / 2 + pad &&
      Math.abs(o.z - p.z) <= o.d / 2 + pad
    ) {
      top = o.y;
      j = k;
    }
  }
  p.grounded = j !== -1;
  p.standing = j;
  p.rope = p.grounded && plan.platforms[j].type === 'rope';
  if (p.grounded) {
    const o = plan.platforms[j];
    if (p.rope) {
      if (o.w < 1) p.x = o.x;
      else p.z = o.z;
    }
    if (p.vy < -3) emit(s, p.rope ? 'rope' : 'land', p.id);
    p.vy = 0;
    p.y = top;
    p.pounce = false;
    p.airJump = false;
    p.coyote = 0.11;
    if (j > target(s).index || (s.map && !p.roofDone && j > 4)) {
      reset(s, p, emit, 'Finish the job first');
      return;
    }
    if (j > p.checkpoint && safe[s.map].includes(j) && (s.map || j !== 11)) p.checkpoint = j;
    p.farthest = Math.max(p.farthest, j);
  } else {
    p.y = y;
    p.coyote = Math.max(0, (p.coyote || 0) - dt);
  }
  if (p.y < -1.5) reset(s, p, emit, 'Missed landing');
}
export const isTeam = (s) => Object.keys(s.players).length > 1;
export const link = (s) => {
  const a = tasks[s.map][0];
  return { ...a, x: a.x + (s.map ? 1.95 : 2) };
};
export const inLink = (s, p) =>
  s.stage === 1 && isTeam(s) && p.standing === target(s).index && gap(link(s), p) < 0.81;
export const sealPad = (s, p) => !!(s.map && s.stage === 2 && p.standing === 7 && gap(target(s), p) < 1.76);
export function patrol(s) {
  const a = tasks[s.map][s.map ? 2 : 1];
  const y = s.map ? 5 : 2,
    t = s.time % 8,
    swing = clamp((t - 2.8) / 0.85, 0, 1) - clamp((t - 6.75) / 0.8, 0, 1);
  const yaw = s.divert > 0 ? 0 : Math.PI * swing;
  return {
    x: a.x + (s.map ? 0.63 : 1.55) * Math.sin(s.time * 0.83),
    z: a.z - 0.5,
    y,
    yaw,
    mode: 'patrol',
    butler: !s.map,
    helmet: !!s.map,
  };
}
const near = (s, p) => p.standing === target(s).index && gap(p, target(s)) < 1.76;
export function behind(s, p) {
  const g = patrol(s);
  return (
    (p.z - g.z) * Math.cos(g.yaw) - (p.x - g.x) * Math.sin(g.yaw) > 0.42 &&
    gap(p, g) < 1.94 &&
    p.crouch &&
    p.grounded
  );
}
export function openNow(s, p) {
  if (pickpocket(s)) return behind(s, p);
  if (!near(s, p) || inLink(s, p)) return false;
  if (!s.map && s.stage === 1 && !applause(s)) return false;
  return s.stage !== 1 || !isTeam(s) || Object.values(s.players).some((q) => q !== p && q.linking);
}
export function goal(s, p) {
  if (s.map && s.stage >= 2 && !p.roofDone) return tasks[1][0];
  if (pickpocket(s)) {
    const g = patrol(s);
    return { ...g, x: g.x - Math.sin(g.yaw) * 1.25, z: g.z + Math.cos(g.yaw) * 1.25 };
  }
  return target(s);
}
function advance(s, p, emit) {
  // A clean getaway requires everyone, not just the first player to finish.
  for (const a of Object.values(s.players)) {
    a.hack = 0;
    a.linking = false;
    a.grace = 1.2;
  }
  if (s.stage === 4) {
    p.escaped = true;
    emit(s, 'unlock', p.id, 'Clear · waiting for your crew');
    return;
  }
  s.stage++;
  if (!s.map) {
    s.wing.dark = true;
    emit(s, 'say', p.id, s.stage === 2 ? 'lights' : 'pass');
  }
  if (s.map && s.stage === 2) {
    board(p);
    emit(s, 'say', p.id, 'board');
  }
  s.divert = 0;
  if (s.stage === 4) {
    s.alarmAt = s.time;
    s.deadline = s.time + (s.map ? 34 : 27) + (isTeam(s) ? 18 : 0) + (s.taken.length === 3 ? 6 : 0);
    s.stolen = true;
  }
  if (s.map && s.stage >= 3) emit(s, 'say', p.id, s.stage === 3 ? 'seal' : 'engine');
  emit(s, s.stolen ? 'steal' : 'unlock', p.id, target(s).line);
}
// Give a single audible warning before a search beam finds a moving silhouette.
function threat(s, p, dt, emit) {
  const g = s.guards[0],
    l = spotlight(s);
  if (
    !p.grace &&
    s.map &&
    bars.some((b) => Math.abs(p.z - b.z) < 0.34 && Math.abs(p.x - floorSurface(s, b.index).x) < 3.15) &&
    (!p.crouch || !p.grounded)
  ) {
    reset(s, p, emit, 'Low signal • hold Shift');
    return true;
  }
  const d = gap(g, p),
    lit = gap(l, p) < 1.75 && Math.abs(l.y - p.y) < 1.65;
  const visible =
    d < 5.55 &&
    Math.abs(g.y - p.y) < 1.25 &&
    (p.x - g.x) * Math.sin(g.yaw) - (p.z - g.z) * Math.cos(g.yaw) > d * 0.71;
  const noisy =
    d < 3.3 && Math.abs(g.y - p.y) < 1.6 && ((p.moving && !p.crouch && !skill(p, 0, 1)) || p.voice > 0.38);
  const seen = !p.grace && !s.divert && (visible || noisy || (d < 0.48 && Math.abs(g.y - p.y) < 0.8) || lit);
  const old = p.exposure;
  p.exposure = clamp(old + dt * (seen ? (lit ? 1.14 : 1.42) : -0.95), 0, 1);
  if (old < 0.24 && p.exposure >= 0.24) emit(s, 'alert', p.id, lit ? 'Spotlight · move!' : 'Eyes on you!');
  if (!s.map && p.y < 3.6 && p.standing >= 9) {
    if (p.exposure >= 0.26 && !s.hunt) {
      s.hunt = { ...g, mode: 'chase', quarry: p.id, remaining: 4 };
      emit(s, 'say', p.id, 'alert');
    }
    if (s.hunt?.quarry === p.id && d < 0.93 && !p.grace && !s.divert) {
      seize(s, p, emit, 'Caught by the usher');
      s.hunt = null;
      return true;
    }
    return false;
  }
  if (p.exposure >= 1) {
    reset(s, p, emit, 'Spotted');
    return true;
  }
  return false;
}
export function jobTick(s, inputs, dt, emit) {
  if (s.cart) {
    const before = s.cart.time,
      tumble = s.cart.tumble;
    getawayTick(s, inputs, dt, emit);
    if (before < 7 && s.cart.time >= 7) emit(s, 'say', s.host, 'police');
    if (!tumble && s.cart.tumble) emit(s, 'say', s.host, 'chute');
    return;
  }
  s.time += dt;
  s.divert = Math.max(0, s.divert - dt);
  if (s.stolen && s.time >= s.deadline) {
    s.phase = 'busted';
    s.endReason = 'Too late';
    emit(s, 'jam', s.host);
    return;
  }
  const team = Object.values(s.players);
  if (!s.map && s.stage < 4 && cue(s) >= 3.1 && cue(s) - dt < 3.1) emit(s, 'bravo', s.host);
  if (s.hunt) {
    const g = s.hunt,
      q = s.players[g.quarry];
    if (!q || q.back || q.caught || s.divert || q.y > 3.7 || (g.remaining -= dt) < 0) s.hunt = null;
    else {
      const d = gap(g, q),
        v = Math.min(1, (dt * 6.35) / Math.max(0.01, d));
      g.yaw = Math.atan2(q.x - g.x, g.z - q.z);
      g.x += (q.x - g.x) * v;
      g.z += (q.z - g.z) * v;
    }
  }
  s.guards = [s.hunt || patrol(s)];
  for (const p of team) {
    const i = inputs[p.id] || {};
    if (p.escaped || caughtTick(s, p, dt)) continue;
    p.grace = Math.max(0, p.grace - dt);
    p.cutCd = Math.max(0, p.cutCd - dt);
    p.voice = Number.isFinite(i.voice) ? i.voice : 0;
    if (Number.isFinite(i.yaw)) p.yaw = i.yaw;
    if (i.cut && !p.cutCd) {
      s.divert = 3.25;
      p.cutCd = 17;
      emit(s, 'cut', p.id, 'Vesper cut the circuit • 3 seconds');
    }
    if (p.back) {
      moveInside(s, p, i, dt, emit);
      continue;
    }
    if (!s.map && descend(s, p, i, emit)) continue;
    if (s.map && s.stage >= 2 && !p.roofDone && p.standing === 4 && gap(p, tasks[1][0]) < 1.75 && i.hold) {
      board(p);
      continue;
    }
    if (!scout(s, p, i, dt, emit)) move(s, p, i, dt, emit);
    else move(s, p, { crouch: p.crouch }, dt, emit);
    p.linking = !!(!p.scout && i.hold && inLink(s, p));
    if (threat(s, p, dt, emit)) continue;
    secrets[s.map].forEach(([j, x, z], k) => {
      if (j === p.standing && gap(p, { x, z }) < 1 && !s.taken.includes(k)) {
        s.taken.push(k);
        for (const q of team) q.milk++;
        if (s.taken.length === 3 && s.stolen) s.deadline += 6;
        emit(s, 'milk', p.id, s.taken.length === 3 ? 'Full story • 6 seconds bought' : clues[s.map][k]);
      }
    });
  }
  for (const p of team) {
    const i = inputs[p.id] || {};
    if (p.escaped || p.scout || p.back || p.caught || (!s.map && s.stage >= 3) || s.hunt?.quarry === p.id)
      continue;
    if (sealPad(s, p)) {
      if (Number.isInteger(i.punch) && i.punch >= 1 && i.punch <= 3) {
        if (i.punch === seals[s.code][s.proof]) {
          s.proof++;
          emit(s, 'wire', p.id);
          if (s.proof === 4) {
            advance(s, p, emit);
            break;
          }
        } else {
          s.proof = 0;
          s.misses++;
          emit(s, 'deny', p.id, 'Wrong seal • inspect the postmark with Q');
        }
      }
      continue;
    }
    if (!openNow(s, p) || !i.hold || p.moving || p.exposure > 0.18) {
      p.hack = 0;
      continue;
    }
    if (!p.hack) emit(s, 'hackStart', p.id);
    p.hack += (dt * (skill(p, 1, 1) ? 1.5 : 1)) / (pickpocket(s) ? 0.53 : s.stage === 4 ? 0.42 : 0.78);
    if (p.hack >= 1) {
      p.hack = 0;
      advance(s, p, emit);
      break;
    }
  }
  if (s.wing || s.rail) houseWatch(s, dt, emit);
  if (team.every((p) => p.escaped)) {
    s.phase = 'won';
    s.escapedIn = s.time - s.alarmAt;
    emit(s, 'win', s.host);
  }
}
export function grade(s) {
  const ghost = !s.detections,
    clean = !s.misses;
  const total =
    1200 +
    300 * s.taken.length +
    (ghost ? 500 : 0) +
    (clean ? 400 : 0) +
    Math.max(0, Math.floor(s.deadline - s.time) * 10);
  const full = s.taken.length === 3;
  return { total, full, rank: full && clean ? 'S' : total >= 2150 ? 'A' : total >= 1600 ? 'B' : 'C' };
}
