// Only the host authors snapshots. Validate the bounded, display-facing schema
// before handing a frame to the renderer or permitting any roster media calls.
const between = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const coords = (v) => record(v) && [v.x, v.z].every(Number.isFinite);
const hazard = (v) => coords(v) && [v.y, v.w, v.d, v.phase].every(Number.isFinite) && v.w > 0 && v.d > 0;
const list = (v, max, test) => Array.isArray(v) && v.length <= max && v.every(test);
export function validSnapshot(s, id, leader) {
  if (
    !record(s) ||
    s.host !== leader ||
    !record(s.players) ||
    !Object.hasOwn(s.players, id) ||
    !Object.hasOwn(s.players, leader) ||
    !between(s.map, 0, 1) ||
    !between(s.stage, 0, 4) ||
    !['truck', 'heist', 'won', 'busted'].includes(s.phase) ||
    !between(s.route, s.phase === 'truck' ? -1 : 0, 2) ||
    !record(s.open) ||
    !record(s.done)
  )
    return false;
  if (
    s.noir &&
    (!Number.isFinite(s.districtTime) ||
      !list(s.streetTaken, 32, (j) => between(j, 0, 31)) ||
      !list(s.cuts, 3, (o) => coords(o) && [o.life, o.w, o.d].every(Number.isFinite)))
  )
    return false;
  if (s.noir && (s.phase !== 'truck' || s.boss !== undefined)) {
    const b = s.boss;
    if (
      !record(b) ||
      typeof b.dead !== 'boolean' ||
      typeof b.active !== 'boolean' ||
      !coords(b.listener) ||
      ![b.listener.y, b.listener.dir, b.time].every(Number.isFinite) ||
      !between(b.seals, 0, 3) ||
      !between(b.vent, 0, 3)
    )
      return false;
  }
  const ids = Object.keys(s.players);
  if (
    ids.length > 3 ||
    !ids.every((k) => {
      const p = s.players[k];
      return (
        (k === leader || /^cs-[A-Z]{16}$/.test(k)) &&
        !Object.hasOwn(Object.prototype, k) &&
        k !== 'prototype' &&
        coords(p) &&
        p.id === k &&
        (!s.noir ||
          (typeof p.outside === 'boolean' &&
            between(p.skills, 0, 3) &&
            between(p.milk, 0, 1000000) &&
            [p.spot, p.scout, p.droneCd, p.hack].every(Number.isFinite) &&
            (!p.scout || [p.eyeX, p.eyeZ].every(Number.isFinite)))) &&
        between(p.kind, 0, 2) &&
        between(p.vote, -1, 2) &&
        [p.y, p.yaw, p.exposure, p.jailTime, p.rescue].every(Number.isFinite) &&
        list(p.load, 3, (n) => between(n, 0, 7)) &&
        new Set(p.load).size === 3 &&
        list(p.cool, 8, Number.isFinite) &&
        p.cool.length === 8
      );
    })
  )
    return false;
  return (
    [s.time, s.deadline, s.escapedIn, s.detections].every(Number.isFinite) &&
    ['guards', 'cameras', 'rats', 'drones'].every((k) => list(s[k], 32, coords)) &&
    list(s.lasers, 32, (a) => hazard(a) && [a.home, a.travel, a.off].every(Number.isFinite)) &&
    list(s.presses, 32, (b) => hazard(b) && typeof b.warning === 'boolean') &&
    list(s.tracks, 120, coords) &&
    list(
      s.effects,
      48,
      (e) => coords(e) && between(e.kind, 0, 7) && Number.isFinite(e.life) && Number.isFinite(e.age)
    ) &&
    list(
      s.events,
      16,
      (e) => record(e) && typeof e.type === 'string' && typeof e.text === 'string' && e.text.length < 240
    ) &&
    list(s.taken, 32, (n) => between(n, 0, 31)) &&
    list(s.order, 4, (n) => between(n, 0, 3)) &&
    between(s.wired, 0, 4)
  );
}
