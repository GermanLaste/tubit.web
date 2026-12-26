import { cp, mkdir, readFile, writeFile, mkdtemp } from "node:fs/promises";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import sharp from "sharp";
import { iniciar, llamada } from "../src/server/local.mjs";
import { preparar } from "../src/server/imagenes.js";

// Siempre crea un destino vacío, nunca toca la demo ni el servidor de pruebas.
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
for (const [dir, bytes] of [
  ["mini", mini],
  ["original", original],
]) {
  await mkdir(root + "/origen/" + dir, { recursive: true });
  await writeFile(root + "/origen/" + dir + "/" + id, bytes);
}
const copia = await db.dumpDataDir("gzip");
await writeFile(root + "/postgres.tar.gz", Buffer.from(await copia.arrayBuffer()));
await db.close();
await cp(root + "/origen", root + "/archivos", { recursive: true, errorOnExist: true, force: false });
const restaurada = new PGlite({ loadDataDir: new Blob([await readFile(root + "/postgres.tar.gz")]) });
try {
  await cp(root + "/archivos", root + "/restaurado", {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  const ficha = await llamada(restaurada, "ficha", { id: orden });
  assert.equal(ficha.constancia.cliente, "Copia de prueba");
  const informe = await llamada(
    restaurada,
    "verInforme",
    { id: orden },
    undefined,
    undefined,
    "informes",
  );
  assert.equal(informe.versiones[0].resultado, "Resultado de prueba");
  const { fotos } = await llamada(restaurada, "ver", { orden }, undefined, undefined, "trabajos");
  assert.equal(fotos.length, 1);
  const bytes = await readFile(root + "/restaurado/original/" + fotos[0].id);
  assert.equal((await preparar(bytes)).huella, huella);
  assert.deepEqual(await readFile(root + "/restaurado/mini/" + fotos[0].id), mini);
  console.log("Restauración verificada en", root);
} finally {
  await restaurada.close();
}
