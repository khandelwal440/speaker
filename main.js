import { createSpeaker } from './speaker.js';
import { PRODUCTS, CATS, CONTACT } from './data.js';
import { bus } from './stage.js';
import { initSpectrum } from './spectrum.js';
import { initShowroom } from './showroom.js';
import { initRack } from './rack.js';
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
const heroPose = () => mobile() ? { x: 0, y: .62, s: .78, rx: -.25, ry: .45 } : { x: 1.25, y: .05, s: 1.05, rx: -.32, ry: .55 };
const anatPose = () => mobile() ? { x: -.3, y: .7, s: .5, rx: -.2, ry: .9 } : { x: 1.25, y: .05, s: .8, rx: -.22, ry: .92 };
Object.assign(P, heroPose());

addEventListener('pointermove', e => { S.mouse.x = e.clientX / innerWidth * 2 - 1; S.mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

// hero -> anatomy pose blend, then explode while the anatomy section is pinned
const blend = { h: 0, e: 0 };
function applyPose() {
  const a = heroPose(), b = anatPose();
  for (const k in a) P[k] = a[k] + (b[k] - a[k]) * blend.h;
  S.explode = blend.e;
}
ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true, onUpdate: s => { blend.h = s.progress; applyPose(); } });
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
// stop rendering once the solid sections cover the canvas
ScrollTrigger.create({ trigger: '.marquee', start: 'bottom top', onEnter: () => sp.setVisible(false), onLeaveBack: () => sp.setVisible(true) });
addEventListener('resize', applyPose);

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
let ac, analyser, master, timer, nextT = 0, step16 = 0;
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
      master.connect(analyser); analyser.connect(ac.destination);
    }
    await ac.resume(); nextT = ac.currentTime + .05; step16 = 0;
    timer = setInterval(schedule, 25); S.audioDriven = true;
    Object.assign(bus, { audio: true, bins: lvlBuf, sampleRate: ac.sampleRate, fft: analyser.fftSize });
  } else { clearInterval(timer); S.audioDriven = false; bus.audio = false; ac && ac.suspend(); }
});
$$('[data-sound]').forEach(b => b.addEventListener('click', () => { if ($('#soundBtn').getAttribute('aria-pressed') !== 'true') $('#soundBtn').click(); }));

// hero meter + audio level
const meter = $$('.hero-meter i');
let fakeEnv = 0;
S.beatCb = v => { fakeEnv = v; };
gsap.ticker.add(() => {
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
ready.then(() => gsap.to(prog, {
  v: 100, duration: .3, onUpdate: () => pct.textContent = prog.v | 0, onComplete: () => {
    $('#loader').classList.add('done');
    revealSplit($('.hero h1'), .2);
    gsap.from('.hero .eyebrow, .hero .lede, .hero .cta-row, .hero-stats > div, .hero-hint', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: .08, delay: .35 });
    gsap.from(P, { s: .4, ry: P.ry - 2.4, duration: 2.2, ease: 'expo.out', onUpdate: () => {} });
    $$('[data-count]').forEach(el => {
      const n = +el.dataset.count, o = { v: 0 };
      gsap.to(o, { v: n, duration: 2, delay: .6, ease: 'power3.out', onUpdate: () => el.textContent = Math.round(o.v).toLocaleString('en-IN') });
    });
  },
}));

// headings reveal on scroll (except hero)
$$('section:not(.hero) .split').forEach(el => {
  const words = $$('.w > span', el);
  gsap.set(words, { yPercent: 110 });
  ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => gsap.to(words, { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: .06 }) });
});
gsap.utils.toArray('.brand-card, .sub, .contact-row, .contact .cta-row').forEach(el =>
  gsap.from(el, { y: 50, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));

/* ---------------- marquee ---------------- */
const mq = gsap.to('.marquee-track', { xPercent: -50, duration: 22, ease: 'none', repeat: -1 });
lenis.on('scroll', ({ velocity }) => { mq.timeScale(1 + Math.min(Math.abs(velocity) * .25, 5)); gsap.to(mq, { timeScale: 1, duration: .8, overwrite: true }); });

/* ---------------- lineup parallax ---------------- */
gsap.fromTo('.lineup-shot img', { scale: 1.25, yPercent: -6 }, { scale: 1, yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.lineup-shot', start: 'top bottom', end: 'bottom top', scrub: true } });
gsap.from('.lineup-shot', { clipPath: 'inset(18% 12% 18% 12% round 24px)', ease: 'none', scrollTrigger: { trigger: '.lineup-shot', start: 'top bottom', end: 'center center', scrub: true } });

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
grid.innerHTML = PRODUCTS.map(p => {
  const h = headline(p);
  const chips = p.specs.filter(s => s[0] !== 'Power' && s[0] !== 'Circuit').slice(0, 3).map(s => `<span>${s[1]}</span>`).join('');
  const circuit = p.specs.find(s => s[0] === 'Circuit');
  return `<article class="card${p.tall ? ' tall' : ''}" data-key="${keyOf(p)}" data-cat="${p.cat}" data-brand="${p.brand}" tabindex="0">
    <div class="card-img"><img src="assets/p/${p.id}.webp" alt="${p.brand} ${p.name}" loading="lazy">
      <span class="card-badge ${p.brand.toLowerCase()}">${p.brand}</span>
      ${h ? `<div class="card-watt">${h[0]}<small>${h[1]}</small></div>` : ''}
    </div>
    <div class="card-body"><h3>${p.name}</h3><p class="ser">${serLine(p)}</p><div class="chips">${chips}${circuit ? `<span>${circuit[1]}</span>` : ''}</div></div>
  </article>`;
}).join('');
const cards = $$('.card', grid);
cards.forEach(c => tilt(c, 10));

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
  gsap.fromTo(shown, { y: 40, opacity: 0, rotateX: -12 }, { y: 0, opacity: 1, rotateX: 0, duration: .8, ease: 'expo.out', stagger: .03, overwrite: true });
  ScrollTrigger.refresh();
}
$('#catTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { filt.cat = b.dataset.cat; applyFilter(); } });
$('#brandTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { filt.brand = b.dataset.brand; applyFilter(); } });
$$('.brand-card [data-brand]').forEach(a => a.addEventListener('click', () => { filt.brand = a.dataset.brand; filt.cat = 'all'; applyFilter(); }));
renderTabs();
ScrollTrigger.batch(cards, { start: 'top 92%', once: true, onEnter: b => gsap.from(b, { y: 60, opacity: 0, rotateX: -15, duration: 1, ease: 'expo.out', stagger: .06 }) });

/* ---------------- modal ---------------- */
const modal = $('#modal');
function openModal(key) {
  const p = PRODUCTS.find(x => keyOf(x) === key); if (!p) return;
  $('#mImg').src = `assets/p/${p.id}.webp`; $('#mImg').alt = `${p.brand} ${p.name}`;
  $('#mSeries').textContent = `${p.brand} · ${serLine(p)}`;
  $('#mTitle').textContent = p.name;
  $('#mSpecs').innerHTML = p.specs.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  $('#mWa').href = wa(`Hi SR Pro Audio, please share price & availability for ${p.brand} ${p.name}.`);
  modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); lenis.stop();
  $('.modal-x').focus();
}
function closeModal() { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); lenis.start(); }
grid.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) openModal(c.dataset.key); });
grid.addEventListener('keydown', e => { if (e.key === 'Enter') { const c = e.target.closest('.card'); if (c) openModal(c.dataset.key); } });
modal.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });

/* ---------------- power bars ---------------- */
const amps = PRODUCTS.filter(p => p.cat === 'amps').sort((a, b) => b.max - a.max);
const top = amps[0].max;
$('#powerBars').innerHTML = amps.map(p => `<div class="pbar" data-img="${p.id}">
  <div class="pbar-name">${p.name}<small>${p.brand} · ${p.ch} ch · ${p.specs.find(s => s[0] === 'Circuit')[1]}</small></div>
  <div class="pbar-track"><div class="pbar-fill" data-v="${p.max / top}"></div></div>
  <div class="pbar-val" data-v="${p.max}">0<small>W</small></div></div>`).join('');
$$('.pbar').forEach((row, i) => {
  const fill = $('.pbar-fill', row), val = $('.pbar-val', row), o = { v: 0 };
  ScrollTrigger.create({ trigger: row, start: 'top 90%', once: true, onEnter: () => {
    gsap.to(fill, { scaleX: +fill.dataset.v, duration: 1.6, ease: 'expo.out', delay: i * .05 });
    gsap.to(o, { v: +val.dataset.v, duration: 1.6, ease: 'expo.out', delay: i * .05, onUpdate: () => val.firstChild.nodeValue = Math.round(o.v).toLocaleString('en-IN') });
  } });
});

/* ---------------- 3D spectrum ---------------- */
const spec = initSpectrum($('#specCanvas'));
const bandEls = $$('.band');
ScrollTrigger.create({
  trigger: '#spectrum', start: 'top top', end: 'bottom bottom', scrub: true,
  onUpdate: s => {
    spec.p = s.progress;
    const b = s.progress < .36 ? 0 : s.progress < .7 ? 1 : 2;
    if (b !== spec.band) { spec.band = b; bandEls.forEach((el, i) => el.classList.toggle('on', i === b)); }
  },
});

/* ---------------- 3D showroom ---------------- */
const srInfo = $('#srInfo');
let srFront = PRODUCTS[0];
const show = initShowroom($('#srCanvas'), PRODUCTS, {
  onFront: (p, i) => {
    srFront = p;
    const h = headline(p);
    $('#srBrand').textContent = `${p.brand} · ${p.series}`;
    $('#srName').textContent = p.name;
    $('#srLine').textContent = serLine(p);
    $('#srBig').innerHTML = h ? `${h[0]}<small>${h[1]}</small>` : `${p.specs[0][1]}`;
    $('#srCount').textContent = `${String(i + 1).padStart(2, '0')} / ${PRODUCTS.length}`;
    srInfo.classList.remove('swap'); void srInfo.offsetWidth; srInfo.classList.add('swap');
    $$('#srJump button').forEach(b => b.classList.toggle('on', b.dataset.cat === p.cat));
  },
  onOpen: p => openModal(keyOf(p)),
});
$('#srJump').innerHTML = CATS.map(c => `<button data-cat="${c.id}">${c.label}</button>`).join('');
$('#srJump').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show.go(PRODUCTS.findIndex(p => p.cat === b.dataset.cat)); });
$('#srPrev').addEventListener('click', () => show.step(-1));
$('#srNext').addEventListener('click', () => show.step(1));
$('#srOpen').addEventListener('click', () => openModal(keyOf(srFront)));

/* ---------------- 3D rack ---------------- */
const rack = initRack($('#rackCanvas'));
ScrollTrigger.create({ trigger: '.power-wrap', start: 'top 85%', end: 'bottom 70%', scrub: true, onUpdate: s => { rack.p = Math.min(1, s.progress * 1.6); } });
$$('.pbar').forEach(row => {
  row.addEventListener('pointerenter', () => { rack.hot = row.dataset.img; row.classList.add('hot'); });
  row.addEventListener('pointerleave', () => { rack.hot = null; row.classList.remove('hot'); });
});

/* ---------------- contact particle sphere ---------------- */
initSphere($('#sphere'));

/* ---------------- cursor + magnetic ---------------- */
const cur = $('#cursor');
const cx = gsap.quickTo(cur, 'x', { duration: .35, ease: 'power3' }), cy = gsap.quickTo(cur, 'y', { duration: .35, ease: 'power3' });
addEventListener('pointermove', e => { cx(e.clientX); cy(e.clientY); }, { passive: true });
document.addEventListener('pointerover', e => cur.classList.toggle('big', !!e.target.closest('a, button, .card')));
$$('.magnetic').forEach(el => {
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * .3, y: (e.clientY - r.top - r.height / 2) * .4, duration: .4 }); });
  el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: .7, ease: 'elastic.out(1,.4)' }));
});
