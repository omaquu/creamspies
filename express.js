import * as T from 'three';
import { paint, rng } from './proceduralTextures.js';

const half = Math.PI / 2;
const ink = 0x101324, steel = 0x41617b, brass = 0xca8840, gold = 0xffc15b;

// One instance buffer per primitive/material, even when parts belong to different coaches.
function parts(parent, kit, distant = false, finish = null) {
  const cube = new T.BoxGeometry(), drum = new T.CylinderGeometry(1, 1, 1, 16);
  const lamp = new T.MeshBasicMaterial({ fog: !distant });
  const enamel = distant ? lamp : finish || kit.toon(0xffffff);
  const batches = new Map(), stamp = new T.Object3D();
  function place(shape, color, x, y, z, w, h, d, rx, ry, rz, lit) {
    const mat = lit ? lamp : enamel;
    if (!batches.has(mat)) batches.set(mat, new Map());
    const bins = batches.get(mat);
    if (!bins.has(shape)) bins.set(shape, []);
    stamp.position.set(x, y, z);
    stamp.scale.set(w, h, d);
    stamp.rotation.set(rx, ry, rz, 'YXZ');
    stamp.updateMatrix();
    bins.get(shape).push([stamp.matrix.clone(), color]);
  }
  return {
    box(color, x, y, z, w, h, d, lit = false, rx = 0, ry = 0, rz = 0) {
      place(cube, color, x, y, z, w, h, d, rx, ry, rz, lit);
    },
    cyl(color, x, y, z, r, h, axis = 'y', lit = false) {
      place(drum, color, x, y, z, r, h, r, axis === 'z' ? half : 0, 0, axis === 'x' ? half : 0, lit);
    },
    flush() {
      const tint = new T.Color();
      for (const [mat, bins] of batches) for (const [shape, list] of bins) {
        const mesh = new T.InstancedMesh(shape, mat, list.length);
        list.forEach(([matrix, color], i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, tint.set(color));
        });
        mesh.receiveShadow = !distant && mat === enamel;
        parent.add(mesh);
      }
      batches.clear();
    },
  };
}

// Retain the kit's light bands and shadow lookup. In carriage space the steel has
// broad streaks of reflected moonlight. Viaduct lamps pass at the sleeper speed.
function lacquer(kit, phase) {
  const mat = kit.toon(0xffffff).clone();
  mat.customProgramCacheKey = () => 'express-lacquer';
  mat.onBeforeCompile = shader => {
    shader.uniforms.spanZ = phase;
    shader.vertexShader = 'varying vec3 coach; varying vec3 panel;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
        coach=(instanceMatrix*vec4(position,1.)).xyz;
        panel=vec3(position.xz,normal.y);`);
    shader.fragmentShader = 'varying vec3 coach; varying vec3 panel; uniform float spanZ;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float phase=mod(coach.z-spanZ+.22*coach.x,24.)-12.;
        float lamp=1.-smoothstep(.0,6.,abs(phase));
        float side=abs(coach.x)*.085;
        float lit=smoothstep(.03,.38,length(outgoingLight));
        if(coach.y>4.5 && panel.z>.98){
          float brush=fract(52.982*fract(dot(floor(coach.xz*vec2(105.,3.)),vec2(.06711,.00584))));
          float u=coach.x+.24*coach.z+.028*brush;
          float gloss=cos(u*2.85)+.32*sin(u*6.)+.1*cos(u*18.);
          float shine=.25*smoothstep(-.36,.98,gloss)+.16*smoothstep(.76,.88,gloss);
          float edges=smoothstep(.22,.48,abs(panel.x));
          float edgeFade=1.-smoothstep(8.,23.,vViewPosition.z);
          outgoingLight*=.79+.08*brush+shine-.26*edges;
          outgoingLight+=vec3(.068,.115,.14)*lit*shine*edgeFade;
        }
        outgoingLight+=vec3(.042,.019,.005)*lamp*(.49+side)*(.3+lit);
        #include <opaque_fragment>`);
  };
  return mat;
}

function landing({ box, cyl }, { type, x, y, z, w, d }, platforms) {
  if (type === 'rope') {
    const axis = w > d ? 'x' : 'z';
    cyl(ink, x, y - 0.091, z, 0.09, Math.max(w, d), axis);
    cyl(gold, x, y - 0.048, z, 0.054, Math.max(w, d), axis, true);
    for (const s of [-1, 1]) {
      const a = x + (axis === 'x' ? s * (w / 2 - 0.13) : 0);
      const b = z + (axis === 'z' ? s * (d / 2 - 0.13) : 0);
      const roof = platforms.find(p => p.type !== 'rope' && p.type !== 'lift' &&
        Math.abs(p.x - a) <= p.w / 2 && Math.abs(p.z - b) <= p.d / 2);
      if (!roof) continue;
      if (roof.y < y) {
        cyl(ink, a, (roof.y + y) / 2 - 0.055, b, 0.1, y - roof.y);
        cyl(brass, a, roof.y + 0.06, b, 0.18, 0.12);
      }
      cyl(brass, a, y - 0.065, b, 0.16, 0.16);
      cyl(gold, a, y + 0.016, b, 0.095, 0.009, 'y', true);
    }
    return;
  }
  const board = type === 'walk';
  const paint = board ? 0x9a6540 : type === 'stage' ? 0x643a45 : x > 4 ? 0x35636c : 0x3e5471;
  box(ink, x, y - 0.155, z, w, 0.28, d);
  box(paint, x, y - 0.045, z, w - 0.04, 0.09, d - 0.04);
  const count = Math.ceil(d / (board ? 0.35 : 2.45));
  for (let j = 1; j < count; j++) {
    const v = z - d / 2 + j * d / count;
    box(board ? ink : 0x25394f, x, y, v, w - 0.28, 0.006, 0.042);
    box(board ? brass : steel, x, y + 0.002, v + 0.034, w - 0.28, 0.006, 0.018);
  }
  for (const side of [-1, 1]) {
    const edge = x + side * (w / 2 - 0.12), end = z + side * (d / 2 - 0.12);
    box(ink, edge, y + 0.001, z, 0.22, 0.006, d - 0.02);
    box(gold, edge, y + 0.005, z, 0.069, 0.012, d - 0.18, true);
    box(brass, x, y, end, w - 0.28, 0.012, 0.078);
    if (board) {
      box(ink, x, y - 0.4, end - side * 0.6, w, 0.22, 0.23);
      box(brass, x, y - 0.76, end - side * 0.6, w, 0.13, 0.14, false, 0, 0, x < 0 ? -0.5 : 0.5);
      continue;
    }
    for (const offset of [0.31, 0.54]) {
      const rail = edge - side * offset;
      box(0x1d2c42, rail, y + 0.002, z, 0.105, 0.008, d - 0.52);
      box(0x7897ad, rail - side * 0.02, y + 0.006, z, 0.045, 0.01, d - 0.52);
    }
    // Winged lozenge inlaid in both ends of the roof, with a clear runway between.
    box(ink, x, y + 0.005, end - side * 0.49, 0.6, 0.007, 0.6, false, 0, half / 2);
    box(brass, x, y + 0.01, end - side * 0.49, 0.43, 0.007, 0.43, false, 0, half / 2);
    box(paint, x, y + 0.015, end - side * 0.49, 0.29, 0.007, 0.29, false, 0, half / 2);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const span = 1.16 - k * 0.26;
        box(brass, x + s * (0.36 + span / 2), y + 0.006, end - side * (0.35 + k * 0.13), span, 0.009, 0.045);
      }
      box(0xffdf8a, edge, y + 0.013, z + s * (d / 2 - 0.37), 0.14, 0.012, 0.52, true);
    }
  }
}

function wheel({ cyl }, x, z, r) {
  const h = r + 0.12;
  cyl(ink, x, h, z, r, 3.18, 'x');
  cyl(0x758697, x, h, z, r * 0.82, 3.22, 'x');
  cyl(ink, x, h, z, r * 0.7, 3.26, 'x');
  cyl(brass, x, h, z, r * 0.35, 3.36, 'x');
}

function carriage(g, { type, x, y, z, w, d }) {
  const { box, cyl } = g;
  const body = x > 4 ? 0x164248 : x < -4 ? 0x542639 : 0x20344c;
  const sill = y - 2.22, width = w - 0.44;
  box(ink, x, 1.24, z, w - 0.84, 0.47, d - 0.16);
  box(body, x, (y + 0.96) / 2, z, width, y - 1.68, d - 0.3);
  box(ink, x, y - 1.47, z, width + 0.02, 1.39, d - 0.32);
  // Swept shoulders and a pair of spun brass belt mouldings.
  for (const s of [-1, 1]) {
    box(steel, x + s * (w / 2 - 0.19), y - 0.39, z, 0.28, 0.52, d - 0.08, false, 0, 0, -s * 0.48);
    const v = z + s * (d / 2 - 0.14);
    for (const dz of [1.26, 2.44]) wheel(g, x, v - s * dz, 0.58);
    box(ink, x, 0.9, v - s * 1.85, 3.5, 0.24, 2.42);
    box(ink, x, 1.22, v + s * 0.54, 0.74, 0.34, 1.6);
    // Bellows, vestibule door, transom and paired jewel marker lamps.
    box(ink, x, y - 2.07, v, 1.7, 3.18, 0.29);
    box(brass, x, y - 2.03, v + s * 0.149, 1.39, 2.97, 0.043);
    box(body, x, y - 2.03, v + s * 0.172, 1.28, 2.87, 0.034);
    box(0xffc167, x, y - 1.47, v + s * 0.193, 0.87, 1.13, 0.018, true);
    for (const a of [-1, 1]) {
      const u = x + a * (w / 2 - 0.85);
      cyl(ink, u, y - 1.22, v, 0.255, 0.19, 'z');
      cyl(brass, u, y - 1.22, v, 0.199, 0.23, 'z');
      cyl(0xff6725, u, y - 1.22, v, 0.15, 0.25, 'z', true);
      box(brass, u, sill, v, 1.07, 0.049, 0.06);
    }
  }
  for (const h of [y - 0.68, sill, sill - 0.16, 1.56])
    box(brass, x, h, z, width + 0.094, 0.078, d - 0.26);
  // The same wing motif as the roof, repeated in profile below the salon windows.
  const mid = (sill + 1.49) / 2;
  box(brass, x, mid, z, width + 0.06, 0.42, 0.42, false, half / 2);
  box(body, x, mid, z, width + 0.08, 0.27, 0.27, false, half / 2);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const len = 1.72 - k * 0.39;
    box(brass, x, mid + 0.12 - 0.12 * k, z + s * (0.32 + len / 2), width + 0.06, 0.046, len);
  }
  const n = Math.round(d / 3.4) * 2, pitch = (d - 1.16) / n;
  for (let j = 0; j < n; j++) {
    const v = z + (j + 0.5 - n / 2) * pitch;
    const light = [0xffac57, 0xffda8b, 0x385771, 0xf58c3c, 0xffc568][j % 5];
    box(light, x, y - 1.47, v, width + 0.043, 1.14, pitch - 0.23, true);
    box(brass, x, y - 1.16, v, width + 0.058, 0.058, pitch - 0.22);
    box(body, x, y - 1.47, v + pitch / 2, width + 0.075, 1.45, 0.128);
    for (const s of [-1, 1]) {
      box(0x772d2d, x, y - 1.48, v + s * (pitch / 2 - 0.16), width + 0.063, 1.14, 0.13);
      box(0xba5532, x, y - 1.23, v + s * (pitch / 2 - 0.23), width + 0.065, 0.65, 0.14, false, -s * 0.32);
    }
    if (j % 3 === 1) {
      box(ink, x, y - 1.9, v, width + 0.067, 0.32, 0.045);
      box(0xffea95, x, y - 1.71, v, width + 0.072, 0.19, 0.36, true);
    }
  }
  if (type === 'stage') engine(g, x, z - d / 2);
}

function engine(g, x, end) {
  const { box, cyl } = g;
  box(ink, x, 1.53, end - 4.7, 4.26, 0.52, 9.4);
  cyl(0x213444, x, 3.19, end - 4.39, 1.7, 8.82, 'z');
  for (let j = 0; j < 5; j++) {
    const v = end - 0.65 - j * 1.93;
    cyl(ink, x, 3.19, v, 1.78, 0.26, 'z');
    cyl(brass, x, 3.19, v, 1.8, 0.105, 'z');
    wheel(g, x, v, 0.94);
  }
  for (const s of [-1, 1]) {
    cyl(brass, x + s * 1.72, 3.48, end - 4.56, 0.112, 8.43, 'z');
    box(steel, x + s * 1.75, 0.92, end - 4.42, 0.18, 0.21, 8.15);
  }
  for (const [offset, h, r] of [[2.3, 5.37, 0.76], [4.1, 5.18, 0.52], [7, 6.78, 0.71]]) {
    cyl(ink, x, (4.4 + h) / 2, end - offset, r, h - 4.4);
    cyl(brass, x, h - 0.28, end - offset, r + 0.035, 0.11);
    cyl(0x243241, x, h, end - offset, r + 0.14, 0.2);
    cyl(ink, x, h + 0.103, end - offset, r * 0.8, 0.02);
  }
  cyl(ink, x, 3.19, end - 8.9, 1.54, 0.41, 'z');
  cyl(gold, x, 3.19, end - 9.12, 0.62, 0.21, 'z', true);
}

// Only the right of way moves. All sleeper, pier and girder pitches divide the
// same 24 m span so wrapping behind the player doesn't shift any visible joint.
function trestle(root, kit) {
  const spans = new T.Group();
  root.add(spans);
  const { box, flush } = parts(spans, kit);
  for (const x of [-8, 0, 8]) {
    box(ink, x, -0.75, 0, 4.93, 0.9, 264);
    for (const side of [-1, 1]) {
      const rail = x + side * 1.43;
      box(steel, rail, -0.045, 0, 0.17, 0.32, 264);
      box(0x7796a7, rail, 0.109, 0, 0.23, 0.032, 264);
      box(0x223447, x + side * 2.45, -1.02, 0, 0.27, 1.56, 264);
    }
    for (let z = -132; z < 132; z += 1.5)
      box(0x4c3b39, x, -0.22, z, 4.22, 0.23, 0.51);
  }
  for (let z = -132; z < 132; z += 24) {
    box(ink, 0, -2.44, z, 38, 1.4, 1.59);
    for (const s of [-1, 1]) {
      // Include a full sideways boom beyond even the outermost running edge.
      const x = s * 18.5;
      box(0x263953, s * 13.95, -5.06, z, 10.37, 0.81, 1.2, false, 0, 0, s * 0.52);
      box(0x243855, s * 9.2, -13.1, z, 3.8, 21, 3.5);
      box(ink, x, 3.38, z, 0.58, 12.79, 0.76);
      box(steel, x - s * 0.29, 3.38, z, 0.09, 12.79, 0.37);
      box(ink, x, 9.86, z, 0.89, 0.44, 1.15);
      box(0xffb452, x, 10.37, z, 0.44, 0.59, 0.48, true);
      box(ink, x, 10.76, z, 0.72, 0.18, 0.85);
      for (const a of [-1, 1]) {
        box(0x233349, x, 4.65, z + a * 2.7, 0.36, 10.77, 0.48, false, -a * 0.53);
        box(0x263953, x, 0, z + a * 6, 0.55, 0.76, 12.4);
        box(0x233244, s * 4.78, -6.52, z, 12, 0.66, 0.8, false, 0, 0, a * 0.72);
      }
    }
  }
  flush();
  return spans;
}

// A cylindrical background plate, painted once, including the distant mill district.
// Elevation zero falls at row 600. The river reuses the same lights, inverted.
function panorama(c, w, h) {
  const r = rng(918), horizon = 600;
  const rect = (color, x, y, a, b) => {
    c.fillStyle = color;
    c.fillRect(x, y, a, b);
  };
  function polygon(color, points) {
    c.fillStyle = color;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill();
  }
  function gradient(y, length, stops) {
    const g = c.createLinearGradient(0, y, 0, y + length);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    return g;
  }
  function disk(x, y, radius, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.fill();
  }
  function haze(x, y, radius, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, '#00000000');
    disk(x, y, radius, g);
  }
  rect(gradient(0, 664, [[0, '#0c1025'], [0.51, '#16244b'], [0.72, '#365684'],
    [0.86, '#946078'], [0.94, '#ffb578'], [1, '#b26063']]), 0, 0, w, h);
  for (let j = 0; j < 4200; j++) {
    const x = r() * w, y = r() * 548, a = r();
    disk(x, y, 0.45 + a * a * 0.69, a > 0.93 ? '#ffeadb' : '#bfdef680');
    if (a > 0.98) {
      rect('#aec7f889', x - 3.5, y, 7, 0.73);
      rect('#aec7f889', x, y - 3.5, 0.73, 7);
    }
  }
  const mx = w / 2 + 198, my = horizon - 88;
  c.globalCompositeOperation = 'lighter';
  haze(mx, my, 255, '#47a6ce');
  haze(mx, my, 92, '#95dbff');
  c.globalCompositeOperation = 'source-over';
  disk(mx, my, 44, '#fffce1');
  for (let j = 0; j < 42; j++) {
    const a = r() * Math.PI * 2, l = r() * 32;
    disk(mx + Math.cos(a) * l, my + Math.sin(a) * l, 2 + r() * 8, '#b3cde029');
  }
  // Long cut-paper wisps, with warm lower lips.
  for (let i = 0; i < 104; i++) {
    const x = r() * w, y = 287 + r() * 302, len = 64 + r() * 330;
    for (let j = 0; j < 8; j++) {
      const a = x + r() * len * 0.64, b = y + r() * 16, l = len * (0.25 + r() * 0.49);
      const depth = 1.4 + r() * 6;
      polygon(j === 7 ? '#ffceb739' : '#18264936', [[a, b], [a + l * 0.31, b - depth],
        [a + l * 0.71, b - depth * 1.12], [a + l, b - 7], [a + l * 0.43, b + 1]]);
    }
  }
  for (let layer = 0; layer < 3; layer++) {
    const floor = 606 + layer * 24;
    for (let x = -200; x < w; x += 35 + r() * 110) {
      const peak = floor - 30 - r() * 101 + 71 * Math.exp(-(((x - mx) / 195) ** 2));
      const l = 74 + r() * 119;
      polygon(['#5b5473', '#3f4968', '#2c3b59'][layer], [[x - l, floor + 45],
        [x - l * 0.48, peak + 32], [x - l * 0.33, peak + 36], [x, peak],
        [x + l * 0.46, peak + 55], [x + l * 0.56, peak + 51], [x + l, floor + 45]]);
      polygon('#b5cce934', [[x - l * 0.33, peak + 36], [x, peak], [x + l * 0.21, peak + 25],
        [x, peak + 11], [x - l * 0.08, peak + 30], [x - l * 0.1, peak + 20]]);
    }
    rect(gradient(floor - 80, 90, [[0, '#f8966600'], [1, '#ffa87c80']]), 0, floor - 80, w, 130);
  }
  for (let layer = 0; layer < 3; layer++) {
    const tone = ['#414265', '#263554', '#172842'][layer];
    for (let x = -10; x < w;) {
      const a = 12 + r() * (21 + layer * 17), y = 642 + 37 * layer - r() * 68;
      rect(tone, x, y, a, 228);
      rect('#0c152840', x, y, a * 0.28, 228);
      if (r() < 0.24) {
        const top = y - r() * 68 - 16;
        rect(tone, x + 3, top, 7, y - top);
        rect(tone, x + 2, top, 9, 3);
        rect('#ff9766', x + 4, top - 1, 4, 2);
        for (let j = 0; j < 16; j++)
          disk(x + 7 - j * 4.7, top - 4 - Math.sqrt(j) * 7 + 4 * Math.sin(x + j * 0.52), 4 + j * 0.75, '#29345413');
      } else if (r() < 0.55) {
        rect(tone, x + 2, y - 8, a - 4, 8);
        rect(tone, x + 4, y - 13, a / 2, 8);
      }
      for (let v = y + 5; v < 760; v += 7 + layer) {
        for (let u = x + 3; u < x + a - 4; u += 6 + layer)
          if (r() < 0.32) rect(r() < 0.35 ? '#ffcf7e' : '#ba7854', u, v, 2 + layer, 3);
      }
      x += a + r() * 3;
    }
    rect(gradient(640, 130, [[0, '#a791a300'], [1, '#7193bf91']]), 0, 640, w, 162);
  }
  for (let x = 0; x < w; x += 12 + r() * 30) {
    haze(x, 754, 32, '#ff893962');
    rect('#ffd57e', x, 751, 4 + r() * 8, 3);
  }
}

function sky(root) {
  if (typeof document === 'undefined') return;
  const plate = paint(4096, 1024, panorama);
  plate.wrapT = T.ClampToEdgeWrapping;
  const time = { value: 0 };
  const dome = new T.Mesh(new T.SphereGeometry(1, 48, 24), new T.ShaderMaterial({
    uniforms: { plate: { value: plate }, time },
    side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 dir;
      void main(){
        dir=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader: `varying vec3 dir;
      uniform sampler2D plate;
      uniform float time;
      void main(){
        vec3 v=normalize(dir);
        float u=atan(v.x,-v.z)*.15915494+.5;
        float y=.4140625+asin(v.y)*.63661977;
        const float shore=.254;
        vec3 color=texture2D(plate,vec2(u,y)).rgb;
        if(y<shore){
          float depth=shore-y;
          float l=depth*430.+time*2.;
          float wind=sin(l*3.1+sin(l*2.+u*93.))+sin(l*.7+u*150.);
          float ripple=sin(l*1.6+u*241.+wind);
          vec2 uv=vec2(u+.002*wind,shore+.72*depth+.022*ripple);
          vec3 reflection=texture2D(plate,uv).rgb;
          color=mix(vec3(.008,.025,.056),reflection, .36+.14*ripple);
          color+=vec3(.04,.087,.11)*(1.-smoothstep(.0,.064,depth));
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.raycast = () => {};
  dome.frustumCulled = false;
  dome.renderOrder = 20;
  root.add(dome);
  return time;
}

// Separate middle distance silhouettes let the player's route shift relative to
// the viaduct and clock, without moving the mountains or the moon.
function landmarks(root, kit) {
  const shore = new T.Group(), clock = new T.Group(), bridge = new T.Group();
  root.add(shore);
  shore.add(clock, bridge);
  clock.name = 'clock tower';
  clock.position.set(-34, 0, 0);
  clock.rotation.y = 0.29;
  bridge.name = 'suspension bridge';
  const dark = 0x18223d, blue = 0x293d5c, lit = 0xffc460;
  const { box, cyl, flush } = parts(clock, kit, true);
  box(dark, 0, -4, 0, 9.5, 27, 8);
  box(blue, 0, 12, 0, 9.5, 9, 8.3);
  for (const s of [-1, 1]) {
    box(blue, 4.7 * s, -3, 0, 1.55, 33, 9);
    box(dark, 4.7 * s, 14, 0, 1.24, 7.6, 8.6);
    box(lit, 4.7 * s, 17.96, 0, 0.55, 0.56, 0.55);
    for (let j = 0; j < 3; j++) {
      box(blue, s * (6 + j * 2), -8 - j, 0, 2.6, 21 - j * 3, 8);
      box(0xc67943, s * (6 + j * 2), -7 - j, 4.1, 0.29, 15 - j * 3, 0.28);
    }
  }
  box(dark, 0, -16.7, 0, 23.8, 2.6, 12.5);
  box(0x644059, 0, -15.42, 0, 24.2, 0.28, 13);
  for (const y of [6.8, 7.4, 16.4]) box(0xc67c43, 0, y, 0, 11.46, 0.18, 9.26);
  for (let i = -3; i <= 3; i++) {
    box(blue, i * 1.19, -4, 4.1, 0.84, 20, 0.4);
    for (let j = 0; j < 5; j++)
      box(j > 2 ? 0xb16949 : lit, i * 1.19, 4 - 3.8 * j, 4.4, 0.37, 2.17, 0.25);
  }
  for (let i = 0; i < 4; i++) {
    const width = 8.6 - i * 1.9;
    box(dark, 0, 17.3 + i * 1.32, 0, width, 1.56, width);
    box(0xd78847, 0, 17.85 + i * 1.32, 0, width + 0.15, 0.12, width + 0.15);
  }
  box(dark, 0, 22.75, 0, 0.55, 5.2, 0.55);
  box(lit, 0, 25.43, 0, 0.35, 0.52, 0.35);
  cyl(dark, 0, 12, 4.25, 4.28, 0.68, 'z');
  cyl(0xd88039, 0, 12, 4.65, 3.91, 0.29, 'z');
  cyl(0xffdb86, 0, 12, 4.91, 3.52, 0.31, 'z');
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    box(dark, -Math.sin(a) * 2.92, 12 + Math.cos(a) * 2.92, 5.1, 0.18, i % 3 ? 0.53 : 0.86, 0.1, false, 0, 0, a);
  }
  box(dark, -0.75, 12.59, 5.2, 0.35, 2.1, 0.1, false, 0, 0, 0.9);
  box(dark, 0.88, 12.84, 5.2, 0.27, 2.74, 0.1, false, 0, 0, -0.81);
  cyl(dark, 0, 12, 5.29, 0.37, 0.16, 'z');
  flush();

  const span = parts(bridge, kit, true);
  span.box(dark, 68, 0, 0, 106, 1.65, 2.3);
  span.box(0x865945, 68, 1.05, 0, 106, 0.17, 1.16);
  for (const post of [18, 69, 120]) {
    span.box(blue, post, -9, 0, 4.7, 18, 4);
    span.box(dark, post, -16.9, 0, 6.9, 2.4, 6.9);
    span.box(0x63445a, post, -15.75, 0, 7.3, 0.28, 7.3);
    for (const side of [-1, 1]) {
      const x = post + side * 0.95;
      span.box(dark, x, 9.5, 0, 1.29, 20, 4.55);
      span.box(0xd88956, x, 10.4, 2.33, 0.15, 16, 0.1);
      span.box(lit, x, 19.7, 0, 0.51, 0.61, 0.56);
    }
    for (const y of [8, 14, 17]) span.box(dark, post, y, 0, 3.83, 1.11, 4.58);
    if (post === 120) break;
    const cable = i => 3.9 + 14 * (1 - i / 12) ** 2;
    for (let i = 0; i < 24; i++) {
      const y = cable(i), delta = cable(i + 1) - y, dx = 51 / 24, x = post + i * dx;
      span.box(dark, x + dx / 2, y + delta / 2, 0, Math.hypot(dx, delta) + 0.1, 0.36, 0.36, false, 0, 0, Math.atan2(delta, dx));
      span.box(blue, x, y / 2, 0, 0.128, y, 0.17);
      span.box(lit, x, y + 0.29, 0.24, 0.24, 0.24, 0.24);
      span.box(lit, x, 1.33, 0.6, 0.38, 0.29, 0.35);
    }
  }
  span.flush();
  return shore;
}

// One transparent draw for locomotive exhaust and low-lying banks of river fog.
// Steam peels sideways before reaching the deck; it never crosses the chase boom.
function vapor(root, stage) {
  const time = { value: 0 }, eyeZ = { value: 0 };
  const stack = new T.Vector3(stage.x, 6.93, stage.z - stage.d / 2 - 7);
  const shader = new T.ShaderMaterial({
    uniforms: { time, eyeZ, stack: { value: stack } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float time, eyeZ;
      uniform vec3 stack;
      varying vec2 coord;
      varying vec4 tint;
      void main(){
        float id=float(gl_InstanceID);
        vec3 center;
        vec2 size;
        if(id<14.){
          float a=fract(time*.84+id/14.);
          float twist=sin(id*37.);
          center=stack+vec3(a*(3.25*a+twist),a*5.2,a*a*5.75);
          size=vec2(1.23+a*(3.9+twist));
          tint=vec4(mix(vec3(.073,.104,.158),vec3(.39,.47,.56),a+.14*twist),
              .66*(1.-a)*smoothstep(.0,.11,a));
        }else{
          float z=mod(time*5.4 + id*17.37 - eyeZ,156.)-107.;
          center=vec3((mod(id,2.)*2.-1.)*(24.+27.*fract(id*.37)),
                      -6.+3.*sin(id*1.72),eyeZ+z);
          size=vec2(32.+cos(id)*23.,5.+sin(id*7.)*3.);
          tint=vec4(.19,.28,.39,.27*smoothstep(-107.,-74.,z)*(1.-smoothstep(19.,48.,z)));
        }
        vec4 p=viewMatrix*vec4(center,1.);
        p.xy+=position.xy*size;
        gl_Position=projectionMatrix*p;
        coord=position.xy*2.;
      }`,
    fragmentShader: `varying vec2 coord;
      varying vec4 tint;
      void main(){
        float fade=1.-smoothstep(.04,1.,dot(coord,coord));
        gl_FragColor=vec4(tint.rgb,tint.a*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const steam = new T.InstancedMesh(new T.PlaneGeometry(), shader, 76);
  steam.raycast = () => {};
  steam.frustumCulled = false;
  root.add(steam);
  return (t, z) => { time.value = t; eyeZ.value = z; };
}

function lighting(root) {
  root.background = new T.Color(0x233656);
  root.fog = new T.FogExp2(0x364863, 0.017);
  const key = new T.DirectionalLight(0xbadaff, 2.65);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -17, right: 17, bottom: -17, top: 17, near: 1, far: 68 });
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.025;
  key.shadow.bias = -0.00025;
  const fill = new T.DirectionalLight(0xffbb84, 1.21);
  fill.position.set(-5, 3, 5);
  root.add(key, key.target, fill, new T.HemisphereLight(0xcfdeff, 0x976378, 1.1));
  return key;
}

export function buildExpress(root, kit, plan) {
  const phase = { value: 0 };
  const train = parts(root, kit, false, lacquer(kit, phase));
  for (const p of plan.platforms) {
    if (p.type === 'lift') continue;
    landing(train, p, plan.platforms);
    if (p.type !== 'walk' && p.type !== 'rope') carriage(train, p);
  }
  train.flush();
  const spans = trestle(root, kit), key = lighting(root), time = sky(root);
  const shore = landmarks(root, kit);
  const stage = plan.platforms.find(p => p.type === 'stage');
  const steam = stage && vapor(root, stage);
  function update(s, t, dt, p) {
    const { x, z } = p || plan.platforms[0];
    const distance = t * 18;
    if (time) time.value = t;
    steam?.(t, z);
    shore.position.z = z * 0.885 - 79;
    spans.position.z = distance - Math.round((distance - z) / 24) * 24;
    phase.value = spans.position.z;
    key.target.position.set(x, 5, z - 6);
    key.position.set(x + 15, 25, z - 25);
  }
  update(null, 0, 0);
  return { update };
}
