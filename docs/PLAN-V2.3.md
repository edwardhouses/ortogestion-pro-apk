# OrtoGestión Pro v2.3 — Plan de evolución y criterios de aceptación

## Decisiones aprobadas
- Rama de trabajo: `feature/ortogestion-pro-v23`.
- `main` permanece intacta durante el desarrollo.
- No se requiere migración de datos clínicos desde APK/EXE anteriores: no hay instalaciones de clientes en producción.
- La base de datos v2.3 puede rediseñarse cuando exista una razón técnica, de seguridad o clínica documentada.
- No se eliminarán capacidades clínicas, administrativas, económicas ni automatizaciones útiles sin documentar el motivo y obtener aprobación.
- Los datos de prueba serán sintéticos; nunca se usarán datos identificables de pacientes reales.

## Inventario funcional que debe conservarse
- Pacientes, historia clínica completa y antecedentes.
- Odontograma FDI y estados dentarios.
- Cefalometría, análisis y mediciones por diente y transversales.
- Planificación por fases, asistente clínico y semáforos.
- Visitas SOAP y evolución clínica.
- Periodoncia por seis sitios, ATM y evaluación funcional.
- Fotografías, radiografías, comparación y superposición.
- Índices PAR y ABO-DI, análisis de espacio y referencias clínicas.
- Retención y seguimiento.
- Inventario, almacén, movimientos y economía.
- Usuarios, roles, licencias y recuperación.
- Copias de seguridad cifradas, auditoría y bibliografía.
- Integraciones nativas existentes y capacidades offline.

## Arquitectura y seguridad: objetivos
1. Mantener una fuente HTML canónica compartida por Android y Windows.
2. Alinear las versiones declaradas en HTML, Android, Windows, nombres de artefactos y workflows.
3. Revisar el almacenamiento local/IndexedDB y el ciclo de vida de claves; no afirmar protección por Android Keystore si no está implementada y probada.
4. Reducir la superficie XSS: revisar CSP, scripts inline, entradas, renderizado HTML y puentes nativos.
5. Aplicar autorización por defecto denegada y una matriz explícita de permisos para cada rol, incluidos los roles administrativos realmente soportados.
6. Bloquear la sesión por inactividad y al pasar a segundo plano según política configurable; probar reanudación y bloqueo.
7. Validar importación/exportación, integridad, límites de tamaño y recuperación ante interrupciones.
8. Evitar cargar grandes imágenes como múltiples copias Base64 en memoria; evaluar Blob/IndexedDB y miniaturas cuando sea viable.
9. Mantener auditoría verificable y explicar sus límites: una cadena local no equivale a almacenamiento externo inmutable.
10. Documentar consentimiento, firma, interoperabilidad y clasificación regulatoria sin atribuir certificaciones no obtenidas.

## Política de datos v2.3
- No implementar migración automática desde esquemas antiguos.
- Crear un esquema v2.3 explícito y versionado.
- La inicialización debe ser segura, idempotente y detectar bases incompletas o incompatibles.
- Nunca borrar silenciosamente una base existente. Si se detecta un esquema inesperado, detener la inicialización y explicar la recuperación.
- Las copias de seguridad creadas por v2.3 deben poder restaurarse en v2.3, con validación antes de reemplazar datos.
- Antes de restaurar, mostrar claramente que se reemplazarán los datos actuales y exigir confirmación.
- Probar pacientes, visitas, mediciones, odontograma, imágenes, radiografías, inventario, usuarios y auditoría con fixtures sintéticos.

## Automatizaciones que deben permanecer
- Compilación conjunta APK + EXE portátil.
- Compilación Android individual.
- Compilación Windows individual.
- Limpieza programada de artefactos, sin tocar fuentes ni datos.
- Workflows de inspección/inventario y extracción de la fuente, si siguen siendo útiles.
- Las versiones y nombres de artefactos deben coincidir con v2.3.
- Los workflows deben fijar versiones de acciones/dependencias y revisar avisos de Node.js.

## Orden de ejecución
### Fase 0 — línea base
- Confirmar que la rama parte del commit previsto.
- Inventariar fuente, módulos, dependencias, wrappers nativos y workflows.
- Registrar SHA, tamaños y versiones actuales.
- No fusionar PR abiertas completas sin revisión selectiva.

### Fase 1 — especificación y pruebas
- Definir esquema y contratos de datos v2.3.
- Crear fixtures sintéticos completos.
- Añadir pruebas de arranque, CRUD, permisos, cifrado, backup/restore, imágenes y regresión.
- Establecer pruebas de compilación para cada destino.

### Fase 2 — núcleo y datos
- Implementar esquema nuevo sin migración heredada.
- Corregir inicialización, persistencia, transacciones y recuperación.
- Verificar apertura de cada paciente y sus registros relacionados.
- Mantener exportación y restauración seguras.

### Fase 3 — seguridad y puentes
- Revisar CSP y XSS.
- Consolidar puentes Android con allowlist de origen y mínima superficie expuesta.
- Verificar almacenamiento y persistencia Windows/Electron.
- Corregir roles y bloqueo de sesión.

### Fase 4 — clínica y experiencia
- Conservar todos los módulos.
- Añadir/corregir mediciones dentarias y transversales.
- Documentar fórmulas, unidades, población de referencia, límites y bibliografía.
- No inventar coeficientes clínicos ni convertir desviaciones estadísticas en diagnósticos.
- Señalar los cálculos que requieran validación clínica externa.

### Fase 5 — empaquetado y aceptación
- Alinear versión 2.3 en todos los destinos.
- Ejecutar workflows individual y conjunto.
- Inspeccionar artefactos y sus metadatos.
- Pruebas manuales en Android y Windows antes de declarar aceptación final.

## Criterios de aceptación mínimos
- Ningún módulo del inventario desaparece sin aprobación.
- Ningún workflow útil desaparece.
- La app arranca sin red para las funciones offline previstas.
- CRUD y relaciones clínicas sobreviven cierre/reapertura.
- No hay acceso clínico o administrativo no autorizado.
- Backup v2.3 se valida y restaura correctamente en instalación de prueba.
- Las imágenes/radiografías permanecen asociadas al paciente correcto.
- Los errores de almacenamiento no producen borrado silencioso.
- APK y EXE se construyen desde la misma fuente canónica.
- Versiones, package ID y nombres de artefactos son coherentes.
- Resultados clínicos están documentados y sujetos a validación profesional; las pruebas de software no equivalen a validación clínica ni certificación regulatoria.

## Registro de cambios
Cada cambio debe indicar archivo, problema, solución, riesgo, pruebas ejecutadas y resultado. No se fusionarán PR existentes de forma masiva; sus cambios se evaluarán y portarán selectivamente.
