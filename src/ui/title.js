export function createTitle(root, { onPlay, onCustomise }) {
  const el = document.createElement('div');
  el.className = 'title-screen';
  el.innerHTML = `<h1>USC <span>SIMULATOR</span></h1>
    <div class="rule"></div>
    <button type="button" class="btn primary play">Play</button>
    <button type="button" class="btn customise-btn">Customise character</button>
    <p class="hint">WASD / arrows to walk · Shift to run · drag to look · E to ride</p>`;
  root.append(el);
  el.querySelector('.play').addEventListener('click', onPlay);
  el.querySelector('.customise-btn').addEventListener('click', onCustomise);
  return { show() { el.hidden = false; }, hide() { el.hidden = true; } };
}
