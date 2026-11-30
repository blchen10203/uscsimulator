import { test, expect } from 'vitest';
import * as THREE from 'three';
import { createFacadeMaterial } from '../../src/world/facade.js';

const compile = (m) => {
  const shader = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} };
  m.onBeforeCompile(shader);
  return shader;
};

test('patches the Lambert shaders with the facade attributes and a night uniform', () => {
  const s = compile(createFacadeMaterial());
  for (const a of ['facade', 'win', 'winKind']) expect(s.vertexShader).toContain(`attribute vec4 ${a}`);
  for (const a of ['glass', 'frame']) expect(s.vertexShader).toContain(`attribute vec3 ${a}`);
  expect(s.vertexShader).toContain('vFacade = facade');
  expect(s.fragmentShader).toContain('varying vec4 vFacade');
  expect(s.fragmentShader).toContain('uniform float uNight');
  expect(s.uniforms.uNight.value).toBe(0);
});

test('every #include it hooks exists in three.js Lambert (so the patch is not silently skipped)', () => {
  const m = createFacadeMaterial();
  const s = compile(m);
  expect(s.fragmentShader).not.toBe(THREE.ShaderLib.lambert.fragmentShader);
  expect(s.fragmentShader).toContain('facadeShade(');
  expect(s.fragmentShader).toContain('totalEmissiveRadiance += ');
});

test('setNight flips the uniform, before and after compile', () => {
  const m = createFacadeMaterial();
  m.userData.setNight(true);
  expect(compile(m).uniforms.uNight.value).toBe(1);
  m.userData.setNight(false);
  expect(m.userData.uniforms.uNight.value).toBe(0);
  expect(m.vertexColors).toBe(true);
});
