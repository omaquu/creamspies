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
  const metal = paint(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 0);
    for (const [x, v] of [
      [0, '#677f95'],
      [0.11, '#93b7c9'],
      [0.16, '#c7e4f0'],
      [0.2, '#90adbb'],
      [0.43, '#577782'],
      [0.54, '#859fad'],
      [0.57, '#b9d1db'],
      [0.65, '#78929c'],
      [0.81, '#486479'],
      [1, '#677f95'],
    ])
      g.addColorStop(x, v);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8000; i++) {
      c.fillStyle = `rgba(236,251,255,${rand() * 0.13})`;
      c.fillRect(rand() * 512, rand() * 512, rand() * 104, rand());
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
  const wood = paint(512, 512, (c) => {
    c.fillStyle = '#bd7440';
    c.fillRect(0, 0, 512, 512);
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
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#673e2f';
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
  return { floor: tile(), depth: tile(true), normal, metal, wood, tabby, halo };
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
