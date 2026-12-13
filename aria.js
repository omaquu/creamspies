// “Velours” — eight bars over the D-minor head of the club band. Entries
// are beats from the top, concert MIDI note, vowel and breath pressure.
const notes = [
  [0, 69, 'o', 0.72],
  [1.8, 72, 'a', 0.84],
  [2.5, 74, 'a', 0.89],
  [3.6, 76, 'e', 0.76],
  [4.1, 77, 'a', 0.94],
  [5.7, 76, 'e', 0.72],
  [6.2, 73, 'o', 0.65],
  [7.5, 0],
  [8, 74, 'i', 0.56],
  [8.65, 72, 'e', 0.68],
  [9.1, 69, 'o', 0.74],
  [10.45, 67, 'u', 0.6],
  [11, 65, 'o', 0.56],
  [11.5, 67, 'a', 0.68],
  [12, 71, 'a', 0.86],
  [13.7, 69, 'o', 0.68],
  [14.2, 67, 'u', 0.51],
  [15.4, 0],
  [16, 65, 'o', 0.58],
  [16.65, 70, 'e', 0.69],
  [17.5, 74, 'a', 0.81],
  [18.8, 77, 'a', 0.88],
  [19.55, 76, 'e', 0.74],
  [20, 79, 'a', 0.96],
  [21, 77, 'a', 0.85],
  [21.5, 74, 'o', 0.71],
  [22, 70, 'u', 0.61],
  [23.25, 0],
  [24, 67, 'e', 0.63],
  [24.5, 70, 'e', 0.73],
  [25, 74, 'a', 0.86],
  [25.55, 77, 'a', 0.9],
  [26, 81, 'a', 1],
  [28.2, 79, 'e', 0.81],
  [28.7, 76, 'o', 0.74],
  [29.2, 73, 'o', 0.65],
  [29.65, 69, 'u', 0.57],
  [31.45, 0],
  [32, 0],
];
const vowels = {
  // jaw, lip width, first three formants
  a: [1, 1, 845, 1380, 2830],
  e: [0.68, 1.12, 590, 1980, 2760],
  i: [0.42, 1.18, 345, 2310, 3080],
  o: [0.81, 0.73, 565, 970, 2760],
  u: [0.53, 0.61, 385, 855, 2570],
};
export const sampleRate = 24000;
const beat = 60 / 71,
  length = Math.round(32 * beat * sampleRate),
  period = length / sampleRate;
const tau = Math.PI * 2,
  { sin, cos, min, max } = Math;
function ease(t) {
  const u = min(1, max(0, t));
  return u * u * (3 - 2 * u);
}
const mix = (a, b, k) => a + (b - a) * k;

// One continuous clock for the vocal tract and the facial rig, including
// portamento, a delayed widening vibrato and rests to refill the lungs.
export function phraseAt(seconds) {
  const t = ((seconds % period) + period) % period;
  let i = 0;
  while (notes[i + 1][0] * beat <= t) ++i;
  const [start, note, vowel, dynamic] = notes[i],
    next = notes[i + 1];
  const age = t - start * beat,
    left = next[0] * beat - t;
  if (!note) return { hz: 0, jaw: 0, width: 1, power: 0, inhale: sin((Math.PI * age) / (age + left)) };
  const [, last, prev, level] = notes[i - 1] ?? [];
  const slide = ease(age / (last ? 0.068 + 0.009 * Math.abs(note - last) : 0.144));
  const color = ease(age / 0.14),
    a = vowels[prev ?? vowel],
    b = vowels[vowel];
  const onset = last ? 0.81 + 0.19 * ease(age / 0.1) : ease(age / 0.125);
  const release = next[1] ? 0.81 + 0.19 * ease(left / 0.068) : ease(left / 0.29);
  const swell = sin((Math.PI * age) / (age + left));
  const wobble = sin(tau * 5.61 * t + 0.81 * sin(4 * t) + 0.23 * sin(9 * t));
  const vibrato = (0.11 + 0.32 * ease(age / 0.42) + 0.05 * swell) * wobble;
  const pitch = mix(last || note - 1.08, note, slide) + vibrato + 0.045 * sin(t * 9.3) + 0.014 * sin(t * 67);
  const power =
    mix(level ?? dynamic, dynamic, color) * onset * release * (0.83 + 0.17 * swell + 0.042 * wobble);
  return {
    hz: 440 * 2 ** ((pitch - 69) / 12),
    vowel,
    power,
    inhale: 0,
    jaw: mix(a[0], b[0], color) * (0.45 + 0.55 * power) * onset * release,
    width: mix(a[1], b[1], color),
    f1: mix(a[2], b[2], color),
    f2: mix(a[3], b[3], color),
    f3: mix(a[4], b[4], color),
  };
}

// Sample the resonances at actual harmonics, not fixed-frequency oscillators.
// A soprano opens up on high notes, tuning the first resonance to the pitch.
const resonance = (x, w) => 1 / (1 + (x / w) ** 2);
function spectrum(v, out) {
  if (!v.hz) return out.fill(0);
  const f1 = max(v.f1, v.hz * 1.04);
  let energy = 0;
  for (let k = 1; k <= out.length; k++) {
    const h = k * v.hz;
    const amp =
      ((0.095 +
        1.3 * resonance(h - f1, 131) +
        0.83 * resonance(h - v.f2, 157) +
        0.51 * resonance(h - v.f3, 185) +
        0.37 * resonance(h - 3310, 231) +
        0.16 * resonance(h - 4160, 250)) *
        (1 - ease((h - 5100) / 1800))) /
      k ** (1.43 - 0.45 * v.power);
    energy += amp * amp;
    out[k - 1] = amp;
  }
  const gain = (0.29 * v.power) / Math.sqrt(energy);
  for (let k = 0; k < out.length; k++) out[k] *= gain;
}
function noise(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return seed / 2147483648;
  };
}
export function renderVoice() {
  const pcm = new Float32Array(length),
    amps = new Float64Array(16),
    target = amps.slice(),
    delta = amps.slice();
  const random = noise(1871),
    block = 64;
  let phase = 0,
    hz = 0,
    air = 0,
    low = 0,
    high = 0;
  for (let i = 0; i < length; i += block) {
    const count = min(length - i, block),
      v = phraseAt((i + count) / sampleRate);
    spectrum(v, target);
    for (let k = 0; k < amps.length; k++) delta[k] = (target[k] - amps[k]) / count;
    if (!hz) hz = v.hz;
    const drift = ((v.hz || hz) - hz) / count,
      breath = (0.012 * v.inhale + 0.006 * v.power - air) / count;
    for (let j = 0; j < count; j++) {
      phase += (tau * (hz += drift)) / sampleRate;
      if (phase > tau) phase -= tau;
      // Recurrence for sin(n*phase), with interpolated formant weights.
      let prev = 0,
        partial = sin(phase),
        sum = 0;
      const twice = 2 * cos(phase);
      for (let k = 0; k < amps.length; k++) {
        sum += partial * (amps[k] += delta[k]);
        const next = twice * partial - prev;
        prev = partial;
        partial = next;
      }
      low += 0.68 * (random() - low);
      high += 0.32 * (low - high);
      pcm[i + j] = sum + (low - high) * (air += breath);
    }
    hz = v.hz;
  }
  return pcm;
}

// A dark two-channel hall with separate first reflections and a diffuse tail.
function hall(ctx) {
  const rate = ctx.sampleRate,
    impulse = ctx.createBuffer(2, Math.round(2.35 * rate), rate);
  const random = noise(1934);
  for (let side = 0; side < 2; side++) {
    const data = impulse.getChannelData(side);
    let wall = 0;
    for (let i = Math.round(rate * 0.045); i < data.length; i++) {
      wall += 0.32 * (random() - wall);
      data[i] = wall * Math.exp((-3.1 * i) / rate);
    }
    for (const t of [0.024, 0.038, 0.057, 0.089]) data[Math.round(rate * (t + 0.006 * side))] += 4;
  }
  return impulse;
}

export class Aria {
  constructor(listener) {
    this.ctx = listener.context;
    this.out = listener.getInput();
  }
  update(active, timeSeconds) {
    const ctx = this.ctx;
    if (this.current) {
      const now = ctx.currentTime,
        { source, fader, origin } = this.current;
      if (active && Math.abs(now - origin - timeSeconds) < 0.145) return;
      fader.gain.setTargetAtTime(0, now, 0.019);
      source.stop(now + 0.14);
      this.current = null;
    }
    if (!active) return;
    if (!this.buffer) {
      this.buffer = ctx.createBuffer(1, length, sampleRate);
      this.buffer.copyToChannel(renderVoice(), 0);
      this.impulse = hall(ctx);
    }
    const source = ctx.createBufferSource(),
      fader = ctx.createGain(),
      wet = ctx.createGain(),
      room = ctx.createConvolver();
    source.buffer = this.buffer;
    source.loop = true;
    room.buffer = this.impulse;
    wet.gain.value = 0.29;
    fader.gain.value = 0;
    source.connect(room).connect(wet).connect(fader);
    source.connect(fader).connect(this.out);
    source.onended = () => {
      source.disconnect();
      room.disconnect();
      wet.disconnect();
      fader.disconnect();
    };
    const now = ctx.currentTime;
    fader.gain.setTargetAtTime(0.55, now, 0.033);
    source.start(now, ((timeSeconds % period) + period) % period);
    this.current = { source, fader, origin: now - timeSeconds };
  }
}
