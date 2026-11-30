import * as THREE from 'three';

export const OUTFITS = ['hoodie', 'tee', 'jacket', 'dress'];

const box = (w, h, d, y = -h / 2) => new THREE.BoxGeometry(w, h, d).translate(0, y, 0);
const mat = () => new THREE.MeshLambertMaterial();

// A ~1.75 m figure built from primitives. `look` = { skin, hair, top, bottom, outfit }.
export function createCharacter(look) {
  const m = { skin: mat(), hair: mat(), top: mat(), bottom: mat(), shoe: new THREE.MeshLambertMaterial({ color: '#2a2a2a' }) };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const limb = (geom, material, x, y) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(new THREE.Mesh(geom, material));
    body.add(pivot);
    return pivot;
  };
  const legL = limb(box(0.16, 0.82, 0.18), m.bottom, -0.1, 0.86);
  const legR = limb(box(0.16, 0.82, 0.18), m.bottom, 0.1, 0.86);
  for (const leg of [legL, legR]) {
    const shoe = new THREE.Mesh(box(0.17, 0.08, 0.28, -0.82), m.shoe);
    shoe.position.z = 0.05;
    leg.add(shoe);
  }
  const torso = new THREE.Mesh(box(0.44, 0.58, 0.24, 0.29), m.top);
  torso.position.y = 0.86;
  body.add(torso);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.45, 8).translate(0, -0.2, 0), m.top);
  skirt.position.y = 0.9;
  body.add(skirt);
  const hood = new THREE.Mesh(box(0.3, 0.12, 0.12, 0), m.top);
  hood.position.set(0, 1.42, -0.15);
  body.add(hood);
  const armL = limb(box(0.12, 0.6, 0.14), m.top, -0.29, 1.42);
  const armR = limb(box(0.12, 0.6, 0.14), m.top, 0.29, 1.42);
  for (const arm of [armL, armR]) arm.add(new THREE.Mesh(box(0.1, 0.12, 0.12, -0.64), m.skin));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), m.skin);
  head.position.y = 1.6;
  body.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.hair);
  hair.position.y = 1.62;
  hair.rotation.x = -0.25;
  body.add(hair);

  // Bike, shown only while riding. Wheels along the facing direction (+z).
  const bike = new THREE.Group();
  const frameMat = new THREE.MeshLambertMaterial({ color: '#990000' });
  const tyre = new THREE.MeshLambertMaterial({ color: '#1e1e1e' });
  for (const z of [-0.55, 0.55]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 6, 16), tyre);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.35, z);
    bike.add(wheel);
  }
  const bar = (len, x, y, z, rx) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 5), frameMat);
    m.position.set(x, y, z); m.rotation.x = rx;
    bike.add(m);
  };
  bar(1.0, 0, 0.62, 0, Math.PI / 2); // top tube
  bar(0.55, 0, 0.5, -0.2, 0.5); // seat tube
  bar(0.6, 0, 0.62, 0.5, -0.35); // fork
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5), frameMat);
  handle.rotation.z = Math.PI / 2; handle.position.set(0, 0.95, 0.55);
  bike.add(handle);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.26), tyre);
  seat.position.set(0, 0.8, -0.28);
  bike.add(seat);
  bike.visible = false;
  root.add(bike);

  let anim = 'idle', yaw = Math.PI;

  function setLook(l) {
    m.skin.color.set(l.skin); m.hair.color.set(l.hair); m.top.color.set(l.top); m.bottom.color.set(l.bottom);
    skirt.visible = l.outfit === 'dress';
    hood.visible = l.outfit === 'hoodie';
    torso.scale.y = l.outfit === 'jacket' ? 1.12 : 1;
    torso.position.y = l.outfit === 'jacket' ? 0.8 : 0.86;
    if (l.outfit === 'jacket') m.top.color.multiplyScalar(0.8);
  }

  function setAnim(a, t) {
    anim = a;
    bike.visible = a === 'ride';
    if (a === 'ride') {
      const s = Math.sin(t * 6) * 0.45;
      body.position.set(0, 0.12, -0.2);
      body.rotation.x = 0.25;
      legL.rotation.x = -1.0 + s; legR.rotation.x = -1.0 - s;
      armL.rotation.x = armR.rotation.x = -1.1;
      return;
    }
    body.position.z = 0;
    const amp = a === 'run' ? 0.9 : a === 'walk' ? 0.5 : 0;
    const f = a === 'run' ? 11 : 7;
    const s = Math.sin(t * f) * amp;
    legL.rotation.x = s; legR.rotation.x = -s;
    armL.rotation.x = -s * 0.8; armR.rotation.x = s * 0.8;
    body.position.y = amp ? Math.abs(Math.cos(t * f)) * 0.04 * amp : 0;
    body.rotation.x = a === 'run' ? 0.12 : 0;
  }

  // Called by the player every step.
  function update(player, dt) {
    root.position.set(player.pos[0], 0, player.pos[1]);
    if (player.anim !== 'idle') {
      let d = player.heading - yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * Math.min(1, dt * 12);
    }
    root.rotation.y = yaw;
    setAnim(player.anim, player.moving === false && player.anim === 'ride' ? 0 : player.t);
  }

  setLook(look);
  return { object3d: root, setLook, setAnim, update, get anim() { return anim; } };
}
