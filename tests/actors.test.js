import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createActor } from '../actors.js';

// A renderer-free version of the game's material/outline contract.
function makeKit() {
  const materials = new Map();
  const line = new THREE.MeshBasicMaterial({ color: 0x241527, side: THREE.BackSide });
  return {
    tabby: new THREE.Texture(),
    toon(color, { rim, ...options } = {}) {
      const key = [color, rim, options.map?.uuid, options.emissive, options.emissiveIntensity].join('/');
      if (!materials.has(key)) materials.set(key, new THREE.MeshToonMaterial({ color, ...options }));
      return materials.get(key);
    },
    ink(mesh) {
      mesh.add(new THREE.Mesh(mesh.geometry, line));
      return mesh;
    },
  };
}

function build(kind = 0, kit = makeKit()) {
  const actor = createActor(kind, kit);
  assert.ok(actor.isGroup);
  actor.userData.pose(0);
  return actor;
}
function bounds(actor) {
  actor.updateWorldMatrix(true, false);
  return new THREE.Box3().setFromObject(actor, true);
}

test('Roxie stands on y=0, facing +Z with her ear tips about two units high', () => {
  const actor = build();
  const box = bounds(actor);
  assert.ok(Math.abs(box.min.y) < 0.012, `feet: ${box.min.y}`);
  assert.ok(Math.abs(box.max.y - 2) < 0.11, `ears: ${box.max.y}`);
  assert.ok(actor.getObjectByName('head').getWorldPosition(new THREE.Vector3()).y > 1.25);
  assert.ok(actor.userData.hand.isObject3D);
  assert.equal(actor.getObjectById(actor.userData.hand.id), actor.userData.hand);
});

test('athletic silhouettes keep long legs, shoulder breadth and room for ears or cap', () => {
  for (const kind of [0, 1, 2, 3]) {
    const a = build(kind),
      dog = kind === 3;
    const height = bounds(a).max.y;
    const heads = height / bounds(a.getObjectByName('head')).getSize(new THREE.Vector3()).y;
    assert.ok(heads >= (dog ? 3.2 : 3.55) && heads <= 4.05, `${a.name}: ${heads} heads`);
    assert.ok(height <= (dog ? 2.43 : 2.13) && height >= 1.97);
    assert.ok(world(a.getObjectByName('pelvis')).y >= height * (dog ? 0.34 : 0.41));
    const shoulders = sidesOf('shoulder', a).map(world);
    assert.ok(shoulders[1].distanceTo(shoulders[0]) > (dog ? 0.7 : 0.37));
  }
});

test('collars reach into the jaw at rest and when turning, including security', () => {
  for (const kind of [0, 1, 2, 3]) {
    const a = build(kind),
      head = a.getObjectByName('head');
    const uniform = a.getObjectByName('outfit');
    for (const look of [0, 0.48]) {
      a.userData.pose(0, { look });
      const jaw = bounds(head).min.y;
      const top = Math.max(...uniform.children.filter((n) => n.isMesh).map((n) => bounds(n).max.y));
      assert.ok(top > jaw + 0.025, `${a.name}: ${top} collar, ${jaw} jaw`);
    }
  }
});

test('eyes face forward, blink together and follow the head yaw, not the player rig', () => {
  const a = build(),
    head = a.getObjectByName('head');
  const eyes = sidesOf('eye', a);
  assert.ok(
    eyes.every((e) => bounds(e).min.z > world(head).z + 0.09 && bounds(e).max.z > world(head).z + 0.22)
  );
  assert.ok(bounds(eyes[0]).max.x < 0 && bounds(eyes[1]).min.x > 0);
  const f = () => eyes[0].getWorldPosition(new THREE.Vector3()).z;
  const z = f();
  a.userData.pose(0, { look: 0.44 });
  assert.ok(f() > z);
  assert.ok(head.rotation.y > 0.4 && a.rotation.y === 0);
  let narrowest = 1;
  for (let i = 0; i < 300; i++) {
    a.userData.pose(i / 60);
    narrowest = Math.min(narrowest, eyes[0].scale.y);
    assert.equal(eyes[0].scale.y, eyes[1].scale.y);
  }
  assert.ok(narrowest < 0.15);
});
test('a narrowed eye line sits above a projecting muzzle and a distinct chin', () => {
  for (const kind of [0, 2]) {
    const a = build(kind),
      head = a.getObjectByName('head');
    const eye = bounds(a.getObjectByName('eye1'));
    const span = eye.getSize(new THREE.Vector3());
    assert.ok(span.x > 1.55 * span.y, `almond aspect: ${span.x / span.y}`);
    const smile = world(a.getObjectByName('mouth'));
    assert.ok(smile.z > eye.max.z + 0.023, `${a.name} profile`);
    assert.ok(smile.y - bounds(head).min.y > 0.091, `${a.name} chin`);
  }
});

test('Roxie’s rose crest sweeps from the forehead over the crown into the chase view', () => {
  const head = build().getObjectByName('head'),
    sweep = new THREE.Box3();
  for (const mesh of head.children.filter((n) => n.isMesh)) {
    const { color, position } = mesh.geometry.attributes;
    for (let i = 0; i < color.count; i++) {
      if (color.getX(i) > 0.6 && color.getZ(i) > color.getY(i) * 1.4 && position.getY(i) > 0.1)
        sweep.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
    }
  }
  assert.ok(sweep.max.y > 0.425 && sweep.min.z < -0.22 && sweep.max.z > 0.38, JSON.stringify(sweep));
});

test('the three spies have distinct, symmetrical optics and coats', () => {
  const kit = makeKit(),
    [roxie, tux, ginger] = [0, 1, 2].map((kind) => build(kind, kit));
  const lenses = (a) => sidesOf('lens', a).map((l) => bounds(l).getCenter(new THREE.Vector3()));
  const aviators = lenses(roxie);
  assert.ok(aviators[0].y > 1.65 && aviators[0].x < 0 && aviators[1].x > 0);
  assert.ok(lenses(tux).every((p) => Math.abs(p.y - world(tux.getObjectByName('head')).y) < 0.03));
  const has = (a, match) => {
    let found = false;
    a.traverse((o) => {
      if (o.isMesh && match(o.material)) found = true;
    });
    return found;
  };
  assert.ok(has(tux, (m) => m.emissive?.g > 0.55));
  assert.ok(has(ginger, (m) => m.map === kit.tabby));
  assert.equal(
    has(roxie, (m) => m.map === kit.tabby),
    false
  );
});

const world = (node) => node.getWorldPosition(new THREE.Vector3());
test('hero stance, stride, aim, crouch and jump are absolute, with independent effect sockets', () => {
  const kit = makeKit(),
    a = build(0, kit),
    b = build(0, kit);
  const { pose, hand } = a.userData;
  const boots = sidesOf('boot', a),
    head = a.getObjectByName('head');
  const still = world(hand),
    headY = world(head).y,
    span = world(boots[1]).x;
  const root = a.position.set(0.03, 0, -0.2).clone();
  pose(0.5, { hero: true });
  assert.ok(world(hand).y > 1 && world(hand).x < -0.38);
  assert.ok(world(boots[1]).x > span + 0.04);
  assert.ok(still.equals(world(b.userData.hand)));
  const sample = () => {
    a.updateMatrixWorld();
    const matrices = [];
    a.traverse((o) => matrices.push(...o.matrixWorld.elements, o.visible));
    return matrices;
  };
  const hero = sample();
  pose(0.4, { aim: true });
  assert.ok(world(hand).z > still.z + 0.08);
  pose(0.17, { moving: true });
  assert.ok(Math.abs(world(boots[1]).z - world(boots[0]).z) > 0.12);
  pose(0.5, { crouch: true });
  assert.ok(world(head).y < headY - 0.22);
  pose(0.6, { jump: true });
  assert.ok(bounds(boots[0]).min.y > 0.05);
  pose(0.5, { hero: true });
  assert.deepEqual(sample(), hero);
  assert.deepEqual(a.position, root);
});
test('long limbs fold at the joints without telescoping through a stride or a low crawl', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    const pos = (name, s) => world(a.getObjectByName(name + s));
    for (const opts of [
      {},
      { hero: true },
      { moving: true },
      { moving: true, crouch: true },
      { jump: true },
      { aim: true },
    ]) {
      for (let frame = 0; frame < 14; frame++) {
        a.userData.pose(frame / 16, opts);
        for (const s of [-1, 1]) {
          const forearm = pos('elbow', s).distanceTo(pos('paw', s));
          const arm = pos('elbow', s).distanceTo(pos('shoulder', s));
          const calf = pos('shin', s).distanceTo(pos('thigh', s));
          assert.ok(Math.abs(forearm - 0.3) < 0.025, `${a.name} forearm: ${forearm}`);
          assert.ok(Math.abs(arm - 0.28) < 0.025, `${a.name} upper arm: ${arm}`);
          assert.ok(Math.abs(calf - 0.38) < 0.025, `${a.name} calf: ${calf}`);
          assert.ok(pos('thigh', s).y > 0.18);
        }
      }
    }
  }
});

// Only count drawn glove geometry, not the stowed pointer below the palm.
function sole(node) {
  node.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  node.traverseVisible((mesh) => {
    if (mesh.isMesh && mesh.material.side !== THREE.BackSide) {
      mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    }
  });
  return box.min.y;
}

test('ready stance folds down to four planted paws under a near-horizontal spine', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    const [left, right] = sidesOf('boot', a);
    assert.ok(Math.abs(world(left).z - world(right).z) > 0.1);
    a.userData.pose(0, { crouch: true });
    const hip = world(a.getObjectByName('pelvis'));
    for (const shoulder of sidesOf('shoulder', a).map(world)) {
      assert.ok(Math.abs(hip.y - shoulder.y) < 0.1, `${a.name}: spine pitch`);
      assert.ok(shoulder.z - hip.z > 0.49);
    }
    for (const n of [...sidesOf('paw', a), left, right])
      assert.ok(Math.abs(sole(n)) < 0.002, `${a.name} ${n.name}: ${sole(n)}`);
    assert.ok(world(a.getObjectByName('head')).y > hip.y + 0.08);
    assert.ok(a.getObjectByName('head').getWorldDirection(new THREE.Vector3()).z > 0.95);
  }
});

test('launch tension loads the haunches without moving the supporting paws', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    for (const crouch of [0, 1]) {
      const hip = a.getObjectByName('pelvis');
      const supports = crouch ? [...sidesOf('paw', a), ...sidesOf('boot', a)] : sidesOf('boot', a);
      a.userData.pose(0, { crouch });
      const start = world(hip), feet = supports.map(world), hand = world(a.userData.hand);
      a.userData.pose(0, { crouch, windup: 1 });
      assert.ok(world(hip).y < start.y - (crouch ? 0.12 : 0.19), `${a.name} compresses`);
      assert.ok(world(hip).z < start.z - 0.08, `${a.name} rocks back`);
      if (!crouch) assert.ok(world(a.userData.hand).z < hand.z - 0.24, `${a.name} arm sweep`);
      supports.forEach((paw, i) => assert.ok(world(paw).distanceTo(feet[i]) < 0.002, `${a.name} ${paw.name}`));
    }
  }
});

// Sample at a fixed clock and velocity: articulation follows the supplied arc,
// not elapsed render time, stride or the velocity of the previous frame.
function flight(a, flightPhase, crouch = 0, pounce = crouch) {
  a.userData.pose(0, { jump: 1, flightPhase, crouch, pounce });
  const pos = (name) => world(a.getObjectByName(name));
  return {
    hip: pos('pelvis'), shoulder: pos('shoulder1'), head: pos('head'), tail: pos('tail-tip'),
    boots: sidesOf('boot', a).map(world), paws: sidesOf('paw', a).map(world),
  };
}

test('upright jump drives off the rear boot, gathers both knees and opens to land', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    const rise = flight(a, 0.1), apex = flight(a, 0.5), fall = flight(a, 0.96);
    assert.ok(rise.boots[0].z < -0.3 && rise.boots[1].y > rise.boots[0].y + 0.15, a.name);
    assert.ok(rise.paws[0].y > rise.paws[1].y + 0.24, `${a.name} reaches with the opposite arm`);
    assert.ok(apex.hip.y < rise.hip.y - 0.11 && apex.head.z > rise.head.z + 0.12, a.name);
    assert.ok(apex.boots.every((boot, i) => boot.y > fall.boots[i].y + 0.17), a.name);
    assert.ok(fall.paws[0].distanceTo(fall.paws[1]) > apex.paws[0].distanceTo(apex.paws[1]) + 0.32);
    assert.ok(fall.tail.y > rise.tail.y + 0.18, `${a.name} tail brakes`);
  }
});

test('pounce stretches nose to toes, then rolls over the forepaws as hind legs gather', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    const drop = flight(a, 0.5, 1, 0), drive = flight(a, 0.1, 1);
    const sail = flight(a, 0.5, 1), catchPose = flight(a, 0.98, 1);
    assert.ok(drive.shoulder.y > drive.hip.y + 0.2 && drive.boots.every(b => b.z < drive.hip.z - 0.64), a.name);
    assert.ok(sail.shoulder.z > sail.hip.z + 0.63 && Math.abs(sail.shoulder.y - sail.hip.y) < 0.08);
    for (const [i, paw] of sail.paws.entries()) {
      assert.ok(paw.z > sail.head.z + 0.16 && paw.z - sail.boots[i].z > 1.9, `${a.name} full extension`);
      assert.ok(paw.z > drop.paws[i].z + 0.28, `${a.name} stepping off is not a pounce`);
      assert.ok(catchPose.boots[i].z > sail.boots[i].z + 0.48, `${a.name} gathers rear legs`);
      assert.ok(catchPose.paws[i].y < catchPose.boots[i].y - 0.065, `${a.name} forepaws first`);
    }
    assert.ok(catchPose.shoulder.y < catchPose.hip.y - 0.12 && catchPose.tail.y > drive.tail.y + 0.24);
  }
});

test('front legs absorb the landing, rebounding over planted paws even with residual flight blend', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind), shoulder = a.getObjectByName('shoulder1'), hip = a.getObjectByName('pelvis');
    const supports = [...sidesOf('paw', a), ...sidesOf('boot', a)];
    a.userData.pose(0, { crouch: 1 });
    const ready = world(shoulder).y;
    a.userData.pose(0, { crouch: 1, pounce: 1, land: 1, jump: 0.06, moving: true });
    assert.ok(world(shoulder).y < ready - 0.15 && world(shoulder).y < world(hip).y - 0.065, a.name);
    const compressed = world(shoulder).y;
    const feet = supports.map(world);
    for (const paw of supports) assert.ok(Math.abs(sole(paw)) < 0.002, `${a.name} ${paw.name}`);
    a.userData.pose(0, { crouch: 1, land: 0.4 });
    assert.ok(world(shoulder).y > compressed + 0.07 && world(shoulder).y < ready - 0.04);
    supports.forEach((paw, i) => assert.ok(world(paw).distanceTo(feet[i]) < 0.002));
  }
});

test('a reset vertical speed on impact or rope grab cannot replay the apex', () => {
  const a = build(2);
  for (const action of [{ crouch: 1, land: 0.55 }, { rope: 1 }, { climbing: 1 }, { fallen: true }]) {
    const sample = (blend) => {
      a.userData.pose(0, { ...action, ...blend });
      return ['boot1', 'paw-1', 'head', 'tail-tip'].map(name => world(a.getObjectByName(name)));
    };
    const baseline = sample({});
    const impact = sample({ jump: 0.45, pounce: 0.6, flightPhase: 0.5 });
    impact.forEach((v, i) => assert.ok(v.distanceTo(baseline[i]) < 0.002, `${JSON.stringify(action)} joint ${i}`));
  }
});

test('the backswing is continuous and pointing the toes never drives them through the floor', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind), elbows = sidesOf('elbow', a), boots = sidesOf('boot', a);
    let last;
    for (let i = 0; i <= 16; i++) {
      a.userData.pose(4.8, { windup: i / 16 });
      const current = elbows.map(world);
      if (last) current.forEach((v, j) => assert.ok(v.distanceTo(last[j]) < 0.1, `${a.name} elbow flip`));
      last = current;
    }
    for (const crouch of [0, 1]) for (const flightPhase of [0, 0.1, 0.5, 0.8, 1]) {
      a.userData.pose(1.6, { jump: 1, crouch, pounce: crouch, flightPhase });
      for (const boot of boots) assert.ok(bounds(boot).min.y >= 0, `${a.name} toes at ${flightPhase}`);
    }
  }
});

test('pounce tail sweeps clear of the spine in the chase view', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    assert.ok(Math.abs(flight(a, 0.1, 1).tail.x - flight(a, 0.95, 1).tail.x) > 0.34);
  }
});

test('sneak is a four-beat gait with separate, non-sliding supports through each stride', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    const paws = [...sidesOf('boot', a), ...sidesOf('paw', a)];
    const supports = paws.map(() => []);
    const peaks = paws.map(() => 0);
    const firstLift = [];
    for (let frame = 0; frame < 80; frame++) {
      const cycle = frame / 80;
      a.userData.pose(cycle / 2, { moving: true, crouch: true, cycle });
      for (const s of [-1, 1]) {
        const gap = (a1, a2) => world(a.getObjectByName(a1 + s)).distanceTo(world(a.getObjectByName(a2 + s)));
        assert.ok(gap('boot', 'paw') > 0.27, `${a.name} treads on glove at ${cycle}`);
        assert.ok(gap('thigh', 'elbow') > 0.16, `${a.name} knee meets elbow at ${cycle}`);
      }
      let planted = 0;
      paws.forEach((paw, i) => {
        const y = sole(paw);
        assert.ok(y > -0.002, `${a.name} ${paw.name}: floor penetration ${y}`);
        if (y < 0.0001) {
          planted++;
          const z = world(paw).z + cycle; // one metre per sneak cycle
          const last = supports[i].at(-1);
          if (last?.frame === frame - 1) assert.ok(Math.abs(last.z - z) < 0.002, `${paw.name} slid`);
          supports[i].push({ z, frame });
        } else if (y > 0.04 && firstLift[i] === undefined) firstLift[i] = frame;
        peaks[i] = Math.max(peaks[i], y);
      });
      assert.ok(planted >= 2 && planted < 4, `${planted} paws down at ${cycle}`);
    }
    assert.ok(supports.every((p) => p.length >= 42 && p.length <= 56));
    assert.ok(peaks.every((y) => y > 0.06 && y < 0.14));
    assert.equal(new Set(firstLift).size, 4);
  }
});

test('a low aim keeps the pointer socket on the tool and both front paws down', () => {
  const a = build(1), tool = a.getObjectByName('pointer');
  a.userData.pose(0.7, { aim: true, crouch: true });
  assert.ok(tool.visible);
  const axis = tool.localToWorld(new THREE.Vector3(0, 1, 0)).sub(world(tool)).normalize();
  assert.ok(axis.z > 0.99);
  assert.ok(world(a.userData.hand).distanceTo(tool.localToWorld(new THREE.Vector3(0, 0.316, 0))) < 0.005);
  for (const paw of sidesOf('paw', a)) assert.ok(Math.abs(sole(paw)) < 0.002);
});

test('operators carry a slim suit, narrow gloves and fitted boots, with extra armor for Ginger', () => {
  const [roxie, tux, ginger] = [0, 1, 2].map((kind) => build(kind));
  const size = (a, part) => bounds(a.getObjectByName(part)).getSize(new THREE.Vector3());
  for (const a of [roxie, tux]) {
    const back = bounds(a.getObjectByName('outfit')).min.z;
    assert.ok(back > -0.212, `${a.name}: ${back} backpack`);
    assert.ok(size(a, 'paw1').x < 0.156);
    assert.ok(size(a, 'boot1').x < 0.207);
  }
  assert.ok(size(ginger, 'outfit').x > size(roxie, 'outfit').x * 1.18);
  assert.ok(size(ginger, 'shoulder1').x > size(tux, 'shoulder1').x);
});

test('a lifted, animated tail is visible to the side and behind each feline', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    const tail = a.getObjectByName('tail');
    assert.ok(tail);
    const start = bounds(tail);
    assert.ok(start.min.z < -0.48 && start.max.x > 0.53 && start.max.y > 1);
    a.userData.pose(0.7);
    assert.ok(start.max.distanceTo(bounds(tail).max) > 0.025);
  }
});
test('boots and tails clear the ground through the crouching stride', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    for (let frame = 0; frame < 60; frame++) {
      a.userData.pose(frame / 20, { moving: true, crouch: true });
      const min = bounds(a.getObjectByName('tail')).min.y;
      assert.ok(min > 0, `tail ${kind}, frame ${frame}, y=${min}`);
      assert.ok(sidesOf('boot', a).some((boot) => Math.abs(bounds(boot).min.y) < 0.001));
    }
  }
});
test('guard scale and flashlight line up with the scene beam, including during patrol', () => {
  const a = build(3),
    box = bounds(a);
  assert.ok(Math.abs(box.max.y - 2.35) < 0.08 && Math.abs(box.min.y) < 0.012);
  const light = a.getObjectByName('flashlight');
  assert.ok(light);
  const anchor = new THREE.Vector3(-0.48, 1.28, 0.63);
  for (const t of [0, 0.5, 1.2]) {
    a.userData.pose(t, { moving: true, look: -0.4 });
    assert.ok(world(light).distanceTo(anchor) < 0.005);
    assert.ok(light.getWorldDirection(new THREE.Vector3()).z > 0.999);
  }
  a.userData.pose(2, { fallen: true });
  assert.ok(bounds(a).max.y < 1.15);
  a.userData.pose(0);
  assert.ok(bounds(a).max.distanceTo(box.max) < 0.001);
});
test('a fall keeps all four actors near floor level without burying their tails', () => {
  for (const kind of [0, 1, 2, 3]) {
    const a = build(kind);
    for (let frame = 0; frame < 10; frame++) {
      a.userData.pose(frame / 3, { fallen: true });
      const box = bounds(a);
      assert.ok(
        box.min.y >= -0.015 && box.min.y < 0.07 && box.max.y < 1.15,
        `fallen ${kind} y=${box.min.y} to ${box.max.y}`
      );
    }
  }
});
test('closed eyes hide the pupils instead of flattening them into the lash line', () => {
  const a = build(),
    eyes = sidesOf('eye', a);
  a.userData.pose(3.06);
  assert.ok(eyes.every((e) => !e.visible));
  a.userData.pose(3.2);
  assert.ok(eyes.every((e) => e.visible));
});
test('all spies fit under the low vent header when creeping', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind);
    for (const t of [0, 0.28, 0.7, 1.3, 1.55, 2.1]) {
      a.userData.pose(t, { crouch: true, moving: true });
      a.updateMatrixWorld();
      const box = new THREE.Box3();
      const pt = new THREE.Vector3();
      // A stowed, invisible pointer is not part of the vent silhouette.
      a.traverseVisible((mesh) => {
        if (!mesh.isMesh) return;
        const pos = mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++)
          box.expandByPoint(pt.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
      });
      assert.ok(box.max.y < 1.34 && box.min.y >= -0.005, `crouch ${kind} y=${box.min.y} to ${box.max.y}`);
    }
  }
});
test('batched geometry has finite vertices, shadow support and at most 105 visible parts', () => {
  for (const kind of [0, 1, 2, 3]) {
    const a = build(kind);
    a.userData.pose(1, { hero: true });
    let calls = 0;
    a.traverseVisible((node) => {
      if (!node.isMesh) return;
      ++calls;
      if (node.material.side === THREE.BackSide) return;
      assert.ok(node.castShadow && node.receiveShadow);
      for (const attr of Object.values(node.geometry.attributes))
        assert.ok(attr.array.every(Number.isFinite));
    });
    assert.ok(calls <= 105, `${calls} draws for actor ${kind}`);
  }
});
test('repeated guards reuse kit materials without sharing pose state', () => {
  const kit = makeKit();
  const materials = (a) => {
    const set = new Set();
    a.traverse((o) => {
      if (o.isMesh) set.add(o.material);
    });
    return set;
  };
  const a = build(3, kit),
    b = build(3, kit),
    first = materials(a);
  assert.ok([...materials(b)].every((m) => first.has(m)));
  a.userData.pose(0.3, { fallen: true });
  assert.ok(bounds(b).max.y > 2.3);
});
function sidesOf(name, a) {
  const nodes = [-1, 1].map((s) => a.getObjectByName(name + s));
  assert.ok(nodes.every(Boolean), `missing mirrored ${name}`);
  return nodes;
}
test('spy speech opens the mouth below the smile, then returns to the agile idle silhouette', () => {
  for (const kind of [0, 1, 2]) {
    const a = build(kind),
      mouth = a.getObjectByName('mouth');
    assert.ok(mouth);
    assert.equal(mouth.visible, false);
    const outfit = a.getObjectByName('outfit');
    assert.ok(outfit.scale.x < [1, 0.94, 1.24][kind]);
    a.userData.pose(1, { voice: 0.8 });
    assert.equal(mouth.visible, true);
    const frame = mouth.scale.y;
    a.userData.pose(1.13, { voice: 0.8 });
    assert.notEqual(mouth.scale.y, frame);
    a.userData.pose(1.13);
    assert.equal(mouth.visible, false);
    const eye = a.getObjectByName(kind === 1 ? 'lens1' : 'eye1');
    assert.ok(eye.children.some((m) => m.material?.emissive?.g > 0.4 && m.material.emissive.r < 0.3));
  }
});

test('guard variants swap uniforms, aim up from the grip and nod off without losing the pose', () => {
  const dog = build(3),
    part = (name) => dog.getObjectByName(name),
    pose = dog.userData.pose;
  const torch = part('flashlight'),
    down = world(torch);
  pose(0, { helmet: true, butler: true, raise: 1 });
  assert.ok(part('helmet')?.visible && !part('cap').visible);
  assert.ok(part('monocle')?.visible && part('bow-tie')?.visible);
  assert.ok(world(torch).y > down.y + 0.13 && torch.getWorldDirection(new THREE.Vector3()).y > 0.8);
  assert.ok(part('head').rotation.x < -0.36);
  pose(0.29, { sleep: true });
  assert.ok(part('closed-eyes').visible && !part('eye1').visible);
  assert.ok(part('head').rotation.x > 0.2);
  pose(0);
  assert.ok(!part('helmet').visible && !part('bow-tie').visible && part('cap').visible);
  assert.ok(down.distanceTo(world(torch)) < 1e-6);
});
