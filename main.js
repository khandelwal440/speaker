import { createSpeaker } from './speaker.js';
import { PRODUCTS, CATS, CONTACT } from './data.js';
import { bus } from './stage.js';
import { initSphere } from './sphere.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);
const mobile = () => innerWidth < 900;
const wa = text => `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
$('#yr').textContent = new Date().getFullYear();
$('#waMain').href = wa('Hi SR Pro Audio, I would like prices / dealer details for Vortech & Turbosonic products.');

/* ---------------- smooth scroll ---------------- */
const lenis = new Lenis({ lerp: .1 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : id, { offset: id === '#catalog' ? -40 : 0, duration: 1.6 });
}));
addEventListener('scroll', () => $('#nav').classList.toggle('scrolled', scrollY > 40), { passive: true });

/* ---------------- 3D speaker ---------------- */
const sp = createSpeaker($('#stage'));
const S = sp.state;
const P = S.pose;
addEventListener('pointermove', e => { S.mouse.x = e.clientX / innerWidth * 2 - 1; S.mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

/* ---- scene pose engine (same idea as the Cosmos site): every [data-pose] block is a
   keyframe "x,y,scale,rotX,rotY"; the speaker holds, then travels to the next one as you scroll ---- */
const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = t => t * t * (3 - 2 * t);
const parsePose = str => { const [x, y, s_, rx, ry] = str.split(',').map(Number); return { x, y, s: s_, rx, ry }; };
const scenes = $$('[data-pose]').map(el => ({ el, d: parsePose(el.dataset.pose), m: parsePose(el.dataset.poseM || el.dataset.pose), hold: el.dataset.hold !== undefined ? +el.dataset.hold : .5 }));
const contactEl = $('#contact'), warpEl = $('#numbers');
const FINALE = { d: { x: 2.55, y: -.5, s: .7, rx: -.15, ry: 6.05 }, m: { x: 1.05, y: -2.05, s: .42, rx: -.15, ry: 6.1 } };
const pose = { x: 0, y: 0, s: 1, rx: 0, ry: 0 };
const topOf = el => el.getBoundingClientRect().top + scrollY;
function scrollPose() {
  const vh = innerHeight, c = scrollY + vh / 2, mob = mobile();
  const pick = sc => mob ? sc.m : sc.d;
  let i = scenes.findIndex(sc => { const t0 = topOf(sc.el); return c >= t0 && c < t0 + sc.el.offsetHeight; });
  if (i < 0) i = c < topOf(scenes[0].el) ? 0 : scenes.length - 1;
  const cur = scenes[i], next = scenes[Math.min(i + 1, scenes.length - 1)];
  const t = clamp01((c - topOf(cur.el)) / cur.el.offsetHeight);
  const m = cur.hold >= 1 ? 0 : smooth(clamp01((t - cur.hold) / (1 - cur.hold)));
  const A = pick(cur), B = pick(next);
  for (const k in A) pose[k] = A[k] + (B[k] - A[k]) * m;
  // finale: the speaker rises back up behind the contact section
  const cr = contactEl.getBoundingClientRect();
  if (cr.top < vh) {
    const k = smooth(clamp01((vh - cr.top) / (vh * .9))), C = mob ? FINALE.m : FINALE.d;
    Object.assign(pose, { x: C.x, y: C.y - (1 - k) * 4, s: C.s, rx: C.rx, ry: C.ry - (1 - k) * 2 });
  }
  const show = scrollY < topOf(warpEl) + 10;   // clean: no speaker behind the contact section
  if (show !== scrollPose.vis) { scrollPose.vis = show; sp.setVisible(show); }
}
const intro = { k: 0 };          // 0 = behind the gate (small, turned away), 1 = following the scroll
gsap.ticker.add(() => {
  scrollPose();
  const k = intro.k;
  P.x = pose.x; P.y = pose.y; P.rx = pose.rx;
  P.s = pose.s * (.55 + .45 * k); P.ry = pose.ry - (1 - k) * 2.6;
});

const blend = { h: 0, e: 0 };
function applyPose() {
  S.explode = blend.e;
  S.out = gsap.utils.clamp(0, 1, blend.h * 1.4);
  S.waves = 1 - blend.h * .85;
  S.field = 1 - blend.e * .7;
}
let introDone = false;
ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true, onUpdate: sc => { blend.h = sc.progress; applyPose(); } });

/* statement section: the two giant lines slide in from opposite sides, captions step through */
const stLines = $$('.state-big .ln'), stCaps = $$('.state-cap li');
ScrollTrigger.create({
  trigger: '#statement', start: 'top bottom', end: 'bottom top', scrub: true,
  onUpdate: sc => {
    const p = sc.progress;
    gsap.set(stLines[0], { opacity: clamp01(p * 4 - .3), y: (1 - clamp01(p * 4 - .3)) * 30 });
    gsap.set(stLines[1], { opacity: clamp01(p * 4 - 1.1), y: (1 - clamp01(p * 4 - 1.1)) * 30 });
    const i = Math.min(3, Math.max(0, Math.floor((p - .2) / .6 * 4)));
    stCaps.forEach((li, k) => li.classList.toggle('on', k === i));
    // fade the whole pinned layer out before the next section slides in under it
    const out = clamp01((p - .7) / .08);
    gsap.set('.state-pin', { opacity: 1 - out, y: -out * 40 });
  },
});
const steps = $$('.anatomy-steps li');
ScrollTrigger.create({
  trigger: '#anatomy', start: 'top top', end: 'bottom bottom', scrub: true,
  onUpdate: s => {
    const p = s.progress;
    blend.e = gsap.utils.clamp(0, 1, (p - .08) / .5);
    // bring it back together at the very end so the next section feels like a release
    if (p > .82) blend.e *= 1 - (p - .82) / .18;
    applyPose();
    const i = p < .33 ? 0 : p < .62 ? 1 : 2;
    steps.forEach((li, k) => li.classList.toggle('on', k === i));
  },
});

// part labels that follow the exploded parts
const labelsEl = $('#labels');
const labels = sp.partNames.map(n => {
  const d = document.createElement('div'); d.className = 'label'; d.innerHTML = `<i></i><span>${n}</span>`;
  labelsEl.appendChild(d); return { n, d };
});
gsap.ticker.add(() => {
  const o = gsap.utils.clamp(0, 1, (S.explode - .35) / .4);
  for (const { n, d } of labels) {
    if (o <= 0) { d.style.opacity = 0; continue; }
    const p = sp.project(n); if (!p) continue;
    d.style.opacity = o;
    d.style.transform = `translate(${p.x - 4}px, ${p.y - 4}px)`;
  }
});

/* ---------------- sound (synth bass loop) ---------------- */
let ac, analyser, master, lowpass, timer, nextT = 0, step16 = 0, muffled = false;
const lvlBuf = new Uint8Array(256);
const BPM = 118, SPB = 60 / BPM / 4;
function kick(t, v = 1) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.001, t + .45);
  o.connect(g).connect(master); o.start(t); o.stop(t + .5);
}
function bass(t, f) {
  const o = ac.createOscillator(), f2 = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.value = f; f2.type = 'lowpass'; f2.frequency.setValueAtTime(600, t); f2.frequency.exponentialRampToValueAtTime(120, t + .2);
  g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + SPB * 1.8);
  o.connect(f2).connect(g).connect(master); o.start(t); o.stop(t + SPB * 2);
}
function hat(t) {
  const b = ac.createBuffer(1, ac.sampleRate * .05, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; hp.type = 'highpass'; hp.frequency.value = 8000; g.gain.value = .08;
  s.connect(hp).connect(g).connect(ac.destination); s.start(t);
}
const bassLine = [55, 0, 0, 55, 0, 0, 65.4, 0, 55, 0, 0, 49, 0, 0, 73.4, 0];
function schedule() {
  while (nextT < ac.currentTime + .12) {
    const s = step16 % 16;
    if (s % 4 === 0) kick(nextT, s === 8 ? .85 : 1);
    if (bassLine[s]) bass(nextT, bassLine[s]);
    if (s % 4 === 2) hat(nextT);
    nextT += SPB; step16++;
  }
}
$('#soundBtn').addEventListener('click', async e => {
  const btn = e.currentTarget, on = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', on); btn.querySelector('.sound-label').textContent = on ? 'Sound on' : 'Sound off';
  if (on) {
    if (!ac) {
      ac = new AudioContext(); master = ac.createGain(); master.gain.value = .7;
      analyser = ac.createAnalyser(); analyser.fftSize = 512;
      lowpass = ac.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.frequency.value = 20000; lowpass.Q.value = 4;
      master.connect(lowpass).connect(analyser); analyser.connect(ac.destination);
    }
    await ac.resume(); nextT = ac.currentTime + .05; step16 = 0;
    timer = setInterval(schedule, 25); S.audioDriven = true;
    Object.assign(bus, { audio: true, bins: lvlBuf, sampleRate: ac.sampleRate, fft: analyser.fftSize });
  } else { clearInterval(timer); S.audioDriven = false; bus.audio = false; ac && ac.suspend(); }
});

// hero meter + audio level
const meter = $$('.hero-meter i');
let fakeEnv = 0;
S.beatCb = v => { fakeEnv = v; };
gsap.ticker.add(() => {
  // x-ray "looks inside" the speaker -> the music goes muffled, like hearing it through the box
  if (lowpass && S.xrayActive !== muffled) {
    muffled = S.xrayActive;
    lowpass.frequency.setTargetAtTime(muffled ? 380 : 20000, ac.currentTime, muffled ? .08 : .25);
  }
  let lvl;
  if (S.audioDriven && analyser) {
    analyser.getByteFrequencyData(lvlBuf);
    let sum = 0; for (let i = 1; i < 12; i++) sum += lvlBuf[i];
    lvl = Math.min(1, Math.max(0, (sum / 11 - 90) / 140));
    S.level = lvl; bus.level = lvl; bus.env = lvl;
    meter.forEach((m, i) => { m.style.height = 6 + (lvlBuf[2 + i * 8] / 255) * 34 + 'px'; });
  } else {
    fakeEnv *= .9; bus.env = fakeEnv;
    meter.forEach((m, i) => { m.style.height = 6 + fakeEnv * 34 * (0.4 + .6 * Math.abs(Math.sin(i * 1.7 + performance.now() / 300))) + 'px'; });
  }
});

/* ---------------- split headings ---------------- */
$$('.split').forEach(el => {
  const walk = node => [...node.childNodes].forEach(c => {
    if (c.nodeType === 3) {
      const frag = document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) return frag.append(' ');
        const o = document.createElement('span'); o.className = 'w';
        const i = document.createElement('span'); i.textContent = w; o.append(i); frag.append(o);
      });
      c.replaceWith(frag);
    } else walk(c);
  });
  walk(el);
});
function revealSplit(el, delay = 0) {
  return gsap.from($$('.w > span', el), { yPercent: 110, rotate: 4, duration: 1.1, ease: 'expo.out', stagger: .06, delay });
}

/* ---------------- loader + intro ---------------- */
const pct = $('#loadPct');
const prog = { v: 0 };
const ready = Promise.all([document.fonts.ready, new Promise(r => setTimeout(r, 700))]);
gsap.to(prog, { v: 90, duration: 1.2, ease: 'power2.out', onUpdate: () => pct.textContent = prog.v | 0 });
// behind the gate: speaker small and turned away, headline hidden
S.title = 0; S.xrayAllowed = false;
const heroBits = $('.hero-kicker, .hero-title, .hero .lede, .hero .cta-row');
gsap.set(heroBits, { y: 30, opacity: 0 });
lenis.stop();
ready.then(() => gsap.to(prog, {
  v: 100, duration: .3, onUpdate: () => pct.textContent = prog.v | 0,
  onComplete: () => $('#loader').classList.add('ready'),
}));
$$('[data-enter]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.enter === 'sound' && $('#soundBtn').getAttribute('aria-pressed') !== 'true') $('#soundBtn').click();
  $('#loader').classList.add('done');
  lenis.start();
  gsap.to(intro, { k: 1, duration: 2.4, ease: 'expo.out' });
  gsap.to(S, { title: 0, duration: 1.8, delay: .35, ease: 'power2.out', onComplete: () => { introDone = true; S.xrayAllowed = true; } });
  gsap.to(heroBits, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: .08, delay: .5 });
  $$('[data-count]').forEach(el => {
    const n = +el.dataset.count, o = { v: 0 };
    gsap.to(o, { v: n, duration: 2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true }, onUpdate: () => el.textContent = Math.round(o.v).toLocaleString('en-IN') });
  });
}, { once: true }));

// headings reveal on scroll (except hero)
$$('section:not(.hero) .split').forEach(el => {
  const words = $$('.w > span', el);
  gsap.set(words, { yPercent: 110 });
  ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => gsap.to(words, { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: .06 }) });
});
gsap.utils.toArray('.sub, .contact-row, .contact .cta-row').forEach(el =>
  gsap.from(el, { y: 50, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));

/* ---------------- tilt ---------------- */
function tilt(el, amt = 8) {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', x * 100 + '%'); el.style.setProperty('--my', y * 100 + '%');
    gsap.to(el, { rotateY: (x - .5) * amt, rotateX: (.5 - y) * amt, duration: .5, ease: 'power2.out', transformPerspective: 900 });
  });
  el.addEventListener('pointerleave', () => gsap.to(el, { rotateX: 0, rotateY: 0, duration: .8, ease: 'elastic.out(1,.5)' }));
}
$$('.tilt').forEach(el => tilt(el, 6));

/* ---------------- catalog ---------------- */
const grid = $('#grid');
const filt = { cat: 'all', brand: 'all' };
const keyOf = p => p.key || p.id;
const headline = p => p.cat === 'amps' ? [p.max.toLocaleString('en-IN'), 'W / ch max'] : p.watt ? [String(p.watt), 'watts'] : null;
const serLine = p => {
  if (p.cat === 'mics') return 'Vortech microphone';
  if (p.cat === 'dsp') return 'Vortech processor';
  if (p.cat === 'amps') return `${p.series} · ${p.ch}-channel amplifier`;
  return `${p.series} series${p.inch ? ' · ' + p.inch + '"' : ''} · ${p.cat === 'woofers' ? 'Loudspeaker driver' : 'Compression driver'}`;
};
grid.classList.add('pgrid');
grid.innerHTML = PRODUCTS.map(p => {
  const h = headline(p);
  return `<article class="pc" role="button" data-key="${keyOf(p)}" data-cat="${p.cat}" data-brand="${p.brand}" tabindex="0">
    <div class="pc-img"><span class="r-n"></span><span class="pc-brand">${p.brand}</span><img src="assets/p/cut/${p.id}.webp" alt="${p.brand} ${p.name}" loading="lazy"></div>
    <div class="pc-body"><h3>${p.name}</h3><p>${serLine(p)}</p>
      <div class="pc-foot"><span class="pc-val">${h ? `${h[0]}<small>${h[1] === 'watts' ? ' W' : ' W/ch'}</small>` : `<small>${p.cat === 'mics' ? 'Microphone' : 'Processor'}</small>`}</span><span class="pc-go">→</span></div></div>
  </article>`;
}).join('');
const cards = $$('.pc', grid);
// gentle 3D tilt + spotlight that follows the cursor
cards.forEach(c => {
  const rx = gsap.quickTo(c, 'rotateX', { duration: .5, ease: 'power3' }), ry = gsap.quickTo(c, 'rotateY', { duration: .5, ease: 'power3' });
  gsap.set(c, { transformPerspective: 900 });
  c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    rx((.5 - y) * 8); ry((x - .5) * 10);
    c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
  });
  c.addEventListener('pointerleave', () => { rx(0); ry(0); });
});
function numberRows() {
  let n = 0;
  cards.forEach(c => { if (!c.classList.contains('hide')) $('.r-n', c).textContent = String(++n).padStart(2, '0'); });
  $('#catCount').textContent = n;
}
numberRows();

const count = (cat, brand) => PRODUCTS.filter(p => (cat === 'all' || p.cat === cat) && (brand === 'all' || p.brand === brand)).length;
function renderTabs() {
  $('#catTabs').innerHTML = [{ id: 'all', label: 'All' }, ...CATS].map(c => `<button role="tab" data-cat="${c.id}" class="${filt.cat === c.id ? 'on' : ''}">${c.label}<sup>${count(c.id, filt.brand)}</sup></button>`).join('');
  $('#brandTabs').innerHTML = ['all', 'Vortech', 'Turbosonic'].map(b => `<button role="tab" data-brand="${b}" class="${filt.brand === b ? 'on' : ''}">${b === 'all' ? 'Both brands' : b}</button>`).join('');
}
function applyFilter() {
  renderTabs();
  const shown = [];
  cards.forEach(c => {
    const ok = (filt.cat === 'all' || c.dataset.cat === filt.cat) && (filt.brand === 'all' || c.dataset.brand === filt.brand);
    c.classList.toggle('hide', !ok); if (ok) shown.push(c);
  });
  numberRows();
  gsap.fromTo(shown, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .8, ease: 'power3.out', stagger: .02, overwrite: true });
  ScrollTrigger.refresh();
}
$('#catTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { filt.cat = b.dataset.cat; applyFilter(); } });
$('#brandTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { filt.brand = b.dataset.brand; applyFilter(); } });
$$('.scard [data-brand], .scard [data-cat]').forEach(a => a.addEventListener('click', () => {
  filt.brand = a.dataset.brand || 'all'; filt.cat = a.dataset.cat || 'all'; applyFilter();
}));
renderTabs();
ScrollTrigger.batch(cards, { start: 'top 95%', once: true, onEnter: b => gsap.from(b, { opacity: 0, y: 24, duration: .8, ease: 'power3.out', stagger: .04 }) });

/* ---------------- modal ---------------- */
const modal = $('#modal');
function openModal(key) {
  const p = PRODUCTS.find(x => keyOf(x) === key); if (!p) return;
  $('#mImg').src = `assets/p/cut/${p.id}.webp`; $('#mImg').alt = `${p.brand} ${p.name}`;
  $('#mSeries').textContent = `${p.brand} · ${serLine(p)}`;
  $('#mTitle').textContent = p.name;
  $('#mSpecs').innerHTML = p.specs.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  $('#mWa').href = wa(`Hi SR Pro Audio, please share price & availability for ${p.brand} ${p.name}.`);
  modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); lenis.stop();
  $('.modal-x').focus();
}
function closeModal() { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); lenis.start(); }
grid.addEventListener('click', e => { const c = e.target.closest('.pc'); if (c) openModal(c.dataset.key); });
grid.addEventListener('keydown', e => { if (e.key === 'Enter') { const c = e.target.closest('.pc'); if (c) openModal(c.dataset.key); } });
document.addEventListener('click', e => { const b = e.target.closest('.use-picks [data-open], .cmp [data-open]'); if (b) openModal(b.dataset.open); });

/* ---------------- compare ---------------- */
{
  const DRV = PRODUCTS.filter(p => p.cat === 'woofers');
  const pick = ['15-lx500', '18-lx2500', 'sp21-4000'];
  const maxW = Math.max(...DRV.map(p => p.watt));
  const spec = (p, k) => (p.specs.find(s => s[0] === k) || [, '—'])[1];
  const ROWS = ['Frequency', 'Sensitivity', 'Impedance', 'Voice coil'];
  const col = (p, i) => `<div class="cmp-col" data-i="${i}">
    <select aria-label="Choose woofer ${i + 1}">${DRV.map(d => `<option value="${d.id}" ${d.id === p.id ? 'selected' : ''}>${d.brand} ${d.name}</option>`).join('')}</select>
    <div class="cmp-img"><img src="assets/p/cut/${p.id}.webp" alt="${p.brand} ${p.name}"></div>
    <h3>${p.name}</h3><p class="cmp-ser">${p.brand} · ${p.series}${p.inch ? ' · ' + p.inch + '"' : ''}</p>
    <div class="cmp-power"><b>${p.watt.toLocaleString('en-IN')}<small> W</small></b><i><s style="--v:${p.watt / maxW}"></s></i></div>
    <dl>${ROWS.map(k => `<dt>${k}</dt><dd>${spec(p, k)}</dd>`).join('')}</dl>
    <button class="btn btn-ghost" data-open="${p.id}">Price &amp; details ›</button>
  </div>`;
  const render = () => {
    $('#cmp').innerHTML = pick.map((id, i) => col(DRV.find(d => d.id === id), i)).join('');
    requestAnimationFrame(() => $$('.cmp-power s').forEach(s => s.style.transform = `scaleX(${s.style.getPropertyValue('--v')})`));
  };
  render();
  $('#cmp').addEventListener('change', e => { const c = e.target.closest('.cmp-col'); if (!c) return; pick[+c.dataset.i] = e.target.value; render(); gsap.from(`.cmp-col[data-i="${c.dataset.i}"] .cmp-img img`, { scale: .8, opacity: 0, duration: .7, ease: 'expo.out' }); });
  gsap.from('.cmp-col', { y: 60, opacity: 0, duration: 1, ease: 'expo.out', stagger: .12, scrollTrigger: { trigger: '#cmp', start: 'top 80%', once: true } });
}

/* ---------------- sound in use: horizontal scroll ---------------- */
{
  const track = $('#usesTrack'), bar = $('#usesBar');
  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    const dist = () => track.scrollWidth - innerWidth + 80;
    gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#uses', start: 'top top', end: () => '+=' + dist(), pin: '.uses-pin', scrub: .8, invalidateOnRefresh: true, onUpdate: s => bar.style.transform = `scaleX(${s.progress})` } });
    $$('.use').forEach(u => gsap.fromTo($('.use-img img', u), { scale: .8, rotate: -6 }, { scale: 1.05, rotate: 4, ease: 'none', scrollTrigger: { trigger: '#uses', start: 'top top', end: () => '+=' + dist(), scrub: true } }));
  });
}

/* ---------------- why SR bento ---------------- */
gsap.from('.bento .b', { y: 50, opacity: 0, duration: 1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: '.bento', start: 'top 80%', once: true } });
$$('[data-wa]').forEach(a => { a.href = wa('Hi SR Pro Audio, I need help choosing the right setup.'); a.target = '_blank'; a.rel = 'noopener'; });

/* ---------------- dealer finder + FAQ ---------------- */
{
  let mode = 'find';
  $$('#dealerForm [data-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; }));
  $('#dealerForm').addEventListener('submit', e => {
    e.preventDefault();
    const st = $('#dState').value, city = $('#dCity').value.trim();
    const where = city ? `${city}, ${st}` : st;
    const msg = mode === 'become' ? `Hi SR Pro Audio, I want to become a dealer in ${where}.` : `Hi SR Pro Audio, please share the nearest dealer in ${where}.`;
    open(wa(msg), '_blank', 'noopener');
  });
  $$('#faq details').forEach(d => d.addEventListener('toggle', () => { if (d.open) $$('#faq details').forEach(o => { if (o !== d) o.open = false; }); ScrollTrigger.refresh(); }));
  gsap.from('.dealer-card, .faq', { y: 50, opacity: 0, duration: 1, ease: 'expo.out', stagger: .12, scrollTrigger: { trigger: '#dealers', start: 'top 80%', once: true } });
}
modal.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });

/* ---------------- power bars ---------------- */
const amps = PRODUCTS.filter(p => p.cat === 'amps').sort((a, b) => b.max - a.max);
const top = amps[0].max;
$('#powerBars').innerHTML = amps.map(p => `<div class="pbar" data-img="${p.id}">
  <div class="pbar-name">${p.name}<small>${p.brand} · ${p.ch} ch · ${p.specs.find(s => s[0] === 'Circuit')[1]}</small></div>
  <div class="pbar-track"><div class="pbar-fill" data-v="${p.max / top}"></div></div>
  <div class="pbar-val" data-v="${p.max}">0<small>W</small></div></div>`).join('');
/* ---------------- amplifier stage: scroll through the list, the cut-out amp, watts and bar follow ---------------- */
const pbars = $$('.pbar');
$('#ampImgs').innerHTML = amps.map((p, i) => `<img src="assets/p/cut/${p.id}.webp" alt="${p.brand} ${p.name}" data-i="${i}">`).join('');
$('#ampN').textContent = String(amps.length).padStart(2, '0');
const ampImgs = $$('#ampImgs img'), wattO = { v: 0 }, filled = new Set();
let ampI = -1;
const fillRow = i => {
  if (filled.has(i)) return; filled.add(i);
  const row = pbars[i], fill = $('.pbar-fill', row), val = $('.pbar-val', row), o = { v: 0 };
  gsap.to(fill, { scaleX: +fill.dataset.v, duration: 1.4, ease: 'expo.out' });
  gsap.to(o, { v: +val.dataset.v, duration: 1.4, ease: 'expo.out', onUpdate: () => val.firstChild.nodeValue = Math.round(o.v).toLocaleString('en-IN') });
};
const setAmp = i => {
  if (i === ampI) return; const dir = ampI < 0 || i > ampI ? 1 : -1, prev = ampImgs[ampI]; ampI = i;
  const p = amps[i];
  pbars.forEach((r, k) => r.classList.toggle('on', k === i));
  for (let k = 0; k <= i; k++) fillRow(k);
  if (prev) gsap.to(prev, { opacity: 0, xPercent: -30 * dir, rotateY: -25 * dir, scale: .85, duration: .7, ease: 'power3.in', overwrite: true });
  gsap.fromTo(ampImgs[i], { opacity: 0, xPercent: 40 * dir, rotateY: 30 * dir, scale: .8 }, { opacity: 1, xPercent: 0, rotateY: 0, scale: 1, duration: 1.1, delay: prev ? .15 : 0, ease: 'expo.out', overwrite: true });
  gsap.to(wattO, { v: p.max, duration: 1.2, ease: 'expo.out', onUpdate: () => $('#ampWatt').textContent = Math.round(wattO.v).toLocaleString('en-IN') + 'W' });
  $('#ampBrand').textContent = `${p.brand} · ${p.ch} channel`;
  $('#ampName').textContent = p.name;
  $('#ampOhm').textContent = p.specs.filter(s => /Ω/.test(s[0])).map(s => `${s[0]} ${s[1]}`).join('  ·  ');
  $('#ampI').textContent = String(i + 1).padStart(2, '0');
  gsap.fromTo('.amp-meta > *', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .6, stagger: .06, ease: 'power3.out', overwrite: true });
};
pbars.forEach((row, i) => {
  ScrollTrigger.create({ trigger: row, start: 'top 58%', end: 'bottom 58%', onToggle: s => s.isActive && setAmp(i) });
  row.addEventListener('pointerenter', () => setAmp(i));
  row.addEventListener('click', () => openModal(keyOf(amps[i])));
});
setAmp(0);
gsap.to('#ampImgs', { y: -14, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
gsap.fromTo('#ampWatt', { yPercent: 18 }, { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '.power-wrap', start: 'top bottom', end: 'bottom top', scrub: true } });

/* ---------------- contact particle sphere ---------------- */


/* ---------------- numbers: lines rise, grey line fills with ink on scroll, cards + bars stagger in ---------------- */
{
  const nCards = $$('.numbers-grid > div');
  gsap.set('.numbers-h .nl > span', { yPercent: 110 });
  gsap.set(nCards, { y: 50, opacity: 0 });
  gsap.timeline({ scrollTrigger: { trigger: '#numbers', start: 'top 70%', once: true } })
    .from('#numbers .eyebrow', { opacity: 0, y: 14, duration: .6, ease: 'power3.out' })
    .to('.numbers-h .nl > span', { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: .12 }, '-=.3')
    .to(nCards, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: .1 }, '-=.6')
    .to('.nbar b', { scaleX: 1, duration: 1.4, ease: 'power3.inOut', stagger: .1 }, '-=.8');
  gsap.to('.numbers-h .fill', { backgroundPosition: '0% 0', ease: 'none', scrollTrigger: { trigger: '.numbers-h', start: 'top 75%', end: 'top 25%', scrub: true } });
}

/* ---------------- 3D product showcase ---------------- */
const SHOW = ['m-500', 'vt-660', 'vt-260'].map(k => PRODUCTS.find(p => keyOf(p) === k));
$('#showItems').innerHTML = SHOW.map((p, i) => `<article class="show-item" data-i="${i}">
  <span class="show-n">0${i + 1} / 03</span>
  <h3>${p.name}</h3>
  <p class="show-ser">${p.brand} · ${serLine(p)}</p>
  <dl>${p.specs.slice(0, 4).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
  <button class="link-arrow" data-open="${keyOf(p)}">Full specs &amp; price →</button>
</article>`).join('');
$('#showItems').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openModal(b.dataset.open); });
// real catalogue photos (black backgrounds) on a dark studio card; lighten-blend melts the photo edge into the card
$('#showCard').innerHTML = SHOW.map((p, i) => `<figure class="show-ph${p.id === 'vt-660' ? ' tall' : p.id === 'vt-260' ? ' wide' : ''}" data-i="${i}">
  <img src="assets/p/cut/${p.id}.webp" alt="${p.brand} ${p.name}">
  <figcaption><span>${p.brand}</span>${p.name}</figcaption>
</figure>`).join('') + '<i class="show-glow"></i>';
const showItems = $$('.show-item'), showProg = $$('#showProg i'), showPh = $$('.show-ph');
let showI = -1;
const setShow = i => {
  if (i === showI) return; const prev = showI; showI = i;
  showItems.forEach((el, k) => el.classList.toggle('on', k === i));
  showProg.forEach((el, k) => el.classList.toggle('on', k === i));
  showPh.forEach((el, k) => el.classList.toggle('on', k === i));
  const img = $('img', showPh[i]), dir = prev < 0 || i > prev ? 1 : -1;
  gsap.fromTo(img, { yPercent: 18 * dir, scale: .86, rotate: 4 * dir, opacity: 0 }, { yPercent: 0, scale: 1, rotate: 0, opacity: 1, duration: 1.1, ease: 'expo.out', overwrite: true });
};
ScrollTrigger.create({
  trigger: '#showcase', start: 'top top', end: 'bottom bottom',
  onUpdate: s => setShow(Math.min(2, Math.floor(s.progress * 3))),
});
setShow(0);
gsap.fromTo('#showCard', { scale: .9, y: 60 }, { scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: '#showcase', start: 'top bottom', end: 'top top', scrub: true } });
if (matchMedia('(hover: hover)').matches) {
  const card = $('#showCard'), rx = gsap.quickTo(card, 'rotateX', { duration: .8, ease: 'power3' }), ry = gsap.quickTo(card, 'rotateY', { duration: .8, ease: 'power3' });
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    rx((.5 - y) * 10); ry((x - .5) * 12);
    card.style.setProperty('--mx', x * 100 + '%'); card.style.setProperty('--my', y * 100 + '%');
  });
  card.addEventListener('pointerleave', () => { rx(0); ry(0); });
}
$('#showCard').addEventListener('click', () => openModal(keyOf(SHOW[showI])));

/* ---------------- stacking brand cards ---------------- */
const scards = $$('.scard');
scards.forEach((c, i) => {
  const next = scards[i + 1]; if (!next) return;
  gsap.fromTo(c, { scale: 1 }, {
    scale: .95 - (scards.length - i) * .01, ease: 'none',
    scrollTrigger: { trigger: next, start: 'top 95%', end: 'top 15%', scrub: true },
  });
});
scards.forEach(c => {
  const img = $('.scard-img img', c), big = $('.scard-big', c);
  gsap.fromTo(img, { scale: .9, y: 30 }, { scale: 1, y: -10, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo(big, { xPercent: 0 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
});

/* ---------------- mega contact type: letters react to the cursor and the kick ---------------- */
const chars = [];
$$('#mega > span').forEach(line => {
  const walk = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      [...n.textContent].forEach(ch => {
        if (ch === ' ') return frag.append(' ');
        const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.setAttribute('aria-hidden', 'true'); frag.append(s); chars.push(s);
      });
      n.replaceWith(frag);
    } else walk(n);
  });
  walk(line);
});
let megaOn = false, mgx = -9999, mgy = -9999;
ScrollTrigger.create({ trigger: '#mega', start: 'top bottom', end: 'bottom top', onToggle: s => { megaOn = s.isActive; } });
addEventListener('pointermove', e => { mgx = e.clientX; mgy = e.clientY; }, { passive: true });
gsap.from(chars, { yPercent: 60, opacity: 0, stagger: .02, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#mega', start: 'top 80%', once: true } });
gsap.ticker.add(() => {
  return;   // clean: letters no longer react to the cursor
  const env = bus.env;
  for (const c of chars) {
    const r = c.getBoundingClientRect();
    const d = Math.hypot(r.left + r.width / 2 - mgx, r.top + r.height / 2 - mgy);
    const k = Math.max(0, 1 - d / 320);
    c.style.setProperty('--w', Math.round(200 + 700 * (1 - k * .9) * (1 - env * .15)));
    c.style.transform = `scaleY(${1 + k * .35 + env * .12})`;
    c.style.color = k > .45 ? 'var(--orange)' : '';
  }
});

/* ---------------- cursor + magnetic ---------------- */
const cur = $('#cursor');
const cx = gsap.quickTo(cur, 'x', { duration: .35, ease: 'power3' }), cy = gsap.quickTo(cur, 'y', { duration: .35, ease: 'power3' });
addEventListener('pointermove', e => { cx(e.clientX); cy(e.clientY); }, { passive: true });
document.addEventListener('pointerover', e => cur.classList.toggle('big', !!e.target.closest('a, button, .row')));
gsap.ticker.add(() => cur.classList.toggle('xray', S.xrayActive));
$$('.magnetic').forEach(el => {
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * .3, y: (e.clientY - r.top - r.height / 2) * .4, duration: .4 }); });
  el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: .7, ease: 'elastic.out(1,.4)' }));
});
