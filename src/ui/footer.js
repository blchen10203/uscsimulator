export const DISCLAIMER = 'Fan project. Not affiliated with or endorsed by the University of Southern California.';

export function createFooter(root) {
  const el = document.createElement('div');
  el.className = 'footer';
  el.innerHTML = `<span>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · Building data: USGS LiDAR, LA County</span><span>${DISCLAIMER}</span>`;
  root.append(el);
  return el;
}
