import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { phraseAt } from './aria.js';

const { PI, sin, cos } = Math,
  sides = [-1, 1],
  V = T.Vector3;
const ink = 0x1b1127,
  silk = 0xfff0d7,
  gold = 0xffbd53,
  pearl = 0xfff9ef,
  brass = 0xaf5930,
  jade = 0x16e5ce,
  wine = 0x720c3a,
  scarlet = 0xe01441,
  violet = 0x37203e,
  silver = 0x9eb7d5;
function joint(parent, name, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}
// Dye in vertex space and submit one surface per joint and ink weight.
function atelier(kit) {
  const parts = new Map();
  function add(node, color, g, width = 0) {
    const rgb = new T.Color(color),
      attr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < attr.length; i += 3) rgb.toArray(attr, i);
    g.setAttribute('color', new T.BufferAttribute(attr, 3));
    if (!g.index) g.setIndex(Array.from({ length: attr.length / 3 }, (_, i) => i));
    if (!parts.has(node)) parts.set(node, new Map());
    const batch = parts.get(node);
    if (!batch.has(width)) batch.set(width, []);
    batch.get(width).push(g);
    return g;
  }
  function oval(n, c, x, y, z, w, h = w, d = w, r = 0, line = 0) {
    return add(n, c, new T.SphereGeometry(1, 14, 9).scale(w, h, d).rotateZ(r).translate(x, y, z), line);
  }
  function block(n, c, x, y, z, w, h, d, r = 0.01, line = 0) {
    add(n, c, new RoundedBoxGeometry(w, h, d, 1, r).translate(x, y, z), line);
  }
  function stroke(n, c, r, ...points) {
    add(
      n,
      c,
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new V(...p))), points.length * 3, r, 6)
    );
  }
  // Rows: elevation, half width, depth radius, train offset, lateral offset, fluting.
  function shape(n, c, rows, line = 0, steps = 24) {
    const pos = [],
      idx = [],
      uv = [];
    rows.forEach(([y, w, d, z = 0, x = 0, pleat = 0], j) => {
      for (let k = 0; k < steps; k++) {
        const a = (k * 2 * PI) / steps,
          f = 1 + pleat * cos(10 * a);
        pos.push(x + w * f * sin(a), y, z + d * f * cos(a));
        uv.push(k / steps, j / rows.length);
        const i = j * steps + k,
          b = j * steps + ((k + 1) % steps);
        if (j) idx.push(i - steps, b - steps, i, b - steps, b, i);
      }
    });
    const g = new T.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    add(n, c, g, line);
  }
  function jewel(n, c, x, y, z, w, h, d = w * 0.6) {
    add(n, c, new T.OctahedronGeometry().scale(w, h, d).translate(x, y, z));
  }
  function finish() {
    for (const [bone, batch] of parts)
      for (const [width, shapes] of batch) {
        const mesh = new T.Mesh(
          mergeGeometries(shapes),
          kit.toon(0xffffff, { vertexColors: true, rim: !!width })
        );
        mesh.castShadow = !!width;
        mesh.receiveShadow = true;
        bone.add(mesh);
        if (width) kit.ink(mesh, width);
      }
    parts.clear();
  }
  return { oval, block, stroke, shape, jewel, finish };
}

// A platinum vixen with a marcel wave, long liner and an asymmetric aigrette.
function portrait(a, head, role) {
  const { oval, shape, stroke, jewel } = a,
    diva = role === 'soprano',
    rabbit = role === 'singer',
    bear = role === 'steward';
  const fur = diva ? silk : rabbit ? 0xd4a291 : bear ? 0xb87951 : 0xca5c36;
  const hair = diva ? 0x241733 : rabbit ? 0x813749 : 0x402438;
  shape(
    head,
    fur,
    [
      [-0.229, 0, 0, 0.108],
      [-0.194, 0.101, 0.103, 0.08],
      [-0.108, 0.202, 0.16, 0.036],
      [-0.046, 0.252, 0.204],
      [0.07, 0.248, 0.199],
      [0.17, 0.186, 0.166],
      [0.225, 0.06, 0.076],
      [0.226, 0, 0],
    ],
    0.008
  );
  const eyes = joint(head, 'gaze', 0, 0.015, 0.002);
  for (const s of sides) {
    if (bear || rabbit) {
      oval(head, fur, s * 0.175, 0.205, -0.033, 0.088, rabbit ? 0.29 : 0.093, 0.054, -s * 0.26, 0.008);
      oval(head, 0xe6877b, s * 0.177, 0.216, 0.001, 0.052, rabbit ? 0.225 : 0.059, 0.031, -s * 0.26);
    } else {
      shape(
        head,
        hair,
        [
          [0.064, 0.108, 0.089, -0.035, s * 0.153],
          [0.166, 0.109, 0.063, -0.025, s * 0.186],
          [0.329, 0.039, 0.037, -0.047, s * 0.243],
          [0.381, 0, 0, -0.055, s * 0.272],
        ],
        0.007
      );
      shape(head, 0xf39b96, [
        [0.095, 0.079, 0.031, 0.023, s * 0.169],
        [0.169, 0.071, 0.023, 0.032, s * 0.188],
        [0.32, 0, 0, -0.008, s * 0.248],
      ]);
      shape(
        head,
        fur,
        [
          [-0.16, 0, 0, 0.046, s * 0.092],
          [-0.09, 0.091, 0.109, 0.05, s * 0.161],
          [-0.03, 0, 0, 0.023, s * 0.298],
        ],
        0.005
      );
    }
    const x = s * 0.104;
    oval(eyes, diva ? 0x914160 : ink, x, 0.018, 0.171, 0.098, 0.061, 0.035, s * 0.24);
    oval(eyes, ink, x, 0.001, 0.18, 0.091, 0.044, 0.036, s * 0.2);
    oval(eyes, pearl, x, -0.007, 0.187, 0.079, 0.037, 0.035, s * 0.2);
    oval(eyes, diva ? 0x008a88 : 0x995025, s * 0.092, -0.005, 0.217, 0.036, 0.039, 0.012);
    oval(eyes, ink, s * 0.092, -0.003, 0.226, 0.018, 0.034, 0.007);
    oval(eyes, pearl, s * 0.092 - 0.01, 0.01, 0.234, 0.009);
    stroke(
      eyes,
      ink,
      0.009,
      [s * 0.035, 0.015, 0.212],
      [s * 0.105, 0.036, 0.216],
      [s * 0.17, 0.032, 0.181],
      [s * 0.209, 0.057, 0.146]
    );
    stroke(head, ink, 0.01, [s * 0.045, 0.095, 0.189], [s * 0.119, 0.112, 0.166], [s * 0.184, 0.089, 0.129]);
    oval(head, pearl, s * 0.051, -0.079, 0.208, 0.073, 0.043, 0.046, s * 0.1);
    if (bear) {
      stroke(
        head,
        ink,
        0.014,
        [s * 0.021, -0.078, 0.256],
        [s * 0.078, -0.097, 0.261],
        [s * 0.122, -0.077, 0.244]
      );
    } else {
      oval(head, 0xf39b94, s * 0.154, -0.065, 0.16, 0.042, 0.016, 0.014, s * 0.28);
      for (const i of [0, 1])
        stroke(
          head,
          ink,
          0.0021,
          [s * 0.113, -0.086 - i * 0.015, 0.202],
          [s * 0.221, -0.084 - i * 0.035, 0.197],
          [s * 0.313, -0.06 - i * 0.061, 0.164]
        );
    }
    if (diva || rabbit) {
      oval(head, gold, s * 0.237, -0.069, 0.037, 0.026);
      jewel(head, gold, s * 0.241, -0.145, 0.04, 0.034, 0.069);
      jewel(head, jade, s * 0.241, -0.145, 0.053, 0.025, 0.048);
    }
  }
  oval(head, ink, 0, -0.049, 0.252, bear ? 0.083 : 0.045, 0.029, 0.03);
  oval(head, 0xc08696, -0.01, -0.039, 0.279, 0.012, 0.005, 0.004);
  const lips = joint(head, 'aria-mouth', 0, -0.145, 0.202);
  oval(lips, diva ? scarlet : wine, 0, 0, 0, 0.068, 0.063, 0.029);
  oval(lips, 0x270c25, 0, 0.003, 0.014, 0.052, 0.054, 0.021);
  oval(lips, 0xf66076, 0, -0.032, 0.03, 0.034, 0.012, 0.007);
  oval(lips, silk, 0, 0.035, 0.029, 0.034, 0.009, 0.006);
  if (diva || rabbit) {
    oval(head, hair, 0, 0.04, -0.111, 0.264, 0.237, 0.166, 0, 0.009);
    oval(head, hair, -0.075, 0.202, 0.094, 0.212, 0.079, 0.104, 0.32, 0.007);
    oval(head, hair, 0.146, 0.191, 0.088, 0.115, 0.071, 0.094, -0.53, 0.007);
    for (const s of sides)
      for (let i = 0; i < 3; i++)
        oval(
          head,
          hair,
          s * (0.217 + 0.017 * sin(i * 3)),
          0.112 - i * 0.106,
          -0.041,
          0.079,
          0.104,
          0.117,
          s * 0.31,
          0.005
        );
    stroke(
      head,
      0x835078,
      0.009,
      [-0.241, 0.147, 0.147],
      [-0.126, 0.196, 0.192],
      [0.006, 0.25, 0.19],
      [0.084, 0.241, 0.15]
    );
  }
  if (diva) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.035;
      jewel(
        head,
        gold,
        x,
        0.193 + 0.029 * cos(i),
        0.212 - 0.026 * Math.abs(i),
        0.027,
        0.149 - 0.026 * Math.abs(i)
      );
    }
    jewel(head, jade, 0, 0.211, 0.23, 0.031, 0.071);
    for (let i = 0; i < 3; i++) {
      const x = 0.206 + 0.105 * i,
        y = 0.597 - 0.052 * i;
      shape(
        head,
        [wine, scarlet, 0xfc6371][i],
        [
          [0.18, 0.009, 0.008, -0.11, 0.12],
          [0.36, 0.047, 0.021, -0.11, 0.16 + i * 0.073],
          [y - 0.054, 0.055, 0.025, -0.131, x],
          [y, 0, 0, -0.189, x - 0.049],
        ],
        0.004
      );
      stroke(head, gold, 0.004, [0.123, 0.2, -0.08], [0.16 + i * 0.073, 0.36, -0.084], [x, y - 0.069, -0.1]);
    }
  }
  if (bear) {
    oval(head, ink, 0, 0.18, 0.042, 0.27, 0.045, 0.206, 0, 0.007);
    oval(head, wine, 0, 0.24, -0.016, 0.246, 0.096, 0.172, 0, 0.007);
    jewel(head, gold, 0, 0.243, 0.157, 0.041, 0.061);
  }
  if (role === 'makeup') {
    oval(head, hair, 0, 0.084, -0.127, 0.254, 0.196, 0.126, 0, 0.006);
    oval(head, hair, 0, 0.238, -0.18, 0.128, 0.127, 0.137, 0, 0.007);
    for (const s of sides)
      oval(head, 0x3acebe, s * 0.061, 0.232, 0.064, 0.043, 0.082, 0.041, -s * 0.89, 0.005);
  }
  return { eyes, lips };
}

function gown(a, base, bust) {
  const { shape, stroke, jewel, oval } = a;
  const hem = [
    [0.014, 0.563, 0.598, -0.213, 0, 0.091],
    [0.111, 0.465, 0.485, -0.143, 0, 0.081],
    [0.325, 0.284, 0.272, -0.081, 0, 0.058],
    [0.566, 0.219, 0.193, -0.02],
    [0.838, 0.273, 0.207],
    [0.977, 0.258, 0.196],
    [1.173, 0.15, 0.134],
  ];
  shape(base, wine, hem, 0.01, 60);
  shape(
    base,
    gold,
    [
      [0.045, 0.551, 0.588, -0.198, 0, 0.09],
      [0.066, 0.53, 0.564, -0.183, 0, 0.089],
    ],
    0,
    60
  );
  shape(
    base,
    scarlet,
    [
      [0.085, 0.508, 0.531, -0.159, 0, 0.084],
      [0.211, 0.401, 0.403, -0.107, 0, 0.081],
      [0.474, 0.241, 0.236, -0.042],
      [0.614, 0.233, 0.213, -0.026],
      [0.87, 0.29, 0.226],
      [1.025, 0.25, 0.197],
      [1.16, 0.172, 0.139],
    ],
    0.006,
    60
  );
  for (const s of sides) {
    stroke(
      base,
      gold,
      0.007,
      [0, 1.015, 0.207],
      [s * 0.192, 0.905, 0.178],
      [s * 0.204, 0.72, 0.101],
      [s * 0.153, 0.487, 0.146],
      [s * 0.311, 0.111, 0.251]
    );
    for (let i = 0; i < 7; i++)
      jewel(
        base,
        i % 2 ? gold : pearl,
        s * (0.325 + 0.024 * i),
        0.145 + i * 0.009,
        0.222 - i * 0.067,
        0.015,
        0.033
      );
  }
  // Train and white-tipped brush are also the silhouette from the wings.
  shape(
    base,
    silk,
    [
      [0.144, 0, 0, -0.548, -0.65],
      [0.247, 0.118, 0.136, -0.537, -0.545],
      [0.478, 0.177, 0.177, -0.429, -0.371],
      [0.647, 0.122, 0.147, -0.32, -0.179],
      [0.847, 0.061, 0.058, -0.154],
    ],
    0.009
  );
  shape(
    base,
    ink,
    [
      [0.137, 0, 0, -0.548, -0.659],
      [0.24, 0.123, 0.14, -0.538, -0.55],
      [0.311, 0.116, 0.135, -0.519, -0.519],
    ],
    0.006
  );
  shape(
    bust,
    silk,
    [
      [0.184, 0.174, 0.125],
      [0.365, 0.29, 0.148],
      [0.43, 0.272, 0.124],
      [0.481, 0.117, 0.086],
      [0.621, 0.079, 0.08],
      [0.69, 0.097, 0.083],
    ],
    0.006
  );
  shape(
    bust,
    wine,
    [
      [-0.063, 0.192, 0.16],
      [0.09, 0.181, 0.148],
      [0.293, 0.266, 0.202, 0.029],
      [0.349, 0.227, 0.157, 0.028],
    ],
    0.008
  );
  for (const s of sides) {
    oval(bust, scarlet, s * 0.106, 0.274, 0.093, 0.149, 0.124, 0.139, s * 0.32, 0.005);
    stroke(
      bust,
      gold,
      0.01,
      [0, 0.297, 0.221],
      [s * 0.095, 0.387, 0.154],
      [s * 0.196, 0.383, 0.119],
      [s * 0.267, 0.329, 0.053]
    );
    stroke(bust, gold, 0.008, [0, 0.01, 0.166], [s * 0.108, 0.149, 0.159], [s * 0.213, 0.294, 0.209]);
    for (let i = 0; i < 6; i++)
      oval(bust, pearl, s * 0.021 * i, 0.451 + 0.004 * i * i, 0.116 - 0.0026 * i * i, 0.014);
    for (let i = 0; i < 5; i++)
      oval(
        bust,
        0x481534,
        s * (0.093 + i * 0.064),
        0.384 - 0.009 * i * i,
        -0.102,
        0.089,
        0.143,
        0.089,
        -s * 0.68,
        0.005
      );
  }
  jewel(bust, gold, 0, 0.267, 0.233, 0.064, 0.085);
  jewel(bust, jade, 0, 0.27, 0.25, 0.042, 0.059);
  jewel(bust, jade, 0, 0.436, 0.132, 0.022, 0.038);
  shape(bust, gold, [
    [-0.01, 0.211, 0.177],
    [0.024, 0.209, 0.172],
  ]);
  for (const s of sides) {
    stroke(
      bust,
      gold,
      0.006,
      [s * 0.196, 0.394, -0.191],
      [s * 0.197, 0.272, -0.166],
      [s * 0.096, 0.191, -0.152],
      [0, 0.145, -0.143]
    );
    for (let i = 0; i < 5; i++) oval(bust, pearl, s * 0.039 * i, 0.299 + 0.007 * i * i, -0.192, 0.012);
  }
  jewel(bust, gold, 0, 0.241, -0.189, 0.037, 0.089);
  jewel(bust, jade, 0, 0.241, -0.212, 0.028, 0.069);
}

function micStand(a, stage) {
  const { shape, oval, block, stroke, jewel } = a;
  shape(
    stage,
    ink,
    [
      [0, 0.883, 0.883],
      [0.096, 0.872, 0.872],
      [0.098, 0, 0],
    ],
    0.009,
    48
  );
  shape(
    stage,
    gold,
    [
      [0.052, 0.887, 0.887],
      [0.079, 0.884, 0.884],
    ],
    0,
    48
  );
  const stand = joint(stage, 'ribbon-mic', 0.348, 0.098, 0.445);
  stand.scale.set(0.795, 0.903, 0.795);
  stand.rotation.y = 0.71;
  shape(
    stand,
    ink,
    [
      [0, 0.159, 0.159],
      [0.042, 0.157, 0.157],
      [0.075, 0.063, 0.063],
      [0.099, 0.028, 0.028],
      [0.956, 0.023, 0.023],
      [0.958, 0.014, 0.014],
      [1.649, 0.014, 0.014],
    ],
    0.006
  );
  for (const y of [0.072, 0.899, 0.957, 1.566])
    shape(stand, gold, [
      [y, 0.032, 0.032],
      [y + 0.044, 0.032, 0.032],
    ]);
  stroke(
    stand,
    brass,
    0.017,
    [-0.132, 1.816, 0],
    [-0.121, 1.64, 0],
    [0, 1.605, 0],
    [0.121, 1.64, 0],
    [0.132, 1.816, 0]
  );
  const mic = joint(stand, 'grille', 0, 1.789);
  mic.rotation.x = 0.221;
  block(mic, silver, 0, 0, 0, 0.213, 0.308, 0.162, 0.065, 0.007);
  for (const s of sides) {
    oval(mic, gold, s * 0.124, 0, 0, 0.028, 0.036, 0.036);
    for (let i = -4; i <= 4; i++)
      block(mic, ink, 0, i * 0.027, s * 0.078, 0.189 - i * i * 0.004, 0.015, 0.017, 0.007);
    block(mic, gold, 0, 0, s * 0.088, 0.022, 0.275, 0.014);
    jewel(mic, wine, 0, 0, s * 0.1, 0.036, 0.043, 0.008);
  }
  const lamp = joint(stand, 'on-air', 0, 1.587, 0.032);
  oval(lamp, 0xff301e, 0, 0, 0, 0.019);
  return lamp;
}

// Sleeves point along local +Y. Endpoints are always expressed in rig space.
const up = new V(0, 1, 0),
  delta = new V();
function span(node, from, to, length = 1) {
  node.position.copy(from);
  delta.subVectors(to, from);
  node.scale.y = delta.length() / length;
  node.quaternion.setFromUnitVectors(up, delta.normalize());
}
function divaArm(a, bust, s) {
  const { shape, oval } = a,
    upper = joint(bust, 'upper'),
    lower = joint(bust, 'glove'),
    hand = joint(bust, 'fingers');
  shape(
    upper,
    silk,
    [
      [0, 0.074, 0.071],
      [0.31, 0.081, 0.082],
      [1, 0.051, 0.056],
    ],
    0.007
  );
  shape(
    upper,
    violet,
    [
      [0.46, 0.079, 0.08],
      [1, 0.061, 0.061],
    ],
    0.006
  );
  shape(upper, gold, [
    [0.481, 0.081, 0.081],
    [0.537, 0.08, 0.08],
  ]);
  oval(lower, violet, 0, 0, 0, 0.061, 0.16, 0.061, 0, 0.005);
  shape(
    lower,
    violet,
    [
      [0, 0.058, 0.058],
      [0.29, 0.067, 0.067],
      [1, 0.04, 0.04],
    ],
    0.007
  );
  shape(lower, gold, [
    [0.774, 0.053, 0.053],
    [0.89, 0.05, 0.05],
  ]);
  oval(hand, violet, 0, 0.043, 0, 0.053, 0.086, 0.041, 0, 0.006);
  for (let i = -1; i <= 1; i++)
    oval(hand, violet, i * 0.031, 0.124 - 0.016 * Math.abs(i), 0, 0.017, 0.072, 0.018, -i * 0.18, 0.003);
  oval(hand, violet, -s * 0.054, 0.063, 0.004, 0.021, 0.054, 0.025, s * 0.66, 0.003);
  const origin = new V(s * 0.266, 0.369, 0.001),
    elbow = new V(),
    wrist = new V();
  return (t, lift) => {
    // One arm offers the phrase to the audience, one folds to the heart.
    const reach =
      s < 0 ? 0.35 + 0.43 * lift + 0.193 * sin(t * 1.35) : 0.12 + 0.31 * lift + 0.088 * sin(t * 1.52);
    elbow.set(s * (0.381 + reach * 0.192), 0.071 + 0.358 * reach, 0.089);
    wrist.set(
      s < 0 ? -0.491 - 0.29 * reach : 0.077 + 0.61 * reach,
      0.237 + 0.517 * reach,
      0.31 + 0.033 * cos(t * 2)
    );
    span(upper, origin, elbow);
    span(lower, elbow, wrist);
    hand.position.copy(wrist);
    hand.rotation.set(
      0.16 + 0.224 * cos(t * 1.9),
      s * 0.39,
      s < 0 ? 1.27 - 0.731 * reach : -0.83 + 1.77 * (1 - reach)
    );
  };
}
function solo(root, kit, balcony) {
  const stage = joint(root, 'soprano', 0, balcony ? 2 : 0, balcony ? -54 : 9),
    a = atelier(kit);
  const lamp = micStand(a, stage),
    base = joint(stage, 'velvet', 0, 0.098),
    bust = joint(base, 'bodice', 0, 1.084),
    head = joint(bust, 'soloist', 0, 0.745, 0.038);
  const { eyes, lips } = portrait(a, head, 'soprano');
  gown(a, base, bust);
  const arms = sides.map((s) => divaArm(a, bust, s));
  a.finish();
  const key = new T.SpotLight(0xffdfb8, 64, 8, 0.343, 0.59, 1.8);
  key.name = 'followspot';
  key.position.set(-1.06, 5.08, 2.38);
  key.target = joint(stage, 'mark', 0, 0.972);
  stage.add(key);
  return (wing, t) => {
    const v = phraseAt(t),
      on = !wing?.muted;
    // Hands follow the sustained envelope, not the fast vocal vibrato.
    const lift = on ? (phraseAt(t - 0.09).power + 2 * v.power + phraseAt(t + 0.09).power) * 0.25 : 0;
    key.intensity = wing?.dark ? 0 : 64;
    lamp.visible = on;
    lips.scale.set(v.width, 0.11 + (on ? v.jaw : 0), 1);
    eyes.scale.y = Math.max(0.045, Math.min(1, Math.abs((t % 3.81) - 2.87) * 11, 1.1 - 0.99 * lift ** 4));
    bust.rotation.set(-0.057 * lift, 0.125 * sin(t * 1.22), 0.056 * sin(t * 1.45));
    bust.position.y = 1.084 + 0.017 * lift + 0.018 * v.inhale;
    head.rotation.set(0.061 - 0.201 * lift, 0.162 + 0.115 * sin(t * 1.76), -0.087 * cos(t * 1.62));
    for (const act of arms) act(t, lift);
  };
}

function staffActor(parent, kit, role) {
  const actor = joint(parent, role),
    a = atelier(kit),
    { shape, oval, block, stroke, jewel } = a;
  const singer = role === 'singer',
    steward = role === 'steward',
    coat = singer ? 0x216078 : steward ? wine : 0x198c82;
  const body = joint(actor, 'uniform', 0, 0.83),
    head = joint(body, 'head', 0, 0.84, 0.026);
  const { eyes, lips } = portrait(a, head, role);
  head.scale.setScalar(steward ? 1.06 : 0.9);
  shape(
    body,
    coat,
    [
      [steward ? -0.19 : 0.08, steward ? 0.289 : 0.219, steward ? 0.207 : 0.164],
      [0.12, 0.212, 0.159],
      [0.23, 0.177, 0.144],
      [0.47, 0.263, 0.173],
      [0.541, 0.228, 0.136],
      [0.598, 0.104, 0.097],
      [0.664, 0.093, 0.09],
    ],
    0.009
  );
  shape(body, ink, [
    [0.062, 0.238, 0.186],
    [0.17, 0.213, 0.17],
  ]);
  for (const s of sides) {
    stroke(body, gold, 0.014, [0, 0.234, 0.151], [s * 0.137, 0.472, 0.151], [s * 0.093, 0.573, 0.101]);
    oval(body, singer ? pearl : ink, s * 0.053, 0.522, 0.15, 0.065, 0.041, 0.024, -s * 0.25);
    if (singer) oval(body, 0x95efdf, s * 0.243, 0.465, 0, 0.124, 0.126, 0.116, 0, 0.009);
  }
  if (singer) {
    shape(
      body,
      coat,
      [
        [-0.656, 0.342, 0.316],
        [-0.183, 0.258, 0.184],
        [0.089, 0.209, 0.157],
      ],
      0.008
    );
    shape(body, gold, [
      [-0.621, 0.347, 0.319],
      [-0.589, 0.338, 0.319],
    ]);
  }
  for (let i = 0; i < 3; i++) oval(body, gold, 0, 0.204 + i * 0.081, 0.167, 0.017);
  if (!steward && !singer) {
    shape(body, ink, [
      [-0.294, 0.284, 0.194],
      [-0.046, 0.257, 0.179],
      [0.113, 0.216, 0.16],
    ]);
    block(body, 0x40405b, 0, -0.038, 0.187, 0.282, 0.159, 0.041);
    for (let i = -2; i <= 2; i++) {
      block(body, gold, i * 0.047, 0.06, 0.185, 0.021, 0.062, 0.015);
      oval(body, 0xf394a8, i * 0.047, 0.102, 0.19, 0.021, 0.033, 0.024);
    }
  }
  const limbs = sides.map((s) => {
    const leg = joint(actor, 'leg', s * 0.131, 0.808),
      arm = joint(body, 'sleeve', s * 0.25, 0.47);
    shape(
      leg,
      ink,
      [
        [-0.74, 0.07, 0.07],
        [-0.398, 0.086, 0.083],
        [0, 0.113, 0.111],
      ],
      0.008
    );
    oval(leg, ink, 0, -0.742, 0.043, 0.087, 0.066, 0.148, 0, 0.007);
    const raised = s > 0 && !steward;
    if (!singer) oval(arm, coat, 0, 0, 0, 0.087, 0.089, 0.092, 0, 0.007);
    const y = raised ? -0.089 : -0.49,
      z = raised ? 0.271 : 0.106;
    stroke(arm, coat, 0.077, [0, 0, 0], [s * 0.086, -0.281, 0.012], [s * 0.081, y, z]);
    oval(arm, silk, s * 0.081, y, z, 0.073, 0.083, 0.073, 0, 0.006);
    if (raised) {
      if (singer) {
        for (const d of sides)
          block(arm, silk, 0.075 + d * 0.087, 0.018, 0.309, 0.185, 0.243, 0.018, 0.006, 0.004);
        for (let i = 0; i < 5; i++) block(arm, ink, 0.075, 0.031 + i * 0.013, 0.322, 0.269, 0.004, 0.005);
        for (let i = 0; i < 6; i++) {
          const x = -0.04 + i * 0.047,
            y = 0.042 + 0.021 * sin(i * 1.6);
          oval(arm, ink, x, y, 0.33, 0.012, 0.008, 0.004, 0.37);
          block(arm, ink, x + 0.009, y + 0.021, 0.33, 0.005, 0.044, 0.005);
        }
      } else {
        block(arm, ink, 0.081, -0.04, 0.271, 0.039, 0.318, 0.04);
        block(arm, gold, 0.081, 0.107, 0.271, 0.069, 0.083, 0.066);
        oval(arm, 0xff9fa9, 0.081, 0.193, 0.271, 0.072, 0.089, 0.068, 0, 0.005);
      }
    } else if (!steward && !singer) {
      block(arm, wine, -0.128, -0.63, 0.118, 0.158, 0.24, 0.347, 0.023, 0.007);
      jewel(arm, gold, -0.211, -0.629, 0.118, 0.02, 0.067, 0.065);
    }
    return (phase) => {
      leg.rotation.x = s * 0.318 * sin(phase);
      arm.rotation.x = raised ? 0.106 * sin(phase * 0.5) : -s * 0.365 * sin(phase);
    };
  });
  a.finish();
  return {
    actor,
    pose(data, t) {
      actor.visible = true;
      actor.position.set(data.x, 0, data.z);
      actor.rotation.y = PI - data.yaw;
      const phase = t * (steward ? 5.8 : 6.48);
      body.position.y = 0.83 + 0.024 * Math.abs(sin(phase));
      head.rotation.y = 0.212 * sin(t * 2.15);
      eyes.scale.y = Math.min(1, 0.04 + Math.abs((t % 3.8) - 2.4) * 12);
      lips.scale.y = singer ? 0.36 + 0.26 * sin(t * 7) : 0.118;
      for (const pose of limbs) pose(phase);
    },
  };
}
export function buildEnsemble(root, kit, balcony = false) {
  const perform = solo(root, kit, balcony),
    pool = new Map();
  return {
    update(s, t, dt, p) {
      perform(s.wing, t);
      if (balcony) return;
      for (const group of pool.values()) group.used = 0;
      for (const data of s.wing?.staff ?? []) {
        if (!pool.has(data.role)) pool.set(data.role, { used: 0, cast: [] });
        const group = pool.get(data.role),
          i = group.used++;
        const member = (group.cast[i] ??= staffActor(root, kit, data.role));
        member.pose(data, t + i * 1.29);
      }
      for (const { used, cast } of pool.values())
        for (let i = used; i < cast.length; i++) cast[i].actor.visible = false;
    },
  };
}

function service(a, rig) {
  const { shape, oval, stroke } = a,
    tray = joint(rig, 'silver-service');
  shape(
    tray,
    silver,
    [
      [0, 0, 0],
      [0.005, 0.287, 0.287],
      [0.039, 0.323, 0.323],
      [0.043, 0, 0],
    ],
    0.006,
    36
  );
  shape(
    tray,
    gold,
    [
      [0.031, 0.322, 0.322],
      [0.046, 0.325, 0.325],
    ],
    0,
    36
  );
  const dome = joint(tray, 'cloche', 0.066, 0.045);
  shape(
    dome,
    0xb7d2ef,
    [
      [0, 0.211, 0.211],
      [0.027, 0.211, 0.211],
      [0.032, 0.201, 0.201],
      [0.104, 0.185, 0.185],
      [0.163, 0.135, 0.135],
      [0.192, 0.076, 0.076],
      [0.198, 0, 0],
    ],
    0.006,
    32
  );
  shape(dome, 0x537299, [
    [0.028, 0.208, 0.208],
    [0.043, 0.204, 0.204],
  ]);
  oval(dome, brass, 0, 0.203, 0, 0.022, 0.036, 0.022);
  oval(dome, gold, 0, 0.235, 0, 0.046, 0.029, 0.046, 0, 0.004);
  for (const d of sides) {
    stroke(
      dome,
      pearl,
      0.008,
      [-0.108, 0.066, d * 0.166],
      [-0.094, 0.126, d * 0.141],
      [-0.056, 0.174, d * 0.103]
    );
    // Small cherry petits fours, fluted pastry and a piped rosette.
    const cake = joint(tray, 'dessert', -0.198, 0.044, d * 0.08);
    shape(
      cake,
      0xe49d51,
      [
        [0, 0.058, 0.058],
        [0.076, 0.071, 0.071, 0, 0, 0.06],
      ],
      0.004,
      30
    );
    oval(cake, 0xff95ac, 0, 0.086, 0, 0.071, 0.032, 0.071);
    oval(cake, pearl, 0, 0.108, 0, 0.048, 0.03, 0.048);
    oval(cake, scarlet, 0, 0.143, 0, 0.027);
    oval(cake, 0x0d8858, 0.026, 0.153, 0, 0.031, 0.011, 0.019, 0.69);
  }
  return tray;
}
function jacket(a, node) {
  const { shape, oval, stroke, jewel, block } = a;
  shape(
    node,
    pearl,
    [
      [0.609, 0.225, 0.179],
      [0.617, 0.223, 0.181],
      [0.777, 0.171, 0.143],
      [0.929, 0.232, 0.17],
      [1.022, 0.244, 0.162],
      [1.093, 0.165, 0.128],
      [1.159, 0.111, 0.109],
      [1.206, 0.1, 0.091],
    ],
    0.009
  );
  oval(node, ink, 0, 0.598, 0, 0.218, 0.088, 0.169);
  shape(
    node,
    wine,
    [
      [0.624, 0.235, 0.193],
      [0.704, 0.21, 0.176],
      [0.735, 0.194, 0.166],
    ],
    0.005
  );
  shape(node, gold, [
    [0.654, 0.231, 0.192],
    [0.665, 0.228, 0.191],
  ]);
  for (const s of sides) {
    stroke(
      node,
      ink,
      0.028,
      [s * 0.114, 1.112, 0.093],
      [s * 0.153, 1.011, 0.133],
      [s * 0.096, 0.934, 0.162],
      [0, 0.792, 0.149]
    );
    oval(node, ink, s * 0.073, 1.067, 0.182, 0.075, 0.05, 0.024, s * 0.19, 0.003);
    oval(node, wine, s * 0.084, 1.066, 0.193, 0.059, 0.044, 0.024, s * 0.19);
    for (let i = 0; i < 3; i++)
      oval(node, brass, s * (0.064 + 0.019 * i), 0.763 + i * 0.069, 0.142 + i * 0.006, 0.014, 0.014, 0.009);
    stroke(
      node,
      ink,
      0.016,
      [s * 0.12, 1.12, -0.085],
      [s * 0.13, 1.056, -0.124],
      [s * 0.073, 0.98, -0.167],
      [0, 0.94, -0.182]
    );
    oval(node, wine, s * 0.049, 0.656, -0.196, 0.068, 0.035, 0.025, s * 0.56, 0.004);
    oval(node, wine, s * 0.046, 0.559, -0.198, 0.024, 0.098, 0.013, s * 0.44);
  }
  block(node, wine, 0.129, 0.946, 0.148, 0.083, 0.018, 0.016);
  jewel(node, gold, 0.129, 0.971, 0.154, 0.034, 0.033, 0.011);
  oval(node, scarlet, 0, 1.068, 0.198, 0.04, 0.034, 0.031, 0, 0.004);
  jewel(node, gold, 0, 0.921, -0.176, 0.031, 0.055);
  jewel(node, wine, 0, 0.921, -0.193, 0.017, 0.031);
}
function sleeve(a, upper, lower, hand) {
  const { shape, oval } = a;
  shape(
    upper,
    pearl,
    [
      [-0.064, 0, 0],
      [-0.043, 0.089, 0.089],
      [0.04, 0.103, 0.103],
      [0.214, 0.073, 0.073],
      [0.245, 0.062, 0.062],
    ],
    0.007
  );
  shape(
    lower,
    pearl,
    [
      [-0.045, 0.055, 0.055],
      [0.031, 0.078, 0.078],
      [0.207, 0.069, 0.069],
      [0.23, 0.058, 0.058],
    ],
    0.006
  );
  shape(lower, ink, [
    [0.139, 0.08, 0.08],
    [0.186, 0.079, 0.079],
  ]);
  shape(lower, gold, [
    [0.153, 0.081, 0.081],
    [0.166, 0.081, 0.081],
  ]);
  oval(hand, pearl, 0, 0, 0, 0.075, 0.08, 0.067, 0, 0.006);
  for (let i = -1; i <= 1; i++) oval(hand, pearl, 0, 0.041 * i, 0.057, 0.063, 0.029, 0.04, 0, 0.003);
  oval(hand, pearl, -0.057, 0.029, 0.035, 0.033, 0.039, 0.037, 0, 0.004);
}
const fittings = new WeakMap();
function fit(actor, kit) {
  const get = (n) => actor.getObjectByName(n),
    rig = get('rig'),
    a = atelier(kit),
    own = [],
    original = [];
  function overlay(bone, name) {
    const parent = get(bone);
    for (const part of parent.children) if (part.isMesh || part.name.startsWith('pouch')) original.push(part);
    const node = joint(parent, name);
    own.push(node);
    return node;
  }
  jacket(a, overlay('outfit', 'dinner-jacket'));
  for (const s of sides)
    sleeve(
      a,
      overlay('shoulder' + s, 'white sleeve'),
      overlay('elbow' + s, 'cuff'),
      overlay('paw' + s, 'white glove')
    );
  // The carrying arm is an alternate rig, so taking the tray off never
  // overwrites a gameplay pose or leaves a cumulative wrist rotation.
  const carry = joint(rig, 'carrying'),
    upper = joint(carry, 'upper'),
    fore = joint(carry, 'forearm'),
    palm = joint(carry, 'palm');
  sleeve(a, upper, fore, palm);
  palm.rotation.z = -PI / 2;
  const tray = service(a, rig),
    arm = [get('shoulder1'), get('elbow1'), get('paw1')];
  a.finish();
  const elbow = new V(),
    wrist = new V(),
    bend = new V(0.196, -0.177, 0.074),
    reach = new V(0.389, 0.045, 0.211);
  return (waiter, serving) => {
    for (const part of original) part.visible = !waiter;
    for (const part of own) part.visible = waiter;
    for (const bone of arm) bone.visible = !serving;
    tray.visible = carry.visible = serving;
    if (serving) {
      const origin = arm[0].position;
      elbow.copy(origin).add(bend);
      wrist.copy(origin).add(reach);
      span(upper, origin, elbow, 0.216);
      span(fore, elbow, wrist, 0.23);
      palm.position.copy(wrist);
      tray.position.copy(wrist);
      tray.position.y += 0.078;
    }
  };
}
export function dressWaiter(actor, kit, p) {
  const waiter = !!p.waiter,
    serving = !!p.tray;
  if (!fittings.has(actor)) {
    if (!waiter && !serving) return;
    fittings.set(actor, fit(actor, kit));
  }
  fittings.get(actor)(waiter, serving);
}
