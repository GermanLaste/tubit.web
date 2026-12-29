# Manual de operación de TuBit Técnico

[Volver al README](../README.md) · [Recepción](#abrí-la-web-y-probá-una-recepción) · [Acceso](#contraseña-personal-e-invitado) · [Recuperación](#recuperación-del-taller) · [Pruebas](#comprobaciones-reproducibles)

Ejecutá los comandos desde la raíz del proyecto. Las instrucciones de alta son para instalaciones nuevas. En el taller publicado ya se aplicaron 001 a 009, 011 a 017 y el SQL del invitado. No los vuelvas a ejecutar. La 010 opcional está pendiente de corrección.

## TuBit en Netlify

Sitio [tubit-tecnico](https://tubit-tecnico.netlify.app/) en [Netlify](https://app.netlify.com/projects/tubit-tecnico). Para el despliegue continuo usá la rama `main` de [GermanLaste/tubit.web](https://github.com/GermanLaste/tubit.web) con la raíz del repositorio como base. `netlify.toml` define el comando `npm run build:netlify`, Node 24 y la salida `dist`. Verificá que el despliegue publicado corresponda al mismo commit que GitHub.

Abrí [el panel](https://tubit-tecnico.netlify.app/admin). Como titular elegí **Crear o recuperar contraseña** la primera vez, ingresá tu correo y tocá **Recibir enlace por mail**. Abrí **Sign in** en el mismo navegador y perfil donde lo pediste. Como técnico invitado, abrí directamente el enlace de la invitación. Cada persona elige su contraseña. [Ver instrucciones](#contraseña-personal-e-invitado).

Protegé ambos buzones. El [envío integrado de Supabase](https://supabase.com/docs/guides/auth/auth-smtp) restringe los destinatarios, limita los mensajes por hora y no garantiza la entrega en producción. Un envío registrado en Auth no acredita recepción.

Si después de **Sign in** ves **Este navegador no tiene la solicitud**, faltó la cookie del pedido. Ese enlace ya se usó. Abrí el panel y el correo en dos pestañas del mismo perfil, fuera del navegador integrado del chat. Permití las cookies de TuBit. Pedí un solo enlace nuevo y abrilo una sola vez en esa ventana. Nunca pegues el enlace en un chat.

Si aparece **Se alcanzó el límite de envíos**, el intento no generó un correo nuevo. El [proveedor integrado de Supabase](https://supabase.com/docs/guides/auth/rate-limits) admite dos envíos por hora para todo el proyecto, incluidas las invitaciones. Si ya abriste el enlace anterior, esperá a que se libere un envío y pedí uno nuevo. No repitas la invitación del técnico para recuperar la cuenta del titular.

El titular confirmó el ingreso al Mostrador en Brave de escritorio. La verificación ocurre al volver a TuBit, en una solicitud del mismo sitio. En el celular pedí tu propio enlace en el navegador predeterminado y abrí allí el mensaje más reciente. Un enlace ya usado en la PC no sirve para entrar desde el teléfono. Si llegaste al límite de envíos, esperá antes de volver a pedirlo. Falta comprobar el ingreso en el teléfono físico.

Sin `TALLER_ACCESO` la web pública debe responder 200 y el taller y su API, 404. Probalo con `node tests/acceso-publicado.mjs --cerrado`. Con contraseña usá `node tests/acceso-publicado.mjs --clave --pausa`. La respuesta de pausa es simulada en el navegador. Con el enlace habilitado usá `node tests/acceso-publicado.mjs --correo`. Estas pruebas abren sesiones vacías en escritorio y móvil emulado, sin enviar mails ni consultar datos de clientes.

Usá Node 24 para Netlify. Se verificó con 24.22.3 y npm 10.8.2. En una copia con las dependencias instaladas, ejecutá desde la raíz en una terminal de pruebas

```powershell
$env:URL='https://tubit-tecnico.netlify.app'
$env:CONTEXT='production'
$env:TALLER_ACCESO='correo-titular'
npm run build:netlify
node tests/netlify.mjs --navegador
node tests/ingreso-correo.mjs
node tests/vincular.mjs
node --test tests/taller.test.mjs tests/almacenamiento.test.mjs
```

La primera prueba ejecuta la función compilada con Auth simulado. Las siguientes prueban teclado y táctil con correos ficticios y la vinculación opcional del autenticador. Las de base usan PostgreSQL aislado. No envían datos a Supabase. Usá otra terminal para la demo.

El sitio sirve los archivos generados en `dist` y la función de Astro. Los tests, las migraciones y la herramienta de vinculación quedan fuera del contenido público servido. Conservá `privado/`, las bases, las fotos, los PDF y los archivos de entorno fuera de Git. Las previsualizaciones y ramas de Netlify usan la versión estática.

## Referencia histórica de Vercel

Vercel compila con `npm run build:publica` y sirve únicamente `dist/publica`. La [configuración local](../vercel.json) dirige las rutas públicas de `tubit-web.vercel.app` a `tubit-tecnico.netlify.app` con redirecciones 308 verificadas. Las copias estáticas conservan portada, servicios, contacto y galería vacía sin acceso al panel ni a las API.

Para reproducir el control local del sitio que se publica, ejecutá desde la raíz

```powershell
npm run build:publica
node tests/publica.mjs
```

La prueba levanta un servidor temporal, verifica que las rutas privadas respondan 404 y comprueba la consulta editable de WhatsApp. El comando `npm run build` se reserva para el servidor Node y debe ejecutarse antes de la compilación pública si necesitás ambos resultados.

## Abrí la web y probá una recepción

En la raíz de `tubit`, usá **Node 24** para desarrollo, pruebas y compilación. Se verificó en Windows con Node 24.22.3, npm 10.8.2 y Astro 7.5.3. Confirmá la versión con `node -v`. Si ya instalaste las dependencias del archivo de bloqueo actual, ejecutá sólo la segunda línea.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run taller
```

Dejá la terminal abierta. Entrá a [la portada](http://127.0.0.1:4330/), [el panel](http://127.0.0.1:4330/admin) o [los trabajos](http://127.0.0.1:4330/trabajos) en la misma PC. Si ya están abiertos, no inicies otra instancia sobre la misma base. Con Ctrl+C detenés el servidor. El teléfono no puede acceder a esta dirección de la PC.

1. Elegí **Entrar al taller de prueba**. En **Mostrador** tocá un equipo, las fallas y los accesorios. Volvé a tocar una opción para quitarla. La orden aparece a la derecha y en pantallas chicas se abre con **Recibir equipo**. Podés escribir o corregir cada dato. Usá sólo datos inventados.
2. Guardá un borrador incompleto o completá los tres datos y tocá **Confirmar e imprimir**. Dejar el costo vacío significa «A acordar». Elegir «Sin cargo» registra cero. La revisión no autoriza la reparación.
3. Para la constancia elegí A4 vertical, escala 100 %, sin encabezados del navegador. Hay una línea de corte entre copias. Para una sola copia, cerrá el diálogo y elegí A5 horizontal. Con textos largos revisá los anexos antes de imprimir.
4. En **Órdenes** buscá por nombre, teléfono, equipo o folio. Filtrá por estado o por contactos pendientes. Abrí la ficha para consultar el historial, actualizar el seguimiento o reimprimir. Para un cliente recurrente elegí la sugerencia del mostrador o usá **Clientes**.
5. En la ficha abrí **Fotos y trabajo**, elegí la etapa y cargá archivos ficticios JPG, PNG o WebP de hasta 12 MB y 40 megapíxeles. Para HEIC, exportá primero a JPEG. En **Crear borrador de trabajo** elegí las fotos individuales, recortá toda información privada y guardá. Sólo con revisión y permiso explícito, fecha y alcance se puede publicar. En esta demo la publicación queda en la PC. Retirala para comprobar que desaparezca de la portada y la galería.

## Atajos del mostrador

- Hay 16 equipos, 60 servicios, 36 fallas y 30 accesorios. Filtrá por equipo y rubro o buscá «agregar RAM», «macbook disco», «iPhone pantalla» o «no prende». Las opciones de celulares son internas y no cambian los servicios ofrecidos en la web pública.
- Con **Por fila** podés ajustar la cantidad de tarjetas hasta donde permita el ancho disponible. Tocá la estrella en una tarjeta para guardarla y la del buscador para ver tus favoritos. El navegador recuerda esas preferencias sin datos del cliente.
- Elegí un equipo para ver sólo opciones compatibles, también al buscar y al abrir Favoritos. El selector permite cambiarlo o elegir **Quitar equipo**. Revisá los pedidos y accesorios anteriores porque se conservan. Las descripciones libres que no coinciden con una tarjeta permiten seguir filtrando a mano.
- En pantallas de hasta 760 px, activá **Favoritos → Mostrar atajos en Todo** y volvé a **Todo**. Para ocultar la fila usá el mismo botón. La preferencia viene apagada en cada navegador.
- Los servicios solicitados y las fallas se combinan en **Falla o pedido**. Siempre podés editarlo. El diagnóstico del técnico va por separado.
- Al vincular a un cliente existente podés elegir entre sus últimas ocho descripciones distintas de equipos. Se usa el identificador del cliente. El folio ayuda a ubicarlas y la elección sólo completa el campo Equipo. Confirmá con el cliente que sea la misma PC.
- En **Estado, archivos y contacto** combiná daños y carpetas, y elegí hoy, mañana o dentro de tres días según el calendario de Buenos Aires. La fecha no envía recordatorios ni mensajes. Elegir una falla no confirma que hayas probado el equipo.

Las [ideas para próximas mejoras](ideas-mostrador.md) están separadas de las funciones disponibles.

## Preparar una orden desde WhatsApp

1. En Mostrador tocá **WhatsApp** y **Copiar prompt**. Pegalo en una conversación nueva de ChatGPT. Incluye instrucciones, ejemplos ficticios y opciones del catálogo.
2. Cuando te lo pida, pegá en ChatGPT los mensajes necesarios sobre un solo equipo. Quitá nombres, teléfonos, direcciones, contraseñas y cualquier dato sensible antes de compartirlos.
3. Volvé a TuBit y pegá el JSON o abrí el archivo `.json`. Tocá **Revisar sugerencias**. Compará las frases con el chat y desmarcá lo incorrecto. Si hay un reemplazo de equipo o una contradicción con «Ninguno», queda desmarcado hasta que lo elijas.
4. Si sólo quiere coordinar, revisá el contexto y respondé los horarios por tu cuenta. Si corresponde preparar una orden, tocá **Aplicar a la orden** y corregí o agregá lo que falte. Completá cliente, teléfono y costo a mano. Revisá la constancia antes de confirmar. El detalle se imprime como falla o pedido y queda desmarcado hasta que lo elijas. La coordinación, el contexto, las citas y las dudas se descartan al cerrar. Si hay una restricción importante, confirmala y registrala explícitamente en la orden.

TuBit procesa la respuesta en el navegador, sin llamadas a ChatGPT. El formato anterior sigue siendo válido, pero sólo el prompt nuevo pide coordinación y contexto. No se puede reconstruir desde el JSON lo que el modelo omitió.

Para repetir la [evaluación de 30 notas inventadas](../tests/fixtures/notas-ia.json), ejecutá `node tests/evaluar-ia.mjs`. Usa respuestas de referencia congeladas. Para evaluar otro modelo, usá el prompt del mostrador en una conversación nueva por nota, guardá sólo los 30 objetos en orden dentro de un array en `privado/pruebas/respuestas-ia.json` y ejecutá `node tests/evaluar-ia.mjs privado/pruebas/respuestas-ia.json`. Revisá también a mano las dudas, las restricciones y las omisiones. El control automático compara campos concretos y citas, no toda la interpretación.

## Repartí el trabajo en la demo local

1. Entrá con el perfil administrador. En **Equipo** escribí un nombre de prueba y tocá **Agregar técnico**. En esta demo alcanza con el nombre. La pantalla muestra cuántas órdenes activas tiene cada persona. Tocá el número para verlas.
2. En **Órdenes** abrí una ficha, elegí **Técnico a cargo** y tocá **Asignar**. También podés asignártela vos. Las órdenes anteriores y las nuevas quedan **Sin asignar** hasta que elijas un responsable. Cambiarlo mantiene el estado, las fotos y el informe. El historial registra el cambio, quién lo hizo y cuándo.
3. Para probar el otro perfil, salí y elegilo al volver a entrar. Si querés ver las dos cuentas a la vez, usá una ventana privada para la segunda. El selector de perfiles existe sólo en la demo. Para ver asignaciones nuevas tocá **Actualizar órdenes**.
4. El técnico sólo accede a las órdenes a su cargo. Puede consultar la ficha, cambiar el estado, redactar el informe, cargar y clasificar fotos, y preparar un borrador. La recepción, el directorio de clientes, la gestión del equipo, la eliminación de fotos y las publicaciones quedan a cargo del administrador.
5. En **Equipo** podés **Pausar** el acceso. Las órdenes activas de esa persona quedan libres para repartir. Las cerradas conservan el responsable y el historial. **Reactivar** habilita el ingreso sin devolver automáticamente las activas. Una pantalla ya abierta puede seguir mostrando datos cargados hasta actualizarla. El servidor vuelve a comprobar los permisos en cada pedido.

## Entregá un diagnóstico por escrito

1. En la recepción, **Solo diagnóstico** agrega ese pedido al campo de falla declarada. Funciona solo o acompañado por los síntomas que cuente el cliente. Confirmá el ingreso como siempre.
2. En **Órdenes** abrí la ficha y tocá **Informe**. Escribí con tus palabras el **Resultado de la revisión**. Podés agregar las pruebas que hiciste y tu recomendación. Si no pudiste reproducir la falla, conviene aclararlo. Ninguna conclusión se completa automáticamente.
3. Usá **Guardar borrador** para continuar otro día. Es un guardado manual dentro de la orden. **Vista previa** te muestra qué va a leer el cliente. Podés volver a editar antes de emitir.
4. **Emitir e imprimir A4** guarda una versión antes de abrir el diálogo. Elegí A4 vertical, escala 100 % y desactivá encabezados y pies del navegador. También podés guardar como PDF. Si cancelás la impresión, la versión ya quedó guardada. Usá **Reimprimir A4** para recuperarla.
5. Con **Nueva versión** corregís el texto sin perder lo emitido. Podés consultar versiones anteriores desde el selector. Si hay un borrador, entrá por **Ver informes emitidos**.

La hoja incluye nombre del cliente, equipo, folio, fecha de emisión, versión, contacto del taller, texto del informe y espacio para tu firma. Las pruebas y la recomendación vacías se omiten. El pedido original se consulta en pantalla. El teléfono del cliente, el diagnóstico privado, el costo, los archivos y las fotos quedan afuera. Emitir no cambia el estado de la orden, autoriza reparaciones ni envía mensajes.

## Entornos y privacidad

La portada queda estática. La galería se consulta aparte y se oculta en el inicio si está vacía o falla. El panel y las API necesitan el servidor de Astro. El modo ficticio de `npm run taller` funciona sólo en desarrollo y en la interfaz local. PGlite ejecuta PostgreSQL con los roles y las políticas de las migraciones. La identidad y el segundo factor se simulan en ese entorno. La sesión de prueba caduca al reiniciar o al cabo de una hora. Sin el modo explícito, el acceso requiere configuración real. El compilado excluye el ingreso de prueba.

- La demo usa `privado/ficticio/postgres` y `privado/ficticio/archivos`. Las pruebas del navegador usan `privado/prueba`. No subas estas carpetas, volcados, fotos ni claves al repositorio. Nunca cargues clientes reales en la demo.
- Las fotos originales y miniaturas privadas requieren sesión y un pase de cinco minutos. Los enlaces se renuevan en la ficha. Los trabajos publicados usan copias nuevas sin EXIF, con identificadores independientes. Al retirar se corta la lectura, se revoca el permiso y se purgan las copias públicas. Las descargas previas son irrecuperables. La galería y las imágenes se sirven sin caché. Si falla el borrado en disco, la cola vuelve a intentarlo al consultar la ficha.
- Para el ensayo, conservá los originales sólo mientras se prueba la orden. Para eliminarlos, retirá la publicación, quitá cada foto del borrador, guardá y pulsá **Eliminar**. No hay vencimiento automático de originales. Antes de usar datos reales, acordá la retención y el vencimiento de copias de respaldo. Revisá también si quedaron objetos huérfanos tras interrupciones.
- Respaldá por separado PostgreSQL y el árbol de archivos, con escrituras detenidas. Restaurá en destinos vacíos, mantené las rutas aleatorias y comprobá los identificadores, las huellas de originales y las miniaturas. La prueba de restauración usa una base y archivos ficticios nuevos en cada corrida.

### Habilitación del titular en Netlify

1. Usá un proyecto Supabase Free exclusivo de TuBit. Revisá el estado antes de aplicar las migraciones pendientes de `supabase/migrations` en orden de 001 a 009. La 010 habilita el respaldo opcional de PC. No expongas el esquema `taller_privado` en la API. Verificá que los dos buckets sean privados y que no haya políticas adicionales. Sólo quienes administran el taller gestionan los originales y miniaturas en `taller-privado`. La lectura anónima de `taller-publicaciones` se limita a copias presentes en la galería con permiso vigente. El compilado Netlify admite fotos de hasta 4 MB y 40 megapíxeles. La demo admite 12 MB.

2. Desactivá los registros públicos y anónimos en Auth. El titular crea su propia cuenta de correo y contraseña desde el panel de Supabase en Authentication → Users. Verificá su identidad explícitamente. Registrá su UUID de Auth en `taller_privado.tecnicos.id` con nombre, `habilitado` y `administrador` en verdadero. Nunca elijas automáticamente la primera cuenta.
3. Para el acceso por correo, permití en Supabase → Authentication → URL Configuration **sólo** la URL de regreso exacta `https://tubit-tecnico.netlify.app/admin/confirmar`. La plantilla integrada debe usar `{{ .ConfirmationURL }}`. Verificá que el correo confirmado coincida con el del titular, que forme parte del equipo del proyecto y que la cuenta no tenga teléfono ni otro factor activo. La migración 009 conserva el requisito de doble factor hasta fijar `taller_privado.tecnicos.correo_ingreso` al correo confirmado en minúsculas para el UUID del administrador habilitado. Usá el mismo valor en `TALLER_CORREO` de Netlify. El servidor inicia el flujo PKCE sin registrar usuarios, verifica la identidad y consulta los permisos en la base. La sesión dura como máximo una hora.
4. Para volver al autenticador, cerrá el panel, restaurá `correo_ingreso` a NULL sólo para el titular y configurá `solo-titular` después de la vinculación. En esta PC `privado/conexion.json` contiene tres propiedades de texto. Usá `url` para la URL HTTPS del proyecto sin barra final, `key` para la clave publicable de tipo `sb_publishable_` y `uid` para el UUID del titular. Ejecutá `npm run vincular` y abrí [la vinculación local](http://127.0.0.1:4332/) desde la PC. La pantalla está disponible durante 15 minutos. El titular ingresa su contraseña y usa la opción **+** de Google Authenticator para escanear el QR. Si falla la cámara, elegí **Vincular sin cámara** en la PC y agregá la clave de configuración en el autenticador como cuenta basada en tiempo. Confirmá los seis dígitos en la PC. No compartas QR, claves, contraseñas, códigos o sesiones.
5. Configurá el contexto de producción del sitio existente. Activá `TALLER_ACCESO` al final y volvé a desplegar. Nunca uses `service_role` ni una clave secreta de Storage. Ante un bloqueo retirá la activación y volvé a desplegar. Para cortar acceso a datos también deshabilitá la cuenta del taller en la base.

Configurá estas variables en el proceso servidor, sin prefijos `PUBLIC_` ni secretos en Git.

| Variable | Uso |
| --- | --- |
| `TALLER_ACCESO` | `correo-titular` con enlace de un uso, `solo-titular` con contraseña y autenticador o `clave-titular` con contraseña y recuperación por enlace. Ausente deja cerrado el panel. |
| `TALLER_CORREO` | Correo confirmado del titular. Sólo en el servidor. |
| `TALLER_INVITADO` | Opcional en `clave-titular`. Correo del único técnico invitado, también verificado en la base por UUID. |
| `TALLER_ORIGIN` | Origen HTTPS exacto del panel, sin barra final |
| `TALLER_UID` | UUID del titular único. Se conserva al delegar la administración. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Acceso a Auth y llamadas con el token de la cuenta. Verificá el prefijo `sb_publishable_` antes de actualizar. El panel rechaza claves secretas y JWT antiguos. |

Probar el método de ingreso configurado, políticas, almacenamiento, restauración y cierre de sesión en ese entorno antes de operar. La validación local no cubre esas integraciones externas, una impresora física ni una cámara de iPhone.

### Privacidad y pausa de ingreso

El titular ve el teléfono enmascarado y puede revelarlo por 15 segundos con **Ver**. Se oculta antes al salir del botón o de la ventana. En recepción, el lápiz habilita la edición hasta salir del campo. La sesión del titular recibe los datos completos. La API del panel devuelve al técnico el teléfono enmascarado en fichas y listados. Esto no modifica el contenido de la base, copias, herramientas externas ni texto escrito a mano.

Producción ya tiene [016_intentos.sql](../supabase/migrations/016_intentos.sql). En una instalación nueva, aplicala antes de habilitar el ingreso por contraseña. Es independiente de la 015 y requiere el esquema de acceso del taller. El ingreso con contraseña reserva hasta tres intentos por cuenta en PostgreSQL. Un acierto reinicia la cuenta. Sin actividad durante 15 minutos caducan las reservas. La tercera falla pausa el ingreso por 15 minutos, incluso al cambiar de dispositivo. Un rechazo durante la pausa no renueva el plazo. El correo de recuperación sigue disponible en el modo con clave y una renovación correcta libera la cuenta. Un tercero puede provocar una pausa temporal. El límite rige para el ingreso de TuBit. Las solicitudes directas al proveedor de identidad tienen los controles de ese proveedor.

Ensayos sin cuentas reales con Node 24 mediante `node --test tests/ingreso-limite.test.mjs` y `node tests/netlify.mjs --navegador` sobre el compilado de ensayo. Con la demo en 4331 ejecutar `node tests/telefonos.mjs`, `node tests/recepcion.mjs` y `node tests/equipo.mjs` en serie.

### Contraseña personal e invitado

En [el taller publicado](https://tubit-tecnico.netlify.app/admin), usá **Crear o recuperar contraseña**, pedí un enlace y abrilo en el mismo navegador. Elegí una contraseña única de 15 caracteres o más, con un máximo de 72 bytes. Tenés 10 minutos para cambiarla desde la verificación del enlace. También podés entrar sin cambiarla. Después usá el correo y la contraseña con el autocompletado de tu dispositivo personal. La sesión dura hasta una hora. Cerrala con **Salir**.

[Supabase Auth](https://supabase.com/docs/guides/auth/password-security) guarda el hash bcrypt. TuBit envía la contraseña por HTTPS a Auth sin guardarla en la base del taller, registros ni almacenamiento del navegador. El enlace sigue dando acceso por sí solo. Protegé cada buzón con doble factor.

1. Ensayá en una copia aislada con cuentas ficticias y registro cerrado. Partí del acceso por correo de la 009. Aplicá [013](../supabase/migrations/013_clave_titular.sql) en una transacción. En una instalación nueva, aplicá también la 016 antes de habilitar el ingreso. Mantené `clave_desde` en NULL. Desplegá el panel y la API juntos en ese entorno con `clave-titular`. Probá la recuperación y cambiá cualquier contraseña anterior por una nueva.
2. Tras confirmar el cambio en Auth, el servidor registra la renovación con `renovar_clave_taller`. Sólo el titular con un enlace reciente puede hacerlo. Cerrá sesión, entrá con la clave nueva y verificá el rechazo de la anterior. Para volver a correo, primero restablecé `clave_desde` a NULL y luego usá `correo-titular`. Para volver al autenticador, dejá también `correo_ingreso` en NULL.
3. Para el invitado verificá primero la entrega de correo externo. El [envío integrado](https://supabase.com/docs/guides/auth/auth-smtp) sólo llega al equipo del proyecto. No le des permisos de infraestructura al técnico. Para direcciones externas hace falta un envío de Auth habilitado para ellas. Confirmá la identidad y el correo en Auth con registro cerrado. Nunca compartas la cuenta del titular.
4. En una base nueva aplicá [invitado.sql](../supabase/opcionales/invitado.sql) después de la 013. En producción ya están instaladas mediante `tubit_clave_titular_e_invitado` y `tubit_confirmacion_invitado`. No las repitas. Verificá el UUID y el correo de la invitación enviada desde Auth. Como operador llamá a `taller_privado.alta_invitado` con ese UUID. La función reserva una cuenta sin administración ni órdenes. El acceso exige confirmación del correo. Configurá el mismo correo en `TALLER_INVITADO` sólo en el servidor. El archivo local `privado/invitado.env` queda fuera de Git y no se carga automáticamente.
5. En la ficha usá **Técnico a cargo** y **Asignar**. Antes de delegar, probá con dos órdenes que el invitado sólo vea la asignada y pueda actualizar el seguimiento. Verificá el bloqueo de fotos, recepción y reasignación. Para quitar todo acceso, poné `habilitado=false` en la fila del invitado por UUID. Si instalaste la delegación, poné también `delegada_desde=null`. Reasigná las órdenes desde la cuenta del titular y luego quitá la variable del servidor.

### Administración delegada

La [extensión de permisos](../supabase/opcionales/administracion_delegada.sql) requiere el SQL de invitado y la 017. Se aplica una sola vez y deja la delegación desactivada por defecto. En producción ya está instalada. La columna `administrador` identifica al titular y sólo su UUID se configura en `TALLER_UID`.

Con autorización del titular, el operador verifica el UUID y el correo confirmado de la cuenta invitada y establece `delegada_desde=now()` sólo en esa fila. El invitado debe cerrar sesión y volver a entrar con contraseña. Los enlaces de correo y las sesiones anteriores mantienen el alcance de técnico. La delegación habilita la operación completa del taller, incluida la papelera y la publicación de fotos. Las cuentas y la infraestructura se gestionan por separado.

Para volver al acceso de técnico, establecé `delegada_desde=null` en esa misma fila. La base vuelve a aplicar los límites en la siguiente consulta. Cerrá las pestañas que ya mostraban información.

Con Node 24, `npm test` ejecuta las pruebas de la carpeta `tests` sin incluir copias privadas. `node --test tests/invitado.test.mjs tests/almacenamiento.test.mjs` comprueba las políticas por separado. `node tests/netlify.mjs --navegador` prueba el compilado con Auth simulado, entradas de teclado y táctiles, recuperación, cierre y nuevo ingreso. No envía correos.

### Actualizar el seguimiento de órdenes

La [migración 011](../supabase/migrations/011_seguimiento.sql) requiere la 009 y es independiente de la 010. Ensayá primero en una copia restaurada. Con las escrituras detenidas y una copia verificada, actualizá panel y API juntos, aplicá 011 una sola vez en una transacción y recargá todas las pestañas. Antes de la migración el código mantiene el guardado anterior sin protección ante ediciones simultáneas. Después, el servidor rechaza guardados antiguos sin revisión. Para volver atrás, mantené una versión del servidor compatible con 011. No vuelvas al panel anterior sobre la base migrada.

Después de la 011, todavía sin escrituras, aplicá la [012](../supabase/migrations/012_listados.sql) en otra transacción. Verificá que al abrir se descarguen sólo las activas, borradores, técnicos y cantidades. Buscá un cliente, paginá el historial y reimprimí el folio más antiguo con `#1` si corresponde. Las llamadas anteriores sin sección conservan la consulta completa. [Resultados y límites](qa-datos.md).

Probá abrir la misma ficha dos veces, guardar en una y luego en la otra. La segunda debe avisar del conflicto y conservar el texto sin reemplazar el diagnóstico. Copiá el texto pendiente antes de salir y comparalo con la ficha actual. El reintento de un guardado ya confirmado agrega un solo evento.

### Historial, papelera y correcciones de recepción

En **Clientes**, elegí la tarjeta por teléfono, último equipo y folio. **Buscar órdenes** abre sólo las activas y cerradas de esa persona. El icono de papelera quita la tarjeta del directorio y de las sugerencias. Para recuperarla, usá **Clientes → Papelera → Restaurar**. Las órdenes, sus contactos y documentos siguen disponibles. Esto es un archivo reversible y conserva los datos. **Órdenes → Activas → Borradores → Eliminar** descarta esa recepción preliminar tras confirmar. Si otro dispositivo la cambió, actualizá la lista. Para una orden ya emitida usá el estado Cancelado con motivo cuando corresponda.

Al salir de Seguimiento con cambios pendientes, elegí seguir editando, guardar y salir o descartar. Guardá primero los borradores de fotos. Si cambió la ficha en otro dispositivo, compará los campos antes de guardar. Si la confirmación de ingreso quedó sin respuesta y cambiaste el formulario, revisá las diferencias antes de emitir la corrección. Se pueden corregir pedido, accesorios, daños, encendido y costo en una orden recibida. En **Reimprimir** elegí la versión por folio. En Fotos, una revisión ajena exige revisar el trabajo actualizado antes de publicar.

Producción ya recibió la [migración 014](../supabase/migrations/014_integridad.sql) junto con 011 y 012 después de publicar `7827228`. No repetirlas ni volver a ejecutar 013 o el SQL de invitado. Recargá las pestañas antes de editar. El resguardo interno conserva las filas de 12 tablas de negocio previas al cambio. No incluye identidades, técnicos ni archivos. Revisar su conservación al validar la copia externa. Para revertir la aplicación usá una versión compatible con las tres migraciones.

Con Node 24 ejecutá `node --test tests/integridad.test.mjs tests/actualizar-produccion.test.mjs` y `node tests/restaurar.mjs`. Con el servidor ficticio de pruebas en 4331 ejecutá `node tests/recepcion-directa.mjs`, `node tests/integridad.mjs` y `node tests/version-fotos.mjs` en serie. Ver también [informe de mejoras](mejoras-tubit.md).

### Cambios posteriores a 014

**Órdenes emitidas.** En la ficha, elegí **Eliminar orden** y confirmá el folio. Antes, guardá cualquier cambio y retirá el trabajo de la galería si está publicado. El titular puede recuperar la orden en **Órdenes → Papelera** por folio, cliente o equipo. Conserva el estado, las constancias, el historial, los informes y las fotos. Si el técnico está pausado, una orden activa vuelve sin asignar. La papelera conserva datos personales. Para registrar que se canceló un trabajo, usá el estado Cancelado.

**Navegación.** Atrás y Adelante recorren el panel dentro de la pestaña. Si hay cambios en Seguimiento, podés guardarlos al salir, descartarlos o quedarte en la ficha. El recorrido empieza de nuevo al recargar. En la primera pantalla del recorrido, Atrás puede salir del taller.

**Estado del esquema.** En producción se aplicó primero la [017](../supabase/migrations/017_papelera_ordenes.sql) y luego la [015](../supabase/migrations/015_borradores.sql) (`20261229002603`). No las repitas. Al actualizar, conservá cualquier texto sin guardar, recargá las pestañas y volvé a abrir los borradores.

La 015 agrega revisión y fecha a los borradores. Si otra sesión guardó cambios, revisá tu texto antes de descartar tu edición. Para comprobar conflictos en la demo de 4331 con Node 24, ejecutá `node tests/borradores.mjs` y `node tests/estado-simultaneo.mjs` en serie. `node tests/atajos.mjs` compara veinte recepciones ficticias con y sin la fila opcional de favoritos.

Para revisar fotos, [inventario_fotos.sql](../supabase/controles/inventario_fotos.sql) requiere visibilidad completa de los dos depósitos y de las referencias del taller. Devuelve cantidades de objetos, no de órdenes. Repetí el control al terminar cargas y retiros antes de investigar diferencias. No borra archivos. Prueba aislada con `node --test tests/inventario-fotos.test.mjs`.

## Recuperación del taller

En una estación de administración separada, prepará la [exportación de base y fotos](exportar-taller.md) y el [cifrado, verificación y recuperación](respaldo-completo.md). Usá un destino fuera de la PC, guardá la clave por separado y nunca cargues credenciales administrativas en la web. La copia excluye Auth y la configuración. Para restaurar, recuperá antes las identidades con sus UUID. El ensayo local usa servicios simulados. No hay tarea completa programada.

## Respaldo de pendientes en Windows

**Activación pendiente.** La 010 no está instalada en producción. En un ensayo local con la 017, una orden enviada a la papelera seguía en el respaldo de pendientes. Antes de activar la copia, corregí la consulta y verificá que al archivar y restaurar una orden ficticia salga y vuelva a entrar en la lista.

**Si se cortó internet**, iniciá sesión en la PC con la misma cuenta de Windows que activó la copia y abrí **Consultar pendientes.cmd** en la carpeta del proyecto. No necesitás el sitio, Node ni Supabase. Revisá fecha, hora y cantidad. Escribí `#123` para buscar un folio exacto, parte del nombre, teléfono o equipo para filtrar, Enter para ver todo o Q para salir. Cerrá la ventana después de consultar. Si la copia más nueva está dañada, se intenta leer la anterior y se muestra una advertencia.

### Activar una vez antes del primer corte

1. Desde tu cuenta privada de Windows, verificá que `privado/conexion.json` corresponda a tu proyecto y al UUID del titular habilitado. Usa los mismos tres campos de la vinculación local que se describen arriba. La cuenta de Windows debe poder usar el Programador de tareas. Conservá la carpeta del proyecto en una ubicación estable y de escritura exclusiva de confianza.
2. En el editor SQL del proyecto privado de Supabase, después de la 009, aplicá una sola vez [010_respaldo_pc.sql](../supabase/migrations/010_respaldo_pc.sql). Mantené `respaldo_pc` y `taller_privado` fuera de los esquemas expuestos. No hay que desplegar la web.
3. Abrí **Configurar respaldo.cmd**. Copiá la instrucción `insert` que muestra en el editor SQL del mismo proyecto y ejecutala allí una sola vez. Esa línea registra el UUID y la huella de la clave aleatoria de la PC. Mantenela privada. Sólo se admite una PC. Volvé a la ventana y presioná una tecla. Esperá **Copia verificada** y **Respaldo automático activo**. Si falla, revisá la autorización, la conexión y los permisos del Programador. Podés volver a abrir el archivo sin repetir un alta que ya se realizó.
4. Abrí **Consultar pendientes.cmd** y verificá la hora. Volvé a comprobarla después de 10 minutos. Si movés la carpeta, repetí la configuración local sin repetir las instrucciones SQL. Usá Windows PowerShell 5.1. Los accesos directos no cambian la política de ejecución del sistema.

### Actualización y recuperación

- La tarea local `TuBit-Pendientes-…` se ejecuta al iniciar sesión y cada 10 minutos mientras la PC esté despierta y la sesión de Windows siga iniciada. No hace falta abrir el panel. Lee las pendientes del servidor, incluidas las que guardaste desde el celular. El consumo de la API cuenta para la cuota del proyecto. No se contrata ningún servicio.
- Si se corta internet, se apaga la PC o Supabase se pausa, queda la última lectura válida. El lector avisa si pasaron más de 20 minutos. Los cambios posteriores al horario mostrado aparecen en la primera actualización exitosa que los incluya. Si la hora no avanza, revisá el último resultado de la tarea y ejecutá la actualización manual.
- Cada copia incluye UUID, folio, estado, cliente, teléfono, equipo, falla y fecha del próximo contacto. El paso sugerido se calcula según el estado. Evitá escribir claves o conversaciones en esos campos. Quedan fuera diagnósticos privados, chats, fotos, adjuntos, PDF, importes, sesiones y borradores.
- Al reconectar, buscá por folio en el panel y compará antes de registrar novedades. **No vuelvas a dar de alta las órdenes**. Cada lectura sustituye la lista completa y descarta entregadas y canceladas. Una respuesta incompleta, repetida por identificador o folio, antigua o mayor a 8 MiB se rechaza. No se escribe en Supabase ni se fusionan clientes. Si se pierde la base, conservá las copias, detené la tarea y restaurá el respaldo completo por separado. Esta copia permite reconstruir los datos mínimos a mano.
- En `%LOCALAPPDATA%\TuBit\Pendientes` se conservan las dos últimas lecturas exitosas, aunque estén vacías, sin vencimiento durante un corte. Se comprimen y cifran con DPAPI para el usuario actual. La credencial queda cifrada aparte. No subas la carpeta a Git ni la compartas. Protegé y bloqueá la sesión de Windows. Quien pueda operar con esa cuenta también puede consultar la copia. Reinstalar Windows o perder el perfil puede impedir recuperarla.
- La clave publicable permite llamar a la función de la API como `anon`. Para obtener datos se exige además la clave aleatoria de 256 bits de la PC vía POST HTTPS y un titular administrador habilitado. La tabla de huellas tiene RLS sin políticas para clientes. La PC no usa la sesión del panel ni una clave maestra. Cerrarlo no revoca la PC.

Desde la raíz, podés ejecutar estas acciones individuales en PowerShell.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\respaldo.ps1 Ver
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\respaldo.ps1 Anterior
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\respaldo.ps1 Actualizar
```

Para retirar la PC, ejecutá `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\respaldo.ps1 Desactivar`. Revocá la credencial también en el editor SQL privado con `delete from respaldo_pc.dispositivo where unico;`. Si perdés la PC, revocala de inmediato. La revocación corta las descargas futuras. Las copias existentes siguen siendo legibles en la cuenta original. Cuando ya no las necesites, eliminá la carpeta local indicada arriba.

Para ensayar sin acceso a producción, ejecutá `node --test tests/respaldo.test.mjs`. Usa PGlite en memoria y, en Windows, un servidor en 127.0.0.1 y una carpeta temporal. No registra tareas ni usa la configuración real.

## QA de la web pública

Con Node 24, dependencias instaladas y Edge, ejecutá `npm run qa:publica` desde la raíz. No requiere una demo abierta, cuentas ni credenciales. Comprueba la lista de rutas permitidas y la configuración de redirecciones, compila el sitio estático, prueba los formularios, SEO, teclado y accesibilidad en Edge y verifica la galería de Netlify con datos simulados. Termina con una salida de ensayo en `dist` para `tubit.invalid`. No publiques ese directorio. También comprueba el error 404, la navegación entre servicios y el regreso al inicio. Cada compilación estática elimina su propia carpeta temporal dentro de `.astro`.

Si ya tenés la demo en 4330, podés repetir el recorrido de las seis páginas en otra terminal de PowerShell. La consola informa los anchos, motivos de consulta y errores. La prueba no sigue enlaces externos.

```powershell
$env:TEST_ORIGIN='http://127.0.0.1:4330'
node tests/paginas-publicas.mjs
node tests/portada.mjs
```

Para revisar el cambio de altura respecto del diseño anterior, `node tests/portada.mjs --historica` conserva la comparación estricta de página completa y señala las diferencias intencionales. El control habitual conserva los PNG originales, comprueba por separado la ilustración y el titular cuando cambió la altura y valida los nuevos bloques. Revisá las capturas completas. Ver [cambios, medición opcional y controles posteriores a la publicación](seo-publico.md).

## Comprobaciones reproducibles

En una instalación limpia con Node 24 y Edge, desde la raíz, ejecutá los controles de dependencias y la prueba de producción local. Las auditorías consultan el registro de npm. [Detalle de versiones y excepciones](qa-dependencias.md).

```powershell
npm ls --all
npm audit --omit=dev --json
npm audit --json
npm run qa:produccion
```

`qa:produccion` compila y comprueba en serie el servidor Node, la web estática y la función Netlify. Simula el ingreso y la vinculación. Regenera `dist` con un dominio ficticio. No publiques esa salida. Si PowerShell todavía encuentra Node 20, seleccioná Node 24 antes de ejecutar los comandos. En esta PC se comprobó la siguiente alternativa para una terminal con ambas versiones disponibles.

```powershell
$node24 = Get-Command node -All | Where-Object { $_.Version.Major -eq 24 } | Select-Object -First 1
if (-not $node24) { throw 'Se necesita Node 24' }
$env:Path = (Split-Path $node24.Source) + ';' + $env:Path
node -v
node 'C:/Program Files/nodejs/node_modules/npm/bin/npm-cli.js' run qa:produccion
```

Para probar la exportación sin credenciales y la restauración local sin abrir el navegador, ejecutá lo siguiente.

```powershell
node --test tests/copia-completa.test.mjs tests/exportar-taller.test.mjs tests/verificar-respaldos.test.mjs
node tests/restaurar.mjs
```

Con el navegador Edge instalado en Windows, abrí otra terminal para el servidor aislado de pruebas. No lo uses para trabajar. Se agregan órdenes ficticias en cada corrida.

```powershell
$env:TUBIT_TEST='1'
npm run taller
```

En una terminal aparte ejecutá `npm run qa:local` para recorrer desde las pruebas unitarias hasta la restauración. Usá Node 24, el servidor de pruebas en 4331 y una corrida por vez. Durante el ensayo de fotos cambia temporalmente la galería. Para medir el crecimiento de las órdenes por separado, ejecutá `node tests/volumen.mjs` sin otros ensayos en curso.

Para depurar por etapa o probar el compilado Node, ejecutá desde la raíz lo siguiente. La comprobación del compilado usa temporalmente el puerto 4391.

```powershell
npm test
node tests/portada.mjs
node tests/mostrador.mjs
node tests/catalogo.mjs
node --test tests/whatsapp.test.mjs
node tests/desde-whatsapp.mjs
node tests/evaluar-ia.mjs
node tests/equipo.mjs
node tests/informe.mjs
node tests/recepcion.mjs
node tests/seguimiento.mjs
node tests/rendimiento.mjs
node tests/fotos.mjs
node tests/restaurar.mjs
npm run build
node tests/produccion.mjs
```

Las capturas y PDF quedan en `privado/pruebas`. El ensayo de diagnóstico genera `informe.pdf` e `informe-largo.pdf`. Revisá el último párrafo, la firma y la numeración de cada hoja. La referencia inicial se obtuvo antes de editar con `node tests/portada.mjs --base`. El comando rechaza sobrescribir patrones. Compará visualmente cada ancho y revisá avisos incluso si el comando termina bien. Sin referencias locales sólo se comprueban dimensiones e interacciones. La mediana de diez recepciones automatizadas mide el recorrido del navegador con datos escritos por el script. Falta cronometrar el trabajo manual.

Para repetir la [revisión de la consulta pública](revision-portada.md), con la demo en el puerto 4330 ejecutá `node tests/auditoria.mjs`. Comprueba los borradores de los tres servicios, el chat sin texto, el teclado, las áreas táctiles y la accesibilidad de la marca. Inspecciona los enlaces sin abrir WhatsApp y guarda las capturas en `privado/pruebas/consulta-*.png`.

Para verificar las seis páginas con Node 24, Edge y conexión a internet, ejecutá `node tests/paginas-publicas.mjs --publicado` desde esta copia. Sólo realiza lecturas en el sitio público. Valida sitemap, menú móvil, datos estructurados, teclado, opciones de consulta y contacto sin JavaScript. Las capturas quedan en `privado/pruebas/produccion-*.png`. La prueba de la web activa presupone que la medición opcional sigue apagada.

Con Node 24, Edge y conexión a internet, ejecutá `node tests/seo-publico.mjs` para la [auditoría de la portada publicada](seo-publico.md). Consulta sólo la web pública de Netlify, sin sesión ni envío de mensajes. Compara el contacto del pie con una variante temporal de espaciado y deja capturas en `privado/pruebas/seo-*.png`. Los puntos informados como IFRAME indican que otro elemento recibe el toque.

## Historial de la web

La [portada anterior y sus instrucciones](https://github.com/GermanLaste/tubit.web/blob/4fd9207/README.md) se conservan en Git. Para el sitio actual usá los comandos de la guía de arriba.

## Autor

Desarrollado con ❤️ y mucho café por **German Laste**.

* **GitHub:** [@GermanLaste](https://github.com/GermanLaste/)
* **LinkedIn:** [German Laste](https://www.linkedin.com/in/german-laste/)
* **Web:** [TuBit Técnico](https://tubit-tecnico.netlify.app/)

## Licencia

**Copyright © 2026 German Laste.**
Este proyecto no es Open Source. Todos los derechos están reservados. Se permite su visualización con fines educativos o de evaluación, pero se prohíbe estrictamente su copia, modificación o uso comercial sin permiso del autor.
