// All-fours takeoff locks direction for the push. A small amount of midair steering remains.
export function spring(s, p, i, dt, emit, ground) {
  if (!ground && !p.windup) return;
  if (ground && p.pounce) p.pounce = false;
  if (i.jump && i.crouch && ground && !p.rope && !p.windup && !p.box && !p.inVent) {
    p.windup = 0.12;
    p.pounce = false;
    const a = Math.sin(p.yaw),
      b = Math.cos(p.yaw),
      x = Math.max(-1, Math.min(1, i.mx || 0)),
      z = Math.max(-1, Math.min(1, i.mz || 0)) || (!x ? 1 : 0),
      d = Math.hypot(x, z);
    p.leapX = (b * x + a * z) / d;
    p.leapZ = (a * x - b * z) / d;
  }
  if (p.windup) {
    p.windup = Math.max(0, p.windup - dt);
    if (!p.windup) {
      p.pounce = true;
      p.vy = 7.55;
      p.grounded = false;
      p.coyote = 0;
      p.airJump = true;
      emit(s, 'jump', p.id);
    }
  }
}
export function flight(p, dx, dz, dt) {
  if (p.windup) return [0, 0];
  if (!p.pounce) return [dx, dz];
  return [dt * 8.92 * p.leapX + 0.12 * dx, dt * 8.92 * p.leapZ + 0.12 * dz];
}
