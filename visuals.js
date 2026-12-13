import * as T from 'three';
import { dressWaiter } from './ensemble.js';
import { porterCoat } from './trainArt.js';
import { createActor, createRat, createDrone, strideLength } from './actors.js';
import { districtPlan } from './street.js';
import { tools } from './proceduralModels.js';
import { rng, paint } from './proceduralTextures.js';
const V = T.Vector3,
  up = new V(0, 1, 0),
  tmp = new V(),
  pt = new V(),
  ang = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const names = ['Roxie', 'Agent Tux', 'Ginger'],
  colors = ['#ff9bb3', '#a0e9fa', '#ffb049'];
export function visuals(scene, kit, layout) {
  const { put, group, mesh, ball, pipe, cyl, hoop, box, lit, glow, sign } = tools(kit),
    { toon, fx } = kit;
  const players = new Map(),
    dogs = [],
    rats = [],
    drones = [],
    active = new Map(),
    pool = Array.from({ length: 8 }, () => []),
    catPool = [[], [], []];
  const matte = new T.MeshBasicMaterial({
    color: 0x061124,
    map: kit.textures.halo,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const shadow = (g, r) => {
    const s = mesh(g, new T.PlaneGeometry(r, r), matte, 0, 0.026, 0, 0);
    s.rotation.x = -Math.PI / 2;
    return s;
  };
  const prints = [],
    pad = new T.PlaneGeometry(0.38, 0.41),
    wet = paint(96, 96, (c) => {
      function drop(x, y, w, h, ang) {
        c.beginPath();
        c.ellipse(x, y, w, h, ang, 0, Math.PI * 2);
        c.fillStyle = '#2488b6';
        c.fill();
        c.strokeStyle = '#7edcff';
        c.lineWidth = 3;
        c.stroke();
        c.beginPath();
        c.ellipse(x - 2, y - h * 0.51, w * 0.42, h * 0.21, ang, 0, Math.PI * 2);
        c.fillStyle = '#ddffff';
        c.fill();
      }
      drop(48, 64, 26, 19, 0);
      for (const s of [-1, 1]) {
        drop(48 + s * 11, 21, 8, 13, s * 0.23);
        drop(48 + s * 31, 34, 7, 10, s * 0.42);
      }
    });
  function pawprint() {
    const m = mesh(
      scene,
      pad,
      new T.MeshBasicMaterial({ map: wet, transparent: true, depthWrite: false }),
      0,
      0,
      0,
      0
    );
    m.name = 'pawprint';
    return m;
  }
  function operator(kind) {
    const root = group(scene),
      actor = put(root, createActor(kind, kit)),
      shade = shadow(root, 1.58),
      carton = group(root);
    carton.name = 'carton';
    box(carton, 0xc28341, 0, 0.57, 0, 1.27, 1.14, 1.2, 0.022);
    box(carton, 0xffcf81, 0, 0.58, 0, 0.18, 1.18, 1.22, 0.004);
    for (const s of [-1, 1]) {
      box(carton, 0x151828, 0, 0.79, s * 0.613, 0.72, 0.125, 0.027, 0.008);
      sign(carton, 'MILK', 0, 0.42, s * 0.617, 0.72, 0.28, '#462718', '#e8bd75').rotation.y =
        s < 0 ? Math.PI : 0;
    }
    const badge = paint(320, 80, (c) => {
      c.fillStyle = '#061320db';
      c.beginPath();
      c.roundRect(2, 2, 316, 76, 19);
      c.fill();
      c.strokeStyle = colors[kind];
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = colors[kind];
      c.textAlign = 'center';
      c.font = '46px Impact, sans-serif';
      c.fillText(names[kind].toUpperCase(), 160, 59);
    });
    const name = put(
      root,
      new T.Sprite(new T.SpriteMaterial({ map: badge, transparent: true, depthWrite: false })),
      0,
      2.38,
      0
    );
    name.scale.set(1.43, 0.36, 1);
    return { root, actor, shade, carton, kind, name, motion: {} };
  }
  // The number of shadow-casting lights is part of Three's program key. Keep it
  // fixed even in the lobby; dormant slots skip shadow renders entirely.
  const bright = [],
    spots = Array.from({ length: 3 }, () => {
      const light = put(scene, new T.SpotLight(0xffdf8a, 0, 9, 0.4, 0.46, 1.55), 0, -1, 0);
      light.castShadow = true;
      light.shadow.autoUpdate = false;
      light.shadow.mapSize.set(512, 512);
      light.shadow.normalBias = 0.026;
      light.shadow.bias = -0.0002;
      light.shadow.camera.near = 0.15;
      light.target = group(scene, 0, -1, 1);
      return light;
    });
  function lightNearest() {
    bright.sort((a, b) => a.distance - b.distance);
    spots.forEach((light, i) => {
      const dog = bright[i];
      light.shadow.autoUpdate = !!dog;
      light.intensity = dog ? 62 : 0;
      if (!dog) return;
      light.color.set(dog.hot ? 0xff542d : 0xffdf8a);
      light.angle = dog.raised ? 0.245 : 0.4;
      dog.lamp.getWorldPosition(light.position);
      dog.lamp.getWorldDirection(tmp);
      light.target.position.copy(light.position).add(tmp);
    });
  }
  function trim(list, count) {
    for (let i = count; i < list.length; i++) {
      list[i].root.visible = false;
      list[i].root.userData.fresh = false;
    }
  }
  function dog() {
    const root = group(scene),
      actor = put(root, createActor(3, kit)),
      lamp = group(root, -0.48, 1.28, 0.63);
    shadow(root, 1.91);
    const volume = new T.CylinderGeometry(0.076, 3.05, 7.6, 28, 1, true)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, 3.8);
    const beam = mesh(lamp, volume, fx.cone, 0, 0, 0, 0);
    glow(lamp, 0xffdf8c, 0, 0, 0.09, 0.79, 0.87);
    const yarn = group(root);
    for (let i = 0; i < 7; i++) {
      const loop = hoop(yarn, 0xff4779, 0, 0.44 + i * 0.116, 0, 0.62, 0.045, 0.009);
      loop.rotation.set(Math.PI / 2 + Math.sin(i) * 0.27, Math.sin(i * 3) * 0.28, i * 0.27);
    }
    const mark = put(
      root,
      new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false })),
      0,
      2.98,
      0
    );
    mark.scale.set(0.73, 0.88, 1);
    const snore = group(root);
    snore.name = 'snore';
    for (let i = 0; i < 3; i++)
      put(snore, new T.Sprite(new T.SpriteMaterial({ map: marks[2], depthWrite: false })));
    return { root, actor, lamp, yarn, mark, beam, snore };
  }
  const marks = ['!', '?', 'Z'].map((m, i) =>
    paint(96, 128, (c) => {
      c.font = 'italic 100px Impact, sans-serif';
      c.lineWidth = 10;
      c.strokeStyle = '#151628';
      c.textAlign = 'center';
      c.strokeText(m, 46, 103);
      c.fillStyle = ['#ff4048', '#ffe279', '#8af1dd'][i];
      c.fillText(m, 46, 103);
    })
  );
  const squeak = paint(240, 88, (c) => {
    c.font = 'italic 900 51px Impact, sans-serif';
    c.textAlign = 'center';
    c.lineWidth = 12;
    c.lineJoin = 'round';
    c.strokeStyle = '#37193e';
    c.strokeText('SQUEAK!', 120, 65, 215);
    c.fillStyle = '#ffae40';
    c.fillText('SQUEAK!', 120, 65, 215);
  });
  function drone() {
    const root = group(scene),
      pose = createDrone(root, kit);
    const cone = mesh(
      root,
      new T.CylinderGeometry(0.149, 2.6, 1, 48, 1, true).translate(0, -0.5, 0),
      fx.cone,
      0,
      0,
      0,
      0
    );
    cone.name = 'drone-beam';
    const footprint = group(root),
      edge = hoop(footprint, lit(0xff902e, 1.35), 0, 0, 0, 2.58, 0.018);
    edge.rotation.x = Math.PI / 2;
    mesh(
      footprint,
      new T.CircleGeometry(2.59, 48),
      new T.MeshBasicMaterial({
        color: 0xff982f,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      0,
      0,
      0,
      0
    ).rotation.x = -Math.PI / 2;
    const scan = hoop(footprint, lit(0xffce68), 0, 0.005, 0, 2.58, 0.011);
    scan.rotation.x = Math.PI / 2;
    const flare = glow(root, 0xffb72e, 0, -0.39, 0, 1.7, 0.74);
    return { root, pose, cone, footprint, scan, flare };
  }
  function rat() {
    const root = group(scene),
      pose = createRat(root, kit),
      call = put(root, new T.Sprite(new T.SpriteMaterial({ map: squeak, depthWrite: false })), 0, 0.94, 0);
    call.name = 'squeak';
    shadow(root, 1.05);
    for (const x of [-0.104, 0.104])
      glow(root.getObjectByName('rat-eyes'), 0xff240a, x, 0.04, 0.22, 0.31, 0.64);
    return { root, pose, call };
  }
  function follow(root, p, dt, local) {
    tmp.set(p.x, p.y || 0, p.z);
    const snap = root.position.distanceTo(tmp) > 3 || root.userData.fresh !== true;
    root.userData.fresh = true;
    const alpha = 1 - Math.exp(-dt * (local ? 39 : 19));
    root.position.lerp(tmp, snap ? 1 : alpha);
    root.rotation.y += ang(root.rotation.y, Math.PI - p.yaw) * (snap || local ? 1 : alpha);
    return snap;
  }
  // State belongs to the displayed player, not the simulation. Advance a
  // shared footfall clock by rendered travel (also works on interpolated peers).
  function animate(view, p, st, dt, t, aim, snap) {
    const { actor, root, name, shade } = view;
    const m = view.motion;
    const dx = root.position.x - m.x,
      dz = root.position.z - m.z;
    const distance = snap ? 0 : Math.hypot(dx, dz);
    const vy = p.vy || 0;
    const airborne =
      !p.climbing &&
      !p.rope &&
      !p.zip &&
      ((p.outside && p.grounded === false) || Math.abs(vy) > 0.01 || (!snap && m.vy > 0 && p.y > m.y));
    const blend = (from, to, rate = 15) => (snap ? to : T.MathUtils.damp(from, to, rate, dt));
    if (snap) {
      m.cycle = m.turn = m.land = m.accel = m.speed = 0;
      m.climbCycle = m.impact = m.recovery = 0;
      m.dirZ = 1;
      m.dirX = 0;
      m.sink = +!!p.crouch;
    }
    const speed = blend(m.speed, +(!!p.moving && !p.climbing && !p.zip), 11);
    m.accel = blend(m.accel, snap || !dt ? 0 : (speed - m.speed) / (dt * 8));
    m.speed = speed;
    m.moving = blend(m.moving, +(!!p.moving && !p.climbing && !p.zip), 18);
    // Ease both ends of a change in posture, but never stick through a vent.
    m.sink = p.inVent ? 1 : T.MathUtils.clamp(m.sink + dt * (p.crouch ? 4 : -4), 0, 1);
    m.crouch = T.MathUtils.smoothstep(m.sink, 0, 1);
    m.rope = blend(m.rope, +!!p.rope);
    m.climbing = blend(m.climbing, +!!p.climbing);
    m.shadow = blend(m.shadow, +!!p.shadow);
    m.hack = blend(m.hack, +(p.hack > 0));
    m.scout = blend(m.scout, +(p.scout > 0));
    m.aim = blend(m.aim, +aim, 23);
    m.jump = blend(m.jump, +airborne, airborne ? 21 : 47);
    if (!snap && m.flying && !airborne) {
      m.impact = T.MathUtils.clamp(-m.vy / 7, 0, 1);
      m.recovery = 0;
    }
    if (airborne) m.impact = 0;
    // Smooth compression peaking just after impact, followed by a slower rebound.
    m.recovery += dt * 17;
    m.land = m.impact * m.recovery * Math.exp(1 - m.recovery);
    m.flying = airborne;
    m.vy = vy;
    m.pounce = blend(m.pounce || 0, +!!p.pounce, 28);
    m.flightPhase = T.MathUtils.clamp((1 - vy / (p.pounce ? 7.55 : 8.05)) * 0.5, 0, 1);
    m.windup = blend(m.windup || 0, p.windup ? 1 - p.windup / 0.17 : 0, 32);
    if (p.climbing && !snap) m.climbCycle += (root.position.y - m.y) / 1.2;
    if (!airborne && !p.climbing && !p.zip) m.cycle += distance / strideLength(m.crouch, m.rope);
    if (distance > 0.00001) {
      const direction = Math.atan2(dx, dz) - root.rotation.y;
      m.dirZ = blend(m.dirZ, Math.cos(direction), 19);
      m.dirX = blend(m.dirX, Math.sin(direction), 19);
    }
    let turn = Math.atan2(m.dirX, Math.abs(m.dirZ) + 0.02) * (m.dirZ < -0.12 ? -1 : 1) * speed;
    let approach = 0;
    if (p.rope) turn = Math.round(root.rotation.y / Math.PI) * Math.PI - root.rotation.y;
    if (p.climbing && !p.back && Number.isInteger(p.wall)) {
      const wall = districtPlan(st.map, st.route).blocks[p.wall];
      if (wall) {
        const x = wall.x - p.x,
          z = wall.z - p.z;
        // The collision shell accepts a range of grab distances. Place only
        // the rendered body at arm's length from the closest face.
        const side = Math.abs(x) - wall.w / 2,
          end = Math.abs(z) - wall.d / 2;
        approach = Math.max(side, end) - 0.45;
        turn = (side > end ? (Math.sign(x) * Math.PI) / 2 : z < 0 ? Math.PI : 0) - root.rotation.y;
      }
    }
    if (!snap && (p.climbing || p.rope)) m.turn += ang(root.rotation.y, m.lastYaw);
    m.lastYaw = root.rotation.y;
    m.turn += ang(m.turn, turn) * blend(0, 1, 16);
    m.approach = blend(m.approach, approach, 22);
    actor.position.set(Math.sin(m.turn) * m.approach, 0, Math.cos(m.turn) * m.approach);
    actor.rotation.y = m.turn;
    m.forward = m.dirZ * Math.cos(m.turn) + m.dirX * Math.sin(m.turn);
    m.sideways = T.MathUtils.clamp(m.dirX * Math.cos(m.turn) - m.dirZ * Math.sin(m.turn), -0.34, 0.34);
    m.look = -0.58 * Math.sin(m.turn) * (1 - m.climbing);
    m.x = root.position.x;
    m.y = root.position.y;
    m.z = root.position.z;
    m.voice = p.voice;
    name.position.y = 2.43 - 0.98 * m.crouch;
    shade.visible = !p.zip && !p.rope && !p.climbing && !airborne;
    shade.scale.y = 1 + m.crouch * 0.48;
    actor.userData.pose(t, m);
  }
  function makeEffect(kind) {
    const g = group(scene),
      rand = rng(kind * 619 + 9);
    let line,
      orb,
      fog = [];
    if (kind === 0 || kind === 7) {
      line = cyl(
        scene,
        kind === 0 ? lit(0xff1025, 3) : 0xa2c8ce,
        0,
        0,
        0,
        kind === 0 ? 0.013 : 0.025,
        1,
        0,
        7
      );
      orb = ball(g, kind === 0 ? lit(0xff1025, 6) : 0x6daabb, 0, 0, 0, 0.088, 0);
      glow(g, kind === 0 ? 0xff1133 : 0x2be9ff, 0, 0, 0, 0.8);
      if (kind === 7)
        for (let i = 0; i < 3; i++) {
          pipe(
            g,
            0xabbccb,
            [
              [0, 0, 0],
              [0.22, 0.18, 0],
              [0.28, 0.09, 0],
            ],
            0.04
          ).rotation.y = i * 2.094;
        }
    }
    if (kind === 3) {
      g.name = 'dream';
      const star = paint(64, 64, (c) => {
        c.beginPath();
        c.moveTo(32, 0);
        for (let i = 0; i < 4; i++) {
          c.quadraticCurveTo(35, 29, 64, 32);
          c.translate(32, 32);
          c.rotate(Math.PI / 2);
          c.translate(-32, -32);
        }
        c.fillStyle = '#ffedb9';
        c.fill();
      });
      for (let j = 0; j < 14; j++)
        put(g, new T.Sprite(new T.SpriteMaterial({ map: j % 4 ? star : marks[2], depthWrite: false })));
    }
    if (kind === 1 || kind === 5) {
      orb = ball(g, kind === 1 ? 0xff3388 : 0x804ae1, 0, 0, 0, 0.181);
      for (let j = 0; j < 4; j++) hoop(orb, 0xffd5ec, 0, 0, 0, 0.18, 0.012).rotation.y = j * 0.73;
      if (kind === 1)
        for (let j = 0; j < 9; j++) {
          const cord = pipe(
            g,
            0xff60a5,
            Array.from({ length: 12 }, (_, i) => [i * 0.21, rand() * 0.28, Math.sin(i * 2) * 0.24]),
            0.028,
            0
          );
          cord.rotation.y = j * 0.7;
          fog.push(cord);
        }
      if (kind === 5)
        for (let j = 0; j < 3; j++) {
          const pulse = hoop(g, lit(0x54f7ff, 2), 0, 0.46, 0, 1, 0.022);
          pulse.rotation.x = 1.57 + j * 0.09;
          fog.push(pulse);
        }
    }
    if (kind === 2) {
      for (let j = 0; j < 31; j++) {
        const a = j * 2.4,
          r = Math.sqrt(j / 31) * 1.5;
        const b = ball(g, 0xfffbdf, r * Math.sin(a), 0.09, r * Math.cos(a), 0.35 + rand() * 0.22, 0.003);
        b.scale.y = 0.25 + rand() * 0.22;
      }
    }
    if (kind === 6) {
      ball(g, 0x849ab2, 0, 0.21, 0, 0.224).scale.z = 1.48;
      for (let s of [-1, 1]) {
        ball(g, 0xff9fa9, s * 0.147, 0.43, 0.08, 0.102);
        ball(g, 0x151320, s * 0.084, 0.27, 0.25, 0.041);
      }
      ball(g, 0xff4a7a, 0, 0.205, 0.29, 0.069);
      pipe(
        g,
        0xffa4bc,
        [
          [0, 0.16, -0.21],
          [0, 0.16, -0.43],
          [0.37, 0.11, -0.54],
          [0.31, 0.1, -0.8],
        ],
        0.033
      );
      hoop(g, 0xf6c84c, 0, 0.53, -0.11, 0.092, 0.032);
    }
    return { kind, g, line, orb, fog };
  }
  function hide(obj) {
    obj.g.visible = false;
    if (obj.line) obj.line.visible = false;
    pool[obj.kind].push(obj);
  }
  function update(st, me, dt, t, crew, showSelf, yaw) {
    const viewer = st.players[me];
    const outside = !!viewer?.outside;
    // Effects belong to their launch scene, not their owner's current scene.
    const effects = st.effects.filter((e) => !!e.outside === outside);
    for (const [id, v] of players)
      if (st.players[id]?.kind !== v.kind) {
        v.root.visible = false;
        v.root.userData.fresh = false;
        catPool[v.kind].push(v);
        players.delete(id);
      }
    for (const p of Object.values(st.players)) {
      const local = p.id === me;
      if (!players.has(p.id)) {
        const v = catPool[p.kind].pop() || operator(p.kind);
        players.set(p.id, v);
        v.crew = null;
      }
      const view = players.get(p.id);
      const { root, actor, carton, name } = view;
      if (!local && crew && crew !== view.crew) {
        crew.attach(p.id, root);
        view.crew = crew;
      }
      const snap = follow(root, p.jailed ? { ...p, yaw: 0 } : local ? { ...p, yaw } : p, dt, local);
      if (local) root.position.set(p.x, p.y, p.z);
      root.visible = !st.cart && (local ? showSelf : !!p.outside === outside && !!p.back === !!viewer?.back);
      carton.visible = !!p.box;
      const wobble = p.box && p.moving ? Math.sin(t * 12) : 0;
      carton.rotation.z = 0.087 * wobble;
      carton.position.y = 0.069 * Math.abs(wobble);
      actor.visible = !p.box;
      name.visible = !local;
      animate(
        view,
        p,
        st,
        dt,
        t,
        effects.some((e) => e.owner === p.id && e.kind !== 3 && e.age < 0.42),
        snap
      );
      if (p.waiter) {
        porterCoat(actor, kit, p);
        dressWaiter(actor, kit, p);
      } else {
        dressWaiter(actor, kit, p);
        porterCoat(actor, kit, p);
      }
    }
    const tracks = outside ? [] : st.tracks || [];
    for (let i = tracks.length; i < prints.length; i++) prints[i].visible = false;
    tracks.forEach((p, i) => {
      const print = (prints[i] ??= pawprint());
      print.visible = p.life > 0;
      print.position.set(p.x, (p.y || 0) + 0.025, p.z);
      print.rotation.set(-Math.PI / 2, -p.yaw, 0, 'YXZ');
      print.material.opacity = 0.82 * Math.min(1, p.life);
    });
    const dronesHere = outside ? [] : st.drones || [];
    trim(drones, dronesHere.length);
    dronesHere.forEach((d, i) => {
      const { root, pose, cone, footprint, scan, flare } = (drones[i] ??= drone());
      root.visible = true;
      follow(root, d, dt, false);
      const on = !(d.off > 0);
      pose(t + i, on);
      cone.visible = footprint.visible = flare.visible = on;
      cone.position.y = -0.325 + 0.068 * Math.sin((t + i) * 3);
      cone.scale.y = root.position.y + cone.position.y - 0.035;
      footprint.position.y = 0.037 - root.position.y;
      scan.scale.setScalar(0.05 + 0.95 * ((t * 0.67) % 1));
    });
    const ratsHere = outside ? [] : st.rats || [];
    trim(rats, ratsHere.length);
    ratsHere.forEach((r, i) => {
      const { root, pose, call } = (rats[i] ??= rat());
      root.visible = true;
      follow(root, r, dt, false);
      call.visible = r.mode === 'snitch';
      call.scale.set(1.37, 0.5, 1).multiplyScalar(1 + 0.12 * Math.sin(t * 23));
      call.material.rotation = 0.15 * Math.sin(t * 12);
      pose(t + i, call.visible);
    });
    const guardsHere = outside || st.cart ? [] : viewer?.back ? (st.rail || st.wing).dogs : st.guards || [];
    trim(dogs, guardsHere.length);
    bright.length = 0;
    guardsHere.forEach((g, i) => {
      const { root, lamp, yarn, actor, mark } = dogs[i] ?? (dogs[i] = dog());
      root.visible = true;
      follow(root, g, dt, false);
      const paused = ['tangled', 'slip', 'dizzy', 'sleep'].includes(g.mode);
      const { beam, snore } = dogs[i],
        inspect = g.mode === 'inspect' ? g.inspect : null;
      const sleep = g.mode === 'sleep',
        hot = g.mode === 'rage' || g.mode === 'chase';
      dogs[i].hot = hot;
      dogs[i].raised = !!inspect;
      const raise = inspect
        ? Math.atan2(inspect.y - 1.28, Math.hypot(inspect.x - g.x, inspect.z - g.z)) *
          T.MathUtils.clamp((3.6 - inspect.left) / 0.6, 0, 1)
        : 0;
      actor.userData.pose(t + i, {
        moving: !paused && !inspect,
        fallen: g.mode === 'slip',
        sleep,
        helmet: g.helmet,
        butler: g.butler,
        raise,
        rush: hot,
      });
      yarn.visible = g.mode === 'tangled';
      snore.visible = sleep;
      if (sleep)
        snore.children.forEach((s, j) => {
          const u = (t * 0.57 + j / 3) % 1;
          s.position.set(0.35 + 0.26 * Math.sin(u * 5), 2.29 + u, 0);
          s.scale.setScalar(0.23 + 0.23 * u);
          s.material.opacity = Math.sin(u * Math.PI);
        });
      lamp.visible = !paused && (!inspect || (inspect.left <= 3 + 1e-8 && inspect.left > 0));
      lamp.position.copy(actor.userData.hand.position);
      if (inspect) {
        tmp.set(inspect.x, inspect.y, inspect.z);
        lamp.lookAt(tmp);
        const len = lamp.getWorldPosition(pt).distanceTo(tmp) + 0.5;
        beam.scale.set(len * 0.032, len * 0.032, len / 7.6);
      } else {
        lamp.rotation.set(0.21 + 0.025 * Math.cos(t * 4 + i), 0.075 * Math.sin(t * 2 + i), 0);
        beam.scale.set(1, 1, 1);
      }
      if (lamp.visible) {
        dogs[i].distance = (g.x - (viewer?.x || 0)) ** 2 + (g.z - (viewer?.z || 0)) ** 2;
        bright.push(dogs[i]);
      }
      mark.visible = !sleep && g.mode !== 'patrol';
      mark.material.map = marks[hot ? 0 : 1];
      mark.position.y = 2.84 + 0.09 * Math.sin(t * 5);
    });
    lightNearest();
    for (const [key, obj] of active)
      if (!effects.some((e) => e.id === key && e.kind === obj.kind)) {
        hide(obj);
        active.delete(key);
      }
    for (const e of effects) {
      if (!active.has(e.id)) active.set(e.id, pool[e.kind].pop() || makeEffect(e.kind));
      const { g, line, orb, fog } = active.get(e.id),
        user = players.get(e.owner);
      g.visible = true;
      g.position.set(e.x, Math.max(0.026, e.y || 0), e.z);
      g.scale.setScalar(Math.min(1, Math.max(0.02, e.life * 5)));
      if (line) line.visible = false;
      if (line && user && !!st.players[e.owner]?.outside === outside) {
        line.visible = true;
        (user.actor.userData.hand || user.actor).getWorldPosition(pt);
        tmp.subVectors(g.position, pt);
        line.position.copy(pt).addScaledVector(tmp, 0.5);
        line.scale.y = tmp.length();
        line.quaternion.setFromUnitVectors(up, tmp.normalize());
      }
      if (fog.length) {
        const flight = e.y > 0.22 && e.age < 0.8;
        orb.visible = flight;
        fog.forEach((o, j) => {
          o.visible = !flight;
          if (e.kind === 5) o.scale.setScalar(0.1 + ((e.age * 2 + j * 0.25) % 1) * 4);
        });
      }
      if (e.kind === 3) {
        tmp.set(e.fromX - e.x, e.fromY - e.y, e.fromZ - e.z);
        g.scale.setScalar(1);
        g.children.forEach((s, j) => {
          const u = j / 14,
            phase = j * 2.39 + t * 8;
          s.position.copy(tmp).multiplyScalar(u * Math.max(0, 1 - e.age * 1.65));
          s.position.x += 0.145 * Math.cos(phase);
          s.position.y += e.age * 0.48 + 0.14 * Math.sin(phase);
          s.material.rotation = j % 4 ? phase : 0.23 * Math.sin(phase);
          s.scale.setScalar((j % 4 ? 0.24 : 0.48) * (1 - u * 0.48) * Math.min(1, e.life * 7));
        });
      }
      if (e.kind === 6) g.rotation.y = Math.atan2(e.x - e.fromX, e.z - e.fromZ) + 0.13 * Math.sin(t * 16);
    }
  }
  return {
    update,
    reset() {
      for (const v of players.values()) {
        v.root.visible = false;
        v.root.userData.fresh = false;
      }
      for (const print of prints) print.visible = false;
      for (const obj of active.values()) hide(obj);
      active.clear();
      trim(dogs, 0);
      trim(rats, 0);
      trim(drones, 0);
      bright.length = 0;
      lightNearest();
    },
  };
}
