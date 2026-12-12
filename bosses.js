// Positions are feet. Rendering and the host use the same phase clock.
export const DON = { x: 0, z: -46.25, y: 0, label: 'Lift the Don’s key' };
export const LEDGERS = [-4, 4].map((x) => ({
  x,
  z: -44.24,
  y: 0,
  label: `${x < 0 ? 'West' : 'East'} ledger`,
}));
export const CHEF = { x: 0, z: -46.25, y: 3.8 };
export const VALVES = [-2.5, 2.5].map((x) => ({
  x,
  z: -47.6,
  y: 3.8,
  label: `${x < 0 ? 'West' : 'East'} valve`,
}));
export const PERIOD = 5,
  RADIUS = 1.45;
const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const near = (p, q) => dist(p, q) < RADIUS && Math.abs(p.y - q.y) < 0.18;
const done = (b, j) => !!(b.seals & (1 << j));
const percent = (p) => Math.floor((p.job || 0) * 100) + '%';
const live = (s) => s.stage === 4 && !s.stolen && s.boss && !s.boss.dead;
const door = { x: 0, z: -39.5, y: 0, label: 'Enter the vault' };

export const EARSHOT = 3.9;
export function startBoss(s) {
  const listener = { x: s.map ? -3.2 : -6, y: s.map ? 3.8 : 0, z: s.map ? -50.2 : -42.55, dir: 1 };
  s.boss = { active: false, dead: false, time: 0, seals: 0, vent: 0, listener };
}

// The Listener follows footfalls in any direction. Stop, sneak, or put stone between you.
function listen(s, p, dt, world) {
  const a = s.boss.listener;
  const loud =
    p.moving &&
    !p.crouch &&
    !p.zip &&
    !p.vy &&
    Math.abs(a.y - p.y) < 1.2 &&
    dist(a, p) < EARSHOT &&
    world.firstHit({ ...a, y: a.y + 1.35 }, { x: p.x, z: p.z, y: p.y + 0.4 }) === 1;
  p.heard = loud ? (p.heard || 0) + dt : 0;
  if (p.heard >= 0.9) world.capture(s, p, 'The Listener heard you · Crouch inside the brass ring');
}

export function watch(b) {
  const t = b.time % 6,
    side = b.time % 12 < 6 ? 1 : -1;
  return { side, turn: t >= 4, warning: t < 0.8, yaw: side * 0.99, half: 0.49, range: 7.3, t };
}

function observe(s, p, dt, world) {
  const w = watch(s.boss);
  const exposed =
    !w.turn &&
    !w.warning &&
    p.y < 2.4 &&
    !(p.crouch && !p.moving) &&
    !(p.box && !p.moving && !p.vy) &&
    dist(p, DON) <= w.range &&
    Math.abs(Math.atan2(p.x, p.z - DON.z) - w.yaw) < w.half &&
    world.firstHit({ ...DON, y: 1.92 }, { x: p.x, z: p.z, y: p.y + (p.crouch ? 0.65 : 1.25) }) === 1;
  p.gaze = exposed ? (p.gaze || 0) + dt : 0;
  if (p.gaze >= 1.1) world.capture(s, p, 'The Don spotted you · Crouch and freeze in red');
}

// Only a spy above the vent at the instant of release frees the pressure lock.
// A teammate can finish the job, but the window closes before the next purge.
export const openValve = (b, j) => !!(b.vent & (1 << j)) && b.time % PERIOD < 3;
function purge(b, s, p, world) {
  const j = VALVES.findIndex((v, k) => !done(b, k) && dist(p, v) < RADIUS);
  if (j < 0 || p.y < 3.6 || p.zip) return;
  if (p.y < 4.12) world.capture(s, p, 'Steam alarm · Jump on the ring as it flashes');
  else b.vent |= 1 << j;
}

export function bossStep(s, team, dt, world) {
  if (!live(s)) return;
  const b = s.boss;
  if (!b.active) {
    const first = team.find((p) => !p.jailed && p.z < -39);
    if (!first) return;
    b.active = true;
    world.emit(
      s,
      'alert',
      first.id,
      s.map ? 'Master Chef · Jump the valve purge' : 'The Don · Copy both ledgers'
    );
  }
  const cycle = Math.floor(b.time / PERIOD);
  b.time += dt;
  const pulse = s.map && Math.floor(b.time / PERIOD) !== cycle;
  if (pulse) b.vent = 0;
  const a = b.listener,
    edge = s.map ? 3.2 : 6;
  a.x += a.dir * dt * 1.8;
  if (Math.abs(a.x) >= edge) {
    a.x = edge * a.dir;
    a.dir *= -1;
  }
  for (const p of team) {
    if (p.jailed || p.z >= -39 || p.grace > 0) {
      p.heard = p.gaze = p.job = 0;
      continue;
    }
    if (pulse) purge(b, s, p, world);
    if (!s.map) observe(s, p, dt, world);
    if (!p.jailed) listen(s, p, dt, world);
  }
}

function finish(s, p, world) {
  s.boss.dead = true;
  world.emit(
    s,
    'unlock',
    p.id,
    s.map ? 'Pressure down · Take the prize' : 'The Don’s key lifted · Take the prize'
  );
}

function station(s, p) {
  if (!s.boss.active || p.jailed || p.zip || p.box || p.vy || (!s.map && p.z < -44.4)) return -1;
  return (s.map ? VALVES : LEDGERS).findIndex((q, j) => !done(s.boss, j) && near(p, q));
}
function watched(b, j) {
  const w = watch(b);
  return !w.turn && (j ? 1 : -1) === w.side;
}

export function bossUse(s, p, i, dt, world) {
  if (!live(s) || p.jailed) return false;
  const b = s.boss;
  const prize = Math.hypot(p.x, p.z + 48) < 2.4 && Math.abs(p.y - (s.map ? 3.8 : 0)) < 0.9;
  if (!s.map && b.seals === 3 && near(p, DON)) {
    if (p.crouch && !p.box && !p.zip && !p.vy && watch(b).turn && (i.hold === true || i.use === true))
      finish(s, p, world);
    return true;
  }
  const j = station(s, p);
  if (j < 0 || p.workSite !== j || i.hold !== true) p.job = 0;
  if (j < 0) return prize;
  p.workSite = j;
  if (s.map ? !openValve(b, j) : !p.crouch || watched(b, j)) p.job = 0;
  else if (i.hold === true && (p.job += dt) >= 1 - 1e-8) {
    p.job = 0;
    b.seals |= 1 << j;
    if (s.map && b.seals === 3) finish(s, p, world);
    else if (s.map) world.emit(s, 'hack', p.id, 'Valve closed · Jump the other vent');
    else
      world.emit(
        s,
        'hack',
        p.id,
        b.seals === 3 ? 'Accounts copied · Lift his key as he turns' : 'One ledger copied'
      );
  }
  return true;
}

export function bossTarget(s, p) {
  if (!live(s)) return null;
  const b = s.boss;
  if (!b.active || !p || p.z >= -39) return door;
  if (b.seals === 3) return DON;
  const j = done(b, 0) ? 1 : done(b, 1) ? 0 : p.x > 0 ? 1 : 0;
  return (s.map ? VALVES : LEDGERS)[j];
}

export function bossHint(s, p) {
  if (!live(s)) return '';
  const b = s.boss;
  if (!b.active || !p || p.z >= -39)
    return s.map ? 'Master Chef · Enter the vault' : 'The Don · Enter the vault';
  if (p.gaze) return 'In sight · Crouch and freeze!';
  if (p.heard) return 'Listener · Crouch or stop moving!';
  if (p.box) return 'Remove the box to work';
  const j = station(s, p);
  if (s.map) {
    const left = PERIOD - (b.time % PERIOD);
    if (j >= 0 && openValve(b, j)) return 'Master Chef · Hold to close the valve';
    const cue = left <= 0.53 ? 'JUMP NOW · Space' : `Stand · Jump in ${left.toFixed(1)}s`;
    return `Master Chef ${b.seals ? 1 : 0}/2 · ${j >= 0 ? cue : 'Jump on ring · ' + left.toFixed(1) + 's'}`;
  }
  const w = watch(b);
  if (j >= 0 && watched(b, j)) return `Crouch and wait for shadow · ${(4 - w.t).toFixed(1)}s`;
  if (b.seals === 3)
    return w.turn ? 'The Don · Lift his key NOW' : `Crouch by the Don · Key in ${(4 - w.t).toFixed(1)}s`;
  return `The Don ${b.seals ? 1 : 0}/2 · ${w.turn ? 'Turning' : w.side > 0 ? 'Eyes east' : 'Eyes west'} · Copy in shadow`;
}

export function bossPrompt(s, p) {
  if (!live(s) || !p || p.jailed) return '';
  const b = s.boss;
  if (b.seals === 3 && near(p, DON)) return watch(b).turn ? 'Crouch · Lift key' : '';
  const j = station(s, p);
  if (j < 0) return '';
  if (s.map) return openValve(b, j) ? `Hold to turn ${percent(p)}` : '';
  if (watched(b, j)) return '';
  return `Hold to copy while crouched · ${percent(p)}`;
}
