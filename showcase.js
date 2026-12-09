// Pinned product showcase: three hero products modelled in 3D (compression driver,
// microphone, VT 260 processor). Scrolling spins the current one out and the next in.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { stage, bus } from './stage.js';

const V = (x, y) => new THREE.Vector2(x, y);
const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(([x, y]) => V(x, y)), seg);

function makeMats() {
  return {
    anod: new THREE.MeshPhysicalMaterial({ color: 0x141416, metalness: .7, roughness: .32, clearcoat: .7, clearcoatRoughness: .2 }),
    matte: new THREE.MeshPhysicalMaterial({ color: 0x1a1a1c, metalness: .5, roughness: .55, clearcoat: .4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc4c8ce, metalness: 1, roughness: .22 }),
    alu: new THREE.MeshStandardMaterial({ color: 0xd8dbe0, metalness: 1, roughness: .38 }),
    ferrite: new THREE.MeshStandardMaterial({ color: 0x2c2c2f, metalness: .15, roughness: .85 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xff6a13, emissive: 0xff5a0a, emissiveIntensity: .55, metalness: .4, roughness: .3 }),
    hole: new THREE.MeshBasicMaterial({ color: 0x020202 }),
  };
}

function labelTex(draw, w = 1024, h = 1024) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const run = () => { draw(cv.getContext('2d'), w, h); t.needsUpdate = true; };
  run(); document.fonts.ready.then(run);
  t.redraw = run;
  return t;
}

function compressionDriver(M) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(lathe([[0, 1.56], [.5, 1.55], [.82, 1.48], [.97, 1.32], [1.0, 1.12], [1.0, .96], [0, .96]]), M.anod));
  const ring = (r, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 96), m); c.position.y = y; g.add(c); return c; };
  ring(1.13, .08, .91, M.steel);
  ring(1.1, .42, .66, M.ferrite);
  ring(1.104, .05, .66, M.orange);
  ring(1.13, .08, .41, M.steel);
  g.add(new THREE.Mesh(lathe([[1.0, .37], [.96, .22], [.66, .06], [.48, -.1], [.44, -.34], [0, -.34]]), M.alu));
  ring(.78, .07, -.38, M.alu);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .09, 20), M.anod);
    const a = i * Math.PI / 2 + Math.PI / 4; b.position.set(Math.cos(a) * .62, -.36, Math.sin(a) * .62); g.add(b);
  }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(.3, 48), M.hole); hole.rotation.x = Math.PI / 2; hole.position.y = -.42; g.add(hole);
  // badge on the back cap
  const badge = labelTex((c, w, h) => {
    c.clearRect(0, 0, w, h);
    const r = w / 2; c.fillStyle = '#121214'; c.beginPath(); c.arc(r, r, r, 0, 7); c.fill();
    c.strokeStyle = '#ff6a13'; c.lineWidth = 14; c.beginPath(); c.arc(r, r, r * .9, 0, 7); c.stroke();
    c.textAlign = 'center'; c.fillStyle = '#ff6a13'; c.font = '700 64px Unbounded, sans-serif'; c.fillText('VORTECH', r, r - 120);
    c.fillStyle = '#fff'; c.font = '800 170px Unbounded, sans-serif'; c.fillText('M 500', r, r + 70);
    c.fillStyle = '#9a968f'; c.font = '600 46px Unbounded, sans-serif'; c.fillText('MARCOS · 128 dB', r, r + 180);
  });
  const lbl = new THREE.Mesh(new THREE.CircleGeometry(.62, 64), new THREE.MeshStandardMaterial({ map: badge, metalness: .3, roughness: .4, transparent: true }));
  lbl.rotation.x = -Math.PI / 2; lbl.position.y = 1.565; g.add(lbl);
  g.position.y = -.55;
  const w = new THREE.Group(); w.add(g); w.rotation.set(.55, 0, -.25);
  return w;
}

function microphone(M) {
  const g = new THREE.Group();
  // perforated grille: canvas hole pattern as an alpha map
  const mesh = labelTex((c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#000';
    const s = 16;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      c.beginPath(); c.arc(x + (y / s % 2) * s / 2 + s / 2, y + s / 2, s * .36, 0, 7); c.fill();
    }
  }, 512, 512);
  mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping; mesh.repeat.set(10, 6); mesh.colorSpace = THREE.NoColorSpace;
  const grille = new THREE.Mesh(new THREE.SphereGeometry(.56, 96, 64, 0, Math.PI * 2, 0, Math.PI * .72),
    new THREE.MeshStandardMaterial({ color: 0xd4d7dc, metalness: 1, roughness: .28, alphaMap: mesh, alphaTest: .5, side: THREE.DoubleSide }));
  grille.position.y = 1.12; g.add(grille);
  const foam = new THREE.Mesh(new THREE.SphereGeometry(.5, 48, 32), new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 1 }));
  foam.position.y = 1.12; g.add(foam);
  const tor = (r, t, y, m) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 16, 96), m); o.rotation.x = Math.PI / 2; o.position.y = y; g.add(o); };
  tor(.45, .05, .73, M.steel);
  tor(.415, .022, .62, M.orange);
  g.add(new THREE.Mesh(lathe([[.43, .72], [.41, .5], [.33, -.4], [.255, -1.35], [.265, -1.42], [.265, -1.5], [0, -1.5]]), M.matte));
  const xlr = new THREE.Mesh(new THREE.CylinderGeometry(.23, .23, .14, 48), M.steel); xlr.position.y = -1.57; g.add(xlr);
  // little VT badge
  const badge = labelTex((c, w, h) => {
    c.fillStyle = '#1a1a1c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ff6a13'; c.font = '800 150px Unbounded, sans-serif'; c.textAlign = 'center'; c.fillText('VT-660', w / 2, h / 2 + 50);
  }, 1024, 256);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(.385, .37, .22, 64, 1, true, -.5, 1), new THREE.MeshStandardMaterial({ map: badge, metalness: .5, roughness: .4 }));
  plate.position.y = .3; g.add(plate);
  const w = new THREE.Group(); w.add(g); w.rotation.set(.15, 0, -.42); w.scale.setScalar(.95);
  return w;
}

function processor(M) {
  const g = new THREE.Group();
  const W = 3.4, H = .38, D = 1.7;
  let meters = new Array(8).fill(0);
  const face = labelTex((c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2a2d'); gr.addColorStop(1, '#151517');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ff6a13'; c.font = '800 64px Unbounded, sans-serif'; c.fillText('VORTECH', 70, 120);
    c.fillStyle = '#9a968f'; c.font = '600 24px Unbounded, sans-serif'; c.fillText('VT 260 · 2 IN / 6 OUT DIGITAL PROCESSOR', 70, 170);
    // LCD
    c.fillStyle = '#1b0d02'; c.fillRect(620, 50, 420, 140);
    c.fillStyle = '#ffa04a'; c.font = '600 34px monospace'; c.fillText('PRESET 01', 645, 105); c.fillText('SR-LIVE  ▶', 645, 160);
    // meters
    for (let i = 0; i < 8; i++) {
      const x = 1110 + i * 52;
      for (let k = 0; k < 10; k++) {
        const on = k / 10 < meters[i];
        c.fillStyle = on ? (k > 7 ? '#ff3b2f' : k > 5 ? '#ffb02e' : '#ff6a13') : '#2b2b2e';
        c.fillRect(x, 190 - k * 15, 34, 10);
      }
    }
    // buttons
    ['A', 'B', '1', '2', '3', '4', '5', '6'].forEach((t, i) => {
      const x = 1560 + i * 56;
      c.fillStyle = '#0e0e10'; c.fillRect(x, 120, 44, 60);
      c.fillStyle = i < 2 ? '#ff6a13' : '#555'; c.fillRect(x + 14, 100, 16, 8);
      c.fillStyle = '#ccc'; c.font = '600 22px Unbounded'; c.fillText(t, x + 13, 160);
    });
  }, 2048, 229);
  const mats = [M.anod, M.anod, M.anod, M.anod, new THREE.MeshStandardMaterial({ map: face, metalness: .5, roughness: .35 }), M.anod];
  g.add(new THREE.Mesh(new THREE.BoxGeometry(W, H, D), mats));
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(.2, H, .05), M.steel); ear.position.set(s * (W / 2 + .1), 0, D / 2 - .03); g.add(ear);
    for (const yy of [-.1, .1]) { const h = new THREE.Mesh(new THREE.CircleGeometry(.035, 16), M.hole); h.position.set(s * (W / 2 + .1), yy, D / 2 + .001); g.add(h); }
  }
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(.1, .11, .09, 40), M.alu); knob.rotation.x = Math.PI / 2; knob.position.set(1.55, -.02, D / 2 + .04); g.add(knob);
  const w = new THREE.Group(); w.add(g); w.rotation.set(.4, -.55, 0); w.scale.setScalar(.92);
  w.userData.tick = env => {
    meters = meters.map((m, i) => Math.max(m * .86, Math.min(1, env * (.6 + .5 * Math.abs(Math.sin(i * 2.3 + performance.now() / 260))) + Math.random() * .08)));
    face.redraw();
  };
  return w;
}

export function initShowcase(canvas) {
  const S = stage(canvas, { fov: 30, dpr: 1.75 });
  const { scene, camera, renderer, onFrame, onResize } = S;
  renderer.toneMappingExposure = 1.1;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.PointLight(0xff6a13, 30, 12); rim.position.set(-3, 2.5, -2.5); scene.add(rim);
  const rim2 = new THREE.PointLight(0xff9a3c, 14, 10); rim2.position.set(3, -1, -2); scene.add(rim2);

  const M = makeMats();
  const root = new THREE.Group(); scene.add(root);
  const items = [compressionDriver(M), microphone(M), processor(M)];
  items.forEach(o => root.add(o));

  // pedestal: glossy disc with a glowing lip, plus a soft halo behind
  const ped = new THREE.Group(); ped.position.y = -1.55; root.add(ped);
  ped.add(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.0, .14, 96), new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, metalness: .6, roughness: .15, clearcoat: 1 })));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.95, .018, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .42, .06), toneMapped: false }));
  lip.rotation.x = Math.PI / 2; lip.position.y = .07; ped.add(lip);
  const haloTex = labelTex((c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,106,19,.55)'); gr.addColorStop(.4, 'rgba(255,106,19,.12)'); gr.addColorStop(1, 'rgba(255,106,19,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  }, 512, 512);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.z = -2.5; root.add(halo);
  // orbit rings around the product
  const orbit = new THREE.Group(); root.add(orbit);
  [2.25, 2.6].forEach((r, i) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(r, .006, 6, 200, Math.PI * 1.4), new THREE.MeshBasicMaterial({ color: i ? 0x555555 : 0xff6a13, transparent: true, opacity: .8 }));
    o.rotation.set(Math.PI / 2.3, 0, i * 2); orbit.add(o);
  });

  const state = { p: 0, mx: 0, my: 0, drag: 0 };
  let spin = 0, dragV = 0, down = null;
  canvas.addEventListener('pointerdown', e => { down = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (down !== null) { dragV = (e.clientX - down) * .012; down = e.clientX; } });
  canvas.addEventListener('pointerup', () => { down = null; });

  onResize((w, h) => {
    const narrow = w / h < .9;
    root.position.set(narrow ? 0 : 1.35, narrow ? .55 : -.05, 0);
    camera.position.set(0, .6, narrow ? 12.5 : 9.5); camera.lookAt(root.position.x * .35, root.position.y * .6, 0);
    root.scale.setScalar(narrow ? .8 : 1);
  });

  const ease = t => t * t * (3 - 2 * t);
  onFrame((dt, t) => {
    const env = bus.env;
    spin += dt * .35 + dragV; dragV *= .92;
    const f = state.p * 3;
    items.forEach((o, k) => {
      const d = f - (k + .5);
      const e = ease(THREE.MathUtils.clamp((Math.abs(d) - .28) / .3, 0, 1));
      o.visible = e < .999;
      if (!o.visible) return;
      o.position.y = -Math.sign(d) * e * -4.2 + Math.sin(t * 1.2 + k) * .06;
      o.position.x = Math.sign(d) * e * 1.2;
      const s = (1 - e * .6) * (1 + env * .03);
      o.scale.setScalar(s * (k === 1 ? .95 : k === 2 ? .92 : 1));
      o.children[0].rotation.y = (k === 2 ? Math.sin(spin * .8) * .55 + .45 : spin) + d * 2.6 + state.mx * .4;
      o.rotation.x = (k === 0 ? .55 : k === 1 ? .15 : .4) + state.my * .15;
      if (o.userData.tick && Math.abs(d) < .8) o.userData.tick(env);
    });
    orbit.rotation.y = t * .25; orbit.rotation.z = Math.sin(t * .3) * .2;
    lip.material.color.setRGB(1.6 + env * 2, .42 + env * .5, .06);
    halo.scale.setScalar(1 + env * .15);
  });
  return state;
}
