const ratPaths = (s, layout) =>
  s.route === 0 ? layout.ratPaths.concat(layout.extraRats ?? []) : layout.ratPaths;
function spawn(path, route) {
  const [[x, z], [tx, tz] = path[0]] = path;
  return { x, z, yaw: Math.atan2(tx - x, z - tz), route, next: 1 % path.length, mode: 'patrol' };
}
export function spawnSecurity(s, layout) {
  s.guards = layout.patrols.map((path, j) => ({
    ...spawn(path, j),
    helmet: s.route === 1,
    butler: s.map === 0 && j === 0,
    stun: 0,
  }));
  s.cameras = layout.cameras.map((c) => ({ ...c, off: 0 }));
  s.rats = ratPaths(s, layout).map(spawn);
  s.drones = s.route === 2 ? layout.dronePaths.map((path, j) => ({ ...spawn(path, j), y: 7.6, off: 0 })) : [];
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const face = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
const ground = (x, z) => ({ x, y: 0.6, z });
// A* on visible obstacle corners only when the direct patrol/chase leg is blocked.
// Keep the next turn in the snapshot; check it against the current shutters each tick.
function turn(from, to, pad, { layout, firstHit, barriers = [] }) {
  const { halfWidth = 24, north = -54 } = layout;
  const points = [from, to];
  for (const o of [...layout.solids, ...layout.doors, ...barriers]) {
    if (o.type === 'walk' || o.base > 0.6 || o.type === 'stair') continue;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const n = ground(o.x + sx * (o.w / 2 + pad + 0.055), o.z + sz * (o.d / 2 + pad + 0.055));
        if (
          Math.abs(n.x) < halfWidth - pad &&
          n.z > north + pad &&
          n.z < 14 - pad &&
          firstHit(n, n, pad) === 1
        )
          points.push(n);
      }
  }
  const cost = points.map(() => Infinity),
    estimate = cost.slice(),
    via = [],
    done = new Set();
  cost[0] = estimate[0] = 0;
  while (true) {
    let best = Infinity,
      i = -1;
    for (let j = 0; j < points.length; j++)
      if (estimate[j] < best) {
        best = estimate[j];
        i = j;
      }
    if (i < 0) return null;
    if (i === 1) {
      while (via[i] !== 0) i = via[i];
      return points[i];
    }
    done.add(i);
    estimate[i] = Infinity;
    for (let j = 1; j < points.length; j++) {
      if (done.has(j)) continue;
      const n = points[j],
        d = cost[i] + dist(points[i], n);
      if (d >= cost[j] || firstHit(points[i], n, pad) < 1) continue;
      cost[j] = d;
      via[j] = i;
      estimate[j] = d + dist(n, to);
    }
  }
}
function waypoint(actor, goal, dt, world) {
  const { halfWidth = 24, north = -54 } = world.layout;
  const pad = actor.helmet === undefined ? 0.16 : 0.38;
  const from = ground(actor.x, actor.z),
    to = ground(
      Math.min(halfWidth - pad, Math.max(-halfWidth + pad, goal.x)),
      Math.min(14 - pad, Math.max(north + pad, goal.z))
    );
  const t = world.firstHit(from, to, pad);
  if (t === 1) {
    delete actor.detour;
    return to;
  }
  const cache = actor.detour;
  if (cache && dist(cache, goal) < 1 && (cache.left -= dt) > 0) {
    if (!cache.turn) return actor;
    if (dist(actor, cache.turn) > 0.001 && world.firstHit(from, cache.turn, pad) === 1) return cache.turn;
  }
  // A lure painted on a wall or a cat atop a crate has no walkable center.
  if (world.firstHit(to, to, pad) < 1) {
    const f = Math.max(0, t - 0.03 / Math.max(0.01, dist(from, to)));
    return ground(from.x + (to.x - from.x) * f, from.z + (to.z - from.z) * f);
  }
  const next = turn(from, to, pad, world);
  actor.detour = { x: goal.x, z: goal.z, turn: next, left: next ? 4 : 1 };
  return next ?? actor;
}
function advance(actor, goal, speed, dt, world) {
  if (world) goal = waypoint(actor, goal, dt, world);
  const d = dist(actor, goal);
  if (d < 0.001) return;
  actor.yaw = face(actor, goal);
  const t = Math.min(1, (speed * dt) / d);
  actor.x += (goal.x - actor.x) * t;
  actor.z += (goal.z - actor.z) * t;
}
function patrol(actor, path, speed, dt, world) {
  actor.mode = 'patrol';
  const [x, z] = path[actor.next];
  const goal = { x, z };
  advance(actor, goal, speed, dt, world);
  if (dist(actor, goal) < 0.05) actor.next = (actor.next + 1) % path.length;
}
const active = (p) => !p.jailed && !(p.grace > 0) && p.z < 14;
const visible = (p) => active(p) && !p.inVent && (!p.box || p.moving || p.vy);
const body = (p) => ({ x: p.x, y: p.y + (p.crouch ? 0.65 : 1.2), z: p.z });
function sees(world, a, p, range, angle, y) {
  if (!visible(p)) return false;
  const d = dist(a, p);
  return (
    d <= range * (p.crouch && p.shadow ? 0.205 : p.crouch ? 0.57 : 1) &&
    (d < 0.04 || Math.cos(face(a, p) - a.yaw) >= Math.cos(angle)) &&
    world.firstHit({ x: a.x, y, z: a.z }, body(p)) === 1
  );
}
function remember(g, target, mode, left) {
  g.mode = mode;
  g.memory = { x: target.x, z: target.z, left };
}
function footfalls(s, team, dt, world) {
  s.tracks = s.tracks.filter((t) => (t.life -= dt) > 0);
  if (s.route !== 0 || s.time >= 180) return;
  for (const p of team) {
    p.stepIn = Math.max(0, (p.stepIn ?? 0) - dt);
    if (!active(p) || !p.moving || p.vy || p.zip || p.stepIn > 0) continue;
    if (!p.wetNotified) {
      world.emit(s, 'wet', p.id, 'Wet paws! Your steps carry twice as far.');
      p.wetNotified = true;
    }
    p.stepIn = p.crouch ? 0.36 : 0.2;
    s.tracks.push({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, life: 6 });
  }
}
function noise(s, p) {
  if (!active(p)) return 0;
  const voice = p.voice > 0.12 ? 2 + p.voice * 10 : 0;
  if (p.hack > 0) return Math.max(voice, 6);
  if (!p.moving || p.vy || p.zip) return voice;
  if (p.kind === 0 && p.skills & 2) return Math.max(voice, p.crouch ? 0 : 1.35);
  if (s.route === 2 && p.y >= 3.7 && (!p.crouch || p.fastCrawl)) return Math.max(10, voice);
  return Math.max(voice, (p.crouch ? 0.65 : 3) * (s.route === 0 && s.time < 180 ? 2 : 1));
}
// The latch lasts for one crossing, not one timer: freezing must let you finish crossing.
function grates(s, team, dt, world) {
  for (const p of team) {
    p.creak = Math.max(0, (p.creak ?? 0) - dt);
    if (!active(p) || !p.grate) {
      p.onGrate = false;
      continue;
    }
    if (p.onGrate) continue;
    p.onGrate = true;
    p.creak = 3.6;
    const vent = world.layout.solids.find(
      (o) => o.type === 'vent' && o.base > 0 && Math.abs(o.x - p.x) <= o.w / 2 && Math.abs(o.z - p.z) <= 1.2
    );
    const beam = { x: vent?.x ?? p.x, y: vent?.base ?? p.y, z: vent?.z ?? p.z, left: 3.6 };
    world.emit(s, 'creak', p.id, 'Creak! Freeze until the light passes!');
    for (const g of s.guards) {
      if (
        g.stun ||
        g.inspect ||
        dist(g, beam) > 10 ||
        world.firstHit({ x: g.x, y: 1.28, z: g.z }, beam, 0, vent) < 1
      )
        continue;
      g.mode = 'inspect';
      g.memory = null;
      g.inspect = { ...beam };
      g.yaw = face(g, beam);
    }
  }
}
function alert(s, world, p, text) {
  if (p.alertUntil > s.time) return;
  p.alertUntil = s.time + 1.5;
  world.emit(s, 'alert', p.id, text);
}
function guard(s, g, team, seen, dt, world) {
  if (g.stun > 0) return;
  if (
    s.noir &&
    s.cuts.some((o) => Math.abs(o.x - g.x) < o.w / 2 + 0.39 && Math.abs(o.z - g.z) < o.d / 2 + 0.39)
  ) {
    g.mode = 'blocked';
    return;
  }
  if (g.inspect) {
    const beam = g.inspect;
    if (beam.left <= 3 + 1e-8)
      for (const p of team) {
        if (active(p) && p.grate && p.moving && dist(p, beam) < 2.5)
          world.capture(s, p, 'Caught moving in the spotlight!');
      }
    if ((beam.left -= dt) <= 1e-8) {
      g.inspect = null;
      g.mode = 'patrol';
    }
    return;
  }
  const { layout } = world;
  if (g.memory && (g.memory.left -= dt) <= 0) {
    g.memory = null;
    g.mode = 'patrol';
  }
  let target, sound;
  for (const p of team) {
    if (dist(g, p) < noise(s, p) && (!sound || dist(g, p) < dist(g, sound))) sound = p;
    const wobble = p.box && visible(p) && dist(g, p) <= 7 && world.firstHit({ ...g, y: 1.28 }, body(p)) === 1;
    if (
      !wobble &&
      !sees(world, g, p, layout.guardRange ?? 7.2, layout.guardHalfAngle ?? 0.43, layout.guardEye ?? 1.28)
    )
      continue;
    seen.add(p);
    if (!target || dist(g, p) < dist(g, target)) target = p;
  }
  if (g.mode === 'rage' && g.memory) {
    if (target) {
      g.memory.x = target.x;
      g.memory.z = target.z;
    }
    advance(g, g.memory, 5.8, dt, world);
    return;
  }
  if (target) {
    if (g.mode !== 'chase') {
      if (target.box) world.emit(s, 'box', target.id, 'Wait... did that box just move?!');
      else alert(s, world, target, 'Spotted! Break line of sight!');
    }
    remember(g, target, 'chase', 2.8);
  } else if (sound && g.mode !== 'chase') {
    if (g.mode !== 'investigate' && sound.voice > 0.12) alert(s, world, sound, 'A dog heard your voice!');
    remember(g, sound, 'investigate', 3.2);
  }
  if (g.memory) advance(g, g.memory, g.mode === 'chase' ? 3.8 : 2.7, dt, world);
  else {
    const lure =
      ['patrol', 'lure'].includes(g.mode) &&
      s.effects.findLast(
        (e) =>
          (e.kind === 0 || e.kind === 6) &&
          dist(g, e) <= 10 &&
          (!g.helmet || e.id === g.lure || Math.cos(face(g, e) - g.yaw) <= 0)
      );
    if (lure) {
      g.lure = lure.id;
      g.mode = 'lure';
      advance(g, lure, 2.85, dt, world);
    } else {
      g.lure = null;
      patrol(g, layout.patrols[g.route], 1.7, dt, world);
    }
  }
}
function rat(s, r, path, team, dt, world) {
  const mouse = s.effects.findLast((e) => e.kind === 6 && dist(e, r) <= 10);
  if (mouse) {
    r.mode = 'lure';
    r.report = null;
    advance(r, mouse, 4.2, dt, world);
    return;
  }
  r.quiet = Math.max(0, (r.quiet ?? 0) - dt);
  if (!r.report && !r.quiet) {
    const cat = team.find(
      (p) =>
        active(p) &&
        ((p.voice > 0.16 && dist(r, p) < 2 + p.voice * 6) ||
          (visible(p) &&
            !p.crouch &&
            p.y < 1.6 &&
            dist(r, p) < 3.2 &&
            world.firstHit({ x: r.x, y: 0.25, z: r.z }, body(p)) === 1))
    );
    if (cat) {
      r.report = { x: cat.x, z: cat.z, left: 7 };
      r.mode = 'snitch';
      world.emit(s, 'rat', cat.id, 'Squeak! A rat is telling the dogs!');
    }
  }
  if (r.report) {
    const skipped = (r.report.skipped ??= []);
    let dog;
    for (const g of s.guards)
      if (!g.stun && !g.inspect && !skipped.includes(g.route) && (!dog || dist(r, g) < dist(r, dog))) dog = g;
    if (dog && (r.report.left -= dt) > 0) {
      advance(r, dog, 5.6, dt, world);
      if (r.detour && !r.detour.turn) {
        skipped.push(dog.route);
        delete r.detour;
        return;
      }
      if (dist(r, dog) > 1 || world.firstHit(ground(r.x, r.z), ground(dog.x, dog.z)) < 1) return;
      if (!['chase', 'rage'].includes(dog.mode))
        remember(dog, r.report, 'investigate', Math.min(10, 2 + dist(dog, r.report) / 2.7));
    }
    r.report = null;
    r.quiet = 5;
  }
  patrol(r, path, 1.35, dt, world);
}
export function security(s, team, dt, world) {
  // Both slow and fast vent travel use the crouched pose.
  if (s.route === 2)
    for (const p of team) {
      p.fastCrawl = !!(p.inVent && p.lastDuct && dist(p, p.lastDuct) > 2.7 * dt);
      p.lastDuct = p.inVent ? { x: p.x, z: p.z } : null;
    }
  footfalls(s, team, dt, world);
  grates(s, team, dt, world);
  const seen = new Set();
  const { layout } = world;
  for (const [j, c] of s.cameras.entries()) {
    if (c.off > 0) continue;
    c.homeYaw ??= c.yaw;
    c.yaw = c.homeYaw + 0.62 * Math.sin(0.65 * s.time + j * Math.PI);
    const eye = layout.cameraEye ?? 3.3;
    for (const p of team)
      if (p.y < eye && sees(world, c, p, layout.cameraRange ?? 5.5, layout.cameraHalfAngle ?? 0.29, eye))
        seen.add(p);
  }
  const scanned = new Set();
  for (const d of s.drones) {
    if (d.off > 0) continue;
    patrol(d, layout.dronePaths[d.route], 2.2, dt);
    for (const p of team)
      if (visible(p) && p.y < d.y && dist(d, p) <= 2.6 && world.firstHit(d, body(p)) === 1) scanned.add(p);
  }
  for (const p of team) {
    if (scanned.has(p) && !p.scanned) world.emit(s, 'drone', p.id, 'Drone overhead!');
    p.scanned = scanned.has(p);
    if (p.scanned) seen.add(p);
  }
  const paths = ratPaths(s, layout);
  for (const r of s.rats) rat(s, r, paths[r.route], team, dt, world);
  for (const g of s.guards) guard(s, g, team, seen, dt, world);
  for (const p of team) {
    if (p.jailed) continue;
    p.exposure = Math.min(
      1,
      Math.max(0, p.exposure + dt * (seen.has(p) ? (s.noir ? 1.15 : 0.9) : s.noir ? -0.53 : -0.75))
    );
    if (p.exposure >= 1) world.capture(s, p, 'Spotted! Sent to the pound.');
  }
}
