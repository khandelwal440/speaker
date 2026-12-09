// 3D waterfall spectrogram: 64 log-spaced frequency columns x 34 rows of history.
// Front row = now; rows scroll back in time. Camera glides bass -> treble on scroll.
import * as THREE from 'three';
import { stage, bus } from './stage.js';

const COLS = 64, ROWS = 34, GAP = .2, FMIN = 30, FMAX = 17000;
export const colFreq = c => FMIN * Math.pow(FMAX / FMIN, c / (COLS - 1));
const BANDS = [[30, 800], [40, 5000], [500, 17000]];

export function initSpectrum(canvas) {
  const { scene, camera, onFrame } = stage(canvas, { fov: 38, alpha: false });
  scene.background = new THREE.Color(0x0a0a0b);
  scene.fog = new THREE.Fog(0x0a0a0b, 6, 17);

  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, COLS * ROWS);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);

  // reflective-looking floor lines
  const grid = new THREE.GridHelper(40, 80, 0x2a1a10, 0x161618); grid.position.y = -.01; scene.add(grid);

  const hist = new Float32Array(COLS * ROWS);
  const cur = new Float32Array(COLS);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  const cA = new THREE.Color(0x1d1d22), cB = new THREE.Color(0xff6a13), cC = new THREE.Color(0xffd27a);
  const state = { p: 0, band: 0 };
  let acc = 0;

  // which band each column belongs to (a column can sit in two overlapping bands)
  const inBand = (c, b) => { const f = colFreq(c); return f >= BANDS[b][0] && f <= BANDS[b][1]; };

  function sample(t) {
    if (bus.audio && bus.bins) {
      const binHz = bus.sampleRate / bus.fft;
      for (let c = 0; c < COLS; c++) {
        const b = Math.min(bus.bins.length - 1, Math.max(1, Math.round(colFreq(c) / binHz)));
        cur[c] = Math.pow(bus.bins[b] / 255, 2.2) * 1.6;
      }
      return;
    }
    // synthetic: kick in the lows, moving mids, 8th-note hats up top
    const hatPh = (t * 118 / 60 * 2) % 1, hat = Math.exp(-hatPh * 9);
    for (let c = 0; c < COLS; c++) {
      const u = c / (COLS - 1);
      let v = Math.pow(1 - u, .7) * .35;
      v += bus.env * Math.exp(-u * 7) * 1.25;
      v += (Math.sin(u * 22 - t * 2.3) * .5 + .5) * .28 * Math.exp(-Math.pow((u - .45) * 3, 2));
      v += hat * .55 * Math.max(0, (u - .7) / .3);
      v += Math.random() * .07;
      cur[c] = v;
    }
  }

  onFrame((dt, t) => {
    acc += dt;
    if (acc > .045) {
      acc = 0; sample(t);
      hist.copyWithin(COLS, 0, COLS * (ROWS - 1));
      hist.set(cur, 0);
    }
    const x0 = -(COLS - 1) * GAP / 2;
    let i = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++, i++) {
        const v = hist[r * COLS + c], h = .03 + v * 1.35;
        m.makeScale(GAP * .78, h, GAP * .78);
        m.setPosition(x0 + c * GAP, 0, -r * GAP);
        mesh.setMatrixAt(i, m);
        const k = Math.min(1, v * 1.1);
        col.copy(cA).lerp(cB, Math.min(1, Math.pow(k, 1.4) * 1.9));
        if (k > .7) col.lerp(cC, (k - .7) / .3);
        if (!inBand(c, state.band)) col.multiplyScalar(.28);
        col.multiplyScalar(1 - r / ROWS * .55);
        mesh.setColorAt(i, col);
      }
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;

    // camera glides along the frequency axis
    const span = (COLS - 1) * GAP, p = state.p;
    const cx = (-span / 2 + span * (.12 + p * .76)) * .85;
    const narrow = camera.aspect < .8;
    camera.position.set(narrow ? cx * .55 : cx, narrow ? 3.4 : 3.3, narrow ? 6.2 : 6.4);
    camera.lookAt(narrow ? cx * .5 : cx * .8, narrow ? 1.5 : 1.55, -2.6);
    camera.rotation.z += Math.sin(t * .3) * .01;
  });

  return state;
}
