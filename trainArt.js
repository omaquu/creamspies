import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { carriageWalls, fittings, sealDoor, stops } from './carriagePlan.js';
import { paint, rng } from './proceduralTextures.js';

const { sin, cos, PI, abs } = Math,
  sides = [-1, 1];
const ink = 0x191428,
  gold = 0xf4af49,
  light = 0xffe295,
  bronze = 0xa96434,
  burgundy = 0x571633,
  red = 0xea1935,
  pearl = 0xfff0d7,
  jade = 0x2daba0;
function place(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
function group(parent, name, ...at) {
  const g = place(parent, new T.Group(), ...at);
  g.name = name;
  return g;
}

// One colored surface per moving joint or independently cut-away section.
function sculpt(kit) {
  const batches = new Map();
  function put(n, c, g, x, y, z, rz = 0, rx = 0, ry = 0) {
    if (rz) g.rotateZ(rz);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const rgb = new T.Color(c),
      count = g.attributes.position.count;
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    if (!batches.has(n)) batches.set(n, []);
    batches.get(n).push(g);
  }
  function box(n, c, x, y, z, w, h, d, r = 0, ...rot) {
    put(n, c, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), x, y, z, ...rot);
  }
  function oval(n, c, x, y, z, w, h = w, d = w, ...rot) {
    put(n, c, new T.SphereGeometry(1, 12, 8).scale(w, h, d), x, y, z, ...rot);
  }
  function drum(n, c, x, y, z, r, h, b = r, depth = 1, ...rot) {
    put(n, c, new T.CylinderGeometry(r, b, h, 20).scale(1, 1, depth), x, y, z, ...rot);
  }
  function ring(n, c, x, y, z, r, t, ...rot) {
    put(n, c, new T.TorusGeometry(r, t, 6, 24), x, y, z, ...rot);
  }
  function finish(line = 0) {
    const mat = kit.toon(0xffffff, { vertexColors: true, rim: !!line });
    for (const [node, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), mat);
      mesh.receiveShadow = true;
      node.add(mesh);
      if (line) kit.ink(mesh, line);
    }
    batches.clear();
  }
  return { box, oval, drum, ring, finish };
}

// The same cut hangs in the baggage car, including a split skirt to clear the tail.
function coat({ box, oval, drum }, n) {
  oval(n, ink, 0, 0.62, 0, 0.217, 0.113, 0.17);
  drum(n, red, 0, 0.67, 0, 0.185, 0.21, 0.23, 0.8);
  drum(n, red, 0, 0.891, 0, 0.255, 0.24, 0.181, 0.77);
  drum(n, red, 0, 1.055, 0, 0.157, 0.091, 0.255, 0.77);
  drum(n, ink, 0, 1.139, 0, 0.138, 0.093, 0.162, 0.91);
  drum(n, gold, 0, 1.171, 0, 0.145, 0.021, 0.15, 0.91);
  drum(n, ink, 0, 0.71, 0, 0.205, 0.064, 0.216, 0.83);
  box(n, gold, 0, 0.71, 0.172, 0.12, 0.063, 0.029, 0.009);
  for (const s of sides) {
    box(n, burgundy, s * 0.111, 0.494, -0.172, 0.195, 0.34, 0.048, 0.021, s * 0.17, 0.32);
    box(n, gold, s * 0.136, 0.351, -0.223, 0.188, 0.018, 0.048, 0.006, s * 0.17, 0.32);
    oval(n, gold, s * 0.184, 1.064, 0, 0.115, 0.041, 0.117, -s * 0.2);
    for (let j = 0; j < 4; j++)
      oval(n, light, s * (0.064 + j * 0.009), 0.792 + j * 0.076, 0.137 + j * 0.014, 0.024, 0.024, 0.017);
    box(n, gold, s * 0.081, 0.999, -0.163, 0.176, 0.016, 0.025, 0.005, s * 0.26);
    oval(n, gold, s * 0.096, 0.707, -0.154, 0.025);
  }
  box(n, light, 0, 0.983, -0.185, 0.063, 0.063, 0.017, 0, PI / 4);
}
function cap({ drum, oval, box }, n) {
  drum(n, red, 0, 0.131, 0, 0.265, 0.255, 0.245, 0.91);
  drum(n, ink, 0, 0.047, 0, 0.257, 0.062, 0.254, 0.92);
  oval(n, ink, 0, 0.017, 0.164, 0.217, 0.028, 0.163);
  for (const y of [0.014, 0.083, 0.247])
    drum(n, gold, 0, y, 0, 0.262 + y * 0.038, 0.021, 0.262 + y * 0.038, 0.92);
  drum(n, burgundy, 0, 0.26, 0, 0.238, 0.012, 0.248, 0.91);
  box(n, light, 0, 0.155, 0.244, 0.09, 0.09, 0.016, 0.006, PI / 4);
  oval(n, gold, 0, 0.27, 0, 0.039, 0.025, 0.039);
}
function passkey({ box, ring, drum }, n) {
  ring(n, light, 0, 0.21, 0, 0.163, 0.046);
  drum(n, gold, 0, -0.116, 0, 0.047, 0.51);
  drum(n, light, 0, 0.038, 0, 0.082, 0.057);
  for (const y of [-0.209, -0.335]) box(n, light, 0.094, y, 0, 0.186, 0.08, 0.08, 0.016);
}
const wardrobe = new WeakMap();
export function porterCoat(actor, kit, p) {
  let fit = wardrobe.get(actor);
  if (!fit) {
    if (!p.porter && !p.cabinKey) return;
    const bone = (name) => actor.getObjectByName(name),
      old = bone('outfit'),
      a = sculpt(kit);
    const jacket = group(old.parent, 'Tailcoat'),
      hat = group(bone('head'), 'Bellhop cap', 0, 0.318, -0.03);
    hat.rotation.z = -0.125;
    const key = group(old.parent, 'Belt key', -0.237, 0.69, -0.216);
    key.scale.setScalar(0.52);
    key.rotation.z = -0.34;
    cap(a, hat);
    coat(a, jacket);
    passkey(a, key);
    const parts = [jacket, hat];
    for (const side of sides) {
      const sleeve = group(bone('shoulder' + side), 'Sleeve');
      a.oval(sleeve, red, 0, 0.056, 0, 0.119, 0.149, 0.117);
      a.drum(sleeve, red, 0, 0.164, 0, 0.082, 0.131, 0.112);
      a.drum(sleeve, gold, 0, 0.191, 0, 0.096, 0.023, 0.1);
      const cuff = group(bone('elbow' + side), 'Cuff');
      a.drum(cuff, red, 0, 0.084, 0, 0.083, 0.214, 0.09);
      for (const y of [0.133, 0.178]) a.drum(cuff, gold, 0, y, 0, 0.088, 0.017);
      parts.push(sleeve, cuff);
    }
    a.finish(0.006);
    fit = { old, jacket, parts, key };
    wardrobe.set(actor, fit);
  }
  fit.old.visible = !p.porter;
  fit.key.visible = !!p.cabinKey;
  fit.jacket.position.copy(fit.old.position);
  fit.jacket.scale.copy(fit.old.scale);
  for (const piece of fit.parts) piece.visible = !!p.porter;
}

const oak = 0x723833,
  rosewood = 0x421f2c,
  teal = 0x114750,
  navy = 0x213044,
  steel = 0x536d82;
const canvas = (w, h, draw) => (typeof document === 'undefined' ? new T.Texture() : paint(w, h, draw));
function panel(parent, material, x, y, z, w, h, ry = 0, rx = 0) {
  const node = place(parent, new T.Mesh(new T.PlaneGeometry(w, h), material), x, y, z);
  node.rotation.set(rx, ry, 0, 'YXZ');
  return node;
}
function plaque(n, text, x, y, z, w, h, ry = 0) {
  const map = canvas(512, 128, (c) => {
    c.fillStyle = '#14212b';
    c.fillRect(0, 0, 512, 128);
    c.lineWidth = 5;
    c.strokeStyle = '#d19a58';
    c.strokeRect(5, 5, 502, 118);
    c.fillStyle = '#ffe2a1';
    c.font = 'bold 72px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(text, 256, 89, 455);
  });
  panel(n, new T.MeshBasicMaterial({ map }), x, y, z, w, h, ry);
}
function floorMap() {
  const rand = rng(337);
  const map = canvas(1024, 1024, (c) => {
    c.fillStyle = '#1b1721';
    c.fillRect(0, 0, 1024, 1024);
    // Bookmatched veneer with a fine, interrupted strand of grain.
    for (let i = 0; i < 32; i++)
      for (let j = -1; j < 4; j++) {
        const x = i * 32,
          y = j * 256 + (i % 3) * 76;
        c.fillStyle = `hsl(${12 + rand() * 12} 39% ${25 + rand() * 10}%)`;
        c.fillRect(x + 1, y + 1, 31, 255);
        for (let k = 0; k < 65; k++) {
          c.fillStyle = rand() < 0.5 ? '#ffcd9317' : '#26071d28';
          c.fillRect(x + rand() * 31, y + rand() * 223, rand() * 2, rand() * 54);
        }
      }
    for (const s of sides) {
      c.save();
      c.translate(512, 0);
      c.scale(s, 1);
      for (const [x, w, color] of [
        [121, 53, '#392230'],
        [123, 3, '#da9a5c'],
        [167, 3, '#da9a5c'],
        [426, 52, '#3f2324'],
      ]) {
        c.fillStyle = color;
        c.fillRect(x, 0, w, 1024);
      }
      for (let y = 0; y < 1024; y += 64) {
        c.save();
        c.translate(146, y + 32);
        c.scale(0.66, 1);
        c.rotate(PI / 4);
        c.fillStyle = '#ae7043';
        c.fillRect(-18, -18, 36, 36);
        c.fillStyle = '#562638';
        c.fillRect(-11, -11, 22, 22);
        c.restore();
      }
      c.restore();
    }
    const shade = c.createLinearGradient(380, 0, 644, 0);
    ['#381527', '#91243b', '#732039', '#91243b', '#381527'].forEach((col, i) =>
      shade.addColorStop(i / 4, col)
    );
    c.fillStyle = shade;
    c.fillRect(381, 0, 262, 1024);
    for (const s of sides)
      for (const [x, w] of [
        [124, 4],
        [119, 1],
        [94, 2],
      ]) {
        c.fillStyle = '#dda75e';
        c.fillRect(512 + s * x - w / 2, 0, w, 1024);
      }
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(512, 64 + i * 128);
      for (const s of sides) {
        c.fillStyle = '#d5a261';
        c.save();
        c.translate(s * 108, 0);
        c.scale(0.46, 1);
        c.rotate(PI / 4);
        c.fillRect(-11, -11, 22, 22);
        c.restore();
        for (let j = -3; j <= 3; j++) {
          c.save();
          c.rotate(j * 0.31);
          c.fillStyle = '#be644355';
          c.fillRect(-2, 16 * s, 4, s * (35 - abs(j) * 4));
          c.restore();
        }
      }
      c.rotate(PI / 4);
      c.lineWidth = 2;
      c.strokeStyle = '#d28151';
      c.strokeRect(-9, -9, 18, 18);
      c.restore();
    }
    for (let i = 0; i < 22000; i++) {
      c.fillStyle = rand() < 0.5 ? '#faaf9722' : '#33101d33';
      c.fillRect(381 + rand() * 262, rand() * 1024, 2, 1);
    }
    for (const x of [0, 1024])
      for (let y = 128; y < 1024; y += 256) {
        const glow = c.createRadialGradient(x, y, 0, x, y, 200);
        glow.addColorStop(0, '#ffb84da1');
        glow.addColorStop(1, '#ff944100');
        c.fillStyle = glow;
        c.fillRect(x - 200, y - 200, 400, 400);
      }
  });
  map.repeat.y = 6;
  return map;
}

// Render only the underside. A low camera sees the brass ribs and frosted glass,
// while the chase camera can sail straight through them. Leave a hole at the exit.
function ceiling(root) {
  const n = group(root, 'Coffered ceiling');
  const map = canvas(1024, 320, (c) => {
    c.fillStyle = '#271926';
    c.fillRect(0, 0, 1024, 320);
    for (let i = 0; i < 5; i++) {
      const x = 12 + i * 201;
      c.fillStyle = i === 2 ? '#19303c' : '#45232b';
      c.fillRect(x, 12, 193, 296);
      c.strokeStyle = '#ad6d43';
      c.lineWidth = 3;
      c.strokeRect(x + 8, 20, 177, 280);
      c.strokeStyle = '#744332';
      c.strokeRect(x + 13, 25, 167, 270);
    }
    for (const x of [140, 884]) {
      c.fillStyle = '#cc9557';
      c.fillRect(x - 12, 0, 24, 320);
      c.fillStyle = '#ffe0a2';
      c.fillRect(x - 8, 0, 16, 320);
    }
    for (const [r, color] of [
      [74, '#100d17'],
      [66, '#ce8446'],
      [58, '#482531'],
      [52, '#ffe7ac'],
      [14, '#97552c'],
    ]) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(512, 160, r, 0, 2 * PI);
      c.fill();
    }
  });
  const material = new T.MeshBasicMaterial({ map });
  function section(x, z, w, d) {
    const node = panel(n, material, x, 3.454, z, w, d, 0, PI / 2);
    const uv = node.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, 0.5 + (x + (uv.getX(i) - 0.5) * w) / 9.2, (z + (uv.getY(i) - 0.5) * d) / 3);
  }
  section(0, -21, 9.2, 48);
  section(0, -47.5, 9.2, 1);
  for (const s of sides) section(s * 2.8, stops.hatch.z, 3.6, 2);
}

function trimFloor(root, a) {
  // Soft contact, baked for stationary fittings instead of casting dozens of lights.
  const map = canvas(128, 128, (c) => {
    c.shadowBlur = 15;
    c.shadowColor = '#000';
    c.fillRect(17, 17, 94, 94);
  });
  const shade = new T.MeshBasicMaterial({
    color: 0x140e25,
    map,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const contact = fittings.map(({ x, z, w, d }) =>
    new T.PlaneGeometry(w * 1.43, d * 1.49).rotateX(-PI / 2).translate(x, 0.011, z)
  );
  root.add(new T.Mesh(mergeGeometries(contact), shade));
  const n = group(root, 'Thresholds');
  for (const z of [-9, -23, -38]) {
    a.box(n, ink, 0, 0, z, 2.38, 0.025, 0.366);
    for (const s of sides) a.box(n, gold, 0, 0.013, z + s * 0.118, 2.38, 0.009, 0.038);
  }
  for (const [z, d, c] of [
    [-3, 11.9, 0x29313a],
    [-43, 9.9, navy],
  ]) {
    a.box(n, c, 0, 0, z, 2.13, 0.009, d);
    for (const s of sides) {
      a.box(n, bronze, s * 0.943, 0.005, z, 0.032, 0.006, d);
      a.box(n, steel, s * 0.902, 0.005, z, 0.012, 0.006, d);
    }
    for (let i = 1; i < d; i++) {
      a.box(n, ink, 0, 0.005, z + d / 2 - i, 1.78, 0.005, 0.014);
      for (const s of sides)
        a.box(n, bronze, s * 0.814, 0.006, z + d / 2 - i + 0.083, 0.047, 0.005, 0.047, 0, 0, 0, PI / 4);
    }
  }
}

// A continuous panorama on both flanks, with a second, faster strip of pine trees.
function panorama(front) {
  const random = rng(981);
  const map = canvas(2048, 256, (c) => {
    if (!front) {
      const sky = c.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#162452');
      sky.addColorStop(0.5, '#58a1cc');
      sky.addColorStop(0.72, '#e1a3ab');
      sky.addColorStop(1, '#447796');
      c.fillStyle = sky;
      c.fillRect(0, 0, 2048, 256);
      c.fillStyle = '#fff9cd';
      for (let i = 0; i < 280; i++) c.fillRect(random() * 2048, random() * 100, 1 + random() * 3, 1.3);
      for (let j = 0; j < 2; j++)
        for (let i = 0; i <= 2048; i += 128) {
          const y = 55 + random() * 68 + j * 42;
          c.fillStyle = j ? '#224874' : '#4075a0';
          c.beginPath();
          c.moveTo(i - 224, 252);
          c.lineTo(i, y);
          c.lineTo(i + 235, 252);
          c.fill();
          if (!j) {
            c.fillStyle = '#a5d6e0';
            c.beginPath();
            c.moveTo(i, y);
            c.lineTo(i - 43, y + 39);
            c.lineTo(i - 13, y + 27);
            c.lineTo(i + 14, y + 35);
            c.fill();
          }
        }
      for (let i = 0; i < 2048; i += 18) {
        const y = 194 - random() * 40;
        c.fillStyle = '#102745';
        c.fillRect(i, y, 21, 110);
        c.fillStyle = '#ffcb73';
        for (let j = 0; j < 6; j++)
          if (random() > 0.4) c.fillRect(i + 4 + (j % 2) * 8, y + 7 + 9 * (j >> 1), 4, 3);
      }
    } else {
      c.fillStyle = '#0b1c34';
      for (let i = 0; i < 2048; i += 17) {
        const y = 215 - random() ** 3 * 95;
        c.beginPath();
        c.moveTo(i - 25, 256);
        c.lineTo(i, y);
        c.lineTo(i + 24, 256);
        c.fill();
      }
      for (let i = 60; i < 2048; i += 512) {
        c.fillRect(i, 0, 13, 256);
        c.fillRect(i - 40, 49, 94, 5);
      }
    }
  });
  map.repeat.x = 51 / 17;
  return new T.MeshBasicMaterial({ map, alphaTest: front ? 0.45 : 0, side: T.DoubleSide });
}
function windows(a, n, wall, layers, lamp) {
  const { box, oval } = a,
    { x, d, h } = wall,
    s = Math.sign(x);
  for (const [i, mat] of layers.entries()) {
    const pane = panel(n, mat, -s * (0.13 + i * 0.005), 1.98, 0, d, 1.87, -PI / 2);
    pane.name = 'Night express';
  }
  for (const [y, w, col] of [
    [0.14, 0.26, rosewood],
    [0.3, 0.04, gold],
    [1.02, 0.12, bronze],
    [1.09, 0.025, light],
    [2.78, 0.036, gold],
    [2.93, 0.16, rosewood],
    [3.07, 0.049, gold],
    [3.36, 0.18, ink],
  ])
    box(n, col, -s * 0.16, y, 0, 0.14, w, d);
  const step = d / 18;
  for (let j = 0; j < 18; j++) {
    const z = (j - 8.5) * step;
    box(n, oak, -s * 0.132, 0.62, z, 0.037, 0.58, step - 0.16);
    box(n, bronze, -s * 0.158, 0.62, z, 0.02, 0.47, step - 0.29);
    box(n, rosewood, -s * 0.174, 0.62, z, 0.018, 0.438, step - 0.36);
    box(n, gold, -s * 0.195, 0.61, z, 0.04, 0.235, 0.235, 0, 0, PI / 4);
    for (const sign of sides) {
      const k = z + (sign * step) / 2;
      box(n, rosewood, -s * 0.17, h / 2, k, 0.15, h, 0.275);
      box(n, gold, -s * 0.203, 1.95, k - sign * 0.156, 0.052, 1.82, 0.047);
      if (j >= 4 && j < 15)
        for (let i = 0; i < 3; i++) {
          const pos = k - sign * (0.2 + i * 0.071);
          box(
            n,
            i % 2 ? 0x641631 : 0x9b2b3b,
            -s * (0.25 + i * 0.013),
            2.02,
            pos,
            0.11,
            1.93,
            0.096,
            0.036,
            0,
            -sign * (i + 1) * 0.063
          );
          box(n, gold, -s * 0.272, 1.54, pos + sign * 0.063, 0.128, 0.077, 0.095);
        }
    }
    if (j % 2 === 0) {
      const k = z + step / 2;
      box(n, bronze, -s * 0.32, 1.98, k, 0.34, 0.071, 0.11);
      oval(n, gold, -s * 0.49, 2, k, 0.123, 0.14, 0.123);
      place(n, new T.Mesh(new T.CylinderGeometry(0.131, 0.204, 0.378, 12), lamp), -s * 0.49, 2.29, k);
      for (const y of [2.104, 2.49]) a.drum(n, gold, -s * 0.49, y, k, y < 2.2 ? 0.21 : 0.14, 0.041);
    }
  }
}
function partition(a, n, { x, z, w, d, h }) {
  const { box, oval } = a,
    side = d > w,
    span = side ? d : w,
    thick = side ? w : d;
  const wall = group(n, 'Inlay');
  if (side) wall.rotation.y = PI / 2;
  const vault = z <= sealDoor.z;
  for (const s of sides) {
    const f = (s * thick) / 2;
    for (const [y, b, col] of [
      [0.14, 0.28, ink],
      [0.3, 0.042, gold],
      [1.02, 0.13, bronze],
      [3.19, 0.06, gold],
      [3.37, 0.16, ink],
    ])
      box(wall, col, 0, y, f, span, b, 0.093);
    const count = Math.round(span / 1.1),
      u = span / count;
    for (let j = 0; j < count; j++) {
      const k = (j - (count - 1) / 2) * u;
      for (const [y, b] of [
        [0.65, 0.58],
        [2.12, 1.92],
      ]) {
        box(wall, bronze, k, y, f + s * 0.014, u - 0.145, b, 0.027);
        box(wall, vault ? navy : oak, k, y, f + s * 0.023, u - 0.195, b - 0.047, 0.031);
      }
      box(wall, rosewood, k, 2.139, f + s * 0.041, u - 0.34, 1.63, 0.011);
      box(wall, vault ? steel : teal, k, 2.139, f + s * 0.052, u - 0.38, 1.58, 0.015);
      for (const q of sides)
        for (let i = -2; i <= 2; i++)
          box(
            wall,
            i ? bronze : gold,
            k + 0.043 * i,
            2.14 + q * 0.244,
            f + s * 0.067,
            0.023,
            0.55 - 0.058 * abs(i),
            0.021,
            0,
            -i * q * 0.22
          );
      box(wall, gold, k, 2.14, f + s * 0.085, 0.172, 0.172, 0.045, 0, PI / 4);
      oval(wall, ink, k, 2.14, f + s * 0.112, 0.063, 0.063, 0.018);
    }
  }
  const title = { '-9': 'DINING', '-23': 'SLEEPERS', '-38': 'STRONGROOM' }[z];
  if (title && x > 0) plaque(n, title, -0.39, 2.18, d / 2 + 0.16, 2.04, 0.49);
  if (side) {
    const sign = Math.sign(x),
      letter = z > -30.5 ? (x > 0 ? 'B' : 'A') : x > 0 ? 'D' : 'C';
    plaque(n, 'CABIN  ' + letter, -sign * (w / 2 + 0.154), 2.14, 0, 1.53, 0.39, (-sign * PI) / 2);
  }
}
function vaultDoor(a, parent) {
  const { box, drum, ring } = a,
    { x, z, w, h, d } = sealDoor,
    n = group(parent, 'Vault door', x, 0, z);
  box(n, ink, 0, h / 2, 0, w, h, d, 0.06);
  box(n, bronze, 0, h / 2, 0.143, w - 0.14, h - 0.13, 0.067);
  box(n, navy, 0, h / 2, 0.165, w - 0.23, h - 0.23, 0.095);
  for (const s of sides) {
    box(n, gold, s * 0.81, 1.66, 0.22, 0.027, 2.71, 0.045);
    for (let i = 0; i < 7; i++)
      drum(n, gold, s * 0.915, 0.33 + i * 0.445, 0.227, 0.044, 0.058, 0.044, 1, 0, PI / 2);
  }
  drum(n, steel, 0, 1.62, 0.231, 0.735, 0.071, 0.735, 1, 0, PI / 2);
  for (const r of [0.69, 0.47]) ring(n, gold, 0, 1.62, 0.277, r, 0.027);
  for (let i = 0; i < 12; i++) {
    const f = (PI * i) / 6;
    box(n, bronze, sin(f) * 0.59, 1.62 + cos(f) * 0.59, 0.289, 0.083, 0.167, 0.031, 0, -f);
  }
  drum(n, light, 0, 1.62, 0.298, 0.365, 0.061, 0.365, 1, 0, PI / 2);
  drum(n, ink, 0, 1.71, 0.337, 0.126, 0.041, 0.126, 1, 0, PI / 2);
  box(n, ink, 0, 1.548, 0.342, 0.137, 0.261, 0.033);
  plaque(n, 'B   •   07', 0, 2.72, 0.24, 1.29, 0.336);
  return n;
}
// Clip against the orbit boom in plan view. Pad for shoulders and the near plane,
// not an arbitrary camera direction: a spy inside a cabin can look either way.
function cuts(p, eye, x, z, w, d, pad = 0.32) {
  let near = 0,
    far = 1;
  for (const axis of ['x', 'z']) {
    const c = axis === 'x' ? x : z,
      r = (axis === 'x' ? w : d) / 2 + pad;
    const delta = eye[axis] - p[axis],
      offset = c - p[axis];
    if (abs(delta) < 1e-6) {
      if (abs(offset) > r) return false;
      continue;
    }
    near = Math.max(near, offset / delta - r / abs(delta));
    far = Math.min(far, offset / delta + r / abs(delta));
  }
  return near <= far;
}
export function buildCars(root, kit) {
  const a = sculpt(kit),
    { box } = a;
  root.background = new T.Color(0x191426);
  root.fog = new T.FogExp2(0x281831, 0.046);
  root.add(new T.HemisphereLight(0xffebdc, 0xac7599, 1.72));
  place(root, new T.DirectionalLight(0xffdb9c, 2.04), -4, 9, 3);
  place(root, new T.DirectionalLight(0x7bbaff, 1.6), 4, 4, -5);
  const warm = place(root, new T.PointLight(0xffb24f, 6, 6, 1.7), 0, 3, -4);
  const layers = [panorama(false), panorama(true)];
  const lamp = new T.MeshBasicMaterial({ color: new T.Color(3.2, 1.57, 0.47) });
  const floor = panel(root, kit.toon(0xffffff, { map: floorMap() }), 0, 0, -22.5, 9.2, 51, 0, -PI / 2);
  floor.receiveShadow = true;
  ceiling(root);
  trimFloor(root, a);
  const walls = carriageWalls.map((wall) => {
    const { x, z, w, d, h } = wall,
      n = group(root, 'Partition', x, 0, z);
    box(n, z <= sealDoor.z ? steel : rosewood, 0, h / 2, 0, w, h, d);
    if (d > 20) windows(a, n, wall, layers, lamp);
    else partition(a, n, wall);
    return { n, wall };
  });
  const door = vaultDoor(a, root),
    ladder = roofLadder(a, root, lamp);
  const props = {
    luggage,
    table: diningTable,
    uniform: wardrobeRail,
    seat,
    bed: sleeper,
    safe: deposit,
    desk,
  };
  const guests = [],
    party = sculpt(kit);
  let key;
  const furniture = fittings.map((item) => {
    const { x, z, type } = item,
      n = group(root, type, x, 0, z);
    const obj = props[type](a, n, item, lamp);
    if (type === 'desk') key = obj;
    if (type === 'seat') for (const s of sides) guests.push(diner(party, n, s, guests.length));
    return { n, item };
  });
  a.finish();
  party.finish(0.005);
  const keyHeight = key.position.y;
  return {
    update(s, t, dt, p, eye) {
      warm.position.set(p.x, 3.27, p.z + 0.82);
      key.visible = !s.rail.key;
      for (const react of guests) react(t, p);
      key.rotation.y = 0.44 * sin(t * 2.7) - 0.32;
      key.position.y = keyHeight + 0.043 * sin(t * 3);
      ladder.visible = !cuts(p, eye, stops.hatch.x, stops.hatch.z - 0.81, 1.91, 0.35);
      for (const {
        n,
        item: { x, z, w, d },
      } of furniture)
        n.visible = abs(z - p.z) < 18 && !cuts(p, eye, x, z, w, d, 0.19);
      for (const [i, m] of layers.entries()) m.map.offset.x = (t * (i ? 0.79 : 0.074)) % 1;
      for (const {
        n,
        wall: { x, z, w, d },
      } of walls)
        n.visible = !cuts(p, eye, x, z, w, d, 0.354);
      door.position.x = sealDoor.x + (s.rail.open ? sealDoor.w : 0);
      door.position.z = sealDoor.z + (s.rail.open ? -0.42 : 0);
      door.visible = !cuts(p, eye, door.position.x, door.position.z, sealDoor.w, sealDoor.d);
    },
  };
}

function lamplight(n, a, lamp, x, y, z) {
  a.drum(n, bronze, x, y + 0.04, z, 0.134, 0.069, 0.178);
  a.drum(n, gold, x, y + 0.277, z, 0.027, 0.49);
  a.oval(n, gold, x, y + 0.36, z, 0.072, 0.113, 0.072);
  place(n, new T.Mesh(new T.CylinderGeometry(0.132, 0.245, 0.31, 12), lamp), x, y + 0.614, z);
  a.drum(n, bronze, x, y + 0.465, z, 0.25, 0.034);
  a.drum(n, gold, x, y + 0.773, z, 0.139, 0.029);
  a.oval(n, light, x, y + 0.807, z, 0.04);
}
function wardrobeRail(a, n, { w, d, h }) {
  const { box, drum, oval } = a;
  box(n, oak, 0, 0.137, 0, w, 0.274, d, 0.063);
  box(n, bronze, 0, 0.235, 0, w + 0.028, 0.034, d + 0.027, 0.012);
  box(n, teal, -w / 2 + 0.065, 1.14, 0, 0.13, 1.76, d);
  for (const s of sides) {
    const z = s * 1.418;
    drum(n, bronze, 0, h / 2, z, 0.06, h);
    oval(n, gold, 0, h, z, 0.112);
    box(n, rosewood, -0.52, 1.162, z, 0.217, 1.79, 0.154);
    const mannequin = group(n, 'Spare livery', 0.21, 0.013, s * 0.57);
    mannequin.rotation.y = 1.19;
    mannequin.scale.setScalar(1.335);
    coat(a, mannequin);
    for (const sign of sides) {
      drum(mannequin, red, sign * 0.285, 0.87, 0, 0.098, 0.419, 0.072, 1, sign * 0.178);
      drum(mannequin, light, sign * 0.317, 0.695, 0, 0.079, 0.047, 0.079, 1, sign * 0.178);
    }
    drum(mannequin, bronze, 0, 1.36, 0, 0.021, 0.41);
    drum(mannequin, bronze, 0, 0.45, 0, 0.028, 0.412);
    const hat = group(mannequin, 'Pillbox', 0, 1.24, 0);
    hat.scale.setScalar(0.78);
    cap(a, hat);
  }
  box(n, gold, 0, h - 0.05, 0, 0.089, 0.092, d, 0.037);
  plaque(n, 'PORTER', 0.129, 2.095, 0, 1.5, 0.36, PI / 2);
}
function luggage({ box }, n, { w, d, h }) {
  for (let i = 0; i < 3; i++) {
    const y = (h * (i + 0.5)) / 3,
      b = h / 3,
      u = w * (1 - 0.09 * i),
      v = d * (1 - 0.12 * i);
    box(n, [teal, 0x96442c, burgundy][i], 0, y, 0, u, b - 0.008, v, 0.068);
    box(n, rosewood, 0, y + 0.18 * b, 0, u + 0.009, 0.032, v + 0.01, 0.011);
    for (const s of sides) {
      box(n, bronze, s * 0.33 * u, y, 0, 0.095, b + 0.008, v + 0.019, 0.018);
      box(n, gold, s * 0.33 * u, y + 0.075, v / 2 + 0.027, 0.11, 0.14, 0.036, 0.01);
      box(n, ink, 0, y, s * (v / 2 + 0.036), 0.31, 0.074, 0.073, 0.029);
      box(n, ink, s * (u / 2 + 0.033), y, 0, 0.069, 0.074, 0.32, 0.022);
      box(n, gold, s * (u / 2 - 0.063), y + b / 2 - 0.06, v / 2 - 0.057, 0.143, 0.12, 0.143, 0.017);
    }
    box(n, pearl, -u * 0.186, y, v / 2 + 0.02, 0.144, 0.187, 0.029, 0.01, 0.29);
    box(n, red, -u * 0.186, y + 0.032, v / 2 + 0.039, 0.145, 0.043, 0.018, 0, 0.29);
  }
}
function diningTable(a, n, { w, d, h }, lamp) {
  const { box, drum, oval, ring } = a;
  for (const s of sides) {
    drum(n, ink, 0.68 * s, 0.417, 0, 0.104, 0.77, 0.151);
    drum(n, bronze, 0.68 * s, 0.084, 0, 0.206, 0.11, 0.312);
  }
  box(n, oak, 0, h - 0.106, 0, w, 0.156, d, 0.044);
  box(n, 0xcdb197, 0, h - 0.029, 0, w + 0.03, 0.062, d + 0.036, 0.025);
  box(n, teal, 0, h + 0.002, 0, 0.41, 0.009, d + 0.047);
  for (const x of [-0.167, 0.167]) box(n, gold, x, h + 0.008, 0, 0.023, 0.004, d + 0.05);
  for (const s of sides) {
    box(n, 0xeccfad, (s * w) / 2, h - 0.194, 0, 0.045, 0.354, d + 0.031, 0.021);
    box(n, gold, s * (w / 2 + 0.021), h - 0.318, 0, 0.011, 0.036, d);
    for (const f of sides) {
      const x = 0.535 * s,
        z = 0.492 * f;
      drum(n, gold, x, h + 0.013, z, 0.254, 0.026);
      drum(n, pearl, x, h + 0.029, z, 0.24, 0.017, 0.217);
      drum(n, 0xe5bb7a, x, h + 0.067, z, 0.107, 0.079, 0.139);
      oval(n, 0x9e2739, x, h + 0.11, z, 0.067, 0.041, 0.067);
      box(n, steel, x + 0.311, h + 0.024, z, 0.044, 0.023, 0.34, 0.009);
      drum(n, pearl, x - 0.186, h + 0.082, z * 0.39, 0.091, 0.156, 0.072);
      drum(n, rosewood, x - 0.186, h + 0.163, z * 0.39, 0.076, 0.008);
      ring(n, pearl, x - 0.266, h + 0.09, z * 0.39, 0.056, 0.013);
    }
  }
  lamplight(n, a, lamp, 0, h, 0);
}
function seat(a, n, { w, d, h, z }) {
  const { box, oval } = a;
  const table = fittings.find((o) => o.type === 'table' && abs(o.z - z) < 2);
  if (z > table.z) n.rotation.y = PI;
  box(n, rosewood, 0, 0.197, 0, w, 0.375, d, 0.078);
  box(n, bronze, 0, 0.092, 0, w + 0.02, 0.068, d + 0.011, 0.018);
  box(n, burgundy, 0, h / 2, -0.435, w, h, 0.283, 0.109);
  box(n, 0x97263e, 0, 0.435, 0.075, w - 0.114, 0.297, d - 0.14, 0.13);
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.229;
    box(n, j % 2 ? 0xa72542 : 0x951e3a, x, 0.982, -0.326, 0.286, 0.861, 0.275, 0.127, 0, -0.116);
    for (const y of [0.869, 1.159]) oval(n, burgundy, x, y, -0.178 - (y - 0.87) * 0.125, 0.03, 0.03, 0.022);
  }
  for (const s of sides) {
    box(n, oak, s * (w / 2 - 0.101), 0.52, 0, 0.217, 0.59, d, 0.072);
    box(n, bronze, s * (w / 2 - 0.101), 0.814, 0, 0.23, 0.051, d, 0.021);
    box(n, burgundy, s * (w / 2 - 0.101), 0.895, 0, 0.23, 0.149, d, 0.073);
  }
}
function sleeper(a, n, { w, d, h, x }) {
  const { box, oval } = a,
    s = Math.sign(x);
  box(n, rosewood, 0, 0.24, 0, w, 0.466, d, 0.082);
  box(n, bronze, 0, 0.371, 0, w + 0.015, 0.053, d + 0.019);
  box(n, oak, s * (w / 2 - 0.08), h / 2, 0, 0.184, h, d, 0.08);
  box(n, pearl, 0, 0.58, 0, w, 0.261, d, 0.106);
  box(n, teal, -s * 0.386, 0.66, 0, w - 0.685, 0.253, d + 0.049, 0.114);
  for (const q of sides) {
    oval(n, pearl, s * 0.759, 0.774, q * 0.37, 0.324, 0.158, 0.414, -s * 0.1);
    box(n, gold, -s * (0.809 + q * 0.067), 0.665, 0, 0.047, 0.259, d + 0.057, 0.021);
  }
  box(n, 0xeedcbe, s * 0.335, 0.774, 0, 0.276, 0.112, d + 0.072, 0.053);
}
function deposit({ box, drum, ring }, n, { x, w, d, h }) {
  const s = -Math.sign(x);
  box(n, ink, 0, h / 2, 0, w, h, d, 0.064);
  for (const y of [0.086, h - 0.086]) box(n, steel, 0, y, 0, w + 0.04, 0.152, d + 0.04, 0.027);
  for (const face of [0, 1]) {
    const g = group(n, 'Deposit boxes');
    if (face) g.rotation.y = (s * PI) / 2;
    const width = face ? d : w,
      z = (face ? w : d) / 2;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++) {
        const xx = (i - 1) * width * 0.317,
          y = 0.404 + j * 0.446;
        box(g, steel, xx, y, z, width * 0.302, 0.418, 0.061, 0.021);
        box(g, navy, xx, y, z + 0.03, width * 0.263, 0.341, 0.036, 0.016);
        box(g, gold, xx, y + 0.071, z + 0.06, 0.243, 0.047, 0.034);
        drum(g, bronze, xx, y - 0.057, z + 0.062, 0.072, 0.042, 0.072, 1, 0, PI / 2);
        ring(g, gold, xx, y - 0.108, z + 0.091, 0.068, 0.011);
      }
  }
}
function desk(a, n, { w, d, h }, lamp) {
  const { box, drum } = a;
  box(n, oak, 0, 0.52, 0, w - 0.1, 1, d - 0.1, 0.042);
  box(n, bronze, 0, h - 0.132, 0, w, 0.055, d);
  box(n, rosewood, 0, h - 0.054, 0, w, 0.108, d, 0.034);
  for (let j = 0; j < 3; j++) {
    box(n, teal, 0, 0.198 + j * 0.285, 0.854, w - 0.187, 0.238, 0.058, 0.02);
    box(n, gold, 0, 0.213 + j * 0.285, 0.896, 0.28, 0.052, 0.068, 0.018);
  }
  lamplight(n, a, lamp, -0.315, h, -0.56);
  for (let j = 0; j < 3; j++)
    box(n, 0xb99875, 0.236, h + 0.01 + j * 0.018, -0.33, 0.487, 0.018, 0.568, 0, 0, 0, 0.13 * j);
  drum(n, bronze, 0, h + 0.033, 0.365, 0.458, 0.062);
  drum(n, burgundy, 0, h + 0.066, 0.365, 0.42, 0.014);
  const key = group(n, 'Cabin key', -0.065, h + 0.477, 0.386);
  key.rotation.z = -0.785;
  key.scale.setScalar(1.12);
  passkey(a, key);
  return key;
}
function roofLadder(a, root, lamp) {
  const n = group(root, 'Roof ladder', stops.hatch.x, 0, stops.hatch.z),
    { box, drum } = a;
  for (const s of sides) {
    drum(n, gold, s * 0.561, 1.849, -0.74, 0.061, 3.69, 0.061, 1, 0, -0.125);
    box(n, steel, s * 0.962, 3.461, 0, 0.168, 0.184, 2.16);
    box(n, steel, 0, 3.461, s * 0.99, 1.859, 0.184, 0.174);
    box(n, gold, s * 0.962, 3.554, 0, 0.171, 0.035, 2.165);
    box(n, gold, 0, 3.554, s * 0.99, 1.861, 0.035, 0.177);
    place(n, new T.Mesh(new T.BoxGeometry(0.091, 0.071, 1.84), lamp), s * 0.834, 3.426, 0);
  }
  for (let i = 0; i < 10; i++) {
    const y = 0.224 + 0.343 * i;
    drum(n, bronze, 0, y, -0.74 - (y - 1.85) * 0.125, 0.051, 1.16, 0.051, 1, PI / 2);
  }
  box(n, navy, 0, 4.234, -1.34, 1.91, 1.755, 0.125, 0.061, 0, -0.433);
  box(n, bronze, 0, 4.234, -1.26, 1.742, 1.594, 0.043, 0, 0, -0.433);
  box(n, ink, 0, 4.234, -1.219, 1.644, 1.481, 0.046, 0, 0, -0.433);
  plaque(n, 'ROOF', 0, 4.203, -1.077, 1.27, 0.41);
  return n;
}

// The late sitting. Couples face across the linen, so gaze is evaluated in
// table-local space. The window seats keep eating unless the spy causes a stir.
function diner(a, bench, side, number) {
  const { oval, drum, box, ring } = a;
  const breed = number % 4,
    lady = number % 3 === 0 || number % 5 === 1;
  const fur = [0xcb6540, 0xeab991, 0x848692, 0xa46249][breed];
  const dye = [0x243b59, 0x228982, 0xbc2948, 0x433969, 0x165861, 0x80325c, 0x724539, 0x293250][number % 8];
  const coat = number % 3 === 0 ? 0xf9dfab : dye,
    hat = number % 4 === 0 ? 0x282242 : dye;
  const body = group(bench, 'Guest', side * 0.533, 0.548, 0.027);
  body.scale.setScalar([1, 0.96, 1.05, 1.09][breed]);
  const head = group(body, 'Diner', 0, 0.824, 0.034),
    eyes = group(head, 'Glance');
  drum(body, coat, 0, 0.331, 0, lady ? 0.24 : 0.279, 0.631, 0.187, 0.736);
  oval(body, coat, 0, 0.617, 0, 0.272, 0.106, 0.173);
  drum(body, fur, 0, 0.722, 0.018, 0.137, 0.233);
  oval(body, pearl, 0, 0.521, 0.151, 0.113, 0.171, 0.035);
  for (const s of sides) {
    oval(body, ink, s * 0.127, 0.104, 0.21, 0.115, 0.106, 0.337);
    oval(body, coat, s * 0.273, 0.439, 0.017, 0.101, 0.249, 0.107, s * 0.161);
    oval(body, coat, s * 0.249, 0.276, 0.233, 0.084, 0.085, 0.244, 0, 0, -s * 0.241);
    oval(body, pearl, s * 0.191, 0.322, 0.482, 0.082, 0.062, 0.105);
    box(body, coat, s * 0.113, 0.525, 0.149, 0.108, 0.33, 0.06, 0.019, -s * 0.453);
    if (lady) {
      for (let j = 0; j < 4; j++)
        oval(body, pearl, s * (0.015 + 0.043 * j), 0.514 + 0.014 * j * j, 0.191 - 0.007 * j, 0.024);
    } else oval(body, burgundy, s * 0.063, 0.651, 0.175, 0.064, 0.043, 0.036, 0.34 * s);
  }
  oval(body, gold, 0, lady ? 0.468 : 0.651, 0.194, 0.036);
  oval(head, fur, 0, 0, 0, 0.257, 0.235, 0.222);
  oval(head, pearl, 0, -0.093, 0.079, 0.208, 0.136, 0.174);
  for (const s of sides) {
    const k = s * 0.181;
    if (breed === 0) {
      drum(head, fur, k, 0.218, -0.058, 0.01, 0.355, 0.129, 0.71, -s * 0.28);
      oval(head, 0xe98177, k, 0.203, 0.004, 0.046, 0.09, 0.019, -s * 0.28);
    } else if (breed === 1) {
      oval(head, fur, k, 0.273, -0.088, 0.071, 0.251, 0.061, -s * 0.37);
      oval(head, 0xf98882, k, 0.308, -0.058, 0.045, 0.18, 0.042, -s * 0.37);
    } else if (breed === 2) {
      oval(head, ink, s * 0.13, 0.022, 0.151, 0.134, 0.093, 0.069, s * 0.26);
      oval(head, fur, k, 0.169, -0.072, 0.107, 0.116, 0.058);
    } else oval(head, 0x57293a, s * 0.221, -0.018, -0.046, 0.102, 0.211, 0.119, s * 0.19);
    oval(eyes, ink, s * 0.102, 0.032, 0.198, 0.087, 0.06, 0.037, s * 0.21);
    oval(eyes, pearl, s * 0.102, 0.024, 0.209, 0.079, 0.048, 0.036, s * 0.2);
    oval(eyes, breed % 2 ? jade : bronze, s * 0.088, 0.026, 0.238, 0.041, 0.045, 0.014);
    oval(eyes, ink, s * 0.088, 0.026, 0.248, 0.021, 0.036, 0.01);
    oval(eyes, pearl, s * 0.088 - 0.009, 0.046, 0.26, 0.01);
    oval(head, ink, s * 0.11, 0.113, 0.193, 0.071, 0.014, 0.017, s * 0.25);
    oval(head, pearl, s * 0.057, -0.072, 0.225, 0.083, 0.051, 0.056);
    if (lady) {
      oval(head, gold, s * 0.237, -0.079, 0.077, 0.022);
      oval(head, jade, s * 0.241, -0.139, 0.077, 0.021, 0.048, 0.019);
      oval(head, 0xf79283, s * 0.157, -0.059, 0.198, 0.042, 0.016, 0.018);
    } else if (breed === 3) oval(head, 0x411d24, s * 0.087, -0.109, 0.261, 0.102, 0.031, 0.026, -s * 0.205);
  }
  oval(head, ink, 0, -0.045, 0.279, breed === 3 ? 0.089 : 0.055, 0.037, 0.039);
  oval(head, 0xb88995, -0.015, -0.034, 0.312, 0.019, 0.008, 0.008);
  oval(head, burgundy, 0, -0.137, 0.234, 0.046, 0.014, 0.014);
  if (!lady && breed === 2) ring(head, gold, 0.099, 0.034, 0.262, 0.091, 0.009);
  const millinery = group(head, 'Hat', 0, 0.163, -0.019);
  millinery.rotation.z = side * (lady ? 0.187 : 0.083);
  drum(millinery, hat, 0, 0, 0, lady ? 0.337 : 0.285, 0.029, lady ? 0.343 : 0.291, 0.96);
  drum(millinery, hat, 0, 0.071, 0, 0.169, 0.145, 0.218, 0.98);
  drum(millinery, lady ? gold : ink, 0, 0.044, 0, 0.214, 0.047, 0.224, 0.98);
  if (lady) {
    oval(millinery, hat, 0, 0.111, 0, 0.192, 0.082, 0.186);
    oval(millinery, red, 0.144, 0.062, 0.172, 0.074, 0.069, 0.056);
    oval(millinery, light, 0.166, 0.064, 0.217, 0.024);
    for (let i = 0; i < 2; i++)
      oval(
        millinery,
        i ? jade : gold,
        0.216,
        0.176 + i * 0.03,
        0.113,
        0.042,
        0.167,
        0.027,
        -0.78 + i * 0.441
      );
  }
  const sign = bench.rotation.y === 0 ? 1 : -1;
  const x = bench.position.x + side * 0.533 * sign,
    z = bench.position.z;
  return (t, p) => {
    const dx = p.x - x,
      dz = p.z - z;
    const near = 1 - T.MathUtils.smoothstep(dx * dx + dz * dz, 6, 25);
    const suspicious = near * Number(!!(p.crouch || p.caught || !p.porter));
    const turn = T.MathUtils.clamp(Math.atan2(dx * sign, dz * sign), -1.23, 1.23);
    head.rotation.y = turn * near * (abs(x) < 3 ? 0.84 : 0.35) + 0.14 * sin(1.7 * t + number);
    head.rotation.x = 0.114 + 0.09 * sin(t * 2 + number) - suspicious * 0.38;
    head.rotation.z = 0.066 * sin(t * 2.7 + number) + suspicious * 0.13 * side;
    eyes.scale.y =
      0.94 + suspicious * 0.33 - 0.86 * Math.max(0, 1 - abs(((t + 0.471 * number) % 3.91) - 3.72) * 9);
    body.rotation.x = 0.034 * sin(t * 2.3 + number) - suspicious * 0.138;
  };
}
