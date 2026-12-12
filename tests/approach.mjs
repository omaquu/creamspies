// All real controller inputs, shared by rehearsal and browser replay.
import { districtPlan, lamp } from '../street.js';
export function approach(s, play) {
  const p = s.players[s.host],
    wire = districtPlan(s.map, s.route).ropes[0];
  const walk = (axis, to, speed = 4.85, jump = false) => {
    const a = to - p[axis],
      key = axis === 'x' ? (a > 0 ? 'd' : 'a') : a > 0 ? 's' : 'w';
    const n = Math.round((Math.abs(a) * 60) / speed);
    if (n) play(jump ? ['Space', key] : [key], n);
  };
  walk('x', 0);
  walk('z', 68.95);
  play(['e'], 101);
  if (p.y !== 3.8) throw Error('ladder ' + JSON.stringify(p));
  walk('z', 62.15);
  walk('z', 58.7, 5.55, true);
  play([], 20);
  if (p.y !== 4.35) throw Error('canopy');
  let n = 0;
  while (n++ < 650) {
    const x = lamp({ ...s, districtTime: s.districtTime + 0.9 }).x,
      leaving = lamp({ ...s, districtTime: s.districtTime + 1.6 }).x;
    if (
      Math.abs(x) > 6 &&
      Math.sign(x) === Math.sign(leaving) &&
      (!wire.x || x * wire.x < 0) &&
      Math.abs(leaving) > Math.max(7, Math.abs(x))
    )
      break;
    play([], 1);
  }
  walk('z', 54.4, 5.55, true);
  play([], 9);
  walk('x', wire.x);
  walk('z', 51.5);
  walk('z', 47, 5.55, true);
  if (!p.rope) throw Error('wire ' + JSON.stringify(p));
  walk('z', 42.3, 3.15);
  walk('z', 37.9, 5.55, true);
  play([], 12);
  const sign = (s.route === 1 ? -1 : 1) * (s.map ? -1 : 1);
  walk('x', wire.x + sign * 1.65);
  walk('x', wire.x + sign * 5.7, 5.55, true);
  play([], 14);
  walk('x', wire.x + sign * 6.37);
  walk('x', wire.x + sign * 10.4, 5.55, true);
  play([], 10);
  walk('z', 33.5);
  walk('x', wire.x + sign * 11.8);
  if (p.y !== 6.5) throw Error('hatch ' + JSON.stringify(p));
  play(['e'], 1);
}
