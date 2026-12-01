# OrtoGestión Pro Android v2.3 — Google Drive, cámara QR y puente seguro

## Integración Android v2.3
- El wrapper se aplica como overlay sobre el ZIP Android mantenido en el repositorio; el HTML canónico se copia desde `app/index.html`.
- Versión Android: `versionName 2.3.0`, `versionCode 23`.
- Paquete debug: `com.ortogestion.pro.v23`, para instalar y probar en paralelo sin sustituir otra instalación.
- Google Identity Services solicita únicamente el alcance `drive.file`.
- Google Drive almacena y transfiere el archivo `.ogbackup` cifrado generado por la aplicación; el puente nativo no descifra los datos clínicos.
- Se mantiene la subida resumible, listado, descarga y papelera de respaldos.
- La cámara QR solicita permiso en tiempo de ejecución y concede exclusivamente `RESOURCE_VIDEO_CAPTURE` al origen local confiable.

## Seguridad del puente
- Los puentes de descarga y Drive se exponen mediante `WebViewCompat.addWebMessageListener`, no mediante `addJavascriptInterface`.
- Allowlist exacta: `https://appassets.androidplatform.net`.
- Se exige documento principal y se valida de nuevo esquema, host, puerto y ausencia de user-info.
- El despachador de Drive acepta únicamente acciones conocidas y limita el tamaño del mensaje y del contenido del respaldo.
- Los identificadores de archivos Drive se validan antes de construir peticiones.
- El token de acceso vive en memoria y tiene duración limitada; no se guarda refresh token.
- El bloqueo al pasar a segundo plano respeta el selector de archivos, el diálogo de permiso de cámara y la actividad de autorización Google para no interrumpirlos.

## Configuración de Google Cloud necesaria
La integración de código no crea ni configura un proyecto Google Cloud. Para habilitar Drive en una distribución:
1. Habilitar Google Drive API en el proyecto Google Cloud.
2. Configurar pantalla de consentimiento y datos de la aplicación.
3. Crear credencial OAuth de tipo Android para el package ID de la variante y la huella SHA-1 del certificado de firma.
4. La variante debug usa `com.ortogestion.pro.v23`; la variante release usa el applicationId base del wrapper.
5. La clave debug de GitHub Actions puede ser efímera. Para distribución se necesita firma release estable, con clave protegida como secreto de GitHub Actions; nunca subirla al repositorio ni compartirla por chat.
6. El usuario concede `drive.file` al tocar la función de nube. Si no autoriza Drive, las funciones locales siguen disponibles.

## Validación necesaria en dispositivo
Las pruebas estáticas y la compilación no demuestran que Google autorice una cuenta ni que la cámara funcione en todos los dispositivos. Antes de distribuir:
- Probar conceder y denegar permiso de cámara.
- Escanear un QR de prueba.
- Autorizar Google Drive y probar guardar, listar, descargar, restaurar y enviar a papelera una copia sintética.
- Probar cancelar la autorización y volver a la app sin perder la sesión.
- Probar modo sin conexión y confirmar que el uso local no depende de Drive.

## Límites
Una compilación verde no equivale a validación funcional en todos los teléfonos, validación clínica, certificación SaMD ni aprobación regulatoria.
