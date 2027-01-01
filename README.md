[![TuBit Técnico · Que tu PC vuelva a rendir. Servicio técnico en Villa Adelina](public/brand/compartir.png)](https://tubit-tecnico.netlify.app/)

# TuBit Técnico

TuBit reúne la web de un servicio técnico de PC en Villa Adelina y la aplicación que usa el taller. El cliente prepara su consulta por WhatsApp. El técnico recibe el equipo, imprime una constancia y registra el diagnóstico hasta la entrega. Un mismo folio conecta todas las etapas.

[**Visitar la web**](https://tubit-tecnico.netlify.app/) · [Ver trabajos](https://tubit-tecnico.netlify.app/trabajos/) · [Cómo llegar](https://maps.app.goo.gl/Hfdt5XZSoCBZ7BLh6) · [Contacto](https://tubit-tecnico.netlify.app/contacto/)

[Probar la demo](#probá-el-taller-en-tu-pc) · [Decisiones técnicas](#decisiones-técnicas) · [Arquitectura](#cómo-está-armado) · [Pruebas](#comprobaciones-reproducibles) · [Manual de operación](docs/operacion.md)

## Una notebook entra al taller

> «La notebook enciende, pero la pantalla queda negra. Te dejo el cargador. Tengo fotos que necesito conservar».

| 1 · Mostrador | 2 · Recepción | 3 · Informe |
| :---: | :---: | :---: |
| <img src="docs/capturas/mostrador.png" width="248" alt="Catálogo de equipos y servicios con búsqueda y favoritos"> | <img src="docs/capturas/recepcion.png" width="248" alt="Nueva orden con falla, accesorios, archivos y costo de revisión"> | <img src="docs/capturas/informe.png" width="248" alt="Informe para el cliente con pruebas, resultado y recomendación"> |
| Elegí el equipo y la falla. | Registrá lo que queda en el taller. | Explicá qué probaste y qué conviene hacer. |

*Capturas de la demo en celular con datos ficticios.*

1. **Al recibirla**, marcá Notebook y Sin imagen. Anotá el cargador en Accesorios y las fotos en Archivos a preservar. Si todavía no hay síntomas claros, elegí **Solo diagnóstico**.
2. **Antes de que se vaya el cliente**, acordá el costo de revisión e imprimí la constancia. En A4 salen dos copias con línea de corte. En A5 sale una. La recepción por sí sola no autoriza una reparación.
3. **Durante la revisión**, buscá el folio en Órdenes. Guardá las notas internas en Seguimiento y fijá el próximo contacto. La fecha sirve como recordatorio para el taller.
4. **Al entregar**, abrí Informe, completá las pruebas y el resultado, y revisá la vista previa. Si el cliente vuelve, podés recuperar el documento emitido y el historial de esa persona.

El catálogo tiene **142 tarjetas** entre equipos, servicios, fallas y accesorios. También podés escribir el pedido a mano. El flujo completo funciona sin IA. La [preparación desde WhatsApp](docs/operacion.md#preparar-una-orden-desde-whatsapp) es opcional y requiere revisar los datos antes de incorporarlos.

## Decisiones técnicas

| Problema del taller | Cómo se resolvió | Cómo comprobarlo |
| --- | --- | --- |
| La recepción se guarda, pero el teléfono pierde la respuesta. | Cada intento lleva un identificador. Al reintentar, el servidor recupera la misma orden y conserva el folio. | [Prueba de recepción](tests/recepcion.mjs) |
| Dos personas editan el mismo diagnóstico. | El servidor compara la revisión recibida con la vigente. Si difieren, el formulario conserva la edición para que el técnico decida. | [Prueba con dos sesiones](tests/estado-simultaneo.mjs) |
| El historial crece y demora el inicio. | El panel carga las órdenes activas y los totales por técnico. Pide las cerradas por páginas y las fotos al abrir su pestaña. | [Ensayo con 10.000 órdenes](tests/volumen.mjs) y [prueba de fotos](tests/fotos.mjs) |
| Una foto privada puede mostrar información del cliente. | El titular elige el recorte, revisa el texto y confirma el permiso. La galería recibe una copia sin metadatos y sólo los campos públicos. | [Procesamiento de imágenes](src/server/imagenes.js) y [prueba de galería](tests/galeria-publica.mjs) |

Con **10.000 órdenes ficticias y 20 activas**, la respuesta inicial ocupó **5.495 bytes** de JSON sin comprimir. La [prueba de volumen](tests/volumen.mjs) compara esa respuesta con el listado completo y verifica que el diagnóstico privado quede fuera. El tamaño depende de cuántas órdenes sigan abiertas.

## Probá el taller en tu PC

Necesitás **Node.js 24** y npm. Ejecutá estos comandos desde la raíz de una copia nueva.

```sh
node -v
npm ci --ignore-scripts --no-audit --no-fund
npm run taller
```

Abrí el [mostrador local](http://127.0.0.1:4330/admin) y elegí **Entrar al taller de prueba**. También podés recorrer la [portada](http://127.0.0.1:4330/) y la [galería](http://127.0.0.1:4330/trabajos/). Si ya instalaste las dependencias de esta versión, alcanza con `npm run taller`.

**Primera prueba.** Cargá una orden para «Cliente de prueba», anotá el folio y cerrá el diálogo de impresión. Recargá la página, entrá en Órdenes, buscá el número con `#` y elegí **Reimprimir**. El folio y los datos de recepción tienen que coincidir.

> [!IMPORTANT]
> La demo guarda los datos en esta PC y funciona sin una cuenta de Supabase. Usá únicamente nombres, teléfonos e imágenes ficticios. Cerrá el servidor con Ctrl+C. No abras dos instancias sobre la misma base.

## Qué ve cada persona

| Espacio | Qué muestra | Qué queda protegido |
| --- | --- | --- |
| Web pública | [Reparación](https://tubit-tecnico.netlify.app/reparacion-de-pc/), [mantenimiento](https://tubit-tecnico.netlify.app/mantenimiento-de-pc/), [armado](https://tubit-tecnico.netlify.app/armado-de-pc/) y trabajos autorizados | El directorio, las fichas y las fotos originales requieren acceso al taller. |
| Titular | Órdenes, clientes, asignaciones, informes y publicaciones | Los teléfonos aparecen como `•••• •• 4582`. **Ver** revela el número por hasta 15 segundos. El lápiz permite editarlo en recepción. |
| Administrador delegado | Mostrador, clientes, órdenes, asignaciones, informes, fotos y publicaciones | Usa su propia contraseña. Conserva una cuenta separada del titular y no gestiona cuentas ni infraestructura. |
| Técnico sin delegación | Seguimiento e informes de las órdenes asignadas | La API del panel enmascara los teléfonos en fichas y listados. No administra el directorio, el reparto ni las fotos. |
| Cliente | Constancia de ingreso e informe emitido | Los documentos incluyen su nombre y omiten el campo de teléfono y las notas privadas. Revisá siempre el texto que agregás a mano. |

La máscara limita lo que queda a la vista. La sesión del titular recibe el número completo y la base conserva el dato. Antes de publicar una foto, recortá etiquetas, pantallas y rostros. Registrá el permiso, su fecha y alcance. La galería usa copias sin metadatos EXIF. Retirar una publicación no recupera archivos que otra persona ya descargó.

### Contraseña personal e invitado

Entrá al [panel privado](https://tubit-tecnico.netlify.app/admin). Después de tres fallos, TuBit pausa el ingreso con contraseña durante **15 minutos por cuenta**. Cambiar de navegador no reinicia el contador. Podés usar **Crear o recuperar contraseña** y abrir el enlace en el mismo navegador y perfil donde lo pediste. [Acceso, invitación y recuperación](docs/operacion.md#contraseña-personal-e-invitado).

### Catálogo del mostrador

Al elegir uno de los 16 equipos se ocultan las tarjetas de equipos y se filtran los servicios, fallas y accesorios. Por ejemplo, **PC de escritorio** reduce las 142 opciones a 74. La búsqueda, los rubros y los favoritos respetan esa selección. Podés cambiar o quitar el equipo desde el selector. Revisá los pedidos y accesorios que ya habías anotado, porque se conservan.

En el celular, tocá **★ Favoritos → Mostrar atajos en Todo** y volvé a **Todo**. La fila ofrece favoritos compatibles, servicios del equipo y **Solo diagnóstico**. Viene desactivada y el navegador recuerda tu elección.

### Historial, papelera y correcciones de recepción

- **Clientes → Buscar órdenes** reúne las visitas de la persona elegida, incluso si hay otra con el mismo nombre.
- **Clientes → Papelera → Restaurar** recupera una tarjeta oculta. Mandarla a la papelera conserva las órdenes y los datos.
- **Órdenes → Activas → Borradores → Eliminar** descarta una recepción preliminar después de confirmar. Una orden emitida conserva su folio.
- **Órdenes → abrir una ficha → Eliminar orden** mueve la orden a la papelera. Requiere permisos de administración. Para recuperarla, entrá en **Órdenes → Papelera → Restaurar**. Si publicaste el trabajo, retiralo de la galería primero.
- **Atrás y Adelante** recorren las pantallas del taller. Si buscaste un folio y abriste su ficha, Atrás recupera la lista filtrada. Los datos de esa búsqueda quedan en memoria hasta recargar o salir.
- **Reimprimir** permite elegir una versión de la constancia. Consultá [qué se puede corregir](docs/operacion.md#historial-papelera-y-correcciones-de-recepción).

## Cómo está armado

| Parte | Tecnología | Punto de entrada |
| --- | --- | --- |
| Web pública | Astro 7 y CSS | [Portada](src/pages/index.astro) · [Estilos](src/styles/tubit.css) · [Datos del negocio](src/lib/seo-publico.js) |
| Mostrador | React 19 | [Panel](src/components/taller/Panel.jsx) · [Recepción](src/components/taller/Mostrador.jsx) |
| Seguimiento | React 19 | [Órdenes](src/components/taller/Ordenes.jsx) · [Filtros](src/components/taller/filtrarOrdenes.js) · [Ficha](src/components/taller/Ficha.jsx) |
| Servidor | Node.js 24 y Astro | [Sesiones](src/server/acceso.js) · [Órdenes](src/pages/api/taller.js) · [Fotos](src/pages/api/trabajos.js) |
| Datos | Supabase Auth, PostgreSQL y Storage | [Migraciones](supabase/migrations/) · [Entorno local con PGlite](src/server/local.mjs) |
| Publicación | Netlify desde GitHub | [Configuración](netlify.toml) · [Compilación](scripts/netlify.mjs) |

### Actualizar el seguimiento de órdenes

La rama `main` publica en Netlify. Producción incluye las migraciones **001 a 009 y 011 a 017** y el acceso del técnico invitado. La [015 de borradores](supabase/migrations/015_borradores.sql) se aplicó después de la 017. Si otra sesión guardó una versión más reciente, el panel conserva tu edición y avisa del conflicto.

Verificá el esquema antes de aplicar cambios y ensayá la actualización sobre una copia restaurada. [Procedimiento de actualización](docs/operacion.md#actualizar-el-seguimiento-de-órdenes).

### Respaldo de pendientes en Windows

La **010** es opcional y sigue fuera de producción. Antes de activarla hay que corregir la consulta que incluye órdenes de la papelera entre las pendientes.

Si se corta Internet y ya configuraste la copia local, abrí **Consultar pendientes.cmd** desde la cuenta de Windows que la creó. Revisá la fecha antes de usarla. [Preparar la consulta sin conexión](docs/operacion.md#respaldo-de-pendientes-en-windows).

Para recuperar el taller completo hacen falta las identidades, la base y los archivos. Leé la [guía de exportación](docs/exportar-taller.md) y la [guía de copia cifrada y restauración](docs/respaldo-completo.md). El ensayo local usa datos ficticios. Sigue pendiente comprobar la recuperación completa en un destino externo independiente.

## Comprobaciones reproducibles

### Pruebas por cambio

Elegí la fila que corresponda. Las pruebas de navegador usan el servidor aislado de abajo. Las unitarias funcionan sin servidor.

| Cambio | Primera comprobación |
| --- | --- |
| Documentación o instrucciones | Revisar el texto modificado y sus enlaces. |
| Búsqueda y compatibilidad por equipo | `node --test tests/catalogo.test.mjs` y, si cambia la interfaz, `node tests/catalogo.mjs` |
| Migraciones y revisión de borradores | `node --test tests/actualizar-produccion.test.mjs tests/borradores.test.mjs` |
| Administración delegada y revocación | `node --test tests/invitado.test.mjs tests/almacenamiento.test.mjs tests/actualizar-produccion.test.mjs` y, con el compilado local de Netlify para dominio ficticio, `node tests/netlify.mjs --navegador --delegacion` |
| Atajos móviles con el compilado local de Netlify y dominio ficticio | `node tests/netlify.mjs --navegador --atajos` |
| Fechas del taller | `node --test tests/fechas.test.mjs` |
| Filtros, folios y órdenes cerradas | `node --test tests/filtrar-ordenes.test.mjs` |
| Interpretación de mensajes | `node --test tests/whatsapp.test.mjs` |
| Interfaz del mostrador | `node tests/mostrador.mjs` |
| Atrás, Adelante, filtros y edición pendiente | `node tests/navegacion.mjs` |
| Carga de fotos al abrir la pestaña, borradores y recortes | `node tests/fotos.mjs` |
| Servicios, teclado e ilustración según el ancho | `node tests/paginas-publicas.mjs` |

Si cambia una regla compartida, agregá los recorridos que la usan. Por ejemplo, un cambio en la fecha impresa requiere revisar también la constancia o el informe correspondiente.

### Controles de integración

Ejecutá las pruebas en serie con Node 24. Los recorridos de navegador usan Playwright y Edge en Windows.

| Comando | Alcance |
| --- | --- |
| `npm test` | Reglas del taller, permisos, migraciones, reintentos e integridad de datos. |
| `node tests/volumen.mjs` | Compara el listado completo y la carga inicial de órdenes activas con hasta 10.000 órdenes ficticias en memoria. |
| `node tests/papelera-ordenes.mjs` | Eliminación y restauración con el mismo folio y diagnóstico en el servidor de pruebas. |
| `npm run qa:publica` | Páginas públicas, enlaces, accesibilidad y separación del panel. |
| `npm run qa:produccion` | Compilación local de Node, sitio estático y función de Netlify con servicios simulados. |
| `node tests/restaurar.mjs` | Restauración de datos ficticios, continuidad de folios, permisos y fotos. |

Para recorrer el taller completo, iniciá el servidor aislado en **una terminal de PowerShell**.

```powershell
$env:TUBIT_TEST = '1'
npm run taller
```

En **otra terminal**, ejecutá `npm run qa:local`. El servidor de pruebas escucha en `127.0.0.1:4331`. Las capturas y los PDF quedan en `privado/pruebas/`. Los compilados de ensayo usan un dominio ficticio y no se deben publicar. [Lista completa de controles](docs/operacion.md#comprobaciones-reproducibles).

### QA de la web pública

La dirección oficial es **[tubit-tecnico.netlify.app](https://tubit-tecnico.netlify.app/)**. La portada incluye la etiqueta de verificación de Google. El [sitemap](https://tubit-tecnico.netlify.app/sitemap.xml) enumera seis páginas. Actualizá cada fecha de modificación solo cuando cambien el contenido, los datos estructurados o los enlaces relevantes de esa URL. Para saber si aparecen en Google, inspeccioná la URL en Search Console y consultá las impresiones de búsqueda. [Guía de posicionamiento local](docs/seo-publico.md).

## Para seguir trabajando

[Manual de operación](docs/operacion.md) · [Mejoras por prioridad](docs/mejoras-tubit.md) · [Alcance del taller](docs/TALLER.md) · [Controles de producción](docs/qa-produccion.md) · [Diseño](DESIGN.md)

---

**German Laste** · [GitHub](https://github.com/GermanLaste) · [LinkedIn](https://www.linkedin.com/in/german-laste/) · [TuBit en Instagram](https://www.instagram.com/tubit.pc/)

© 2026 German Laste. Todos los derechos reservados. Se permite consultar el código con fines educativos o de evaluación profesional. [Licencia](LICENSE).
