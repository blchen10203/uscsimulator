const DELAY = 100; // ms behind the newest sample, so there is usually a pair to interpolate between
const TIMEOUT = 5000; // ms of silence before a remote player is removed

// Draws other players from network states, smoothly interpolated. Times are in ms.
export function createRemotePlayers(scene, makeCharacter) {
  const remotes = new Map();

  return {
    apply(states, now) {
      for (const s of states) {
        let r = remotes.get(s.id);
        if (!r) {
          r = { char: makeCharacter(s.look), samples: [], lastSeen: now };
          scene.add(r.char.object3d);
          remotes.set(s.id, r);
        }
        r.samples.push({ t: now, x: s.x, z: s.z, heading: s.heading, anim: s.anim });
        if (r.samples.length > 20) r.samples.shift();
        r.lastSeen = now;
      }
    },
    update(now) {
      const at = now - DELAY;
      for (const [id, r] of remotes) {
        if (now - r.lastSeen > TIMEOUT) {
          scene.remove(r.char.object3d);
          remotes.delete(id);
          continue;
        }
        const s = r.samples;
        let a = s[s.length - 1], b = a, f = 0;
        for (let i = s.length - 1; i > 0; i--) {
          if (s[i - 1].t <= at && at <= s[i].t) {
            a = s[i - 1]; b = s[i];
            f = (at - a.t) / (b.t - a.t || 1);
            break;
          }
        }
        r.char.update({ pos: [a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f], heading: b.heading, anim: b.anim, t: now / 1000 }, 1);
      }
    },
    get count() { return remotes.size; },
  };
}
