// Logos on black -> transparent; white/grey lettering becomes ink, coloured parts keep their colour.
// node logo.js <srcDir> <destDir> ids...
const path = require('path'), sharp = require('sharp');
const [src, dest, ...ids] = process.argv.slice(2);
const INK = [18, 20, 42];
(async () => {
  for (const id of ids) {
    const { data, info } = await sharp(path.join(src, id + '.webp')).resize({ width: 1200 * 1, kernel: 'lanczos3' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const N = info.width * info.height, out = Buffer.alloc(N * 4);
    for (let q = 0; q < N; q++) {
      const r = data[q * 3], g = data[q * 3 + 1], b = data[q * 3 + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
      let t = (mx - 45) / 110; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = t * t * (3 - 2 * t);
      const col = sat > .35 ? [r, g, b].map(v => Math.min(255, v * 255 / Math.max(mx, 1))) : INK;
      out[q * 4] = col[0]; out[q * 4 + 1] = col[1]; out[q * 4 + 2] = col[2]; out[q * 4 + 3] = Math.round(a * 255);
    }
    await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 1 }).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(dest, id + '.webp'));
    console.log(id, 'ok');
  }
})();
