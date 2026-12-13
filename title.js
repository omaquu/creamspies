import { icon } from './icons.js';
import { rng } from './proceduralTextures.js';
// A two-ink theatre bill. Cut the second line against a streak of vermilion.
function logo() {
  return `<svg viewBox="0 0 540 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cream Spies: After Hours">
<g font-family="Consolas,monospace" font-size="14" fill="#ead1a0" letter-spacing="3"><path stroke="#bc9460" d="M52 15h64m308 0h64"/><text x="270" y="20" text-anchor="middle">LANTERN ROW • 02:17</text></g>
<g transform="translate(32 5) skewX(-8)" font-family="Impact,Arial Black,sans-serif" fill="#f5ebd2" stroke="#0e1218" stroke-width="3" paint-order="stroke">
<text x="42" y="153" font-size="151" textLength="445" lengthAdjust="spacingAndGlyphs">CREAM</text>
<path fill="#ad3528" stroke="none" d="M-10 257L537 158 518 199 5 280Z"/>
<text x="92" y="278" font-size="152" textLength="360" lengthAdjust="spacingAndGlyphs">SPIES</text></g>
<path stroke="#d5a555" d="M56 310h62m304 0h62"/><text font-family="Georgia,serif" font-weight="bold" font-size="21" x="274" y="318" text-anchor="middle" letter-spacing="8" fill="#dfb56b">NIGHT SHIFT</text></svg>`;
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
