// Floating product image that follows the cursor over the catalogue list.
// WebGL plane: bends with cursor velocity, RGB-splits, and liquid-wipes between products.
import * as THREE from 'three';

export function initHover(canvas) {
  const W = 340, H = 400;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-.5, .5, .5, -.5, 0, 10); camera.position.z = 1;
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
  const u = { uA: { value: blank }, uB: { value: blank }, uMix: { value: 1 }, uVel: { value: new THREE.Vector2() }, uT: { value: 0 }, uShow: { value: 0 }, uAspA: { value: 1 }, uAspB: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, uniforms: u,
    vertexShader: `uniform vec2 uVel;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;
      p.x+=sin(uv.y*3.1416)*uVel.x*.35; p.y+=sin(uv.x*3.1416)*uVel.y*.35;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D uA,uB;uniform float uMix,uT,uShow,uAspA,uAspB;uniform vec2 uVel;varying vec2 vUv;
      vec2 fit(vec2 uv,float a){float pa=${(W / H).toFixed(4)};vec2 s=a>pa?vec2(1.,pa/a):vec2(a/pa,1.);return (uv-.5)/s*1.02+.5;}
      vec4 tex(sampler2D t,vec2 uv,float a){vec2 q=fit(uv,a);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return vec4(0.);return texture2D(t,q);}
      void main(){
        vec2 uv=vUv;
        float wave=sin(uv.y*12.+uT*4.)*.008*length(uVel)*6.;
        uv.x+=wave;
        float edge=uMix*1.4-.2+sin(uv.x*10.+uT*3.)*.05;
        float m=smoothstep(edge-.15,edge,1.-uv.y);
        vec2 off=uVel*.04;
        vec4 a=vec4(tex(uA,uv+off,uAspA).r,tex(uA,uv,uAspA).g,tex(uA,uv-off,uAspA).b,tex(uA,uv,uAspA).a);
        vec4 b=vec4(tex(uB,uv+off,uAspB).r,tex(uB,uv,uAspB).g,tex(uB,uv-off,uAspB).b,tex(uB,uv,uAspB).a);
        vec4 c=mix(a,b,m);
        vec2 d=abs(vUv-.5);float card=step(d.x,.5)*step(d.y,.5);
        vec3 bg=mix(vec3(.11,.11,.12),vec3(.2,.08,.02),vUv.y);
        vec3 col=mix(bg,c.rgb,c.a);
        float r=smoothstep(.5,.49,max(d.x,d.y));
        gl_FragColor=vec4(col,r*uShow);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 24), mat);
  quad.scale.set(.86, .86, 1); scene.add(quad);

  const loader = new THREE.TextureLoader(), cache = {};
  const get = src => cache[src] || (cache[src] = loader.load(src, t => { t.colorSpace = THREE.SRGBColorSpace; t.userData.asp = t.image.width / t.image.height; }));
  let cur = null, show = 0, target = 0, x = innerWidth / 2, y = innerHeight / 2, px = x, py = y, vx = 0, vy = 0, mx = x, my = y;
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });

  function set(src) {
    if (!src) { target = 0; return; }
    target = 1;
    if (src === cur) return;
    const t = get(src);
    if (show < .05) { u.uA.value = t; u.uB.value = t; u.uMix.value = 1; }
    else { u.uA.value = u.uB.value; u.uAspA.value = u.uAspB.value; u.uB.value = t; u.uMix.value = 0; }
    cur = src;
  }
  const clock = new THREE.Clock();
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), .05);
    show += (target - show) * .14;
    canvas.classList.toggle('on', show > .02);
    if (show < .01 && target === 0) return;
    x += (mx - x) * .16; y += (my - y) * .16;
    vx += ((x - px) / 40 - vx) * .2; vy += ((y - py) / 40 - vy) * .2; px = x; py = y;
    canvas.style.transform = `translate(${x - W / 2}px, ${y - H / 2}px) rotate(${vx * 6}deg)`;
    u.uVel.value.set(THREE.MathUtils.clamp(vx, -1, 1), THREE.MathUtils.clamp(-vy, -1, 1));
    u.uT.value += dt; u.uMix.value = Math.min(1, u.uMix.value + dt * 2.2); u.uShow.value = show;
    if (u.uB.value.userData && u.uB.value.userData.asp) u.uAspB.value = u.uB.value.userData.asp;
    if (u.uA.value.userData && u.uA.value.userData.asp) u.uAspA.value = u.uA.value.userData.asp;
    quad.scale.set(.86 * (.7 + show * .3), .86 * (.7 + show * .3), 1);
    renderer.render(scene, camera);
  })();
  return { set };
}
