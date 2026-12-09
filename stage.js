// Shared helpers for the section-level 3D scenes.
import * as THREE from 'three';

// One audio "bus" every scene reads: env = kick envelope (0..1), level = live audio
// level, bins = live FFT bytes when the sound is on (else null).
export const bus = { env: 0, level: 0, audio: false, bins: null, sampleRate: 44100, fft: 512, t: 0 };

// A renderer bound to one canvas that only renders while the canvas is on screen.
export function stage(canvas, { fov = 35, dpr = 1.5, alpha = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, dpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, .1, 300);
  const frames = [], resizers = [];
  let on = false;
  new IntersectionObserver(([e]) => { on = e.isIntersecting; }, { rootMargin: '150px' }).observe(canvas);
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    resizers.forEach(f => f(w, h));
  };
  new ResizeObserver(resize).observe(canvas);
  const clock = new THREE.Clock();
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), .05);
    if (!on) return;
    for (const f of frames) f(dt, clock.elapsedTime);
    renderer.render(scene, camera);
  })();
  return { renderer, scene, camera, onFrame: f => frames.push(f), onResize: f => { resizers.push(f); resize(); }, isOn: () => on };
}

// Edge-faded image card material (product photos sit on dark backgrounds).
export function cardMaterial(tex, opts = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { map: { value: tex }, uHover: { value: 0 }, uDim: { value: 1 }, uFade: { value: opts.fade ?? .16 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;uniform float uHover,uDim,uFade;varying vec2 vUv;
      void main(){
        vec4 c=texture2D(map,vUv);
        vec2 e=smoothstep(vec2(0.),vec2(uFade),vUv)*smoothstep(vec2(0.),vec2(uFade),1.-vUv);
        float a=e.x*e.y;
        vec3 col=c.rgb*(gl_FrontFacing?1.:.18)*uDim;
        // orange outline when hovered
        vec2 b=step(vec2(.012),vUv)*step(vec2(.012),1.-vUv);
        float edge=1.-b.x*b.y;
        col=mix(col,vec3(1.,.42,.07),edge*uHover);
        gl_FragColor=vec4(col,max(a,edge*uHover));
        #include <colorspace_fragment>
      }`,
  });
}
