import { icon } from './icons.js';
import { rng } from './proceduralTextures.js';
const letters = {
  C: 'M75 11C57 -5 22 -6 9 23C-10 62 4 106 40 104Q65 105 76 88L60 66C44 85 25 77 30 48Q36 17 58 34Z',
  R: 'M2 101L6 5Q74 -13 75 29Q77 51 58 60L78 95L48 105L32 69L31 102ZM32 25L31 46Q48 45 47 33Q47 23 32 25Z',
  E: 'M4 5L69 1L67 26L32 28L32 41L60 40L59 61L31 62L31 77L68 75L68 101L1 103Z',
  A: 'M0 99L28 1L63 1L83 101L53 104L51 84L32 85L28 104ZM36 64L49 64L44 31Z',
  M: 'M1 101L8 4L38 0L53 41L71 3L101 8L101 105L73 102L74 51L55 87L45 86L31 51L28 103Z',
  S: 'M75 14C58 -6 17 -8 6 21C-8 59 47 60 43 75Q37 87 13 67L0 90C21 112 69 113 74 77C81 39 29 42 36 27Q43 18 61 34Z',
  P: 'M4 6C30 -1 74 -8 76 31C78 57 60 75 31 73L31 104L0 104ZM33 25L32 49Q49 50 49 35Q49 22 33 25Z',
  I: 'M4 2L38 0L34 103L0 104Z',
};
function logo() {
  const word = (str, x, y, scale, fill) => {
    let u = 0;
    return (
      `<g transform="translate(${x} ${y}) skewX(-5) scale(${scale})" fill="url(#${fill})">` +
      [...str]
        .map((c, i) => {
          const p = `<path transform="translate(${u} ${[1, -1, 1, -1, 1][i]}) rotate(${[-6, -2, 0, 3, 6][i]} 37 52)" fill-rule="evenodd" d="${letters[c]}"/>`;
          u += { I: 46, E: 75, A: 88 }[c] || 83;
          return p;
        })
        .join('') +
      '</g>'
    );
  };
  return `<svg viewBox="0 0 530 318" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">
 <defs><linearGradient id="vanilla" x2="0" y2="1"><stop stop-color="#fffef1"/><stop offset=".6" stop-color="#fff4d2"/><stop offset="1" stop-color="#ffc775"/></linearGradient>
 <linearGradient id="blueberry" x2="0" y2="1"><stop stop-color="#dcffff"/><stop offset=".36" stop-color="#7ae7ff"/><stop offset="1" stop-color="#249deb"/></linearGradient>
 <g id="mark">${word('CREAM', 53, 70, 1.02, 'vanilla')}${word('SPIES', 97, 181, 1.09, 'blueberry')}
 <g transform="translate(53 217) rotate(-23)" fill="#ff9e9e"><path d="M-23 23Q-32 15 -14 0Q0 -17 13 -2Q34 17 22 24Q17 28 1 24Q-17 29 -23 23Z"/>${[-3, -1, 1, 3].map((i) => `<ellipse cx="${i * 9.5}" cy="${Math.abs(i) === 1 ? -22 : -11}" rx="7.7" ry="10.8" transform="rotate(${i * 9} ${i * 9.5} ${Math.abs(i) === 1 ? -22 : -11})"/>`).join('')}</g>
 <path transform="translate(24 -7)" fill="url(#vanilla)" d="M466 219Q481 198 495 197C517 194 510 223 466 219ZM469 232Q501 229 498 245Q491 262 469 232Z"/>
 <path fill="url(#vanilla)" d="M196 76Q184 58 211 47Q205 37 231 27Q248 21 240 6Q278 10 282 37Q302 43 298 55Q322 65 303 78Z"/></g></defs>
 <use href="#mark" stroke="#071323" stroke-width="32" y="10"/><use href="#mark" stroke="#7ed2f9" stroke-width="29"/><use href="#mark" stroke="#06182d" stroke-width="23"/><use href="#mark" stroke="#06182d" stroke-width="11" y="4"/><use href="#mark" stroke="#061728" stroke-width="6"/>
 <g stroke="#fff8de" stroke-width="3.5"><use href="#mark" stroke-width="1.7" stroke="#ffffff94"/></g>
 <path fill="#d68f58" d="M209 49Q265 48 260 27Q277 54 209 49M220 64Q291 58 280 39Q306 67 220 64"/>
 <path fill="#fffadc" d="M141 23Q144 41 156 42Q143 45 141 61Q139 45 126 42Q139 39 141 23M384 29Q386 42 397 43Q386 46 384 58Q381 46 373 43Q382 41 384 29M472 273Q475 286 485 288Q475 290 472 304Q470 291 460 288Q470 286 472 273"/>
 <path fill="#e6ffff" d="M59 261L75 265L28 279ZM43 289L85 272L85 278ZM451 197L514 167L469 198Z"/></svg>`;
}
export function initTitle() {
  document.querySelector('#logo').innerHTML = logo();
  document
    .querySelectorAll('[data-icon]')
    .forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)));
  document.querySelector('#pips').innerHTML = '<i class="active"></i><i></i><i></i>';
  addEventListener('resize', drawSky);
}
// A hand-plotted, seed-stable multiplane matte: Moonlight Dairy's rooftop skyline.
export function drawSky() {
  const sky = document.querySelector('#sky'),
    c = sky.getContext('2d'),
    rand = rng(38);
  const H = 1000,
    W = (innerWidth / innerHeight) * H,
    scale = Math.min(1.7, (devicePixelRatio * innerHeight) / H);
  sky.width = W * scale;
  sky.height = H * scale;
  c.scale(scale, scale);
  const narrow = W < 750,
    ax = narrow ? 0.54 : W < 1100 ? 0.73 : 0.71;
  const mx = W * ax - (narrow ? 0 : 49),
    my = narrow ? 277 : 304,
    R = narrow ? 156 : 218;
  function grad(y, Y, cols) {
    const g = c.createLinearGradient(0, y, 0, Y);
    cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v));
    return g;
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function ball(x, y, r, col, sy = 1) {
    c.beginPath();
    c.ellipse(x, y, r, r * sy, 0, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function path(d, col, line = 0) {
    const p = new Path2D(d);
    if (line) {
      c.strokeStyle = col;
      c.lineWidth = line;
      c.stroke(p);
    } else {
      c.fillStyle = col;
      c.fill(p);
    }
  }
  function glow(x, y, r, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, a);
    g.addColorStop(1, '#52d9ff00');
    ball(x, y, r, g);
  }
  rect(0, 0, W, H, grad(0, 920, ['#071731', '#10426a', '#409cb6', '#15416c', '#101f3e']));
  glow(mx, my, 652, '#41e9ffbf');
  for (let i = 0; i < 320; i++) {
    let x = rand() * W,
      y = rand() * 604,
      r = rand() ** 3 * 1.82 + 0.4;
    ball(x, y, r, '#c8edffb9');
    if (i % 25 === 1) {
      const u = 2 + r;
      c.save();
      c.translate(x, y);
      path(
        `M0 ${-u * 3}Q.4 -.8 ${u * 1.9} 0Q.4 .8 0 ${u * 3}Q-.4 .8 ${-u * 1.9} 0Q-.4 -.8 0 ${-u * 3}`,
        '#e1fcff'
      );
      c.restore();
    }
  }
  glow(mx, my, R * 1.7, '#c5fdffae');
  ball(mx, my, R + 5, '#c9ffff45');
  ball(mx, my, R, grad(my - R, my + R, ['#fffde5', '#bdfcff', '#5fd3ec']));
  for (let i = 0; i < 25; i++) {
    let a = rand() * 6.28,
      r = (0.62 + 0.23 * rand()) * R;
    ball(mx + Math.cos(a) * r, my + Math.sin(a) * r, 5 + rand() * 19, '#56abc71c', 0.85);
  }
  // Uneven torn-edged layers of moonlit clouds.
  for (let i = 0; i < 16; i++) {
    const y = rand() * 290 + 186,
      x = rand() * W,
      w = 140 + rand() * 370;
    c.save();
    c.translate(x, y);
    c.scale(w / 400, 0.54 + rand());
    path(
      'M-235 4Q-202 -2 -172 0Q-160 -13 -108 -10Q-49 -26 11 -16Q64 -13 73 -6Q106 -11 136 -3L240 3L80 6L23 10Z',
      i % 2 ? '#91edff35' : '#beeaff39'
    );
    c.restore();
  }
  for (let j = 0; j < 2; j++)
    for (let x = -40; x < W; ) {
      const w = rand() * 76 + 28,
        y = 440 + j * 104 + rand() * 148;
      const col = j ? '#164568' : '#27678a';
      rect(x, y, w, 870 - y, col);
      if (rand() > 0.44) {
        rect(x + w * 0.32, y - 17, w * 0.4, 18, col);
        rect(x + w * 0.53, y - rand() * 64, 2, 70, col);
      }
      for (let px = 6; px < w - 6; px += 10)
        for (let k = 9; k < 214; k += 15)
          if (rand() > 0.68) rect(x + px, y + k, 4, 7, rand() > 0.51 ? '#8fdefd91' : '#ffe6a796');
      x += w + 2;
    }
  const ray = (x, y, b, d) => {
    c.save();
    c.translate(x, y);
    c.rotate(b);
    path(`M-5 0L-100 -${d}L100 -${d}L5 0Z`, grad(-d, 0, ['#f5fff800', '#fffeda57']));
    ball(0, 0, 8, '#fff8c4');
    glow(0, 0, 42, '#e2ffff');
    c.restore();
  };
  ray(mx + 315, 591, -0.62, 762);
  ray(mx - 303, 611, 0.52, 700);
  function stack(x, y, r) {
    const g = c.createLinearGradient(x - r, y, x + r, y);
    g.addColorStop(0, '#397198');
    g.addColorStop(0.38, '#1c4968');
    g.addColorStop(1, '#0a1c36');
    path(`M${x - r} ${y}h${2 * r}l8 381h${-2 * r - 16}Z`, g);
    for (let i = 0; i < 3; i++) {
      rect(x - r - 1, y + 12 + i * 48, r * 2 + 2, 20, '#b557556f');
      rect(x - r - 1, y + 15 + i * 48, 6, 16, '#ffb36b69');
    }
    for (let k = 0; k < 6; k++) {
      rect(x - r - 4, y + k * 49, r * 2 + 8, 7, '#10233a');
      rect(x - r - 4, y + k * 49, r * 2 + 8, 2, '#759abb');
    }
    rect(x - 3, y - 14, 6, 14, '#09162d');
    glow(x, y - 14, 28, '#ff4949db');
    ball(x, y - 14, 4, '#ffb285');
    for (let i = 0; i < 11; i++) {
      const s = i * 6;
      ball(x + s * 1.45, y - 34 - s * 1.43, 14 + s * 0.48, '#74adc72e', 0.77);
    }
  }
  stack(mx - 356, 394, 26);
  stack(mx - 430, 330, 32);
  stack(W - 46, 408, 26);
  function building(x, y, w) {
    rect(x, y, w, 960 - y, '#0e293f');
    for (let i = 0; i < 3; i++) {
      const a = x + (w / 3) * i;
      path(`M${a} ${y + 2}v-55l${w / 3} 55Z`, '#102a40');
      path(`M${a} ${y + 1}v-57l${w / 3} 55`, '#54869e', 4);
    }
    for (let i = 0; i < 3; i++) {
      let l = y + 21 + i * 70;
      rect(x - 9, l - 10, w + 18, 7, '#091e36');
      rect(x - 9, l - 10, w + 18, 2, '#356689');
      for (let u = x + 9; u < x + w - 22; u += 24) {
        rect(u, l, 19, 39, rand() > 0.7 ? '#214664' : grad(l, l + 39, ['#f7a353', '#ffe291']));
        rect(u, l + 12, 20, 3, '#102538');
      }
    }
  }
  building(mx - 703, 590, 569);
  building(W - 349, 625, 390);
  // Elevated riveted tank with an illuminated milk-bottle emblem.
  const bx = W - 104,
    by = narrow ? 540 : 479;
  c.save();
  c.translate(bx, by);
  for (let i of [-1, 1]) {
    path(`M${i * 57} 57L${i * 86} 318M${i * 59} 102L${-i * 76} 212`, '#0a2036', 12);
  }
  const body = c.createLinearGradient(-84, 0, 84, 0);
  ['#3582a2', '#245475', '#1c455d', '#122944'].forEach((v, i) => body.addColorStop(i / 3, v));
  rect(-80, -75, 160, 161, body);
  ball(0, 85, 80, '#12253a', 0.19);
  path('M-95 -70L-7 -130L9 -130L94 -70Z', '#0a2035');
  path('M-98 -70L-6 -133L12 -133L95 -70', '#4e8497', 5);
  for (let i of [-70, -55, 64, 80]) {
    rect(-85, i, 170, 7, '#0a213c');
    rect(-85, i, 169, 2, '#7aa7b0');
  }
  glow(-13, 6, 84, '#69ccef78');
  path(
    'M-30 -30H4V-21H-30ZM-26 -21V-9L-38 7V39Q-38 44 -33 44H7Q12 44 12 39V7L0 -9V-21M-38 15H12',
    '#91e7ff',
    5
  );
  c.restore();
  // Rooftop rail and conduits.
  for (let i = 0; i < 2; i++) {
    let y = 703 + i * 54;
    rect(0, y, W, 11, '#081c32');
    rect(0, y, W, 2, '#3b627c');
  }
  for (let x = 0; x <= W; x += 116) rect(x, 697, 10, 170, '#0a1b32');
  rect(0, 800, W, 200, grad(800, 1000, ['#132b44', '#060e21']));
  if (!narrow)
    for (let k = 0; k < 3; k++)
      path(`M${W + 10} ${211 + k * 27}Q${W - 75} ${330 + k * 12} ${W - 104} 349`, '#0c213a', 5 - k);
  const shade = c.createLinearGradient(0, 0, W, 0);
  shade.addColorStop(0, '#061124ee');
  shade.addColorStop(0.31, '#07152bce');
  shade.addColorStop(0.57, '#07162e00');
  shade.addColorStop(1, '#07133112');
  rect(0, 0, W, 1000, shade);
  rect(0, 640, W, 360, grad(640, 1000, ['#05102000', '#0814298a', '#060e22']));
  for (let i = 0; i < W * 0.47; i += 8)
    for (let j = 0; j < 1000; j += 8) {
      const r = Math.max(0, 2.18 - ((i * 2) / W + 0.27 * Math.sin(j / 91)) * 1.93);
      if (r > 0) ball(i, j + (i % 16 ? 4 : 0), r, '#7edaff20');
    }
}
