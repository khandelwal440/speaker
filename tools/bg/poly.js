// Hand-traced outlines for photos the AI matte can't separate (black product on near-black bg).
// node poly.js <inDir> <destDir>   (points are in the 3x upscaled image's pixels)
const fs = require('fs'), path = require('path');
const sharp = require('sharp');
const [inDir, dest] = process.argv.slice(2);
const arc = (cx, cy, rx, ry, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const P = {
  '12-lx500': [...arc(297, 50, 153, 46, 180, 360), [450, 60], [446, 128], [495, 160], [530, 220], [550, 265], [553, 300], [545, 330], [520, 355], [470, 376], [420, 384], [170, 384], [110, 372], [65, 350], [42, 320], [40, 290], [55, 250], [80, 200], [105, 160], [148, 130], [143, 60]],
  'e-2218': [[155, 0], [495, 0], [497, 88], [520, 95], [545, 122], [583, 170], [620, 220], [645, 268], [652, 300], [642, 340], [612, 376], [562, 410], [482, 440], [400, 455], [330, 459], [250, 455], [170, 441], [100, 416], [50, 386], [20, 350], [9, 310], [20, 260], [60, 200], [110, 140], [150, 102], [155, 90]],
  'g-series': [[160, 15], [870, 15], [965, 110], [1012, 118], [1015, 300], [8, 300], [10, 120], [60, 112]],
  'aarow-1': [[140, 20], [1000, 20], [1060, 85], [1110, 90], [1110, 292], [22, 292], [22, 90], [90, 85]],
};
(async () => {
  for (const [id, pts] of Object.entries(P)) {
    const src = path.join(inDir, id + '.png');
    const { width: W, height: H } = await sharp(src).metadata();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><polygon fill="#fff" points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/></svg>`;
    const mask = await sharp(Buffer.from(svg)).blur(1).extractChannel(0).raw().toBuffer();
    const rgb = await sharp(src).removeAlpha().raw().toBuffer();
    const out = Buffer.alloc(W * H * 4);
    for (let q = 0; q < W * H; q++) { out[q * 4] = rgb[q * 3]; out[q * 4 + 1] = rgb[q * 3 + 1]; out[q * 4 + 2] = rgb[q * 3 + 2]; out[q * 4 + 3] = mask[q]; }
    await sharp(out, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(dest, id + '.webp'));
    console.log(id, 'ok');
  }
})();
