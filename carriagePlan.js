export const carriageWalls = [],
  fittings = [];
const wall = (x, z, w, d, h = 3.45) => carriageWalls.push({ x, z, w, d, h });
wall(0, 3, 9.2, 0.3);
wall(0, -48, 9.2, 0.3);
for (const side of [-1, 1]) {
  wall(4.6 * side, -22.5, 0.25, 51);
  for (const z of [-9, -23, -38]) wall(2.84 * side, z, 3.54, 0.28);
  for (const z of [-30.5]) wall(2.91 * side, z, 3.43, 0.2);
  for (const z of [-24.3, -29.3, -31.75, -36.75]) wall(1.34 * side, z, 0.2, 2.4);
}
const add = (type, x, z, w, d, h) => fittings.push({ type, x, z, w, d, h });
add('uniform', -3.5, -4, 1.42, 3, 2.1);
add('luggage', 2.92, -3, 2, 2.6, 1.72);
add('luggage', -1.6, -7.2, 1.4, 1.05, 1.4);
for (const a of [-1, 1]) {
  for (const z of [-12.7, -19.2]) {
    add('table', a * 3, z, 2.36, 1.6, 0.9);
    for (const d of [-1, 1]) add('seat', a * 3, z + d * 1.77, 2.4, 1.15, 1.43);
  }
  for (const z of [-24.47, -36.28]) add('bed', a * 3, z, 2.38, 1.74, 1.15);
  add('safe', a * 3, -41.4, 2, 2.7, 2.15);
}
add('desk', 3.65, -28.87, 1.22, 1.8, 1.06);
add('luggage', -3.62, -32.4, 1.2, 2, 1.4);
export const stops = {
  uniform: { x: -2, z: -4 },
  key: { x: 3, z: -27 },
  lock: { x: 0, z: -36.5 },
  hatch: { x: 0, z: -46 },
};
export const sealDoor = { x: 0, z: -38, w: 2.24, d: 0.31, h: 3.35 };
export const cabinBlocks = [...carriageWalls, ...fittings];
export const carBlocked = (x, z, open = false, r = 0.36) =>
  Math.abs(x) > 4.47 - r ||
  z > 2.85 - r ||
  z < -47.85 + r ||
  (!open && Math.abs(z + 38) < 0.17 + r) ||
  cabinBlocks.some((b) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r);
