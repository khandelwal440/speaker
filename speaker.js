// Procedural pro-audio woofer in three.js: cast basket, ribbed cone, surround,
// dust cap, chrome/orange magnet stack. Pumps to a beat, explodes on scroll.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const ORANGE = 0xff6a13;

function coneTexture() {
  // concentric grooves + faint radial fibres, used as bump & roughness
  const s = 512, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1400; i++) {
    const a = Math.random() * Math.PI * 2, r0 = Math.random() * s * .5;
    g.strokeStyle = `rgba(${Math.random() > .5 ? 255 : 0},${Math.random() > .5 ? 255 : 0},${Math.random() > .5 ? 255 : 0},.05)`;
    g.beginPath(); g.moveTo(s / 2 + Math.cos(a) * r0 * .3, s / 2 + Math.sin(a) * r0 * .3);
    g.lineTo(s / 2 + Math.cos(a) * r0, s / 2 + Math.sin(a) * r0); g.stroke();
  }
  // Lathe UVs: u = around, v = along profile -> draw horizontal bands for rings
  const c2 = document.createElement('canvas'); c2.width = 64; c2.height = 512;
  const g2 = c2.getContext('2d'); g2.fillStyle = '#7a7a7a'; g2.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 22) { g2.fillStyle = '#c8c8c8'; g2.fillRect(0, y, 64, 5); g2.fillStyle = '#3a3a3a'; g2.fillRect(0, y + 5, 64, 3); }
  const t = new THREE.CanvasTexture(c2); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 1);
  return t;
}

function lathe(points, mat, seg = 96) {
  return new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
}

export function createSpeaker(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  camera.position.set(0, 0, 6.4);

  // lights: warm key, orange rim from behind, cool fill
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 4, 5); scene.add(key);
  const rim = new THREE.PointLight(ORANGE, 40, 12); rim.position.set(-2.5, 1.5, -2.5); scene.add(rim);
  const rim2 = new THREE.PointLight(ORANGE, 22, 10); rim2.position.set(2.8, -2, -1.5); scene.add(rim2);
  scene.add(new THREE.AmbientLight(0x404050, .6));

  // materials
  const M = {
    cast: new THREE.MeshStandardMaterial({ color: 0x141416, metalness: .55, roughness: .42 }),
    cone: new THREE.MeshStandardMaterial({ color: 0x0e0e10, metalness: .05, roughness: .78, side: THREE.DoubleSide }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x111113, metalness: 0, roughness: .55, side: THREE.DoubleSide }),
    cap: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, metalness: .2, roughness: .32 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd9dbe0, metalness: 1, roughness: .16 }),
    brushed: new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: .34 }),
    magnet: new THREE.MeshStandardMaterial({ color: 0x1b1b1d, metalness: .35, roughness: .5 }),
    orange: new THREE.MeshStandardMaterial({ color: ORANGE, metalness: .4, roughness: .3, emissive: ORANGE, emissiveIntensity: .35 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xc8742b, metalness: 1, roughness: .3 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd11a1a, roughness: .35, metalness: .2 }),
  };
  const grooves = coneTexture();
  M.cone.bumpMap = grooves; M.cone.bumpScale = 2.2;

  // Driver axis = +Y in lathe space; rotate whole thing so +Y faces camera (+Z)
  const driver = new THREE.Group();
  const body = new THREE.Group(); body.rotation.x = Math.PI / 2; driver.add(body);
  const parts = {}; // name -> { obj, explode: offset along axis (negative = back) }
  const add = (name, obj, explode) => { const g = new THREE.Group(); g.add(obj); body.add(g); parts[name] = { obj: g, explode, base: g.position.y }; return g; };

  // --- front gasket ring with bolt holes
  const frame = new THREE.Group();
  frame.add(lathe([[1.0, .0], [1.12, .0], [1.12, -.06], [.98, -.06], [.98, 0]], M.cast));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8;
    const h = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .065, 16), M.chrome);
    h.position.set(Math.cos(a) * 1.06, -.03, Math.sin(a) * 1.06); frame.add(h);
  }
  // basket ribs: tapered spokes from front ring to rear plate
  const ribGeo = new THREE.BoxGeometry(.07, .05, 1);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const p0 = new THREE.Vector3(Math.cos(a) * .97, -.06, Math.sin(a) * .97);
    const p1 = new THREE.Vector3(Math.cos(a) * .5, -.74, Math.sin(a) * .5);
    const rib = new THREE.Mesh(ribGeo, M.cast);
    rib.position.copy(p0).add(p1).multiplyScalar(.5);
    rib.scale.z = p0.distanceTo(p1);
    rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p1.clone().sub(p0).normalize());
    frame.add(rib);
  }
  frame.add(lathe([[.5, -.72], [.62, -.72], [.62, -.78], [.42, -.78], [.42, -.74]], M.cast)); // rear flange
  // terminal block
  const term = new THREE.Group();
  const tb = new THREE.Mesh(new THREE.BoxGeometry(.2, .1, .08), M.cast); term.add(tb);
  [-.05, .05].forEach((x, i) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .12, 12), i ? M.red : M.chrome); p.rotation.x = Math.PI / 2; p.position.set(x, 0, .07); term.add(p); });
  term.position.set(0, -.5, .7); frame.add(term);
  add('Basket', frame, -0.0);

  // --- surround (half roll)
  const sur = []; for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI; sur.push([.9 + Math.cos(t) * .08, Math.sin(t) * .06 - .02]); }
  add('Surround', lathe(sur, M.rubber), .55);

  // --- cone: slightly curved (curvilinear) profile
  const cone = []; for (let i = 0; i <= 24; i++) { const t = i / 24; cone.push([.82 - t * .54, -.02 - Math.pow(t, .8) * .5]); }
  const coneMesh = lathe(cone.reverse(), M.cone);
  add('Cone', coneMesh, .95);

  // --- dust cap
  const capMesh = new THREE.Mesh(new THREE.SphereGeometry(.34, 64, 24, 0, Math.PI * 2, 0, .9), M.cap);
  capMesh.position.y = -.71;
  add('Dust cap', capMesh, 1.45);

  // --- voice coil former (copper) + spider
  const vc = new THREE.Group();
  vc.add(lathe([[.2, -.48], [.205, -.48], [.205, -.86], [.2, -.86]], M.copper, 64));
  const spider = []; for (let i = 0; i <= 30; i++) { const t = i / 30; spider.push([.22 + t * .3, -.6 + Math.sin(t * Math.PI * 7) * .012]); }
  vc.add(lathe(spider, new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: .9, side: THREE.DoubleSide }), 64));
  add('Voice coil', vc, .35);

  // --- motor: top plate (chrome), magnet, orange accent, back plate, vent
  const motor = new THREE.Group();
  motor.add(lathe([[.21, -.78], [.6, -.78], [.6, -.86], [.21, -.86]], M.brushed));
  motor.add(lathe([[.23, -.86], [.66, -.86], [.67, -.87], [.67, -1.07], [.66, -1.08], [.23, -1.08]], M.magnet));
  motor.add(lathe([[.665, -.94], [.69, -.94], [.69, -.99], [.665, -.99]], M.orange));
  motor.add(lathe([[.1, -1.08], [.62, -1.08], [.62, -1.16], [.58, -1.2], [.1, -1.2]], M.chrome));
  motor.add(lathe([[.06, -1.2], [.1, -1.2], [.1, -.8], [.06, -.8]], M.magnet, 48)); // pole vent
  add('Magnet', motor, -.7);

  driver.rotation.set(-.32, .55, 0);
  scene.add(driver);

  // sound-wave rings that fire on each beat
  const rings = [];
  const ringMat = new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 96), ringMat.clone());
    r.userData.t = 1; driver.add(r); rings.push(r);
  }
  let ringIdx = 0;
  const fireRing = (strength = 1) => { const r = rings[ringIdx++ % rings.length]; r.userData.t = 0; r.userData.s = strength; };

  // soft orange floor glow
  const glow = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uI: { value: .5 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform float uI;void main(){float d=distance(v,vec2(.5));gl_FragColor=vec4(1.,.42,.07,1.)*smoothstep(.5,0.,d)*uI*.35;}',
  }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = -1.55; scene.add(glow);

  // ---------- state driven from outside ----------
  const state = {
    explode: 0,        // 0..1
    pose: { x: 0, y: 0, s: 1, rx: -.32, ry: .55 }, // screen offset / scale / base rotation
    mouse: { x: 0, y: 0 },
    level: 0,          // external audio level 0..1 (when user turns sound on)
    audioDriven: false,
    bpm: 118,
    beatCb: null,
  };

  // labels: world position of each part's front-most centre
  const labelAnchors = {
    'Dust cap': new THREE.Vector3(0, -.38, 0), 'Cone': new THREE.Vector3(.58, -.2, 0), 'Surround': new THREE.Vector3(-.92, .02, 0),
    'Voice coil': new THREE.Vector3(.2, -.66, 0), 'Basket': new THREE.Vector3(.0, -.36, -.82), 'Magnet': new THREE.Vector3(-.67, -.97, 0),
  };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.position.z = w / h < .8 ? 9.2 : 6.4;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  const clock = new THREE.Clock();
  let lastBeat = -1, env = 0, rotY = 0, rotX = 0, visible = true;
  const tmp = new THREE.Vector3();

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    if (!visible) { // keep the beat clock running for the other scenes
      const beat = Math.floor(t * state.bpm / 60);
      if (beat !== lastBeat) { lastBeat = beat; state.beatCb && state.beatCb(beat % 4 === 2 ? .75 : 1); }
      return;
    }

    // excursion envelope: either internal 4-on-the-floor kick, or the real audio level
    let ex;
    if (state.audioDriven) { ex = state.level; }
    else {
      const beat = Math.floor(t * state.bpm / 60);
      if (beat !== lastBeat) { lastBeat = beat; env = beat % 4 === 2 ? .75 : 1; fireRing(env); state.beatCb && state.beatCb(env); }
      env *= Math.pow(.0009, dt); ex = env;
    }
    const k = 1 - state.explode * .7;
    const push = ex * .085 * k;

    for (const [name, p] of Object.entries(parts)) {
      let y = p.explode * state.explode * 1.05;
      if (name === 'Cone' || name === 'Dust cap' || name === 'Voice coil') y += push;
      if (name === 'Surround') { p.obj.scale.y = 1 + ex * .5 * k; }
      p.obj.position.y = y;
    }

    // rings travel forward (+y in body space -> toward camera)
    for (const r of rings) {
      if (r.userData.t >= 1) { r.material.opacity = 0; continue; }
      r.userData.t += dt * .9;
      const u = r.userData.t;
      r.position.z = .05 + u * 2.2; r.scale.setScalar(.85 + u * 1.6);
      r.material.opacity = (1 - u) * .55 * r.userData.s * (1 - state.explode);
    }
    glow.material.uniforms.uI.value = .45 + ex * .8;

    // pose + mouse parallax + idle sway
    const P = state.pose;
    rotY += ((P.ry + state.mouse.x * .35 + Math.sin(t * .4) * .08) - rotY) * .06;
    rotX += ((P.rx + state.mouse.y * .22) - rotX) * .06;
    driver.rotation.set(rotX, rotY, 0);
    driver.position.set(P.x, P.y, 0);
    driver.scale.setScalar(P.s);
    glow.position.x = P.x; glow.position.y = P.y - 1.55 * P.s; glow.scale.setScalar(P.s);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);

  function project(name) {
    const p = parts[name]; if (!p) return null;
    tmp.copy(labelAnchors[name]); p.obj.localToWorld(tmp);
    tmp.project(camera);
    return { x: (tmp.x * .5 + .5) * canvas.clientWidth, y: (-tmp.y * .5 + .5) * canvas.clientHeight };
  }

  return { state, project, partNames: Object.keys(labelAnchors), setVisible: v => { visible = v; } };
}
