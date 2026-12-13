import { districtPlan, van, byShop, lamp, SKILLS } from './street.js';
import { socket, atLink, shades } from './night.js';
import { rooftopDestination } from './nightView.js';
import { bossHint, bossTarget, bossPrompt } from './bosses.js';
import { needle, prompt, score } from './gameLogic.js';
import { GADGETS } from './gadgets.js';
import { colors, names } from './visuals.js';
import { MAPS, ROUTES } from './maps.js';
import { portrait } from './briefing.js';
import { dist, course, objective, destinations } from './navigation.js';
import { icon } from './icons.js';
export const $ = (id) => document.getElementById(id);
export const time = (t) => [Math.floor(t / 60), Math.floor(t % 60)].map((n) => ('0' + n).slice(-2)).join(':');
let toastId;
export function toast(text, duration = 2100) {
  clearTimeout(toastId);
  $('toast').textContent = text;
  toastId = setTimeout(() => ($('toast').textContent = ''), duration);
}
export function panel(heading, body, wide = false, close = true) {
  $('modal').hidden = false;
  $('panel').className = wide ? 'wide' : '';
  $('panel').innerHTML =
    `${close ? `<button id="dismiss" aria-label="Close" class="round">${icon('close')}</button>` : ''}<h1>${heading}</h1>${body}`;
  $('panel').scrollTop = 0;
}
export function help() {
  const keys = [
    ['W A S D', 'Move'],
    ['C', 'Cut the nearest patrol route'],
    ['R', 'Scout / recall (Tux training)'],
    ['E at Vesper', 'Buy skills with milk'],
    ['Hold E', 'Climb · splice · link'],
    ['Mouse / arrows', 'Look around'],
    ['Shift / Ctrl', 'Sneak through vents'],
    ['Space', 'Jump or vault'],
    ['E', 'Interact / hack'],
    ['Hold E', 'Free a teammate'],
    ['Tab', 'Gadget rack in truck'],
    ['1 · 2 · 3', 'Select gadget'],
    ['Left click', 'Use at crosshair'],
    ['Space in jail', 'Stop the needle'],
    ['M', 'Toggle mic'],
    ['Q', 'Live floor plan'],
    ['F', 'Use gadget'],
    ['Esc', 'Settings / pause'],
  ];
  panel(
    'Night Shift',
    `<p><b>Night Shift</b> · E by the van, pick a case, then Ready. Follow the brass chevrons. Hold E on the cue, C for a brief blackout, Shift to duck and pick pockets. Shift + Space springs from all fours. On the train, stop by the dining inspector and hold E. In the cart, the host steers with A/D; everyone can drop cream with F. Press 1–3 to match the postmark. Q reveals your route. A second player must hold the blue switch on the opening job. Optional cases and gadget loadouts are under Mode.</p><p>After Hours: collect three milk bottles on Lantern Row. Trade with Vesper under the green map dot or press E at the van. Hold E on the ladder, leap roof to roof and jump onto the wire. Match the gold route on Q. Classic starts indoors instead. The host chooses a contract. Vote, ready up and launch. Follow the gold marker through four stages. Once you have the prize, use the west exits and bring every agent back to the truck.</p><div class="keylist">${keys.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div><h2>Stay quiet</h2><p>Move on all fours in ink-blue shadows. Hold E still to splice, use C to block patrols for 12 seconds. With partners, hold the blue line and hack separately. Keep still if a spotlight searches. Sneak past rats. Freeze when a guard looks up through a grate. Jump low lasers, duck high beams and wait for presses to lift. In the Pound, stop the needle on green. A miss jams the lock; a friend can still help.</p><button class="panelbtn gold" id="gotit">Got it</button>`,
    true
  );
}
export function result(st, host) {
  const won = st.phase === 'won',
    s = score(st);
  const ledger = [
    [MAPS[st.map].prize, s.cream],
    [`Bonus loot × ${st.taken.length}`, s.bonus],
    ['Ghost bonus', s.ghost],
    [`Escape · ${time(st.escapedIn)}`, s.time],
    [`${ROUTES[st.route].short} × ${s.mult.toFixed(2)}`, s.premium],
    ['Total', s.total],
  ];
  panel(
    won ? 'Heist complete!' : st.endReason === 'Lockdown' ? 'Lockdown!' : 'Busted!',
    `<p>${MAPS[st.map].name} · ${time(st.time)} · ${Number(st.detections)} caught</p>${won ? `<div class="rank">${s.rank}</div>${ledger.map(([k, v], i) => `<div class="row ${i === 5 ? 'total' : ''}"><span>${k}</span><b>${i < 5 ? '+' : ''}${v}</b></div>`).join('')}` : st.endReason === 'Lockdown' ? '<p>The shutters sealed. Take the west service corridor when the alarm sounds.</p>' : '<p>The whole crew is in the Pound. Try a different entry or loadout.</p>'}${host ? '<button class="panelbtn gold" id="restart">Back to the truck</button>' : '<p>Waiting for the host to restart…</p>'}<button class="panelbtn" id="leave">Main menu</button>`,
    false,
    false
  );
}
export function rack(current, apply) {
  const load = [...current];
  panel(
    'Gadget rack',
    `<p>Choose three. Deselect a gadget to free a slot.</p><div class="gears">${[3, 4, 0, 1, 2, 5, 6, 7].map((i) => `<button class="gear" data-gadget="${i}">${icon(i)}<span><b>${GADGETS[i].name}</b>${GADGETS[i].desc}</span><em></em></button>`).join('')}</div><button id="equip" class="panelbtn gold">Equip</button>`,
    true
  );
  function draw() {
    document.querySelectorAll('.gear').forEach((el) => {
      const i = +el.dataset.gadget;
      const slot = load.indexOf(i);
      el.setAttribute('aria-pressed', String(slot >= 0));
      el.querySelector('em').textContent = slot >= 0 ? slot + 1 : '';
    });
    $('equip').disabled = load.length !== 3;
    $('equip').textContent = `Equip   ·   ${load.length} / 3`;
  }
  document.querySelectorAll('.gear').forEach(
    (el) =>
      (el.onclick = () => {
        const i = +el.dataset.gadget;
        if (load.includes(i)) load.splice(load.indexOf(i), 1);
        else if (load.length < 3) load.push(i);
        else toast('Deselect a gadget first');
        draw();
      })
  );
  $('equip').onclick = () => apply(load);
  draw();
}
function radar(st, p, yaw, big = false) {
  const c = $(big ? 'floorplan' : 'radar').getContext('2d'),
    layout = MAPS[st.map];
  const size = big ? 540 : 360;
  c.clearRect(0, 0, size, big ? 790 : size);
  c.save();
  const dot = (x, z, r, fill, line = 0) => {
    c.beginPath();
    c.arc(x, z, r, 0, Math.PI * 2);
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = fill;
      c.stroke();
    } else {
      c.fillStyle = fill;
      c.fill();
    }
  };
  const block = (b, col) => {
    c.fillStyle = col;
    c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, Math.max(b.d, 0.39));
  };
  if (p.outside) {
    const plan = districtPlan(st.map, st.route);
    if (big) {
      c.translate(270, 395);
      c.scale(7.5, 7.5);
      c.translate(0, -59.5);
    } else {
      c.translate(180, 180);
      dot(0, 0, 172, '#080e16eb');
      dot(0, 0, 171, '#c7ab84', 4);
      c.clip();
      c.scale(8, 8);
      c.rotate(-yaw);
      c.translate(-p.x, -p.z);
    }
    for (const b of plan.blocks) block(b, b.type === 'roof' ? '#345361' : '#617079');
    block({ x: 0, z: 85, w: 4, d: 10 }, '#ded0af');
    c.beginPath();
    c.moveTo(0, 76);
    for (const q of plan.marks) c.lineTo(q.x, q.z);
    c.lineWidth = 0.21;
    c.setLineDash([0.48, 0.5]);
    c.strokeStyle = '#e6aa5a';
    c.stroke();
    c.setLineDash([]);
    for (const w of plan.ropes) block({ x: w.x, z: (w.z1 + w.z2) / 2, w: 0.3, d: w.z1 - w.z2 }, '#f0d7b6');
    plan.milk.forEach((v, i) => {
      if (!st.streetTaken.includes(i)) dot(v.x, v.z, 0.38, '#b3eeff');
    });
    dot(-6, 76, 0.9, '#a6f2c8');
    dot(plan.hatch.x, plan.hatch.z, 0.8, '#ffb646');
    const light = lamp(st);
    dot(light.x, light.z, light.r, '#ea663765');
    for (const q of Object.values(st.players))
      if (q.outside) dot(q.x, q.z, 0.76, q === p ? '#fff' : '#86eae6');
    if (big) {
      c.fillStyle = '#ffddb0';
      c.font = 'bold 1.8px monospace';
      c.fillText('VESPER', -17, 77);
      c.fillText('TRUCK', 4, 84);
      c.fillText('FIRE ESCAPE', 5, 69);
      c.fillText('WIRE', plan.ropes[0].x + 1, 46);
      c.fillText('SKYLIGHT', plan.hatch.x - 6, 29);
    }
    c.restore();
    return;
  }
  if (big) {
    const k = Math.min(500 / (2 * layout.halfWidth), 740 / (23 - layout.north));
    c.translate(270, 395 - ((23 + layout.north) * k) / 2);
    c.scale(k, k);
  } else {
    c.translate(180, 180);
    dot(0, 0, 172, '#061929df');
    dot(0, 0, 171, st.stolen ? '#ff5361' : '#9ed0d7', 5);
    dot(0, 0, 163, '#345673', 2);
    c.clip();
    c.scale(9, 9);
    c.rotate(-yaw);
    c.translate(-p.x, -p.z);
  }
  if (st.noir) {
    for (const b of shades) block(b, '#264262');
    for (const b of st.cuts) block(b, '#ef9543');
    const a = socket(st);
    if (a) dot(a.x, a.z, 1.3, '#60dfff');
  }
  c.strokeStyle = '#679bab';
  c.lineWidth = 0.21;
  c.strokeRect(-layout.halfWidth, layout.north, 2 * layout.halfWidth, 14 - layout.north);
  c.strokeRect(-4, 14, 8, 9);
  c.strokeStyle = '#87dbff21';
  for (let i = layout.north; i < layout.halfWidth; i += 3) {
    c.beginPath();
    if (Math.abs(i) < layout.halfWidth) {
      c.moveTo(i, layout.north);
      c.lineTo(i, 14);
    }
    if (i < 14) {
      c.moveTo(-layout.halfWidth, i);
      c.lineTo(layout.halfWidth, i);
    }
    c.stroke();
  }
  for (const a of layout.solids)
    block(
      a,
      {
        cage: '#e1725c',
        wall: '#98b8cc',
        stair: '#51a6ba',
        walk: '#4d8faa99',
        vent: '#58e1b5',
        table: '#34c6e4',
        rack: '#ffc667',
      }[a.type] || '#47657c'
    );
  for (const d of layout.doors) block(d, st.open[d.id] ? '#65f59b' : '#e65157');
  for (const a of st.lasers) if (!a.off) block(a, '#ff334d');
  for (const b of st.presses) block(b, b.warning ? '#ff4c3a' : '#d09144');
  for (const g of [...st.guards, ...st.cameras]) {
    if (g.off || g.stun) {
      dot(g.x, g.z, 0.41, '#8ebbd5');
      continue;
    }
    c.beginPath();
    c.moveTo(g.x, g.z);
    const mid = g.yaw - Math.PI / 2,
      r = g.mode ? 0.43 : 0.29;
    c.arc(g.x, g.z, g.mode ? 7.2 : 5.5, mid - r, mid + r);
    c.closePath();
    c.fillStyle = g.mode ? '#ffcd6266' : '#ff516254';
    c.fill();
    dot(g.x, g.z, 0.54, '#ff596a');
  }
  for (const d of st.drones)
    if (!d.off) {
      dot(d.x, d.z, 2.6, '#ad62fe66');
      dot(d.x, d.z, 0.45, '#e1acff');
    }
  for (const a of st.rats) dot(a.x, a.z, 0.33, '#f28a51');
  layout.loot.forEach((v, i) => {
    if (!st.taken.includes(i)) dot(v.x, v.z, 0.28, '#fff4bf');
  });
  const points = big ? destinations(st, p) : [course(st, p)];
  for (const d of points) {
    if (!d) continue;
    const k = big ? 1 : Math.min(1, 16 / Math.max(0.1, dist(d, p))),
      x = p.x + (d.x - p.x) * k,
      z = p.z + (d.z - p.z) * k;
    dot(x, z, 1.18, '#ffdb68', 0.18);
    dot(x, z, 0.72, '#ffcc42');
    if (big) {
      c.fillStyle = '#ffe18a';
      c.font = '1.8px Impact, sans-serif';
      c.textAlign = 'center';
      c.lineWidth = 0.45;
      c.strokeStyle = '#051120';
      c.strokeText(d.label, x, z + 3.1, 10);
      c.fillText(d.label, x, z + 3.1, 10);
    }
  }
  for (const q of Object.values(st.players)) if (q.id !== p.id) dot(q.x, q.z, 0.74, colors[q.kind]);
  c.translate(p.x, p.z);
  c.rotate(yaw);
  c.beginPath();
  c.moveTo(0, -1.77);
  c.lineTo(1.13, 1.26);
  c.lineTo(0, 0.82);
  c.lineTo(-1.13, 1.26);
  c.closePath();
  c.strokeStyle = '#0a1f2c';
  c.lineWidth = 0.36;
  c.stroke();
  c.fillStyle = '#fff';
  c.fill();
  c.restore();
}
const text = (k, v) => {
  if ($(k).textContent !== v) $(k).textContent = v;
};
const html = (k, v) => {
  if ($(k).lastHTML !== v) {
    $(k).innerHTML = v;
    $(k).lastHTML = v;
  }
};
export function hud(st, id, crew, slot, load, yaw, locked) {
  const p = st.players[id],
    truck = st.phase === 'truck',
    room = crew?.code,
    layout = MAPS[st.map],
    team = Object.values(st.players),
    act =
      st.noir && !p.outside && !p.jailed && st.boss && !st.boss.dead && st.stage === 4
        ? bossPrompt(st, p) || prompt(st, p)
        : prompt(st, p),
    route = ROUTES[st.route];
  let [target, hint] = objective(st, p),
    dest = null,
    zone = truck ? 'Milk truck  /  Briefing' : `0${Number(st.stage)}  /  ${layout.areas[st.stage - 1]}`;
  if (p.outside) {
    zone = 'Lantern Row  /  ' + (truck ? 'Street' : 'Approach');
    dest =
      truck || st.stolen ? { ...van, label: 'Truck' } : rooftopDestination(districtPlan(st.map, st.route), p);
    target = st.stolen
      ? 'Rendezvous at the truck'
      : truck
        ? st.serialMode
          ? 'Choose a case'
          : 'Case the building'
        : dest.label;
    hint = st.stolen
      ? 'Regroup at the rear doors'
      : truck
        ? st.serialMode
          ? 'E at the van · Vesper trades milk for skills'
          : 'E by van to plan · Vesper buys milk to the west'
        : p.climbing
          ? 'Keep holding E'
          : p.rope
            ? 'Follow the wire · Jump off near the far post'
            : p.y < 1.6
              ? 'Hold E at ladder · climb to the roof'
              : dest.label === 'High wire'
                ? 'Avoid the beam · jump onto the wire'
                : dest.label === 'Balance'
                  ? 'Line up and jump forward onto the wire'
                  : dest.label === 'Skylight'
                    ? 'Press E to enter'
                    : 'Jump from the edge · Space';
    if (byShop(p) && !st.stolen) {
      target = 'Vesper • night market';
      hint = 'E to buy training with milk';
    }
  } else if (st.noir && !p.jailed) {
    if (st.boss && !st.boss.dead && st.stage === 4 && !st.stolen && p.z < -38) {
      target = st.map ? 'The Master Chef' : 'The Don';
      hint = bossHint(st, p);
      dest = bossTarget(st, p);
    }
    if (socket(st)) {
      hint = atLink(st, p)
        ? 'Hold E while your partner hacks'
        : 'One spy holds the blue line · another hacks';
      if (p.id !== st.host) dest = socket(st);
    }
    if (st.stolen) hint = 'Take the west exits · Return to the street';
  }
  text(
    'credit',
    st.noir
      ? `${p.milk} MILK   /   ${p.skills & 1 ? ['AFTERSTEP', 'R · GLASSWING', 'E · CLAWS'][p.kind] : 'NO TRAINING'}${p.skills & 2 ? ' + ' + SKILLS[p.kind][1][0] : ''}`
      : ''
  );
  text('area', zone);
  text('objective', target);
  text('hint', hint);
  html(
    'team',
    team
      .map(
        (a) =>
          `<div class="member" style="color:${colors[a.kind]}">${portrait(a.kind)}<span>${a.id === id ? 'You' : names[a.kind]}<small class="${a.jailed ? 'caught' : ''}">${a.jailed ? 'Caged' : truck ? (a.ready ? 'Ready' : 'Planning') : a.box ? 'Box' : a.exposure > 0.08 ? 'Seen' : 'Hidden'}</small></span></div>`
      )
      .join('')
  );
  html(
    'watch',
    truck
      ? crew
        ? `Room ${room}`
        : 'Solo'
      : `<span>${st.taken.length} / ${layout.loot.length} loot</span>${st.stolen ? '⏱ ' + time(Math.ceil(Math.max(0, st.deadline - st.time))) : time(st.time)}`
  );
  $('watch').classList.toggle('red', !!st.stolen);
  text(
    'room',
    room ? `${team.length}/3  ·  ${crew.muted ? 'Mic off' : 'Mic on'}  [M]` : truck ? 'Esc · Settings' : ''
  );
  text(
    'risk',
    truck
      ? ''
      : st.stolen
        ? 'Lockdown'
        : route
          ? `${route.short} ×${route.mult.toFixed(2)}${st.route === 0 && st.time < 180 ? ' · Wet ' + time(180 - st.time) : ''}`
          : ''
  );
  const d = dest || course(st, p),
    angle = d ? Math.atan2(d.x - p.x, p.z - d.z) - yaw : 0;
  html(
    'bearing',
    d && (!truck || p.outside) && dist(p, d) > 2.05
      ? `<i style="transform:rotate(${angle.toFixed(2)}rad)">➤</i>${String(d.label || 'Target').replace(/[<>&]/g, '')} · ${Math.ceil(dist(p, d))}m`
      : ''
  );
  const beam = st.guards.find((g) => g.inspect && g.inspect.left > 0 && dist(g.inspect, p) < 2.7 && p.y > 3),
    danger = st.presses.some((a) => a.warning && dist(a, p) < 3.3),
    nearVent = layout.solids.some(
      (a) =>
        a.type === 'vent' &&
        Math.abs((a.base || 0) - p.y) < 0.3 &&
        Math.abs(a.x - p.x) < 1.76 &&
        Math.abs(a.z - p.z) < a.d / 2 + 1.5
    );
  text(
    'warning',
    p.jailed
      ? ''
      : beam
        ? `Freeze! · ${Math.ceil(beam.inspect.left)}s`
        : danger
          ? 'Press closing!'
          : p.inVent
            ? 'Mouse down to peek · Freeze on inspection'
            : nearVent
              ? 'Hold Shift to crawl'
              : p.box && p.moving
                ? 'The box is moving!'
                : ''
  );
  html(
    'interact',
    p.jailed
      ? ''
      : act
        ? `<kbd>${/hold/i.test(act) ? 'Hold E' : 'E'}</kbd> ${act.replace(/^hold to /i, '')}`
        : p.outside
          ? ''
          : truck
            ? 'Approach the hologram'
            : p.z > 14.6
              ? 'Waiting for the crew'
              : ''
  );
  const safe = Math.round((1 - Math.min(1, p.exposure)) * 100),
    stress = p.exposure > 0.04;
  text(
    'stealth',
    p.rescue > 0
      ? 'Picking lock'
      : p.scout
        ? `Glasswing · ${Math.ceil(p.scout)}s`
        : p.hack
          ? `Splicing ${Math.floor(p.hack * 100)}%`
          : p.linking
            ? 'Line live'
            : p.rope
              ? 'On wire'
              : p.shadow && p.crouch && !stress
                ? 'In shadow'
                : p.shadow && !stress
                  ? 'Shift • get low'
                  : p.box && !p.moving
                    ? 'Disguised'
                    : `${stress ? 'Spotted' : p.crouch ? 'Sneaking' : 'Hidden'}  ${safe}%`
  );
  $('meter').setAttribute('stroke-dasharray', `${p.rescue > 0 ? p.rescue * 100 : safe} 100`);
  $('meter').setAttribute('stroke', stress ? '#ff7651' : '#79eab0');
  $('gauge').hidden = p.jailed || truck;
  $('aim').hidden = p.jailed || truck || p.outside || !!p.scout;
  const labels = ['Laser', 'Yarn', 'Cream', 'Sleep', 'Box', 'EMP', 'Mouse', 'Claw'];
  html(
    'belt',
    load
      .map(
        (n, i) =>
          `<div class="slot ${i === slot ? 'active' : ''}"><b>${i + 1}</b>${icon(n)}<span>${labels[n]}</span><i>${p.cool[n] > 0.01 ? Math.ceil(p.cool[n]) + 's' : 'Ready'}</i></div>`
      )
      .join('')
  );
  $('jail').hidden = !p.jailed;
  if (p.jailed) {
    html(
      'jail',
      p.jammed
        ? 'Jammed · A teammate must pick the lock'
        : 'Escape the Pound<div><i id="needle"></i></div><kbd>Space</kbd> Stop on green'
    );
    if (!p.jammed) $('needle').style.left = needle(st, p) * 100 + '%';
  }
  text(
    'guide',
    p.jailed
      ? ''
      : !locked
        ? 'Click to aim  ·  Arrows to look  ·  Esc settings'
        : truck
          ? 'WASD move   ·   Tab loadout   ·   Esc settings'
          : 'Q map   ·   Shift sneak   ·   Space jump   ·   Click to use'
  );
  if (st.noir && !p.jailed) {
    $('belt').hidden = !!p.outside;
    text(
      'guide',
      p.scout
        ? 'WASD fly · R recall · Your body is exposed'
        : p.outside
          ? 'Q map   /   Shift prowl   /   Space jump   /   Tab kit'
          : `C shutter ${p.cutCd ? Math.ceil(p.cutCd) + 's' : 'ready'}   /   Hold E splice   /   Q map`
    );
    if (p.outside) text('warning', p.spot > 0.05 ? 'Searchlight · get clear!' : '');
    if (p.hack) $('meter').setAttribute('stroke-dasharray', p.hack * 100 + ' 100');
    if (p.scout) text('interact', '');
  } else $('belt').hidden = false;
  radar(st, p, yaw);
  if (!$('atlas').hidden) radar(st, p, yaw, true);
}
