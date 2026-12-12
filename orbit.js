import * as T from 'three';
const V = T.Vector3;
// Orbit on the spy's vertical center plane. The pivot rises with boom length so
// a clear view leaves the reticle above the ears, not in the back of the head.
export function cameraRig(camera, layout) {
  const eye = new V(),
    offset = new V(),
    ahead = new V(),
    ray = new T.Ray(),
    hit = new V();
  const bounds = layout.solids.flatMap(({ x, z, w, h, d, type, base = 0 }) => {
    const box = (cx, y, ww, hh) =>
      new T.Box3(new V(cx - ww / 2, y, z - d / 2), new V(cx + ww / 2, hh, z + d / 2));
    switch (type) {
      case 'stair':
        return Array.from(
          { length: 10 },
          (_, i) =>
            new T.Box3(
              new V(x - w / 2, 0, z - d / 2 + (i * d) / 10),
              new V(x + w / 2, (h * (10 - i)) / 10, z - d / 2 + ((i + 1) * d) / 10)
            )
        );
      case 'cage':
        return [];
      case 'walk':
        return [
          box(x, h - 0.22, w, h),
          box(x - w / 2 + 0.1, h + 2.4, 0.31, h + 2.7),
          box(x + w / 2 - 0.1, h + 2.4, 0.31, h + 2.7),
        ];
      case 'vent':
        return [
          box(x, h - 0.15, w, h),
          box(x, base - 0.12, w, base),
          box(x - w / 2, base, 0.2, h),
          box(x + w / 2, base, 0.2, h),
        ];
      default:
        return [box(x, base, w, h)];
    }
  });
  function wall(x, z, w, d, y = 0, h = 10) {
    bounds.push(new T.Box3(new V(x - w / 2, y, z - d / 2), new V(x + w / 2, h, z + d / 2)));
  }
  const { halfWidth = 24, north = -54 } = layout;
  wall(0, north - 0.3, halfWidth * 2 + 2, 1);
  wall(18, 13.63, 6.65, 0.42, 0, 4.5);
  wall(0, 25.6, 9, 1);
  wall(0, 14.21, 5.6, 0.48, 4.12, 10);
  wall(0, 19.6, 8, 11.2, 4.23, 5);
  for (let s of [-1, 1]) {
    wall((halfWidth + 0.24) * s, (14 + north) / 2, 1, 16 - north);
    wall(((halfWidth + 2.8) / 2) * s, 14, halfWidth - 2.8, 0.44);
    wall(4.32 * s, 19.6, 1, 11.2);
  }
  for (const d of layout.doors || []) wall(d.x, d.z, d.w + 0.4, d.d + 1, 5.4, d.h);
  const locked = new T.Box3(new V(-3, 0, 13.84), new V(3, 5, 14.23));
  const doors = (layout.doors || []).map((d) => ({
    id: d.id,
    box: new T.Box3(
      new V(d.x - d.w / 2, 0, d.z - d.d / 2 - 0.24),
      new V(d.x + d.w / 2, d.h, d.z + d.d / 2 + 0.24)
    ),
  }));
  const leaves = [-1, 1].map(
    (s) => new T.Box3(new V(2.8 * s - 0.21, 0, 11.12), new V(2.8 * s + 0.21, 4.4, 14.12))
  );
  let gates = [],
    extension = 1,
    lastPhase = '',
    clearance = 0;
  const sphere = new T.Sphere(new V(), 0.66);
  return {
    update(p, yaw, pitch, phase, open = {}, dt = 0) {
      gates = doors.filter((d) => !open[d.id]);
      // Frame the prisoner from inside the cell. An exterior boom puts the
      // lock and sign directly over the player's face during the timing game.
      if (p.jailed) {
        camera.position.set(p.x, 1.58, 7.23);
        camera.lookAt(p.x, 1.51, p.z);
        camera.updateMatrixWorld();
        camera.getWorldDirection(ahead);
        lastPhase = 'cell';
        return true;
      }
      const vent = layout.solids.find(
        (v) =>
          v.type === 'vent' &&
          Math.abs(v.x - p.x) < v.w / 2 &&
          Math.abs(v.z - p.z) < v.d / 2 + 0.24 &&
          p.y >= (v.base || 0) - 0.12 &&
          p.y < v.h - 0.16
      );
      const h = vent ? Math.min(0.88, vent.h - 0.45) : p.crouch ? 0.82 : 1.17;
      if (vent) pitch = T.MathUtils.clamp(pitch, -1.47, 0.32);
      eye.set(p.x, p.y + h, p.z);
      camera.rotation.set(pitch, -yaw, 0, 'YXZ');
      camera.getWorldDirection(ahead);
      if (vent) {
        extension = 0;
        clearance = 0;
        camera.position.copy(eye);
        camera.updateMatrixWorld();
        return false;
      }
      const truck = phase === 'truck' || p.z > 14;
      // Avoid zooming into the character when a box is just behind them. Only
      // low cover qualifies; tall walls and platforms still shorten the boom.
      let rise = 0;
      if (!truck && pitch <= 0.05) {
        ray.set(eye, offset.set(-Math.sin(yaw), 0, Math.cos(yaw)));
        for (const b of bounds) {
          if (b.max.y > p.y + 2 || b.max.y < eye.y || !ray.intersectBox(b, hit)) continue;
          const gap = hit.distanceTo(eye);
          if (gap < 0.15 || gap > 4.5) continue;
          const angle = Math.atan2(b.max.y + 0.14 - eye.y, gap);
          rise = Math.max(rise, Math.min(0.62, angle - 0.1 + pitch));
        }
      }
      clearance =
        dt && lastPhase === phase && rise < clearance ? T.MathUtils.damp(clearance, rise, 12, dt) : rise;
      if (clearance > 0) {
        camera.rotation.x = Math.max(-1.22, pitch - clearance);
        camera.getWorldDirection(ahead);
      }
      offset.copy(ahead).multiplyScalar(truck ? -4.55 : -6.25);
      offset.y += truck ? 0.53 : p.crouch ? 0.93 : 1.14;
      const full = offset.length();
      let length = full;
      ray.set(eye, offset.normalize());
      function clip(b) {
        if (ray.intersectBox(b, hit) && !b.containsPoint(eye))
          length = Math.min(length, hit.distanceTo(eye) - 0.15);
      }
      for (const b of bounds) clip(b);
      for (const d of gates) clip(d.box);
      if (phase === 'truck') clip(locked);
      else for (const b of leaves) clip(b);
      if (offset.y < 0) length = Math.min(length, (eye.y - 0.26) / -offset.y);
      if (offset.y > 0) length = Math.min(length, (9.1 - eye.y) / offset.y);
      // Collapse immediately for cover, ease back out without horizontal drift.
      const clear = T.MathUtils.clamp(length / full, 0, 1);
      extension =
        dt && phase === lastPhase && clear > extension ? T.MathUtils.damp(extension, clear, 10, dt) : clear;
      lastPhase = phase;
      length = full * extension;
      camera.position.copy(eye).addScaledVector(offset, length);
      camera.updateMatrixWorld();
      return length > 1.55;
    },
    aim(guards = []) {
      ray.set(camera.position, ahead);
      let d = ahead.y < -0.01 ? Math.min(17, -camera.position.y / ahead.y) : 17;
      for (const b of bounds) if (ray.intersectBox(b, hit)) d = Math.min(d, hit.distanceTo(camera.position));
      for (const gate of gates)
        if (ray.intersectBox(gate.box, hit)) d = Math.min(d, hit.distanceTo(camera.position));
      for (const g of guards) {
        for (const y of [0.72, 1.43, 1.94]) {
          sphere.center.set(g.x, y, g.z);
          if (ray.intersectSphere(sphere, hit) && hit.distanceTo(camera.position) < d) {
            return { tx: g.x, ty: y, tz: g.z };
          }
        }
      }
      ray.at(d, hit);
      return { tx: hit.x, ty: Math.max(0.03, hit.y), tz: hit.z };
    },
  };
}
