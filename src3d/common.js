import * as THREE from 'three';
export {THREE};

export const FONT = 'Rubik, system-ui, sans-serif';

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

const MATS = new Map();
export function lam(color, extra) {
  const key = color + (extra ? JSON.stringify(Object.keys(extra)) + Object.values(extra).map(v => v && v.uuid ? v.uuid : v).join() : '');
  if (!extra && MATS.has(key)) return MATS.get(key);
  const m = new THREE.MeshLambertMaterial(Object.assign({color}, extra || {}));
  if (!extra) MATS.set(key, m);
  return m;
}
export const basic = (color, extra) => new THREE.MeshBasicMaterial(Object.assign({color}, extra || {}));

let COBBLE = null;
export function cobbleTex() {
  if (COBBLE) return COBBLE;
  const r = rng(11);
  COBBLE = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3c4060'; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 16, row++) {
      for (let x = -(row % 2) * 16; x < w; x += 32) {
        const v = 70 + Math.floor(r() * 40);
        g.fillStyle = `rgb(${v},${v + 4},${v + 30})`;
        g.beginPath(); g.roundRect(x + 2, y + 2, 28, 12, 4); g.fill();
      }
    }
  }, true);
  return COBBLE;
}

let BRICK = null;
export function brickTex() {
  if (BRICK) return BRICK;
  const r = rng(5);
  BRICK = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#b9aaa4'; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 8, row++) {
      for (let x = -(row % 2) * 8; x < w; x += 16) {
        const v = 200 + Math.floor(r() * 55);
        g.fillStyle = `rgb(${v},${v - 6},${v - 10})`;
        g.fillRect(x + 1, y + 1, 14, 6);
      }
    }
  }, true);
  BRICK.repeat.set(0.6, 0.6);
  return BRICK;
}

let WOOD = null;
export function woodTex() {
  if (WOOD) return WOOD;
  const r = rng(3);
  WOOD = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#7a4a28'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${r() < 0.5 ? '40,20,10' : '160,110,60'},${0.15 + r() * 0.2})`;
      g.lineWidth = 1 + r() * 2;
      const y = r() * h;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 10, w * 0.6, y + (r() - 0.5) * 10, w, y + (r() - 0.5) * 6);
      g.stroke();
    }
  }, true);
  return WOOD;
}

export function signTex(text, bg, fg, w = 512, h = 96, size = 54) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = fg; g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 3, w - 30);
  });
}

export function stripeTex(cols, vertical = true) {
  return canvasTex(64, 64, (g, w, h) => {
    cols.forEach((c, i) => {
      g.fillStyle = c;
      if (vertical) g.fillRect(0, (i * h) / cols.length, w, h / cols.length + 1);
      else g.fillRect((i * w) / cols.length, 0, w / cols.length + 1, h);
    });
  });
}

export function markerTex(sym, bg = '#ffd27a', fg = '#071638') {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill();
    g.strokeStyle = 'rgba(7,22,56,.5)'; g.lineWidth = 6; g.stroke();
    g.fillStyle = fg; g.font = `700 76px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(sym, 64, 70);
  });
}

// Personages: PNG-tekeningen als platte figuren in de 3D-wereld
const CH = new Map();
const loader = new THREE.TextureLoader();
export function charTex(src) {
  if (CH.has(src)) return CH.get(src);
  const e = {aspect: 0.6, ready: false, tex: null, flip: null, subs: []};
  e.tex = loader.load(src, (t) => {
    e.aspect = t.image.naturalWidth / t.image.naturalHeight || 0.6;
    e.ready = true;
    e.subs.forEach(f => f());
    e.subs = [];
  });
  e.tex.colorSpace = THREE.SRGBColorSpace;
  e.tex.userData.keep = true;
  e.flip = e.tex.clone();
  e.flip.userData.keep = true;
  e.flip.repeat.x = -1; e.flip.offset.x = 1; e.flip.wrapS = THREE.RepeatWrapping;
  // de kloon deelt dezelfde afbeelding; laat hem mee updaten zodra ze geladen is
  e.subs.push(() => { e.flip.image = e.tex.image; e.flip.needsUpdate = true; });
  CH.set(src, e);
  return e;
}

export function charSprite(src, height, tint = 0xe8e8f0) {
  const e = charTex(src);
  const mat = new THREE.SpriteMaterial({map: e.tex, transparent: true, alphaTest: 0.08, color: tint});
  const s = new THREE.Sprite(mat);
  s.center.set(0.5, 0);
  const size = () => s.scale.set(height * e.aspect, height, 1);
  size();
  if (!e.ready) e.subs.push(size);
  s.userData.ch = e;
  s.userData.flipped = false;
  s.userData.setFlip = (f) => {
    if (f === s.userData.flipped) return;
    s.userData.flipped = f;
    mat.map = f ? e.flip : e.tex;
    mat.needsUpdate = true;
  };
  return s;
}

export function blob(r = 0.42, op = 0.38) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: op, depthWrite: false}));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

// HUD-hulpjes op het 2D-canvas bovenop de 3D-scène
export function hudPill(cx, t, x, y, size, bg = 'rgba(7,22,56,.88)', fg = '#fff') {
  cx.font = `700 ${size}px ${FONT}`;
  const w = cx.measureText(t).width + size * 1.6, h = size * 2;
  cx.fillStyle = bg;
  cx.beginPath(); cx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); cx.fill();
  cx.fillStyle = fg; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText(t, x, y + 1);
  return w;
}
export function hudText(cx, t, x, y, size, col = '#fff', align = 'center') {
  cx.font = `700 ${size}px ${FONT}`;
  cx.fillStyle = col; cx.textAlign = align; cx.textBaseline = 'middle';
  cx.lineWidth = Math.max(3, size * 0.18); cx.strokeStyle = 'rgba(4,12,34,.85)';
  cx.strokeText(t, x, y); cx.fillText(t, x, y);
}

export function disposeTree(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) {
      if ([...MATS.values()].includes(m)) continue;
      if (m.map && !m.map.userData.keep) m.map.dispose();
      m.dispose();
    }
  });
}
