import { winningInput } from '../getaway.js';
import { newGame, step } from '../gameLogic.js';
import { scorePlan } from '../scorePlan.js';
import { cue, liftX, grade, seals } from '../job.js';
import assert from 'node:assert/strict';
export function journey(map, full = !!process.env.FULL) {
  const s = newGame('solo', 0, true, true),
    p = s.players.solo,
    log = [];
  for (const a of [{ use: true }, { map }, { vote: 0, ready: true }, { launch: true }]) step(s, { solo: a });
  const state = () =>
    JSON.stringify([
      s.time,
      p.x,
      p.z,
      p.y,
      p.standing,
      s.stage,
      s.misses,
      p.caught,
      s.hunt?.x,
      s.rail?.dogs[1].z,
      p.exposure,
      p.cutCd,
      s.events.at(-1)?.text,
    ]);
  function play(keys, n = 1, shot = '') {
    if (n <= 0) return;
    const k = keys.split(' ').filter(Boolean),
      on = (a) => k.includes(a);
    log.push({ k, n, shot });
    for (let t = 0; t < n; t++)
      step(s, {
        solo: {
          mx: +on('d') - on('a'),
          mz: +on('w') - on('s'),
          fire: !t && on('f'),
          jump: !t && on('Space'),
          use: !t && on('e'),
          hold: on('e'),
          crouch: on('Shift'),
          cut: !t && on('c'),
          punch: +keys || undefined,
        },
      });
    if (process.env.TRACE) console.log(keys, n, state());
    if (s.misses || s.phase === 'busted') throw Error(state());
  }
  function go(axis, to, opt = '', air = false, shot = '') {
    const dist = to - p[axis],
      key = axis === 'x' ? (dist > 0 ? 'd' : 'a') : dist > 0 ? 's' : 'w',
      speed = air ? 5.82 : opt === 'Shift' ? 2.54 : p.rope ? 3.9 : 5.45;
    const n = Math.round((Math.abs(dist) * 60) / speed);
    play([air ? 'Space' : '', key, opt].join(' '), n, shot);
    if (air) play('', Math.max(0, 57 - n));
  }
  const X = (x, opt) => go('x', x, opt),
    Z = (z, opt) => go('z', z, opt),
    J = (z) => go('z', z, '', true),
    H = (x) => go('x', x, '', true);
  function wait(test) {
    let n = 0;
    while (!test() && n++ < 670) play('');
    if (n >= 670) throw Error('timeout ' + state());
    if (n > 1) log.splice(-n, n, { k: [], n, shot: '' });
  }
  const clap = () => {
    wait(() => cue(s) >= 3.21 && cue(s) < 3.35);
    play('e', 54, 'clap');
  };
  function inside(axis, to, low = false) {
    const dist = to - p[axis],
      key = axis === 'x' ? (dist > 0 ? 'd' : 'a') : dist > 0 ? 's' : 'w',
      speed = low ? 2.54 : p.tray ? 3.1 : p.porter ? 3.65 : s.stolen ? 6.2 : 5.1;
    play((low ? 'Shift ' : '') + key, Math.round((Math.abs(dist) * 60) / speed));
    if (Math.abs(p[axis] - to) > 0.2) throw Error('blocked ' + axis + ' ' + to + ' ' + state());
  }
  const x = (v, l) => inside('x', v, l),
    z = (v, l) => inside('z', v, l),
    use = (label, low = false) => play(low ? 'Shift e' : 'e', 67, label);
  if (!map) {
    X(-2.3);
    Z(-6.3);
    J(-10.25);
    X(-5.95);
    Z(-11.75);
    H(-9.45);
    Z(-13.95);
    if (full) {
      X(-11);
      Z(-16);
      X(-9);
      Z(-14);
    }
    clap();
    assert.equal(s.stage, 2, state());
    X(-10);
    Z(-16.5);
    Z(-18);
    Z(-30.4);
    X(-7.3);
    Z(-34);
    X(-2.9);
    play('', 20);
    wait(() => liftX(s.time) < 0.5);
    H(1.05);
    assert.equal(p.standing, 6, state());
    wait(() => liftX(s.time) > 5.72);
    H(9.9);
    Z(-45);
    J(-49.3);
    if (full) play('', 46);
    play('', 45);
    Z(-55.45);
    X(-2.2);
    play('c');
    X(-7, 'Shift');
    play('Shift e', 39, 'pass');
    assert.equal(s.stage, 3, state());
    X(-8);
    Z(-57.6);
    play('e', 75, 'descending');
    play('e', 86, 'wings');
    assert.ok(p.back && !p.climbing, state());
    z(7.7);
    x(5.1);
    if (!p.cutCd) play('c');
    x(-18);
    use('mic');
    assert.ok(s.wing.muted, state());
    if (full) {
      x(-17);
      z(0);
      x(-15);
      z(-9, true);
      x(-18.5, true);
      z(-11, true);
      x(-15, true);
      z(0.1, true);
      x(-7);
      z(7.7);
    }
    x(-4);
    if (!p.cutCd) play('c');
    x(17.8);
    use('coat');
    assert.ok(p.waiter, state());
    x(17);
    z(-1);
    x(15);
    z(-9.45);
    x(18);
    use('plate');
    assert.ok(p.tray, state());
    z(-10);
    x(7.2);
    z(-8.1);
    x(2.2);
    use('dinner');
    assert.ok(s.wing.served, state());
    x(-1.1);
    z(-16);
    x(0);
    if (full) {
      z(-17);
      x(15);
      z(-20);
      x(17);
      x(15);
      z(-17);
      x(0);
    }
    z(-20.4);
    use('cake');
    assert.ok(s.stolen, state());
    play('c');
    z(-16);
    x(-6.9);
    z(-15.27);
    x(-15);
    z(-20.95);
    x(-16);
    use('exit');
    assert.ok(s.cart, state());
    let last = '';
    for (let j = 0; j < 2600 && s.phase === 'heist'; j++) {
      const a = winningInput(s),
        key = (a.mx === 1 ? 'd' : a.mx === -1 ? 'a' : '') + (a.fire ? ' f' : '');
      play(key, 1);
      if (last === key && !a.fire) {
        log.pop();
        log.at(-1).n++;
      }
      last = key;
    }
  } else {
    Z(-6);
    Z(-9.6, 'Shift');
    Z(-10.45);
    J(-14.65);
    if (full) {
      X(-2);
      Z(-17);
      X(0);
    }
    Z(-22.8);
    X(3.5);
    play('', 21);
    H(7.5);
    X(8);
    Z(-25.65);
    Z(-28.45, 'Shift');
    Z(-31.5);
    J(-35.6);
    Z(-40);
    play('e', 56, 'seal');
    assert.equal(s.stage, 2, state());
    assert.ok(p.back);
    x(-2);
    z(-4);
    use('uniform');
    assert.ok(p.porter, state());
    x(0);
    z(-10.2);
    wait(() => s.rail.dogs[0].z > -13.1);
    z(-12.6);
    use('badge');
    assert.ok(p.checked, state());
    z(-21);
    z(-23.6);
    z(-26.9, true);
    x(3, true);
    use('key', true);
    assert.ok(s.rail.key, state());
    x(0, true);
    play('c');
    z(-36.5);
    use('lock');
    assert.ok(s.rail.open, state());
    z(-46);
    use('climb');
    assert.ok(p.roofDone, state());
    if (full) {
      X(10);
      Z(-50);
      X(8);
    }
    Z(-50.7);
    Z(-53.1, 'Shift');
    Z(-55);
    X(5.35);
    X(1.6);
    X(0);
    Z(-60);
    for (const n of seals[s.code]) play(String(n));
    assert.equal(s.stage, 3, state());
    Z(-63.4);
    J(-67.72);
    Z(-69.8);
    if (!full) wait(() => !p.cutCd);
    Z(-72.3, 'Shift');
    Z(-75);
    X(-3.85);
    play('', 21);
    H(-7.9);
    play('c');
    Z(-80.24, 'Shift');
    play('Shift e', 40, 'inspector');
    assert.equal(s.stage, 4, state());
    Z(-85.45);
    J(-89.5);
    if (full) {
      X(-10);
      Z(-94);
      X(-8);
    }
    Z(-96.8);
    J(-101);
    Z(-104.85);
    Z(-107.5, 'Shift');
    Z(-110.5);
    J(-114.7);
    Z(-119);
    play('e', 32);
  }
  assert.equal(s.phase, 'won', state());
  if (full) assert.equal(grade(s).rank, 'S', state());
  return { log, total: grade(s).total };
}
if (process.argv[1]?.endsWith('journey.mjs'))
  for (const m of [0, 1])
    try {
      console.log('PASS', m, journey(m).total);
    } catch (e) {
      console.error(e.message);
      process.exitCode = 1;
    }
