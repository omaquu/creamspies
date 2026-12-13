import { scorePlan } from './scorePlan.js';
import {
  applause,
  cue,
  grade,
  openNow,
  target,
  goal,
  link,
  inLink,
  isTeam,
  pickpocket,
  sealPad,
  seals,
  spotlight,
  floorSurface,
  secrets,
  bars,
} from './job.js';
import { gap } from './street.js';
const $ = (id) => document.getElementById(id);
const ink = '#10131b',
  gold = '#ffd08a',
  cold = '#7aceca';
function poster(i) {
  // Two-colour screen prints, drawn directly in the case file.
  let drawing = '';
  for (let j = 0; j < 24; j++) {
    const x = j * 21 - 5,
      y = 100 + ((j * 313) % 79);
    drawing += `<path fill="#142234" d="M${x} 220V${y}h21V220"/>`;
    for (let a = 1; a < 6; a++)
      if ((a * j) % 4 < 2)
        drawing += `<path stroke="#dda567" stroke-width="2" d="M${x + 6} ${y + 12 * a}h6"/>`;
  }
  return `<svg viewBox="0 0 480 216" aria-hidden="true"><rect width="480" height="216" fill="${i ? '#33677a' : '#913737'}"/><circle cx="${i ? 326 : 242}" cy="87" r="78" fill="#ffe1a3"/>${drawing}${i ? `<path fill="#ed9946" d="M0 192L425 98 0 211Z"/><path fill="${ink}" d="M470 216H0V124L282 62Q327 53 366 97L396 159Z"/><path stroke="#ce8343" stroke-width="5" d="M0 180L308 107 373 134 M0 193L302 126 391 163"/><path fill="${ink}" d="M259 63L248 16H302L294 71"/><circle cx="329" cy="93" r="18" fill="#ffda92"/><path d="M329 93L480 66V108Z" fill="#ffedb9" opacity=".55"/>${Array.from({ length: 11 }, (_, n) => `<rect x="${n * 23}" y="${140 - 5 * n}" width="13" height="18" fill="#ffdc8a"/>`).join('')}` : `<path fill="#49192b" d="M0 0H480Q425 25 395 170L466 215H385L350 94Q269 19 186 121L158 215H0Z"/><path fill="${ink}" d="M0 0H170Q153 101 74 148L148 216H0ZM480 0H351Q384 109 432 132L397 216H480Z"/><g fill="#fcd288" stroke="#efae56" stroke-width="2"><path fill="none" d="M265 0V70M190 77Q265 155 340 77M209 110Q265 169 321 110"/>${Array.from({ length: 11 }, (_, n) => `<path d="M${190 + n * 15} ${71 + Math.sin(n * 0.314) * 41}v${17 + Math.sin(n * 0.314) * 23}l-4 10 4 9 4-9Z"/>`).join('')}</g>`}</svg>`;
}
export function dossier(s, me, send, panel) {
  const host = me === s.host;
  panel(
    'Night Shift',
    `<div class="filetop">LANTERN ROW &nbsp; / &nbsp; TWO INTERCEPTS &nbsp; / &nbsp; ${host ? 'CHOOSE A JOB' : 'HOST SELECTS'}</div><div class="cases">` +
      [0, 1]
        .map(
          (i) =>
            `<button data-story="${i}" ${host ? '' : 'disabled'}>${poster(i)}<small>0${i + 1} &nbsp; / &nbsp; ${i ? 'RAIL MAIL · 03:40' : 'GRAND OPERA · 22:15'}</small><b>${scorePlan(i).name}</b><span>${i ? 'Pose as a porter, steal a cabin key and return to the roof. Intercept the letter before the tunnel.' : 'Kill the lights. Slip backstage and silence the microphone. The judge hid his ledger in a wedding cake.'}</span></button>`
        )
        .join('') +
      `</div><div id="readyrow"><span id="storyvotes"></span><button class="panelbtn" id="ready">Ready</button>${host ? '<button class="gold panelbtn" id="launch">Start job</button>' : ''}</div>`,
    true
  );
  $('panel').classList.add('dossier');
  const cards = [...document.querySelectorAll('[data-story]')];
  let current = s;
  cards.forEach((v, n) => (v.onclick = () => send({ map: n, vote: 0 })));
  $('ready').onclick = () => send({ vote: 0, ready: !current.players[me].ready });
  if (host) $('launch').onclick = () => send({ launch: true });
  return {
    update(st) {
      current = st;
      const team = Object.values(st.players),
        count = team.filter((q) => q.ready).length;
      cards.forEach((v, n) => v.setAttribute('aria-pressed', String(st.chosen && st.map === n)));
      $('storyvotes').textContent = st.chosen
        ? `${count} / ${team.length} ready${team.length > 1 ? ' · both switches need an operator' : ''}`
        : 'Choose a case file';
      $('ready').disabled = !st.chosen;
      $('ready').textContent = st.players[me].ready ? 'Stand down' : 'Ready';
      if (host) $('launch').disabled = !st.chosen || count !== team.length;
    },
  };
}
export function verdict(st, host, panel) {
  const a = grade(st),
    win = st.phase === 'won',
    key = `casefile-v1-${st.map}`;
  let best = 0;
  try {
    best = Number(localStorage.getItem(key)) || 0;
    if (win && best < a.total) localStorage.setItem(key, a.total);
  } catch {}
  panel(
    win ? 'Filed under midnight' : st.arrests >= 3 ? 'Busted' : st.cart ? 'Run stopped' : 'Too late',
    `<p>${scorePlan(st.map).name} · ${st.time.toFixed(1)} seconds</p>${win ? `<div class="rank">${a.rank}</div><p>${a.full ? (st.map ? 'Three photographs put the judge on the front page. The mail inspector turned witness.' : 'The judge resigned before the encore. Vesper sent your photographs to every paper in the city.') : st.map ? 'The letter never arrived. Neither did the money. The judge remains in office.' : 'The ledger made the midnight edition. The judge blamed the pastry chef.'}</p>` : `<p>${st.arrests >= 3 ? 'Three arrests. The crew was identified.' : st.cart ? (st.cart.dents >= 4 ? 'Four bent wheels. Follow the green arrows.' : 'The hounds caught you. Drop cream with F.') : st.map ? 'The express entered the tunnel.' : 'The house lights came up.'}</p>`}<p>${st.taken.length} / 3 negatives &nbsp; · &nbsp; ${st.misses} mistakes</p><p class="total">${win ? a.total : 0} points</p><p>${win && a.total > best ? 'New local record' : 'Local best: ' + best} · Collect all three negatives and go clean for S.</p>${host ? '<button id="restart" class="panelbtn gold">Back to Lantern Row</button>' : ''}<button id="leave" class="panelbtn">Menu</button>`,
    false,
    false
  );
}
function planMap(s, p) {
  const c = $('floorplan').getContext('2d');
  c.fillStyle = '#0a1723';
  c.fillRect(0, 0, 540, 790);
  c.save();
  c.translate(270, 723);
  c.scale(9, 5.5);
  const dot = (m, color, r) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(m.x, m.z, r, 0, Math.PI * 2);
    c.fill();
  };
  scorePlan(s.map).platforms.forEach((_, j) => {
    if (!s.map && j > 11) return;
    const a = floorSurface(s, j);
    c.fillStyle = j === p.standing ? cold : a.type === 'rope' || a.type === 'lift' ? gold : '#466071';
    c.fillRect(a.x - a.w / 2, a.z - a.d / 2, a.w, a.d);
  });
  secrets[s.map].forEach(([j, x, z], i) => {
    if (!s.taken.includes(i)) dot({ x, z }, '#ec8167', 0.58);
  });
  dot(goal(s, p), gold, 1.22);
  for (const q of Object.values(s.players)) if (!q.back) dot(q, '#fff', 0.8);
  c.restore();
  c.fillStyle = gold;
  c.font = 'bold 16px monospace';
  c.fillText('GOLD: OBJECTIVE   /   CORAL: NEGATIVE', 34, 35);
  if (s.map && s.stage > 1) c.fillText('POSTMARK     ' + seals[s.code].join(' • '), 34, 774);
}
export function jobHUD(s, p, yaw) {
  const a = s.map && s.stage >= 2 && !p.roofDone ? goal(s, p) : target(s),
    next = Math.min(a.index, p.farthest + 1),
    on = p.standing === a.index,
    required = goal(s, p),
    aim = on || p.farthest >= a.index ? required : floorSurface(s, next),
    dist = gap(p, aim);
  let hint = a.line.slice(8),
    prompt = '',
    warning = '',
    meter = '';
  const number = s.map ? '02' : '01';
  if (!s.map && s.stage === 2 && p.farthest < 7)
    hint = 'Ride the gold set piece across the gap. Jump off at the far end.';
  if (!s.map && s.stage === 3 && p.farthest < 16)
    hint = 'Grab the gold line by the usher. Hold E to lower yourself behind the curtain.';
  if (s.map && s.stage === 2 && p.farthest < 7 && p.roofDone)
    hint = 'Remember this seal: ' + seals[s.code].join('  ·  ') + '   /   Cross the wire to the left.';
  if (on && s.stage === 1 && isTeam(s)) hint = 'One spy holds the blue switch. Another works the gold one.';
  if (!s.map && on && s.stage === 1)
    meter = applause(s)
      ? `APPLAUSE  /  ${(5.4 - cue(s)).toFixed(1)}s`
      : `Listen  /  ${(3.1 - cue(s)).toFixed(1)}s`;
  if (on && gap(p, required) < 2.9) {
    prompt = sealPad(s, p)
      ? `Stamp  1  2  3    /    ${'◆'.repeat(s.proof)}${'◇'.repeat(4 - s.proof)}`
      : inLink(s, p)
        ? 'Hold E · Partner switch'
        : openNow(s, p)
          ? 'Hold E · ' + a.verb
          : pickpocket(s)
            ? 'Shift · get behind the coat'
            : gap(p, required) > 1.75
              ? 'Move closer'
              : meter
                ? 'Wait for applause'
                : 'Partner needed';
  }
  if (
    s.map &&
    bars.some((b) => {
      const v = floorSurface(s, b.index);
      return Math.abs(v.x - p.x) < 3.1 && p.z >= b.z - 0.3 && p.z < b.z + 3.45;
    })
  )
    warning = 'SHIFT    /    LOW BRIDGE';
  if (gap(p, spotlight(s)) < 3.8) warning = 'Moving spotlight';
  if (p.exposure > 0.05) warning = 'SEEN  ' + Math.round(p.exposure * 100) + '%';
  if (p.hack > 0) prompt = a.verb + '   ' + Math.floor(100 * p.hack) + '%';
  if (!s.map && s.stage === 3 && on && gap(p, required) < 1.48) prompt = 'Hold E · Descend';
  if (s.map && s.stage >= 2 && !p.roofDone) {
    hint = 'Enter the red car. Every spy needs a disguise.';
    if (p.standing === 4) prompt = 'Hold E · Enter at the mail seal';
  }
  if (s.hunt?.quarry === p.id) warning = 'CHASE  /  C to cut the circuit';
  if (p.caught) {
    warning = 'CAUGHT  /  ' + s.arrests + ' of 3';
    prompt = '';
  }
  if (p.escaped) {
    prompt = 'Waiting at the exit';
    warning = '';
  }
  const dir = Math.atan2(aim.x - p.x, p.z - aim.z) - yaw;
  $('callTitle').textContent = `${number}   /   ${scorePlan(s.map).name}   •   ${s.stage} of 4`;
  $('callGoal').textContent = p.escaped ? 'Crew extraction' : a.label;
  $('callMsg').textContent = hint;
  $('callDist').textContent = dist < 1 ? '' : `${Math.round(dist)} m`;
  $('callArrow').style.transform = `rotate(${dir}rad)`;
  $('callStat').textContent =
    `${s.taken.length} / 3   NEGATIVES     •     ${s.stolen ? Math.ceil(s.deadline - s.time) + ' s LEFT' : s.misses ? s.misses + ' MISSES' : 'CLEAN'}`;
  $('callWarn').textContent = warning || meter;
  $('callPrompt').textContent = prompt;
  $('callKeys').textContent = p.scout
    ? 'R   /   Recall scout'
    : `Q   /   Plan     •     C   /   ${s.divert ? 'Blackout ' + s.divert.toFixed(1) : p.cutCd ? 'Recharge ' + Math.ceil(p.cutCd) : 'Blackout'}     •     SHIFT + SPACE   /   Pounce`;
  if (!$('atlas').hidden) planMap(s, p);
}
