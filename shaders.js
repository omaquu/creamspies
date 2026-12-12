import * as T from 'three';

// Quantize only the lip of the rim: shaded sides keep their painted mid-tones.
export function addRim(mat, enabled) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFX = enabled;
    shader.fragmentShader =
      'uniform float uFX;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec3 n=normalize(normal),v=normalize(vViewPosition);
    float fres=1.0-clamp(dot(v,n),0.,1.);
    vec3 edge=mix(vec3(.18,.70,.97),vec3(1.,.72,.38),smoothstep(-.4,.4,-n.x));
    outgoingLight+=uFX*edge*(smoothstep(.59,.72,fres)*.42+pow(fres,4.)*.2)*(.62+.38*n.y);
    #include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'cat-rim-v2';
}
const vert = `varying vec3 vN,vV,vP; varying vec2 vUV;
void main(){vP=position;vUV=uv;vec4 p=modelViewMatrix*vec4(position,1.);vV=-p.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*p;}`;
function shader(uniforms, body, options = {}) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader: `
 uniform float t,on; varying vec3 vN,vV,vP;varying vec2 vUV;
 void main(){vec3 N=normalize(vN),V=normalize(vV);float f=1.-abs(dot(N,V));float a=t*on;
 ${body}
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    ...options,
  });
}
export function effects() {
  const u = { t: { value: 0 }, on: { value: 1 } };
  const add = { transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending };
  return {
    update(t, on) {
      u.t.value = t;
      u.on.value = +on;
    },
    holo: shader(
      u,
      `vec2 uv=vUV*vec2(8.,6.);vec2 d=abs(fract(uv-.5)-.5)/max(fwidth(uv),vec2(.0001));
   float grid=1.-min(min(d.x,d.y),1.);float scan=.5+.5*cos(vP.y*51.+a*5.);
   float band=pow(.5+.5*cos(vP.y*4.-a*3.),16.);
   gl_FragColor=vec4(vec3(.02,1.55,2.4)*(.46+f*f+band+grid*.22),.19+.45*f*f+.14*on*(grid+scan+band));`,
      add
    ),
    laser: shader(
      u,
      `float pulse=pow(.5+.5*sin(vUV.y*45.-a*13.+sin(vUV.y*17.+a)),7.);
   gl_FragColor=vec4(2.5+on*pulse*2.,.004+.08*pulse*on,.013+.08*pulse*on,1.);`
    ),
    gold: shader(
      u,
      `float light=dot(N,normalize(vec3(-.4,.8,.44)));
   float spark=pow(max(0.,dot(reflect(-V,N),normalize(vec3(sin(a),.6,cos(a))))),28.);
   float glint=pow(.5+.5*cos(vP.x*6.+vP.y*4.-a*2.7),19.);
   vec3 col=mix(vec3(.52,.105,.004),vec3(2.,.97,.055),smoothstep(-.21,.35,light));
   gl_FragColor=vec4(col+vec3(1.7,1.15,.42)*(on*(spark*3.+glint*.65)+pow(f,2.5)),1.);`
    ),
    cone: shader(
      u,
      `float fade=smoothstep(.0,.48,vUV.y)*(.24+.76*vUV.y)*smoothstep(.005,.36,1.-f);
   gl_FragColor=vec4(1.,.72,.25,.19*fade);`,
      { ...add, side: T.BackSide }
    ),
    glass: shader(
      u,
      `float stripe=smoothstep(.93,.99,cos((vUV.x-vUV.y*.3)*12.));
   gl_FragColor=vec4(.35,.91,1.,.038+pow(f,3.)*.52+.08*stripe);`,
      { transparent: true, depthWrite: false }
    ),
  };
}
