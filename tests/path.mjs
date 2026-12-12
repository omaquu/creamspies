// Deterministic controller rehearsal. No position edits, disabled hazards, injected
// item state or wall-skipping. Each frame uses keys available to a human player.
import { newGame, step, score } from '../gameLogic.js';
import { MAPS } from '../maps.js';
import { cameraRig } from '../orbit.js';
import { PerspectiveCamera } from 'three';
export const load = [1, 5, 2];
const E = 'e',
  emp = 'emp';
const X = (x, low = false) => ({ x, low }),
  Z = (z, low = false) => ({ z, low });
export function route(map, r) {
  const entry = [
    [Z(-4.22, true), X(-12), X(-7), X(-1.5), E],
    [Z(2.4), Z(-3.8), E, X(-1.5)],
    [X(-3.1), Z(-2.8), X(-1.5), E],
  ][r];
  const item = map
    ? [
        X(1.7),
        Z(-6.3),
        X(12),
        Z(-11.5),
        Z(-13.5, true),
        222,
        Z(-18, true),
        E,
        Z(-17.5),
        X(15.15),
        38,
        Z(-13.3),
        X(10.3),
        Z(-11.3),
        X(2),
        Z(-18.2),
        E,
      ]
    : [
        X(-1.65),
        Z(-10.65),
        X(-15.4),
        Z(-16.1),
        E,
        Z(-10.5),
        X(-2.87),
        Z(-17.95),
        X(r === 0 ? 0.12 : 1.65),
        E,
      ];
  const security = map
    ? [
        X(-1.65),
        Z(-21.8),
        X(-2.55),
        Z(-29.85),
        X(-20.2),
        Z(-34.3),
        E,
        Z(-29.85),
        X(-9),
        X(7),
        emp,
        X(17.92),
        Z(-34.45),
        X(19.2),
        E,
        Z(-29.85),
        X(6),
        X(-2.4),
        Z(-36.6),
      ]
    : [
        X(-1.65),
        Z(-21.7),
        X(8.7),
        Z(-29.1),
        X(12.1),
        Z(-29.38),
        X(17),
        Z(-34),
        E,
        'puzzle',
        Z(-29.38),
        X(0),
        Z(-36.6),
      ];
  const escape = [
    X(0),
    Z(-46.5),
    E,
    Z(-44),
    X(-2.9),
    Z(map ? -46.4 : -43.85),
    X(-15.1),
    Z(-36.4),
    X(-22),
    Z(-22),
    X(-19.1),
    Z(-18),
    X(-17.5),
    Z(-10.25),
    ...(map ? [Z(-12.2), X(-6), Z(-17.4), X(0)] : [X(-1.6)]),
    Z(-1.1),
    X(0),
    Z(16.1),
    E,
  ];
  // Synchronize departure with the opening patrol on this route, in simulation ticks.
  const hold = [
    [40, 65, 0],
    [0, 0, 205],
  ][map][r];
  return [hold, ...entry, emp, ...item, ...security, ...escape];
}
function state(s) {
  const p = s.players.host;
  return `${s.phase} ${s.time.toFixed(2)} @${p.x.toFixed(1)},${p.z.toFixed(1)},${p.y.toFixed(1)} ${Object.keys(s.done).join(':')} ${s.events.at(-1)?.text || ''}`;
}
export function rehearsal(map, r, verbose = false) {
  let s = newGame(),
    log = [];
  const rig = cameraRig(new PerspectiveCamera(), MAPS[map]);
  for (const i of [{ use: true }, { map }, { vote: r }, { ready: true }, { launch: true }])
    step(s, { host: { ...i, load } });
  function press(st, keys, frames) {
    const p = st.players.host;
    for (let n = 0; n < frames; n++) {
      const i = {
        yaw: 0,
        mx: keys.includes('d') ? 1 : keys.includes('a') ? -1 : 0,
        mz: keys.includes('w') ? 1 : keys.includes('s') ? -1 : 0,
        crouch: keys.includes('Shift'),
        jump: n === 0 && keys.includes('Space'),
        use: n === 0 && keys.includes('e'),
      };
      if (keys.includes('f') && n === 0) {
        i.slot = keys.includes('2') ? 1 : keys.includes('1') ? 0 : 2;
        i.fire = true;
        rig.update(p, 0, keys.includes('down') ? -0.99 : -0.263, st.phase, st.open);
        Object.assign(i, rig.aim());
      }
      if (keys.includes('wire')) i.wire = st.order[st.wired];
      step(st, { host: i });
      if (p.jailed || st.phase === 'busted') return false;
    }
    return true;
  }
  function play(keys, n) {
    const ok = press(s, keys, n);
    log.push([keys, n]);
    if (!ok) throw Error(state(s));
  }
  const steps = route(map, r);
  while (steps.length) {
    const next = steps.shift();
    if (verbose) console.log(next, state(s));

    if (next === 'puzzle') {
      if (!s.players.host.wiring) throw Error('Missing puzzle: ' + state(s));
      for (let n = 0; n < 4; n++) play(['wire'], 1);
      continue;
    }
    if (typeof next === 'number') {
      if (next) play([], next);
      continue;
    }
    if (next === E && s.players.host.y > 0 && s.players.host.vy !== 0) {
      while (s.players.host.vy !== 0) play([], 1);
    }
    if (typeof next === 'string') {
      play(next === E ? ['e'] : [next === 'emp' ? '2' : '3', 'f'], 1);
      continue;
    }
    const p = s.players.host,
      axis = 'x' in next ? 'x' : 'z',
      delta = next[axis] - p[axis];
    const key = axis === 'x' ? (delta > 0 ? 'd' : 'a') : delta > 0 ? 's' : 'w';
    if (Math.abs(delta) > 3.45 && !next.low) {
      steps.unshift({ ...next, [axis]: p[axis] + Math.sign(delta) * 3.2 }, next);
      continue;
    }
    const keys = next.low ? ['Shift', key] : [key];
    const count = Math.round((Math.abs(delta) * 60) / (next.low ? 2.26 : s.stolen ? 5.7 : 5.15));
    let ok = false,
      best,
      bestCost = Infinity;
    for (const wait of [0, 20, 45, 75, 105, 145, 185, 225]) {
      for (const action of [
        [],
        ['Shift'],
        ['Space'],
        ['2', 'f'],
        ['3', 'f', 'down'],
        ['1', 'f', 'down'],
        ['1', 'f'],
      ]) {
        if (action.includes('f') && s.players.host.cool[load[+action[0] - 1]] > wait / 60) continue;
        const ticks =
          action.includes('Shift') && !next.low ? Math.round((Math.abs(delta) * 60) / 2.26) : count;
        const test = structuredClone(s);
        const passed = press(test, [], wait) && press(test, [...keys, ...action], ticks);
        if (verbose && wait === 0) console.log(action, state(test));
        if (!passed || Math.abs(test.players.host[axis] - next[axis]) > 0.23) continue;
        const cost = test.players.host.exposure * 200 + wait * 0.17 + action.length * 2;
        if (cost < bestCost) {
          bestCost = cost;
          best = [wait, [...keys, ...action], ticks];
          ok = true;
        }
        if (cost < 1) break;
      }
      if (bestCost < 10) break;
    }
    if (!ok) {
      const trial = structuredClone(s);
      press(trial, keys, count);
      throw Error('Cannot reach ' + JSON.stringify(next) + ' from ' + state(s) + ' -> ' + state(trial));
    }
    if (best[0]) play([], best[0]);
    play(best[1], best[2]);
  }
  if (s.phase !== 'won') throw Error('No payout: ' + state(s));
  return { log, score: score(s), time: s.time };
}
if (process.argv[1]?.endsWith('path.mjs'))
  for (const m of MAPS)
    for (const r of [0, 1, 2]) {
      if (process.env.ONLY && process.env.ONLY !== `${m.id}${r}`) continue;
      try {
        const demo = rehearsal(m.id, r, !!process.env.DEBUG_ROUTE);
        console.log('PASS', m.id, r, demo.time, demo.score.total);
        if (process.env.DEBUG_ROUTE) console.log(demo.log);
      } catch (e) {
        console.error('FAIL', m.id, r, e.message);
        process.exitCode = 1;
      }
    }
