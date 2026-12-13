// Metres along the service passage, positive X to the driver's right.
export const LENGTH = 384;
export const FLIGHT = 0.18,
  SKID = 0.95;
export const TUMBLE = 2.9;
// [distance, open lane, optional second exit]. Art uses the same [x,width] pairs.
export const course = [
  [34, 1, true],
  [61, -1],
  [86, 0],
  [108, 1],
  [135, -1],
  [161, 0],
  [182, 1, true],
  [203, 0],
  [229, -1],
  [254, 1],
  [278, 0],
  [300, -1, true],
  [323, 1],
  [346, -1],
  [368, 0],
].map(([at, lane, fork], i) => ({
  at,
  lane,
  kind: i % 3,
  blocks: fork
    ? [[0, 2.5]]
    : lane
      ? [[-1.9 * lane, 6.2]]
      : [
          [-3.5, 3],
          [3.5, 3],
        ],
}));
const limit = 3.35;
const clamp = (x, a, b) => Math.min(b, Math.max(x, a));
const within = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;

export function startGetaway(s) {
  s.stolen = true;
  s.alarmAt = s.time;
  s.deadline = s.time + 41;
  s.cart = {
    time: 0,
    progress: 0,
    x: 0,
    vx: 0,
    gap: 4.65,
    packX: 0,
    slip: 0,
    cool: 0,
    cream: null,
    next: 0,
    dents: 0,
    bump: 0,
    tumble: 0,
  };
}

export function validCart(c) {
  return (
    !!c &&
    !Array.isArray(c) &&
    within(c.time, 0, 42) &&
    within(c.progress, 0, 1) &&
    within(c.x, -limit, limit) &&
    within(c.vx, -8, 8) &&
    within(c.packX, -limit, limit) &&
    within(c.gap, 0, 4.65) &&
    within(c.slip, 0, SKID) &&
    within(c.cool, 0, 2.4) &&
    Number.isInteger(c.next) &&
    within(c.next, 0, course.length) &&
    within(c.bump, 0, 0.75) &&
    Number.isInteger(c.dents) &&
    within(c.dents, 0, 4) &&
    within(c.tumble, 0, TUMBLE) &&
    (c.cream === null ||
      (!!c.cream &&
        !Array.isArray(c.cream) &&
        within(c.cream.at, -1, LENGTH) &&
        within(c.cream.x, -limit, limit) &&
        within(c.cream.age, 0, 1.3) &&
        typeof c.cream.hit === 'boolean'))
  );
}

function lose(s, emit, reason) {
  s.phase = 'busted';
  s.endReason = reason;
  emit(s, 'hit', s.host, reason);
}

function pursuit(s, inputs, dt, emit) {
  const c = s.cart,
    distance = c.progress * LENGTH;
  c.cool = Math.max(0, c.cool - dt);
  if (!c.cool) {
    const spy = Object.keys(s.players).find((id) => inputs[id]?.fire === true);
    if (spy) {
      c.cool = 2.4;
      c.cream = { x: c.x, at: distance - 0.75, age: 0, hit: false };
      emit(s, 'g2', spy);
    }
  }
  const blob = c.cream;
  if (blob) {
    blob.age += dt;
    // The puddle stays on its tile; only trip once the pack runs onto it.
    if (
      !blob.hit &&
      blob.age >= FLIGHT &&
      distance - blob.at >= c.gap - 0.45 &&
      Math.abs(c.packX - blob.x) < 2.35
    ) {
      blob.hit = true;
      c.slip = SKID;
      emit(s, 'slam', s.host);
    }
    if (blob.age > 1.3) c.cream = null;
  }
  c.packX += (c.x - c.packX) * Math.min(1, dt * (c.slip ? 2 : 5));
  c.gap = clamp(c.gap + dt * (c.slip ? 2.85 : -0.65 - 0.17 * c.progress), 0, 4.65);
  c.slip = Math.max(0, c.slip - dt);
  if (c.gap <= 1.35) lose(s, emit, 'Hounds caught up · drop cream with F');
}

export function getawayTick(s, inputs, dt, emit) {
  const c = s.cart;
  if (s.phase !== 'heist') return;
  s.time += dt;
  c.time += dt;
  if (s.time >= s.deadline) return lose(s, emit, 'Laundry closed');
  if (c.progress === 1) {
    c.tumble = Math.min(TUMBLE, c.tumble + dt);
    if (c.tumble >= TUMBLE) {
      for (const p of Object.values(s.players)) p.escaped = true;
      s.escapedIn = s.time - s.alarmAt;
      s.phase = 'won';
      emit(s, 'win', s.host);
    }
    return;
  }
  const steer = inputs[s.host]?.mx;
  const mx = c.next === course.length ? clamp(-c.x, -1, 1) : Number.isFinite(steer) ? clamp(steer, -1, 1) : 0;
  c.vx += (8 * mx - c.vx) * Math.min(1, dt * 10);
  c.x = clamp(c.x + c.vx * dt, -limit, limit);
  if (Math.abs(c.x) === limit) c.vx = 0;
  c.bump = Math.max(0, c.bump - dt);
  c.progress = Math.min(1, c.progress + ((11 + 3 * c.progress - 9 * c.bump) * dt) / LENGTH);
  const row = course[c.next];
  if (row && c.progress * LENGTH >= row.at - 1.25) {
    c.next++;
    if (row.blocks.some(([x, w]) => Math.abs(c.x - x) < w / 2 + 0.88)) {
      s.misses = (s.misses || 0) + 1;
      c.bump = 0.75;
      c.gap -= 0.82;
      if (++c.dents === 4) return lose(s, emit, 'Trolley wrecked · follow the green arrows');
      emit(s, 'hit', s.host, `Bent wheel · ${4 - c.dents} left`);
    }
  }
  if (c.progress === 1) return emit(s, 'slam', s.host);
  pursuit(s, inputs, dt, emit);
}

export function driveHint(s, p) {
  const c = s.cart;
  if (c.progress === 1) return 'Going down!';
  return (
    (p.id === s.host ? 'A / D steer · ' : '') +
    (c.cool
      ? `Cream in ${c.cool.toFixed(1)}s`
      : c.gap < 3.2
        ? 'F / click: drop cream now!'
        : 'F / click: whipped cream')
  );
}

// Harness only. Release early to let the casters roll into the opening.
export function winningInput(s) {
  const c = s.cart;
  const previous = course[c.next - 1];
  const passing = previous && c.progress * LENGTH < previous.at + 0.86;
  const target = passing ? previous : course[c.next];
  const dx = (target?.lane || 0) * 3.2 - c.x - 0.085 * c.vx;
  return { mx: Math.abs(dx) < 0.6 ? 0 : Math.sign(dx), fire: !c.cool && c.gap < 2.95 && c.progress < 1 };
}
