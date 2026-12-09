// 3D amplifier rack: each amp slides into the rack as you scroll; hovering a row
// in the power list pulls that amp out like a drawer. Front LEDs pump to the beat.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { stage, bus } from './stage.js';

// crop sizes from tools/crop.js -> front-panel aspect
const UNITS = [
  { id: 'pa-16000', a: 332 / 165 }, { id: 'vt-12002', a: 310 / 105 }, { id: 'vt-412', a: 325 / 145 },
  { id: 'g-series', a: 340 / 100 }, { id: 'aarow-1', a: 375 / 104 },
];
const W = 4.2, D = 2.6;

export function initRack(canvas) {
  const { scene, camera, renderer, onFrame, onResize } = stage(canvas, { fov: 30 });
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 6, 8); scene.add(key);
  const rim = new THREE.PointLight(0xff6a13, 60, 20); rim.position.set(-4, 3, -3); scene.add(rim);

  const metal = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, metalness: .7, roughness: .38 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdadde2, metalness: 1, roughness: .18 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff6a13, emissive: 0xff6a13, emissiveIntensity: 1 });

  const root = new THREE.Group(); scene.add(root);
  const total = UNITS.reduce((s, u) => s + W / u.a, 0) + (UNITS.length - 1) * .06;

  // rack posts + caps
  const postGeo = new THREE.BoxGeometry(.22, total + .5, D + .3);
  [-1, 1].forEach(s => {
    const post = new THREE.Mesh(postGeo, metal); post.position.set(s * (W / 2 + .13), 0, 0); root.add(post);
    for (let y = -total / 2; y < total / 2; y += .3) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .02, 8), chrome);
      hole.rotation.x = Math.PI / 2; hole.position.set(s * (W / 2 + .13), y, D / 2 + .16); root.add(hole);
    }
  });
  [-1, 1].forEach(s => { const cap = new THREE.Mesh(new THREE.BoxGeometry(W + .5, .14, D + .3), metal); cap.position.y = s * (total / 2 + .3); root.add(cap); });

  const loader = new THREE.TextureLoader();
  let y = total / 2;
  const units = UNITS.map((u, k) => {
    const h = W / u.a; y -= h / 2;
    const tex = loader.load(`assets/p/${u.id}.webp`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const front = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .45, metalness: .3, roughness: .45 });
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(W, h, D), [metal, metal, metal, metal, front, metal]);
    g.add(box);
    // rack ears with chrome handles
    [-1, 1].forEach(s => {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(.16, .03, 8, 20, Math.PI), chrome);
      handle.rotation.z = s * Math.PI / 2; handle.position.set(s * (W / 2 - .08), 0, D / 2 + .02); g.add(handle);
    });
    // LED strip
    const led = new THREE.Mesh(new THREE.BoxGeometry(W * .5, .025, .02), orange.clone());
    led.position.set(0, h / 2 - .05, D / 2 + .012); g.add(led);
    g.userData = { id: u.id, y, k, pull: 0, led };
    g.position.y = y; root.add(g);
    y -= h / 2 + .06;
    return g;
  });

  const state = { p: 0, hot: null, mx: 0, my: 0 };
  addEventListener('pointermove', e => { state.mx = e.clientX / innerWidth - .5; state.my = e.clientY / innerHeight - .5; }, { passive: true });

  onResize((w, h) => {
    const narrow = w / h < .9;
    camera.position.set(narrow ? 3.5 : 6.2, 2.6, narrow ? 17 : 14.5);
  });

  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  onFrame((dt, t) => {
    for (const g of units) {
      const { k, led } = g.userData;
      const e = ease(state.p * (units.length + 1) - k);
      const pull = g.userData.pull += (((state.hot === g.userData.id) ? 1 : 0) - g.userData.pull) * .12;
      g.position.set((1 - e) * (k % 2 ? 5 : -5), g.userData.y + (1 - e) * 2, (1 - e) * 7 + pull * 1.6);
      g.rotation.set((1 - e) * .5, (1 - e) * (k % 2 ? -1 : 1) * 1.1, 0);
      led.material.emissiveIntensity = .4 + bus.env * 2.2 * e + pull;
      led.scale.x = .3 + (bus.audio ? bus.level : bus.env) * .7 * (1 + Math.sin(k * 2.1 + t * 3) * .2);
    }
    root.rotation.y += ((-.38 + state.mx * .5) - root.rotation.y) * .05;
    root.rotation.x += ((state.my * .15) - root.rotation.x) * .05;
    camera.lookAt(0, 0, 0);
  });
  return state;
}
