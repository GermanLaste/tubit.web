import { test } from "node:test";
import assert from "node:assert/strict";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { exportar } from "../scripts/exportar-taller.mjs";
import { generarClave, restaurarCopia } from "../scripts/copia-completa.mjs";

const proyecto = "x".repeat(20), secreto = "sb_secret_" + "x".repeat(24);
const id = "00000000-0000-4000-8000-000000000001";
const derivada = "00000000-0000-4000-8000-000000000002";
const huella = createHash("sha256").update("foto").digest("hex");
const contenido = Buffer.from("PGDMP-ficticio");
const indice = ["tecnicos", "clientes", "equipos", "borradores", "ordenes", "eventos",
  "constancias", "fotos", "trabajos", "permisos", "derivados", "purgas", "informes"]
  .map(tabla => "1; 0 0 TABLE DATA taller_privado " + tabla + " postgres")
  .concat("1; 0 0 SEQUENCE SET taller_privado ordenes_folio_seq postgres").join("\n");

async function prueba(t) {
  const raiz = await mkdtemp(join(tmpdir(), "tubit-exportacion-"));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const config = join(raiz, "ajustes.json");
  const opciones = { bin: raiz, proyecto, temporal: join(raiz, "temporal"), destino: join(raiz, "copias"),
    clave: join(raiz, "cifrado.key"), certificado: join(raiz, "certificado.crt"),
    storage: join(raiz, "storage.key"), pgpass: join(raiz, "pgpass") };
  await Promise.all([mkdir(opciones.temporal), mkdir(opciones.destino), generarClave(opciones.clave),
    writeFile(opciones.certificado, "certificado simulado"), writeFile(opciones.storage, secreto),
    writeFile(opciones.pgpass, "contraseña ficticia"), writeFile(config, JSON.stringify(opciones))]);
  return { raiz, config, opciones };
}

test("Exportación · comandos aislados, SQL paginado, ambos depósitos, cifrado y restauración", async t => {
  const { config, raiz, opciones } = await prueba(t);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create schema storage;
    create schema taller_privado;
    create table storage.buckets (id text primary key, public boolean);
    insert into storage.buckets values ('taller-privado', false),('taller-publicaciones', false);
    create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text,
      name text, updated_at timestamptz default now(), version text default '1',
      metadata jsonb default '{"size":4}');
    create table taller_privado.fotos (id uuid primary key, huella text);
    create table taller_privado.derivados (id uuid primary key);
    insert into taller_privado.fotos values ('${id}', '${huella}');
    insert into taller_privado.derivados values ('${derivada}');
    insert into storage.objects(bucket_id, name) values
      ('taller-privado','original/${id}'),('taller-privado','mini/${id}'),
      ('taller-publicaciones','publico/${derivada}'), ('otro-bucket','se-excluye');
  `);
  let volcados = 0, paginas = 0, solicitudes = 0;
  const ejecutarPg = async (file, args, { env, shell }) => {
    assert.equal(shell, false);
    assert.equal(env.PGSSLMODE, "verify-full");
    assert.equal(env.PGHOST, "db." + proyecto + ".supabase.co");
    assert.equal(env.PGPASSFILE, opciones.pgpass);
    assert.equal(env.PGPASSWORD, undefined);
    assert.ok(!JSON.stringify([args, env]).includes(secreto));
    const programa = basename(file, ".exe");
    if (programa === "psql") {
      assert.ok(args.includes("-X") && args.includes("-w") && args.includes("--set=ON_ERROR_STOP=1"));
      let sql = args.at(-1);
      // Usar lotes pequeños para ejercer el cursor con sólo tres objetos.
      if (sql.includes("limit 1000")) {
        paginas++;
        sql = sql.replace("limit 1000", "limit 2");
      }
      return { stdout: JSON.stringify(Object.values((await db.query(sql)).rows[0])[0]) };
    }
    if (programa === "pg_dump") {
      assert.ok(args.includes("--schema=taller_privado") && args.includes("--data-only"));
      assert.ok(args.includes("--exclude-table-data=taller_privado.intentos_ingreso"));
      volcados++;
      await writeFile(args.at(-1), contenido);
      return {};
    }
    assert.equal(programa, "pg_restore");
    return { stdout: args.includes("--list") ? indice : "" };
  };
  const transporte = async (pedido, opt) => {
    assert.equal(opt.redirect, "error");
    assert.ok(opt.signal instanceof AbortSignal);
    assert.equal(pedido.headers.get("apikey"), secreto);
    assert.equal(new URL(pedido.url).origin, "https://" + proyecto + ".supabase.co");
    solicitudes++;
    return new Response("foto");
  };
  const resultado = await exportar(config, { ejecutarPg, transporte });
  assert.equal(resultado.archivos, 4);
  assert.equal(volcados, 1);
  assert.equal(paginas, 4);
  assert.equal(solicitudes, 3);
  const copias = await readdir(opciones.destino);
  assert.equal(copias.length, 1);
  const destino = join(raiz, "recuperado");
  await restaurarCopia({ archivo: join(opciones.destino, copias[0]), destino, clave: opciones.clave });
  assert.deepEqual(await readFile(join(destino, "base.dump")), contenido);
  for (const ruta of ["taller-privado/original/" + id, "taller-privado/mini/" + id,
    "taller-publicaciones/publico/" + derivada]) {
    assert.equal(await readFile(join(destino, ruta), "utf8"), "foto");
  }
  await db.exec("delete from storage.objects where name like 'mini/%'");
  await assert.rejects(exportar(config, { ejecutarPg, transporte }), /inventario de origen/);
  assert.equal(volcados, 1);
  assert.deepEqual(await readdir(opciones.temporal), []);
  assert.deepEqual(await readdir(opciones.destino), copias);
});

test("Exportación · un error no publica datos incompletos ni revela rutas, SQL o credenciales", async t => {
  const { config, opciones } = await prueba(t);
  for (const fallo of ["inventario vacío", "ruta", "volcado", "índice", "descarga", "truncado",
    "huella", "cambio", "cifrado"]) {
    let version = 0;
    const ejecutarPg = async (file, args) => {
      const programa = basename(file, ".exe");
      if (programa === "psql") {
        if (args.at(-1).includes("json_build_object")) {
          return { stdout: JSON.stringify({ privados: 2, total: 1, faltantes: false }) };
        }
        const fila = { id, nombre: fallo === "ruta" ? "original/../x" : "original/" + id,
          bucket: "taller-privado", huella, version: fallo === "cambio" ? ++version : 1, bytes: 4 };
        return { stdout: JSON.stringify(fallo === "inventario vacío" ? [] : [fila]) };
      }
      if (programa === "pg_dump" && fallo === "volcado") throw Error(secreto);
      return { stdout: fallo === "índice" ? "" : indice };
    };
    const transporte = async () => {
      if (fallo === "descarga") return new Response(secreto, { status: 403 });
      if (fallo === "truncado") return new Response("fot");
      return new Response(fallo === "huella" ? "otra" : "foto");
    };
    let intento = false;
    const crear = async () => { intento = true; throw Error(secreto); };
    await assert.rejects(exportar(config, { ejecutarPg, transporte, crear }), e =>
      !e.message.includes(secreto) && !e.message.includes(opciones.temporal) && /Falló la etapa/.test(e.message));
    assert.equal(intento, fallo === "cifrado", fallo);
    assert.deepEqual(await readdir(opciones.temporal), []);
    assert.deepEqual(await readdir(opciones.destino), []);
  }
});

test("Exportación · valida la referencia de proyecto y separa la clave antes de conectar", async t => {
  const { config, opciones } = await prueba(t);
  let llamadas = 0;
  const prohibido = async () => { llamadas++; throw Error(); };
  for (const invalido of [{ proyecto: "https://example.invalid/" }, { proyecto: proyecto + ".example.invalid" },
    { destino: opciones.bin }, { clave: opciones.pgpass }]) {
    await writeFile(config, JSON.stringify({ ...opciones, ...invalido }));
    await assert.rejects(exportar(config, { ejecutarPg: prohibido, transporte: prohibido }), /configuración privada/);
  }
  assert.equal(llamadas, 0);
});
