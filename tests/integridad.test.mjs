import assert from "node:assert/strict";
import test from "node:test";
import { ejecutar, iniciar, llamada } from "../src/server/local.mjs";

const ingreso = () => ({
  intento: crypto.randomUUID(), cliente: "Homónimo ficticio", equipo: "PC de ensayo",
  telefono: "00000000", falla: "Solo diagnóstico", preservar: "Dato privado ficticio",
});
async function ensayo(t, equipo = false) {
  const db = await iniciar(undefined, equipo);
  t.after(() => db.close());
  return (accion, datos, uid, funcion) => llamada(db, accion, datos, uid, "aal2", funcion);
}

test("Historial por identidad, paginación, archivo reversible y permisos", async t => {
  const api = await ensayo(t, true);
  const pagina = (seccion, consulta = "", cursor) => api("hoy", { seccion, consulta, cursor });
  const uno = await api("recibir", ingreso());
  const [{ id }] = (await pagina("clientes")).filas;
  const dos = await api("recibir", ingreso());
  const otro = (await pagina("clientes")).filas.find(c => c.id !== id);
  await api("estado", { ...uno, estado: "Entregado", revisionEstado: 0, intento: crypto.randomUUID() });
  const primera = await api("ficha", uno);
  for (let i = 0; i < 50; i++) await api("recibir", { ...ingreso(), clienteId: id });
  const a = await pagina("historial", id);
  const b = await pagina("historial", id, a.siguiente);
  assert.equal(a.filas.length, 50);
  assert.equal(b.siguiente, null);
  assert.deepEqual(b.filas.map(o => o.id), [uno.id]);
  assert.equal(b.filas[0].estado, "Entregado");
  assert.equal(new Set([...a.filas, ...b.filas].map(o => o.id)).size, 51);
  assert.ok(a.filas.every(o => o.id !== dos.id));
  assert.deepEqual((await pagina("historial", otro.id)).filas.map(o => o.id), [dos.id]);
  assert.ok(!JSON.stringify(a).includes("Dato privado ficticio"));

  await api("archivar", { id });
  for (const seccion of ["clientes", "sugerencias"])
    assert.deepEqual((await pagina(seccion, "homonimo")).filas.map(c => c.id), [otro.id]);
  assert.deepEqual((await pagina("archivados")).filas.map(c => c.id), [id]);
  assert.deepEqual(await api("ficha", uno), primera);
  await api("restaurarCliente", { id });
  assert.equal((await pagina("archivados")).filas.length, 0);
  assert.equal((await pagina("clientes")).filas.length, 2);

  const uid = crypto.randomUUID();
  await api("altaTecnico", { uid, nombre: "Técnico de ensayo" });
  await api("asignar", { ...uno, tecnico: uid, anterior: null });
  assert.equal((await api("ficha", uno, uid)).id, uno.id);
  for (const actor of [null, uid]) {
    for (const accion of ["archivar", "restaurarCliente", "eliminarBorrador", "corregirIngreso"])
      await assert.rejects(api(accion, { id }, actor), { code: "42501" });
    for (const seccion of ["historial", "archivados"])
      await assert.rejects(api("hoy", { seccion, consulta: id }, actor), { code: "42501" });
    await assert.rejects(api("ficha", dos, actor), { code: "42501" });
  }
});

test("La asignación autoriza seguimiento sin permitir cambiar el ingreso original", async t => {
  const db = await iniciar(undefined, true);
  t.after(() => db.close());
  const uid = crypto.randomUUID();
  await llamada(db, "altaTecnico", { uid, nombre: "Operador de prueba" });
  const orden = await llamada(db, "recibir", ingreso());
  await llamada(db, "asignar", { ...orden, tecnico: uid, anterior: null });
  await llamada(db, "estado", {
    ...orden, estado: "Diagnóstico", revisionEstado: 0, intento: crypto.randomUUID(),
  }, uid);
  await assert.rejects(ejecutar(db, tx => tx.query(
    "update taller_privado.ordenes set accesorios='Cable' where id=$1", [orden.id],
  ), uid), { code: "42501" });
  assert.equal((await llamada(db, "ficha", orden, uid)).estado, "Diagnóstico");
});

test("Borrar un borrador exige la versión mostrada y no afecta a otro con igual nombre", async t => {
  const api = await ensayo(t);
  const original = ingreso(), otro = ingreso();
  const { intento } = original;
  const inicio = () => api("hoy", { seccion: "inicio" });
  for (const datos of [original, otro]) await api("borrador", datos);
  const previos = (await inicio()).borradores;
  const anterior = previos.find(b => b.intento === intento);
  await api("borrador", { ...anterior, accesorios: "Cable" });
  await assert.rejects(api("eliminarBorrador", { intento, original: anterior }), { code: "PT409" });
  const cambiado = (await inicio()).borradores.find(b => b.intento === intento);
  assert.equal((await inicio()).borradores.length, 2);
  await api("eliminarBorrador", { intento, original: cambiado });
  assert.deepEqual((await inicio()).borradores, previos.filter(b => b.intento === otro.intento));
  assert.deepEqual((await inicio()).ordenes, []);
});

test("Una corrección explícita conserva el folio, la primera constancia y el historial", async t => {
  const api = await ensayo(t);
  const original = ingreso();
  const orden = await api("recibir", original);
  const ficha = () => api("ficha", orden);
  const { constancia } = await ficha();
  assert.deepEqual(await api("recibir", original), orden);
  const nuevo = { ...original, accesorios: "Cable HDMI", costo: "0" };
  const pendiente = await api("recibir", nuevo);
  assert.equal(pendiente.conflicto, true);
  assert.deepEqual(pendiente.guardada, constancia);
  const correccion = { ...nuevo, versionIngreso: 1 };
  for (const campo of ["cliente", "equipo", "telefono", "preservar"])
    assert.ok((await api("corregirIngreso", { ...correccion, [campo]: "Otro" })).conflicto);
  assert.deepEqual(await api("corregirIngreso", correccion), orden);
  assert.deepEqual(await api("corregirIngreso", correccion), orden);
  assert.ok((await api("corregirIngreso", { ...correccion, accesorios: "Otro cable" })).conflicto);
  const actual = await ficha();
  assert.equal(actual.constancia.folio, constancia.folio);
  assert.equal(actual.constancia.version, 2);
  assert.equal(actual.constancia.accesorios, nuevo.accesorios);
  assert.equal(actual.constancia.costo, 0);
  assert.deepEqual(actual.versionesIngreso, [actual.constancia, constancia]);
  assert.ok(!JSON.stringify(actual.versionesIngreso).includes(original.preservar));
  assert.equal(actual.eventos.length, 2);
  assert.equal((await api("hoy", { seccion: "inicio" })).ordenes.length, 1);
  await api("estado", { ...orden, estado: "Entregado", revisionEstado: 0, intento: crypto.randomUUID() });
  assert.ok((await api("corregirIngreso", { ...original, versionIngreso: 2 })).conflicto);
  assert.deepEqual((await ficha()).constancia, actual.constancia);
});

test("Una recepción anterior al control de versiones se recupera por folio sin duplicarla", async t => {
  const db = await iniciar();
  t.after(() => db.close());
  const datos = ingreso();
  const orden = await llamada(db, "recibir", datos);
  const antes = await llamada(db, "ficha", orden);
  await db.query("update taller_privado.constancias set huella_ingreso=null where orden=$1", [orden.id]);
  assert.deepEqual(await llamada(db, "recibir", datos), { historica: antes.constancia.folio });
  assert.deepEqual(await llamada(db, "ficha", orden), antes);
});

test("Un trabajo modificado en otra pantalla rechaza guardado y publicación viejos", async t => {
  const api = await ensayo(t);
  const { id: orden } = await api("recibir", ingreso());
  const trabajo = (accion, p) => api(accion, { orden, ...p }, undefined, "trabajos");
  const id = crypto.randomUUID();
  await trabajo("agregar", { id, tipo: "Ingreso", huella: "foto ficticia" });
  const datos = {
    permiso: true, revisado: true, fecha: "2025-01-01", alcance: "Prueba local",
    titulo: "Primero", servicio: "Reparación", sintoma: "Sin imagen",
    intervencion: "Prueba de video", resultado: "Se observa imagen",
    seleccion: [{ id, alt: "Imagen ficticia", recorte: [0, 0, 100, 100] }],
  };
  await trabajo("guardar", { datos });
  const { revision } = await trabajo("ver");
  await trabajo("guardar", { revision, datos: { ...datos, titulo: "Segundo" } });
  await assert.rejects(trabajo("guardar", { revision, datos }), { code: "PT409" });
  await assert.rejects(trabajo("guardar", { datos }), { code: "PT409" });
  const archivos = [crypto.randomUUID()];
  await assert.rejects(trabajo("publicar", { revision, archivos }));
  const nuevo = await trabajo("ver");
  assert.equal(nuevo.publicado, null);
  assert.equal(nuevo.borrador.titulo, "Segundo");
  await trabajo("publicar", { revision: nuevo.revision, archivos });
  assert.ok((await trabajo("ver")).publicado);
});
