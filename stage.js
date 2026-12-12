import * as T from 'three';
import { tools } from './proceduralModels.js';
import { createActor } from './actors.js';
import { rng } from './proceduralTextures.js';

// Off-axis framing keeps the operator facing the viewer even in a tall preview pane.
export function stage(kit) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(26, 1, 0.04, 45);
  const { put, group, cyl, box, hoop, lit, glow } = tools(kit);
  const rand = rng(1134);
  const key = put(scene, new T.DirectionalLight(0xffe6c6, 2.4), -3, 6, 4);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -2, near: 0.1, far: 16 });
  key.shadow.normalBias = 0.007;
  key.shadow.mapSize.set(1024, 1024);
  put(scene, new T.HemisphereLight(0xfff5ef, 0xaa99d7, 1.58));
  put(scene, new T.DirectionalLight(0x75d9ff, 1.54), 3, 3, -4);
  const actors = [0, 1, 2].map((n) => put(scene, createActor(n, kit)));
  // The top of a dark circular air duct, backlit edge, rivets and slotted grille.
  const plate = group(scene);
  const radius = 1.42;
  cyl(plate, 0x0d1d32, 0, -0.55, 0, radius, 1, 0.015, 68);
  cyl(plate, 0x20385a, 0, -0.079, 0, radius + 0.025, 0.113, 0.016, 68);
  cyl(plate, 0x0c172d, 0, -0.023, 0, 1.33, 0.034, 0, 64);
  hoop(plate, lit(0x60b1cc), 0, -0.008, 0, 1.398, 0.013).rotation.x = Math.PI / 2;
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * Math.PI * 2;
    const g = group(plate);
    g.rotation.y = a;
    if (i % 2 === 0) cyl(g, 0x62819c, 0, 0.001, 1.37, 0.028, 0.023, 0.004, 6);
    box(g, 0x213651, 0, -0.31, 1.421, 0.11, 0.26, 0.026, 0.004);
  }
  for (let i = -13; i <= 13; i++) {
    const z = i * 0.093;
    box(plate, 0x2d455f, 0, -0.01, z, Math.sqrt(1.69 - z * z) * 2, 0.024, 0.062, 0);
  }
  const shade = new T.Mesh(
    new T.PlaneGeometry(1.93, 1.26),
    new T.MeshBasicMaterial({
      color: 0x030916,
      map: kit.textures.halo,
      transparent: true,
      opacity: 0.93,
      depthWrite: false,
    })
  );
  shade.rotation.x = -Math.PI / 2;
  put(scene, shade, 0, 0.027, 0);
  const dust = Array.from({ length: 50 }, () => {
    const r = 0.02 + rand() ** 3 * 0.07;
    const mote = glow(
      scene,
      rand() > 0.5 ? 0xffd675 : 0xb4ffff,
      (rand() - 0.5) * 5,
      rand() * 3,
      -rand() * 1.7,
      r,
      0.84
    );
    return [mote, mote.position.x, mote.position.y];
  });
  let chosen = -1,
    turn = 0;
  function resize() {
    const w = innerWidth,
      h = innerHeight,
      ratio = w / h,
      small = ratio <= 0.75,
      centerX = small ? 0.54 : ratio <= 1.1 ? 0.73 : 0.71,
      centerY = small ? 0.36 : ratio <= 1.1 ? 0.445 : 0.455;
    const height = small ? Math.min(0.374, 0.73 * ratio) : Math.min(0.68, 0.536 * ratio);
    camera.position.set(0, 2.31, 5.9);
    camera.lookAt(0, 1.022, 0);
    camera.fov = (2 * Math.atan(1.025 / (6.05 * height)) * 180) / Math.PI;
    camera.setViewOffset(w, h, (0.5 - centerX) * w, (0.5 - centerY) * h, w, h);
    camera.updateProjectionMatrix();
  }
  resize();
  return {
    scene,
    camera,
    resize,
    update(kind, t, dt, mouse) {
      if (kind !== chosen) {
        turn = chosen < 0 ? 0 : -0.74;
        chosen = kind;
        actors.forEach((v, i) => (v.visible = i === kind));
      }
      turn = T.MathUtils.damp(turn, 0, 10, dt);
      const a = actors[kind];
      a.rotation.y = -0.23 + turn + 0.093 * mouse.x + Math.sin(t * 0.8) * 0.04;
      a.userData.pose(t, { hero: true, look: 0.092 + mouse.x * 0.1 });
      for (let i = 0; i < dust.length; i++) {
        const [s, x, y] = dust[i];
        s.position.x = x + 0.09 * Math.sin(t * 0.45 + i);
        s.position.y = (y + t * 0.069) % 3.1;
        s.material.opacity = 0.58 + 0.4 * Math.sin(i + t * 2);
      }
    },
  };
}
