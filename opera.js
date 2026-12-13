import * as T from 'three';
import { paint, rng } from './proceduralTextures.js';

// The Silent Aria • the house is painted in its own light, like a book of
// colour plates. Only the surfaces on which the cast move need live shadows.
const { PI, sin, cos } = Math,
  TAU = 2 * PI;
const ink = 0x100e21,
  claret = 0x6d142e,
  ruby = 0xb51e38,
  gold = 0xd89043,
  brass = 0x93532f,
  cream = 0xffdb87,
  light = 0xfff1b6,
  steel = 0x344055;
const signs = [-1, 1];

// Local coordinates: the decorated face of a bay looks down local +Z.
// Emit directly into indexed batches, without creating an object per ornament.
function batch(root, name, material) {
  const pos = [],
    colors = [],
    indices = [],
    palette = new Map();
  let X = 0,
    Y = 0,
    Z = 0,
    C = 1,
    S = 0;
  function origin(x, y, z, a = 0) {
    X = x;
    Y = y;
    Z = z;
    C = cos(a);
    S = sin(a);
  }
  function vertex([x, y, z], tint) {
    pos.push(X + x * C + z * S, Y + y, Z + z * C - x * S);
    if (!palette.has(tint)) palette.set(tint, new T.Color(tint));
    const c = palette.get(tint);
    colors.push(c.r, c.g, c.b);
  }
  function face(color, a, b, c, d, end = color) {
    const i = pos.length / 3;
    vertex(a, color);
    vertex(b, color);
    vertex(c, end);
    indices.push(i, i + 1, i + 2);
    if (d) {
      vertex(d, end);
      indices.push(i, i + 2, i + 3);
    }
  }
  function panel(color, x, y, z, w, h, top = color) {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      t = y + h / 2;
    face(color, [l, b, z], [r, b, z], [r, t, z], [l, t, z], top);
  }
  function box(color, x, y, z, w, h, d, cap = color) {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      t = y + h / 2,
      f = z + d / 2,
      k = z - d / 2;
    panel(color, x, y, f, w, h, cap);
    panel(color, x, y, k, w, h, cap);
    for (const u of [l, r]) face(color, [u, b, f], [u, b, k], [u, t, k], [u, t, f], cap);
    face(cap, [l, t, k], [l, t, f], [r, t, f], [r, t, k]);
    face(color, [l, b, k], [r, b, k], [r, b, f], [l, b, f]);
  }
  function gem(color, x, y, z, w, h, top = cream) {
    face(color, [x - w / 2, y, z], [x, y - h / 2, z], [x + w / 2, y, z], [x, y + h / 2, z], top);
  }
  function line(color, x, y, u, v, z, width) {
    const s = width / (2 * Math.hypot(u - x, v - y)),
      dx = (y - v) * s,
      dy = (u - x) * s;
    face(color, [x - dx, y - dy, z], [u - dx, v - dy, z], [u + dx, v + dy, z], [x + dx, y + dy, z]);
  }
  function finish() {
    if (!pos.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    const mesh = new T.Mesh(g, material);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  }
  return { origin, face, panel, box, gem, line, finish };
}

// A woven double-key border, with a fan stitched into each diamond.
function tapestry(c, w, h) {
  const gradient = c.createRadialGradient(440, 410, 40, 440, 410, 690);
  gradient.addColorStop(0, '#c9314a');
  gradient.addColorStop(1, '#651329');
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  function fan(r, color) {
    c.fillStyle = color;
    for (let j = -3; j <= 3; j++) {
      c.save();
      c.rotate(j * 0.38);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-r * 0.14, -r * 0.73);
      c.lineTo(0, -r);
      c.lineTo(r * 0.14, -r * 0.73);
      c.fill();
      c.restore();
    }
  }
  for (let i = -5; i <= 5; i++)
    for (let j = -5; j <= 5; j++) {
      c.save();
      c.translate(i * 96, j * 96 + (i % 2) * 48);
      fan(35, '#56092d57');
      c.rotate(PI);
      fan(35, '#f77c6d39');
      c.restore();
    }
  for (const [inset, width, col] of [
    [6, 12, '#e4a654'],
    [51, 74, '#540f2c'],
    [20, 4, '#ffb964'],
    [80, 5, '#ffb964'],
    [94, 3, '#e8a65b'],
    [113, 3, '#711128'],
  ]) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.strokeRect(inset - 512, inset - 512, w - 2 * inset, h - 2 * inset);
  }
  for (let k = 0; k < 4; k++) {
    for (let i = -8; i < 8; i++) {
      c.save();
      c.translate(i * 57.75, -462);
      c.rotate(PI / 4);
      c.strokeStyle = '#c6814b';
      c.lineWidth = 3;
      c.strokeRect(-20, -20, 40, 40);
      c.fillStyle = '#ffcb6e';
      c.fillRect(-6, -6, 12, 12);
      c.restore();
    }
    c.save();
    c.translate(-406, -406);
    c.rotate(PI * 0.75);
    fan(128, '#ed9756');
    fan(100, '#86182a');
    fan(69, '#ffc075');
    c.restore();
    c.rotate(PI / 2);
  }
  const random = rng(311);
  for (let i = 0; i < 32000; i++) {
    c.fillStyle = i % 2 ? '#2108272b' : '#ffd7af1a';
    c.fillRect(random() * w - w / 2, random() * h - h / 2, 2 + random() * 5, 1.5);
  }
}
function floorboards(type) {
  return (c, w, h) => {
    const random = rng(231),
      roof = type === 'roof',
      walk = type === 'walk';
    c.fillStyle = '#211926';
    c.fillRect(0, 0, w, h);
    const step = roof ? 128 : 48;
    for (let j = 0; j < h; j += step)
      for (let x = j % (step * 2) ? -256 : 0; x < w; x += 512) {
        c.fillStyle = roof
          ? ['#51647b', '#4a6074', '#617286'][Math.floor(random() * 3)]
          : walk
            ? ['#945039', '#a36441', '#834637'][Math.floor(random() * 3)]
            : ['#cf8654', '#b9754b', '#c37c4b'][Math.floor(random() * 3)];
        c.fillRect(x + 1, j + 1, 510, step - 3);
        c.fillStyle = '#ffdcad69';
        c.fillRect(x + 1, j + 2, 510, 2);
        for (let i = 0; i < 90; i++) {
          c.fillStyle = i % 2 ? '#ffe9c819' : '#1809281d';
          const u = random() * 509;
          c.fillRect(
            x + u,
            j + random() * step,
            Math.min(509 - u, random() * (roof ? 8 : 170)),
            random() * 4
          );
        }
        if (!roof)
          for (const end of [12, 500])
            for (const y of [10, step - 10]) {
              c.fillStyle = '#3c2330';
              c.fillRect(x + end, j + y, 4, 4);
            }
      }
  };
}
// Cantilevered cast-iron brackets return to the walls well below foot
// height. The gold rib splays out to meet the moulding beneath each box.
function consoleBracket(b, x, y, z, w, d) {
  const back = x === 0,
    s = back ? 1 : Math.sign(x),
    reach = back ? 13 : 21.5 - Math.abs(x);
  const r = (back ? d : w) * 0.42;
  b.origin(x, y, z, back ? -PI / 2 : 0);
  b.box(ink, 0, -0.96, 0, w * 0.64, 0.6, d * 0.64, claret);
  b.box(brass, 0, -1.23, 0, w * 0.65, 0.1, d * 0.65, gold);
  for (const sign of signs) {
    const t = sign * (back ? w : d) * 0.23;
    const p = (u, v) => [u * s, v, t];
    const start = -r * 0.7;
    b.face(ink, p(start, -0.78), p(reach, -2.62), p(reach, -2.96), p(start, -1.14), steel);
    b.line(brass, start * s, -1.11, reach * s, -2.94, t + 0.02, 0.08);
    for (let i = 0; i < 9; i++) {
      const a = i / 9,
        c = (i + 1) / 9;
      const q = (f, o) =>
        p(start + (reach - start) * Math.sin((f * PI) / 2), -0.95 - 5 * (1 - Math.cos((f * PI) / 2)) + o);
      b.face(ink, q(a, 0), q(c, 0), q(c, -0.36), q(a, -0.36), brass);
    }
    for (let j = 1; j <= 6; j++) {
      const f = j / 6,
        u = s * (start + (reach - start) * f);
      b.line(brass, u, -0.92 - 1.82 * f, u, -1.09 - 5 * (1 - Math.sqrt(1 - f * f)), t, 0.087);
    }
  }
}
function terrace(b, f, len) {
  const count = Math.floor(len / 1.76);
  for (let row = 0; row < 5; row++) {
    const y = -2.43 - row * 2.7;
    b.box(ink, 0, y + 0.98, f - 0.15, len - 0.23, 0.11, 0.31, 0x697189);
    for (let j = 0; j < count; j++) {
      const x = len * ((j + 0.5) / count - 0.5);
      b.panel(ink, x, y, f - 0.17, 1.34, 1.98);
      b.panel((j + row) % 3 ? 0x12162d : 0xc07b53, x, y, f - 0.15, 1.13, 1.72, (j + row) % 3 ? steel : cream);
      b.panel(ink, x, y, f - 0.13, 0.067, 1.83);
      b.panel(ink, x, y + 0.47, f - 0.12, 1.22, 0.066);
      b.box(ink, x, y - 0.95, f - 0.14, 1.47, 0.14, 0.56, 0x74818d);
    }
  }
}
function decks(root, kit, plan, painted) {
  const frame = batch(root, 'Gilded aprons & braces', painted);
  // Keep the last catwalk apart: after the drop its deck would sit directly
  // between the chase lens and the player. All other surfaces share batches.
  const drop = plan.platforms.find((p, i) => p.type === 'walk' && plan.platforms[i + 1]?.type === 'stage');
  const lip = batch(root, 'Downstage bridge', painted),
    cutaway = [];
  const surfaces = new Map(),
    materials = new Map();
  for (const p of plan.platforms) {
    const { x, y, z, w, d, type } = p;
    const { origin, box, panel, line, gem, face } = p === drop ? lip : frame;
    if (type === 'rope') {
      const length = Math.max(w, d),
        r = Math.min(w, d) / 2;
      origin(x, y - r, z, w > d ? 0 : PI / 2);
      const point = (j, i) => {
        const angle = (i * PI) / 4,
          twist = j === 0 || j === n ? 0 : r * 0.6 * sin(angle);
        return [(j / n - 0.5) * length + twist, r * cos(angle), r * sin(angle)];
      };
      const silk = [light, cream, gold, brass, brass, gold, cream, light];
      const n = Math.ceil(length / 0.18);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < 8; i++) {
          face(
            (j + i) % 4 === 0 ? gold : silk[i],
            point(j, i),
            point(j + 1, i),
            point(j + 1, i + 1),
            point(j, i + 1)
          );
        }
      continue;
    }
    if (!['box', 'stage', 'roof', 'walk'].includes(type)) continue;
    const rug = type === 'box',
      walk = type === 'walk',
      roof = type === 'roof';
    if (!materials.has(type)) {
      const map =
        typeof document === 'undefined' ? null : paint(1024, 1024, rug ? tapestry : floorboards(type));
      materials.set(type, kit.toon(map ? 0xffffff : rug ? ruby : steel, { map }));
    }
    const key = p === drop ? 'bridge' : type;
    if (!surfaces.has(key))
      surfaces.set(key, { material: materials.get(type), pos: [], uv: [], indices: [] });
    const { pos, uv, indices } = surfaces.get(key),
      i = pos.length / 3;
    const a = w / 2,
      b = d / 2,
      U = rug ? 1 : w / 6,
      V = rug ? 1 : d / 6;
    pos.push(x - a, y, z + b, x + a, y, z + b, x + a, y, z - b, x - a, y, z - b);
    const u = rug ? 0 : (x - a) / 6,
      v = rug ? 0 : -(z + b) / 6;
    uv.push(u, v, u + U, v, u + U, v + V, u, v + V);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    origin(x, y, z);
    const depth = walk ? 0.21 : 0.73;
    box(ink, 0, -depth / 2 - 0.022, 0, w, depth, d, rug ? claret : steel);
    if (rug) consoleBracket(frame, x, y, z, w, d);
    if (type === 'stage' || roof) box(ink, 0, -8, 0, w - 0.38, 15.2, d - 0.38, roof ? steel : claret);
    if (roof) box(ink, 0, -3.65, 0, w - 0.24, 0.15, d - 0.24, steel);
    for (let k = 0; k < 4; k++) {
      const len = k % 2 ? d : w,
        f = (k % 2 ? w : d) / 2;
      origin(x, y, z, (k * PI) / 2);
      if (roof) terrace(frame, f, len);
      if (type === 'stage') {
        for (let i = 0; i < len * 4 - 1; i++) {
          const u = i * 0.25 - len / 2 + 0.24;
          panel(ink, u, -3.65, f - 0.16, 0.18, 6, i % 2 ? 0x8e2033 : claret);
        }
        panel(brass, 0, -1.01, f - 0.105, len, 0.064, gold);
        panel(brass, 0, -1.17, f - 0.105, len, 0.036, gold);
      }
      box(brass, 0, -0.076, f - 0.04, len, 0.143, 0.12, cream);
      panel(light, 0, -0.044, f + 0.024, len, 0.034);
      const n = Math.max(2, Math.round(len / 0.9)),
        step = len / n;
      box(ink, 0, -0.666, f - 0.012, len, 0.112, 0.12, gold);
      for (let j = 0; j < n; j++) {
        const l = j * step - len / 2,
          mid = l + step / 2;
        if (walk) {
          line(brass, l, -0.22, mid, -0.622, f, 0.076);
          line(gold, mid, -0.622, l + step, -0.22, f, 0.076);
        } else {
          panel(rug ? claret : 0x202136, mid, -0.374, f + 0.006, step - 0.07, 0.4, rug ? ruby : steel);
          gem(brass, mid, -0.37, f + 0.012, 0.27, 0.39);
          gem(ink, mid, -0.37, f + 0.017, 0.14, 0.23, gold);
          panel(gold, l + 0.02, -0.38, f + 0.016, 0.045, 0.39);
        }
        gem(light, mid, -0.112, f + 0.029, 0.073, 0.065, light);
      }
    }
  }
  frame.finish();
  for (const [type, { material, pos, uv, indices }] of surfaces) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, material);
    mesh.receiveShadow = true;
    mesh.name = `Footlights • ${type}`;
    root.add(mesh);
    if (type === 'bridge') cutaway.push(mesh);
  }
  if (drop) cutaway.push(lip.finish());
  return (y, z) => {
    for (const mesh of cutaway)
      mesh.visible = y > drop.y - 0.25 || z > drop.z - drop.d / 2 + 0.5 || z < drop.z - drop.d / 2 - 8;
  };
}

// Elliptical archivolts, mouldings, and the folds of a fringed pelmet.
function arc(b, color, x, y, z, w, h, thickness, start = 0, end = PI, n = 16) {
  const p = (a, d) => [x + (w + d) * cos(a), y + (h + d) * sin(a), z];
  for (let i = 0; i < n; i++) {
    const u = start + ((end - start) * i) / n,
      v = start + ((end - start) * (i + 1)) / n;
    b.face(color, p(u, 0), p(v, 0), p(v, thickness), p(u, thickness));
  }
}
function swag(b, x, y, z, w, h, large = false) {
  const n = large ? 24 : 10;
  const folds = large
    ? [0x550b24, 0xab102c, 0xe83944, 0x821029, 0x480d25, 0x9b1129, 0xc62038, 0x510c26, gold, cream]
    : [0x510c26, 0xca2239, 0x81102a, 0x570b26, gold];
  const p = (i, j) => {
    const u = (2 * i) / n - 1,
      depth = 1 - u * u,
      v = Math.min(1, j / (folds.length - (large ? 2 : 1)));
    return [
      x + u * w * 0.5,
      y - h * (depth * (0.27 + 0.68 * v) + 0.05 + j * 0.008),
      z + h * (depth * 0.11 + j * 0.008),
    ];
  };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < folds.length; j++) {
      b.face(folds[j], p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), folds[j + 1] || cream);
    }
}
function loge(b, w, lit) {
  const { face, panel, gem, box } = b;
  // Recessed velvet walls, paired curtains drawn aside under the arch.
  panel(0x371126, 0, 2.52, -0.72, w + 1.6, 5.35, 0x150d23);
  panel(lit ? 0xb14233 : 0x471129, 0, 2.5, -0.51, w * 0.79, 3.54, ink);
  for (const s of signs) {
    const t = s * w;
    face(
      0x420f26,
      [t * 0.47, 0.45, -0.08],
      [t * 0.25, 0.45, -0.08],
      [t * 0.36, 2.32, 0],
      [t * 0.44, 2.32, 0],
      ruby
    );
    face(ruby, [t * 0.44, 2.32, 0], [t * 0.36, 2.32, 0], [t * 0.11, 4.52, 0], [t * 0.47, 4.75, 0], 0x620d25);
    face(
      0xf14942,
      [t * 0.35, 2.35, 0.02],
      [t * 0.38, 2.35, 0.02],
      [t * 0.28, 4.45, 0.02],
      [t * 0.16, 4.45, 0.02],
      ruby
    );
    panel(gold, t * 0.39, 2.25, 0.04, w * 0.105, 0.1);
    box(0x6a2b29, t * 0.48, 2.62, 0.06, 0.36, 4.76, 0.49, 0xa95331);
    panel(gold, t * 0.48, 2.55, 0.32, 0.12, 3.94, lit ? light : brass);
    box(brass, t * 0.48, 3.28, 0.09, 0.55, 0.26, 0.61, gold);
    gem(brass, t * 0.48, 2.3, 0.49, 0.54, 1.08);
    gem(light, t * 0.48, 2.42, 0.51, 0.27, 0.68, 0xffac4d);
  }
  arc(b, brass, 0, 3.26, 0.19, w * 0.425, 1.29, 0.21, 0, PI, 10);
  arc(b, cream, 0, 3.26, 0.2, w * 0.425, 1.29, 0.046, 0, PI, 10);
  swag(b, 0, 4.63, 0.24, w * 0.62, 0.86);
  gem(gold, 0, 4.57, 0.46, 0.54, 0.67);
  // The curved fronts and brass handrails are continuous between boxes.
  const trim = [
    [0, ink],
    [0.16, gold],
    [0.22, brass],
    [0.31, 0x53122a],
    [1.04, claret],
    [1.13, gold],
    [1.22, light],
    [1.27, ruby],
  ];
  const curve = (u) => 0.36 + 0.72 * (1 - u * u);
  for (let k = 0; k < 8; k++) {
    const u = k / 4 - 1,
      v = u + 0.25;
    const p = (f, j) => [f * w * 0.5, trim[j][0], curve(f) + (j === 5 || j === 2 ? 0.06 : 0)];
    for (let j = 0; j < trim.length - 1; j++)
      face(trim[j][1], p(u, j), p(v, j), p(v, j + 1), p(u, j + 1), trim[j + 1][1]);
    face(ink, p(u, 0), p(v, 0), [v * w * 0.5, 0, -0.8], [u * w * 0.5, 0, -0.8]);
    face(ruby, p(u, 7), p(v, 7), [v * w * 0.5, 1.27, curve(v) - 0.22], [u * w * 0.5, 1.27, curve(u) - 0.22]);
    gem(brass, ((u + 0.125) * w) / 2, 0.67, curve(u + 0.125) + 0.035, 0.33, 0.51);
  }
  gem(gold, 0, 0.7, 1.22, 0.93, 0.97);
  gem(claret, 0, 0.7, 1.23, 0.56, 0.63, ink);
  gem(cream, 0, 0.7, 1.24, 0.24, 0.31);
}
function auditorium(root, painted, glow) {
  const random = rng(821);
  for (const s of signs) {
    const b = batch(root, 'Grand circle', painted),
      stations = [];
    for (let i = 0; i <= 7; i++) stations.push([s * 22 * sin((i * PI) / 14), -15 + 27 * cos((i * PI) / 14)]);
    for (let i = 1; i <= 6; i++) stations.push([s * (22 - 0.11 * i * i), -15 - 5.45 * i]);
    for (let i = 1; i < stations.length; i++) {
      const [x, z] = stations[i - 1],
        [u, v] = stations[i],
        w = Math.hypot(u - x, v - z);
      const a = Math.atan2(s * (v - z), s * (x - u));
      for (let j = 0; j < 4; j++) {
        b.origin((u + x) / 2, -5.22 + j * 5.2, (v + z) / 2, a);
        const lit = random() > 0.6;
        loge(b, w, lit);
        if (lit) {
          glow.origin((u + x) / 2, -5.22 + j * 5.2, (v + z) / 2, a);
          disc(glow, 0, 2.52, -0.35, w * 0.39, 2, 0xbf6326, 0, 12);
          disc(b, 0, 2.52, -0.4, 0.155, 0.29, light, gold, 10);
          b.panel(brass, 0, 3.39, -0.41, 0.039, 1.52);
        }
      }
      b.panel(brass, 0, 5.35, 0, w + 0.3, 0.52, cream);
      b.panel(0x301128, 0, 10.5, -0.25, w + 1.4, 10, ink);
    }
    // Give each storey a separate pool of light. Cool shadows at the stalls
    // and cornice keep the bright landing edges distinct even in silhouette.
    const geometry = b.finish().geometry.attributes;
    for (let i = 0; i < geometry.position.count; i++) {
      const y = geometry.position.getY(i),
        z = geometry.position.getZ(i);
      const spill = 0.24 + 0.39 * Math.exp(-((y - 5) ** 2) / 54) * (0.65 + 0.35 * cos(z * 0.53));
      geometry.color.setXYZ(
        i,
        geometry.color.getX(i) * spill,
        geometry.color.getY(i) * spill * 0.86,
        geometry.color.getZ(i) * (0.53 + spill * 0.5) + 0.011
      );
    }
  }
  glow.origin(0, 0, 0);
  const b = batch(
    root,
    'Parterre',
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, color: 0xbb9ecf })
  );
  b.box(ink, 0, -8, -17, 50, 0.5, 62);
  // Raked stalls. The two radial aisles split the rows into three banks.
  for (let j = 0; j < 32; j++) {
    const z = 4 - j * 1.43,
      y = -3.27 - j * 0.098;
    const n = Math.min(19, 10 + j, 45 - j);
    for (let k = -n; k <= n; k++) {
      const x = k * 0.95,
        depth = z + x * x * 0.012,
        aisle = Math.abs(k) === Math.round(5 + j * 0.12);
      b.origin(x, y, depth, -Math.atan(0.024 * x));
      b.box(ink, 0, -0.58, 0, 0.99, 0.67, 1.55, aisle ? 0x822034 : 0x23152b);
      if (aisle) {
        b.panel(j % 3 ? brass : cream, 0, -0.24, 0.735, 0.68, 0.038);
        continue;
      }
      const tint = [0xa21d38, 0x8e1832, 0x6e1734][Math.floor(random() * 3)];
      b.box(ink, 0, 0, 0, 0.81, 0.41, 0.69, claret);
      b.face(
        0x370f26,
        [-0.37, -0.04, 0.28],
        [0.37, -0.04, 0.28],
        [0.39, 0.69, 0.4],
        [-0.39, 0.69, 0.4],
        tint
      );
      b.face(tint, [-0.39, 0.69, 0.4], [0.39, 0.69, 0.4], [0.22, 0.81, 0.41], [-0.22, 0.81, 0.41], 0xec604a);
      b.panel(brass, 0.431, 0.11, 0.14, 0.062, 0.61, gold);
    }
  }
  // Low curved pit rail and music desks catch the footlights beneath the stage.
  for (let i = -16; i <= 16; i++) {
    const z = -44 + 0.021 * i * i;
    b.origin(i, -5.51, z, -Math.atan(0.042 * i));
    b.box(ink, 0, -0.37, 0, 1.27, 2.94, 0.39, claret);
    b.box(brass, 0, 1.1, 0, 1.27, 0.13, 0.48, gold);
    b.gem(cream, 0, 0.47, 0.21, 0.23, 0.49);
    if (i % 2 === 0) {
      b.box(ink, 0, 1, -1.7, 0.09, 2.18, 0.09, steel);
      b.panel(ink, 0, 2, -1.7, 1.14, 0.66, brass);
      for (const s of signs) b.panel(gold, s * 0.22, 2.24, -1.68, 0.37, 0.45, light);
    }
  }
  b.finish();
}
function lustre(root, painted) {
  const b = batch(root, 'Lustre • crystal basket', painted);
  const ring = (r, y, h, top, color) => {
    const p = (i, R, Y) => [R * cos((i * TAU) / 48), Y, R * sin((i * TAU) / 48)];
    b.origin(0, 0, -17);
    for (let i = 0; i < 48; i++)
      b.face(color, p(i, r, y), p(i + 1, r, y), p(i + 1, top, y + h), p(i, top, y + h), cream);
  };
  ring(0.08, 14, 10, 0.08, brass);
  ring(0.45, 13.7, 0.58, 0.1, gold);
  for (const [r, y, n] of [
    [4.05, 9.28, 32],
    [2.67, 8.05, 24],
    [1.51, 7.02, 16],
    [0.73, 6.19, 10],
    [1.6, 12.02, 16],
  ]) {
    ring(r, y, 0.27, r + 0.08, brass);
    ring(r + 0.08, y + 0.27, 0.06, r + 0.08, light);
    ring(r, y, 0.21, r - 0.33, 0x965228);
    for (let i = 0; i < n; i++) {
      const angle = (i * TAU) / n;
      b.origin(0, y, -17, angle);
      b.gem(cream, 0, 0.17, r + 0.08, 0.28, 0.56, light);
      if (i % 2 === 0) {
        b.box(brass, 0, 0.57, r, 0.09, 0.61, 0.09, gold);
        b.gem(0xff9f40, 0, 0.94, r, 0.27, 0.68, light);
        b.gem(light, 0, 0.96, r + 0.01, 0.18, 0.47, 0xffffff);
      }
      // Cut glass teeth on the skirt, alternating with longer pendeloques.
      for (let j = 0; j < 3; j++) {
        b.origin(0, y, -17, angle + (TAU * j) / (n * 3));
        const h = j ? 0.48 : 0.98;
        b.gem(j ? 0xb65436 : 0x84b9d1, 0, -h / 2, r, 0.18, h, j ? cream : 0xffffff);
        b.gem(light, 0.025, -h * 0.31, r + 0.01, 0.069, h * 0.55, 0xd1efff);
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    b.origin(0, 0, -17, (TAU * i) / 24);
    for (let j = 0; j < 28; j++) {
      const t = j / 27,
        r = 0.31 + t * 3.73,
        y = 9.6 + 4.18 * (1 - t) ** 2;
      b.gem(j % 2 ? 0xb98758 : 0xf8bb63, 0, y, r, 0.148, 0.29, light);
      b.gem(0x97cedb, 0, 5.56 + 3.81 * t * t, 4.02 * t, 0.154, 0.24, cream);
    }
  }
  ring(0, 5.22, 0.66, 0.38, gold);
  ring(0.28, 5.79, 4, 0.28, brass);
  return b.finish();
}

// Elliptical painted discs and pools of light. The latter use a single
// additive batch; this also works with the bloom pass switched off.
function disc(b, x, y, z, w, h, color, edge = color, n = 32) {
  const p = (i) => [x + w * cos((i * TAU) / n), y + h * sin((i * TAU) / n), z];
  if (edge !== 0) {
    for (let i = 0; i < n; i++) b.face(edge, p(i), p(i + 1), [x, y, z], null, color);
    return;
  }
  // Inverse falloff for the small additive bulbs, not a row of solid orbs.
  const q = (i) => [x + w * 0.29 * cos((i * TAU) / n), y + h * 0.29 * sin((i * TAU) / n), z];
  const dim = new T.Color(color).multiplyScalar(0.085).getHex();
  for (let i = 0; i < n; i++) {
    b.face(0, p(i), p(i + 1), q(i + 1), q(i), dim);
    b.face(dim, q(i), q(i + 1), [x, y, z], null, color);
  }
}
function star(b, x, y, z, r, color) {
  const p = (i) => {
    const a = (PI * i) / 8,
      l = r * (i % 2 ? 0.18 : i % 4 ? 0.44 : 1);
    return [x + 0.76 * l * cos(a), y + l * sin(a), z];
  };
  for (let i = 0; i < 16; i++) b.face(color, p(i), p(i + 1), [x, y, z], null, light);
}
function curtain(b, x, y, z, w, h, side) {
  // The tieback draws the whole fluted cloth towards the wing.
  const colors = [0x370c22, 0x85102b, 0xcd1c37, 0xf44043, 0xb61530, 0x5d0c23];
  const point = (i, j) => {
    const t = j / 12,
      pinch = t < 0.36 ? 1 - t / 0.36 : (t - 0.36) / 0.64;
    return [
      x + side * w * ((1 - pinch * pinch * 0.82) * 0.6 + ((1 + pinch * pinch * 2) * i) / 116),
      y + h * t,
      z + 0.16 * sin((TAU * i) / 6) + 0.61 * pinch,
    ];
  };
  for (let i = 0; i < 60; i++)
    for (let j = 0; j < 12; j++) {
      const color = colors[i % 6];
      b.face(
        j === 0 ? 0x320c23 : color,
        point(i, j),
        point(i + 1, j),
        point(i + 1, j + 1),
        point(i, j + 1),
        j === 11 ? 0x4c0a23 : color
      );
    }
  for (let j = 0; j < 12; j++) {
    const [u, v, q] = point(0, j),
      [a, h2, r] = point(0, j + 1);
    b.face(
      gold,
      [u, v, q + 0.08],
      [a, h2, r + 0.08],
      [a + side * 0.09, h2, r + 0.08],
      [u + side * 0.09, v, q + 0.08],
      light
    );
  }
  b.box(brass, x + side * w * 0.84, y + h * 0.36, z + 0.13, w * 0.62, 0.44, 0.49, cream);
  b.gem(gold, x + side * w * 0.64, y + h * 0.31, z + 0.55, 0.51, 1.88);
}
function proscenium(root, painted, glow) {
  const b = batch(root, 'Cadre de scène • shells and festoons', painted);
  const { box, gem, panel, face } = b;
  box(ink, 0, 23, -25, 54, 0.5, 77);
  b.origin(0, 0, -48.3);
  for (const s of signs) {
    box(ink, s * 20.8, 7, 0, 8.2, 32, 1.25, claret);
    box(claret, s * 17.65, 7, 1, 1.72, 22, 1.15, ruby);
    for (let i = 0; i < 6; i++) box(brass, s * (16.93 + i * 0.29), 6, 1.63, 0.18, 15, 0.36, cream);
    for (const y of [0, 0.45, 11.86, 12.35]) box(brass, s * 17.65, y, 1, 2.4, 0.4, 2, gold);
    curtain(b, s * 13.05, -5, 0.9, 4.4, 20, s);
  }
  panel(ink, 0, 19, -0.45, 46, 12, claret);
  // Arch is built up in bands, with a central fan keystone.
  for (const [w, col] of [
    [1.75, brass],
    [1.55, cream],
    [1.43, 0x5c2229],
    [0.67, gold],
    [0.38, brass],
    [0.18, light],
  ])
    arc(b, col, 0, 11.74, 2.12 - w * 0.08, 16.3, 5.32, w, 0, PI, 64);
  for (let i = 0; i < 65; i++) {
    const a = (i * PI) / 64;
    gem(i % 2 ? gold : cream, 17.35 * cos(a), 11.74 + 6.37 * sin(a), 2.13, 0.37, 0.59);
  }
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.23;
    face(
      brass,
      [0, 16.5, 2.23],
      [2.5 * sin(a - 0.09), 16.7 + 3.1 * cos(a - 0.09), 2.23],
      [2.67 * sin(a), 16.7 + 3.38 * cos(a), 2.23],
      [2.5 * sin(a + 0.09), 16.7 + 3.1 * cos(a + 0.09), 2.23],
      cream
    );
  }
  gem(claret, 0, 17.18, 2.26, 1.82, 2.49);
  star(b, 0, 17.16, 2.28, 0.94, light);
  for (let i = -2; i <= 2; i++) {
    const height = 16.95 - i * i * 0.58;
    panel(0x640d25, i * 6.45, height + 0.7, 0.15, 6.52, 3.8, 0x390e27);
    swag(b, i * 6.45, height, 0.3, 7.36, 3.44, true);
    for (const s of signs) {
      const x = i * 6.45 + s * 3.23;
      gem(brass, x, height - 0.94, 1, 0.62, 1.64);
      gem(gold, x, height - 1.6, 1, 0.32, 0.96);
    }
  }
  // A second, staggered pair of tormentors frames the moon flat.
  for (const s of signs) curtain(b, s * 13.08, -5, -9.6, 5.7, 21, s);
  for (const [x, w, z] of [
    [-7, 8, -52.5],
    [0, 6, -53.5],
    [8, 10, -47.5],
  ]) {
    b.origin(x, 0, z);
    panel(ink, 0, -2, 0.028, w, 6.62, 0x54152c);
    for (let j = 0; j < w * 2; j++) {
      const u = j / 2 - w / 2 + 0.25;
      disc(b, u, 1.62, 0.044, 0.099, 0.099, light, gold, 10);
      disc(glow, x + u, 1.62, z + 0.11, 0.5, 0.5, 0xa54a14, 0, 12);
    }
  }
  b.finish();
}

// A moonlit sea, cut and painted on successive flats. The opening to
// audience left is deliberately real: the route goes behind the scenery.
function moonSet(root, painted, glow) {
  const b = batch(root, 'Décor • la mer endormie', painted),
    random = rng(387);
  b.origin(3.64, 0, -65.8);
  b.panel(0x44a9b7, 0, 3.6, 0, 17.8, 9.2, 0x234976);
  b.panel(0x234976, 0, 13.2, 0, 17.8, 10, 0x0d1439);
  for (let i = 0; i < 104; i++) {
    const x = (random() - 0.5) * 17,
      y = 4 + random() * 11;
    b.gem(0x65b3ca, x, y, 0.04, 0.05, 0.09, 0xbbefff);
  }
  for (const r of [4.1, 4.34, 5.44]) arc(b, 0x76b5c8, 0, 8, 0.12, r, r, 0.021, 0, TAU, 92);
  for (let i = 0; i < 54; i++) {
    const a = (i * TAU) / 54,
      p = (r, t = 0) => [r * cos(a + t), 8 + r * sin(a + t), 0.13];
    b.face(0x55a7c3, p(4.44, -0.023), p(4.44, 0.023), p(i % 3 === 0 ? 5.34 : 4.89), null, 0x8dd3d7);
  }
  // Brass sickle, picked out by a thin line of reflected footlight.
  const rim = (a, inner) => [3.29 * cos(a) + (inner ? 1.95 : 0), 8 + 3.29 * sin(a), inner ? 1.25 : 1.04];
  for (let j = 0; j < 60; j++) {
    const outer = (i) => rim(1.27 + ((TAU - 2.54) * i) / 60, false);
    const inner = (i) => rim(PI - 1.27 + (2.54 * i) / 60, true);
    b.face(0xffbe55, outer(j), outer(j + 1), inner(j + 1), inner(j), light);
  }
  arc(b, light, 0, 8, 1.15, 3.29, 3.29, 0.073, 1.27, TAU - 1.27, 64);
  disc(glow, 3.64, 8, -64.15, 7, 7, 0x6a4621, 0);
  for (const [x, y, r] of [
    [-7.3, 7.4, 1],
    [-5.48, 10.5, 0.72],
    [1.32, 7.9, 1.09],
    [5.83, 6.5, 0.81],
    [7.54, 10, 0.64],
  ]) {
    b.panel(gold, x, 10 + y / 2, 1.51, 0.021, 20 - y);
    star(b, x, y, 1.55, r, gold);
    disc(glow, x + 3.64, y, -64.11, 1.52, 1.52, 0xa35a27, 0);
  }
  for (let j = 0; j < 3; j++) {
    const z = 2.2 + j * 1.14,
      h = 4.64 - j * 0.89;
    const col = [0x559abc, 0x2d6797, 0x173b6d][j];
    b.panel(0x12274b, 0, h / 2 - 0.23, z, 17.8, h + 0.46, col);
    for (let k = 0; k < 8; k++) {
      const x = -7.65 + 2.19 * k,
        r = 0.57 + random() * 0.88;
      disc(b, x, h - 0.14, z + 0.02, 1.46, r, col, col, 22);
      arc(b, 0x9fe0dd, x, h - 0.14, z + 0.03, 1.46, r, 0.043, 0.19, 2.38);
      arc(b, 0x7dc7d7, x, h - 0.14, z + 0.04, 1.17, r * 0.71, 0.023, 0.47, 1.86);
    }
  }
  for (const s of signs) curtain(b, s * 14.15 - 3.64, -5, 1.8, 4, 20, s);
  b.finish();
}
function flyTower(root, painted, glow) {
  const b = batch(root, 'Gril • battens, counterweights and lines', painted);
  b.box(ink, 0, -6.8, -67, 44, 1, 39);
  b.box(0x161729, 0, 20, -68, 41, 1, 37);
  for (const s of signs) {
    b.origin(20 * s, 0, -67, (-s * PI) / 2);
    b.panel(0x21182b, 0, 7, 0, 39, 27, 0x263957);
    for (let i = -3; i <= 3; i++) {
      const x = 5.52 * i;
      b.box(ink, x - 2.7, 6, 0.22, 0.52, 26, 0.76, steel);
      b.panel(0x294668, x, 8, 0.14, 4.6, 13, 0x679bbb);
      for (let j = -2; j < 3; j++) b.panel(ink, x + 0.88 * j, 8, 0.18, 0.13, 13);
      for (let y = 2; y < 15; y += 2) b.panel(ink, x, y, 0.23, 4.73, 0.14);
      for (let j = 0; j < 4; j++) {
        const u = x - 1.6 + j * 0.27;
        b.box(brass, u, 6, 2.4, 0.046, 27, 0.046, gold);
        b.box(ink, u, 2.5 + sin(i + j) * 4, 2.4, 0.22, 4, 0.28, steel);
      }
      b.box(ink, x, 4, 1.05, 5.56, 0.68, 2, steel);
      b.box(brass, x, 4.32, 2.06, 5.56, 0.09, 0.1, cream);
      b.line(ink, x - 2.7, 4, x + 2.7, 10, 1.41, 0.31);
      b.line(ink, x + 2.7, 4, x - 2.7, 10, 1.39, 0.31);
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = -60 - i * 5.87;
    b.origin(0, 0, z);
    for (const y of [12.5, 14.4]) b.box(ink, 0, y, 0, 40, 0.35, 0.47, steel);
    for (let j = -9; j <= 9; j++) {
      b.line(steel, j * 2, 12.5, j * 2 + 1, 14.4, 0, 0.15);
      b.line(steel, j * 2 + 1, 14.4, j * 2 + 2, 12.5, 0, 0.15);
      if (j % 3 === 0) {
        b.box(ink, j * 2, 11.86, 0, 0.63, 1, 0.75, steel);
        disc(b, j * 2, 11.71, 0.41, 0.25, 0.25, light, gold);
        disc(glow, j * 2, 11.71, z + 0.47, 1.66, 1.66, 0xcb652b, 0);
      }
    }
    for (const s of signs) {
      const x = s * 15.3;
      b.box(ink, x, 6, 0, 0.33, 26, 0.5, steel);
      for (let j = 0; j < 6; j++) b.box(brass, x + s * (0.48 + j * 0.21), 6, 1, 0.042, 26, 0.042, gold);
    }
  }
  b.origin(0, 0, -85.35);
  b.panel(ink, 0, 15, 0, 43, 9, steel);
  b.panel(ink, 0, -3.1, 0, 43, 9, steel);
  for (let i = -4; i <= 4; i++) b.gem(cream, i * 4, 10.94, 0.08, 0.51, 0.51);
  b.finish();
}
function mansard(b, w, h, random, far) {
  const top = far ? 0x3d4c73 : 0x303353;
  b.box(ink, 0, h / 2 - 18, -3, w, h + 36, 6, top);
  b.box(ink, 0, h, 0, w + 0.3, 0.34, 0.8, 0x647490);
  b.face(
    top,
    [-w / 2, h, 0.2],
    [w / 2, h, 0.2],
    [w * 0.42, h + 2.4, -1.3],
    [-w * 0.42, h + 2.4, -1.3],
    0x101834
  );
  b.box(ink, 0, h + 2.3, -1.4, w * 0.87, 0.16, 0.3, 0x8890a1);
  for (let j = 0; j < 3; j++)
    b.box(ink, (random() - 0.5) * w * 0.8, h + 2, -1, 0.49, 2 + random() * 3, 0.63, steel);
  for (let i = 1; i < w - 1; i += 1.65) {
    const x = i - w / 2;
    b.box(ink, x, h + 0.95, -0.35, 0.93, 1.5, 0.9, steel);
    b.panel(random() > 0.6 ? gold : ink, x, h + 0.87, 0.12, 0.58, 0.91, random() > 0.8 ? cream : steel);
    for (let j = 0; j < 6; j++) {
      const y = h - j * 2.7 - 1.58;
      b.panel(random() > 0.63 ? 0xc47843 : ink, x, y, 0.05, 0.79, 1.52, random() > 0.75 ? cream : 0x1e233e);
      b.panel(ink, x, y, 0.07, 0.07, 1.54);
      b.panel(steel, x, y - 0.82, 0.07, 1.15, 0.11);
    }
  }
}
function skyline(root, painted, glow) {
  // Twilight is a curved cyclorama behind several rows of mansards.
  const sky = batch(
    root,
    'Cobalt hour',
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })
  );
  const random = rng(221);
  for (let i = 8; i <= 28; i++) {
    const a = (TAU * i) / 36;
    sky.origin(72 * sin(a), 0, -100 + 72 * cos(a), a + PI);
    sky.panel(0xe28c86, 0, 10, 0, 12.75, 24, 0x203967);
    sky.panel(0x203967, 0, 37, 0, 12.75, 30, 0x111730);
    sky.panel(0x20304a, 0, -20, 0, 12.75, 36, 0xe28c86);
    for (let j = 0; j < 16; j++)
      sky.gem(0x7d93bc, (random() - 0.5) * 12, 13 + random() * 31, 0.12, 0.09, 0.14, light);
  }
  sky.origin(0, 0, -155);
  disc(sky, -16, 13, 0, 4.9, 4.9, light, 0xffcb96, 64);
  disc(glow, -16, 13, -154, 12, 12, 0x7e5439, 0);
  sky.finish();
  const b = batch(root, 'Les toits', painted);
  for (let i = -6; i <= 6; i++) {
    b.origin(9 * i, 0, -146 + random() * 4);
    mansard(b, 9.1, 1 + random() * 8, random, true);
    b.origin(9 * i + 3, 0, -127 + random() * 6);
    mansard(b, 9.1, -3 + random() * 8, random, false);
  }
  for (const s of signs)
    for (let j = 0; j < 6; j++) {
      b.origin(s * (17 + random() * 5), 0, -77 - j * 8, (-s * PI) / 2);
      mansard(b, 8.1, -5 + random() * 11, random, false);
    }
  // A lacework iron tower, silhouetted against the salmon band of sky.
  b.origin(18, -2, -141);
  const width = (t) => 0.22 + 5.25 * (1 - t) ** 2.64;
  for (let i = 0; i < 20; i++) {
    const u = width(i / 20),
      v = width((i + 1) / 20),
      y = i * 1.23;
    for (const s of signs) {
      b.line(ink, s * u, y, s * v, y + 1.23, 0, 0.28);
      b.line(ink, s * 0.72 * u, y, s * 0.72 * v, y + 1.23, 0, 0.19);
      b.line(ink, s * 0.72 * u, y, s * v, y + 1.23, 0, 0.14);
      b.gem(cream, s * u, y, 0.05, 0.16, 0.17);
    }
    if (i === 5 || i === 9 || i === 19) b.box(ink, 0, y, 0, u * 2 + 0.94, 0.46, 0.54, brass);
    else if (i > 5) b.line(ink, u, y, -v, y + 1.23, 0, 0.12);
  }
  arc(b, ink, 0, 2, 0.1, 3.98, 3.65, 0.22);
  b.panel(ink, 0, 25, 0.1, 0.12, 3.6);
  star(b, 0, 26.8, 0.12, 0.36, light);
  b.finish();
}
function marquee(root, painted, glow) {
  const b = batch(root, 'O P É R A', painted);
  b.origin(0, 0, -113);
  for (const s of signs) b.box(ink, s * 5.7, 0, 0, 0.35, 18, 0.4, steel);
  for (let j = 0; j < 4; j++)
    b.box(brass, 0, 7.17, 0.11 * j, 17 - j * 0.84, 2 + j * 0.76, 0.18, j === 3 ? claret : gold);
  for (const s of signs)
    for (let i = -14; i <= 14; i++) {
      disc(b, i * 0.49, 7.17 + s * 1.91, 0.54, 0.073, 0.073, light, gold, 10);
      disc(glow, i * 0.49, 7.17 + s * 1.91, -112.43, 0.44, 0.44, 0xb56226, 0, 10);
    }
  // Geometric signwriter's capitals, enamel tubing on a stepped bronze frame.
  const glyphs = [
    [[0, 0, 0, 1.62, 0.35, 2, 1.17, 2, 1.52, 1.62, 1.52, 0, 1.17, -0.37, 0.35, -0.37, 0, 0]],
    [[0, -0.37, 0, 2, 1.12, 2, 1.52, 1.62, 1.52, 0.98, 1.12, 0.64, 0, 0.64]],
    [
      [1.48, 2, 0, 2, 0, -0.37, 1.48, -0.37],
      [0, 0.84, 1.16, 0.84],
      [0.58, 2.3, 1.03, 2.56],
    ],
    [
      [0, -0.37, 0, 2, 1.12, 2, 1.52, 1.62, 1.52, 0.98, 1.12, 0.64, 0, 0.64],
      [0.83, 0.64, 1.61, -0.37],
    ],
    [
      [-0.11, -0.37, 0.76, 2, 1.63, -0.37],
      [0.19, 0.47, 1.33, 0.47],
    ],
  ];
  glyphs.forEach((g, k) => {
    const x = (k - 2) * 2.65 - 0.76;
    for (const path of g)
      for (let i = 0; i < path.length - 2; i += 2) {
        const seg = [x + path[i], 6.26 + path[i + 1], x + path[i + 2], 6.26 + path[i + 3]];
        b.line(gold, ...seg, 0.62, 0.22);
        b.line(light, ...seg, 0.65, 0.124);
      }
  });
  b.finish();
}
export function buildOpera(root, kit, plan) {
  const painted = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const cutaway = decks(root, kit, plan, painted);
  lustre(root, painted);
  const glow = batch(
    root,
    'Lamp halos',
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
      forceSinglePass: true,
    })
  );
  auditorium(root, painted, glow);
  proscenium(root, painted, glow);
  moonSet(root, painted, glow);
  flyTower(root, painted, glow);
  skyline(root, painted, glow);
  marquee(root, painted, glow);
  for (const [r, y, n] of [
    [4.05, 9.28, 16],
    [2.67, 8.05, 12],
    [1.51, 7.02, 8],
    [0.73, 6.19, 5],
    [1.6, 12.02, 8],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        x = sin(a) * r,
        z = -17 + cos(a) * r + 0.09;
      disc(glow, x, y + 0.94, z, 1.85, 1.85, 0xf07828, 0, 16);
      if (i % 3 === 0) star(glow, x, y + 0.94, z + 0.04, 0.37, 0xf1933c);
    }
  }
  glow.finish();
  const house = new T.Color(0x231e40),
    night = new T.Color(0x40547b);
  root.background = house.clone();
  root.fog = new T.Fog(house, 4, 74);
  const key = new T.DirectionalLight(0xffdbad, 2.06),
    rim = new T.DirectionalLight(0x88cfff, 1.62);
  rim.position.set(6, 4, -8);
  root.add(key, key.target, rim, new T.HemisphereLight(0xd3dcff, 0xa189da, 1.16));
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -13, right: 13, bottom: -13, top: 13, near: 0.5, far: 48 });
  key.shadow.normalBias = 0.019;
  key.shadow.bias = -0.0003;
  function update(s, t, dt, p) {
    const { x = 0, y = 5, z = 0 } = p ?? {};
    const outside = T.MathUtils.smoothstep(-z, 65, 90);
    root.fog.color.lerpColors(house, night, outside);
    root.fog.far = 86 + outside * 27;
    root.background.copy(root.fog.color);
    cutaway(y, z);
    key.target.position.set(x, y, z - 3);
    key.position.set(x - 10, y + 17, z + 6);
  }
  update();
  return { update };
}
