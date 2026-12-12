import * as T from 'three';
import { lamp, gap } from './street.js';
import { shades, partners, socket } from './night.js';
export function rooftopDestination(plan, p) {
  const m = plan.marks;
  if (p.y < 1.6 && !p.climbing) return m[0];
  if (p.climbing) return m[1];
  if (p.y < 4.2) return m[2];
  if (p.y < 4.7) return m[3];
  if (p.z > 50) return Math.abs(p.x - m[4].x) > 1.05 ? m[4] : m[5];
  if (p.z > 40.7) return m[6];
  return p.y < 5.5 ? m[7] : p.y < 6.2 ? m[8] : m[9];
}
export function streetCamera(camera, plan) {
  const boom = new T.Vector3(),
    eye = new T.Vector3(),
    hit = new T.Vector3(),
    ray = new T.Ray();
  const bounds = plan.blocks.map(
    (b) =>
      new T.Box3(
        new T.Vector3(b.x - b.w / 2 - 0.14, 0, b.z - b.d / 2 - 0.14),
        new T.Vector3(b.x + b.w / 2 + 0.14, b.h + 0.14, b.z + b.d / 2 + 0.14)
      )
  );
  let radius = 7;
  return {
    update(p, yaw, pitch, phase, open, dt = 0) {
      const tilt = T.MathUtils.clamp(pitch - (p.y > 3 && !p.climbing ? 0.115 : 0), -1.11, 0.65);
      camera.rotation.set(tilt, -yaw, 0, 'YXZ');
      camera.getWorldDirection(boom).multiplyScalar(-6.25);
      boom.y += 1.17;
      eye.set(p.x, p.y + (p.crouch ? 0.86 : 1.28), p.z);
      let max = boom.length();
      ray.set(eye, boom.normalize());
      for (const b of bounds) if (ray.intersectBox(b, hit)) max = Math.min(max, eye.distanceTo(hit) - 0.08);
      if (boom.y < 0) max = Math.min(max, (eye.y - 0.26) / -boom.y);
      radius = Math.max(0, dt && max > radius ? T.MathUtils.damp(radius, max, 13, dt) : max);
      camera.position.copy(eye).addScaledVector(boom, radius);
      camera.updateMatrixWorld();
      return radius > 1.45;
    },
  };
}
export function droneCamera(c, p, yaw) {
  c.position.set(p.eyeX, p.outside ? 15 : 8.1, p.eyeZ);
  c.rotation.set(-1.28, -yaw, 0, 'YXZ');
  c.updateMatrixWorld();
}
const ink = (color, opacity = 1) =>
  new T.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    side: T.DoubleSide,
  });
function put(root, geo, mat, x, y, z) {
  const obj = new T.Mesh(geo, mat);
  obj.position.set(x, y, z);
  root.add(obj);
  return obj;
}
function ring(root, x, y, z, r, color) {
  const a = put(root, new T.RingGeometry(r - 0.045, r, 40), ink(color), x, y + 0.055, z);
  a.rotation.x = -Math.PI / 2;
  return a;
}
export function roofSigns(root, plan) {
  const search = new T.Group();
  root.add(search);
  const beam = put(
    search,
    new T.CylinderGeometry(0.1, 3.55, 13, 36, 1, true),
    ink(0xffdfb1, 0.105),
    0,
    11.45,
    0
  );
  put(search, new T.CircleGeometry(3.55, 42), ink(0xffcd85, 0.32), 0, 5, 0).rotation.x = -Math.PI / 2;
  ring(search, 0, 4.96, 0, 3.55, 0xff8844);
  const light = new T.PointLight(0xffcc88, 33, 8);
  search.add(light);
  light.position.y = 7;
  const marker = new T.Group();
  root.add(marker);
  const brass = ink(0xffc666);
  for (const v of [-1, 1])
    put(marker, new T.BoxGeometry(0.37, 0.067, 0.067), brass, v * 0.135, 0.15, 0).rotation.z = v * 0.67;
  ring(marker, 0, 0, 0, 0.49, 0xffbd63);
  return (s, t, p) => {
    const a = lamp(s);
    search.position.set(a.x, 0, a.z);
    search.visible = s.phase === 'heist' && !s.stolen;
    marker.visible = search.visible;
    const m = rooftopDestination(plan, p);
    marker.position.set(m.x, m.y + 0.07, m.z);
    marker.children[0].position.y = marker.children[1].position.y = 0.56 + Math.sin(3 * t) * 0.11;
    marker.rotation.y = p.yaw;
  };
}
export function nightProps(root) {
  root.fog = new T.FogExp2(0x132331, 0.033);
  root.background = new T.Color(0x09121e);
  root.traverse((o) => {
    if (o.isHemisphereLight) {
      o.intensity = 0.62;
      o.groundColor.set(0x493432);
    }
    if (o.isDirectionalLight) {
      o.intensity *= 0.64;
      o.color.set(o.castShadow ? 0xf9dac2 : 0x79aacf);
    }
  });
  const dark = ink(0x010819, 0.76),
    edge = ink(0x6490af, 0.48);
  for (const { x, z, w, d } of shades) {
    const patch = put(root, new T.PlaneGeometry(w, d), dark, x, 0.071, z);
    patch.rotation.x = -Math.PI / 2;
    for (const a of [-1, 1]) put(root, new T.BoxGeometry(0.04, 0.008, d), edge, x + (a * w) / 2, 0.079, z);
  }
  const rails = Array.from({ length: 3 }, () => {
    const group = new T.Group();
    root.add(group);
    put(group, new T.BoxGeometry(6.5, 2.7, 0.21), ink(0x111822, 0.94), 0, 1.35, 0);
    for (let j = 0; j < 9; j++)
      put(
        group,
        new T.BoxGeometry(6.48, 0.027, 0.24),
        ink(j === 8 ? 0xfc9b41 : 0x4e6067),
        0,
        0.19 + j * 0.29,
        0
      );
    return group;
  });
  const sockets = partners.map((o) => {
    const group = new T.Group();
    group.position.set(o.x, 0, o.z);
    root.add(group);
    ring(group, 0, 0, 0, 1.36, 0x55dffd);
    put(group, new T.CylinderGeometry(0.32, 0.43, 0.12, 12), ink(0x42c8ee), 0, 0.09, 0);
    return group;
  });
  return (s, t, dt, p) => {
    rails.forEach((g, j) => {
      const a = s.cuts[j];
      g.visible = !!a;
      if (!a) return;
      g.position.set(a.x, 0, a.z);
      g.rotation.y = a.w < a.d ? Math.PI / 2 : 0;
      g.scale.y = Math.min(1, a.life * 2);
      if (gap(p, a) < 1.9) g.scale.y = 0.25;
    });
    sockets.forEach((g, i) => {
      g.visible = socket(s) === partners[i];
      g.children[1].position.y = 0.14 + 0.05 * Math.sin(t * 5);
    });
  };
}
