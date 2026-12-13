// All walls, physical props and interactions share these metre coordinates.
export const rooms = [],
  walls = [],
  furniture = [];
function room(name, l, r, t, b) {
  rooms.push({ name, x: (l + r) / 2, z: (t + b) / 2, w: r - l, d: b - t });
}
room('Stage', -13, 13, 2, 16);
room('Wardrobe', 13, 22, 2, 16);
room('Sound booth', -22, -13, 2, 16);
room('Stage door', -22, 22, -4, 2);
room('Makeup', -22, -9, -14, -4);
room('Green room', -9, 9, -14, -4);
room('Kitchen', 9, 22, -14, -4);
room('Service hall', -22, 22, -18, -14);
room('Laundry', -22, -8, -24, -18);
room('Patisserie', -8, 8, -24, -18);
room('Dressing', 8, 22, -24, -18);
function wall(x, z, w, d, h = 5.1) {
  walls.push({ x, z, w, d, h });
}
function divide(z, openings) {
  let l = -22;
  for (const [x, w] of openings) {
    const r = x - w / 2;
    wall((l + r) / 2, z, r - l, 0.32);
    l = x + w / 2;
  }
  if (l < 22) wall((l + 22) / 2, z, 22 - l, 0.32);
}
wall(0, 16, 44, 0.4, 8);
wall(0, -24, 44, 0.4);
for (const d of [-1, 1]) {
  wall(22 * d, -4, 0.4, 40);
  wall(13 * d, 4.2, 0.34, 4.4, 6);
  wall(13 * d, 12.6, 0.34, 6.8, 6);
  wall(9 * d, -6.2, 0.34, 4.4);
  wall(9 * d, -12.7, 0.34, 2.6);
  wall(8 * d, -21, 0.34, 6);
}
divide(2, [
  [-17, 3.8],
  [-7, 3.8],
  [7, 3.8],
  [17, 3.8],
]);
divide(-4, [
  [-15, 3.6],
  [0, 4],
  [15, 3.6],
]);
divide(-14, [
  [-15, 4],
  [0, 3.6],
  [15, 4],
]);
divide(-18, [
  [-15, 4],
  [0, 3.8],
  [15, 4],
]);
function prop(type, x, z, w, d, h) {
  furniture.push({ type, x, z, w, d, h });
}
prop('console', -20.2, 7, 1.7, 5, 1.25);
prop('rack', 19.8, 8, 2, 6, 2.38);
prop('rack', 16.5, 13, 4.6, 1.15, 2.3);
prop('case', -5, 4.5, 3, 1.6, 2);
prop('case', 5, 4.5, 3, 1.6, 2);
prop('case', -10.1, 11, 2, 2, 1.7);
prop('vanity', -20, -8.8, 2, 7, 2.55);
prop('vanity', -10.6, -7, 1.8, 3, 2.5);
prop('counter', 20, -9, 2, 6.4, 1.16);
prop('counter', 12, -6.2, 3.2, 1.3, 1.1);
prop('sofa', -5.8, -6.5, 4, 1.42, 1.3);
prop('table', 2, -10, 3.6, 2.2, 1);
prop('sofa', 6, -12.4, 3.6, 1.46, 1.32);
prop('table', 0, -22.2, 3.2, 1.55, 1);
prop('cart', -18.2, -21.5, 2.7, 1.65, 1.25);
prop('rack', 18, -22.1, 4, 1.55, 2.25);
prop('case', -9, -16.8, 2, 1.35, 1.86);
prop('case', 10, -15.3, 1.65, 1.45, 1.8);
export const points = {
  rope: { x: 10, z: 5 },
  mic: { x: -18.5, z: 7 },
  wardrobe: { x: 18, z: 8 },
  kitchen: { x: 18, z: -9 },
  service: { x: 2, z: -8 },
  cake: { x: 0, z: -20.5 },
  exit: { x: -16, z: -21 },
  breaker: { x: -11, z: 4 },
};
export const blocks = [...walls, ...furniture];
export const solid = (x, z, r = 0.36) =>
  Math.abs(x) > 21.8 - r ||
  z > 15.8 - r ||
  z < -23.8 + r ||
  blocks.some((b) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r);
