import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { label, localPBR } from './proceduralTextures.js';
const V = T.Vector3,
  PI = Math.PI,
  H = PI / 2;

import { architecture } from './scenery.js';
// Collapse static parts in local space, including the children of animated rigs.
// Solid paints share a draw by baking their colour into indexed vertex attributes.
function batch(root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    batches = new Map();
  root.traverse((m) => {
    if (!m.isMesh) return;
    const mat = m.material;
    const flat =
      !mat.map &&
      !mat.transparent &&
      !mat.vertexColors &&
      (mat.isMeshToonMaterial || mat.isMeshBasicMaterial);
    const key = (flat ? mat.type : mat.uuid) + Number(m.castShadow);
    if (!batches.has(key)) {
      const material = flat ? mat.clone() : mat;
      if (flat) {
        material.vertexColors = true;
        material.color.set(0xffffff);
      }
      batches.set(key, { material, cast: m.castShadow, parts: [] });
    }
    const g = m.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    if (flat) {
      const rgb = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < rgb.length; i += 3) mat.color.toArray(rgb, i);
      g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    }
    batches.get(key).parts.push(g);
  });
  root.clear();
  for (const { material, cast, parts } of batches.values()) {
    const m = new T.Mesh(mergeGeometries(parts), material);
    m.castShadow = cast;
    m.receiveShadow = true;
    root.add(m);
  }
}
export function tools(kit) {
  const { toon, ink } = kit,
    litCache = new Map();
  const lit = (color, intensity = 1) => {
    const k = color + ':' + intensity;
    if (!litCache.has(k))
      litCache.set(k, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(intensity) }));
    return litCache.get(k);
  };
  const put = (p, m, x = 0, y = 0, z = 0) => {
    p.add(m);
    m.position.set(x, y, z);
    return m;
  };
  const group = (p, ...v) => put(p, new T.Group(), ...v);
  function mesh(p, g, c, x = 0, y = 0, z = 0, edge = 0.015) {
    const m = put(p, new T.Mesh(g, c.isMaterial ? c : toon(c)), x, y, z);
    m.receiveShadow = true;
    m.castShadow = edge > 0;
    if (edge > 0) ink(m, edge);
    return m;
  }
  const box = (p, c, x, y, z, w, h, d, e) => mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z, e);
  const cyl = (p, c, x, y, z, r, h, e, n = 20) => mesh(p, new T.CylinderGeometry(r, r, h, n), c, x, y, z, e);
  const ball = (p, c, x, y, z, r, e) => mesh(p, new T.SphereGeometry(r, 16, 10), c, x, y, z, e);
  const hoop = (p, c, x, y, z, r, t, e = 0) => mesh(p, new T.TorusGeometry(r, t, 8, 36), c, x, y, z, e);
  const pipe = (p, c, arr, r, e = 0.012) =>
    mesh(
      p,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(arr.map((a) => new V(...a))),
        Math.max(3, arr.length * 4),
        r,
        10,
        false
      ),
      c,
      0,
      0,
      0,
      e
    );
  const signs = new Map();
  function sign(p, txt, x, y, z, w, h, fg, bg) {
    const key = JSON.stringify([txt, fg, bg]);
    if (!signs.has(key)) signs.set(key, new T.MeshBasicMaterial({ map: label(txt, fg, bg) }));
    return mesh(p, new T.PlaneGeometry(w, h), signs.get(key), x, y, z, 0);
  }
  function glow(p, c, x, y, z, size, opacity = 0.56) {
    const m = put(
      p,
      new T.Sprite(
        new T.SpriteMaterial({
          map: kit.textures.halo,
          color: c,
          depthWrite: false,
          blending: T.AdditiveBlending,
          opacity,
        })
      ),
      x,
      y,
      z
    );
    m.scale.setScalar(size);
    return m;
  }
  return { put, group, mesh, box, cyl, ball, hoop, pipe, sign, lit, glow };
}
export function buildWorld(scene, kit, layout) {
  const { toon, depth, fx, textures: tx } = kit,
    { group, put, mesh, box, cyl, ball, hoop, pipe, sign, lit, glow } = tools(kit);
  const lead = 0x25394b,
    steel = 0x688395,
    trim = 0x9abcca,
    dark = 0x152737,
    copper = 0xc27649,
    yellow = 0xffb637;
  const blue = lit(0x43dbff, 2.4),
    lamp = lit(0xffda8c, 2.6),
    red = lit(0xff2244, 3.8),
    mint = lit(0x62ffb5, 2);
  const f = layout.id === 1;
  const solid = group(scene),
    inside = group(scene),
    rig = group(scene),
    beams = group(rig);
  scene.background = new T.Color(f ? 0x345768 : 0x2a2049);
  scene.fog = new T.FogExp2(f ? 0x2d4d62 : 0x423565, f ? 0.025 : 0.027);
  const key = put(scene, new T.DirectionalLight(f ? 0xffecc8 : 0xffdfb8, 2.1), -13, 35, -6);
  key.target = put(scene, new T.Object3D(), 0, 0, -24);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -51, right: 51, top: 51, bottom: -51, near: 0.5, far: 105 });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00015;
  key.shadow.normalBias = 0.026;
  put(scene, new T.HemisphereLight(f ? 0xc2e0fa : 0xb6c4ff, f ? 0x736962 : 0x996297, f ? 1.42 : 1.46));
  put(scene, new T.DirectionalLight(f ? 0x83aacc : 0x867aff, 0.8), 3, 3, -4);
  const point = (c, i, r, x, y, z) => put(scene, new T.PointLight(c, i, r), x, y, z);
  point(0xffc686, 25, 8, -0.4, 3.82, 19.5);
  point(0x37cdff, 6, 4, 0, 1.88, 18.45);
  const accent = f ? 0xffd69a : 0xffad52;
  for (const z of [1, -13, -29, -48]) point(accent, z === -48 ? 67 : 44, 12, 0, z === -48 && f ? 7 : 4.7, z);
  const metal = toon(0xffffff, { map: tx.metal }),
    wood = toon(0xffffff, { map: tx.wood, bands: 3 });
  const floor = toon(0xffffff, { map: tx.floor }).clone();
  floor.displacementScale = 0.022;
  floor.displacementBias = -0.02;
  floor.bumpScale = 0.1;
  tx.depth.repeat.set(layout.halfWidth / 4, (14 - layout.north) / 8);
  metal.normalScale.set(0.65, 0.65);
  depth(metal, { normalMap: tx.normal });
  depth(floor, { bumpMap: tx.depth, displacementMap: tx.depth });
  // The two cached scenes have individual inlays but a shared material kit.
  if (!tx.inlays) {
    tx.inlays = [];
    localPBR((name, t) => {
      if (name === 'floor_depth') {
        t.repeat.copy(tx.depth.repeat);
        tx.depth = t;
        for (const m of tx.inlays) depth(m, { bumpMap: t, displacementMap: t });
      } else {
        tx.normal = t;
        depth(metal, { normalMap: t });
      }
    });
  }
  tx.inlays.push(floor);
  const core = architecture(
    scene,
    kit,
    layout,
    { group, mesh, box, cyl, hoop, sign, lit },
    { metal, floor, lead, dark, steel, trim, copper, yellow, blue, lamp }
  );
  batch(core);
  const brass = 0xf5c267,
    plum = 0x461e39,
    orange = 0xfb7628;
  const sides = [-1, 1];
  function crate(p, x, z, w, d, h) {
    const g = group(p, x, 0, z);
    box(g, wood, 0, h / 2, 0, w, h, d, 0.025);
    for (const s of [-1, 1]) {
      for (const b of [-1, 1]) {
        box(g, 0x91512f, s * (w / 2 - 0.07), h / 2, b * (d / 2 - 0.04), 0.16, h, 0.16);
        for (const t of [-1, 1])
          cyl(
            g,
            steel,
            s * (w / 2 - 0.07),
            h / 2 + t * (h / 2 - 0.1),
            b * (d / 2 + 0.05),
            0.038,
            0.066,
            0,
            6
          );
      }
      for (const y of [0.09, h - 0.09]) {
        box(g, 0xdf9556, 0, y, (s * d) / 2, w, 0.15, 0.1);
        box(g, 0xd18c52, (s * w) / 2, y, 0, 0.1, 0.15, d);
      }
      box(
        g,
        0xdb9255,
        0,
        h / 2,
        s * (d / 2 + 0.02),
        Math.hypot(w - 0.25, h - 0.22),
        0.14,
        0.06,
        0.008
      ).rotation.z = Math.atan2(h - 0.22, w - 0.25);
      box(
        g,
        0xbc7544,
        s * (w / 2 + 0.03),
        h / 2,
        0,
        0.07,
        0.15,
        Math.hypot(d - 0.2, h - 0.22),
        0.008
      ).rotation.x = 0.74;
    }
    sign(g, 'MILK', 0, h * 0.53, d / 2 + 0.067, Math.min(w * 0.61, 1.15), 0.33, '#fff4cd', '#784630');
  }
  function vat(x, z, w, d, h) {
    const r = Math.min(w, d) * 0.49,
      g = group(solid, x, 0, z);
    g.rotation.y = Math.atan2(-x, Math.sin(z) * 14);
    const profile = [
      [0, 0.31],
      [r * 0.75, 0.34],
      [r, 0.59],
      [r, h - 0.62],
      [r * 0.98, h - 0.43],
      [r * 0.87, h - 0.28],
      [r * 0.45, h - 0.09],
      [0.12, h],
      [0, h],
    ];
    mesh(
      g,
      new T.LatheGeometry(
        profile.map((v) => new T.Vector2(...v)),
        36
      ),
      metal,
      0,
      0,
      0,
      0.015
    );
    for (const y of [0.58, 0.72, h * 0.54, h - 0.61, h - 0.5])
      cyl(g, y === 0.58 || y === h - 0.61 ? lead : trim, 0, y, 0, r + 0.04, 0.07, 0.009, 36);
    for (const y of [0.62, h - 0.55])
      for (let n = 0; n < 18; n++) {
        const a = (n * PI) / 9;
        cyl(g, dark, Math.sin(a) * (r + 0.04), y, Math.cos(a) * (r + 0.04), 0.033, 0.079, 0, 6);
      }
    for (const s of [-1, 1])
      for (const q of [-1, 1]) cyl(g, steel, s * r * 0.56, 0.23, q * r * 0.56, 0.105, 0.46);
    cyl(g, lead, 0, h, 0, r * 0.39, 0.19);
    cyl(g, steel, 0, h + 0.1, 0, r * 0.34, 0.09);
    pipe(
      g,
      copper,
      [
        [0, h, 0],
        [0, h + 0.4, 0],
        [0.32, h + 0.55, 0],
        [r * 0.95, h + 0.55, 0],
        [r - 0.15, h + 0.56, 0],
        [r - 0.12, 1, 0],
        [r + 0.02, 0.8, 0],
        [r * 0.9, 0.8, 0],
      ],
      0.102
    );
    cyl(g, lead, 0, 1.35, r, 0.38, 0.16).rotation.x = H;
    cyl(g, trim, 0, 1.35, r + 0.12, 0.29, 0.135).rotation.x = H;
    hoop(g, 0xcb392b, 0, 1.35, r + 0.28, 0.29, 0.052, 0.007);
    for (let i = 0; i < 3; i++)
      box(g, 0xb33629, 0, 1.35, r + 0.28, 0.54, 0.047, 0.045, 0).rotation.z = (i * PI) / 3;
    sign(g, f ? 'DAIRY' : 'VANILLA', 0, h * 0.69, r + 0.048, 1.22, 0.47, '#163a51', '#ece3c4');
    box(g, lead, -r * 0.55, h * 0.46, r * 0.855, 0.28, h * 0.53, 0.11);
    box(g, blue, -r * 0.55, h * 0.46, r * 0.855 + 0.065, 0.1, h * 0.49, 0.04, 0);
  }

  for (const { type, x, z, w, d, h, base = 0 } of layout.solids) {
    if (type === 'vat') vat(x, z, w, d, h);
    if (type === 'crate') crate(solid, x, z, w, d, h);
    if (type === 'pillar') {
      cyl(solid, 0x38265a, x, h / 2, z, 0.49, h, 0.014, 16);
      for (let j = 0; j < 12; j++) {
        const a = (j * PI) / 6;
        cyl(
          solid,
          j % 3 ? 0x72549a : brass,
          x + Math.sin(a) * 0.477,
          h / 2,
          z + Math.cos(a) * 0.477,
          0.046,
          h - 0.6,
          0,
          6
        );
      }
      for (const q of sides) {
        box(solid, plum, x, h / 2 + q * (h / 2 - 0.16), z, w, 0.32, d, 0.009);
        for (const [dy, r] of [
          [0.33, 0.615],
          [0.44, 0.55],
          [1.27, 0.536],
          [1.38, 0.54],
        ])
          cyl(solid, brass, x, h / 2 + q * (h / 2 - dy), z, r, 0.09, 0, 16);
      }
    }
    if (type === 'bed') {
      box(solid, plum, x, 0.46, z, w, 0.82, d, 0.02);
      box(solid, brass, x, 0.82, z, w, 0.062, d, 0);
      box(solid, 0xffe6c6, x, 0.96, z, w - 0.1, 0.22, d - 0.1, 0.01);
      box(solid, 0x9b1741, x, 1.055, z + d * 0.095, w, 0.36, d * 0.79, 0.01);
      for (const q of sides) {
        box(solid, brass, x + q * (w / 2 - 0.24), 1.24, z + d * 0.095, 0.068, 0.015, d * 0.78, 0);
        const pillow = ball(solid, 0xffe6c5, x + q * w * 0.23, 1.2, z - d * 0.395, 0.65, 0.012);
        pillow.scale.set(1, 0.26, 0.61);
      }
      for (let j = 0; j < 4; j++)
        box(solid, brass, x, 1.237, z + d * 0.32 + j * 0.065, w - 0.1, 0.018, 0.024, 0);
    }
    if (type === 'shelf' || type === 'generator') {
      const g = group(solid, x, 0, z),
        span = Math.max(w, d),
        depth = Math.min(w, d);
      if (d > w) g.rotation.y = H;
      if (type === 'shelf') {
        box(g, 0x321727, 0, h / 2, 0, span, h, 0.26, 0.016);
        for (const q of sides) box(g, plum, q * (span / 2 - 0.07), h / 2, 0, 0.14, h, depth, 0.008);
        const n = Math.floor(h / 0.71),
          dy = (h - 0.16) / n;
        for (let i = 0; i <= n; i++) {
          box(g, 0x834139, 0, 0.08 + i * dy, 0, span, 0.14, depth, 0.01);
          for (const q of sides) {
            box(g, brass, 0, 0.1 + i * dy, (q * depth) / 2, span, 0.024, 0.016, 0);
            if (i === n) continue;
            for (let j = 0.24; j < span - 0.27; j += 0.226) {
              const height = dy * (0.44 + 0.29 * Math.abs(Math.sin(j * 9 + i)));
              const u = j - span / 2,
                v = q * (depth / 2 - 0.201);
              box(
                g,
                [0x45ada4, 0x873254, 0x345183, 0xe68c47, 0x664a83][(Math.floor(10 * j) + i) % 5],
                u,
                0.15 + i * dy + height / 2,
                v,
                0.211,
                height,
                0.34,
                0
              );
              box(g, brass, u, 0.26 + i * dy, v + q * 0.17, 0.19, 0.037, 0.018, 0);
            }
          }
        }
      } else {
        box(g, lead, 0, h / 2, 0, span, h, depth, 0.018);
        for (const q of sides) {
          const face = group(g, 0, 0, (q * depth) / 2);
          if (q < 0) face.rotation.y = PI;
          for (const s of sides) box(face, orange, s * (span / 2 - 0.19), h / 2, 0, 0.28, h, 0.12, 0.012);
          box(face, metal, 0, h - 0.51, 0, span - 0.67, 0.88, 0.12, 0);
          for (let j = -4; j <= 4; j++) box(face, blue, j * 0.23, h - 0.53, 0.078, 0.115, 0.46, 0.033, 0);
          cyl(face, dark, 0, 1.26, 0.08, 1, 0.14, 0, 28).rotation.x = H;
          for (let j = 0; j < 6; j++) {
            const fan = group(face, 0, 1.26, 0.164);
            fan.rotation.z = (j * PI) / 3;
            box(fan, steel, 0, 0.48, 0, 0.37, 0.76, 0.045, 0).rotation.z = 0.34;
          }
          hoop(face, copper, 0, 1.26, 0.18, 0.99, 0.063);
          cyl(face, orange, 0, 1.26, 0.2, 0.29, 0.12, 0).rotation.x = H;
        }
      }
    }
    if (type === 'pedestal') {
      const h0 = h - base,
        r = w * 0.5;
      box(solid, f ? lead : plum, x, base + h0 / 2, z, w, h0, d, 0.012);
      for (const y of [0.05, 0.21, 0.9, 0.98])
        box(
          solid,
          y === 0.9 ? (f ? blue : lamp) : f ? trim : brass,
          x,
          base + h0 * y,
          z,
          w + 0.035,
          0.062,
          d + 0.035,
          0
        );
      cyl(solid, f ? blue : lamp, x, h + 0.013, z, r - 0.12, 0.04, 0, 36);
    }
  }
  // The Pound. The front bars lift when the lock clears.
  const gate = group(rig, 12, 0, 11);
  for (let y of [0.065, 2.92]) box(solid, lead, 12, y, 9, 5.16, 0.13, 4.1);
  for (let i = 0; i <= 16; i++) {
    const x = 9.5 + (5 * i) / 16;
    cyl(solid, steel, x, 1.5, 7, 0.053, 3, 0.009);
    if (i < 5 || i > 11) cyl(solid, steel, x, 1.5, 11, 0.053, 3, 0.009);
    else cyl(gate, steel, x - 12, 1.5, 0, 0.053, 3, 0.009);
  }
  for (let s of [-1, 1])
    for (let i = 1; i < 13; i++) cyl(solid, steel, 12 + s * 2.5, 1.5, 7 + (4 * i) / 13, 0.053, 3, 0.009);
  for (let y of [0.2, 2.79]) box(gate, yellow, 0, y, 0, 2.3, 0.13, 0.14);
  box(gate, yellow, 0, 1.28, 0.13, 0.45, 0.36, 0.19);
  ball(gate, dark, 0, 1.3, 0.218, 0.065);
  for (let a of [0, PI]) sign(solid, 'THE POUND', 12, 3, 11.09, 3, 0.61, '#ffce67', '#422b36').rotation.y = a;

  gate.name = 'pound';
  batch(gate);
  const hinges = [];
  // The truck's stationary parts have a separate visibility batch.
  box(inside, lead, 0, -0.12, 18.5, 8, 0.24, 9, 0);
  box(inside, lead, 0, 4.55, 18.5, 8, 0.24, 9, 0);
  // The truck collision ends at 23, but the orbit boom extends to 25.
  // A one-sided bulkhead lets the following camera see into the cargo bay.
  mesh(inside, new T.PlaneGeometry(8, 4.4), steel, 0, 2.2, 23, 0).rotation.y = PI;
  for (let x = -3.9; x < 4; x += 0.32) box(inside, steel, x, 0.01, 18.5, 0.021, 0.015, 9, 0);
  for (const s of [-1, 1]) {
    box(inside, 0x526576, s * 4.12, 2.2, 18.5, 0.24, 4.4, 9, 0);
    box(inside, steel, s * 3.4, 2.21, 14, 1.2, 4.42, 0.24, 0);
    for (let y of [0.2, 1.12, 3.55, 4.28]) box(inside, lead, s * 3.91, y, 18.5, 0.2, 0.18, 9, 0);
    for (let z = 14.5; z <= 23; z += 1.36) {
      box(inside, lead, s * 3.94, 2.2, z, 0.16, 4.4, 0.135, 0);
      box(inside, lead, 0, 4.36, z, 8, 0.16, 0.135, 0);
    }
    pipe(
      inside,
      copper,
      [
        [s * 3.56, 4.16, 14],
        [s * 3.56, 3.8, 17],
        [s * 3.56, 4.16, 20.2],
        [s * 3.56, 3.55, 23],
      ],
      0.061
    );
    for (let z of [16, 20.6]) {
      box(inside, dark, s * 2.04, 4.33, z, 0.56, 0.18, 2.46, 0);
      box(inside, lamp, s * 2.04, 4.222, z, 0.39, 0.066, 2.15, 0);
    }
    const hinge = group(rig, 2.8 * s, 0, 14);
    hinges.push({ hinge, s });
    const door = group(hinge, -s * 1.4, 0, 0);
    box(door, 0x496077, 0, 2.18, 0, 2.77, 4.36, 0.18, 0.026);
    box(door, lead, 0, 2.75, 0.13, 2.19, 1.7, 0.11);
    box(door, lit(0x15344a), 0, 2.77, 0.2, 1.94, 1.45, 0.05);
    for (let i = 0; i < 4; i++)
      box(
        door,
        lit(0x33617b),
        i * 0.25 - 0.62,
        2.8,
        0.232,
        i === 0 ? 0.18 : 0.064,
        1.24,
        0.018,
        0
      ).rotation.z = -0.42;
    for (let y of [0.22, 1.43, 4.11]) box(door, lead, 0, y, 0.13, 2.77, 0.17, 0.14);
    for (let q of [-1, 1]) cyl(door, trim, q * 1.16, 2.2, 0.25, 0.057, 4.21, 0.01);
    box(door, yellow, -s * 0.87, 1.55, 0.29, 0.43, 0.21, 0.18);
    box(door, blue, 0, 3.92, 0.17, 0.98, 0.11, 0.08, 0);
    for (let i = 0; i < 9; i++)
      box(door, yellow, i * 0.29 - 1.19, 0.56, 0.136, 0.146, 0.39, 0.05, 0).rotation.z = 0.5;
  }
  const table = group(inside, 0, 0, 18.45);
  for (const [y, r, h, c] of [
    [0.11, 1.13, 0.21, dark],
    [0.52, 0.83, 0.88, steel],
    [0.81, 0.91, 0.06, blue],
    [1, 1.27, 0.26, lead],
    [1.13, 1.23, 0.089, trim],
    [1.182, 1.16, 0.03, dark],
  ])
    cyl(table, c, 0, y, 0, r, h, 0.012, 40);
  const map = group(rig, 0, 1.22, 18.45);
  hoop(map, blue, 0, 0, 0, 1.13, 0.018).rotation.x = H;
  for (let i = -8; i <= 8; i++) {
    const len = 2 * Math.sqrt(1.18 - (i * 0.125) ** 2);
    for (let a of [0, H]) {
      const grid = group(map);
      grid.rotation.y = a;
      box(grid, lit(0x4e92a8), i * 0.125, 0, 0, 0.006, 0.007, len, 0);
    }
  }

  batch(map);
  // Preserve the complete footprint, including the split security gates.
  const model = group(map);
  const ratio = 1.07 / (0.026 * Math.hypot(layout.halfWidth, (14 - layout.north) / 2));
  model.scale.set(ratio, 1, ratio);
  model.position.z = (-20 - (14 + layout.north) / 2) * 0.026 * ratio;
  const projection = group(model);
  for (const o of layout.solids) {
    if (o.z > 14) continue;
    const x = o.x * 0.026,
      z = (o.z + 20) * 0.026,
      h = (o.h ?? 3.8) * 0.034;
    if (o.type === 'vat') cyl(projection, fx.holo, x, h / 2 + 0.033, z, o.w * 0.013, h, 0, 12);
    else box(projection, fx.holo, x, h / 2 + 0.033, z, o.w * 0.026, h, o.d * 0.026, 0);
  }
  const target = layout.stations.find((a) => a.id === 'vault');
  const pin = mesh(
    model,
    new T.OctahedronGeometry(0.073),
    f ? blue : lamp,
    target.x * 0.026,
    0.43,
    (target.z + 20) * 0.026,
    0
  );
  pin.name = 'mission-pin';
  for (const e of layout.entries)
    hoop(projection, mint, e.x * 0.026, 0.09, (e.z + 20) * 0.026, 0.061, 0.009).rotation.x = H;
  batch(projection);
  glow(map, 0x29ddff, 0, 0.21, 0, 3, 0.2);
  const rack = group(inside, -3.69, 2.08, 18);
  rack.rotation.y = H;
  box(rack, lead, 0, 0, 0, 3.89, 2.21, 0.24);
  box(rack, steel, 0, 0, 0.12, 3.68, 2, 0.08);
  sign(rack, 'GADGET  RACK', 0, 1.33, 0.11, 3.25, 0.48, '#83fff4');
  for (const s of [-1, 1]) box(rack, blue, s * 1.849, 0, 0.17, 0.039, 2, 0.05, 0);
  for (let i = 0; i < 8; i++) {
    const g = group(rack, ((i % 4) - 1.5) * 0.88, i < 4 ? 0.44 : -0.44, 0.32);
    box(g, dark, 0, 0, -0.13, 0.75, 0.73, 0.081);
    const c = [0xff4444, 0xff588e, 0xfff2d5, 0x86cf42, 0xbc7c44, 0x7d74ef, 0xfcacb9, 0x9dbdc4][i];
    if (i === 1 || i === 5 || i === 6) {
      ball(g, c, 0, 0, 0, 0.25);
      hoop(g, trim, 0, 0, 0, 0.25, 0.021).rotation.y = 0.9;
    } else if (i === 4) box(g, c, 0, 0, 0, 0.46, 0.45, 0.24);
    else {
      cyl(g, c, 0, 0, 0, 0.144, 0.45);
      cyl(g, lead, 0, 0.18, 0, 0.164, 0.1);
      cyl(g, trim, 0, 0.26, 0, 0.065, 0.09);
    }
  }
  for (const side of [-1, 1]) {
    const g = group(inside, side * 3.69, 2.4, 15.53);
    g.rotation.y = -side * 1.26;
    for (let k = 0; k < 2; k++) {
      const y = -k * 0.91;
      box(g, dark, 0, y, 0, 1.62, 0.86, 0.12);
      box(g, lit(0x16465d), 0, y, 0.084, 1.46, 0.73, 0.06, 0);
      for (let i = 0; i < 12; i++) {
        const h = 0.13 + Math.abs(Math.sin(k * 4 + i * 0.45)) * 0.34;
        box(g, i % 3 ? blue : mint, -0.59 + i * 0.104, y - 0.28 + h / 2, 0.12, 0.065, h, 0.015, 0);
      }
    }
  }
  const charts = group(inside, 3.79, 2.15, 18.7);
  charts.rotation.y = -H;
  box(charts, dark, 0, 0, 0, 3.32, 2.06, 0.16);
  sign(charts, f ? 'STEEL   02' : 'ROYAL   01', 0, 0.63, 0.1, 2.7, 0.47);
  for (let i = 0; i < 7; i++)
    box(charts, i % 2 ? steel : trim, -0.2, 0.14 - i * 0.14, 0.12, 1.2 + i * 0.139, 0.054, 0.03, 0);
  sign(inside, 'MILK EXPRESS', 0, 2.67, 22.96, 4, 0.92).rotation.y = PI;
  const band = f ? orange : brass;
  const gates = layout.doors.map(({ id, x, z, w, h, d, label }) => {
    const door = group(rig, x, 0, z);
    door.name = 'door:' + id;
    // The rolling panel retracts between fixed decorative transoms. Keeping
    // these separate avoids a floating shutter high above an open archway.
    const liftHeight = 5.6;
    box(door, f ? toon(0xffffff, { map: tx.shutter }) : plum, 0, liftHeight / 2, 0, w, liftHeight, d, 0.012);
    for (const q of sides) {
      const face = group(door, 0, 0, (q * d) / 2);
      if (q < 0) face.rotation.y = PI;
      for (let i = 0; i < 14; i++) {
        if (f) box(face, lead, 0, 0.2 + i * 0.33, 0.018, w, 0.048, 0.052, 0);
        else box(face, i % 3 ? 0x8e453e : brass, ((i - 6.5) * w) / 14, 2.1, 0.022, 0.035, 4.2, 0.04, 0);
      }
      for (const y of [0.14, 3.54, 4.18]) box(face, band, 0, y, 0.045, w, 0.12, 0.08, 0);
      for (const s of sides) box(face, band, s * (w / 2 - 0.15), 2.13, 0.061, 0.14, 4.19, 0.08, 0);
      hoop(face, band, 0, 1.94, 0.127, 0.91, 0.086);
      cyl(face, dark, 0, 1.94, 0.09, 0.86, 0.12, 0, 36).rotation.x = H;
      hoop(face, red, 0, 1.94, 0.16, 0.68, 0.031);
      box(face, band, 0, 1.94, 0.177, 0.52, 0.52, 0.11, 0).rotation.z = PI / 4;
      const head = group(solid, x, 1.28, z + q * (d / 2 + 0.24));
      if (q < 0) head.rotation.y = PI;
      box(head, f ? lead : plum, 0, 6.32, 0, w, 2.44, 0.14, 0);
      for (const side of sides) {
        for (let j = 0; j < 3; j++) {
          const span = w * (0.34 - 0.066 * j);
          box(head, f ? trim : brass, side * (span * 0.5 + 1.06), 6.6 - j * 0.27, 0.1, span, 0.088, 0.072, 0);
        }
        box(head, band, side * (w / 2 - 0.16), 1.43, 0, 0.18, 5.42, 0.15, 0);
      }
      hoop(head, band, 0, 6.32, 0.115, 0.79, 0.05);
      box(head, f ? trim : brass, 0, 6.32, 0.115, 0.61, 0.61, 0.09, 0).rotation.z = PI / 4;
      box(head, band, 0, 7.53, 0, w + 0.3, 0.1, 0.2, 0);
      box(head, dark, 0, 4.64, 0, w + 0.3, 1, 0.25, 0);
      box(head, band, 0, 5.17, 0, w + 0.43, 0.095, 0.34, 0);
      sign(head, label, 0, 4.66, 0.14, 3.56, 0.74, f ? '#b4ffff' : '#ffe6a3', f ? '#164857' : '#401c45');
    }
    const signal = box(rig, red, x, 5.51, z, w - 0.3, 0.08, d + 0.81, 0);
    batch(door);
    return { id, door, signal, liftHeight };
  });
  const stations = [];
  function terminal({ x, z, y, id, label }, service = false) {
    const g = group(rig, x, y, z);
    g.name = (service ? 'service:' : 'station:') + id;
    const pickup = id === 'key' || id === 'fuse';
    const body = group(g);
    hoop(body, mint, 0, 0.034, 0, 0.65, 0.023).rotation.x = H;
    if (pickup) {
      if (id === 'key') {
        hoop(body, fx.gold, -0.28, 1.18, 0, 0.21, 0.062);
        box(body, fx.gold, 0.17, 1.18, 0, 0.62, 0.103, 0.08, 0);
        for (const n of [0.24, 0.42]) box(body, fx.gold, n, 1.09, 0, 0.095, 0.21, 0.094, 0);
      } else {
        cyl(body, blue, 0, 1.12, 0, 0.152, 0.59, 0);
        for (const s of sides) {
          cyl(body, brass, 0, 1.12 + s * 0.31, 0, 0.193, 0.19, 0);
          box(body, trim, 0, 1.12 + s * 0.45, 0, 0.14, 0.12, 0.087, 0);
        }
      }
      glow(g, accent, 0, 1.22, 0, 1.8, 0.46);
    } else {
      cyl(body, lead, 0, 0.63, 0, 0.08, 1.25, 0, 8);
      box(body, dark, 0, 1.27, 0, 0.7, 0.79, 0.23, 0.012);
      for (const s of sides) {
        box(body, band, s * 0.335, 1.28, 0, 0.058, 0.81, 0.26, 0);
        if (id === 'wires') {
          for (let i = 0; i < 4; i++)
            box(body, [red, blue, lamp, mint][i], (i - 1.5) * 0.136, 1.3, s * 0.124, 0.047, 0.55, 0.055, 0);
        } else if (id === 'west' || id === 'east') {
          box(body, trim, 0, 1.28, s * 0.18, 0.067, 0.38, 0.064, 0).rotation.x = s * 0.47;
          box(body, orange, 0, 1.49, s * 0.26, 0.39, 0.132, 0.11, 0);
        } else {
          box(body, blue, 0, 1.42, s * 0.12, 0.47, 0.23, 0.027, 0);
          for (let i = -1; i <= 1; i++) box(body, lamp, i * 0.13, 1.13, s * 0.13, 0.088, 0.093, 0.044, 0);
        }
      }
    }
    batch(body);
    for (const s of sides)
      sign(g, label || id.toUpperCase(), 0, 1.99, s * 0.018, 1.56, 0.359, '#a8ffe4', '#103641').rotation.y =
        s < 0 ? PI : 0;
    stations.push({ g, id, body, pickup, service });
  }
  for (const a of layout.stations) if (a.id !== 'vault' && a.id !== 'truck') terminal(a);
  for (const d of layout.doors)
    if (['dock', 'express'].includes(d.id))
      terminal(
        { id: d.id === 'dock' ? 'entry' : 'security', x: d.x + 1.23, z: d.z + 1, y: 0, label: 'Access' },
        true
      );
  const vault = layout.stations.find((a) => a.id === 'vault');
  const y0 = layout.solids.find((a) => a.type === 'pedestal')?.h ?? vault.y + 1.15;
  const trophy = group(rig, vault.x, y0, vault.z);
  trophy.name = 'station:vault';
  const gold = group(trophy, 0, 0.08, 0);
  const glass = group(trophy);
  if (f) {
    const silver = kit.toon(0xe4f6ff, { map: tx.metal, rim: true });
    cyl(gold, silver, 0, 0.87, 0, 0.434, 1.4, 0.015, 36);
    for (const y of [0.194, 0.35, 1.36, 1.55]) {
      cyl(gold, trim, 0, y, 0, 0.49, 0.14, 0.009, 36);
      cyl(gold, blue, 0, y, 0, 0.493, 0.045, 0, 36);
    }
    for (let i = 0; i < 8; i++) {
      const strut = group(gold);
      strut.rotation.y = (i * PI) / 4;
      box(strut, blue, 0, 0.85, 0.43, 0.075, 0.85, 0.037, 0);
    }
    cyl(gold, lead, 0, 1.69, 0, 0.29, 0.16, 0, 24);
    cyl(gold, trim, 0, 1.78, 0, 0.34, 0.066, 0, 24);
    for (const s of sides)
      for (const q of sides)
        cyl(
          solid,
          metal,
          vault.x + s * 0.88,
          (y0 + 12.21) / 2,
          vault.z + q * 0.88,
          0.073,
          10 - y0 - 2.21,
          0,
          12
        );
    for (const y of [2.28, 2.57]) {
      cyl(glass, lead, 0, y, 0, 1.49, 0.21, 0, 32);
      cyl(glass, blue, 0, y, 0, 1.51, 0.045, 0, 32);
    }
    mesh(glass, new T.CylinderGeometry(1.34, 1.34, 2.29, 40, 1, true), fx.glass, 0, 1.15, 0, 0);
    for (const q of sides) hoop(glass, blue, 0, 1.16 + q, 0, 1.35, 0.032).rotation.x = H;
    glow(gold, 0x52deff, 0, 0.98, 0, 2.6, 0.41);
  } else {
    const bowl = [
      [0, 0],
      [0.32, 0],
      [0.32, 0.063],
      [0.19, 0.12],
      [0.095, 0.19],
      [0.09, 0.39],
      [0.33, 0.46],
      [0.48, 0.63],
      [0.55, 0.89],
      [0.59, 0.9],
      [0.58, 0.98],
      [0.49, 1],
      [0, 0.94],
    ];
    mesh(
      gold,
      new T.LatheGeometry(
        bowl.map((v) => new T.Vector2(...v)),
        48
      ),
      fx.gold,
      0,
      0,
      0,
      0.014
    );
    for (let i = 0; i < 5; i++) {
      const m = ball(
        gold,
        lit(0xffedb5, 1.72),
        Math.sin(i * 3) * 0.06,
        0.99 + i * 0.119,
        0,
        0.494 - i * 0.089,
        0
      );
      m.scale.y = 0.39 + i * 0.14;
      m.rotation.z = 0.12 * i;
    }
    glow(gold, 0xffbc22, 0, 0.94, 0, 3.82, 0.19);

    mesh(glass, new T.CylinderGeometry(0.97, 0.97, 2.05, 36, 1, true), fx.glass, 0, 1.05, 0, 0);
    for (const y of [0.08, 2.07]) hoop(glass, brass, 0, y, 0, 0.96, 0.036).rotation.x = H;
  }
  const back = group(solid, vault.x, f ? 5.5 : 3.85, layout.north + 0.46);
  cyl(back, dark, 0, 0, 0, 3.64, 0.24, 0, 56).rotation.x = H;
  for (const r of [2.8, 3.42, 3.7]) hoop(back, r === 3.42 ? (f ? blue : lamp) : band, 0, 0, 0.13, r, 0.095);
  for (let i = 0; i < 32; i++) {
    const sp = group(back);
    sp.rotation.z = (i * PI) / 16;
    box(sp, band, 0, 3.08, 0.14, 0.094, 0.36, 0.17, 0);
  }
  sign(back, f ? 'CENTRIFUGE' : 'VANILLA', 0, 1.52, 0.17, 4.1, 0.84, '#fff6b8', '#302641');
  sign(solid, f ? 'PLATINUM' : 'GOLDEN CREAM', vault.x, y0 - 0.51, vault.z + 0.83, 1.5, 0.39);
  const stars = [];
  for (let i = 0; i < 9; i++) {
    const star = group(gold);
    for (const angle of [0, H]) box(star, lamp, 0, 0, 0, 0.031, 0.2, 0.03, 0).rotation.z = angle;
    stars.push(star);
  }

  const cameras = layout.cameras.map(({ x, z, yaw }, i) => {
    const g = group(rig, x, 3.3, z);
    g.rotation.y = -yaw;
    cyl(solid, steel, x, 6.65, z, 0.071, 6.7, 0, 8);
    box(g, trim, 0, 0, 0, 0.62, 0.44, 0.92);
    box(g, dark, 0, 0, -0.48, 0.52, 0.35, 0.18);
    batch(g);
    const lens = ball(g, red, 0, 0, -0.57, 0.14, 0);
    const hood = mesh(g, new T.CylinderGeometry(0.075, 1.53, 5.53, 28, 1, true), fx.cone, 0, -1.47, -2.87, 0);
    hood.rotation.x = 1.02;
    hood.name = 'cone:' + i;
    return { g, lens, hood };
  });
  const bonuses = layout.loot.map(({ type, x, y, z }, i) => {
    const g = group(rig, x, y, z);
    if (type === 'cheese') {
      const shape = new T.Shape();
      shape.moveTo(-0.22, -0.19);
      shape.lineTo(0.26, -0.19);
      shape.lineTo(-0.22, 0.22);
      shape.closePath();
      mesh(
        g,
        new T.ExtrudeGeometry(shape, {
          depth: 0.28,
          bevelSize: 0.02,
          bevelThickness: 0.018,
          bevelSegments: 1,
        }),
        yellow,
        0,
        0,
        -0.16
      );
      for (let s of [-1, 1])
        for (const [u, v] of [
          [-0.135, -0.11],
          [0.065, -0.123],
          [-0.139, 0.07],
        ])
          ball(g, 0xdf740d, u, v, s * 0.146, 0.047, 0);
    } else {
      cyl(g, 0xfef8d5, 0, 0, 0, 0.152, 0.39);
      cyl(g, 0x4ab6cb, 0, 0, 0, 0.157, 0.18);
      cyl(g, 0xfffcd3, 0, 0.205, 0, 0.091, 0.114);
      cyl(g, 0xe73944, 0, 0.28, 0, 0.111, 0.063);
    }
    batch(g);
    g.name = 'loot:' + i;
    glow(g, 0xffbd41, 0, 0, 0, 1.15, 0.47);
    return g;
  });

  // A garage deployment interleaves extra machines in the network arrays.
  // Move each pooled unit to its snapshot, including the changing width.
  const lasers = layout.lasers.map((a, i) => {
    const g = group(beams);
    g.name = 'laser:' + i;
    cyl(g, fx.laser, 0, 0, 0, 0.048, 1, 0, 10).rotation.z = H;
    for (const s of sides) {
      box(g, lead, s * 0.5, 0, 0, 0.043, 0.245, 0.21, 0);
      box(g, red, s * 0.486, 0, 0.074, 0.025, 0.166, 0.126, 0);
    }
    batch(g);
    return g;
  });
  const mist = new T.MeshBasicMaterial({
    map: tx.halo,
    transparent: true,
    color: 0xbceeff,
    opacity: 0.35,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const presses = layout.presses.map(({ x, z, w, d }, i) => {
    const g = group(rig, x, 0, z),
      head = group(g),
      warning = group(g),
      bed = group(g);
    head.name = 'press:' + i;
    warning.name = 'warning:' + i;
    const color = f ? orange : brass;
    box(head, lead, 0, 0.37, 0, w, 0.74, d, 0.012);
    box(head, color, 0, 0.37, 0, w + 0.03, 0.45, d + 0.034, 0);
    box(head, steel, 0, 0.077, 0, w + 0.05, 0.152, d + 0.05, 0);
    box(bed, dark, 0, 0.012, 0, w, 0.026, d, 0);
    for (let u = -w / 2 + 0.24; u < w / 2 - 0.14; u += 0.38) {
      for (const s of sides)
        box(head, dark, u, 0.37, s * (d / 2 + 0.022), 0.175, 0.496, 0.022, 0).rotation.z = -0.49;
      if (f) box(bed, steel, u, 0.032, 0, 0.071, 0.033, d, 0);
    }
    for (const s of sides) {
      const u = s * w * 0.33;
      cyl(head, metal, u, 3.35, 0, 0.23, 5.25, 0, 16);
      cyl(head, trim, u, 0.83, 0, 0.35, 0.23, 0, 16);
      cyl(bed, lead, u, 9.91, 0, 0.42, 10.36, 0, 16);
      for (const y of [4.85, 5.21, 6.7]) cyl(bed, color, u, y, 0, 0.451, 0.16, 0, 16);
      box(head, red, 0, 0.683, (s * d) / 2, w * 0.68, 0.061, 0.031, 0);
      box(bed, color, 0, 0.043, s * d * 0.48, w, 0.038, 0.115, 0);
      box(warning, red, 0, 0.065, s * d * 0.51, w, 0.032, 0.133, 0);
      box(warning, red, (s * w) / 2, 0.065, 0, 0.087, 0.032, d, 0);
      for (const q of sides) cyl(bed, trim, s * w * 0.454, 0.06, q * d * 0.38, 0.12, 0.09, 0, 10);
    }
    batch(head);
    batch(bed);
    batch(warning);
    const steam = group(g);
    for (const s of sides)
      for (const q of sides)
        mesh(steam, new T.PlaneGeometry(1.19, 2.1), mist, s * w * 0.46, 0, q * d * 0.38, 0).rotation.y =
          s * 0.48;
    return { g, head, warning, steam, x, z, w, d };
  });
  const siren = point(0xff143e, 0, 16, 0, 3, -40);
  // The press can be between the centered orbit lens and the player. Cut
  // away its overhead assembly only; keep warning lights and collision live.
  const line = new T.Ray(),
    housing = new T.Box3(),
    intersection = new V();
  function obscures(eye, player, x, z, y, w, d) {
    if (!player || !eye) return false;
    housing.min.set(x - w / 2 - 0.13, y - 0.15, z - d / 2 - 0.13);
    housing.max.set(x + w / 2 + 0.13, y + 0.98, z + d / 2 + 0.13);
    if (housing.containsPoint(eye)) return true;
    line.origin.copy(eye);
    line.direction.set(player.x, player.y + 1.6, player.z).sub(eye);
    const distance = line.direction.lengthSq();
    line.direction.normalize();
    return !!line.intersectBox(housing, intersection) && eye.distanceToSquared(intersection) < distance;
  }

  batch(solid);
  batch(inside);

  for (const { hinge } of hinges) batch(hinge);
  let open = 0,
    lift = 0,
    gateTime = 0,
    rescueId = -1;
  return {
    solid,
    inside,
    beams,
    update(st, t, dt, eye, player) {
      const angle = st.phase === 'truck' || st.phase === 'won' ? 0 : 1.75;
      open = T.MathUtils.damp(open, angle, 6, dt);
      for (let { s, hinge } of hinges) hinge.rotation.y = -s * open;
      map.rotation.y = 0.17 * Math.sin(t * 0.62);
      pin.position.y = 0.49 + 0.058 * Math.sin(t * 3);
      pin.rotation.y = t * 1.6;
      for (const { id, door, liftHeight, signal } of gates) {
        const unlocked = !!st.open?.[id];
        door.position.y = T.MathUtils.damp(door.position.y, unlocked ? liftHeight : 0, 6, dt);
        door.scale.y = Math.max(0.001, 1 - door.position.y / liftHeight);
        door.visible = door.position.y < liftHeight - 0.01;
        signal.material = unlocked ? mint : red;
      }
      for (const { id, g, body, pickup, service } of stations) {
        g.visible = !st.done?.[id] && (!service || st.route === 1);
        if (pickup) {
          body.rotation.y = t * 1.65;
          body.position.y = 0.08 * Math.sin(2 * t);
        }
      }
      trophy.visible = !st.stolen;
      gold.rotation.y = t * 0.66;
      stars.forEach((star, i) => {
        star.position.set(
          Math.sin(3.8 * i) * 0.74,
          0.68 + Math.sin(i * 0.6 + t * 0.67) * 0.79,
          Math.cos(3.8 * i) * 0.66
        );
        star.scale.setScalar(0.18 + Math.pow(Math.cos(i * 13 + t * 2), 6));
        star.rotation.z = t;
      });

      bonuses.forEach((b, i) => {
        b.visible = !st.taken?.includes(i);
        b.rotation.y = t * 1.8 + i;
        b.position.y = (layout.loot[i].y || 0) + 0.48 + 0.09 * Math.sin(t * 3 + i);
      });
      cameras.forEach(({ g, lens, hood }, i) => {
        const c = st.cameras?.[i];
        g.visible = !!c;
        if (!c) return;
        g.rotation.y = -c.yaw;
        lens.material = c.off ? lit(dark) : red;
        hood.visible = !c.off;
      });

      lasers.forEach((g, i) => {
        const a = st.lasers?.[i];
        g.visible = !!a && !a.off;
        if (g.visible) {
          g.position.set(a.x, a.y, a.z);
          g.scale.x = a.w;
        }
      });
      presses.forEach(({ g, head, warning, steam, x, z, w, d }) => {
        const b = st.presses?.find((o) => o.x === x && o.z === z);
        g.visible = !!b;
        if (!b) return;
        head.position.y = b.y;
        head.visible = !obscures(eye, player, x, z, b.y, w, d);
        warning.visible = b.warning;
        steam.visible = b.warning || b.y < 0.35;
        steam.position.y = 0.23 + ((t * 1.72) % 1);
        steam.scale.y = 0.48 + 0.32 * ((t * 1.72) % 1);
      });
      siren.intensity = st.stolen ? 98 * (0.5 + 0.5 * Math.sin(t * 7)) : 0;

      const saved = st.events?.findLast((e) => e.type === 'rescue');
      if (saved && saved.id !== rescueId) {
        rescueId = saved.id;
        gateTime = 1.65;
      }
      gateTime = Math.max(0, gateTime - dt);
      if (gateTime > 0 && !Object.values(st.players).some((p) => p.jailed))
        lift = Math.min(lift + dt * 6, 2.85);
      else lift = Math.max(0, lift - dt * 4);
      gate.position.y = lift;
    },
  };
}
