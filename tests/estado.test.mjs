import assert from "node:assert/strict";
import test from "node:test";
import { copyFile, mkdir, mkdtemp, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { iniciar, llamada } from "../src/server/local.mjs";

test("Seguimiento · actualiza una base con historial desde 009 sin respaldo opcional", async (t) => {
  // El servidor local lee las migraciones del directorio de trabajo. Usar una
  // copia temporal para que no vea las posteriores ni toque el taller local.
  const raiz = process.cwd();
  await mkdir("privado", { recursive: true });
  const ruta = await mkdtemp(join(raiz, "privado", "ensayo-009-"));
  const destino = join(ruta, "supabase", "migrations");
  await mkdir(destino, { recursive: true });
  for (const nombre of await readdir("supabase/migrations")) {
    if (/^00[1-9]_.*\.sql$/.test(nombre)) await copyFile(join("supabase/migrations", nombre), join(destino, nombre));
  }
  const sql = await readFile("supabase/migrations/011_seguimiento.sql", "utf8");
  let db;
  try {
    process.chdir(ruta);
    db = await iniciar();
  } finally {
    process.chdir(raiz);
  }
  t.after(() => db.close());
  const orden = await llamada(db, "recibir", {
    cliente: "Prueba histórica", equipo: "Notebook", falla: "Prueba", intento: crypto.randomUUID(),
  });
  const antiguo = { ...orden, estado: "Pruebas", diagnostico: "Texto anterior" };
  await llamada(db, "estado", antiguo);
  const anterior = await llamada(db, "ficha", orden);
  await db.transaction(tx => tx.exec(sql));
  assert.deepEqual(await llamada(db, "ficha", orden), { ...anterior, revisionEstado: 0 });
  await assert.rejects(llamada(db, "estado", antiguo), { code: "PT409" });
  await llamada(db, "estado", { ...antiguo, estado: "Listo", intento: crypto.randomUUID(), revisionEstado: 0 });
  const actual = await llamada(db, "ficha", orden);
  assert.equal(actual.revisionEstado, 1);
  assert.deepEqual(actual.constancia, anterior.constancia);
  assert.equal(actual.eventos.length, anterior.eventos.length + 1);
  const completa = await llamada(db, "hoy");
  await db.transaction(tx => readFile("supabase/migrations/012_listados.sql", "utf8").then(sql => tx.exec(sql)));
  assert.deepEqual(await llamada(db, "hoy"), completa);
  assert.deepEqual((await llamada(db, "hoy", { seccion: "inicio" })).ordenes, completa.ordenes);
  assert.deepEqual(await llamada(db, "ficha", orden), actual);
});

test("Seguimiento · reintentos, ficha vieja y conflictos sin sobrescribir", async (t) => {
  const db = await iniciar();
  t.after(() => db.close());
  const { id } = await llamada(db, "recibir", {
    intento: crypto.randomUUID(), cliente: "Prueba de seguimiento", equipo: "PC", falla: "Prueba",
  });
  const leer = () => llamada(db, "ficha", { id });
  const guardar = (datos) => llamada(db, "estado", datos);
  const anterior = await leer();
  assert.equal(anterior.revisionEstado, 0);
  const cambio = {
    id, estado: "Diagnóstico", diagnostico: "Privado", contacto: "2027-01-03",
    intento: crypto.randomUUID(), revisionEstado: anterior.revisionEstado,
  };
  const primero = await guardar(cambio);
  assert.deepEqual(await guardar(cambio), primero);
  const actual = await leer();
  assert.equal(actual.eventos.length, anterior.eventos.length + 1);
  assert.equal(actual.revisionEstado, 1);
  assert.equal(actual.diagnostico, "Privado");
  assert.ok(!JSON.stringify(actual.eventos).includes(cambio.intento));
  for (const datos of [
    { ...cambio, diagnostico: "Otro texto" },
    { ...cambio, intento: crypto.randomUUID(), diagnostico: anterior.diagnostico },
    { id, estado: "Entregado" },
    { ...cambio, intento: undefined },
    { ...cambio, revisionEstado: undefined },
  ]) await assert.rejects(guardar(datos), { code: "PT409" });
  assert.deepEqual(await leer(), actual);
  await guardar({ ...cambio, estado: "Listo", revisionEstado: 1, intento: crypto.randomUUID() });
  assert.deepEqual(await guardar(cambio), primero);
  const final = await leer();
  assert.equal(final.revisionEstado, 2);
  assert.equal(final.estado, "Listo");
  assert.equal(final.eventos.length, anterior.eventos.length + 2);
  for (const uid of [null, crypto.randomUUID()]) {
    await assert.rejects(llamada(db, "estado", cambio, uid), { code: "42501" });
  }
});
