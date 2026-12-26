import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { iniciar, ejecutar, tecnico } from "../src/server/local.mjs";

test("Storage sólo acepta al titular con doble factor y expone únicamente copias vigentes", async (t) => {
  const db = await iniciar();
  t.after(() => db.close());
  await db.exec(`
    create schema storage;
    grant usage on schema storage to authenticated,anon;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit int);
    insert into storage.buckets values ('taller-privado','taller-privado',false,12582912);
    create table storage.objects(bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant select,insert,delete on storage.objects to anon,authenticated;
  `);
  await db.exec(await readFile("supabase/migrations/008_fotos_titular.sql", "utf8"));
  const id = crypto.randomUUID();
  const insertar = (tx) => tx.query(`insert into storage.objects values
    ('taller-privado','original/'||$1),('taller-privado','mini/'||$1),
    ('taller-publicaciones','publico/'||$1)`, [id]);
  const leer = async (uid, aal) => (await ejecutar(db, tx =>
    tx.query("select name from storage.objects"), uid, aal)).rows;
  await ejecutar(db, insertar);
  assert.equal((await leer(tecnico)).length, 3);
  for (const [uid, aal] of [[null, "aal1"], [crypto.randomUUID(), "aal2"], [tecnico, "aal1"]]) {
    assert.deepEqual(await leer(uid, aal), []);
    await assert.rejects(ejecutar(db, insertar, uid, aal), { code: "42501" });
    assert.equal((await ejecutar(db, tx => tx.query("delete from storage.objects"), uid, aal)).affectedRows, 0);
  }
  // Simular una proyección de galería sin cargar fotos.
  await db.exec(`create or replace function public.galeria() returns jsonb language sql as
    $$select '[{"imagenes":[{"id":"${id}"}]}]'::jsonb$$`);
  assert.deepEqual(await leer(null), [{ name: "publico/" + id }]);
  await db.exec(`create or replace function public.galeria() returns jsonb language sql as
    $$select '[]'::jsonb$$`);
  assert.deepEqual(await leer(null), []);
  assert.equal((await ejecutar(db, tx => tx.query("delete from storage.objects"))).affectedRows, 3);
});
