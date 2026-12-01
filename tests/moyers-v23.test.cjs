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
  '\nglobalThis.__moyers={MOYERS_INCISOR_SUMS,MOYERS_TABLES,moyersEstimate};', context);
const { MOYERS_INCISOR_SUMS, MOYERS_TABLES, moyersEstimate } = context.__moyers;

assert.equal(MOYERS_INCISOR_SUMS.length, 13);
assert.equal(MOYERS_INCISOR_SUMS[0], 19.5);
assert.equal(MOYERS_INCISOR_SUMS.at(-1), 25.5);
const expectedTables = {
  F: {
    maxilla: {
      95:[21.4,21.6,21.7,21.8,21.9,22.0,22.2,22.3,22.5,22.6,22.8,22.9,23.1],
      75:[20.4,20.5,20.6,20.8,20.9,21.0,21.2,21.3,21.5,21.6,21.8,21.9,22.1],
      50:[19.6,19.8,19.9,20.1,20.2,20.3,20.5,20.6,20.8,20.9,21.0,21.2,21.3]
    },
    mandible: {
      95:[20.8,21.0,21.2,21.5,21.7,22.0,22.2,22.5,22.7,23.0,23.3,23.6,23.9],
      75:[19.6,19.8,20.1,20.3,20.6,20.8,21.1,21.3,21.6,21.9,22.1,22.4,22.7],
      50:[18.7,19.0,19.2,19.5,19.8,20.0,20.3,20.5,20.8,21.1,21.3,21.6,21.8]
    }
  },
  M: {
    maxilla: {
      95:[21.2,21.4,21.6,21.9,22.1,22.3,22.6,22.8,23.1,23.4,23.6,23.9,24.1],
      75:[20.3,20.5,20.8,21.0,21.3,21.5,21.8,22.0,22.3,22.5,22.8,23.0,23.3],
      50:[19.7,19.9,20.2,20.4,20.7,20.9,21.2,21.5,21.7,22.0,22.2,22.5,22.7]
    },
    mandible: {
      95:[21.6,21.8,22.0,22.2,22.4,22.6,22.8,23.0,23.2,23.5,23.7,23.9,24.2],
      75:[20.4,20.6,20.8,21.0,21.2,21.4,21.6,21.9,22.1,22.3,22.5,22.8,23.0],
      50:[19.5,19.7,20.0,20.2,20.4,20.6,20.9,21.1,21.3,21.5,21.7,22.0,22.2]
    }
  }
};
assert.deepEqual(JSON.parse(JSON.stringify(MOYERS_TABLES)), expectedTables, 'all 12 Moyers rows must match the published transcription exactly');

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
assert.match(html, /name="moyLado"/, 'space discrepancy must identify right or left quadrant');
assert.match(html, /moyersSide:f\.moyLado\?f\.moyLado\.value:''/, 'the measured side must be saved with the orthodontic measurement');
assert.match(html, /calc\.calc\.spaceSideMissing/, 'saving side-specific space must be blocked until the side is selected');
assert.match(html, /name="moyLado"/);
assert.match(html, /FDI 31, 32, 41 y 42/);
assert.match(html, /moyersSide:f\.moyLado\?f\.moyLado\.value/);
assert.match(html, /spaceSideMissing=true/);
assert.match(html, /Selecciona el lado derecho o izquierdo del espacio disponible/);
assert.match(html, /side:moySide\|\|null/);
assert.doesNotMatch(html, /75\.º \(uso clínico habitual\)/);
assert.match(html, /Moyers \$\{moyPercentile\}\.º percentil/);
assert.match(html, /moyers=\{sex:moySex,percentile:\+moyPercentile,incisorSum:inc,maxilla:ms\.value,mandible:mi\.value/);
assert.match(html, /Tablas publicadas inicialmente en 1958 y modificadas en 1976/);
assert.match(html, /MOYERS-1958-1976-TRANSCRIPTION-2017/);
assert.match(html, /MOYERS-1958-PRIMARY/);
assert.match(html, /MOYERS-1976-PRIMARY/);
assert.match(html, /no verificada mediante ejemplar original/);
assert.match(html, /478 adolescentes de Córdoba/);
assert.match(html, /tabla local estimaba mayores anchos que Moyers/);
assert.match(html, /Tanaka-Johnston/);
assert.match(html, /Moyers \$\{moyPercentile\}/);
assert.match(html, /no es un valor tabulado directamente/);

// Integration test: the clinical calculator must persist the selected side and
// calculate discrepancies against one quadrant's available space.
const calcStart = html.indexOf('function calcOrto(');
const calcEnd = html.indexOf('\nfunction ', calcStart + 10);
assert.ok(calcStart >= 0 && calcEnd > calcStart, 'calcOrto integration function must exist');
const integrationContext = vm.createContext({
  Number, Math, Date,
  NORMAS: {}, NORMAS_UNIVERSAL: {}, AJUSTE_BIOTIPO: {},
  NORM_VERSION: 'test', currentId: null,
  getP: () => null,
  normsForSchool: () => ({}),
  ageOnDate: () => null
});
vm.runInContext(
  html.slice(helperStart, helperEnd) + '\n' +
  html.slice(calcStart, calcEnd) +
  '\nglobalThis.__calcOrto=calcOrto;',
  integrationContext
);
const form = {
  inc:{value:'21.5'}, dsup:{value:'20.0'}, dinf:{value:'19.0'},
  moySexo:{value:'F'}, moyPercentil:{value:'75'}, moyLado:{value:'D'},
  denticion:{value:'mixta'}, fecha:{value:'2026-12-01'},
  escuela:{value:''}, biotipo:{value:''}
};
const integrated = integrationContext.__calcOrto(form,{sexo:'F',denticion:'mixta'}).calc;
assert.equal(integrated.moyers.maxilla,20.9);
assert.equal(integrated.moyers.mandible,20.6);
assert.equal(integrated.moyers.side,'D');
assert.equal(integrated.moyersDiscSup,-0.9);
assert.equal(integrated.moyersDiscInf,-1.6);
const noSideForm = {...form,moyLado:{value:''}};
const noSide = integrationContext.__calcOrto(noSideForm,{sexo:'F',denticion:'mixta'}).calc;
assert.equal(noSide.spaceSideMissing,true, 'space discrepancies must require side identification');
assert.equal(noSide.moyers.side,null);
const permanent = integrationContext.__calcOrto({...form,denticion:{value:'permanente'}},{sexo:'F',denticion:'permanente'}).calc;
assert.equal(permanent.moyers,undefined, 'Moyers mixed-dentition prediction must not run for permanent dentition');


// The patient measurement history must visibly retain Moyers results.
const renderStart = html.indexOf('function renderMeds(');
const renderEnd = html.indexOf('\nfunction ', renderStart + 10);
assert.ok(renderStart >= 0 && renderEnd > renderStart, 'renderMeds must exist');
const renderContext = vm.createContext({
  Number, Math,
  document:{getElementById:()=>({innerHTML:''})},
  fmt:x=>String(x), esc:x=>String(x),
  charts:()=>'', normsForSchool:()=>({})
});
vm.runInContext(html.slice(renderStart,renderEnd)+'\nglobalThis.__renderMeds=renderMeds;',renderContext);
const renderTarget={innerHTML:''};
renderContext.document.getElementById=()=>renderTarget;
renderContext.__renderMeds({mediciones:[{
  id:'m1',fecha:'2026-12-01',fase:'',tipo:'General',escuela:'',biotipo:'',
  operador:'Test',inc:21.5,moyers:{sex:'F',percentile:75,incisorSum:21.5,maxilla:20.9,mandible:20.6,side:'D'},
  moyersDiscSup:-0.9,moyersDiscInf:-1.6
}]});
assert.match(renderTarget.innerHTML,/Moyers · predicción por cuadrante/);
assert.match(renderTarget.innerHTML,/maxilar 20\.90 mm/);
assert.match(renderTarget.innerHTML,/mandibular 20\.60 mm/);
assert.match(renderTarget.innerHTML,/lado derecho/);
assert.match(renderTarget.innerHTML,/Discrepancia maxilar vs\. Moyers/);
assert.match(renderTarget.innerHTML,/Discrepancia mandibular vs\. Moyers/);

console.log('PASS: Moyers tables, interpolation, range guards, side-aware calculation, and saved snapshot.');
