// Turns the full-screen loading overlay into an error message; tapping it retries.
export function showLoadError(message, retry = () => location.reload()) {
  let el = document.getElementById('loading');
  if (!el) {
    el = document.createElement('div');
    el.id = 'loading';
    el.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;color:#fff8ee;background:#1a0d0d;font:300 14px/1.4 system-ui,sans-serif;z-index:20';
    document.body.append(el);
  }
  el.textContent = message;
  el.style.cursor = 'pointer';
  el.setAttribute('role', 'button');
  el.onclick = retry;
}
