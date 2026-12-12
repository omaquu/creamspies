// Positions are in metres. Z decreases toward the vault. Rooms, doors, collision,
// the hologram, scanner and mission markers all share this read-only floor plan.
export const ROUTES = [
  {
    name: 'Bathroom window',
    short: 'Sewer',
    tag: 'Stealth',
    via: 'Sewer pipe',
    perk: 'Slip past the courtyard patrol.',
    risk: 'Wet paws',
    cost: 'Double footstep noise and tracks for 3 min. More snitch rats.',
    mult: 1.1,
  },
  {
    name: 'Loading dock',
    short: 'Garage',
    tag: 'Tech',
    via: 'Garage',
    perk: 'A service hatch leads straight to Security.',
    risk: 'Heavy machinery',
    cost: 'Twice the sweepers and presses. Helmets block frontal lures.',
    mult: 1.35,
  },
  {
    name: 'Rooftop skylight',
    short: 'Roof',
    tag: 'Vertical',
    via: 'Air ducts',
    perk: 'Start above the floor on a high catwalk.',
    risk: 'Rusted grates',
    cost: 'Fast crawls draw guards. Watch the aerial drone beams.',
    mult: 1.25,
  },
];
const point = (x, z, y = 0) => ({ x, z, y });
function plan(id) {
  const factory = id === 1;
  const map = {
    id,
    halfWidth: 32,
    north: -62,
    name: factory ? 'Industrial Mega-Creamery' : 'Grand Dairy Mansion',
    prize: factory ? 'Platinum Cream Canister' : 'Golden Cream Bowl',
    areas: factory
      ? ['Pasteurization yard', 'Generator room', 'Twin relay halls', 'Centrifuge vault']
      : ['Moonlit courtyard', 'Butler’s quarters', 'Security wing', 'Underground creamery'],
    limit: factory ? 62 : 54,
    guardRange: 7.2,
    guardHalfAngle: 0.43,
    guardEye: 1.28,
    cameraRange: 5.5,
    cameraHalfAngle: 0.29,
    cameraEye: 3.3,
    solids: [],
    doors: [],
    stations: [],
    loot: [],
    lasers: [],
    presses: [],
    entries: [point(-18, 5), point(18, 7.6), point(0, 9, 3.8)].map((e) => ({ ...e, yaw: 0 })),
    cameras: [],
    patrols: [],
    ratPaths: [],
    extraRats: [],
    dronePaths: [],
  };
  const block = (type, x, z, w, d, h, base = 0) => map.solids.push({ type, x, z, w, d, h, base });
  const wall = (x, z, w, d) => block('wall', x, z, w, d, 8.85);
  const crate = (x, z, h = 1.85) => block('crate', x, z, 2, 2, h);
  const vat = (x, z, r = 3.3) => block('vat', x, z, r, r, 4.35);
  const post = (x, z) => block('pillar', x, z, 1.2, 1.2, 8.8);
  const walk = (x, z, w, d) => block('walk', x, z, w, d, 3.8);
  const vent = (x, z, d, base = 0) => block('vent', x, z, 3.8, d, base + 1.55, base);
  const station = (id, label, x, z, y = 0) => map.stations.push({ id, label, ...point(x, z, y) });
  const camera = (x, z, yaw) => map.cameras.push({ x, z, yaw });
  const loot = (x, z, y = 0) =>
    map.loot.push({ type: map.loot.length % 2 ? 'milk' : 'cheese', ...point(x, z, y) });
  const laser = (x, z, w, phase, extra = false, travel = 0.85) =>
    map.lasers.push({ x, z, w, d: 0.13, phase, extra, travel });
  const press = (x, z, w, phase, extra = false) => map.presses.push({ x, z, w, d: 1.86, phase, extra });
  // Every cross-wall spans the whole site; shutting a gate cannot leave a sliver of free space.
  function divide(z, holes) {
    let edge = -map.halfWidth;
    for (const [id, x, w, label] of holes) {
      const end = x - w / 2;
      if (end > edge) wall((end + edge) / 2, z, end - edge, 0.62);
      map.doors.push({ id, x, z, w, d: 0.62, h: 8.85, label });
      edge = x + w / 2;
    }
    if (edge < map.halfWidth) wall((edge + map.halfWidth) / 2, z, map.halfWidth - edge, 0.62);
  }
  block('table', 0, 18.45, 2.48, 2.48, 1.08);
  block('rack', -3.85, 18, 0.3, 3, 2.4);
  block('cage', 12, 9, 5, 4, 3.2);
  divide(-5, [
    ['entry', 0, 9, factory ? 'VATS' : 'GALLERY'],
    ['dock', 18, 6.8, 'SERVICE'],
  ]);
  divide(-20, [
    ['return', -19, 7, 'EXIT'],
    ['security', 0, 9, 'SECURITY'],
    ['express', 18, 6.8, 'EXPRESS'],
  ]);
  divide(-38, [
    ['escape', -15, 7, 'EXIT'],
    ['vault', 0, 9, 'VAULT'],
  ]);
  station('entry', 'Breach', -1.6, -3.35);
  station('security', factory ? 'Fuse box' : 'Brass lock', 1.65, -18.48);
  station('vault', factory ? 'Platinum' : 'Golden Cream', 0, -48, factory ? 3.8 : 0);
  // The sewer culvert, the freight entrance and the skylight converging on arrivals.
  // The sewer mouth now sits in an open basin, not a three-wall closet.
  crate(-13, 6);
  vent(-18, 1, 3.6);
  crate(-9, 2);
  crate(6, 5);
  crate(23, 3);
  crate(14, -0.4);
  walk(0, 9, 7.4, 4);
  vent(0, 3.9, 6.2, 3.8);
  walk(0, -0.55, 5.4, 2.7);
  if (factory) {
    vat(-8, 9);
    vat(-9.8, -0.5);
    vat(10, 1.8);
  } else {
    for (const x of [-8, 8]) {
      post(x, 10);
      post(x, -1);
    }
    block('shelf', -11, 9, 1.7, 4, 2.8);
  }
  map.patrols.push([
    [-4, 4],
    [4, 4],
    [4, 11],
    [-4, 11],
  ]);
  map.ratPaths.push(
    [
      [-13, -2.8],
      [-7, -2.8],
      [-9, -3.5],
    ],
    [
      [19, 1],
      [16, 5],
      [18, 8],
    ]
  );
  map.extraRats.push(
    [
      [-19, 4],
      [-20, 1],
      [-20, -2],
      [-16, -3],
    ],
    [
      [-16, -2],
      [-10, -2],
      [-5, -3],
    ],
    [
      [3, -8],
      [9, -8],
    ]
  );
  map.dronePaths.push(
    [
      [-8, 4],
      [8, 4],
      [8, -2],
      [-8, -2],
    ],
    [
      [-14, -15],
      [15, -15],
      [15, -9],
      [-14, -9],
    ],
    [
      [-12, -26],
      [13, -26],
      [13, -34],
      [-12, -34],
    ]
  );
  laser(-7, -2.85, 8, 0.35, false, 0.42);
  laser(18, 0.4, 6, 1.9, true);
  press(18, 4.5, 5, 0.9, true);
  loot(-18, 1);
  loot(0, 4, 3.8);
  loot(18, 3);
  loot(7, 8);
  // A two-storey generator gallery. Without the claw, climb the stairs and crawl
  // the northbound service duct. The burglar who drops down can return by stairs.
  if (factory) {
    block('stair', 12, -8.8, 4.6, 3.9, 3.8);
    walk(12, -11.5, 4.6, 1.5);
    vent(12, -14.5, 4.5, 3.8);
    walk(12, -18.05, 5.5, 2.6);
    station('fuse', 'HV fuse', 12, -18, 3.8);
    block('generator', 7.9, -17.35, 2.4, 3.3, 3.5);
    block('generator', 20.8, -14, 2.6, 5.5, 3.45);
    for (const z of [-8.4, -16.8]) for (const x of [-14, -7.5]) vat(x, z);
    crate(5.5, -9);
    crate(-5.4, -14);
    crate(16.2, -11.5);
    press(7.8, -9.6, 3.4, 0.15);
    press(15.8, -14.5, 3.3, 2.4, true);
    laser(17.8, -15.6, 3.2, 0.95, true);
    map.patrols.unshift([
      [9, -14.4],
      [15, -14.4],
      [15, -8.2],
      [9, -8.2],
    ]);
    map.ratPaths.push([
      [4, -12],
      [0.5, -12],
      [0.5, -8],
    ]);
    camera(7, -7, Math.PI * 0.79);
    loot(12, -11.7, 3.8);
    loot(-10, -12.5);
    loot(18, -12);
  } else {
    // A pair of columns frames the butler's suite without enclosing the gallery.
    post(-9.5, -8.1);
    post(-8, -16.9);
    block('bed', -23.5, -13.6, 3.3, 5.4, 1.36);
    block('shelf', -12, -6.2, 6, 1.1, 3.8);
    block('shelf', -11, -18.9, 4, 1.25, 3.8);
    station('key', 'Brass key', -16.5, -16.8);
    post(6, -16.6);
    crate(5, -12);
    crate(10, -16);
    vent(12, -11, 6);
    post(8, -8);
    block('shelf', 21.7, -13, 1.1, 6, 3.5);
    map.patrols.unshift([
      [-17, -9],
      [-17, -17.7],
      [-13.8, -16],
      [-10.5, -10],
    ]);
    map.ratPaths.push([
      [-12, -16],
      [-12, -11],
      [-19, -10],
    ]);
    camera(6, -13, -1.62);
    loot(-20, -8);
    loot(-4, -12);
    loot(12, -11);
    press(0, -15, 5, 1.9);
    laser(-6, -11, 4, 1.2, true);
    press(17.7, -12, 4, 0.9, true);
  }
  map.patrols.push([
    [-3, -7],
    [-3, -17],
    [3, -17],
    [3, -7],
  ]);
  // The security wing is intentionally asymmetric. The west service doors only
  // unlock in the alarm state and change the route through the second zone.
  if (factory) {
    station('west', 'Relay A', -19.8, -34.9);
    station('east', 'Relay B', 20, -34.9);
    for (const s of [-1, 1]) {
      // Offset the tanks to open diagonal paths toward both relays.
      vat(s * 7.6, -35);
      vat(s * 15, -25.5);
      crate(s * 20, -28.3);
      crate(s * 10, -25);
      walk(s * 6, -24, 3.6, 6);
      laser(s * 10, -30, 4, s + 1.3, s < 0);
      press(s * 16, -31.3, 3.5, s + 0.4, s < 0);
      map.ratPaths.push([
        [s * 14, -33],
        [s * 18, -33],
        [s * 18, -29],
      ]);
      map.patrols.push([
        [s * 13, -36],
        [s * 13, -29],
        [s * 18, -29],
        [s * 18, -36],
      ]);
      loot(s * 21, -23);
      loot(s * 6, -24, 3.8);
    }
    block('stair', 0, -43, 5.2, 6, 3.8);
    walk(0, -48.9, 8, 5.8);
    block('pedestal', 0, -48, 1.6, 1.6, 4.95, 3.8);
    vat(9, -44);
    vat(-9, -44);
    vat(-12.4, -49);
    vat(10, -51);
    crate(-15, -48);
    crate(16, -43);
  } else {
    station('wires', 'Vault alarm', 16.5, -34.5);
    post(10, -25);
    post(10, -35);
    post(-10, -29);
    block('shelf', 21.5, -32, 1.4, 8, 3.4);
    crate(15, -28);
    crate(4, -34);
    crate(-8, -23);
    crate(-13, -31);
    for (const x of [-6, 6]) {
      post(x, -23);
      post(x, -36);
    }
    walk(-16, -32, 4, 8);
    vent(-4, -25, 4.5);
    laser(10, -30.4, 4.5, 1.2);
    laser(15.7, -31.5, 5, 0.6, true);
    press(14, -30.6, 3, 0.75);
    press(8, -30.4, 3, 2.4, true);
    map.patrols.push(
      [
        [12, -23],
        [12, -36],
        [19, -36],
        [19, -23],
      ],
      [
        [-7, -30],
        [-2, -30],
        [-2, -35],
        [-7, -35],
      ]
    );
    map.ratPaths.push([
      [14, -33],
      [18, -33],
      [18, -29],
    ]);
    loot(-16, -34, 3.8);
    loot(15, -24);
    loot(7, -32);
    block('pedestal', 0, -48, 1.6, 1.6, 1.15);
    for (const s of [-1, 1]) {
      for (const z of [-41.25, -49]) vat(s * 8.6, z);
      post(s * 4, -45);
      crate(s * 13, -46);
    }
  }
  laser(0, -24.5, 5.2, 0.5);
  laser(0, -34, 5.5, 2.35, true);
  press(0, -27.5, 3.4, 0.8);
  press(0, -32, 3.5, 3, true);
  laser(0, -41, 6, 0.75, false, 0.65);
  laser(-15, -41.5, 6, 0.8, true);
  laser(0, -8, 5, 0.9);
  press(-19, -24, 4, 1.2);
  camera(-5, -32, 1);
  camera(7, -36, -1.8);
  camera(-13, -43, 1.2);
  map.patrols.push([
    [-6, -43],
    [6, -43],
    [6, -51],
    [-6, -51],
  ]);
  map.ratPaths.push([
    [-11, -41],
    [-6, -41],
    [-5, -45],
  ]);
  loot(-6, -51);
  loot(13, -51);
  // Each room has a climbable upper route in addition to the direct floor
  // path. The inside edge overlooks the objective; the outside edge has loot.
  // Stairs always rise northwards. A small overlap prevents a seam at the lip.
  function balcony(side, start, end, reach, width = 4.4) {
    const x = side * 26,
      rise = 5.8,
      z = start - rise;
    block('stair', x, start - rise / 2, width, rise, 3.8);
    walk(side * (29 - reach / 2), (end + z) / 2, reach, z - end + 0.04);
    loot(x, end + 1.6, 3.8);
  }
  if (factory) {
    balcony(1, 11.8, -1.7, 9);
    balcony(-1, -6.8, -18.1, 13);
    balcony(1, -21.6, -34.2, 12);
    balcony(-1, -41, -54.4, 11);
    // Turn the high deck into a wraparound escape route behind the canister.
    walk(-10, -53.4, 16, 2.9);
    walk(1, -53.3, 6, 3.2);
    loot(-9, -53, 3.8);
    vat(-25, 7, 4.6);
    vat(-27, -0.8, 3.9);
    vat(27, -9, 4);
    vat(25, -16.3, 3.2);
    vat(-27, -24.4, 3.8);
    vat(-27, -34.8, 4.1);
    vat(23, -51, 4.5);
    vat(25, -43, 3.5);
    crate(29, -30.8);
    crate(-22, -15.8);
    crate(-29, -52);
    crate(16, -57);
  } else {
    balcony(-1, 11.8, -1.7, 9);
    balcony(1, -6.8, -18.4, 12);
    balcony(-1, -21.6, -33.5, 11);
    balcony(1, -40.7, -54.4, 12);
    // Cross the vault above the patrol by jumping the gaps in the gallery.
    for (const x of [13, 5, -3, -11, -19]) walk(x, -52.2, 5.9, 4);
    loot(5, -52.2, 3.8);
    loot(-19, -52.2, 3.8);
    for (const z of [-8, -17.4, -24, -35, -42, -52]) post(-27, z);
    for (const z of [1, 11, -24, -34]) post(27, z);
    block('shelf', -30, -13, 1.15, 9, 4.5);
    block('shelf', 29, -29, 1.3, 12, 4.5);
    crate(25, 2);
    crate(-23, -24);
    crate(-23, -45);
  }
  // A second line of cover and collectibles leads around the back of the safe.
  for (const s of [-1, 1]) {
    if (factory) vat(12 * s, -58, 3.4);
    else post(s * 12, -58);
    loot(s * 21, -58);
  }
  map.ratPaths.push([
    [-19, -58],
    [-2, -55],
    [14, -57],
    [7, -55],
  ]);
  return map;
}
export const MAPS = [plan(0), plan(1)];
export const at = (s, id) => MAPS[s.map].stations.find((v) => v.id === id);
