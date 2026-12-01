const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const candidates = [
  path.join(__dirname, '..', 'app', 'index.html'),
  path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'index.html')
];
const htmlPath = candidates.find(fs.existsSync);
assert.ok(htmlPath, 'Canonical or packaged OrtoGestión HTML must exist');
const html = fs.readFileSync(htmlPath, 'utf8');
const helperStart = html.indexOf('const MOYERS_INCISOR_SUMS=');
const helperEnd = html.indexOf('function ageOnDate(', helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart, 'Moyers data and estimator must be present');
const context = vm.createContext({ Number, Math });
vm.runInContext(html.slice(helperStart, helperEnd) +
  '\\nglobalThis.__moyers={MOYERS_INCISOR_SUMS,MOYERS_TABLES,moyersEstimate};', context);
const { MOYERS_INCISOR_SUMS, MOYERS_TABLES, moyersEstimate } = context.__moyers;

assert.equal(MOYERS_INCISOR_SUMS.length, 13);
assert.equal(MOYERS_INCISOR_SUMS[0], 19.5);
assert.equal(MOYERS_INCISOR_SUMS.at(-1), 25.5);
for (const sex of ['F', 'M']) {
  for (const arch of ['maxilla', 'mandible']) {
    for (const percentile of [50, 75, 95]) {
      const row = MOYERS_TABLES[sex][arch][percentile];
      assert.equal(row.length, 13, `${sex} ${arch} ${percentile}: 13 tabulated values`);
      for (let i = 1; i < row.length; i++) assert.ok(row[i] >= row[i - 1], `${sex} ${arch} ${percentile}: table must be monotonic`);
    }
  }
}
assert.equal(moyersEstimate(21.5, 'F', 'maxilla', 75).value, 20.9);
assert.equal(moyersEstimate(21.5, 'F', 'mandible', 75).value, 20.6);
assert.equal(moyersEstimate(21.5, 'M', 'maxilla', 75).value, 21.3);
assert.equal(moyersEstimate(21.5, 'M', 'mandible', 75).value, 21.2);
assert.equal(moyersEstimate(21.75, 'F', 'maxilla', 75).value, 20.95);
assert.equal(moyersEstimate(19.5, 'F', 'maxilla', 50).value, 19.6);
assert.equal(moyersEstimate(25.5, 'M', 'mandible', 95).value, 24.2);
assert.equal(moyersEstimate(19.49, 'F', 'maxilla', 75).reason, 'out-of-range');
assert.equal(moyersEstimate(25.51, 'F', 'maxilla', 75).reason, 'out-of-range');
assert.equal(moyersEstimate(21.5, '', 'maxilla', 75).reason, 'invalid');
assert.match(html, /name="moySexo"/);
assert.match(html, /name="moyPercentil"/);
assert.match(html, /Moyers \\$\\{moyPercentile\\}\\.º percentil/);
assert.match(html, /moyersSex:f\.moySexo\.value/);
console.log('PASS: Moyers tables, sex/arch/percentile selection, interpolation, range guards and saved snapshot.');
