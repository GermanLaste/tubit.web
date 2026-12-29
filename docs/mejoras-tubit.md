# TuBit Técnico · Informe de mejoras

**28 de diciembre de 2026 · Seguimiento de producción y de la copia local**

El informe original incluye **34 mejoras**. También se incorporó la limpieza del directorio y de borradores. Marcá cada casilla cuando pase su prueba. El alcance acordado sigue en [TALLER.md](TALLER.md).

## Órdenes y navegación · producción 9426b18

- [x] **Eliminar y restaurar órdenes.** El titular puede mover una ficha a **Órdenes → Papelera** con confirmación de folio. Se conserva el historial. [Prueba de pantalla](../tests/papelera-ordenes.mjs) y [permisos y recuperación](../tests/papelera-ordenes.test.mjs).
- [x] **Atrás y Adelante.** Se recuperan la búsqueda, el filtro por técnico y la posición al volver a Órdenes. El historial de Clientes, la constancia y el detalle móvil de Mostrador también forman parte del recorrido. [Prueba con teclado](../tests/navegacion.mjs).
- [x] **Producción.** [017](../supabase/migrations/017_papelera_ordenes.sql) aplicada. Panel y API verificados en Netlify con la papelera vacía, Atrás y Adelante.
- [ ] Probar en un teléfono físico.

## Privacidad y acceso

- [x] **Teléfonos ocultos por defecto.** Directorio, papelera, historial, sugerencias, recepción y ficha muestran los últimos cuatro dígitos. El titular puede usar Ver durante 15 segundos o el lápiz para editar. En las respuestas del panel para el técnico, el servidor enmascara el teléfono de la ficha y los listados. [Prueba visual](../tests/telefonos.mjs) y [perfiles](../tests/equipo.mjs).
- [x] **Tres intentos.** La [016](../supabase/migrations/016_intentos.sql) limita los intentos de contraseña de TuBit por cuenta y permite recuperación por correo. En el ensayo del servidor con seis solicitudes simultáneas, tres llegaron al proveedor simulado y el resto recibió la pausa. Los pedidos rechazados no alargan los 15 minutos.
- [x] **Activación.** La 016 y el servidor compatible están publicados. La 015 de borradores sigue en la demo.
- [ ] **Acceso real.** Verificar en destino el acceso, la recuperación y las protecciones propias del proveedor de identidad. No se agregaron CAPTCHA ni cifrado de teléfonos.

## Por dónde empezaría

**TB-01 a TB-04 y TB-09 ya están publicados.** El siguiente paso es validar el acceso y la recuperación del taller antes de usar datos reales. Los ejemplos de errores describen el comportamiento anterior. Ver [instrucciones y límites de la versión publicada](../README.md#historial-papelera-y-correcciones-de-recepción).

| Si hoy querés… | Empezá por | Resultado buscado |
| --- | --- | --- |
| Evitar errores al atender | [TB-01 a TB-04](#1-evitar-errores-en-el-taller-p0) | Historial correcto, cambios protegidos, constancia fiel y publicación revisada. |
| Pasar del piloto a datos reales | [TB-05 a TB-08](#2-condiciones-para-salir-del-piloto-p0) y los controles de cada función | Acceso y recuperación demostrados en un entorno equivalente. |
| Agilizar la atención | [TB-09 a TB-17](#3-atender-más-rápido-y-recordar-lo-pendiente-p1) | Un toque para recibir en celular y una lista diaria de compromisos. |
| Conseguir mejores consultas | [TB-18 a TB-22](#4-web-pública) | Que el primer mensaje sirva para orientar o coordinar una visita. |
| Completar el trabajo comercial | [TB-23 a TB-27](#5-del-diagnóstico-a-la-entrega-y-la-caja-p2) | Vincular presupuesto, aprobación, trabajo hecho, entrega y saldo. |
| Sostener el crecimiento | [TB-28 a TB-34](#6-calidad-técnica-y-próximas-decisiones) | Pruebas repetibles, accesibilidad, rendimiento y criterios para automatizar. |

[Orden de implementación y mediciones](#7-plan-para-trabajarlo) · [Pruebas y límites del informe](#8-qué-comprobé-y-qué-sigue-abierto)

**Conservaría** el chip, el contraste petróleo y lima, el voseo, la especialidad pública en PC de escritorio y el contacto directo. En el panel mantendría la recepción manual, favoritos, «Solo diagnóstico», el guardado antes de imprimir, las dos copias A4, el informe versionado y las notas privadas separadas. Ya resuelven partes valiosas del trabajo.

**Cómo usar la lista.** P0 indica un riesgo que cerraría antes de usar la función con datos reales. P1 mejora la atención cotidiana. P2 amplía el producto según la demanda. P3 requiere primero evidencia de utilidad. El tamaño es relativo. **S** es un ajuste acotado, **M** toca varias pantallas o capas y **L** requiere dividir el trabajo o coordinar un ensayo externo. No son plazos.

**Validación del 28/12.** Pasaron `npm run qa:local` completo y, tras sumar el control de inventario, las 93 pruebas de Node. `npm run qa:produccion` pasó con servicios simulados. En el sitio publicado verificamos portada, enlaces, teclado, accesibilidad, ingreso sin sesión y bloqueo de órdenes y fotos a visitantes.

**Publicado · TB-04.** La publicación y el guardado controlan la revisión visible. La vista previa se mantiene separada de la actualización de miniaturas. Probado con dos ediciones en [version-fotos.mjs](../tests/version-fotos.mjs).

**Publicado · TB-01 a TB-03.** [Pruebas de navegador](../tests/integridad.mjs) y [base](../tests/integridad.test.mjs) con homónimos, guardado al salir y corrección de constancia bajo un mismo folio. La corrección cubre pedido, accesorios, daños, encendido y costo mientras la orden figure como recibida.

- [x] **Limpieza del taller.** En Clientes, usar la papelera para ocultar o restaurar personas. En Órdenes → Activas, eliminar borradores con confirmación. Se conservan las órdenes emitidas.

## 1. Evitar errores en el taller (P0)

Los cuatro casos se reprodujeron con datos ficticios. Quedaron cubiertos por pruebas de regresión. La [014](../supabase/migrations/014_integridad.sql) está activa junto con el panel y la API de `7827228`. Recargá las pestañas abiertas antes de editar.

### TB-01 · Historial de la persona elegida · M

- [x] **Abrir el historial por identificador de cliente.** Creé dos personas del mismo nombre, una con PC A y otra con PC B. En Clientes elegí «Buscar órdenes» en una sola tarjeta. Aparecieron las dos PC. El directorio distinguía los registros, pero la acción enviaba el nombre al buscador general.

**Cambio.** Mostrar «Historial de este cliente» con sus activas y cerradas, paginadas por identidad. Mantener aparte la búsqueda libre. Agregar a la tarjeta el último equipo y folio permitido para reconocer a la persona cuando falta el teléfono. Conservar la posición al volver.

**Listo cuando** el taller ve historiales separados al elegir las tarjetas de dos homónimos, incluso sin teléfono o con un teléfono compartido. Una búsqueda general puede encontrar ambos. Un técnico sigue viendo sólo sus órdenes asignadas.

Revisar [Clientes y Órdenes](../src/components/taller/Panel.jsx#L382), [consulta de listados](../supabase/migrations/012_listados.sql) y [prueba de navegación](../tests/rendimiento.mjs).

### TB-02 · Edición sin pérdidas · M

- [x] **Proteger los cambios pendientes y confirmar el guardado.** Escribí un diagnóstico, volví a Órdenes y reabrí la ficha. El texto se perdió sin aviso. En otro ensayo, después de guardar correctamente, el foco de teclado quedó en el cuerpo de la página. El editor de informes ya tiene una protección que se puede reutilizar.

**Cambio.** Mostrar «Sin guardar» y ofrecer «Guardar y salir», «Seguir editando» o «Descartar» cuando una acción vaya a perder datos. Cubrir cambio de ficha, reimpresión, salida y recarga según lo permita el navegador. Tras guardar, anunciar «Cambios guardados» y devolver el foco a un control útil. Aplicar el mismo criterio a la recepción y al borrador de fotos. Evitar guardar datos personales en el almacenamiento persistente del navegador.

**Listo cuando** cancelar la salida conserva texto, estado y fecha. Si falla la red o vence la sesión, se puede recuperar el acceso y reintentar. En un conflicto se ven la versión guardada y la edición pendiente sin tener que copiar el diagnóstico a otra aplicación.

Revisar [seguimiento](../src/components/taller/Panel.jsx#L666), [protección del informe](../src/components/taller/Informe.jsx) y [prueba de conflictos](../tests/seguimiento.mjs).

### TB-03 · Recepción tras un corte de conexión · M

- [x] **Distinguir un reintento idéntico de una corrección.** Simulé que el servidor guardó una orden y la respuesta se perdió. Agregué «Cable HDMI» y volví a pulsar «Confirmar e imprimir». Quedó un solo folio, pero la hoja omitió el cable sin advertirlo.

**Cambio.** Si hay dudas sobre el resultado, recuperar el comprobante del intento anterior. Cuando difiera del formulario, mostrar «La orden ya se guardó. Estos cambios quedaron pendientes». Permitir revisar las diferencias y emitir una corrección explícita vinculada al mismo folio. Conservar la primera versión y registrar quién corrigió qué y cuándo.

**Listo cuando** un doble toque o reintento idéntico devuelve una sola orden y la misma constancia. Con datos distintos se frena la impresión automática, se conserva el agregado y se puede reimprimir cada versión. Si el primer intento nunca llegó, la recepción se completa una sola vez.

Revisar [guardado del panel](../src/components/taller/Panel.jsx), [recepción y constancias](../supabase/migrations/001_recepcion.sql#L80) y [prueba de respuesta perdida](../tests/recepcion.mjs).

### TB-04 · Publicar exactamente lo revisado · M

- [x] **Vincular el botón Publicar con el borrador que se ve.** En la prueba, la pantalla mostraba el título A. Simulé otra edición guardada con título B y reclasifiqué una foto en la primera pantalla. El título siguió siendo A, pero el intento de publicación llevaba la revisión B. Intercepté la solicitud antes de llegar al servidor. El ensayo demuestra una discrepancia en la solicitud, sin afirmar que se publicó contenido incorrecto.

**Cambio.** Guardar juntos el texto, los recortes y la versión que el titular revisó. Una actualización de miniaturas no debe reemplazar esa versión. Ante cambios ajenos, bloquear la acción, presentar las diferencias y pedir una nueva revisión. Validar también la versión al guardar el borrador. Antes de publicar, mostrar la tarjeta final tal como la verá un visitante.

**Listo cuando** una segunda edición, la reclasificación de una foto o la actualización periódica nunca permiten enviar B desde una pantalla que muestra A. Con una versión vigente, verificar texto, fotos, permiso, publicación y retiro usando material ficticio.

Revisar [editor de fotos](../src/components/taller/Fotos.jsx#L47), [acción de publicación](../src/components/taller/Fotos.jsx#L146), [API de trabajos](../src/pages/api/trabajos.js) y [pruebas de fotos](../tests/fotos.mjs).

## 2. Condiciones para salir del piloto (P0)

**Producción · 28/12.** Netlify publicó `7827228` y después `996894c` con la prueba del invitado actualizada. Pasaron las 76 pruebas del árbol de Git extraído en Windows con Node 24 y las dependencias instaladas. Supabase registró 011, 012 y 014 juntas. Se verificó la conservación de las filas previas y el bloqueo del resguardo para visitantes y usuarios de la aplicación.

- [ ] **TB-05 · Acceso del titular y del invitado · M.** Supabase registra la clave del titular. El invitado sigue sin confirmar el correo. Falta ensayar recuperación en PC y teléfono físico. Cubrir el enlace abierto en otro navegador y el límite de correos ya registrados. Verificar que el titular entra con la clave nueva, la anterior deja de servir, el invitado confirmado sólo trabaja en la orden asignada y la revocación funciona con una sesión abierta. Hasta validarlo, mantener al invitado sin órdenes reales. [Procedimiento de acceso](../README.md#contraseña-personal-e-invitado).

- [ ] **TB-06 · Recuperación completa fuera de la PC · L.** El resguardo interno conserva 12 tablas en el mismo proyecto, sin técnicos, identidades ni archivos. La herramienta local ahora relee y compara todos los archivos recuperados con el inventario autenticado. Se probaron daños, vencimiento y cambios del mismo tamaño. Falta ensayar una copia cifrada y su restauración en un destino vacío de prueba con identidades, PostgreSQL y ambos depósitos de archivos. Acordar cuánto trabajo sería tolerable perder y cuánto puede durar el corte. Programar y comprobar la copia externa una vez autorizado el destino. Para darla por válida, recuperar el último folio, emitir el siguiente sin colisión, abrir un informe y una foto, comprobar permisos y detectar una copia vencida o dañada. Registrar duración y último cambio recuperado. La consulta de pendientes de Windows sólo cubre una parte. [Exportación](exportar-taller.md) y [respaldo completo](respaldo-completo.md).

- [ ] **TB-07 · Actualización reproducible · M.** [Ensayo](../tests/actualizar-produccion.test.mjs) aprobado con base ficticia restaurada desde 009 + 013 e invitado. Netlify compiló el código de Git. Falta probar la recuperación en un entorno equivalente al real. Dos [sesiones independientes](../tests/estado-simultaneo.mjs) de la demo guardaron a la vez. Una recibió 409 y el reintento dejó un único evento. El ensayo restaurado recuperó el folio más antiguo. Falta repetir con dos conexiones independientes a PostgreSQL y verificar una versión de retorno compatible. Mantener un solo dispositivo de edición hasta probarlo.

- [ ] **TB-08 · Fotos y papel en condiciones reales · M.** El rechazo por tamaño ya indica cómo conservar el original, reducir una copia y volver a elegirla. En [la demo a 390 px](../tests/fotos.mjs) se probaron orientación, formato incompatible, retiro y dos cortes de conexión. Si se pierde la respuesta después de guardar, reintentar conserva la misma foto sin duplicarla. El [inventario de fotos](../supabase/controles/inventario_fotos.sql) distingue faltantes, retiros y archivos sin referencia sin mostrar rutas ni borrar objetos. Probado en una base simulada. Falta acordar conservación, verificar el inventario real y probar cámara y límites del alojamiento. La demo admite 12 MB y la configuración de Netlify admite 4 MB. Verificar que el rechazo por tamaño explica cómo continuar, una foto retirada deja de ser accesible y una copia A4 cortada, una A5 y un informe largo se leen completos en la impresora del taller. [Controles de salida](qa-produccion.md).

**Decisión de uso.** Mantendría la web de consultas disponible. Para el panel, separaría la prueba del titular, la incorporación del invitado y la publicación de trabajos. Cada paso se habilita después de demostrar sus propios controles. Un problema de la galería no debería impedir atender por WhatsApp.

## 3. Atender más rápido y recordar lo pendiente (P1)

### Recibir y reconocer equipos

- [x] **TB-09 · Un toque para recibir en celular · S.** Órdenes y Clientes abren Nueva orden directamente, con foco en el primer campo pendiente. Se puede volver al catálogo y conservar una recepción en curso. [Prueba con teclado](../tests/recepcion-directa.mjs) a 360, 390, 768 y 1440 px.

- [ ] **TB-10 · Priorizar lo frecuente · S.** [Ensayo local](../tests/atajos.mjs) con 10 recepciones por variante, alternadas a 390 px. Medianas automatizadas desde elegir la PC hasta la constancia de 231 ms con Favoritos y 385,5 ms con atajos. Ambas completaron las diez sin errores. La fila ahorró un toque. Queda desactivada por defecto y fuera de producción hasta comprobar una mejora con personas. En la demo, Favoritos → Mostrar atajos en Todo agrega favoritos, Solo diagnóstico y el filtro de servicios compatibles sin perder selecciones.

- [x] **TB-11 · Borradores seguros entre dos pantallas · M. Resuelto en la demo.** Guardar y confirmar controlan la revisión. Se muestran hora y versión. Ante un conflicto, se conserva el texto y se puede descartar solo la edición propia con confirmación. [Dos sesiones con teclado](../tests/borradores.mjs) y [pruebas de reintento, eliminación y orden emitida](../tests/borradores.test.mjs). La [015](../supabase/migrations/015_borradores.sql) y el panel compatible siguen pendientes de publicación. En producción evitá editar un borrador desde dos dispositivos.

- [ ] **TB-12 · Identificar el equipo físico · M.** «Equipos anteriores» reutiliza una descripción. Dos gabinetes iguales pueden compartirla. Ofrecer «Es el mismo equipo» o «Es otro con el mismo modelo», un alias privado y una ubicación. Imprimir en papel común etiquetas de folio y pieza para gabinete y bolsa, sin datos del cliente. Probar dos PC iguales y una tercera visita con una de ellas. El historial debe vincularse sólo cuando se confirme la identidad.

### Trabajar con una lista de pendientes

- [ ] **TB-13 · Resumen de hoy en Órdenes · M.** Aprovechar los filtros existentes. Mostrar primero contactos vencidos y de hoy, luego equipos listos para retirar, trabajos sin asignar y órdenes sin próximo paso. Cada cifra abre el conjunto correspondiente. Probar el cambio de día en Buenos Aires con la pantalla abierta. Una orden entregada o cancelada sale de los pendientes. El invitado cuenta únicamente lo asignado.

- [ ] **TB-14 · Buscar dentro del filtro elegido · S.** Seleccioné «Listas», escribí un nombre y aparecieron órdenes «Recibido». Hoy el texto abre una búsqueda global y desactiva el filtro. Mantener el filtro visible y ofrecer «Buscar en todas» cuando convenga. Al volver desde una ficha, recuperar búsqueda, técnico, página y posición. Probar «Listas», «Contactar», «Cerradas» y el folio exacto con `#`.

- [ ] **TB-15 · Contactos posibles y confirmados · M.** En recepción se exige teléfono al fijar fecha. En Seguimiento pude guardar una fecha sin teléfono. Además, al cambiar el número de un cliente recurrente, la ficha anterior pasó a mostrar el número nuevo. Separar «Recordatorio interno» de «Contactar al cliente». Señalar cuándo se modifica el número del directorio y confirmar el destinatario antes de armar un mensaje. Probar número compartido, número nuevo y cliente sin teléfono. Mantener el teléfono fuera del papel.

- [ ] **TB-16 · Restricciones de trabajo a la vista · M.** Hoy «Archivos a preservar» queda dentro de «Detalles de ingreso». Mostrar un aviso privado persistente cuando haya restricciones o una copia pendiente de acordar. Separar lo que pide el cliente, lo autorizado y lo que el técnico comprobó. Probar «No formatear», «Copia pendiente» y «Sin confirmar». El aviso debe sobrevivir a la reasignación sin pasar a la constancia, al informe ni a la web.

- [ ] **TB-17 · Control de devolución · M.** Al marcar «Listo», recuperar los accesorios originales y una lista corta de pruebas pertinentes. Permitir «Funciona», «Con falla» o «Sin probar». Al entregar, señalar faltantes y registrar quién cerró y cuándo. Probar dos cables iguales, un periférico pendiente y una visita de sólo diagnóstico. Conservar intacta la constancia original.

Puntos de partida en [Mostrador](../src/components/taller/Mostrador.jsx), [Panel](../src/components/taller/Panel.jsx), [equipos anteriores](../supabase/migrations/003_equipos_cliente.sql) e [ideas de mostrador](ideas-mostrador.md).

## 4. Web pública

**La identidad visual ya funciona como una unidad.** En las capturas de celular y escritorio se entiende la especialidad, dónde está el taller y cómo escribir. Mejoraría el contenido de la primera conversación y la confianza antes de cambiar la composición. Las propuestas comerciales son hipótesis hasta medirlas con personas.

- [ ] **TB-18 · P1 · Hacer que «Pedí presupuesto» pida un presupuesto · S.** El botón principal y el de la cabecera abren el mismo saludo genérico. Mantener el chat directo de la cabecera. Probar en el principal «Hola, TuBit. Quiero consultar por mi PC de escritorio. ¿Qué necesitás saber para orientarme y cuánto cuesta la revisión?». Comprobar que el selector conserva cada borrador y que borrar el mensaje permite abrir el chat vacío. Comparar cuántas consultas requieren volver a preguntar el motivo.

- [ ] **TB-19 · P1 · Preparar la visita en una pantalla · S.** Reunir en Contacto lo que hoy se reparte entre preguntas y guías. Incluir cómo coordinar, qué síntoma contar, qué accesorios consultar y cómo avisar si falta una copia. Junto al mensaje, recordar «No mandes contraseñas». Si se piden fotos de componentes, sugerir tapar datos y números de serie. Verificar que una persona sepa qué preguntar antes de salir, aun sin conocer el componente.

- [ ] **TB-20 · P1 · Darle utilidad a Trabajos cuando está vacío · S.** El menú siempre ofrece «Trabajos». Si aún no hay casos, acompañar el aviso y la llamada a consultar con un ejemplo del proceso, desde la revisión hasta las pruebas de salida. Cuando haya permiso, mostrar trabajos reales con síntoma, intervención y resultado. Ensayar galería vacía, error, primer caso y retiro del último. La portada sigue ocultando la sección vacía y la consulta queda disponible.

- [ ] **TB-21 · P2 · Conectar guías y casos · M.** En cada guía mostrar, si existe, un caso autorizado del mismo servicio y un acceso a «Consultar por algo parecido». Usar una plantilla general editable. Probar que la retirada elimina el caso también de la guía y que ningún enlace lleva folios, nombres, imágenes originales ni datos de la orden.

- [ ] **TB-22 · P1 · Medir consultas útiles · M.** Completar la verificación pendiente de Search Console con el titular y revisar el mapa público. Durante 28 días separar impresiones, visitas desde el buscador, clics a WhatsApp, consultas efectivamente recibidas y visitas coordinadas. Los dos últimos valores pueden anotarse como totales manuales. La medición de clics ya existe y está apagada por defecto. Si se autoriza, verificar que sólo registre página y ubicación del botón. Comparar períodos equivalentes e indicar el tamaño de la muestra.

Para esta etapa usaría la [portada](../src/pages/index.astro), los [mensajes públicos](../src/lib/seo-publico.js), las [guías](../src/components/ServicioPublico.astro), la [galería](../src/components/Galeria.astro) y el [seguimiento de la web](seo-publico.md). Mantendría la [oferta confirmada](../PRODUCT.md) aunque el catálogo interno incluya otros equipos. Fechas, precios, cobertura y garantía requieren condiciones verificadas.

## 5. Del diagnóstico a la entrega y la caja (P2)

El costo de revisión y el informe ya existen. El siguiente paso comercial que priorizaría es **saber qué opción aceptó el cliente y qué quedó pendiente**. Esta secuencia desarrolla la entrega 3 del taller. Los ejemplos se ensayan con importes ficticios.

| Orden propuesto | Cambio | Prueba de aceptación |
| --- | --- | --- |
| TB-23 · L | Presupuesto por versión con opciones, repuestos, mano de obra, vigencia, plazo y condiciones. Separar costo y margen internos del precio que recibe el cliente. | Emitir dos alternativas, cambiar un repuesto y volver a abrir la versión anterior. Los totales se calculan en centavos de ARS. |
| TB-24 · M | Registrar opción aprobada, versión, fecha, medio y evidencia mínima. Marcar adicionales pendientes de nueva aprobación. | Aceptar la versión 1, crear la 2 y comprobar que la aprobación sigue limitada a la 1. La recepción por sí sola nunca autoriza reparar. |
| TB-25 · S | Preparar mensajes editables para presupuesto, demora de repuesto y retiro. Mostrar destinatario y vista previa. | Una plantilla de retiro usa sólo datos habilitados. Abrir o copiar un mensaje no registra envío, aceptación ni pago. |
| TB-26 · M | Emitir constancia de entrega con trabajos realizados, pruebas, accesorios devueltos y condiciones acordadas de garantía. Vincular un reingreso con su orden original. | Reabrir un caso de garantía sin alterar el cierre, la constancia ni los informes anteriores. |
| TB-27 · L | Llevar señas, pagos parciales, saldos y devoluciones con responsable y registro de correcciones. Separar el eventual proceso fiscal. | Un presupuesto de ARS 100.000 con seña de 20.000 y pago de 50.000 deja 30.000 pendientes. Reintentar el pago mantiene el mismo saldo. |

- [ ] **TB-23** Comparar dos presupuestos impresos y verificar que ninguno exponga el margen.
- [ ] **TB-24** Ensayar un adicional rechazado y otro aceptado.
- [ ] **TB-25** Revisar el destinatario y el texto sin enviar mensajes.
- [ ] **TB-26** Ensayar una devolución incompleta y un reingreso.
- [ ] **TB-27** Conciliar pagos, reintentos y devoluciones con el saldo esperado.

Antes de emitir documentos definitivos, acordar con el titular qué ofrece, quién puede aprobar excepciones y qué validación fiscal corresponde. Cualquier integración de facturación queda para una etapa separada de homologación. No activar cobros ni envíos automáticos.

## 6. Calidad técnica y próximas decisiones

- [x] **TB-28 · P1 · Hacer repetible la prueba de fotos · S.** En [la captura de galería](../tests/fotos.mjs#L110), [el asistente de capturas](../tests/browser.mjs#L26) espera la decodificación de todas las imágenes. Una imagen diferida quedó fuera de pantalla y la espera no terminó. Llevarla a la vista antes de capturar, volver arriba y limitar la espera con un error identificable. Comprobar tres corridas seguidas con galería vacía y con una foto. Conservar las referencias visuales originales.

- [ ] **TB-29 · P1 · Accesibilidad y uso físico · M.** Completar el recorrido con teclado, lector de pantalla y teléfono real. Revisar foco tras guardar, errores junto al campo que falla, teclado abierto sobre la barra de recepción y posibilidad de ampliar el texto. Validar áreas táctiles de 44 px según el criterio del proyecto. Probar los cuatro anchos acordados y una recepción completa sin mouse. [Criterios visuales](../DESIGN.md).

- [ ] **TB-30 · P1 · Cargar fotos al necesitarlas · S.** La ficha monta [Fotos](../src/components/taller/Panel.jsx#L722) aunque se vea Seguimiento. El componente consulta al entrar y cada cuatro minutos. Pedir miniaturas al abrir la sección, renovar los permisos de lectura cuando corresponda y pausar consultas si se oculta. Al cambiar de sección, mantener los cambios locales o avisar. Abrir diez fichas sólo para leer el diagnóstico debería generar cero consultas de fotos.

- [ ] **TB-31 · P2 · Acotar la carga al crecer · M.** El inicio paginado ya evita descargar el historial completo. Aún trae todas las activas y los borradores completos. Medir con la carga habitual y, si afecta la atención, traer primero conteos y resúmenes, con detalle bajo demanda. En la [API de galería](../src/pages/api/galeria.js) también se consulta la lista completa para cada imagen. Resolver la vigencia de cada derivado individualmente cuando crezca el catálogo. Medir bytes y tiempo manteniendo la retirada inmediata y los permisos.

- [ ] **TB-32 · P1 · Mantenimiento y diagnóstico de fallos · M.** Separar en [Panel.jsx](../src/components/taller/Panel.jsx) navegación, directorio, listado y edición al intervenir cada parte. Mantener listas explícitas para datos privados, impresos y públicos. Distinguir fallos de sesión, validación, conflicto y conexión, con indicaciones concretas. En un ensayo forzar cada error y comprobar que se puede continuar sin exponer texto de clientes en registros. Separar las pruebas históricas de la plantilla de las propias del taller.

- [ ] **TB-33 · P3 · Seguimiento para el cliente · L.** Medir primero cuántos mensajes sólo preguntan por el estado. Si justifican el trabajo, probar una vista mínima con enlace aleatorio, revocable y con vencimiento. Mostrar estado comunicable y próximo paso. Probar que un folio solo no abre nada, que un enlace retirado deja de funcionar y que nunca aparecen diagnóstico privado, contactos ni fotos internas.

- [ ] **TB-34 · P3 · IA sólo si mejora la recepción · M.** Comparar carga manual, importador actual y eventual asistencia con las mismas 30 notas ficticias y otra tanda inédita. Medir tiempo total incluido repaso, correcciones, omisiones y costo por orden. Rechazar sugerencias que confundan «ya tengo la pieza» con «autorizo instalarla». Mantener el detalle imprimible desmarcado y el alta manual disponible. [Importador](../src/components/taller/DesdeWhatsApp.jsx) y [evaluación](../tests/evaluar-ia.mjs).

## 7. Plan para trabajarlo

| Etapa | Trabajo que tomaría | Condición para avanzar |
| --- | --- | --- |
| Primer cambio completado | TB-01 con homónimos, teléfono compartido y órdenes activas y cerradas. | Historial individual comprobado con paginación. |
| Integridad | Queda TB-11 para controlar también el guardado de borradores de recepción desde dos pantallas. | Ningún cambio se pierde en silencio. El papel y la publicación coinciden con lo confirmado. |
| Piloto controlado | TB-05 a TB-08, TB-09, TB-15 y TB-29. El titular define conservación, recuperación y responsables. | Recepción, recarga, búsqueda, reimpresión, denegación a un visitante y restauración demostradas. |
| Uso diario y consultas | Priorizar el resto de P1 según tiempo de atención y contactos pendientes. Probar TB-18 y TB-19 en la web por separado. | Hay mediciones comparables y se sabe qué cambio conservar. |
| Crecimiento | TB-23 y TB-24 antes de caja. Resolver el resto de P2 según demanda. | Cada importe y autorización puede rastrearse a una versión. Evaluar P3 sólo con evidencia. |

### Mediciones para tomar decisiones

| Indicador | Cómo medir | Meta o decisión |
| --- | --- | --- |
| Tiempo en mostrador | Diez recepciones manuales ficticias sin fotos. Desde que empieza la atención hasta la constancia lista. Anotar también correcciones. | Mediana inferior a un minuto, según el objetivo del taller. |
| Errores de identidad y de versión | Repetir TB-01 a TB-04 y TB-11 en cada cambio que los afecte. | Cero mezclas, pérdidas silenciosas o versiones equivocadas. |
| Compromisos con clientes | Contar al cierre los contactos vencidos sin resolución y los avisos sin canal confirmado. | Investigar los pendientes antes de sumar automatizaciones. |
| Utilidad de la web | De las consultas recibidas por servicio, contar cuántas explican el motivo y cuántas terminan en visita coordinada. | Comparar con el período anterior sin confundir clics con mensajes. |
| Continuidad | Edad de la última copia válida, tiempo de restauración y última operación recuperada. | Comparar con el límite acordado en TB-06. |

## 8. Qué comprobé y qué sigue abierto

Esta sección documenta el diagnóstico inicial, previo a las correcciones marcadas arriba.

**Diagnóstico inicial previo a las correcciones.** Rama local `taller/inicio`, con `703c8ce` como último commit y cambios sin confirmar. Revisé la interfaz, las rutas del taller y de la web, las migraciones, las pruebas y los documentos de operación. Usé Node 24.24.0, Edge con Playwright y datos inventados en el servidor aislado. Las observaciones corresponden a esta copia.

| Comprobación del 28/12/2026 | Resultado |
| --- | --- |
| Pruebas automáticas y notas | 83 de 83 pruebas pasaron. Las 30 respuestas de referencia coincidieron con los controles. Esto mide el importador con respuestas fijas. |
| Web pública | Pasaron seis páginas, once motivos de las guías, tres borradores de portada, chat vacío, teclado, controles automáticos de accesibilidad, navegación sin JavaScript y regreso desde la página 404. Sin abrir WhatsApp. |
| Panel | Pasaron los recorridos existentes de mostrador, catálogo, WhatsApp, equipo, informe, recepción, seguimiento y listados. Revisé capturas de escritorio y celular. Diez altas automáticas dieron una mediana de 595,5 ms. Falta medir la atención humana. |
| Fotos y recuperación | La corrida completa quedó detenida en fotos por TB-28. Repetí ese tramo con un desplazamiento temporal en memoria y pasaron carga, permisos, recorte, retiro y consulta sin galería. La restauración local pasó por separado. La corrida completa posterior pasó sin ajustes temporales. |
| Volumen | Con 10.000 órdenes y 20 activas, la lectura completa pesó 3.169.769 bytes y la inicial 5.476. En otro ensayo, manteniendo 10.000 órdenes, el inicio pesó 5.474, 52.656 y 263.058 bytes para 20, 200 y 1.000 activas respectivamente. Son tamaños de datos sin comprimir en memoria. |
| Casos adicionales | Reproduje los comportamientos descritos en TB-01 a TB-04, TB-09, TB-11, TB-14 y TB-15. TB-01 a TB-04, TB-09 y TB-11 se incorporaron al conjunto permanente. TB-14 y TB-15 siguen como pruebas exploratorias. |

**Límites de la revisión inicial.** No verifiqué cuentas reales, despliegue, entrega de correos, tráfico comercial, servidor Linux, restauración externa, teléfono ni impresora físicos. Los avances posteriores se registran al comienzo del informe. No se ejecutaron acciones en producción.

Para repetir las comprobaciones, ver [comandos del proyecto](../README.md#comprobaciones-reproducibles), [QA de datos](qa-datos.md) y [QA de producción](qa-produccion.md).
