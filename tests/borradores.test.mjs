import assert from "node:assert/strict";
import test from "node:test";
import { iniciar, llamada } from "../src/server/local.mjs";

test("Dos ediciones del borrador · reintento, descarte, confirmación y orden emitida", async t => {
  const db = await iniciar();
  t.after(() => db.close());
  const api = (accion, datos) => llamada(db, accion, datos);
  const borradores = async () => (await api("hoy", { seccion: "inicio" })).borradores;
  const datos = { intento: crypto.randomUUID(), cliente: "Persona ficticia", equipo: "PC",
    falla: "Sin señal" };
  await api("borrador", datos);
  const [a] = await borradores();
  const [b] = await borradores();
  const cambio = { ...a, accesorios: "Cable" };
  await api("borrador", cambio);
  const [vigente] = await borradores();
  await api("borrador", cambio);
  assert.deepEqual(await borradores(), [vigente]);
  const anterior = { ...b, danos: "Marca" };
  for (const accion of ["borrador", "recibir"]) {
    await assert.rejects(api(accion, anterior), { code: "PT409" });
    await assert.rejects(api(accion, datos), { code: "PT409" });
  }
  assert.equal(vigente.revisionBorrador, 2);
  assert.ok(Date.parse(vigente.fechaBorrador));
  assert.equal(vigente.accesorios, "Cable");
  assert.deepEqual(await borradores(), [vigente]);
  const orden = await api("recibir", vigente);
  assert.deepEqual(await api("recibir", vigente), orden);
  await assert.rejects(api("borrador", anterior), { code: "PT409" });
  assert.ok((await api("recibir", anterior)).conflicto);
  assert.deepEqual(await borradores(), []);
  const ficha = await api("ficha", orden);
  assert.equal(ficha.constancia.accesorios, "Cable");
  assert.ok(!JSON.stringify(ficha.constancia).includes("revisionBorrador"));

  const otro = { ...datos, intento: crypto.randomUUID() };
  await api("borrador", otro);
  const [original] = await borradores();
  await api("eliminarBorrador", { intento: original.intento, original });
  for (const accion of ["borrador", "recibir"])
    await assert.rejects(api(accion, original), { code: "PT409" });
  assert.deepEqual(await borradores(), []);
});
