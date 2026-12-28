import assert from "node:assert/strict";
import test from "node:test";
import { ejecutar, iniciar, llamada } from "../src/server/local.mjs";

const ingreso = () => ({
  intento: crypto.randomUUID(), cliente: "María ficticia", equipo: "PC de ensayo",
  telefono: "00000000", falla: "Sin imagen", preservar: "Detalle privado ficticio",
});

test("Papelera de órdenes · permisos, restauración, paginación y pestañas desactualizadas", async t => {
  const db = await iniciar(undefined, true);
  t.after(() => db.close());
  const api = (accion, datos, uid) => llamada(db, accion, datos, uid);
  const papelera = { seccion: "papeleraOrdenes" };
  const listar = (params = {}) => api("hoy", { ...papelera, ...params });
  const uid = crypto.randomUUID();
  await api("altaTecnico", { uid, nombre: "Operador ficticio" });
  const datos = ingreso();
  const orden = await api("recibir", datos);
  const [{ id: clienteId }] = (await api("hoy")).clientes;
  await api("asignar", { ...orden, tecnico: uid, anterior: null });
  const ficha = await api("ficha", orden);
  const folio = ficha.constancia.folio;
  const informe = await llamada(db, "emitirInforme", {
    ...orden, intento: crypto.randomUUID(), revision: 0, pruebas: "", resultado: "Prueba", recomendacion: "",
  }, uid, "aal2", "informes");
  for (const actor of [uid, null, crypto.randomUUID()]) {
    await assert.rejects(api("archivarOrden", orden, actor), { code: "42501" });
    await assert.rejects(api("hoy", papelera, actor), { code: "42501" });
    await assert.rejects(api("restaurarOrden", orden, actor), { code: "42501" });
  }
  await assert.rejects(ejecutar(db, tx => tx.query(
    "update taller_privado.ordenes set eliminada=now()",
  ), uid), { code: "42501" });
  assert.deepEqual(await api("archivarOrden", orden), { ...orden, folio });
  await assert.rejects(api("archivarOrden", orden), { code: "PT409" });
  for (const actor of [undefined, uid]) {
    await assert.rejects(api("ficha", orden, actor), { code: "42501" });
    await assert.rejects(api("estado", {
      ...orden, estado: "Listo", intento: crypto.randomUUID(), revisionEstado: 0,
    }, actor), { code: "42501" });
    assert.deepEqual((await api("hoy", {}, actor)).ordenes, []);
    assert.deepEqual((await api("hoy", { seccion: "inicio" }, actor)).ordenes, []);
    await assert.rejects(llamada(db, "verInforme", orden, actor, "aal2", "informes"), { code: "P0002" });
  }
  for (const accion of ["recibir", "borrador", "corregirIngreso"])
    await assert.rejects(api(accion, datos), { code: "PT409" });
  assert.deepEqual((await api("hoy")).borradores, []);
  assert.deepEqual((await api("hoy", { seccion: "historial", consulta: clienteId })).filas, []);
  assert.deepEqual(await llamada(db, "equipos", { clienteId }, undefined, "aal2", "equipos_cliente"), []);
  const [fila] = (await listar({ consulta: "maria", responsable: uid })).filas;
  assert.ok(Date.parse(fila.eliminada));
  assert.deepEqual(Object.keys(fila).sort(), [
    "cliente", "eliminada", "equipo", "estado", "fecha", "folio", "id", "tecnico",
  ]);
  assert.deepEqual((await listar({ responsable: "sin" })).filas, []);
  assert.deepEqual(await api("restaurarOrden", orden), { ...orden, folio });
  await assert.rejects(api("restaurarOrden", orden), { code: "PT409" });
  assert.deepEqual(await api("ficha", orden, uid), ficha);
  assert.deepEqual(await llamada(db, "verInforme", orden, uid, "aal2", "informes"), informe);
  assert.deepEqual(await api("recibir", datos), orden);
  await api("estado", { ...orden, estado: "Entregado", intento: crypto.randomUUID(), revisionEstado: 0 });
  await api("archivarOrden", orden);
  assert.deepEqual((await api("hoy", { seccion: "inicio" })).cerradas, {});
  assert.deepEqual((await api("hoy", { seccion: "cerradas" })).filas, []);
  for (let n = 0; n < 50; n++) await api("archivarOrden", await api("recibir", { ...ingreso(), clienteId }));
  const primera = await listar({ consulta: "ensayo" });
  assert.equal(primera.filas.length, 50);
  const segunda = await listar({ consulta: "ensayo", cursor: primera.siguiente });
  assert.equal(segunda.siguiente, null);
  assert.deepEqual(segunda.filas.map(o => o.id), [orden.id]);
  assert.deepEqual(await listar({ consulta: "#" + folio }), segunda);
  await api("restaurarOrden", orden);
  assert.equal((await api("hoy", { seccion: "inicio" })).cerradas[uid], 1);
  // El reparto de 005 libera órdenes activas cuando se pausa una cuenta.
  // Si estaban en la papelera, corresponde liberarlas recién al restaurar.
  const activa = await api("recibir", ingreso());
  await api("asignar", { ...activa, tecnico: uid, anterior: null });
  await api("archivarOrden", activa);
  await api("habilitarTecnico", { id: uid, habilitado: false });
  await api("restaurarOrden", activa);
  assert.equal((await api("ficha", activa)).tecnico, null);
  assert.equal((await api("ficha", orden)).tecnico, uid);
});

test("No se puede eliminar una orden publicada. Retirarla conserva las fotos privadas al restaurar", async t => {
  const db = await iniciar();
  t.after(() => db.close());
  const orden = await llamada(db, "recibir", ingreso());
  const trabajo = (accion, p) => llamada(db, accion, { orden: orden.id, ...p }, undefined, "aal2", "trabajos");
  const id = crypto.randomUUID();
  await trabajo("agregar", { id, tipo: "Ingreso", huella: "imagen ficticia" });
  const { revision } = await trabajo("guardar", { datos: {
    permiso: true, revisado: true, fecha: "2025-01-01", alcance: "Ensayo",
    titulo: "Ejemplo", servicio: "Reparación", sintoma: "Sin imagen",
    intervencion: "Prueba de video", resultado: "Se observa imagen",
    seleccion: [{ id, alt: "Imagen ficticia" }],
  } });
  await trabajo("publicar", { revision, archivos: [crypto.randomUUID()] });
  await assert.rejects(llamada(db, "archivarOrden", orden), { code: "P0001" });
  assert.ok((await trabajo("ver")).publicado);
  await trabajo("retirar");
  const guardado = await trabajo("ver");
  await llamada(db, "archivarOrden", orden);
  await assert.rejects(trabajo("ver"), { code: "P0002" });
  await assert.rejects(trabajo("borrar", { id }), { code: "P0002" });
  await llamada(db, "restaurarOrden", orden);
  assert.deepEqual(await trabajo("ver"), guardado);
  assert.equal(guardado.publicado, null);
});
