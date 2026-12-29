import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { iniciar, llamada, ejecutar, tecnico } from "../src/server/local.mjs";
import { crearPases } from "../src/server/pases.js";
import { limpiar, publicable } from "../src/server/imagenes.js";

test("Vencimiento de la URL privada a los cinco minutos", () => {
  let tiempo = 10;
  const sesion = crypto.randomUUID();
  const pases = crearPases(sesion, () => tiempo);
  const ticket = pases.emitir("orden", "imagen");
  assert.equal(crearPases(sesion, () => tiempo).leer(ticket).id, "imagen");
  assert.equal(crearPases(crypto.randomUUID(), () => tiempo).leer(ticket), undefined);
  assert.equal(pases.leer(ticket.slice(0, -2) + "!!"), undefined);
  tiempo += 300000;
  assert.equal(pases.leer(ticket), undefined);
});

test("No se proyectan campos privados ni se admiten contactos en los textos publicados", () => {
  const foto = { id: crypto.randomUUID(), recorte: [0, 0, 100, 100], alt: "PC de prueba" };
  const datos = {
    titulo: "Caso ficticio",
    servicio: "Reparación",
    sintoma: "Se apaga",
    intervencion: "Cambio",
    resultado: "Funciona",
    fecha: "2025-01-01",
    permiso: true,
    revisado: true,
    alcance: "Prueba",
    telefono: "00000000000",
    seleccion: [foto],
  };
  assert.equal(limpiar(datos).telefono, undefined);
  assert.ok(publicable(limpiar(datos)));
  assert.ok(!publicable(limpiar({ ...datos, titulo: "Llamá al 000 000 000" })));
  assert.equal(limpiar({ ...datos, seleccion: [{ ...foto, recorte: [1, 0, 100, 100] }] }), null);
});

test("Informes de diagnóstico separados, privados, versionados y sin duplicados", async (t) => {
  const db = await iniciar();
  t.after(() => db.close());
  const ingreso = {
    cliente: "Ejemplo ficticio",
    equipo: "PC de prueba",
    falla: "Solo diagnóstico",
    preservar: "INTERNO",
    telefono: "00000000",
    intento: crypto.randomUUID(),
  };
  const { id } = await llamada(db, "recibir", ingreso);
  await llamada(db, "estado", { id, diagnostico: "INTERNO", estado: "Diagnóstico", revisionEstado: 0, intento: crypto.randomUUID() });
  const antes = await llamada(db, "ficha", { id });
  const rpc = (accion, p = {}, uid = tecnico, aal = "aal2") =>
    llamada(db, accion, { id, ...p }, uid, aal, "informes");
  const datos = {
    pruebas: "Encendido",
    resultado: "",
    recomendacion: "",
    revision: 0,
    intento: crypto.randomUUID(),
    diagnostico: "INTERNO",
    cliente: "No reemplazar",
  };
  const otro = crypto.randomUUID();
  for (const accion of ["verInforme", "guardarInforme", "emitirInforme"]) {
    await assert.rejects(rpc(accion, datos, null), { code: "42501" });
    await assert.rejects(rpc(accion, datos, otro), { code: "42501" });
    await assert.rejects(rpc(accion, datos, tecnico, "aal1"), { code: "42501" });
  }
  await assert.rejects(rpc("emitirInforme", { ...datos, resultado: " \n " }));
  const borrador = await rpc("guardarInforme", datos);
  assert.equal(borrador.borrador.pruebas, "Encendido");
  assert.equal(borrador.versiones.length, 0);
  assert.deepEqual(await rpc("guardarInforme", datos), borrador);
  const completo = { ...datos, resultado: "Falso contacto", intento: crypto.randomUUID(), revision: 1 };
  const emitir = () => rpc("emitirInforme", completo);
  const [a, b] = await Promise.all([emitir(), emitir()]);
  assert.deepEqual(a, b);
  assert.equal(a.borrador, null);
  assert.equal(a.versiones.length, 1);
  assert.equal(a.cabecera.cliente, ingreso.cliente);
  assert.doesNotMatch(JSON.stringify(a), /INTERNO|00000000|Solo diagnóstico|No reemplazar/);
  await assert.rejects(rpc("emitirInforme", { ...completo, resultado: "Otra cosa" }));
  await assert.rejects(rpc("guardarInforme", { ...completo, intento: crypto.randomUUID() }), {
    code: "PT409",
  });
  const nuevo = await rpc("emitirInforme", {
    ...completo,
    resultado: "Corrección",
    intento: crypto.randomUUID(),
    revision: 2,
  });
  assert.equal(nuevo.versiones[0].version, 2);
  assert.deepEqual(nuevo.versiones[1], a.versiones[0]);
  assert.deepEqual(await rpc("verInforme"), nuevo);
  assert.deepEqual(await llamada(db, "ficha", { id }), antes);
  assert.deepEqual(
    (await ejecutar(db, (tx) => tx.query("select * from taller_privado.informes"), otro)).rows,
    [],
  );
  await assert.rejects(ejecutar(db, (tx) => tx.query("delete from taller_privado.informes")));
  const segunda = await llamada(db, "recibir", { ...ingreso, intento: crypto.randomUUID() });
  assert.equal((await rpc("verInforme", segunda)).versiones.length, 0);
});

test("Equipo · alta restringida, reparto, historial, pausa y acceso por orden", async (t) => {
  const db = await iniciar(undefined, true);
  t.after(() => db.close());
  const uno = crypto.randomUUID(),
    dos = crypto.randomUUID();
  const alta = { nombre: "Técnico A", uid: uno, administrador: true };
  const admin = (accion, p) => llamada(db, accion, p);
  const operar = (accion, p, fn = "taller", actor = uno) => llamada(db, accion, p, actor, "aal2", fn);
  const denegar = (promesa) => assert.rejects(promesa, { code: "42501" });
  const filas = async (tabla) =>
    (await ejecutar(db, (tx) => tx.query("select * from taller_privado." + tabla), uno)).rows;
  for (const actor of [null, uno]) await denegar(operar("altaTecnico", alta, "taller", actor));
  await denegar(llamada(db, "altaTecnico", alta, tecnico, "aal1"));
  await admin("altaTecnico", alta);
  await admin("altaTecnico", { nombre: "Técnico B", uid: dos });
  await assert.rejects(admin("altaTecnico", { nombre: "técnico a", uid: crypto.randomUUID() }), {
    code: "PT409",
  });
  await denegar(admin("habilitarTecnico", { id: tecnico, habilitado: false }));
  assert.equal((await operar("sesion")).administrador, false);
  await denegar(operar("altaTecnico", { nombre: "Otra cuenta", uid: crypto.randomUUID() }));
  await denegar(operar("equipos", { clienteId: crypto.randomUUID() }, "equipos_cliente"));
  await denegar(operar("habilitarTecnico", { id: dos, habilitado: false }));
  await denegar(llamada(db, "hoy", {}, uno, "aal1"));
  const ingreso = {
    cliente: "Persona ficticia",
    equipo: "PC de muestra",
    falla: "Sin imagen",
    intento: crypto.randomUUID(),
  };
  await denegar(operar("recibir", ingreso));
  await admin("borrador", { intento: crypto.randomUUID(), cliente: "No mostrar" });
  const a = await admin("recibir", ingreso);
  const b = await admin("recibir", {
    ...ingreso,
    intento: crypto.randomUUID(),
    cliente: "Otro cliente",
  });
  await operar(
    "emitirInforme",
    {
      ...b,
      revision: 0,
      intento: crypto.randomUUID(),
      pruebas: "",
      resultado: "Privado B",
      recomendacion: "",
    },
    "informes",
    tecnico,
  );
  await llamada(
    db,
    "agregar",
    { orden: b.id, id: crypto.randomUUID(), tipo: "Ingreso", huella: "archivo" },
    tecnico,
    "aal2",
    "trabajos",
  );
  const asignar = { ...a, tecnico: uno, anterior: null };
  await denegar(operar("asignar", asignar));
  await admin("asignar", asignar);
  await admin("asignar", asignar);
  await assert.rejects(admin("asignar", { ...asignar, tecnico: dos }), { code: "PT409" });
  await admin("asignar", { ...b, tecnico: dos, anterior: null });
  const lista = await operar("hoy");
  assert.deepEqual(
    lista.ordenes.map((o) => o.id),
    [a.id],
  );
  assert.deepEqual(lista.clientes, []);
  assert.deepEqual(lista.borradores, []);
  assert.equal((await operar("ficha", a)).eventos.length, 2);
  await denegar(operar("ficha", b));
  await denegar(operar("estado", { ...b, estado: "Listo" }));
  await assert.rejects(operar("verInforme", b, "informes"));
  await assert.rejects(operar("ver", { orden: b.id }, "trabajos"));
  for (const accion of ["publicar", "retirar", "borrar", "purgas"])
    await denegar(operar(accion, { orden: a.id }, "trabajos"));
  await operar(
    "guardar",
    { orden: a.id, datos: { seleccion: [], permiso: true, revisado: true } },
    "trabajos",
  );
  assert.equal((await operar("ver", { orden: a.id }, "trabajos")).borrador.permiso, false);
  for (const tabla of ["ordenes", "clientes", "equipos", "constancias"])
    assert.equal((await filas(tabla)).length, 1);
  for (const tabla of ["informes", "fotos", "borradores"]) assert.equal((await filas(tabla)).length, 0);
  await denegar(
    ejecutar(
      db,
      (tx) => tx.query("update taller_privado.ordenes set tecnico=$1 where id=$2", [dos, a.id]),
      uno,
    ),
  );
  await operar("estado", { ...a, estado: "Pruebas", revisionEstado: 0, intento: crypto.randomUUID() });
  await operar(
    "emitirInforme",
    {
      ...a,
      revision: 0,
      intento: crypto.randomUUID(),
      pruebas: "",
      resultado: "Resultado A",
      recomendacion: "",
    },
    "informes",
  );
  await admin("asignar", { ...a, anterior: uno, tecnico: dos });
  await denegar(operar("ficha", a));
  await assert.rejects(operar("verInforme", a, "informes"));
  assert.equal((await operar("verInforme", a, "informes", dos)).versiones.length, 1);
  await admin("estado", { ...b, estado: "Entregado", revisionEstado: 0, intento: crypto.randomUUID() });
  await admin("habilitarTecnico", { id: dos, habilitado: false });
  await denegar(operar("hoy", {}, "taller", dos));
  const final = await admin("ficha", a);
  assert.equal(final.tecnico, null);
  assert.equal(final.estado, "Pruebas");
  assert.ok(final.eventos.some((e) => e.estado === "Pruebas" && e.responsable === "Técnico A"));
  assert.ok(final.eventos.some((e) => e.motivo?.includes("Técnico A → Técnico B")));
  assert.equal((await admin("ficha", b)).tecnico, dos);
  await assert.rejects(admin("asignar", { ...a, anterior: null, tecnico: dos }));
  await admin("habilitarTecnico", { id: dos, habilitado: true });
  assert.deepEqual(
    (await operar("hoy", {}, "taller", dos)).ordenes.map((o) => o.id),
    [b.id],
  );
  // Simular sólo la clave primaria de Auth para probar el vínculo de producción.
  await db.exec(
    "create table auth.users(id uuid primary key); insert into auth.users select id from taller_privado.tecnicos",
  );
  await db.exec(await readFile("supabase/migrations/006_cuentas.sql", "utf8"));
  const tercero = { uid: crypto.randomUUID(), nombre: "Técnico C" };
  await assert.rejects(admin("altaTecnico", tercero), { code: "23503" });
  await db.query("insert into auth.users values ($1)", [tercero.uid]);
  await admin("altaTecnico", tercero);
  await assert.rejects(db.query("delete from auth.users where id=$1", [tercero.uid]), { code: "23001" });
  // El cierre de producción se aplica incluso si ya había técnicos habilitados.
  await db.exec(await readFile("supabase/migrations/007_solo_titular.sql", "utf8"));
  for (const actor of [uno, dos, tercero.uid, null]) {
    await denegar(operar("sesion", {}, "taller", actor));
    await denegar(operar("hoy", {}, "taller", actor));
    await denegar(operar("verInforme", b, "informes", actor));
    await denegar(operar("ver", { orden: b.id }, "trabajos", actor));
  }
  await denegar(llamada(db, "sesion", {}, tecnico, "aal1"));
  assert.deepEqual(await admin("sesion"), {
    id: tecnico,
    nombre: "Técnico de prueba",
    administrador: true,
  });
  assert.deepEqual(
    (await ejecutar(db, (tx) => tx.query("select * from taller_privado.ordenes"), dos)).rows,
    [],
  );
  await denegar(admin("habilitarTecnico", { id: uno, habilitado: false }));
  await denegar(admin("asignar", { ...a, anterior: null, tecnico: uno }));
  const nueva = await admin("recibir", { ...ingreso, intento: crypto.randomUUID() });
  assert.equal((await admin("ficha", nueva)).tecnico, tecnico);
});

test("Recepción, permisos y transacciones reales en PostgreSQL", async (t) => {
  const db = await iniciar();
  t.after(() => db.close());
  const otro = crypto.randomUUID();
  await assert.rejects(llamada(db, "hoy", {}, null), { code: "42501" });
  await assert.rejects(llamada(db, "hoy", {}, otro), { code: "42501" });
  await assert.rejects(llamada(db, "hoy", {}, tecnico, "aal1"), { code: "42501" });
  const p = {
    intento: crypto.randomUUID(),
    cliente: "Cliente de prueba",
    equipo: "PC Gris",
    falla: "Se apaga",
    preservar: "privado",
    costo: "0",
  };
  await llamada(db, "borrador", { intento: p.intento });
  const edicion = { ...p, revisionBorrador: (await llamada(db, "hoy")).borradores[0].revisionBorrador };
  await assert.rejects(llamada(db, "recibir", { ...edicion, falla: " " }));
  assert.equal((await llamada(db, "hoy")).clientes.length, 0);
  const [a, b] = await Promise.all([llamada(db, "recibir", edicion), llamada(db, "recibir", edicion)]);
  assert.equal(a.id, b.id);
  const hoy = await llamada(db, "hoy");
  assert.equal(hoy.ordenes.length, 1);
  assert.equal(hoy.borradores.length, 0);
  const ficha = await llamada(db, "ficha", a);
  assert.equal(ficha.constancia.costo, 0);
  assert.ok(!JSON.stringify(ficha.constancia).includes("privado"));
  const seguimiento = { ...a, revisionEstado: ficha.revisionEstado, intento: crypto.randomUUID() };
  await assert.rejects(llamada(db, "estado", { ...seguimiento, estado: "Cancelado" }), { code: "23514" });
  await llamada(db, "estado", { ...seguimiento, estado: "Listo", diagnostico: "prueba" });
  assert.deepEqual((await llamada(db, "ficha", a)).constancia, ficha.constancia);
  await llamada(db, "recibir", { ...p, intento: crypto.randomUUID(), clienteId: hoy.clientes[0].id });
  const c = await llamada(db, "recibir", {
    ...p,
    equipo: "PC de un homónimo",
    intento: crypto.randomUUID(),
    costo: "",
  });
  assert.equal((await llamada(db, "ficha", c)).constancia.costo, null);
  assert.equal((await llamada(db, "hoy")).clientes.length, 2);
  const anteriores = (uid = tecnico, aal = "aal2") =>
    llamada(db, "equipos", { clienteId: hoy.clientes[0].id }, uid, aal, "equipos_cliente");
  const equipos = await anteriores();
  assert.equal(equipos.length, 1);
  assert.deepEqual(Object.keys(equipos[0]).sort(), ["equipo", "folio"]);
  assert.equal(equipos[0].equipo, p.equipo);
  assert.ok(equipos[0].folio > ficha.constancia.folio);
  await assert.rejects(anteriores(null), { code: "42501" });
  await assert.rejects(anteriores(otro), { code: "42501" });
  await assert.rejects(anteriores(tecnico, "aal1"), { code: "42501" });
  assert.deepEqual(
    (await ejecutar(db, (tx) => tx.query("select * from taller_privado.ordenes"), otro)).rows,
    [],
  );
  await assert.rejects(ejecutar(db, (tx) => tx.query("delete from taller_privado.constancias")));
  const trabajos = (accion, p, uid = tecnico) =>
    llamada(db, accion, { ...p, orden: a.id }, uid, "aal2", "trabajos");
  await assert.rejects(trabajos("ver", {}, null), { code: "42501" });
  await assert.rejects(trabajos("ver", {}, otro), { code: "42501" });
  await trabajos("agregar", { id: crypto.randomUUID(), tipo: "Ingreso", huella: "ejemplo" });
  await trabajos("guardar", { datos: { permiso: false, seleccion: [] } });
  const { revision } = await trabajos("ver", {});
  await assert.rejects(trabajos("publicar", { revision, archivos: [] }));
  assert.deepEqual(
    (await ejecutar(db, (tx) => tx.query("select * from taller_privado.fotos"), otro)).rows,
    [],
  );
  assert.deepEqual(
    (await ejecutar(db, (tx) => tx.query("select public.galeria() as datos"), null)).rows[0].datos,
    [],
  );
});
