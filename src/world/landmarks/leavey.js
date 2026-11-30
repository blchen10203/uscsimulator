import { Parts, box, windowRow } from './kit.js';

// Leavey Library: long, low modern brick block with a glass entry band.
export default {
  id: 'leavey',
  match: /^Leavey Library$/i,
  at: null,
  face: [203, -31], // towards McCarthy Quad
  build({ size: [L, W], height }) {
    const p = new Parts();
    const H = Math.min(height, 13);
    p.add(box(L, H, W), 'brick');
    p.add(box(L + 0.6, 1.2, W + 0.6, 0, H), 'stone');
    p.add(box(L * 0.45, 5.5, 1.2, 0, 0, W / 2 + 0.4), 'glass');
    p.add(box(L * 0.45 + 2, 0.8, 4, 0, 5.5, W / 2 + 1.5), 'stone');
    for (let i = 0; i < 6; i++) p.add(box(0.6, 5.5, 0.6, -L * 0.2 + (i * L * 0.4) / 5, 0, W / 2 + 3.2), 'stone');
    windowRow(p, L - 6, H - 5, W / 2 + 0.05, { every: 3, w: 2, h: 2.8, color: 'glass' });
    windowRow(p, L - 6, H - 5, -W / 2 - 0.05, { every: 3, w: 2, h: 2.8, color: 'glass' });
    return p.group();
  },
};
