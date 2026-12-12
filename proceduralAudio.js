// Effects have their own bus: turning them down never mutes the crew's voices.
export class Foley {
  constructor(listener) {
    const ctx = (this.context = listener.context);
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.65;
    this.bus.connect(listener.getInput());
    this.muted = false;
    this.nextStep = 0;
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  resume() {
    return this.context.resume();
  }

  mute(enabled) {
    this.muted = enabled;
    this.bus.gain.setTargetAtTime(enabled ? 0 : 0.65, this.context.currentTime, 0.012);
  }

  // Reuse each continuous oscillator, but fade even if a menu stops the update loop.
  _loop(name, wave, hz, volume) {
    const ctx = this.context,
      now = ctx.currentTime;
    if (!this[name]) {
      if (!volume) return;
      const source = ctx.createOscillator(),
        amp = ctx.createGain();
      source.type = wave;
      source.frequency.value = hz;
      amp.gain.value = 0;
      source.connect(amp).connect(this.bus);
      source.start();
      this[name] = { pitch: source.frequency, gain: amp.gain };
    }
    const { pitch, gain } = this[name];
    pitch.setTargetAtTime(hz, now, 0.025);
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(volume, now, 0.025);
    gain.setTargetAtTime(0, now + 0.15, 0.035);
  }

  update(dt, { alarm = false, laser = 0, moving = false, crouch = false } = {}) {
    const t = this.context.currentTime;
    const proximity = Math.max(0, Math.min(1, laser));
    this._loop('hum', 'sawtooth', 93 + 74 * proximity + 3 * Math.sin(t * 27), 0.053 * proximity);
    this._loop('siren', 'triangle', 630 + 185 * Math.sin(t * 9), alarm ? 0.068 : 0);
    if (!moving) this.nextStep = 0;
    else if ((this.nextStep -= dt) <= 0) {
      if (!this.muted) this._step(crouch);
      this.nextStep = crouch ? 0.49 : 0.285;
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

  _step(crouch) {
    const weight = crouch ? 0.32 : 1;
    const pitch = 125 + Math.random() * 30;
    this._burst(pitch, 58, 0.095, 0.11 * weight);
    this._burst(1450, 360, 0.115, 0.095 * weight, 0.008, 'noise');
  }

  play(type) {
    if (this.muted) return;
    switch (type) {
      case 'start':
        this._notes([196, 294, 349, 392], 0.092, 0.24, 0.17);
        this._burst(110, 63, 0.38, 0.16, 0.27);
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
        this._notes([440, 1175, 587, 1480], 0.055, 0.085, 0.048, 'square');
        break;
      case 'steal':
        this._burst(175, 523, 0.33, 0.13, 0, 'triangle', 0.64);
        this._notes([523, 784, 1047, 1568], 0.095, 0.37, 0.095, 'sine');
        break;
      case 'win':
        this._notes([392, 523, 659, 784, 988, 1047], 0.116, 0.48, 0.145);
        this._notes([131, 196, 262], 0.29, 0.72, 0.17, 'sine');
        break;
      case 'busted':
        this._notes([330, 311, 294], 0.176, 0.31, 0.16);
        this._burst(277, 83, 0.74, 0.15, 0.52, 'triangle', 0.59);
        this._burst(139, 42, 0.74, 0.11, 0.52, 'sine', 0.59);
        break;
      case 'jump':
        this._burst(205, 680, 0.19, 0.12, 0, 'sine', 0.44);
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
        this._burst(141, 45, 0.18, 0.22);
        this._burst(1230, 280, 0.19, 0.21, 0, 'noise');
        break;
    }
  }
}
