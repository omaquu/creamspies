import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Vesper faces +Z. One set of geometry per kit, not six copies across the routes.
const costumes = new WeakMap();
const ink = 0x170f20, sable = 0x3f1e25, russet = 0xce5022, copper = 0xfc852b,
  cream = 0xffe6bc, bone = 0xd4ac89, coat = 0x304662, lapel = 0x587a90,
  felt = 0x273148, claret = 0x9d1832, gold = 0xf2ab40, shine = 0xffea95;
const sides = [-1, 1];

function joint(parent, name, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  node.name = name;
  parent.add(node);
  return node;
}

// Wrapped cross sections with a shared seam so the ink hull doesn't split.
function skin(rows, count, point) {
  const positions = [], indices = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < count; i++) {
      positions.push(...point(j, i * Math.PI * 2 / count));
      if (j === 0) continue;
      const a = (j - 1) * count + i, b = (j - 1) * count + (i + 1) % count;
      indices.push(a, b, a + count, b, b + count, a + count);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// [height, width radius, depth radius, forward, sideways]
function loft(rows, count = 20) {
  return skin(rows.length, count, (j, a) => {
    const [y, w, d, z = 0, x = 0] = rows[j];
    return [x + w * Math.sin(a), y, z + d * Math.cos(a)];
  });
}

// [x, y, z, stroke radius, optional depth]. Keep the broad side facing the viewer.
function stroke(rows, count = 10) {
  const path = new T.CatmullRomCurve3(rows.map(([x, y, z]) => new T.Vector3(x, y, z)));
  const frames = [];
  const n = (rows.length - 1) * 3;
  for (let j = 0; j <= n; j++) {
    const i = Math.min(rows.length - 2, Math.floor(j / 3));
    const a = rows[i], b = rows[i + 1], mix = (x, y) => T.MathUtils.lerp(x, y, j / 3 - i);
    const t = path.getTangent(j / n), u = new T.Vector3(t.y, -t.x, 0).normalize();
    const v = new T.Vector3().crossVectors(u, t);
    frames.push([path.getPoint(j / n), u.multiplyScalar(mix(a[3], b[3])), v.multiplyScalar(mix(a[4] ?? a[3], b[4] ?? b[3]))]);
  }
  return skin(frames.length, count, (j, a) => {
    const [p, u, v] = frames[j];
    return p.clone().addScaledVector(u, Math.sin(a)).addScaledVector(v, Math.cos(a)).toArray();
  });
}

function oval(x, y, z, w, h, d, tilt = 0) {
  return new T.SphereGeometry(1, 14, 9).scale(w, h, d).rotateZ(tilt).translate(x, y, z);
}

// Batch dyed parts by joint and line weight. Fine facial lines don't need their own hulls.
function tailor(kit) {
  const batches = new Map();
  function dye(joint, color, shape, width = 0) {
    // At most one outlined and one unlined batch per joint.
    if (width) width = joint.name.startsWith('paw:') ? .005 : .0075;
    shape.deleteAttribute('uv');
    const rgb = new T.Color(color), paint = new Float32Array(shape.attributes.position.count * 3);
    for (let i = 0; i < paint.length; i += 3) rgb.toArray(paint, i);
    shape.setAttribute('color', new T.BufferAttribute(paint, 3));
    if (!batches.has(joint)) batches.set(joint, new Map());
    const parts = batches.get(joint);
    if (!parts.has(width)) parts.set(width, []);
    parts.get(width).push(shape);
  }
  // Cut a facing from angular 3D pattern pieces, then pipe its edge.
  function panel(node, color, points, trim = ink, radius = .006) {
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
    shape.setIndex(T.ShapeUtils.triangulateShape(points.map(([x, y]) => new T.Vector2(x, y)), []).flat());
    shape.computeVertexNormals();
    dye(node, color, shape);
    if (radius) points.forEach((p, i) => dye(node, trim, stroke([[...p, radius], [...points[(i + 1) % points.length], radius]], 6)));
  }
  function finish() {
    for (const [node, parts] of batches) {
      for (const [width, shapes] of parts) {
        const mat = kit.toon(0xffffff, { vertexColors: true, bands: 3, rim: width > .006 });
        const mesh = new T.Mesh(mergeGeometries(shapes), mat);
        node.add(mesh);
        if (width) kit.ink(mesh, width);
      }
    }
  }
  return { dye, panel, finish };
}

function face(head, { dye, panel }) {
  const blink = joint(head, 'lids', 0, .027, 0);
  const gaze = joint(blink, 'gaze');
  dye(head, russet, loft([
    [-.263, 0, 0, .06], [-.232, .143, .166, .046], [-.152, .267, .238, .024],
    [-.069, .341, .281], [.04, .331, .294], [.15, .306, .256], [.235, .231, .194], [.263, 0, 0],
  ], 32), .009);
  // Tapered lower jaw, long bridge, and the dark crescent of a one-sided smile.
  dye(head, bone, oval(0, -.177, .243, .147, .076, .173), .0045);
  dye(head, copper, loft([
    [-.124, 0, 0, .322], [-.1, .128, .125, .313], [-.051, .114, .14, .319],
    [-.009, .076, .117, .279], [.06, .048, .083, .222], [.084, 0, 0, .202],
  ]));
  for (const s of sides) {
    const line = (node, color, rows, width) => dye(node, color, stroke(rows.map(([x, ...r]) => [s * x, ...r])), width);
    // Swept cheek ruff with a pair of angular locks at the silhouette.
    line(head, russet, [[.18,-.087,.053,.08],[.304,-.057,.069,.10,.138],[.417,.014,.026,0]], .009);
    line(head, bone, [[.103,-.2,.111,.052],[.248,-.155,.125,.089,.111],[.374,-.104,.053,0]], .0045);
    line(head, cream, [[.03,-.176,.214,.054],[.172,-.136,.222,.082,.084],[.288,-.084,.174,.075,.088],[.421,-.049,.087,0]], .0045);
    line(head, cream, [[.007,-.126,.367,.065,.09],[.086,-.125,.36,.069,.095],[.164,-.119,.303,.045,.054],[.23,-.098,.213,0]]);
    line(head, ink, [[0,-.179,.437,.005],[.066,-.184,.424,.006],[.131,-.167,.426,.007],[.17,-.15+s*.007,.393,.006],[.211,-.13+s*.014,.328,0]]);
    for (let i = 0; i < 3; i++) {
      dye(head, sable, oval(s * (.09 + .018 * i), -.117 - (i % 2) * .012, .456 - i * .013, .005, .004, .004));
      line(head, sable, [[.13,-.122-i*.01,.379,.0025],[.222,-.11-i*.026,.343,.0029],[.333+i*.021,-.085-i*.047,.278,0]]);
    }
    // Hooded almond eyes: the outer corners wrap back round the skull.
    line(head, sable, [[.04,.02,.287,0],[.124,.043,.272,.076,.033],[.208,.062,.22,.061,.03],[.286,.102,.164,0]]);
    line(blink, ink, [[.045,-.012,.309,0],[.115,-.004,.306,.054,.024],[.186,.011,.274,.048,.025],[.263,.059,.216,0]]);
    line(blink, cream, [[.057,-.012,.323,0],[.115,-.007,.32,.042,.022],[.177,.006,.292,.039,.022],[.236,.042,.252,0]]);
    dye(gaze, ink, oval(s*.13, 0, .339, .041, .043, .015));
    dye(gaze, 0xf59a1d, oval(s*.13, -.003, .345, .035, .036, .015));
    dye(gaze, ink, oval(s*.128, .002, .358, .019, .035, .009));
    dye(gaze, 0xffffff, oval(s*.128-.011, .016, .368, .009, .009, .005));
    line(blink, ink, [[.044,-.009,.318,.001],[.107,.03,.353,.009],[.174,.044,.319,.01],[.265,.065,.209,0]]);
    line(head, sable, [[.138,-.036,.291,0],[.188,-.029,.263,.004],[.239,-.002,.225,0]]);
    line(head, ink, [[.031,.066,.311,0],[.067,.078,.319,.018,.013],[.176,.12 + s*.017,.27,.022,.021],[.231,.12 + s*.012,.215,.013],[.279,.093,.162,0]]);
    const ear = joint(head, `ear:${s}`, s * .235, .115, -.083);
    line(ear, sable, [[0,0,0,.089],[.076,.124,0,.113,.078],[.152,.282,-.016,.071,.04],[.196,.397,-.032,0]], .009);
    line(ear, copper, [[.048,.097,.046,.066,.04],[.115,.177,.054,.08,.019],[.186,.345,.001,0]]);
    line(ear, 0x9a3e3a, [[.069,.126,.075,.042,.009],[.118,.185,.071,.05,.009],[.178,.3,.03,0]]);
    line(ear, cream, [[.081,.126,.081,.039,.023],[.133,.164,.079,.023],[.159,.216,.062,0]]);
  }
  dye(head, ink, loft([[-.125,0,0,.478],[-.103,.046,.043,.47],[-.066,.077,.055,.468],[-.047,.062,.043,.465],[-.04,0,0,.465]], 18), .0045);
  dye(head, 0x868193, oval(-.022,-.055,.511,.022,.006,.005,.12));
  // Small ivory tooth on the high side of the smirk.
  panel(head, cream, [[.118,-.172,.427],[.145,-.161,.419],[.139,-.192,.405]], ink, .002);
}

function fedora(head, { dye, panel }) {
  const hat = joint(head, 'fedora', 0, .197, -.012);
  hat.rotation.set(.066, -.1, -.081);
  const brim = [[0,0],[.78,0],[.99,.008],[1,.023],[.98,.036],[.72,.038],[0,.04]];
  dye(hat, felt, skin(brim.length, 48, (j, a) => {
    const [r, h] = brim[j], x = r * Math.sin(a), z = r * Math.cos(a);
    return [x*.509, h + .061*x*x - .031*z*z, z*.405];
  }), .009);
  const crown = [[0,0,0],[.019,.31,.267],[.109,.317,.252],[.19,.281,.227],[.211,.258,.212],[.218,.218,.173],[.177,.151,.093],[.171,0,0]];
  dye(hat, felt, skin(crown.length, 36, (j, a) => {
    const [h, w, d] = crown[j], x = Math.sin(a), z = Math.cos(a);
    const tuck = Math.max(0, 1 - 4 * Math.abs(Math.abs(x) - .59)) * Math.max(0, z);
    return [w*x, h + .016*z, d*z - tuck * Math.max(0, h - .09) * .66];
  }), .009);
  dye(hat, claret, loft([[.042,.32,.272],[.052,.324,.274],[.114,.324,.258],[.119,.314,.252]], 36), .0045);
  panel(hat, gold, [[.148,.116,.242],[.184,.08,.225],[.216,.115,.201],[.185,.054,.227]], ink, .003);
  dye(hat, shine, oval(.183,.096,.226,.012,.012,.011));
}

function trench(chest, { dye, panel }) {
  dye(chest, coat, loft([
    [.266,0,0],[.274,.388,.251,-.064],[.32,.391,.254,-.057],[.914,.286,.203],
    [1.207,.357,.251],[1.333,.427,.233],[1.39,.347,.19],[1.437,.121,.133],[1.47,0,0],
  ], 26), .009);
  dye(chest, cream, oval(0,1.435,0,.166,.193,.165));
  panel(chest, cream, [[-.134,1.439,.231],[.134,1.439,.231],[0,1.095,.274]]);
  panel(chest, claret, [[-.014,1.344,.255],[-.051,1.167,.277],[0,1.097,.286],[.051,1.167,.277],[.014,1.344,.255]]);
  panel(chest, claret, [[-.054,1.409,.248],[.054,1.409,.248],[.023,1.342,.266],[-.023,1.342,.266]]);
  dye(chest, gold, stroke([[-.059,1.243,.278,.01],[.058,1.268,.278,.01]]), .0045);
  dye(chest, shine, oval(.045,1.265,.279,.017,.017,.016));
  dye(chest, felt, loft([[.921,.307,.232],[1.012,.308,.231]]), .009);
  panel(chest, gold, [[-.061,.928,.242],[.061,.928,.242],[.061,1.002,.242],[-.061,1.002,.242]]);
  for (const s of sides) {
    const cut = (color, pts) => panel(chest, color, pts.map(([x,y,z]) => [s*x,y,z]));
    cut(coat, [[.105,1.413,.103],[.343,1.559,.017],[.294,1.303,.196],[.201,1.247,.228]]);
    cut(lapel, [[.147,1.468,.197],[.31,1.315,.201],[.216,1.307,.248],[.302,1.264,.219],[.009,1.045,.266]]);
    dye(chest, 0xa2bac3, stroke([[s*.144,1.45,.205,.003],[s*.077,1.249,.256,.004],[s*.017,1.072,.272,0]]));
    for (let i = 0; i < 2; i++) {
      dye(chest, gold, oval(s*.133,1.057+i*.108,.233+i*.013,.023,.023,.013), .0045);
    }
    dye(chest, felt, oval(s*.166,.268,.003,.121,.258,.133), .009);
    dye(chest, ink, oval(s*.17,.084,.093,.139,.083,.223), .009);
    dye(chest, coat, stroke([[s*.24,1.309,0,.089],[s*.404,1.27,.048,.143],[s*.49,1.055,.105,.127],[s*.457,.988,.156,.108]], 16), .009);
    const paw = joint(chest, `paw:${s}`, s*.457, 1.014, .129);
    dye(paw, coat, loft([[-.081,0,0],[-.052,.13,.129],[.144,.121,.121],[.287,.107,.099],[.3,0,0]], 16).rotateX(Math.PI/2), .009);
    dye(paw, lapel, loft([[.179,.128,.126],[.25,.126,.123]], 16).rotateX(Math.PI/2), .009);
    dye(paw, gold, oval(s*.078,.095,.212,.025,.02,.025), .0045);
    dye(paw, sable, oval(0,-.008,.348,.108,.089,.115), .009);
    dye(paw, sable, oval(-s*.079,.023,.382,.047,.045,.079,-s*.42), .0045);
    for (let i = -1; i <= 1; i++) {
      dye(paw, sable, oval(.058*i,-.028,.432-.017*i*i,.036,.055,.067), .0045);
    }
  }
}

function sculpt(kit) {
  const root = new T.Group(), chest = joint(root, 'trench'), head = joint(chest, 'head', 0, 1.732, .057);
  const tail = joint(root, 'tail', -.172, .65, -.19);
  const brush = tailor(kit);
  brush.dye(tail, russet, stroke([[0,0,0,.057],[-.36,-.122,-.074,.133],[-.773,-.015,-.062,.193],[-.95,.244,.034,.173],[-.961,.433,.076,.043]], 16), .009);
  brush.dye(tail, cream, stroke([[-.898,.105,0,.084],[-.944,.253,.034,.181],[-.985,.451,.08,.114],[-1.137,.646,.077,0]], 16), .009);
  trench(chest, brush);
  face(head, brush);
  fedora(head, brush);
  brush.finish();
  return root;
}

export function createVesper(kit) {
  if (!costumes.has(kit)) costumes.set(kit, sculpt(kit));
  const root = costumes.get(kit).clone(), get = (name) => root.getObjectByName(name);
  const head = get('head'), trench = get('trench'), lids = get('lids'), gaze = get('gaze'),
    tail = get('tail'), left = get('ear:1'), right = get('ear:-1');
  const paw = get('paw:1');
  let lastEvent = 0, paidAt = -Infinity;
  function update(s, t, dt, player, camera) {
    // The host retains recent events across many frames; ignore duplicate snapshots.
    if (s.serial < lastEvent) {
      lastEvent = 0;
      paidAt = -Infinity;
    }
    if (s.events) for (const event of s.events) {
      if (event.id > lastEvent) {
        if (event.type === 'buy') paidAt = t;
        lastEvent = event.id;
      }
    }
    const age = t - paidAt;
    const offer = age > 0 && age < .96 ? Math.sin(Math.PI * age / .96) : 0;
    const nod = age > 0 && age < .61 ? Math.sin(Math.PI * age / .61) ** 2 : 0;
    paw.rotation.set(-.83 * offer, -.2 * offer, 1.14 * offer, 'YXZ');
    const near = (p) => p && Math.hypot(p.x - root.position.x, p.z - root.position.z) < 4;
    // A close lens gets eye contact. On the street, follow the approaching customer instead.
    const close = near(camera) && camera.z > root.position.z;
    const target = close ? camera : near(player) ? player : null;
    const angle = target ? Math.atan2(target.x - root.position.x, Math.max(.25, target.z - root.position.z)) : .23 * Math.sin(t * .81);
    const yaw = T.MathUtils.clamp(angle, -.76, .76);
    const breath = Math.sin(t * 2.26);
    trench.scale.y = 1 + .0045 * breath;
    head.rotation.y = T.MathUtils.damp(head.rotation.y, .81 * yaw, 7, dt);
    head.rotation.x = -.019 + .014 * breath + .145 * nod;
    head.rotation.z = .034 + .021 * Math.sin(t * 1.33);
    gaze.position.x = T.MathUtils.clamp((yaw - head.rotation.y) * .069, -.012, .012)
      + .006 * Math.tanh(6 * Math.sin(t * 2.1));
    lids.scale.y = Math.min(1, .055 + Math.abs((t + .42) % 4.1 - 2) * 13);
    const flick = Math.sin(2.42 * t) ** 13;
    left.rotation.z = -.04 - .1 * flick - .11 * nod;
    right.rotation.z = .069 + .12 * Math.cos(1.44 * t) ** 15;
    tail.rotation.z = -.14 + .115 * Math.sin(t * 1.81);
    tail.rotation.y = .17 * Math.cos(t * 1.44);
  }
  return { root, update };
}
