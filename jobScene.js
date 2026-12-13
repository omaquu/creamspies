import * as T from 'three';
import { buildEnsemble } from './ensemble.js';
import { scorePlan } from './scorePlan.js';
import {
  tasks,
  applause,
  goal,
  link,
  isTeam,
  secrets,
  bars,
  floorSurface,
  spotlight,
  liftX,
  pickpocket,
} from './job.js';
import { buildOpera } from './opera.js';
import { buildExpress } from './express.js';
export function jobCamera(camera) {
  let base;
  return {
    update(p, yaw, pitch, phase, open, dt) {
      // The framing follows landings, not the top of a jump. Leave air below the feet.
      if (!dt || base == null || Math.abs(base - p.y) > 4) base = p.y;
      const h = p.grounded ? p.y : p.y - Math.max(0, 1.58 - (p.vy * p.vy) / 38) * 0.43;
      base = dt ? T.MathUtils.damp(base, h, 11, dt) : p.y;
      const tilt = T.MathUtils.clamp(pitch - 0.225, -1.25, 0.25);
      camera.rotation.set(tilt, -yaw, 0, 'YXZ');
      camera.getWorldDirection(camera.position).multiplyScalar(-6.3);
      camera.position.x += p.x;
      camera.position.z += p.z;
      camera.position.y += base + 2.42;
      camera.updateMatrixWorld();
      return true;
    },
  };
}
export function sceneForJob(root, kit, index) {
  const plan = scorePlan(index),
    singer = !index && buildEnsemble(root, kit, true),
    art = (index ? buildExpress : buildOpera)(root, kit, plan);
  const light = (color, opacity = 1) =>
    new T.MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1,
      side: T.DoubleSide,
    });
  const trim = light(0xffc36a),
    white = light(0xfff1bc),
    black = kit.toon(0x171526),
    ruby = kit.toon(0xb72d38),
    chrome = kit.toon(0xe4ac52),
    mint = light(0x8ce8de),
    blue = kit.toon(0x334c61);
  const place = (a, o, x, y, z) => {
    a.add(o);
    o.position.set(x, y, z);
    return o;
  };
  const g = (a, x = 0, y = 0, z = 0) => place(a, new T.Group(), x, y, z);
  const mesh = (a, geom, m, x, y, z) => place(a, new T.Mesh(geom, m), x, y, z);
  const cube = (a, m, x, y, z, w, h, d) => mesh(a, new T.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (a, m, x, y, z, r, h) => mesh(a, new T.CylinderGeometry(r, r, h, 24), m, x, y, z);
  const ring = (a, m, x, y, z, r, w = 0.048) => {
    const q = mesh(a, new T.RingGeometry(r - w, r, 48), m, x, y, z);
    q.rotation.x = -Math.PI / 2;
    return q;
  };
  const lift = g(root, 0, 5.45, -34);
  if (!index) {
    cube(lift, black, 0, -0.25, 0, 4.52, 0.47, 4.1);
    cube(lift, ruby, 0, -0.04, 0, 4.4, 0.08, 4);
    for (const h of [-1, 1]) {
      cube(lift, trim, 0, 0.01, 1.96 * h, 4.5, 0.04, 0.095);
      cube(lift, trim, 2.1 * h, 0.01, 0, 0.085, 0.04, 4);
      for (const k of [-1, 1]) {
        cyl(lift, chrome, 2.11 * h, 6.8, 1.97 * k, 0.034, 14);
        cyl(lift, black, 2.11 * h, 0.11, 1.97 * k, 0.129, 0.22);
      }
    }
    ring(lift, trim, 0, 0.029, 0, 1.1);
    cube(lift, chrome, 0, 0.014, 0, 1.2, 0.032, 1.2).rotation.y = 0.785;
  }
  const boards = index
    ? bars.map((b) => {
        const a = plan.platforms[b.index],
          bridge = g(root, a.x, a.y, b.z);
        cube(bridge, black, 0, 1.805, 0, 7.85, 0.94, 0.32);
        for (let j = -5; j <= 5; j++)
          cube(bridge, j % 2 ? trim : ruby, j * 0.65, 1.81, 0.17, 0.37, 0.87, 0.04).rotation.z = -0.49;
        for (const sign of [-1, 1]) {
          cube(bridge, blue, sign * 3.94, -1.5, 0, 0.27, 7.59, 0.48);
          cube(bridge, white, sign * 3.94, 1.85, 0.24, 0.21, 0.35, 0.08);
        }
        return bridge;
      })
    : [];
  const beam = g(root),
    cone = mesh(beam, new T.CylinderGeometry(0.09, 1.75, 10, 40, 1, true), light(0xffdf8a, 0.135), 0, 5, 0);
  cyl(beam, light(0xffffb6, 0.47), 0, 0.05, 0, 1.73, 0.02);
  ring(beam, white, 0, 0.064, 0, 1.74);
  place(beam, new T.PointLight(0xffda83, 23, 5), 0, 1.68, 0);
  const markers = plan.platforms.map((o, j) => {
    const k = g(root, o.x, o.y + 0.077, o.z);
    const x = j > 0 ? plan.platforms[j - 1].x - o.x : 0;
    if (o.type === 'rope') return k;
    for (const a of [-1, 1]) cube(k, trim, a * 0.163, 0.025, 0, 0.44, 0.03, 0.095).rotation.y = -a * 0.68;
    const n = plan.platforms[j + 1];
    if (n) k.rotation.y = Math.atan2(o.x - n.x, o.z - n.z);
    return k;
  });
  const intel = secrets[index].map(([n, x, z]) => {
    const k = g(root, x, plan.platforms[n].y + 0.79, z);
    cube(k, black, 0, 0, 0, 0.64, 0.78, 0.075);
    cube(k, trim, 0, 0, 0, 0.52, 0.62, 0.084);
    cube(k, ruby, 0, 0, 0, 0.42, 0.51, 0.092);
    for (const a of [-1, 1])
      for (let i = -1; i < 2; i++) cube(k, white, a * 0.28, i * 0.21, 0, 0.048, 0.077, 0.105);
    return k;
  });
  const gadgets = tasks[index].map((a, j) => {
    const o = plan.platforms[a.index],
      k = g(root, a.x, o.y + 0.05, a.z);
    if (j === (index ? 2 : 1)) {
      ring(k, trim, 0, 0.028, 0, 0.64);
      return k;
    }
    ring(k, trim, 0, 0.028, 0, 1.43);
    ring(k, chrome, 0, 0.03, 0, 1.27, 0.022);
    if (!index && j === 2) {
      cyl(k, trim, 0, 4.2, 0, 0.052, 8.4);
      for (let j = 0; j < 5; j++) cyl(k, black, 0, 0.15 + j * 0.48, 0, 0.083, 0.11);
      ring(k, trim, 0, 0.065, 0, 0.55);
    } else if (j === 3 && !index) {
      for (const x of [-1, 1]) {
        cyl(k, black, x, 1.1, 0, 0.08, 2.2);
        cyl(k, trim, x, 1.2, 0, 0.09, 0.26);
      }
      cube(k, trim, 0, 2.14, 0, 2.1, 0.09, 0.08);
    } else {
      cube(k, black, 0, 0.53, 0, 0.9, 1.03, 0.62);
      cube(k, index ? blue : ruby, 0, 0.63, 0.319, 0.8, 0.69, 0.08);
      cube(k, trim, 0, 0.88, 0.38, 0.59, 0.099, 0.083);
      if (index && j < 2)
        for (let x = -1; x <= 1; x++) cube(k, x ? chrome : ruby, 0.231 * x, 0.55, 0.41, 0.13, 0.14, 0.12);
      else {
        cyl(k, chrome, 0, 1.35, 0, 0.064, 0.73).rotation.x = 0.6;
        cube(k, ruby, 0, 1.67, 0.2, 0.47, 0.16, 0.15);
      }
    }
    return k;
  });
  const plate = g(
    root,
    link({ map: index }).x,
    plan.platforms[tasks[index][0].index].y + 0.044,
    tasks[index][0].z
  );
  ring(plate, mint, 0, 0.04, 0, 0.75);
  cyl(plate, blue, 0, 0, 0, 0.64, 0.08);
  const pass = g(root);
  cube(pass, trim, 0, 0, 0, 0.29, 0.46, 0.072);
  cube(pass, black, 0, 0.06, 0, 0.18, 0.15, 0.09);
  const focus = g(root);
  const jewel = mesh(focus, new T.OctahedronGeometry(0.23), white, 0, 0, 0);
  jewel.scale.set(0.73, 1.33, 0.73);
  const pools = [];
  root.traverse((o) => {
    if (o.isDirectionalLight || o.isHemisphereLight) pools.push([o, o.intensity]);
  });
  const shadow = ring(root, light(0xfaf2cc, 0.88), 0, 0, 0, 0.34);
  return {
    update(s, t, dt, eye, p) {
      art.update(s, t, dt, p);
      if (singer) singer.update(s, s.time, dt, p);
      for (const [o, n] of pools) {
        const scale = s.divert ? 0.54 : !index && s.stage > 1 && p.z > -77 ? (o.castShadow ? 0.36 : 0.85) : 1;
        o.intensity = T.MathUtils.damp(o.intensity, n * scale, 9, dt);
      }
      const lamp = spotlight(s);
      beam.position.set(lamp.x, lamp.y, lamp.z);
      beam.visible = !s.divert;
      lift.position.x = liftX(s.time);
      for (const b of boards)
        b.visible = !(
          eye.z >= b.position.z - 0.28 &&
          p.z < b.position.z + 0.2 &&
          Math.abs(eye.x - b.position.x) < 6
        );
      const mark = goal(s, p);
      const entering = index && s.stage >= 2 && !p.roofDone;
      const a = entering ? tasks[1][0] : tasks[index][s.stage - 1],
        on = !entering && pickpocket(s);
      plate.visible = s.stage === 1 && isTeam(s);
      pass.visible = on;
      const guard = s.guards[0];
      if (guard)
        pass.position.set(
          guard.x - Math.sin(guard.yaw) * 0.47,
          guard.y + 1.16,
          guard.z + Math.cos(guard.yaw) * 0.47
        );
      focus.position.set(
        mark.x,
        plan.platforms[a.index].y + (on ? 0.65 : 2.41) + 0.13 * Math.sin(3 * t),
        mark.z
      );
      jewel.rotation.y = t * 1.9;
      jewel.material = !index && s.stage === 1 && !applause(s) ? ruby : white;
      gadgets.forEach((v, j) => {
        v.visible = j === (entering ? 0 : s.stage - 1);
        if (on && v.visible) v.position.set(mark.x, mark.y + 0.09, mark.z);
      });
      intel.forEach((v, i) => {
        v.visible = !s.taken.includes(i);
        v.rotation.y = t * 1.4;
      });
      markers.forEach((v, i) => {
        v.visible = i >= p.farthest && i < a.index && i <= p.farthest + 3;
        v.position.x = floorSurface(s, i).x;
      });
      shadow.visible = false;
      for (let i = 0; i < plan.platforms.length; i++) {
        const o = floorSurface(s, i);
        if (
          Math.abs(o.x - p.x) < o.w / 2 + 0.11 &&
          Math.abs(o.z - p.z) < o.d / 2 + 0.11 &&
          o.y < p.y - 0.12
        ) {
          shadow.visible = true;
          shadow.position.set(p.x, o.y + 0.069, p.z);
        }
      }
    },
  };
}
