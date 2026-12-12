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
const pink = 0xff84b7,
  coral = 0xe84888;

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
  const eye = joint(head, 'eye' + s, s * 0.19, -0.03, 0.35);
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
    return [0.154 * u, (0.135 - 0.017 * Math.abs(u)) * v + 0.026 * u + 0.009 * u * u];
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
      disk(x, y, w, h, (a, b) => z(a, b) + off),
      color,
      0,
      options
    );
  layer(-0.017, 0.001, 0.099, 0.124, 0.0024, 0x103538);
  layer(-0.017, 0.002, 0.089, 0.116, 0.0045, 0x038061);
  layer(-0.017, -0.021, 0.083, 0.091, 0.006, 0x35de6e, {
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
        sign > 0 ? 0.004 + 0.014 * Math.pow((1 + cos(a)) / 2, 0.5) : 0.001 + (0.005 * (1 + cos(a))) / 2;
      line.push([x, y, z(x, y) + 0.002, r]);
    }
    add(eye, brush(line, 7, 1), ink, 0, flat);
  }
  if (ginger) {
    eye.scale.y = 0.87;
    eye.rotation.z = s * 0.095;
    return eye;
  }
  for (const k of [0, 1]) {
    const a = 0.142 - k * 0.023,
      b = 0.053 + k * 0.036,
      d = z(a, b);
    add(
      eye,
      brush([
        [a - 0.012, b - 0.012, d + 0.007, 0.01],
        [a + 0.006, b, d, 0.021, 0.013],
        [a + 0.041, b + 0.013, d - 0.011, 0.012],
        [a + 0.074 - 0.012 * k, b + 0.043 + 0.009 * k, d - 0.024, 0],
      ]),
      ink,
      0,
      flat
    );
  }
  return eye;
}

function goggles(add, head, tux) {
  const leather = tux ? 0x202c42 : 0x623328;
  const glow = { rim: false, emissive: 0x51ff4a, emissiveIntensity: 0.8 };
  const y = tux ? 0 : 0.154;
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
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.min(0.13, p.getZ(i)));
    band.computeVertexNormals();
  }
  add(head, band, leather, 0.006);
  // The clasp and rivets are visible to the chase camera.
  const clasp = tux ? 0x586d84 : brass;
  add(head, box(0, y, -0.389, 0.155, 0.095, 0.023), clasp, 0.004);
  add(head, box(0, y, -0.405, 0.122, 0.066, 0.015), leather);
  add(head, box(0.031, y, -0.418, 0.085, 0.014, 0.013), tux ? 0x9fe956 : gold);
  for (const s of sides) add(head, ball(s * 0.123, y, -0.374, 0.012, 0.012, 0.007, 10), clasp);
  for (const s of sides) {
    const lens = joint(head, 'lens' + s, s * (tux ? 0.187 : 0.164), tux ? -0.004 : 0.3, tux ? 0.337 : 0.305);
    lens.rotation.set(tux ? 0 : -0.49, s * (tux ? 0.39 : 0.29), s * 0.06, 'YXZ');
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
      lensBody(0.144, -0.027, 0.106, leather, 0.005);
      ring(0.137, 0.017, 0.017, 0xae572d);
      ring(0.124, 0.016, 0.038, brass, undefined, 0.004);
      ring(0.127, 0.0055, 0.054, gold);
      ring(0.107, 0.008, 0.041, 0x452c3c);
      add(
        lens,
        disk(0, 0, 0.105, 0.105, (x, y) => 0.077 - 3.1 * (x * x + y * y), 32, 8),
        0x1467a3,
        0,
        flat
      );
      add(
        lens,
        disk(0, -0.038, 0.086, 0.055, (x, y) => 0.079 - 3.1 * (x * x + y * y)),
        0x35bae6,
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
        0xbaf8ff,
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
        0x85e8ff,
        0,
        flat
      );
      add(lens, ball(0.059, -0.042, 0.065, 0.015, 0.015, 0.005, 10), 0xe9ffff, 0, glint);
      add(lens, box(s * 0.158, 0.001, -0.02, 0.04, 0.075, 0.066), brass, 0.005);
      add(lens, ball(s * 0.159, 0, 0.016, 0.011), gold);
    }
    add(head, box(s * 0.427, y, 0.124, 0.044, 0.123, 0.082), tux ? 0x405266 : brass, 0.005);
    add(head, ball(s * 0.45, y, 0.14, 0.012), tux ? 0x81ff63 : gold, 0, tux ? glow : flat);
    if (!tux)
      add(
        head,
        brush([
          [s * 0.442, y, 0.115, 0.045, 0.02],
          [s * 0.383, 0.217, 0.168, 0.044, 0.023],
          [s * 0.296, 0.284, 0.228, 0.037, 0.023],
        ]),
        leather,
        0.006
      );
  }
  add(head, box(0, tux ? 0 : 0.308, tux ? 0.41 : 0.359, 0.092, 0.045, 0.044), tux ? 0x41556c : brass, 0.005);
}

function quiff(add, head) {
  // Long sweeps tucked UNDER the goggles; the curled ends frame the brows.
  const lock = (rows, color) => add(head, brush(rows, 14, 4), color, 0.004);
  lock(
    [
      [-0.244, 0.253, 0.225, 0.053],
      [-0.19, 0.224, 0.321, 0.073, 0.04],
      [-0.082, 0.16, 0.359, 0.059, 0.037],
      [0.018, 0.11, 0.375, 0.029, 0.024],
      [0.072, 0.053, 0.379, 0],
    ],
    0xfa548d
  );
  lock(
    [
      [-0.168, 0.296, 0.24, 0.062],
      [-0.075, 0.218, 0.323, 0.064, 0.042],
      [0.037, 0.181, 0.358, 0.043, 0.029],
      [0.092, 0.118, 0.36, 0],
    ],
    0xff7da7
  );
  lock(
    [
      [-0.237, 0.251, 0.212, 0.058],
      [-0.316, 0.19, 0.207, 0.061],
      [-0.38, 0.127, 0.208, 0.045],
      [-0.412, 0.067, 0.194, 0],
    ],
    0xff649d
  );
  lock(
    [
      [0.216, 0.223, 0.23, 0.06],
      [0.304, 0.193, 0.221, 0.067],
      [0.371, 0.14, 0.2, 0.04],
      [0.402, 0.065, 0.202, 0],
    ],
    0xfc659c
  );
  add(
    head,
    brush([
      [-0.163, 0.223, 0.364, 0],
      [-0.102, 0.182, 0.399, 0.009, 0.005],
      [-0.055, 0.16, 0.405, 0],
    ]),
    0xffbdcb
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
        [-0.345, 0, 0],
        [-0.339, 0.109, 0.132],
        [-0.31, 0.224, 0.226],
        [-0.265, 0.314, 0.288],
        [-0.204, 0.39, 0.335],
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
    ginger ? 0xffffff : fur,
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
      ginger ? 0x923122 : tux ? 0x5c2b43 : 0xc5356e
    );
    add(
      head,
      loft([
        [0.203, 0.098, 0.032, 0.086, s * 0.296],
        [0.288, 0.082, 0.025, 0.081, s * 0.335],
        [0.37, 0.042, 0.021, 0.055, s * 0.374],
        [0.442, 0, 0, 0.029, s * 0.402],
      ]),
      tux ? 0xe48693 : 0xffac99
    );
    for (let k = 0; k < 2; k++) {
      add(
        head,
        brush(
          [
            [s * 0.278, -0.111 - 0.048 * k, 0.007, 0.112, 0.207],
            [s * 0.38, -0.124 - 0.057 * k, 0.026, 0.089, 0.159],
            [s * 0.47, -0.115 - 0.098 * k, 0.067, 0.055, 0.089],
            [s * (0.547 - 0.04 * k), -0.065 - 0.16 * k, 0.078, 0],
          ],
          14
        ),
        tux || (ginger && k) ? muzzle : fur,
        0.008
      );
    }
    add(
      head,
      brush([
        [s * 0.08, 0.125, 0.35, 0.001],
        [s * 0.159, 0.155 + s * 0.009, 0.31, 0.018],
        [s * 0.24, 0.167 + s * 0.009, 0.273, 0.011],
        [s * 0.302, 0.146 + s * 0.008, 0.236, 0],
      ]),
      ginger ? 0x793222 : tux ? 0x8787aa : 0x7d244b,
      0,
      flat
    );
    if (!kind) add(head, ball(s * 0.268, -0.142, 0.286, 0.061, 0.025, 0.021), coral);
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
            [s * 0.17, -0.178 - 0.031 * k, 0.361, 0.0045],
            [s * 0.316, -0.159 - 0.05 * k, 0.324, 0.004],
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
        [-0.342, 0, 0, 0.12],
        [-0.322, 0.122, 0.138, 0.164],
        [-0.293, 0.189, 0.167, 0.178],
        [-0.257, 0.228, 0.166, 0.211],
        [-0.21, 0.261, 0.146, 0.254],
        [-0.179, 0.239, 0.129, 0.286],
        [-0.145, 0.195, 0.118, 0.294],
        [-0.12, 0.114, 0.087, 0.309],
        [-0.098, 0.075, 0.059, 0.314],
        [-0.082, 0, 0, 0.337],
      ],
      32
    ),
    muzzle
  );
  add(
    head,
    loft(
      [
        [-0.162, 0, 0, 0.419],
        [-0.153, 0.021, 0.012, 0.421],
        [-0.127, 0.051, 0.023, 0.421],
        [-0.113, 0.048, 0.019, 0.423],
        [-0.107, 0.023, 0.013, 0.424],
        [-0.105, 0, 0, 0.423],
      ],
      20
    ),
    0x461e35,
    0,
    flat
  );
  add(head, ball(-0.016, -0.119, 0.444, 0.013, 0.005, 0.003, 8), 0xffb7bf, 0, flat);
  add(
    head,
    brush([
      [0, -0.153, 0.426, 0.004],
      [0, -0.189, 0.416, 0.004],
    ]),
    ink,
    0,
    flat
  );
  add(
    head,
    brush([
      [-0.09, -0.203, 0.401, 0],
      [-0.055, -0.207, 0.409, 0.006],
      [0, -0.188, 0.415, 0.006],
      [0.04, -0.208, 0.41, 0.007],
      [0.09, -0.205, 0.4, 0.007],
      [0.129, -0.174, 0.397, 0.001],
    ]),
    ink,
    0,
    flat
  );
  for (const s of sides) {
    for (const [x, y, z] of [
      [0.101, -0.162, 0.409],
      [0.134, -0.156, 0.395],
      [0.151, -0.178, 0.393],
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
  { suit: 0x843d2b, panel: 0xb35a34, glove: 0x48212a, seam: 0xffba70, metal: brass, accent: 0x51ede8 },
  { suit: 0x22273d, panel: 0x425373, glove: 0x15162b, seam: 0x92b5bb, metal: 0x86a8b7, accent: 0xaaff41 },
  { suit: 0x3c3932, panel: 0x6a654a, glove: 0x382630, seam: 0xfbb664, metal: brass, accent: 0xff9f21 },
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
  add(chest, band(1.114, 0.146, 0.11, 0.134), glove, 0.006);
  add(chest, band(1.14, 0.149, 0.018, 0.137), metal);
  if (tux)
    add(
      chest,
      loft(
        [
          [0.839, 0, 0, 0.148],
          [0.978, 0.096, 0.039, 0.142],
          [1.049, 0.119, 0.052, 0.109],
          [1.121, 0.089, 0.056, 0.092],
        ],
        20
      ),
      0xf7fbf9
    );
  add(
    chest,
    brush([
      [0, 0.721, 0.148, 0.01],
      [0, 0.8, 0.137, 0.01],
      [0, 0.967, tux ? 0.187 : 0.169, 0.011],
      [0, 1.036, 0.163, 0.012],
      [0, 1.115, 0.137, 0.01],
    ]),
    metal
  );
  add(chest, new THREE.TorusGeometry(0.025, 0.007, 6, 16).translate(0, 1.041, 0.17), seam, 0.004);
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
      panel,
      0.005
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
    buckle(add, chest, s * 0.12, 0.931, 0.147, 0.075, 0.052, palette);
    if (big) {
      add(chest, box(s * 0.117, 0.83, 0.116, 0.143, 0.138, 0.09, 0.024), panel, 0.006);
      add(chest, box(s * 0.117, 0.87, 0.17, 0.145, 0.05, 0.024), glove, 0.004);
      add(chest, ball(s * 0.117, 0.858, 0.186, 0.012), metal);
    }
  }
  add(chest, band(0.692, 0.211, 0.098, 0.165, 24), glove, 0.007);
  add(chest, band(0.722, 0.213, 0.013, 0.167, 24), panel);
  buckle(add, chest, 0, 0.691, 0.172, 0.143, 0.103, palette);
  for (const s of sides) {
    const pouch = joint(chest, 'pouch' + s, s * 0.19, 0.68, 0.069);
    pouch.rotation.y = 1.03 * s;
    add(pouch, box(0, 0, 0, 0.118, 0.139, 0.075, 0.016), panel, 0.006);
    add(pouch, box(0, 0.034, 0.037, 0.119, 0.058, 0.027), suit, 0.004);
    add(pouch, ball(0, 0.015, 0.055, 0.014, 0.014, 0.006, 10), metal);
    add(chest, box(s * 0.093, 0.694, 0.148, 0.032, 0.112, 0.035), panel);
  }
  // Compact comms pack reads from the chase camera.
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
function span(node, a, b, length) {
  delta.subVectors(b, a);
  node.position.copy(a);
  node.scale.y = delta.length() / length;
  node.quaternion.setFromUnitVectors(up, delta.normalize());
}
function leg(add, rig, s, palette, bulk) {
  const { suit, panel, glove, seam, metal } = palette;
  const foot = joint(rig, 'boot' + s),
    shin = joint(rig, 'shin' + s),
    thigh = joint(rig, 'thigh' + s);
  for (const part of [foot, shin, thigh]) part.scale.x = part.scale.z = bulk;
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
  add(foot, box(s * 0.081, 0.153, 0.068, 0.035, 0.041, 0.029), metal);
  add(
    shin,
    loft(
      [
        [-0.048, 0.06, 0.062],
        [0, 0.081, 0.079],
        [0.103, 0.094, 0.092],
        [0.21, 0.087, 0.085],
        [0.25, 0.044, 0.047],
      ],
      16
    ),
    glove,
    0.007
  );
  add(shin, band(0.162, 0.103, 0.08, 0.102), panel, 0.006);
  add(shin, band(0.19, 0.104, 0.014), metal);
  add(shin, ball(0, 0.218, 0.019, 0.089, 0.09, 0.089), suit, 0.006);
  add(shin, ball(0, 0.223, 0.086, 0.061, 0.066, 0.028), glove);
  add(
    thigh,
    loft(
      [
        [-0.038, 0.052, 0.061],
        [0, 0.08, 0.079],
        [0.094, 0.088, 0.089],
        [0.195, 0.104, 0.11],
        [0.253, 0.1, 0.09],
        [0.29, 0.041, 0.043],
      ],
      16
    ),
    suit,
    0.007
  );
  add(thigh, band(0.118, 0.095, 0.047, 0.097), glove, 0.004);
  add(thigh, box(s * 0.09, 0.12, 0.02, 0.023, 0.058, 0.056), metal);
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
  return (pelvis, cycle, stride, lift, crouch, hero, jump) => {
    hip
      .set(s * 0.102 * bulk, 0, 0)
      .applyQuaternion(pelvis.quaternion)
      .add(pelvis.position);
    const stance = (hero ? 0.237 : crouch ? 0.204 : 0.148) * bulk;
    const step = jump ? -0.07 + s * 0.152 : hero ? s * 0.081 : s * stride - (crouch ? 0.299 : 0);
    const height = jump ? 0.16 + s * 0.056 : Math.max(0, s * cycle) * lift;
    foot.position.set(s * stance, height, step);
    foot.rotation.set(0, s * (hero ? 0.34 : 0.145), 0);
    ankle.set(s * stance, height + 0.145, step);
    knee.lerpVectors(hip, ankle, 0.5);
    knee.z += crouch ? 0.223 : jump ? 0.168 : 0.052 + 0.63 * height;
    knee.x += s * (crouch ? 0.061 : 0.007);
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
  const { suit, panel, glove, metal, seam } = palette;
  const upper = joint(rig, 'shoulder' + s),
    lower = joint(rig, 'elbow' + s),
    paw = joint(rig, 'paw' + s);
  const big = kind === 2;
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
    big ? 0xf38b35 : suit,
    0.008
  );
  if (big) add(upper, ball(0, 0.11, 0.019, 0.096, 0.113, 0.087), 0xff9d36, 0.006);
  add(upper, band(0.036, 0.104, 0.084), panel, 0.005);
  add(upper, band(0.071, 0.104, 0.016), metal);
  add(upper, ball(0, 0.216, 0, 0.069), glove, 0.005);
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
    glove,
    0.007
  );
  add(lower, band(0.107, 0.088, 0.092), panel, 0.006);
  add(lower, band(0.144, 0.088, 0.015), metal);
  add(lower, band(0.067, 0.089, 0.014), seam);
  paw.scale.setScalar(bulk);
  add(paw, ball(0, 0, 0, 0.092, 0.09, 0.08), glove, 0.008);
  for (let i = -1; i <= 1; i++) {
    add(paw, ball(0.022 * s, 0.05 * i, 0.054, 0.064 - 0.005 * Math.abs(i), 0.035, 0.04, 12), glove, 0.004);
    add(paw, ball(0.009 * s, 0.05 * i, 0.09, 0.025, 0.013, 0.007, 10), panel);
  }
  add(paw, ball(-s * 0.055, 0.043, 0.039, 0.043, 0.058, 0.048, 12), glove, 0.005);
  const pen = s < 0 && kind !== 3 ? pointer(add, paw) : null;
  const shoulder = new V(),
    elbow = new V();
  return {
    paw,
    pose(pelvis, walk, hero, jump, aim, crouch, breath) {
      shoulder
        .set(s * (kind === 3 ? 0.246 : 0.213) * bulk, kind === 3 ? 0.55 : 0.393, 0)
        .applyQuaternion(pelvis.quaternion)
        .add(pelvis.position);
      const p = paw.position;
      paw.rotation.set(0, -s * 0.28, 0);
      if (pen) pen.visible = hero || aim;
      if (kind === 3 && s < 0) {
        p.set(-0.48, 1.218, 0.371);
        elbow.set(-0.546, 0.942 + breath, 0.092);
        paw.rotation.set(PI / 2, 0, 0);
      } else if (hero) {
        if (s < 0) {
          p.set(-0.53 * bulk, 1.062 + breath, 0.26);
          elbow.set(-0.432 * bulk, 0.815 + breath, 0.093);
          paw.rotation.set(0.08, -0.2, 0.27);
        } else {
          p.set(0.245 * bulk, 0.732 + breath, 0.142);
          elbow.set(0.441 * bulk, 0.829 + breath, -0.031);
          paw.rotation.set(0.22, -0.13, -0.54);
        }
      } else if (aim && s < 0) {
        p.set(-0.226 * bulk, shoulder.y - 0.055, shoulder.z + 0.48);
        elbow.lerpVectors(shoulder, p, 0.5);
        elbow.y -= 0.062;
        paw.rotation.set(PI / 2, 0, 0);
      } else if (jump) {
        p.set(s * 0.568 * bulk, 1.079 + s * 0.11, 0.164);
        elbow.lerpVectors(shoulder, p, 0.56);
        elbow.y -= 0.097;
      } else {
        p.set(
          s * 0.313 * bulk,
          shoulder.y - (kind === 3 ? 0.529 : 0.405) + 0.12 * Math.abs(walk) + (crouch ? 0.12 : 0),
          shoulder.z + 0.119 - s * walk * 0.302 + (crouch ? 0.1 : 0)
        );
        elbow.lerpVectors(shoulder, p, 0.51);
        elbow.x += s * 0.051;
        elbow.z -= 0.088;
      }
      span(upper, shoulder, elbow, 0.216);
      span(lower, elbow, p, 0.23);
    },
  };
}

function catTail(add, rig, kind) {
  const root = joint(rig, 'tail'),
    tip = joint(root, 'tail-tip', 0.745, 0.128, -0.433);
  const fur = kind === 1 ? 0x232237 : kind === 2 ? 0xff9f37 : pink;
  const light = kind === 1 ? 0xf4f5ff : cream;
  const thickness = kind === 2 ? 1.35 : kind === 1 ? 0.9 : 1;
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
  return (pelvis, t, moving, crouch, hero, fallen) => {
    root.position.copy(pelvis.position);
    root.position.z -= 0.119;
    if (fallen) {
      root.rotation.set(0, -0.74, 0.07);
      tip.rotation.set(0, 0, 0.2);
      return;
    }
    root.rotation.set(
      crouch ? 0.22 : 0,
      (hero ? -0.23 : crouch ? 0.53 : 0.12) + 0.18 * sin(2 * t),
      (crouch ? 0.08 : moving ? -0.18 : 0.054) + 0.103 * sin(t * 2.7)
    );
    tip.rotation.set(0.16 * sin(t * 2), 0, 0.19 * sin(t * 2.7 - 0.64));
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
        [1.32, 0.206, 0.166],
        [1.424, 0.17, 0.148],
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
  const head = joint(chest, 'head', 0, dog ? 1.76 : 1.49, 0.027);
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
  const mouth = dog ? null : joint(head, 'mouth', 0, -0.196, 0.416);
  if (mouth) {
    // Pivot at the smile; the tongue rides the lower edge as the jaw drops.
    add(mouth, ball(0, -0.025, -0.006, 0.061, 0.034, 0.013), 0x471732, 0, flat);
    add(mouth, ball(0.003, -0.042, 0.002, 0.037, 0.014, 0.006, 12), 0xff6685, 0, flat);
  }
  const bulk = dog ? 1.54 : kind === 2 ? 1.19 : kind === 1 ? 0.9 : 0.96;
  if (dog) guardUniform(add, chest, palette);
  else {
    const clothes = joint(chest, 'outfit');
    clothes.scale.set(bulk, 1, sqrt(bulk));
    suit(add, clothes, kind, palette);
  }
  const gear = dog ? guardGear(add, head, chest) : null;
  const tail = dog ? null : catTail(add, rig, kind);
  const legs = sides.map((s) => leg(add, rig, s, palette, bulk));
  const arms = sides.map((s) => arm(add, rig, s, kind, palette, bulk));
  const hand = dog ? flashlight(add, rig) : joint(arms[0].paw, 'hand', 0, 0, 0.088);
  add.finish();
  function pose(
    t,
    {
      moving = false,
      crouch = false,
      jump = false,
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
    rig.position.set(0, fallen ? (dog ? 0.46 : 0.387) : 0, fallen ? 1 : 0);
    if (fallen) moving = jump = hero = aim = crouch = false;
    if (dog) hero = aim = false;
    const running = moving && !jump && !hero;
    const phase = t * (dog ? (rush ? 13 : 8.6) : crouch ? 8 : 13);
    const walk = running ? sin(phase) : 0;
    const breath = 0.012 * sin(t * 2.85);
    const bob = running ? (crouch ? 0.015 : 0.043) * (Math.abs(cos(phase)) - 1) : breath;
    const lean = crouch ? 1.035 : jump ? 0.19 : running ? 0.15 : 0;
    const twist = hero ? 0.43 : walk * 0.115;
    pelvis.position.set(hero ? 0.035 : 0, 0.619 + bob - (crouch ? 0.302 : 0), crouch ? -0.37 : 0);
    pelvis.rotation.set(lean, twist, hero ? 0.065 : 0.032 * walk, 'YXZ');
    head.rotation.set(
      -lean * (crouch ? 0.93 : 0.76) + 0.022 * sin(2 * t),
      look - twist + 0.044 * sin(t * 1.6),
      (hero ? -0.15 : 0) + 0.019 * sin(t * 2),
      'YXZ'
    );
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
    for (const step of legs)
      step(
        pelvis,
        cos(phase),
        walk * (crouch ? 0.141 : 0.232),
        running ? (crouch ? 0.067 : 0.139) : 0,
        crouch,
        hero,
        jump
      );
    for (const arm of arms) arm.pose(pelvis, walk, hero, jump, aim, crouch, breath);
    if (!dog) {
      const speech = Math.min(1, voice * 5);
      mouth.visible =
        !fallen && (speech > 0.08 || jump || (moving && !crouch) || (hero && sin(t * 1.7) > 0.7));
      mouth.scale.set(
        0.83 + 0.12 * cos(t * 13),
        speech > 0.08
          ? 0.24 + speech * (0.55 + 0.33 * sin(t * 24))
          : jump
            ? 1
            : 0.45 + 0.16 * cos(t * (moving ? 9 : 4)),
        1
      );
      if (hero || aim) hand.position.set(-0.022, 0.32, 0.022);
      else hand.position.set(0, 0, 0.088);
      tail(pelvis, t, running, crouch, hero, fallen);
    }
  }
  Object.assign(actor.userData, { pose, hand });
  pose(0);
  return actor;
}
