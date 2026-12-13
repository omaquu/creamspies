// All dimensions in metres. The platform surface, not a room boundary, is the collision primitive.
function deck(type, x, z, y, w, d) {
  return { type, x, z, y, w, d };
}
const opera = [
  deck('box', 0, -2, 5, 8, 10), // 0 downstage -7
  deck('walk', -4, -10.5, 5.55, 5, 3.8),
  deck('box', -9, -14, 6, 6, 6), //2 organ brake
  deck('rope', -10, -23, 6, 0.24, 12.4),
  deck('box', -10, -32, 6, 7, 6.6), //4
  deck('walk', -4, -34, 5.45, 5.2, 3.2),
  deck('lift', 3, -34, 5.45, 4.5, 4.1), //6 slides x=0..6
  deck('box', 10, -35, 5.45, 4.6, 7),
  deck('walk', 10, -43, 4.6, 3.5, 9),
  deck('stage', 8, -53, 2, 10, 11), //9
  deck('stage', 0, -56, 2, 6.1, 5),
  deck('stage', -7, -56, 2, 8, 7), //11
  deck('box', -9, -64, 2.7, 4.8, 6.1),
  deck('walk', -9, -72, 3.4, 4, 6),
  deck('box', -5, -80, 4.2, 7, 7), //14
  deck('rope', 3, -80, 4.2, 9.3, 0.24),
  deck('box', 10, -81, 4.2, 5.5, 7), //16
  deck('roof', 9, -90, 4.9, 6.6, 7.6),
  deck('roof', 4, -97, 5.4, 5, 4),
  deck('roof', 0, -105, 4.4, 9, 9),
];
const train = [
  deck('car', 0, -4, 5, 5.6, 14),
  deck('car', 0, -19, 5.35, 5.6, 12), //1
  deck('walk', 3.65, -22.5, 4.7, 1.8, 5),
  deck('car', 8, -26, 5.1, 5.4, 12), //3
  deck('car', 8, -40, 5.6, 5.4, 12),
  deck('roof', 8, -53.5, 6.15, 5.5, 11), //5
  deck('rope', 4, -55, 6.15, 5.6, 0.24),
  deck('car', 0, -58, 5.35, 5.5, 12), //7
  deck('car', 0, -72, 5.35, 5.5, 12), //8
  deck('walk', -3.55, -75, 4.7, 1.9, 5.8),
  deck('car', -8, -80, 5, 5.4, 12), //10
  deck('roof', -8, -92.5, 5.65, 5.4, 9.8),
  deck('car', -8, -105, 5, 5.4, 12),
  deck('stage', -8, -118, 5.55, 6, 11),
];
const plans = [
  { name: 'The Silent Aria', platforms: opera },
  { name: 'The Last Post', platforms: train },
];
export const scorePlan = (i) => plans[i];
