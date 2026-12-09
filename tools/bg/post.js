// node post.js <aiDir> <destDir> ids...
// Firms up the AI matte: contrast curve on alpha, fills the product silhouette (row span âˆ© column span)
// so black baskets don't turn see-through, softens the edge, trims, writes transparent webp.
const fs = require('fs'), path = require('path');
const sharp = require('sharp');
const [ai, dest, ...ids] = process.argv.slice(2);
const ss = (lo, hi, v) => { let t = (v - lo) / (hi - lo); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
(async () => {
  fs.mkdirSync(dest, { recursive: true });
  for (const id of ids) {
    const { data, info } = await sharp(path.join(ai, id + '.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height, N = W * H;
    const A = new Float32Array(N); for (let q = 0; q < N; q++) A[q] = data[q * 4 + 3] / 255;
    const m = q => A[q] > .45;
    // drop specks: keep components >= 15% of the largest
    const lab = new Int32Array(N).fill(-1), sizes = [];
    for (let q = 0; q < N; q++) {
      if (!m(q) || lab[q] >= 0) continue;
      const k = sizes.length; let n = 0; const st = [q]; lab[q] = k;
      while (st.length) { const p = st.pop(); n++; const x = p % W, y = (p / W) | 0;
        for (const r of [x > 0 && p - 1, x < W - 1 && p + 1, y > 0 && p - W, y < H - 1 && p + W]) if (r !== false && lab[r] < 0 && m(r)) { lab[r] = k; st.push(r); } }
      sizes.push(n);
    }
    const big = Math.max(...sizes), keep = sizes.map(n => n >= big * .15);
    const M = new Uint8Array(N); for (let q = 0; q < N; q++) M[q] = lab[q] >= 0 && keep[lab[q]] ? 1 : 0;
    const r0 = new Int32Array(H).fill(W), r1 = new Int32Array(H).fill(-1), c0 = new Int32Array(W).fill(H), c1 = new Int32Array(W).fill(-1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (M[y * W + x]) { if (x < r0[y]) r0[y] = x; if (x > r1[y]) r1[y] = x; if (y < c0[x]) c0[x] = y; if (y > c1[x]) c1[x] = y; }
    const hull = Buffer.alloc(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x >= r0[y] && x <= r1[y] && y >= c0[x] && y <= c1[x]) hull[y * W + x] = 255;
    const soft = await sharp(hull, { raw: { width: W, height: H, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer();
    const out = Buffer.from(data);
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let q = 0; q < N; q++) {
      const inComp = lab[q] >= 0 ? keep[lab[q]] : true;
      const a = Math.max(inComp ? ss(.3, .7, A[q]) : 0, soft[q] / 255) * (soft[q] > 8 || (inComp && A[q] > .3) ? 1 : 0);
      out[q * 4 + 3] = Math.round(a * 255);
      if (a > .08) { const x = q % W, y = (q / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    await sharp(out, { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
      .webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(dest, id + '.webp'));
    console.log(id, x1 - x0 + 1, 'x', y1 - y0 + 1);
  }
})();
