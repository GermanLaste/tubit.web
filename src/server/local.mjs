// Sólo se importa en desarrollo. Emula los claims del proveedor, no las políticas SQL.
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
export const tecnico = "00000000-0000-4000-8000-000000000001";
export const carpeta = resolve("privado", process.env.TUBIT_TEST === "1" ? "prueba" : "ficticio");

export async function iniciar(disco, equipoFicticio = false) {
  if (disco) await mkdir(disco, { recursive: true });
  return migrar(new PGlite(disco), equipoFicticio);
}
async function migrar(db, equipoFicticio) {
  await db.exec(`create table if not exists public.migraciones (nombre text primary key)`);
  const dir = "supabase/migrations";
  const { rows } = await db.query("select nombre from public.migraciones");
  const aplicadas = new Set(rows.map(({ nombre }) => nombre));
  for (const nombre of (await readdir(dir)).filter((n) => n.endsWith(".sql")).sort()) {
    // La base aislada de demostración conserva el ensayo de varios técnicos.
    if (equipoFicticio && nombre === "007_solo_titular.sql") continue;
    if (aplicadas.has(nombre)) continue;
    await db.transaction(async (tx) => {
      if (nombre.startsWith("001_"))
        await tx.exec(`
        create role anon;
        create role authenticated;
        create schema auth;
        create function auth.jwt() returns jsonb language sql stable as $$
          select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
        create function auth.uid() returns uuid language sql stable as $$
          select (auth.jwt()->>'sub')::uuid $$;
        grant usage on schema auth to authenticated,anon;
      `);
      await tx.exec(await readFile(resolve(dir, nombre), "utf8"));
      if (nombre.startsWith("001_"))
        await tx.query("insert into taller_privado.tecnicos values($1,'Técnico de prueba',true)", [
          tecnico,
        ]);
      await tx.query("insert into migraciones values($1)", [nombre]);
    });
  }
  return db;
}
export function ejecutar(db, fn, uid = tecnico, aal = "aal2") {
  return db.transaction(async (tx) => {
    await tx.exec(uid ? "set local role authenticated" : "set local role anon");
    await tx.query("select set_config('request.jwt.claims',$1,true)", [
      JSON.stringify({ sub: uid, aal }),
    ]);
    return fn(tx);
  });
}
export function llamada(db, accion, p = {}, uid, aal, funcion = "taller") {
  if (!["taller", "trabajos", "equipos_cliente", "informes"].includes(funcion)) throw Error();
  return ejecutar(
    db,
    async (tx) =>
      (
        await tx.query("select public." + funcion + "($1,$2::jsonb) as data", [
          accion,
          JSON.stringify(p),
        ])
      ).rows[0].data,
    uid,
    aal,
  );
}
// Al recargar este módulo en Astro, aplicar sólo las migraciones nuevas sin
// abrir dos conexiones al mismo directorio de PGlite.
let preparada;
function base() {
  if (!preparada) {
    preparada = globalThis.__baseTaller
      ? globalThis.__baseTaller.then((db) => migrar(db, true))
      : iniciar(resolve(carpeta, "postgres"), true);
    globalThis.__baseTaller = preparada;
  }
  return preparada;
}
// Exclusivo del selector de perfiles inventados de la demo.
export async function perfilesFicticios() {
  const db = await base();
  return (
    await db.query(
      "select id,nombre,administrador from taller_privado.tecnicos where habilitado order by administrador desc,nombre",
    )
  ).rows;
}
export async function local(accion, p, funcion, uid = tecnico) {
  const db = await base();
  if (funcion === "galeria")
    return ejecutar(
      db,
      async (tx) => (await tx.query("select public.galeria() as data")).rows[0].data,
      null,
    );
  return llamada(db, accion, p, uid, "aal2", funcion);
}
