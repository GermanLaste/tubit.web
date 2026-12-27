# TuBit Técnico

## TuBit en Netlify Free

Sitio [tubit-tecnico](https://tubit-tecnico.netlify.app/) en [Netlify](https://app.netlify.com/projects/tubit-tecnico). Para el despliegue continuo usá la rama `main` de [GermanLaste/tubit.web](https://github.com/GermanLaste/tubit.web) con la raíz del repositorio como base. `netlify.toml` define el comando `npm run build:netlify`, Node 24 y la salida `dist`. Verificá que el despliegue publicado corresponda al mismo commit que GitHub.

Abrí [el panel](https://tubit-tecnico.netlify.app/admin), escribí el correo del titular y elegí **Recibir enlace por mail**. Abrí el mensaje de Supabase y tocá **Sign in** en el mismo navegador y perfil donde lo pediste. Para entrar desde otro dispositivo pedí otro enlace. Si el correo abre un navegador interno, elegí abrir el enlace en el navegador original. No lo compartas.

El acceso por correo reemplaza la contraseña y el autenticador. Protegé el buzón del titular. El [envío integrado de Supabase](https://supabase.com/docs/guides/auth/auth-smtp) sólo llega al equipo del proyecto, admite actualmente dos mensajes por hora y no garantiza la entrega en producción. Este ensayo gratuito no incorpora proveedores externos.

El titular confirmó el ingreso al Mostrador en Brave de escritorio. La verificación ocurre al volver a TuBit, en una solicitud del mismo sitio. En el celular pedí tu propio enlace en el navegador predeterminado y abrí allí el mensaje más reciente. Un enlace ya usado en la PC no sirve para entrar desde el teléfono. Si llegaste al límite de envíos, esperá antes de volver a pedirlo. Falta comprobar el ingreso en el teléfono físico.

Sin `TALLER_ACCESO` la web pública debe responder 200 y el taller y su API, 404. Probalo con `node tests/acceso-publicado.mjs --cerrado`. Con el enlace habilitado usá `node tests/acceso-publicado.mjs --correo`. Las dos pruebas abren sesiones vacías en escritorio y móvil emulado, sin enviar mails ni consultar datos de clientes.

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

## Publicación anterior en Vercel con el panel cerrado

Vercel ejecuta `npm run build:publica` y sirve únicamente `dist/publica`. La portada, los servicios y la página de trabajos se compilan como archivos estáticos. La galería queda vacía. La publicación excluye el panel, el ingreso, las API, las órdenes y las fotos privadas. Las variables de entorno del servidor por sí solas no pueden abrir el panel en este sitio.

Para reproducir el control local del sitio que se publica, ejecutá desde la raíz

```powershell
npm run build:publica
node tests/publica.mjs
```

La prueba levanta un servidor temporal, verifica que las rutas privadas respondan 404 y comprueba la consulta editable de WhatsApp. El comando `npm run build` se reserva para el servidor Node y debe ejecutarse antes de la compilación pública si necesitás ambos resultados.

## Abrí la web y probá una recepción

La aplicación está en la raíz de `tubit`. En esta PC se probó con Node 20.19.6, npm 10.8.2, Astro 5.18.2 y el adaptador Node 9.5.5. Usá PowerShell en esta carpeta. Si las dependencias ya están instaladas, alcanza con la segunda línea.

```powershell
npm install --no-audit --no-fund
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
- Los servicios solicitados y las fallas se combinan en **Falla o pedido**. Siempre podés editarlo. El diagnóstico del técnico va por separado.
- Al vincular a un cliente existente podés elegir entre sus últimas ocho descripciones distintas de equipos. Se usa el identificador del cliente. El folio ayuda a ubicarlas y la elección sólo completa el campo Equipo. Confirmá con el cliente que sea la misma PC.
- En **Estado, archivos y contacto** combiná daños y carpetas, y elegí hoy, mañana o dentro de tres días según el calendario de Buenos Aires. La fecha no envía recordatorios ni mensajes. Elegir una falla no confirma que hayas probado el equipo.

Las [ideas para próximas mejoras](docs/ideas-mostrador.md) están separadas de las funciones disponibles.

## Preparar una orden desde WhatsApp

1. En Mostrador tocá **WhatsApp** y **Copiar prompt**. Pegalo en ChatGPT. Sólo contiene instrucciones y opciones del catálogo.
2. Cuando te lo pida, pegá en ChatGPT los mensajes necesarios sobre un solo equipo. Quitá nombres, teléfonos, direcciones, contraseñas y cualquier dato sensible antes de compartirlos.
3. Volvé a TuBit y pegá el JSON o abrí el archivo `.json`. Tocá **Revisar sugerencias**. Compará las frases con el chat y desmarcá lo incorrecto. Si hay un reemplazo de equipo o una contradicción con «Ninguno», queda desmarcado hasta que lo elijas.
4. Tocá **Aplicar a la orden** y corregí o agregá lo que falte. Completá cliente, teléfono y costo a mano. Revisá la constancia antes de confirmar. El detalle se incluye en el papel. Las citas y las dudas no se guardan.

TuBit procesa la respuesta en el navegador, sin llamadas a ChatGPT. Las pruebas usan respuestas ficticias y no miden la precisión de un modelo real.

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

1. Usá un proyecto Supabase Free exclusivo de TuBit. Revisá el estado antes de aplicar las migraciones pendientes de `supabase/migrations` en orden de 001 a 009. No expongas el esquema `taller_privado` en la API. Verificá que los dos buckets sean privados y que no haya políticas adicionales. Sólo el titular gestiona los originales y miniaturas en `taller-privado`. La lectura anónima de `taller-publicaciones` se limita a copias presentes en la galería con permiso vigente. El compilado Netlify admite fotos de hasta 4 MB y 40 megapíxeles. La demo admite 12 MB.

2. Desactivá los registros públicos y anónimos en Auth. El titular crea su propia cuenta de correo y contraseña desde el panel de Supabase en Authentication → Users. Verificá su identidad explícitamente. Registrá su UUID de Auth en `taller_privado.tecnicos.id` con nombre, `habilitado` y `administrador` en verdadero. Nunca elijas automáticamente la primera cuenta.
3. Para el acceso por correo, permití en Supabase → Authentication → URL Configuration **sólo** la URL de regreso exacta `https://tubit-tecnico.netlify.app/admin/confirmar`. La plantilla integrada debe usar `{{ .ConfirmationURL }}`. Verificá que el correo confirmado coincida con el del titular, que forme parte del equipo del proyecto y que la cuenta no tenga teléfono ni otro factor activo. La migración 009 conserva el requisito de doble factor hasta fijar `taller_privado.tecnicos.correo_ingreso` al correo confirmado en minúsculas para el UUID del administrador habilitado. Usá el mismo valor en `TALLER_CORREO` de Netlify. El servidor inicia el flujo PKCE sin registrar usuarios, verifica la identidad y consulta los permisos en la base. La sesión dura como máximo una hora.
4. Para volver al autenticador, cerrá el panel, restaurá `correo_ingreso` a NULL sólo para el titular y configurá `solo-titular` después de la vinculación. En esta PC `privado/conexion.json` contiene tres propiedades de texto. Usá `url` para la URL HTTPS del proyecto sin barra final, `key` para la clave publicable de tipo `sb_publishable_` y `uid` para el UUID del titular. Ejecutá `npm run vincular` y abrí [la vinculación local](http://127.0.0.1:4332/) desde la PC. La pantalla está disponible durante 15 minutos. El titular ingresa su contraseña y usa la opción **+** de Google Authenticator para escanear el QR. Si falla la cámara, elegí **Vincular sin cámara** en la PC y agregá la clave de configuración en el autenticador como cuenta basada en tiempo. Confirmá los seis dígitos en la PC. No compartas QR, claves, contraseñas, códigos o sesiones.
5. Configurá el contexto de producción del sitio existente. Activá `TALLER_ACCESO` al final y volvé a desplegar. Nunca uses `service_role` ni una clave secreta de Storage. Ante un bloqueo retirá la activación y volvé a desplegar. Para cortar acceso a datos también deshabilitá la cuenta del taller en la base.

Configurá estas variables en el proceso servidor, sin prefijos `PUBLIC_` ni secretos en Git.

| Variable | Uso |
| --- | --- |
| `TALLER_ACCESO` | `correo-titular` con enlace de un uso, `solo-titular` con contraseña y autenticador. Ausente deja cerrado el panel. |
| `TALLER_CORREO` | Sólo producción, valor secreto para restringir el envío al correo del titular |
| `TALLER_ORIGIN` | Origen HTTPS exacto del panel, sin barra final |
| `TALLER_UID` | UUID del único administrador |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Acceso a Auth y llamadas con el token de la cuenta |

Probar el método de ingreso configurado, políticas, almacenamiento, restauración y cierre de sesión en ese entorno antes de operar. La validación local no cubre esas integraciones externas, una impresora física ni una cámara de iPhone.

## Comprobaciones reproducibles

Con el navegador Edge instalado en Windows, abrí otra terminal para el servidor aislado de pruebas. No lo uses para trabajar. Se agregan órdenes ficticias en cada corrida.

```powershell
$env:TUBIT_TEST='1'
npm run taller
```

En una terminal aparte ejecutá desde la raíz lo siguiente. Los ensayos del navegador usan el puerto 4331. La comprobación del compilado usa temporalmente el 4391.

```powershell
npm test
node tests/portada.mjs
node tests/mostrador.mjs
node tests/catalogo.mjs
node --test tests/whatsapp.test.mjs
node tests/desde-whatsapp.mjs
node tests/equipo.mjs
node tests/informe.mjs
node tests/recepcion.mjs
node tests/fotos.mjs
node tests/restaurar.mjs
npm run build
node tests/produccion.mjs
```

Las capturas y PDF quedan en `privado/pruebas`. El ensayo de diagnóstico genera `informe.pdf` e `informe-largo.pdf`. Revisá el último párrafo, la firma y la numeración de cada hoja. La referencia inicial se obtuvo antes de editar con `node tests/portada.mjs --base`. El comando rechaza sobrescribir patrones. Compará visualmente cada ancho y revisá avisos incluso si el comando termina bien. Sin referencias locales sólo se comprueban dimensiones e interacciones. La mediana de diez recepciones automatizadas mide el recorrido del navegador con datos escritos por el script. Falta cronometrar el trabajo manual.

Para repetir la [revisión de la consulta pública](docs/revision-portada.md), con la demo en el puerto 4330 ejecutá `node tests/auditoria.mjs`. Comprueba los borradores de los tres servicios, el chat sin texto, el teclado, las áreas táctiles y la accesibilidad de la marca. Inspecciona los enlaces sin abrir WhatsApp y guarda las capturas en `privado/pruebas/consulta-*.png`.

<details>
<summary>README anterior conservado como referencia histórica. Su descripción y sus comandos pueden corresponder a otra versión.</summary>

# 🔧 Tubit.PC - Landing Page de Servicios IT

![Project Banner](public/banner.png)
> Una landing page moderna, performante y diseñada para **Tubit.PC**, un servicio técnico de hardware y software en Villa Adelina. Desarrollada con arquitectura de Islas para máxima velocidad.

## 🚀 Demo
[Ver Demo en Vivo](https://tubit-web.vercel.app/)

## ✨ Características Principales

Esta no es una web estática común. Está construida pensando en la experiencia de usuario (UX) y el SEO local.

* **⚡ Astro + React:** Lo mejor de los dos mundos. HTML estático para velocidad (Astro) y componentes interactivos para la UI (React).
* **🌊 Animaciones Fluidas:** Integración de **Framer Motion** para entradas suaves, hover effects y transiciones de estado.
* **🍱 Bento Grid UI:** Sección de servicios organizada en grillas asimétricas modernas.
* **📱 100% Responsive:** Se ve perfecto en celulares, tablets y monitores ultrawide.
* **🔍 SEO Local Optimizado:** Microdatos `JSON-LD` integrados para que Google entienda el negocio (Ubicación, horarios, servicios).
* **🗺️ Mapa Interactivo:** Footer con integración de Google Maps en escala de grises interactiva.

## 🛠️ Tecnologías Usadas

Este proyecto utiliza un stack moderno para asegurar rendimiento y escalabilidad:

| Tecnología | Propósito |
|------------|-----------|
| **[Astro](https://astro.build/)** | Framework principal (MPA) para velocidad de carga zero-js por defecto. |
| **[React](https://react.dev/)** | Librería de UI para los componentes interactivos (Navbar, Tabs, FAQ). |
| **[Tailwind CSS](https://tailwindcss.com/)** | Framework de estilos utilitarios para un diseño rápido y consistente. |
| **[Framer Motion](https://www.framer.com/motion/)** | Librería de animaciones de producción para React. |
| **[Lucide React](https://lucide.dev/)** | Íconos SVG ligeros y modernos. |

## 📂 Estructura del Proyecto

```bash
/
├── public/          # Assets estáticos (imágenes, favicon)
├── src/
│   ├── components/  # Componentes reutilizables (.jsx y .astro)
│   │   ├── Hero.jsx       # Portada animada
│   │   ├── Navbar.jsx     # Menú flotante con dropdown
│   │   ├── Services.jsx   # Grilla Bento
│   │   ├── Process.jsx    # Línea de tiempo
│   │   ├── FAQ.jsx        # Acordeón de preguntas
│   │   └── Footer.astro   # Pie de página estático
│   ├── layouts/     # Plantilla base (HTML, Head, SEO)
│   └── pages/       # Rutas del sitio
│       ├── index.astro    # Página de inicio
│       └── servicios.astro # Catálogo detallado
└── astro.config.mjs # Configuración del framework
```

## 🏁 Instalación y Uso Local

Instrucciones para correr el proyecto en entorno local:

1.  **Clonar el repositorio:**
    ```bash
    git clone https://github.com/GermanLaste/tubit.web.git tubit
    cd tubit
    ```

2.  **Instalar dependencias:**
    ```bash
    npm install
    ```

3.  **Correr el servidor de desarrollo:**
    ```bash
    npm run dev
    ```

## 🤝 Autor

Desarrollado con ❤️ y mucho café por **German Laste**.

* **GitHub:** [@GermanLaste](https://github.com/GermanLaste/)
* **LinkedIn:** [German Laste](https://www.linkedin.com/in/german-laste/)
* **Web:** [tubit.pc](https://tubit-web.vercel.app/)

## 📄 Licencia

**Copyright © 2026 German Laste.**
Este proyecto no es Open Source. Todos los derechos están reservados. Se permite su visualización con fines educativos o de evaluación, pero se prohíbe estrictamente su copia, modificación o uso comercial sin permiso del autor.

</details>

## Material local anterior

La demo independiente `demo/recepcion.html` y las pruebas históricas de la plantilla se conservan en la PC original, fuera de la publicación. Las pruebas del taller están en `tests/taller.test.mjs`.
