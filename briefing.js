import { MAPS, ROUTES } from './maps.js';
import { canLaunch, majority } from './campaign.js';
import { icon } from './icons.js';
const $ = (id) => document.getElementById(id);
const colors = ['#ff99ad', '#96ddff', '#ffc26c'];
const agents = ['Roxie', 'Agent Tux', 'Ginger'];
export function portrait(k) {
  return `<svg viewBox="0 0 64 59" class="face" role="img" aria-label="${agents[k]}">
  <path d="M6 4Q13 5 23 14Q32 10 41 14Q50 5 58 4L56 27Q67 54 32 56Q-3 54 8 27Z" fill="${['#fb95b6', '#273749', '#f99f47'][k]}" stroke="#071729" stroke-width="3"/>
  <path d="M10 12L19 17L11 24ZM54 12L45 17L53 24" fill="#da667c"/>
  ${k === 2 ? '<path d="M24 13l3 10 2-11h6l2 11 3-10m-9 0 1 11 3-11" fill="#9a5429"/>' : ''}
  <path d="M14 43Q19 37 26 39L32 32L38 39Q45 37 50 43Q43 53 32 53T14 43" fill="#ffecd5"/>
  ${[-1, 1].map((s) => `<g transform="translate(${32 + 12 * s} 31) rotate(${-s * 16})"><ellipse rx="8.4" ry="7.8" fill="${k === 1 ? '#a1ff39' : '#e5ffff'}" stroke="#09182b" stroke-width="${k === 1 ? 4 : 2}"/><ellipse rx="5.1" ry="6.7" fill="${k === 1 ? '#54cd2a' : '#338165'}"/><ellipse rx="2.7" ry="6" fill="#0a1620"/><circle cx="-2" cy="-2" r="2" fill="white"/></g>`).join('')}
  <path d="M28 40Q32 38 36 40L32 44Z" fill="#703239"/><path d="M26 45q3 3 6-1q3 4 6 1M9 42l-7-2m53 2 7-2M11 45l-8 2m50-2 8 2" fill="none" stroke="#401c29" stroke-width="1.5"/>
  ${k === 0 ? '<path d="M7 19Q30 9 57 19" stroke="#55333c" stroke-width="6" fill="none"/><g fill="#345573" stroke="#f2bd61" stroke-width="2"><circle cx="24" cy="16" r="7"/><circle cx="40" cy="16" r="7"/></g><path d="M21 16l3-3m13 3 3-3" stroke="white" stroke-width="2"/>' : ''}</svg>`;
}
const routeIcon = [
  'M5 26H18Q25 26 25 19V6M4 35H20Q34 35 34 21V6M21 6H38M21 11H38M5 22V39M10 22V39M29 40Q31 34 35 31Q39 35 40 40Q35 46 29 40Z',
  'M3 19V11L23 4L43 11V39H37V17H9V39H3V16M10 22H37M10 27H37M15 39H30M25 35L30 39L25 43',
  'M2 23L23 6L44 23L38 27L23 15L8 27ZM12 25V39H34V25M19 30L23 26L27 30M23 27V43',
];
const badge = (i) =>
  `<svg viewBox="0 0 46 46" aria-hidden="true"><path d="${routeIcon[i]}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
function sheet(cls, title, html) {
  $('modal').hidden = false;
  $('panel').className = cls;
  $('panel').innerHTML =
    `<button id="dismiss" aria-label="Close" class="round">${icon('close')}</button><h1>${title}</h1>${html}`;
  $('panel').scrollTop = 0;
}
function blueprint(m, r) {
  const rect = (b, fill, stroke = 'none') =>
    `<rect x="${b.x - b.w / 2}" y="${b.z - b.d / 2}" width="${b.w}" height="${b.d}" fill="${fill}" stroke="${stroke}" stroke-width=".22"/>`;
  const walls = m.solids
    .filter((b) => b.z < 14)
    .map((b) =>
      b.type === 'vat'
        ? `<circle cx="${b.x}" cy="${b.z}" r="${b.w / 2}" fill="#25678a" stroke="#78bac6" stroke-width=".25"/>`
        : rect(b, b.type === 'wall' ? '#9edbeb' : b.type === 'vent' ? '#58d3ac' : '#30708a', '#7fcbda')
    )
    .join('');
  const start = m.entries[r];
  return `<svg viewBox="-37 -67 74 94" class="blueprint" aria-label="Venue floor plan">
 <g fill="none" stroke="#63cce1" stroke-width=".4"><path d="M-${m.halfWidth} 14V${m.north}H${m.halfWidth}V14H4V23H-4V14Z" fill="#15436177"/><path stroke-width=".82" d="M-35-56v-9h9M26-65h9v9M-35 11v9h9M26 20h9v-9"/></g>
 ${walls}${m.doors.map((a) => rect(a, '#ff8362')).join('')}
 <g fill="#ffe58a" stroke="#492f2c" stroke-width=".23">${m.stations.map((t) => `<path transform="translate(${t.x} ${t.z})" d="M0 -1.5L1.5 0L0 1.5L-1.5 0Z"/>`).join('')}</g>
 ${start ? `<path d="M${start.x} ${start.z}L${start.x} -3H${r === 1 ? 18 : -1.6}" fill="none" stroke="${ROUTE_COLORS[r]}" stroke-width=".63" stroke-dasharray="1.1 .65"/>` : ''}
 ${m.entries.map(({ x, z }, i) => `<g transform="translate(${x} ${z})" class="entryPin" data-pin="${i}" style="color:${ROUTE_COLORS[i]}">${r === i ? '<circle r="5.4" stroke="currentColor" stroke-width=".38" fill="none" class="ping"/>' : ''}<circle r="3.35" fill="${r === i ? 'currentColor' : '#081e33'}" stroke="currentColor" stroke-width=".52"/><text font-size="4.3" fill="${r === i ? '#071829' : 'currentColor'}" y="1.52" text-anchor="middle">${'ABC'[i]}</text></g>`).join('')}
 <text x="3" y="-46.8" font-size="3.1" fill="#ffe48d">VAULT</text><text x="0" y="20.3" text-anchor="middle" font-size="2.25" fill="#b1faff">VAN</text></svg>`;
}
const ROUTE_COLORS = ['#77f1cb', '#ffbc66', '#c1abff'];
export function briefing(st, id, send) {
  const isHost = id === st.host;
  sheet(
    'brief',
    'Plan the heist',
    `<section class="planGrid"><div class="venue"><div class="eyebrow">01 &nbsp; ${isHost ? 'Pick a contract' : 'Host chooses the contract'}</div><div class="venues">${MAPS.map((m, i) => `<button data-map="${i}" ${!isHost ? 'disabled' : ''}>${i ? 'Mega-Creamery' : 'Dairy Mansion'}</button>`).join('')}</div><div id="plot"></div><div id="prize"></div></div><div class="routes"><div class="eyebrow">02 &nbsp; Vote for a way in</div>${ROUTES.map((r, i) => `<button class="route" style="--route:${ROUTE_COLORS[i]}" data-route="${i}"><span class="rEmblem">${badge(i)}<b>${'ABC'[i]}</b></span><span class="copy"><strong>${r.name}</strong><span>${r.perk}</span><small><b>${r.risk}.</b> ${r.cost}</small></span><span class="factor">×${r.mult.toFixed(2)}<small></small></span></button>`).join('')}</div></section><footer><div id="roster"></div><button id="ready" class="panelbtn">Ready up</button>${isHost ? '<button id="launch" class="panelbtn gold">Launch</button>' : ''}</footer><div id="planStatus" aria-live="polite"></div>`
  );
  let last = '',
    blue = '',
    ready = false;
  document.querySelectorAll('[data-map]').forEach((el, i) => (el.onclick = () => send({ map: i })));
  document.querySelectorAll('[data-route]').forEach((el, i) => (el.onclick = () => send({ vote: i })));
  $('plot').onclick = (e) => {
    const pin = e.target.closest('[data-pin]');
    if (pin && blue) send({ vote: Number(pin.dataset.pin) });
  };
  $('ready').onclick = () => send({ ready: !ready });
  if (isHost) $('launch').onclick = () => send({ launch: true });
  function update(s) {
    const p = s.players[id],
      all = Object.values(s.players);
    const sig = JSON.stringify([s.map, s.chosen, all.map((q) => [q.id, q.kind, q.vote, q.ready])]);
    if (last === sig) return;
    last = sig;
    ready = p.ready;
    document
      .querySelectorAll('[data-map]')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(s.chosen && i === s.map)));
    document.querySelectorAll('[data-route]').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(p.vote === i));
      b.disabled = !s.chosen;
      const n = all.filter((q) => q.vote === i).length;
      b.querySelector('.factor small').textContent = n ? `${n} vote${n === 1 ? '' : 's'}` : ROUTES[i].tag;
    });
    const m = MAPS[s.map];
    const key = s.map + ':' + p.vote + ':' + s.chosen;
    if (blue !== key) {
      blue = key;
      $('plot').innerHTML = blueprint(m, p.vote);
      $('prize').textContent = s.chosen ? `Target: ${m.prize}` : 'Choose a contract to vote';
    }
    $('roster').innerHTML = all
      .map(
        (q) =>
          `<span class="agent" style="color:${colors[q.kind]}">${portrait(q.kind)}<span>${q.id === id ? 'You' : agents[q.kind]}<b>${q.vote < 0 ? 'Voting' : `${'ABC'[q.vote]} · ${q.ready ? 'Ready' : 'Wait'}`}</b></span></span>`
      )
      .join('');
    $('ready').disabled = p.vote < 0;
    $('ready').textContent = ready ? 'Unready' : 'Ready up';
    $('ready').setAttribute('aria-pressed', String(ready));
    if (isHost) $('launch').disabled = !canLaunch(s);
    $('planStatus').textContent = !s.chosen
      ? isHost
        ? 'Choose a contract. Changing it resets every vote.'
        : 'Waiting for the host to choose a contract.'
      : canLaunch(s)
        ? `${ROUTES[majority(s)].name} wins · ${isHost ? 'Launch when ready.' : 'Waiting for host.'}`
        : 'Everyone votes and readies up. Host breaks a tie.';
  }
  update(st);
  return { update };
}
const wires = ['#ff8178', '#53edcb', '#ffc95a', '#c1a8ff'],
  shapes = ['◆', '●', '▲', '✚'];
export function wiring(st, send) {
  sheet(
    'circuit',
    'Vault alarm',
    `<p>Match the flashing input to the socket with the same symbol. One wrong connection resets the panel.</p><div id="wires"></div><div id="feedback"></div>`
  );
  let prev = -1;
  function update(s) {
    if (prev === s.wired) return;
    prev = s.wired;
    const y = (i) => 18 + 36 * i;
    $('wires').innerHTML =
      `<div class="sources">${s.order.map((n, i) => `<span class="jack ${i === s.wired ? 'live' : ''}" style="--wire:${wires[n]}">${shapes[n]}</span>`).join('')}</div><svg viewBox="0 0 230 144" preserveAspectRatio="none">${s.order
        .slice(0, s.wired)
        .map(
          (n, i) =>
            `<path fill="none" stroke="${wires[n]}" stroke-width="3" d="M0 ${y(i)}C110 ${y(i)} 120 ${y(n)} 230 ${y(n)}"/>`
        )
        .join(
          ''
        )}</svg><div class="sinks">${wires.map((w, i) => `<button data-wire="${i}" class="jack" aria-label="Socket ${i + 1}" style="--wire:${w}" ${s.order.slice(0, s.wired).includes(i) ? 'disabled' : ''}>${shapes[i]}</button>`).join('')}</div>`;
    $('feedback').textContent = `${s.wired} / 4 linked · Click a socket or press 1–4`;
    document.querySelectorAll('[data-wire]').forEach((b, i) => (b.onclick = () => send({ wire: i })));
  }
  update(st);
  return { update };
}
