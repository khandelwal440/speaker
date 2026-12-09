// Cuts product shots out of the 4 catalog posters (1133x1600) -> assets/p/<id>.webp
// node sr-audio-site/tools/crop.js
const fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
const root = path.join(__dirname, '..');
const cat = n => 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'assets/catalog', n + '.webp')).toString('base64');

const box = (cx, y, w, h) => [Math.round(cx - w / 2), y, w, h];
const C = {
  // img 1
  'logo-vortech': [1, [100, 190, 485, 115]],
  'logo-turbosonic': [1, [655, 190, 395, 112]],
  'hero-group': [1, [25, 465, 1085, 670]],
  // img 2 mics + amps
  'vt-630': [2, [122, 135, 96, 372]], 'vt-660': [2, [252, 318, 100, 372]],
  'vt-650': [2, [117, 612, 96, 345]], 'vt-640': [2, [255, 838, 100, 345]],
  'vt-635s': [2, [120, 1100, 100, 352]],
  'g-series': [2, [584, 212, 340, 100]], 'aarow-1': [2, [478, 448, 375, 104]],
  'pa-16000': [2, [712, 588, 332, 165]], 'vt-12002': [2, [603, 962, 310, 105]],
  'vt-412': [2, [598, 1168, 325, 145]], 'vt-260': [2, [482, 1398, 358, 128]],
  // img 3 Marcos (compression) + Lexus (woofers)
  'm-800tn': [3, box(185, 398, 160, 126)], 'm-1430': [3, box(415, 398, 160, 126)],
  'm-850': [3, box(668, 398, 160, 126)], 'm-750': [3, box(928, 398, 160, 126)],
  'm-172k': [3, box(185, 652, 160, 128)], 'm-500': [3, box(415, 652, 160, 128)],
  'm-480': [3, box(668, 652, 160, 128)], 'm-450': [3, box(928, 652, 160, 128)],
  '10-lx500': [3, box(282, 1058, 200, 128)], '12-lx500': [3, box(577, 1058, 200, 128)],
  '15-lx500': [3, box(847, 1058, 200, 128)], '18-lx2500': [3, box(282, 1312, 200, 130)],
  '21-lx3600': [3, box(577, 1312, 200, 130)], '21-lx3200': [3, box(847, 1312, 200, 130)],
  // img 4 Magnor
  'nd-9608m': [4, box(260, 345, 260, 175)], 'nd-9510m': [4, box(572, 345, 260, 175)],
  'nd-9512-2m': [4, box(872, 345, 270, 175)],
  'j6010-2': [4, box(262, 705, 270, 175)], 'mb1276-2': [4, box(565, 705, 270, 175)],
  'u8015': [4, box(862, 705, 290, 175)],
  'c15-500': [4, box(200, 1055, 215, 148)], 'e-2318': [4, box(433, 1055, 215, 148)],
  'sp21-3600': [4, box(668, 1055, 215, 148)], 'sp21-4000': [4, box(898, 1055, 215, 148)],
  'cdi7402': [4, [85, 1375, 215, 145]], 'e-2218': [4, [572, 1362, 222, 186]],
};

(async () => {
  const exe = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find(fs.existsSync);
  const b = await puppeteer.launch({ executablePath: exe, headless: true });
  const p = await b.newPage();
  const srcs = { 1: cat(1), 2: cat(2), 3: cat(3), 4: cat(4) };
  const out = await p.evaluate(async (srcs, C) => {
    const imgs = {};
    for (const k in srcs) { const i = new Image(); i.src = srcs[k]; await i.decode(); imgs[k] = i; }
    const r = {};
    for (const [id, [n, [x, y, w, h]]] of Object.entries(C)) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(imgs[n], x, y, w, h, 0, 0, w, h);
      r[id] = c.toDataURL('image/webp', 0.92);
    }
    return r;
  }, srcs, C);
  const dir = path.join(root, 'assets/p'); fs.mkdirSync(dir, { recursive: true });
  for (const [id, d] of Object.entries(out)) fs.writeFileSync(path.join(dir, id + '.webp'), Buffer.from(d.split(',')[1], 'base64'));
  // contact sheet for checking crops
  await p.setContent('<body style="background:#222;margin:0;display:flex;flex-wrap:wrap;gap:6px;padding:6px;font:11px sans-serif;color:#fff">' +
    Object.entries(out).map(([id, d]) => `<div><img src="${d}" style="display:block;outline:1px solid #f60"><div>${id}</div></div>`).join(''));
  await p.setViewport({ width: 1400, height: 900 });
  await p.screenshot({ path: path.join(root, 'tools/contact.png'), fullPage: true });
  await b.close();
  console.log(Object.keys(out).length, 'crops');
})();
