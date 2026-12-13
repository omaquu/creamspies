import { script, takes } from './dialogueBank.js';
// Only the selected take is decoded. Nothing runs or downloads in the background.
export class Dialogue {
  constructor(listener, caption) {
    this.ctx = listener.context;
    this.caption = caption;
    this.bus = this.ctx.createGain();
    this.bus.gain.value = 0.71;
    this.bus.connect(listener.getInput());
    this.cache = new Map();
    this.generation = 0;
    this.next = null;
    this.active = null;
  }
  decode(key) {
    if (!this.cache.has(key)) {
      const raw = atob(takes[key]);
      const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      this.cache.set(key, this.ctx.decodeAudioData(bytes.buffer));
    }
    return this.cache.get(key);
  }
  stop() {
    this.generation++;
    this.next = null;
    if (this.active?.stop) {
      this.active.onended = null;
      this.active.stop();
      this.active.disconnect();
    }
    this.active = null;
    this.caption('');
  }
  async say(id, lang = 'en', urgent = false) {
    if (!Object.hasOwn(script, id) || !['fi', 'en'].includes(lang)) return;
    if (urgent) this.stop();
    if (this.active) {
      this.next = [id, lang];
      return;
    }
    const n = ++this.generation;
    this.active = {};
    try {
      const b = await this.decode(id + lang);
      if (n !== this.generation) return;
      const node = this.ctx.createBufferSource();
      node.buffer = b;
      node.connect(this.bus);
      this.active = node;
      this.caption(script[id][0] + '  /  ' + script[id][lang === 'fi' ? 2 : 1]);
      node.onended = () => {
        node.disconnect();
        if (n !== this.generation) return;
        this.caption('');
        this.active = null;
        const next = this.next;
        this.next = null;
        if (next) this.say(...next);
      };
      node.start();
    } catch {
      if (n === this.generation) this.stop();
    }
  }
}
