import assert from "node:assert/strict";
import { iniciar, llamada, tecnico } from "../src/server/local.mjs";

// Base nueva en memoria. La primera orden usa el flujo completo de recepción.
// Conservamos 20 pendientes y agregamos historial, dos equipos por cliente.
const db = await iniciar();
async function medir(parametros) {
  await llamada(db, "hoy", parametros);
  const tiempos = [];
  let bytes, lista;
  for (let i = 0; i < 3; i++) {
    const inicio = performance.now();
    lista = await llamada(db, "hoy", parametros);
    const json = JSON.stringify(lista);
    tiempos.push(performance.now() - inicio);
    bytes = Buffer.byteLength(json);
    assert.ok(!json.includes("EXCLUIR"), "El listado incluyó el diagnóstico privado");
  }
  const mediana = tiempos.sort((a, b) => a - b)[1];
  return { lista, bytes, resultado: `${bytes} bytes, ${mediana.toFixed(1)} ms` };
}
try {
  const primeraOrden = await llamada(db, "recibir", {
    cliente: "Cliente ficticio 1", telefono: "00000000", equipo: "PC de prueba 1",
    intento: crypto.randomUUID(), falla: "Prueba de volumen",
  });
  const { constancia } = await llamada(db, "ficha", primeraOrden);
  await llamada(db, "estado", {
    ...primeraOrden, estado: "Entregado", revisionEstado: 0, intento: crypto.randomUUID(),
  });
  const { id: clienteId } = (await llamada(db, "hoy")).clientes[0];
  await llamada(db, "recibir", {
    clienteId, cliente: "Cliente ficticio 1", equipo: "PC de prueba 2",
    intento: crypto.randomUUID(), falla: "Prueba de volumen",
  });
  let anteriores = 2;
  for (const total of [100, 1000, 5000, 10000]) {
    await db.query(`
      with clientes as (
        insert into taller_privado.clientes(nombre, telefono)
        select 'Cliente ficticio ' || n, '00000000'
        from generate_series($1::int, $2::int) n returning id
      ), equipos as (
        insert into taller_privado.equipos(cliente, detalle)
        select id, 'PC de prueba ' || i from clientes cross join generate_series(1, 2) i
        returning id
      )
      insert into taller_privado.ordenes(intento, equipo, falla, estado, tecnico, diagnostico)
      select gen_random_uuid(), id, 'Prueba de volumen',
             case when $1::int = 2 and row_number() over () <= 19 then 'Recibido' else 'Entregado' end,
             $3::uuid, 'EXCLUIR'
      from equipos`, [anteriores / 2 + 1, total / 2, tecnico]);
    anteriores = total;
    await db.exec("analyze taller_privado.clientes, taller_privado.equipos, taller_privado.ordenes");
    const anterior = await medir({});
    assert.equal(anterior.lista.clientes.length, total / 2);
    assert.equal(new Set(anterior.lista.ordenes.map(o => o.folio)).size, total);
    const actual = await medir({ seccion: "inicio" });
    assert.equal(actual.lista.clientes.length, 0);
    assert.equal(actual.lista.ordenes.length, 20);
    assert.equal(actual.lista.cerradas[tecnico], total - 20);
    assert.ok(actual.bytes < 10000, "La descarga inicial creció con el archivo");
    const primera = await llamada(db, "hoy", { seccion: "cerradas" });
    assert.equal(primera.filas.length, 50);
    assert.equal(primera.filas[0].folio, total);
    const archivo = await llamada(db, "hoy", { seccion:"cerradas", consulta:"#1" });
    assert.equal(archivo.filas.length, 1);
    const ficha = await llamada(db, "ficha", { id: archivo.filas[0].id });
    assert.deepEqual(ficha.constancia, constancia);
    console.log(`${total} órdenes · anterior ${anterior.resultado} · inicio ${actual.resultado}`);
  }
} finally {
  await db.close();
}
