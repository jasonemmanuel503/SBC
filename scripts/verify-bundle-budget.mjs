// Bundle budget check for low-end Android & 3G networks in Cameroon.
// Run after `npm run build`: node scripts/verify-bundle-budget.mjs

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const assetsDir = path.resolve('dist/assets');
if (!fs.existsSync(assetsDir)) {
  console.error('dist/assets not found. Run npm run build first.');
  process.exit(1);
}

const files = fs.readdirSync(assetsDir);
const jsFiles = files.filter((f) => f.endsWith('.js'));
const cssFiles = files.filter((f) => f.endsWith('.css'));

function gzipKb(filePath) {
  const buf = fs.readFileSync(filePath);
  return zlib.gzipSync(buf).length / 1024;
}

const jsStats = jsFiles
  .map((name) => ({ name, rawKb: fs.statSync(path.join(assetsDir, name)).size / 1024, gzKb: gzipKb(path.join(assetsDir, name)) }))
  .sort((a, b) => b.gzKb - a.gzKb);

const totalCssGz = cssFiles.reduce((s, f) => s + gzipKb(path.join(assetsDir, f)), 0);
const largestChunkGz = jsStats[0]?.gzKb ?? 0;

console.log(`JS chunks: ${jsStats.length} | Largest chunk: ${largestChunkGz.toFixed(1)} KB gzip (${jsStats[0]?.name || '-'}) | Total CSS: ${totalCssGz.toFixed(1)} KB gzip`);
console.log('Top 5 JS chunks (gzip):');
for (const s of jsStats.slice(0, 5)) {
  console.log(`  - ${s.name}: ${s.gzKb.toFixed(1)} KB gz (${s.rawKb.toFixed(1)} KB raw)`);
}

// Budget thresholds tailored for low-end Android WebView & intermittent mobile data
const MAX_SINGLE_CHUNK_GZ_KB = 350;
const MAX_CSS_GZ_KB = 80;

if (largestChunkGz > MAX_SINGLE_CHUNK_GZ_KB) {
  console.error(`BUDGET WARNING: Largest JS chunk (${largestChunkGz.toFixed(1)} KB gz) exceeds ${MAX_SINGLE_CHUNK_GZ_KB} KB gz.`);
  process.exit(1);
}
if (totalCssGz > MAX_CSS_GZ_KB) {
  console.error(`BUDGET WARNING: Total CSS (${totalCssGz.toFixed(1)} KB gz) exceeds ${MAX_CSS_GZ_KB} KB gz.`);
  process.exit(1);
}

console.log('PASS: All bundle budgets within threshold.');
