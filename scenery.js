import * as T from 'three';
import { paint, rng } from './proceduralTextures.js';
const PI = Math.PI,
  H = PI / 2,
  sides = [-1, 1];

function oval(c, x, y, w, h, color) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 2 * PI);
  c.fillStyle = color;
  c.fill();
}
function band(c, height, ...colors) {
  return gradient(c.createLinearGradient(0, 0, 0, height), colors);
}

// The far skyline dissolves into haze; the near layer has warm attic lights,
// spires, and leaning chimneys. Only the end of the vault gets the moon.
function skyline(c, r, industrial, moon) {
  c.fillStyle = industrial
    ? band(c, 760, '#182635', '#496579', '#9eb6b9', '#baa48b')
    : band(c, 740, '#131634', '#303c81', '#729ed1', '#ed998a');
  c.fillRect(0, 0, 768, 896);
  for (let i = 0; i < 145; i++) oval(c, r() * 768, r() * 520, r() * 2, 1.5, '#fff0d6cf');
  if (moon) {
    wash(c, 390, 288, 244, 244, '#fff3cdd9');
    oval(c, 390, 288, 78, 78, '#fff5cb');
    for (let j = 0; j < 11; j++) oval(c, 344 + r() * 80, 248 + r() * 82, r() * 12, 9, '#e5c7ac59');
  }
  for (let j = 0; j < 22; j++) {
    const x = r() * 750, y = 230 + r() * 240;
    oval(c, x, y, r() * 177, r() * 7, '#c6e4ff27');
  }
  const layers = industrial ? ['#6b8691', '#46616e', '#284052'] : ['#686897', '#393e74', '#1d2049'];
  layers.forEach((color, i) => {
    for (let x = -30; x < 768;) {
      const w = 28 + r() * 48 + i * 18, y = 428 + i * 93 + r() * 110;
      c.save();
      c.translate(x, y);
      c.fillStyle = color;
      c.fillRect(0, 0, w + 1, 450);
      c.fillRect(-3, -4, w + 6, 8);
      if (industrial) {
        const stack = r() * 195 + 23;
        c.fillRect(9, -stack, 14, stack);
        c.fillRect(7, -stack, 18, 7);
        oval(c, 16, -stack, 3, 3, '#ff926b');
        for (let j = 0; j < 8; j++) oval(c, 16 + j * 13, -stack - j * 7, j * 3, j * 2, '#c9d6d719');
      } else {
        const roof = 19 + r() * 89;
        path(c, `M-4 0 L${w * 0.6} ${-roof} L${w + 5} 0Z`, color);
        c.fillStyle = color;
        c.fillRect(w * 0.6 - 1, -roof - 23, 2, 30);
        c.fillRect(5, -42, 9, 43);
        path(c, `M${w * 0.6} ${-roof} L${w + 5} 0 L${w * 0.75} 0Z`, '#c9ddff21');
      }
      for (let a = 7; a < w - 9; a += 15)
        for (let b = 11; b < 770 - y; b += 24) {
          c.fillStyle = r() < 0.4 ? (r() < 0.8 ? '#ffce80' : '#fef1be') : '#141e422f';
          c.fillRect(a, b, 6, 12);
        }
      c.restore();
      x += w;
    }
  });
}

// Velvet uses a shared warp-wise weave. Its curved silhouette, compression at
// the cord and scalloped hem come from the mesh, not a transparent rectangle.
function velvet() {
  return paint(768, 1024, (c) => {
    c.scale(2, 1);
    const r = rng(288);
    for (let i = 0; i < 5; i++) {
      const w = 384 / 5, x = i * w;
      c.fillStyle = gradient(c.createLinearGradient(x, 0, x + w, 0), [
        '#042637', '#07667a', '#20abb1', '#128d9c', '#074861', '#062333',
      ]);
      c.fillRect(x, 0, w + 1, 1024);
    }
    c.fillStyle = band(c, 1024, '#091230bf', '#1581a320', '#07143922', '#04152ed4', '#18adc11d');
    c.fillRect(0, 0, 384, 1024);
    const gold = gradient(c.createLinearGradient(0, 0, 384, 0), [
      '#a2672e', '#ffe4a0', '#ae6b2f', '#ffcf6a', '#8c4b26', '#ffc569', '#8e4e25',
    ]);
    c.fillStyle = gold;
    for (const [y, h] of [[704, 6], [717, 23], [747, 4], [974, 4], [986, 13], [1011, 6]])
      c.fillRect(0, y, 384, h);
    for (let i = 0; i < 395; i += 17) {
      c.fillStyle = '#5d281a88';
      c.fillRect(i, 720, 4, 17);
      c.fillStyle = '#edc06a';
      c.fillRect(i, 1001, 3, 21);
    }
    c.fillStyle = '#efc269';
    c.fillRect(376, 0, 6, 1024);
    flecks(c, r, 384, 1024, 9000, 3);
  });
}
function drape(width, height, side) {
  const cloth = new T.PlaneGeometry(1, 1, 20, 14);
  const { position, uv } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = side === 1 ? 1 - uv.getX(i) : uv.getX(i), v = 1 - uv.getY(i);
    const drop = Math.max(0, (v - 0.71) / 0.29), gather = Math.abs(v - 0.71);
    const fold = Math.sin(u * PI * 5 + 0.32);
    const span = 0.065 + 0.43 * gather ** 1.36 + 0.046 * drop;
    const x = width * (0.445 - u * span - 0.017 * Math.cos(v * 8));
    const y = height * (0.973 - v * 0.94) + (fold ** 2 * 0.108 + u * 0.21) * drop;
    position.setXYZ(i, side * x, y, 0.079 + fold ** 2 * (0.014 + 0.14 * gather));
    uv.setX(i, u);
  }
  return cloth;
}

// Portrait miniature painted in the local coordinates of the gilt oval.
function portrait(c, type) {
  const hare = type === 1, owl = type === 2;
  c.save();
  c.translate(384, 512);
  c.scale(1.03, 1.03);
  const gilt = gradient(c.createLinearGradient(-200, -220, 220, 230), [
    '#a56736', '#ffe19b', '#a46330', '#fed88a', '#9a582b',
  ]);
  oval(c, 0, 8, 201, 252, '#120f1b');
  oval(c, 0, 0, 198, 246, gilt);
  oval(c, 0, 0, 187, 235, '#4e251c');
  oval(c, 0, 0, 180, 229, gilt);
  oval(c, 0, 0, 172, 221, '#2b1d2c');
  c.clip();
  wash(c, -39, -65, 228, 230, ['#559c82', '#bc644e', '#656bb2'][type]);
  c.rotate(hare ? 0.14 : -0.07);
  const coat = ['#9a253a', '#254d68', '#633577'][type], ink = '#221728';
  oval(c, 0, 207, 165, 146, ink);
  oval(c, 0, 214, 159, 146, coat);
  for (const s of sides) {
    c.save();
    c.scale(s, 1);
    path(c, 'M12 213 L77 85 L121 111 L75 125 L88 149Z', '#321d38', gilt, 4);
    c.restore();
  }
  for (let i = -5; i <= 5; i++) oval(c, i * 17, 119 - i * i * 1.6, 23, 24, '#ffe6bc');
  oval(c, 0, 146, 20, 23, gilt);
  oval(c, 0, 146, 11, 14, '#0f998c');
  oval(c, -3, 141, 4, 4, '#fffbbc');
  const fur = ['#382c43', '#d2a981', '#a24f39'][type];
  if (!owl) for (const s of sides) {
    c.save();
    c.scale(s, 1);
    path(c, hare ? 'M15 -43 Q-6 -204 60 -202 Q101 -197 55 -34Z' : 'M25 -55 L105 -121 L91 8Z', fur, ink, 7);
    path(c, hare ? 'M27 -52 Q27 -185 58 -182 Q81 -178 46 -54Z' : 'M46 -52 L94 -97 L81 -14Z', '#e28775');
    c.restore();
  }
  oval(c, 0, 6, 104, 96, ink);
  oval(c, 0, 4, 98, 91, fur);
  for (const s of sides) {
    if (owl) oval(c, s * 44, 4, 50, 59, '#f4cf97');
    else oval(c, s * 24, 51, 35, 29, '#ffedce');
    const u = s * 43;
    oval(c, u, 1, owl ? 39 : 28, owl ? 40 : 30, ink);
    oval(c, u, 0, owl ? 34 : 24, owl ? 35 : 26, owl ? '#ffc03a' : '#a9dbbc');
    oval(c, u + 6, 2, 14, 23, '#171629');
    oval(c, u + 11, -9, 6, 7, 'white');
    if (!owl) for (let j = -1; j <= 1; j++)
      path(c, `M${48 * s} ${46 + j * 7} L${137 * s} ${44 + j * 23}`, null, '#ffe3b5', 2);
  }
  path(c, owl ? 'M-14 30 L0 60 L14 30Z' : 'M-17 32 Q0 24 17 32 Q0 59 -17 32Z', owl ? '#ffaa34' : '#f58c82', ink, 4);
  if (hare) {
    path(c, 'M-10 63 H10 V81 H-10Z', '#fff8db', ink, 2);
    path(c, 'M-79 14 Q-161 78 -92 162', null, gilt, 4);
    c.beginPath();
    c.arc(-43, 3, 38, 0, 2 * PI);
    c.strokeStyle = gilt;
    c.stroke();
  } else {
    path(c, 'M-49 -69 L-71 -143 L-30 -117 L0 -168 L30 -117 L71 -143 L49 -69Z', gilt, ink, 4);
    oval(c, 0, -110, 11, 16, '#ab3141');
  }
  c.restore();
}

function palaceBay(type, seed) {
  return paint(768, 896, (c) => {
    const r = rng(seed);
    c.fillStyle = band(c, 896, '#17192c', '#334754', '#49625c', '#342537');
    c.fillRect(0, 0, 768, 896);
    for (let y = -40; y < 800; y += 84)
      for (let x = 0; x <= 768; x += 64) {
        c.save();
        c.translate(x, y);
        path(c, 'M0 -42 Q2 -19 32 0 Q1 21 0 42 Q-1 21 -32 0 Q-2 -19 0 -42Z', '#0b152424');
        path(c, 'M0 17 Q-30 -9 -6 0 Q-10 -12 0 -22 Q10 -12 6 0 Q30 -9 0 17Z', '#aec58929');
        c.restore();
      }
    c.fillStyle = gradient(c.createLinearGradient(0, 764, 0, 896), ['#261729', '#52313c', '#211827']);
    c.fillRect(0, 764, 768, 132);
    for (let i = 0; i < 768; i += 96) {
      c.lineWidth = 6;
      c.strokeStyle = '#210f21';
      c.strokeRect(i + 8, 783, 80, 89);
      c.strokeStyle = '#c0774a96';
      c.lineWidth = 2;
      c.strokeRect(i + 12, 787, 72, 81);
    }
    if (type === 'window' || type === 'moon') {
      c.save();
      const arch = new Path2D('M135 763 V385 C135 17 633 17 633 385 V763Z');
      for (const [w, paint] of [[64, '#17172c'], [49, '#94633e'], [39, '#fcd688'], [30, '#302538']]) {
        c.strokeStyle = paint;
        c.lineWidth = w;
        c.stroke(arch);
      }
      c.clip(arch);
      skyline(c, r, false, type === 'moon');
      c.fillStyle = '#181e35';
      for (const x of [261, 500]) c.fillRect(x, 0, 9, 778);
      for (const y of [391, 596]) c.fillRect(0, y, 768, 10);
      path(c, 'M135 400 Q385 409 505 144 M633 400 Q383 409 261 144', null, '#202439', 9);
      path(c, 'M60 549 L455 141 H537 L60 682Z M300 776 L644 358 V390 L330 776Z', '#cfeeff17');
      c.restore();
    } else if (type !== 'plain') {
      wash(c, 384, 310, 380, 397, '#ffbc6277');
      portrait(c, type);
    }
    flecks(c, r, 768, 896, 16500, 4);
  });
}

function millBay(type, seed) {
  return paint(768, 896, (c) => {
    const r = rng(seed);
    c.fillStyle = band(c, 896, '#232d36', '#565b5a', '#706c61', '#20313a');
    c.fillRect(0, 0, 768, 896);
    for (let j = 0; j < 28; j++) {
      const lower = j >= 20, w = lower ? 64 : 96, y = j * 32;
      for (let x = -(j % 2) * w / 2; x < 768; x += w) {
        c.fillStyle = lower ? '#193039' : '#2a303126';
        c.fillRect(x, y, w, 32);
        c.fillStyle = lower ? '#4f6866' : '#b5b19e88';
        c.fillRect(x + 1, y + 1, w - 2, 30);
        c.fillStyle = lower ? `hsl(186 37% ${29 + r() * 7}%)` : `hsl(47 6% ${47 + r() * 6}%)`;
        c.fillRect(x + 2, y + 3, w - 3, 29);
      }
    }
    for (let i = 0; i < 390; i++) {
      const x = r() * 768, y = r() * 896;
      wash(c, x, y, 5 + r() * 66, 17 + r() * 124, i % 3 ? '#1f233119' : '#fff1aa14');
      c.fillStyle = '#331d1014';
      c.fillRect(x, y, 1 + r() * 5, r() * 66);
    }
    c.fillStyle = band(c, 896, '#131c2ad8', '#21263135', '#30211600', '#16213320', '#0b152499');
    c.fillRect(0, 0, 768, 896);
    if (type === 'glass') {
      c.fillStyle = '#15232c';
      c.fillRect(43, 122, 682, 478);
      c.save();
      c.beginPath();
      c.rect(58, 137, 652, 442);
      c.clip();
      c.translate(0, -28);
      c.scale(1, 0.81);
      skyline(c, r, true, false);
      c.restore();
      for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
        const x = 58 + i * 81.5, y = 137 + j * 110.5;
        c.fillStyle = r() > 0.5 ? '#7393a739' : '#c8e3d424';
        c.fillRect(x, y, 82, 111);
        c.strokeStyle = '#182834';
        c.lineWidth = j === 2 ? 8 : 6;
        c.strokeRect(x, y, 81.5, 110.5);
      }
    } else if (type === 'light') {
      wash(c, 384, 490, 260, 438, '#ffcf819e');
      wash(c, 384, 486, 133, 188, '#ffeab5af');
    }
    for (const s of sides) {
      c.save();
      if (s < 0) { c.translate(768, 0); c.scale(-1, 1); }
      c.fillStyle = gradient(c.createLinearGradient(0, 0, 101, 0), ['#091423b5', '#09142300']);
      c.fillRect(0, 0, 101, 896);
      c.fillStyle = '#23323b';
      c.fillRect(0, 0, 25, 896);
      c.fillStyle = '#606975';
      c.fillRect(21, 0, 3, 896);
      for (let y = 0; y < 896; y += 84) {
        oval(c, 13, y, 5, 5, '#141e26');
        oval(c, 13, y - 2, 4, 3, '#6d7575');
      }
      c.restore();
    }
    flecks(c, r, 768, 896, 29500, 5);
  });
}

// These passes are in canvas coordinates unless the caller has switched to metres.
function gradient(g, colors) {
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function wash(c, x, y, w, h, color) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  c.fillStyle = gradient(c.createRadialGradient(0, 0, 0, 0, 0, 1), [color, color.slice(0, 7) + '00']);
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function path(c, d, fill, line, weight = 1) {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (line) {
    c.lineWidth = weight;
    c.strokeStyle = line;
    c.stroke(p);
  }
}
function flecks(c, r, w, h, count, size) {
  for (let i = 0; i < count; i++) {
    c.fillStyle = i % 2 ? '#f5edd518' : '#100d1c26';
    c.fillRect(r() * w, r() * h, r() * size, 1 + r());
  }
}

// A repeating ogee in the nap of the wool; the brighter border is a two-tone
// braid, not a row of gameplay arrows. Factory traffic lines use the same path.
function runner(c, x, z, end, width, factory) {
  const radius = width / 2, length = end - z;
  c.save();
  c.translate(x, z);
  c.beginPath();
  c.rect(-radius, 0, width, length);
  c.clip();
  if (!factory) {
    c.fillStyle = gradient(c.createLinearGradient(-radius, 0, radius, 0), [
      '#431327', '#73182a', '#911f2d', '#a02a2d', '#881a27', '#701426', '#421125',
    ]);
    c.fillRect(-radius, 0, width, length);
    for (let i = 0; i < length + 2; i += 3.2) {
      c.save();
      c.translate(0, i);
      path(c, 'M0 -1.6 Q.4 -.8 1.15 0 Q.4 .8 0 1.6 Q-.4 .8 -1.15 0 Q-.4 -.8 0 -1.6Z',
        '#ffb44409', '#e883482a', 0.045);
      for (let j = 0; j < 4; j++) {
        c.rotate(H);
        path(c, 'M0 -.08 Q-.3 -.42 0 -.74 Q.3 -.42 0 -.08Z', '#efac5726');
      }
      c.restore();
    }
  }
  for (const s of sides) {
    c.save();
    c.scale(s, 1);
    c.translate(radius, 0);
    if (factory) {
      c.fillStyle = '#e0b166bf';
      c.fillRect(-0.09, 0, 0.09, length);
      for (let t = 0; t < length; t += 2.4) c.fillRect(-0.25, t, 0.07, 0.9);
    } else {
      c.fillStyle = '#5c1623';
      c.fillRect(-0.71, 0, 0.71, length);
      c.fillStyle = '#d69446';
      for (const u of [0.05, 0.18, 0.61, 0.72]) c.fillRect(-u, 0, 0.045, length);
      c.translate(-0.36, 0);
      for (let t = 0; t < length; t += 0.95) {
        path(c, 'M0 0 Q-.38 .475 0 .95 Q.38 .475 0 0Z', '#9c432a', '#ecb961', 0.049);
        path(c, 'M0 .29 L.088 .47 L0 .65 L-.088 .47Z', '#ffe4a0');
        c.translate(0, 0.95);
      }
    }
    c.restore();
  }
  c.restore();
}

// One continuous inlay. Contact shadows and lamp pools are baked once, so the
// number of lights in the renderer doesn't scale with the number of rooms.
function paving(layout, factory, half, north, lights) {
  const width = 2 * half, depth = 14 - north;
  return paint(width * 32, depth * 32, (c, w, h) => {
    const r = rng(55);
    c.save();
    c.scale(32, 32);
    c.translate(half, -north);
    c.fillStyle = factory ? '#303940' : '#1a1b29';
    c.fillRect(-half, north, width, depth);
    for (let z = north; z < 14; z += 2)
      for (let x = -half; x < half; x += 2) {
        const alt = (x + z) % 4 === 0;
        c.fillStyle = factory ? '#878580' : alt ? '#8a8084' : '#455064';
        c.fillRect(x + 0.01, z + 0.01, 1.98, 1.98);
        c.fillStyle = factory ? `hsl(202 8% ${35 + r() * 7}%)`
          : `hsl(${alt ? 226 : 211} 18% ${(alt ? 39 : 28) + r() * 6}%)`;
        c.fillRect(x + 0.04, z + 0.04, 1.95, 1.95);
        if (!factory) {
          c.strokeStyle = '#dbbd8460';
          c.lineWidth = 0.032;
          c.strokeRect(x + 0.14, z + 0.14, 1.72, 1.72);
        }
      }
    if (!factory)
      for (let z = north; z <= 14; z += 2)
        for (let x = -half; x <= half; x += 2) {
          c.save();
          c.translate(x, z);
          c.rotate(PI / 4);
          c.fillStyle = '#222439';
          c.fillRect(-0.21, -0.21, 0.42, 0.42);
          c.fillStyle = '#c49151';
          c.fillRect(-0.105, -0.105, 0.21, 0.21);
          c.restore();
        }
    runner(c, 0, north, 14, 6.3, factory);
    const entry = layout.doors.find((v) => v.id === 'entry');
    for (const e of layout.entries.filter((v) => !v.y)) runner(c, e.x, entry.z, 14, 4.7, factory);
    for (let j = 0; j < 800; j++) {
      const x = r() * width - half, y = north + r() * depth;
      wash(c, x, y, r() * 3 + 0.5, 0.1 + r(), j % 3 ? '#130b281c' : '#fff1be16');
    }
    for (const [x, z] of lights) {
      wash(c, x, z, 7.8, 6.4, factory ? '#fec26c68' : '#ffae4b34');
      wash(c, x, z, 4.1, 3.2, factory ? '#ffe4a953' : '#ffecc72a');
    }
    for (const o of layout.solids) {
      if (o.z > 14 || o.base || o.type === 'walk') continue;
      c.shadowBlur = 38;
      c.shadowColor = '#100f20';
      c.fillStyle = '#0a081998';
      if (o.type === 'vat' || o.type === 'pillar')
        oval(c, o.x, o.z, o.w * 0.46, o.d * 0.46, '#0a081998');
      else c.fillRect(o.x - o.w / 2, o.z - o.d / 2, o.w, o.d);
    }
    c.restore();
    flecks(c, r, w, h, 92000, 6);
  });
}

export function architecture(scene, kit, layout, art, materials) {
  const { group, mesh, box, cyl, hoop, sign, lit } = art;
  const { metal, floor, lead, dark, steel, trim, copper, blue, lamp } = materials;
  const f = layout.id === 1,
    edge = f ? 0xc98e44 : 0xe7b259,
    base = f ? 0x3e5257 : 0x4e2736,
    ink = f ? 0x172733 : 0x231b31;
  const core = group(scene);
  core.name = f ? 'foundry' : 'palace';
  const ceiling = 15;
  const { halfWidth: half = 32, north = -62 } = layout;
  const width = 2 * half, depth = 14 - north, mid = north + depth / 2;
  const divides = [north, ...new Set(layout.doors.map((o) => o.z)), 14].sort((a, b) => a - b);
  const lights = divides.slice(1).flatMap((z, i) =>
    [-0.75, -0.375, 0, 0.375, 0.75].map((u) => [u * half, (z + divides[i]) / 2])
  );
  floor.map = paving(layout, f, half, north, lights);
  kit.textures.depth.repeat.set(width / 8, depth / 8);
  mesh(core, new T.PlaneGeometry(width, depth, width * 2, depth * 2), floor, 0, -0.002, mid, 0).rotation.x = -H;
  // Reuse a handful of opaque canvases across all the bays. The paintings
  // carry their own light, so both faces read in the shadow of a divider.
  const finishes = new Map();
  function finish(type) {
    if (!finishes.has(type)) {
      const map = (f ? millBay : palaceBay)(type, 307 + finishes.size);
      finishes.set(type, new T.MeshBasicMaterial({ map }));
    }
    return finishes.get(type);
  }
  const cloth = f ? null : new T.MeshBasicMaterial({ map: velvet() });
  let panelIndex = 0, painting = 0;
  function panelWall(x, z, angle, w, height, exterior) {
    const face = group(core, x, 0, z);
    face.rotation.y = angle;
    const northEnd = z === north && !angle;
    const n = Math.max(1, Math.round(w / (exterior ? 10 : 8.6)));
    const span = w / n;
    for (let i = 0; i < n; i++) {
      const g = group(face, (i + 0.5) * span - w / 2, 0, 0);
      const id = panelIndex++;
      const loading = angle === PI && z === 14 && Math.abs(x - g.position.x - layout.entries[1].x) < span / 2 + 3.25;
      const slim = span < 5 || height < 6 || loading;
      let type = 'plain';
      if (!slim) {
        if (f) type = exterior || (id % 3 === 1 && span > 8) ? 'glass' : id % 3 ? 'light' : 'plain';
        else if (northEnd && i === Math.floor(n / 2)) type = 'moon';
        else type = exterior || (id % 3 === 0 && span > 7) ? 'window' : painting++ % 3;
      }
      const bay = new T.PlaneGeometry(span, height);
      if (id % 2) {
        const { uv } = bay.attributes;
        for (let j = 0; j < uv.count; j++) uv.setX(j, 1 - uv.getX(j));
      }
      mesh(g, bay, finish(type), 0, height / 2, 0.012, 0);
      if (!f && !slim) {
        for (const s of sides) {
          mesh(g, drape(span, height, s), cloth, 0, 0, 0, 0);
          const u = s * span * 0.385, y = height * 0.30;
          cyl(g, edge, u, y - 0.22, 0.126, 0.022, 0.47, 0, 6);
          mesh(g, new T.CylinderGeometry(0.041, 0.115, 0.32, 8), edge, u, y - 0.59, 0.126, 0);
          mesh(g, new T.OctahedronGeometry(0.106), edge, u, y - 0.39, 0.126, 0);
        }
      }
      if (type === 'light') {
        const y = height * 0.51;
        box(g, dark, 0, y, 0.081, 1.03, 0.36, 0.126, 0);
        box(g, lamp, 0, y, 0.16, 0.83, 0.22, 0.084, 0);
        for (const u of [-0.31, 0, 0.31]) box(g, lead, u, y, 0.21, 0.032, 0.24, 0.025, 0);
      }
      if (type === 'glass') box(g, lead, 0, height * 0.339, 0.069, span * 0.926, 0.16, 0.21, 0);
    }
    const skirt = height * (f ? 0.285 : 0.147);
    box(face, ink, 0, 0.11, 0.045, w, 0.22, 0.083, 0);
    box(face, ink, 0, skirt, 0.03, w, 0.19, 0.066, 0);
    box(face, f ? steel : edge, 0, skirt + 0.035, 0.065, w, 0.066, 0.024, 0);
    box(face, ink, 0, height - 0.17, 0.094, w, 0.34, 0.19, 0);
    box(face, f ? lead : edge, 0, height - 0.31, 0.188, w, 0.06, 0.045, 0);
    if (f && w > 5 && height > 6) {
      for (const j of [0, 1]) {
        const y = height - 0.77 - 0.33 * j;
        cyl(face, j ? lead : metal, 0, y, 0.136, j ? 0.067 : 0.12, w, 0, 10).rotation.z = H;
        for (let i = 0; i < n; i++)
          cyl(face, dark, (i + 0.08) * span - w / 2, y, 0.136, j ? 0.091 : 0.15, 0.105, 0, 10).rotation.z = H;
      }
    }
  }
  function arch(g, x, y, w, h, t, color, z) {
    const curve = new T.EllipseCurve(x, y, w / 2, h, 0, PI);
    const path = new T.CatmullRomCurve3(curve.getPoints(20).map((a) => new T.Vector3(a.x, a.y, z)));
    mesh(g, new T.TubeGeometry(path, 24, t, 6), color, 0, 0, 0, 0);
  }
  function wall({ x, z, w, d, h }, exterior = false) {
    box(core, ink, x, h / 2, z, w, h, d, 0);
    const along = w >= d;
    for (const s of sides) {
      if (exterior && s === -1) continue;
      panelWall(
        x + (along ? 0 : (s * w) / 2),
        z + (along ? (s * d) / 2 : 0),
        along ? (s < 0 ? PI : 0) : s * H,
        Math.max(w, d),
        h,
        exterior
      );
    }
  }
  wall({ x: 0, z: north - 0.25, w: width, h: ceiling, d: 0.5 }, true);
  for (const s of sides) {
    box(core, ink, (half + 0.25) * s, ceiling / 2, mid, 0.5, ceiling, depth, 0);
    panelWall(s * half, mid, -s * H, depth, ceiling, true);
    const wing = half - 2.8, x = s * (2.8 + wing / 2);
    box(core, ink, x, ceiling / 2, 14.25, wing, ceiling, 0.5, 0);
    panelWall(x, 14, PI, wing, ceiling, true);
  }
  box(core, ink, 0, (ceiling + 4.4) / 2, 14.21, 5.6, ceiling - 4.4, 0.42, 0);
  sign(core, 'MILK TRUCK', 0, 4.8, 13.94, 4, 0.72, '#ffe29a', '#17313b').rotation.y = PI;

  // One high nave, with a folded north-light roof at the mill. The roof
  // returns meet the backing walls; no holes at the ends of the sawteeth.
  const bays = Math.ceil(depth / 10), pitch = depth / bays, rise = f ? 3.4 : 0;
  const roofY = (z) => ceiling + rise * (((z - north) % pitch) / pitch);
  if (f) {
    const panes = paint(768, 384, (c) => {
      const rand = rng(808);
      c.fillStyle = band(c, 384, '#2e4250', '#7896ac', '#b5c5c6', '#51697a');
      c.fillRect(0, 0, 768, 384);
      for (let x = 0; x < 768; x += 96) for (let y = 0; y < 384; y += 128) {
        c.strokeStyle = '#182431';
        c.lineWidth = 9;
        c.strokeRect(x, y, 96, 128);
        c.fillStyle = rand() > 0.6 ? '#17293838' : '#f1f3de18';
        c.fillRect(x, y, 96, 128);
      }
      flecks(c, rand, 768, 384, 8000, 4);
    });
    panes.repeat.x = Math.round(width / 8);
    const glass = new T.MeshBasicMaterial({ map: panes });
    for (const q of sides)
      box(core, ink, q * (half + 0.19), ceiling + rise / 2, mid, 0.38, rise, depth, 0);
    for (let i = 0; i < bays; i++) {
      const z = north + pitch * (i + 1);
      const slope = new T.PlaneGeometry(width, Math.hypot(pitch, rise));
      mesh(core, slope, 0x36434b, 0, ceiling + rise / 2, z - pitch / 2, 0).rotation.x = H - Math.atan2(rise, pitch);
      mesh(core, new T.PlaneGeometry(width, rise), glass, 0, ceiling + rise / 2, z, 0).rotation.y = PI;
      box(core, lead, 0, ceiling - 0.18, z, width, 0.43, 0.46, 0);
      box(core, ink, 0, ceiling - 1.96, z, width, 0.27, 0.35, 0);
      const step = width / 28;
      for (let j = 0; j < 28; j++)
        box(core, 0x485561, -half + step * (j + 0.5), ceiling - 1.1, z, 0.16, Math.hypot(step, 1.78), 0.18, 0)
          .rotation.z = (j % 2 ? 1 : -1) * Math.atan2(step, 1.78);
    }
    for (const q of sides) for (const u of [0.2, 0.63, 0.9]) {
      const x = half * q * u, y = ceiling - 2.56;
      cyl(core, metal, x, y, mid, 0.37, depth, 0, 16).rotation.x = H;
      cyl(core, 0x675044, x + q * 0.64, y, mid, 0.15, depth, 0, 12).rotation.x = H;
      for (let i = 0; i < bays; i++) {
        const z = north + pitch * i;
        cyl(core, dark, x, y, z + 0.3, 0.435, 0.18, 0, 16).rotation.x = H;
        box(core, steel, x, y + 0.43, z + 0.17, 0.12, 0.51, 0.095, 0);
      }
    }
  } else {
    box(core, ink, 0, ceiling + 0.15, mid, width, 0.3, depth, 0);
    for (let i = 0; i < bays; i++) {
      const z = north + pitch * (i + 0.5);
      box(core, base, 0, ceiling - 0.29, z, width, 0.59, 0.48, 0);
      arch(core, 0, ceiling - 4.1, width, 3.58, 0.36, base, z);
      for (const q of sides)
        arch(core, 0, ceiling - 4.1, width, 3.58, 0.062, edge, z + q * 0.33);
    }
    for (const { type, x, h, z } of layout.solids) {
      if (type !== 'pillar' || h >= ceiling) continue;
      cyl(core, base, x, (ceiling + h) / 2, z, 0.47, ceiling - h, 0, 12);
      cyl(core, edge, x, h + 0.11, z, 0.65, 0.21, 0, 12);
      cyl(core, base, x, ceiling - 0.63, z, 0.76, 1.24, 0, 12);
    }
  }
  for (const [x, z] of lights) {
    const g = group(core, x, ceiling - 3.4, z);
    const suspension = roofY(z) - g.position.y;
    cyl(g, f ? dark : edge, 0, suspension / 2, 0, 0.045, suspension + 0.1, 0, 8);
    if (f || x) {
      mesh(g, new T.CylinderGeometry(0.19, 0.76, 0.49, 16), f ? lead : base, 0, 0.21, 0, 0);
      cyl(g, f ? steel : edge, 0, -0.035, 0, 0.79, 0.094, 0, 16);
      cyl(g, lamp, 0, -0.096, 0, 0.69, 0.062, 0, 16);
    } else {
      hoop(g, edge, 0, 0, 0, 1.64, 0.093).rotation.x = H;
      for (let j = 0; j < 12; j++) {
        const arm = group(g);
        arm.rotation.y = j * PI / 6;
        if (j % 2 === 0) box(arm, edge, 0, 1.01, 0.82, 0.043, 2.60, 0.045, 0).rotation.x = -0.68;
        cyl(arm, edge, 0, 0.16, 1.64, 0.083, 0.35, 0, 8);
        cyl(arm, lamp, 0, 0.56, 1.64, 0.094, 0.47, 0, 8);
        mesh(arm, new T.OctahedronGeometry(0.16), j % 2 ? lamp : edge, 0, -0.32, 1.64, 0).scale.y = 1.87;
      }
      mesh(g, new T.OctahedronGeometry(0.52), lamp, 0, 0, 0, 0).scale.y = 1.57;
    }
  }
  const routeMat = f ? '#12364b' : '#291937';
  for (const [i, name] of ['sewer', 'garage', 'roof'].entries()) {
    const { x, z, y } = layout.entries[i];
    // Keep the labels addressable; batch the static grilles and chevrons.
    const marker = group(core, x, y, z);
    const tag = sign(scene, name.toUpperCase(), x, y + 0.038, z, 2.5, 0.69, '#ffdc89', routeMat);
    tag.name = name;
    tag.rotation.x = -H;
    for (const s of sides)
      for (let k = 0; k < 2; k++)
        box(marker, lit(0x9fffe8), s * 0.32, 0.025, -0.75 - k * 0.49, 0.74, 0.015, 0.082, 0).rotation.y =
          -s * 0.48;
    if (i === 0) {
      cyl(marker, dark, 0, 0.008, 0, 1.45, 0.024, 0, 32);
      hoop(marker, edge, 0, 0.035, 0, 1.44, 0.04).rotation.x = H;
      for (let k = -7; k <= 7; k++)
        box(marker, steel, 0, 0.017, k * 0.18, 2 * Math.sqrt(1.95 - (k * 0.18) ** 2), 0.014, 0.06, 0);
    }
    if (i === 1) {
      const door = group(core, x, 0, 13.85);
      door.rotation.y = PI;
      box(door, lead, 0, 2.18, 0, 6.5, 4.36, 0.1, 0);
      for (let k = 0; k < 14; k++) box(door, steel, 0, 0.17 + k * 0.3, 0.067, 6, 0.25, 0.07, 0);
      sign(door, 'GARAGE', 0, 3.3, 0.12, 3, 0.78, '#ffc549', routeMat);
    }
    if (i === 2) {
      box(core, dark, x, ceiling - 0.19, z, 3.4, 0.34, 3.4, 0);
      for (const s of sides) box(core, trim, x + s * 1.42, ceiling - 0.4, z, 0.04, 0.095, 3, 0);
    }
  }
  for (const o of layout.solids) {
    const { type, x, z, w, d, h = 3.8, base: bottom = 0 } = o;
    if (type === 'wall') wall(o);
    if (type === 'vent') {
      box(core, metal, x, h - 0.074, z, w, 0.148, d, 0.009);
      if (bottom) {
        for (const s of sides) {
          const len = (d - 2.4) / 2;
          box(core, lead, x, bottom - 0.083, z + s * (1.2 + len / 2), w, 0.166, len, 0.008);
          box(core, edge, x, bottom + 0.005, z + s * 1.24, w, 0.03, 0.08, 0);
        }
        for (let k = -5; k <= 5; k++) box(core, trim, x, bottom - 0.018, z + k * 0.215, w, 0.047, 0.052, 0);
      } else {
        box(core, dark, x, 0.021, z, w, 0.041, d, 0);
        for (let i = 0.1; i < d; i += 0.3) box(core, steel, x, 0.04, z - d / 2 + i, w, 0.025, 0.113, 0);
      }
      for (const s of sides) {
        const u = x + s * (w / 2 - 0.055);
        box(core, metal, u, (h + bottom) / 2, z, 0.11, h - bottom, d, 0.009);
        box(core, blue, u - s * 0.07, bottom + 0.16, z, 0.04, 0.036, d, 0);
        box(core, edge, x, h - 0.082, z + (s * d) / 2, w, 0.17, 0.08, 0);
        for (let k = -d / 2; k <= d / 2; k += 1.2)
          box(core, lead, u, (h + bottom) / 2, z + k, 0.175, h - bottom, 0.069, 0);
      }
    }
    if (type === 'walk') {
      box(core, lead, x, h - 0.11, z, w, 0.22, d, 0.01);
      for (const s of sides) {
        const u = x + s * (w / 2 - 0.1);
        box(core, edge, u, h - 0.077, z, 0.22, 0.168, d, 0);
        cyl(core, copper, u, h + 2.55, z, 0.13, d, 0, 12).rotation.x = H;
        for (const q of sides) {
          const anchor = z + q * d * 0.42, top = roofY(anchor), length = top - h - 2.55;
          cyl(core, trim, u, top - length / 2, anchor, 0.042, length, 0, 8);
          cyl(core, ink, u, h + 2.55, anchor, 0.165, 0.15, 0, 10).rotation.x = H;
        }
      }
      for (let k = 0.14; k < d; k += 0.57)
        box(core, steel, x, h + 0.004, z - d / 2 + k, w - 0.24, 0.014, 0.078, 0);
    }
    if (type === 'stair') {
      const n = Math.ceil(h / 0.2);
      for (let j = 0; j < n; j++) {
        const y = (h * (j + 1)) / n,
          u = z + d / 2 - (d * (j + 0.5)) / n;
        box(core, base, x, y / 2, u, w, y, d / n, 0.008);
        box(core, edge, x, y - 0.02, u + d / (2 * n), w, 0.04, 0.056, 0);
      }
    }
  }
  return core;
}
