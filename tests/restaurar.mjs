import { cp, mkdir, readFile, writeFile, mkdtemp } from "node:fs/promises";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import sharp from "sharp";
import { ejecutar, iniciar, llamada, tecnico } from "../src/server/local.mjs";
import { derivar, preparar } from "../src/server/imagenes.js";
import { crearCopia, generarClave, restaurarCopia, verificarCopia } from "../scripts/copia-completa.mjs";

// Volcado lógico de datos para este ensayo en memoria. En la estación de
// administración se usan pg_dump y pg_restore, que se prueban por separado.
async function sqlFicticio(db) {
  const lineas = [];
  for (const tabla of ["tecnicos", "clientes", "equipos", "borradores", "ordenes", "eventos",
    "constancias", "fotos", "trabajos", "permisos", "derivados", "purgas", "informes"]) {
    const { rows } = await db.query(`
      select format('insert into taller_privado.${tabla} overriding system value
        select * from json_populate_recordset(null::taller_privado.${tabla}, %L::json);',
        coalesce(json_agg(fila),'[]')) as sql from taller_privado.${tabla} fila`);
    lineas.push(rows[0].sql);
  }
  const { rows } = await db.query(`select format(
    'select setval(''taller_privado.ordenes_folio_seq'', %s, %L);', last_value, is_called
  ) as sql from taller_privado.ordenes_folio_seq`);
  return [...lineas, rows[0].sql].join("\n");
}

// Siempre crea un destino vacío, nunca toca la demo ni el servidor de pruebas.
const inicioEnsayo = performance.now();
await mkdir("privado", { recursive: true });
const root = await mkdtemp("privado/ensayo-");
const original = await sharp({ create: { width: 80, height: 60, channels: 3, background: "#06282b" } })
  .jpeg()
  .toBuffer();
const { mini, huella } = await preparar(original);
const db = await iniciar();
const { id: orden } = await llamada(db, "recibir", {
  intento: crypto.randomUUID(),
  cliente: "Copia de prueba",
  equipo: "PC de prueba",
  falla: "Sin sonido",
});
const id = crypto.randomUUID();
await llamada(
  db,
  "emitirInforme",
  {
    id: orden,
    revision: 0,
    intento: crypto.randomUUID(),
    pruebas: "",
    resultado: "Resultado de prueba",
    recomendacion: "",
  },
  undefined,
  undefined,
  "informes",
);
await llamada(db, "agregar", { id, orden, huella, tipo: "Ingreso" }, undefined, undefined, "trabajos");
const derivada = crypto.randomUUID(), recorte = [0, 0, 50, 100];
const copiaPublica = await derivar(original, recorte);
const trabajo = (conexion, accion, p = {}) =>
  llamada(conexion, accion, { orden, ...p }, undefined, undefined, "trabajos");
await trabajo(db, "guardar", { datos: {
  permiso: true, revisado: true, fecha: "2025-01-01", alcance: "Prueba local",
  titulo: "Prueba de galería", servicio: "Reparación", sintoma: "Sin sonido",
  intervencion: "Revisión de audio", resultado: "Audio verificado",
  seleccion: [{ id, alt: "Imagen ficticia", recorte }],
} });
const { revision } = await trabajo(db, "ver");
await trabajo(db, "publicar", { revision, archivos: [derivada] });
await llamada(db, "estado", { id: orden, estado: "Listo", diagnostico: "Diagnóstico privado",
  revisionEstado: 0, intento: crypto.randomUUID() });
const recibir = conexion => llamada(conexion, "recibir", {
  intento: crypto.randomUUID(), cliente: "Prueba d'archivos", equipo: "Notebook", falla: "Sin imagen",
});
const ingreso = { intento: crypto.randomUUID(), cliente: "Archivo ficticio", equipo: "PC", falla: "Sin imagen" };
const segunda = await llamada(db, "recibir", ingreso);
const correccion = { ...ingreso, accesorios: "Cable", versionIngreso: 1 };
await llamada(db, "corregirIngreso", correccion);
const archivado = (await llamada(db, "hoy", { seccion: "clientes", consulta: ingreso.cliente })).filas[0];
await llamada(db, "archivar", { id: archivado.id });
const primeraFicha = await llamada(db, "ficha", { id: orden });
const segundaFicha = await llamada(db, "ficha", segunda);
const informeOriginal = await llamada(db, "verInforme", { id: orden }, undefined, undefined, "informes");
const pendiente = {
  intento: crypto.randomUUID(), cliente: "Recepción pendiente de prueba", equipo: "PC ficticia",
  accesorios: "Cable de prueba", falla: "Sin imagen",
};
await llamada(db, "borrador", pendiente);
const borradores = async conexion => (await llamada(conexion, "hoy", { seccion: "inicio" })).borradores;
const borradoresOriginales = await borradores(db);
assert.equal(borradoresOriginales.length, 1);
assert.equal(borradoresOriginales[0].intento, pendiente.intento);
const reservar = conexion => ejecutar(conexion, async tx =>
  (await tx.query("select public.reservar_ingreso('titular') as r")).rows[0].r, null);
for (const ultimo of [false, false, true]) assert.equal((await reservar(db)).ultimo, ultimo);
assert.ok((await reservar(db)).espera > 0);
const origen = root + "/origen";
const objetos = [
  ["taller-privado/mini", id, mini],
  ["taller-privado/original", id, original],
  ["taller-publicaciones/publico", derivada, copiaPublica],
];
for (const [dir, uuid, bytes] of objetos) {
  await mkdir(origen + "/" + dir, { recursive: true });
  await writeFile(origen + "/" + dir + "/" + uuid, bytes);
}
const sql = await sqlFicticio(db);
assert.doesNotMatch(sql, /intentos_ingreso/);
await writeFile(origen + "/base.sql", sql);

// Mantener la prueba de recuperación física de PGlite, además de la lógica.
const copia = await db.dumpDataDir("gzip");
await writeFile(root + "/postgres.tar.gz", Buffer.from(await copia.arrayBuffer()));
await db.close();
const fisica = new PGlite({ loadDataDir: new Blob([await readFile(root + "/postgres.tar.gz")]) });
try {
  // La imagen física reproduce la pausa. El volcado lógico omite ese estado temporal.
  assert.ok((await reservar(fisica)).espera > 0);
  assert.deepEqual(await borradores(fisica), borradoresOriginales);
  assert.deepEqual(await llamada(fisica, "ficha", { id: orden }), primeraFicha);
  assert.deepEqual(await llamada(fisica, "verInforme", { id: orden }, undefined, undefined, "informes"), informeOriginal);
  assert.equal((await trabajo(fisica, "ver")).fotos[0].id, id);
} finally {
  await fisica.close();
}

const clave = root + "/respaldo.key", archivo = root + "/taller.tubit";
const destino = root + "/restaurado";
await generarClave(clave);
const resumen = await crearCopia({ origen, archivo, clave });
assert.equal(resumen.archivos, 4);
assert.deepEqual(await verificarCopia({ archivo, clave }), resumen);
// Ensayar con una copia independiente de la clave y del archivo.
await cp(archivo, root + "/trasladado.tubit", { errorOnExist: true, force: false });
await cp(clave, root + "/recuperacion.key", { errorOnExist: true, force: false });
await restaurarCopia({ archivo: root + "/trasladado.tubit", destino, clave: root + "/recuperacion.key" });
const recuperado = await readFile(destino + "/base.sql", "utf8");
assert.equal(recuperado, sql);
const restaurada = await iniciar();
try {
  // La demo no tiene auth.users. Reproducir la restricción de Supabase
  // antes de importar datos en este destino vacío, con una identidad ficticia.
  await restaurada.exec("delete from taller_privado.tecnicos; create table auth.users (id uuid primary key)");
  await restaurada.exec(await readFile("supabase/migrations/006_cuentas.sql", "utf8"));
  const importar = () => restaurada.transaction(tx => tx.exec(recuperado));
  await assert.rejects(importar(), { code: "23503", constraint: "tecnico_con_cuenta" });
  assert.equal((await restaurada.query("select 1 from taller_privado.tecnicos")).rows.length, 0);
  await restaurada.query("insert into auth.users values ($1)", [tecnico]);
  await importar();
  assert.deepEqual(await borradores(restaurada), borradoresOriginales);
  for (const ultimo of [false, false, true]) assert.equal((await reservar(restaurada)).ultimo, ultimo);
  assert.ok((await reservar(restaurada)).espera > 0);
  const ultimoFolio = (await restaurada.query("select max(folio) as ultimo from taller_privado.ordenes")).rows[0].ultimo;
  assert.equal(ultimoFolio, segundaFicha.constancia.folio);
  assert.deepEqual(await llamada(restaurada, "ficha", { id: orden }), primeraFicha);
  assert.deepEqual(await llamada(restaurada, "ficha", segunda), segundaFicha);
  assert.equal(segundaFicha.versionesIngreso.length, 2);
  assert.deepEqual(await llamada(restaurada, "corregirIngreso", correccion), segunda);
  assert.equal((await llamada(restaurada, "hoy", { seccion: "archivados" })).filas[0].id, archivado.id);
  const informe = await llamada(restaurada, "verInforme", { id: orden }, undefined, undefined, "informes");
  assert.deepEqual(informe, informeOriginal);
  assert.equal(informe.versiones[0].resultado, "Resultado de prueba");
  const { fotos } = await trabajo(restaurada, "ver");
  assert.equal(fotos.length, 1);
  assert.equal(fotos[0].id, id);
  for (const [dir, uuid, bytes] of objetos)
    assert.deepEqual(await readFile(destino + "/" + dir + "/" + uuid), bytes);
  const bytes = await readFile(destino + "/taller-privado/original/" + fotos[0].id);
  assert.equal((await preparar(bytes)).huella, huella);
  const tercera = await llamada(restaurada, "ficha", await recibir(restaurada));
  assert.equal(tercera.constancia.folio, ultimoFolio + 1);
  for (const [funcion, accion, datos] of [
    ["taller", "ficha", { id: orden }], ["informes", "verInforme", { id: orden }], ["trabajos", "ver", { orden }],
]) {
    await assert.rejects(llamada(restaurada, accion, datos, null, "aal1", funcion), { code: "42501" });
  }
  const galeria = () => ejecutar(restaurada, async tx =>
    (await tx.query("select public.galeria() as datos")).rows[0].datos, null);
  const publico = await galeria();
  assert.deepEqual(publico[0].imagenes, [{ id: derivada, alt: "Imagen ficticia" }]);
  for (const dato of [orden, id, primeraFicha.constancia.cliente, primeraFicha.diagnostico])
    assert.ok(!JSON.stringify(publico).includes(dato));
  await trabajo(restaurada, "retirar");
  assert.deepEqual(await galeria(), []);
  console.log("Restauración física y cifrada · identidad, órdenes, folios, informe, fotos, visitante y retiro OK");
  console.log("Ensayo ficticio · último folio recuperado #" + ultimoFolio +
    " · borrador íntegro y pausa excluida de la copia lógica · " + Math.round(performance.now() - inicioEnsayo) + " ms");
} finally {
  await restaurada.close();
}
