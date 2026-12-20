import {THREE, rng, lam, basic, cobbleTex, brickTex, woodTex, signTex, stripeTex, markerTex, charSprite, blob, canvasTex, studentTex, texSprite} from './common.js';

// De 2D-wereld (pixels) wordt 1 op 1 in 3D gezet: x naar X, y naar Z.
// 40 pixels is 1 meter; in de diepte rekken we 1,6 keer uit, want het 2D-plein is in perspectief samengedrukt.
export const S3 = 1 / 40, ZS = 1.6;
export const X = x => x * S3, Z = y => y * S3 * ZS;
export const toX2 = x => x / S3, toY2 = z => z / (S3 * ZS);

export function createWorld(B, renderer) {
  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#0d1a48');
  scene.background = FOG.clone();
  scene.fog = new THREE.Fog(FOG, 22, 78);
  const cam = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
  const r = rng(7);
  const clickables = [];
  const FRONT = Z(B.TOP), BACKZ = Z(B.BOT);
  const WWm = X(B.WW);

  // ---------- licht ----------
  scene.add(new THREE.HemisphereLight('#7d90d8', '#2a2238', 1.5));
  const moon = new THREE.DirectionalLight('#b8c6ff', 0.8);
  moon.position.set(-20, 40, 30);
  scene.add(moon);

  // ---------- lucht ----------
  {
    const n = 500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, e = 0.12 + r() * 1.2, d = 180;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * d + WWm / 2;
      pos[i * 3 + 1] = Math.sin(e) * d;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * d + 20;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({color: 0xffffff, size: 1.3, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8})));
    const mt = canvasTex(128, 128, (c) => {
      const gr = c.createRadialGradient(64, 64, 10, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.45, 'rgba(255,250,230,1)'); gr.addColorStop(0.5, 'rgba(255,240,200,.35)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
    });
    const m = new THREE.Sprite(new THREE.SpriteMaterial({map: mt, fog: false, transparent: true, depthWrite: false}));
    m.position.set(-40, 70, -110); m.scale.set(22, 22, 1);
    scene.add(m);
  }

  // ---------- grond ----------
  {
    const ct = cobbleTex().clone();
    ct.needsUpdate = true;
    ct.repeat.set(36, 22);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), new THREE.MeshLambertMaterial({color: '#9aa0c8', map: ct}));
    g.rotation.x = -Math.PI / 2;
    g.position.set(WWm / 2, 0, (FRONT + BACKZ) / 2 + 4);
    scene.add(g);
    // straat naar Student Village en het Belfort
    const st = new THREE.Mesh(new THREE.PlaneGeometry(X(140), 60), lam('#262c48'));
    st.rotation.x = -Math.PI / 2;
    st.position.set(X(1340), 0.01, FRONT - 30);
    scene.add(st);
    for (let z = FRONT - 1; z > FRONT - 58; z -= 2.4) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 1.1), basic('#8a90b0'));
      l.rotation.x = -Math.PI / 2; l.position.set(X(1340), 0.02, z);
      scene.add(l);
    }
    // ring rond de fontein
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.6, 48), basic('#5a6290', {transparent: true, opacity: 0.5}));
    ring.rotation.x = -Math.PI / 2; ring.position.set(X(B.FOUNT.x), 0.02, Z(B.FOUNT.y));
    scene.add(ring);
  }

  // ---------- gebouwen ----------
  const winLit = [], winDark = [];
  function windows(x0, w, y0, y1, z, cols, rows, lit = 0.45, ww = 0.7, wh = 1.05) {
    for (let ri = 0; ri < rows; ri++) {
      const y = y0 + (ri + 0.5) * (y1 - y0) / rows;
      for (let ci = 0; ci < cols; ci++) {
        const x = x0 + (ci + 0.5) * w / cols;
        (r() < lit ? winLit : winDark).push([x, y, z, ww, wh]);
      }
    }
  }
  function gableShape(w, h, stepped) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(0, h);
    if (stepped) {
      const n = 4, dx = w / (2 * n + 2), dy = w * 0.45 / (n + 1);
      let px = 0, py = h;
      for (let i = 0; i < n; i++) { py += dy; s.lineTo(px, py); px += dx; s.lineTo(px, py); }
      py += dy; s.lineTo(px, py);
      const rx = w - px; s.lineTo(rx, py);
      let qx = rx, qy = py;
      for (let i = 0; i < n; i++) { qy -= dy; s.lineTo(qx, qy); qx += dx; s.lineTo(qx, qy); }
      s.lineTo(w, h);
    } else {
      s.lineTo(w * 0.5, h + w * 0.35); s.lineTo(w, h);
    }
    s.lineTo(w, 0); s.lineTo(0, 0);
    return s;
  }
  // Een Brugs huis met trapgevel; voorgevel op z=front, kijkt naar +z (het plein)
  function house(x0, w, h, col, stepped, front = FRONT, depth = 7, rotY = 0, parent = scene) {
    const g = new THREE.ExtrudeGeometry(gableShape(w, h, stepped), {depth, bevelEnabled: false});
    const m = new THREE.Mesh(g, lam(col, {map: brickTex()}));
    const grp = new THREE.Group();
    m.position.set(0, 0, -depth);
    grp.add(m);
    grp.position.set(x0, 0, front);
    grp.rotation.y = rotY;
    parent.add(grp);
    return grp;
  }
  const BRICKS = ['#8a4a50', '#7a3d48', '#94535a', '#80465a', '#6e3d4c', '#9a6150'];

  // cafés en Student Village
  const PL = {};
  for (const p of B.PLACES) {
    const x0 = X(p.x), w = X(p.w), h = p.h * S3 * 1.6, cxm = x0 + w / 2;
    const grp = new THREE.Group();
    grp.userData = {kind: 'place', id: p.id};
    if (p.modern) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 9), lam(p.wall));
      box.position.set(cxm, h / 2, FRONT - 4.5);
      grp.add(box);
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.4, 9.2), lam('#2b3850'));
      band.position.set(cxm, h, FRONT - 4.5); grp.add(band);
      windows(x0 + 0.4, w - 0.8, 3.6, h - 0.6, FRONT + 0.03, 6, 4, 0.55, 1.3, 1.0);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, 0.9), basic('#ffffff', {map: signTex(p.sign, '#14102a', '#b9e7a5', 768, 96, 56)}));
      sign.position.set(cxm, 3.4, FRONT + 0.05); grp.add(sign);
      // 't Cachot: boogdeur naar de kelder
      const arch = new THREE.Shape();
      arch.moveTo(-0.9, 0); arch.lineTo(-0.9, 1.4); arch.absarc(0, 1.4, 0.9, Math.PI, 0, true); arch.lineTo(0.9, 0); arch.lineTo(-0.9, 0);
      const outer = new THREE.Mesh(new THREE.ShapeGeometry(arch), lam('#5b5566'));
      outer.scale.set(1.3, 1.15, 1); outer.position.set(cxm, 0, FRONT + 0.04); grp.add(outer);
      const door = new THREE.Mesh(new THREE.ShapeGeometry(arch), basic('#ffb85a'));
      door.position.set(cxm, 0, FRONT + 0.06); grp.add(door);
      const ct = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), basic('#fff', {map: signTex("'t CACHOT", '#2a1a12', '#ffcf7a', 384, 80, 48), transparent: true}));
      ct.position.set(cxm, 2.75, FRONT + 0.07); grp.add(ct);
    } else {
      const hh = house(0, w, h, p.wall, p.step, FRONT, 8, 0, grp);
      hh.position.x = x0;
      windows(x0 + 0.3, w - 0.6, 4.2, h - 0.4, FRONT + 0.03, w > 9 ? 4 : 3, 2, 0.6);
      // gelijkvloers met grote ramen
      const gv = new THREE.Mesh(new THREE.BoxGeometry(w, 3.3, 0.3), lam(p.wall));
      gv.position.set(cxm, 1.65, FRONT + 0.1); grp.add(gv);
      for (const s of [-1, 1]) {
        const wn = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.3, 2.1), basic('#ffc775'));
        wn.position.set(cxm + s * w * 0.28, 1.5, FRONT + 0.27); grp.add(wn);
      }
      const door = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.5), basic('#ffb85a'));
      door.position.set(cxm, 1.25, FRONT + 0.27); grp.add(door);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.85, 8), 0.85), basic('#fff', {map: signTex(p.sign, '#14102a', p.id === 'fri' ? '#ffd27a' : '#ffffff')}));
      sign.position.set(cxm, 3.75, FRONT + 0.3); grp.add(sign);
      if (p.id === 'fri') {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 16, 1, true), lam('#c8102e', {side: THREE.DoubleSide}));
        cone.rotation.x = Math.PI; cone.position.set(cxm, 5.2, FRONT + 0.6); grp.add(cone);
        for (let i = 0; i < 9; i++) {
          const f = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 0.14), basic('#ffd84a'));
          f.position.set(cxm + (i % 3 - 1) * 0.3, 6.1 + (i % 2) * 0.15, FRONT + 0.6 + (Math.floor(i / 3) - 1) * 0.25);
          f.rotation.z = (i % 3 - 1) * 0.2;
          grp.add(f);
        }
      }
      if (p.clubs) {
        // clubvlaggen aan de gevel
        const n = p.clubs.length, bw = Math.min(1.0, w * 0.8 / n), gap = (w - n * bw) / (n + 1);
        p.clubs.forEach((id, j) => {
          const fl = new THREE.Mesh(new THREE.PlaneGeometry(bw, 2.6), lam('#fff', {map: stripeTex(B.C[id].cols), side: THREE.DoubleSide}));
          fl.position.set(x0 + gap + (gap + bw) * j + bw / 2, h - 1.8, FRONT + 0.25);
          fl.userData.wave = j;
          grp.add(fl);
        });
        // terras
        const tn = p.w > 360 ? 4 : 3;
        for (let i = 0; i < tn; i++) {
          const tx = x0 + 1.2 + i * (w - 2.4) / (tn - 1), tz = FRONT + 2.6;
          const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), lam('#8a6238'));
          top.position.set(tx, 0.75, tz); grp.add(top);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), lam('#3a2a1a'));
          leg.position.set(tx, 0.37, tz); grp.add(leg);
          const um = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.6, 8), lam(B.C[p.clubs[i % p.clubs.length]].cols[0]));
          um.position.set(tx, 2.4, tz); grp.add(um);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), lam('#ddd'));
          pole.position.set(tx, 1.2, tz); grp.add(pole);
          for (const s of [-1, 1]) {
            const ch = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.4), lam('#4a3020'));
            ch.position.set(tx + s * 0.7, 0.23, tz); grp.add(ch);
          }
          const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.16, 8), basic('#f2b134'));
          gl.position.set(tx + 0.1, 0.86, tz); grp.add(gl);
        }
      }
    }
    // warm licht uit de deur
    const pl = new THREE.PointLight('#ffb866', 26, 14, 1.6);
    pl.position.set(cxm, 2.6, FRONT + 2.2);
    grp.add(pl);
    scene.add(grp);
    clickables.push(grp);
    PL[p.id] = grp;
  }

  // rijhuizen tussen de cafés (de straat naar Student Village blijft open)
  {
    const taken = B.PLACES.map(p => [p.x, p.x + p.w]).concat([[1268, 1412]]);
    const free = (a, b) => !taken.some(([s, e]) => a < e && b > s);
    let x = -200;
    while (x < B.WW + 200) {
      const w = 90 + r() * 70;
      if (free(x, x + w)) {
        const h = 5 + r() * 4.5;
        house(X(x), X(w), h, BRICKS[Math.floor(r() * BRICKS.length)], r() < 0.7, FRONT - 0.15, 7);
        windows(X(x) + 0.3, X(w) - 0.6, 1.2, h - 0.3, FRONT - 0.12, X(w) > 3.2 ? 3 : 2, 3, 0.4);
        x += w;
      } else {
        const nxt = taken.filter(([s]) => s >= x).sort((a, b) => a[0] - b[0])[0];
        x = nxt ? nxt[1] : x + w;
      }
    }
    // zijkanten van het plein
    for (const [side, xe] of [[1, -5.5], [-1, WWm + 5.5]]) {
      for (let z = FRONT - 2; z < BACKZ + 8; ) {
        const w = 3 + r() * 2;
        const hh = house(0, w, 5 + r() * 4, BRICKS[Math.floor(r() * BRICKS.length)], r() < 0.6, 0, 7, side * Math.PI / 2);
        hh.position.set(xe + side * 0, 0, side > 0 ? z + w : z);
        if (side < 0) hh.position.z = z;
        z += w;
      }
    }
    // straatwanden richting Belfort
    for (const sx of [X(1268), X(1412)]) {
      for (let z = FRONT - 7.2; z > FRONT - 60; ) {
        const w = 3 + r() * 2.5, h = 6 + r() * 5;
        const box = new THREE.Mesh(new THREE.BoxGeometry(6, h, w), lam(BRICKS[Math.floor(r() * BRICKS.length)], {map: brickTex()}));
        box.position.set(sx + (sx < X(1340) ? -3 : 3), h / 2, z - w / 2);
        scene.add(box);
        windows(z - w + 0.3, w - 0.6, 1.4, h - 0.4, 0, 2, 3, 0.35);
        const ws = winLit.length, wd = winDark.length;
        // de ramen hierboven zijn langs z berekend: zet ze op de zijgevel
        for (const arr of [winLit, winDark]) {
          const start = arr === winLit ? ws : wd;
          for (let i = arr.length - 1; i >= 0 && arr[i].length === 5 && arr[i][2] === 0; i--) {
            const [zz, y] = arr[i];
            arr[i] = [sx + (sx < X(1340) ? 0.03 : -0.03), y, zz, 0.7, 1.0, sx < X(1340) ? Math.PI / 2 : -Math.PI / 2];
          }
          void start;
        }
        z -= w;
      }
    }
    // silhouet van de stad achter de huizen
    for (let i = 0; i < 70; i++) {
      const w = 4 + r() * 6, h = 8 + r() * 10, x = -20 + r() * (WWm + 40), z = FRONT - 12 - r() * 40;
      if (Math.abs(x - X(1340)) < 6) continue;
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), lam('#2c2440'));
      box.position.set(x, h / 2, z); scene.add(box);
    }
  }

  // het Belfort, achteraan in de straat
  {
    const bx = X(1340), bz = FRONT - 66;
    const stone = lam('#9c8a66', {emissive: '#2a2414'});
    const base = new THREE.Mesh(new THREE.BoxGeometry(11, 30, 11), stone);
    base.position.set(bx, 15, bz); scene.add(base);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(8.5, 12, 8.5), stone);
    mid.position.set(bx, 36, bz); scene.add(mid);
    const oct = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, 14, 8), stone);
    oct.position.set(bx, 49, bz); scene.add(oct);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 3.4, 4, 8), lam('#5c5a50', {emissive: '#141410'}));
    top.position.set(bx, 58, bz); scene.add(top);
    for (let i = 0; i < 4; i++) {
      for (const y of [10, 20, 34, 46]) {
        const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), basic('#ffcf7a'));
        const a = i * Math.PI / 2, d = y > 40 ? 4.0 : y > 30 ? 4.3 : 5.55;
        wn.position.set(bx + Math.sin(a) * d, y, bz + Math.cos(a) * d);
        wn.rotation.y = a;
        scene.add(wn);
      }
    }
    // klok
    const clk = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), basic('#f5e9c8'));
    clk.position.set(bx, 40, bz + 4.3); scene.add(clk);
  }

  // ramen als instanced meshes
  function addWindows(list, color) {
    if (!list.length) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const im = new THREE.InstancedMesh(geo, basic(color), list.length);
    const o = new THREE.Object3D();
    list.forEach((w, i) => {
      o.position.set(w[0], w[1], w[2]);
      o.rotation.set(0, w[5] || 0, 0);
      o.scale.set(w[3], w[4], 1);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    scene.add(im);
  }
  addWindows(winLit, '#ffcf7a');
  addWindows(winDark, '#211a36');

  // ---------- fontein ----------
  const spray = [];
  {
    const fx = X(B.FOUNT.x), fz = Z(B.FOUNT.y), R = X(B.FOUNT.rx);
    const g = new THREE.Group();
    g.position.set(fx, 0, fz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.15, 0.7, 40, 1, true), lam('#a9a6c2', {side: THREE.DoubleSide}));
    rim.position.y = 0.35; g.add(rim);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(R, 0.14, 6, 48), lam('#bdbad4'));
    lip.rotation.x = Math.PI / 2; lip.position.y = 0.7; g.add(lip);
    const water = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 40), new THREE.MeshLambertMaterial({color: '#2f6fd0', emissive: '#0d2a66'}));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.5; g.add(water);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.4, 12), lam('#8b88a6'));
    col.position.y = 1.2; g.add(col);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.3, 0.35, 20), lam('#a9a6c2'));
    bowl.position.y = 2.4; g.add(bowl);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10), lam('#a9a6c2'));
    ball.position.y = 2.85; g.add(ball);
    const dropGeo = new THREE.SphereGeometry(0.05, 6, 4), dropMat = basic('#9fd0ff', {transparent: true, opacity: 0.8});
    for (let i = 0; i < 36; i++) {
      const d = new THREE.Mesh(dropGeo, dropMat);
      d.userData = {a: (i / 36) * Math.PI * 2, t: r()};
      g.add(d); spray.push(d);
    }
    const fl = new THREE.PointLight('#7fb0ff', 10, 8, 1.6);
    fl.position.y = 1.4; g.add(fl);
    scene.add(g);
  }

  // ---------- bomen, lantaarns, fietsenrek ----------
  for (const [tx, ty] of B.TREES) {
    const g = new THREE.Group();
    g.position.set(X(tx), 0, Z(ty));
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 2.2, 8), lam('#4a3020'));
    tr.position.y = 1.1; g.add(tr);
    for (const [dx, dy, s] of [[0, 3, 1.4], [-0.6, 2.6, 0.9], [0.6, 2.7, 1.0], [0, 3.8, 0.9]]) {
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), lam(r() < 0.5 ? '#245c3c' : '#2d6b46', {flatShading: true}));
      f.position.set(dx, dy, 0); g.add(f);
    }
    g.add(blob(1.2, 0.3));
    scene.add(g);
  }
  B.LAMPS.forEach(([lx, ly], i) => {
    const g = new THREE.Group();
    g.position.set(X(lx), 0, Z(ly));
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.4, 8), lam('#22263a'));
    p.position.y = 1.7; g.add(p);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.35), basic('#ffd88a'));
    l.position.y = 3.6; g.add(l);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.25, 4), lam('#22263a'));
    c.position.y = 3.95; c.rotation.y = Math.PI / 4; g.add(c);
    if (i % 2 === 0) {
      const pl = new THREE.PointLight('#ffd08a', 14, 11, 1.6);
      pl.position.y = 3.4; g.add(pl);
    }
    scene.add(g);
  });
  {
    const cols = ['#c8102e', '#1f8a4c', '#f5c518', '#8fd0f2', '#f4a6c6', '#dddddd'];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.position.set(X(170 + i * 36), 0, Z(862));
      const mat = lam(cols[i]);
      for (const s of [-0.32, 0.32]) {
        const wh = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 16), lam('#222'));
        wh.position.set(s, 0.32, 0); g.add(wh);
      }
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.05), mat);
      fr.position.set(0, 0.6, 0); fr.rotation.z = 0.2; g.add(fr);
      g.rotation.y = Math.PI / 2 + (r() - 0.5) * 0.3;
      scene.add(g);
    }
  }

  // ---------- uitdagingen op het plein ----------
  const SIDE3 = {};
  const cupGeo = new THREE.CylinderGeometry(0.07, 0.05, 0.14, 12);
  for (const s of B.SIDES) {
    const g = new THREE.Group();
    g.position.set(X(s.x), 0, Z(s.y));
    g.userData = {kind: 'side', id: s.id};
    if (s.g === 'pong') {
      const t = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.06, 0.76), lam('#1c3f8f'));
      t.position.y = 0.76; g.add(t);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.065, 0.76), basic('#fff'));
      line.position.y = 0.76; g.add(line);
      for (const sx of [-1.1, 1.1]) for (const sz of [-0.3, 0.3]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.06), lam('#222'));
        l.position.set(sx, 0.37, sz); g.add(l);
      }
      for (const end of [-1, 1]) {
        [[0, 0], [0.13, -0.075], [0.13, 0.075], [0.26, -0.15], [0.26, 0], [0.26, 0.15]].forEach(([dx, dz]) => {
          const c = new THREE.Mesh(cupGeo, lam('#d42a3a'));
          c.position.set(end * (0.75 + dx), 0.86, dz); g.add(c);
        });
      }
    } else if (s.g === 'arm') {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 20), lam('#6b4a2a', {map: woodTex()}));
      t.position.y = 0.78; g.add(t);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.76, 8), lam('#2a1a10'));
      l.position.y = 0.38; g.add(l);
      for (const sx of [-0.85, 0.85]) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.5, 10), lam('#4a3020'));
        st.position.set(sx, 0.25, 0); g.add(st);
      }
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.1), lam('#ffcf9a'));
      arm.position.set(0, 0.83, 0); arm.rotation.z = 0.5; g.add(arm);
    } else if (s.g === 'flip') {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 20), lam('#6b4a2a', {map: woodTex()}));
      t.position.y = 1.1; g.add(t);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), lam('#222'));
      l.position.y = 0.55; g.add(l);
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.04, 16), lam('#222'));
      f.position.y = 0.02; g.add(f);
      for (let i = 0; i < 5; i++) {
        const v = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.006, 16), lam(i % 2 ? '#e9d9b0' : '#c8102e'));
        v.position.set(0.12, 1.13 + i * 0.007, 0.1); g.add(v);
      }
      const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.18, 10), basic('#f2b134'));
      gl.position.set(-0.12, 1.22, -0.05); g.add(gl);
    } else if (s.g === 'slide') {
      const t = new THREE.Mesh(new THREE.BoxGeometry(4, 1.05, 0.7), lam('#5a3418', {map: woodTex()}));
      t.position.y = 0.525; g.add(t);
      const top = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.06, 0.8), lam('#8a5a30', {map: woodTex()}));
      top.position.y = 1.08; g.add(top);
      for (let i = 0; i < 3; i++) {
        const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.18, 10), basic('#f2b134'));
        gl.position.set(-1.4 + i * 1.3, 1.2, 0); g.add(gl);
      }
    } else if (s.g === 'belfort') {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), lam('#3a3a44'));
      p.position.y = 1.3; g.add(p);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.5), basic('#fff', {map: signTex('BELFORT ↑', '#16306b', '#ffffff', 384, 96, 52), side: THREE.DoubleSide}));
      sg.position.set(0, 2.3, 0); g.add(sg);
    }
    const mk = new THREE.Sprite(new THREE.SpriteMaterial({map: markerTex('★'), depthTest: false, transparent: true}));
    mk.scale.set(0.7, 0.7, 1); mk.position.y = 2.9; mk.renderOrder = 5;
    g.add(mk);
    g.userData.marker = mk;
    scene.add(g);
    clickables.push(g);
    SIDE3[s.id] = g;
  }

  // ---------- bierdopjes ----------
  const capGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16);
  const capMat = new THREE.MeshLambertMaterial({color: '#ffd24a', emissive: '#7a5200'});
  const caps = [];
  function capMesh(i) {
    while (caps.length <= i) {
      const m = new THREE.Mesh(capGeo, capMat);
      m.rotation.x = Math.PI / 2;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: GLOW, transparent: true, depthWrite: false, color: '#ffd24a'}));
      glow.scale.set(0.9, 0.9, 1);
      const g = new THREE.Group(); g.add(m); g.add(glow);
      scene.add(g); caps.push(g);
    }
    return caps[i];
  }
  const GLOW = canvasTex(64, 64, (c) => {
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  });

  // ---------- personages ----------
  const ents = new THREE.Group();
  scene.add(ents);
  let npcFor = null, npcs = [];
  function makeChar(src, h, sprite) {
    const g = new THREE.Group();
    const s = sprite || charSprite(src, h);
    g.add(s); g.add(blob(0.38));
    g.userData.sprite = s;
    ents.add(g);
    return g;
  }
  function syncNPCs() {
    if (npcFor === B.NPCS) return;
    for (const n of npcs) ents.remove(n);
    npcs = B.NPCS.map((n, i) => {
      const g = makeChar(null, 0, texSprite(studentTex(B.C[n.c].cols, i * 7 + 3 + (B.seed ? B.seed() : 0)), 0.5, 1.62 + ((i * 37) % 10) / 45));
      g.userData.kind = 'npc'; g.userData.i = i;
      g.userData.sprite.userData.kind = 'npc'; g.userData.sprite.userData.i = i;
      return g;
    });
    npcFor = B.NPCS;
  }
  let player = null, playerSrc = null;
  function syncPlayer() {
    const src = B.playerSrc();
    if (src === playerSrc) return;
    if (player) ents.remove(player);
    player = makeChar(src, 1.85);
    playerSrc = src;
  }
  // tegenstander met vlag en uitroepteken
  const opp = new THREE.Group();
  ents.add(opp);
  let oppId = null, oppSpr = null;
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3, 6), lam('#ddd'));
  flagPole.position.set(0.85, 1.5, 0); opp.add(flagPole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75, 8, 1), lam('#fff', {side: THREE.DoubleSide}));
  flag.position.set(1.45, 2.6, 0); opp.add(flag);
  const flagBase = flag.geometry.attributes.position.array.slice();
  const bang = new THREE.Sprite(new THREE.SpriteMaterial({map: markerTex('!'), depthTest: false, transparent: true}));
  bang.scale.set(0.6, 0.6, 1); bang.renderOrder = 6; opp.add(bang);
  opp.add(blob(0.42));
  opp.userData = {kind: 'opp'};
  clickables.push(opp);
  function syncOpp() {
    const o = B.oppClub();
    opp.visible = !!o && B.hasDuel();
    if (!o || o.id === oppId) return;
    oppId = o.id;
    if (oppSpr) opp.remove(oppSpr);
    oppSpr = charSprite(B.charSrc(o.id), 2.0);
    oppSpr.userData.kind = 'opp';
    opp.add(oppSpr);
    if (flag.material.map) flag.material.map.dispose();
    flag.material.map = stripeTex(o.cols);
    flag.material.needsUpdate = true;
  }

  // ---------- camera ----------
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let camInit = false, T = 0;
  const lastDir = new WeakMap();
  const camRight = new THREE.Vector3(1, 0, 0);
  function placeChar(g, x, y, dir, moving, walk, ph) {
    g.position.set(X(x), 0, Z(y));
    const s = g.userData.sprite;
    const bob = moving ? Math.abs(Math.cos(walk || 0)) * 0.08 : (B.RM ? 0 : Math.sin(T * 2 + (ph || 0)) * 0.015);
    s.position.y = bob;
    s.material.rotation = moving ? Math.sin(walk || 0) * 0.05 : 0;
    const prev = lastDir.get(g) || {x: g.position.x, z: g.position.z, f: false};
    const dx = g.position.x - prev.x, dz = g.position.z - prev.z;
    const side = dx * camRight.x + dz * camRight.z;
    if (Math.abs(side) > 0.002) prev.f = side < 0;
    prev.x = g.position.x; prev.z = g.position.z;
    lastDir.set(g, prev);
    s.userData.setFlip(prev.f);
  }

  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const v3 = new THREE.Vector3();

  return {
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    frame(dt) {
      T += dt;
      syncNPCs(); syncPlayer(); syncOpp();
      const P = B.P;
      placeChar(player, P.x, P.y, P.dir, P.moving, P.walk, 0);
      if (P.jz > 0) { player.userData.sprite.position.y = P.jz; player.children[1].scale.setScalar(Math.max(0.5, 1 - P.jz)); } else player.children[1].scale.setScalar(1);
      B.NPCS.forEach((n, i) => { if (npcs[i]) placeChar(npcs[i], n.x, n.y, n.dir, n.moving, n.walk, n.ph); });
      if (opp.visible) {
        opp.position.set(X(B.OPPP.x), 0, Z(B.OPPP.y));
        if (oppSpr) oppSpr.position.y = B.RM ? 0 : Math.sin(T * 2) * 0.015;
        bang.position.set(0, 2.55 + (B.RM ? 0 : Math.sin(T * 3) * 0.08), 0);
        const a = flag.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) {
          const bx = flagBase[i * 3];
          a.array[i * 3 + 2] = B.RM ? 0 : Math.sin(T * 4 + bx * 4) * 0.08 * (bx + 0.6);
        }
        a.needsUpdate = true;
      }
      // uitdagingen
      const act = B.sidesActive();
      for (const id in SIDE3) {
        const mk = SIDE3[id].userData.marker;
        mk.visible = act.includes(id);
        mk.position.y = 2.9 + (B.RM ? 0 : Math.sin(T * 2.5 + id.length) * 0.1);
      }
      // bierdopjes
      const pk = B.pickups();
      pk.forEach((c, i) => {
        const m = capMesh(i);
        m.visible = !c.taken;
        m.position.set(X(c.x), 0.45 + (B.RM ? 0 : Math.sin(T * 3 + i) * 0.08), Z(c.y));
        m.children[0].rotation.z = T * 2 + i;
      });
      for (let i = pk.length; i < caps.length; i++) caps[i].visible = false;
      // fontein en vlaggen
      for (const d of spray) {
        const u = d.userData; u.t = (u.t + dt * 0.7) % 1;
        const rr = 0.25 + u.t * 1.7;
        d.position.set(Math.cos(u.a) * rr, 2.9 + u.t * 1.3 - u.t * u.t * 3.6, Math.sin(u.a) * rr);
      }
      for (const id in PL) PL[id].children.forEach(c => { if (c.userData.wave != null) c.rotation.y = B.RM ? 0 : Math.sin(T * 1.5 + c.userData.wave) * 0.15; });
      // camera volgt de speler van achter en boven
      const px = X(P.x), pz = Z(P.y);
      const tp = v3.set(px, 0, pz);
      // rondkijken: de camera draait rond de speler (yaw) en kan hoger of lager (pitch)
      const yaw = B.cam.yaw, pitch = B.cam.pitch, dist = B.cam.dist;
      const back = Math.cos(pitch) * dist, up = Math.sin(pitch) * dist;
      const want = new THREE.Vector3(tp.x + Math.sin(yaw) * back, up, tp.z + Math.cos(yaw) * back);
      want.x = Math.max(-4.5, Math.min(WWm + 4.5, want.x));
      want.z = Math.max(FRONT + 0.8, Math.min(BACKZ + 14, want.z));
      const look = new THREE.Vector3(tp.x - Math.sin(yaw) * 3.5, 1.3, tp.z - Math.cos(yaw) * 3.5);
      if (!camInit) { camPos.copy(want); camLook.copy(look); camInit = true; }
      const k = Math.min(1, dt * (B.cam.drag ? 14 : 4));
      camPos.lerp(want, k); camLook.lerp(look, k);
      camRight.set(Math.cos(yaw), 0, -Math.sin(yaw));
      cam.position.copy(camPos);
      const z = B.zat();
      if (z > 30 && !B.RM) {
        const a = (z - 30) / 70;
        cam.position.x += Math.sin(T * 1.3) * a * 0.5;
        cam.position.y += Math.cos(T * 1.1) * a * 0.25;
      }
      cam.lookAt(camLook);
      if (z > 30 && !B.RM) cam.rotateZ(Math.sin(T * 0.9) * (z - 30) / 70 * 0.05);
      renderer.render(scene, cam);
    },
    snap() { camInit = false; },
    pick(px, py, W, H) {
      ray.setFromCamera({x: (px / W) * 2 - 1, y: -(py / H) * 2 + 1}, cam);
      const hits = ray.intersectObjects(clickables.concat(npcs), true);
      for (const h of hits) {
        let o = h.object;
        while (o && !(o.userData && o.userData.kind)) o = o.parent;
        if (!o || o.visible === false) continue;
        if (o.userData.kind === 'opp' && !opp.visible) continue;
        return {kind: o.userData.kind, id: o.userData.id, i: o.userData.i};
      }
      const p = ray.ray.intersectPlane(ground, new THREE.Vector3());
      if (p) return {kind: 'ground', x: toX2(p.x), y: toY2(p.z)};
      return null;
    },
    project(x, y, h, W, H) {
      const v = new THREE.Vector3(X(x), h, Z(y));
      const d = v.clone().sub(cam.position);
      const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
      const front = d.dot(fwd) > 0.1;
      v.project(cam);
      return {x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: front};
    },
  };
}
