// @vitest-environment jsdom
import { test, expect } from 'vitest';
import { joystickVector, createTouchControls } from '../../src/player/touch.js';

test('centre is zero', () => expect(joystickVector([100, 100], [100, 100])).toEqual({ x: 0, y: 0, run: false }));

test('clamped to unit and run at full tilt', () => {
  const v = joystickVector([0, 0], [300, 0]);
  expect(v.x).toBeCloseTo(1);
  expect(v.y).toBeCloseTo(0);
  expect(v.run).toBe(true);
});

test('half tilt walks', () => {
  const v = joystickVector([0, 0], [0, 30]);
  expect(v.y).toBeCloseTo(0.5);
  expect(v.run).toBe(false);
});

function setup() {
  document.body.innerHTML = '<div><canvas></canvas></div>';
  const dom = document.querySelector('canvas');
  const intent = { moveX: 0, moveZ: 0, run: false, toggleRide: false };
  const looks = [];
  const cam = { rotate: (dx, dy) => looks.push([dx, dy]) };
  const ctl = createTouchControls(dom, intent, cam);
  const fire = (type, x, y, id = 1) =>
    dom.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, bubbles: true }));
  return { dom, intent, looks, ctl, fire };
}

test('left-half drag moves the player', () => {
  const { intent, fire } = setup();
  fire('pointerdown', 50, 300);
  fire('pointermove', 50, 240);
  expect(intent.moveZ).toBeCloseTo(-1);
});

test('pointercancel resets intent', () => {
  const { intent, fire } = setup();
  fire('pointerdown', 50, 300);
  fire('pointermove', 110, 300);
  expect(intent.moveX).toBeGreaterThan(0.5);
  fire('pointercancel', 110, 300);
  expect(intent.moveX).toBe(0);
  expect(intent.moveZ).toBe(0);
});

test('right-half drag looks around, and does not move', () => {
  const { intent, looks, fire } = setup();
  fire('pointerdown', 900, 300, 2);
  fire('pointermove', 920, 290, 2);
  expect(looks).toEqual([[20, -10]]);
  expect(intent.moveX).toBe(0);
});

test('ride button sets toggleRide', () => {
  const { intent } = setup();
  document.querySelector('.ride-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  expect(intent.toggleRide).toBe(true);
});
