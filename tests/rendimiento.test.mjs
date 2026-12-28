import assert from "node:assert/strict";
import test from "node:test";
import { ejecutar, iniciar, llamada, tecnico } from "../src/server/local.mjs";

test("El listado respeta el método de ingreso del titular en cada consulta", async t => {
  const db = await iniciar();
  t.after(() => db.close());
  const orden = await llamada(db, "recibir", {
    cliente: "Ejemplo", equipo: "PC", falla: "Prueba", intento: crypto.randomUUID(),
  });
  const email = "ficticio@example.invalid";
  const consultar = (seccion, metodo, sub = tecnico) => ejecutar(db, async tx => {
    const claims = { sub, email, aal: "aal1", amr: [{ method: metodo }] };
    await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)]);
    return (await tx.query("select public.taller('hoy',$1::jsonb) as lista", [
      JSON.stringify({ seccion }),
    ])).rows[0].lista;
  });
  await assert.rejects(consultar("inicio", "otp"), { code: "42501" });
  await db.query("update taller_privado.tecnicos set correo_ingreso=$1 where id=$2", [email, tecnico]);
  assert.equal((await consultar("inicio", "otp")).ordenes[0].id, orden.id);
  assert.equal((await consultar("clientes", "magiclink")).filas.length, 1);
  for (const seccion of ["inicio", "clientes", "sugerencias", "cerradas"]) {
    await assert.rejects(consultar(seccion, "password"), { code: "42501" });
    await assert.rejects(consultar(seccion, "otp", crypto.randomUUID()), { code: "42501" });
    await assert.rejects(llamada(db, "hoy", { seccion }), { code: "42501" });
  }
});

test("Inicio liviano, directorio e historial por páginas sin omisiones", async t => {
  const db = await iniciar(undefined, true);
  t.after(() => db.close());
  const otro = crypto.randomUUID();
  const hoy = (p, uid) => llamada(db, "hoy", p, uid);
  await llamada(db, "altaTecnico", { uid: otro, nombre: "Operador ficticio" });
  // Nombres iguales y marcas de tiempo idénticas para comprobar los desempates.
  await db.query(`
    with c as (
      insert into taller_privado.clientes(nombre,telefono)
      select 'Ñandú ficticio', '+54 (11) 1000-1234' from generate_series(1, 104) returning id
    ), e as (
      insert into taller_privado.equipos(cliente,detalle)
      select id, 'PC Ágil' from c returning id
    )
    insert into taller_privado.ordenes(intento,equipo,falla,estado,tecnico,diagnostico,preservar)
    select gen_random_uuid(),id,'Prueba',case when i=1 then 'Listo' when i=2 then 'Cancelado' else 'Entregado' end,
           case when i<=3 then $1::uuid end,'EXCLUIR','EXCLUIR'
    from (select id,row_number() over() i from e) registros`, [otro]);
  const anterior = await hoy({});
  const inicio = await hoy({ seccion: "inicio" });
  assert.deepEqual(inicio.ordenes, anterior.ordenes.filter(o=>o.estado==="Listo"));
  assert.deepEqual(inicio.clientes, []);
  assert.deepEqual(inicio.cerradas, { [otro]: 2, sin: 101 });
  assert.deepEqual(inicio.tecnicos, anterior.tecnicos);
  assert.equal(inicio.yo, tecnico);
  async function recorrer(seccion, consulta, esperado) {
    const ids = [];
    let cursor;
    do {
      const pagina = await hoy({ seccion, consulta, cursor });
      assert.ok(pagina.filas.length <= 50);
      assert.ok(!JSON.stringify(pagina).includes("EXCLUIR"));
      ids.push(...pagina.filas.map(f=>f.id));
      cursor = pagina.siguiente;
      assert.ok(ids.length <= esperado.length);
    } while (cursor);
    assert.deepEqual(ids.sort(), esperado.map(f=>f.id).sort());
  }
  await recorrer("clientes", "nandu", anterior.clientes);
  await recorrer("cerradas", "agil", anterior.ordenes.filter(o=>o.estado!=="Listo"));
  assert.equal((await hoy({seccion:"clientes", consulta:"%" })).filas.length, 0);
  assert.equal((await hoy({seccion:"sugerencias", consulta:"111000123" })).filas.length, 4);
  assert.equal((await hoy({seccion:"cerradas", responsable:otro})).filas.length, 2);
  assert.equal((await hoy({seccion:"cerradas", responsable:"sin"})).filas.length, 50);
  const asignadas = await hoy({seccion:"inicio"}, otro);
  assert.deepEqual(asignadas.cerradas, { [otro]: 2 });
  assert.equal(asignadas.ordenes.length, 1);
  assert.equal((await hoy({seccion:"cerradas", consulta:"nandu"}, otro)).filas.length, 2);
  for (const seccion of ["inicio", "clientes", "sugerencias", "cerradas"]) {
    for (const uid of [null, crypto.randomUUID()])
      await assert.rejects(hoy({seccion}, uid), { code:"42501" });
  }
  for (const seccion of ["clientes", "sugerencias"])
    await assert.rejects(hoy({seccion}, otro), { code:"42501" });
});
