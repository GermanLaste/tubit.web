import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("Inventario de fotos · depósitos, retiros y objetos sin exponer rutas", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const sql = await readFile("supabase/controles/inventario_fotos.sql", "utf8");
  const comprobar = async esperado => {
    await db.exec("begin read only");
    try {
      assert.deepEqual((await db.query(sql)).rows, [{
        depositos_faltantes: 0, depositos_publicos: 0, purgas_en_uso: 0,
        vinculados: 0, faltantes: 0, retiro_pendiente: 0, sin_referencia: 0,
        ...esperado,
      }]);
    } finally {
      await db.exec("rollback");
    }
  };
  await db.exec(`
    create schema taller_privado;
    create schema storage;
    create table taller_privado.fotos(id uuid primary key);
    create table taller_privado.derivados(id uuid primary key);
    create table taller_privado.purgas(id uuid primary key, clase text);
    create table storage.buckets(id text primary key, public boolean not null);
    create table storage.objects(bucket_id text, name text);
    insert into storage.buckets values ('otro',true);
  `);
  await comprobar({ depositos_faltantes: 2 });
  await db.exec("insert into storage.buckets values ('taller-privado',true)");
  await comprobar({ depositos_faltantes: 1, depositos_publicos: 1 });
  await db.exec("insert into storage.buckets values ('taller-publicaciones',true)");
  await comprobar({ depositos_publicos: 2 });
  await db.exec(`
    update storage.buckets set public=false where id <> 'otro';
    insert into taller_privado.fotos values (gen_random_uuid());
    insert into taller_privado.derivados values (gen_random_uuid());
    insert into taller_privado.purgas values (gen_random_uuid(),'original'),(gen_random_uuid(),'publico');
    insert into storage.objects select 'taller-privado','original/'||id from taller_privado.fotos;
    insert into storage.objects select 'taller-publicaciones','publico/'||id from taller_privado.derivados;
    insert into storage.objects select 'taller-privado','mini/'||id from taller_privado.purgas where clase='original';
    insert into storage.objects select 'taller-publicaciones','publico/'||id from taller_privado.purgas where clase='publico';
    insert into storage.objects values ('otro','ignorar'),('taller-privado','original/sin-vinculo');
  `);
  const inventario = { vinculados: 2, faltantes: 1, retiro_pendiente: 2, sin_referencia: 1 };
  await comprobar(inventario);
  await db.exec(`
    insert into taller_privado.purgas select id,'original' from taller_privado.fotos;
    insert into taller_privado.purgas select id,'publico' from taller_privado.derivados;
  `);
  await comprobar({ ...inventario, purgas_en_uso: 2 });
  await db.exec("insert into storage.objects select 'taller-privado','mini/'||id from taller_privado.fotos");
  await comprobar({ ...inventario, vinculados: 3, faltantes: 0, purgas_en_uso: 2 });
});
