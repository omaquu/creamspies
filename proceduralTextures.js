import * as T from 'three';
export function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function paint(w, h, draw, data = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  if (!data) t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function maps() {
  const rand = rng(529);
  const tile = (data = false) =>
    paint(
      512,
      512,
      (c) => {
        c.fillStyle = data ? '#272727' : '#192e42';
        c.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 16; i++) {
          let x = (i % 4) * 128,
            z = (i >> 2) * 128;
          c.fillStyle = data ? '#999' : '#b3c9ce';
          c.fillRect(x + 1, z + 1, 126, 126);
          const l = rand() * 6 + 48;
          c.fillStyle = data ? '#ccc' : `hsl(199 14% ${l}%)`;
          c.fillRect(x + 3, z + 3, 124, 124);
          c.fillStyle = 'rgba(12,21,30,.32)';
          c.fillRect(x + 4, z + 125, 123, 2);
          c.fillRect(x + 125, z + 5, 2, 122);
        }
        for (let i = 0; i < 16000; i++) {
          c.fillStyle = `rgba(12,23,45,${rand() * 0.1})`;
          c.fillRect(rand() * 512, rand() * 512, rand() * 4, rand() * 2);
        }
      },
      data
    );
  // Long cold window streaks, warm sconces and a dark reflected floor. The
  // reflections are painted in cylindrical UV space so they stay comic-crisp.
  const metal = paint(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    for (const [x, v] of [
      [0, '#63707b'],
      [0.043, '#424d5d'],
      [0.08, '#7f909d'],
      [0.115, '#b7c8ca'],
      [0.12, '#8e9ba8'],
      [0.16, '#566370'],
      [0.29, '#374751'],
      [0.36, '#748592'],
      [0.398, '#d0c3aa'],
      [0.404, '#a5a9a7'],
      [0.43, '#667179'],
      [0.51, '#84909b'],
      [0.56, '#424e5b'],
      [0.61, '#34414e'],
      [0.68, '#83939a'],
      [0.718, '#ced4cd'],
      [0.74, '#b9bdba'],
      [0.75, '#667882'],
      [0.827, '#445166'],
      [0.87, '#576672'],
      [0.93, '#a8a095'],
      [0.947, '#ab9e8d'],
      [1, '#63707b'],
    ])
      g.addColorStop(x, v);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const v = c.createLinearGradient(0, 0, 0, h);
    for (const [x, color] of [
      [0, '#08101d99'],
      [0.16, '#0c182933'],
      [0.23, '#fff5ce18'],
      [0.34, '#0d162500'],
      [0.68, '#f8f2d700'],
      [0.8, '#20243542'],
      [1, '#050813ac'],
    ])
      v.addColorStop(x, color);
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 7200; i++) {
      c.fillStyle = i % 2 ? '#e4f2ff19' : '#06152a17';
      c.fillRect(rand() * w, rand() * h, rand() * 95, rand() * 0.95);
    }
    for (let i = 0; i < 190; i++) {
      const x = rand() * w,
        y = rand() * h;
      c.fillStyle = '#fffbde44';
      c.fillRect(x, y, rand() * 5 + 0.8, 1.3);
      c.fillStyle = '#38272325';
      c.fillRect(x, y + 1.3, 1 + rand() * 2, rand() * 13);
    }
    for (let x = 0; x < w; x += 256) {
      c.fillStyle = '#13283861';
      c.fillRect(x, 88, 2, 338);
      c.fillStyle = '#f0f3db3a';
      c.fillRect(x + 2, 88, 2, 338);
      for (let y = 99; y <= 417; y += 35) {
        c.fillStyle = '#122031b5';
        c.beginPath();
        c.arc(x + 7, y, 2.4, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#d5e0dcac';
        c.fillRect(x + 6, y - 2, 2, 1.6);
      }
    }
  });
  const shutter = paint(1024, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    ['#141e2e', '#516275', '#365566', '#304c58', '#192e3c'].forEach((col, i) => g.addColorStop(i / 4, col));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 128) {
      c.fillStyle = '#030d2144';
      c.fillRect(x, 0, 5, h);
      c.fillStyle = '#bacfaa23';
      c.fillRect(x + 5, 0, 2, h);
    }
    for (let j = 0; j < 3100; j++) {
      const x = rand() * w,
        y = rand() * h;
      c.fillStyle = j % 3 ? '#0c142214' : '#dda16c20';
      c.fillRect(x, y, rand() * 3, rand() * 32);
    }
    for (let j = 0; j < 2; j++) {
      const x = j ? w - 70 : 20;
      c.fillStyle = '#192532';
      c.fillRect(x, 0, 50, h);
      for (let y = 0; y < h; y += 94) {
        c.fillStyle = '#ce8e44';
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 50, y - 35);
        c.lineTo(x + 50, y + 9);
        c.lineTo(x, y + 44);
        c.closePath();
        c.fill();
      }
    }
  });
  const normal = paint(
    256,
    256,
    (c) => {
      for (let i = 0; i < 256; i++) {
        c.fillStyle = `rgb(128,${120 + rand() * 16},255)`;
        c.fillRect(0, i, 256, 1);
      }
    },
    true
  );
  const wood = paint(1024, 1024, (c) => {
    c.scale(2, 2);
    c.fillStyle = '#a76437';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5; i++) {
      const y = i * 102,
        g = c.createLinearGradient(0, y, 0, y + 102);
      g.addColorStop(0, '#65412c');
      g.addColorStop(0.18, i % 2 ? '#a56235' : '#ba8144');
      g.addColorStop(0.78, i % 2 ? '#bb8254' : '#c28952');
      g.addColorStop(1, '#824529');
      c.fillStyle = g;
      c.fillRect(0, y, 512, 102);
    }
    for (let i = 0; i < 300; i++) {
      let y = rand() * 512;
      c.lineWidth = 0.2 + rand() * 2;
      c.strokeStyle = `rgba(61,23,5,${rand() * 0.32})`;
      c.beginPath();
      for (let x = 0; x <= 512; x += 4)
        c.lineTo(
          x,
          y + 3 * Math.sin(x * 0.024 + y / 72) + Math.sin(y) * 10 * Math.exp(-((x - 310) ** 2) / 350)
        );
      c.stroke();
    }
    for (const [x, y] of [
      [136, 278],
      [323, 48],
      [402, 446],
    ]) {
      for (let i = 1; i <= 5; i++) {
        c.beginPath();
        c.ellipse(x, y, i * 8, i * 2.7, 0.08, 0, Math.PI * 2);
        c.strokeStyle = '#5e2e1977';
        c.lineWidth = 0.85;
        c.stroke();
        if (i === 1) {
          c.fillStyle = '#4b2618';
          c.fill();
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#512e21';
      c.fillRect(0, i * 102, 512, 5);
      c.fillStyle = '#dfa566';
      c.fillRect(0, i * 102 + 5, 512, 3);
    }
  });
  const tabby = paint(256, 256, (c) => {
    c.fillStyle = '#ff9f3f';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#ac4f20';
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      let x = i * 32;
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + 7, 80, x + 6, 117 + 25 * Math.sin(i));
      c.quadraticCurveTo(x + 20, 61, x + 21, 0);
      c.fill();
    }
  });
  const halo = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'white');
    g.addColorStop(0.33, '#ffffff8a');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  return { floor: tile(), depth: tile(true), normal, metal, wood, shutter, tabby, halo };
}
// Drop optional AI PBR Creator outputs next to the game. A missing or malformed PNG never replaces the fallback.
export async function localPBR(apply) {
  if (!location.protocol.startsWith('http')) return;
  await Promise.all(
    ['floor_depth', 'metal_normal'].map(async (name) => {
      try {
        const res = await fetch('./assets/pbr/' + name + '.png');
        if (!res.ok) return;
        const blob = await res.blob();
        if (!blob.type.startsWith('image/')) return;
        const image = await createImageBitmap(blob, { imageOrientation: 'flipY' });
        const tex = new T.Texture(image);
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.needsUpdate = true;
        apply(name, tex);
      } catch {
        /* Offline or missing: retain generated canvas. */
      }
    })
  );
}
export function label(text, color = '#fff0bc', bg = '#16303e', w = 512, h = 120) {
  return paint(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.lineWidth = 5;
    c.strokeStyle = color;
    c.strokeRect(7, 7, w - 14, h - 14);
    c.font = `900 ${h * 0.69}px Impact,Arial Black,Arial`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(text, w / 2, h * 0.54, w * 0.9);
  });
}
