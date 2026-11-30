import * as THREE from 'three';

// Lambert material that draws windows on walls in the fragment shader, so facades cost no extra geometry.
// Per-vertex attributes (all walls of one building edge share them):
//   facade  [u along the wall (m, 0 = first window cell), y above ground (m), window count n (0 = none), seed 0..1]
//   win     [window width, window height, spacing, sill]            (m)
//   winKind [type 0 none 1 punched 2 arched 3 grid 4 band, ground mode + 4 × ground-floor height in dm,
//            upper floor height, top of windows]   (ground mode: 0 same 1 shop 2 arcade)
//   glass, frame  rgb
const VERT_HEAD = `
attribute vec4 facade; attribute vec4 win; attribute vec4 winKind; attribute vec3 glass; attribute vec3 frame;
varying vec4 vFacade; varying vec4 vWin; varying vec4 vWinKind; varying vec3 vGlass; varying vec3 vFrame;
`;

const FRAG_HEAD = `
uniform float uNight;
varying vec4 vFacade; varying vec4 vWin; varying vec4 vWinKind; varying vec3 vGlass; varying vec3 vFrame;
float fHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sdBox(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
// x: glass mask, y: frame mask, z: 1 if this window is lit at night.
vec3 facadeShade() {
  int type = int(vWinKind.x + 0.5), ground = int(mod(vWinKind.y + 0.5, 4.0));
  float n = vFacade.z, u = vFacade.x, y = vFacade.y, sp = vWin.z, floorH = vWinKind.z;
  if (n < 0.5 || type == 0 || u < 0.0 || u > n * sp) return vec3(0.0);
  float g0 = floor((vWinKind.y + 0.5) / 4.0) * 0.1;
  float cell = floor(u / sp), fl = y < g0 ? 0.0 : 1.0 + floor((y - g0) / floorH);
  float floorY = fl < 0.5 ? 0.0 : g0 + (fl - 1.0) * floorH;
  vec2 p = vec2(u - (cell + 0.5) * sp, y - floorY);
  float w = vWin.x, h = vWin.y, sill = vWin.w, d, top;
  if (fl < 0.5 && ground == 2) return vec3(0.0);
  if (fl < 0.5 && ground == 1) {
    top = g0 - 0.5;
    d = sdBox(p - vec2(0.0, (0.15 + top) * 0.5), vec2(sp * 0.5 - 0.35, (top - 0.15) * 0.5));
  } else if (type == 4) {
    top = sill + h;
    d = sdBox(p - vec2(0.0, sill + h * 0.5), vec2(sp * 0.5 - 0.08, h * 0.5));
  } else {
    float hw = w * 0.5;
    top = sill + h;
    if (type == 2) {
      float spring = sill + h - hw;
      d = min(sdBox(p - vec2(0.0, (sill + spring) * 0.5), vec2(hw, (spring - sill) * 0.5)), length(p - vec2(0.0, spring)) - hw);
    } else {
      d = sdBox(p - vec2(0.0, sill + h * 0.5), vec2(hw, h * 0.5));
      if (type == 3) d = max(d, 0.04 - abs(p.y - sill - h * 0.62)); // grid: a transom bar
    }
  }
  if (floorY + top > vWinKind.w) return vec3(0.0); // no windows cut by the cornice
  float aa = max(fwidth(d), 1e-3);
  float g = 1.0 - smoothstep(-aa, aa, d);
  float f = (1.0 - smoothstep(0.12 - aa, 0.12 + aa, d)) - g;
  return vec3(g, f, step(fHash(vec3(cell, fl, vFacade.w * 97.0)), 0.45));
}
`;

export function createFacadeMaterial() {
  const uniforms = { uNight: { value: 0 } };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uniforms.uNight;
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vFacade = facade; vWin = win; vWinKind = winKind; vGlass = glass; vFrame = frame;');
    shader.fragmentShader = FRAG_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 fs = facadeShade();
  float glassVar = 0.8 + 0.35 * fHash(vec3(floor(vFacade.x / max(vWin.z, 0.1)), floor(vFacade.y / max(vWinKind.z, 0.1)), vFacade.w * 31.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vGlass * glassVar, fs.x);
  diffuseColor.rgb = mix(diffuseColor.rgb, vFrame, fs.y);
  float facadeLit = fs.x * fs.z;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += uNight * facadeLit * vec3(1.0, 0.72, 0.38) * 0.95;`);
  };
  m.customProgramCacheKey = () => 'facade';
  m.userData.uniforms = uniforms;
  m.userData.setNight = (on) => { uniforms.uNight.value = on ? 1 : 0; };
  return m;
}
