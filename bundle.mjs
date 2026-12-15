import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const read = (path) => readFile(path, 'utf8');
const out = await build({
  entryPoints: ['main.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  minify: true,
  write: false,
  legalComments: 'inline',
});
const film = await readFile('studio-intro.mp4');
let html = (await read('index.html')).replace('data-film="./studio-intro.mp4"',
  `data-film="data:video/mp4;base64,${film.toString('base64')}"`);
const css = (await read('styles.css')) + '\n' + (await read('hud.css'));
html = html.replace('<link rel="stylesheet" href="./hud.css">', '');
const licenses = (
  await Promise.all(
    [
      'three',
      'peerjs',
      'peerjs-js-binarypack',
      '@msgpack/msgpack',
      'eventemitter3',
      'webrtc-adapter',
      'sdp',
    ].map(
      async (x) => x + '\n' + (await read(`node_modules/${x}/LICENSE${x === 'webrtc-adapter' ? '.md' : ''}`))
    )
  )
).join('\n');
html = html
  .replace(/<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace('<link rel="stylesheet" href="./styles.css">', () => `<style>${css}</style>`)
  .replace(
    /<script type="module" id="source-boot">[\s\S]*?<\/script>/,
    () =>
      `<!-- ${licenses} -->\n<script>window.gwgReady.then(() => {\n${out.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script')}\n});</script>`
  );
await mkdir('dist', { recursive: true });
html = html.replace(/[ \t]+(?=\r?\n)/g, '');
await writeFile('dist/Cream Spies.html', html);
console.log('Standalone HTML bytes:', Buffer.byteLength(html));
