# Copia cifrada del taller y recuperación en otra PC

Esta herramienta protege una exportación de los datos del taller y los archivos de ambos depósitos. Para obtenerlos desde el servicio y cifrarlos en una sola operación, seguí [Exportar el taller](exportar-taller.md). La [consulta de pendientes sin conexión](../README.md#respaldo-de-pendientes-en-windows) sigue siendo independiente.

**La copia se considera recuperable después de restaurarla en un entorno aislado y comprobar las órdenes, informes, permisos y fotos.** Verificar el archivo confirma su integridad. La herramienta no puede garantizar por sí sola la coherencia de una exportación entregada manualmente ni recuperar un archivo que ya faltaba en origen.

## Preparación

Usá Node 24 desde la raíz del proyecto. Las rutas de ejemplo se reemplazan por carpetas privadas externas que ya existan. Restringí sus permisos a la cuenta encargada del respaldo. En Windows los archivos heredan los permisos del directorio. Usá un volumen cifrado y carpetas sin sincronización pública. No trabajes en la carpeta publicada, en el repositorio ni en directorios donde otros usuarios puedan cambiar archivos o enlaces. Dentro del proyecto sólo se admite `privado/` como destino de ensayos ficticios.

1. Creá una clave aleatoria una sola vez. El comando sólo recibe una ruta, nunca el contenido de la clave.

   ```powershell
   node scripts/copia-completa.mjs clave 'C:\TuBitClaves\taller-01.key'
   ```

2. Conservá otra copia exacta de esos 32 bytes en una ubicación segura e independiente de los archivos cifrados y de la PC. Verificá esa segunda clave en el ensayo de recuperación. Sin una clave válida no se recuperan las copias. Si rotás la clave, conservá la anterior mientras existan copias que la utilicen.
3. Reservá espacio para una exportación y una copia de tamaño similar. El directorio donde se **crea** el archivo cifrado debe admitir enlaces físicos, por ejemplo NTFS. Una vez terminado podés trasladar el archivo a otro medio y verificarlo allí. Mantené al menos una copia fuera de la PC. Definí con el titular qué antigüedad acepta y cuándo vencen las copias.

## Si ya disponés de una exportación

Con las escrituras del taller detenidas, prepará una carpeta que sólo contenga lo siguiente. Conservá ambos directorios aunque estén vacíos.

```text
exportacion/
  base.dump
  taller-privado/
    original/<uuid>
    mini/<uuid>
  taller-publicaciones/
    publico/<uuid>
```

La herramienta acepta `base.dump` de formato personalizado PostgreSQL o un único `base.sql` de texto. Para la alternativa manual comprobá previamente el volcado con las herramientas de PostgreSQL y contrastá los objetos esperados con el inventario de origen. El cifrador sólo controla la cabecera de un volcado personalizado y que los archivos tengan contenido. Rechaza entradas inesperadas, enlaces y rutas ajenas a la estructura indicada. No modifiques la exportación durante la copia.

```powershell
$env:TUBIT_CLAVE_ARCHIVO = 'C:\TuBitClaves\taller-01.key'
$archivo = 'C:\TuBitCopias\taller-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.tubit'
node scripts/copia-completa.mjs crear 'C:\TuBitPrivado\exportacion' $archivo
if ($LASTEXITCODE -ne 0) { throw 'Fallo de copia' }
node scripts/copia-completa.mjs verificar $archivo
if ($LASTEXITCODE -ne 0) { throw 'Fallo de verificación' }
```

La creación relee y verifica el archivo temporal cifrado antes de publicarlo con nombre definitivo. Nunca reemplaza otra copia. La salida correcta informa `ok`, fecha de empaquetado en UTC, cantidad de archivos y bytes originales. La fecha del último dato recuperable corresponde a la extracción. En automatizaciones, comprobá el código de salida, la antigüedad de la última copia verificada y la existencia de una réplica externa verificada. Ante una falla, avisá al responsable y conservá la última válida. No tomes un archivo `.parcial` como respaldo. La entrada manual queda en claro hasta que se retire de forma controlada. Esta herramienta no programa tareas, replica ni elimina copias por antigüedad.

## Control diario de integridad y antigüedad

Ejecutá el [control](../scripts/verificar-respaldos.mjs) sobre la carpeta de copias recientes y repetilo en la réplica externa. Usá una carpeta por clave. El plazo se expresa en horas. En este ejemplo se exige una antigüedad menor de 24 horas.

```powershell
$env:TUBIT_CLAVE_ARCHIVO = 'C:\TuBitClaves\taller-01.key'
node scripts/verificar-respaldos.mjs 'C:\TuBitCopias' 24
if ($LASTEXITCODE -ne 0) { throw 'Revisar los respaldos del taller' }
```

El control recorre en serie todos los archivos `.tubit` del directorio indicado, sin recorrer subcarpetas ni contar temporales. Cada archivo se lee completo. El orden y la vigencia se calculan con la fecha de empaquetado autenticada. Cambiar el nombre o la fecha del archivo en Windows no renueva la copia. El costo de lectura aumenta con el número y tamaño de los archivos. Mantené una selección reciente en esta carpeta y revisá el histórico por separado.

- Código 0 indica que todas las copias se verificaron y la última está vigente.
- Código 1 indica carpeta sin copias, vencimiento, fecha futura o fallo de integridad. Una clave distinta, un archivo ilegible o una copia dañada invalidan el control aunque haya otra vigente. Sin autenticar el archivo fallido no se puede saber su fecha con certeza.
- Código 2 indica argumentos incorrectos o carpeta inaccesible. Revisá la cuenta y los permisos.

La salida JSON omite nombres y rutas. `ultimaIntegra` identifica la fecha comprobada más reciente que no está en el futuro. `vigente` indica si está dentro del plazo. Ante una falla de integridad o fecha futura, `alternativaIntegra` señala esa misma copia disponible para ensayar la recuperación, si existe. Si todas se verificaron, señala la copia de fecha anterior. Un valor `null` indica que no se encontró una alternativa. Usá el código de salida para alertar y respondé a la falla incluso cuando haya una alternativa. El control no envía avisos ni modifica los archivos.

## Ensayo de recuperación

1. En un equipo aislado prepará una copia del proyecto con la versión de las migraciones que usaste al respaldar y Node 24. Usá la réplica externa y la segunda clave. Elegí un destino nuevo o vacío dentro de una carpeta privada.

   ```powershell
   $env:TUBIT_CLAVE_ARCHIVO = 'D:\Custodia\taller-01.key'
   $archivo = 'E:\Copias\taller-elegido.tubit'
   node scripts/copia-completa.mjs verificar $archivo
   if ($LASTEXITCODE -ne 0) { throw 'Revisá el archivo y la clave' }
   node scripts/copia-completa.mjs restaurar $archivo 'C:\TuBitPrivado\recuperacion'
   if ($LASTEXITCODE -ne 0) { throw 'No uses la recuperación parcial' }
   ```

2. La restauración autentica primero toda la copia y vuelve a autenticar cada bloque al escribir. Después relee los archivos en disco y compara nombres, tamaños y huellas con el inventario autenticado. Para repetir la comprobación sin escribir, con la misma clave ejecutá `node scripts/copia-completa.mjs verificar-restauracion $archivo 'C:\TuBitPrivado\recuperacion'`. Si se corta la energía, revisá los restos de la operación y reintentá en una carpeta nueva. El contenido restaurado queda en claro. Nunca se ejecuta el volcado ni se escribe en el servicio desde este script.
3. Seguí la [recuperación de la base y los depósitos](exportar-taller.md) hacia un destino de ensayo vacío. El volcado de datos de la exportación integrada requiere preparar por separado esquema, migraciones, identidad y configuración del servicio. Registrá la fecha de la copia, tiempo total, folios comprobados, integridad de originales y permisos. No incluyas datos del cliente ni claves en el registro. Ante un fallo, conservá el original y ensayá la copia anterior.

## Compatibilidad y límites

El [formato 1](../scripts/copia-completa.mjs) comienza con `TUBIT01\n`, 32 bytes aleatorios y el largo del índice en 4 bytes sin signo en orden de red. La herramienta usa [Node Crypto](https://nodejs.org/docs/latest-v24.x/api/crypto.html) para derivar una subclave de 32 bytes por copia con HKDF-SHA256, la clave externa, la sal aleatoria y la firma de versión como contexto. Cifra el inventario JSON y a continuación cada bloque de cada archivo con AES-256-GCM, cabecera completa autenticada, un contador de 12 bytes por copia desde cero en orden de red y una etiqueta de 16 bytes por bloque. El índice contiene fecha, rutas, tamaños y SHA-256. Los archivos se procesan en bloques de hasta 1 MiB. El tamaño de la copia es visible. El límite es de 150.000 archivos, 1 TiB total y 32 MiB de índice. Conservá el lector de la versión usada junto con la documentación.

Para comprobar el flujo sin credenciales ni red, ejecutá `node --test tests/copia-completa.test.mjs tests/exportar-taller.test.mjs tests/verificar-respaldos.test.mjs`. Se prueban entradas ficticias, cambios de ubicación, claves incorrectas, corrupción, truncamiento, enlaces, destinos ocupados, vencimiento, alternativa recuperable y la integración con un exportador simulado.
