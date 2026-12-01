import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

const html = fs.readFileSync('app/index.html', 'utf8');
const read = (p) => fs.readFileSync(p, 'utf8');

assert.match(html, /<title>OrtoGestión Pro v2\.3<\/title>/, 'HTML title must identify v2.3');
assert.match(html, /const APP_VERSION='2\.3\.0';/, 'APP_VERSION must be 2.3.0');
assert.match(html, /Number\(String\(v\)\.trim\(\)\.replace\(',','\.'\)\)/, 'clinical measurements must accept decimal comma input');
assert.match(html, /<small>\$\{fmt\(img\.fecha\)\} · \$\{esc\(labelTipo\(img\.tipo\)\)\}<\/small>/, 'gallery must escape image type from imported backup data');
assert.match(html, /const SCHEMA_VERSION='orto_v3';/, 'schema must be orto_v3');
assert.match(html, /const NORM_VERSION='ortho-norms-provisional-2026\.12\.01';/, 'clinical reference norms must have an independent version identifier');
assert.match(html, /Seleccionar escuela/, 'patient records must not silently default to Steiner');
assert.match(html, /Seleccionar biotipo/, 'patient records must not silently default to mesofacial');
assert.match(html, /Seleccionar dentición/, 'patient records must not silently default to permanent dentition');
assert.match(html, /p\.escuela\|\|''/, 'measurement calculations must not assume an orthodontic school');
assert.match(html, /p\.biotipo\|\|''/, 'measurement calculations must not assume a facial biotype');
assert.match(html, /p\.denticion\|\|''/, 'mixed-dentition analyses must require an explicit dentition selection');
assert.match(html, /const norms=escuela\?normsForSchool\(escuela\):\{\}/, 'no school selection must mean no school-specific reference table');
assert.match(html, /function normsForSchool\(s\)\{return NORMAS\[s\]\|\|\{\};\}/, 'unknown school IDs must not fall back silently to Steiner');

assert.match(html, /bibliographyStatus:'source-verification-pending'/, 'norm snapshots must disclose pending bibliographic verification');
assert.match(html, /normVersion:NORM_VERSION/, 'measurements must store the norm version, not the data schema version');
assert.match(html, /normSnapshot/, 'measurements must retain the numeric reference values used at calculation time');
assert.match(html, /const IDB_NAME='ortogestion_pro_v3';/, 'IndexedDB must use isolated v3 database');
assert.match(html, /const USERS_KEY='orto_users_v3';/, 'users must use isolated v3 namespace');
assert.match(html, /PASSWORD_KDF_VERSION=2, PASSWORD_KDF_ITERATIONS=600000/, 'new password records must use the separated-key KDF version');
assert.match(html, /OrtoGestionPro\/auth-verifier\/v2/, 'password verifier must use a dedicated HKDF context');
assert.match(html, /OrtoGestionPro\/dek-wrap\/v2/, 'DEK wrapping key must use a distinct HKDF context');
assert.match(html, /async function verifyAndUnwrapPasswordAuth/, 'password login must use the versioned verifier and DEK unwrap path');
assert.match(html, /if\(verified\.legacy\)[\s\S]*?Object\.assign\(u,\{salt:newSalt,\.\.\.upgraded\}\)/, 'legacy accounts must be rewrapped after successful login');
assert.match(html, /const passwordAuth=await createPasswordAuth\(p1,salt,rawDEK\)/, 'password reset and user password changes must use separated derived keys');
const cryptoStart = html.indexOf('function b64uFromBytes');
const cryptoEnd = html.indexOf('async function encryptImageBlob', cryptoStart);
assert.ok(cryptoStart >= 0 && cryptoEnd > cryptoStart, 'password crypto helpers must be extractable for runtime regression tests');
const cryptoContext = vm.createContext({ crypto: webcrypto, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, btoa, atob, console });
vm.runInContext(html.slice(cryptoStart, cryptoEnd), cryptoContext, { timeout: 5000 });
const cryptoResult = await vm.runInContext(`(async()=>{const password='Correct-Horse-Battery-2026';const salt=b64uFromBytes(crypto.getRandomValues(new Uint8Array(16)));const dek=crypto.getRandomValues(new Uint8Array(32));const auth=await createPasswordAuth(password,salt,dek);const legacyRoot=await pbkdf2(password,salt,600000);if(auth.hash===b64uFromBytes(legacyRoot))throw new Error('stored verifier equals PBKDF2 root');const user={salt,...auth};const good=await verifyAndUnwrapPasswordAuth(user,password);if(!good||good.legacy||b64uFromBytes(good.dekRaw)!==b64uFromBytes(dek))throw new Error('valid password did not recover original DEK');const bad=await verifyAndUnwrapPasswordAuth(user,'wrong-password');if(bad!==null)throw new Error('wrong password was accepted');return 'HKDF verifier separation, DEK round-trip, and wrong-password rejection passed';})()`, cryptoContext, { timeout: 30000 });
assert.match(cryptoResult, /passed/, 'runtime password crypto regression must pass');


assert.match(html, /LICENCIA_GRACIA_MS=7\*24\*60\*60\*1000/, 'online license revalidation must have a bounded seven-day grace period');
assert.match(html, /modo:'gracia'/, 'license status must disclose the bounded grace period');
assert.match(html, /elapsed>LICENCIA_REVALIDACION_MS\?\{ok:true,modo:'gracia'/, 'online license writes must stop after the revalidation grace expires');
assert.match(html, /if \(SafeStorage\.getItem\(KEY_SOFT_ACT\)!==activacionToken\(\)\) return;/, 'stale licenses must still be eligible for online revalidation');
assert.doesNotMatch(html, /res\.status===404\)return\{ok:false,motivo:'no_encontrada'\}/, 'an HTTP 404 endpoint failure must not be treated as definitive license revocation');
assert.match(html, /if\(!SafeStorage\.setItem\(KEY_LIC_TOKEN_OFF,token\)\|\|!guardarLicV2\(rec\)/, 'offline license activation must fail closed if storage fails');
assert.match(html, /let offlineLicenseVerifiedSession=false/, 'offline license must start locked after every application restart');
assert.match(html, /return offlineLicenseVerifiedSession&&!!SafeStorage\.getItem\(KEY_LIC_TOKEN_OFF\)/, 'offline license must not unlock writes until its signature is verified in the current session');
assert.match(html, /offlineLicenseVerifiedSession=true;updateLicenseStatus\(\)/, 'successful offline signature verification must unlock the session and refresh license status');


assert.doesNotMatch(html, /async function migrateV5IfNeeded/, 'legacy auto-migration must not be present');
assert.match(html, /blob\.schema!==SCHEMA_VERSION/, 'login must reject a mismatched schema explicitly');
assert.match(html, /parsed\.schema!==SCHEMA_VERSION/, 'backup restore must reject a mismatched schema before writing');
assert.match(html, /no están estratificadas de forma validada por edad, sexo, biotipo ni población/, 'clinical results must disclose unstratified reference norms');
assert.match(html, /NO ajustan automáticamente los valores de referencia/, 'age and CVM must not imply unsupported norm adjustment');
assert.match(html, /no constituyen diagnóstico ni indicación terapéutica/, 'clinical calculations must retain non-diagnostic disclaimer');
assert.match(html, /const MOYERS_TABLES=/, 'verified sex- and arch-specific Moyers probability tables must be present');
assert.match(html, /function moyersEstimate\(/, 'Moyers must use a bounded table lookup with interpolation');
assert.match(html, /name="moySexo"/, 'Moyers must require an explicit sex reference when not present in patient data');
assert.match(html, /name="moyPercentil"/, 'Moyers must offer the validated 50th, 75th and 95th percentiles');
assert.match(html, /moyersSex:f\.moySexo\.value,moyersPercentile:\+f\.moyPercentil\.value/, 'Moyers sex and percentile must be saved with the clinical measurement');
assert.match(html, /async function generarGuiada\(p\)[\s\S]*?clinicalRecords/, 'guided draft must consume structured clinical records');
assert.match(html, /supuración registrada/, 'guided draft must surface recorded suppuration');
assert.match(html, /Reabsorción radicular \(/, 'guided draft must surface clinician-recorded root resorption');
assert.match(html, /Adherencia: cumplimiento/, 'guided draft must include adherence records');
assert.match(html, /consentEvidence/, 'guided draft must remind the clinician to verify consent evidence');
assert.match(html, /patientAge<18&&!payload\.tutor/, 'patient registration must require a guardian/legal representative for minors');
assert.match(html, /OGS simplificado \(ocho criterios por arcada/, 'the eight-criterion result must be labeled OGS, not ABO-DI');
assert.doesNotMatch(html, /Registrar ABO-DI|Nuevo ABO-DI|Guardar ABO-DI/, 'the simplified eight-criterion score must not be labeled as ABO-DI in the user interface');
assert.match(html, /value<0\|\|value>2/, 'OGS simplified inputs must be constrained to the documented 0–2 range');
assert.match(html, /name="consentSigner"/, 'consent evidence must capture the actual signer');
assert.match(html, /name="consentRelation"/, 'consent evidence must capture signer relationship');
assert.match(html, /name="consentDate"/, 'consent evidence must capture signature date');
assert.match(html, /name="consentText"/, 'consent evidence must retain the exact consent text applied');
assert.match(html, /name="consentSupportId"/, 'consent evidence must link to the signed document image');
assert.match(html, /name="consentReviewed"/, 'consent evidence must require an explicit operator review acknowledgement');
assert.match(html, /reviewedBy:supportImage&&payload\.consentReviewed/, 'consent evidence must audit who visually reviewed the attachment');
assert.match(html, /Revisado visualmente por operador/, 'patient summary must distinguish an operator-reviewed consent attachment');
assert.match(html, /status:supportImage\?\(payload\.consentReviewed\?'revisado_por_operador':'adjunto_vinculado'\):'pendiente_soporte'/, 'consent must distinguish an attached image from operator-reviewed evidence');
assert.match(html, /img\.tipo==='consent'/, 'consent support references must resolve to a consent-type patient image');
assert.match(html, /\['foto','rx','modelo','consent'\]/, 'patient gallery must support encrypted signed-consent images');
assert.match(html, /auditCache=beforeAudit/, 'patient edits/creation must roll back the audit cache when persistence fails');


assert.match(html, /Moyers probability tables as reproduced by Pavani Carrillo et al\. \(2017\)/, 'Moyers table source and limitations must be disclosed');
assert.match(html, /Tanaka-Johnston \(estimación por cuadrante\)/, 'Tanaka-Johnston must be clearly labeled as a separate estimate');

const calcStart=html.indexOf('function calcOrto(');
const calcEnd=html.indexOf('/* Thresholds de cribado no validados retirados',calcStart);
const calcFn=html.slice(calcStart,calcEnd);
assert.match(calcFn,/moyersEstimate\(inc,moySex,'maxilla',moyPercentile\)/,'Moyers must calculate the maxillary prediction from the selected percentile');
assert.match(calcFn,/moyersEstimate\(inc,moySex,'mandible',moyPercentile\)/,'Moyers must calculate the mandibular prediction from the selected percentile');
assert.ok(calcStart>=0&&calcEnd>calcStart,'clinical norm calculation must be extractable');
assert.doesNotMatch(calcFn,/classifyZ\(/,'unverified normative references must not produce statistical classifications');
const semStart=html.indexOf('function renderSemaforo(p){');
const semEnd=html.indexOf('/* Guiada */',semStart);
const semFn=html.slice(semStart,semEnd);
assert.ok(semStart>=0&&semEnd>semStart,'clinical semaforo must be extractable');
assert.doesNotMatch(semFn,/classifyZ\(|evaluarRiesgo\(/,'unverified norms and unvalidated risk thresholds must not generate semaforo classifications');
assert.doesNotMatch(html, /const RIESGO_LIMITES=|function evaluarRiesgo\(/, 'unvalidated statistical screening thresholds must be removed rather than retained as active clinical code');
assert.match(semFn,/Supuración registrada en .*nivel:'alerta'/,'recorded suppuration must surface as a clinical alert');
assert.match(semFn,/Reabsorción radicular confirmada por evaluador.*nivel:'alerta'/,'confirmed root resorption must surface as a clinical alert');
assert.match(semFn,/BOP presente en .*nivel:'gris'/,'BOP alone must not automatically trigger a yellow risk status');
assert.match(semFn,/DATOS SIN CLASIFICAR/,'raw clinical measurements must be distinguished from classified results');

assert.match(calcFn,/sin puntuación Z ni semáforo/,'unverified references must be displayed without Z-score traffic lights');
assert.match(html, /<img src="\$\{esc\(e\.img\.dataUrl\)\}"/, 'timeline image data URLs must be escaped in HTML attributes');
assert.match(html, /<img src="\$\{esc\(img\.dataUrl\)\}" alt="" loading="lazy">/, 'gallery image data URLs must be escaped in HTML attributes');
assert.match(html, /<option value="\$\{esc\(i\.id\)\}">\$\{fmt\(i\.fecha\)\}/, 'comparison image IDs must be escaped in option attributes');
assert.doesNotMatch(calcFn,/badge-\$\{cl\.nivel\}/,'unverified references must not render normal/warning/critical badges');

assert.match(html, /No se pudo leer el almacenamiento local/, 'storage read failures must be surfaced instead of treated as empty storage');
assert.match(html, /No se pudo guardar la configuración cifrada\. No se confirmó el cambio\./, 'configuration writes must fail visibly instead of silently reporting success');
assert.match(html, /CONFIG=previous;renderConfig\(\);showAppAlert\(e\.message\|\|/, 'configuration UI must restore the previous values when secure persistence fails');
assert.match(html, /No se pudo leer el almacenamiento seguro/, 'native secure-storage read failures must be surfaced');
assert.match(html, /El registro de usuarios está dañado; se bloquea el acceso/, 'corrupt user records must fail closed instead of appearing as an empty account list');
assert.match(html, /No se pudo leer el almacenamiento de autenticación/, 'login must stop safely when authentication storage cannot be read');
assert.match(html, /reject\(r\.error\|\|new Error\('No se pudo abrir IndexedDB/, 'IndexedDB open failures must reject instead of silently switching to a potentially stale local store');
assert.match(html, /La apertura de IndexedDB está bloqueada/, 'blocked IndexedDB must surface a recoverable error instead of falling back silently');
assert.match(html, /colección de imágenes del paciente/i, 'image collections must be validated before persistence');
assert.match(html, /Identificador de imagen duplicado en el paciente/, 'duplicate image IDs must be rejected to prevent encrypted blob collisions');
assert.match(html, /no contiene datos ni referencia cifrada/, 'image records without payload or encrypted blob reference must be rejected');
assert.match(html, /function isSafeImageDataUrl\(value\)/, 'image imports must validate raster MIME, base64 encoding and size');
assert.match(html, /async function readFile\(file,options=\{\}\)/, 'image import must use the bounded preparation pipeline');
assert.match(html, /options\.compress===true/, 'photo/model images may be optimized before encryption');
assert.match(html, /compress:!\['rx','consent'\]\.includes\(tipo\)/, 'radiographs and signed-consent scans must never be recompressed by the lossy photo pipeline');
assert.match(html, /bitmap\.width\*bitmap\.height>60000000/, 'image decoder must reject extreme pixel counts');
assert.match(html, /originalMimeType:file\.type/, 'image metadata must retain original MIME information');
assert.match(html, /compressed:prepared\.compressed/, 'image records must disclose whether optimization changed the original');

assert.match(html, /SVG y otros formatos activos no están permitidos/, 'file picker must reject active SVG and unsupported image formats');
assert.match(html, /!\/\^\[A-Za-z0-9_-\]\{1,128\}\$\/.test\(p\.id\)/, 'patient identifiers must be constrained before storage');
assert.match(html, /!\/\^\[A-Za-z0-9_-\]\{1,128\}\$\/.test\(img\.id\)/, 'image identifiers must be constrained before storage');

const loadImageFn = html.slice(html.indexOf('async function loadData()'), html.indexOf('async function saveData(', html.indexOf('async function loadData()')));
assert.match(loadImageFn, /Rehidratar imágenes en IndexedDB, almacenamiento local y puente nativo por igual/, 'images must be rehydrated when the native storage bridge is active');
const rehydrateStart = loadImageFn.indexOf('// Rehidratar imágenes en IndexedDB, almacenamiento local y puente nativo por igual.');
const rehydrateEnd = loadImageFn.indexOf('return parsed;', rehydrateStart);
assert.ok(rehydrateStart >= 0 && rehydrateEnd > rehydrateStart, 'load must have a dedicated image rehydration block');
const rehydrateBlock = loadImageFn.slice(rehydrateStart, rehydrateEnd);
assert.ok(rehydrateBlock.indexOf('for(const p of parsed.pacientes)') < rehydrateBlock.indexOf('if(db&&!SafeStorage.usaPuente)'), 'image rehydration loop must be unconditional, selecting the backend only for blob retrieval');
assert.ok(rehydrateBlock.includes('SafeStorage.getItem(STORAGE+\'_img_\''), 'native bridge and local fallback must read encrypted image blobs');
const saveImageFn = html.slice(html.indexOf('async function saveData('), html.indexOf('async function save()', html.indexOf('async function saveData(')));
assert.match(saveImageFn, /Conservar el blob cifrado existente incluso si el registro llega sin dataUrl/, 'save must preserve existing encrypted image blobs for bridge-backed records');
assert.match(saveImageFn, /No se puede conservar la imagen/, 'save must fail closed if an existing referenced image blob is missing');

const fallbackSave = html.slice(html.indexOf("async function saveData"), html.indexOf("async function save()"));
assert.ok(fallbackSave.indexOf("SafeStorage.setItem(STORAGE,mainEnc)") < fallbackSave.indexOf("SafeStorage.setItem(STORAGE+'_image_index'"), 'fallback image index must update only after the main snapshot commits');
assert.ok(fallbackSave.indexOf("SafeStorage.setItem(STORAGE,mainEnc)") < fallbackSave.indexOf("for(const ref of prior)"), 'obsolete encrypted images must not be deleted before the main snapshot commits');
const loadStart = html.indexOf('async function loadData()');
const loadEnd = html.indexOf('async function saveData(', loadStart);
const loadFn = html.slice(loadStart, loadEnd);
assert.ok(loadFn.includes("enc=SafeStorage.getItem(STORAGE);"), 'fallback storage must prefer the last committed main snapshot over staging');
assert.ok(loadFn.includes('guardado temporal sin confirmar y falta el registro principal'), 'an orphaned staging snapshot must fail closed instead of being auto-restored');
assert.ok(!loadFn.includes("SafeStorage.getItem(STORAGE+'_staging')||SafeStorage.getItem(STORAGE)"), 'uncommitted staging must never override an existing committed snapshot');

const restoreStart = html.indexOf('async function aplicarRespaldoParsed(');
const restoreEnd = html.indexOf('async function exportAudit(', restoreStart);
const restoreFn = html.slice(restoreStart, restoreEnd);
assert.ok(restoreFn.includes("!Array.isArray(parsed.audit)"), 'restore must reject backups without an audit chain');
assert.ok(restoreFn.indexOf('const backupAuditCheck=await verifyAuditChain()') < restoreFn.indexOf("type:'confirm'"), 'backup audit must be verified before asking to replace current data');
assert.ok(restoreFn.indexOf("type:'confirm'") < restoreFn.indexOf('await saveData(next)'), 'restore must not write data before explicit confirmation');
assert.ok(restoreFn.includes('ERROR CRÍTICO: falló la restauración y también la recuperación automática'), 'restore must clearly warn if rollback also fails');
assert.ok(restoreFn.includes('Respaldo rechazado: contiene imágenes incompletas, duplicadas o inválidas'), 'restore must reject malformed or duplicate image records before persistence');
assert.ok(restoreFn.includes('previousAuditHead:previousAudit.length?previousAudit[previousAudit.length-1].hash:null'), 'restore event must anchor the pre-restore audit-chain head');
assert.ok(restoreFn.includes('restoredAuditHead:parsed.audit.length?parsed.audit[parsed.audit.length-1].hash:null'), 'restore event must anchor the imported audit-chain head');
assert.ok(restoreFn.includes('archivo de auditoría (.ogaudit)'), 'restore confirmation must tell users to archive the prior audit separately');


assert.match(html, /ANB inconsistente/, 'SNA minus SNB must be checked against entered ANB');
assert.match(html, /boltonSumsIncoherent/, 'anterior Bolton sums must be checked against total arch sums');
assert.match(html, /ANB debe ser igual a SNA − SNB/, 'inconsistent ANB must block measurement persistence');
assert.match(html, /suma anterior Σ6 no puede ser igual o mayor que Σ12/, 'impossible Bolton sums must block measurement persistence');
const tweedGuardStart=html.indexOf('if(calc.calc.tweedIncoherente'),tweedGuardEnd=html.indexOf('const med={id:uid()',tweedGuardStart);const tweedGuard=html.slice(tweedGuardStart,tweedGuardEnd);assert.ok(tweedGuard.includes('showAppDialog')&&tweedGuard.includes('quieres guardar esta medición con la advertencia'), 'Tweed inconsistency must require explicit confirmation before saving');

for (const marker of [
  'calcOrto', 'calcPAR', 'calcOGS', 'renderGal', 'function canWriteClinical',
  'function canDeleteClinical', 'function canManageUsers', 'administracion',
  'appendAudit(_editingUser?\'editar_usuario\':\'crear_usuario\'', 'appendAudit(\'eliminar_usuario\'', 'saveUsers(previousUsers)', 'saveUsers(users);showAppAlert(\'No se pudo registrar la eliminación',
  'auditIntegrityOk&&!!currentUser&&[\'ortodoncista\',\'admin\'].includes(currentUser.role)', 'async function exportAll',
  'async function importAll', 'function appendAudit', 'async function generarGuiada(p)', 'El texto actual no se guardará automáticamente', 'NO ES UNA PRESCRIPCIÓN NI UN PLAN TERAPÉUTICO VALIDADO', 'Mediciones por dientes',
  'Mediciones transversales', 'Odontograma (FDI)', 'Visitas (SOAP)',
  'Periodoncia', 'Reabsorción radicular', 'ATM', 'Retención'
]) assert.ok(html.includes(marker), `Required capability marker missing: ${marker}`);
assert.match(html, /function deriveDentalMeasurementSums\(patient\)/, 'Bolton and Moyers must be derivable from FDI tooth-level measurements');
assert.match(html, /FDI_BOLTON_UPPER_12=\[16,15,14,13,12,11,21,22,23,24,25,26\]/, 'Bolton total upper arch must use the 6–6 FDI teeth');
assert.match(html, /FDI_BOLTON_LOWER_12=\[46,45,44,43,42,41,31,32,33,34,35,36\]/, 'Bolton total lower arch must use the 6–6 FDI teeth');
assert.match(html, /FDI_MOYERS_INCISORS=\[31,32,41,42\]/, 'Moyers must derive its four-incisor sum from the correct FDI teeth');
assert.match(html, /moyersIncisorSource:incChoice\.source/, 'measurement snapshot must retain the source of the Moyers incisor sum');
assert.match(html, /boltonSources:\{upper12:bs12Choice\.source,lower12:bi12Choice\.source,upper6:bs6Choice\.source,lower6:bi6Choice\.source\}/, 'measurement snapshot must retain manual vs tooth-derived Bolton sources');
assert.match(html, /dentalMeasurementIds:\[\.\.\.new Set/, 'derived sums must retain the IDs of source tooth measurements');
assert.match(html, /Number\(String\(v\)\.trim\(\)\.replace\(',','\.'\)\)/, 'clinical modules must accept decimal comma input');

assert.match(html, /oj:\[0,4\]/, 'PAR overjet or anterior-crossbite score must be 0–4');
assert.match(html, /ob:\[0,4\]/, 'PAR overbite or open-bite score must be 0–4');
assert.match(html, /bucalAPD:\[0,2\].*bucalVD:\[0,1\].*bucalTD:\[0,4\]/, 'right buccal PAR components must use the correct sagittal, vertical and transverse ranges');
assert.match(html, /bucalAPI:\[0,2\].*bucalVI:\[0,1\].*bucalTI:\[0,4\]/, 'left buccal PAR components must use the correct sagittal, vertical and transverse ranges');
assert.match(html, /f\.obType\.value==='overbite'&&par\.ob>3/, 'PAR overbite must be capped at 3 while open bite may score 4');
assert.match(html, /bucal=par\.bucalAPD\+par\.bucalVD\+par\.bucalTD\+par\.bucalAPI\+par\.bucalVI\+par\.bucalTI/, 'PAR posterior score must sum all six side/plane components');
assert.match(html, /Number\.isInteger\(value\)/, 'PAR scores must be integer categories within their validated ranges');
assert.match(html, /scoreVersion:'UK-PAR-11-components-v3'/, 'PAR records must identify the full 11-component scoring version');
assert.match(html, /function calcPAR\(par\)\{return \(par\.crowdSup\*1\)\+\(par\.crowdInf\*1\)\+\(par\.oj\*6\)\+\(par\.ob\*2\)\+\(par\.mid\*4\)\+\(par\.bucal\*1\);\}/, 'UK-PAR weighting must remain 1/1/6/2/4/1');
assert.match(html, /name="ojType"/, 'PAR must distinguish positive overjet from anterior crossbite');
assert.match(html, /name="obType"/, 'PAR must distinguish overbite from open bite');
assert.match(html, /Selecciona la categoría horizontal y vertical/, 'PAR category alternatives must be explicitly selected rather than silently assumed');
assert.match(html, /const reduction=\(\(Number\(initial\.total\)-Number\(r\.total\)\)\/Number\(initial\.total\)\)\*100/, 'PAR percentage reduction must use the initial weighted score as denominator');
assert.match(html, /Gran mejoría \(≥70%\)/, 'PAR outcome must identify the conventional 70 percent improvement threshold');
assert.match(html, /Reducción respecto al PAR inicial/, 'PAR progress/final records must show percentage reduction when a baseline exists');


const deleteStart = html.indexOf("document.getElementById('btn-eliminar')");
const deleteEnd = html.indexOf('// Historia clínica avanzada', deleteStart);
const deleteHandler = html.slice(deleteStart, deleteEnd);
assert.ok(deleteStart >= 0 && deleteEnd > deleteStart, 'patient deletion handler must be locatable for transactional checks');
assert.ok(deleteHandler.indexOf('await save()') >= 0 && deleteHandler.indexOf('await save()') < deleteHandler.indexOf("await appendAudit('eliminar_paciente'"), 'patient deletion must commit the data change before recording the successful deletion event');
assert.ok(deleteHandler.includes('data.pacientes=previousPatients') && deleteHandler.includes('await save()'), 'patient deletion must restore the previous patient list if persistence or audit logging fails');
assert.ok(deleteHandler.includes('ERROR CRÍTICO: no se pudo completar ni revertir la eliminación'), 'patient deletion must surface a critical warning if rollback also fails');
assert.match(html, /function canManageUsers\(\)\{return !!currentUser&&\['ortodoncista','admin','administracion'\]\.includes\(currentUser\.role\);\}/, 'administration role must be allowed to manage users and data exports');
const exportStart = html.indexOf('async function exportAll()');
const exportEnd = html.indexOf('async function importAll(', exportStart);
assert.ok(exportStart >= 0 && exportEnd > exportStart && html.slice(exportStart, exportEnd).includes('!canManageUsers()'), 'backup export must enforce the management role');
const importStart=html.indexOf('async function importAll(');const importEnd=html.indexOf('async function aplicarRespaldoParsed(',importStart);const importFn=html.slice(importStart,importEnd);assert.ok(importFn.includes('!canManageUsers()')&&!importFn.includes('puedeEscribir()'), 'authorized users must be able to restore backups in read-only license mode for data recovery');

const auditExportStart = html.indexOf('async function exportAudit()');
const auditExportEnd = html.indexOf('/* Form */', auditExportStart);
assert.ok(auditExportStart >= 0 && auditExportEnd > auditExportStart && html.slice(auditExportStart, auditExportEnd).includes('!canManageUsers()'), 'audit export must enforce the management role');
const purgeStart = html.indexOf("document.getElementById('btnPurgeSample').addEventListener");
const purgeEnd = html.indexOf("document.getElementById('btnCfgGuardar')", purgeStart);
const purgeHandler = html.slice(purgeStart, purgeEnd);
assert.ok(purgeHandler.includes('canDeleteClinical()') && purgeHandler.includes("appendAudit('purga_datos_demo'"), 'demo purge must require delete permission and append an audit event');
assert.ok(purgeHandler.includes('previousPatients') && purgeHandler.includes('rollbackError'), 'demo purge must attempt rollback if persistence or audit fails');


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
const androidHardening = read('native/android/harden_android.py');
const androidHardeningTests = read('native/android/test_hardening.py');
const windowsMain = read('native/windows/main.js');
const windowsE2E = read('tests/windows-e2e.cjs');
const windowsHardeningTests = read('native/windows/test_hardening.py');
const androidOverlayMain = read('android-overlay/app/src/main/java/com/ortogestion/pro/MainActivity.kt');
const androidOverlayGradle = read('android-overlay/app/build.gradle.kts');
const androidOverlayManifest = read('android-overlay/app/src/main/AndroidManifest.xml');
const androidNubeBridge = read('android-overlay/app/src/main/java/com/ortogestion/pro/OrtoNubeBridge.kt');
const androidV23Checks = read('tests/android-v23-static.sh');
const androidInstrumentation = read('android-overlay/app/src/androidTest/java/com/ortogestion/pro/OrtoGestionLaunchTest.kt');
assert.match(androidHardening, /WebViewCompat\.addWebMessageListener/, 'Android must use an origin-scoped WebMessageListener');
assert.match(androidHardeningTests, /main-frame restriction/, 'Android hardening regression tests must exist');
assert.match(androidHardening, /OrtoNubeNative/, 'Android hardening must expose Drive only through WebMessageListener');
assert.doesNotMatch(androidNubeBridge, /@JavascriptInterface/, 'Drive bridge must not expose JavaScriptInterface methods');
assert.match(androidNubeBridge, /fun handleMessage/, 'Drive bridge must validate and dispatch bounded messages');
assert.match(androidOverlayMain, /WebViewCompat\.addWebMessageListener/, 'Android must register the Drive bridge with WebMessageListener');
assert.match(androidOverlayMain, /"OrtoNubeNative"/, 'Android native bridge name must match the HTML postMessage shim');
assert.doesNotMatch(androidOverlayMain, /addJavascriptInterface\(nubeBridge/, 'Drive must not be exposed through addJavascriptInterface');
assert.match(androidOverlayMain, /"AndroidFileBridge"/, 'Android export bridge must be registered');
assert.match(androidOverlayMain, /handleBridgeMessage\(message\.data \?: "", sourceOrigin, isMainFrame\)/, 'Android export bridge must validate WebMessage origin and main frame');
assert.doesNotMatch(androidOverlayMain, /addJavascriptInterface|@JavascriptInterface/, 'Android native bridge surface must not use JavaScriptInterface');
assert.match(androidOverlayMain, /removeWebMessageListener\(webView, "OrtoNubeNative"\)/, 'Android Drive listener must be removed when the WebView is destroyed');
assert.match(androidNubeBridge, /sourceOrigin\.scheme != "https"/, 'Drive bridge must reject non-HTTPS origins');
assert.match(androidNubeBridge, /sourceOrigin\.host != "appassets\.androidplatform\.net"/, 'Drive bridge must accept only the packaged app origin');
assert.match(androidNubeBridge, /!isMainFrame/, 'Drive bridge must reject subframe messages');
assert.match(androidOverlayGradle, /versionCode = 23/, 'Android overlay must set versionCode 23');
assert.doesNotMatch(androidOverlayGradle, /applicationIdSuffix/, 'Android debug package must retain the stable application ID for in-place upgrades');
assert.match(androidOverlayManifest, /android.permission.CAMERA/, 'Android overlay must retain QR camera permission');
assert.match(androidV23Checks, /uploadType=resumable/, 'Android v2.3 integration checks must include resumable Drive backup upload');
assert.match(androidOverlayGradle, /AndroidJUnitRunner/, 'Android app must configure instrumentation runner');
assert.match(androidInstrumentation, /appOpensAndLoadsCanonicalClinicalWebApp/, 'Android emulator smoke test must load the real app');
assert.match(androidInstrumentation, /driveBridgeIsAvailableThroughOriginScopedWebMessageListener/, 'Android emulator must verify the real Drive bridge is exposed to the app origin');
assert.match(androidInstrumentation, /clinicalCalculatorsReturnExpectedResults/, 'Android instrumentation must verify clinical calculations');
assert.match(androidInstrumentation, /encryptedIndexedDbRoundTripsPatientAndImage/, 'Android instrumentation must verify encrypted patient and image persistence');
assert.match(androidInstrumentation, /encryptedBackupRejectsWrongPasswordAndTamperedAuditBeforeConfirmation/, 'Android instrumentation must verify backup cryptography and reject tampered audit before restore confirmation');
assert.match(androidInstrumentation, /calcOrto/, 'Android emulator smoke test must verify clinical JavaScript loaded');
assert.ok(androidOverlayMain.includes('OrtoGestionProAndroid/2.3'), 'Android WebView user agent must identify v2.3');
assert.match(android, /reactivecircus\/android-emulator-runner@v2/, 'individual Android workflow must run emulator instrumentation');
assert.match(android, /cd source\/OrtoGestion-Pro-Android && gradle --no-daemon --stacktrace :app:connectedDebugAndroidTest/, 'individual Android instrumentation must run from the wrapper Gradle project');
assert.match(all, /cd source\/OrtoGestion-Pro-Android && gradle --no-daemon --stacktrace :app:connectedDebugAndroidTest/, 'combined Android instrumentation must run from the wrapper Gradle project');
assert.match(all, /reactivecircus\/android-emulator-runner@v2/, 'combined workflow must run emulator instrumentation');
assert.match(windowsMain, /protocol\.handle/, 'Windows must use the restricted local protocol handler');
assert.match(windowsMain, /session\.fromPartition\("persist:ortogestion"\)/, 'Windows protocol handler must be registered on the persistent app session');
assert.match(windowsMain, /appSession\.protocol\.handle\("ortogestion"/, 'Windows custom protocol must be available to the BrowserWindow session');
const windowsSecurity = read('native/windows/security.js');
const windowsSecurityTests = read('native/windows/security.test.cjs');
assert.match(windowsSecurity, /isInsideAsar/, 'Windows asset resolver must support Electron ASAR virtual paths');
assert.match(windowsSecurityTests, /sirve recursos dentro de app\.asar/, 'Windows security tests must cover packaged ASAR assets');
assert.match(windowsE2E, /getFreePort/, 'Windows E2E must reserve an ephemeral CDP port instead of colliding with another process');
assert.match(windowsE2E, /connectToCdp/, 'Windows E2E must retry CDP connection while Electron starts');
assert.match(windowsE2E, /consentimiento legal bloquea el acceso/, 'Windows E2E must verify the legal consent gate before account setup');
assert.doesNotMatch(windowsE2E, /remote-debugging-port=9222/, 'Windows E2E must not use a shared fixed CDP port');
assert.match(windowsMain, /nodeIntegration: false/, 'Windows must disable Node integration in the renderer');
assert.match(windowsMain, /contextIsolation: true/, 'Windows must isolate renderer context');
assert.match(windowsMain, /sandbox: true/, 'Windows renderer sandbox must remain enabled');
assert.match(windowsMain, /partition: "persist:ortogestion"/, 'Windows storage partition must remain persistent');
assert.match(windowsSecurity, /Path traversal blocked/, 'Windows asset handler must block traversal');
assert.match(windowsSecurityTests, /bloquea traversal/, 'Windows path security regression tests must exist');
assert.match(windowsHardeningTests, /suspend locks session/, 'Windows lifecycle hardening checks must exist');
assert.match(all, /test_hardening\.py/, 'combined workflow must run Windows hardening checks');
assert.match(windows, /test_hardening\.py/, 'individual Windows workflow must run Windows hardening checks');
assert.match(all, /native\/android\/harden_android\.py/, 'combined workflow must apply Android hardening');
assert.match(all, /native\/windows\/security\.test\.cjs/, 'combined workflow must package Windows hardening tests');
assert.match(android, /native\/android\/harden_android\.py/, 'individual Android workflow must apply Android hardening');
assert.match(android, /android-overlay\/app/, 'individual Android workflow must package the v2.3 native overlay');
assert.match(all, /android-overlay\/app/, 'combined workflow must package the v2.3 native overlay');
assert.match(windows, /native\/windows\/security\.test\.cjs/, 'individual Windows workflow must package Windows hardening tests');
assert.match(all, /build-android:/, 'combined workflow must build Android');
assert.match(all, /build-windows:/, 'combined workflow must build Windows');
assert.match(android, /workflow_dispatch:/, 'individual Android workflow must remain manually runnable');
assert.match(windows, /workflow_dispatch:/, 'individual Windows workflow must remain manually runnable');
assert.match(all, /OrtoGestion-Pro-2\.3-debug-apk/, 'combined workflow must label the APK as v2.3');
assert.match(all, /OrtoGestion-Pro-2\.3-Windows-Portable/, 'combined workflow must label the EXE as v2.3');
assert.match(android, /OrtoGestion-Pro-2\.3-debug-apk/, 'individual Android workflow must label the APK as v2.3');
assert.match(windows, /OrtoGestion-Pro-2\.3-Windows-Portable/, 'individual Windows workflow must label the EXE as v2.3');
assert.match(all, /versionCode = 23/, 'Android versionCode must be 23');
assert.doesNotMatch(all, /applicationIdSuffix = "\\.v23"/, 'combined workflow must not add a different Android application ID');
assert.match(windows, /2\.3\.0/, 'Windows package version must be 2.3.0');
assert.match(cleanup, /OrtoGestion-Pro-2\.3-debug-apk/, 'cleanup must retain v2.3 APK artifacts');
assert.match(cleanup, /OrtoGestion-Pro-2\.3-Windows-Portable/, 'cleanup must retain v2.3 EXE artifacts');
assert.doesNotMatch(all + android + windows, /actions\/setup-node@v4/, 'build workflows must not use deprecated Node 20 setup-node');
assert.match(all + android + windows, /actions\/setup-node@v7/, 'build workflows must use the Node 24 compatible setup-node action');
assert.match(cleanup, /schedule:/, 'scheduled artifact cleanup must remain');
console.log(`OrtoGestión Pro v2.3 static checks passed; ${parsedScripts} inline script block(s) syntax-checked.`);
