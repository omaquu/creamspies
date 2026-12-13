import * as T from 'three';
import { rooms, blocks } from './wingPlan.js';
import { cabinBlocks, sealDoor } from './carriagePlan.js';
import { buildCars } from './trainArt.js';
import { buildWings } from './wingsArt.js';
import { buildEnsemble } from './ensemble.js';
import { driveHint } from './getaway.js';
import { negativePoints, objectiveRoom, destination } from './rooms.js';
import { gap } from './street.js';
const $ = (id) => document.getElementById(id);
const labels = {
  rope: ['Lower yourself', 'Hold E on the line. Release to stop above the stage.'],
  mic: ['Silence the microphone', 'Sound booth, stage left. Watch the chorus and use the scenery for cover.'],
  wardrobe: ['Find the waiter’s coat', 'Wardrobe, stage right. The bow tie only works if you walk upright.'],
  kitchen: ['Pick up dinner', 'Take the soup from the kitchen. Don’t duck or jump with the tray.'],
  service: ['Serve the director', 'Bring the soup to the green room table. He carries a pastry key.'],
  cake: ['Steal the wedding cake', 'The ledger is inside. Get the crew downstairs before lifting the cake.'],
  exit: ['Run to the laundry', 'Everyone aboard the linen cart. C buys three seconds.'],
  badge: [
    'Show the staff badge',
    'Walk upright. Stop beside the dining inspector and hold E before you pass him.',
  ],
  uniform: ['Dress as a porter', 'Find the red coat in the luggage car. Walk normally past the passengers.'],
  key: ['Lift the brass key', 'Walk through dinner. Slip into sleeper B on the right. Crouch at the desk.'],
  lock: ['Open the mail vault', 'Lose the inspector. Use the brass key at the last door.'],
  hatch: ['Climb to the roof', 'Return through the hatch. Remember the seal for the stamp machine.'],
};

function zone(s, p) {
  return s.map
    ? p.z > -9
      ? 'Baggage'
      : p.z > -23
        ? 'Dining car'
        : p.z > -38
          ? 'Sleepers'
          : 'Registered mail'
    : rooms.find((r) => Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2)?.name || 'Opera';
}
export function roomHUD(s, p, yaw) {
  $('needleBox').hidden = !!s.cart;
  if (s.cart) {
    const c = s.cart;
    $('atlas').hidden = true;
    $('callTitle').textContent = '04  /  THE LAUNDRY RUN';
    $('callGoal').textContent = c.tumble ? 'Down the chute!' : 'Lose the cops';
    $('callMsg').textContent = driveHint(s, p);
    $('callStat').textContent =
      `${Math.round(c.progress * 100)}%   /   ${4 - c.dents} WHEELS   /   ${c.gap.toFixed(1)} m`;
    $('callPrompt').textContent = c.bump ? 'Impact!' : c.slip ? 'Hounds slipped!' : '';
    $('callWarn').textContent = c.gap < 2.8 && !c.tumble ? 'HOUNDS CLOSE • F' : '';
    $('callKeys').textContent =
      (s.host === p.id ? 'A / D  steer    •    ' : 'Crew driver: host    •    ') +
      'F / CLICK   cream behind cart';
    return;
  }
  const id = objectiveRoom(s, p),
    [action, hint] = labels[id],
    a = destination(s, p),
    d = gap(a, p),
    r = s.rail || s.wing,
    hunted = r.dogs.some((g) => g.target === p.id && g.mode === 'chase');
  $('callTitle').textContent =
    `${zone(s, p)}   /   ${p.tray ? 'Dinner' : p.waiter ? 'Waiter' : p.porter ? 'Porter' : 'Undercover'}`;
  $('callGoal').textContent = p.aboard ? 'Waiting for the crew' : action;
  $('callMsg').textContent = p.aboard ? 'Meet in the laundry room.' : hint;
  $('callDist').textContent = d < 1 ? '' : `${Math.round(d)} m`;
  $('callArrow').style.transform = `rotate(${Math.atan2(a.x - p.x, p.z - a.z) - yaw}rad)`;
  $('callStat').textContent =
    `${s.arrests}/3 CAUGHT   •   ${s.stolen ? Math.ceil(s.deadline - s.time) + 's LEFT' : s.taken.length + '/3 NEGATIVES'}`;
  $('callWarn').textContent = p.caught
    ? 'CAUGHT • ' + Math.ceil(p.caught) + ' s'
    : hunted
      ? 'CHASE • break sight!'
      : p.exposure > 0.18
        ? 'Suspicious • ' + Math.round(p.exposure * 100) + '%'
        : s.divert
          ? 'Blackout • ' + s.divert.toFixed(1)
          : '';
  $('callPrompt').textContent =
    p.caught || p.aboard
      ? ''
      : p.climbing
        ? 'Hold E  /  descend'
        : d < (id === 'badge' ? 2.4 : 1.48)
          ? id === 'key' && !p.crouch
            ? 'Shift + E'
            : p.hack
              ? 'Hold E   ' + Math.floor(100 * p.hack) + '%'
              : 'Hold E   /   ' + action
          : '';
  $('callKeys').textContent =
    `Q   /   Floor plan     •     C   /   ${p.cutCd ? 'Recharge ' + Math.ceil(p.cutCd) : 'Blackout'}     •     SHIFT   /   Prowl`;
  if (!$('atlas').hidden) roomMap(s, p, a);
}
function roomMap(s, p, dest) {
  const c = $('floorplan').getContext('2d');
  c.fillStyle = '#07141f';
  c.fillRect(0, 0, 540, 790);
  c.save();
  c.translate(270, s.map ? 683 : 419);
  const scale = s.map ? 13 : 11.5;
  c.scale(scale, scale);
  const block = (b, col) => {
    c.fillStyle = col;
    c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
  };
  const circle = (a, col, r) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(a.x, a.z, r, 0, Math.PI * 2);
    c.fill();
  };
  c.letterSpacing = '0px';
  c.font = 'bold 1.12px monospace';
  c.textAlign = 'center';
  if (!s.map) {
    for (const r of rooms) {
      block(r, '#1c2f40');
      c.fillStyle = '#dec19a';
      c.fillText(r.name, r.x, r.z - r.d / 2 + 1.53, r.w - 0.8);
    }
  } else
    for (const [text, z] of [
      ['Baggage', 0],
      ['Dining car', -16],
      ['A  /  B', -27],
      ['C  /  D', -34],
      ['Vault', -43],
    ]) {
      c.textAlign = 'left';
      c.fillStyle = '#dec19a';
      c.fillText(text, 6, z);
    }
  for (const a of s.map ? cabinBlocks : blocks) block(a, a.type ? '#546475' : '#c3aea3');
  if (s.map && !s.rail.open) block(sealDoor, '#db6862');
  if (!s.map)
    negativePoints.forEach((v, n) => {
      if (!s.taken.includes(n + 1)) circle(v, '#ec8269', 0.48);
    });
  for (const g of (s.rail || s.wing).dogs) {
    circle(g, '#e2483a', 0.58);
    c.save();
    c.translate(g.x, g.z);
    c.rotate(g.yaw);
    c.fillStyle = '#ff936750';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-2.6, -4);
    c.lineTo(2.6, -4);
    c.fill();
    c.restore();
  }
  if (s.wing) for (const a of s.wing.staff) circle(a, '#df8dd6', 0.4);
  if (objectiveRoom(s, p) === 'badge') circle(dest, '#ffc450', 0.99);
  else circle(dest, '#ffc450', 0.84);
  for (const q of Object.values(s.players)) if (q.back) circle(q, p === q ? '#fff' : '#86ddd2', 0.52);
  c.restore();
  c.fillStyle = '#fff0d3';
  c.font = 'bold 16px monospace';
  c.fillText('GOLD: GOAL   /   RED: DOGS   /   PINK: STAFF', 38, 35);
}
export function roomCamera(camera, train) {
  return {
    update(p, yaw, pitch) {
      const tilt = T.MathUtils.clamp(pitch - 0.39, -1.28, -0.35);
      camera.rotation.set(tilt, -yaw, 0, 'YXZ');
      camera.getWorldDirection(camera.position).multiplyScalar(train ? -4.6 : -5.5);
      camera.position.x += p.x;
      camera.position.y += p.y + (train ? 1.95 : 2.05);
      camera.position.z += p.z;
      camera.updateMatrixWorld();
      return true;
    },
  };
}
export function insideArt(root, kit, train) {
  const art = train ? buildCars(root, kit) : buildWings(root, kit),
    cast = train ? null : buildEnsemble(root, kit, false);
  const gold = new T.MeshBasicMaterial({ color: 0xffc767, side: T.DoubleSide });
  const marker = new T.Mesh(new T.RingGeometry(1.37, 1.44, 42), gold);
  marker.rotation.x = -Math.PI / 2;
  root.add(marker);
  const pin = new T.Mesh(new T.OctahedronGeometry(0.22), gold);
  root.add(pin);
  const intel = train
    ? []
    : negativePoints.map(({ x, z }) => {
        const obj = new T.Mesh(
          new T.BoxGeometry(0.64, 0.77, 0.1),
          new T.MeshBasicMaterial({ color: 0xff7959 })
        );
        obj.position.set(x, 1, z);
        root.add(obj);
        const face = new T.Mesh(new T.BoxGeometry(0.45, 0.57, 0.122), kit.toon(0x291e34));
        obj.add(face);
        return obj;
      });
  return {
    update(s, t, dt, eye, p) {
      art.update(s, t, dt, p, eye);
      cast?.update(s, s.time, dt, p);
      const a = destination(s, p);
      marker.position.set(a.x, 0.065, a.z);
      pin.position.set(a.x, 1.85 + Math.sin(4 * t) * 0.1, a.z);
      pin.rotation.y = t * 1.7;
      pin.visible = gap(p, a) > 1.42;
      intel.forEach((obj, i) => {
        obj.visible = !s.taken.includes(i + 1);
        obj.rotation.y = t;
      });
    },
  };
}
