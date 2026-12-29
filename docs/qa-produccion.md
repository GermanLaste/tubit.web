# TuBit Técnico · Decisión de salida

**27 de diciembre de 2026. Mantener el panel en piloto hasta cerrar los bloqueos.** La portada y la consulta por WhatsApp pueden seguir funcionando. El taller todavía necesita una recuperación completa ensayada fuera de la PC y controles de acceso y dependencias verificados en el entorno de destino.

Informe histórico. Al momento de esta revisión, Netlify servía `main` en `c95433e`. En el sitio publicado se comprobó la portada, la pantalla de ingreso y la denegación de lectura anónima de órdenes y fotos en sesiones vacías. Los demás resultados corresponden a la copia local de `taller/inicio`, con Node 24.22.3, Edge y datos ficticios. Para conocer las migraciones vigentes, consultá el [manual de operación](operacion.md). No se inició sesión real ni se modificó el servidor.

## Antes de cargar clientes reales

| Orden | Riesgo | Qué falta demostrar para cerrar |
|---|---|---|
| 1 | Pérdida de órdenes, informes o fotos | Ensayar la [exportación](exportar-taller.md) con PostgreSQL y Storage en un entorno aislado. Programar y vigilar una [copia cifrada](respaldo-completo.md) fuera de la PC. Recuperar primero identidades de Auth, luego datos y archivos en un destino vacío. Comprobar folios, informes, permisos y fotos. Registrar duración y última operación recuperada. La [copia de Windows](../README.md#respaldo-de-pendientes-en-windows) es opcional y sólo cubre pendientes. |
| 2 | Compatibilidad en destino | La [auditoría local](qa-dependencias.md) pasó de 37 entradas a cero. Repetir la instalación limpia en Linux con Node 24, compilar la función y probar Sharp con originales, miniaturas y recortes. Verificar las versiones transitivas fijadas. |
| 3 | Pérdida de acceso o permisos incorrectos | Validar que la [clave de la web](https://supabase.com/docs/guides/api/api-keys) empiece con `sb_publishable_`. Comprobar registro cerrado, titular único, esquemas privados, políticas de los dos depósitos y caducidad de sesión en un entorno aislado equivalente. Ensayar [contraseña y recuperación](../README.md#contraseña-personal-e-invitado) en teléfono real. Antes de habilitar al invitado, verificar entrega a su dirección externa, asignación, denegación de órdenes ajenas y revocación. El enlace permite entrar por sí solo. Proteger los buzones con doble factor. |
| 4 | Cambios simultáneos y listados | Ensayar la [actualización](../README.md#actualizar-el-seguimiento-de-órdenes) con dos conexiones en una copia restaurada. Con las escrituras en pausa, actualizar panel y API, aplicar 011 y después 012, recargar pestañas y comprobar conflicto, reintento, búsqueda y reimpresión. Hasta entonces editar desde un solo dispositivo. |
| 5 | Privacidad y operación física | Definir plazos de conservación, borrado y revisión de archivos sueltos. Comprobar cámara, orientación, rechazo de formato incompatible y retiro de derivados en el alojamiento elegido. Imprimir y cortar una A4 real y probar una copia A5. Cronometrar diez recepciones manuales. |

Supabase documenta que las [copias de la base](https://supabase.com/docs/guides/platform/backups) no incluyen el contenido de los archivos de Storage y recomienda exportaciones externas en el plan gratuito. El [correo integrado](https://supabase.com/docs/guides/auth/auth-smtp) tiene límites y carece de garantía de entrega. Elegir un método sostenible exige validar disponibilidad y costos con el titular.

## Qué probamos

- **Ejecución completa.** Pasó `npm run qa:local`, con 81 pruebas automáticas sin omisiones, comparación de 30 respuestas de referencia, recorridos del navegador y restauración. La mediana de diez altas automatizadas fue de 567,5 ms. Falta medir el tiempo de atención.
- **Recuperación.** Una segunda base local recuperó las órdenes, el diagnóstico privado, la secuencia, un informe y los archivos de la copia cifrada. Se comprobó el rechazo sin identidad de Auth, con acceso anónimo y ante copias dañadas. La prueba de integración simula los procesos de PostgreSQL y el transporte de Storage. No se activaron tareas ni se hicieron copias externas.
- **Seguridad.** El servidor limita los bytes leídos incluso sin longitud declarada, rechaza cuerpos inválidos y restringe las claves de la aplicación. Se comprobaron cabeceras de seguridad y la exclusión de archivos reservados del contenido público.
- **Recepción e informe.** Alta, búsqueda, cliente recurrente, borrador, doble toque, respuesta perdida, reimpresión, informe versionado y privacidad. Se revisaron las 12 páginas renderizadas de seis PDF de prueba. Se ven ambas copias en A4, una en A5 horizontal, los anexos numerados, el final del texto y las firmas.
- **Seguimiento.** Antes se podía duplicar un evento o perder el último diagnóstico al guardar desde otra pantalla. Con la 011, la misma operación devuelve su resultado anterior y una ficha vieja muestra un conflicto. Probado desde 009 con historial previo y en una base nueva. [Datos y límites](qa-datos.md).
- **Fotos.** JPEG, PNG y WebP, archivos truncados, orientación, permisos, duplicados, recorte, publicación y retiro en la demo. Una descarga anterior no se puede revocar.
- **Pantallas.** Portada, consulta, teclado, comprobaciones automáticas de accesibilidad y capturas a 360, 390, 768 y 1440 px. Se estabilizó la espera de la barra local de desarrollo sin modificar referencias ni el umbral del 1 %. La revisión no certifica la experiencia con lector de pantalla ni con equipos físicos.
- **Compilación.** Pasó `npm run qa:produccion` con Node sin credenciales, web estática sin rutas privadas y función de Netlify con autenticación simulada. En el sitio publicado, las lecturas anónimas respondieron 401 y sin cookie de sesión. No se probaron escrituras allí.

## IA y WhatsApp

1. Copiar el prompt desde Mostrador y usar un fragmento desidentificado de un solo equipo. La aplicación no llama a un proveedor externo.
2. Revisar qué quiere hacer la persona ahora. Si pregunta por días para dejar la PC, responder con disponibilidad real. Tener piezas no confirma que las entrega ni que solicita instalarlas. Una copia pendiente tampoco autoriza un respaldo.
3. Si hace falta, preguntar quién hará la copia. La coordinación, las citas, el contexto y las dudas nunca pasan a la orden. La única sugerencia seleccionada en el ejemplo es el equipo. El detalle libre queda desmarcado porque se imprime.
4. Verificar el pedido al recibir y registrar las restricciones confirmadas antes de intervenir. Un JSON anterior puede omitir datos del chat y no permite reconstruirlos.

Un agente recibió el prompt y las [30 notas ficticias](../tests/fixtures/notas-ia.json) sin ver las respuestas esperadas. Las 30 salidas pasaron los [controles](../tests/evaluar-ia.mjs) de formato, equipo, coordinación, catálogo, citas, archivos y detalle. La primera nota es parecida al ejemplo del prompt. La muestra es pequeña y la prueba repetible usa respuestas congeladas. Falta medir variación, omisiones, tiempo y costo con el modelo elegido. No habilitar automatismos de cobro, diagnóstico, envío ni publicación.

## Mantenimiento propuesto

| Frecuencia | Control y acción |
|---|---|
| Cada jornada | Revisar la antigüedad de la copia y los errores de acceso. Si una copia falla, conservar la anterior y reparar la tarea antes de darla por válida. Ante caída, registrar pendientes por folio y reconciliar al volver. |
| Semanal | Revisar avisos de dependencias, consumo, errores del servidor y espacio de fotos. Registrar sólo métricas y códigos de error. Evitar cuerpos de solicitudes, enlaces de acceso y datos de clientes. |
| Antes de publicar | En una copia limpia y con dependencias bloqueadas, correr [QA y los tres compilados](../README.md#comprobaciones-reproducibles). Verificar que Git incluya scripts, migraciones y pruebas pertinentes. Separar la plantilla histórica. Conservar el artefacto y la versión de base compatibles para volver atrás. |
| Trimestral | Restaurar en otro destino, probar un cambio de equipo y recuperar el acceso sin depender de un único dispositivo. Como meta inicial a validar con el titular, propongo perder como máximo una jornada de cambios y recuperar el servicio en cuatro horas. |
| Al crecer | Repetir la [prueba de volumen](qa-datos.md) y la reimpresión del folio más antiguo. Con 10.000 órdenes y 20 pendientes, la respuesta inicial pasó de 3.170.767 a 5.495 bytes de JSON. Medir también clientes con muchas pendientes, búsquedas parciales y latencia real. |

El alcance probado es la recepción, seguimiento y entrega de equipos por un titular. Presupuestos aprobados por versión, caja, garantías, facturación y seguimiento público siguen en la [entrega 3](TALLER.md). Las constancias actuales son de recepción.
