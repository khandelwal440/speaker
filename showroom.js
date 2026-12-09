// 3D showroom: every product floats on a turning ring with a mirror floor.
// Drag / arrows / category chips spin it; the front product's details show in HTML.
import * as THREE from 'three';
import { stage, cardMaterial, bus } from './stage.js';

export function initShowroom(canvas, products, { onFront, onOpen }) {
  const { scene, camera, renderer, onFrame, onResize } = stage(canvas, { fov: 30 });
  const N = products.length, STEP = Math.PI * 2 / N, R = N * 1.45 / (Math.PI * 2), BOX = 1.35;
  const ring = new THREE.Group(); scene.add(ring);
  const loader = new THREE.TextureLoader();
  const cards = products.map((p, i) => {
    const tex = loader.load(`assets/p/${p.id}.webp`, t => {
      const a = t.image.width / t.image.height;
      const w = a >= 1 ? BOX : BOX * a, h = w / a;
      mesh.userData.bw = w; mesh.userData.bh = h;
    });
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cardMaterial(tex));
    const refl = new THREE.Mesh(mesh.geometry, cardMaterial(tex, { fade: .3 }));
    refl.material.uniforms.uDim.value = .22;
    mesh.userData = { i, bw: BOX, bh: BOX }; ring.add(mesh, refl);
    return { mesh, refl, p };
  });

  // floor: soft orange pool under the front of the ring
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 3, 96), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uE: { value: 0 }, uR: { value: R } },
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vP;uniform float uE,uR;void main(){
      float d=length(vP.xy-vec2(0.,-uR));
      float g=exp(-d*d*.12)*(.22+uE*.35);
      float ringLine=smoothstep(.04,0.,abs(length(vP.xy)-uR))*.25;
      gl_FragColor=vec4(vec3(1.,.42,.07)*(g+ringLine),g+ringLine);}`,
  }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.9; scene.add(floor);

  // pointer / drag
  let rot = 0, target = 0, vel = 0, dragging = false, lastX = 0, moved = 0, idle = 0, hovered = -1;
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(-9, -9);
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx);
    vel = dx * .0045; target += vel; idle = 0;
  });
  canvas.addEventListener('pointerup', e => {
    dragging = false;
    target = Math.round((target + vel * 8) / STEP) * STEP;
    if (moved < 6 && hovered >= 0) {
      const k = Math.round(-target / STEP);
      const front = ((k % N) + N) % N;
      if (hovered === front) onOpen(products[hovered]); else go(hovered);
    }
  });
  canvas.addEventListener('pointerleave', () => ptr.set(-9, -9));

  const frontIndex = () => ((Math.round(-rot / STEP) % N) + N) % N;
  function go(i) {
    // shortest way round to card i
    const cur = Math.round(-target / STEP);
    let d = (i - (((cur % N) + N) % N)); if (d > N / 2) d -= N; if (d < -N / 2) d += N;
    target = -(cur + d) * STEP; idle = 0;
  }
  const step = d => { target = (Math.round(target / STEP) - d) * STEP; idle = 0; };

  let lastFront = -1;
  onResize((w, h) => {
    const narrow = w / h < .9;
    camera.position.set(narrow ? 0 : -1.6, narrow ? 2.4 : 1.9, R + (narrow ? 12 : 9.5));
    camera.lookAt(narrow ? 0 : -1.9, narrow ? .4 : -.15, R);
  });

  onFrame((dt, t) => {
    idle += dt;
    if (idle > 4.5 && !dragging) { step(1); }
    rot += (target - rot) * (dragging ? .25 : .07);
    const front = frontIndex();
    if (front !== lastFront) { lastFront = front; onFront(products[front], front); }

    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(cards.map(c => c.mesh))[0];
    hovered = hit ? hit.object.userData.i : -1;
    canvas.style.cursor = dragging ? 'grabbing' : hovered >= 0 ? 'pointer' : 'grab';

    for (const { mesh, refl } of cards) {
      const i = mesh.userData.i, a = i * STEP + rot;
      const near = Math.max(0, Math.cos(a));               // 1 at front
      const isFront = i === front;
      const lift = isFront ? .12 + Math.sin(t * 2) * .04 + bus.env * .05 : 0;
      const s = 1 + Math.pow(near, 10) * .75;
      const w = mesh.userData.bw * s, h = mesh.userData.bh * s;
      mesh.position.set(Math.sin(a) * R, -.9 + h / 2 + .08 + lift, Math.cos(a) * R);
      mesh.rotation.y = a; mesh.scale.set(w, h, 1);
      refl.position.set(mesh.position.x, -.9 - h / 2 - .08 - lift, mesh.position.z);
      refl.rotation.y = a; refl.scale.set(w, -h, 1);
      const u = mesh.material.uniforms;
      u.uHover.value += (((hovered === i) ? 1 : 0) - u.uHover.value) * .2;
      u.uDim.value = .35 + near * .75;
    }
    floor.material.uniforms.uE.value = bus.env;
    ring.rotation.x = Math.sin(t * .25) * .015;
  });

  return { go, step };
}
