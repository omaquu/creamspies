import * as T from 'three';
import { createActor } from './actors.js';
import { tools } from './proceduralModels.js';
import { paint } from './proceduralTextures.js';
import { course, LENGTH, FLIGHT, SKID, TUMBLE } from './getaway.js';

const { sin, cos, PI } = Math,
  { smoothstep, clamp, lerp } = T.MathUtils;
const sides = [-1, 1],
  ink = 0x121327,
  gold = 0xe9a650,
  rose = 0xc92244,
  linen = 0xfff2d9;

// Lacquered parquet, wall-light reflections and blind-stamped brass edging.
function parquet(tint) {
  const map = paint(1024, 1024, (c) => {
    c.fillStyle = '#14172b';
    c.fillRect(0, 0, 1024, 1024);
    for (let x = -1; x < 17; x++)
      for (let y = -1; y < 5; y++) {
        c.fillStyle = `hsl(${tint} 30% ${22 + 4 * sin(x * 47 + y * 100)}%)`;
        c.fillRect(x * 64, y * 256 + 128 * (x & 1), 63, 254);
      }
    for (const sign of sides) {
      c.save();
      c.translate(512, 0);
      c.scale(sign, 1);
      c.fillStyle = '#090d20a8';
      c.fillRect(421, 0, 91, 1024);
      for (const x of [413, 424, 475]) {
        c.fillStyle = '#da9460';
        c.fillRect(x, 0, x === 424 ? 6 : 2, 1024);
      }
      for (let y = 0; y < 1024; y += 128) {
        c.save();
        c.translate(451, y + 64);
        c.rotate(PI / 4);
        c.fillRect(-10, -10, 20, 20);
        c.restore();
      }
      c.fillStyle = '#b7ecc975';
      for (let y = 0; y < 1024; y += 128) c.fillRect(145, y, 4, 65);
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(440, 512, 0, 440, 512, 385);
      g.addColorStop(0, '#ffb158b0');
      g.addColorStop(0.4, '#fa63482a');
      g.addColorStop(1, '#573f9800');
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 1024);
      c.restore();
    }
  });
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map });
}

export function buildGetaway(root, kit, camera) {
  const { put, group, mesh, cyl, box, lit, hoop, glow, sign, pipe } = tools(kit);
  const flame = lit(0xffbf6a, 1.65),
    green = lit(0x4cffc9, 1.76),
    red = lit(0xff183c, 2);
  const candy = kit.toon(0xe9ddd0, { rim: true });
  const brick = (p, m, ...args) => box(p, m, ...args, 0);
  const round = (p, m, x, y, z, w, h = w, d = w) => {
    const o = mesh(p, sphere, m, x, y, z, 0);
    o.scale.set(w, h, d);
    return o;
  };
  const sphere = new T.SphereGeometry(1, 12, 8);
  const shadeMat = new T.MeshBasicMaterial({
    map: kit.textures.halo,
    color: 0x030417,
    transparent: true,
    depthWrite: false,
  });
  const shade = (p, x, z, w, d) => {
    const m = mesh(p, new T.PlaneGeometry(w, d), shadeMat, x, 0.038, z, 0);
    m.rotation.x = -PI / 2;
    return m;
  };
  root.background = new T.Color(0x201534);
  root.fog = new T.Fog(0x322444, 14, 54);
  put(root, new T.HemisphereLight(0xffebeb, 0x927ac1, 1.38));
  const key = put(root, new T.DirectionalLight(0xffd692, 1.94), -4, 9, 5);
  const rim = put(root, new T.DirectionalLight(0x75dfff, 1.77), 4, 4, -6);
  const siren = put(root, new T.PointLight(0xff325c, 13, 9), -3, 3, 3);

  // One short pool of repeated bays, in the cart's frame of reference.
  // Batch trim per material so a long corridor costs the same as a short one.
  const wall = group(root),
    cube = new T.BoxGeometry();
  function bay(index) {
    const p = new T.Group(),
      parts = new Map(),
      stamp = new T.Object3D();
    function panel(color, x, y, z, w, h, d, angle = 0) {
      if (!parts.has(color)) parts.set(color, []);
      stamp.position.set(x, y, z);
      stamp.rotation.set(0, 0, angle);
      stamp.scale.set(w, h, d);
      stamp.updateMatrix();
      parts.get(color).push(stamp.matrix.clone());
    }
    mesh(p, new T.PlaneGeometry(10.8, 12), parquet([236, 202, 223][index]), 0, 0, 0, 0).rotation.x = -PI / 2;
    const enamel = [0x691933, 0x173b58, 0x224155][index];
    panel(ink, 0, 8.2, 0, 11, 0.25, 12);
    panel(enamel, 0, 7.85, 0, 10.8, 0.7, 0.55);
    panel(gold, 0, 7.51, 0, 10.8, 0.05, 0.56);
    panel(flame, 0, 7.86, 3, 4, 0.2, 0.33);
    for (const s of sides) {
      panel(enamel, s * 5.47, 4, 0, 0.2, 8, 12);
      panel(ink, s * 5.25, 0.8, 0, 0.24, 1.6, 12);
      for (const h of [0.2, 1.38, 1.64, 6.45, 7.5]) panel(gold, s * 5.08, h, 0, 0.16, 0.065, 12);
      for (const z of [-3, 3]) {
        const x = 5.1 * s;
        panel(ink, x, 4, z, 0.28, 8, 0.63);
        panel(gold, x - s * 0.17, 4, z, 0.075, 7.8, 0.065);
        panel(ink, s * 4.32, 6.88, z, 3.2, 0.42, 0.56, -s * 0.68);
        panel(gold, s * 4.26, 6.62, z, 3.15, 0.055, 0.58, -s * 0.68);
        panel(gold, x - s * 0.23, 3.6, z, 0.42, 1.45, 0.34);
        panel(flame, x - s * 0.32, 3.6, z, 0.4, 1.18, 0.36);
        glow(p, 0xff983d, s * 4.56, 3.6, z, 3.35, 0.54);
      }
      for (let j = -1; j <= 1; j++) {
        const z = 6 * j;
        if (index === 0) {
          for (let k = -4; k <= 4; k++)
            panel(k % 2 ? 0x671431 : 0xaa1b3d, s * 5.25, 4, z + k * 0.54, 0.23, 4.7, 0.55);
          panel(ink, s * 5.18, 2.33, z, 0.19, 4.6, 2);
          for (const d of sides) panel(gold, s * 5.06, 2.36, z + d, 0.05, 4.7, 0.054);
          panel(gold, s * 5.03, 4.68, z, 0.06, 0.065, 2.08);
          panel(flame, s * 5.04, 3.85, z, 0.05, 0.47, 0.66);
        } else if (index === 1) {
          for (let k = -2; k <= 2; k++)
            for (let h = 0; h < 3; h++)
              panel(
                lit([0x28688a, 0x469abe, 0xa7fbff][h]),
                s * 5.33,
                2.54 + h * 1.52,
                z + k * 0.91,
                0.14,
                1.42,
                0.8
              );
          panel(ink, s * 5.1, 3.3, z, 0.16, 0.15, 5.6);
        } else {
          for (let k = -1; k <= 1; k++) {
            panel(0x89b3ba, s * 5.15, 1.32, z + 1.79 * k, 0.38, 2.64, 1.74);
            for (const [r, m] of [
              [0.75, gold],
              [0.68, ink],
              [0.5, 0x246383],
            ])
              cyl(p, m, s * (4.78 + r * 0.18), 1.2, z + 1.79 * k, r, 0.09, 0, 16).rotation.z = PI / 2;
            panel(green, s * 4.91, 2.27, z + 1.79 * k, 0.13, 0.11, 0.4);
          }
        }
      }
      for (let k = 0; k < 3; k++) panel(k === 1 ? gold : ink, s * (2.45 + k * 0.34), 7.51, 0, 0.23, 0.26, 12);
    }
    for (const [color, list] of parts) {
      const o = new T.InstancedMesh(cube, color.isMaterial ? color : kit.toon(color), list.length);
      list.forEach((m, i) => o.setMatrixAt(i, m));
      p.add(o);
    }
    return p;
  }
  const templates = [0, 1, 2].map(bay);
  const bays = Array.from({ length: 34 }, (_, i) =>
    put(wall, templates[i < 12 ? 0 : i < 23 ? 1 : 2].clone(), 0, 0, 18 - 12 * i)
  );
  const titles = ['COSTUMES', 'GLASS HALL', 'LAUNDRY'];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const a = group(bays[4 + i * 10 + j * 3], 0, 6.45, 0);
      brick(a, ink, 0, 0, 0, 5.3, 1.18, 0.16);
      sign(a, titles[i], 0, 0, 0.09, 5, 1.01, '#ffe2a1', '#36182a');
      for (const s of sides) brick(a, gold, s * 2.13, 0.89, 0, 0.046, 0.81, 0.046);
    }

  // Flight trunks, rolling wardrobe rails, then piled towels. The hazard bar
  // and approach chevrons preserve the same silhouettes under every light.
  const obstacles = course.map(({ at, lane, kind, blocks }) => {
    const o = group(wall, 0, 0, -at);
    for (const [x, w] of blocks) {
      const p = group(o, x, 0, 0);
      shade(p, 0, 0, w * 1.6, 3.8);
      brick(p, ink, 0, 0.28, 0, w, 0.22, 1.14);
      for (const s of sides) {
        cyl(p, ink, s * (w / 2 - 0.31), 0.17, 0.48, 0.17, 0.15, 0).rotation.x = PI / 2;
        brick(p, gold, s * (w / 2 - 0.1), 1.04, 0, w * 0.018, 1.6, 1.12);
        round(p, red, s * (w / 2 - 0.17), 1.93, 0.44, 0.13);
      }
      if (kind === 1) {
        brick(p, gold, 0, 2.25, 0, w, 0.09, 0.1);
        for (const s of sides) brick(p, ink, s * (w / 2 - 0.13), 1.4, 0, 0.11, 1.85, 0.11);
        for (let i = 0; i < Math.floor(w / 0.61); i++) {
          const hanger = group(p, 0.39 - w / 2 + i * 0.61, 1.3, 0);
          hoop(hanger, gold, 0, 0.85, 0, 0.12, 0.021);
          const cloth = [rose, 0xeb7632, 0x851139, 0x993c92][i % 4];
          mesh(hanger, new T.CylinderGeometry(0.13, 0.43, 1.4, 8), cloth).scale.z = 1.28;
          round(hanger, cloth, 0, 0.56, 0, 0.35, 0.14, 0.24);
        }
      } else {
        brick(p, kind ? 0x9f3242 : 0x852541, 0, 0.91, 0, w - 0.11, 1.1, 1.11);
        for (const y of [0.41, 1.39]) brick(p, gold, 0, y, 0, w, 0.09, 1.15);
        if (kind === 0) {
          brick(p, rose, 0, 1.69, 0, w - 0.23, 0.5, 1.07);
          for (const s of sides) brick(p, gold, s * w * 0.27, 1.08, 0, 0.13, 1.77, 1.22);
          brick(p, ink, 0, 1.45, 0.61, 0.45, 0.38, 0.07);
          brick(p, gold, 0, 1.45, 0.65, 0.25, 0.28, 0.05);
        } else
          for (let j = 0; j < Math.floor(w); j++)
            for (let i = 0; i < 3 + (j % 2); i++)
              round(
                p,
                i % 2 ? linen : 0x81d0dd,
                j - (Math.floor(w) - 1) / 2,
                1.5 + 0.18 * i,
                0,
                0.61,
                0.17,
                0.52
              );
      }
      brick(p, ink, 0, 0.84, 0.61, w, 0.53, 0.08);
      for (let j = 0; j < Math.floor(w / 0.33); j++)
        brick(p, j % 2 ? red : flame, 0.22 - w / 2 + j * 0.33, 0.84, 0.67, 0.23, 0.46, 0.05).rotation.z =
          -0.5;
    }
    for (const l of blocks[0][1] === 2.5 ? sides : [lane])
      for (let i = 0; i < 3; i++)
        for (const s of sides)
          brick(o, green, l * 3 + s * 0.47, 0.027, 1.3 + i * 1.46, 1.27, 0.032, 0.25).rotation.y = -s * 0.63;
    return o;
  });

  const pivot = group(root),
    trolley = group(pivot, 0, -1, 0),
    basket = group(trolley);
  const shadow = shade(root, 0, 0, 4.7, 4.35);
  box(basket, ink, 0, 0.34, 0, 2.11, 0.17, 1.94);
  box(basket, 0x267d8e, 0, 0.81, 0, 1.99, 0.93, 1.84);
  for (const s of sides) {
    for (const h of sides) {
      cyl(basket, gold, 0.97 * s, 0.93, 0.88 * h, 0.052, 1.13, 0);
      cyl(basket, ink, 0.85 * s, 0.19, 0.72 * h, 0.19, 0.16, 0).rotation.z = PI / 2;
    }
    brick(basket, linen, s * 0.61, 0.8, 0.925, 0.095, 0.88, 0.04);
    brick(basket, gold, s, 1.28, 0, 0.092, 0.086, 1.94);
    brick(basket, gold, 0, 1.28, s * 0.94, 2.1, 0.086, 0.09);
    round(basket, red, s * 0.87, 0.5, 0.94, 0.084);
  }
  pipe(
    basket,
    gold,
    [
      [-1, 1.18, 0.94],
      [-0.93, 1.47, 1.12],
      [0, 1.46, 1.12],
      [0.93, 1.47, 1.12],
      [1, 1.18, 0.94],
    ],
    0.037
  );
  sign(basket, 'LAUNDRY', 0, 0.82, 0.953, 1.07, 0.36, '#232544', '#ffdc99');
  for (let i = 0; i < 9; i++)
    round(
      basket,
      i % 3 ? linen : 0xf4bfd6,
      0.64 * ((i % 3) - 1),
      1.22,
      0.61 * (Math.floor(i / 3) - 1),
      0.39,
      0.2,
      0.4
    );
  const cake = group(trolley);
  for (let i = 0; i < 2; i++) {
    const r = 0.43 - i * 0.16,
      y = 0.19 + 0.3 * i;
    cyl(cake, i ? rose : 0x561932, 0, y, 0, r, 0.31, 0.008, 28);
    cyl(cake, candy, 0, y + 0.13, 0, r + 0.016, 0.086, 0, 28);
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6;
      round(cake, candy, r * sin(a), y + 0.1, r * cos(a), 0.064, 0.08 + (j % 2) * 0.043, 0.061);
    }
  }
  cyl(cake, kit.fx.gold, 0, 0, 0, 0.52, 0.075, 0);
  round(cake, rose, 0, 0.74, 0, 0.13);
  pipe(
    cake,
    0x478e3a,
    [
      [0, 0.81, 0],
      [0.06, 0.93, 0],
      [0.14, 0.97, 0],
    ],
    0.018,
    0
  );
  const seats = [];
  function riders(team, time, roll, bump) {
    for (const row of seats) row.actor.visible = false;
    team.forEach(({ kind }, i) => {
      let row = seats.find((o) => o.kind === kind && !o.actor.visible);
      if (!row) {
        row = { actor: put(trolley, createActor(kind, kit)), kind };
        seats.push(row);
      }
      const a = row.actor,
        solo = team.length === 1;
      a.visible = true;
      a.scale.setScalar(solo ? 1.16 : 0.96);
      a.position.set(
        solo ? -0.38 : [-0.12, 0.6, -0.64][i],
        (solo ? 0.45 : i === 2 ? 0.47 : 0.79) + roll * (0.6 + i * 0.3),
        i === 2 ? 0.42 : -0.45
      );
      a.rotation.set(-0.15 * roll, solo ? 0.43 : i === 1 ? -0.43 : 0.23, roll * (i === 1 ? -0.37 : 0.38));
      a.userData.pose(time + i, {
        look: -0.31 + sin(3 * time + i) * 0.26,
        aim: i === 0 && !roll,
        jump: roll > 0.1,
        land: bump,
        voice: roll,
      });
    });
  }

  // A bounding four-paw gait, offset by half a stride between the dogs.
  function hound(p, i) {
    const body = group(p, 0, 0.62, 0),
      tan = 0xbb6734,
      fur = i ? 0x433044 : 0x322238;
    round(body, fur, 0, 0, 0, 0.24, 0.28, 0.56);
    round(body, tan, 0, 0.12, -0.32, 0.245, 0.32, 0.28);
    round(body, fur, 0, 0.33, -0.53, 0.27, 0.29, 0.28);
    round(body, tan, 0, 0.24, -0.77, 0.18, 0.15, 0.2);
    round(body, ink, 0, 0.28, -0.94, 0.12, 0.07, 0.09);
    cyl(body, red, 0, 0.21, -0.4, 0.285, 0.09, 0).rotation.x = -0.68;
    pipe(
      body,
      fur,
      [
        [0, 0.05, 0.36],
        [0.04, 0.29, 0.69],
        [0, 0.57, 0.81],
      ],
      0.065,
      0
    );
    const legs = [];
    for (const s of sides) {
      mesh(body, new T.ConeGeometry(0.13, 0.4, 6), fur, s * 0.17, 0.65, -0.48, 0).rotation.z = -s * 0.22;
      round(body, linen, s * 0.155, 0.37, -0.75, 0.052);
      round(body, ink, s * 0.155, 0.37, -0.773, 0.039);
      for (const k of sides) {
        const leg = group(body, s * 0.16, 0, k * 0.36);
        round(leg, fur, 0, -0.17, 0, 0.092, 0.26, 0.12);
        round(leg, tan, 0, -0.42, 0, 0.072, 0.2, 0.078);
        round(leg, tan, 0, -0.58, -0.06, 0.093, 0.076, 0.14);
        legs.push([leg, s, k]);
      }
    }
    return (t) => {
      const a = t * 16 + i * 3;
      body.position.y = 0.61 + 0.15 * Math.abs(sin(a));
      body.rotation.x = 0.19 * sin(a);
      for (const [leg, s, k] of legs) leg.rotation.x = sin(a + s * 0.51) * k * 0.98;
    };
  }
  const pack = sides.flatMap((s, i) =>
    [false, true].map((dog) => {
      const p = group(root),
        body = group(p);
      shade(p, 0, 0, 2.5, 2.8);
      let run;
      if (dog) run = hound(body, i);
      else {
        const cop = put(body, createActor(3, kit));
        cop.rotation.y = PI;
        sign(body, 'POLICE', 0, 1.58, 0.19, 0.65, 0.19, '#ffecb7', '#111735');
        run = (t) => cop.userData.pose(t + i * 1.16, { moving: true, rush: true, helmet: !!i });
      }
      const fluff = group(body, 0, dog ? 0.89 : 1.9, 0.22);
      for (const k of [-1, 0, 1]) round(fluff, candy, k * 0.12, 0, 0, 0.125, 0.14, 0.109);
      return (c, t) => {
        const u = c.slip ? clamp((SKID - c.slip - (dog ? 0 : 0.06)) / 0.88, 0, 1) : 0;
        const fall = sin(PI * u);
        const x = clamp(c.packX, -2.16, 2.16) + (dog ? 0.82 : 1.91) * s;
        p.position.set(x, 0, c.gap + (dog ? -0.23 : 0.13) + s * 0.11);
        body.rotation.set(
          (dog ? 0.6 : 1.28) * fall,
          PI * 2 * s * smoothstep(u, 0, 1) - s * 0.32,
          fall * s * 0.36
        );
        body.position.y = fall * (dog ? 0.5 : 0.34);
        body.position.z = -fall * (dog ? 0.24 : 0.96);
        fluff.visible = c.slip > 0;
        run(t);
      };
    })
  );

  const spray = group(root),
    drops = Array.from({ length: 24 }, (_, i) => round(spray, candy, 0, 0, 0, 0.12));
  function cream(c, distance) {
    const b = c.cream;
    spray.visible = !!b && !c.tumble;
    if (!spray.visible) return;
    const f = clamp(b.age / FLIGHT, 0, 1),
      splash = clamp((b.age - FLIGHT) / 0.28, 0, 1);
    spray.position.set(b.x, 1.56 * (1 - f * f), distance - b.at + 0.38 * (1 - f));
    drops.forEach((v, i) => {
      const a = i * 2.4,
        r = i % 4 === 0 ? 1.12 : 0.65;
      if (f < 1) {
        v.scale.setScalar(0.13);
        v.position.set(sin(a) * 0.32, f * i * 0.035, sin(2 * a) * 0.18 - i * 0.015);
      } else {
        const h = i % 4 === 0 ? sin(PI * splash) * 1.45 : 0;
        v.position.set(cos(a) * r * (0.6 + splash) * 1.58, 0.07 + h, sin(a) * r * (0.6 + splash));
        if (h) v.scale.setScalar(0.12);
        else if (i === 1) {
          v.position.set(0, 0.05, 0);
          v.scale.set(1.63, 0.09, 0.97);
        } else v.scale.set(0.53, 0.08 + 0.06 * cos(a), 0.51);
      }
    });
  }

  // Lip and open vertical shaft. Keep the camera above the cart, not in the wall.
  const shaft = group(wall, 0, 0, -LENGTH - 3);
  brick(shaft, ink, 0, 3, -3.6, 11, 10, 0.45);
  sign(shaft, 'LAUNDRY CHUTE', 0, 3.8, -3.34, 6.1, 1.18, '#8effde', '#122032');
  for (const s of sides) {
    brick(shaft, 0x29304d, s * 4.32, 3.5, 0, 2.4, 7, 6);
    for (let i = 0; i < 3; i++)
      brick(shaft, green, s * 0.51, 2.46 - i * 0.61, -3.26, 1.32, 0.18, 0.1).rotation.z = s * 0.64;
  }
  mesh(
    shaft,
    new T.CylinderGeometry(3, 3, 33, 24, 1, true),
    new T.MeshBasicMaterial({ color: 0x192442, side: T.BackSide }),
    0,
    -16.5,
    0,
    0
  );
  for (let i = 0; i < 15; i++) {
    hoop(
      shaft,
      i === 0 ? gold : i % 2 ? green : 0x567398,
      0,
      -2.16 * i,
      0,
      2.91,
      i ? 0.065 : 0.19
    ).rotation.x = PI / 2;
  }
  for (let i = 0; i < 16; i++) {
    const a = (PI * i) / 8;
    cyl(shaft, 0x415070, 2.91 * sin(a), -16, 2.91 * cos(a), 0.048, 32, 0, 6);
  }
  const laundry = Array.from({ length: 28 }, (_, i) =>
    round(shaft, i % 4 ? 0xbbd8e8 : 0xf9a5c5, 0, 0, 0, 0.18, 0.095, 0.31)
  );

  return {
    update(s, t, dt, p) {
      const c = s.cart,
        d = c.progress * LENGTH,
        time = c.time,
        u = c.tumble / TUMBLE;
      const turn = smoothstep(u, 0, 0.32),
        dive = smoothstep(u, 0.12, 1),
        drop = 20 * dive;
      wall.position.z = d;
      bays.forEach((o) => {
        const z = o.position.z + d;
        o.visible = z < 17 && z > -58;
      });
      obstacles.forEach((o, j) => {
        const z = o.position.z + d;
        o.visible = z < 2.8 && z > -51;
        // Clear the near clipping path as the camera passes the prop.
        o.scale.y = 1 - smoothstep(z, 0.65, 2.8);
        const hit = j === c.next - 1 && c.bump > 0 ? 0.75 - c.bump : 0;
        o.rotation.x = -Math.min(1.48, hit * 7);
        o.position.y = hit ? sin(hit * 8) * 0.61 : 0;
      });
      shaft.visible = d > LENGTH - 55;
      shadow.position.x = c.x;
      shadow.visible = !u;
      const bump = c.bump * sin(28 * time),
        spin = sin(PI * u);
      pivot.position.set(
        c.x + sin(17 * u) * spin * 0.42,
        1 + 0.019 * sin(28 * time) + Math.abs(bump) * 0.45 - drop,
        -3 * turn
      );
      pivot.rotation.set(
        -0.02 + bump * 0.44 - turn * 1.52 - 9.4 * dive,
        -c.vx * 0.029 + spin * 2.8,
        c.vx * 0.017 + u * 5
      );
      cake.position.set(0.38, 1.36 + Math.abs(sin(time * 6)) * 0.05 + spin * 0.62, 0.65 + spin * 0.27);
      cake.rotation.z = 0.07 * sin(9 * time) + spin * 1.65;
      riders(Object.values(s.players), time, spin, c.bump);
      for (const run of pack) run(c, time);
      cream(c, d);
      laundry.forEach((o, i) => {
        const a = i * 2.4 + u * 4,
          r = 1.77 + 0.6 * sin(i * 8);
        o.visible = u > 0.14;
        o.position.set(sin(a) * r, -drop + (u - 0.44) * 8 + 4 * sin(13 * i), cos(a) * r);
        o.rotation.set(a, u * 12, u * 9 + a);
      });
      key.position.y = 9 - drop;
      rim.position.y = 4 - drop;
      key.target.position.y = rim.target.position.y = -drop;
      key.target.updateMatrixWorld();
      rim.target.updateMatrixWorld();
      siren.position.set(c.packX + sin(time * 6) * 2, 3 - drop, 3 - 6 * turn);
      siren.color.setRGB(1 + sin(time * 9), 0.075, 1 - sin(time * 9));
      const tilt = smoothstep(u, 0.015, 0.35);
      const camX = c.x * 0.6 + bump * 0.1;
      // Leave both cops and the outside lanes in frame in a narrow window.
      const pullback = clamp(7.7 / camera.aspect - 7.5, 0, 9);
      camera.position.set(
        lerp(camX, 0.42, tilt),
        5.65 + 0.12 * bump - drop + tilt * 0.3,
        lerp(10.3 + pullback, -1.7, tilt)
      );
      camera.lookAt(c.x * 0.32, lerp(0.23, 0.86, tilt) - drop, lerp(-1.9, -3, tilt));
      camera.rotateZ(-c.vx * 0.0035 + 0.42 * spin);
      camera.updateMatrixWorld();
    },
  };
}
