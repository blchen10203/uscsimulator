// The network seam. v1 ships this offline version; a WebSocket version with the same
// four methods (e.g. a Cloudflare Durable Object room) can replace it later.
export function createOfflineNet() {
  return {
    async connect() {},
    sendState() {},
    onPlayers() {},
    close() {},
  };
}

// Stable random id per browser, used once multiplayer is switched on.
export function playerId(storage = globalThis.localStorage) {
  const KEY = 'usc-sim.id.v1';
  try {
    let id = storage.getItem(KEY);
    if (!id) { id = crypto.randomUUID(); storage.setItem(KEY, id); }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
