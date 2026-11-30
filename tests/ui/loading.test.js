// @vitest-environment jsdom
import { test, expect } from 'vitest';
import { showLoadError } from '../../src/ui/loading.js';

test('replaces the loading text with the message and retries on tap', () => {
  document.body.innerHTML = '<div id="loading">LOADING CAMPUS…</div>';
  let retried = 0;
  showLoadError("Couldn't load the campus. Tap to retry.", () => retried++);
  const el = document.getElementById('loading');
  expect(el.textContent).toBe("Couldn't load the campus. Tap to retry.");
  el.click();
  expect(retried).toBe(1);
});

test('creates the overlay if it is already gone', () => {
  document.body.innerHTML = '<div id="ui"></div>';
  showLoadError('Oops', () => {});
  expect(document.getElementById('loading').textContent).toBe('Oops');
});
