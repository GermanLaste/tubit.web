# QA de datos y continuidad

Ensayo local del 27/12/2026 con Node 24.22.3 y datos ficticios. Se probó el código de la rama de trabajo, sin consultar producción.

## Antes de usar PC y celular en paralelo

Reproduje dos fallos en memoria en la operación `estado` de [recepción](../supabase/migrations/001_recepcion.sql). El [panel](../src/components/taller/Panel.jsx) envía estado, diagnóstico y próximo contacto juntos. El historial de eventos registra el estado y el motivo, pero no conserva el diagnóstico anterior.

1. Leer la misma ficha dos veces. Desde la primera, guardar un diagnóstico. Desde la segunda, cambiar sólo el estado y enviar los valores anteriores. El diagnóstico nuevo se pierde sin aviso.
2. Repetir exactamente el mismo guardado como si se hubiera perdido la respuesta. Quedan dos eventos iguales.

La corrección local añade una revisión y un identificador de intento en la [migración 011](../supabase/migrations/011_seguimiento.sql). La [prueba de base](../tests/estado.test.mjs) verifica el rechazo de escrituras viejas y la repetición del mismo intento incluso después de otro cambio. La [prueba del navegador](../tests/seguimiento.mjs) corta la respuesta después del guardado, reintenta y simula una segunda edición. El conflicto deja el foco en el aviso y conserva el texto en el formulario. La comparación es manual. Si cerrás la pestaña perdés lo que todavía no guardaste.

**Pendiente de activación.** El servidor previo y las bases sin 011 conservan el comportamiento inicial. Seguir el [orden de actualización](../README.md#actualizar-el-seguimiento-de-órdenes). Esta protección cubre el seguimiento. No resuelve la edición simultánea de borradores de recepción o de publicaciones. Falta probar dos conexiones PostgreSQL independientes en un entorno de ensayo.

## Tamaño del listado

La [migración 012](../supabase/migrations/012_listados.sql) permite que el panel cargue sólo órdenes activas, borradores, técnicos y cantidades de cerradas. La búsqueda de clientes se realiza en el servidor. El mostrador sugiere hasta cuatro coincidencias. El directorio se ordena por nombre e identificador y el historial de cerradas por folio descendente. Ambos traen hasta 50 filas por vez. Para ir directamente a un folio, buscá por ejemplo `#1`. Sin el signo numeral se buscan coincidencias parciales.

Ejecutá `node tests/volumen.mjs` desde la raíz. Con 20 órdenes pendientes fijas y dos equipos por cliente, se comparan dos lecturas de la misma base en memoria después de la 012. La completa conserva el contrato previo de `hoy`. La nueva solicita `seccion: "inicio"`. Los tamaños son bytes de JSON sin comprimir.

| Órdenes | Clientes | Lectura completa | Inicio nuevo | Mediana completa | Mediana inicio |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 50 | 31.409 | 5.493 | 4,5 ms | 2,4 ms |
| 1.000 | 500 | 314.763 | 5.494 | 25,6 ms | 2,0 ms |
| 5.000 | 2.500 | 1.583.266 | 5.495 | 109,3 ms | 2,9 ms |
| 10.000 | 5.000 | 3.170.767 | 5.495 | 220,2 ms | 4,4 ms |

Se midieron tres lecturas después de una de calentamiento, con el titular ficticio y las políticas de la base en memoria. Incluye serialización a JSON. Excluye red, autenticación externa, navegador, fotos y concurrencia. Los tiempos varían según la máquina. Las cifras sirven para comparar cambios locales.

La lectura completa también se beneficia de la 012. Las políticas evalúan la identidad una vez por consulta y siguen verificando la asignación y la visibilidad por fila. La [prueba de paginación y permisos](../tests/rendimiento.test.mjs) recorre 104 clientes homónimos y comprueba el aislamiento de un segundo técnico, un visitante y una cuenta sin permisos. El ensayo de volumen busca la primera orden ya entregada y verifica que se recupere la constancia original. Las órdenes abiertas y los borradores aún se cargan todos. Las búsquedas parciales pueden recorrer el historial y el cálculo de cantidades depende de su tamaño.

**Activación pendiente.** Ensayá con una copia restaurada. Después de 011 y con las escrituras pausadas, aplicá 012 completa en una sola transacción. Las peticiones de versiones anteriores sin sección conservan su respuesta habitual. El panel actualizado también funciona con la API y la base anteriores, aunque en ese caso se descarga todo. Verificá los permisos de titular y visitante y comprobá que la respuesta de inicio incluya las cantidades de cerradas y no el directorio. No se publicaron cambios ni se aplicaron migraciones remotas.

## Recuperación y archivos

Pasaron las pruebas de permisos, almacenamiento, respaldo y actualización desde 009 con historial previo, sin instalar la copia opcional de pendientes. Se simulan identidad, tablas de almacenamiento y una PC con servidor local. La [migración 008](../supabase/migrations/008_fotos_titular.sql) omite las políticas de archivos si falta el esquema de almacenamiento. Hay que verificar en el destino los dos depósitos privados, sus políticas y el retiro efectivo de una publicación de prueba en un ambiente aislado.

- El [respaldo de pendientes](../README.md#respaldo-de-pendientes-en-windows) excluye las entregadas, informes y fotos. El [ensayo de restauración](../tests/restaurar.mjs) recuperó en otra base local los datos y los archivos de una copia cifrada, verificó el siguiente folio y rechazó una importación sin la identidad requerida. PGlite usa un volcado simulado y una tabla de identidades ficticias. Antes de cargar datos reales, probar el [exportador](exportar-taller.md) y la [recuperación](respaldo-completo.md) en un entorno aislado con las herramientas de PostgreSQL, Auth y Storage. Programar copias fuera de la PC, definir retención y avisos, medir el tiempo de recuperación y la antigüedad de la copia.
- En la [carga de fotos](../src/pages/api/trabajos.js) se escriben original y miniatura antes de registrar la fila. Un corte en ese punto podría dejar archivos sin referencia. Comparar periódicamente el inventario con la base y las purgas pendientes. Ante una respuesta perdida, verificar primero si se confirmó el registro y revisar los sobrantes antes de borrar nada.
