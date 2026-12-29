import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { iniciar, ejecutar, tecnico } from "../src/server/local.mjs";

test("Storage exige el método elegido por el titular y expone únicamente copias vigentes", async (t) => {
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
  await db.exec(`create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz,
    phone text, deleted_at timestamptz, invited_at timestamptz, confirmation_sent_at timestamptz,
    is_anonymous boolean default false)`);
  await db.exec(await readFile("supabase/opcionales/invitado.sql","utf8"));
  await db.exec(await readFile("supabase/opcionales/administracion_delegada.sql","utf8"));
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
  // La migración por sí sola no habilita el ingreso por correo.
  const email = "demo@example.invalid";
  const entrar = (method, cambios = {}, accion = "sesion") => ejecutar(db, async tx => {
    const claims = { sub: tecnico, aal:"aal1", email, amr:[{ method }], ...cambios };
    await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)]);
    const sesion = await tx.query("select public.taller($1, '{}'::jsonb) as datos", [accion]);
    const fotos = await tx.query("select name from storage.objects");
    return { cuenta: sesion.rows[0].datos.id, fotos: fotos.rows.length };
  });
  const negar = (method, cambios) => assert.rejects(entrar(method, cambios), { code: "42501" });
  await negar("otp");
  await assert.rejects(ejecutar(db, tx => tx.query(
    "update taller_privado.tecnicos set correo_ingreso=$1 where id=$2", [email,tecnico],
  )), { code: "42501" });
  await db.query("update taller_privado.tecnicos set correo_ingreso=$1 where id=$2", [email,tecnico]);
  for (const method of ["otp","magiclink"]) {
    assert.deepEqual(await entrar(method), { cuenta: tecnico, fotos: 3 });
    await negar(method, { sub:crypto.randomUUID() });
    await negar(method, { email:"otro@example.invalid" });
    await negar(method, { phone:"123456" });
    await negar(method, { amr:[] });
  }
  for (const method of ["password","recovery","anonymous"]) await negar(method);
  const ahora = Math.floor(Date.now()/1000);
  const clave = { amr:[{method:"password", timestamp:ahora}] };
  await negar("password", clave);
  const renovar = (method,timestamp) => ejecutar(db, async tx=>{
    const claims={sub:tecnico,email,aal:"aal1",amr:[{method,timestamp}]};
    await tx.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims)]);
    return (await tx.query("select public.renovar_clave_taller() as ok")).rows[0].ok;
  });
  assert.equal(await renovar("password",ahora),false);
  assert.equal(await renovar("otp",ahora-700),false);
  assert.equal(await renovar("otp",ahora),true);
  clave.amr[0].timestamp=ahora+2;
  assert.equal(await renovar("password",ahora+2),false);
  assert.deepEqual(await entrar("password", clave), { cuenta:tecnico, fotos:3 });
  const invitado = crypto.randomUUID(), correoInvitado = "invitado@example.invalid";
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[invitado,correoInvitado]);
  await db.query("select taller_privado.alta_invitado($1)",[invitado]);
  const cuenta = {sub:invitado,email:correoInvitado};
  const verFotos = () => entrar("password",{...cuenta,...clave});
  assert.equal((await verFotos()).fotos,0);
  await db.query("update taller_privado.tecnicos set delegada_desde=now()-interval '1 second' where id=$1",[invitado]);
  assert.equal((await entrar("otp",cuenta)).fotos,0);
  assert.equal((await verFotos()).fotos,3);
  await db.query("update taller_privado.tecnicos set delegada_desde=null where id=$1",[invitado]);
  assert.equal((await verFotos()).fotos,0);
  assert.equal((await entrar("otp")).cuenta,tecnico);
  for (const cambio of [{sub:crypto.randomUUID()}, {email:"otro@example.invalid"}, {phone:"1234"},
    {aal:"aal2"}, {amr:[{method:"password",timestamp:ahora-1}]}, {amr:[{method:"password"}]},
    {amr:[{method:"recovery",timestamp:ahora}]}]) await negar("password",{...clave,...cambio});
  assert.deepEqual(await leer(null), []);
  assert.deepEqual(await leer(tecnico, "aal2"), []);
  await db.query("update taller_privado.tecnicos set habilitado=false where id=$1", [tecnico]);
  await negar("otp");
  await negar("password",clave);
  await db.query("update taller_privado.tecnicos set clave_desde=null,habilitado=true where id=$1", [tecnico]);
  await negar("password",clave);
  await db.query("update taller_privado.tecnicos set correo_ingreso=null where id=$1", [tecnico]);
  await negar("magiclink");
  assert.equal((await leer(tecnico)).length, 3);
  // Simular una proyección de galería sin cargar fotos.
  await db.exec(`create or replace function public.galeria() returns jsonb language sql as
    $$select '[{"imagenes":[{"id":"${id}"}]}]'::jsonb$$`);
  assert.deepEqual(await leer(null), [{ name: "publico/" + id }]);
  await db.exec(`create or replace function public.galeria() returns jsonb language sql as
    $$select '[]'::jsonb$$`);
  assert.deepEqual(await leer(null), []);
  assert.equal((await ejecutar(db, tx => tx.query("delete from storage.objects"))).affectedRows, 3);
});
