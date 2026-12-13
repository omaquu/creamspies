import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = THREE.Vector3;
const { sin, cos, PI, sqrt } = Math;
const sides = [-1, 1];
const ink = 0x25172c,
  cream = 0xffe6c6,
  brass = 0xe9933d,
  gold = 0xffd57a;
const pink = 0xf3af9f,
  coral = 0xcf6c71;

function joint(parent, name, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

// Closed cross sections, shared seam vertices. All batch inputs carry normals and UVs.
function surface(cols, rows, point, flip = false) {
  const pos = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= rows; ++j) {
    for (let i = 0; i < cols; ++i) {
      const a = i + j * cols,
        b = ((i + 1) % cols) + j * cols;
      pos.push(...point((i * 2 * PI) / cols, j, j / rows));
      uv.push(i / cols, j / rows);
      if (j === rows) continue;
      if (flip) idx.push(a, a + cols, b, b, a + cols, b + cols);
      else idx.push(a, b, a + cols, b, b + cols, a + cols);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Each row is [height, half width, depth radius, forward shift, lateral shift].
function loft(rows, segments = 24, mapped = false) {
  const mesh = surface(segments, rows.length - 1, (a, i) => {
    const [y, w, d, z = 0, x = 0] = rows[i];
    return [x + w * sin(a), y, z + d * cos(a)];
  });
  // Duplicate the UV seam at the nape, not down the center of the face.
  if (!mapped) return mesh;
  mesh.rotateY(PI);
  const expanded = mesh.toNonIndexed(),
    uv = expanded.attributes.uv;
  for (let i = 0; i < uv.count; ++i) {
    const col = Math.floor(i / 6) % segments;
    if (col === segments - 1 && uv.getX(i) === 0) uv.setX(i, 1);
    uv.setX(i, uv.getX(i) + 0.045);
  }
  expanded.setIndex(Array.from({ length: uv.count }, (_, i) => i));
  return expanded;
}
function ball(x, y, z, w, h = w, d = w, n = 16) {
  return new THREE.SphereGeometry(1, n, Math.ceil(n * 0.65)).scale(w, h, d).translate(x, y, z);
}
function box(x, y, z, w, h, d, r = 0.012) {
  const g = new RoundedBoxGeometry(w, h, d, 1, r).translate(x, y, z);
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
}

// Merge by bone, not by entire actor: rigid animation stays cheap and outlines keep
// a uniform thickness. Dye is per vertex; the kit still owns the lighting recipe.
const paints = new WeakMap();
function painter(kit) {
  const batches = new Map();
  function add(node, g, color, outline = 0, options = {}) {
    if (!batches.has(node)) batches.set(node, new Map());
    const parts = batches.get(node);
    // Limit the palette to detail, limb and silhouette weights.
    if (outline) outline = outline < 0.006 ? 0.0045 : outline < 0.01 ? 0.007 : 0.011;
    const key = `${outline}/${options.rim}/${options.map?.uuid ?? ''}/${options.emissive ?? ''}/${options.emissiveIntensity ?? ''}`;
    if (!parts.has(key)) parts.set(key, { shapes: [], outline, options });
    const rgb = new THREE.Color(),
      attr = new Float32Array(g.attributes.position.count * 3);
    if (typeof color !== 'function') rgb.set(color);
    for (let i = 0; i < attr.length; i += 3) {
      if (typeof color === 'function') rgb.set(color(g.attributes.uv.getY(i / 3)));
      rgb.toArray(attr, i);
    }
    g.setAttribute('color', new THREE.BufferAttribute(attr, 3));
    parts.get(key).shapes.push(g);
  }
  add.finish = () => {
    for (const [node, parts] of batches) {
      for (const { shapes, outline, options } of parts.values()) {
        const source = kit.toon(0xffffff, { rim: true, ...options });
        if (!paints.has(source)) {
          const paint = source.clone();
          paint.vertexColors = true;
          paint.onBeforeCompile = source.onBeforeCompile;
          paint.customProgramCacheKey = source.customProgramCacheKey;
          paints.set(source, paint);
        }
        const mesh = new THREE.Mesh(mergeGeometries(shapes), paints.get(source));
        mesh.castShadow = mesh.receiveShadow = true;
        node.add(mesh);
        if (outline) kit.ink(mesh, outline);
      }
    }
    batches.clear();
  };
  return add;
}

// Tapered locks, whiskers and strokes: loft an elliptical brush along a spline.
function brush(rows, cols = 8, steps = 3) {
  const path = new THREE.CatmullRomCurve3(rows.map(([x, y, z]) => new V(x, y, z)));
  const sections = (rows.length - 1) * steps;
  const frames = [];
  for (let j = 0; j <= sections; ++j) {
    const t = j / sections,
      i = Math.min(rows.length - 2, Math.floor(j / steps));
    const f = j / steps - i;
    const a = rows[i],
      b = rows[i + 1];
    const w = a[3] * (1 - f) + b[3] * f,
      d = (a[4] ?? a[3]) * (1 - f) + (b[4] ?? b[3]) * f;
    const v = path.getTangent(t),
      u = new V(v.y, -v.x, 0).normalize();
    const n = new V().crossVectors(u, v);
    frames.push([path.getPoint(t), u.multiplyScalar(w), n.multiplyScalar(d)]);
  }
  return surface(cols, sections, (angle, j) => {
    const [p, u, n] = frames[j];
    return p.clone().addScaledVector(u, sin(angle)).addScaledVector(n, cos(angle)).toArray();
  });
}
function disk(cx, cy, w, h, z, segments = 28, rings = 5) {
  return surface(segments, rings, (a, i, t) => {
    const x = cx + w * (1 - t) * cos(a),
      y = cy + h * (1 - t) * sin(a);
    return [x, y, z(x, y)];
  });
}
const flat = { rim: false };
const glint = { rim: false, emissive: 0xfffcf4, emissiveIntensity: 0.95 };

function catEye(add, head, s, ginger) {
  const eye = joint(head, 'eye' + s, s * 0.19, -0.013, 0.35);
  eye.scale.x = s;
  // Project the whole painted eye onto one convex almond so its iris never
  // detaches or sinks through the liner during a three-quarter glance.
  const z = (x, y) => {
    const u = x + 0.19;
    return 0.073 - 0.96 * u * u - 0.98 * u ** 4 - 1.65 * x * x - 2.64 * (y - 0.12 * x) ** 2;
  };
  const curve = (a, r) => {
    const u = cos(a) * r,
      v = sin(a) * r;
    return [0.147 * u, (0.1 - 0.039 * u * u) * v + 0.029 * u + 0.008 * u * u];
  };
  add(
    eye,
    surface(44, 9, (a, i, t) => {
      const [x, y] = curve(a, 1 - t);
      return [x, y, z(x, y)];
    }),
    0xfff8ef,
    0,
    flat
  );
  const layer = (x, y, w, h, off, color, options = flat) =>
    add(
      eye,
      disk(x, 0.74 * y, w * 0.84, h * 0.75, (a, b) => z(a, b) + off),
      color,
      0,
      options
    );
  layer(-0.017, 0.001, 0.099, 0.124, 0.0024, 0x103538);
  layer(-0.017, 0.002, 0.089, 0.116, 0.0045, 0x038061);
  layer(-0.017, -0.021, 0.083, 0.091, 0.006, 0x63bf57, {
    rim: false,
    emissive: 0x42eb70,
    emissiveIntensity: 0.23,
  });
  layer(-0.018, -0.047, 0.067, 0.055, 0.0076, 0xb9ff64);
  layer(-0.018, 0.013, 0.062, 0.09, 0.0093, 0x120f24);
  layer(-0.019 - s * 0.039, 0.062, 0.032, 0.034, 0.012, 0xffffff, glint);
  layer(-0.016 + s * 0.032, -0.037, 0.013, 0.015, 0.012, 0xddfffc, glint);
  layer(-0.017 + s * 0.066, -0.043, 0.008, 0.015, 0.012, 0xafffcc);
  for (const sign of sides) {
    const line = [];
    for (let i = 0; i <= 16; ++i) {
      const a = (i / 16) * PI,
        [x, y] = curve(sign * a, 1);
      const r =
        sign > 0 ? 0.004 + 0.013 * Math.pow((1 + cos(a)) / 2, 0.5) : 0.001 + (0.005 * (1 + cos(a))) / 2;
      line.push([x, y, z(x, y) + 0.002, r]);
    }
    add(eye, brush(line, 7, 1), ink, 0, flat);
  }
  if (ginger) {
    eye.rotation.z = s * 0.095;
    return eye;
  }
  for (const k of [0, 1]) {
    const a = 0.138 - k * 0.021,
      b = 0.047 + k * 0.026,
      d = z(a, b);
    add(
      eye,
      brush([
        [a - 0.012, b - 0.012, d + 0.007, 0.01],
        [a + 0.006, b, d, 0.021, 0.013],
        [a + 0.041, b + 0.013, d - 0.011, 0.012],
        [a + 0.069 - 0.012 * k, b + 0.039 + 0.009 * k, d - 0.024, 0],
      ]),
      ink,
      0,
      flat
    );
  }
  return eye;
}

function goggles(add, head, tux) {
  const leather = tux ? 0x202c42 : 0x51302a;
  const glow = { rim: false, emissive: 0x51ff4a, emissiveIntensity: 0.8 };
  const y = tux ? 0 : 0.055;
  const band = loft(
    [
      [y - 0.05, 0.45, 0.363],
      [y - 0.046, 0.462, 0.387],
      [y + 0.044, 0.457, 0.381],
      [y + 0.051, 0.448, 0.361],
    ],
    40
  );
  if (!tux) {
    const p = band.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setY(i, p.getY(i) + p.getZ(i) * 0.23 + 0.01);
      p.setZ(i, Math.min(0.13, p.getZ(i)));
    }
    band.computeVertexNormals();
  }
  add(head, band, leather, 0.006);
  // The clasp and rivets are visible to the chase camera.
  const clasp = tux ? 0x586d84 : 0xb58350;
  const back = tux ? y : y - 0.078;
  add(head, box(0, back, -0.389, 0.155, 0.095, 0.023), clasp, 0.004);
  add(head, box(0, back, -0.405, 0.122, 0.066, 0.015), leather);
  add(head, box(0.031, back, -0.418, 0.085, 0.014, 0.013), tux ? 0x9fe956 : gold);
  for (const s of sides) add(head, ball(s * 0.123, back, -0.374, 0.012, 0.012, 0.007, 10), clasp);
  for (const s of sides) {
    const lens = joint(
      head,
      'lens' + s,
      s * (tux ? 0.187 : 0.221),
      tux ? -0.004 : 0.262,
      tux ? 0.337 : 0.266
    );
    lens.rotation.set(tux ? 0 : -0.49, s * (tux ? 0.39 : 0.51), s * 0.06, 'YXZ');
    const ring = (r, tube, z, color, options, outline = 0) =>
      add(lens, new THREE.TorusGeometry(r, tube, 8, 36).translate(0, 0, z), color, outline, options);
    const lensBody = (r, z, h, color, outline = 0) =>
      add(lens, new THREE.CylinderGeometry(r, r, h, 32).rotateX(PI / 2).translate(0, 0, z), color, outline);
    if (tux) {
      lens.scale.set(1.09, 0.92, 1);
      lensBody(0.172, -0.027, 0.154, 0x13182c, 0.008);
      ring(0.155, 0.022, 0.049, 0x3c4e60);
      ring(0.137, 0.012, 0.066, 0xc3ff56, glow);
      add(lens, ball(0, 0, 0.048, 0.134, 0.134, 0.046, 24), 0x13443a, 0, flat);
      add(lens, ball(-s * 0.011, 0, 0.093, 0.069, 0.093, 0.014, 24), 0x9efe62, 0, glow);
      add(lens, ball(-s * 0.011, 0.007, 0.109, 0.029, 0.068, 0.009), 0x103935, 0, flat);
      add(lens, ball(-0.044, 0.05, 0.118, 0.023, 0.023, 0.007, 12), 0xe9ffdb, 0, glint);
      add(
        lens,
        brush([
          [-0.107, 0.018, 0.079, 0.003],
          [-0.086, 0.072, 0.077, 0.013],
          [-0.038, 0.106, 0.08, 0],
        ]),
        0xb9ffd0,
        0,
        flat
      );
    } else {
      lens.scale.setScalar(0.88);
      lensBody(0.144, -0.027, 0.106, leather, 0.005);
      ring(0.137, 0.017, 0.017, 0xae572d);
      ring(0.124, 0.016, 0.038, brass, undefined, 0.004);
      ring(0.127, 0.0055, 0.054, gold);
      ring(0.107, 0.008, 0.041, 0x452c3c);
      add(
        lens,
        disk(0, 0, 0.105, 0.105, (x, y) => 0.077 - 3.1 * (x * x + y * y), 32, 8),
        0x384f64,
        0,
        flat
      );
      add(
        lens,
        disk(0, -0.038, 0.086, 0.055, (x, y) => 0.079 - 3.1 * (x * x + y * y)),
        0x71949e,
        0,
        flat
      );
      add(
        lens,
        brush([
          [-0.088, -0.018, 0.055, 0],
          [-0.065, 0.024, 0.064, 0.017, 0.007],
          [-0.029, 0.065, 0.066, 0.015, 0.007],
          [0.009, 0.088, 0.055, 0],
        ]),
        0xfff1d7,
        0,
        glint
      );
      add(
        lens,
        brush([
          [-0.036, -0.006, 0.075, 0],
          [-0.008, 0.031, 0.076, 0.006],
          [0.027, 0.058, 0.067, 0],
        ]),
        0xd3f3ff,
        0,
        flat
      );
      add(lens, ball(0.059, -0.042, 0.065, 0.015, 0.015, 0.005, 10), 0xe9ffff, 0, glint);
      add(lens, box(s * 0.158, 0.001, -0.02, 0.04, 0.075, 0.066), brass, 0.005);
      add(lens, ball(s * 0.159, 0, 0.016, 0.011), gold);
    }
    add(head, box(s * 0.427, tux ? y : 0.095, 0.124, 0.044, 0.123, 0.082), tux ? 0x405266 : brass, 0.005);
    add(head, ball(s * 0.45, tux ? y : 0.095, 0.14, 0.012), tux ? 0x81ff63 : gold, 0, tux ? glow : flat);
    if (!tux)
      add(
        head,
        brush([
          [s * 0.442, 0.096, 0.115, 0.045, 0.02],
          [s * 0.397, 0.162, 0.163, 0.044, 0.023],
          [s * 0.323, 0.254, 0.214, 0.037, 0.023],
        ]),
        leather,
        0.006
      );
  }
  add(
    head,
    box(0, tux ? 0 : 0.273, tux ? 0.41 : 0.319, tux ? 0.092 : 0.261, 0.045, 0.044),
    tux ? 0x41556c : brass,
    0.005
  );
}

function quiff(add, head) {
  // The crown runs over the scalp in the YZ plane. Keep its long section
  // transverse as the locks turn over the crest and taper towards the nape.
  const crest = (rows, color) => {
    const path = new THREE.CatmullRomCurve3(rows.map(([x, y, z]) => new V(x, y, z)));
    add(
      head,
      surface(16, 24, (a, i, t) => {
        const p = path.getPoint(t),
          tangent = path.getTangent(t);
        const f = t * (rows.length - 1),
          j = Math.min(rows.length - 2, Math.floor(f));
        const r = THREE.MathUtils.lerp(rows[j][3], rows[j + 1][3], f - j);
        const d = 0.52 * r * cos(a);
        return [p.x + r * sin(a), p.y - tangent.z * d, p.z + tangent.y * d];
      }),
      color,
      0.004
    );
  };
  crest(
    [
      [-0.148, 0.191, 0.265, 0.052],
      [-0.109, 0.337, 0.209, 0.127],
      [0, 0.387, 0.033, 0.158],
      [0.038, 0.357, -0.151, 0.133],
      [0.008, 0.303, -0.23, 0.099],
      [-0.127, 0.192, -0.303, 0],
    ],
    0xe94c79
  );
  crest(
    [
      [-0.093, 0.352, 0.1, 0.067],
      [-0.049, 0.388, -0.049, 0.104],
      [-0.084, 0.344, -0.162, 0.09],
      [-0.165, 0.269, -0.211, 0.066],
      [-0.226, 0.191, -0.265, 0],
    ],
    0xff8598
  );
  const lock = (rows, color) => add(head, brush(rows, 14, 4), color, 0.004);
  lock(
    [
      [-0.146, 0.264, 0.236, 0.046],
      [-0.07, 0.354, 0.21, 0.083, 0.087],
      [0.038, 0.413, 0.121, 0.064, 0.053],
      [0.139, 0.43, 0.061, 0.038],
      [0.224, 0.489, 0.012, 0],
    ],
    0xff758e
  );
  lock(
    [
      [-0.119, 0.31, 0.233, 0.05],
      [-0.057, 0.374, 0.185, 0.068],
      [-0.063, 0.438, 0.116, 0.042],
      [-0.03, 0.509, 0.084, 0],
    ],
    0xfb6588
  );
  lock(
    [
      [-0.131, 0.327, 0.241, 0.069],
      [-0.077, 0.292, 0.337, 0.081, 0.055],
      [0.021, 0.234, 0.392, 0.078, 0.046],
      [0.065, 0.153, 0.411, 0.045, 0.031],
      [0.041, 0.069, 0.418, 0],
    ],
    0xf45d87
  );
  lock(
    [
      [-0.112, 0.337, 0.259, 0.064],
      [-0.05, 0.342, 0.33, 0.058, 0.044],
      [0.041, 0.296, 0.367, 0.051, 0.04],
      [0.105, 0.231, 0.397, 0.028],
      [0.148, 0.217, 0.403, 0],
    ],
    0xff829a
  );
  lock(
    [
      [-0.117, 0.295, 0.296, 0.041],
      [-0.175, 0.197, 0.29, 0.048],
      [-0.259, 0.166, 0.266, 0.036],
      [-0.341, 0.175, 0.24, 0],
    ],
    0xda4069
  );
  add(
    head,
    brush([
      [-0.113, 0.287, 0.382, 0],
      [-0.041, 0.265, 0.42, 0.009, 0.005],
      [0.016, 0.223, 0.44, 0.011, 0.006],
      [0.042, 0.172, 0.447, 0],
    ]),
    0xffbfbb
  );
}

function catHead(add, head, kind, kit) {
  const tux = kind === 1,
    ginger = kind === 2;
  const fur = tux ? 0x25283b : ginger ? 0xff9f3f : pink;
  const muzzle = tux ? 0xf3f4fc : cream;
  add(
    head,
    loft(
      [
        [-0.374, 0, 0],
        [-0.359, 0.093, 0.139],
        [-0.327, 0.172, 0.227],
        [-0.268, 0.279, 0.288],
        [-0.202, 0.376, 0.338],
        [-0.119, 0.44, 0.363],
        [-0.044, 0.453, 0.373],
        [0.036, 0.445, 0.369],
        [0.113, 0.428, 0.354],
        [0.19, 0.39, 0.326],
        [0.265, 0.333, 0.28],
        [0.326, 0.254, 0.22],
        [0.364, 0.158, 0.148],
        [0.38, 0, 0],
      ],
      48,
      ginger
    ),
    ginger ? 0xffffff : tux ? fur : (t) => (t < 0.2 ? cream : t < 0.46 ? 0xffc7aa : pink),
    0.011,
    ginger ? { map: kit.tabby } : {}
  );
  for (const s of sides) {
    add(
      head,
      loft([
        [0.06, 0.146, 0.098, -0.035, s * 0.29],
        [0.19, 0.174, 0.128, -0.041, s * 0.277],
        [0.31, 0.131, 0.103, -0.047, s * 0.325],
        [0.422, 0.076, 0.071, -0.043, s * 0.377],
        [0.505, 0.031, 0.044, -0.044, s * 0.41],
        [0.526, 0.014, 0.02, -0.041, s * 0.419],
        [0.53, 0, 0, -0.041, s * 0.421],
      ]),
      fur,
      0.011
    );
    add(
      head,
      loft([
        [0.188, 0.11, 0.047, 0.064, s * 0.291],
        [0.268, 0.102, 0.048, 0.058, s * 0.322],
        [0.385, 0.054, 0.034, 0.032, s * 0.375],
        [0.464, 0.008, 0.015, 0.011, s * 0.408],
        [0.47, 0, 0, 0.011, s * 0.408],
      ]),
      ginger ? 0x923122 : tux ? 0x5c2b43 : 0xb55d68
    );
    add(
      head,
      loft([
        [0.203, 0.098, 0.032, 0.086, s * 0.296],
        [0.288, 0.082, 0.025, 0.081, s * 0.335],
        [0.37, 0.042, 0.021, 0.055, s * 0.374],
        [0.442, 0, 0, 0.029, s * 0.402],
      ]),
      tux ? 0xe48693 : 0xff9f9e
    );
    // Taper the outer cheek into the jaw instead of stacking slabs of fur.
    add(
      head,
      brush(
        [
          [s * 0.262, -0.183, 0.06, 0.08, 0.134],
          [s * 0.345, -0.155, 0.09, 0.066, 0.106],
          [s * 0.42, -0.144, 0.112, 0.031, 0.045],
          [s * 0.468, -0.117, 0.121, 0],
        ],
        12
      ),
      tux ? muzzle : ginger ? fur : 0xffc1a8,
      0.004
    );
    if (!tux)
      add(
        head,
        brush([
          [s * 0.076, 0.086 - s * 0.012, 0.364, 0.002],
          [s * 0.147, 0.122 + s * 0.012, 0.344, 0.017],
          [s * 0.225, 0.14 + s * 0.015, 0.302, 0.014],
          [s * 0.307, 0.117 + s * 0.012, 0.255, 0],
        ]),
        ginger ? 0x67321e : 0x742f42,
        0,
        flat
      );
    if (!kind)
      for (const k of [0, 1]) {
        add(
          head,
          brush([
            [s * 0.387, -0.095 - k * 0.044, 0.177, 0],
            [s * 0.327, -0.124 - k * 0.039, 0.249, 0.018, 0.011],
            [s * (0.224 + k * 0.024), -0.141 - k * 0.053, 0.317 - k * 0.025, 0],
          ]),
          coral,
          0,
          flat
        );
      }
    if (ginger) {
      add(
        head,
        brush([
          [s * 0.404, -0.06, 0.124, 0.021],
          [s * 0.349, -0.106, 0.227, 0.026, 0.014],
          [s * 0.266, -0.153, 0.29, 0],
        ]),
        0x973b1a
      );
    }
    for (let k = 0; k < 2; k++) {
      add(
        head,
        brush(
          [
            [s * 0.156, -0.178 - 0.031 * k, 0.393, 0.0045],
            [s * 0.316, -0.159 - 0.05 * k, 0.354, 0.004],
            [s * (0.56 - 0.036 * k), -0.139 - 0.126 * k, 0.285, 0.0004],
          ],
          6
        ),
        tux ? 0xfff0d7 : 0x553047,
        0,
        flat
      );
    }
  }
  add(
    head,
    loft(
      [
        [-0.382, 0, 0, 0.154],
        [-0.368, 0.091, 0.126, 0.192],
        [-0.335, 0.134, 0.138, 0.223],
        [-0.289, 0.183, 0.154, 0.248],
        [-0.233, 0.242, 0.157, 0.279],
        [-0.192, 0.224, 0.154, 0.3],
        [-0.157, 0.183, 0.133, 0.319],
        [-0.119, 0.119, 0.098, 0.318],
        [-0.081, 0.069, 0.055, 0.327],
        [-0.052, 0, 0, 0.347],
      ],
      32
    ),
    muzzle
  );
  add(
    head,
    loft(
      [
        [-0.174, 0, 0, 0.458],
        [-0.164, 0.022, 0.012, 0.46],
        [-0.139, 0.054, 0.023, 0.458],
        [-0.123, 0.048, 0.02, 0.454],
        [-0.116, 0.023, 0.013, 0.45],
        [-0.114, 0, 0, 0.448],
      ],
      20
    ),
    0x461e35,
    0,
    flat
  );
  add(head, ball(-0.016, -0.132, 0.481, 0.013, 0.005, 0.003, 8), 0xffb7bf, 0, flat);
  add(
    head,
    brush([
      [0, -0.163, 0.463, 0.005],
      [0, -0.206, 0.455, 0.005],
    ]),
    ink,
    0,
    flat
  );
  add(
    head,
    brush([
      [-0.098, -0.216, 0.428, 0],
      [-0.056, -0.222, 0.442, 0.006],
      [0, -0.206, 0.454, 0.006],
      [0.043, -0.222, 0.444, 0.008],
      [0.091, -0.214, 0.439, 0.007],
      [0.131, -0.18, 0.424, 0.001],
    ]),
    ink,
    0,
    flat
  );
  for (const s of sides) {
    for (const [x, y, z] of [
      [0.101, -0.162, 0.435],
      [0.134, -0.156, 0.416],
      [0.151, -0.178, 0.411],
    ])
      add(head, ball(s * x, y, z, 0.005, 0.004, 0.004, 7), 0x994554, 0, flat);
  }
  if (!ginger) goggles(add, head, tux);
  if (!kind) quiff(add, head);
  if (tux) return [];
  return sides.map((s) => catEye(add, head, s, ginger));
}

// suit, gloves, stitched piping, hardware, paw pads
const outfits = [
  { suit: 0x523b36, panel: 0x705349, glove: 0x392729, seam: 0xbd9370, metal: 0xb1865a, accent: 0x75cdc2 },
  { suit: 0x232737, panel: 0x383e50, glove: 0x111424, seam: 0x8c939e, metal: 0x86a8b7, accent: 0xaaff41 },
  { suit: 0x403b35, panel: 0x70674e, glove: 0x33262b, seam: 0xc49962, metal: brass, accent: 0xff9f21 },
  { suit: 0x243761, panel: 0x385887, glove: 0x141b32, seam: gold, metal: brass, accent: gold },
];

// Closed, chamfered round cuff, button or strap.
function band(y, r, h, depth = r, n = 16) {
  const a = y - h / 2,
    b = y + h / 2,
    lip = Math.min(0.009, h * 0.22);
  return loft(
    [
      [a, 0, 0],
      [a, r - lip, depth - lip],
      [a + lip, r, depth],
      [b - lip, r, depth],
      [b, r - lip, depth - lip],
      [b, 0, 0],
    ],
    n
  );
}
function buckle(add, node, x, y, z, w, h, palette) {
  add(node, box(x, y, z, w, h, 0.032), palette.metal, 0.004);
  add(node, box(x, y, z + 0.016, w - 0.032, h - 0.028, 0.01), palette.glove);
  add(node, box(x + w * 0.16, y, z + 0.024, w * 0.44, 0.013, 0.01), palette.seam);
}
function suit(add, chest, kind, palette) {
  const { suit, panel, glove, seam, metal, accent } = palette;
  const tux = kind === 1,
    big = kind === 2;
  add(
    chest,
    loft([
      [0.515, 0, 0],
      [0.54, 0.165, 0.143],
      [0.607, 0.204, 0.162],
      [0.675, 0.198, 0.148],
      [0.778, 0.161, 0.132],
      [0.873, 0.18, 0.144],
      [0.975, 0.226, 0.166],
      [1.029, 0.226, 0.15],
      [1.076, 0.173, 0.124],
      [1.14, 0.114, 0.103],
      [1.212, 0.104, 0.098],
    ]),
    suit,
    0.011
  );
  add(chest, band(1.129, 0.122, 0.084, 0.118), tux ? 0xf2eee3 : glove, 0.006);
  if (tux) {
    // White shirt, pointed lapels, satin knot and blade above a tailored jacket.
    add(
      chest,
      loft([
        [0.809, 0, 0, 0.153],
        [0.945, 0.096, 0.042, 0.14],
        [1.035, 0.129, 0.05, 0.115],
        [1.138, 0.083, 0.057, 0.083],
      ]),
      0xf7fbf9
    );
    for (const s of sides) {
      add(
        chest,
        brush([
          [s * 0.117, 1.091, 0.081, 0.027, 0.018],
          [s * 0.148, 1.015, 0.122, 0.041, 0.015],
          [s * 0.091, 0.927, 0.151, 0.033, 0.016],
          [s * 0.024, 0.824, 0.147, 0.018, 0.012],
          [-s * 0.018, 0.772, 0.142, 0],
        ]),
        panel,
        0.004
      );
      add(
        chest,
        brush([
          [s * 0.085, 1.133, 0.101, 0.028, 0.012],
          [s * 0.046, 1.082, 0.159, 0.033, 0.012],
          [s * 0.058, 1.026, 0.17, 0],
        ]),
        0xfff9ef,
        0.004
      );
    }
    add(
      chest,
      loft(
        [
          [0.826, 0, 0, 0.163],
          [0.864, 0.036, 0.012, 0.174],
          [0.942, 0.029, 0.013, 0.187],
          [1.04, 0.016, 0.012, 0.172],
          [1.082, 0.037, 0.024, 0.165],
          [1.092, 0, 0, 0.161],
        ],
        12
      ),
      0x10121e,
      0.004
    );
    add(chest, box(0.113, 0.957, 0.16, 0.06, 0.012, 0.015), accent);
  } else {
    add(
      chest,
      brush([
        [0, 0.721, 0.148, 0.004],
        [0, 0.8, 0.137, 0.005],
        [0, 0.967, 0.169, 0.005],
        [0, 1.036, 0.159, 0.006],
        [0, 1.115, 0.12, 0.004],
      ]),
      seam
    );
    add(chest, box(0, 1.067, 0.141, 0.019, 0.04, 0.016), metal);
  }
  if (!tux)
    for (const s of sides) {
      // Straps wrap around the shoulders, including the rear of the figure.
      add(
        chest,
        brush(
          [
            [s * 0.121, 0.712, 0.104, 0.019, 0.012],
            [s * 0.105, 0.856, 0.119, 0.028, 0.018],
            [s * 0.128, 0.972, 0.139, 0.032, 0.018],
            [s * 0.155, 1.065, 0.077, 0.034, 0.022],
            [s * 0.151, 1.089, -0.018, 0.034, 0.02],
            [s * 0.123, 1.01, -0.136, 0.032, 0.023],
            [s * 0.101, 0.773, -0.117, 0.027, 0.014],
          ],
          10
        ),
        big ? panel : suit,
        big ? 0.005 : 0
      );
      add(
        chest,
        brush([
          [s * 0.085, 0.751, 0.117, 0.002],
          [s * 0.073, 0.841, 0.139, 0.004],
          [s * 0.095, 0.958, 0.155, 0.004],
          [s * 0.128, 1.053, 0.111, 0.003],
        ]),
        seam
      );
      if (big) buckle(add, chest, s * 0.12, 0.931, 0.147, 0.075, 0.052, palette);
      if (big) {
        add(chest, box(s * 0.117, 0.83, 0.116, 0.143, 0.138, 0.09, 0.024), panel, 0.006);
        add(chest, box(s * 0.117, 0.87, 0.17, 0.145, 0.05, 0.024), glove, 0.004);
        add(chest, ball(s * 0.117, 0.858, 0.186, 0.012), metal);
      }
    }
  add(chest, band(0.692, 0.211, 0.073, 0.165, 24), glove, 0.007);
  add(chest, band(0.719, 0.213, 0.008, 0.167, 24), panel);
  buckle(add, chest, 0, 0.691, 0.172, 0.108, 0.067, palette);
  for (const s of sides) {
    const pouch = joint(chest, 'pouch' + s, s * 0.19, 0.68, 0.069);
    pouch.rotation.y = 1.18 * s;
    if (!big) pouch.scale.set(0.72, s < 0 ? 0.78 : 0.56, 0.65);
    add(pouch, box(0, 0, 0, 0.118, 0.139, 0.075, 0.016), panel, 0.006);
    add(pouch, box(0, 0.034, 0.037, 0.119, 0.058, 0.027), suit, 0.004);
    add(pouch, ball(0, 0.015, 0.055, 0.014, 0.014, 0.006, 10), metal);
    add(chest, box(s * 0.093, 0.694, 0.148, 0.026, 0.086, 0.035), panel);
  }
  if (!big) {
    // A flat field radio clipped to the back of the belt, not a rucksack.
    add(chest, box(-0.057, 0.718, -0.164, 0.113, 0.111, 0.047), glove, 0.005);
    add(chest, box(-0.057, 0.753, -0.187, 0.108, 0.036, 0.015), panel);
    add(chest, box(-0.082, 0.754, -0.196, 0.024, 0.009, 0.006), accent, 0, flat);
    return;
  }
  add(chest, box(0, 0.916, -0.165, 0.246, 0.264, 0.117, 0.039), glove, 0.008);
  add(chest, box(0, 0.907, -0.229, 0.205, 0.211, 0.04, 0.019), panel, 0.005);
  add(chest, box(0, 0.946, -0.253, 0.156, 0.095, 0.023), glove);
  for (let i = -1; i <= 1; i++) {
    add(chest, box(i * 0.04, 0.944, -0.269, 0.022, 0.046 + i * 0.012, 0.013), accent, 0, flat);
    add(chest, box(0, 0.848 + i * 0.017, -0.25, 0.126, 0.008, 0.01), suit);
  }
}

const up = new V(0, 1, 0),
  delta = new V();
const down = new V(0, -1, 0), flip = new THREE.Quaternion(1, 0, 0, 0);
function span(node, a, b, length, descending = false) {
  delta.subVectors(b, a);
  node.position.copy(a);
  node.scale.y = delta.length() / length;
  // Swing sleeves from -Y: mapping +Y directly to a hanging arm flips
  // the cuff over when the wrist crosses directly under the elbow.
  node.quaternion.setFromUnitVectors(descending ? down : up, delta.normalize());
  if (descending) node.quaternion.multiply(flip);
}
// Equal-length two-link solve. Project the bend direction onto the plane
// normal to the reach, so the planted sole and the grip remain exact targets.
const pole = new V();
function bend(mid, a, b, radius, x, y, z) {
  delta.subVectors(b, a);
  const offset = sqrt(Math.max(0, radius * radius - delta.lengthSq() * 0.25));
  delta.normalize();
  pole.set(x, y, z).addScaledVector(delta, -pole.dot(delta)).normalize();
  mid.lerpVectors(a, b, 0.5).addScaledVector(pole, offset);
}
const { lerp, smoothstep } = THREE.MathUtils;
// Interpolate rig-space targets, not the solved bones. Every frame can be
// sampled independently, including a network correction straight to descent.
function arc(m, launch, apex, catchPose) {
  return lerp(lerp(launch, apex, m.gather), catchPose, m.brace);
}
export function strideLength(low, rope) {
  return lerp(lerp(1.72, 1, low), 1.24, rope);
}
// One cycle is the distance between two plants of the same paw. During
// support it travels backwards at floor speed; a cubic catches up in swing
// with matching endpoint velocities. Forepaws land a quarter cycle later.
function track(out, phase, support, length, lift) {
  const u = phase - Math.floor(phase);
  const f = Math.max(0, (u - support) / (1 - support));
  out.z = length * (support / 2 - u + f * f * (3 - 2 * f));
  out.y = lift * sin(PI * f) ** 2;
}
function leg(add, rig, s, palette, bulk, kind) {
  const { suit, panel, glove, seam, metal } = palette;
  const foot = joint(rig, 'boot' + s),
    shin = joint(rig, 'shin' + s),
    thigh = joint(rig, 'thigh' + s);
  const heavy = kind >= 2;
  foot.scale.set(bulk * (heavy ? 0.95 : 0.81), heavy ? 1 : 0.86, bulk * 0.94);
  shin.scale.x = shin.scale.z = bulk * (heavy ? 1 : 0.91);
  thigh.scale.x = thigh.scale.z = bulk * 1.04;
  add(
    foot,
    loft([
      [0, 0.111, 0.155, 0.038],
      [0.022, 0.122, 0.17, 0.044],
      [0.053, 0.121, 0.17, 0.043],
      [0.066, 0.111, 0.16, 0.038],
      [0.066, 0, 0, 0.038],
    ]),
    ink,
    0.007
  );
  add(
    foot,
    loft([
      [0.044, 0.116, 0.166, 0.044],
      [0.098, 0.114, 0.159, 0.044],
      [0.128, 0.106, 0.14, 0.032],
      [0.142, 0.097, 0.112, 0.013],
      [0.17, 0.09, 0.084],
      [0.19, 0.075, 0.075],
      [0.19, 0, 0],
    ]),
    glove,
    0.007
  );
  add(
    foot,
    brush([
      [-0.102, 0.115, 0.046, 0.006],
      [0, 0.149, 0.092, 0.008],
      [0.102, 0.115, 0.046, 0.006],
    ]),
    panel
  );
  add(foot, band(0.15, 0.102, 0.049, 0.097), panel, 0.004);
  add(foot, box(s * 0.081, 0.153, 0.068, 0.025, 0.026, 0.02), metal);
  add(
    shin,
    loft(
      [
        [-0.048, 0.06, 0.062],
        [0, 0.081, 0.079],
        [0.054, 0.076, 0.074],
        [0.138, 0.098, 0.096, -0.009],
        [0.21, 0.087, 0.085],
        [0.25, 0.044, 0.047],
      ],
      16
    ),
    glove,
    0.007
  );
  add(shin, band(0.17, 0.102, heavy ? 0.044 : 0.022, 0.1), heavy ? panel : glove, 0.004);
  add(shin, ball(0, 0.218, 0.01, 0.086, 0.056, 0.087), suit, 0.006);
  if (heavy) add(shin, ball(0, 0.223, 0.08, 0.061, 0.049, 0.028), glove);
  add(
    thigh,
    loft(
      [
        [-0.038, 0.052, 0.061],
        [0, 0.08, 0.079],
        [0.094, 0.096, 0.094],
        [0.195, 0.112, 0.122],
        [0.253, 0.102, 0.097],
        [0.29, 0.041, 0.043],
      ],
      16
    ),
    suit,
    0.007
  );
  if (heavy || s < 0) {
    add(thigh, band(0.134, 0.109, 0.028, 0.113), glove, 0.004);
    add(thigh, box(s * 0.104, 0.145, 0.018, 0.048, 0.089, 0.098), panel, 0.004);
    add(thigh, box(s * 0.127, 0.164, 0.018, 0.019, 0.034, 0.099), glove);
    add(thigh, ball(s * 0.138, 0.158, 0.018, 0.006, 0.007, 0.01), metal);
  }
  add(
    thigh,
    brush([
      [s * 0.077, 0.026, 0.031, 0.003],
      [s * 0.082, 0.116, 0.04, 0.004],
      [s * 0.091, 0.194, 0.053, 0.004],
    ]),
    seam
  );
  const ankle = new V(),
    knee = new V(),
    hip = new V();
  const footstep = new V(), trail = new V();
  return (pelvis, m) => {
    const { hero, low, gait, cycle, air, walk, phase, forward, sideways } = m;
    hip.set(s * 0.102 * bulk, 0, 0).applyQuaternion(pelvis.quaternion).add(pelvis.position);
    if (kind === 3 || hero) {
      foot.position.set(s * (hero ? 0.264 : 0.16) * bulk,
        hero ? 0 : Math.max(0, s * cos(phase)) ** 2 * gait * 0.17,
        hero ? s * 0.134 : s * walk * 0.264);
    } else {
      track(footstep, cycle + (s < 0 ? 0.5 : 0), lerp(0.47, 0.61, low), m.length, lerp(0.185, 0.087, low));
      const shift = footstep.z * gait;
      foot.position.set(
        s * lerp(0.16, 0.175, low) * bulk + shift * sideways,
        footstep.y * gait,
        -0.607 * low + s * (1 - gait) * 0.072 + shift * forward
      );
      const { rope, climbing, pull } = m;
      foot.position.x = lerp(foot.position.x, s * (0.023 + footstep.y * 0.48), rope);
      foot.position.y = lerp(foot.position.y, 0.25 - s * 0.194 * pull, climbing);
      foot.position.z = lerp(foot.position.z, 0.165 + s * 0.074 * sin(m.ladder), climbing);
    }
    foot.rotation.set(foot.position.y * 0.8 - m.climbing * 0.25,
      s * (hero ? 0.42 : 0.15 - low * 0.08) * (1 - m.rope), 0);
    ankle.copy(foot.position);
    ankle.y += 0.145;
    if (air) {
      // Kick off the trailing toe; the opposite knee leads the gather.
      footstep.set(hip.x + s * arc(m, 0.06, 0.137, 0.087),
        hip.y - arc(m, 0.523 - s * 0.092, 0.234 - s * 0.046, 0.616 - s * 0.022),
        hip.z + arc(m, -0.132 + s * 0.265, -0.067 + s * 0.164, 0.019 + s * 0.106));
      let pitch = arc(m, 0.46 - s * 0.21, 0.59 - s * 0.19, 0.075 - s * 0.056);
      if (low) {
        // A drop keeps the feet under the belly. A pounce pushes both hocks
        // back together and trails the toes until the forelegs turn down.
        const { pounce } = m;
        const drop = lerp(0.247, arc(m, 0.265, 0.115, 0.321), pounce);
        const kick = lerp(0.204, arc(m, 0.655, 0.725, 0.125), pounce);
        trail.set(hip.x + s * 0.067, hip.y - drop + s * 0.022, hip.z - kick + s * 0.013);
        footstep.lerp(trail, low);
        pitch = lerp(pitch, lerp(0.32, arc(m, 1.11, 1.41, 0.29), pounce), low);
      }
      ankle.lerp(footstep, air);
      foot.rotation.x = lerp(foot.rotation.x, pitch, air);
      // Point the toes about the ankle, keeping the boot on the end of the shin.
      foot.position.set(0, -0.145, 0).applyQuaternion(foot.quaternion).add(ankle);
    }
    bend(knee, hip, ankle, 0.38, s * (hero ? 0.45 : 0.14 + 0.74 * low), 0, 1);
    span(shin, ankle, knee, 0.223);
    span(thigh, knee, hip, 0.25);
  };
}
function pointer(add, paw) {
  const pen = joint(paw, 'pointer', -0.022, 0.004, 0.022);
  add(pen, band(0.069, 0.034, 0.35), 0x31304a, 0.005);
  add(pen, band(-0.09, 0.041, 0.044), brass, 0.004);
  for (const y of [0.11, 0.18, 0.214]) add(pen, band(y, 0.038, 0.019), brass);
  add(pen, band(0.253, 0.051, 0.051), 0x523247, 0.005);
  add(pen, band(0.273, 0.053, 0.02), gold);
  add(pen, ball(0, 0.286, 0, 0.037, 0.03, 0.037), 0x51f9ff, 0, { emissive: 0x00caff, emissiveIntensity: 1 });
  add(pen, box(0, 0.143, 0.033, 0.016, 0.034, 0.011), 0x55edf8);
  return pen;
}
function arm(add, rig, s, kind, palette, bulk) {
  const { suit, panel, glove, metal } = palette;
  const upper = joint(rig, 'shoulder' + s),
    lower = joint(rig, 'elbow' + s),
    paw = joint(rig, 'paw' + s);
  const big = kind === 2,
    dog = kind === 3,
    tux = kind === 1;
  const sleeve = tux ? suit : dog ? 0xb47c5b : big ? 0xeb8f39 : 0xf6c29e;
  upper.scale.x = upper.scale.z = lower.scale.x = lower.scale.z = bulk;
  add(
    upper,
    loft(
      [
        [-0.077, 0, 0],
        [-0.051, 0.071, 0.071],
        [0.018, 0.094, 0.094],
        [0.087, 0.082, 0.084],
        [0.151, 0.068, 0.067],
        [0.217, 0.063, 0.062],
        [0.249, 0.032, 0.03],
      ],
      16
    ),
    sleeve,
    0.008
  );
  if (big) {
    add(upper, ball(0, 0.102, 0, 0.094, 0.11, 0.087), sleeve, 0.006);
    add(upper, band(0.081, 0.095, 0.027), 0x9d451e);
    add(upper, band(0.122, 0.094, 0.018), 0x9d451e);
  } else {
    add(
      upper,
      loft(
        [
          [-0.08, 0, 0],
          [-0.054, 0.076, 0.078],
          [0.016, 0.1, 0.1],
          [0.091, 0.091, 0.091],
          [0.112, 0.086, 0.087],
        ],
        16
      ),
      suit,
      0.007
    );
    add(upper, band(0.105, 0.091, 0.014), panel);
  }
  add(upper, ball(0, 0.216, 0, 0.063), sleeve);
  add(
    lower,
    loft(
      [
        [-0.038, 0.043, 0.041],
        [0, 0.066, 0.065],
        [0.081, 0.076, 0.073],
        [0.161, 0.067, 0.067],
        [0.221, 0.061, 0.061],
        [0.25, 0.05, 0.05],
      ],
      16
    ),
    sleeve,
    0.007
  );
  add(lower, band(0.161, 0.073, big ? 0.095 : 0.052), tux ? 0xfaf8ef : glove, 0.005);
  add(lower, band(0.15, 0.074, 0.009), panel);
  add(lower, box(s * 0.071, 0.162, 0, 0.014, 0.023, 0.048), metal);
  paw.scale.setScalar(bulk);
  add(
    paw,
    loft(
      [
        [-0.083, 0, 0],
        [-0.066, 0.05, 0.046],
        [-0.028, 0.064, 0.062],
        [0.041, 0.066, 0.061],
        [0.073, 0.044, 0.043],
        [0.08, 0, 0],
      ],
      16
    ),
    glove,
    0.007
  );
  const tips = tux ? 0xf4eee5 : kind === 0 ? cream : glove;
  for (let i = -1; i <= 1; i++) {
    const reach = 0.049 - 0.005 * Math.abs(i);
    add(paw, ball(0.014 * s, 0.039 * i, reach, 0.047, 0.026, 0.035, 12), glove, 0.004);
    add(paw, ball(-0.009 * s, 0.039 * i, reach + 0.02, 0.031, 0.02, 0.02, 10), tips);
  }
  add(paw, ball(-s * 0.044, 0.038, 0.034, 0.032, 0.041, 0.036, 12), glove, 0.005);
  add(paw, ball(-s * 0.044, 0.036, 0.058, 0.022, 0.026, 0.021, 12), tips);
  const pen = s < 0 && kind !== 3 ? pointer(add, paw) : null;
  const shoulder = new V(), elbow = new V(), reach = new V(), fore = new V();
  return {
    paw, pen,
    pose(pelvis, m) {
      const { hero, aim, low, walk, breath, gait, cycle, air, forward, sideways } = m;
      track(fore, cycle + (s < 0 ? 0.5 : 0) - 0.25, 0.61, 1, 0.079);
      const shift = fore.z * gait;
      shoulder
        .set(s * (dog ? 0.246 : 0.213 - 0.025 * low) * bulk, dog ? 0.671 : 0.476 + 0.114 * low + m.stretch, 0)
        .applyQuaternion(pelvis.quaternion)
        .add(pelvis.position);
      // Slide the shoulder blade over the ribs during extension.
      shoulder.z += low * shift * forward * 0.2;
      shoulder.x += low * shift * sideways * 0.18;
      const p = paw.position;
      paw.rotation.set(0, -s * 0.28, 0);
      if (pen) {
        pen.visible = hero || aim > 0.35;
        pen.position.x = -0.022 + 0.052 * low;
        pen.rotation.x = low * PI / 2;
      }
      if (dog && s < 0) {
        p.set(-0.48, 1.218, 0.371);
        bend(elbow, shoulder, p, 0.35, -0.75, -1, -0.56);
        paw.rotation.set(PI / 2, 0, 0);
      } else if (dog) {
        p.set(0.48, shoulder.y - 0.59 + 0.104 * Math.abs(walk), shoulder.z + 0.112 - walk * 0.276);
        bend(elbow, shoulder, p, 0.35, 0.52, -0.4, -1);
      } else {
        if (hero) {
          if (s < 0) {
            p.set(-0.49 * bulk, 1.385 + breath, 0.382);
            paw.rotation.set(0.06, -0.23, 0.27);
          } else {
            p.set(0.217 * bulk, 0.963 + breath, 0.128);
            paw.rotation.set(0.34, -0.18, -0.68);
          }
        } else {
          const swing = -s * walk;
          p.set(shoulder.x + s * 0.096,
            shoulder.y - 0.505 + swing * swing * 0.115 + swing * 0.078,
            shoulder.z + 0.142 + swing * 0.285);
          paw.rotation.set(0.36 - 0.48 * swing, -s * 0.28, s * 0.13);
          const { rope, climbing, pull, balance, focus, tap, land } = m;
          p.y += breath + land * 0.125;
          p.z += land * 0.108;
          reach.set(shoulder.x + s * 0.16, shoulder.y - 0.35, shoulder.z - 0.39);
          p.lerp(reach, m.coil);
          // Opposite arm leads, then both sweep wide to brake the fall.
          reach.set(shoulder.x + s * arc(m, 0.169, 0.205, 0.475),
            shoulder.y + arc(m, -0.036 - s * 0.242, -0.135 - s * 0.093, -0.147 + s * 0.098),
            shoulder.z + arc(m, 0.087 - s * 0.379, 0.321 - s * 0.054, 0.174));
          p.lerp(reach, air);
          paw.rotation.z = lerp(paw.rotation.z, s * 0.78, air);
          reach.set(shoulder.x + s * 0.527, shoulder.y - 0.092 - s * balance * 0.127,
            shoulder.z + 0.087 - s * walk * 0.085);
          p.lerp(reach, rope);
          paw.rotation.z = lerp(paw.rotation.z, -s * 1.24, rope);
          reach.set(s * 0.21 * bulk, shoulder.y + 0.16 + s * pull * 0.263,
            0.365 - s * 0.072 * sin(m.ladder));
          p.lerp(reach, climbing);
          paw.rotation.x = lerp(paw.rotation.x, 0, climbing);
          reach.set(s < 0 ? 0.01 : 0.132 + 0.026 * tap, 1.137 + breath + (s > 0 ? 0.063 + tap * 0.026 : 0), 0.391);
          p.lerp(reach, focus);
          paw.rotation.z = lerp(paw.rotation.z, -s * 0.91, focus);
          if (s < 0) {
            reach.set(shoulder.x, shoulder.y - 0.028, shoulder.z + 0.563);
            p.lerp(reach, +aim);
            paw.rotation.x = lerp(paw.rotation.x, PI / 2, +aim);
            paw.rotation.y *= 1 - aim;
            paw.rotation.z *= 1 - aim;
          }
          // Turn the gloves palm down; the broadest knuckle is 0.066
          // from the centre. Work in rig space, not bobbing chest space.
          reach.set(s * 0.178 * bulk + shift * sideways, 0.066 * bulk + fore.y * gait,
            0.283 - s * (1 - gait) * 0.064 + shift * forward);
          if (air && low) {
            // Lead with the wrists. Lift clear of the floor, reach past the
            // muzzle, then hinge down to meet the ground before the rear paws.
            fore.set(shoulder.x + s * 0.049,
              lerp(shoulder.y - lerp(0.282, lerp(0.219, 0.105, m.gather), m.pounce) + s * 0.016,
                0.066 * bulk + 0.021 + s * 0.01, m.brace),
              shoulder.z + lerp(0.14, arc(m, 0.332, 0.552, 0.203), m.pounce) - s * 0.013);
            reach.lerp(fore, air);
          }
          p.lerp(reach, low);
          paw.rotation.x *= 1 - low;
          paw.rotation.y *= 1 - low;
          paw.rotation.z = lerp(paw.rotation.z, -s * PI / 2, low);
          reach.subVectors(p, shoulder).clampLength(0, 0.577);
          p.copy(shoulder).add(reach);
        }
        // Keep the elbow pole clear of the wrist line on the backswing.
        const backswing = m.coil + (s > 0 ? air * (1 - m.gather) : 0);
        bend(elbow, shoulder, p, 0.29, s * (hero && s > 0 ? 1.6 : 0.42 - low * 0.54),
          lerp(-1 + 0.92 * backswing, -0.1, low), -0.76);
      }
      span(upper, shoulder, elbow, 0.216, !dog);
      span(lower, elbow, p, 0.23, !dog);
    },
  };
}

function catTail(add, rig, kind) {
  const root = joint(rig, 'tail'),
    tip = joint(root, 'tail-tip', 0.745, 0.128, -0.433);
  const fur = kind === 1 ? 0x232237 : kind === 2 ? 0xff9f37 : 0xf19491;
  const light = kind === 1 ? 0xf4f5ff : cream;
  const thickness = kind === 2 ? 1 : kind === 1 ? 0.64 : 0.79;
  root.scale.set(0.79, 0.83, 1);
  function section(node, points, second) {
    const g = brush(
      points.map(([x, y, z, r]) => [x, y, z, r * thickness]),
      14,
      6
    );
    add(
      node,
      g,
      (t) => {
        if (second && t > 0.5) return light;
        return kind === 2 && ((t > 0.14 && t < 0.32) || (t > 0.61 && t < 0.78)) ? 0x9e4420 : fur;
      },
      0.008
    );
  }
  section(
    root,
    [
      [0, 0, 0, 0.061],
      [0.134, -0.036, -0.207, 0.065],
      [0.384, -0.123, -0.357, 0.07],
      [0.597, -0.106, -0.413, 0.078],
      [0.719, 0.016, -0.433, 0.082],
      [0.745, 0.143, -0.433, 0.084],
    ],
    false
  );
  section(
    tip,
    [
      [0, -0.014, 0, 0.083],
      [0.012, 0.151, 0.01, 0.084],
      [0.064, 0.316, 0.025, 0.089],
      [0.144, 0.421, 0.041, 0.092],
      [0.224, 0.467, 0.056, 0.08],
      [0.289, 0.473, 0.071, 0.042],
      [0.321, 0.47, 0.08, 0],
    ],
    true
  );
  return (pelvis, t, m, fallen) => {
    root.position.copy(pelvis.position);
    root.position.z -= 0.119;
    if (fallen) {
      root.rotation.set(0, -1.02, 0.07);
      tip.rotation.set(0, 0, 0.2);
      return;
    }
    const { hero, low, gait, phase, air, rope, balance, land, climbing } = m;
    const sweep = (0.095 + 0.061 * low) * gait;
    const stream = low + (1 - low) * (air + rope + climbing);
    // A counter-swing at the base reaches the tip after the weight transfer.
    root.rotation.set(
      0.044 * stream + air * arc(m, -0.285 + 0.27 * low, 0.07, 0.46) + 0.16 * m.coil - 0.14 * land,
      (hero ? -0.23 : 0.12 + 0.73 * stream) + 0.21 * sin(2 * t) + sweep * sin(phase - 0.55) -
        rope * balance * 0.47 + air * arc(m, -0.46, -0.18, 0.19),
      0.054 - 0.16 * gait - 0.096 * stream + 0.114 * sin(t * 2.7)
    );
    tip.rotation.set(0.18 * sin(t * 2 - 0.53) - 0.41 * stream - 6 * m.stretch,
      0.11 * sin(t * 2.1 - 0.76) + sweep * sin(phase - 1.4),
      -0.49 * stream + 0.24 * sin(t * 2.7 - 0.84) + sweep * sin(phase - 1.02));
  };
}

function badge(add, node, x, y, z, size) {
  const pin = joint(node, 'shield', x, y, z);
  pin.scale.setScalar(size);
  add(
    pin,
    loft(
      [
        [-0.097, 0, 0],
        [-0.056, 0.061, 0.016],
        [0.011, 0.086, 0.022],
        [0.067, 0.084, 0.022],
        [0.074, 0.039, 0.017],
        [0.099, 0, 0],
      ],
      12
    ),
    brass,
    0.005
  );
  add(pin, ball(0, 0, 0.022, 0.053, 0.054, 0.009, 14), 0x202849);
  const star = surface(
    10,
    1,
    (a, i) => {
      const r = i ? 0 : cos(a * 5) > 0 ? 0.051 : 0.025;
      return [sin(a) * r, cos(a) * r, 0.032 + 0.008 * i];
    },
    true
  );
  add(pin, star, gold);
}
function guardUniform(add, chest, palette) {
  const { suit, panel, glove } = palette;
  add(
    chest,
    loft(
      [
        [0.484, 0, 0],
        [0.536, 0.281, 0.199],
        [0.636, 0.316, 0.242],
        [0.806, 0.331, 0.257],
        [0.955, 0.363, 0.27],
        [1.113, 0.391, 0.281],
        [1.208, 0.379, 0.254],
        [1.279, 0.301, 0.194],
        [1.346, 0.247, 0.173],
        [1.424, 0.19, 0.165],
        [1.453, 0.173, 0.15],
      ],
      28
    ),
    suit,
    0.01
  );
  add(chest, band(0.737, 0.355, 0.11, 0.271, 26), glove, 0.009);
  buckle(add, chest, 0, 0.74, 0.27, 0.15, 0.117, palette);
  add(
    chest,
    brush([
      [0, 1.308, 0.178, 0.076, 0.031],
      [0, 1.207, 0.243, 0.047, 0.03],
      [0, 1.029, 0.288, 0.061, 0.021],
      [0, 0.855, 0.282, 0.076, 0.02],
      [0, 0.807, 0.277, 0],
    ]),
    glove,
    0.006
  );
  for (const s of sides) {
    add(
      chest,
      brush([
        [s * 0.158, 1.312, 0.116, 0.067, 0.028],
        [s * 0.128, 1.239, 0.216, 0.063, 0.021],
        [s * 0.098, 1.141, 0.267, 0],
      ]),
      0xc7d6e1,
      0.004
    );
    add(chest, box(s * 0.202, 0.98, 0.219, 0.164, 0.174, 0.039), panel, 0.006);
    add(chest, box(s * 0.202, 1.031, 0.247, 0.17, 0.065, 0.028), suit, 0.004);
    add(chest, ball(s * 0.202, 1.028, 0.271, 0.016), gold);
    add(chest, box(s * 0.333, 0.724, 0.025, 0.111, 0.163, 0.17, 0.024), glove, 0.006);
    add(chest, box(s * 0.392, 0.76, 0.025, 0.024, 0.056, 0.17), panel);
    add(chest, box(s * 0.343, 1.252, 0, 0.26, 0.061, 0.213), glove, 0.007);
    add(chest, box(s * 0.366, 1.278, 0, 0.12, 0.021, 0.215), brass);
    add(chest, box(s * 0.366, 1.29, 0, 0.085, 0.014, 0.219), panel);
  }
  badge(add, chest, 0.198, 1.134, 0.25, 0.78);
  add(chest, box(0, 1.087, -0.274, 0.41, 0.162, 0.022), glove, 0.006);
  for (const x of [-0.146, -0.073, 0, 0.073, 0.146])
    add(chest, box(x, 1.087, -0.292, 0.04, 0.102, 0.017), x ? panel : gold);
}
function guardHead(add, head) {
  const coat = 0xc18865,
    patch = 0x7f4739,
    white = 0xffe6c6;
  const eyes = [];
  add(
    head,
    loft(
      [
        [-0.39, 0, 0],
        [-0.359, 0.236, 0.21],
        [-0.298, 0.384, 0.296],
        [-0.215, 0.457, 0.344],
        [-0.108, 0.479, 0.364],
        [0.051, 0.445, 0.356],
        [0.173, 0.42, 0.335],
        [0.278, 0.348, 0.306],
        [0.329, 0.216, 0.222],
        [0.35, 0, 0],
      ],
      32
    ),
    coat,
    0.011
  );
  // Square jaw, lower lip and two curled jowls.
  add(head, ball(0, -0.285, 0.211, 0.342, 0.143, 0.221, 24), white, 0.008);
  add(head, ball(0, -0.23, 0.366, 0.323, 0.116, 0.115, 22), 0x401e2a);
  add(head, ball(0, -0.326, 0.369, 0.247, 0.068, 0.091, 22), white);
  add(head, ball(0, 0.098, 0.263, 0.102, 0.246, 0.117, 20), white);
  for (const s of sides) {
    add(
      head,
      brush(
        [
          [s * 0.309, 0.193, 0.015, 0.099, 0.098],
          [s * 0.421, 0.17, 0.055, 0.119, 0.122],
          [s * 0.503, 0.062, 0.141, 0.097, 0.083],
          [s * 0.515, -0.036, 0.205, 0.048, 0.045],
          [s * 0.476, -0.092, 0.228, 0],
        ],
        16
      ),
      patch,
      0.009
    );
    add(head, ball(s * 0.197, 0.052, 0.281, 0.174, 0.168, 0.104, 22), patch);
    const eye = joint(head, 'eye' + s, s * 0.169, 0.034, 0.354);
    eye.rotation.y = s * 0.34;
    add(eye, ball(0, 0, 0, 0.113, 0.105, 0.054, 20), 0xfff8ec, 0.005, flat);
    add(eye, ball(-s * 0.024, -0.008, 0.049, 0.051, 0.071, 0.016), 0xda8030, 0, flat);
    add(eye, ball(-s * 0.027, -0.004, 0.059, 0.038, 0.06, 0.014), ink, 0, flat);
    add(eye, ball(-s * 0.025 - 0.011, 0.016, 0.073, 0.017, 0.017, 0.006, 10), 0xffffff, 0, glint);
    eyes.push(eye);
    add(
      head,
      brush(
        [
          [s * 0.035, 0.077, 0.395, 0.028],
          [s * 0.123, 0.104, 0.412, 0.048, 0.037],
          [s * 0.257, 0.169, 0.341, 0.046, 0.039],
          [s * 0.337, 0.158, 0.264, 0],
        ],
        12
      ),
      0x512d33,
      0.005
    );
    add(
      head,
      brush([
        [s * 0.288, 0.017, 0.337, 0],
        [s * 0.255, -0.048, 0.372, 0.012],
        [s * 0.126, -0.079, 0.383, 0.003],
      ]),
      0x663739,
      0,
      flat
    );
    add(head, ball(s * 0.169, -0.162, 0.343, 0.201, 0.147, 0.165, 24), white, 0.006);
    for (const [x, y, z] of [
      [0.157, -0.147, 0.508],
      [0.213, -0.174, 0.505],
      [0.186, -0.209, 0.501],
      [0.251, -0.137, 0.493],
    ])
      add(head, ball(s * x, y, z, 0.011, 0.01, 0.006, 8), 0x875645, 0, flat);
    add(
      head,
      loft(
        [
          [-0.305, 0.047, 0.024, 0.426, s * 0.247],
          [-0.275, 0.047, 0.03, 0.472, s * 0.242],
          [-0.241, 0.035, 0.022, 0.496, s * 0.238],
          [-0.197, 0, 0, 0.504, s * 0.241],
        ],
        12
      ),
      0xfffdf0,
      0.004
    );
  }
  add(
    head,
    loft(
      [
        [-0.156, 0, 0, 0.459],
        [-0.135, 0.069, 0.056, 0.459],
        [-0.083, 0.134, 0.086, 0.451],
        [-0.02, 0.148, 0.08, 0.431],
        [0.017, 0.09, 0.061, 0.419],
        [0.026, 0, 0, 0.416],
      ],
      22
    ),
    0x2d2330,
    0.006
  );
  for (const s of sides) add(head, ball(s * 0.078, -0.084, 0.521, 0.027, 0.023, 0.01, 12), 0x120e20, 0, flat);
  add(head, ball(-0.033, -0.027, 0.511, 0.038, 0.009, 0.005, 10), 0x9e8d92, 0, flat);
  const cap = joint(head, 'cap', 0, 0.234, -0.025);
  cap.rotation.z = -0.046;
  add(cap, band(0.04, 0.438, 0.149, 0.389, 32), 0x151d3c, 0.009);
  add(cap, band(0.039, 0.441, 0.027, 0.392, 32), brass);
  add(
    cap,
    loft(
      [
        [0.084, 0.397, 0.38],
        [0.123, 0.463, 0.41],
        [0.19, 0.526, 0.462, 0.035],
        [0.254, 0.539, 0.478, 0.041],
        [0.296, 0.48, 0.433, 0.039],
        [0.337, 0.319, 0.313, 0.03],
        [0.355, 0, 0],
      ],
      36
    ),
    0x284476,
    0.011
  );
  add(
    cap,
    loft(
      [
        [0.214, 0.538, 0.474, 0.039],
        [0.226, 0.541, 0.477, 0.039],
        [0.231, 0.538, 0.474, 0.039],
      ],
      36
    ),
    0x5778a5
  );
  add(cap, ball(0, -0.017, 0.324, 0.425, 0.036, 0.25, 32), 0x13182c, 0.008);
  add(
    cap,
    brush(
      [
        [-0.356, -0.024, 0.461, 0],
        [-0.202, -0.025, 0.543, 0.009],
        [0, -0.025, 0.573, 0.009],
        [0.202, -0.025, 0.543, 0.009],
        [0.356, -0.024, 0.461, 0],
      ],
      8,
      5
    ),
    brass
  );
  add(cap, ball(0, 0.176, 0.481, 0.081, 0.099, 0.034, 14), 0x1e2b4a);
  badge(add, cap, 0, 0.192, 0.511, 1.17);
  return eyes;
}
function guardGear(add, head, chest) {
  const cap = head.getObjectByName('cap'),
    helmet = joint(head, 'helmet', 0, 0.19, 0.008);
  // Lacquered steel, rolled brim, safety stripe and brass rivets.
  add(
    helmet,
    loft(
      [
        [-0.036, 0.417, 0.368],
        [0.007, 0.525, 0.46],
        [0.098, 0.507, 0.45],
        [0.219, 0.465, 0.399],
        [0.31, 0.356, 0.309],
        [0.367, 0.21, 0.164],
        [0.386, 0, 0],
      ],
      28
    ),
    0x3c546a,
    0.01
  );
  add(helmet, band(0.009, 0.551, 0.054, 0.47, 28), 0x172237, 0.007);
  add(helmet, band(0.045, 0.524, 0.028, 0.461, 28), 0xff9931);
  add(
    helmet,
    brush(
      [
        [0, 0.067, -0.433, 0.051],
        [0, 0.32, -0.28, 0.054],
        [0, 0.391, 0, 0.056],
        [0, 0.318, 0.288, 0.054],
        [0, 0.062, 0.448, 0.05],
      ],
      8,
      5
    ),
    0xf5a43a,
    0.004
  );
  for (const s of sides)
    for (const a of [0.54, 1.05, 1.56, 2.07, 2.58])
      add(helmet, ball(s * 0.507 * sin(a), 0.103, 0.445 * cos(a), 0.022, 0.023, 0.022, 8), gold);
  badge(add, helmet, 0, 0.143, 0.465, 1);
  const glass = joint(head, 'monocle', 0.17, 0.029, 0.438),
    tie = joint(chest, 'bow-tie', 0, 1.178, 0.32);
  const whiskers = joint(head, 'whiskers', 0, 0, 0.437);
  glass.rotation.y = 0.27;
  add(glass, new THREE.TorusGeometry(0.136, 0.015, 8, 32), gold, 0.004);
  add(
    glass,
    brush([
      [0.127, -0.038, 0, 0.008],
      [0.24, -0.21, -0.055, 0.009],
      [0.291, -0.36, -0.16, 0.007],
      [0.238, -0.43, -0.234, 0.006],
    ]),
    brass
  );
  add(
    glass,
    brush([
      [-0.093, 0.009, 0.006, 0],
      [-0.066, 0.066, 0.006, 0.012],
      [0.001, 0.098, 0.006, 0],
    ]),
    cream,
    0,
    glint
  );
  for (const s of sides) {
    // Swept waxed whiskers, bow wings and tails, braided epaulettes.
    add(
      whiskers,
      brush([
        [0, -0.153, 0.103, 0.015],
        [s * 0.085, -0.177, 0.107, 0.04],
        [s * 0.216, -0.177, 0.105, 0.034],
        [s * 0.325, -0.139, 0.05, 0.021],
        [s * 0.34, -0.087, 0.015, 0],
      ]),
      0x351e2b,
      0.005
    );
    add(
      tie,
      brush([
        [0, 0, 0, 0.032],
        [s * 0.121, 0.007, 0, 0.081, 0.034],
        [s * 0.159, 0.014, 0, 0.09, 0.04],
        [s * 0.172, 0.015, 0, 0],
      ]),
      0x9b1548,
      0.008
    );
    add(
      tie,
      brush([
        [0, 0, 0.045, 0.009],
        [s * 0.104, 0.018, 0.036, 0.008],
        [s * 0.154, 0.044, 0.043, 0],
      ]),
      0xff7094
    );
    add(
      tie,
      brush([
        [0, 0, 0, 0.033],
        [s * 0.059, -0.097, 0, 0.044],
        [s * 0.078, -0.161, -0.005, 0],
      ]),
      0xbf1d4b,
      0.008
    );
    add(tie, ball(s * 0.372, 0.114, -0.313, 0.156, 0.036, 0.129, 12), gold, 0.005);
  }
  add(tie, ball(0, 0, 0.029, 0.052, 0.059, 0.046), brass, 0.005);
  add(tie, ball(0, 0, 0.064, 0.03, 0.039, 0.023), 0xf13766);
  return (armored, butler) => {
    cap.visible = !armored;
    helmet.visible = armored;
    whiskers.visible = glass.visible = tie.visible = butler;
  };
}
function flashlight(add, rig) {
  const lamp = joint(rig, 'flashlight', -0.48, 1.28, 0.63);
  function ring(z, r, h, color, outline = 0, options) {
    add(lamp, band(z, r, h, r, 22).rotateX(PI / 2), color, outline, options);
  }
  ring(-0.227, 0.061, 0.41, 0x151c35, 0.007);
  ring(-0.412, 0.074, 0.053, 0x415270, 0.005);
  ring(-0.092, 0.087, 0.07, 0x364267, 0.005);
  ring(-0.05, 0.112, 0.088, 0x1d2541, 0.008);
  ring(-0.021, 0.116, 0.029, brass);
  ring(-0.002, 0.094, 0.012, 0xfffcdd, 0, { emissive: 0xffe899, emissiveIntensity: 1.55 });
  return lamp;
}

export function createRat(root, kit) {
  const add = painter(kit),
    body = joint(root, 'scurry'),
    head = joint(body, 'rat-head', 0, 0.273, 0.245),
    eyes = joint(head, 'rat-eyes'),
    tail = joint(root, 'rat-tail', 0, 0.14, -0.27),
    feet = [];
  root.name = 'snitch';
  const fur = 0x59446b,
    ear = 0xff8497;
  add(body, ball(0, 0.224, -0.06, 0.233, 0.21, 0.359), fur, 0.007);
  add(body, ball(0, 0.184, 0.128, 0.184, 0.143, 0.193), 0xd6acaf);
  add(head, ball(0, 0, 0, 0.209, 0.179, 0.214), 0x76618c, 0.007);
  add(head, ball(0, -0.055, 0.157, 0.148, 0.11, 0.147), 0xc7a4b9, 0.007);
  add(head, ball(0, -0.031, 0.295, 0.052, 0.045, 0.044), 0xff557e, 0.004);
  for (const s of sides) {
    add(head, ball(s * 0.174, 0.135, -0.076, 0.125, 0.141, 0.064), fur, 0.007);
    add(head, ball(s * 0.177, 0.138, -0.046, 0.096, 0.112, 0.049), ear);
    add(head, ball(s * 0.103, 0.039, 0.159, 0.079, 0.077, 0.046), ink);
    add(eyes, ball(s * 0.104, 0.038, 0.181, 0.059, 0.055, 0.039), 0xff281e, 0, {
      emissive: 0xff290d,
      emissiveIntensity: 2.6,
      rim: false,
    });
    add(head, ball(s * 0.104 - 0.012, 0.048, 0.22, 0.014, 0.021, 0.009, 8), cream, 0, glint);
    add(
      head,
      brush([
        [s * 0.024, 0.074, 0.211, 0.009],
        [s * 0.084, 0.098, 0.195, 0.024],
        [s * 0.196, 0.144, 0.123, 0],
      ]),
      ink
    );
    add(head, box(s * 0.021, -0.141, 0.249, 0.037, 0.074, 0.045, 0.006), cream, 0.004);
    for (const dy of [-0.04, 0.04])
      add(
        head,
        brush([
          [s * 0.067, -0.058, 0.257, 0.006],
          [s * 0.197, -0.049 + dy, 0.25, 0.005],
          [s * 0.329, -0.039 + dy * 1.6, 0.176, 0],
        ]),
        cream
      );
    const foot = joint(root, 'paw-pair');
    feet.push(foot);
    for (const k of sides)
      add(foot, ball(k * s * 0.139, 0.055, k * 0.185, 0.061, 0.05, 0.106, 10), ear, 0.005);
  }
  add(
    tail,
    brush(
      [
        [0, 0, 0, 0.049],
        [0.037, -0.067, -0.243, 0.039],
        [0.222, -0.084, -0.456, 0.029],
        [0.275, -0.051, -0.622, 0.025],
        [0.136, 0.032, -0.809, 0.021],
        [-0.046, 0.135, -0.916, 0.013],
        [-0.096, 0.228, -0.945, 0],
      ],
      9,
      5
    ),
    ear,
    0.005
  );
  add.finish();
  return (t, squeal) => {
    const run = t * (squeal ? 26 : 19);
    body.position.y = 0.028 * Math.abs(sin(run));
    body.rotation.y = 0.095 * sin(run);
    head.rotation.set((squeal ? -0.48 : -0.08) + 0.057 * cos(run), 0.16 * sin(t * 6), 0.084 * sin(run * 0.5));
    tail.rotation.y = 0.38 * sin(run * 0.44);
    feet.forEach((f, i) =>
      f.position.set(0, 0.062 * Math.max(0, cos(run + i * PI)), 0.083 * sin(run + i * PI))
    );
  };
}

export function createDrone(root, kit) {
  const add = painter(kit),
    shell = joint(root, 'shell'),
    eye = joint(shell, 'scanner'),
    rotors = [];
  root.name = 'drone';
  const navy = 0x202542,
    enamel = 0xff9f28,
    steel = 0x8292ae;
  add(shell, ball(0, 0, 0, 0.42, 0.29, 0.444), enamel, 0.011);
  add(shell, ball(0, -0.076, 0, 0.43, 0.237, 0.457), navy, 0.011);
  add(shell, band(-0.223, 0.321, 0.074, 0.315), steel, 0.007);
  add(shell, band(-0.279, 0.251, 0.078, 0.251), navy, 0.007);
  add(shell, new THREE.TorusGeometry(0.178, 0.033, 8, 24).translate(0, 0.01, 0.421), navy, 0.007);
  const lit = { emissive: 0xff391c, emissiveIntensity: 2, rim: false };
  add(eye, ball(0, 0.011, 0.425, 0.145, 0.145, 0.074), 0xff1122, 0, lit);
  add(eye, ball(0, 0.014, 0.489, 0.05, 0.101, 0.027), ink);
  add(eye, ball(0, -0.318, 0, 0.22, 0.076, 0.22), 0xffde6b, 0, { ...lit, emissive: 0xffaf37 });
  for (const s of sides) {
    const x = s * 0.775;
    add(shell, box(s * 0.506, 0.016, 0, 0.56, 0.117, 0.19), steel, 0.007);
    add(
      shell,
      new THREE.TorusGeometry(0.377, 0.052, 8, 32).rotateX(PI / 2).translate(x, 0.099, 0),
      navy,
      0.007
    );
    add(shell, new THREE.TorusGeometry(0.377, 0.019, 6, 32).rotateX(PI / 2).translate(x, 0.142, 0), enamel);
    add(shell, band(0.064, 0.101, 0.213, 0.101).translate(x, 0, 0), navy, 0.007);
    add(eye, ball(x, 0.174, 0, 0.059, 0.03, 0.059), 0xff4a21, 0, lit);
    const rotor = joint(shell, 'rotor', x, 0.115, 0);
    rotors.push(rotor);
    for (let i = 0; i < 3; i++) {
      const a = (i * PI * 2) / 3;
      add(rotor, box(0.186, 0, 0, 0.266, 0.027, 0.077).rotateY(a), steel);
      add(rotor, box(0.294, 0.001, 0, 0.04, 0.031, 0.081).rotateY(a), cream);
    }
    add(shell, box(s * 0.286, 0.076, -0.333, 0.04, 0.275, 0.198).rotateX(0.27), navy, 0.007);
    for (let i = 0; i < 3; i++)
      add(
        shell,
        box(s * (0.19 + i * 0.04), 0.178, 0.269 - i * 0.037, 0.022, 0.044, 0.138).rotateY(s * 0.08),
        navy
      );
  }
  add.finish();
  return (t, on) => {
    eye.visible = on;
    shell.position.y = 0.068 * sin(t * 3);
    shell.rotation.z = on ? 0.055 * sin(t * 4) : 0.25;
    rotors.forEach((r, i) => (r.rotation.y = on ? t * 33 * sides[i] : 0));
  };
}

export function createActor(kind, kit) {
  const actor = new THREE.Group();
  actor.name = ['Roxie', 'Tux', 'Ginger', 'Security'][kind];
  const add = painter(kit),
    palette = outfits[kind];
  const rig = joint(actor, 'rig');
  const pelvis = joint(rig, 'pelvis');
  const chest = joint(pelvis, 'torso', 0, -0.619, 0);
  const dog = kind === 3;
  const head = joint(chest, 'head', 0, dog ? 1.725 : 1.49, 0.027);
  // Keep the sculpt, optics and speech sockets in one local face space.
  head.scale.setScalar(dog ? 0.687 : 0.61);
  const eyes = dog ? guardHead(add, head) : catHead(add, head, kind, kit);
  const lids = joint(head, 'closed-eyes');
  if (eyes.length)
    for (const s of sides) {
      const line = dog
        ? [
            [s * 0.095, 0.038, 0.391, 0],
            [s * 0.17, 0.018, 0.4, 0.014],
            [s * 0.25, 0.052, 0.361, 0],
          ]
        : [
            [s * 0.044, -0.046, 0.382, 0],
            [s * 0.118, -0.018, 0.371, 0.011],
            [s * 0.206, -0.02, 0.345, 0.015],
            [s * 0.296, -0.043, 0.292, 0.012],
            [s * 0.36, -0.024, 0.244, 0],
          ];
      add(lids, brush(line), ink, 0, flat);
    }
  const mouth = dog ? null : joint(head, 'mouth', 0, -0.214, 0.451);
  if (mouth) {
    // Pivot at the smile; the tongue rides the lower edge as the jaw drops.
    add(mouth, ball(0, -0.025, -0.006, 0.061, 0.034, 0.013), 0x471732, 0, flat);
    add(mouth, ball(0.003, -0.042, 0.002, 0.037, 0.014, 0.006, 12), 0xff6685, 0, flat);
  }
  const bulk = dog ? 1.54 : kind === 2 ? 1.19 : kind === 1 ? 0.9 : 0.96;
  // Stretch above the hip, keeping the belt and all uniform pins together.
  const clothes = joint(chest, 'outfit');
  clothes.scale.set(dog ? 1 : bulk, dog ? 1.21 : 1.24, dog ? 1 : sqrt(bulk));
  clothes.position.y = 0.619 * (1 - clothes.scale.y);
  if (dog) guardUniform(add, clothes, palette);
  else suit(add, clothes, kind, palette);
  const gear = dog ? guardGear(add, head, clothes) : null;
  const tail = dog ? null : catTail(add, rig, kind);
  const legs = sides.map((s) => leg(add, rig, s, palette, bulk, kind));
  const arms = sides.map((s) => arm(add, rig, s, kind, palette, bulk));
  const hand = dog ? flashlight(add, rig) : joint(arms[0].paw, 'hand', 0, 0, 0.088);
  const motion = {}, inverse = new THREE.Quaternion();
  add.finish();
  function pose(
    t,
    {
      moving = false,
      crouch = false,
      cycle = t * (crouch ? 2 : 2.45),
      forward = 1,
      sideways = 0,
      jump = false,
      pounce = 0,
      windup = 0,
      vy = 0,
      flightPhase = 0.5 - vy / 15,
      land = 0,
      accel = 0,
      rope = 0,
      climbing = 0,
      climbCycle = cycle,
      shadow = 0,
      scout = 0,
      hack = 0,
      aim = false,
      hero = false,
      fallen = false,
      voice = 0,
      look = 0,
      helmet = false,
      butler = false,
      raise = 0,
      sleep = false,
      rush = false,
    } = {}
  ) {
    rig.rotation.x = fallen ? -PI / 2 : 0;
    rig.position.set(0, fallen ? (dog ? 0.314 : kind === 2 ? 0.307 : 0.266) : 0, fallen ? 1 : 0);
    if (fallen) moving = jump = hero = aim = crouch = false;
    if (dog) hero = aim = false;
    const free = dog || hero || fallen ? 0 : (1 - rope) * (1 - climbing);
    const low = +crouch * free;
    land *= free;
    const ladder = 2 * PI * climbCycle, pull = cos(ladder);
    const balance = sin(2.94 * t) + 0.28 * sin(t * 5.43);
    const focus = Math.min(1, hack + scout), tap = sin(t * (14 + 5 * hack));
    // On contact vy resets before the damped jump blend reaches zero. Keep
    // the residual pose on its landing key instead of flashing back to apex.
    const air = +jump * free * (1 - smoothstep(land, 0, 0.32));
    motion.gather = smoothstep(flightPhase, 0.09, 0.5);
    motion.brace = land > 0 ? 1 : smoothstep(flightPhase, 0.52, 0.96);
    const stretch = air * low * pounce * arc(motion, 0.043, 0.076, 0.012);
    const coil = windup * free * (1 - air) * (1 - land);
    const gait = hero ? 0 : +moving * (1 - air) * (1 - coil) * (1 - land);
    const phase = dog ? t * (rush ? 13 : 8.6) : cycle * 2 * PI;
    const walk = gait * (dog ? sin(phase) : cos(phase + 0.14) * forward);
    const breath = 0.012 * sin(t * 2.85);
    const bob = dog ? gait * 0.043 * (Math.abs(cos(phase)) - 1) :
      -gait * lerp(0.077 + 0.028 * cos(phase * 2), 0.009 * cos(phase * 2), low);
    const load = 0.19 * land + air * arc(motion, -0.034, 0.12, 0.025);
    const idle = dog || hero || fallen ? 0 : (1 - gait) * (1 - air) * sin(t * 1.47);
    const upright = 0.19 * gait * forward + air * arc(motion, 0.13, 0.43, 0.09) + 0.4 * land +
      0.121 * accel * forward + 0.084 * focus + 0.112 * climbing + 0.049 * shadow + idle * 0.018;
    const prowl = 1.55 + 0.026 * gait * sin(phase * 2) + idle * 0.012 +
      air * arc(motion, -0.435 * pounce, 0, 0.263) + 0.163 * land;
    const lean = dog ? gait * 0.12 : lerp(upright + 0.51 * coil, prowl, low);
    const twist = hero ? 0.52 : walk * lerp(0.134, 0.054, low) + 0.085 * climbing * pull + idle * 0.028 +
      air * (1 - low) * arc(motion, 0.22, 0.085, -0.115);
    // At impact the shoulders dip further than the hips. Carry weight over
    // the planted gloves instead of swinging the pelvis back as in a squat.
    const haunch = 0.508 - 0.021 * shadow + air * arc(motion, 0.075, 0.105, 0.14) - 0.09 * land;
    const hipHeight = dog ? 0.82 : lerp(0.862 - load - 0.046 * climbing - 0.042 * shadow, haunch, low);
    pelvis.position.set(hero ? 0.035 : 0.022 * walk + 0.018 * idle + 0.047 * balance * rope,
      hipHeight + bob + breath * (1 - gait * 0.78) - coil * lerp(0.226, 0.157, low),
      -0.35 * low + lerp(-0.081, 0.041, low) * land - 0.086 * climbing - 0.115 * coil);
    pelvis.rotation.set(lean, twist, hero ? 0.065 : 0.032 * walk - 0.127 * sideways * gait + 0.11 * balance * rope, 'YXZ');
    if (!dog) {
      clothes.scale.y = 1.24 + 0.211 * low + 2 * stretch;
      clothes.position.y = 0.619 * (1 - clothes.scale.y);
      head.position.set(0, 1.49 + 0.025 * low + stretch, 0.027 - 0.182 * low);
    }
    // Stabilise the gaze in rig space even with the spine nearly horizontal.
    const gaze = 0.24 * lean * (1 - low) + air * arc(motion, -0.125, 0, 0.205);
    head.rotation.set(gaze + 0.022 * sin(2 * t) + 0.33 * focus - 0.31 * climbing + 0.144 * rope,
      look + 0.044 * sin(t * 1.6), (hero ? -0.085 : 0) + 0.019 * sin(t * 2), 'YXZ');
    head.quaternion.premultiply(inverse.copy(pelvis.quaternion).invert());
    if (dog) {
      gear(helmet, butler);
      head.rotation.x += sleep ? 0.32 + 0.055 * sin(t * 3) : -raise * 0.53;
      // Pivot the torch around the palm, not the lens.
      hand.rotation.x = -raise;
      hand.position.set(-0.48, 1.28 + 0.259 * sin(raise), 0.371 + 0.259 * cos(raise));
    }
    const openness = fallen || sleep ? 0.05 : Math.min(1, 0.05 + Math.abs(((t + 0.95) % 4.1) - 4.01) * 13);
    lids.visible = openness < 0.36;
    for (const eye of eyes) {
      eye.scale.y = openness * (kind === 2 ? 0.87 : 1);
      eye.visible = !lids.visible;
    }
    Object.assign(motion, { hero, aim, gait, cycle, low, air, phase, breath, forward, sideways,
      land, rope, balance, climbing, ladder, pull, focus, tap, coil, pounce, stretch,
      walk: walk + (!dog && !fallen ? 0.26 * (1 - gait) + 0.068 * idle : 0), length: strideLength(low, rope) });
    for (const step of legs) step(pelvis, motion);
    for (const arm of arms) arm.pose(pelvis, motion);
    if (!dog) {
      const speech = Math.min(1, voice * 5);
      mouth.visible =
        !fallen && (speech > 0.08 || air > 0.45 || (gait > 0.6 && low < 0.15) || (hero && sin(t * 1.7) > 0.7));
      mouth.scale.set(
        0.83 + 0.12 * cos(t * 13),
        speech > 0.08
          ? 0.24 + speech * (0.55 + 0.33 * sin(t * 24))
          : air > 0.45
            ? 1
            : 0.45 + 0.16 * cos(t * (moving ? 9 : 4)),
        1
      );
      const pen = arms[0].pen;
      if (pen.visible) hand.position.set(0, 0.316, 0).applyQuaternion(pen.quaternion).add(pen.position);
      else hand.position.set(0, 0, 0.088);
      tail(pelvis, t, motion, fallen);
    }
  }
  Object.assign(actor.userData, { pose, hand });
  pose(0);
  return actor;
}
