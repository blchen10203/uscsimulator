// Keyboard → intent. `toggleRide` stays true until the player consumes it.
export function createKeyboardControls(target = window) {
  const intent = { moveX: 0, moveZ: 0, run: false, toggleRide: false };
  const down = new Set();
  const update = () => {
    intent.moveX = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
    intent.moveZ = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0);
    intent.run = down.has('ShiftLeft') || down.has('ShiftRight');
  };
  const onDown = (e) => {
    if (e.target?.closest?.('input, textarea, select')) return;
    if (e.code === 'KeyE' && !e.repeat) intent.toggleRide = true;
    down.add(e.code);
    update();
  };
  const onUp = (e) => { down.delete(e.code); update(); };
  const onBlur = () => { down.clear(); update(); };
  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  window.addEventListener('blur', onBlur);
  return {
    intent,
    dispose() {
      target.removeEventListener('keydown', onDown);
      target.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
