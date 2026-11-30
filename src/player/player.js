export const SPEED = { walk: 1.6, run: 4.0, ride: 7.0 };
export const RADIUS = 0.35;
export const RIDE_RADIUS = 0.6;
const MAX_DT = 0.1;
const SUBSTEP = 0.25; // metres; keeps fast movement from skipping through thin walls

export function createPlayer({ colliders = [], character = null, spawn = [0, 0] }) {
  const p = {
    pos: [...spawn],
    heading: Math.PI, // facing north
    anim: 'idle',
    riding: false,
    t: 0,
    step(dt, intent, cameraYaw) {
      dt = Math.min(dt, MAX_DT);
      p.t += dt;
      if (intent.toggleRide) { p.riding = !p.riding; intent.toggleRide = false; }
      let mx = intent.moveX, mz = intent.moveZ;
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }
      const moving = len > 0.05;
      p.anim = p.riding ? 'ride' : moving ? (intent.run ? 'run' : 'walk') : 'idle';
      const radius = p.riding ? RIDE_RADIUS : RADIUS;
      if (moving) {
        const speed = p.riding ? SPEED.ride : intent.run ? SPEED.run : SPEED.walk;
        const s = Math.sin(cameraYaw), c = Math.cos(cameraYaw);
        // Camera-relative: forward is (−sin, −cos), right is (cos, −sin).
        const dx = (mx * c + mz * s) * speed * dt;
        const dz = (-mx * s + mz * c) * speed * dt;
        p.heading = Math.atan2(dx, dz);
        const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUBSTEP));
        for (let i = 0; i < n; i++) {
          let next = [p.pos[0] + dx / n, p.pos[1] + dz / n];
          for (const col of colliders) next = col.resolve(next, radius);
          p.pos = next;
        }
      }
      p.moving = moving;
      if (character) character.update(p, dt);
    },
  };
  return p;
}
