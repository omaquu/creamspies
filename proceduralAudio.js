// “The Spare Key” — a descending inner line under a held D, then a minor ii–V.
// Bass, second bass note, rootless piano voicing. MIDI pitches, concert key.
const head = [
  [38, 45, [53, 57, 60, 64]], // Dm9
  [38, 41, [53, 57, 61, 64]], // Dm(maj9)
  [36, 45, [53, 57, 60, 62]], // Dm7/C
  [35, 38, [53, 57, 59, 64]], // G13/B
  [34, 41, [53, 57, 60, 62]], // Bbmaj9
  [31, 38, [53, 57, 58, 62]], // Gm9
  [40, 46, [55, 58, 62, 65]], // Em7b5
  [33, 40, [55, 58, 61, 65]], // A7b9b13
];
const bridge = [
  [43, 38, [53, 57, 58, 62]], // Gm9 – C13 – Fmaj9
  [36, 43, [52, 57, 58, 62]],
  [41, 36, [52, 55, 57, 60]],
  [41, 45, [52, 55, 57, 60]],
  [34, 41, [50, 53, 57, 64]], // Bbmaj7#11 – Eb9 – Em7b5 – A7alt
  [39, 46, [49, 55, 58, 65]],
  head[6], head[7],
];
const form = [...head, ...head.slice(0, 6), head[6], [38, 42, [54, 60, 63, 69]], ...bridge, ...head];

// Beat, pitch, length in beats. Lay the eighths behind the beat. The little
// A–C / A–Ab–A turn comes back inside out after the bridge. Empty bars are
// intentional: leave the bassist and the room a chance to answer.
const hornLine = [
  [[.63,69,.31],[1,72,1.18],[2.63,69,.29],[3,68,.49],[3.64,69,.28]],
  [[0,64,1.96]], [], [[1.63,65,.28],[2,64,.61],[2.65,62,.32],[3,59,.84]],
  [[.63,60,.32],[1,62,1.76],[3.63,65,.3]], [[0,69,1.43],[2,67,.53],[2.63,62,.91]],
  [], [[1,61,.38],[1.63,64,.3],[2,65,1.02],[3.63,64,.31]],
  [[0,62,2.1]], [[2.63,69,.24],[3,73,.56],[3.63,69,.26]],
  [[0,72,1.9],[2.63,69,.28],[3,67,.46]], [],
  [[1,65,1.44],[2.63,64,.31],[3,62,.89]], [[.63,57,.29],[1,58,1.36]],
  [[2,62,.52],[2.63,65,.3],[3,67,.73]], [[.63,69,.31],[1,66,1.56]],
  [[0,67,2.25],[3,70,.47],[3.63,69,.31]], [[0,64,.87],[1.63,62,.27],[2,60,1.46]],
  [[1,57,1.85]], [], [[.63,62,.32],[1,65,.93],[2,69,.49],[2.63,72,1.25]],
  [[0,70,.48],[.63,67,.32],[1,65,1.66]], [], [[2,70,.5],[2.63,69,.3],[3,67,.8]],
  [[.63,65,.28],[1,62,1.25],[2.63,65,.29],[3,64,.47],[3.63,65,.25]],
  [[0,69,1.95]], [], [[2.63,71,.29],[3,69,.78]],
  [[0,65,1.82]], [[1,62,.52],[1.63,60,.33],[2,58,1.3]],
  [[.63,55,.31],[1,58,.81],[2,62,1.15]], [[0,61,1.47]],
];
const beat = 60 / 71;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

function noiseSweep(ctx, noise, output, at, from, to, life, volume, pan, attack) {
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
  const amp = ctx.createGain(), seat = ctx.createStereoPanner();
  source.buffer = noise;
  filter.type = 'bandpass';
  filter.Q.value = 1.15;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + life);
  amp.gain.setValueAtTime(0, at);
  amp.gain.linearRampToValueAtTime(volume, at + attack);
  amp.gain.exponentialRampToValueAtTime(.00001, at + life);
  seat.pan.value = pan;
  source.connect(filter).connect(amp).connect(seat).connect(output);
  source.start(at, Math.random() * .23);
  source.stop(at + life);
}

// One clock for the whole combo. Schedule on the audio timeline from the game
// loop: no intervals, and every source has a stop even if updates cease.
class Combo {
  constructor(ctx, output, noise) {
    this.ctx = ctx;
    this.noise = noise;
    this.output = output;
    const wave = (partials) => ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
    this.wood = wave([0, 1, .77, .44, .23, .14, .1, .08, .045]);
    this.felt = wave([0, 1, .42, .16, .08, .03, .04]);
    this.brass = wave([0, .76, 1, .8, .63, .42, .34, .27, .16, .08, .04]);
    this.count = 0;
  }

  stop() {
    if (!this.room) return;
    this.room.gain.setTargetAtTime(0, this.ctx.currentTime, .027);
    this.room = null;
  }

  update(state) {
    const now = this.ctx.currentTime;
    if (!this.room) {
      this.room = this.ctx.createGain();
      this.room.gain.value = .69;
      this.room.connect(this.output);
      // Two dark, asymmetric wall reflections, no feedback loop.
      for (const side of [-1, 1]) {
        const delay = this.ctx.createDelay(), wall = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain(), pan = this.ctx.createStereoPanner();
        delay.delayTime.value = .091 + side * .023;
        wall.frequency.value = 1400;
        gain.gain.value = .138;
        pan.pan.value = side * .86;
        this.room.connect(delay).connect(wall).connect(gain).connect(pan).connect(this.output);
      }
      this.next = now + .02;
    }
    if (this.next < now) this.next = now + .01; // Never replay a backlog after a stall.
    if (this.next > now + .19) return;
    this.playBeat(this.next, this.count++, state);
    this.next += beat;
  }

  // A short, bright string attack settles into the darker body of the note.
  string(wave, pitch, at, life, volume, pan) {
    const osc = this.ctx.createOscillator(), filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain(), seat = this.ctx.createStereoPanner();
    const bass = wave === this.wood;
    osc.setPeriodicWave(wave);
    osc.frequency.value = hz(pitch);
    osc.detune.setValueAtTime(bass ? 23 : 5, at);
    osc.detune.setTargetAtTime(0, at + .005, .029);
    filter.frequency.setValueAtTime(bass ? 850 : 2300, at);
    filter.frequency.exponentialRampToValueAtTime(bass ? 180 : 640, at + life * .55);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(volume, at + (bass ? .012 : .007));
    amp.gain.exponentialRampToValueAtTime(volume * .14, at + life * .8);
    amp.gain.linearRampToValueAtTime(0, at + life);
    seat.pan.value = pan;
    osc.connect(filter).connect(amp).connect(seat).connect(this.room);
    osc.start(at);
    osc.stop(at + life);
  }

  // Muted bell: scoop into the note, open briefly, then shade the bell and
  // let the lip vibrato in only on long notes. A little air precedes the buzz.
  horn(pitch, at, life, volume) {
    const osc = this.ctx.createOscillator(), bell = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain(), pan = this.ctx.createStereoPanner();
    const end = at + life;
    osc.setPeriodicWave(this.brass);
    osc.frequency.value = hz(pitch);
    osc.detune.setValueAtTime(life > .6 ? -56 : -22, at);
    osc.detune.linearRampToValueAtTime(2, at + .07);
    osc.detune.setValueAtTime(0, end - .092);
    osc.detune.linearRampToValueAtTime(life > .75 ? -79 : -13, end);
    if (life > .48) {
      const vibrato = this.ctx.createOscillator(), depth = this.ctx.createGain();
      vibrato.frequency.value = 4.93;
      depth.gain.setValueAtTime(0, at + .18);
      depth.gain.linearRampToValueAtTime(14, end - .1);
      vibrato.connect(depth).connect(osc.detune);
      vibrato.start(at);
      vibrato.stop(end);
    }
    bell.Q.value = 2;
    bell.frequency.setValueAtTime(760, at);
    bell.frequency.linearRampToValueAtTime(1690, at + .078);
    bell.frequency.exponentialRampToValueAtTime(840, end);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(volume, at + .062);
    amp.gain.linearRampToValueAtTime(volume * .71, end - .1);
    amp.gain.linearRampToValueAtTime(0, end + .018);
    pan.pan.value = .23;
    osc.connect(bell).connect(amp).connect(pan).connect(this.room);
    osc.start(at);
    osc.stop(end + .018);
    this.rustle(at - .012, 1750, 900, .17, .024, .2);
  }

  rustle(at, from, to, life, volume, pan, attack = .008) {
    noiseSweep(this.ctx, this.noise, this.room, at, from, to, life, volume, pan, attack);
  }

  tom(at, pitch, volume) {
    const skin = this.ctx.createOscillator(), amp = this.ctx.createGain();
    skin.frequency.setValueAtTime(pitch * 2.1, at);
    skin.frequency.exponentialRampToValueAtTime(pitch, at + .07);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(volume, at + .005);
    amp.gain.exponentialRampToValueAtTime(.0001, at + .45);
    skin.connect(amp).connect(this.room);
    skin.start(at);
    skin.stop(at + .45);
    this.rustle(at, 2900, 330, .13, volume * .66, -.2);
  }

  playBeat(at, count, { map, shadow, tension = 0, alarm, boss }) {
    const pulse = count % 4, bar = Math.floor(count / 4) % form.length;
    const [root, reply, keys] = form[bar];
    const next = form[(bar + 1) % form.length][0];
    const key = map === 1 ? 3 : 0;
    const heat = boss ? 1 : Math.max(tension, alarm ? .84 : 0);
    const backbeat = pulse % 2, swing = at + .63 * beat;
    const walking = heat > .45 || (bar >= 16 && bar < 22);
    const bass = (note, time, length, level) => {
      this.string(this.wood, note + key, time, length, level, -.08);
      this.rustle(time, 1080, 360, .087, .054, -.08);
    };
    if (boss) {
      // A straight 3+3+2 across the swung brush part.
      if (pulse !== 2) {
        const hit = pulse === 1 ? at + beat / 2 : at;
        this.tom(hit, [57, 98, 0, 74][pulse], .19);
        bass(pulse === 1 ? reply : root, hit, .55, .136);
      }
    } else if (!backbeat) {
      bass(pulse ? reply : root, at, walking ? .75 : 1.32, pulse ? .092 : .126);
    } else if (walking) {
      bass(pulse === 1 ? keys[0] - 12 : next + (next > reply ? -1 : 1), at, .69, .098);
    }
    if (!pulse || (pulse === 2 && (bar % 2 || heat > .6))) {
      const start = pulse ? swing : at + (bar % 4 === 2 ? .59 * beat : .027);
      const life = pulse || boss ? .54 : 2.2;
      keys.forEach((note, i) => this.string(this.felt, note + key, start + i * .012, life, .034, -.38 + i * .05));
    }
    const shade = shadow && !boss ? .58 : 1;
    if (backbeat) {
      this.rustle(at, 3400, 950, .54, .063 * shade, .42, .036);
      this.rustle(at + .015, 5300, 3300, .136, .048 * shade, .31);
    } else this.rustle(at, 1050, 3300, .69, .034 * shade, -.42, .31);
    if (heat || (bar % 4 === 3 && backbeat)) {
      this.rustle(swing, 6200, 3700, .21, .018 + .051 * heat, -.26);
    }
    // Trade the second chorus with the pianist; keep the melody, change the phrasing.
    const solo = Math.floor(count / (form.length * 4)) % 2 && bar < 16;
    for (const [pos, pitch, length] of hornLine[bar]) {
      if (Math.floor(pos) !== pulse) continue;
      const start = at + (pos - pulse) * beat + .029;
      if (solo) this.string(this.felt, pitch + key, start, length * beat + .31, .068, -.19);
      else this.horn(pitch + key, start, length * beat, (.083 + .014 * heat) * shade);
    }
  }
}

// Effects have their own bus: turning them down never mutes the crew's voices.
export class Foley {
  constructor(listener) {
    const ctx = (this.context = listener.context);
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.65;
    this.output = listener.getInput();
    this.bus.connect(this.output);
    this.musicOn = true;
    this.muted = false;
    this.nextStep = 0;
    this.nextDrop = 0;
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  resume() {
    return this.context.resume();
  }

  music(on) {
    this.musicOn = !!on;
    if (!on) this.combo?.stop();
  }

  mute(enabled) {
    this.muted = enabled;
    this.bus.gain.setTargetAtTime(enabled ? 0 : 0.65, this.context.currentTime, 0.012);
  }

  // Renew a short lease on each source while the game is ticking. Both the
  // fade and the hard stop run on the audio thread, including in a hidden tab.
  _loop(name, wave, hz, volume, pan = 0) {
    const ctx = this.context, now = ctx.currentTime;
    if (!volume || this.muted) {
      const loop = this[name];
      if (loop) {
        loop.gain.cancelScheduledValues(now);
        loop.gain.setTargetAtTime(0, now, .029);
        this[name] = null;
      }
      return;
    }
    if (!this[name] || this[name].until <= now) {
      const amp = ctx.createGain(), seat = ctx.createStereoPanner();
      let source, pitch;
      if (wave === 'noise') {
        source = ctx.createBufferSource();
        source.buffer = this.noise;
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = .67;
        pitch = filter.frequency;
        source.connect(filter).connect(amp);
        source.start(now, Math.random());
      } else {
        source = ctx.createOscillator();
        source.type = wave;
        pitch = source.frequency;
        source.connect(amp);
        source.start(now);
      }
      pitch.value = hz;
      seat.pan.value = pan;
      amp.gain.value = 0;
      amp.connect(seat).connect(this.bus);
      this[name] = { source, pitch, gain: amp.gain };
    }
    const loop = this[name];
    loop.pitch.setTargetAtTime(hz, now, .025);
    loop.gain.cancelScheduledValues(now);
    loop.gain.setTargetAtTime(volume, now, .025);
    loop.gain.setTargetAtTime(0, now + .18, .035);
    loop.until = now + .51;
    loop.source.stop(loop.until);
  }

  _ambience({ outside, drone, hack = 0, alarm, laser = 0 }) {
    const t = this.context.currentTime;
    const proximity = Math.max(0, Math.min(1, laser));
    this._loop('hum', 'triangle', 93 + 74 * proximity + 3 * Math.sin(t * 27), .038 * proximity);
    this._loop('siren', 'triangle', 610 + 154 * Math.sin(t * 7), alarm ? .033 : 0);
    this._loop('rotor', 'triangle', 127 + 4 * Math.sin(t * 12), drone ? .034 : 0, -.26);
    this._loop('prop', 'triangle', 259 + 5 * Math.sin(t * 18), drone ? .015 : 0, .28);
    this._loop('scanner', 'sine', 137 + hack * 111, hack ? .018 : 0);
    const pin = Math.ceil(12 * hack);
    if (pin && pin !== this.pin && !this.muted) {
      this._burst(2750, 1300, .063, .113, 0, 'noise');
      this._burst(435 + 26 * pin, 394 + 26 * pin, .084, .046, .01);
    }
    this.pin = pin;

    // Gutter wash on one side, finer pavement hiss on the other. Individual
    // drops land across the stereo field independently of the noise beds.
    this._loop('gutter', 'noise', 510 + 80 * Math.sin(t * .81), outside ? .082 : 0, -.66);
    this._loop('pavement', 'noise', 2310 + 270 * Math.sin(t * .53), outside ? .042 : 0, .67);
    if (outside && !this.muted && t >= this.nextDrop) {
      const pitch = 1800 + Math.random() * 4300;
      noiseSweep(this.context, this.noise, this.bus, t, pitch, pitch * .32,
        .067 + .081 * Math.random(), .042 + Math.random() * .074, Math.random() * 2 - 1, .003);
      this.nextDrop = t + .035 + Math.random() * .195;
    }
  }

  update(dt, state = {}) {
    const { moving, crouch } = state;
    if (state.active && this.musicOn) {
      this.combo ??= new Combo(this.context, this.output, this.noise);
      this.combo.update(state);
    } else this.combo?.stop();
    this._ambience(state.active === false ? {} : state);
    const { climbing, rope, airborne, drone, outside } = state;
    this.outside = outside;
    const contact = moving && !drone && state.active !== false && (!airborne || climbing || rope);
    const gait = !contact ? null : climbing ? 'climb' : rope ? 'rope' : crouch ? 'sneak' : 'stride';
    if (this.gait !== gait) {
      this.gait = gait;
      this.paw = 0;
      this.nextStep = 0;
    } else this.nextStep -= dt;
    if (gait && this.nextStep <= .00001) {
      if (!this.muted) this._step(crouch, this.paw, gait);
      // Match actors.strideLength at nominal street or indoor speed. Front
      // and rear paws plant a quarter-cycle apart; boots a half-cycle apart.
      let spacing = 1.72 / (2 * (outside ? 4.85 : state.alarm ? 5.7 : 5.15));
      if (climbing) spacing = .325;
      else if (rope) spacing = 1.24 / (2 * 3.15);
      else if (crouch) spacing = 1 / (4 * (outside ? 1.85 : 2.26));
      this.nextStep = Math.max(.03, this.nextStep + spacing);
      this.paw = (this.paw + 1) % 4;
    }
  }

  // A pitch sweep and a swept band of noise share the same attack/hold/decay.
  _burst(from, to, duration, level, delay = 0, wave = 'sine', hold = 0.08) {
    const ctx = this.context;
    const start = ctx.currentTime + delay,
      end = start + duration;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(level, start + 0.004);
    amp.gain.linearRampToValueAtTime(level * 0.8, start + Math.max(0.005, duration * hold));
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    amp.connect(this.bus);

    let source, pitch;
    if (wave === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = this.noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.15;
      source.connect(filter).connect(amp);
      pitch = filter.frequency;
      source.start(start, Math.random() * 0.2);
    } else {
      source = ctx.createOscillator();
      source.type = wave;
      source.connect(amp);
      pitch = source.frequency;
      source.start(start);
    }
    pitch.setValueAtTime(from, start);
    pitch.exponentialRampToValueAtTime(to, end);
    source.stop(end);
  }

  _notes(notes, spacing, length, volume, wave = 'triangle') {
    notes.forEach((hz, i) => this._burst(hz, hz, length, volume, spacing * i, wave, 0.22));
  }

  _step(crouch, paw = 0, gait = 'stride') {
    const pitch = 137 + Math.random() * 32;
    const side = (crouch ? paw >= 2 : paw % 2) ? .34 : -.34;
    const rub = (from, to, life, volume, delay = 0) => noiseSweep(this.context, this.noise, this.bus,
      this.context.currentTime + delay, from, to, life, volume, side, .005);
    if (gait === 'climb') {
      rub(2500, 580, .21, .22);
      this._burst(pitch * 2, 202, .13, .083, .039);
      rub(4100, 2400, .051, .098, .069);
    } else if (gait === 'rope') {
      rub(670, 1740, .24, .12);
      this._burst(pitch, 119, .34, .071);
      this._burst(pitch * 2, 243, .28, .034, .012);
    } else {
      // A cat places its rear pad into the same print as its front one.
      const weight = crouch ? [.35, .25, .32, .27][paw] : paw % 2 ? .93 : 1;
      this._burst(pitch + (crouch && paw % 2 ? 46 : 0), 64, .117, .106 * weight);
      rub(1460, 340, .136, .175 * weight, .006);
      rub(this.outside ? 4150 : 2120, 840, .109, (this.outside ? .14 : .069) * weight, .043);
    }
  }

  _latch(delay = 0, size = 1) {
    this._burst(3660 / size, 910 / size, .066, .24, delay, 'noise');
    this._burst(540 / size, 249 / size, .081, .134, delay + .006);
    this._burst(1330 / size, 1320 / size, .142, .032, delay + .012);
  }

  _impact(delay, level) {
    this._burst(154, 48, .24, .26 * level, delay);
    this._burst(1230, 262, .214, .34 * level, delay, 'noise');
    this._burst(248, 111, .14, .094 * level, delay + .058);
  }

  play(type) {
    if (this.muted) return;
    switch (type) {
      case 'bravo': // scattered handclaps over the orchestra's closing chord
        for(let i=0;i<32;i++) this._burst(710+i%5*116,480+i%3*136,.14,.044,i*.052,'noise',.32);
        for(const h of [146.83,220,261.63,349.23]) this._burst(h,h,1.35,.035,0,'triangle',.29);
        break;
      case 'milk': // Glass neck, cap, two bubbles.
        this._burst(1296, 1288, .392, .092);
        this._burst(2630, 2610, .158, .031);
        this._burst(335, 585, .113, .102, .058);
        this._burst(519, 847, .09, .069, .138);
        break;
      case 'buy':
        this._latch();
        this._latch(.094, 1.65);
        this._burst(1366, 1361, .53, .078, .116);
        this._burst(1923, 1913, .46, .037, .116);
        break;
      case 'deny':
        this._latch(0, 1.83);
        this._burst(172, 129, .238, .098, .049, 'triangle', .45);
        break;
      case 'climb':
        this._burst(3340, 870, .256, .219, 0, 'noise', .24);
        this._burst(1740, 530, .168, .17, .053, 'noise');
        this._burst(260, 154, .176, .093, .089);
        break;
      case 'rope': // Loaded cable, two slightly inharmonic partials.
        this._burst(2250, 480, .178, .194, 0, 'noise');
        this._burst(149, 114, .72, .13);
        this._burst(307, 235, .59, .079);
        this._burst(473, 364, .41, .042);
        break;
      case 'double':
        this._burst(800, 3700, .26, .183, 0, 'noise', .32);
        this._burst(3400, 660, .251, .192, .096, 'noise', .24);
        this._burst(114, 75, .155, .162);
        break;
      case 'scout':
        this._latch(0, .74);
        this._burst(58, 135, .48, .087, .055, 'triangle', .59);
        this._burst(121, 273, .52, .043, .055);
        this._burst(470, 2570, .44, .193, .06, 'noise', .49);
        break;
      case 'cut': // Shutter: release, slats, stop, rebound.
        this._latch(0, 1.2);
        for (let n = 0; n < 6; n++) this._burst(2400, 495, .093, .195, .061 + n * .042, 'noise');
        this._impact(.326, 1.05);
        this._latch(.432, 2.1);
        break;
      case 'hackStart':
        this._latch(0, .89);
        this._burst(117, 243, .241, .088, .048, 'triangle');
        this._burst(4200, 1780, .115, .127, .06, 'noise');
        break;
      case 'link':
        this._latch(0, 1.4);
        this._latch(.076, .83);
        this._burst(583, 587, .422, .062, .08);
        this._burst(880, 879, .409, .044, .111);
        break;
      case 'boss':
        this._impact(0, .92);
        this._impact(.271, .65);
        this._impact(.54, .82);
        for (const pitch of [73, 110, 156, 207])
          this._burst(pitch * 1.03, pitch, .93, .073, .045, 'triangle', .39);
        break;
      case 'hit':
        this._impact(0, 1.13);
        this._burst(3590, 780, .14, .27, .009, 'noise');
        this._burst(710, 119, .35, .218, .104, 'noise');
        break;
      case 'enter':
        this._latch(0, 1.48);
        this._burst(970, 174, .57, .216, .03, 'noise', .28);
        this._impact(.34, .68);
        this._latch(.419, 1.15);
        break;
      case 'rain':
        this._burst(810, 2500, .75, .123, 0, 'noise', .53);
        for (const delay of [0, .089, .244, .559])
          this._burst(5230, 1380, .089, .148, delay, 'noise');
        break;
      case 'intel': // Paper slide, camera shutter and film wind.
        this._burst(1580, 4700, .249, .149, 0, 'noise', .34);
        this._latch(.154, .71);
        this._latch(.213, 1.18);
        this._burst(480, 236, .28, .065, .259, 'triangle', .41);
        break;
      case 'start':
        this._latch(0, 1.55);
        this._notes([147, 220, 262, 330], .031, .69, .078, 'sine');
        this._burst(87, 73, .49, .113, .01);
        break;
      case 'capture': // Two blasts of the guard's whistle.
        for (const delay of [0, 0.2]) {
          this._burst(1420, 1840, 0.17, 0.094, delay, 'sine', 0.64);
          this._burst(1452, 1872, 0.17, 0.047, delay, 'sine', 0.59);
          this._burst(3200, 2100, 0.15, 0.055, delay, 'noise', 0.44);
        }
        break;
      case 'rescue':
        this._notes([523, 659, 784, 1047], 0.072, 0.26, 0.14);
        break;
      case 'pickup':
        this._notes([988, 1319], 0.062, 0.21, 0.11, 'sine');
        this._burst(2638, 2622, 0.17, 0.032, 0.062);
        break;
      case 'hack':
        this._latch();
        this._latch(.085, 1.5);
        this._notes([587, 880], .081, .36, .067, 'sine');
        break;
      case 'steal':
        this._burst(175, 523, 0.33, 0.13, 0, 'triangle', 0.64);
        this._notes([523, 784, 1047, 1568], 0.095, 0.37, 0.095, 'sine');
        break;
      case 'win':
        this._notes([440, 523, 440, 415, 440, 587], .119, .34, .087);
        for (const pitch of [73, 147, 220, 277, 330, 370])
          this._burst(pitch, pitch, 1.03, .057, .59, 'sine', .19);
        break;
      case 'busted':
        this._notes([330, 311, 294], 0.176, 0.31, 0.16);
        this._burst(277, 83, 0.74, 0.15, 0.52, 'triangle', 0.59);
        this._burst(139, 42, 0.74, 0.11, 0.52, 'sine', 0.59);
        break;
      case 'jump':
        this._burst(142, 65, .135, .146);
        this._burst(530, 2760, .21, .29, 0, 'noise', .22);
        this._burst(2680, 790, .18, .157, .06, 'noise');
        break;
      case 'jam':
        this._burst(1540, 395, 0.12, 0.25, 0, 'noise');
        this._burst(173, 105, 0.26, 0.082, 0.05, 'square', 0.35);
        break;
      case 'g0': // Laser pointer
        this._burst(1820, 340, 0.15, 0.087, 0, 'triangle', 0.34);
        break;
      case 'g1': // Yarn bouncing to a stop
        this._burst(460, 75, 0.23, 0.17);
        this._burst(325, 88, 0.14, 0.12, 0.16);
        this._burst(220, 95, 0.09, 0.075, 0.27);
        break;
      case 'g2': // Cream spray
        this._burst(4400, 1800, 0.41, 0.19, 0, 'noise', 0.61);
        this._burst(620, 215, 0.11, 0.083, 0.2);
        break;
      case 'g3': // Silent cast; the chime belongs to the sleeping guard.
        return;
      case 'sleep':
        this._notes([1319, 988, 784, 659], 0.087, 0.39, 0.066, 'sine');
        this._burst(332, 164, 0.57, 0.055, 0.12);
        break;
      case 'rat': // Two different rising chirps with a hiccup on the second.
        this._burst(1310, 2570, 0.084, 0.085, 0, 'sine', 0.72);
        this._burst(1680, 3140, 0.064, 0.073, 0.105, 'sine', 0.78);
        this._burst(3130, 1520, 0.087, 0.07, 0.159);
        break;
      case 'creak':
        this._burst(390, 1810, 0.42, 0.19, 0, 'noise', 0.41);
        for (let i = 0; i < 6; i++)
          this._burst(174 + i * 28, 240 + i * 30, 0.088, 0.045, i * 0.046, 'sawtooth');
        break;
      case 'alert':
        this._notes([622, 932, 1244], 0.067, 0.21, 0.115);
        this._burst(156, 311, 0.26, 0.12, 0, 'triangle', 0.6);
        break;
      case 'rage':
        for (const delay of [0, 0.176]) {
          this._burst(192, 61, 0.25, 0.115, delay, 'sawtooth', 0.22);
          this._burst(720, 184, 0.32, 0.27, delay, 'noise');
        }
        break;
      case 'box': // Corrugated shuffle
        this._burst(396, 1170, 0.14, 0.15, 0, 'noise');
        this._burst(690, 163, 0.25, 0.23, 0.11, 'noise');
        this._burst(137, 72, 0.19, 0.087, 0.116);
        break;
      case 'drone':
        this._burst(89, 163, 0.55, 0.064, 0, 'sawtooth', 0.48);
        this._burst(530, 1150, 0.41, 0.13, 0, 'noise');
        this._notes([1661, 1244], 0.095, 0.127, 0.072, 'sine');
        break;
      case 'wet':
        this._burst(3500, 560, 0.195, 0.17, 0, 'noise');
        this._burst(360, 870, 0.101, 0.082, 0.026);
        this._burst(691, 1030, 0.074, 0.046, 0.138);
        break;
      case 'slam':
        this._burst(141, 35, 0.48, 0.29);
        this._burst(1520, 214, 0.34, 0.42, 0, 'noise');
        this._burst(397, 290, 0.39, 0.073, 0.03, 'triangle');
        break;
      case 'wire':
        this._burst(3800, 1030, 0.07, 0.28, 0, 'noise');
        this._burst(1620, 206, 0.122, 0.057, 0.024, 'square');
        break;
      case 'unlock':
        this._burst(540, 148, 0.095, 0.134, 0, 'triangle');
        this._burst(2180, 770, 0.126, 0.184, 0.076, 'noise');
        this._notes([784, 1175, 1568], 0.07, 0.23, 0.089, 'sine');
        break;
      case 'vote':
        this._notes([659, 880], 0.046, 0.137, 0.085);
        break;
      case 'error':
        this._notes([247, 185], 0.099, 0.148, 0.055, 'square');
        break;
      case 'tick':
        this._burst(1480, 928, 0.054, 0.064);
        break;
      case 'g4': // Cardboard flaps
        this._burst(1100, 320, 0.19, 0.29, 0, 'noise');
        this._burst(820, 260, 0.17, 0.28, 0.11, 'noise');
        this._burst(161, 96, 0.13, 0.13, 0.12, 'triangle');
        break;
      case 'g5': // EMP power-down
        this._burst(1120, 43, 0.54, 0.115, 0, 'sawtooth', 0.29);
        this._burst(220, 35, 0.64, 0.22);
        break;
      case 'g6': // Squeaky decoy
        this._burst(640, 1290, 0.14, 0.12, 0, 'triangle', 0.75);
        this._burst(1290, 770, 0.19, 0.105, 0.108, 'triangle', 0.49);
        break;
      case 'g7': // Grapple cable and catch
        this._burst(290, 1430, 0.29, 0.08, 0, 'triangle', 0.64);
        this._burst(670, 4520, 0.26, 0.23, 0, 'noise', 0.68);
        this._burst(850, 172, 0.12, 0.13, 0.245, 'triangle');
        break;
      case 'click':
        this._burst(940, 510, 0.052, 0.098, 0, 'triangle');
        break;
      case 'step':
        this._step(false);
        break;
      case 'land':
        this._impact(0, .83);
        this._burst(this.outside ? 4600 : 2660, 780, .173, .183, .058, 'noise');
        this._burst(690, 326, .17, .137, .114, 'noise');
        break;
    }
  }
}
