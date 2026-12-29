# TuBit · Dependencias y salida a producción

**27 de diciembre de 2026 · Windows, Node 24.22.3 y npm 10.8.2.** Se actualizó el [proyecto](../package.json) y se comprobó una instalación limpia desde el [archivo de bloqueo](../package-lock.json). Este informe corresponde a la actualización del 27 de diciembre. La configuración vigente usa CSS propio y ya no incluye el complemento de Tailwind.

| Auditoría local | Críticas | Altas | Moderadas | Bajas | Total |
|---|---:|---:|---:|---:|---:|
| Anterior, sin desarrollo | 2 | 21 | 12 | 2 | 37 |
| Nueva, sin desarrollo | 0 | 0 | 0 | 0 | 0 |
| Nueva, árbol completo | 0 | 0 | 0 | 0 | 0 |

[La auditoría de npm](https://docs.npmjs.com/cli/v10/commands/npm-audit/) incluye paquetes afectados por sus dependencias. El resultado se limita a los avisos conocidos al consultar el registro. No permite deducir si hubo un incidente ni garantiza que el código carezca de fallos.

## Cambios y motivos

- Se migró de Astro 5.18.2 a 7.5.3 y de Vite 6.4.1 a 8.4.6. Se revisaron los avisos sobre [optimización de imágenes](https://github.com/advisories/GHSA-26w7-cxv4-gfx2) y [servidor de desarrollo](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) y las guías de [Astro 6](https://docs.astro.build/en/guides/upgrade-to/v6/) y [Astro 7](https://docs.astro.build/en/guides/upgrade-to/v7/). Mantener la demo en 127.0.0.1 sin túneles.
- Se alinearon @astrojs/netlify 8.3.0, @astrojs/node 11.2.2, @astrojs/react 7.1.11, Tailwind y @tailwindcss/vite 4.3.5. Desarrollo y despliegue requieren Node 24. En esta PC la terminal predeterminada sigue usando 20.19.6.
- Sharp pasó de 0.34.5 a 0.35.6. En Windows se verificaron libvips 8.18.8 y libheif 1.23.7. [El servidor](../src/server/imagenes.js) comprueba tamaño, firma y formato de JPEG, PNG y WebP, limita los píxeles y recodifica el contenido. Falta probar los [binarios de Linux](https://sharp.pixelplumbing.com/install/) con la función en destino.
- Se fijaron [versiones transitivas](https://docs.npmjs.com/cli/v10/configuring-npm/package-json/#overrides) de tar para node-pre-gyp, glob y minimatch para zip-it-and-ship-it, y css-select, css-what y domutils para SVGO. Algunas cambian de versión mayor. La compilación local y una optimización SVG de ejemplo pasaron. Revisar esas excepciones al actualizar los paquetes principales y retirarlas cuando el árbol sin ellas pase la auditoría y las pruebas.

## Control repetible

Seguir los [comandos del README](../README.md#comprobaciones-reproducibles). La instalación limpia con `npm ci --ignore-scripts --no-audit --no-fund` y `npm ls --all` terminó sin dependencias inválidas. Persisten avisos de obsolescencia de dependencias indirectas de OpenTelemetry y node-domexception. No se forzó una corrección automática.

Repetir ambas auditorías cada semana y antes de publicar. Verificar los tres compilados, la denegación anónima, el ingreso, los archivos privados, las fotos y la recuperación. La [lista de archivos admitidos en la salida pública](../scripts/salida-segura.mjs) se comprueba en los compilados estático y Netlify. Ante un rechazo, revisar el archivo y su contenido antes de cambiar la lista.
