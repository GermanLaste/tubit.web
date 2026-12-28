import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { iniciar, ejecutar, llamada, tecnico } from "../src/server/local.mjs";

test("Invitado · alta confirmada, sólo sus órdenes, sin reparto ni fotos y revocación", async t => {
  const db = await iniciar();
  t.after(() => db.close());
  const id = crypto.randomUUID(), email = "invitado@example.invalid";
  const otra = crypto.randomUUID();
  await db.exec(`create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz,
    phone text, deleted_at timestamptz, invited_at timestamptz, confirmation_sent_at timestamptz,
    is_anonymous boolean default false)`);
  await db.query("insert into auth.users(id,email) values($1,$2)", [id,email]);
  await db.exec(await readFile("supabase/opcionales/invitado.sql","utf8"));
  const alta = tx => tx.query("select taller_privado.alta_invitado($1)",[id]);
  const denegar = promesa => assert.rejects(promesa,{code:"42501"});
  await denegar(ejecutar(db,alta));
  await assert.rejects(alta(db),{code:"P0002"});
  await db.query("update auth.users set invited_at=now(),confirmation_sent_at=now()");
  const actuar = (accion, p={}, cambios={}, funcion="taller") => ejecutar(db, async tx=>{
    const claims = {sub:id,email,aal:"aal1",amr:[{method:"password"}],...cambios};
    await tx.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims)]);
    return (await tx.query("select public."+funcion+"($1,$2) as respuesta",[accion,p])).rows[0].respuesta;
  },id);
  await denegar(actuar("sesion"));
  await alta(db);
  await denegar(actuar("sesion"));
  await denegar(actuar("sesion",{},{amr:[{method:"otp"}]}));
  await db.query("update auth.users set email_confirmed_at=now()");
  assert.deepEqual(await actuar("sesion"),{id,nombre:"Técnico invitado",administrador:false});
  assert.equal((await actuar("sesion",{},{amr:[{method:"otp"}]})).id,id);
  for (const claims of [{sub:otra},{email:"otro@example.invalid"},{phone:"1234"},{aal:"aal2"},
    {amr:[{method:"recovery"}]}, {amr:[]}]) await denegar(actuar("sesion",{},claims));
  const recibir = () => llamada(db,"recibir",{
    intento:crypto.randomUUID(), cliente:"Cliente de prueba", equipo:"PC", falla:"Prueba",
  });
  const propia=await recibir(), ajena=await recibir();
  await denegar(actuar("ficha",propia));
  const asignacion={id:propia.id,anterior:tecnico,tecnico:id};
  await llamada(db,"asignar",asignacion);
  assert.equal((await actuar("ficha",propia)).tecnico,id);
  assert.deepEqual((await actuar("hoy",{seccion:"inicio"})).ordenes.map(o=>o.id),[propia.id]);
  await denegar(actuar("ficha",ajena));
  // La consulta estricta no encuentra la constancia de una orden ajena.
  await assert.rejects(actuar("verInforme",ajena,{},"informes"),{code:"P0002"});
  await denegar(actuar("hoy",{seccion:"clientes"}));
  await denegar(actuar("asignar",{id:propia.id,anterior:id,tecnico:null}));
  await denegar(actuar("recibir"));
  await denegar(actuar("altaTecnico",{uid:otra,nombre:"Otra cuenta"}));
  await denegar(actuar("agregar",{orden:propia.id,id:crypto.randomUUID(),tipo:"Ingreso",huella:"a".repeat(64)},{},"trabajos"));
  await actuar("estado",{id:propia.id,revisionEstado:0,intento:crypto.randomUUID(),estado:"Pruebas",diagnostico:"Prueba"});
  assert.equal((await llamada(db,"ficha",propia)).estado,"Pruebas");
  await db.query("update taller_privado.tecnicos set habilitado=false where id=$1",[id]);
  await denegar(actuar("sesion"));
  await denegar(actuar("ficha",propia));
  assert.equal((await llamada(db,"sesion")).administrador,true);
});
