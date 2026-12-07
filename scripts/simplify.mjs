// Shrink a qgis2web GeoJSON layer in place.
//
//   node scripts/simplify.mjs public/mapa/data/SEGMENTOS_3.js [tolerance] [decimals]
//
// qgis2web rewrites this file on every export from QGIS, so run this after
// every export or the layer silently goes back to 44 MB.
import { readFileSync, writeFileSync, statSync } from 'node:fs';

const [file, tol = '0.00005', nd = '6'] = process.argv.slice(2);
if (!file) {
  console.error('usage: node scripts/simplify.mjs <file.js> [tolerance deg] [decimals]');
  process.exit(1);
}
const TOL = Number(tol), ND = Number(nd);

const src = readFileSync(file, 'utf8');
const head = src.slice(0, src.indexOf('{'));          // "var json_LAYER = "
const gj = JSON.parse(src.slice(src.indexOf('{')));
const before = statSync(file).size;

// Douglas-Peucker, iterative so deep rings cannot blow the stack.
function dp(pts) {
  if (pts.length < 4) return pts;
  const keep = new Array(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    if (j <= i + 1) continue;
    const [x1, y1] = pts[i], [x2, y2] = pts[j];
    const dx = x2 - x1, dy = y2 - y1, den = dx * dx + dy * dy;
    let dmax = -1, idx = i;
    for (let k = i + 1; k < j; k++) {
      const [px, py] = pts[k];
      let d;
      if (den === 0) d = Math.hypot(px - x1, py - y1);
      else {
        let t = ((px - x1) * dx + (py - y1) * dy) / den;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        d = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
      }
      if (d > dmax) { dmax = d; idx = k; }
    }
    if (dmax > TOL) { keep[idx] = true; stack.push([i, idx], [idx, j]); }
  }
  const out = pts.filter((_, i) => keep[i]);
  return out.length < 4 ? pts : out;
}

const round = (v) => Number(v.toFixed(ND));
let vBefore = 0, vAfter = 0;
function walk(c) {
  if (typeof c[0][0] === 'number') {
    vBefore += c.length;
    const r = dp(c);
    vAfter += r.length;
    return r.map(([x, y]) => [round(x), round(y)]);
  }
  return c.map(walk);
}

for (const f of gj.features) f.geometry.coordinates = walk(f.geometry.coordinates);
writeFileSync(file, head + JSON.stringify(gj));
const after = statSync(file).size;

const mb = (n) => (n / 1e6).toFixed(2) + ' MB';
console.log(`${file}`);
console.log(`  features  ${gj.features.length}`);
console.log(`  vertices  ${vBefore.toLocaleString()} -> ${vAfter.toLocaleString()}`);
console.log(`  size      ${mb(before)} -> ${mb(after)}  (${(100 - (100 * after) / before).toFixed(0)}% smaller)`);
