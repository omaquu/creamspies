import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DON, CHEF, LEDGERS, VALVES, PERIOD, RADIUS, EARSHOT, openValve, watch } from './bosses.js';

const pi = Math.PI,
  tau = pi * 2;
const ink = 0x12141e,
  coal = 0x282736,
  silk = 0x444557,
  linen = 0xe9dec7,
  gold = 0xe6b364,
  brass = 0xac7041,
  wine = 0x972737,
  leather = 0x4a2e2a,
  red = 0xff4234,
  mint = 0x61ffce;
function attach(parent, item, x, y, z) {
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}
const group = (p, x = 0, y = 0, z = 0) => attach(p, new T.Group(), x, y, z);

// One vertex-coloured mesh per moving joint. Loft rows: height, width radius,
// depth radius, forward offset. Seams, hems and pinstripes follow the same cut.
function tailor(kit) {
  const material = kit.toon(0xffffff, { vertexColors: true, rim: true });
  return function part(parent, x = 0, y = 0, z = 0) {
    const joint = group(parent, x, y, z),
      pieces = [];
    function add(g, c, x = 0, y = 0, z = 0, tilt = 0, pitch = 0) {
      g.deleteAttribute('uv');
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
      const color = new T.Color(c),
        rgb = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
      g.setAttribute('color', new T.BufferAttribute(rgb, 3));
      g.rotateZ(tilt).rotateX(pitch).translate(x, y, z);
      pieces.push(g);
    }
    function loft(c, rows, n = 16, flute = 0) {
      const pts = [],
        idx = [];
      for (const [h, w, d, f = 0] of rows)
        for (let j = 0; j < n; j++) {
          const a = (tau * j) / n,
            r = 1 + (j % 2) * flute;
          pts.push(Math.sin(a) * w * r, h, f + Math.cos(a) * d * r);
          const k = pts.length / 3 - 1,
            l = k + (j === n - 1 ? 1 - n : 1);
          if (k >= n) idx.push(k - n, l - n, k, k, l - n, l);
        }
      const top = (rows.length - 1) * n;
      for (let j = 1; j < n - 1; j++) idx.push(0, j + 1, j, top, top + j, top + j + 1);
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      add(g, c);
    }
    const oval = (c, x, y, z, w, h, d, r = 0) =>
      add(new T.SphereGeometry(1, 12, 8).scale(w, h, d), c, x, y, z, r);
    const box = (c, x, y, z, w, h, d, r = 0, pitch = 0) =>
      add(new T.BoxGeometry(w, h, d), c, x, y, z, r, pitch);
    const ring = (c, x, y, z, r, w, pitch = 0) => add(new T.TorusGeometry(r, w, 5, 24), c, x, y, z, 0, pitch);
    function cord(c, points, width) {
      const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
      add(new T.TubeGeometry(path, points.length + 2, width, 5), c);
    }
    function sew() {
      const mesh = new T.Mesh(mergeGeometries(pieces), material);
      mesh.castShadow = mesh.receiveShadow = true;
      joint.add(mesh);
      return joint;
    }
    return { joint, loft, oval, box, ring, cord, sew };
  };
}

function face(part, body, role) {
  const don = role === 'don',
    chef = role === 'chef',
    ear = role === 'listener';
  const fur = chef ? 0xc0885c : don ? 0x686578 : 0x493835,
    muzzle = chef ? 0xe7bd90 : don ? 0xc3b9ab : 0xa87850;
  const { loft, box, ring, oval, cord, sew } = part(body, 0, 1.02, 0.04);
  loft(fur, [
    [-0.215, 0.125, 0.11, 0.045],
    [-0.145, 0.2, 0.17, 0.055],
    [-0.04, 0.253, 0.219],
    [0.11, 0.225, 0.21],
    [0.195, 0.172, 0.158],
    [0.22, 0.08, 0.09],
  ]);
  oval(ink, 0, -0.116, 0.237, 0.15, 0.058, 0.081);
  oval(muzzle, 0, -0.15, 0.202, 0.143, 0.055, 0.098);
  for (const s of [-1, 1]) {
    oval(fur, s * 0.212, chef ? 0.06 : 0, -0.025, 0.075, chef ? 0.132 : 0.094, 0.071, s * 0.36);
    if (ear) {
      oval(ink, s * 0.159, 0.216, -0.059, 0.067, 0.196, 0.075, -s * 0.26);
      oval(leather, s * 0.163, 0.241, -0.006, 0.039, 0.127, 0.034, -s * 0.26);
      oval(ink, s * 0.251, 0.012, -0.01, 0.066, 0.136, 0.111);
      oval(gold, s * 0.296, 0.01, -0.01, 0.032, 0.096, 0.083);
      oval(ink, s * 0.322, 0.01, -0.01, 0.019, 0.062, 0.054);
    }
    oval(ink, s * 0.099, 0.025, 0.184, 0.094, ear ? 0.058 : 0.048, 0.039, s * 0.19);
    if (!ear) {
      oval(0xffcb71, s * 0.1, 0.024, 0.219, 0.045, 0.02, 0.012, s * 0.18);
      oval(ink, s * 0.094, 0.028, 0.23, 0.012, 0.02, 0.005);
      oval(chef ? leather : coal, s * 0.107, 0.075, 0.196, 0.118, 0.032, 0.048, s * 0.28);
    }
    oval(
      muzzle,
      s * 0.084,
      chef ? -0.098 : -0.064,
      0.235,
      chef ? 0.125 : 0.099,
      chef ? 0.111 : 0.076,
      0.104,
      -s * 0.36
    );
    if (chef)
      cord(
        leather,
        [
          [s * 0.01, -0.056, 0.34],
          [s * 0.121, -0.078, 0.343],
          [s * 0.215, -0.04, 0.285],
          [s * 0.22, -0.004, 0.279],
        ],
        0.022
      );
    if (don)
      for (let j = 0; j < 3; j++)
        oval(0x9a95a2, s * (0.184 + 0.013 * j), -0.092 + j * 0.033, 0.087, 0.043, 0.082, 0.086, s * 0.33);
  }
  oval(ink, 0, -0.013, 0.323, 0.086, 0.055, 0.055);
  oval(silk, -0.014, 0.011, 0.369, 0.032, 0.009, 0.007);
  if (don) {
    // Swept felt brim, crown pinch, oxblood grosgrain and brass hat pin.
    loft(
      ink,
      [
        [0.114, 0.35, 0.386],
        [0.131, 0.371, 0.4],
        [0.151, 0.327, 0.352],
        [0.159, 0.231, 0.243],
      ],
      32
    );
    loft(
      coal,
      [
        [0.15, 0.234, 0.248],
        [0.268, 0.213, 0.222],
        [0.298, 0.2, 0.213],
        [0.31, 0.17, 0.183],
        [0.286, 0.117, 0.146],
      ],
      24
    );
    loft(
      wine,
      [
        [0.156, 0.238, 0.253],
        [0.209, 0.233, 0.245],
      ],
      24
    );
    box(gold, 0.167, 0.182, 0.172, 0.044, 0.031, 0.033, 0.18);
    cord(
      0x602f35,
      [
        [-0.112, 0.105, 0.222],
        [-0.143, 0.047, 0.224],
        [-0.177, -0.027, 0.192],
      ],
      0.007
    );
  } else if (chef) {
    loft(
      linen,
      [
        [0.116, 0.243, 0.238],
        [0.2, 0.243, 0.235],
        [0.236, 0.221, 0.214],
      ],
      32
    );
    loft(
      0xf9f3dc,
      [
        [0.212, 0.221, 0.22],
        [0.36, 0.259, 0.26],
        [0.445, 0.282, 0.28],
        [0.502, 0.236, 0.233],
        [0.522, 0.12, 0.12],
      ],
      40,
      0.074
    );
    loft(
      0xaaa590,
      [
        [0.167, 0.245, 0.242],
        [0.179, 0.245, 0.242],
      ],
      32
    );
  } else {
    cord(
      gold,
      [
        [-0.25, 0, -0.04],
        [-0.225, 0.17, -0.05],
        [0, 0.258, -0.05],
        [0.225, 0.17, -0.05],
        [0.25, 0, -0.04],
      ],
      0.018
    );
    box(gold, 0, 0.033, 0.224, 0.056, 0.014, 0.025);
    cord(
      ink,
      [
        [0.27, 0.02, 0.033],
        [0.286, -0.115, 0.193],
        [0.15, -0.147, 0.33],
      ],
      0.011
    );
    oval(coal, 0.134, -0.143, 0.324, 0.044, 0.025, 0.026);
  }
  return sew();
}

function figure(root, part, role) {
  const chef = role === 'chef',
    don = role === 'don',
    ear = role === 'listener';
  const rig = group(root),
    torso = part(rig, 0, 1, 0),
    shoulder = chef ? 0.411 : 0.357;
  rig.name = role;
  rig.scale.setScalar(ear ? 0.865 : 1);
  const { box, loft, cord, oval, ring } = torso;
  const coat = chef ? linen : don ? 0x272939 : 0x354549;
  const rows = [
    [-0.135, 0.338, 0.22],
    [0.04, 0.31, 0.204],
    [0.239, 0.302, 0.204],
    [0.47, 0.343, 0.217],
    [0.679, shoulder, 0.2],
    [0.74, 0.317, 0.169],
    [0.814, 0.165, 0.144],
  ];
  if (chef) {
    // End the whites at the belt so no hem can break through the leather apron.
    rows.splice(0, 2, [0.157, 0.295, 0.2]);
    for (const row of rows) {
      row[1] *= 1.14;
      row[2] *= 1.19;
    }
  }
  loft(coat, rows, 24);
  if (don)
    for (let j = 0; j < 32; j++) {
      const a = (tau * j) / 32;
      cord(
        0x808297,
        rows.map(([h, w, d]) => [Math.sin(a) * (w + 0.003), h, Math.cos(a) * (d + 0.003)]),
        0.004
      );
    }
  loft(chef ? wine : ink, [
    [0.776, 0.186, 0.168],
    [0.868, 0.17, 0.151],
  ]);
  if (chef) {
    loft(0x493833, [
      [-0.401, 0.388, 0.279],
      [0.158, 0.36, 0.25],
      [0.205, 0.352, 0.255],
    ]);
    loft(leather, [
      [0.144, 0.369, 0.256],
      [0.196, 0.365, 0.261],
    ]);
    box(brass, 0, 0.17, 0.265, 0.123, 0.066, 0.019);
    box(wine, 0.066, 0.71, 0.216, 0.074, 0.221, 0.05, 0.46);
    box(wine, -0.053, 0.713, 0.221, 0.074, 0.211, 0.05, -0.38);
    oval(wine, 0, 0.787, 0.198, 0.087, 0.06, 0.054);
  } else if (don) {
    oval(linen, 0, 0.601, 0.157, 0.161, 0.219, 0.064);
    box(wine, 0, 0.53, 0.227, 0.072, 0.296, 0.026);
    box(wine, 0, 0.69, 0.228, 0.078, 0.078, 0.038, pi / 4);
    box(gold, 0, 0.478, 0.245, 0.087, 0.021, 0.01);
    cord(
      gold,
      [
        [0.025, 0.222, 0.227],
        [0.14, 0.135, 0.212],
        [0.25, 0.211, 0.136],
      ],
      0.009
    );
    ring(gold, 0.131, 0.119, 0.225, 0.038, 0.011);
    box(gold, 0.131, 0.047, 0.224, 0.015, 0.083, 0.012);
    box(gold, 0.144, 0.011, 0.224, 0.039, 0.018, 0.012);
    oval(wine, 0.211, 0.589, 0.191, 0.064, 0.057, 0.044);
    ring(0xd54745, 0.211, 0.59, 0.231, 0.027, 0.009);
  } else {
    loft(leather, [
      [0.015, 0.317, 0.217],
      [0.112, 0.319, 0.218],
    ]);
    box(ink, 0, 0.418, 0.213, 0.073, 0.83, 0.052, -0.65);
    box(ink, -0.124, 0.241, 0.237, 0.269, 0.306, 0.13);
    for (const s of [-1, 1]) ring(gold, -0.125 + s * 0.058, 0.291, 0.309, 0.043, 0.011);
    for (let i = 0; i < 5; i++) box(brass, -0.128, 0.136 + i * 0.018, 0.309, 0.172, 0.009, 0.012);
  }
  const arms = [],
    legs = [];
  for (const s of [-1, 1]) {
    if (don) {
      box(silk, s * 0.117, 0.559, 0.204, 0.088, 0.503, 0.046, -s * 0.41);
      box(0x595766, s * 0.186, 0.674, 0.189, 0.132, 0.125, 0.04, -s * 0.51);
      box(ink, s * 0.221, 0.065, 0.158, 0.147, 0.037, 0.036, s * 0.07);
    }
    if (!ear)
      for (let j = 0; j < (chef ? 4 : 3); j++)
        oval(
          chef ? coal : brass,
          s * (chef ? 0.129 : 0.067),
          0.278 + j * (chef ? 0.11 : 0.087),
          chef ? 0.245 : 0.215,
          0.02,
          0.02,
          0.013
        );
    const leg = part(rig, s * 0.168, 0.99, 0);
    leg.loft(
      ear ? ink : coal,
      [
        [-0.884, 0.123, 0.131],
        [-0.724, 0.11, 0.113],
        [-0.456, 0.117, 0.126],
        [-0.27, 0.141, 0.15],
        [0, 0.154, 0.172],
      ],
      12
    );
    if (don)
      for (let i = -1; i <= 1; i++)
        leg.cord(
          0x636475,
          [
            [i * 0.059, -0.86, 0.132 - Math.abs(i) * 0.02],
            [i * 0.061, -0.46, 0.13 - Math.abs(i) * 0.02],
            [i * 0.073, -0.11, 0.161 - Math.abs(i) * 0.021],
          ],
          0.004
        );
    leg.loft(
      ink,
      [
        [-0.99, 0.127, 0.211, 0.066],
        [-0.937, 0.137, 0.226, 0.069],
        [-0.881, 0.122, 0.209, 0.065],
        [-0.797, 0.108, 0.122, -0.012],
      ],
      12
    );
    leg.oval(0x383540, 0, -0.887, 0.192, 0.106, 0.037, 0.082);
    legs.push(leg.sew());
    const arm = part(torso.joint, s * shoulder, 0.65, 0);
    arm.loft(
      coat,
      [
        [-0.58, 0.096, 0.095, 0.134],
        [-0.37, 0.102, 0.107, 0.041],
        [-0.297, 0.114, 0.125],
        [0, 0.133, 0.137],
        [0.076, 0.105, 0.116],
        [0.103, 0.04, 0.05],
      ],
      12
    );
    if (don)
      for (let i = -1; i <= 1; i++)
        arm.cord(
          0x777a88,
          [
            [i * 0.052, -0.555, 0.225 - Math.abs(i) * 0.018],
            [i * 0.055, -0.295, 0.124 - Math.abs(i) * 0.013],
            [i * 0.06, 0.04, 0.135 - Math.abs(i) * 0.023],
          ],
          0.004
        );
    arm.loft(
      chef ? wine : linen,
      [
        [-0.62, 0.094, 0.096, 0.151],
        [-0.563, 0.1, 0.102, 0.136],
      ],
      12
    );
    arm.oval(ink, 0, -0.689, 0.199, 0.096, 0.134, 0.109);
    arm.oval(ink, -s * 0.076, -0.66, 0.25, 0.045, 0.069, 0.056);
    if (don) arm.box(gold, s * 0.089, -0.577, 0.14, 0.026, 0.034, 0.046);
    if (chef && s > 0) {
      arm.box(brass, 0, -0.68, 0.273, 0.046, 0.342, 0.046);
      arm.oval(leather, 0, -0.69, 0.258, 0.063, 0.12, 0.069);
      arm.oval(ink, 0, -0.467, 0.344, 0.134, 0.134, 0.052);
      arm.oval(linen, 0, -0.467, 0.388, 0.102, 0.102, 0.022);
      arm.ring(brass, 0, -0.467, 0.395, 0.113, 0.013);
      arm.box(wine, 0.024, -0.445, 0.41, 0.014, 0.09, 0.009, -0.61);
    }
    arms.push(arm.sew());
  }
  const torsoJoint = torso.sew(),
    head = face(part, torsoJoint, role);
  return {
    rig,
    pose(t, b, alert) {
      const w = watch(b),
        stride = Math.sin(8 * t),
        lift = chef ? Math.max(0, (b.time % PERIOD) - 3.6) / 1.4 : 0;
      const glance = ear
        ? -0.42 * Math.sin(3 * t)
        : chef
          ? 0.38 * Math.sin(t * 1.6)
          : w.turn
            ? w.yaw * Math.cos(((w.t - 4) * pi) / 2)
            : w.yaw;
      rig.rotation.y = ear ? (b.listener.dir * pi) / 2 : glance * 0.64;
      torsoJoint.position.y = 1 + (ear ? 0.027 * Math.abs(stride) : 0.009 * Math.sin(t * 3));
      torsoJoint.rotation.x = ear ? 0.12 : chef ? 0.045 - lift * 0.1 : 0.028;
      head.rotation.y = glance * (ear ? 1 : 0.36);
      head.rotation.x = (don && w.turn ? 0.33 : 0) + 0.035 * Math.sin(t * 2.7) + (alert ? 0.12 : 0);
      for (let j = 0; j < 2; j++) {
        const s = j ? 1 : -1;
        arms[j].rotation.z = s * (chef ? 0.2 : 0.12);
        arms[j].rotation.x = ear
          ? s * 0.37 * stride - 0.18
          : chef && j
            ? -0.48 - lift * 1.1
            : don && !j
              ? -0.26 - (w.turn ? 0.8 : 0)
              : -0.12 + 0.06 * Math.sin(t * 2);
        legs[j].rotation.x = ear ? -s * 0.44 * stride : s * 0.065;
        legs[j].rotation.z = s * 0.062;
      }
    },
  };
}

// A wedge cut short at the actual marble pier. Both sides are mirror images.
function sweep(parent) {
  const w = watch({ time: 0 }),
    pts = [0, 0, 0],
    idx = [];
  for (let i = 0; i <= 64; i++) {
    const a = w.yaw - w.half + (2 * w.half * i) / 64,
      x = Math.sin(a),
      z = Math.cos(a);
    const entry = Math.max(3.4 / x, 0.65 / z),
      exit = Math.min(4.6 / x, 1.85 / z);
    const r = entry < exit ? entry : w.range;
    pts.push(x * r, 0, z * r);
    if (i) idx.push(0, i, i + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  g.setIndex(idx);
  const mat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.42,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const arc = attach(parent, new T.Mesh(g, mat), 0, 0.044, DON.z);
  const border = new T.BufferGeometry();
  border.setAttribute('position', g.attributes.position);
  const edge = new T.LineBasicMaterial();
  edge.color = mat.color;
  arc.add(new T.LineLoop(border, edge));
  return arc;
}
function halo(parent, r, width = 0.044) {
  const g = new T.RingGeometry(r - width, r, 64);
  const m = attach(parent, new T.Mesh(g, new T.MeshBasicMaterial({ color: gold })), 0, 0.052, 0);
  m.rotation.x = -pi / 2;
  return m;
}
function stations(root, part, factory) {
  return (factory ? VALVES : LEDGERS).map(({ x, y, z }, j) => {
    const base = group(root, x, y, z),
      housing = part(base),
      outline = halo(base, RADIUS, 0.054);
    let dial, steam;
    if (factory) {
      housing.loft(
        ink,
        [
          [0, 0.612, 0.612],
          [0.07, 0.59, 0.59],
        ],
        24
      );
      housing.ring(brass, 0, 0.079, 0, 0.538, 0.028, pi / 2);
      for (let k = -4; k <= 4; k++)
        housing.box(silk, k * 0.097, 0.081, 0, 0.036, 0.018, Math.sqrt(1 - (k * 0.2) ** 2));
      const wheel = part(base, 0, 0.13, 0);
      wheel.ring(wine, 0, 0, 0, 0.379, 0.042, pi / 2);
      wheel.oval(gold, 0, 0, 0, 0.101, 0.064, 0.101);
      for (let k = 0; k < 3; k++) wheel.box(wine, 0, 0, 0, 0.731, 0.041, 0.045, (k * pi) / 3, pi / 2);
      dial = wheel.sew();
      steam = halo(base, RADIUS, 0.27);
    } else {
      housing.box(leather, 0, 0.98, -0.051, 0.91, 1.09, 0.34);
      housing.box(brass, 0, 0.98, 0.131, 0.796, 0.91, 0.053);
      housing.box(ink, 0, 0.98, 0.166, 0.72, 0.825, 0.048);
      housing.box(wine, 0, 0.981, 0.209, 0.543, 0.704, 0.058);
      housing.box(gold, -0.226, 0.98, 0.247, 0.031, 0.69, 0.022);
      for (let k = 0; k < 4; k++)
        housing.box(gold, 0.015, 1.118 - k * 0.065, 0.247, k === 0 ? 0.34 : 0.24, 0.022, 0.021);
      housing.ring(gold, 0.019, 0.801, 0.247, 0.055, 0.014);
    }
    housing.sew();
    const status = attach(
      base,
      new T.Mesh(new T.BoxGeometry(0.645, 0.063, 0.078), outline.material),
      0,
      factory ? 0.144 : 1.425,
      factory ? 0.59 : 0.177
    );
    return (b, p) => {
      const off = b.seals & (1 << j),
        w = watch(b),
        time = b.time % PERIOD;
      const locked = factory ? !openValve(b, j) : !w.turn && w.side === (j ? 1 : -1);
      outline.visible = !off;
      status.material.color.set(off ? 0x526160 : !locked ? mint : factory && time < 3 ? gold : red);
      if (factory) {
        dial.rotation.y = off ? pi / 4 : (p?.workSite === j ? p.job || 0 : 0) * pi;
        steam.visible = !off && (time >= 3 || (time < 0.47 && b.time > PERIOD));
        steam.scale.setScalar(time >= 3 ? 1 - (time - 3) * 0.43 : 0.3 + time * 1.4);
        steam.position.y = time >= 3 ? 0.193 : 0.1 + time * 0.72;
        steam.material.color.set(time < 0.47 ? 0xc3e6ee : time >= 4.47 ? 0xffffeb : 0xff9b45);
      }
    };
  });
}

export function buildBoss(scene, kit, mapIndex) {
  const root = group(scene),
    part = tailor(kit),
    factory = mapIndex === 1;
  root.name = 'vault-encounter';
  root.visible = false;
  const boss = figure(root, part, factory ? 'chef' : 'don'),
    ear = figure(root, part, 'listener');
  const shade = new T.MeshBasicMaterial({
    color: 0x100d17,
    map: kit.textures.halo,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  for (const model of [boss, ear]) {
    const shadow = attach(model.rig, new T.Mesh(new T.PlaneGeometry(1.95, 1.48), shade), 0, 0.024, 0);
    shadow.rotation.x = -pi / 2;
  }
  const pos = factory ? CHEF : DON;
  boss.rig.position.set(pos.x, pos.y, pos.z);
  const arc = factory ? null : sweep(root),
    pads = stations(root, part, factory);
  const range = halo(root, EARSHOT, 0.032),
    key = halo(root, RADIUS, 0.042);
  key.position.z = DON.z;
  return {
    update(s, t, dt, p) {
      const b = s.boss;
      root.visible = !!(s.stage === 4 && !s.stolen && b && !b.dead && b.listener);
      if (!root.visible) return;
      const a = b.listener;
      ear.rig.position.set(a.x, a.y, a.z);
      ear.pose(t, b, p?.heard);
      boss.pose(t, b, p?.gaze);
      range.position.set(a.x, a.y + 0.047, a.z);
      range.visible = b.active;
      range.material.color.set(p?.heard ? red : gold);
      if (arc) {
        const w = watch(b);
        arc.visible = b.active && !w.turn;
        arc.scale.x = w.side;
        arc.material.color.set(w.warning ? gold : red);
        key.material.color.set(w.turn ? mint : gold);
      }
      key.visible = !factory && b.seals === 3;
      for (const pad of pads) pad(b, p);
    },
  };
}
