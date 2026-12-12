import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { paint, rng } from './proceduralTextures.js';

// Lantern Row. Painted plates are shared by all six plans. Static scenery is
// kept in world space; only the van, weather and pickups need independent poses.
const PI = Math.PI,
  half = PI / 2,
  ink = 0x080f1c,
  slate = 0x344354,
  tin = 0x82919a,
  brass = 0xc98d44,
  wine = 0x843328,
  ivory = 0xf6dfb4;
const library = new WeakMap();
function put(parent, object, x = 0, y = 0, z = 0, name = '') {
  object.position.set(x, y, z);
  object.name = name;
  parent.add(object);
  return object;
}
function radial(c, x, y, r, ...stops) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([at, col]) => g.addColorStop(at, col));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function band(c, x, y, w, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
}
function grain(c, w, h, r, amount) {
  const image = c.getImageData(0, 0, w, h),
    data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (r() - 0.5) * amount;
    for (let k = 0; k < 3; k++) data[i + k] += n;
  }
  c.putImageData(image, 0, 0);
}
function panorama(c, w, h) {
  const r = rng(754);
  band(c, 0, 0, w, h, '#030815', '#0d172d', '#1b3650', '#7495a2', '#dfaf7d');
  radial(c, 943, 300, 322, [0, '#fffada'], [0.18, '#97c6d9cd'], [1, '#5589ad00']);
  for (let i = 0; i < 320; i++) {
    c.fillStyle = '#fffbda6c';
    c.fillRect(r() * w, r() * 280, 1.4, 1.4);
  }
  // Far cut-paper skyline. Break the outlines into setbacks and antennae.
  for (const [level, color] of [
    [325, '#628499'],
    [371, '#3b586e'],
    [405, '#263f57'],
  ]) {
    for (let x = -15; x < w; ) {
      const a = 10 + r() * 39,
        y = level + r() * 86;
      c.fillStyle = color;
      c.fillRect(x, y, a, h - y);
      if (r() > 0.55) {
        c.fillRect(x + a * 0.17, y - 13, a * 0.66, 18);
        c.fillRect(x + a * 0.33, y - 21, a * 0.34, 14);
        c.fillRect(x + a / 2, y - 39, 1.2, 22);
      }
      for (let j = x + 3; j < x + a - 2; j += 5)
        for (let k = y + 4; k < h; k += 6)
          if (r() > 0.68) {
            c.fillStyle = r() < 0.2 ? '#ffcd7d' : '#e7e4ba70';
            c.fillRect(j, k, 1.8, 3);
          }
      x += a;
    }
  }
  band(c, 0, 371, w, 141, '#53749000', '#54778f');
  grain(c, w, h, r, 9);
}
function plates(kit) {
  if (library.has(kit)) return library.get(kit);
  const r = rng(401),
    basic = (map, opt = {}) => new T.MeshBasicMaterial({ map, ...opt });
  const add = { transparent: true, blending: T.AdditiveBlending, depthWrite: false };
  const sky = paint(2048, 512, panorama);
  sky.wrapT = T.ClampToEdgeWrapping;
  const asphalt = paint(
    512,
    512,
    (c, w, h) => {
      c.fillStyle = '#777777';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 600; i++) {
        const x = r() * w,
          y = r() * h,
          size = 6 + r() ** 3 * 90;
        radial(c, x, y, size, [0, r() < 0.5 ? '#00000091' : '#ffffff98'], [1, '#77777700']);
      }
      for (let i = 0; i < 4500; i++) {
        c.fillStyle = r() < 0.5 ? '#ffffff66' : '#00000077';
        c.fillRect(r() * w, r() * h, r() * 10, 0.7);
      }
      grain(c, w, h, r, 68);
    },
    true
  );
  asphalt.wrapS = asphalt.wrapT = T.MirroredRepeatWrapping;
  const halo = paint(128, 128, (c) =>
    radial(c, 64, 64, 64, [0, '#fff'], [0.11, '#ffffffcd'], [0.32, '#ffffff5d'], [1, '#ffffff00'])
  );
  const brick = paint(512, 512, (c) => {
    c.fillStyle = '#605865';
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 16)
      for (let x = y % 32 ? -24 : 0; x < 512; x += 48) {
        const l = 46 + r() * 29;
        c.fillStyle = `hsl(${r() * 22} 18% ${l}%)`;
        c.fillRect(x + 1, y + 1, 46, 14);
        c.fillStyle = '#fff4c537';
        c.fillRect(x + 1, y + 1, 46, 1);
        c.fillStyle = '#221e2f44';
        c.fillRect(x + 1, y + 13, 46, 2);
      }
    for (let i = 0; i < 180; i++) band(c, r() * 512, 0, r() * 14, r() * 380, '#0e122450', '#0a112000');
    grain(c, 512, 512, r, 30);
  });
  // Faded venetian blinds, uneven interiors and the black cross of the sash.
  const windows = [];
  for (let n = 0; n < 6; n++)
    windows.push(
      basic(
        paint(128, 192, (c) => {
          const warm = n < 2,
            dark = n >= 4;
          c.fillStyle = '#060a14';
          c.fillRect(0, 0, 128, 192);
          band(
            c,
            7,
            9,
            114,
            172,
            ...(warm
              ? ['#714027', '#ffc462', '#ffdf96', '#9a4f23']
              : dark
                ? ['#0b1425', '#2a4359', '#090d19']
                : ['#324b61', '#98bdbe', '#3e6074'])
          );
          c.fillStyle = '#0c152578';
          for (let i = 0; i < 8; i++) c.fillRect(r() * 120, 161 - r() * 23, 10, 39);
          for (let i = 0; i < (n % 2 ? 7 : 2); i++) c.fillRect(7, 9 + i * 9, 114, 6);
          c.fillStyle = '#06101b';
          for (const x of n % 2 ? [39, 83] : [60]) c.fillRect(x, 0, 6, 192);
          for (const y of n % 2 ? [58, 123] : [72]) c.fillRect(0, y, 128, 7);
          grain(c, 128, 192, r, 12);
        }),
        { color: n < 2 ? new T.Color(1.42, 1.22, 1.1) : 0xffffff }
      )
    );
  const claw = basic(
    paint(160, 160, (c) => {
      c.fillStyle = '#ffcd62';
      c.shadowColor = '#ffa321';
      c.shadowBlur = 10;
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(i * 32 + 12, 14 + Math.abs(i - 1) * 15);
        c.beginPath();
        c.moveTo(60, 0);
        c.quadraticCurveTo(8, 41, 0, 114);
        c.lineTo(13, 96);
        c.lineTo(12, 104);
        c.quadraticCurveTo(30, 46, 60, 0);
        c.fill();
        c.restore();
      }
    }),
    { transparent: true, depthWrite: false, color: new T.Color(1.9, 1.55, 1.1) }
  );
  const signage = new Map();
  function placard(text, style = 'neon') {
    const key = text + style,
      cream = style === 'dairy';
    if (!signage.has(key))
      signage.set(
        key,
        basic(
          paint(512, 192, (c) => {
            const vertical = style === 'blade',
              red = vertical || style === 'red';
            if (vertical) {
              c.translate(512, 0);
              c.rotate(half);
              c.scale(192 / 512, 512 / 192);
            }
            c.fillStyle = cream ? '#eedab1' : '#0f1422';
            c.fillRect(0, 0, 512, 192);
            c.strokeStyle = cream ? '#973e26' : red ? '#ff6043' : '#ffb13b';
            if (!cream) {
              c.shadowColor = c.strokeStyle;
              c.shadowBlur = 9;
            }
            c.lineWidth = 4;
            c.strokeRect(8, 8, 496, 176);
            c.lineWidth = 1.5;
            c.strokeRect(15, 15, 482, 162);
            c.fillStyle = cream ? '#872d20' : red ? '#ffab80' : '#fff0af';
            c.textAlign = 'center';
            if (cream) {
              c.font = 'italic 900 101px Georgia, serif';
              c.fillText(text, 256, 110, 440);
              c.font = 'bold 27px Georgia, serif';
              c.fillText('—  D A I R Y   •   1 9 2 6  —', 256, 153);
            } else if (vertical) {
              c.translate(256, 96);
              c.rotate(-half);
              c.scale(1.69, 1);
              c.font = '74px Impact, sans-serif';
              [...text].forEach((ch, i) => c.fillText(ch, 0, (i - (text.length - 1) / 2) * 84 + 26, 142));
            } else {
              c.font = '96px Impact, sans-serif';
              c.fillText(text, 256, 132, 431);
            }
            grain(c, 512, 192, r, 13);
          }),
          { color: cream ? 0xcfc2ae : new T.Color(1.58, 1.27, 1.15) }
        )
      );
    return signage.get(key);
  }
  const stock = {
    sky,
    asphalt,
    brick: new T.MeshLambertMaterial({ map: brick }),
    windows,
    claw,
    placard,
    halo,
    add,
    shine: basic(halo, add),
    shade: basic(halo, { transparent: true, depthWrite: false }),
    solid: new T.MeshLambertMaterial(),
    enamel: new T.MeshPhongMaterial({ shininess: 27, specular: 0x62697c }),
    lamp: basic(null, { color: new T.Color(2.6, 2.1, 1.6) }),
    flat: basic(null),
    cube: new T.BoxGeometry(),
    plane: new T.PlaneGeometry(),
    round: new RoundedBoxGeometry(1, 1, 1, 2, 0.13),
    drum: new T.CylinderGeometry(1, 1, 1, 16),
    orb: new T.SphereGeometry(1, 16, 10),
    cone: new T.CylinderGeometry(0.02, 1, 1, 16),
    openCone: new T.CylinderGeometry(0.02, 1, 1, 16, 1, true),
    taper: new T.CylinderGeometry(0.72, 1, 1, 16),
  };
  stock.brick.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vMapUv=uv*vec2(abs(normal.x)>.5?size.z:size.x,abs(normal.y)>.5?size.z:size.y)/6.;`
    );
  };
  stock.beam = basic(
    paint(16, 128, (c) => band(c, 0, 0, 16, 128, '#ffffff3e', '#ffffff0a', '#ffffff00')),
    { ...add, side: T.BackSide }
  );
  library.set(kit, stock);
  return stock;
}

// A matrix stack lets the same window and molding code dress all four faces.
// Instances share source geometry and materials, not per-route transforms.
function batch(root, p) {
  const draws = new Map(),
    dummy = new T.Object3D(),
    color = new T.Color();
  let frame = new T.Matrix4();
  function local(x, y, z, yaw, fn) {
    const old = frame;
    frame = old.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
    fn();
    frame = old;
  }
  function part(geom, mat, col, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (!draws.has(mat)) draws.set(mat, new Map());
    const bins = draws.get(mat);
    if (!bins.has(geom)) bins.set(geom, []);
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(rx, ry, rz, 'YXZ');
    dummy.updateMatrix();
    bins.get(geom).push([dummy.matrix.clone().premultiply(frame), col]);
  }
  const box = (col, x, y, z, w, h, d, mat = p.solid, rz = 0) =>
    part(p.cube, mat, col, x, y, z, w, h, d, 0, 0, rz);
  const disk = (col, x, y, z, r, h, d = r, mat = p.solid, geom = p.drum, rx = 0, rz = 0) =>
    part(geom, mat, col, x, y, z, r, h, d, rx, 0, rz);
  const pane = (mat, x, y, z, w, h, col = 0xffffff, rx = 0, ry = 0) =>
    part(p.plane, mat, col, x, y, z, w, h, 1, rx, ry);
  const pool = (col, x, y, z, w, d, mat = p.shine) => pane(mat, x, y, z, w, d, col, -half);
  function flush() {
    for (const [mat, bins] of draws)
      for (const [geom, list] of bins) {
        const mesh = new T.InstancedMesh(geom, mat, list.length);
        list.forEach(([transform, tint], i) => {
          mesh.setMatrixAt(i, transform);
          mesh.setColorAt(i, color.set(tint));
        });
        root.add(mesh);
      }
    draws.clear();
  }
  return { part, local, box, disk, pane, pool, flush };
}

// A camera-centred matte beyond the actual 3D towers. A reflection lookup into
// the same plate breaks up on the rippled tar, without a second scene render.
function night(root, p, plan) {
  const uniforms = { city: { value: p.sky }, noiseMap: { value: p.asphalt }, clock: { value: 0 } };
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 48, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 dir;
    void main(){dir=position;vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);gl_Position=q.xyww;}`,
      fragmentShader: `uniform sampler2D city,noiseMap; varying vec3 dir;
    void main(){vec3 v=normalize(dir);vec2 st=vec2(atan(v.x,-v.z)*.159155+.5,.14+v.y*1.05);
      vec3 col=texture2D(city,st).rgb;
      float d=distance(v,normalize(vec3(-.158,.285,-1.)));
      float cloud=texture2D(noiseMap,st*vec2(4.,4.)).r;
      col*=.57;col+=vec3(.49,.53,.49)*exp(-d*12.);
      col+=vec3(2.3,2.05,1.54)*(1.-smoothstep(.067,.068,d))*(cloud*.5+.7);
      col*=1.-.39*smoothstep(.57,.84,texture2D(noiseMap,st*vec2(2.,9.)).r);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  root.add(sky);
  const surface = paint(1024, 1024, (c, w, h) => {
    const r = rng(99);
    c.fillStyle = '#172332';
    c.fillRect(0, 0, w, h);
    c.scale(w / 72, h / 70);
    c.translate(36, -24);
    for (const x of [-5, 5, -21, 21]) {
      c.fillStyle = '#46535c';
      c.fillRect(x, 24, 0.13, 70);
      c.fillRect(x + 0.29, 24, 0.06, 70);
    }
    for (let z = 25; z < 94; z += 4) {
      c.fillStyle = '#806943';
      c.fillRect(0, z, 0.17, 2);
    }
    for (const z of [70, 89, 44])
      for (let x = -4; x < 4; x += 0.86) {
        c.fillStyle = '#53616b';
        c.fillRect(x, z, 0.44, 1.45);
      }
    for (let i = 0; i < 60; i++) {
      c.strokeStyle = '#060e1e';
      c.lineWidth = 0.04;
      c.beginPath();
      let x = r() * 71 - 35,
        z = 24 + r() * 70;
      c.moveTo(x, z);
      for (let n = 0; n < 11; n++) {
        x += r() - 0.4;
        z += r() - 0.37;
        c.lineTo(x, z);
      }
      c.stroke();
    }
    for (const b of plan.blocks) {
      c.fillStyle = '#050811ca';
      c.beginPath();
      const a = b.x - b.w / 2,
        e = b.z + b.d / 2;
      c.moveTo(a, e);
      c.lineTo(a + b.h * 0.76, e + b.h * 0.52);
      c.lineTo(a + b.w + b.h * 0.76, e + b.h * 0.52);
      c.lineTo(a + b.w + b.h * 0.76, e - b.d + b.h * 0.52);
      c.lineTo(a + b.w, e - b.d);
      c.fill();
      c.shadowColor = '#00030b';
      c.shadowBlur = 23;
      c.fillStyle = '#020713';
      c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
      c.shadowBlur = 0;
    }
    for (const x of [-18, 0, 18])
      for (const z of [33, 57, 73, 88]) {
        radial(c, x - 1, z, 7, [0, '#c38b48'], [0.58, '#b672324f'], [1, '#9b682000']);
      }
    for (const [x, z, r, col] of [
      [-6, 76, 3, '#e28e43'],
      [2, 69, 4, '#bc582e'],
      [-2, 69, 4, '#cf8544'],
      [0, 80, 4, '#7f2e25'],
    ]) {
      radial(c, x, z, r, [0, col], [1, col + '00']);
    }
    grain(c, w, h, r, 13);
  });
  uniforms.street = { value: surface };
  const wet = new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 wp;void main(){wp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `uniform sampler2D city,noiseMap,street; uniform float clock; varying vec3 wp;
      void main(){vec2 p=wp.xz;vec3 v=normalize(wp-cameraPosition);
      vec2 uv=p/8.;float n=texture2D(noiseMap,uv).r;
      float n2=texture2D(noiseMap,uv*vec2(2.,5.)+vec2(.0,clock*.017)).r;
      float wet=smoothstep(.44,.62,texture2D(noiseMap,uv*.53).r+.16*(n-.5)+.37*(texture2D(noiseMap,uv*.21).r-.5));
      float ripple=(n-.5)*.24+(n2-.5)*.39;
      vec2 st=vec2(atan(v.x,-v.z)*.159155+.5,.045-v.y*.69);
      st+=vec2(ripple*.056,ripple*.63);
      vec3 reflection=texture2D(city,st).rgb;
      vec3 col=texture2D(street,vec2((p.x+36.)/72.,1.-(p.y-24.)/70.)).rgb;
      if(wp.y>.1){col=vec3(.024,.043,.069);vec2 seam=abs(fract(p*vec2(.75,.3))-.5);
        col*=1.-.68*step(.488,max(seam.x,seam.y));}
      col*=.39+n*.73;col+=reflection*(.041+wet*.23)*(1.08+v.y);
      // Project each pendant lamp into the water with an elongated, broken
      // highlight along the reflected ray. Only the nearest column can glint.
      if(wp.y<.1){
        vec2 lightUV=p-v.xz*4.8/min(v.y,-.12);
        vec2 nearest=vec2(18.*clamp(round(lightUV.x/18.),-1.,1.),lightUV.y<45.?33.:lightUV.y<65.?57.:lightUV.y<81.?73.:88.);
        vec2 delta=nearest-p;
        vec2 along=normalize(v.xz+vec2(.0001));
        float axis=dot(delta,along);
        float crosswise=dot(delta,vec2(along.y,-along.x))+ripple*8.;
        float shine=exp(-crosswise*crosswise*.55)*exp(-abs(axis-5.)*.17)*smoothstep(-2.,2.,axis);
        col+=vec3(1.,.51,.18)*shine*(.04+wet)*n;
      }
      col+=vec3(.32,.54,.73)*pow(max(0.,dot(normalize(v+vec3(ripple,.0,.0)),normalize(vec3(-.25,-.32,-1.)))),65.)*(wet+.11)*n*.72;
      float fog=smoothstep(12.,80.,distance(wp,cameraPosition));
      gl_FragColor=vec4(mix(col,vec3(.044,.094,.153),fog),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  return { wet, clock: uniforms.clock };
}

function architecture(g, p, plan, wet, r) {
  const { box, local, pane, pool, disk } = g,
    factory = plan.map === 1;
  const stone = factory ? 0x637b85 : 0xb89571;
  pool(0xffffff, 0, 0, 59, 72, 70, wet);
  function scratches(y, width = 1, offset = 0) {
    pane(p.claw, offset, y, 0.14, width, width);
  }
  function sash(x, y, w, h, balcony = false) {
    const n = r(),
      k = (n < 0.39 ? 0 : n < 0.58 ? 2 : 4) + (factory ? 1 : Math.floor(r() * 2));
    box(ink, x, y, 0, w + 0.12, h + 0.12, 0.12);
    pane(p.windows[k], x, y, 0.069, w, h);
    box(stone, x, y - h / 2 - 0.055, 0.035, w + 0.27, 0.12, 0.24);
    box(slate, x, y + h / 2 + 0.065, 0.045, w + 0.22, 0.125, 0.18);
    if (k < 2) pane(p.shine, x, y, 0.095, w * 2, h * 1.6, 0x904216);
    if (balcony) {
      const bot = y - h / 2;
      for (const a of [0, 0.16, 0.66]) box(ink, x, bot + a, 0.22, w + 0.28, 0.048, 0.045);
      for (let j = 0; j <= 9; j++)
        box(ink, x + (j / 9 - 0.5) * (w + 0.22), bot + 0.32, 0.22, 0.031, 0.66, 0.033);
      for (const s of [-1, 1]) box(slate, x + s * w * 0.42, bot - 0.2, 0.09, 0.08, 0.28, 0.16);
    }
  }
  function escape(h) {
    box(ink, 0, h / 2, 0.014, 1.66, h - 0.54, 0.09);
    for (const s of [-1, 1]) {
      box(0xe4a451, s * 0.55, h / 2, 0.218, 0.088, h, 0.098);
      for (let y = 0.4; y < h; y += 1) box(ink, s * 0.55, y, 0.11, 0.14, 0.12, 0.23);
      box(ink, s * 0.95, 2.38, 0.13, 0.22, 0.58, 0.28);
      box(0xffcf73, s * 0.95, 2.38, 0.285, 0.145, 0.45, 0.06, p.lamp);
      pane(p.shine, s * 0.95, 2.38, 0.34, 2, 2, 0xff983a);
    }
    for (let y = 0.24; y < h; y += 0.31) box(tin, 0, y, 0.211, 1.12, 0.071, 0.091);
    for (const y of [0.76, 1.38, 2, 2.62])
      for (const s of [-1, 1]) box(0xffb946, s * 0.155, y, 0.272, 0.39, 0.066, 0.028, p.lamp, -s * 0.59);
    scratches(1.33, 0.79, 1.06);
    pool(0xffb54c, 0, 0.014, 0.85, 3.8, 2.3);
  }
  function facade(length, h, ladder) {
    const floors = Math.max(1, Math.floor((h - 0.7) / 2.45)),
      fh = (h - 0.6) / floors;
    const count = Math.max(1, Math.floor(length / (factory ? 3.5 : 2.55))),
      bay = (length - 0.4) / count;
    for (let i = 0; i < count; i++) {
      const x = bay * (i - (count - 1) / 2);
      if (ladder && Math.abs(x) < 1.9) continue;
      for (let f = 0; f < floors; f++)
        sash(x, fh * (f + 0.53), bay * 0.62, Math.min(2.07, fh * 0.62), !factory || f % 2 === 1);
    }
    for (const s of [-1, 1]) {
      const x = s * (length * 0.5 - 0.24);
      box(stone, x, (h - 0.44) / 2, 0.01, 0.26, h - 0.44, 0.17);
      box(slate, x, h - 0.55, 0.056, 0.4, 0.32, 0.2);
      box(ink, x, 0.3, 0.012, 0.44, 0.6, 0.22);
      if (factory) for (let y = 0.8; y < h - 0.5; y += 0.62) box(tin, x, y, 0.094, 0.1, 0.07, 0.046);
    }
    for (let x = -length * 0.5 + 0.32; x < length * 0.5; x += 0.5)
      box(stone, x, h - 0.34, 0.06, 0.153, 0.176, 0.21);
    if (ladder) escape(h);
    else {
      box(ink, 0, 1.16, 0.094, 0.98, 1.13, 0.06);
      scratches(1.14, 1.02);
    }
  }
  for (const b of plan.blocks) {
    const { x, z, w, d, h, type } = b;
    local(x, 0, z, 0, () => {
      const faces = (fn) => {
        for (let i = 0; i < 4; i++)
          local(Math.sin(i * half) * (w / 2), 0, Math.cos(i * half) * (d / 2), i * half, () =>
            fn(i % 2 ? d : w, i)
          );
      };
      if (type === 'roof') {
        const brick = factory ? (r() > 0.5 ? 0x7d8c99 : 0x79696b) : r() > 0.5 ? 0xa66052 : 0x835350;
        box(brick, 0, h / 2 - 0.04, 0, w, h - 0.08, d, p.brick);
        box(slate, 0, 0.14, 0, w + 0.1, 0.28, d + 0.1);
        box(ink, 0, h - 0.37, 0, w + 0.11, 0.48, d + 0.11);
        box(stone, 0, h - 0.53, 0, w + 0.2, 0.08, d + 0.2);
        box(stone, 0, h - 0.116, 0, w + 0.29, 0.224, d + 0.29);
        box(0x9caab5, 0, h - 0.176, 0, w + 0.34, 0.049, d + 0.34);
        pool(0xffffff, 0, h, 0, w - 0.21, d - 0.21, wet);
        faces((length, i) => facade(length, h, b.ladder && i === 0));
        for (const s of [-1, 1]) {
          box(tin, s * (w / 2 - 0.21), h - 0.018, 0, 0.065, 0.044, d - 0.34);
          box(tin, 0, h - 0.018, s * (d / 2 - 0.21), w - 0.34, 0.044, 0.065);
        }
        if (b.ladder) {
          for (const s of [-1, 1])
            box(0xf7b645, s * 0.56, h - 0.012, d / 2 - 0.28, 0.095, 0.03, 0.69, p.lamp);
          pool(0xffa53a, 0, h + 0.012, d / 2 - 0.7, 3, 1.35);
        }
      } else if (type === 'crate') {
        box(0x704126, 0, h / 2, 0, w, h, d);
        faces((len) => {
          for (const y of [0.11, h - 0.11]) box(0xb8834e, 0, y, 0, len, 0.16, 0.069);
          for (const s of [-1, 1]) {
            box(0x3e4148, s * (len * 0.5 - 0.19), h / 2, 0, 0.12, h, 0.1);
            box(
              0xa67246,
              s * len * 0.21,
              h / 2,
              0.012,
              Math.hypot(len * 0.44, h - 0.28),
              0.125,
              0.056,
              p.solid,
              s * Math.atan2(h - 0.28, len * 0.44)
            );
          }
          scratches(0.53, 0.69);
        });
        for (let i = 0; i < 5; i++) box(0xbd8d54, 0, h - 0.018, (d * (i - 2)) / 5, w, 0.04, d * 0.19);
      } else if (type === 'awning') {
        box(0x1d2c3c, 0, h / 2 - 0.055, 0, w, h - 0.11, d);
        faces((len, i) => {
          for (let y = 0.18; y < h - 0.34; y += 0.19) box(0x425263, 0, y, 0, len - 0.22, 0.052, 0.059);
          for (const s of [-1, 1]) box(ink, s * (len / 2 - 0.08), h / 2, 0, 0.16, h, 0.13);
          if (i % 2 === 0)
            pane(p.placard(factory ? 'FREIGHT' : 'PRESS', 'red'), 0, h - 0.78, 0.067, len * 0.61, 0.62);
          scratches(0.59, 0.79);
        });
        for (let i = 0; i < 11; i++) {
          const col = i % 2 === 0 ? (factory ? 0x38435a : wine) : 0xc69a66;
          box(col, ((w + 0.24) * (i - 5)) / 11, h - 0.128, 0, (w + 0.24) / 11, 0.256, d + 0.24);
        }
      } else {
        const duct = type === 'duct';
        box(duct ? 0x566579 : 0x96594b, 0, h / 2, 0, w, h, d, duct ? p.solid : p.brick);
        for (let y = 0.34; y < h - 0.5; y += 1.2) box(ink, 0, y, 0, w + 0.075, 0.1, d + 0.075);
        box(tin, 0, h - 0.16, 0, w + 0.15, 0.31, d + 0.15);
        for (let i = 0; i < 14; i++)
          box(ink, 0, h - 0.028, (i - 6.5) * d * 0.068, w - 0.25, 0.056, d * 0.054);
        faces((len) => {
          if (duct)
            for (let y = h - 1.6; y < h - 0.4; y += 0.15) box(ink, 0, y, 0.025, len - 0.43, 0.093, 0.132);
          scratches(1.36, 1.1);
        });
      }
    });
  }
  for (const { x, z1, z2, y } of plan.ropes) {
    const mid = (z1 + z2) / 2;
    disk(0xbf803d, x, y - 0.066, mid, 0.076, z1 - z2, 0.076, p.solid, p.drum, half);
    box(0xffbf55, x, y - 0.01, mid, 0.057, 0.024, z1 - z2, p.lamp);
    for (let z = z2 + 0.2; z < z1; z += 0.36)
      disk(ink, x, y - 0.064, z, 0.081, 0.047, 0.081, p.solid, p.drum, half);
    for (const [z, s] of [
      [z1, 1],
      [z2, -1],
    ]) {
      box(ink, x, y - 0.56, z + s * 0.85, 0.35, 0.37, 1.92);
      for (let i = 0; i < 6; i++) box(i % 2 ? ink : 0xe6a13b, x, y - 0.12 - i * 0.105, z, 0.48, 0.105, 0.39);
      for (const a of [-1, 1]) {
        box(0xffc56a, x + a * 0.22, y - 0.126, z, 0.123, 0.19, 0.42, p.lamp);
        pane(p.shine, x + a * 0.22, y - 0.1, z + 0.23, 1.1, 1.1, 0xffad43);
      }
    }
  }
}

function skylight(root, p, { x, y, z }) {
  const base = put(root, new T.Group(), x, y, z, 'skylight');
  const { box, pool, flush } = batch(base, p);
  box(ink, 0, 0.021, 0, 3.03, 0.04, 3.65);
  box(0xfaa043, 0, 0.048, 0, 2.56, 0.027, 3.12, p.lamp);
  for (let i = -2; i <= 2; i++) box(slate, i * 0.64, 0.075, 0, 0.08, 0.08, 3.25);
  for (let i = -3; i <= 3; i++) box(slate, 0, 0.076, i * 0.52, 2.7, 0.08, 0.082);
  for (const s of [-1, 1]) {
    box(brass, s * 1.39, 0.06, 0, 0.16, 0.12, 3.53);
    box(brass, 0, 0.06, s * 1.7, 2.92, 0.12, 0.15);
    for (let i = -3; i <= 3; i++) box(ink, s * 1.39, 0.113, i * 0.49, 0.067, 0.028, 0.067);
  }
  pool(0xff9a32, 0, 0.15, 0, 6.6, 6.6);
  flush();
  put(base, new T.PointLight(0xffac5b, 5, 4), 0, 0.22, 0);
}

function blocksBeyond(root, g, p, plan, r) {
  const { box, local, pane, pool, disk } = g,
    stacks = [];
  function tower(x, h) {
    local(x, h, -2.5, 0, () => {
      for (const s of [-1, 1]) for (const a of [-1, 1]) box(ink, s * 1.25, 1.67, a * 1.25, 0.17, 3.55, 0.17);
      for (const s of [-1, 1]) box(ink, 0, 1.47, 1.25, 0.11, 3.86, 0.11, p.solid, s * 0.7);
      disk(0x754339, 0, 5.37, 0, 2.1, 4.32);
      disk(ink, 0, 8.15, 0, 2.35, 1.5, 2.35, p.solid, p.cone);
      for (let y = 3.24; y < 7.7; y += 1.04) disk(ink, 0, y, 0, 2.154, 0.12);
      for (const s of [-1, 1]) box(ink, s * 0.35, 4.3, 2.15, 0.048, 8.6, 0.05);
      for (let y = 0; y < 8.6; y += 0.38) box(slate, 0, y, 2.15, 0.74, 0.051, 0.056);
    });
  }
  function stack(x, y, z) {
    disk(0x392c35, x, y + 5, z, 1.03, 10, 0.98, p.solid, p.taper);
    for (let i = 0; i < 3; i++) disk(i === 1 ? ivory : wine, x, y + 8.8 + i * 0.56, z, 0.84, 0.56);
    disk(ink, x, y + 10.3, z, 0.94, 0.33);
    stacks.push([x, y + 10.4, z]);
  }
  function crown(x, y, z, w) {
    for (let i = 0; i < 4; i++) {
      const a = w * (1 - 0.18 * i);
      box(0x17293b, x, y + 1.62 * i, z, a, 2.03, a);
      box(0xffbf60, x, y + 0.55 + 1.62 * i, z, a + 0.12, 0.091, a + 0.12, p.lamp);
    }
    box(ink, x, y + 9, z, 0.22, 9, 0.22);
    box(0xf85636, x, y + 13.5, z, 0.29, 0.45, 0.29, p.lamp);
  }
  const brand = plan.map ? ['STEAM', 'IRON', 'NIGHT', 'DOCKS'] : ['HOTEL', 'ROXY', 'CLUB', 'BANK'];
  for (let side = 0; side < 4; side++) {
    const yaw = side * half;
    local(-Math.sin(yaw) * 34.8, 0, 59.5 - Math.cos(yaw) * 33.4, yaw, () => {
      for (let i = -3; i <= 3; i++) {
        const x = i * 10.6,
          h = side === 0 && Math.abs(i) <= 1 ? 8 + r() * 4 : 14 + r() * 16;
        local(x, 0, -r() * 1.7, 0, () => {
          box(i % 2 ? 0x674552 : 0x455468, 0, h / 2, -4.5, 10.48, h, 9, p.brick);
          box(ink, 0, h - 0.3, -4.5, 10.7, 0.6, 9.34);
          box(tin, 0, h - 0.13, -4.5, 10.8, 0.12, 9.52);
          for (let j = -2; j <= 2; j++) {
            box(i % 2 ? slate : ink, j * 2.08, h * 0.51, 0.01, 0.37, h * 0.98, 0.31);
            if (i % 2 === 0) box(0xba864c, j * 2.08, h - 2, 0.2, 0.08, 4.4, 0.09, p.flat);
          }
          for (let floor = 1.69; floor < h - 1; floor += 2.8) {
            box(slate, 0, floor - 1.11, 0.03, 10.5, 0.15, 0.3);
            for (let j = 0; j < 4; j++) {
              const n = r();
              pane(
                p.windows[(n < 0.32 ? 0 : n < 0.49 ? 2 : 4) + (i % 2 === 0 ? 0 : 1)],
                (j - 1.5) * 2.09,
                floor,
                0.026,
                1.29,
                1.88
              );
            }
          }
          if ((i + side) % 3 === 0) tower(0.65, h);
          if ((i + side) % 3 === 1 && side !== 0) crown(0, h, -4.6, 6.8);
          if (i === -2 || i === 2) {
            const tx = i > 0 ? -3 : 3;
            box(ink, tx, 8, 0.35, 2.29, 7.79, 0.65);
            pane(p.placard(brand[(side + (i > 0 ? 1 : 0)) % 4], 'blade'), tx, 8, 0.69, 2.18, 7.64);
            pane(p.shine, tx, 8, 0.73, 8, 14, 0xb13922);
            pool(0xbb311e, tx, 0.02, 3.5, 4, 9);
          }
          if (i === 0) {
            const text = (
              plan.map ? ['FOUNDRY', 'MALT', 'PIER 9', 'STEEL'] : ['REGENT', 'SAVOY', 'DAIRY', 'BANK']
            )[side];
            pane(p.placard(text, side % 2 ? 'neon' : 'red'), 0, h - 2, 0.28, 9.5, 3.4);
            pane(p.shine, 0, h - 2, 0.32, 17, 9, 0x922b14);
          }
        });
      }
    });
  }
  for (const x of [-36, -20, 4, 19, 34]) {
    const y = 20 + r() * 12;
    if (plan.map || x > 25) stack(x, y - 1, 8);
    else crown(x, y, 7, 9);
    box(0x122336, x, y / 2, 7, 11, y, 11);
    for (let row = 8; row < y - 1; row += 2.6)
      for (let k = -3; k < 3; k++)
        if (r() > 0.46) pane(p.windows[r() > 0.5 ? 0 : 3], x + 0.71 + 1.42 * k, row, 12.57, 0.72, 1.48);
    for (let j = -3; j <= 3; j++) box(0x4b657d, x + j * 1.42, y * 0.56, 12.58, 0.2, y * 0.88, 0.24);
  }
  // Sagging overhead power cables carry the practical lights. No lamp posts
  // inside the collision bounds, and the lowest point is above the route.
  for (const z of [33, 57, 73, 88]) {
    // Keep pendants above the orbit boom at full jump height on both towers.
    const floor = z === 73 ? 15.5 : 17.6;
    for (let i = -12; i < 12; i++) {
      const x = 3 * i + 1.5,
        dy = x * 0.019;
      for (const y of [0, 0.28])
        box(
          ink,
          x,
          floor + x * x * 0.0032 + y,
          z,
          Math.hypot(3, dy) + 0.01,
          0.035,
          0.038,
          p.solid,
          Math.atan2(dy, 3)
        );
    }
    for (const x of [-18, 0, 18]) {
      const y = floor + x * x * 0.0032;
      box(ink, x, y - 0.5, z, 0.06, 1, 0.06);
      disk(ink, x, y - 1, z, 0.55, 0.42, 0.55, p.solid, p.cone);
      disk(0xffcc79, x, y - 1.22, z, 0.44, 0.077, 0.44, p.lamp);
      pane(p.shine, x, y - 1.23, z + 0.09, 4, 4, 0xffac47);
      disk(0xe5ab6a, x, (y - 1.23) / 2, z, 4.34, y - 1.23, 4.34, p.beam, p.openCone);
    }
  }
  return stacks;
}

function weather(root, p, r, stacks) {
  const coords = [],
    speed = [];
  for (let i = 0; i < 2200; i++) {
    const x = r() * 52 - 26,
      z = r() * 52 - 26,
      y = r() * 25;
    // Both endpoints must wrap together, even as the lens crosses a tile.
    coords.push(x, y, z, x, y, z);
    const v = 11 + r() * 8;
    speed.push(v, -v);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  geometry.setAttribute('speed', new T.Float32BufferAttribute(speed, 1));
  const clock = { value: 0 };
  const streaks = new T.LineSegments(
    geometry,
    new T.ShaderMaterial({
      uniforms: { clock },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float clock;attribute float speed;varying float fade;
      void main(){vec3 v=position;
        v.y=mod(v.y-clock*abs(speed),25.)-1.+min(0.,speed)*.021;
        v.xz=mod(v.xz-cameraPosition.xz+vec2(clock*2.7,.6*clock)+26.,52.)-26.+cameraPosition.xz;
        if(speed<0.)v.xz+=vec2(.052,.019);
        vec4 mv=viewMatrix*vec4(v,1.);fade=smoothstep(1.6,4.,-mv.z)*(1.-smoothstep(8.,23.,-mv.z));
        gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying float fade;void main(){gl_FragColor=vec4(.45,.65,.82,.16*fade);}`,
    })
  );
  streaks.frustumCulled = false;
  streaks.name = 'rain';
  root.add(streaks);
  // One billboard batch for the stack plumes. Fade at the ends of the loop
  // rather than popping the largest puff back to the mouth of a stack.
  const smoke = new T.ShaderMaterial({
    uniforms: { clock, noiseMap: { value: p.asphalt } },
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float clock; varying vec2 st;varying float age;
      void main(){
        age=mod(clock*.53+float(gl_InstanceID),9.);
        vec3 world=instanceMatrix[3].xyz+vec3(pow(age,1.43)*.73,age*.97,sin(age)*.32);
        vec4 mv=viewMatrix*vec4(world,1.);
        mv.xy+=position.xy*(3.28+age*1.25);
        gl_Position=projectionMatrix*mv;
        st=uv;
      }`,
    fragmentShader: `uniform sampler2D noiseMap;varying vec2 st;varying float age;
      void main(){float n=texture2D(noiseMap,st*.83+vec2(age*.053,-age*.027)).r;
        float opacity=(1.-smoothstep(.06,.51,distance(st,vec2(.5))+.22*(n-.5)))*(1.-smoothstep(3.,9.,age));
        gl_FragColor=vec4(mix(vec3(.016,.03,.052),vec3(.11,.145,.18),n),opacity*.61);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const plumes = new T.InstancedMesh(p.plane, smoke, stacks.length * 9);
  stacks.forEach(([x, y, z], i) => {
    const matrix = new T.Matrix4().makeTranslation(x, y, z);
    for (let j = 0; j < 9; j++) plumes.setMatrixAt(i * 9 + j, matrix);
  });
  plumes.frustumCulled = false;
  root.add(plumes);
  return (t) => {
    clock.value = t;
  };
}

function delivery(root, p) {
  const van = put(root, new T.Group(), 0, 0, 85, 'delivery');
  const { box, part, pane, pool, disk, local, flush } = batch(van, p);
  const red = 0x9b3024,
    cream = 0xf5dfb2,
    chrome = 0xb9c2c1;
  const shell = (c, x, y, z, w, h, d) => part(p.round, p.enamel, c, x, y, z, w, h, d);
  const wheelArch = new T.TorusGeometry(0.798, 0.115, 7, 24, PI);
  pool(0x02050a, 0, 0.012, 0, 7, 16, p.shade);
  box(ink, 0, 0.69, 0, 3.04, 0.43, 9.37);
  shell(cream, 0, 2.38, -1.92, 3.76, 3.09, 5.98);
  shell(red, 0, 1.14, -1.92, 3.82, 0.81, 6.03);
  shell(0xdac6a0, 0, 3.84, -1.92, 3.85, 0.29, 5.98);
  shell(red, 0, 1.47, 2.1, 3.42, 1.38, 2.26);
  shell(cream, 0, 2.57, 2.09, 3.28, 1.72, 2.1);
  shell(0x14283a, 0, 2.72, 2.18, 3.309, 1.09, 2.04);
  shell(cream, 0, 3.41, 2.15, 3.5, 0.34, 2.36);
  shell(red, 0, 1.57, 3.75, 2.21, 1.25, 2.12);
  shell(cream, 0, 2.05, 3.79, 2.23, 0.32, 2.04);
  shell(chrome, 0, 1.46, 4.728, 1.62, 1.21, 0.19);
  shell(ink, 0, 1.46, 4.799, 1.46, 1.09, 0.11);
  for (let i = -6; i <= 6; i++) box(chrome, 0.1 * i, 1.44, 4.87, 0.041, 1.02, 0.04, p.enamel);
  for (const z of [-4.88, 4.875]) shell(chrome, 0, 0.627, z, 3.87, 0.22, 0.24);
  box(cream, 0, 2.7, 3.22, 0.076, 1.1, 0.08);
  pane(p.placard('Velvet', 'dairy'), 0, 2.78, -4.931, 2.94, 1.064, 0xffffff, 0, PI);
  for (const s of [-1, 1]) {
    box(cream, s * 1.52, 2.73, 3.1, 0.16, 1.15, 0.22);
    box(cream, s * 1.66, 2.71, 1.85, 0.075, 1.13, 0.089);
    box(chrome, s * 1.76, 2.51, 2.97, 0.41, 0.035, 0.038);
    shell(ink, s * 1.932, 2.67, 2.98, 0.123, 0.36, 0.25);
    box(chrome, s * 1.723, 1.92, 1.57, 0.061, 0.079, 0.35, p.enamel);
    box(ink, s * 1.707, 0.686, 2.08, 0.54, 0.145, 2.21);
    for (let i = 0; i < 5; i++) box(ink, s * 1.112, 1.77, 3.43 + i * 0.13, 0.058, 0.332, 0.062);
    for (const z of [-3.23, 3.86]) {
      const cx = s * 1.767;
      disk(ink, cx, 0.71, z, 0.71, 0.402, 0.71, p.solid, p.drum, 0, half);
      disk(0xd5bd98, cx + s * 0.203, 0.71, z, 0.568, 0.021, 0.568, p.solid, p.drum, 0, half);
      disk(red, cx + s * 0.216, 0.71, z, 0.442, 0.036, 0.442, p.enamel, p.drum, 0, half);
      disk(chrome, cx + s * 0.233, 0.71, z, 0.268, 0.078, 0.268, p.enamel, p.drum, 0, half);
      part(wheelArch, p.enamel, red, s * 1.863, 0.72, z, 1, 1, 1.28, 0, s * half);
      pool(ink, cx, 0.015, z, 1.58, 2.62, p.shade);
    }
    shell(red, s * 1.386, 1.28, 3.85, 0.84, 0.59, 1.91);
    disk(chrome, s * 1.34, 1.58, 4.685, 0.291, 0.32, 0.291, p.enamel, p.drum, half);
    disk(0xffdf96, s * 1.34, 1.58, 4.86, 0.237, 0.064, 0.237, p.lamp, p.drum, half);
    pane(p.shine, s * 1.34, 1.58, 4.945, 2.43, 2.43, 0xffcb76);
    pool(0xf7ba66, s * 1.34, 0.017, 6.18, 2, 4.05);
    for (const y of [1.71, 1.85, 3.51]) box(red, 1.88 * s, y, -1.92, 0.025, y === 1.85 ? 0.12 : 0.045, 5.42);
    local(s * 1.886, 2.71, -1.94, s * half, () => pane(p.placard('Velvet', 'dairy'), 0, 0, 0.01, 4.1, 1.42));
    box(slate, s * 1.483, 2.34, -4.876, 0.088, 2.55, 0.09);
    for (const y of [1.59, 3.16]) box(chrome, s * 1.38, y, -4.944, 0.45, 0.12, 0.089);
    box(ink, s * 0.18, 1.86, -4.917, 0.08, 0.36, 0.116);
    disk(0xff3820, s * 1.54, 1.076, -4.914, 0.143, 0.1, 0.143, p.lamp, p.drum, half);
    pane(p.shine, s * 1.54, 1.076, -4.981, 1.52, 1.52, 0xff3620, 0, PI);
    pool(0xed2f18, s * 1.54, 0.013, -5.56, 1.18, 3.25);
  }
  box(ink, 0, 2.37, -4.953, 0.024, 2.78, 0.023);
  for (let i = -2; i <= 2; i++) box(0xffb255, i * 0.62, 3.765, -4.917, 0.194, 0.083, 0.045, p.lamp);
  flush();
  return van;
}

// A fox in a double-breasted duster, framed by the pawn booth's red tube.
function fence(g, p) {
  const { local, disk, part, box, pane, pool } = g;
  const fur = 0xc4723d,
    coat = 0xa37447,
    leather = 0x331d1d;
  const ball = (col, x, y, z, w, h, d, rz = 0, mat = p.solid) =>
    part(p.orb, mat, col, x, y, z, w, h, d, 0, 0, rz);
  local(-6, 0, 76, 0, () => {
    pool(ink, 0, 0.014, 0, 3.7, 2.82, p.shade);
    box(0x412b27, 0, 0.828, 0.503, 1.94, 0.131, 0.654);
    box(brass, 0, 0.843, 0.836, 1.94, 0.032, 0.03);
    box(wine, 0, 0.45, 0.69, 1.6, 0.69, 0.067);
    box(ink, 0, 2.76, -0.44, 2.31, 0.831, 0.12);
    pane(p.placard('PAWN', 'red'), 0, 2.76, -0.364, 2.22, 0.785);
    pane(p.shine, 0, 2.76, -0.27, 4.73, 2.31, 0xc3361a);
    disk(coat, 0, 0.834, 0, 0.423, 0.96, 0.29, p.solid, p.taper);
    ball(coat, 0, 1.214, 0, 0.464, 0.297, 0.276);
    box(leather, 0, 1.003, 0.223, 0.62, 0.086, 0.055);
    box(brass, 0, 1.003, 0.261, 0.158, 0.092, 0.03);
    box(0x621619, 0, 1.286, 0.274, 0.087, 0.33, 0.045);
    ball(fur, 0, 1.715, 0.041, 0.356, 0.309, 0.313);
    for (const s of [-1, 1]) {
      box(ink, s * 0.84, 1.465, -0.426, 0.064, 2.901, 0.074);
      box(leather, s * 0.78, 0.41, 0.718, 0.097, 0.822, 0.094);
      box(ink, s * 0.166, 0.229, 0, 0.168, 0.455, 0.14);
      ball(leather, s * 0.166, 0.086, 0.059, 0.128, 0.082, 0.18);
      ball(coat, s * 0.406, 1.183, 0.123, 0.134, 0.325, 0.144, s * 0.29);
      ball(leather, s * 0.413, 1.017, 0.392, 0.105, 0.094, 0.224);
      box(0xd7ac70, s * 0.161, 1.34, 0.278, 0.148, 0.428, 0.079, p.solid, -s * 0.59);
      for (const y of [1.14, 1.28]) ball(brass, s * 0.092, y, 0.336, 0.026, 0.026, 0.02);
      part(p.cone, p.solid, leather, s * 0.285, 1.982, 0.002, 0.131, 0.478, 0.116, 0, 0, -s * 0.36);
      part(p.cone, p.solid, fur, s * 0.285, 1.984, 0.057, 0.086, 0.379, 0.076, 0, 0, -s * 0.36);
      ball(ivory, s * 0.202, 1.62, 0.212, 0.158, 0.09, 0.127, s * 0.49);
      ball(ink, s * 0.144, 1.761, 0.303, 0.099, 0.063, 0.043, s * 0.17);
      ball(0xffcb71, s * 0.137, 1.753, 0.337, 0.069, 0.032, 0.02, s * 0.19, p.flat);
      ball(ink, s * 0.134, 1.753, 0.354, 0.017, 0.031, 0.01);
      box(leather, s * 0.14, 1.818, 0.34, 0.201, 0.045, 0.04, p.solid, s * 0.29);
      ball(ivory, s * 0.064, 1.618, 0.364, 0.103, 0.071, 0.128);
      for (let j = 0; j < 3; j++)
        box(0xd6c6a9, s * 0.219, 1.619 + j * 0.029, 0.345, 0.216, 0.008, 0.009, p.solid, s * (j - 1) * 0.178);
      disk(ink, s * 0.789, 0.948, 0.561, 0.124, 0.091);
      disk(0xffbc56, s * 0.789, 1.138, 0.561, 0.079, 0.33, 0.079, p.lamp);
      disk(leather, s * 0.789, 1.357, 0.561, 0.18, 0.161, 0.18, p.solid, p.cone);
      pane(p.shine, s * 0.789, 1.138, 0.665, 1.18, 1.18, 0xffa43e);
    }
    ball(ink, 0, 1.661, 0.483, 0.071, 0.044, 0.054);
    disk(leather, 0, 1.921, -0.003, 0.511, 0.054, 0.394, p.solid, p.drum, 0.095, -0.087);
    disk(0x50342b, 0, 2.034, -0.01, 0.316, 0.256, 0.256, p.solid, p.taper, 0.095, -0.087);
    disk(wine, 0, 1.98, -0.004, 0.321, 0.079, 0.263, p.solid, p.drum, 0.095, -0.087);
    box(brass, 0.206, 1.955, 0.218, 0.088, 0.066, 0.029);
    for (let j = 0; j < 3; j++)
      box(j === 1 ? ivory : 0x58473b, -0.201, 0.921 + j * 0.044, 0.52, 0.345, 0.043, 0.245);
    for (let j = 0; j < 3; j++) disk(brass, 0.111 + j * 0.109, 0.946, 0.548, 0.055, 0.103);
    pool(0xc96a25, 0, 0.016, 0.9, 2.5, 2.8);
  });
}

function pickups(root, p, plan) {
  // Single turned profile per bottle. The paint bands follow profile knots,
  // not world height, so the narrow folded cap gets a crisp red rim.
  const profile = [
    [0, -0.2],
    [0.139, -0.2],
    [0.157, -0.177],
    [0.157, -0.064],
    [0.157, 0.081],
    [0.157, 0.162],
    [0.144, 0.2],
    [0.098, 0.259],
    [0.091, 0.342],
    [0.105, 0.349],
    [0.105, 0.403],
    [0.093, 0.415],
    [0, 0.415],
  ];
  const shape = new T.LatheGeometry(
    profile.map((point) => new T.Vector2(...point)),
    20
  );
  const label = paint(192, 192, (c) => {
    band(c, 0, 0, 192, 192, '#fffae5', '#fffbdc', '#ddd7bd');
    c.fillStyle = '#ab281d';
    c.fillRect(0, 0, 192, 54);
    c.fillRect(0, 128, 192, 16);
    c.fillStyle = '#fff9de';
    c.translate(96, 136);
    c.rotate(PI / 4);
    c.fillRect(-6, -6, 12, 12);
  });
  const bottle = new T.Group();
  put(
    bottle,
    new T.Mesh(shape, new T.MeshBasicMaterial({ map: label, color: new T.Color(1.7, 1.48, 1.2) }))
  ).rotation.y = PI;
  put(
    bottle,
    new T.Mesh(p.plane, new T.MeshBasicMaterial({ map: p.halo, color: 0xffc64a, ...p.add })),
    0,
    0.08,
    -0.08
  ).scale.setScalar(1.47);
  const bottles = plan.milk.map(({ x, y, z }, i) => put(root, bottle.clone(), x, y + 0.56, z, `milk:${i}`));
  return (s, t, camera) =>
    bottles.forEach((v, i) => {
      v.visible = !s.streetTaken?.includes(i);
      v.position.y = plan.milk[i].y + 0.56 + 0.075 * Math.sin(i + 3 * t);
      if (camera) v.rotation.y = Math.atan2(camera.x - v.position.x, camera.z - v.position.z);
    });
}

export function buildDistrict(root, kit, plan) {
  const p = plates(kit),
    r = rng(652 + plan.map);
  root.background = new T.Color(0x26405b);
  root.fog = new T.FogExp2(plan.map ? 0x304c5d : 0x2d4664, 0.0157);
  put(root, new T.HemisphereLight(0xc2dcff, 0x684d50, 1.19));
  put(root, new T.DirectionalLight(0x91ceff, 2.44), -14, 18, -16);
  put(root, new T.DirectionalLight(0xffc185, 1.22), 8, 5, 4);
  put(root, new T.PointLight(0xffaa56, 23, 9), -1, 4.75, 72.9);
  put(root, new T.PointLight(0xffb053, 3.1, 4), -6.57, 1.7, 77.13);
  const { wet, clock } = night(root, p, plan);
  const g = batch(put(root, new T.Group(), 0, 0, 0, 'architecture'), p);
  architecture(g, p, plan, wet, r);
  const stacks = blocksBeyond(root, g, p, plan, r);
  fence(g, p);
  g.flush();
  skylight(root, p, plan.hatch);
  const van = delivery(root, p),
    milk = pickups(root, p, plan),
    rain = weather(root, p, r, stacks);
  const bounds = new T.Box3(new T.Vector3(-2.04, 0, 79.97), new T.Vector3(2.04, 4.06, 90.05));
  const ray = new T.Ray(),
    hit = new T.Vector3(),
    eye = new T.Vector3();
  return {
    update(s, t, dt, player, camera) {
      clock.value = t;
      rain(t);
      milk(s, t, camera);
      van.visible = true;
      if (camera && player) {
        eye.set(player.x, (player.y || 0) + 1.08, player.z);
        ray.origin.copy(eye);
        ray.direction.subVectors(camera, eye).normalize();
        if (ray.intersectBox(bounds, hit) && eye.distanceToSquared(hit) < eye.distanceToSquared(camera))
          van.visible = false;
      }
    },
  };
}
