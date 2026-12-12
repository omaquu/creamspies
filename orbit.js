import * as T from 'three';
const V = T.Vector3;
// Sweep an over-shoulder boom through the same solids used by the host. A very
// short boom switches to first person instead of rendering the inside of a cat.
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
  wall(0, -54.3, 50, 1);
  wall(18, 13.63, 6.65, 0.42, 0, 4.5);
  wall(0, 25.6, 9, 1);
  wall(0, 19.6, 8, 11.2, 4.23, 5);
  for (let s of [-1, 1]) {
    wall(24.24 * s, -20, 1, 70);
    wall(13.4 * s, 14, 21.2, 0.44);
    wall(4.32 * s, 19.6, 1, 11.2);
  }
  const locked = new T.Box3(new V(-3, 0, 13.84), new V(3, 5, 14.23));
  const doors = (layout.doors || []).map((d) => ({
    id: d.id,
    box: new T.Box3(
      new V(d.x - d.w / 2, 0, d.z - d.d / 2 - 0.24),
      new V(d.x + d.w / 2, d.h, d.z + d.d / 2 + 0.24)
    ),
  }));
  let gates = [];
  const sphere = new T.Sphere(new V(), 0.66);
  return {
    update(p, yaw, pitch, phase, open = {}) {
      gates = doors.filter((d) => !open[d.id]);
      const vent = layout.solids.find(
        (v) =>
          v.type === 'vent' &&
          Math.abs(v.x - p.x) < v.w / 2 &&
          Math.abs(v.z - p.z) < v.d / 2 + 0.24 &&
          p.y >= (v.base || 0) - 0.12 &&
          p.y < v.h - 0.16
      );
      const h = vent ? Math.min(0.88, vent.h - 0.45) : p.crouch ? 0.99 : 1.42;
      if (vent) pitch = T.MathUtils.clamp(pitch, -1.47, 0.32);
      eye.set(p.x, p.y + h, p.z);
      camera.rotation.set(pitch, -yaw, 0, 'YXZ');
      camera.getWorldDirection(ahead);
      if (vent) {
        camera.position.copy(eye);
        camera.updateMatrixWorld();
        return false;
      }
      offset
        .set(Math.cos(yaw), 0, Math.sin(yaw))
        .multiplyScalar(vent ? 0.29 : p.z > 15 ? 1.04 : 0.85)
        .addScaledVector(ahead, vent ? -2.36 : -3.86);
      // Keep the shoulder on the inside of the swinging door leaves, not inside a hinge.
      if (
        phase !== 'truck' &&
        Math.abs(p.x) < 2.55 &&
        Math.abs(p.z - 13) < 6 &&
        p.z + offset.z > 10.9 &&
        p.z + offset.z < 15.2
      ) {
        offset.x = T.MathUtils.clamp(p.x + offset.x, -2.36, 2.36) - p.x;
      }
      let length = offset.length();
      ray.set(eye, offset.normalize());
      function clip(b) {
        if (ray.intersectBox(b, hit) && !b.containsPoint(eye))
          length = Math.min(length, hit.distanceTo(eye) - 0.15);
      }
      for (const b of bounds) clip(b);
      for (const d of gates) clip(d.box);
      if (phase === 'truck') clip(locked);
      if (offset.y < 0) length = Math.min(length, (eye.y - 0.26) / -offset.y);
      camera.position.copy(eye).addScaledVector(offset, Math.max(0, length));

      camera.updateMatrixWorld();
      return length > 0.96;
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
