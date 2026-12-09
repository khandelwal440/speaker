// node run.js <srcDir> <outDir> id1 id2 ...  (reads <id>.png, writes <id>.png with transparent bg)
const fs = require('fs'), path = require('path');
const { removeBackground } = require('@imgly/background-removal-node');
const [src, out, ...ids] = process.argv.slice(2);
(async () => {
  for (const id of ids) {
    try {
      const buf = fs.readFileSync(path.join(src, id + '.png'));
      const blob = await removeBackground(new Blob([buf], { type: 'image/png' }), { model: process.env.M || 'medium', output: { format: 'image/png' } });
      fs.writeFileSync(path.join(out, id + '.png'), Buffer.from(await blob.arrayBuffer()));
      console.log(id, 'ok');
    } catch (e) { console.log(id, 'ERR', e.message); }
  }
})();
