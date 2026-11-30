export function joystickVector(start, current, radiusPx = 60) {
  let x = (current[0] - start[0]) / radiusPx, y = (current[1] - start[1]) / radiusPx;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x: x || 0, y: y || 0, run: len > 0.9 };
}

// Left half of the screen: floating joystick. Right half: drag to look. Plus a ride button.
export function createTouchControls(dom, intent, followCamera) {
  const root = dom.parentElement || document.body;
  const stick = document.createElement('div');
  stick.className = 'joystick';
  stick.innerHTML = '<div class="joystick-knob"></div>';
  stick.hidden = true;
  const knob = stick.firstChild;
  const ride = document.createElement('button');
  ride.className = 'ride-btn';
  ride.type = 'button';
  ride.textContent = 'RIDE';
  ride.setAttribute('aria-label', 'Toggle bike');
  root.append(stick, ride);

  let move = null; // { id, start }
  let look = null; // { id, last }

  const reset = () => {
    move = null;
    intent.moveX = 0; intent.moveZ = 0; intent.run = false;
    stick.hidden = true;
  };

  const onDown = (e) => {
    if (e.pointerType === 'mouse') return;
    dom.setPointerCapture?.(e.pointerId);
    const left = e.clientX < (window.innerWidth || 1024) / 2;
    if (left && !move) {
      move = { id: e.pointerId, start: [e.clientX, e.clientY] };
      stick.hidden = false;
      stick.style.left = `${e.clientX}px`;
      stick.style.top = `${e.clientY}px`;
      knob.style.transform = 'translate(-50%, -50%)';
    } else if (!left && !look) {
      look = { id: e.pointerId, last: [e.clientX, e.clientY] };
    }
  };
  const onMove = (e) => {
    if (move && e.pointerId === move.id) {
      const v = joystickVector(move.start, [e.clientX, e.clientY]);
      intent.moveX = v.x; intent.moveZ = v.y; intent.run = v.run;
      knob.style.transform = `translate(calc(-50% + ${v.x * 40}px), calc(-50% + ${v.y * 40}px))`;
    } else if (look && e.pointerId === look.id) {
      followCamera.rotate(e.clientX - look.last[0], e.clientY - look.last[1]);
      look.last = [e.clientX, e.clientY];
    }
  };
  const onEnd = (e) => {
    if (move && e.pointerId === move.id) reset();
    if (look && e.pointerId === look.id) look = null;
  };
  const onRide = (e) => { e.preventDefault(); e.stopPropagation(); intent.toggleRide = true; };

  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) dom.addEventListener(t, onEnd);
  ride.addEventListener('pointerdown', onRide);
  window.addEventListener('blur', reset);

  return {
    dispose() {
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) dom.removeEventListener(t, onEnd);
      window.removeEventListener('blur', reset);
      stick.remove(); ride.remove();
    },
  };
}
