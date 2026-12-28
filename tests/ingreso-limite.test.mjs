import assert from "node:assert/strict";
import test from "node:test";
import { ejecutar, iniciar, tecnico } from "../src/server/local.mjs";
import { ocultarTelefono } from "../src/lib/telefono.js";

test("La máscara conserva a lo sumo los últimos cuatro dígitos", () => {
  assert.equal(ocultarTelefono(null), "");
  assert.equal(ocultarTelefono("123"), "••••");
  assert.equal(ocultarTelefono("+00 (000) 00-4582"), "•••• •• 4582");
  assert.equal(ocultarTelefono("•••• •• 4582"), "•••• •• 4582");
});

test("Ingreso · reservas acotadas, permisos, vencimiento y reinicio por cuenta", async t => {
  const db = await iniciar();
  t.after(() => db.close());
  const anon = (sql, args = []) => ejecutar(db, tx => tx.query(sql, args), null);
  const reservar = async (cuenta="titular") =>
    (await anon("select public.reservar_ingreso($1) r", [cuenta])).rows[0].r;
  const liberar = ticket => ejecutar(db, tx => tx.query("select public.liberar_ingreso($1)", [ticket]), tecnico);
  const vence = async () => (await db.query(
    "select vence::text as fin from taller_privado.intentos_ingreso where cuenta='titular'"
  )).rows[0].fin;
  await assert.rejects(anon("select * from taller_privado.intentos_ingreso"), {code:"42501"});
  await assert.rejects(anon("select public.liberar_ingreso(null)"), {code:"42501"});
  const uno = await reservar();
  assert.equal(uno.ultimo,false);
  assert.equal((await reservar()).ultimo,false);
  assert.equal((await reservar()).ultimo,true);
  const fin = await vence();
  await anon("select public.devolver_ingreso('titular',$1)", [crypto.randomUUID()]);
  assert.ok((await reservar()).espera > 890);
  assert.equal(await vence(),fin);
  assert.ok((await reservar("invitado")).ticket);
  await liberar(uno.ticket);
  assert.equal(await vence(),null);
  assert.equal((await reservar("invitado")).ultimo,false);
  assert.equal((await reservar("invitado")).ultimo,true);
  await reservar();
  await reservar();
  await reservar();
  await liberar(uno.ticket);
  assert.ok((await reservar()).espera);
  await db.exec("update taller_privado.intentos_ingreso set vence=now()-interval '1 minute' where cuenta='titular'");
  assert.equal((await reservar()).ultimo,false);
  assert.ok((await reservar("invitado")).espera);
});
