// Studio-render pro woofer in three.js.
// Physically based materials, softbox + rim lighting, real shadows, bloom,
// vignette/grain finish. Pumps to a beat and explodes into parts on scroll.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const ORANGE = 0xff6a13;
const BG = 0x0a0a0b;

/* ---------------- procedural textures ---------------- */
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  return t;
}
// Lathe UVs: u = around the axis, v = along the profile.
// Vertical streaks => radial paper fibres; horizontal lines => concentric machining.
const fibreTex = () => canvasTex(1024, 256, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * w, v = 90 + Math.random() * 80;
    g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(x, Math.random() * h * .3, Math.random() * 1.6 + .4, h * (.4 + Math.random() * .6));
  }
}, [6, 1]);
const brushedTex = () => canvasTex(16, 1024, (g, w, h) => {
  for (let y = 0; y < h; y++) { const v = 105 + Math.random() * 70 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); }
  for (let y = 0; y < h; y += 64 + Math.random() * 60 | 0) { g.fillStyle = 'rgb(40,40,40)'; g.fillRect(0, y, w, 2); }
});

const lathe = (pts, mat, seg = 128) =>
  new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/* ---------------- finishing pass: vignette, fine grain, slight CA ---------------- */
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime;uniform vec2 uRes;varying vec2 vUv;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec2 d=vUv-.5; float r=dot(d,d);
      vec2 off=d*r*.006;
      vec3 c=vec3(texture2D(tDiffuse,vUv+off).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-off).b);
      c*=1.-smoothstep(.18,.75,r)*.55;
      c+=(h(vUv*uRes+fract(uTime*7.))-.5)*.018;
      gl_FragColor=vec4(c,1.);
    }`,
};

export function createSpeaker(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const DPR = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(DPR);
  renderer.setClearColor(BG, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  camera.position.set(0, 0, 6.8);

  /* ---------- studio lights ---------- */
  RectAreaLightUniformsLib.init();
  const softbox = new THREE.RectAreaLight(0xffffff, 5, 4, 2.4);   // big top-left softbox
  softbox.position.set(-3.2, 3.6, 3.2); softbox.lookAt(0, 0, 0); scene.add(softbox);
  const strip = new THREE.RectAreaLight(0xfff1e6, 7, .5, 5);       // tall right strip for chrome edges
  strip.position.set(4.2, .5, 1.2); strip.lookAt(0, 0, 0); scene.add(strip);
  const rimA = new THREE.RectAreaLight(ORANGE, 14, 3, .5);         // orange kicker behind
  rimA.position.set(-2.4, 2.2, -3); rimA.lookAt(0, 0, 0); scene.add(rimA);
  const rimB = new THREE.PointLight(ORANGE, 18, 9); rimB.position.set(2.6, -1.8, -2); scene.add(rimB);
  const key = new THREE.SpotLight(0xffffff, 55, 20, .55, .7, 1.4); // shadow caster
  key.position.set(-1.8, 5.5, 3.5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.radius = 6;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0x8890a0, 0x050505, .25));

  /* ---------- materials ---------- */
  const fib = fibreTex(), brushed = brushedTex();
  const M = {
    cast: new THREE.MeshPhysicalMaterial({ color: 0x111113, metalness: .55, roughness: .38, clearcoat: .5, clearcoatRoughness: .35 }),
    cone: new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, metalness: 0, roughness: .88, sheen: 1, sheenRoughness: .7, sheenColor: new THREE.Color(0x3a3a3e), bumpMap: fib, bumpScale: 1.4, side: THREE.DoubleSide }),
    rubber: new THREE.MeshPhysicalMaterial({ color: 0x0d0d0e, roughness: .5, clearcoat: .25, clearcoatRoughness: .5, side: THREE.DoubleSide }),
    cap: new THREE.MeshPhysicalMaterial({ color: 0x060606, metalness: .1, roughness: .22, clearcoat: 1, clearcoatRoughness: .04 }),
    alu: new THREE.MeshPhysicalMaterial({ color: 0xc4c7cc, metalness: 1, roughness: .32, roughnessMap: brushed, bumpMap: brushed, bumpScale: .6 }),
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xeef0f3, metalness: 1, roughness: .07 }),
    ferrite: new THREE.MeshPhysicalMaterial({ color: 0x18181a, metalness: .25, roughness: .62 }),
    plate: new THREE.MeshPhysicalMaterial({ color: 0x1c1c1f, metalness: .8, roughness: .3, clearcoat: .6 }),
    orange: new THREE.MeshPhysicalMaterial({ color: ORANGE, metalness: .75, roughness: .28, emissive: 0xff3c00, emissiveIntensity: .35, clearcoat: .8 }),
    copper: new THREE.MeshPhysicalMaterial({ color: 0xc8702c, metalness: 1, roughness: .26 }),
    spider: new THREE.MeshPhysicalMaterial({ color: 0xb59659, roughness: .95, sheen: .6, sheenColor: new THREE.Color(0x6b5a35), side: THREE.DoubleSide }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xcc1b1b, roughness: .3, clearcoat: 1 }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: .3, clearcoat: 1 }),
    hole: new THREE.MeshBasicMaterial({ color: 0x000000 }),
  };

  // X-ray: a screen-space hole (around the cursor) cut through the cone, cap and
  // surround, with a hot orange rim, so the spider / coil / magnet show through.
  const xray = { uMouse: { value: new THREE.Vector2(-999, -999) }, uR: { value: 0 } };
  [M.cone, M.cap, M.rubber].forEach(m => {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, xray);
      sh.fragmentShader = 'uniform vec2 uMouse;uniform float uR;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
        `#include <dithering_fragment>
        float xd = distance(gl_FragCoord.xy, uMouse);
        if (xd < uR) discard;
        float rim = smoothstep(uR + 7., uR, xd) * step(1., uR);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(4., 1.3, .2), rim);`);
    };
  });

  // Driver axis = +Y in lathe space; body rotated so +Y faces the camera (+Z).
  const driver = new THREE.Group();
  const body = new THREE.Group(); body.rotation.x = Math.PI / 2; driver.add(body);
  const parts = {};
  const add = (name, obj, explode) => {
    const g = new THREE.Group(); g.add(obj); body.add(g);
    obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    parts[name] = { obj: g, explode }; return g;
  };

  /* ---------- basket: flange, gasket, bolt holes, curved spokes, rings ---------- */
  const basket = new THREE.Group();
  basket.add(lathe([[.95, 0], [1.1, 0], [1.14, -.02], [1.14, -.06], [1.1, -.085], [.95, -.085], [.95, 0]], M.cast));
  basket.add(lathe([[.975, .014], [1.075, .014], [1.08, .006], [1.08, 0], [.975, 0], [.975, .014]], M.rubber, 96));
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * Math.PI * 2, x = Math.cos(a) * 1.115, z = Math.sin(a) * 1.115;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.024, .006, 8, 24), M.alu);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, .002, z); basket.add(ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(.019, 20), M.hole);
    hole.rotation.x = -Math.PI / 2; hole.position.set(x, .003, z); basket.add(hole);
  }
  const spokeShape = roundedRect(.1, .05, .018);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const P = (r, y) => new THREE.Vector3(c * r, y, s * r);
    const curve = new THREE.CatmullRomCurve3([P(1.0, -.07), P(.97, -.3), P(.86, -.56), P(.7, -.8)]);
    basket.add(new THREE.Mesh(new THREE.ExtrudeGeometry(spokeShape, { steps: 28, bevelEnabled: false, extrudePath: curve }), M.cast));
  }
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(.875, .022, 12, 128), M.cast);
  midRing.rotation.x = Math.PI / 2; midRing.position.y = -.53; basket.add(midRing);
  basket.add(lathe([[.56, -.78], [.74, -.78], [.76, -.8], [.76, -.83], [.74, -.845], [.56, -.845], [.56, -.78]], M.cast));
  // binding-post terminal on one spoke
  const term = new THREE.Group();
  term.add(new THREE.Mesh(new THREE.BoxGeometry(.26, .12, .09), M.cast));
  [[-.065, M.black], [.065, M.red]].forEach(([x, m]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.028, .032, .09, 20), m);
    post.rotation.x = Math.PI / 2; post.position.set(x, 0, .085); term.add(post);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .05, 12), M.chrome);
    tip.rotation.x = Math.PI / 2; tip.position.set(x, 0, .14); term.add(tip);
  });
  term.position.set(0, -.68, .8); term.rotation.x = -.35; basket.add(term);
  add('Basket', basket, 0);

  /* ---------- spider (visible through the basket windows) ---------- */
  const spider = []; for (let i = 0; i <= 60; i++) { const t = i / 60; spider.push([.23 + t * .62, -.6 + Math.sin(t * Math.PI * 9) * .014]); }
  const vc = new THREE.Group();
  vc.add(lathe(spider, M.spider, 96));
  vc.add(lathe([[.2, -.46], [.207, -.46], [.207, -.9], [.2, -.9], [.2, -.46]], M.copper, 64));
  add('Voice coil', vc, .35);

  /* ---------- surround ---------- */
  const sur = []; for (let i = 0; i <= 24; i++) { const th = i / 24 * Math.PI; sur.push([.9 + Math.cos(th) * .056, -.022 + Math.sin(th) * .052]); }
  add('Surround', lathe(sur, M.rubber), .55);

  /* ---------- cone: curvilinear with fine concentric ribs ---------- */
  const cone = []; for (let i = 0; i <= 64; i++) { const t = i / 64; cone.push([.86 - t * .6, -.03 - Math.pow(t, .85) * .47 + Math.sin(t * Math.PI * 14) * .0035 * (1 - t)]); }
  add('Cone', lathe(cone.reverse(), M.cone), .95);

  /* ---------- gloss dust cap with chrome trim ring ---------- */
  const capG = new THREE.Group();
  const capMesh = new THREE.Mesh(new THREE.SphereGeometry(.36, 96, 32, 0, Math.PI * 2, 0, .82), M.cap);
  capMesh.position.y = -.735; capG.add(capMesh);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(.262, .006, 8, 96), M.chrome);
  trim.rotation.x = Math.PI / 2; trim.position.y = -.49; capG.add(trim);
  add('Dust cap', capG, 1.45);

  /* ---------- motor: plates, double ferrite, orange ring, machined back cap, badge ---------- */
  const motor = new THREE.Group();
  motor.add(lathe([[.2, -.845], [.64, -.845], [.67, -.86], [.67, -.9], [.2, -.9], [.2, -.845]], M.plate));
  motor.add(lathe([[.22, -.9], [.715, -.9], [.725, -.91], [.725, -1.01], [.715, -1.02], [.22, -1.02]], M.ferrite));
  motor.add(lathe([[.7, -1.02], [.71, -1.02], [.71, -1.03], [.7, -1.03]], M.hole, 96));
  motor.add(lathe([[.22, -1.03], [.715, -1.03], [.725, -1.04], [.725, -1.14], [.715, -1.15], [.22, -1.15]], M.ferrite));
  motor.add(lathe([[.724, -.952], [.736, -.952], [.736, -.972], [.724, -.972]], M.orange, 128));
  motor.add(lathe([[.2, -1.15], [.69, -1.15], [.7, -1.16], [.7, -1.19], [.2, -1.19]], M.plate));
  motor.add(lathe([[.1, -1.19], [.66, -1.19], [.7, -1.22], [.7, -1.31], [.68, -1.35], [.62, -1.38], [.1, -1.38]], M.alu));
  const badge = new THREE.Mesh(new THREE.CircleGeometry(.3, 64), M.cap);
  badge.rotation.x = Math.PI / 2; badge.position.y = -1.383; motor.add(badge);
  const badgeRing = new THREE.Mesh(new THREE.TorusGeometry(.3, .008, 8, 96), M.orange);
  badgeRing.rotation.x = Math.PI / 2; badgeRing.position.y = -1.383; motor.add(badgeRing);
  const logoTex = new THREE.TextureLoader().load('assets/p/logo-vortech.webp'); logoTex.colorSpace = THREE.SRGBColorSpace;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(.46, .109), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  logo.rotation.x = Math.PI / 2; logo.rotation.z = Math.PI; logo.position.set(0, -1.386, .1); motor.add(logo);
  const vent = new THREE.Mesh(new THREE.CircleGeometry(.07, 32), M.hole);
  vent.rotation.x = Math.PI / 2; vent.position.set(0, -1.385, -.12); motor.add(vent);
  const ventRing = new THREE.Mesh(new THREE.TorusGeometry(.07, .008, 8, 48), M.chrome);
  ventRing.rotation.x = Math.PI / 2; ventRing.position.set(0, -1.385, -.12); motor.add(ventRing);
  add('Magnet', motor, -.7);

  scene.add(driver);

  /* ---------- floor shadow, backdrop glow ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .55 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uI: { value: .5 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform float uI;void main(){float d=distance(v,vec2(.5));gl_FragColor=vec4(1.,.38,.06,1.)*smoothstep(.5,0.,d)*uI*.22;}',
  }));
  pool.rotation.x = -Math.PI / 2; scene.add(pool);
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { uC: { value: new THREE.Vector2(.6, .55) } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform vec2 uC;void main(){
      vec2 d=(v-uC)*vec2(1.85,1.);float g=exp(-dot(d,d)*7.);
      vec3 c=vec3(.0032,.0032,.0036)+vec3(.012,.0115,.011)*g+vec3(.016,.005,.0008)*exp(-dot(d,d)*16.);
      gl_FragColor=vec4(c,1.);}`,
  }));
  backdrop.position.z = -6; scene.add(backdrop);

  /* ---------- Chladni sand field: particles settle on the nodal lines of a
     vibrating plate, f = cos(nπx)cos(mπy) − cos(mπx)cos(nπy). Kicks shake them. ---------- */
  const FN = innerWidth < 900 ? 4500 : 9000;
  const fp = new Float32Array(FN * 2), fpos = new Float32Array(FN * 3), fr = new Float32Array(FN);
  for (let i = 0; i < FN; i++) { fp[i * 2] = Math.random(); fp[i * 2 + 1] = Math.random(); fr[i] = Math.random(); }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3).setUsage(THREE.DynamicDrawUsage));
  fGeo.setAttribute('aR', new THREE.BufferAttribute(fr, 1));
  const fMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: 1 }, uPx: { value: DPR } },
    vertexShader: `attribute float aR;uniform float uPx;varying float vR;void main(){vR=aR;
      vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=(1.1+aR*1.9)*uPx*(9./-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uA;varying float vR;void main(){float d=length(gl_PointCoord-.5);
      vec3 c=mix(vec3(1.,.33,.04),vec3(1.,.8,.55),step(.82,vR));
      gl_FragColor=vec4(c*.55,smoothstep(.5,.05,d)*uA*(.35+vR*.4));}`,
  });
  const field = new THREE.Points(fGeo, fMat); field.position.z = -2.4; field.frustumCulled = false; scene.add(field);
  const PATTERNS = [[1, 4], [2, 5], [3, 7], [4, 9], [5, 8], [2, 9], [6, 9], [3, 5]];
  let pat = 1, fW = 8, fH = 4.5;
  function stepField(dt, shake) {
    const [n, m] = PATTERNS[pat], pi = Math.PI, a = n * pi, b = m * pi;
    const jit = .0012 + shake * .016, k = Math.min(1, dt * 60) * .0045;
    for (let i = 0; i < FN; i++) {
      let x = fp[i * 2], y = fp[i * 2 + 1];
      const cax = Math.cos(a * x), cbx = Math.cos(b * x), cay = Math.cos(a * y), cby = Math.cos(b * y);
      const f = cax * cby - cbx * cay;
      const gx = -a * Math.sin(a * x) * cby + b * Math.sin(b * x) * cay;
      const gy = -b * cax * Math.sin(b * y) + a * cbx * Math.sin(a * y);
      x -= f * gx * k + (Math.random() - .5) * jit * (1 + Math.abs(f) * 6);
      y -= f * gy * k + (Math.random() - .5) * jit * (1 + Math.abs(f) * 6);
      if (x < 0) x = -x; if (x > 1) x = 2 - x; if (y < 0) y = -y; if (y > 1) y = 2 - y;
      fp[i * 2] = x; fp[i * 2 + 1] = y;
      fpos[i * 3] = (x - .5) * fW; fpos[i * 3 + 1] = (y - .5) * fH;
    }
    fGeo.attributes.position.needsUpdate = true;
  }

  /* ---------- giant headline living in 3D space, behind the speaker ---------- */
  const titleCv = document.createElement('canvas');
  const titleTex = new THREE.CanvasTexture(titleCv); titleTex.colorSpace = THREE.SRGBColorSpace; titleTex.anisotropy = 8;
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, depthWrite: false, toneMapped: false }));
  title.position.z = -1.3; scene.add(title);
  let titleNarrow = null;
  function drawTitle(narrow) {
    if (narrow === titleNarrow) return; titleNarrow = narrow;
    const W = narrow ? 1400 : 2600, H = narrow ? 1200 : 640;
    titleCv.width = W; titleCv.height = H;
    const g = titleCv.getContext('2d'); g.clearRect(0, 0, W, H);
    const lines = narrow ? ['MOVE', 'AIR.'] : ['MOVE AIR.'];
    let fs = 470;
    g.font = `800 ${fs}px Unbounded, sans-serif`;
    const widest = Math.max(...lines.map(l => g.measureText(l).width));
    fs = Math.min(fs, fs * (W * .96) / widest);                    // fit the canvas width
    g.font = `800 ${fs}px Unbounded, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const y = H / 2 + (i - (lines.length - 1) / 2) * fs * 1.02;
      const grad = g.createLinearGradient(0, y - fs / 2, 0, y + fs / 2);
      grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(.55, 'rgba(255,140,60,.9)'); grad.addColorStop(1, 'rgba(255,106,19,.15)');
      g.fillStyle = grad; g.fillText(l, W / 2, y);
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.35)'; g.strokeText(l, W / 2, y);
    });
    titleTex.needsUpdate = true;
    title.userData.aspect = W / H;
  }

  /* ---------- sound rings (subtle) ---------- */
  const rings = [];
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(.985, 1, 128), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    r.userData.t = 1; driver.add(r); rings.push(r);
  }
  let ringIdx = 0;
  const fireRing = s => { const r = rings[ringIdx++ % rings.length]; r.userData.t = 0; r.userData.s = s; };

  /* ---------- post-processing ---------- */
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(DPR);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .42, .55, .95);
  composer.addPass(bloom);
  const finish = new ShaderPass(FinishShader); composer.addPass(finish);
  composer.addPass(new OutputPass());

  /* ---------- state driven from outside ---------- */
  const state = {
    explode: 0, pose: { x: 0, y: 0, s: 1, rx: -.32, ry: .55 }, mouse: { x: 0, y: 0 },
    level: 0, audioDriven: false, bpm: 118, beatCb: null,
    field: 1, title: 1, xrayActive: false, xrayAllowed: true,
  };
  const labelAnchors = {
    'Dust cap': new THREE.Vector3(0, -.38, 0), 'Cone': new THREE.Vector3(.6, -.2, 0), 'Surround': new THREE.Vector3(-.95, .03, 0),
    'Voice coil': new THREE.Vector3(.45, -.6, 0), 'Basket': new THREE.Vector3(0, -.36, -.98), 'Magnet': new THREE.Vector3(-.73, -1.0, 0),
  };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    finish.uniforms.uRes.value.set(w, h);
    camera.aspect = w / h; camera.position.z = w / h < .8 ? 9.6 : 6.8; camera.updateProjectionMatrix();
    const visH = z => 2 * (camera.position.z - z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    fH = visH(field.position.z) * 1.04; fW = fH * camera.aspect * 1.04;
    drawTitle(camera.aspect < .8);
    const tw = visH(title.position.z) * camera.aspect * (camera.aspect < .8 ? .86 : .94);
    title.scale.set(tw, tw / title.userData.aspect, 1);
    title.userData.baseY = camera.aspect < .8 ? visH(title.position.z) * .2 : visH(title.position.z) * .06;
  }
  addEventListener('resize', resize); resize();
  document.fonts.ready.then(() => { titleNarrow = null; resize(); });

  const clock = new THREE.Clock();
  let lastBeat = -1, env = 0, rotY = 0, rotX = 0, visible = true;
  const tmp = new THREE.Vector3();

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    const beat = Math.floor(t * state.bpm / 60);
    if (beat !== lastBeat) {
      lastBeat = beat; const v = beat % 4 === 2 ? .75 : 1;
      if (!state.audioDriven) { env = v; if (visible && beat % 2 === 0) fireRing(v); }
      state.beatCb && state.beatCb(v);
      if (beat % 8 === 0) pat = (pat + 1) % PATTERNS.length;   // new plate mode every 2 bars
    }
    if (!visible) return;
    env *= Math.pow(.0009, dt);
    const ex = state.audioDriven ? state.level : env;
    const k = 1 - state.explode * .7, push = ex * .075 * k;

    for (const [name, p] of Object.entries(parts)) {
      let y = p.explode * state.explode * 1.05;
      if (name === 'Cone' || name === 'Dust cap' || name === 'Voice coil') y += push;
      if (name === 'Surround') p.obj.scale.y = 1 + ex * .45 * k;
      p.obj.position.y = y;
    }
    for (const r of rings) {
      if (r.userData.t >= 1) { r.material.opacity = 0; continue; }
      r.userData.t += dt * .8; const u = r.userData.t;
      r.position.z = .05 + u * 2; r.scale.setScalar(.9 + u * 1.5);
      r.material.opacity = (1 - u) * (1 - u) * .16 * r.userData.s * (1 - state.explode);
    }

    const P = state.pose;
    rotY += ((P.ry + state.mouse.x * .3 + Math.sin(t * .35) * .07) - rotY) * .055;
    rotX += ((P.rx + state.mouse.y * .18 + Math.sin(t * .5) * .02) - rotX) * .055;
    driver.rotation.set(rotX, rotY, 0);
    driver.position.set(P.x, P.y + Math.sin(t * .8) * .03, 0);
    driver.scale.setScalar(P.s);

    // floor + light follow the speaker so the shadow stays under it
    const floorY = P.y - 1.5 * P.s;
    floor.position.set(P.x, floorY, 0); pool.position.set(P.x, floorY + .002, 0); pool.scale.setScalar(P.s);
    pool.material.uniforms.uI.value = .5 + ex * .9;
    key.position.set(P.x - 1.8, P.y + 5.5, 3.5); key.target.position.set(P.x, P.y, 0);
    backdrop.material.uniforms.uC.value.set(.5 + P.x / 26, .5 + P.y / 14);
    finish.uniforms.uTime.value = t;
    bloom.strength = .38 + ex * .25;

    // sand field + 3D headline
    if (state.field > .01) stepField(dt, ex);
    fMat.uniforms.uA.value = state.field;
    field.visible = state.field > .01;
    title.material.opacity = state.title;
    title.visible = state.title > .01;
    title.position.set(-state.mouse.x * .12, (title.userData.baseY || 0) + (1 - state.title) * .8 - state.mouse.y * .06, -1.3);

    // x-ray lens: opens when the cursor is over the speaker (not while exploded)
    const w = canvas.clientWidth, h = canvas.clientHeight;
    tmp.copy(driver.position).project(camera);
    const cx = (tmp.x * .5 + .5) * w, cy = (-tmp.y * .5 + .5) * h;
    tmp.set(driver.position.x + 1.1 * P.s, driver.position.y, 0).project(camera);
    const rad = Math.abs((tmp.x * .5 + .5) * w - cx);
    const mx = (state.mouse.x + 1) / 2 * w, my = (state.mouse.y + 1) / 2 * h;
    state.xrayActive = state.xrayAllowed && state.explode < .15 && Math.hypot(mx - cx, my - cy) < rad * .95;
    const targetR = state.xrayActive ? Math.min(150, rad * .55) * DPR : 0;
    xray.uR.value += (targetR - xray.uR.value) * .14;
    xray.uMouse.value.set(mx * DPR, (h - my) * DPR);

    composer.render(dt);
  }
  requestAnimationFrame(tick);

  function project(name) {
    const p = parts[name]; if (!p) return null;
    tmp.copy(labelAnchors[name]); p.obj.localToWorld(tmp); tmp.project(camera);
    return { x: (tmp.x * .5 + .5) * canvas.clientWidth, y: (-tmp.y * .5 + .5) * canvas.clientHeight };
  }
  return { state, project, partNames: Object.keys(labelAnchors), setVisible: v => { visible = v; } };
}
