import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { addRim, effects } from './shaders.js';

function ramp(values) {
  const map = new T.DataTexture(new Uint8Array(values), values.length, 1, T.RedFormat);
  map.minFilter = map.magFilter = T.NearestFilter;
  map.needsUpdate = true;
  return map;
}
export function makeKit(textures) {
  const ramps = { 3: ramp([12, 110, 255]), 4: ramp([8, 47, 146, 255]) },
    cache = new Map(),
    edges = new Map(),
    depths = new Map();
  const fx = effects(),
    enabled = { value: 1 };
  let depthOn = true;
  function toon(color, { bands = 4, rim = false, ...options } = {}) {
    const key = JSON.stringify([color, bands, rim, options], (k, v) => (v?.isTexture ? v.uuid : v));
    if (!cache.has(key)) {
      const mat = new T.MeshToonMaterial({ color, gradientMap: ramps[bands], ...options });
      if (rim) addRim(mat, enabled);
      cache.set(key, mat);
    }
    return cache.get(key);
  }
  function ink(mesh, width = 0.012) {
    if (!edges.has(width))
      edges.set(
        width,
        new T.ShaderMaterial({
          side: T.BackSide,
          uniforms: { width: { value: width } },
          vertexShader: `uniform float width;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xyz+=normalize(normalMatrix*normal)*width;p.z-=.003;gl_Position=projectionMatrix*p;}`,
          fragmentShader: `void main(){gl_FragColor=vec4(.004,.006,.014,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   }`,
        })
      );
    const hull = new T.Mesh(mesh.geometry, edges.get(width));
    hull.name = 'ink';
    hull.raycast = () => {};
    mesh.add(hull);
    return mesh;
  }
  function depth(mat, maps) {
    depths.set(mat, maps);
    for (const [k, v] of Object.entries(maps)) mat[k] = depthOn ? v : null;
    mat.needsUpdate = true;
    return mat;
  }
  return {
    toon,
    ink,
    depth,
    fx,
    textures,
    tabby: textures.tabby,
    enabled,
    setDepth(on) {
      depthOn = on;
      depths.forEach((v, m) => depth(m, v));
    },
  };
}
export function createPipeline(canvas, scene, camera, kit) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 2 });
  const composer = new EffectComposer(renderer, target),
    bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.31, 0.45, 0.95);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return {
    renderer,
    composer,
    bloom,
    resize() {
      const w = innerWidth,
        h = innerHeight,
        r = Math.min(devicePixelRatio, 1.5, 1920 / Math.max(w, h));
      renderer.setPixelRatio(r);
      renderer.setSize(w, h, false);
      composer.setSize(Math.round(w * r), Math.round(h * r));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    render(t, shiny, titleScene, titleCamera) {
      kit.enabled.value = +shiny;
      kit.fx.update(t, shiny);
      bloom.enabled = shiny;
      if (titleScene) renderer.render(titleScene, titleCamera);
      else if (shiny) composer.render();
      else renderer.render(scene, camera);
    },
  };
}
