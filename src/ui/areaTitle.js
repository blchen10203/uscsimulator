import { pointInRing } from '../shared/geometry.js';

export function areaAt(p, areas) {
  const a = areas.find((x) => pointInRing(p, x.ring));
  return a ? { name: a.name, sub: a.sub } : null;
}

// Big centred title that fades in for 2.5 s whenever the player enters a new area.
export function createAreaTitle(root) {
  const el = document.createElement('div');
  el.className = 'area-title';
  el.innerHTML = '<div class="area-name"></div><div class="area-sub"></div>';
  root.append(el);
  let current = null, timer;
  return {
    update(area) {
      const name = area?.name ?? null;
      if (name === current) return;
      current = name;
      if (!area) return;
      el.children[0].textContent = area.name;
      el.children[1].textContent = area.sub;
      el.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('show'), 2500);
    },
  };
}
