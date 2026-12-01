import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('app/index.html', 'utf8');
const read = (p) => fs.readFileSync(p, 'utf8');

assert.match(html, /<title>OrtoGestión Pro v2\.3<\/title>/, 'HTML title must identify v2.3');
assert.match(html, /const APP_VERSION='2\.3\.0';/, 'APP_VERSION must be 2.3.0');
assert.match(html, /const SCHEMA_VERSION='orto_v3';/, 'schema must be orto_v3');
assert.match(html, /const IDB_NAME='ortogestion_pro_v3';/, 'IndexedDB must use isolated v3 database');
assert.match(html, /const USERS_KEY='orto_users_v3';/, 'users must use isolated v3 namespace');
assert.doesNotMatch(html, /async function migrateV5IfNeeded/, 'legacy auto-migration must not be present');
assert.match(html, /blob\.schema!==SCHEMA_VERSION/, 'login must reject a mismatched schema explicitly');
assert.match(html, /parsed\.schema!==SCHEMA_VERSION/, 'backup restore must reject a mismatched schema before writing');

for (const marker of [
  'calcOrto', 'calcPAR', 'calcABO', 'renderGal', 'function canWriteClinical',
  'function canDeleteClinical', 'function canManageUsers', 'async function exportAll',
  'async function importAll', 'function appendAudit'
]) assert.ok(html.includes(marker), `Required capability marker missing: ${marker}`);

const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
assert.ok(scripts.length > 0, 'HTML must contain application scripts');
let parsedScripts = 0;
for (const [, attrs, code] of scripts) {
  if (/\bsrc\s*=/.test(attrs)) continue;
  if (/\btype\s*=\s*["']application\/(?:json|ld\+json)/i.test(attrs)) continue;
  if (!code.trim()) continue;
  new vm.Script(code, { filename: `app/index.html:inline-script-${++parsedScripts}.js` });
}
assert.ok(parsedScripts > 0, 'At least one inline JavaScript block must be syntax-checked');

const all = read('.github/workflows/build-all.yml');
const android = read('.github/workflows/android-apk.yml');
const windows = read('.github/workflows/windows-portable.yml');
const cleanup = read('.github/workflows/cleanup-artifacts.yml');
assert.match(all, /build-android:/, 'combined workflow must build Android');
assert.match(all, /build-windows:/, 'combined workflow must build Windows');
assert.match(android, /workflow_dispatch:/, 'individual Android workflow must remain manually runnable');
assert.match(windows, /workflow_dispatch:/, 'individual Windows workflow must remain manually runnable');
assert.match(all, /OrtoGestion-Pro-2\.3-debug-apk/, 'combined workflow must label the APK as v2.3');
assert.match(all, /OrtoGestion-Pro-2\.3-Windows-Portable/, 'combined workflow must label the EXE as v2.3');
assert.match(android, /OrtoGestion-Pro-2\.3-debug-apk/, 'individual Android workflow must label the APK as v2.3');
assert.match(windows, /OrtoGestion-Pro-2\.3-Windows-Portable/, 'individual Windows workflow must label the EXE as v2.3');
assert.match(all, /versionCode = 23/, 'Android versionCode must be 23');
assert.match(all, /applicationIdSuffix = ".v23"/, 'Android debug package must be isolated as v2.3');
assert.match(windows, /2\.3\.0/, 'Windows package version must be 2.3.0');
assert.match(cleanup, /OrtoGestion-Pro-2\.3-debug-apk/, 'cleanup must retain v2.3 APK artifacts');
assert.match(cleanup, /OrtoGestion-Pro-2\.3-Windows-Portable/, 'cleanup must retain v2.3 EXE artifacts');
assert.match(cleanup, /schedule:/, 'scheduled artifact cleanup must remain');
console.log(`OrtoGestión Pro v2.3 static checks passed; ${parsedScripts} inline script block(s) syntax-checked.`);
