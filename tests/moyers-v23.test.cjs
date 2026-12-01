const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const htmlPath = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const start = html.indexOf('function calcOrto(');
const end = html.indexOf('const RIESGO_LIMITES=', start);
assert.ok(start >= 0 && end > start, 'Clinical calculator must exist');
const calc = html.slice(start, end);

assert.match(calc, /Moyers no se calcula hasta validar la tabla con su fuente primaria/, 'Moyers must remain disabled until its primary source and reference population are verified');
assert.doesNotMatch(calc, /MOYERS_TABLE|predictMoyers|calcularMoyers/, 'No active Moyers table or predictor may be used');
assert.match(calc, /denticion!=='mixta'/, 'Mixed-dentition guard must remain for Tanaka-Johnston');
assert.match(calc, /Tanaka-Johnston/, 'Tanaka-Johnston estimator must remain available for mixed dentition');
console.log('PASS: Moyers remains disabled pending source validation; Tanaka-Johnston is restricted to mixed dentition.');
