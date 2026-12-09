// "Warp" section: a scroll-driven fly-through. Camera travels down a tunnel of
// speaker-surround rings; the headline numbers hang in 3D space and you fly
// straight through them. Everything pulses on the kick.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { stage, bus } from './stage.js';

export const WARP_STATS = [
  ['21"', 'Woofers up to 21 inch'],
  ['4000W', 'Peak power · SP 21 4000'],
  ['128dB', 'Marcos compression drivers'],
  ['9700W', 'Per channel · PA 16000'],
];

export function initWarp(canvas) {
  const S = stage(canvas, { fov: 62, dpr: 1.5, alpha: false });
  const { scene, camera, renderer } = S;
  const BG = 0x050506;
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(BG, .028);
  const mobile = innerWidth < 760;
  const LEN = 190, R = 6;
  const state = { p: 0, mx: 0, my: 0 };

  /* tunnel wall: a faint grid with a hot band that races along it on every kick */
  const wallMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uEnv: { value: 0 }, uCam: { value: 0 } },
    vertexShader: `varying vec2 vUv;varying float vZ;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vZ=w.z;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uT,uEnv,uCam;varying vec2 vUv;varying float vZ;
      void main(){
        float gx=abs(fract(vUv.x*40.)-.5), gz=abs(fract(vZ*.5)-.5);
        float line=smoothstep(.47,.5,max(gx,gz));
        float d=abs(vZ-uCam);
        float fade=exp(-d*.05);
        float band=exp(-pow(mod(vZ-uCam+uT*60.,40.)-20.,2.)*.05);
        vec3 c=vec3(1.,.35,.06)*(line*(.06+uEnv*.2)+band*line*.7);
        gl_FragColor=vec4(c*fade,1.);
      }`,
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 1.2, R + 1.2, LEN + 40, 80, 1, true), wallMat);
  wall.rotation.x = Math.PI / 2; wall.position.z = -LEN / 2 + 10; scene.add(wall);

  /* rings: full surrounds + broken arcs that spin the other way */
  const RN = 64, GAP = LEN / RN;
  const ringMat = new THREE.MeshBasicMaterial({ toneMapped: false, fog: true });
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(R, .03, 6, 120), ringMat, RN);
  const arcs = new THREE.InstancedMesh(new THREE.TorusGeometry(R - .5, .06, 6, 60, Math.PI * .55), ringMat, RN);
  const col = new THREE.Color();
  for (let i = 0; i < RN; i++) {
    const hot = i % 4 === 0;
    rings.setColorAt(i, hot ? col.setRGB(2.2, .7, .15) : col.setRGB(.28, .26, .25));
    arcs.setColorAt(i, col.setRGB(1.3, .38, .06));
  }
  scene.add(rings, arcs);

  /* light streaks */
  const SN = mobile ? 260 : 520;
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(.018, .018, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), SN);
  const sData = [];
  for (let i = 0; i < SN; i++) {
    const a = Math.random() * Math.PI * 2, r = 1.8 + Math.random() * (R - 2.3);
    sData.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -Math.random() * LEN, s: .4 + Math.random() });
    streaks.setColorAt(i, Math.random() < .3 ? col.setRGB(1.8, .6, .15) : col.setRGB(.7, .68, .65));
  }
  scene.add(streaks);

  /* the numbers, hanging in the tunnel */
  const statPlanes = WARP_STATS.map(([big, small], i) => {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 900;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const draw = () => {
      const g = cv.getContext('2d'); g.clearRect(0, 0, 2048, 900);
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      let fs = 520; g.font = `800 ${fs}px Unbounded, sans-serif`;
      fs = Math.min(fs, fs * 1900 / g.measureText(big).width); g.font = `800 ${fs}px Unbounded, sans-serif`;
      const gr = g.createLinearGradient(0, 120, 0, 650);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(.6, '#ffb070'); gr.addColorStop(1, '#ff6a13');
      g.fillStyle = gr; g.fillText(big, 1024, 640);
      g.font = '600 64px Unbounded, sans-serif'; g.fillStyle = '#ff6a13';
      g.fillText(small.toUpperCase().split('').join(String.fromCharCode(8202)), 1024, 800);
      tex.needsUpdate = true;
    };
    draw(); document.fonts.ready.then(draw);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 900 / 2048), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    m.userData.z = -(34 + i * 36);
    m.userData.side = i % 2 ? 1 : -1;
    scene.add(m); return m;
  });

  /* the end of the tunnel: a giant glowing driver to fly into */
  const end = new THREE.Group(); end.position.z = -LEN + 6; scene.add(end);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0x0b0b0c, fog: false });
  const cone = new THREE.Mesh(new THREE.LatheGeometry([0, .3, .5, .7, .85, 1].map((t, i) => new THREE.Vector2(1 + t * 4.2, -Math.pow(1 - t, 1.6) * 2.6)), 96), coneMat);
  cone.rotation.x = -Math.PI / 2; end.add(cone);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.4, .3), toneMapped: false, fog: false });
  const surround = new THREE.Mesh(new THREE.TorusGeometry(5.4, .22, 16, 140), glow); end.add(surround);
  const capRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, .08, 12, 80), glow); capRing.position.z = -2.6; end.add(capRing);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.4), toneMapped: false, fog: false }));
  cap.rotation.x = Math.PI / 2; cap.position.z = -2.6; cap.scale.z = .35; end.add(cap);

  /* post: bloom makes the whole thing glow */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .7, .5, .85);
  composer.addPass(bloom); composer.addPass(new OutputPass());
  S.setDraw(() => composer.render());
  S.onResize((w, h) => {
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    const wide = camera.aspect;
    statPlanes.forEach(m => { const s = wide < .8 ? 7.2 : 9.5; m.scale.set(s, s, 1); });
  });

  const dummy = new THREE.Object3D();
  let camZ = 4, lastZ = 4, speed = 0, t = 0;
  S.onFrame((dt, el) => {
    t = el;
    const env = bus.env;
    const target = 4 - state.p * (LEN - 14);
    camZ += (target - camZ) * Math.min(1, dt * 6);
    const v = (lastZ - camZ) / Math.max(dt, 1e-3); lastZ = camZ;
    speed += (Math.min(Math.abs(v), 120) - speed) * .15;

    camera.position.set(state.mx * .8 + Math.sin(t * .4) * .3, -state.my * .5 + Math.cos(t * .33) * .2, camZ);
    camera.rotation.set(0, 0, state.p * Math.PI * .25 + Math.sin(t * .2) * .05);
    camera.fov = 62 + Math.min(26, speed * .45);
    camera.updateProjectionMatrix();

    wallMat.uniforms.uT.value = t; wallMat.uniforms.uEnv.value = env; wallMat.uniforms.uCam.value = camZ;

    for (let i = 0; i < RN; i++) {
      const z = -i * GAP;
      const near = Math.exp(-Math.abs(z - camZ + 12) * .04);
      const pulse = 1 + env * .12 * near;
      dummy.position.set(0, 0, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(pulse); dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(0, 0, i * 1.3 + t * (i % 2 ? .5 : -.4)); dummy.scale.setScalar(pulse * (1 - env * .05)); dummy.updateMatrix();
      arcs.setMatrixAt(i, dummy.matrix);
    }
    rings.instanceMatrix.needsUpdate = arcs.instanceMatrix.needsUpdate = true;

    const stretch = .6 + speed * .14;
    for (let i = 0; i < SN; i++) {
      const d = sData[i];
      if (d.z > camZ + 4) d.z -= 60 + Math.random() * 20;          // recycle ahead of the camera
      if (d.z < camZ - 70) d.z += 70;
      d.z += dt * 4 * d.s;
      dummy.position.set(d.x, d.y, d.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, stretch * d.s); dummy.updateMatrix();
      streaks.setMatrixAt(i, dummy.matrix);
    }
    streaks.instanceMatrix.needsUpdate = true;

    for (const m of statPlanes) {
      const dz = camZ - m.userData.z;                               // >0 while it is ahead
      m.position.set(m.userData.side * (camera.aspect < .8 ? .3 : 1.6), .2 + Math.sin(t + m.userData.z) * .1, m.userData.z);
      m.rotation.set(0, -m.userData.side * .12, 0);
      m.material.opacity = THREE.MathUtils.clamp((dz - 2) / 6, 0, 1) * THREE.MathUtils.clamp((60 - dz) / 25, 0, 1);
      m.visible = m.material.opacity > .01;
    }

    end.rotation.z = t * .2;
    const s = 1 + env * .06;
    surround.scale.setScalar(s); cap.position.z = -2.6 + env * .4; capRing.position.z = cap.position.z;
    bloom.strength = .6 + env * .35 + Math.max(0, state.p - .88) * 4;
  });

  return state;
}
