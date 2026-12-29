// Sólo para la estación de administración. No importar en el sitio ni en el compilado.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { devNull } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { createClient } from "@supabase/supabase-js";

const ejecutar = promisify(execFile);
const proyectoLocal = fileURLToPath(new URL("../", import.meta.url));
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const privado = "taller-privado", publicaciones = "taller-publicaciones";
const tablas = ["tecnicos", "clientes", "equipos", "borradores", "ordenes", "eventos",
  "constancias", "fotos", "trabajos", "permisos", "derivados", "purgas", "informes"];

function exigir(condicion) {
  if (!condicion) throw Error("Control de exportación incumplido.");
}

function fueraDe(raiz, ruta) {
  const tramo = relative(raiz, ruta);
  return isAbsolute(tramo) || tramo === ".." || tramo.startsWith(".." + sep);
}

async function externa(ruta, carpeta = false) {
  exigir(typeof ruta === "string" && isAbsolute(ruta));
  const final = await realpath(ruta);
  exigir(fueraDe(proyectoLocal, final));
  const info = await stat(final);
  exigir(carpeta ? info.isDirectory() : info.isFile());
  return final;
}

async function configurar(config) {
  exigir(process.env.NODE_TLS_REJECT_UNAUTHORIZED !== "0");
  config = await externa(config);
  const datos = JSON.parse(await readFile(config, "utf8"));
  exigir(typeof datos.proyecto === "string" && /^[a-z0-9]{20}$/.test(datos.proyecto));
  const { proyecto } = datos;
  const [bin, temporal, destino] = await Promise.all(
    [datos.bin, datos.temporal, datos.destino].map(ruta => externa(ruta, true)));
  const [certificado, pgpass, storage, clave] = await Promise.all(
    [datos.certificado, datos.pgpass, datos.storage, datos.clave].map(ruta => externa(ruta)));
  exigir((await stat(clave)).size === 32);
  for (const ruta of [config, pgpass, storage, clave, temporal]) exigir(fueraDe(destino, ruta));
  exigir(fueraDe(temporal, destino));
  const secreto = (await readFile(storage, "utf8")).trim();
  exigir(/^sb_secret_[a-zA-Z0-9_-]{16,512}$/.test(secreto));
  const env = {
    ...(process.platform === "win32" && { SystemRoot: process.env.SystemRoot }),
    PGHOST: "db." + proyecto + ".supabase.co", PGDATABASE: "postgres", PGPORT: "5432",
    PGUSER: "postgres", PGPASSFILE: pgpass, PGSSLMODE: "verify-full", PGSSLROOTCERT: certificado,
    PGGSSENCMODE: "disable", PGCONNECT_TIMEOUT: "15", PGCLIENTENCODING: "UTF8",
    PGOPTIONS: "-c row_security=off -c default_transaction_read_only=on",
  };
  return { bin, env, proyecto, temporal, destino, clave, secreto };
}

function postgres({ bin, env }, ejecutarPg) {
  return async (programa, args) => {
    const ejecutable = join(bin, programa + (process.platform === "win32" ? ".exe" : ""));
    const { stdout } = await ejecutarPg(ejecutable, args, {
      env, windowsHide: true, shell: false, timeout: 30 * 60_000, maxBuffer: 8 * 1024 * 1024,
    });
    return stdout;
  };
}

// Primera y última lectura independientes. Cada página usa el último UUID
// verificado en vez de un desplazamiento que puede saltear filas si hay bajas.
const estado = `select json_build_object(
  'privados', (select count(*) from storage.buckets
    where id in ('taller-privado','taller-publicaciones') and not public),
  'total', (select count(*) from storage.objects where bucket_id in ('taller-privado','taller-publicaciones')),
  'faltantes', exists(
    select 'taller-privado', prefijo || f.id::text
      from taller_privado.fotos f cross join (values ('original/'), ('mini/')) t(prefijo)
    union all select 'taller-publicaciones', 'publico/' || id::text from taller_privado.derivados
    except select bucket_id, name from storage.objects
  )
)`;

async function inventario(pg) {
  const consultar = async sql => JSON.parse(await pg("psql", [
    "-X", "-w", "-qAt", "--set=ON_ERROR_STOP=1", "-c", sql,
  ]));
  const { privados, total, faltantes } = await consultar(estado);
  exigir(privados === 2 && !faltantes && Number.isSafeInteger(total) && total >= 0 && total < 150000);
  const filas = [];
  let cursor = "";
  while (filas.length < total) {
    const lote = await consultar(`select coalesce(json_agg(p order by p.id),'[]') from (
      select o.id, o.bucket_id as bucket, o.name as nombre, o.updated_at, o.version,
        (o.metadata->>'size')::bigint as bytes, f.huella
      from storage.objects o left join taller_privado.fotos f
        on o.bucket_id='taller-privado' and o.name='original/' || f.id::text
      where o.bucket_id in ('taller-privado','taller-publicaciones')
      ${cursor ? "and o.id > '" + cursor + "'::uuid" : ""}
      order by o.id limit 1000
    ) p`);
    exigir(Array.isArray(lote) && lote.length > 0 && lote.length <= 1000);
    for (const fila of lote) {
      const { id, bucket, nombre, bytes } = fila;
      exigir(typeof id === "string" && uuid.test(id) && id > cursor);
      const [prefijo, clave, ...resto] = nombre.split("/");
      exigir(resto.length === 0 && uuid.test(clave));
      exigir(bucket === privado ? ["original", "mini"].includes(prefijo)
        : bucket === publicaciones && prefijo === "publico");
      exigir(Number.isSafeInteger(bytes) && bytes > 0 && bytes <= 12 * 1024 * 1024);
      filas.push(fila);
      cursor = id;
    }
  }
  exigir(filas.length === total);
  return filas;
}

async function volcar(pg, archivo) {
  // La 016 crea sus propias filas vacías. No restaurar pausas ni reservas de acceso.
  await pg("pg_dump", ["-w", "-Fc", "--data-only", "--schema=taller_privado",
    "--exclude-table-data=taller_privado.intentos_ingreso", "--file", archivo]);
  const indice = await pg("pg_restore", ["--list", archivo]);
  for (const tabla of tablas) exigir(indice.includes(" TABLE DATA taller_privado " + tabla + " "));
  exigir(indice.includes(" SEQUENCE SET taller_privado ordenes_folio_seq "));
  // Recorrer también los datos comprimidos, sin ejecutar SQL ni imprimirlo.
  await pg("pg_restore", ["--exit-on-error", "--file", devNull, archivo]);
}

async function descargar({ proyecto, secreto }, origen, filas, transporte) {
  const url = "https://" + proyecto + ".supabase.co";
  const cliente = createClient(url, secreto, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      async fetch(input, init) {
        const pedido = new Request(input, init);
        const destino = new URL(pedido.url);
        exigir(pedido.method === "GET" && destino.origin === url &&
          destino.pathname.startsWith("/storage/v1/object/"));
        return transporte(pedido, { redirect: "error", signal: AbortSignal.timeout(90_000) });
      },
    },
  });
  for (const dir of [privado + "/original", privado + "/mini", publicaciones + "/publico"])
    await mkdir(join(origen, dir), { recursive: true, mode: 0o700 });
  for (const { bucket, nombre, bytes, huella } of filas) {
    const { data, error } = await cliente.storage.from(bucket).download(nombre);
    exigir(!error && data?.size === bytes);
    const contenido = Buffer.from(await data.arrayBuffer());
    if (huella !== null) exigir(createHash("sha256").update(contenido).digest("hex") === huella);
    const ruta = join(origen, bucket, nombre);
    await writeFile(ruta, contenido, { flag: "wx", mode: 0o600 });
  }
}

async function cifrar(datos) {
  const { crearCopia } = await import("./copia-completa.mjs");
  return crearCopia(datos);
}

// Las pruebas inyectan dobles para los procesos y la red. Los fallos no
// devuelven stderr, rutas, filas de la base ni mensajes del proveedor.
export async function exportar(config, { ejecutarPg = ejecutar, transporte = fetch, crear = cifrar } = {}) {
  let etapa = "configuración privada";
  try {
    const datos = await configurar(config);
    const pg = postgres(datos, ejecutarPg);
    etapa = "inventario de origen";
    const inicial = await inventario(pg);
    etapa = "directorio temporal";
    const origen = await mkdtemp(join(datos.temporal, "tubit-"));
    try {
      etapa = "volcado de PostgreSQL";
      await volcar(pg, join(origen, "base.dump"));
      etapa = "descarga y verificación de archivos";
      await descargar(datos, origen, inicial, transporte);
      etapa = "estabilidad del inventario";
      exigir(JSON.stringify(inicial) === JSON.stringify(await inventario(pg)));
      etapa = "cifrado y verificación";
      const archivo = join(datos.destino, "tubit-" + new Date().toISOString().replaceAll(":", "-") + ".tubit");
      return await crear({ archivo, origen, clave: datos.clave });
    } finally {
      try {
        exigir(dirname(origen) === datos.temporal && !relative(datos.temporal, origen).includes(sep));
        await rm(origen, { recursive: true, maxRetries: 3 });
      } catch {
        etapa = "limpieza de datos temporales";
        throw Error();
      }
    }
  } catch {
    throw Error("Falló la etapa de " + etapa + ". Revisá el procedimiento de respaldo.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { archivos, bytes } = await exportar(process.argv.length === 3 ? process.argv[2] : undefined);
    console.log("Copia cifrada y verificada.", archivos, "archivos,", bytes, "bytes originales.");
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
