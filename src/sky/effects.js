import * as THREE from 'three';

// How much each condition darkens the scene (fed to lighting.state.dim) and how far you can see.
export const DIM = { clear: 0, cloudy: 0.4, fog: 0.45, rain: 0.6 };
const FOG_FAR = { clear: 1100, cloudy: 800, fog: 140, rain: 380 };

// Rain streaks live in a box that follows the camera.
export function createWeatherEffects(scene, camera, { drops = 3000 } = {}) {
  scene.fog = new THREE.Fog('#9cc3e0', 60, FOG_FAR.clear);
  const BOX = 40, H = 30;
  const pos = new Float32Array(drops * 6);
  const offs = new Float32Array(drops * 3);
  for (let i = 0; i < drops; i++) {
    offs[i * 3] = (Math.random() - 0.5) * BOX;
    offs[i * 3 + 1] = Math.random() * H;
    offs[i * 3 + 2] = (Math.random() - 0.5) * BOX;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ color: '#c9d6e6', transparent: true, opacity: 0.45 }));
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);

  let condition = 'clear';
  let fogFar = FOG_FAR.clear;
  let first = true;
  let active = drops;

  return {
    get condition() { return condition; },
    // Quality setting: draw only the first n drops.
    setDrops(n) { active = Math.min(n, drops); geom.setDrawRange(0, active * 2); },
    // The first call applies instantly; later changes fade in.
    set(c) {
      condition = c in DIM ? c : 'clear';
      rain.visible = condition === 'rain';
      if (first) { fogFar = FOG_FAR[condition]; first = false; }
    },
    update(dt) {
      fogFar += (FOG_FAR[condition] - fogFar) * Math.min(1, dt * 0.8);
      scene.fog.far = fogFar;
      scene.fog.near = Math.min(60, fogFar * 0.3);
      if (!rain.visible) return;
      const { x, y, z } = camera.position;
      for (let i = 0; i < active; i++) {
        let fy = offs[i * 3 + 1] - dt * 18;
        if (fy < 0) fy += H;
        offs[i * 3 + 1] = fy;
        const px = x + offs[i * 3], py = y - H / 2 + fy, pz = z + offs[i * 3 + 2];
        pos.set([px, py, pz, px + 0.05, py - 0.7, pz], i * 6);
      }
      geom.attributes.position.needsUpdate = true;
    },
  };
}
