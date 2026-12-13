import { Peer } from 'peerjs';
import * as THREE from 'three';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function token(length) {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(length)),
    (byte) => alphabet[byte % alphabet.length]
  ).join('');
}

// One receive-only and one send-only call per pair. Answering never grants access
// to our microphone; each player can start/stop talking independently.
class Voice {
  constructor(listener) {
    this.listener = listener;
  }

  receive(call) {
    this.hangUp();
    this.incoming = call;
    const end = () => {
      if (this.incoming === call) this.hangUp();
    };
    call.once('error', end);
    call.once('close', end);
    call.once('stream', (stream) => {
      if (this.incoming !== call || !stream?.getAudioTracks().length) return;
      // Chromium needs an active media element for WebRTC playout. Only the
      // positional Web Audio graph is audible, never this unspatialized sink.
      const sink = (this.sink = new Audio());
      sink.muted = true;
      sink.srcObject = stream;
      sink.play().catch(() => {});
      this.attach(this.avatar);
    });
    call.answer();
  }

  attach(avatar) {
    this.avatar = avatar;
    if (!this.sink || !avatar) return;
    if (!this.sound) {
      this.sound = new THREE.PositionalAudio(this.listener);
      this.sound.position.y = 1.1;
      this.sound.setRefDistance(2.5).setRolloffFactor(1.7);
      this.sound.setMediaStreamSource(this.sink.srcObject);
    }
    if (this.sound.parent !== avatar) avatar.add(this.sound);
  }

  hangUp() {
    const call = this.incoming;
    this.incoming = null;
    call?.close();
    if (this.sound) {
      this.sound.removeFromParent();
      this.sound.disconnect();
      this.sound.gain.disconnect();
      this.sound = null;
    }
    if (this.sink) {
      this.sink.pause();
      this.sink.srcObject = null;
      this.sink = null;
    }
  }
}

export class Crew {
  constructor(listener, callbacks = {}, peerOptions = {}) {
    this.listener = listener;
    this.callbacks = callbacks;
    this.peerOptions = peerOptions;
    this.isHost = false;
    this.code = this.id = '';
    this.links = new Map();
    this.micVersion = 0;
    this.voices = new Map();
    this.waiting = new Map();
  }

  async host() {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this._open(token(4), true);
      } catch (error) {
        if (error.type !== 'unavailable-id' || attempt >= 3) throw error;
      }
    }
  }

  async join(code) {
    if (typeof code !== 'string' || !/^[A-Z]{4}$/.test(code)) {
      throw new Error('Enter the four-character room code.');
    }
    await this._open(code, false);
  }

  _open(code, hosting) {
    if (this.peer) this.close();
    // Older builds don't know these floor plans and must not join this crew.
    const hostID = `cream-spies-night-v5-${code}`;
    const peer = (this.peer = new Peer(hosting ? hostID : `cs-${token(16)}`, this.peerOptions));
    this.isHost = hosting;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => fail(new Error('Room connection timed out.')), 15000);
      const finish = (error) => {
        if (this.pending !== finish) return;
        this.pending = null;
        clearTimeout(timer);
        if (error) reject(error);
        else {
          this.code = code;
          resolve(code);
        }
      };
      this.pending = finish;
      const fail = (error) => {
        if (this.peer !== peer) return;
        if (error.type === 'peer-unavailable')
          error = new Error('Room not found. Check the code or ask the host.');
        if (this.pending) {
          finish(error);
          this.close();
        }
        if (error.type !== 'unavailable-id') this.callbacks.onError?.(error.message || 'Connection failed.');
      };
      peer.on('error', fail);
      peer.once('open', (id) => {
        if (this.peer !== peer) return;
        this.id = id;
        if (hosting) finish();
        else this._link(peer.connect(hostID, { reliable: true }), finish);
      });
      peer.on('connection', (link) => {
        if (!hosting || this.peer !== peer || this.links.has(link.peer)) link.close();
        else this._link(link);
      });
      peer.on('call', (call) => this._incoming(call));
    });
  }

  _link(link, ready) {
    const id = link.peer;
    this.links.set(id, link);
    link.once('open', () => {
      if (ready) ready();
      else this.callbacks.onJoin?.(id);
    });
    link.on('data', (data) => {
      if (this.links.get(id) === link) this.callbacks.onData?.(id, data);
    });
    const drop = () => {
      if (this.links.get(id) !== link) return;
      this.links.delete(id);
      this._forget(id);
      if (this.isHost) this.callbacks.onLeave?.(id);
      else {
        const joined = !!this.code;
        this.close();
        if (joined) this.callbacks.onLost?.();
      }
    };
    link.once('close', drop);
    link.once('error', drop);
  }

  send(data) {
    // Guests have just one data link, to the host. Media calls are separate.
    for (const id of this.links.keys()) this.sendTo(id, data);
  }

  sendTo(id, data) {
    const link = this.links.get(id);
    if (link?.open) link.send(data);
  }

  kick(id) {
    this.links.get(id)?.close();
  }

  _voice(id) {
    if (!this.voices.has(id)) this.voices.set(id, new Voice(this.listener));
    return this.voices.get(id);
  }

  attach(id, avatar) {
    if (id !== this.id) this._voice(id).attach(avatar);
  }

  _incoming(call) {
    const id = call.peer;
    const voice = this.voices.get(id);
    if (voice?.member) return voice.receive(call);
    // Offers can beat the roster snapshot. Don't answer until the host admits
    // the sender, and don't hold an unbounded queue of unsolicited offers.
    if (this.waiting.size >= 3 || this.waiting.has(id)) return call.close();
    const timer = setTimeout(() => {
      this.waiting.delete(id);
      call.close();
    }, 8000);
    this.waiting.set(id, { call, timer });
  }

  roster(ids) {
    const members = new Set(ids);
    members.delete(this.id);
    for (const id of this.voices.keys()) if (!members.has(id)) this._forget(id);
    for (const id of members) {
      const voice = this._voice(id);
      voice.member = true;
      const held = this.waiting.get(id);
      if (held) {
        this.waiting.delete(id);
        clearTimeout(held.timer);
        voice.receive(held.call);
      }
    }
    this._publish();
  }

  _publish() {
    if (!this.stream || !this.peer?.open) return;
    for (const [id, voice] of this.voices) {
      if (!voice.member || voice.outgoing) continue;
      const call = (voice.outgoing = this.peer.call(id, this.stream));
      const end = () => {
        if (voice.outgoing === call) voice.outgoing = null;
      };
      call.once('close', end);
      call.once('error', end);
    }
  }

  _forget(id) {
    const voice = this.voices.get(id);
    if (!voice) return;
    this.voices.delete(id);
    voice.outgoing?.close();
    voice.hangUp();
  }

  get muted() {
    return !this.stream;
  }

  async mic(enabled) {
    if (!enabled) {
      this._stopMic();
      return false;
    }
    if (this.stream) return true;
    if (this.request) return this.request;
    const version = this.micVersion;
    this.request = this._capture(version);
    try {
      return await this.request;
    } finally {
      if (version === this.micVersion) this.request = null;
    }
  }

  async _capture(version) {
    let stream;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error('Use HTTPS or localhost for microphone access.');
      const context = this.listener.context;
      context.resume().catch(() => {});
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      // The room may have closed while a permission dialog was still on screen.
      if (version !== this.micVersion) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState !== 'live') throw new Error('No live audio input.');
      this.meter = context.createAnalyser();
      this.samples = new Float32Array(this.meter.fftSize);
      this.input = context.createMediaStreamSource(stream);
      this.input.connect(this.meter); // Never monitor the microphone on the speakers.
      this.stream = stream;
      track.onended = () => {
        if (this.stream === stream) this._stopMic();
      };
      this._publish();
      return true;
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      if (version === this.micVersion) this.callbacks.onError?.(`Microphone: ${error.message}`);
      return false;
    }
  }

  level() {
    if (this.muted) return 0;
    this.meter.getFloatTimeDomainData(this.samples);
    let energy = 0;
    for (const sample of this.samples) energy += sample * sample;
    // Map -48 dBFS (noise floor) through -16 dBFS (loud speech) to 0..1.
    const db = 10 * Math.log10(energy / this.samples.length);
    return Math.max(0, Math.min(1, (db + 48) / 32));
  }

  _stopMic() {
    this.micVersion++;
    this.stream?.getTracks().forEach((track) => track.stop());
    for (const voice of this.voices.values()) {
      voice.outgoing?.close();
      voice.outgoing = null;
    }
    this.input?.disconnect();
    this.request = this.stream = this.input = this.meter = this.samples = null;
  }

  close() {
    this.pending?.(new Error('Room connection cancelled.'));
    this._stopMic();
    for (const id of this.voices.keys()) this._forget(id);
    for (const { call, timer } of this.waiting.values()) {
      clearTimeout(timer);
      call.close();
    }
    this.waiting.clear();
    const peer = this.peer;
    this.peer = null;
    this.links.clear();
    this.code = this.id = '';
    this.isHost = false;
    peer?.destroy();
  }
}
