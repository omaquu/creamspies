import * as T from 'three';
import { insideArt, roomHUD, roomCamera } from './roomView.js';
import { buildGetaway } from './getawayArt.js';
import { Aria } from './aria.js';
import { Dialogue } from './dialogue.js';
import { dossier, jobHUD, verdict } from './playbill.js';
import { sceneForJob, jobCamera } from './jobScene.js';
import { districtPlan, byShop, SKILLS } from './street.js';
import { buildDistrict } from './district.js';
import { buildBoss } from './bossArt.js';
import { nightProps, streetCamera, roofSigns, droneCamera } from './nightView.js';
import { validSnapshot } from './snapshots.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { maps } from './proceduralTextures.js';
import { makeKit, createPipeline } from './celShading.js';
import { buildWorld } from './proceduralModels.js';
import { visuals, names } from './visuals.js';
import { stage } from './stage.js';
import { cameraRig } from './orbit.js';
import { Foley } from './proceduralAudio.js';
import { Crew } from './networkVoip.js';
import { newGame, addPlayer, removePlayer, step, prompt } from './gameLogic.js';
import { initTitle, drawSky } from './title.js';
import { MAPS } from './maps.js';
import { briefing, wiring } from './briefing.js';
import { icon } from './icons.js';
import { $, toast, panel, hud, help, rack, result } from './hud.js';

const prefs = {
  dub: 'fi',
  music: true,
  pbr: true,
  bloom: true,
  sound: true,
  sensitivity: 1,
  kind: 0,
  load: [0, 1, 2],
};
try {
  const p = JSON.parse(localStorage.getItem('cream-spies-02'));
  if (
    p &&
    Number.isInteger(p.kind) &&
    names[p.kind] &&
    p.load?.length === 3 &&
    p.load.every((n) => Number.isInteger(n) && n >= 0 && n < 8)
  )
    Object.assign(prefs, p);
} catch {}
function save() {
  try {
    localStorage.setItem('cream-spies-02', JSON.stringify(prefs));
  } catch {}
}
const canvas = $('game'),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(60, 1, 0.047, 100),
  kit = makeKit(maps());
const render = createPipeline(canvas, scene, camera, kit),
  hero = stage(kit);
let rig,
  mounted,
  sheet,
  closing = '';
const levels = new Map();
function mount(index, outside = false) {
  const noir = !!state?.noir,
    route = Math.max(0, state?.route || 0);
  const tag = state?.cart
    ? 'cart'
    : state?.job && state.players[me]?.back
      ? `wings:${index}`
      : state?.job
        ? `job:${index}`
        : outside
          ? `street:${index}:${route}`
          : `inside:${index}:${noir}`;
  if (mounted?.id === tag) return;
  if (mounted) scene.remove(mounted.root);
  if (!levels.has(tag)) {
    const root = new T.Scene(),
      map = MAPS[index];
    if (tag === 'cart') {
      const ride = buildGetaway(root, kit, camera);
      levels.set(tag, {
        id: tag,
        root,
        world: {
          update(s, t, dt, eye, p) {
            ride.update(s, t, dt, p);
          },
        },
        rig: {
          update() {
            return false;
          },
        },
      });
    } else if (tag.startsWith('wings:'))
      levels.set(tag, { id: tag, root, world: insideArt(root, kit, index), rig: roomCamera(camera, index) });
    else if (state?.job)
      levels.set(tag, { id: tag, root, world: sceneForJob(root, kit, index), rig: jobCamera(camera) });
    else if (outside) {
      const plan = districtPlan(index, route),
        district = buildDistrict(root, kit, plan),
        signs = roofSigns(root, plan);
      levels.set(tag, {
        id: tag,
        root,
        world: {
          update(s, t, dt, eye, p) {
            district.update(s, t, dt, p, eye);
            signs(s, t, p);
          },
        },
        rig: streetCamera(camera, plan),
      });
    } else {
      const environment = buildWorld(root, kit, map),
        props = noir ? nightProps(root) : null,
        boss = noir ? buildBoss(root, kit, index) : null;
      levels.set(tag, {
        id: tag,
        root,
        world: {
          update(s, t, dt, eye, p) {
            environment.update(s, t, dt, eye, p);
            props?.(s, t, dt, p);
            if (s.boss) boss?.update(s, t, dt, p);
          },
        },
        rig: cameraRig(camera, map),
      });
    }
  }
  mounted = levels.get(tag);
  scene.add(mounted.root);
  camera.fov = 60;
  if (tag === 'cart' || tag.startsWith('wings:')) {
    $('atlas').hidden = true;
    resetView();
  }
  scene.background = mounted.root.background;
  scene.fog = mounted.root.fog;
  world = mounted.world;
  rig = mounted.rig;
  camera.far = state?.job ? 260 : outside ? 220 : 110;
  camera.updateProjectionMatrix();
}
const command = (value) => Object.assign(edges, value);
const commandFields = [
  'buy',
  'punch',
  'cut',
  'scout',
  'map',
  'vote',
  'wire',
  'ready',
  'launch',
  'closePlan',
  'closeWire',
];
const head = new T.PerspectiveCamera(),
  controls = new PointerLockControls(head, canvas);
head.rotation.order = 'YXZ';
controls.minPolarAngle = Math.PI / 2 - 0.88;
controls.maxPolarAngle = Math.PI / 2 + 1.07;
const listener = new T.AudioListener();
camera.add(listener);
const sfx = new Foley(listener);
const aria = new Aria(listener),
  voices = new Dialogue(listener, (txt) => {
    $('spoken').textContent = txt;
  });
const speak = (id, urgent = false) => {
  if (prefs.sound && prefs.dub !== 'off') voices.say(id, prefs.dub, urgent);
};
const params = new URLSearchParams(location.search),
  qa = params.has('qa');
let world,
  cast,
  state,
  me,
  crew = null,
  dialog = '',
  slot = 0,
  mode = 'menu',
  lastEvent = 0,
  phase = '',
  lastRoster = '',
  lastHud = 0,
  joinTimer;
let inputs = Object.create(null),
  edges = {},
  keys = new Set(),
  last = performance.now(),
  acc = 0,
  networkAcc = 0,
  anim = 0,
  tick = 0;
const mouse = { x: 0 },
  remoteAt = new Map(),
  fixed = 1 / 60;
const playing = () => mode === 'game' && !dialog,
  host = () => !crew || crew.isHost,
  done = () => ['busted', 'won'].includes(state?.phase);
function resize() {
  render.resize();
  hero.resize();
}
function pick(n) {
  prefs.kind = (n + 3) % 3;
  $('name').textContent = names[prefs.kind];
  Array.from($('pips').children).forEach((el, i) => el.classList.toggle('active', i === prefs.kind));
  save();
}
let edition = 0,
  savedKey = '';
function startSession(id) {
  const s = newGame(id, prefs.kind, edition !== 1, edition === 0);
  if (id === 'solo' && s.noir) {
    try {
      const save = JSON.parse(localStorage.getItem('lantern-training:' + prefs.kind));
      if (
        save &&
        Number.isInteger(save.milk) &&
        save.milk >= 0 &&
        save.milk <= 9999 &&
        Number.isInteger(save.skills) &&
        save.skills >= 0 &&
        save.skills <= 3
      ) {
        s.players.solo.skills = save.skills;
        s.players.solo.milk = save.milk;
      }
    } catch {}
  }
  return s;
}
function shop() {
  speak('shop', true);
  const p = state.players[me];
  overlay('shop');
  const draw = () => {
    const p = state.players[me];
    panel(
      'Vesper • Night market',
      `<p>“I deal in quiet exits. You brought the milk?”</p><h2>${names[p.kind]} · ${p.milk} milk</h2>` +
        SKILLS[p.kind]
          .map(([name, desc, cost], n) => {
            const paid = p.skills & (1 << n);
            return `<button class="purchase" data-buy="${n}" ${paid || p.milk < cost ? 'disabled' : ''}><b>${name}</b><span>${desc}</span><strong>${paid ? 'Learned' : cost + ' milk'}</strong></button>`;
          })
          .join('') +
        `<p>${crew ? 'Crew credit is shared on pickup. Training lasts for this room.' : 'Solo training stays on this device.'}</p><button id="backstreet" class="panelbtn gold">Back to the street</button>`
    );
    $('backstreet').onclick = close;
    for (const el of document.querySelectorAll('[data-buy]'))
      el.onclick = () => {
        command({ buy: Number(el.dataset.buy) });
        el.disabled = true;
      };
  };
  draw();
  let stamp = p.skills + ':' + p.milk;
  sheet = {
    update(s) {
      const p = s.players[me],
        key = p.skills + ':' + p.milk;
      if (key !== stamp) {
        draw();
        stamp = key;
      }
    },
  };
}
function resetView() {
  head.rotation.set(-0.263, 0, 0, 'YXZ');
}
function resetKeys() {
  keys.clear();
  edges = {};
}
function lock() {
  if (!playing() || document.pointerLockElement || !canvas.requestPointerLock) return;
  try {
    const task = canvas.requestPointerLock();
    task?.catch(() => {});
  } catch {
    /* Arrow keys and drag are available in sandboxed previews. */
  }
}
function overlay(next) {
  dialog = next;
  $('modal').classList.toggle('trading', next === 'shop');
  sheet = null;
  resetKeys();
  if (next) {
    toast('');
    $('atlas').hidden = true;
    if (document.pointerLockElement) controls.unlock();
  } else {
    $('modal').hidden = true;
    $('panel').replaceChildren();
    if (mode === 'game' && navigator.userActivation?.isActive) lock();
  }
}
function close() {
  if (dialog === 'result') return;
  if (dialog === 'plan' || dialog === 'wire') {
    closing = dialog === 'plan' ? 'closePlan' : 'closeWire';
    overlay('');
    return;
  }
  if (dialog === 'wait') return mainMenu();
  if (dialog === 'manual') return settings();
  overlay('');
}
function mainMenu(message = '') {
  voices.stop();
  aria.update(false, 0);
  clearTimeout(joinTimer);
  const old = crew;
  crew = null;
  old?.close();
  state = null;
  closing = '';
  mode = 'menu';
  me = null;
  lastRoster = '';
  phase = '';
  overlay('');
  cast?.reset();
  remoteAt.clear();
  inputs = Object.create(null);
  $('title').hidden = $('top').hidden = $('sky').hidden = false;
  $('hud').hidden = true;
  toast(message, 3900);
  sfx.update(0.02, { alarm: false, laser: 0, moving: false, crouch: false });
  drawSky();
}
function resetGame() {
  slot = 0;
  lastEvent = 0;
  closing = '';
  resetView();
  resetKeys();
  cast.reset();
  phase = 'truck';
}
function enter(st, id) {
  clearTimeout(joinTimer);
  state = st;
  me = id;
  mode = 'game';
  mount(st.map, st.players[id].outside);
  cast ??= visuals(scene, kit, MAPS[st.map]);
  $('title').hidden = $('top').hidden = $('sky').hidden = true;
  $('hud').hidden = false;
  resetGame();
  if (st.serialMode) speak('hello', true);
  // Async joins have no reliable activation. Wait for a canvas click to lock.
  dialog = '';
  $('modal').hidden = true;
  $('panel').replaceChildren();
  if (!crew) lock();
  last = performance.now();
  acc = networkAcc = 0;
  lastRoster = '';
  lastHud = 0;
  if (crew)
    toast(
      crew.isHost ? `Room ${crew.code} · Share this code with your crew` : `Joined room ${crew.code}`,
      2600
    );
}
function setSound(on) {
  prefs.sound = on;
  if (!on) voices.stop();
  sfx.mute(!on);
  sfx.music(on && prefs.music);
  $('sound').innerHTML = icon(on ? 'sound' : 'silent');
  $('sound').setAttribute('aria-pressed', String(on));
  save();
}
async function mic() {
  if (!crew) {
    toast('Voice is available in a co-op room.');
    return;
  }
  const target = crew,
    enable = target.muted;
  try {
    const on = await target.mic(enable);
    if (crew === target && enable === on)
      toast(crew.muted ? 'Microphone off' : 'Mic live · Loud voices attract guards');
  } catch {
    toast('Mic unavailable. Allow microphone access on localhost or HTTPS.');
  }
  if (dialog === 'settings') settings();
}
function settings() {
  overlay('settings');
  const game = mode === 'game';
  const row = (id, label, on) =>
    `<div class="row"><span>${label}</span><button aria-pressed="${on}" id="${id}">${on ? 'On' : 'Off'}</button></div>`;
  panel(
    game && !crew ? 'Paused' : 'Settings',
    `${game && crew ? '<p>Co-op keeps running while you’re here.</p>' : ''}${row('pbr', 'PBR / Depth Maps', prefs.pbr)}${row('bloom', 'Bloom / Shaders', prefs.bloom)}${row('audio', 'Sound', prefs.sound)}${row('music', 'Noir score', prefs.music)}<div class="row"><span>Dialogue</span><button id="dub"></button></div>${crew ? row('mic', 'Proximity voice · M', !crew.muted) : ''}<div class="row"><label for="sense">Mouse sensitivity</label><input id="sense" type="range" value="${prefs.sensitivity}" min="0.3" max="2.5" step="0.1"></div>${game ? '<button class="panelbtn" id="controls">How to play</button>' : ''}<button class="panelbtn gold" id="resume">${game ? 'Resume' : 'Done'}</button>${game ? '<button class="panelbtn" id="leave">Main menu</button>' : ''}`
  );
  const dubLabel = () => {
    $('dub').textContent = prefs.dub === 'fi' ? 'Suomi' : prefs.dub === 'en' ? 'English' : 'Off';
  };
  dubLabel();
  $('dub').onclick = () => {
    voices.stop();
    prefs.dub = prefs.dub === 'fi' ? 'en' : prefs.dub === 'en' ? 'off' : 'fi';
    save();
    dubLabel();
    speak('shop');
  };
  for (const k of ['pbr', 'bloom', 'audio', 'music'])
    $(k).onclick = () => {
      if (k === 'audio') setSound(!prefs.sound);
      else prefs[k] = !prefs[k];
      if (k === 'music') sfx.music(prefs.sound && prefs.music);
      if (k === 'pbr') kit.setDepth(prefs.pbr);
      save();
      const on = prefs[k === 'audio' ? 'sound' : k];
      $(k).setAttribute('aria-pressed', String(on));
      $(k).textContent = on ? 'On' : 'Off';
    };
  $('sense').oninput = (e) => {
    controls.pointerSpeed = prefs.sensitivity = Number(e.target.value);
    save();
  };
  if (crew) $('mic').onclick = mic;
  $('resume').onclick = close;
  if (game) {
    $('leave').onclick = () => mainMenu();
    $('controls').onclick = () => manual(true);
  }
}
function manual(back = false) {
  overlay(back ? 'manual' : 'help');
  help();
  $('gotit').onclick = close;
}
function loadout() {
  if (state.phase !== 'truck') {
    toast('Set your loadout in the milk truck before the heist.');
    return;
  }
  overlay('rack');
  rack(prefs.load, (load) => {
    prefs.load = load;
    slot = 0;
    save();
    close();
    toast('Loadout equipped', 1100);
  });
}
function joinMenu() {
  overlay('join');
  panel(
    'Join a crew',
    '<p>Enter the four-letter code from your host’s truck.</p><form id="joinForm"><input id="code" aria-label="Room code" maxlength="4" required pattern="[A-Za-z]{4}" autocomplete="off" placeholder="ABCD"><button class="panelbtn gold">Join game</button></form>'
  );
  $('code').focus();
  $('joinForm').onsubmit = (e) => {
    e.preventDefault();
    connect($('code').value.toUpperCase());
  };
}
// Guests transmit intentions, not positions, scores, loot, or captures. Only the
// host runs collision, guards and inventory. Keep short taps until one host tick.
function acceptInput(id, v) {
  if (!state || !Object.hasOwn(state.players, id) || !v || typeof v !== 'object') return;
  const n = (inputs[id] ??= {});
  for (const k of ['yaw', 'mx', 'mz', 'tx', 'ty', 'tz', 'slot', 'voice', 'kind'])
    if (Number.isFinite(v[k])) n[k] = v[k];
  if (
    Array.isArray(v.load) &&
    v.load.length === 3 &&
    v.load.every((x) => Number.isInteger(x) && x >= 0 && x < 8)
  )
    n.load = v.load;
  if (Number.isInteger(v.buy) && v.buy >= 0 && v.buy <= 1) n.buy = v.buy;
  for (const k of ['jump', 'fire', 'use', 'cut', 'scout']) n[k] = n[k] || v[k] === true;
  for (const k of ['hold', 'crouch']) n[k] = v[k] === true;
  for (const k of ['map', 'vote', 'wire', 'punch']) if (Number.isInteger(v[k])) n[k] = v[k];
  for (const k of ['ready', 'launch', 'closePlan', 'closeWire']) if (typeof v[k] === 'boolean') n[k] = v[k];
  remoteAt.set(id, performance.now());
}

async function connect(code) {
  overlay('wait');
  panel(
    code ? 'Joining crew…' : 'Opening a room…',
    '<p>Connecting to the PeerJS signaling service.</p><button id="cancel" class="panelbtn">Cancel</button>',
    false,
    false
  );
  $('cancel').onclick = close;
  let peerOptions = {};
  const port = Number(params.get('localPeer'));
  if (port > 0 && port < 65536 && ['127.0.0.1', 'localhost', ''].includes(location.hostname))
    peerOptions = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } };
  const net = new Crew(
    listener,
    {
      onJoin(id) {
        if (net !== crew || !net.isHost || !state) return;
        if (!/^cs-[A-Z]{16}$/.test(id) || state.phase !== 'truck' || Object.keys(state.players).length >= 3) {
          net.sendTo(id, { type: 'full' });
          setTimeout(() => net.kick(id), 260);
          return;
        }
        if (!addPlayer(state, id, Object.keys(state.players).length % 3)) return net.kick(id);
        remoteAt.set(id, performance.now());
        toast('An agent joined the crew');
      },
      onLeave(id) {
        if (net === crew && net.isHost && state && Object.hasOwn(state.players, id)) {
          removePlayer(state, id);
          delete inputs[id];
          remoteAt.delete(id);
          toast('An agent left the crew');
        }
      },
      onData(id, data) {
        if (net !== crew || !data) return;
        if (net.isHost) {
          if (data.type === 'input') acceptInput(id, data.v);
          return;
        }
        if (data.type === 'full') return mainMenu('That truck is full or the heist has already started.');
        if (data.type === 'world' && validSnapshot(data.st, net.id, id)) {
          if (!state) enter(data.st, net.id);
          else {
            state = data.st;
            acknowledgeClose();
          }
        }
      },
      onError(text) {
        if (net === crew) toast(String(text), 4100);
      },
      onLost() {
        if (net === crew) mainMenu('Host disconnected.');
      },
    },
    peerOptions
  );
  crew = net;
  joinTimer = setTimeout(() => {
    if (net === crew && !state) mainMenu('Connection timed out. Check the code or play solo.');
  }, 18000);
  try {
    if (code) await net.join(code);
    else {
      await net.host();
      if (net === crew) enter(startSession(net.id), net.id);
    }
  } catch (e) {
    if (net === crew) mainMenu(e.message || 'Unable to connect. Check your internet connection.');
  }
}
function look(dx, dy) {
  head.rotation.y -= dx;
  head.rotation.x = T.MathUtils.clamp(head.rotation.x - dy, -1.07, 0.88);
}
// Panel closes survive blur and are retried until the authoritative state changes.
function acknowledgeClose() {
  if (!closing) return;
  const p = state.players[me];
  if (done() || !(closing === 'closePlan' ? p.planning : p.wiring)) closing = '';
}
function input() {
  const pressed = (k) => Number(keys.has(k));
  const v = {
    mx: pressed('KeyD') - pressed('KeyA'),
    mz: pressed('KeyW') - pressed('KeyS'),
    crouch:
      keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('ControlLeft') || keys.has('ControlRight'),
    yaw: -head.rotation.y,
    hold: keys.has('KeyE'),
    voice: crew?.level() || 0,
    slot,
    load: prefs.load,
    kind: prefs.kind,
    ...edges,
  };
  if (closing) v[closing] = true;
  edges = {};
  return v;
}
function simulation(dt) {
  if (!state) return;
  const paused = !crew && ['settings', 'manual', 'rack'].includes(dialog);
  if (paused) return;
  if (host()) acc += dt;
  networkAcc += dt;
  if (host()) {
    while (acc >= fixed) {
      acc -= fixed;
      inputs[me] = input();
      for (const [id, t] of remoteAt) if (performance.now() - t > 550) delete inputs[id];
      step(state, inputs, fixed);
      acknowledgeClose();
      tick++;
      for (const v of Object.values(inputs)) {
        v.jump = v.use = v.fire = v.restart = false;
        for (const k of commandFields) delete v[k];
      }
    }
  }
  if (crew && networkAcc >= 0.05) {
    networkAcc %= 0.05;
    if (crew.isHost) {
      // A closed tab may not emit DataConnection.close until ICE timeout.
      for (const [id, at] of remoteAt)
        if (performance.now() - at > 10000) {
          remoteAt.delete(id);
          delete inputs[id];
          removePlayer(state, id);
          crew.kick(id);
        }
      for (const id of Object.keys(state.players))
        if (id !== me) crew.sendTo(id, { type: 'world', st: state });
    } else crew.send({ type: 'input', v: input() });
  }
}
function reconcile() {
  const local = state.players[me];
  if (!local) return;
  mount(state.map, local.outside);
  if (state.noir && !crew) {
    const v = JSON.stringify({ milk: local.milk, skills: local.skills }),
      key = 'lantern-training:' + local.kind;
    if (savedKey !== key + v) {
      try {
        localStorage.setItem(key, v);
        savedKey = key + v;
      } catch {}
    }
  }
  const wanted = local.planning ? 'plan' : local.wiring ? 'wire' : '';
  if (!closing && wanted && !done() && !dialog) {
    overlay(wanted);
    sheet =
      wanted === 'plan'
        ? state.serialMode
          ? dossier(state, me, command, panel)
          : briefing(state, me, command)
        : wiring(state, command);
  } else if (!wanted && (dialog === 'plan' || dialog === 'wire')) overlay('');
  sheet?.update(state);
  if (state.phase !== phase) {
    if (state.phase === 'truck') {
      voices.stop();
      resetGame();
      overlay('');
    }
    if (state.phase === 'heist') {
      resetView();
      if (state.job) {
        speak(state.map ? 'train' : 'intro', true);
        speak('start' + local.kind);
      }
      if (dialog) overlay('');
    }
    phase = state.phase;
    if (done()) {
      if (state.phase === 'busted' && state.job) speak('lose', true);
      overlay('result');
      if (state.job) verdict(state, host(), panel);
      else result(state, host());
      if (host())
        $('restart').onclick = () => {
          edges.restart = true;
        };
      $('leave').onclick = () => mainMenu();
    }
  }
  if (crew) {
    const ids = Object.keys(state.players);
    if (ids.join() !== lastRoster) {
      crew.roster(ids);
      lastRoster = ids.join();
    }
  }
  for (const event of state.events) {
    if (event.id <= lastEvent) continue;
    lastEvent = event.id;
    if (event.type === 'say') {
      speak(
        event.text,
        ['catch', 'railcaught', 'mic', 'cart', 'cake', 'police', 'chute'].includes(event.text)
      );
      continue;
    }
    if (event.type === 'win' && state.job) speak(state.map ? 'railwin' : 'win', true);
    if (event.type === 'buy' && event.player === me) speak('buy', true);
    if (event.type === 'cut' && event.player === me) speak('black');
    sfx.play(event.type);
    if (
      event.text &&
      !done() &&
      (event.player === me ||
        ['start', 'steal', 'capture', 'rescue', 'hack', 'unlock', 'alert', 'rat', 'rage', 'box'].includes(
          event.type
        ))
    )
      toast(event.text, 1750);
  }
}
function draw(dt, now, force = false) {
  if (mode === 'menu') {
    hero.update(prefs.kind, anim, dt, mouse);
    render.render(anim, prefs.bloom, hero.scene, hero.camera);
    return;
  }
  const p = state.players[me];
  if (!p) return;
  const yaw = -head.rotation.y,
    showSelf = rig.update(p, yaw, head.rotation.x, state.phase, state.open, force ? 0 : dt);
  if (p.scout) droneCamera(camera, p, yaw);
  if (dialog === 'shop') {
    const offset = innerWidth / innerHeight < 0.91 ? 0.04 : 0.84;
    camera.position.set(-5.35, 1.76, 78.65);
    camera.lookAt(-6 + offset, offset < 0.1 ? 0.86 : 1.55, 76);
    camera.updateMatrixWorld();
  }
  world.update(state, anim, dt, camera.position, p);
  cast.update(state, me, dt, anim, crew, showSelf && dialog !== 'shop', yaw);
  render.render(anim, prefs.bloom);
  const dist = Math.min(
    10,
    ...state.lasers
      .filter((a) => !a.off)
      .map((a) => Math.hypot(Math.max(0, Math.abs(a.x - p.x) - a.w / 2), p.z - a.z, p.y))
  );
  aria.update(
    !!(prefs.sound && state.job && !state.map && !done() && !state.wing?.muted && (!dialog || crew)),
    state.time
  );
  sfx.update(dt, {
    active: !done() && (!dialog || !!crew),
    outside: !!p.outside,
    rope: !!p.rope,
    climbing: !!p.climbing,
    airborne: p.vy !== 0,
    shadow: !!p.shadow,
    tension: p.exposure,
    boss: !!state.boss && !state.boss.dead && p.z < -39 && state.stage === 4,
    hack: p.hack || 0,
    drone: !!p.scout,
    map: state.map,
    alarm: !done() && state.stolen && !(dialog && !crew),
    laser: state.phase !== 'heist' || dialog ? 0 : Math.max(0, 1 - dist / 5),
    moving: p.moving && playing(),
    crouch: p.crouch,
  });
  if (force || now - lastHud >= 33) {
    $('hud').classList.toggle('serial', !!state.job);
    if (state.cart || p.back) roomHUD(state, p, yaw);
    else if (state.job) {
      $('needleBox').hidden = false;
      jobHUD(state, p, yaw);
    } else hud(state, me, crew, slot, state.phase === 'truck' ? prefs.load : p.load, yaw, controls.isLocked);
    lastHud = now;
  }
}
function advance(dt, now) {
  anim += dt;
  if (playing())
    look(
      (+keys.has('ArrowRight') - keys.has('ArrowLeft')) * dt * 2.15,
      (+keys.has('ArrowDown') - keys.has('ArrowUp')) * dt * 1.35
    );
  simulation(dt);
  if (state) reconcile();
  draw(dt, now);
}
let controlled = false;
function frame(now) {
  const dt = Math.min(0.12, Math.max(0, (now - last) / 1000));
  last = now;
  if (!controlled) advance(dt, now);
  requestAnimationFrame(frame);
}
function fire() {
  if (playing() && state.cart && !done()) {
    edges.fire = true;
    return;
  }
  if (
    playing() &&
    state.phase === 'heist' &&
    !state.players[me].jailed &&
    !state.job &&
    !state.players[me].outside &&
    !state.players[me].scout
  )
    Object.assign(edges, { fire: true, ...rig.aim(state.players[me].load[slot] === 3 ? state.guards : []) });
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    e.preventDefault();
    if (!e.repeat) {
      if (dialog) close();
      else if (state) settings();
    }
    return;
  }
  if (e.code === 'KeyM' && mode === 'game' && e.target.id !== 'code') {
    if (!e.repeat) mic();
    return;
  }
  if (e.target.tagName === 'INPUT') return;
  if (dialog) {
    if (dialog === 'wire' && !e.repeat && /^Digit[1-4]$/.test(e.code)) {
      command({ wire: Number(e.code[5]) - 1 });
      e.preventDefault();
    }
    if (e.code === 'Tab' && dialog === 'rack') {
      e.preventDefault();
      close();
    }
    return;
  }
  if (mode === 'menu') {
    if (e.code === 'ArrowRight') pick(prefs.kind + 1);
    if (e.code === 'ArrowLeft') pick(prefs.kind - 1);
    return;
  }
  if (
    [
      'Tab',
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ControlLeft',
      'ControlRight',
      'KeyW',
      'KeyS',
      'KeyA',
      'KeyD',
      'KeyE',
      'Digit1',
      'Digit2',
      'Digit3',
    ].includes(e.code)
  )
    e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  const p = state.players[me];
  if (e.code === 'KeyE' && byShop(p)) {
    shop();
    return;
  }
  if (e.code === 'KeyC') edges.cut = true;
  if (e.code === 'KeyR') edges.scout = true;
  if (e.code === 'KeyQ' && !state.cart && (state.phase === 'heist' || p.outside)) {
    $('atlas').hidden = !$('atlas').hidden;
    return;
  }
  if (
    e.code === 'Tab' ||
    (e.code === 'KeyE' && state.phase === 'truck' && /rack|gadget|loadout/i.test(prompt(state, p)))
  ) {
    loadout();
    return;
  }
  if (e.code === 'Space') edges.jump = true;
  if (e.code === 'KeyE') edges.use = true;
  if (/^Digit[123]$/.test(e.code)) {
    if (state.job) {
      edges.punch = Number(e.code[5]);
      return;
    }
    slot = Number(e.code[5]) - 1;
    sfx.play('click');
  }
  if (e.code === 'KeyF') fire();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', resetKeys);
window.addEventListener('pagehide', () => crew?.close());
window.addEventListener('mousemove', (e) => {
  mouse.x = T.MathUtils.clamp((e.clientX / innerWidth - 0.65) * 2, -1, 1);
  if (!controls.isLocked && playing() && e.buttons === 2)
    look(e.movementX * 0.004 * prefs.sensitivity, e.movementY * 0.004 * prefs.sensitivity);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (playing() && e.button === 0) {
    sfx.resume();
    if (!controls.isLocked) lock();
    fire();
  }
});
controls.addEventListener('unlock', () => {
  if (controls.isLocked && playing()) settings();
});
// A browser may consume Escape itself to leave pointer lock. Suppress noisy
// permission errors when a sandboxed preview has no pointer lock support.
controls.domElement.ownerDocument.removeEventListener('pointerlockerror', controls._onPointerlockError);
document.addEventListener('pointerlockerror', () => {
  if (playing()) toast('Use arrow keys or right-drag to look. Click to use a gadget.');
});
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button')) {
      sfx.resume();
      sfx.play('click');
    }
    if (e.target.closest('#dismiss')) close();
  },
  true
);
$('settings').onclick = settings;
$('prev').onclick = () => pick(prefs.kind - 1);
$('next').onclick = () => pick(prefs.kind + 1);
$('help').onclick = () => manual();
$('sound').onclick = () => setSound(!prefs.sound);
$('edition').onclick = () => {
  edition = (edition + 1) % 3;
  $('edition').textContent = 'Mode · ' + ['Night Shift', 'Classic interiors', 'After Hours'][edition];
};
$('solo').onclick = () => enter(startSession('solo'), 'solo');
$('host').onclick = () => connect();
$('join').onclick = joinMenu;
initTitle();
drawSky();
resize();
window.addEventListener('resize', resize);
setSound(prefs.sound);
sfx.music(prefs.sound && prefs.music);
pick(prefs.kind);
controls.pointerSpeed = prefs.sensitivity;
kit.setDepth(prefs.pbr);
resetView();
if (qa)
  window.heistQA = {
    get state() {
      return state;
    },
    get me() {
      return me;
    },
    get crew() {
      return crew;
    },
    get inputs() {
      return inputs;
    },
    get modal() {
      return dialog;
    },
    get tick() {
      return tick;
    },
    kit,
    maps: MAPS,
    render,
    camera,
    scene,
    hero,
    sfx,
    get rig() {
      return rig;
    },
    stop(v) {
      controlled = v;
    },
    view(y, p = -0.263) {
      head.rotation.set(p, -y, 0, 'YXZ');
    },
    run(n) {
      for (let i = 0; i < n; i++) {
        simulation(fixed);
        anim += fixed;
        if (state) reconcile();
      }
      draw(1 / 30, performance.now(), true);
    },
  };
draw(0.016, performance.now());
$('boot').hidden = true;
requestAnimationFrame(frame);
