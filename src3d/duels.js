import {THREE, lam, basic, woodTex, canvasTex, charSprite, hudPill, hudText, disposeTree, FONT, signTex} from './common.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tint = cols => cols.find(c => c.toLowerCase() !== '#ffffff') || '#8fd0f2';
const rnd = (a, b) => a + Math.random() * (b - a);

// Gemeenschappelijke ruimte: een café van binnen
function room(ctx, opts = {}) {
  const {scene} = ctx;
  scene.background = new THREE.Color(opts.bg || '#1a1020');
  scene.fog = new THREE.Fog(opts.bg || '#1a1020', 6, 16);
  scene.add(new THREE.HemisphereLight('#ffe2b8', '#2a1a20', 1.6));
  const key = new THREE.DirectionalLight('#ffe0b0', 1.2);
  key.position.set(1.5, 4, 3);
  scene.add(key);
  if (opts.noRoom) return;
  const floorY = opts.floorY ?? -0.76;
  const ft = woodTex().clone(); ft.needsUpdate = true; ft.repeat.set(6, 6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshLambertMaterial({color: '#8a6a50', map: ft}));
  floor.rotation.x = -Math.PI / 2; floor.position.y = floorY;
  scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), lam('#5a2a30'));
  wall.position.set(0, floorY + 2.5, -3.2);
  scene.add(wall);
  // rek met flessen achteraan
  for (let row = 0; row < 3; row++) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, 0.3), lam('#3a2414'));
    sh.position.set(0, floorY + 1.4 + row * 0.55, -3.05);
    scene.add(sh);
    for (let i = 0; i < 14; i++) {
      const c = ['#2f7a3a', '#7a2a1a', '#d9b36a', '#3a5aa0', '#c8c8c8'][(i + row * 3) % 5];
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.32, 8), new THREE.MeshLambertMaterial({color: c, emissive: c, emissiveIntensity: 0.25}));
      b.position.set(-2.3 + i * 0.35, floorY + 1.6 + row * 0.55, -3.0);
      scene.add(b);
    }
  }
  // lampjes
  for (const x of [-2.5, 0, 2.5]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), basic('#ffd08a'));
    l.position.set(x, floorY + 3.2, -1.5);
    scene.add(l);
    const pl = new THREE.PointLight('#ffc070', 6, 6, 1.5);
    pl.position.copy(l.position);
    scene.add(pl);
  }
  // clubvlag van de tegenstander aan de muur
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), basic('#fff', {map: canvasTex(128, 80, (g, w, h) => { ctx.o.opp.cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / ctx.o.opp.cols.length, w, h / ctx.o.opp.cols.length + 1); }); })}));
  fl.position.set(-2.4, floorY + 3.0, -3.15);
  scene.add(fl);
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), basic('#fff', {map: canvasTex(128, 80, (g, w, h) => { ctx.o.me.cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / ctx.o.me.cols.length, w, h / ctx.o.me.cols.length + 1); }); })}));
  fm.position.set(2.4, floorY + 3.0, -3.15);
  scene.add(fm);
}

function beerGlass(h = 0.15, r = 0.04) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, h, 16, 1, true), new THREE.MeshLambertMaterial({color: '#dfefff', transparent: true, opacity: 0.35, side: THREE.DoubleSide}));
  glass.position.y = h / 2; g.add(glass);
  const beer = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r * 0.76, h * 0.8, 16), new THREE.MeshLambertMaterial({color: '#f2a91c', emissive: '#6a3a00', transparent: true, opacity: 0.92}));
  beer.position.y = h * 0.41; g.add(beer);
  const foam = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r * 0.94, h * 0.16, 16), lam('#fff8e8'));
  foam.position.y = h * 0.88; g.add(foam);
  g.userData.beer = beer; g.userData.foam = foam;
  return g;
}

/* =====================================================================
   Bierpong
   ===================================================================== */
function pong(ctx) {
  const {scene, cam, o} = ctx;
  room(ctx);
  const CUP_R = 0.069 * (o.expert ? 0.88 : 1), CUP_H = 0.14, BALL = 0.02, TL = 1.22, TW = 0.38;
  const IN_R = CUP_R * (o.bribe ? 1.2 : 1) - BALL * 0.4;
  const table = new THREE.Mesh(new THREE.BoxGeometry(TW * 2, 0.05, TL * 2), lam('#fff', {map: canvasTex(128, 512, (g, w, h) => {
    g.fillStyle = '#16306b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#8fd0f2'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EIERMARKT', 0, 0); g.restore();
  })}));
  table.position.y = -0.025;
  scene.add(table);
  for (const sx of [-0.34, 0.34]) for (const sz of [-1.1, 1.1]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.05), lam('#222'));
    l.position.set(sx, -0.42, sz); scene.add(l);
  }
  const cupGeo = new THREE.CylinderGeometry(CUP_R, CUP_R * 0.72, CUP_H, 20, 1, true);
  const cupMat = new THREE.MeshLambertMaterial({color: '#d42a3a', side: THREE.DoubleSide});
  const beerGeo = new THREE.CircleGeometry(CUP_R * 0.92, 20);
  const beerMat = new THREE.MeshLambertMaterial({color: '#f2a91c', emissive: '#5a3000'});
  const rimGeo = new THREE.TorusGeometry(CUP_R, 0.004, 4, 24);
  const rimMat = lam('#fff');
  const cups = [];
  function rack(side) {
    const z0 = side === 'opp' ? -1.02 : 1.02, dir = side === 'opp' ? 1 : -1, s = CUP_R * 2.02;
    const rows = [[-s, 0, s], [-s / 2, s / 2], [0]];
    rows.forEach((row, ri) => row.forEach(x => {
      const g = new THREE.Group();
      g.position.set(x, 0, z0 + dir * ri * s * 0.87);
      const c = new THREE.Mesh(cupGeo, cupMat); c.position.y = CUP_H / 2; g.add(c);
      const b = new THREE.Mesh(beerGeo, beerMat); b.rotation.x = -Math.PI / 2; b.position.y = CUP_H * 0.75; g.add(b);
      const rim = new THREE.Mesh(rimGeo, rimMat); rim.rotation.x = Math.PI / 2; rim.position.y = CUP_H; g.add(rim);
      scene.add(g);
      cups.push({g, side, x: g.position.x, z: g.position.z, alive: true, sink: 0});
    }));
  }
  rack('opp'); rack('me');
  const oppSpr = charSprite(o.oppImg, 1.8);
  oppSpr.position.set(0, -0.76, -2.05);
  scene.add(oppSpr);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL * 1.15, 16, 12), basic('#ffffff'));
  scene.add(ball);
  ball.visible = false;

  const st = {
    turn: o.ob ? 'ai' : 'me', left: 2, fly: null, wait: o.ob ? 1.0 : 0, drag: null, round: 0, maxRounds: 10, aiLeft: 2,
    my: 6, their: 6, throws: 0,
  };
  if (o.ob) ctx.say(`${o.opp.name} mag beginnen`, '#ffd27a');

  const START = new THREE.Vector3(0, 0.3, 1.18);
  function launch(from, v, who) {
    st.fly = {p: from.clone(), v: v.clone(), who, t: 0, bounces: 0, rim: false};
    ball.visible = true;
    ball.position.copy(from);
  }
  function myVel(dx, dy) {
    const p = clamp(dy / (ctx.H * 0.5), 0, 1.3);
    let a = clamp(dx / (ctx.W * 0.45), -1, 1) * 0.32;
    let v = 3.9 + 0.9 * p;
    const z = o.zat();
    if (z > 20) { const k = (z - 20) / 80; a += (Math.random() - 0.5) * 0.07 * k; v *= 1 + (Math.random() - 0.5) * 0.05 * k; }
    const el = 48 * Math.PI / 180, vh = v * Math.cos(el);
    return new THREE.Vector3(vh * Math.sin(a), v * Math.sin(el), -vh * Math.cos(a));
  }
  function aiThrow() {
    const mine = cups.filter(c => c.alive && c.side === 'me');
    const skill = clamp(0.26 + 0.25 * (o.opp.stack - 0.5) + 0.02 * o.hour + (o.ob ? 0.08 : 0) + (o.expert ? 0.1 : 0), 0.15, 0.55);
    const c = mine[Math.floor(Math.random() * mine.length)];
    const hit = Math.random() < skill;
    let tx = c.x, tz = c.z;
    if (!hit) { const a = Math.random() * Math.PI * 2, d = CUP_R + 0.02 + Math.random() * 0.09; tx += Math.cos(a) * d; tz += Math.sin(a) * d; }
    const from = new THREE.Vector3(rnd(-0.05, 0.05), 0.32, -1.2), T = 0.72;
    const to = new THREE.Vector3(tx, CUP_H + 0.005, tz);
    const v = to.clone().sub(from).divideScalar(T); v.y += 0.5 * 9.8 * T;
    launch(from, v, 'ai');
  }
  function endThrow(res) {
    const f = st.fly; st.fly = null; ball.visible = false;
    if (f.who === 'me') {
      if (res) {
        ctx.sfx('hit');
        const c = res.cup; c.alive = false; st.their--;
        const perfect = res.d < IN_R * 0.35;
        if (perfect) { const b = o.expert ? 20 : 10; o.onBonus(b); ctx.pop(`Midden in! +${b}`, '#ffd27a'); }
        else if (f.bounces) { o.onBonus(5); ctx.pop('Stuiterbal! +5', '#8fd0f2'); }
        else ctx.pop('Raak!', '#8fd0f2');
        if (st.their <= 0) return ctx.finish(true, `Alle zes bekers van ${o.opp.name} leeg na ${st.throws} worpen. Bierpongkoning!`);
      } else { ctx.sfx('miss'); ctx.pop(f.rim ? 'Op de rand…' : 'Mis', '#ff6b81'); }
      st.left--; st.wait = 0.7;
      if (st.left <= 0) { st.turn = 'ai'; st.aiLeft = 2; st.wait = 1.1; }
    } else {
      if (res) {
        res.cup.alive = false; st.my--; o.onZat(3); ctx.sfx('miss');
        ctx.pop(`${o.opp.name} raakt! Jij drinkt.`, '#ff6b81');
        if (st.my <= 0) return ctx.finish(false, `${o.opp.name} kreeg al jouw bekers leeg. Jij moest zes keer drinken.`);
      } else ctx.pop(`${o.opp.name} mist`, '#ffffff');
      st.aiLeft--; st.wait = 0.8;
      if (st.aiLeft <= 0) {
        st.round++;
        if (st.round >= st.maxRounds) {
          const win = st.their < st.my;
          return ctx.finish(win, win ? `Na ${st.maxRounds} rondes had jij meer bekers over (${st.my} tegen ${st.their}).` : `Na ${st.maxRounds} rondes had ${o.opp.name} ${st.their > st.my ? 'meer' : 'evenveel'} bekers over (${st.their} tegen ${st.my}).`);
        }
        st.turn = 'me'; st.left = 2; st.wait = 0.6;
      }
    }
  }
  function step(h) {
    const f = st.fly, p = f.p, v = f.v;
    const py = p.y;
    v.y -= 9.8 * h;
    p.addScaledVector(v, h);
    f.t += h;
    for (const c of cups) {
      if (!c.alive) continue;
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      if (d > CUP_R + BALL + 0.01) continue;
      if (py > CUP_H && p.y <= CUP_H + BALL * 0.3 && v.y < 0) {
        const inR = c.side === 'opp' ? IN_R : CUP_R - BALL * 0.4;
        if (d < inR) { endThrow({cup: c, d}); return true; }
        // rand
        const nx = dx / (d || 1), nz = dz / (d || 1), dot = v.x * nx + v.z * nz;
        v.x -= 1.6 * dot * nx; v.z -= 1.6 * dot * nz;
        v.x += nx * 0.4; v.z += nz * 0.4;
        v.y = Math.abs(v.y) * 0.35; p.y = CUP_H + BALL * 0.3; f.rim = true;
      } else if (p.y < CUP_H && p.y > 0 && d < CUP_R + BALL) {
        const nx = dx / (d || 1), nz = dz / (d || 1), dot = v.x * nx + v.z * nz;
        if (dot < 0) { v.x -= 1.5 * dot * nx; v.z -= 1.5 * dot * nz; v.multiplyScalar(0.6); }
        p.x = c.x + nx * (CUP_R + BALL); p.z = c.z + nz * (CUP_R + BALL);
      }
    }
    if (p.y <= BALL && Math.abs(p.x) <= TW && Math.abs(p.z) <= TL && v.y < 0) {
      p.y = BALL; v.y = -v.y * 0.55; v.x *= 0.85; v.z *= 0.85; f.bounces++;
      if (Math.abs(v.y) < 0.3) { v.y = 0; }
    }
    if (p.y < -0.7 || f.t > 3 || f.bounces > 4 || (f.bounces && Math.hypot(v.x, v.z) < 0.15)) { endThrow(null); return true; }
    return false;
  }
  function preview() {
    if (!st.drag || o.expert) return null;
    const dy = st.drag.y0 - st.drag.y, dx = st.drag.x - st.drag.x0;
    if (dy < 15) return null;
    const v = myVel(dx, dy), p = START.clone(), pts = [];
    // alleen het eerste stuk van de boog: de rest moet je zelf inschatten
    for (let t = 0; t < 0.3; t += 0.03) { pts.push(p.clone()); v.y -= 9.8 * 0.03; p.addScaledVector(v, 0.03); }
    return pts;
  }
  return {
    update(dt) {
      if (st.fly) { const n = 6; for (let i = 0; i < n; i++) if (step(dt / n)) break; if (st.fly) ball.position.copy(st.fly.p); }
      else if (st.wait > 0) st.wait -= dt;
      else if (st.turn === 'ai') aiThrow();
      for (const c of cups) if (!c.alive && c.g.visible) { c.sink += dt * 2; c.g.position.y = -c.sink * 0.15; c.g.scale.setScalar(Math.max(0.01, 1 - c.sink)); if (c.sink >= 1) c.g.visible = false; }
      oppSpr.position.y = -0.76 + (st.turn === 'ai' && st.fly ? 0.04 : 0);
    },
    camera() {
      cam.fov = ctx.W < ctx.H ? 62 : 50;
      cam.updateProjectionMatrix();
      cam.position.set(0, 1.02, 1.95);
      cam.lookAt(0, -0.05, -0.42);
    },
    pointer(type, x, y) {
      if (type === 'down') { if (st.turn === 'me' && !st.fly && st.wait <= 0) st.drag = {x0: x, y0: y, x, y}; return; }
      if (!st.drag) return;
      st.drag.x = x; st.drag.y = y;
      if (type === 'up') {
        const dy = st.drag.y0 - y, dx = x - st.drag.x0;
        st.drag = null;
        if (dy < 25) { ctx.pop('Veeg omhoog om te gooien', '#ffffff'); return; }
        st.throws++;
        launch(START, myVel(dx, dy), 'me');
      }
    },
    hud(cx, W, H, s) {
      const fs = s(15);
      hudPill(cx, `Jouw bekers ${st.my} · ${o.opp.name} ${st.their}`, W / 2, s(24), fs);
      const msg = st.turn === 'me' ? (st.fly ? '' : `Jouw beurt: nog ${st.left} ${st.left === 1 ? 'bal' : 'ballen'}`) : `${o.opp.name} gooit…`;
      if (msg) hudPill(cx, msg, W / 2, H - s(26), fs);
      if (st.turn === 'me' && !st.fly && st.throws < 2 && !st.drag) hudText(cx, ctx.touch ? 'Veeg omhoog om te gooien, schuin om te mikken' : 'Sleep met de muis omhoog en laat los', W / 2, H - s(62), s(14), '#ffd27a');
      const pts = preview();
      if (pts) {
        cx.fillStyle = 'rgba(255,255,255,.85)';
        for (const p of pts) { const q = ctx.toScreen(p); cx.beginPath(); cx.arc(q.x, q.y, s(3), 0, 7); cx.fill(); }
      }
      if (st.drag) {
        cx.strokeStyle = 'rgba(255,210,122,.8)'; cx.lineWidth = s(3);
        cx.beginPath(); cx.moveTo(st.drag.x0, st.drag.y0); cx.lineTo(st.drag.x, st.drag.y); cx.stroke();
      }
    },
  };
}

/* =====================================================================
   Bierviltje flippen
   ===================================================================== */
function flip(ctx) {
  const {scene, cam, o} = ctx;
  room(ctx);
  const toog = new THREE.Mesh(new THREE.BoxGeometry(3, 1.05, 0.7), lam('#5a3418', {map: woodTex()}));
  toog.position.set(0, -0.525 - 0.03, -0.35);
  scene.add(toog);
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.06, 0.8), lam('#a06a38', {map: woodTex()}));
  top.position.set(0, -0.03, -0.35);
  scene.add(top);
  for (const x of [-0.5, 0.45]) { const g = beerGlass(); g.position.set(x, 0, -0.35); scene.add(g); }
  const oppSpr = charSprite(o.oppImg, 1.8);
  oppSpr.position.set(-0.85, -1.06, -2.3);
  scene.add(oppSpr);
  const VR = 0.053, VH = 0.0055;
  const vTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f3ead2'; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill();
    const cols = o.me.cols;
    cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 16; g.beginPath(); g.arc(128, 128, 110 - i * 16, 0, 7); g.stroke(); });
    g.fillStyle = '#16306b'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('EIER', 128, 112); g.fillText('MARKT', 128, 146);
  });
  const vMats = [lam('#d8c8a0'), new THREE.MeshLambertMaterial({map: vTex}), new THREE.MeshLambertMaterial({map: vTex})];
  const vGeo = new THREE.CylinderGeometry(VR, VR, VH, 32);
  const stack = new THREE.Group();
  scene.add(stack);
  function build(n) {
    while (stack.children.length) stack.remove(stack.children[0]);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(vGeo, vMats);
      m.position.set((Math.random() - 0.5) * 0.002, VH / 2 + i * VH, 0);
      m.rotation.y = Math.random() * 6;
      stack.add(m);
    }
  }
  const HOME = new THREE.Vector3(0, 0, 0.012);
  const target = clamp(Math.round(2 + o.opp.stack * 5 + o.hour * 0.3 + rnd(-1, 1)) + (o.ob ? 1 : 0), 3, 7) + (o.expert ? 1 : 0);
  const st = {n: 1, lives: 3, phase: 'aim', pw: 0, dir: 1, t: 0, fl: null, done: 0, best: 0};
  build(1);
  stack.position.copy(HOME);
  // vangzone
  const cz = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.075, 32), basic('#ffd27a', {transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false}));
  cz.rotation.x = -Math.PI / 2; cz.position.set(0, 0.15, 0.03);
  scene.add(cz);
  function zone() {
    const w = clamp((0.26 - 0.02 * st.n) * (o.bribe ? 1.3 : 1) * (o.expert ? 0.75 : 1), 0.08, 0.3);
    return [0.62 - w / 2, 0.62 + w / 2];
  }
  function fail(msg) {
    st.lives--; ctx.pop(msg, '#ff6b81'); ctx.sfx('miss');
    if (st.lives <= 0) return ctx.finish(false, `Je haalde ${st.best} ${st.best === 1 ? 'viltje' : 'viltjes'}. ${o.opp.name} blijft de beste met ${target}.`);
    st.phase = 'reset'; st.t = 0.9;
  }
  function flick() {
    const [lo, hi] = zone(), p = st.pw;
    st.phase = 'fly';
    if (p < lo) st.fl = {vy: 0.9, vz: 0.25, spin: 6, kind: 'soft'};
    else if (p > hi) st.fl = {vy: 3.1, vz: 1.4, spin: 22, kind: 'hard'};
    else st.fl = {vy: 2.15 + (p - 0.62) * 0.8, vz: 0.12, spin: 2 * Math.PI / 0.72, kind: 'ok'};
    st.fl.t = 0; st.fl.y = 0.012; st.fl.z = HOME.z; st.fl.rot = 0; st.fl.tapped = false;
    ctx.sfx('tap');
  }
  function catchTry() {
    const f = st.fl;
    if (!f || f.tapped) return;
    f.tapped = true;
    const desc = f.vy - 9.8 * f.t < 0;
    if (f.kind !== 'ok') return;
    if (desc && f.y > 0.06 && f.y < 0.25) {
      const perfect = Math.abs(f.y - 0.15) < 0.035;
      st.best = st.n; st.phase = 'caught'; st.t = 0.6;
      if (perfect) { const b = o.expert ? 20 : 10; o.onBonus(b); ctx.pop(`Perfect gevangen! +${b}`, '#ffd27a'); }
      else ctx.pop(`${st.n} ${st.n === 1 ? 'viltje' : 'viltjes'} gevangen!`, '#8fd0f2');
      ctx.sfx('hit');
      if (st.n > target) return ctx.finish(true, `Je ving een stapel van ${st.n} viltjes. ${o.opp.name} kwam niet verder dan ${target}.`);
      st.n++;
    } else {
      f.missed = desc ? (f.y >= 0.25 ? 'Te vroeg gegrepen' : 'Te laat') : 'Te vroeg gegrepen';
    }
  }
  return {
    update(dt) {
      st.t -= dt;
      if (st.phase === 'aim') {
        const z = o.zat(), jit = z > 30 && !ctx.RM ? 1 + Math.sin(ctx.time * 5.3) * 0.35 * (z - 30) / 70 : 1;
        const spd = (0.95 + 0.1 * st.n + (o.expert ? 0.3 : 0)) * jit;
        st.pw += st.dir * spd * dt;
        if (st.pw > 1) { st.pw = 2 - st.pw; st.dir = -1; }
        if (st.pw < 0) { st.pw = -st.pw; st.dir = 1; }
      } else if (st.phase === 'fly') {
        const f = st.fl; f.t += dt;
        f.y = 0.012 + f.vy * f.t - 4.9 * f.t * f.t;
        f.z += f.vz * dt; f.rot += f.spin * dt;
        stack.position.set(0, f.y, f.z);
        stack.rotation.x = f.rot;
        if (f.kind === 'hard' && f.t > 0.7) fail('Te hard: weggevlogen');
        else if (f.y < -0.6) fail(f.kind === 'soft' ? 'Te zacht geflipt' : (f.missed || 'Niet gevangen'));
      } else if (st.phase === 'caught') {
        stack.position.lerp(new THREE.Vector3(0.25, 0.25, 0.25), Math.min(1, dt * 8));
        stack.rotation.x *= 0.8;
        if (st.t <= 0) { st.phase = 'reset'; st.t = 0.2; }
      } else if (st.phase === 'reset' && st.t <= 0) {
        build(st.n); stack.position.copy(HOME); stack.rotation.set(0, 0, 0); st.phase = 'aim'; st.pw = 0; st.dir = 1;
      }
    },
    camera() {
      cam.fov = ctx.W < ctx.H ? 58 : 45; cam.updateProjectionMatrix();
      cam.position.set(0.16, 0.2, 0.4);
      cam.lookAt(0, 0.1, 0);
    },
    pointer(type) { if (type === 'down') this.press(); },
    key(code, down) { if (down && (code === 'Space' || code === 'Enter')) this.press(); },
    press() {
      if (st.phase === 'aim') flick();
      else if (st.phase === 'fly') catchTry();
    },
    hud(cx, W, H, s) {
      const fs = s(15);
      hudPill(cx, `Stapel: ${st.n} ${st.n === 1 ? 'viltje' : 'viltjes'} · record ${o.opp.name}: ${target}`, W / 2, s(24), fs);
      hudPill(cx, '❤'.repeat(st.lives) + '♡'.repeat(3 - st.lives), W / 2, s(60), fs, 'rgba(7,22,56,.7)', '#ff6b81');
      // krachtmeter
      const bx = W - s(46), by = H * 0.22, bh = H * 0.56, bw = s(20), [lo, hi] = zone();
      cx.fillStyle = 'rgba(7,22,56,.85)'; cx.beginPath(); cx.roundRect(bx - s(6), by - s(6), bw + s(12), bh + s(12), s(8)); cx.fill();
      cx.fillStyle = '#3a4570'; cx.fillRect(bx, by, bw, bh);
      cx.fillStyle = '#5bd27a'; cx.fillRect(bx, by + bh * (1 - hi), bw, bh * (hi - lo));
      cx.fillStyle = '#ff6b81'; cx.fillRect(bx, by, bw, bh * (1 - (hi + 0.12)) > 0 ? bh * 0.08 : 0);
      if (st.phase === 'aim') { const y = by + bh * (1 - st.pw); cx.fillStyle = '#fff'; cx.fillRect(bx - s(5), y - s(2), bw + s(10), s(4)); }
      hudText(cx, 'kracht', bx + bw / 2, by + bh + s(18), s(12), '#ffffff');
      let hint = '';
      if (st.phase === 'aim') hint = ctx.touch ? 'Tik als het streepje in het groen staat' : 'Spatie of klik als het streepje in het groen staat';
      else if (st.phase === 'fly') hint = 'Tik opnieuw om te vangen als de stapel naar beneden valt';
      if (hint) hudPill(cx, hint, W / 2, H - s(26), s(13));
    },
  };
}

/* =====================================================================
   Pint over de toog schuiven
   ===================================================================== */
function slide(ctx) {
  const {scene, cam, o} = ctx;
  room(ctx, {floorY: -1.08});
  const L = 4.2, Z0 = 0.35, EDGE = Z0 - L;
  const toog = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.05, L), lam('#5a3418', {map: woodTex()}));
  toog.position.set(0, -0.555, Z0 - L / 2);
  scene.add(toog);
  const tt = woodTex().clone(); tt.needsUpdate = true; tt.repeat.set(1, 6);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, L), new THREE.MeshLambertMaterial({color: '#b07a40', map: tt}));
  top.position.set(0, -0.03, Z0 - L / 2);
  scene.add(top);
  // doelzone aan het einde
  const zl = o.expert ? 0.3 : 0.45;
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(0.78, zl), basic('#5bd27a', {transparent: true, opacity: 0.35}));
  zone.rotation.x = -Math.PI / 2; zone.position.set(0, 0.002, EDGE + zl / 2);
  scene.add(zone);
  const gold = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.08), basic('#ffd27a', {transparent: true, opacity: 0.6}));
  gold.rotation.x = -Math.PI / 2; gold.position.set(0, 0.003, EDGE + 0.04);
  scene.add(gold);
  const oppSpr = charSprite(o.oppImg, 1.8);
  oppSpr.position.set(-0.75, -1.08, EDGE + 0.3);
  scene.add(oppSpr);
  const mine = beerGlass(0.16, 0.042), theirs = beerGlass(0.16, 0.042);
  theirs.children[0].material = theirs.children[0].material.clone();
  theirs.children[0].material.color.set(o.opp.cols[0]);
  theirs.children[0].material.opacity = 0.55;
  scene.add(mine); scene.add(theirs);
  theirs.visible = false;
  const A = 1.6;
  const st = {round: 0, me: 0, op: 0, phase: 'ai', t: 0.8, pw: 0, dir: 1, hold: false, g: null, opDist: null, myDist: null};
  mine.position.set(0, 0, Z0 - 0.25);
  function startSlide(glass, v, who) { st.g = {glass, z: Z0 - 0.25, v, who, x: 0, fall: 0}; glass.visible = true; glass.position.set(0, 0, Z0 - 0.25); glass.rotation.set(0, 0, 0); }
  function aiSlide() {
    const skill = clamp(0.45 + 0.5 * o.opp.stack + 0.03 * o.hour + (o.ob ? 0.1 : 0) + (o.expert ? 0.15 : 0), 0.3, 0.95);
    const fallP = 0.18 * (1.1 - skill);
    let rest = Math.random() < fallP ? -0.1 : 0.02 + Math.random() * 0.5 * (1.15 - skill);
    const d = (Z0 - 0.25 - EDGE) - rest;
    startSlide(theirs, Math.sqrt(2 * A * d), 'ai');
  }
  function settle() {
    const g = st.g; st.g = null;
    const dist = g.fall ? null : g.z - EDGE;
    if (g.who === 'ai') {
      st.opDist = dist;
      ctx.pop(dist == null ? `${o.opp.name}: van de toog gevallen!` : `${o.opp.name}: ${Math.round(dist * 100)} cm van de rand`, dist == null ? '#8fd0f2' : '#ffffff');
      st.phase = 'me'; st.pw = 0; st.dir = 1;
      mine.visible = true; mine.position.set(0, 0, Z0 - 0.25); mine.rotation.set(0, 0, 0);
    } else {
      st.myDist = dist;
      let win;
      if (dist == null) { win = false; ctx.pop('Gevallen! Kapot glas.', '#ff6b81'); ctx.sfx('miss'); }
      else {
        win = st.opDist == null || dist < st.opDist;
        if (dist < 0.06) { const b = o.expert ? 30 : 15; o.onBonus(b); ctx.pop(`Op het randje! ${Math.round(dist * 100)} cm, +${b}`, '#ffd27a'); }
        else ctx.pop(`${Math.round(dist * 100)} cm van de rand`, win ? '#8fd0f2' : '#ff6b81');
        ctx.sfx(win ? 'hit' : 'miss');
      }
      if (win) st.me++; else st.op++;
      o.onZat(2);
      st.round++;
      if (st.me >= 2) return ctx.finish(true, `Je won ${st.me} van de ${st.round} rondes: jouw pint stond telkens dichter bij de rand dan die van ${o.opp.name}.`);
      if (st.op >= 2) return ctx.finish(false, `${o.opp.name} won ${st.op} van de ${st.round} rondes aan de toog.`);
      st.phase = 'wait'; st.t = 1.4;
    }
  }
  const v0 = p => 2.2 + 1.6 * p;
  return {
    update(dt) {
      st.t -= dt;
      if (st.g) {
        const g = st.g;
        if (g.fall) {
          g.fall += dt; g.glass.position.y -= dt * 2.5 * g.fall * 3; g.glass.rotation.x -= dt * 6; g.glass.position.z -= dt * 0.8;
          if (g.fall > 0.7) settle();
          return;
        }
        g.v = Math.max(0, g.v - A * dt);
        g.z -= g.v * dt;
        if (g.who === 'me' && o.zat() > 30) g.x = Math.sin((Z0 - g.z) * 3) * 0.06 * (o.zat() - 30) / 70;
        g.glass.position.set(g.x, 0, g.z);
        if (g.z < EDGE) { g.fall = 0.001; ctx.sfx('miss'); }
        else if (g.v <= 0) settle();
        return;
      }
      if (st.phase === 'ai' && st.t <= 0) { st.phase = 'aiGo'; theirs.visible = false; aiSlide(); }
      else if (st.phase === 'me' && st.hold) {
        const spd = (0.8 + (o.expert ? 0.35 : 0)) * (o.zat() > 40 && !ctx.RM ? 1 + Math.sin(ctx.time * 4.7) * 0.3 * (o.zat() - 40) / 60 : 1);
        st.pw += st.dir * spd * dt;
        if (st.pw > 1) { st.pw = 2 - st.pw; st.dir = -1; }
        if (st.pw < 0) { st.pw = -st.pw; st.dir = 1; }
      } else if (st.phase === 'wait' && st.t <= 0) {
        st.phase = 'ai'; st.t = 0.4; mine.visible = false; theirs.visible = false; st.opDist = null;
      }
    },
    camera() {
      cam.fov = ctx.W < ctx.H ? 62 : 48; cam.updateProjectionMatrix();
      cam.position.set(0.22, 0.78, Z0 + 0.95);
      cam.lookAt(0, -0.1, EDGE + 1.0);
    },
    press(down) {
      if (st.phase !== 'me' || st.g) return;
      if (down) { st.hold = true; }
      else if (st.hold) { st.hold = false; st.phase = 'go'; startSlide(mine, v0(st.pw), 'me'); ctx.sfx('tap'); }
    },
    pointer(type) { if (type === 'down') this.press(true); else if (type === 'up') this.press(false); },
    key(code, down) { if (code === 'Space' || code === 'Enter') this.press(down); },
    hud(cx, W, H, s) {
      const fs = s(15);
      hudPill(cx, `Ronde ${Math.min(3, st.round + 1)} · Jij ${st.me} · ${o.opp.name} ${st.op}`, W / 2, s(24), fs);
      if (st.phase === 'me' || (st.phase === 'go' && st.g)) {
        const bw = Math.min(W * 0.6, s(320)), bx = W / 2 - bw / 2, by = H - s(70), bh = s(16);
        cx.fillStyle = 'rgba(7,22,56,.85)'; cx.beginPath(); cx.roundRect(bx - s(6), by - s(6), bw + s(12), bh + s(12), s(8)); cx.fill();
        const gr = cx.createLinearGradient(bx, 0, bx + bw, 0);
        gr.addColorStop(0, '#3a4570'); gr.addColorStop(0.6, '#5bd27a'); gr.addColorStop(0.85, '#ffd27a'); gr.addColorStop(1, '#ff6b81');
        cx.fillStyle = gr; cx.fillRect(bx, by, bw, bh);
        cx.fillStyle = '#fff'; cx.fillRect(bx + bw * st.pw - s(2), by - s(4), s(4), bh + s(8));
        if (o.bribe && st.phase === 'me') {
          // natte toog: je ziet waar de pint zal stoppen
          const v = v0(st.pw), d = v * v / (2 * A), z = Z0 - 0.25 - d;
          const q = ctx.toScreen(new THREE.Vector3(0, 0, z));
          cx.strokeStyle = '#ffd27a'; cx.lineWidth = s(3); cx.beginPath(); cx.moveTo(q.x - s(30), q.y); cx.lineTo(q.x + s(30), q.y); cx.stroke();
        }
      }
      let hint = '';
      if (st.phase === 'me') hint = st.hold ? 'Laat los om te schuiven' : (ctx.touch ? 'Houd je vinger op het scherm en laat los' : 'Houd spatie of de muisknop ingedrukt en laat los');
      else if (st.phase === 'ai' || st.phase === 'aiGo') hint = `${o.opp.name} schuift eerst`;
      if (hint) hudPill(cx, hint, W / 2, H - s(26), s(13));
    },
  };
}

/* =====================================================================
   Armworstelen
   ===================================================================== */
function arm(ctx) {
  const {scene, cam, o} = ctx;
  room(ctx);
  const tbl = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.8), lam('#6b4a2a', {map: woodTex()}));
  tbl.position.y = -0.03; scene.add(tbl);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.74, 10), lam('#2a1a10'));
  leg.position.y = -0.4; scene.add(leg);
  for (const x of [-0.38, 0.38]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), lam('#c8102e'));
    pad.position.set(x, 0.01, 0); scene.add(pad);
  }
  const oppSpr = charSprite(o.oppImg, 1.75);
  oppSpr.position.set(0, -0.95, -1.0);
  scene.add(oppSpr);
  const pivot = new THREE.Group(); pivot.position.set(0, 0.05, 0); scene.add(pivot);
  function forearm(z, cols, skin) {
    const g = new THREE.Group();
    const len = Math.hypot(0.28, Math.abs(z)), ang = Math.atan2(Math.abs(z), 0.28);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, len * 0.55, 12), lam(tint(cols)));
    const skinM = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.054, len * 0.5, 12), lam(skin));
    const holder = new THREE.Group();
    sleeve.position.y = len * 0.27; skinM.position.y = len * 0.75;
    holder.add(sleeve); holder.add(skinM);
    if (cols[1] && cols[1] !== tint(cols)) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.03, 12), lam(cols[1])); band.position.y = len * 0.5; holder.add(band); }
    holder.position.set(0, 0, z);
    holder.rotation.x = z > 0 ? -ang : ang;
    g.add(holder);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 8), lam(tint(cols))); elbow.position.set(0, 0, z); g.add(elbow);
    return g;
  }
  pivot.add(forearm(0.2, o.me.cols, '#f1c9a5'));
  pivot.add(forearm(-0.2, o.opp.cols, '#e0ac85'));
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), lam('#eab98f'));
  fist.scale.set(1, 0.9, 1.2); fist.position.set(0, 0.28, 0); pivot.add(fist);
  const st = {p: 0, t: 0, dur: 25, surge: 0, nextSurge: rnd(2.5, 4.5), ring: null, nextRing: 2.2, taps: 0, shake: 0};
  const str = 0.2 * (0.85 + 0.4 * o.opp.stack + 0.03 * o.hour + (o.ob ? 0.12 : 0) + (o.expert ? 0.18 : 0));
  return {
    update(dt) {
      st.t += dt;
      if (st.t < 1.2) return;
      const k = st.surge > 0 ? 2.2 : 1;
      st.p -= str * k * dt * (0.85 + 0.3 * Math.sin(st.t * 3.1));
      if (st.surge > 0) st.surge -= dt;
      st.nextSurge -= dt;
      if (st.nextSurge <= 0) { st.surge = 0.8; st.nextSurge = rnd(3, 5.5); ctx.pop(`${o.opp.name} zet aan!`, '#ff6b81'); }
      st.nextRing -= dt;
      if (!st.ring && st.nextRing <= 0) st.ring = {r: 1, hit: false};
      if (st.ring) { st.ring.r -= dt * (o.expert ? 0.95 : 0.7); if (st.ring.r < 0.15) { st.ring = null; st.nextRing = rnd(2.5, 4); } }
      st.shake = Math.max(0, st.shake - dt * 4);
      st.p = clamp(st.p, -1, 1);
      if (st.p >= 1) return ctx.finish(true, `Je drukte de hand van ${o.opp.name} plat op tafel na ${(st.t - 1.2).toFixed(1)} seconden.`);
      if (st.p <= -1) return ctx.finish(false, `${o.opp.name} drukte jouw hand neer.`);
      if (st.t - 1.2 >= st.dur) {
        const win = st.p > 0;
        return ctx.finish(win, win ? `De tijd was om en jij had de bovenhand.` : `De tijd was om en ${o.opp.name} had de bovenhand.`);
      }
    },
    anim() {
      const sh = st.shake * 0.02 + (ctx.RM ? 0 : Math.sin(ctx.time * 40) * 0.004);
      pivot.rotation.z = -st.p * 1.2 + sh;
    },
    camera() {
      cam.fov = ctx.W < ctx.H ? 62 : 48; cam.updateProjectionMatrix();
      cam.position.set(0.62, 0.5, 0.82);
      cam.lookAt(0, 0.14, -0.05);
    },
    press() {
      if (st.t < 1.2) return;
      st.taps++;
      const z = o.zat(), pow = 0.042 * (1 - 0.3 * z / 100) * (o.bribe ? 1.2 : 1);
      if (st.ring) {
        const d = Math.abs(st.ring.r - 0.45);
        if (d < (o.expert ? 0.06 : 0.09)) {
          st.p += 0.22; st.ring = null; st.nextRing = rnd(2.5, 4); st.shake = 1;
          const b = o.expert ? 20 : 10; o.onBonus(b); ctx.pop(`Krachtstoot! +${b}`, '#ffd27a'); ctx.sfx('hit');
          return;
        }
      }
      st.p += pow; st.shake = Math.max(st.shake, 0.4);
    },
    pointer(type) { if (type === 'down') this.press(); },
    key(code, down) { if (down && (code === 'Space' || code === 'Enter')) this.press(); },
    hud(cx, W, H, s) {
      const fs = s(15);
      const left = Math.max(0, st.dur - Math.max(0, st.t - 1.2));
      hudPill(cx, st.t < 1.2 ? 'Klaar… af!' : `Nog ${Math.ceil(left)} s`, W / 2, s(24), fs);
      // balans
      const bw = Math.min(W * 0.7, s(360)), bx = W / 2 - bw / 2, by = s(52), bh = s(14);
      cx.fillStyle = 'rgba(7,22,56,.85)'; cx.beginPath(); cx.roundRect(bx - s(6), by - s(6), bw + s(12), bh + s(12), s(8)); cx.fill();
      cx.fillStyle = tint(o.opp.cols); cx.fillRect(bx, by, bw / 2, bh);
      cx.fillStyle = tint(o.me.cols); cx.fillRect(bx + bw / 2, by, bw / 2, bh);
      const mx = bx + bw / 2 + st.p * bw / 2;
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(mx, by + bh / 2, s(10), 0, 7); cx.fill();
      hudText(cx, o.opp.name, bx, by + bh + s(16), s(11), '#ffffff', 'left');
      hudText(cx, 'Jij', bx + bw, by + bh + s(16), s(11), '#ffffff', 'right');
      // krachtring
      const rx = W / 2, ry = H * 0.62, R = Math.min(W, H) * 0.16;
      if (st.ring) {
        cx.strokeStyle = 'rgba(255,210,122,.9)'; cx.lineWidth = s(4);
        cx.beginPath(); cx.arc(rx, ry, R * 0.45, 0, 7); cx.stroke();
        cx.strokeStyle = '#fff'; cx.lineWidth = s(3);
        cx.beginPath(); cx.arc(rx, ry, R * st.ring.r, 0, 7); cx.stroke();
        hudText(cx, 'Tik als de ringen samenvallen!', rx, ry + R + s(18), s(13), '#ffd27a');
      }
      if (st.taps < 6 && st.t > 1.2) hudPill(cx, ctx.touch ? 'Tik zo snel je kan' : 'Druk zo snel je kan op spatie of klik', W / 2, H - s(26), s(13));
    },
  };
}

/* =====================================================================
   Belfort-race: 366 treden
   ===================================================================== */
function belfort(ctx) {
  const {scene, cam, o} = ctx;
  room(ctx, {noRoom: true, bg: '#120e14'});
  const N = 366, RISE = 0.19, DA = (Math.PI * 2) / 24, R0 = 0.4, R1 = 1.45;
  const stoneT = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#8a7c66'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 * 16; x < w; x += 32) {
      const v = 110 + Math.floor(Math.random() * 40); g.fillStyle = `rgb(${v},${v - 8},${v - 24})`; g.fillRect(x + 1, y + 1, 30, 14);
    }
  }, true);
  stoneT.repeat.set(10, 60);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, N * RISE + 6, 24, 1, true), new THREE.MeshLambertMaterial({map: stoneT, side: THREE.BackSide, color: '#b8a888'}));
  wall.position.y = (N * RISE) / 2;
  scene.add(wall);
  const coreT = stoneT.clone(); coreT.needsUpdate = true; coreT.repeat.set(3, 60);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, N * RISE + 6, 16), new THREE.MeshLambertMaterial({color: '#8a7a62', map: coreT}));
  core.position.y = (N * RISE) / 2;
  scene.add(core);
  const stepGeo = new THREE.BoxGeometry(R1 - R0, 0.08, 0.42);
  const steps = new THREE.InstancedMesh(stepGeo, new THREE.MeshLambertMaterial({color: '#a39276'}), N);
  const ob = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = i * DA;
    ob.position.set(Math.cos(a) * (R0 + R1) / 2, i * RISE, Math.sin(a) * (R0 + R1) / 2);
    ob.rotation.set(0, -a, 0);
    ob.updateMatrix(); steps.setMatrixAt(i, ob.matrix);
  }
  scene.add(steps);
  // smalle raampjes met licht van buiten
  for (let i = 8; i < N; i += 23) {
    const a = i * DA + 0.3, w = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.7), basic('#7fa0ff'));
    w.position.set(Math.cos(a) * 1.53, i * RISE + 1.2, Math.sin(a) * 1.53);
    w.lookAt(0, w.position.y, 0);
    scene.add(w);
  }
  for (let i = 0; i < N; i += 30) {
    const a = i * DA + 1.2, t = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), basic('#ffb85a'));
    t.position.set(Math.cos(a) * 1.48, i * RISE + 1.5, Math.sin(a) * 1.48);
    scene.add(t);
    const pl = new THREE.PointLight('#ffb060', 4, 5, 1.5); pl.position.copy(t.position); scene.add(pl);
  }
  const torch = new THREE.PointLight('#ffd8a0', 2.2, 4, 1.4);
  scene.add(torch);
  // de klokken bovenaan
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.4, 16, 1, true), lam('#c9a24a', {side: THREE.DoubleSide}));
    const a = i * 1.25;
    b.position.set(Math.cos(a) * 0.9, N * RISE + 2.2, Math.sin(a) * 0.9);
    scene.add(b);
  }
  const oppSpr = charSprite(o.oppImg, 1.7);
  scene.add(oppSpr);
  const st = {me: o.bribe ? 30 : 0, show: o.bribe ? 30 : 0, op: o.ob ? 30 : 0, last: null, lock: 0, streak: 0, t: 0, pause: 0, go: 1.5};
  const rate = (15 + 6 * o.opp.stack + 0.4 * o.hour) * (o.expert ? 1.2 : 1);
  const pos = (s, r) => { const a = s * DA; return new THREE.Vector3(Math.cos(a) * r, s * RISE, Math.sin(a) * r); };
  function tapSide(side) {
    if (st.go > 0 || st.lock > 0) return;
    const z = o.zat();
    const wobble = z > 40 && Math.random() < 0.05 * (z - 40) / 60;
    if (side === st.last || wobble) {
      st.lock = 0.5; st.streak = 0; ctx.pop(wobble ? 'Duizelig… gestruikeld!' : 'Gestruikeld!', '#ff6b81'); ctx.sfx('miss');
      st.last = null; return;
    }
    st.last = side; st.me = Math.min(N, st.me + 3); st.streak++;
    if (st.streak % 20 === 0) { o.onBonus(5); ctx.pop(`Mooi ritme! +5`, '#ffd27a'); }
    ctx.sfx('step');
    if (st.me >= N) {
      const fast = st.t - 1.5;
      if (fast < 16) { const b = o.expert ? 30 : 15; o.onBonus(b); }
      ctx.finish(true, `Als eerste bovenaan het Belfort, ${N} treden in ${fast.toFixed(1)} seconden. ${o.opp.name} hijgt nog ergens onder je.`);
    }
  }
  return {
    update(dt) {
      st.t += dt;
      if (st.go > 0) { st.go -= dt; return; }
      st.lock = Math.max(0, st.lock - dt);
      if (st.pause > 0) st.pause -= dt;
      else {
        st.op += rate * dt * (0.85 + 0.3 * Math.sin(st.t * 2.3));
        if (Math.random() < dt * 0.12) { st.pause = 0.6; ctx.pop(`${o.opp.name} hijgt even`, '#8fd0f2'); }
      }
      if (st.op >= N) ctx.finish(false, `${o.opp.name} stond als eerste bij de klokken. Jij was op trede ${Math.floor(st.me)}.`);
    },
    anim(dt) {
      st.show += (st.me - st.show) * Math.min(1, dt * 10);
      const opPos = pos(st.op, 0.95);
      oppSpr.position.copy(opPos); oppSpr.position.y += 0.04;
      oppSpr.visible = Math.abs(st.op - st.show) < 40;
    },
    camera() {
      cam.fov = ctx.W < ctx.H ? 75 : 65; cam.updateProjectionMatrix();
      const p = pos(st.show - 3, 1.22); p.y += 1.3 + (ctx.RM ? 0 : Math.abs(Math.sin(st.show * 0.9)) * 0.04);
      const look = pos(st.show + 6, 0.8); look.y += 0.35;
      cam.position.copy(p); cam.lookAt(look);
      torch.position.copy(p);
    },
    pointer(type, x) { if (type === 'down') tapSide(x < ctx.W / 2 ? 'L' : 'R'); },
    key(code, down) {
      if (!down) return;
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyQ') tapSide('L');
      else if (code === 'ArrowRight' || code === 'KeyD') tapSide('R');
    },
    hud(cx, W, H, s) {
      const fs = s(15);
      hudPill(cx, st.go > 0 ? 'Klaar… af!' : `Trede ${Math.floor(st.me)} van ${N}`, W / 2, s(24), fs);
      // twee voortgangsbalken
      const bh = H * 0.55, by = H * 0.2, bw = s(14);
      [[s(24), st.me, tint(o.me.cols), 'Jij'], [s(64), st.op, tint(o.opp.cols), o.opp.name.split(' ').pop().slice(0, 7)]].forEach(([x, v, c, n]) => {
        cx.fillStyle = 'rgba(7,22,56,.85)'; cx.beginPath(); cx.roundRect(x - s(5), by - s(5), bw + s(10), bh + s(10), s(7)); cx.fill();
        cx.fillStyle = c; const f = clamp(v / N, 0, 1); cx.fillRect(x, by + bh * (1 - f), bw, bh * f);
        hudText(cx, n, x + bw / 2, by + bh + s(18), s(10), '#ffffff');
      });
      // tikzones
      const a = st.last === 'L' ? 0.08 : 0.2, b = st.last === 'R' ? 0.08 : 0.2;
      cx.fillStyle = `rgba(255,255,255,${a})`; cx.beginPath(); cx.roundRect(W * 0.18, H - s(78), W * 0.3, s(52), s(12)); cx.fill();
      cx.fillStyle = `rgba(255,255,255,${b})`; cx.beginPath(); cx.roundRect(W * 0.52, H - s(78), W * 0.3, s(52), s(12)); cx.fill();
      hudText(cx, ctx.touch ? 'links' : '← links', W * 0.33, H - s(52), s(15), st.last === 'L' ? '#8a90b0' : '#ffffff');
      hudText(cx, ctx.touch ? 'rechts' : 'rechts →', W * 0.67, H - s(52), s(15), st.last === 'R' ? '#8a90b0' : '#ffffff');
      if (st.me < 20) hudText(cx, 'Om beurten links en rechts. Twee keer dezelfde kant is struikelen.', W / 2, H - s(96), s(13), '#ffd27a');
    },
  };
}

const GAMES3 = {pong, flip, slide, arm, belfort};
export const KINDS = Object.keys(GAMES3);

export function createDuel(kind, o, renderer) {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, 1, 0.02, 200);
  const ctx = {
    scene, cam, o, W: 1, H: 1, time: 0, pops: [], ended: false, endT: 0, win: false, msg: '', touch: !!o.touch, RM: !!o.RM,
    say: (t, c) => ctx.pops.push({txt: t, col: c || '#fff', a: -0.6}),
    pop: (t, c) => ctx.pops.push({txt: t, col: c || '#fff', a: 0}),
    sfx: (n) => o.sfx && o.sfx(n),
    finish(win, msg) { if (ctx.ended) return; ctx.ended = true; ctx.win = win; ctx.msg = msg; ctx.endT = 1.8; o.sfx && o.sfx(win ? 'win' : 'lose'); },
    toScreen(v) { const p = v.clone().project(cam); return {x: (p.x + 1) / 2 * ctx.W, y: (1 - p.y) / 2 * ctx.H}; },
  };
  const game = GAMES3[kind](ctx);
  let sent = false;
  return {
    resize(w, h) { ctx.W = w; ctx.H = h; cam.aspect = w / h; cam.updateProjectionMatrix(); },
    frame(dt) {
      ctx.time += dt;
      for (const p of ctx.pops) p.a += dt;
      ctx.pops = ctx.pops.filter(p => p.a < 1.4);
      if (ctx.ended) {
        ctx.endT -= dt;
        if (ctx.endT <= 0 && !sent) { sent = true; o.onEnd(ctx.win, ctx.msg); return; }
      } else game.update(dt);
      if (game.anim) game.anim(dt);
      game.camera(dt);
      const z = o.zat();
      if (z > 30 && !ctx.RM) {
        const a = (z - 30) / 70;
        cam.rotateZ(Math.sin(ctx.time * 0.9) * a * 0.035);
        cam.rotateY(Math.sin(ctx.time * 0.7) * a * 0.02);
      }
      renderer.render(scene, cam);
    },
    hud(cx, W, H) {
      const k = clamp(Math.min(W, H) / 520, 0.8, 1.35), s = v => v * k;
      game.hud(cx, W, H, s);
      ctx.pops.forEach((p, i) => {
        if (p.a < 0) return;
        const y = H * 0.3 - p.a * s(30) - i * s(4);
        cx.globalAlpha = clamp(1.4 - p.a, 0, 1);
        hudText(cx, p.txt, W / 2, y, s(20), p.col);
        cx.globalAlpha = 1;
      });
      if (ctx.ended) {
        cx.fillStyle = 'rgba(4,12,34,.35)'; cx.fillRect(0, 0, W, H);
        hudText(cx, ctx.win ? 'Gewonnen!' : 'Verloren', W / 2, H * 0.45, s(40), ctx.win ? '#ffd27a' : '#ff6b81');
      }
    },
    pointer(t, x, y) { if (!ctx.ended && game.pointer) game.pointer(t, x, y); },
    key(c, d) { if (!ctx.ended && game.key) game.key(c, d); },
    dispose() { disposeTree(scene); },
  };
}
void signTex;
