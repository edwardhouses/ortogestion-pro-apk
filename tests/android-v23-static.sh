#!/usr/bin/env bash
set -euo pipefail
ROOT="${1:-source/OrtoGestion-Pro-Android}"
MAIN="$ROOT/app/src/main/java/com/ortogestion/pro/MainActivity.kt"
BRIDGE="$ROOT/app/src/main/java/com/ortogestion/pro/OrtoNubeBridge.kt"
MANIFEST="$ROOT/app/src/main/AndroidManifest.xml"
GRADLE="$ROOT/app/build.gradle.kts"
HTML="$ROOT/app/src/main/assets/www/index.html"

for file in "$MAIN" "$BRIDGE" "$MANIFEST" "$GRADLE" "$HTML"; do
  test -s "$file" || { echo "Falta archivo requerido: $file"; exit 1; }
done

grep -q 'android.permission.CAMERA' "$MANIFEST"
grep -q 'RESOURCE_VIDEO_CAPTURE' "$MAIN"
grep -q 'appassets.androidplatform.net' "$MAIN"
grep -q 'WebViewCompat.addWebMessageListener' "$MAIN"
grep -q 'OrtoNubeNative' "$MAIN"
grep -q 'fun handleMessage(message: String, sourceOrigin: Uri, isMainFrame: Boolean)' "$BRIDGE"
grep -q 'MAX_BRIDGE_MESSAGE' "$BRIDGE"
grep -q 'MAX_BACKUP_TEXT' "$BRIDGE"
grep -q 'drive.file' "$BRIDGE"
grep -q 'uploadType=resumable' "$BRIDGE"
grep -q 'window.OrtoNubeNative' "$HTML"
grep -q 'getUserMedia' "$HTML"
grep -q 'window.__ortoNubeConectado' "$HTML"
grep -q 'versionCode = 23' "$GRADLE"
grep -q 'versionName = "2.3.0"' "$GRADLE"
grep -q 'applicationId = "com.ortogestion.pro"' "$GRADLE"
if grep -q 'applicationIdSuffix' "$GRADLE"; then
  echo "La APK debe conservar el applicationId original para permitir actualizaciones."
  exit 1
fi
grep -q 'play-services-auth:22.0.0' "$GRADLE"

if grep -Eq 'addJavascriptInterface|@JavascriptInterface' "$MAIN" "$BRIDGE"; then
  echo "El puente Android conserva una interfaz JavaScript directa."
  exit 1
fi

echo "Android v2.3 static integration checks passed."
