# Web pública de TuBit Técnico

## Visibilidad local · 1 de enero de 2027

La inspección de cada URL en Search Console confirmó la portada indexada con la canónica correcta. Google la rastreó el 30 de diciembre. Reparación, mantenimiento, armado y contacto figuran como descubiertas, aún sin indexar. El mapa leído el 31 de diciembre contenía cinco URL. La cuota diaria impidió una nueva solicitud para reparación. No solicitar la galería vacía ni su API.

Entre el 28 y el 30 de diciembre se registraron cuatro impresiones, cero clics y una posición media de 11. La muestra es pequeña y el informe no desglosó consultas. En una búsqueda de «TuBit Técnico» apareció la URL de Vercel, que redirige con 308. Maps enlaza a Netlify e Instagram todavía a Vercel.

Se agregó la [página de notebooks](../src/pages/reparacion-de-notebooks.astro) al selector, a los enlaces entre servicios y al mapa. Cada servicio tiene una imagen para compartir de 1200 × 630 en `public/brand`. El enlace para recomendar el servicio por WhatsApp solo incluye texto público y la URL canónica. La medición opcional sigue apagada por defecto.

En la próxima lectura del mapa, comprobar las seis URL. Revisar las impresiones por página y comparar períodos de 28 días. Contar consultas recibidas y turnos por separado. Cambiar el enlace de Instagram desde la aplicación móvil.

## Buscadores · 31 de diciembre de 2026

Search Console confirmó la titularidad y la portada indexada. El mapa figura como correcto con cinco páginas. Reparación de PC ya fue descubierta, pendiente de indexación. La cuota diaria limitó la solicitud manual. La galería y su API siguen fuera del mapa. Se agregó una verificación pública de IndexNow en la raíz, con el nombre exacto en el control de salida.

## Búsqueda de marca · 28 de diciembre de 2026

La búsqueda web de «tubit» no mostró la web actual entre los resultados revisados. «TuBit Villa Adelina reparación de computadoras» devolvió la dirección anterior, `tubit.netlify.app`, que ya responde 404. La [portada actual](https://tubit-tecnico.netlify.app/) respondió 200 con la etiqueta de verificación, dirección canónica y sin bloqueo de indexación. El [mapa del sitio](https://tubit-tecnico.netlify.app/sitemap.xml) incluye cinco páginas.

Google pidió una verificación al intentar la consulta directa. La posición y la indexación siguen sin confirmar. En [Search Console](https://search.google.com/search-console), inspeccioná la URL actual y revisá las impresiones de «tubit» en Rendimiento.

## Limpieza y navegación publicadas en Netlify

La actualización retiró 13 archivos de la plantilla anterior, entre ellos el banner que se copiaba al directorio de publicación. Los originales se conservan en Git en `4fd9207`. Se limpiaron 15 carpetas temporales de pruebas. El compilado estático elimina su propia copia temporal al terminar. Se conserva `/servicios/` porque sigue llevando al selector de la portada. Las redirecciones de Vercel permanecen activas.

Se probaron enlaces entre las tres guías y una [página 404](../src/estatico/404.astro) con regreso al inicio por teclado. La respuesta sigue siendo HTTP 404, sin indexación ni datos de la dirección fallida. En Netlify se genera sin una petición adicional. El ensayo con las dependencias de producción confirmó también que los errores del acceso privado y de la API no incluyen la página pública.

El [commit 703c8ce](https://github.com/GermanLaste/tubit.web/commit/703c8ceae5765d728ad6534efab1d9ae10200439) se publicó sobre `4fd9207` sin cambios en el taller, las dependencias ni las migraciones. En producción pasaron las pruebas de las seis páginas en Edge, las 11 opciones de contacto, los 12 puntos de toque del enlace de WhatsApp y las 13 redirecciones. Se comprobó el regreso desde la página 404 con teclado. `/Banner.png` devuelve 404 y `/brand/compartir.png` responde 200. La galería pública y su API responden 200 con `no-store`. No se enviaron mensajes.

## Publicación anterior verificada el 27 de diciembre de 2026

El [commit 4fd9207](https://github.com/GermanLaste/tubit.web/commit/4fd9207ea070cb77c0bb4842cff537981be26ebf) se publicó desde una copia limpia de main sobre c95433e. El código del panel, la API y los datos privados del taller, las dependencias y las migraciones se mantuvieron como en producción. No se inició una sesión en el taller ni se enviaron mensajes.

| Comprobación en producción | Resultado |
| --- | --- |
| Seis páginas públicas | HTTP 200, navegación, metadatos, teclado y axe sin avisos en 320, 390, 768 y 1440 px. Once motivos de consulta comprobados sin salir del sitio. |
| Contacto al pie | La insignia dejó libres los 12 puntos de toque ensayados en portada. |
| Vercel | Las 13 variantes de las rutas públicas redirigen al sitio principal con HTTP 308. |
| Galería | Respuesta pública 200 con cero casos, página sin caché y fuera del índice. La prueba de publicación y retiro se hizo con datos simulados. |
| Rastreo | Mapa XML de cinco páginas y robots disponibles. La imagen para redes responde 200 y una página inexistente devuelve 404. |
| Pendientes externos | La dirección anterior tubit.netlify.app responde 404. La etiqueta de Search Console está publicada y comprobada en la portada de Netlify desde `1bf7ba9`. Conservar `TUBIT_GOOGLE_VERIFICACION` en `netlify.toml`. Falta confirmar la propiedad en Google. |

Para vincular Google, abrir [Search Console](https://search.google.com/search-console/welcome) con la cuenta del negocio. Si el sitio ya aparece, elegirlo. En caso contrario, seleccionar **Prefijo de la URL** e ingresar `https://tubit-tecnico.netlify.app/`. Elegir **Etiqueta HTML** entre los [métodos de verificación](https://support.google.com/webmasters/answer/9008080?hl=es). La web admite el contenido público de esa etiqueta durante la compilación. Cuando esté publicado y Google confirme la propiedad, [enviar el sitemap](https://support.google.com/webmasters/answer/7451001?hl=es). Nunca compartir claves, cookies ni códigos de acceso.

## Mejoras publicadas

Se conservaron la marca, la ilustración, la tipografía, los colores y el título de la portada. La cabecera compartida incorpora un menú móvil. Las páginas de reparación, mantenimiento y armado a medida explican los servicios y ofrecen once motivos de consulta en total. Cada opción mantiene su propio borrador en memoria. La página de contacto reúne cómo coordinar la entrega, ubicación, redes y opiniones. En el pie se reservan 72 px para que la insignia deje libre el teléfono.

La [identidad del negocio](../src/lib/seo-publico.js) es común a todas las páginas. Los datos estructurados describen el sitio, negocio, servicios y navegación. Las URL canónicas y sociales apuntan a Netlify. El [sitemap](../public/sitemap.xml) incluye inicio, reparación, mantenimiento, armado y contacto. La dirección histórica de servicios continúa llevando al selector de la portada. El enlace de trabajos se encuentra en todas las cabeceras.

La galería de Netlify obtiene la proyección pública en cada visita, sin guardar la respuesta en caché. Su HTML sólo presenta los campos autorizados. Sin publicaciones o ante un error se indica `noindex`. La copia estática siempre muestra la galería vacía. No se copiaron fotos al repositorio ni se inventaron casos. Para mostrar un antes y después hacen falta fotos autorizadas y descripciones claras de cada etapa. Los buscadores y terceros pueden conservar copias anteriores después de retirar un permiso.

## Validación antes y después de publicar

1. Ejecutar [QA de la web pública](../README.md#qa-de-la-web-pública). La prueba de Netlify simula el alta y retiro de una publicación con datos ficticios. La prueba de Vercel comprueba las trece variantes de ruta en el archivo local. Las respuestas reales se comprobaron por separado.
2. Después de un despliegue autorizado, revisar los seis recorridos y ejecutar `node tests/seo-publico.mjs` para comprobar la insignia en la portada real. Desde Vercel confirmar que cada página pública llega a su equivalente en Netlify sin bucles. La dirección anterior `tubit.netlify.app` requiere acceso al proyecto que la administraba. Verificar también enlaces en perfiles y directorios.
3. Si se usa la verificación mediante metaetiqueta en Search Console, configurar sólo el contenido del token público en `TUBIT_GOOGLE_VERIFICACION` al compilar el sitio principal. Verificar la propiedad, enviar el mapa de sitio e inspeccionar las cinco URL. No se configuraron cuentas ni se envió el mapa. El registro de un dominio propio sigue siendo opcional.
4. La medición está apagada por defecto. Si el titular decide habilitarla, definir `TUBIT_MEDIR_CONSULTAS=1` en la compilación y función de Netlify. El código sólo registra `consulta_whatsapp`, página y botón de salida. Si el navegador indica que no quiere seguimiento o activa el control global de privacidad, se omite la medición. No se envía el texto, parámetros de la visita, destino ni cookies de sesión. Revisar por separado los registros del alojamiento y su retención antes de habilitarla. Un clic no confirma un mensaje enviado. Los recuentos pueden incluir actividad automatizada.
5. En el primer período de 28 días comparar impresiones y clics por servicio, consultas de marca y locales, clics de salida y consultas efectivamente recibidas. Medir el rendimiento con tráfico real. No se prometen posiciones ni una puntuación de buscador.

## Auditoría anterior a la implementación

27 de diciembre de 2026 · Revisión de las páginas publicadas y del código local. Se tomó como principal la [portada actual](https://tubit-tecnico.netlify.app/) según PROYECTO.md. No se cambió el sitio, el panel ni la configuración de los servicios.

**Prioridad inmediata.** Conseguir que quien busque TuBit llegue a una sola dirección activa y pueda escribir por WhatsApp desde el final de la página. Conservaría la identidad visual, la ilustración del procesador y el selector de servicios.

## 1. Consolidar las direcciones

| Dirección comprobada | Resultado | Acción propuesta |
|---|---|---|
| [Netlify actual](https://tubit-tecnico.netlify.app/) | 200. La URL canónica, la de uso en redes y el mapa del sitio coinciden. | Usar esta dirección en todos los perfiles mientras sea la elegida. |
| [Vercel](https://tubit-web.vercel.app/) | 200. Misma oferta y título. Se declara principal a sí misma y figura en su propio sitemap. | Si se retira la copia, dirigir las rutas públicas equivalentes al sitio elegido con un 301 o 308. Si debe quedar como alternativa estática, alinear su URL canónica, metadatos y sitemap con el principal. |
| [Netlify anterior](https://tubit.netlify.app/) | Apareció en la búsqueda con una oferta a domicilio. La consulta directa devolvió 404. También la menciona un [directorio externo](https://mk.cybo.com/AR/villa-adelina/computer-service). | Revisar el enlace en el Perfil de Empresa de Google, Instagram y directorios. Si se conserva el control de la dirección antigua, redirigirla. Evitar publicitar atención a domicilio sin confirmación. |

La duplicación deja la elección de URL en manos del buscador. No comprobamos una penalización. [Google explica cómo consolidar duplicados](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls). El cambio debe sobrevivir a la próxima compilación. Revisar el dominio alternativo de [inicio](../src/pages/index.astro), [servicios](../src/pages/servicios.astro), [robots](../public/robots.txt) y [sitemap](../public/sitemap.xml), y la sustitución de origen en [Netlify](../scripts/netlify.mjs). Evitar que un despliegue de prueba se anuncie como sitio principal.

**Criterio de cierre.** Desde cada dirección antigua bajo control, comprobar el destino final y que no haya bucles. Verificar en Search Console la URL elegida por Google y cuál recibe impresiones. Revisar los perfiles de negocio desde un navegador sin sesión. La búsqueda exploratoria no permite confirmar qué páginas indexó Google ni la posición que ve un cliente de Villa Adelina.

## 2. Dejar libre el contacto al final de la página

La insignia flotante de Netlify se superpone al enlace de WhatsApp al llegar al final. Medí el destino de un toque al 10 %, 50 % y 90 % del ancho del enlace a media altura, sin abrir WhatsApp. A 360, 390 y 1440 px interceptó dos de tres puntos. A 768 px interceptó los tres. El botón de presupuesto de arriba se ve bien.

Probé sólo en memoria aumentar de 24 a 72 px el espacio inferior de `.footer-inner` en [los estilos públicos](../src/styles/tubit.css). Los 12 puntos dieron en el enlace. Aplicaría el ajuste donde aparece la insignia y validaría el resultado con zoom y teléfono físico. Las capturas son locales y se excluyen de Git.

## 3. Explicar mejor los servicios

La primera pantalla identifica PC de escritorio, zona y acción principal. Preservaría «Que tu PC vuelva a rendir». Probaría como bajada «Reparo, hago mantenimiento y armo PC de escritorio en Villa Adelina, Zona Norte. Contame qué le pasa a la tuya o para qué querés armar una nueva». Mantendría el selector corto y agregaría una pista según la opción seleccionada.

| Opción | Texto sugerido |
|---|---|
| Reparación | ¿No enciende, se apaga o no da imagen? Contame qué pasó y desde cuándo. |
| Mantenimiento | ¿Se calienta, hace ruido o anda lenta? Decime cuándo lo notás y para qué usás la PC. |
| Armado a medida | ¿La vas a usar para trabajar, estudiar o jugar? Contame tu presupuesto y qué piezas ya tenés. |

La [dirección de servicios](https://tubit-tecnico.netlify.app/servicios/) hoy devuelve HTML con `noindex` y un salto inmediato a la sección de inicio. Abriría una página propia por servicio sólo cuando aporte información diferente, ejemplos, alcance y preguntas resueltas. Vincular cada página desde el inicio, darle título, descripción y URL propios y añadirla al mapa del sitio. Evitar páginas repetidas por localidad. [Criterios de contenido útil de Google](https://developers.google.com/search/docs/fundamentals/creating-helpful-content).

La [galería](https://tubit-tecnico.netlify.app/trabajos/) estaba vacía. Tiene título y H1 pero carece de descripción y URL canónica explícita. El contenido se carga con JavaScript. La excluiría temporalmente del índice mientras esté vacía. Antes de indexarla, mostrar en el HTML inicial casos autorizados con síntoma, intervención y resultado. Asegurar que se respete el retiro del permiso, incluidas las copias en caché. No usar imágenes ni testimonios inventados.

La valoración y el número de opiniones están escritos a mano. Verificarlos periódicamente o enlazar a «Leer opiniones en Google Maps» sin una cifra fija. Publicar horarios sólo si están confirmados. La indicación de coordinar antes de acercarse merece aparecer junto al primer contacto. [Cómo funciona el posicionamiento local](https://support.google.com/business/answer/7091?hl=es).

## 4. Controles y medición

- **Rastreo.** HTTP 200 en portada, robots, sitemap e imagen para redes. Una ruta inexistente devolvió 404. El mapa de Netlify sólo incluye el inicio, razonable por ahora. Se comprobó un único H1, título y descripción locales, idioma es-AR, enlaces internos a secciones válidas y ausencia de noindex en portada.
- **Datos del negocio.** Se pudo leer LocalBusiness con dirección, coordenadas y tres servicios. El teléfono coincide con el enlace de WhatsApp. Falta comprobar en la [prueba de resultados enriquecidos](https://search.google.com/test/rich-results) y cotejar dirección, ubicación, teléfono, horarios y URL con la ficha real. [Guía de Google](https://developers.google.com/search/docs/appearance/structured-data/local-business).
- **Experiencia.** Edge en 360, 390, 768 y 1440 px. Sin desborde horizontal ni avisos automáticos de axe en la portada. El teclado llega a servicio, mensaje y enlace en orden. A 390 y 1440 px el texto se conservó al cambiar de servicio y volver. En esas dos cargas se observaron unos 78 kB transferidos por visita. No se enviaron mensajes.
- **Medición pendiente.** Consultar en Search Console indexación y términos que aportan impresiones, clics y tasa de clics. Separar búsquedas de marca de consultas como «reparación de PC en Villa Adelina». Comparar períodos de 28 días y, si se mide la salida a WhatsApp, distinguir clics de consultas recibidas y evitar guardar el mensaje. Comprobar [métricas de experiencia real](https://developers.google.com/search/docs/appearance/core-web-vitals) en móvil y escritorio. Objetivos de referencia en el percentil 75 de LCP hasta 2,5 s, INP hasta 200 ms y CLS hasta 0,1. El peso de la página por sí solo no permite evaluar esos indicadores.

La [prueba repetible](../tests/seo-publico.mjs) usa la portada publicada sin iniciar sesión. Informa los puntos de toque reales y simulados para poder comparar después de un cambio. No otorga una puntuación SEO.
