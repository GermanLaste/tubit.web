import assert from "node:assert/strict";
import test from "node:test";
import { iniciar, perfilesFicticios, tecnico } from "../src/server/local.mjs";

test("Dos consultas simultáneas al recargar la demo comparten una lectura de migraciones", async t => {
  const db = await iniciar(undefined, true);
  t.after(async () => {
    delete globalThis.__baseTaller;
    await db.close();
  });
  globalThis.__baseTaller = Promise.resolve(db);
  const consultar = db.query.bind(db);
  let lecturas = 0;
  db.query = (sql, ...args) => {
    if (/from (public\.)?migraciones/i.test(sql)) lecturas++;
    return consultar(sql, ...args);
  };

  const [a, b] = await Promise.all([perfilesFicticios(), perfilesFicticios()]);
  assert.deepEqual(a, b);
  assert.deepEqual(a.map(p => p.id), [tecnico]);
  assert.equal(lecturas, 1);
  assert.equal((await db.query("select 1 from migraciones where nombre='007_solo_titular.sql'")).rows.length, 0);
});
