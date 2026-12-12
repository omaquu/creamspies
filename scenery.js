import * as T from 'three';
import { paint, rng } from './proceduralTextures.js';
const PI = Math.PI,
  H = PI / 2,
  sides = [-1, 1];

// A continuous mural behind the steel mullions or a framed moonlit portrait.
function mural(factory) {
  return paint(768, 512, (c) => {
    const rand = rng(375);
    const sky = c.createLinearGradient(0, 0, 0, 512);
    const colors = factory
      ? ['#3283b9', '#82dded', '#fff0ad', '#ef8267']
      : ['#201345', '#6250b1', '#ed7293', '#211949'];
    colors.forEach((v, i) => sky.addColorStop(i / 3, v));
    c.fillStyle = sky;
    c.fillRect(0, 0, 768, 512);
    const disc = (x, y, r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, 2 * PI);
      c.fill();
    };
    for (let i = 0; i < 80; i++) disc(rand() * 768, rand() * 300, rand() * 2, '#fffcd7');
    disc(526, 185, 110, '#ffecac');
    for (let layer = 0; layer < 3; layer++) {
      for (let x = 0; x < 768; ) {
        const w = 18 + rand() * 65,
          y = 155 + layer * 90 + 180 * rand();
        c.fillStyle = (factory ? ['#799dae', '#407d9b', '#1c4866'] : ['#744e8a', '#452c65', '#1d1b3c'])[
          layer
        ];
        c.fillRect(x, y, w, 512);
        if (rand() > 0.5) c.fillRect(x + w / 3, y - 65, 4, 70);
        for (let u = x + 6; u < x + w - 6; u += 10)
          for (let v = y + 9; v < 512; v += 17)
            if (rand() > 0.55) ((c.fillStyle = rand() > 0.5 ? '#ffe9a7' : '#9adeeb'), c.fillRect(u, v, 5, 8));
        x += w;
      }
    }
    if (!factory) {
      // A silhouetted, crowned tuxedo cat with pince-nez and ermine cape.
      c.translate(351, 290);
      c.fillStyle = '#aa274e';
      c.beginPath();
      c.ellipse(0, 228, 207, 172, 0, 0, PI * 2);
      c.fill();
      for (let i = -6; i <= 6; i++) disc(21 * i, 150 - 1.6 * i * i, 30, '#ffe6c3');
      c.fillStyle = '#1b1530';
      c.fill(new Path2D('M-115 0 L-138 -146 L-43 -91 H46 L127 -150 L119 0Z'));
      disc(0, 0, 119, '#1b1530');
      for (const s of sides) {
        disc(s * 53, -9, 24, '#fedb73');
        disc(s * 53 + 7, -7, 14, '#291737');
        disc(s * 53 + 14, -17, 5, 'white');
        disc(s * 23, 40, 26, '#fff0cc');
        for (let i = -1; i < 2; i++) {
          c.strokeStyle = '#ffdc96';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(s * 40, 44 + i * 8);
          c.lineTo(s * 165, 49 + i * 26);
          c.stroke();
        }
      }
      disc(0, 24, 10, '#ed9686');
      c.fillStyle = '#ffc052';
      c.fill(new Path2D('M-59 -97 L-72 -172 L-30 -143 L0 -197 L30 -143 L72 -172 L59 -97Z'));
      disc(0, -132, 14, '#c4286a');
    }
  });
}

// The floor is a single continuous inlay. Paint soft contacts and pools of light
// into the colour map so the rooms need only one shadow map, even on mobile.
function paving(layout, factory) {
  return paint(1536, 2176, (c) => {
    const r = rng(55);
    c.scale(32, 32);
    c.translate(24, 54);
    c.fillStyle = '#141b36';
    c.fillRect(-24, -54, 48, 68);
    for (let z = -54; z < 14; z += 2)
      for (let x = -24; x < 24; x += 2) {
        const alt = (x + z) % 4 === 0;
        c.fillStyle = factory ? (alt ? '#577988' : '#547383') : alt ? '#575079' : '#39355a';
        c.fillRect(x + 0.012, z + 0.012, 1.976, 1.976);
        c.strokeStyle = factory ? '#98c4bd66' : '#eec28688';
        c.lineWidth = 0.024;
        c.strokeRect(x + 0.06, z + 0.06, 1.88, 1.88);
        if (!factory) {
          c.save();
          c.translate(x, z);
          c.rotate(PI / 4);
          c.fillStyle = '#e2b779';
          c.fillRect(-0.105, -0.105, 0.21, 0.21);
          c.restore();
        }
      }
    for (let i = 0; i < 75000; i++) {
      c.fillStyle = i % 2 ? '#ffffff0d' : '#12092c18';
      c.fillRect(r() * 48 - 24, r() * 68 - 54, r() * 0.18, 0.032);
    }
    function runner(x, a, b, width) {
      const d = b - a;
      c.save();
      c.translate(x, a);
      if (!factory) {
        c.fillStyle = '#8f1746';
        c.fillRect(-width / 2, 0, width, d);
        c.fillStyle = '#bc2850';
        c.fillRect(-width / 2 + 0.36, 0, width - 0.72, d);
      }
      for (const s of sides) {
        c.save();
        c.scale(s, 1);
        c.fillStyle = factory ? '#ffbf43' : '#ffce87';
        for (const u of [0.04, 0.34]) c.fillRect(width / 2 - u, 0, 0.045, d);
        for (let i = 0; i < d - 0.3; i += factory ? 0.61 : 1) {
          c.save();
          c.translate(width / 2 - 0.17, i + 0.25);
          c.rotate(factory ? 0.45 : PI / 4);
          c.fillRect(-0.075, -0.075, 0.15, factory ? 0.27 : 0.15);
          c.restore();
        }
        c.restore();
      }
      c.restore();
    }
    runner(0, -51, 14, 4.7);
    for (const x of [-18, 18]) runner(x, -4, 14, 3.8);
    const pool = (x, z, r, color) => {
      const g = c.createRadialGradient(x, z, 0, x, z, r);
      g.addColorStop(0, color);
      g.addColorStop(1, '#00000000');
      c.fillStyle = g;
      c.fillRect(x - r, z - r, 2 * r, 2 * r);
    };
    c.globalCompositeOperation = 'screen';
    for (const z of [-47, -29, -12, 4])
      for (const x of [-22, -12, 0, 12, 22]) pool(x, z, 8, factory ? '#83fff954' : '#ffb56760');
    c.globalCompositeOperation = 'source-over';
    for (const o of layout.solids) {
      if (o.z > 14 || o.base || o.type === 'walk') continue;
      c.shadowBlur = 38;
      c.shadowColor = '#08041e';
      c.fillStyle = '#0a081998';
      c.fillRect(o.x - o.w / 2, o.z - o.d / 2, o.w, o.d);
    }
  });
}

export function architecture(scene, kit, layout, art, materials) {
  const { group, mesh, box, cyl, hoop, sign, lit, put } = art;
  const { metal, floor, lead, dark, steel, trim, copper, yellow, blue, lamp } = materials;
  const f = layout.id === 1,
    edge = f ? 0xff802d : 0xf9bd57,
    panel = f ? 0x128489 : 0x493878,
    base = f ? 0x18465c : 0x4e2039,
    ink = f ? 0x10283b : 0x211638;
  const core = group(scene);
  core.name = f ? 'foundry' : 'palace';
  const ceiling = 10;
  floor.map = paving(layout, f);
  mesh(core, new T.PlaneGeometry(48, 68, 96, 136), floor, 0, -0.002, -20, 0).rotation.x = -H;
  const painting = new T.MeshBasicMaterial({ map: mural(f) });
  const wash = new T.MeshBasicMaterial({
    map: kit.textures.halo,
    color: f ? 0x48fbff : 0xff9a44,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const pattern = paint(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, f ? '#123347' : '#1f163d');
    g.addColorStop(0.46, f ? '#40989b' : '#604188');
    g.addColorStop(1, f ? '#133e52' : '#311950');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = f ? '#b9eeea45' : '#fbc27644';
    c.lineWidth = 2;
    for (let x = 0; x <= 512; x += 64) {
      if (f) {
        c.fillStyle = '#152f4755';
        c.fillRect(x, 0, 5, 512);
        c.fillRect(x + 6, 0, 2, 512);
        continue;
      }
      for (let y = 0; y < 512; y += 128) {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 31, y + 64);
        c.lineTo(x, y + 128);
        c.lineTo(x - 31, y + 64);
        c.closePath();
        c.stroke();
        c.fillStyle = '#f9c47877';
        c.fillRect(x - 2, y + 58, 4, 12);
      }
    }
  });
  const silk = kit.toon(0xffffff, { map: pattern });
  function arch(g, x, y, w, h, t, color, z) {
    const curve = new T.EllipseCurve(x, y, w / 2, h, 0, PI);
    const path = new T.CatmullRomCurve3(curve.getPoints(20).map((a) => new T.Vector3(a.x, a.y, z)));
    mesh(g, new T.TubeGeometry(path, 24, t, 6), color, 0, 0, 0, 0);
  }
  function panelWall(x, z, angle, w, height, exterior) {
    const face = group(core, x, 0, z);
    face.rotation.y = angle;
    const n = Math.max(1, Math.round(w / 6));
    const width = w / n;
    for (let i = 0; i < n; i++) {
      const g = group(face, (i + 0.5) * width - w / 2, 0, 0);
      const a = width / 2;
      box(g, silk, 0, height / 2, -0.024, width, height, 0.06, 0);
      const skirt = Math.min(height, 1.45);
      box(g, base, 0, skirt / 2, 0.016, width, skirt, 0.052, 0);
      for (const [y, h, color] of [
        [0.14, 0.28, ink],
        [skirt - 0.08, 0.09, edge],
        [skirt, 0.04, ink],
        [height - 0.18, 0.28, ink],
        [height - 0.39, 0.055, edge],
      ])
        box(g, color, 0, y, 0.057, width, h, 0.064, 0);
      if (height < 3 || width < 1.6) continue;
      for (const s of sides) {
        box(g, ink, s * (a - 0.13), height / 2, 0.048, 0.25, height, 0.15, 0);
        box(g, edge, s * (a - 0.17), height / 2, 0.132, 0.047, height, 0.04, 0);
      }
      if (f) {
        for (let j = 0; j < 2; j++) {
          const y = 1.84 + 0.24 * j;
          cyl(g, j ? steel : copper, 0, y, 0.112, 0.096, width, 0, 10).rotation.z = H;
          for (const s of sides) cyl(g, ink, s * (a - 0.38), y, 0.112, 0.13, 0.09, 0, 10).rotation.z = H;
        }
        if (height > 4) {
          const h = height - 3.8;
          box(g, ink, 0, 3.05 + h / 2, 0.04, width - 0.59, h + 0.25, 0.13, 0);
          if (exterior) mesh(g, new T.PlaneGeometry(width - 0.83, h), painting, 0, 3.05 + h / 2, 0.113, 0);
          else box(g, base, 0, 3.05 + h / 2, 0.11, width - 0.83, h, 0.045, 0);
          for (let j = 1; j < 5; j++)
            box(g, ink, (j / 5 - 0.5) * (width - 0.83), 3.05 + h / 2, 0.14, 0.064, h, 0.06, 0);
          for (const y of [3.05, 3.05 + h * 0.54, height - 0.75])
            box(g, lead, 0, y, 0.14, width - 0.59, 0.09, 0.08, 0);
          if (!exterior)
            for (const s of sides)
              box(
                g,
                edge,
                s * (a * 0.42),
                3.05 + h / 2,
                0.164,
                0.15,
                Math.hypot(width * 0.42, h * 0.87),
                0.07,
                0
              ).rotation.z = s * Math.atan2(width * 0.42, h * 0.87);
        }
        box(g, blue, 0, 2.64, 0.136, width * 0.53, 0.095, 0.105, 0);
      } else {
        const k = Math.min(height - 1.3, 4.9);
        if (height >= 5) {
          arch(g, 0, k, width - 0.48, Math.min(3.2, height - k - 0.54), 0.11, ink, 0.096);
          arch(g, 0, k, width - 0.48, Math.min(3.2, height - k - 0.54), 0.045, edge, 0.205);
          if (i % 2 === 0 && width > 3) {
            box(g, edge, 0, 3.46, 0.067, 3.03, 2.31, 0.102, 0);
            box(g, ink, 0, 3.46, 0.13, 2.86, 2.14, 0.03, 0);
            mesh(g, new T.PlaneGeometry(2.7, 1.99), painting, 0, 3.46, 0.153, 0);
          } else
            for (let j = -4; j <= 4; j++) {
              box(g, edge, j * 0.24, 3.95, 0.067, 0.039, 3.8 - 0.51 * Math.abs(j), 0.07, 0).rotation.z =
                -j * 0.075;
            }
        }
        for (const s of sides) {
          const u = s * (a - 0.44);
          box(g, edge, u, 2.8, 0.14, 0.21, 1.46, 0.1, 0);
          cyl(g, lamp, u, 2.97, 0.22, 0.123, 0.87, 0, 8);
          mesh(g, new T.PlaneGeometry(2.6, 3.9), wash, u, 2.96, 0.28, 0);
        }
      }
    }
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
  wall({ x: 0, z: -54.25, w: 48, h: 10, d: 0.5 }, true);
  for (const s of sides) {
    box(core, ink, 24.25 * s, 5, -20, 0.5, 10, 68, 0);
    panelWall(s * 24, -20, -s * H, 68, 10, true);
    box(core, ink, 13.4 * s, 5, 14.25, 21.2, 10, 0.5, 0);
    panelWall(13.4 * s, 14, PI, 21.2, 10, true);
  }
  box(core, ink, 0, 7.2, 14.21, 5.6, 5.6, 0.42, 0);
  box(core, ink, 0, 10.15, -20, 48, 0.3, 68, 0);
  sign(core, 'MILK TRUCK', 0, 4.63, 13.94, 4, 0.72, '#95ffed', '#133752').rotation.y = PI;
  for (const z of [-49, -42, -34, -25, -16, -9, -1, 8]) {
    box(core, base, 0, 9.65, z, 48, 0.52, 0.46, 0);
    box(core, edge, 0, 9.36, z, 48, 0.056, 0.41, 0);
    if (f) {
      box(core, lead, 0, 8.14, z, 48, 0.24, 0.28, 0);
      for (let j = 0; j < 32; j++)
        box(core, steel, -23.25 + 1.5 * j, 8.8, z, 0.105, 1.98, 0.125, 0).rotation.z =
          (j % 2 ? 1 : -1) * 0.84;
      for (let x = -20; x < 23; x += 8) {
        box(core, ink, x, 7.9, z, 4.2, 0.26, 0.88, 0);
        box(core, lit(0xe4fdff, 2.2), x, 7.75, z, 3.97, 0.08, 0.68, 0);
      }
    } else
      for (const x of [-16, 0, 16]) {
        arch(core, x, 5.96, 16, 3.21, 0.26, base, z);
        for (const q of sides) arch(core, x, 5.96, 16, 3.21, 0.068, edge, z + q * 0.244);
      }
  }
  for (const x of [-20, -12, -4, 4, 12, 20]) {
    box(core, base, x, 9.73, -20, 0.36, 0.48, 68, 0);
    if (f)
      for (const s of sides) {
        const u = x + s * 0.32;
        cyl(core, s < 0 ? edge : metal, u, 8.64, -20, 0.245, 68, 0, 14).rotation.x = H;
        for (let z = -52; z < 14; z += 4) cyl(core, ink, u, 8.64, z, 0.294, 0.13, 0, 12).rotation.x = H;
      }
  }
  if (!f)
    for (const z of [1, -13, -28, -46])
      for (const x of [-13, 0, 13]) {
        const g = group(core, x, 6.52, z);
        cyl(g, edge, 0, 1.48, 0, 0.068, 3.1, 0, 10);
        for (let layer = 0; layer < 2; layer++) {
          const r = layer ? 1.31 : 0.68,
            y = layer ? 0.32 : -0.32;
          cyl(g, edge, 0, y, 0, r, 0.12, 0, 24);
          cyl(g, lamp, 0, y - 0.09, 0, r * 0.95, 0.086, 0, 24);
          for (let j = 0; j < 14; j++) {
            const a = (j * PI) / 7,
              u = Math.sin(a) * r,
              v = Math.cos(a) * r;
            cyl(g, edge, u, y + 0.14, v, 0.069, 0.48, 0, 6);
            cyl(g, lamp, u, y + 0.47, v, 0.075, 0.29, 0, 6);
            mesh(g, new T.OctahedronGeometry(0.106), j % 2 ? lamp : edge, u, y - 0.27, v, 0).scale.y = 2.14;
            if (layer) {
              const arm = group(g);
              arm.rotation.y = a;
              box(arm, edge, 0, y + 0.87, 0.65, 0.045, 2.18, 0.047, 0).rotation.x = -0.64;
            }
          }
        }
      }
  const routeMat = f ? '#12364b' : '#291937';
  for (const [i, name] of ['sewer', 'garage', 'roof'].entries()) {
    const { x, z, y } = layout.entries[i];
    const marker = group(scene, x, y, z);
    marker.name = name;
    const tag = sign(marker, name.toUpperCase(), 0, 0.027, 0, 2.5, 0.69, '#ffdc89', routeMat);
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
      const door = group(core, x, 0, 13.61);
      door.rotation.y = PI;
      box(door, lead, 0, 2.18, 0, 6.5, 4.36, 0.1, 0);
      for (let k = 0; k < 14; k++) box(door, steel, 0, 0.17 + k * 0.3, 0.067, 6, 0.25, 0.07, 0);
      sign(door, 'GARAGE', 0, 3.3, 0.12, 3, 0.78, '#ffc549', routeMat);
    }
    if (i === 2) {
      for (const s of sides)
        for (const q of sides) cyl(core, trim, x + s * 1.17, (y + 10) / 2, z + q * 0.79, 0.036, 10 - y, 0, 8);
      box(core, dark, x, 9.83, z, 3.4, 0.28, 3.4, 0);
      for (const s of sides) box(core, blue, x + s * 1.42, 9.64, z, 0.04, 0.095, 3, 0);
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
        box(core, edge, u, h - 0.077, z, 0.22, 0.155, d, 0);
        cyl(core, copper, u, h + 2.55, z, 0.13, d, 0, 12).rotation.x = H;
        for (const q of sides) {
          cyl(core, trim, u, (h + 12.55) / 2, z + q * d * 0.42, 0.042, 10 - h - 2.55, 0, 8);
          cyl(core, ink, u, h + 2.55, z + q * d * 0.42, 0.165, 0.15, 0, 10).rotation.x = H;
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
