# Exportar y cifrar el taller desde una PC de administración

[El exportador](../scripts/exportar-taller.mjs) lee el esquema de datos `taller_privado` y los depósitos `taller-privado` y `taller-publicaciones`. Crea un archivo nuevo `.tubit` que incluye los datos PostgreSQL, el valor de la secuencia de folios, originales, miniaturas y derivados. El cifrado se verifica antes de publicar el archivo en el directorio de destino. Cada ejecución conserva las copias anteriores.

**Estado local.** Las pruebas usan datos ficticios, SQL real en PGlite, procesos de PostgreSQL simulados y el cliente de Storage con transporte simulado. El cifrado, la extracción y la verificación de archivos sí se ejecutan. En esta PC no se encontraron los clientes de PostgreSQL. Falta ensayar contra una instancia de prueba, restaurar en otra y documentar tiempos. No se creó ninguna tarea programada.

## Preparar una estación protegida

1. Usá Node 24 y la misma revisión de TuBit y sus dependencias que en el taller. Guardá también una copia de esa revisión y sus migraciones. No subas a Git ni al alojamiento la configuración de respaldo, el volcado, las claves o los archivos recuperados.
2. Instalá los clientes oficiales `psql`, `pg_dump` y `pg_restore` de la misma versión mayor del servidor. El script utiliza la [conexión directa de Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres) a `db.<proyecto>.supabase.co` en el puerto 5432. La red debe poder llegar a esa dirección, habitualmente por IPv6. Esta versión no permite redirigir las credenciales a otro host, URL, proxy o pooler desde el archivo de ajustes.
3. Prepará fuera del proyecto una carpeta para configuración y claves, otra para temporales y otra para copias cifradas. Usá rutas absolutas, un volumen cifrado y permisos exclusivos del usuario de respaldo. En Windows comprobá los permisos heredados de cada carpeta. Mantené los temporales fuera de ubicaciones compartidas o sincronizadas. El destino debe admitir enlaces físicos, por ejemplo NTFS local. Dejá espacio para el contenido completo en claro y la copia cifrada.
4. Obtené de la configuración de la base el certificado raíz de PostgreSQL. El script exige verificación del certificado y del nombre del servidor. Prepará un [archivo de contraseña de PostgreSQL](https://www.postgresql.org/docs/current/libpq-pgpass.html) con una sola entrada para el host exacto, puerto 5432, base `postgres` y usuario `postgres`. En Unix requiere permisos 0600. No uses comodines ni pegues la contraseña en comandos.
5. Creá una [clave de servidor de Supabase](https://supabase.com/docs/guides/getting-started/api-keys) separada para esta operación y guardá sólo su contenido `sb_secret_…` en el archivo indicado por `storage`. Es una credencial privilegiada que omite las políticas RLS. El script la usa exclusivamente para descargar desde el mismo proyecto por HTTPS y rechaza redirecciones. No la configures en Netlify, el navegador, el código ni variables `PUBLIC_*`. Si se pierde la PC, revocá esa credencial y reemplazá también el acceso PostgreSQL.
6. Generá la [clave de cifrado](respaldo-completo.md) una sola vez. Conservá otra copia recuperable en un lugar seguro separado del respaldo. Si se pierde, los archivos cifrados no se pueden recuperar.

Ejemplo de ajustes externos en `C:\TuBitAdmin\acceso\ajustes.json`. Reemplazá los valores por las rutas preparadas y la referencia de 20 caracteres del proyecto. No incluyas valores secretos dentro del JSON.

```json
{
  "proyecto": "xxxxxxxxxxxxxxxxxxxx",
  "bin": "C:/Program Files/PostgreSQL/17/bin",
  "certificado": "C:/TuBitAdmin/acceso/raiz.crt",
  "pgpass": "C:/TuBitAdmin/acceso/pgpass.conf",
  "storage": "C:/TuBitAdmin/acceso/storage.key",
  "clave": "C:/TuBitAdmin/acceso/cifrado.key",
  "temporal": "C:/TuBitAdmin/temporal",
  "destino": "D:/CopiasTuBit"
}
```

## Ejecución y automatización

Detené las escrituras del taller durante toda la operación, incluidas las tareas que agregan o purgan archivos. Un volcado PostgreSQL y una descarga de objetos son operaciones separadas. El control doble de inventario detecta cambios de objetos y referencias, pero no reemplaza esa pausa. El exportador no deshabilita por sí solo el panel.

Con los requisitos verificados, ejecutá desde la raíz en la estación de administración.

```powershell
node scripts/exportar-taller.mjs C:\TuBitAdmin\acceso\ajustes.json
```

- El proceso usa [pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html) en formato personalizado de sólo datos. Comprueba que figuren las trece tablas de la aplicación y la secuencia de folios. Antes de cifrar, recorre el volcado con `pg_restore` sin ejecutarlo en una base.
- Lee los [metadatos de Storage](https://supabase.com/docs/guides/storage/schema/design) con SQL en páginas de hasta 1.000 objetos ordenadas por UUID. Descarga cada objeto mediante la API, nunca escribiendo en las tablas de Storage. Exige ambos depósitos privados, referencias completas, tamaños coincidentes y huella correcta de los originales registrados. Las rutas ajenas al formato de TuBit abortan la operación. También se copian objetos sin referencia que tengan rutas válidas. Revisalos por separado.
- Sólo el código de salida 0 indica éxito. La salida informa cantidades sin datos de clientes. Ante un error conservá la copia previa, revisá la etapa indicada, el espacio, la conectividad, el acceso y los archivos faltantes. El script limpia su carpeta temporal incluso ante errores controlados. Tras una interrupción abrupta pueden quedar datos sin cifrar en una carpeta `tubit-*`. Revisala localmente antes de reanudar.
- Para automatizar en Windows, configurá el Programador de tareas con ruta absoluta a Node 24, argumentos con las rutas del script y los ajustes, usuario de respaldo sin elevación y sin ejecuciones superpuestas. Elegí una ventana sin escrituras. Registrá código de salida, hora y antigüedad de la última copia válida. Alertá ante errores o incumplimiento del plazo acordado y verificá la copia en un segundo destino fuera de la PC. La tarea, el segundo destino, la retención y las alertas requieren activación por el titular.

## Ensayo de recuperación

1. Extraé la carpeta con el [procedimiento de verificación y restauración](respaldo-completo.md) en un equipo limpio. Trabajá exclusivamente con una copia confiable y una base de ensayo vacía. Mantené el panel y la galería desconectados del destino hasta revisar permisos y publicaciones.
2. Creá el nuevo entorno con registro cerrado. Aplicá las migraciones de la revisión guardada en el orden documentado. Los esquemas, las funciones RPC y las políticas se reconstruyen desde esas migraciones. No insertes un titular inicial en `taller_privado.tecnicos` porque esa tabla llegará con sus datos. Verificá que ambos depósitos existan y sean privados.

   **Antes de importar, recuperá también las identidades de Auth por el procedimiento administrativo del proveedor.** La [migración 006](../supabase/migrations/006_cuentas.sql) exige que exista en Auth el mismo UUID de cada técnico, incluso de los inactivos. El archivo no contiene esas cuentas. Si falta alguna o cambió su UUID, detené la importación. No desactives la restricción ni reasignes el historial a otro usuario. Ensayá la recuperación de identidades en el destino aislado. La [prueba local](../tests/restaurar.mjs) comprueba que sin esa identidad la importación se revierte y que con el UUID correcto se recuperan los datos.
3. Configurá el acceso de PostgreSQL **del destino de ensayo** en una sesión separada. Comprobá la identidad del host y de la base antes de restaurar. En una base nueva con el esquema instalado, usá [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html) con una transacción y detención ante error. Este comando es un ejemplo para un destino de ensayo explícito y está pendiente de validación allí.

```powershell
pg_restore --host=HOST_DE_ENSAYO --port=5432 --username=postgres --dbname=postgres --no-password --single-transaction --exit-on-error --data-only C:\TuBitAdmin\recuperado\base.dump
```

4. Subí los archivos de cada carpeta al depósito privado del mismo nombre mediante la API de Storage, conservando exactamente las rutas relativas. No sobrescribas objetos existentes. Compará cantidad, tamaño y huella de cada objeto descargado de vuelta. Revisá los permisos vigentes antes de volver a ofrecer imágenes en la galería.
5. La exportación excluye las cuentas de Auth, sesiones, contraseñas, configuración del proveedor, credenciales de la PC y el esquema opcional `respaldo_pc`. Comprobá que el UUID del titular coincida con el de la única fila administradora y con `TALLER_UID`. Nunca asignes el panel al primer usuario registrado. Revisá el correo fijado o el doble factor, la configuración de origen y la autorización independiente de la PC.
6. Verificá el folio más antiguo y el último, reimprimí una constancia, compará las versiones de un informe, probá un alta ficticia con folio nuevo, verificá originales y miniaturas y comprobá la denegación anónima. Anotá qué se recuperó, hasta qué hora y cuánto tardó. Sólo después de esas verificaciones considerá la copia apta para recuperar el servicio.

Desde la raíz, la prueba local aislada se ejecuta con `node --test tests/exportar-taller.test.mjs tests/copia-completa.test.mjs`. No usa datos reales ni requiere credenciales.
