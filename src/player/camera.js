import * as THREE from 'three';

// Third-person orbit camera. yaw 0 = behind the player looking north (−z).
export function createFollowCamera(camera, dom) {
  const cam = {
    yaw: 0,
    pitch: 0.35,
    dist: 6,
    rotate(dxPx, dyPx) {
      cam.yaw -= dxPx * 0.005;
      cam.pitch = Math.min(1.2, Math.max(0.05, cam.pitch + dyPx * 0.004));
    },
    update(target, dt) {
      const goal = new THREE.Vector3(target[0], 1.5, target[1]);
      focus.lerp(goal, Math.min(1, dt * 10));
      const c = Math.cos(cam.pitch);
      camera.position.set(
        focus.x + Math.sin(cam.yaw) * c * cam.dist,
        Math.max(0.5, focus.y + Math.sin(cam.pitch) * cam.dist),
        focus.z + Math.cos(cam.yaw) * c * cam.dist,
      );
      camera.lookAt(focus);
    },
    snap(target) { focus.set(target[0], 1.5, target[1]); },
  };
  const focus = new THREE.Vector3();

  let dragging = null;
  dom.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { dragging = [e.clientX, e.clientY]; dom.setPointerCapture(e.pointerId); } });
  dom.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerType !== 'mouse') return;
    cam.rotate(e.clientX - dragging[0], e.clientY - dragging[1]);
    dragging = [e.clientX, e.clientY];
  });
  const stop = () => { dragging = null; };
  dom.addEventListener('pointerup', stop);
  dom.addEventListener('pointercancel', stop);
  dom.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.min(12, Math.max(2, cam.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });
  return cam;
}
