import assert from "node:assert/strict";
import test from "node:test";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { ejecutar, llamada, tecnico } from "../src/server/local.mjs";

// Ensayo sin conexiones externas. La secuencia reproduce una instalación que
// ya recibió la 013 y el invitado, pero todavía usa la recepción original.
async function migrar(db, numeros) {
  const archivos = await readdir("supabase/migrations");
  for (const numero of numeros) {
    const nombres = archivos.filter(n => n.startsWith(String(numero).padStart(3, "0") + "_"));
    assert.equal(nombres.length, 1);
    const sql = await readFile("supabase/migrations/" + nombres[0], "utf8");
    await db.transaction(tx => tx.exec(sql));
  }
}

const ingreso = equipo => ({
  intento: crypto.randomUUID(), cliente: "Homónimo de prueba", equipo, falla: "Sin imagen",
  accesorios: "Cable", costo: "0", preservar: "Detalle privado",
});

test("Copia restaurada · 009 + 013 con invitado → 011, 012 y 014 → 016 sin 015", async t => {
  const invitado = crypto.randomUUID();
  const correo = id => id === tecnico ? "titular@example.invalid" : "invitado@example.invalid";
  const consultar = (db, id) => (accion, datos = {}) => ejecutar(db, async tx => {
    const claims = {
      sub: id, email: correo(id), aal: "aal1",
      amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
    };
    await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)]);
    return (await tx.query("select public.taller($1,$2::jsonb) as r", [accion, datos])).rows[0].r;
  }, id);

  const origen = new PGlite();
  const primera = ingreso("PC A");
  const borrador = ingreso("PC pendiente");
  let copia, cerrada, asignada, anterior, comprobante;
  try {
    await origen.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create function auth.jwt() returns jsonb language sql stable as $$
        select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
      create function auth.uid() returns uuid language sql stable as $$
        select (auth.jwt()->>'sub')::uuid $$;
      grant usage on schema auth to authenticated,anon;
      create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz,
        phone text, deleted_at timestamptz, invited_at timestamptz, confirmation_sent_at timestamptz,
        is_anonymous boolean default false);
    `);
    for (const id of [tecnico, invitado])
      await origen.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [id, correo(id)]);
    await migrar(origen, [1]);
    await origen.query("insert into taller_privado.tecnicos values($1,'Titular ficticio',true)", [tecnico]);
    await migrar(origen, [2, 3, 4, 5, 6, 7, 8, 9, 13]);
    await origen.query(`update taller_privado.tecnicos
      set correo_ingreso=$1, clave_desde=now()-interval '1 day' where id=$2`, [correo(tecnico), tecnico]);
    await origen.exec(await readFile("supabase/opcionales/invitado.sql", "utf8"));
    await origen.query("select taller_privado.alta_invitado($1)", [invitado]);
    const admin = consultar(origen, tecnico);
    cerrada = await admin("recibir", primera);
    await admin("estado", { ...cerrada, estado: "Entregado", diagnostico: "Anterior A" });
    asignada = await admin("recibir", ingreso("PC B"));
    await admin("asignar", { ...asignada, anterior: tecnico, tecnico: invitado });
    await admin("estado", { ...asignada, estado: "Diagnóstico", diagnostico: "Anterior B" });
    await admin("borrador", borrador);
    comprobante = (await admin("ficha", cerrada)).constancia;
    anterior = await admin("ficha", asignada);
    assert.equal(anterior.revisionEstado, undefined);
    copia = await origen.dumpDataDir("gzip");
  } finally {
    await origen.close();
  }

  const db = new PGlite({ loadDataDir: copia });
  t.after(() => db.close());
  const titular = consultar(db, tecnico);
  const operador = consultar(db, invitado);
  assert.deepEqual(await titular("ficha", asignada), anterior);
  await migrar(db, [11, 12, 14]);
  const inicio = await titular("hoy", { seccion: "inicio" });
  assert.deepEqual(inicio.borradores, [borrador]);
  assert.deepEqual(inicio.ordenes.map(o => o.id), [asignada.id]);
  assert.deepEqual(inicio.clientes, []);
  assert.equal(inicio.cerradas[tecnico], 1);
  const archivo = await titular("hoy", { seccion: "cerradas", consulta: "#" + comprobante.folio });
  assert.deepEqual(archivo.filas.map(o => o.id), [cerrada.id]);
  // Reimpresión lógica con el mismo documento y sin reconstruir su contenido.
  assert.deepEqual((await titular("ficha", cerrada)).constancia, comprobante);
  assert.deepEqual(await titular("recibir", primera), { historica: comprobante.folio });
  const clientes = await titular("hoy", { seccion: "clientes", consulta: primera.cliente });
  assert.equal(clientes.filas.length, 2);
  const cliente = clientes.filas.find(c => c.ultimoFolio === comprobante.folio);
  const historial = await titular("hoy", { seccion: "historial", consulta: cliente.id });
  assert.deepEqual(historial.filas.map(o => o.id), [cerrada.id]);

  const denegar = promesa => assert.rejects(promesa, { code: "42501" });
  await denegar(llamada(db, "ficha", asignada, null));
  await denegar(llamada(db, "ficha", asignada, crypto.randomUUID()));
  await denegar(operador("ficha", cerrada));
  await denegar(operador("archivar", { id: cliente.id }));
  await denegar(operador("hoy", { seccion: "historial", consulta: cliente.id }));
  const propias = await operador("hoy", { seccion: "inicio" });
  assert.deepEqual(propias.ordenes.map(o => o.id), [asignada.id]);
  assert.deepEqual(propias.borradores, []);
  assert.deepEqual(propias.cerradas, {});

  const ficha = await operador("ficha", asignada);
  assert.deepEqual(ficha, { ...anterior, revisionEstado: 0 });
  const cambio = {
    ...asignada, estado: "Pruebas", diagnostico: "Resultado nuevo",
    intento: crypto.randomUUID(), revisionEstado: ficha.revisionEstado,
  };
  await assert.rejects(titular("estado", { ...asignada, estado: "Listo" }), { code: "PT409" });
  await operador("estado", cambio);
  await operador("estado", cambio);
  await assert.rejects(titular("estado", {
    ...cambio, intento: crypto.randomUUID(), diagnostico: "Edición desactualizada",
  }), { code: "PT409" });
  const final = await titular("ficha", asignada);
  assert.equal(final.diagnostico, cambio.diagnostico);
  assert.equal(final.eventos.length, anterior.eventos.length + 1);
  assert.equal(final.revisionEstado, 1);
  assert.deepEqual(final.constancia, anterior.constancia);
  const antes016 = await titular("hoy", { seccion: "inicio" });
  await migrar(db, [16]);
  assert.deepEqual(await titular("hoy", { seccion: "inicio" }), antes016);
  assert.deepEqual(await titular("ficha", asignada), final);
  assert.deepEqual((await titular("ficha", cerrada)).constancia, comprobante);
  assert.deepEqual(await operador("ficha", asignada), final);
  await denegar(operador("ficha", cerrada));
  await denegar(operador("hoy", { seccion: "clientes" }));
  await denegar(llamada(db, "ficha", asignada, null));

  const consulta = (id, sql, args = []) => ejecutar(db, tx => tx.query(sql, args), id);
  for (const id of [null, tecnico, invitado])
    await denegar(consulta(id, "select * from taller_privado.intentos_ingreso"));
  await denegar(consulta(null, "select public.liberar_ingreso(null)"));
  const reservar = async cuenta => (await consulta(null,
    "select public.reservar_ingreso($1) r", [cuenta])).rows[0].r;
  const liberar = (id, ticket) => consulta(id, "select public.liberar_ingreso($1)", [ticket]);
  const tickets = {};
  for (const cuenta of ["titular", "invitado"]) {
    tickets[cuenta] = (await reservar(cuenta)).ticket;
    assert.ok(tickets[cuenta]);
    assert.equal((await reservar(cuenta)).ultimo, false);
    assert.equal((await reservar(cuenta)).ultimo, true);
    assert.ok((await reservar(cuenta)).espera > 0);
  }
  await liberar(invitado, tickets.titular);
  assert.ok((await reservar("titular")).espera > 0);
  await liberar(tecnico, tickets.titular);
  assert.equal((await reservar("titular")).ultimo, false);
  assert.ok((await reservar("invitado")).espera > 0);
  await liberar(invitado, tickets.invitado);
  assert.equal((await reservar("invitado")).ultimo, false);

  const nueva = await titular("recibir", borrador);
  assert.equal((await titular("ficha", nueva)).constancia.folio, anterior.constancia.folio + 1);

  await t.test("017 sin 015 protege el archivo del titular y conserva el historial anterior", async () => {
    await migrar(db, [17]);
    const papelera = { seccion: "papeleraOrdenes" };
    await denegar(operador("archivarOrden", asignada));
    await titular("archivarOrden", asignada);
    await denegar(operador("ficha", asignada));
    await denegar(operador("hoy", papelera));
    await denegar(operador("restaurarOrden", asignada));
    assert.deepEqual((await titular("hoy", papelera)).filas.map(o => o.id), [asignada.id]);
    await titular("restaurarOrden", asignada);
    assert.deepEqual(await operador("ficha", asignada), final);
    assert.deepEqual((await titular("ficha", cerrada)).constancia, comprobante);
  });

  // La publicación de seguridad puede excluir la 015. La demo sí la incluye.
  const incluye015 = (await readdir("supabase/migrations")).some(n => n.startsWith("015_"));
  await t.test("015 posterior conserva folios, borradores y reservas de acceso", { skip: !incluye015 }, async () => {
    const pendiente = ingreso("Equipo de la versión anterior");
    await titular("borrador", pendiente);
    await migrar(db, [15]);
    const [actual] = (await titular("hoy", { seccion: "inicio" })).borradores;
    assert.deepEqual(actual, { ...pendiente, revisionBorrador: 1, fechaBorrador: actual.fechaBorrador });
    assert.ok(Date.parse(actual.fechaBorrador));
    await assert.rejects(titular("recibir", pendiente), { code: "PT409" });
    await denegar(operador("borrador", actual));
    assert.deepEqual((await operador("hoy", { seccion: "inicio" })).borradores, []);
    assert.deepEqual(await titular("recibir", borrador), nueva);
    const confirmada = await titular("recibir", actual);
    assert.equal((await titular("ficha", confirmada)).constancia.folio, anterior.constancia.folio + 2);
    assert.deepEqual(await operador("ficha", asignada), final);
    await denegar(operador("ficha", cerrada));
    assert.equal((await reservar("titular")).ultimo, false);
    assert.equal((await reservar("titular")).ultimo, true);
    await db.exec(await readFile("supabase/opcionales/administracion_delegada.sql","utf8"));
    assert.equal((await titular("sesion")).administrador,true);
    await denegar(operador("ficha",cerrada));
    await db.query("update taller_privado.tecnicos set delegada_desde=now()-interval '1 minute' where id=$1",[invitado]);
    assert.equal((await operador("sesion")).adminDelegado,true);
    assert.deepEqual((await operador("ficha",cerrada)).constancia,comprobante);
    const recibida = await operador("recibir",ingreso("PC de prueba"));
    assert.equal((await titular("ficha",recibida)).constancia.folio,anterior.constancia.folio+3);
  });
});
