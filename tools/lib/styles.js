// Resolves each building to a style from tools/styles.src.json.
// Order: name match → zone style (generic kinds only) → kind style → default.

const nameMatches = (match, name) => {
  if (!name) return false;
  const re = /^\/(.*)\/([a-z]*)$/.exec(match);
  return re ? new RegExp(re[1], re[2]).test(name) : match === name;
};

const entryFor = (b, src) => src.buildings.find((e) => nameMatches(e.match, b.name));

export function resolveStyle(b, src) {
  const e = entryFor(b, src);
  if (e) return e.overrides ? b.id : e.archetype;
  if (b.zone && src.generic.includes(b.kind) && src.zones[b.zone]) return src.zones[b.zone];
  return src.kinds[b.kind] || src.default;
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) {
  if (!isObj(a) || !isObj(b)) return b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = merge(a[k], v);
  return out;
}

// { styles: {key: Style} (only the ones used), keys: [key per building] }
export function buildStyles(buildings, src) {
  const styles = {};
  const keys = buildings.map((b) => {
    const key = resolveStyle(b, src);
    if (!styles[key]) {
      const e = key === b.id ? entryFor(b, src) : null;
      styles[key] = e ? merge(src.archetypes[e.archetype], e.overrides) : src.archetypes[key];
    }
    return key;
  });
  return { styles, keys };
}
