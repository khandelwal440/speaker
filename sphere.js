// Contact backdrop: a sphere of particles that breathes, ripples on every kick
// and leans toward the pointer.
import * as THREE from 'three';
import { stage, bus } from './stage.js';

export function initSphere(canvas) {
  const { scene, camera, onFrame, onResize } = stage(canvas, { fov: 40, dpr: 1.5 });
  const N = innerWidth < 900 ? 5000 : 9000;
  const pos = new Float32Array(N * 3), rnd = new Float32Array(N);
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i;
    pos.set([Math.cos(th) * r, y, Math.sin(th) * r], i * 3); rnd[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uE: { value: 0 }, uM: { value: new THREE.Vector3(0, 0, 1) }, uPx: { value: Math.min(devicePixelRatio, 1.5) } },
    vertexShader: `uniform float uT,uE,uPx;uniform vec3 uM;attribute float aR;varying float vD;varying float vA;
      void main(){
        vec3 p=position;
        float n=sin(p.x*3.1+uT*.9)*sin(p.y*2.7+uT*1.1)*sin(p.z*3.3+uT*.7);
        float face=dot(p,normalize(uM));
        float ripple=sin(face*18.-uT*9.)*uE*smoothstep(-.2,1.,face);
        float pull=pow(max(face,0.),6.)*.25;
        float d=n*.16+ripple*.12+pull+aR*.02;
        p*=1.6*(1.+d);
        vD=d;vA=.35+aR*.65;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_PointSize=(1.4+aR*2.2+max(d,0.)*10.)*uPx*(6./-mv.z);
        gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vD;varying float vA;
      void main(){vec2 c=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(c));
        vec3 col=mix(vec3(1.,.36,.05),vec3(1.,.85,.6),clamp(vD*4.,0.,1.));
        gl_FragColor=vec4(col,a*vA*.85);}`,
  });
  const pts = new THREE.Points(geo, mat); scene.add(pts);

  const m = new THREE.Vector3(0, 0, 1), mt = new THREE.Vector3(0, 0, 1);
  addEventListener('pointermove', e => mt.set((e.clientX / innerWidth - .5) * 2.4, -(e.clientY / innerHeight - .5) * 2.4, 1), { passive: true });
  onResize((w, h) => { camera.position.z = w / h < .9 ? 8.5 : 5.2; });
  onFrame((dt, t) => {
    m.lerp(mt, .05);
    mat.uniforms.uT.value = t; mat.uniforms.uE.value = bus.audio ? bus.level : bus.env;
    mat.uniforms.uM.value.copy(m).applyQuaternion(pts.quaternion.clone().invert());
    pts.rotation.y += dt * .08; pts.rotation.x = Math.sin(t * .2) * .2;
  });
}
