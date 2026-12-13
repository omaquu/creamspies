import * as T from 'three';
import { paint, rng } from './proceduralTextures.js';
import { walls, rooms, furniture, points } from './wingPlan.js';

const { sin, cos, PI } = Math;
const sides = [-1, 1];
const ink = 0x151425,
  oxblood = 0x421d32,
  velvet = 0x9e213f,
  red = 0xe43950;
const bronze = 0x935336,
  gold = 0xefab51,
  honey = 0xffdf8b,
  ivory = 0xfff0cc;
const steel = 0x445576,
  silver = 0x95acbc,
  ice = 0xd0edf2,
  teal = 0x226074;

// Cut velvet: deep scallops and parallel woven gold bands follow the folds,
// rather than straight rows of trim hovering in front of the cloth.
function drape(root) {
  const pos = [],
    colors = [],
    indices = [];
  const layers = [
    [
      [0, 0],
      [0.24, 0],
      [0.29, 1],
      [0.38, 0],
      [0.5, 1],
      [0.57, 0],
      [3, 0],
      [8, 0],
      [11, 0],
    ],
    [
      [0, 1],
      [0.08, 0],
      [0.17, 1],
      [0.22, 0],
      [1, 0],
      [5, 0],
    ],
  ];
  for (const [layer, rows] of layers.entries()) {
    for (let i = 0; i <= 576; i++) {
      const x = ((i - 288) * 13) / 288;
      const bow = 0.56 * (1 - (x / 13) ** 2);
      const wave = cos(x * PI * 3),
        scallop = 0.5 + 0.5 * cos((x * PI) / 2);
      for (const [j, [height, trim]] of rows.entries()) {
        const y = layer ? 7 - 1.5 * scallop + height : height;
        const z = 15.99 + bow + 0.18 * wave - layer * 0.42;
        const v = pos.length / 3,
          n = rows.length;
        const color = new T.Color(trim ? honey : 0xe11c41);
        color.multiplyScalar(
          (0.57 - 0.39 * wave - 0.14 * sin(3 * x * PI)) *
            (trim ? 1.55 : layer ? 0.68 : 0.27 + 0.84 * sin((PI * y) / 11))
        );
        pos.push(x, y, z);
        colors.push(color.r, color.g, color.b);
        if (i && j) indices.push(v - n - 1, v - n, v, v, v - 1, v - n - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  mesh.name = 'Grand drape';
  root.add(mesh);
  return mesh;
}

function stageLights(root, kit) {
  const pool = new T.Group();
  pool.name = 'Footlights';
  root.add(pool);
  for (const i of [-1, 0, 1]) {
    const r = i ? 2 : 3.2;
    const beam = new T.Mesh(new T.CylinderGeometry(0.13, r, 10, 40, 1, true), kit.fx.cone);
    beam.position.set(6 * i, 5, i ? 12 : 9);
    const disc = new T.Mesh(
      new T.CircleGeometry(r, 48),
      new T.MeshBasicMaterial({
        color: 0xffce78,
        transparent: true,
        opacity: i ? 0.11 : 0.21,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    );
    disc.position.set(beam.position.x, 0.024, beam.position.z);
    disc.rotation.x = -PI / 2;
    pool.add(beam, disc);
  }
  const key = new T.SpotLight(0xffda98, 134, 15, 0.41, 0.5);
  key.position.set(0, 8, 10);
  key.target.position.set(0, 0, 9);
  pool.add(key, key.target);
  return pool;
}

export function buildWings(root, kit) {
  root.background = new T.Color(0x17142c);
  root.fog = new T.Fog(0x28213d, 13, 45);
  const fill = new T.HemisphereLight(0xffedff, 0xc199bf, 1.65);
  const key = new T.DirectionalLight(0xffdbab, 2.2);
  key.position.set(-11, 28, 12);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -32, right: 32, top: 28, bottom: -28, far: 72 });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.024;
  root.add(fill, key);
  const mat = kit.toon(0xffffff, { vertexColors: true });
  const cuts = [];
  floors(root, kit);
  partitions(root, mat, cuts);
  for (const f of furniture) cuts.push(furnish(root, mat, f));
  const curtain = drape(root),
    pool = stageLights(root, kit);
  const cake = prize(root, mat, cuts);
  backstage(root, mat, cuts);
  serviceWalls(root, mat, cuts);
  cuts.push(curtain);
  const reveal = sightLines(cuts);
  return {
    update(s, t, dt, p, eye) {
      const dark = !!s.wing?.dark;
      pool.visible = !dark;
      reveal(p, eye);
      if (s.stolen) cake.visible = false;
      curtain.material.color.set(dark ? 0x766aa6 : 0xffffff);
      key.intensity = dark ? 0.55 : 2.2;
      fill.intensity = dark ? 0.97 : 1.65;
      fill.color.set(dark ? 0x87a9ff : 0xffedff);
    },
  };
}

// A single indexed buffer per independently removable wall or prop. Local +Z
// is the decorated face; all measurements below (including radii) are metres.
const cube = new T.BoxGeometry(),
  orb = new T.SphereGeometry(1, 10, 7);
const tube = new T.CylinderGeometry(1, 1, 1, 12);
function batch(root, mat, name, x = 0, z = 0, angle = 0) {
  const pos = [],
    normal = [],
    color = [],
    idx = [];
  const c = new T.Color(),
    q = new T.Quaternion(),
    v = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  function shape(geo, tint, x, y, z, w, h, d, rotation) {
    const offset = pos.length / 3;
    c.set(tint);
    for (let i = 0; i < geo.attributes.position.count; i++) {
      v.fromBufferAttribute(geo.attributes.position, i);
      v.set(v.x * w, v.y * h, v.z * d);
      if (rotation) v.applyQuaternion(rotation);
      pos.push(v.x + x, v.y + y, v.z + z);
      v.fromBufferAttribute(geo.attributes.normal, i);
      v.set(v.x / w, v.y / h, v.z / d).normalize();
      if (rotation) v.applyQuaternion(rotation);
      normal.push(v.x, v.y, v.z);
      color.push(c.r, c.g, c.b);
    }
    for (const index of geo.index.array) idx.push(index + offset);
  }
  function box(t, x, y, z, w, h, d, a = 0) {
    shape(cube, t, x, y, z, w, h, d, a && q.setFromAxisAngle(v.set(0, 0, 1), a));
  }
  function ball(t, x, y, z, w, h = w, d = w) {
    shape(orb, t, x, y, z, w, h, d);
  }
  function drum(t, x, y, z, r, h, top = r, n = 16) {
    shape(new T.CylinderGeometry(top, r, h, n), t, x, y, z, 1, 1, 1);
  }
  function rod(t, x, y, z, u, b, j, r) {
    v.set(u - x, b - y, j - z);
    shape(
      tube,
      t,
      (x + u) / 2,
      (y + b) / 2,
      (z + j) / 2,
      r,
      v.length(),
      r,
      q.setFromUnitVectors(up, v.normalize())
    );
  }
  function finish() {
    const geo = new T.BufferGeometry();
    for (const [k, data] of Object.entries({ position: pos, normal, color }))
      geo.setAttribute(k, new T.Float32BufferAttribute(data, 3));
    geo.setIndex(idx);
    const mesh = new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.set(x, 0, z);
    mesh.rotation.y = angle;
    root.add(mesh);
    return mesh;
  }
  return { box, ball, drum, rod, finish };
}

// One hand-painted floor atlas: the pattern, parquet seams and contact shadows
// use plan coordinates, so a change to the doors cannot leave a painted wall.
function floorArt(c, w, h) {
  const random = rng(153);
  c.scale(w / 44, h / 42);
  c.translate(22, 24);
  c.fillStyle = '#593747';
  c.fillRect(-22, -24, 44, 42);
  for (const { x, z, w, d, name } of rooms) {
    const tile = /Kitchen|Laundry|Patisserie/.test(name);
    const stage = name === 'Stage',
      hall = /hall|door/.test(name);
    c.save();
    c.translate(x - w / 2, z - d / 2);
    c.beginPath();
    c.rect(0, 0, w, d);
    c.clip();
    if (tile) {
      c.fillStyle = '#2c3748';
      c.fillRect(0, 0, w, d);
      for (let i = 0; i < w * 2; i++)
        for (let j = 0; j < d * 2; j++) {
          c.fillStyle = (i + j) % 2 ? '#8296a3' : '#9daeb4';
          c.fillRect(i / 2 + 0.009, j / 2 + 0.009, 0.482, 0.482);
          c.save();
          c.translate(i / 2, j / 2);
          c.rotate(PI / 4);
          c.fillStyle = '#304159';
          c.fillRect(-0.068, -0.068, 0.136, 0.136);
          c.restore();
        }
    } else {
      c.fillStyle = '#452338';
      c.fillRect(0, 0, w, d);
      const wood = stage
        ? ['#a65d44', '#925047', '#b36949', '#ac634d']
        : ['#794044', '#844946', '#874846', '#985651'];
      for (let i = 0; i < w; i++)
        for (let j = 0; j < d; j++) {
          c.save();
          c.translate(i + 0.5, j + 0.5);
          if (!stage && (i + j) % 2) c.rotate(PI / 2);
          for (let k = 0; k < 4; k++) {
            c.fillStyle = wood[Math.floor(random() * 4)];
            c.fillRect(-0.495, k * 0.25 - 0.493, 0.99, 0.237);
            c.fillStyle = '#ffc88b35';
            c.fillRect(-0.49, k * 0.25 - 0.49, 0.98, 0.014);
            c.fillStyle = '#43162b30';
            c.fillRect(random() * 0.45 - 0.5, k * 0.25 - 0.36, 0.49, 0.012);
          }
          c.restore();
        }
    }
    const rug = /Green room|Makeup|Dressing|Wardrobe/.test(name);
    if (rug || hall) {
      const left = hall ? 0.35 : w * 0.22,
        top = hall ? 1 : d * 0.22;
      c.fillStyle = hall ? '#78213b' : '#255164';
      c.fillRect(left, top, w - 2 * left, d - 2 * top);
      c.strokeStyle = '#db9554';
      for (const e of [0.09, 0.17]) {
        c.lineWidth = e < 0.1 ? 0.043 : 0.021;
        c.strokeRect(left + e, top + e, w - 2 * (left + e), d - 2 * (top + e));
      }
      for (let i = w / 2 - Math.floor(w / 2 - left - 0.6); i < w - left - 0.4; i++) {
        c.save();
        c.translate(i, d / 2);
        c.rotate(PI / 4);
        c.lineWidth = 0.045;
        c.strokeStyle = '#ffcb7955';
        c.strokeRect(-0.225, -0.225, 0.45, 0.45);
        c.fillStyle = '#ffc86b63';
        c.fillRect(-0.08, -0.08, 0.16, 0.16);
        c.restore();
      }
    }
    c.lineWidth = 0.043;
    c.strokeStyle = '#e5a56c';
    c.strokeRect(0.34, 0.34, w - 0.68, d - 0.68);
    c.restore();
  }
  for (const { x, z, w, d } of [...walls, ...furniture]) {
    c.fillStyle = '#0c092917';
    for (let i = 0; i < 11; i++) {
      const r = 0.009 * i * i;
      c.fillRect(x - w / 2 - r, z - d / 2 - r, w + 2 * r, d + 2 * r);
    }
  }
}
function floors(root, kit) {
  const map = typeof document === 'undefined' ? null : paint(2816, 2688, floorArt);
  const floor = new T.Mesh(new T.PlaneGeometry(44, 42), kit.toon(0xffffff, { map }));
  floor.rotation.x = -PI / 2;
  floor.position.z = -3;
  floor.receiveShadow = true;
  floor.name = 'Marquetry';
  root.add(floor);
}

function plaque(parent, text, w, x, y, z, angle = 0) {
  if (typeof document === 'undefined') return;
  const map = paint(512, 112, (c) => {
    c.fillStyle = '#201829';
    c.fillRect(0, 0, 512, 112);
    c.strokeStyle = '#e5ad5f';
    c.lineWidth = 5;
    c.strokeRect(6, 6, 500, 100);
    c.fillStyle = '#ffecb3';
    c.font = 'bold 60px Georgia';
    c.textAlign = 'center';
    c.fillText(text.toUpperCase(), 256, 76, 424);
    for (const u of [25, 487]) {
      c.beginPath();
      c.arc(u, 56, 6, 0, PI * 2);
      c.fill();
    }
  });
  const board = new T.Mesh(new T.PlaneGeometry(w, (w * 112) / 512), new T.MeshBasicMaterial({ map }));
  board.position.set(x, y, z);
  board.rotation.y = angle;
  board.name = text;
  parent.add(board);
}

function partitions(root, mat, cuts) {
  const base = batch(root, mat, 'Thresholds');
  for (const wall of walls) {
    const { x, z, w, d, h } = wall,
      along = w > d,
      length = along ? w : d;
    base.box(ink, x, 0.055, z, w + 0.035, 0.11, d + 0.035);
    if (z === 16) {
      // the middle bay is the curtain itself
      for (const s of sides) panel(17.5 * s, z, 9, d, 5.1, 0);
    } else {
      const count = Math.ceil(length / 10),
        span = length / count;
      for (let j = 0; j < count; j++) {
        const u = (j + 0.5 - count / 2) * span;
        panel(x + (along ? u : 0), z + (along ? 0 : u), span, Math.min(w, d), h, along ? 0 : PI / 2);
      }
    }
  }
  base.finish();
  function panel(x, z, w, d, h, a) {
    const b = batch(root, mat, 'Wainscot', x, z, a);
    const color = z < -13 ? 0x346071 : x > 9 && z < -4 ? 0x417575 : x < -9 && z < -4 ? 0x903d5a : 0x573252;
    b.box(color, 0, h / 2, 0, w + 0.001, h, d);
    b.box(ink, 0, 0.64, 0, w, 1.14, d + 0.042);
    for (const [y, t, r] of [
      [0.23, bronze, 0.09],
      [1.17, gold, 0.045],
      [1.26, oxblood, 0.105],
      [h - 0.52, gold, 0.04],
      [h - 0.16, ink, 0.31],
      [h - 0.31, bronze, 0.075],
    ])
      b.box(t, 0, y, 0, w, r, d + 0.09);
    const n = Math.max(1, Math.round(w / 2.35)),
      span = w / n;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * span - w / 2;
      b.box(oxblood, u, 0.69, 0, span - 0.13, 0.72, d + 0.065);
      for (const s of sides) {
        b.box(bronze, u + s * (span / 2 - 0.08), h / 2, 0, 0.047, h - 0.45, d + 0.049);
        b.box(gold, u + s * 0.085, 1.59, 0, 0.035, 0.43, d + 0.061, -s * 0.44);
      }
      b.box(bronze, u, 1.93, 0, 0.135, 0.135, d + 0.063, PI / 4);
      if (i % 2 === 0) {
        b.box(ink, u, 2.95, 0, 0.35, 0.9, d + 0.08);
        b.box(gold, u, 2.99, 0, 0.25, 0.78, d + 0.19);
        b.box(new T.Color(3, 1.65, 0.62), u, 3.04, 0, 0.19, 0.55, d + 0.23);
        b.box(bronze, u, 2.64, 0, 0.45, 0.085, d + 0.28);
      }
    }
    const mesh = b.finish();
    if (!a && w > 3.1) {
      for (const s of sides) {
        const room = rooms.find(
          (r) => Math.abs(r.x - x) < r.w / 2 && Math.abs(r.z - (z - s * 0.5)) < r.d / 2
        );
        if (room && !/hall|door/.test(room.name))
          plaque(mesh, room.name, 2.6, 0, h - 1.09, s * (d / 2 + 0.04), s < 0 ? PI : 0);
      }
    }
    cuts.push(mesh);
  }
}

const bulb = new T.Color(4, 2.4, 0.95),
  led = new T.Color(0.12, 2.5, 1.7);
function furnish(root, mat, f) {
  const { type, x, z, h } = f,
    w = Math.max(f.w, f.d),
    d = Math.min(f.w, f.d),
    a = w / 2,
    b = d / 2;
  const angle =
    f.d > f.w ? ((x < -15 ? 1 : -1) * PI) / 2 : z === 13 || (z > -9 && z < 0 && type !== 'case') ? PI : 0;
  const g = batch(root, mat, type, x, z, angle);
  const { box, ball, rod, drum } = g;
  if (type === 'vanity') {
    box(oxblood, 0, 0.49, -0.28, w, 0.84, d - 0.6);
    box(gold, 0, 0.91, -0.28, w, 0.07, d - 0.56);
    box(ivory, 0, 0.97, -0.28, w, 0.075, d - 0.56);
    const n = Math.round(w / 2.4);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * w) / n - a,
        r = (w / n) * 0.4;
      for (const s of sides) {
        box(velvet, u + s * r * 0.52, 0.5, b - 0.55, r, 0.66, 0.05);
        ball(gold, u + s * r * 0.52, 0.68, b - 0.5, 0.065);
      }
      box(ink, u, 1.74, -b + 0.2, 2 * r, 1.6, 0.18);
      box(gold, u, 1.75, -b + 0.31, 2 * r - 0.08, 1.53, 0.06);
      box(steel, u, 1.75, -b + 0.35, 2 * r - 0.19, 1.43, 0.04);
      box(silver, u, 1.75, -b + 0.38, 2 * r - 0.31, 1.26, 0.04);
      for (const s of [-0.35, -0.11, 0.48])
        box(ice, u + s, 1.75, -b + 0.415, s > 0 ? 0.21 : 0.07, 1.34, 0.02, -0.39);
      for (const s of sides)
        for (let j = 0; j < 5; j++) ball(bulb, u + s * (r - 0.1), 1.2 + j * 0.303, -b + 0.42, 0.071);
      for (let j = -2; j <= 2; j++) ball(bulb, u + j * r * 0.32, 2.42, -b + 0.42, 0.07);
      drum(bronze, u, 0.24, b - 0.24, 0.08, 0.42);
      drum(gold, u, 0.08, b - 0.24, 0.3, 0.06);
      drum(velvet, u, 0.53, b - 0.24, 0.34, 0.15);
      drum(gold, u, 0.51, b - 0.24, 0.347, 0.025);
      for (let j = 0; j < 4; j++) {
        const l = u - 0.72 + j * 0.21,
          f = j % 2 ? 0.2 : 0.12;
        drum([red, teal, steel, velvet][j], l, 1 + f / 2, 0, 0.084, f);
        drum(gold, l, 1.04 + f, 0, 0.048, 0.08);
      }
      drum(oxblood, u + 0.46, 1.04, 0.02, 0.22, 0.07);
      drum(0xff9982, u + 0.46, 1.08, 0.02, 0.18, 0.018);
    }
  } else if (type === 'rack') {
    for (const s of sides) {
      const u = s * (a - 0.08);
      box(ink, u, 0.11, 0, 0.15, 0.13, d);
      rod(gold, u, 0.11, 0, u, h, 0, 0.052);
      ball(honey, u, h, 0, 0.084);
    }
    rod(bronze, -a, h, 0, a, h, 0, 0.055);
    const n = Math.floor((w - 0.35) / 1.07);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * (w - 0.25)) / n - a + 0.125;
      const suit = i === Math.floor(n / 2);
      const color = suit ? ink : [red, teal, 0x714083, 0x277985, velvet][i];
      rod(gold, u, h, 0, u, h - 0.32, 0, 0.034);
      ball(color, u, h - 0.47, 0, 0.405, 0.237, 0.215);
      drum(color, u, h - 0.73, 0, 0.216, 0.48, 0.35);
      drum(color, u, (h - 0.8) / 2, 0, suit ? 0.34 : 0.525, h - 1.22, 0.215);
      drum(gold, u, h - 0.96, 0, 0.244, 0.079);
      for (const s of sides) {
        rod(color, u + s * 0.33, h - 0.44, 0, u + s * 0.45, h - (suit ? 1.24 : 0.67), 0.06, 0.108);
        if (suit) {
          box(ivory, u + s * 0.064, h - 0.52, 0.206, 0.16, 0.44, 0.03, s * 0.34);
          ball(red, u + s * 0.067, h - 0.41, 0.266, 0.084, 0.056, 0.053);
          box(steel, u + s * 0.158, h - 0.6, 0.18, 0.08, 0.385, 0.079, -s * 0.44);
        } else {
          ball(honey, u + s * 0.33, h - 0.48, 0.02, 0.15, 0.14, 0.15);
          for (let j = 1; j <= 3; j++)
            rod(color, u + s * j * 0.045, h - 0.96, 0.17, u + s * j * 0.135, 0.22, 0.51 - j * 0.06, 0.047);
        }
      }
      if (!suit) drum(honey, u, 0.234, 0, 0.53, 0.056, 0.515);
    }
  } else if (type === 'console') {
    box(ink, 0, 0.55, 0, w, 1.04, d);
    box(steel, 0, 1.11, 0, w, 0.09, d);
    for (const s of sides) {
      box(bronze, s * (a - 0.065), 0.68, 0, 0.13, 1.18, d);
      box(ink, s * 1.22, 1.23, -0.52, 2.18, 0.24, 0.46);
      for (let i = 0; i < 10; i++) {
        const u = s * (0.38 + i * 0.19);
        box(ink, u, 1.17, 0.39, 0.04, 0.027, 0.56);
        box(ice, u, 1.21, 0.38 + 0.2 * sin(i * 8), 0.13, 0.061, 0.095);
        box(i % 3 === 0 ? red : led, u, 1.17, -0.05, 0.12, 0.038, 0.086);
        box(i % 4 ? led : bulb, u, 1.36, -0.5, 0.099, 0.022, 0.12 + 0.17 * Math.abs(sin(i)));
      }
    }
    drum(ink, 0, 1.205, 0.34, 0.239, 0.116);
    drum(new T.Color(4, 0.05, 0.04), 0, 1.327, 0.34, 0.18, 0.13);
  } else if (type === 'case' || type === 'cart') {
    const cart = type === 'cart';
    box(cart ? 0xbd9e87 : steel, 0, h / 2 + 0.1, 0, w - 0.06, h - 0.22, d - 0.06);
    for (const y of [0.23, h * 0.67, h - 0.058]) box(cart ? teal : ink, 0, y, 0, w, 0.088, d);
    for (const s of sides)
      for (const k of sides) {
        const u = (a - 0.069) * s,
          v = (b - 0.07) * k;
        box(silver, u, h / 2 + 0.086, v, 0.14, h - 0.18, 0.14);
        ball(ink, u * 0.92, 0.122, v * 0.85, 0.105, 0.122, 0.098);
        if (!cart) box(gold, u * 0.7, h * 0.67, v + k * 0.071, 0.148, 0.22, 0.036);
      }
    if (cart)
      for (let i = 0; i < 8; i++)
        ball(
          i % 3 ? ivory : ice,
          ((i % 4) - 1.5) * 0.57,
          h - 0.02 + 0.05 * sin(i),
          i < 4 ? 0.29 : -0.29,
          0.43,
          0.22,
          0.36
        );
    else for (const s of sides) box(ink, 0, h * 0.37, s * b, 0.59, 0.22, 0.043);
  } else if (type === 'counter') {
    const top = h - 0.09;
    box(teal, 0, h * 0.49, 0, w, h * 0.83, d);
    box(ice, 0, top - 0.065, 0, w, 0.13, d + 0.04);
    for (let i = 0; i < Math.floor(w); i++) {
      const u = i + 0.5 - a + 0.15;
      box(steel, u, 0.53, b, 0.95, 0.81, 0.04);
      box(silver, u, 0.83, b + 0.05, 0.59, 0.058, 0.081);
      if (w > 4 && i < 3) {
        drum(ink, u, top + 0.023, 0, 0.45, 0.045);
        drum(bronze, u, top + 0.155, 0, 0.29, 0.26, 0.34);
        drum(silver, u, top + 0.29, 0, 0.36, 0.04);
        ball(ink, u, top + 0.34, 0, 0.075, 0.05, 0.075);
      } else {
        for (let j = 0; j < 5; j++)
          drum(j % 2 ? ice : ivory, u, top + 0.035 + j * 0.046, 0, 0.31, 0.05, 0.36);
      }
    }
  } else if (type === 'sofa') {
    box(oxblood, 0, 0.33, 0, w, 0.49, d);
    box(teal, 0, 0.88, -b + 0.18, w, 0.85, 0.39);
    for (const s of sides) {
      ball(teal, s * (a - 0.19), 0.69, 0, 0.23, 0.33, b);
      box(gold, s * (a - 0.19), 0.36, 0, 0.21, 0.062, d);
      ball(0x41807d, s * (a / 2 - 0.115), 0.591, 0.1, a * 0.45, 0.174, b - 0.081);
      for (let i = 0; i < 3; i++) ball(gold, s * (0.25 + i * 0.49), 0.98, -b + 0.38, 0.046);
    }
  } else if (type === 'table') {
    for (const s of sides)
      for (const k of sides) drum(bronze, s * (a - 0.18), 0.45, k * (b - 0.18), 0.065, 0.89, 0.108);
    box(oxblood, 0, h - 0.163, 0, w, 0.2, d);
    box(gold, 0, h - 0.11, 0, w + 0.025, 0.031, d + 0.025);
    box(ivory, 0, h - 0.04, 0, w + 0.043, 0.08, d + 0.043);
    if (z > -14)
      for (const s of sides) {
        drum(gold, s * 0.87, h + 0.026, 0, 0.52, 0.049);
        ball(silver, s * 0.87, h + 0.04, 0, 0.46, 0.188, 0.46);
        ball(gold, s * 0.87, h + 0.254, 0, 0.064);
      }
  }
  const mesh = g.finish();
  if (type === 'cart') plaque(mesh, 'Linens', 1.64, 0, 0.53, b + 0.01);
  if (type === 'console') plaque(mesh, 'Mic • Cut', 1.73, 0, 0.66, b + 0.013);
  return mesh;
}

function backstage(root, mat, cuts) {
  const rope = batch(root, mat, 'Fly line', points.rope.x, points.rope.z);
  rope.drum(honey, 0, 5.5, 0, 0.052, 11);
  for (let i = 0; i < 11; i++) {
    rope.drum(bronze, 0, i + 0.16, 0, 0.067, 0.095);
    rope.drum(gold, 0, i + 0.22, 0, 0.074, 0.031);
  }
  rope.drum(ink, 0, 10.94, 0, 0.18, 0.18);
  cuts.push(rope.finish());
  const beam = batch(root, mat, 'Fly rail', 0, points.rope.z);
  beam.box(steel, 0, 11.31, 0, 61, 0.38, 0.16);
  for (const y of [11.11, 11.52]) beam.box(ink, 0, y, 0, 61, 0.074, 0.42);
  beam.drum(gold, points.rope.x, 11.04, 0, 0.108, 0.13);
  cuts.push(beam.finish());
  const sw = batch(root, mat, 'House fuse', points.breaker.x, 2.25);
  sw.box(ink, 0, 1.58, 0, 1.12, 1.55, 0.18);
  sw.box(steel, 0, 1.56, 0.105, 0.98, 1.38, 0.074);
  sw.box(ink, 0, 1.43, 0.151, 0.64, 0.76, 0.045);
  for (const s of sides) {
    sw.rod(gold, s * 0.2, 1.23, 0.17, s * 0.2, 1.56, 0.32, 0.044);
    sw.ball(led, s * 0.28, 1.91, 0.16, 0.062);
  }
  sw.rod(red, -0.31, 1.56, 0.32, 0.31, 1.56, 0.32, 0.088);
  const fuse = sw.finish();
  plaque(fuse, 'Lights', 0.96, 0, 2.13, 0.16);
  cuts.push(fuse);
}

function prize(root, mat, cuts) {
  const { x, z, h } = furniture.find((f) => f.type === 'table' && f.x === points.cake.x);
  const plate = batch(root, mat, 'Cake stand', x, z);
  plate.drum(gold, 0, h + 0.08, 0, 0.43, 0.16, 0.22, 32);
  plate.drum(honey, 0, h + 0.2, 0, 0.48, 0.12, 0.76, 40);
  plate.drum(ivory, 0, h + 0.274, 0, 0.75, 0.035, 0.75, 40);
  cuts.push(plate.finish());
  const g = batch(root, mat, 'Crème couronne', x, z),
    berry = 0xd90934,
    butter = 0xffce81;
  for (let tier = 0; tier < 3; tier++) {
    const r = 0.643 - 0.167 * tier,
      y = h + 0.29 + 0.361 * tier,
      n = 20 - 4 * tier;
    g.drum(butter, 0, y + 0.179, 0, r, 0.362, r, 40);
    g.drum(berry, 0, y + 0.137, 0, r + 0.01, 0.072, r + 0.01, 40);
    g.drum(ivory, 0, y + 0.294, 0, r + 0.021, 0.135, r + 0.021, 40);
    for (let i = 0; i < n; i++) {
      const a = (i * PI * 2) / n,
        u = sin(a),
        v = cos(a);
      g.ball(ivory, u * r, y + 0.226, v * r, 0.057, i % 2 ? 0.089 : 0.14, 0.057);
      g.ball(ivory, u * (r - 0.034), y + 0.377, v * (r - 0.034), 0.093, 0.079, 0.093);
      if (i % 2 === 0) {
        g.ball(berry, u * (r - 0.052), y + 0.475, v * (r - 0.052), 0.071, 0.097, 0.071);
        g.ball(0x288052, u * (r - 0.075), y + 0.557, v * (r - 0.075), 0.049, 0.021, 0.05);
        g.ball(honey, u * (r + 0.004), y + 0.505, v * (r + 0.004), 0.015);
      }
    }
  }
  g.drum(gold, 0, h + 1.523, 0, 0.118, 0.3, 0.189);
  for (let i = 0; i < 6; i++) {
    const a = (PI * i) / 3;
    g.drum(honey, 0.15 * sin(a), h + 1.728, 0.15 * cos(a), 0.073, 0.164, 0.015);
    g.ball(red, 0.15 * sin(a), h + 1.81, 0.15 * cos(a), 0.034);
  }
  const cake = g.finish();
  cuts.push(cake);
  return cake;
}

// Trace the boot line (walls start at the floor), padded sideways for a
// full silhouette. Fan it out near the lens to avoid slivers on a doorway.
function sightLines(objects) {
  const ray = new T.Ray(),
    hit = new T.Vector3();
  const spans = objects.map((mesh) => {
    const box = new T.Box3().setFromObject(mesh);
    if (box.min.y < 3) box.min.y = -1;
    box.expandByScalar(0.16);
    return { mesh, box };
  });
  return (p, eye) => {
    for (const { mesh } of spans) mesh.visible = true;
    if (!p || !eye) return;
    const dx = eye.x - p.x,
      dz = eye.z - p.z,
      scale = Math.hypot(dx, dz) || 1;
    for (const sign of [0, 1, -1]) {
      const x = (sign * dz) / scale,
        z = (-sign * dx) / scale;
      ray.origin.set(p.x + 0.27 * x, (p.y || 0) + 0.07, p.z + 0.27 * z);
      ray.direction.set(eye.x + 1.6 * x, eye.y, eye.z + 1.6 * z).sub(ray.origin);
      const length = ray.direction.lengthSq();
      ray.direction.normalize();
      for (const { mesh, box } of spans) {
        if (!mesh.visible) continue;
        if (mesh.name === 'Fly line' && Math.hypot(p.x - points.rope.x, p.z - points.rope.z) < 0.16) continue;
        if (
          box.containsPoint(ray.origin) ||
          (ray.intersectBox(box, hit) && ray.origin.distanceToSquared(hit) <= length)
        )
          mesh.visible = false;
      }
    }
  };
}

// Industrial fittings are shallow, mounted against the perimeter masonry.
function serviceWalls(root, mat, cuts) {
  const dock = batch(root, mat, 'Loading dock', -21.7, -21, PI / 2);
  dock.box(ink, 0, 1.98, 0, 4.24, 3.96, 0.14);
  for (let i = 0; i < 16; i++) dock.box(i % 2 ? steel : 0x516589, 0, 0.2 + i * 0.2, 0.081, 3.86, 0.19, 0.05);
  for (const s of sides) {
    dock.box(bronze, 1.97 * s, 1.65, 0.085, 0.12, 3.32, 0.08);
    dock.box(led, 1.6 * s, 3.64, 0.1, 0.38, 0.14, 0.08);
    dock.box(ink, s * 0.78, 2.24, 0.13, 1.21, 0.56, 0.05);
    dock.box(teal, s * 0.78, 2.24, 0.16, 1.1, 0.39, 0.04);
  }
  const hatch = dock.finish();
  plaque(hatch, 'Loading • 03', 2.4, 0, 3.64, 0.14);
  cuts.push(hatch);
  const wash = batch(root, mat, 'Laundry drums', -14, -23.7);
  for (let j = -1; j <= 1; j++) {
    const u = j * 1.72;
    wash.box(silver, u, 1.08, 0, 1.67, 2.16, 0.19);
    wash.box(steel, u, 1.84, 0.113, 1.52, 0.38, 0.042);
    wash.box(led, u - 0.38, 1.84, 0.15, 0.41, 0.13, 0.05);
    for (const k of [0, 1, 2]) wash.ball(honey, u + k * 0.19, 1.84, 0.15, 0.067);
    wash.rod(ink, u, 0.94, 0.096, u, 0.94, 0.18, 0.696);
    wash.rod(ice, u, 0.94, 0.18, u, 0.94, 0.214, 0.61);
    wash.rod(steel, u, 0.94, 0.214, u, 0.94, 0.24, 0.51);
    wash.ball(teal, u, 0.94, 0.24, 0.45, 0.45, 0.047);
    wash.ball(silver, u - 0.16, 1.19, 0.27, 0.12, 0.064, 0.03);
  }
  cuts.push(wash.finish());
  const pans = batch(root, mat, 'Copper brigade', 21.69, -9, -PI / 2);
  pans.box(bronze, 0, 2.51, 0, 6.35, 0.094, 0.116);
  for (let i = -3; i <= 3; i++) {
    const u = i * 0.81,
      y = 1.81 + 0.12 * Math.cos(i * 3);
    pans.box(ink, u, (2.57 + y) / 2, 0.083, 0.073, 2.57 - y, 0.065);
    pans.rod(gold, u, y, 0.05, u, y, 0.1, 0.304);
    pans.rod(bronze, u, y, 0.11, u, y, 0.172, 0.266);
    pans.rod(0xc67642, u, y, 0.17, u, y, 0.184, 0.197);
  }
  cuts.push(pans.finish());
  const fly = batch(root, mat, 'Fly galleries');
  for (const s of sides) {
    fly.box(ink, 31 * s, 6, -4, 1, 25, 66);
    fly.box(ink, 0, 6, -4 + 31 * s, 64, 25, 1);
    for (const y of [5.6, 10.6, 15.6]) {
      fly.box(steel, 30 * s, y, -4, 1.8, 0.25, 62);
      fly.box(steel, 0, y, -4 + 30 * s, 62, 0.25, 1.8);
      for (let j = -7; j <= 7; j++) {
        fly.box(teal, 30.42 * s, y + 2.55, 4 * j - 4, 0.4, 3.41, 2.47);
        fly.box(teal, 4 * j, y + 2.55, -4 + 30.42 * s, 2.47, 3.41, 0.4);
        for (const y1 of [y + 1.25, y + 3.84]) {
          fly.box(gold, s * 30.18, y1, 4 * j - 4, 0.12, 0.1, 2.51);
          fly.box(gold, 4 * j, y1, -4 + s * 30.18, 2.51, 0.1, 0.12);
        }
        fly.box(ink, s * 30.08, y + 2.58, 4 * j - 4, 0.22, 3.44, 0.14);
        fly.box(ink, 4 * j, y + 2.58, -4 + s * 30.08, 0.14, 3.44, 0.22);
      }
    }
  }
  fly.finish();
}
