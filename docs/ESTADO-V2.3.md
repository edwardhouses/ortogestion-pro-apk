# OrtoGestión Pro v2.3 — estado de implementación

Fecha de corte: 2026-12-01

## Cambios realizados en esta rama
- Fuente canónica `app/index.html`: título y `APP_VERSION` alineados a 2.3.0.
- Nuevo esquema `orto_v3` y namespaces independientes para almacenamiento web, autenticación, usuarios, recuperación, auditoría, configuración, sesión e IndexedDB.
- Eliminada la función de migración automática heredada.
- Inicio de sesión rechaza un esquema inesperado con mensaje explícito y sin borrar los datos que encuentre.
- Restauración de respaldos exige `parsed.schema === SCHEMA_VERSION` antes de validar/escribir datos.
- Añadido `tests/validate-v23.mjs`: comprueba versión, esquema, módulos esenciales, scripts JavaScript inline y presencia de los workflows.
- Añadido workflow independiente de validación de fuente.
- Workflows conjunto, Android individual y Windows individual alineados a artefactos v2.3; Android se compila con versionCode 23 y sufijo de paquete debug `.v23`; Windows actualiza package version a 2.3.0 y normaliza el nombre del EXE.
- Workflow de retención conserva los últimos artefactos v2.3 sin dejar de reconocer artefactos v2.1.
- Android: se aplica endurecimiento del puente de descarga mediante WebMessageListener con allowlist del origen local, comprobación del marco principal, límites de tamaño y cierre de sesión al pasar a segundo plano.
- Android: se portó la integración Google Drive y cámara QR; el puente Drive también usa WebMessageListener limitado al origen local y al marco principal, sin `addJavascriptInterface`, con límites de payload y excepciones de ciclo de vida para autorización/permiso.
- Windows/Electron: se aplica protocolo local restringido, comprobación de origen y rutas reales, aislamiento de contexto, sandbox, Node deshabilitado en renderer, partición persistente, protección de capturas y cierre de sesión al minimizar/suspender.
- Se incorporaron pruebas estáticas y de regresión para ambos wrappers.

## Validaciones observadas
- Workflow `Validate OrtoGestión Pro v2.3 source`: completado en verde en varias revisiones de la rama.
- APK v2.3 con overlay Drive/cámara y pruebas de puente seguro: compilación individual completada en verde en el run 46659956294; artefacto `OrtoGestion-Pro-2.3-debug-apk` (3,355,552 bytes).
- Windows portable con las pruebas nativas adicionales: compilación individual completada en verde en el run 46659956469; artefacto `OrtoGestion-Pro-2.3-Windows-Portable` (93,982,456 bytes).
- Compilación conjunta APK + EXE con el overlay Android v2.3: completada en verde en el run 46659957064; artefactos `OrtoGestion-Pro-2.3-debug-apk` (3,355,556 bytes) y `OrtoGestion-Pro-2.3-Windows-Portable` (93,982,464 bytes).
- Se actualizaron los workflows a `actions/setup-node@v7` para evitar el runtime Node 20; las ejecuciones individuales posteriores con ese cambio están en curso.

## Pendiente antes de una versión candidata
1. Confirmar en verde las últimas ejecuciones Android, Windows y compilación conjunta, incluida la aplicación de los scripts de hardening.
2. Se añadió una prueba instrumental en emulador Android API 35 para instalar/abrir la app, cargar el HTML canónico v2.3 y verificar disponibilidad de la calculadora clínica y exportación. Primera ejecución en curso (run 46662627154). Esta prueba de humo no sustituye los flujos completos de paciente ni el dispositivo físico.
2. Probar manualmente la APK en un teléfono: primer arranque, creación de cuenta, login, pacientes, visitas, mediciones, imágenes/radiografías, cierre de sesión, segundo plano y reinicio.
3. Probar manualmente el EXE: arranque portable, persistencia tras cerrar/abrir, importación/exportación, pérdida de foco, minimizar y reanudar.
4. Probar backup cifrado v2.3 y restauración v2.3; comprobar que un backup de esquema antiguo se rechaza sin modificar datos.
5. Ejecutar pruebas de carga con imágenes grandes y revisar el uso de memoria.
6. Definir y probar una matriz formal de permisos para ortodoncista, auxiliar, administración y administrador; el rol `administracion` aparece en la UI y requiere decisión explícita sobre permisos.
7. Revisar CSP: la política actual todavía contiene `unsafe-inline`; no declarar la protección XSS cerrada hasta eliminar/restringir inline scripts y handlers o justificar una estrategia equivalente probada.
8. Probar en un teléfono real la integración Drive/cámara QR v2.3: autorización Google, scope `drive.file`, conceder/denegar cámara, guardar/listar/descargar/restaurar/borrar respaldo sintético y retorno de la actividad de autorización.
9. Completar auditoría clínica de fórmulas, referencias poblacionales, mediciones dentarias/transversales y bibliografía. No introducir coeficientes de biotipo sin validación.
10. Pruebas clínicas de aceptación con ortodoncistas; compilación verde no equivale a validación clínica, certificación SaMD ni aprobación regulatoria.

## Política de seguridad de datos
No hay migración de bases antiguas ni borrado automático de namespaces previos. Los namespaces nuevos separan los datos v2.3; cualquier base inesperada debe rechazarse explícitamente. Las copias v2.3 solo se restauran si su esquema coincide exactamente con `orto_v3`.
