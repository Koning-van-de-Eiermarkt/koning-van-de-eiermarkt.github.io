import {THREE} from './common.js';
import {createWorld} from './world.js';
import {createDuel, KINDS} from './duels.js';

export {KINDS};

// Eén WebGL-renderer voor het plein en de duels.
export function init(canvas, B) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.setClearColor('#050f2e');
  let W = 1, H = 1, world = null, duel = null;
  const getWorld = () => {
    if (!world) { world = createWorld(B, renderer); world.resize(W, H); }
    return world;
  };
  return {
    KINDS,
    resize(w, h, dpr) {
      W = w; H = h;
      renderer.setPixelRatio(Math.min(dpr || 1, 1.75));
      renderer.setSize(w, h, false);
      if (world) world.resize(w, h);
      if (duel) duel.resize(w, h);
    },
    prepare() { getWorld(); },
    renderWorld(dt) { getWorld().frame(dt); },
    snap() { if (world) world.snap(); },
    pick(px, py) { return getWorld().pick(px, py, W, H); },
    project(x, y, h) { return getWorld().project(x, y, h, W, H); },
    startDuel(kind, opts) {
      if (duel) duel.dispose();
      duel = createDuel(kind, opts, renderer);
      duel.resize(W, H);
    },
    duelFrame(dt) { if (duel) duel.frame(dt); },
    duelHud(cx, w, h) { if (duel) duel.hud(cx, w, h); },
    pointer(t, x, y) { if (duel) duel.pointer(t, x, y); },
    key(c, d) { if (duel) duel.key(c, d); },
    endDuel() { if (duel) { duel.dispose(); duel = null; } },
  };
}
