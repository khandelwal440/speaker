// node up.js <siteDir> <outDir> ids...  -> 3x upscaled PNGs
const fs = require('fs'), path = require('path');
const puppeteer = require(path.resolve(process.argv[2], '../node_modules/puppeteer-core'));
const [site, out, ...ids] = process.argv.slice(2);
const exe = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find(fs.existsSync);
(async () => {
  const b = await puppeteer.launch({ executablePath: exe, headless: true });
  const p = await b.newPage();
  fs.mkdirSync(out, { recursive: true });
  for (const id of ids) {
    const src = 'data:image/webp;base64,' + fs.readFileSync(path.join(site, 'assets/p', id + '.webp')).toString('base64');
    const url = await p.evaluate(async src => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth * 3; c.height = im.naturalHeight * 3;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    }, src);
    fs.writeFileSync(path.join(out, id + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close(); console.log('done', ids.length);
})();
